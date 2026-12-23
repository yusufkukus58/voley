import { friends, cleanFriendCode, FRIEND_CODE } from '../core/friends.js';
import { INVITES } from '../core/profile.js';
import { blobById } from '../core/setup.js';
import { L } from '../core/i18n.js';
import { chestSvg, coinSvg } from './icons.js';
import { esc, leagueBadge, shake, toast } from './page.js';

const STATES = {
  on: () => L('Çevrimiçi', 'Online'),
  busy: () => L('Maçta', 'In a match'),
  off: () => L('Çevrimdışı', 'Offline'),
};
const ANSWERS = {
  asked: () => L('İstek gönderildi!', 'Request sent!'),
  friends: () => L('Artık arkadaşsınız!', 'You are friends now!'),
  already: () => L('Zaten arkadaşsınız.', 'You are already friends.'),
  none: () => L('Bu kodla bir oyuncu yok.', 'There is no player with this code.'),
  self: () => L('Bu senin kodun!', 'That is your own code!'),
  full: () => L('Arkadaş listesi dolu.', 'The friends list is full.'),
};

// SOCIAL: a whole screen with three tabs. Friends (who is online, challenge), add a friend (by name or code,
// suggestions), invite (rewards for new players who came because of you).
// It covers everything and stands still, so phones only draw a few flat boxes.
export function showSocial(parent, { profile, portraits, sound }) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap so';
  const tab = (id, img, text) => `<button class="so-tab" data-tab="${id}">${img}<span>${text}<small></small></span><em></em></button>`;
  const heads = (...ids) => `<i class="so-heads">${ids.map((id) => `<img src="${portraits[id] ?? ''}" alt="">`).join('')}</i>`;
  wrap.innerHTML = `
    <header class="so-top">
      <nav>
        ${tab('friends', heads('blue', 'fox', 'penguin'), L('ARKADAŞLAR', 'FRIENDS'))}
        ${tab('add', `${heads('fox')}<b class="so-plus">+</b>`, L('ARKADAŞ EKLE', 'ADD FRIEND'))}
        ${tab('invite', chestSvg('gold', 40), L('DAVET ET', 'INVITE'))}
      </nav>
      <button class="panel-x">✕</button>
    </header>
    <div class="so-bar"></div>
    <div class="so-body"></div>`;
  parent.appendChild(wrap);
  const $ = (s) => wrap.querySelector(s);
  const bar = $('.so-bar');
  const body = $('.so-body');
  let view = 'friends';
  let tips = null;   // suggestions
  let found = null;  // { q, list } once something was searched
  let had = friends.list.length;

  const say = toast(wrap);

  const face = (p) => `<img class="so-face" src="${portraits[blobById(p.hero).id] ?? ''}" alt="">`;
  const cups = (p) => `<span class="so-cups"><img src="${leagueBadge(p.cups ?? 0)}" alt="">${Number(p.cups) || 0}</span>`;
  const row = (p, i, line, end, cls = '') => `
    <div class="so-row ${cls}" data-code="${esc(p.code)}"><b class="so-no">${i}</b>${face(p)}
      <div class="so-who"><b>${esc(p.name)}</b><small>${line}</small></div>${cups(p)}<div class="so-end">${end}</div></div>`;
  const state = (p) => `<i></i>${(STATES[p.on] ?? STATES.off)()}`;
  const button = (act, text, cls = '') => `<button class="so-btn ${cls}" data-do="${act}">${text}</button>`;
  const empty = (html) => `<p class="so-empty">${html}</p>`;
  const waiting = () => empty(`<i class="spin"></i>${L('Bağlanıyor…', 'Connecting…')}`);

  // ---- The three pages and the welcome ----

  const hello = () => {
    bar.innerHTML = '';
    body.innerHTML = `
      <div class="so-hello">
        <i class="so-heads big">${['fox', 'blue', 'penguin'].map((id) => `<img src="${portraits[id] ?? ''}" alt="">`).join('')}</i>
        <h2>${L('Arkadaşlarını bul, meydan oku!', 'Find your friends and challenge them!')}</h2>
        <div class="so-form"><input class="so-name" maxlength="14" value="${esc(profile.name)}" spellcheck="false" autocomplete="off" aria-label="${L('Oyuncu adın', 'Your player name')}">${button('join', L('BAŞLA', 'START'), 'big')}</div>
        <small>${L('Oyuncu adını yaz. Gerçek adını kullanma!', 'Type a player name. Do not use your real name!')}</small>
        <small>${L('Oyuncu adın, kahramanın, kupan ve arkadaş listen sunucumuzda saklanır; diğer oyuncular seni bulabilir. İstediğin zaman silebilirsin.', 'Your player name, hero, trophies and friends list are kept on our server and other players can find you. You can delete them at any time.')}</small>
      </div>`;
  };

  const pages = {
    friends: {
      bar: () => `
        <div class="so-me">${face({ hero: friends.me().hero })}<b class="so-myname">${esc(profile.name)}</b>${button('rename', '✎', 'mini')}
          <span class="so-code">${esc(friends.code)}</span>${button('copy', L('KOPYALA', 'COPY'), 'mini')}</div>
        <span class="so-count"></span>`,
      body: () => {
        $('.so-count').innerHTML = `${L('Çevrimiçi', 'Online')}: <b>${friends.list.filter((f) => f.on !== 'off').length}/${friends.list.length}</b>`;
        if (!friends.online) return waiting();
        const order = { on: 0, busy: 1, off: 2 };
        const list = [...friends.list].sort((a, b) => order[a.on] - order[b.on] || b.cups - a.cups);
        return friends.asks.map((p) => row(p, '!', L('Arkadaşın olmak istiyor', 'Wants to be your friend'), button('yes', L('KABUL ET', 'ACCEPT')) + button('no', '✕', 'x'), 'ask')).join('')
          + list.map((p, i) => row(p, i + 1, state(p), (p.on === 'on' ? button('call', L('MEYDAN OKU', 'CHALLENGE')) : '') + button('drop', '✕', 'x'), STATES[p.on] ? p.on : 'off')).join('')
          + (list.length || friends.asks.length ? '' : empty(`${L('Henüz arkadaşın yok.', 'No friends yet.')}<br>${button('goadd', L('ARKADAŞ EKLE', 'ADD FRIEND'), 'big')}`))
          + `<p class="so-foot">${button('forget', L('Kodumu ve listemi sil', 'Delete my code and list'), 'link')}</p>`;
      },
    },
    add: {
      bar: () => `<div class="so-search"><input class="so-q" maxlength="14" placeholder="${L('Oyuncu adı ya da kod', 'Player name or code')}" spellcheck="false" autocomplete="off">
        <button class="so-btn round" data-do="find" aria-label="${L('Ara', 'Search')}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg></button></div>`,
      body: () => {
        if (!friends.online) return waiting();
        const list = found?.list ?? tips;
        const title = found ? `${L('SONUÇLAR', 'RESULTS')}: ${esc(found.q)}` : L('ÖNERİLER', 'SUGGESTIONS');
        const end = (p) => {
          const f = friends.list.some((x) => x.code === p.code);
          if (f) return `<span class="so-done">✔ ${L('Arkadaşın', 'Your friend')}</span>`;
          return p.is === 'asked' ? `<span class="so-done">✔ ${L('İstek gitti', 'Request sent')}</span>` : button('add', L('ARKADAŞ EKLE', 'ADD FRIEND'));
        };
        return `<h3 class="so-title">${title}${found ? button('back', '✕', 'x') : button('tips', '↻', 'x')}</h3>`
          + (!list ? waiting() : list.length ? list.map((p, i) => row(p, i + 1, `${state(p)} · ${esc(p.code)}`, end(p), STATES[p.on] ? p.on : 'off')).join('')
            : empty(found ? L('Kimse bulunamadı.', 'Nobody found.') : L('Şu an önerecek kimse yok. Arkadaşının adını ya da kodunu yaz!', "Nobody to suggest right now. Type a friend's name or code!")));
      },
    },
    invite: {
      bar: () => `<p class="so-lead">${L('Davet ettiğin oyuncular SEVİYE 3 olunca ödülleri topla!', 'Collect rewards when the players you invited reach LEVEL 3!')}</p>`,
      body: () => {
        const { grown } = friends;
        const last = INVITES.length - 1;
        // The bar runs from step to step, each step is equally wide.
        const at = INVITES.findIndex((s) => grown < s.need);
        const from = at > 0 ? INVITES[at - 1].need : 0;
        const full = at < 0 ? 1 : (at + (grown - from) / (INVITES[at].need - from)) / (last + 1);
        const steps = INVITES.map((s, i) => {
          const got = i < profile.invites.taken;
          const ready = !got && grown >= s.need && i === profile.invites.taken;
          return `<div class="so-step ${got ? 'got' : ready ? 'ready' : ''}"><div class="so-prize">${s.chest ? chestSvg(s.chest, 54) : coinSvg(46)}<b>${s.coins ? `+${s.coins}` : ''}</b></div>
            ${got ? '<span class="so-done">✔</span>' : ready ? button('take', L('AL', 'CLAIM')) : `<span class="so-need">${s.need} ${L('OYUNCU', s.need === 1 ? 'PLAYER' : 'PLAYERS')}</span>`}</div>`;
        }).join('');
        const fresh = !friends.hosted && !profile.invites.guest && profile.level < 3;
        return `<div class="so-road"><div class="so-steps">${steps}</div><div class="so-line"><i style="width:${Math.min(100, full * 100)}%"></i></div></div>
          <p class="so-sum">${L('Davetinle gelen', 'Came with your invitation')}: <b>${friends.guests}</b> · ${L('Seviye 3 olan', 'Reached level 3')}: <b>${grown}</b></p>
          <div class="so-low"><div class="so-invite"><span>${L('DAVET KODUN', 'YOUR INVITE CODE')} <b class="so-code">${esc(friends.code)}</b></span>${button('invite', L('DAVET ET', 'INVITE'), 'big')}</div>
          ${fresh ? `<div class="so-form small"><span>${L('Seni kim davet etti?', 'Who invited you?')} ${coinSvg(20)} +${INVITES.guest}</span><input class="so-host" maxlength="${FRIEND_CODE}" placeholder="${L('KOD', 'CODE')}" spellcheck="false" autocomplete="off" autocapitalize="characters">${button('host', L('TAMAM', 'OK'))}</div>` : ''}</div>`;
      },
    },
  };

  const marks = () => {
    wrap.querySelectorAll('.so-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === view && !!friends.code));
    $('[data-tab="friends"] em').textContent = friends.asks.length || '';
    const next = INVITES[profile.invites.taken];
    $('[data-tab="invite"] em').textContent = friends.code && next && friends.grown >= next.need ? '!' : '';
  };
  // Only the rows are written again, so typing goes on undisturbed.
  const draw = () => {
    wrap.classList.toggle('new', !friends.code);
    marks();
    if (!friends.code) { if (!$('.so-hello')) hello(); return; }
    if (view === 'invite' && document.activeElement?.classList.contains('so-host')) return;
    body.innerHTML = pages[view].body();
  };
  const open = (id) => {
    view = id;
    found = null;
    if (!friends.code) { draw(); return; }
    bar.innerHTML = pages[id].bar();
    body.scrollTop = 0;
    if (id === 'add') friends.say({ t: 'tips' });
    draw();
  };

  // ---- What the player does ----

  const search = () => {
    const input = $('.so-q');
    const q = input.value.trim();
    if (q.length < 2 || !friends.online) { shake(input); return; }
    input.blur();
    friends.say({ t: 'find', q });
  };
  const rename = (value) => { if (value.trim()) { profile.setName(value.trim()); friends.refresh(); } };
  // The first tap asks, the second one does it.
  const sure = (b, text) => {
    if (b.classList.contains('sure')) { b.classList.remove('sure'); return true; } // so the list may be drawn again
    const old = b.textContent;
    b.classList.add('sure');
    b.textContent = text;
    setTimeout(() => { if (!b.isConnected || !b.classList.contains('sure')) return; b.classList.remove('sure'); b.textContent = old; draw(); }, 3000);
    return false;
  };
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); say(L('✔ KOPYALANDI', '✔ COPIED')); } catch { say(friends.code); } };

  const acts = {
    join: async (b) => {
      rename($('.so-name').value);
      b.disabled = true;
      if (!(await friends.join())) { b.disabled = false; say(L('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.', 'Could not connect. Check your internet and try again.')); }
    },
    rename: () => {
      const name = $('.so-myname');
      if (!name) return;
      const input = document.createElement('input');
      input.className = 'so-name';
      input.maxLength = 14;
      input.value = profile.name;
      name.replaceWith(input);
      input.focus();
      input.select();
      input.addEventListener('blur', () => { rename(input.value); if (view === 'friends') bar.innerHTML = pages.friends.bar(); draw(); }, { once: true });
    },
    copy: () => copy(friends.code),
    invite: async () => {
      const text = `${L('Blob Volley oynuyorum, gel kapışalım! Davet kodum', 'I play Blob Volley, come and beat me! My invite code')}: ${friends.code}`;
      if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      copy(text);
    },
    find: search,
    back: () => { $('.so-q').value = ''; found = null; draw(); },
    tips: () => friends.say({ t: 'tips' }),
    goadd: () => open('add'),
    yes: (b, code) => { friends.say({ t: 'yes', code }); sound('powerup'); },
    no: (b, code) => friends.say({ t: 'no', code }),
    add: (b, code) => { b.disabled = true; friends.say({ t: 'add', code }); },
    drop: (b, code) => { if (sure(b, L('ÇIKAR?', 'REMOVE?'))) friends.say({ t: 'drop', code }); },
    forget: (b) => { if (sure(b, L('Emin misin? Tekrar bas.', 'Sure? Tap again.'))) friends.say({ t: 'forget' }); },
    call: (b, code) => { const f = friends.list.find((x) => x.code === code); if (f) dispatchEvent(new CustomEvent('friendcall', { detail: f })); }, // friendCalls.js
    host: () => {
      const input = $('.so-host');
      const code = cleanFriendCode(input.value);
      if (code.length < FRIEND_CODE || !friends.online) { shake(input); return; }
      input.blur();
      friends.say({ t: 'host', code });
    },
    take: () => {
      const s = profile.takeInvite(friends.grown);
      if (!s) return;
      sound('powerup');
      say(s.chest ? L('Sandığın markette seni bekliyor!', 'Your chest is waiting in the market!') : `+${s.coins}`);
      draw();
    },
  };

  const stop = friends.listen((kind, m) => {
    if (kind === 'added') {
      say(ANSWERS[m.how]?.() ?? '');
      for (const p of [...(tips ?? []), ...(found?.list ?? [])]) if (p.code === m.code && m.how === 'asked') p.is = 'asked';
      draw();
    } else if (kind === 'list') {
      if (friends.list.length > had) { say(ANSWERS.friends()); sound('powerup'); }
      had = friends.list.length;
      if (!bar.innerHTML) open(view); // just got the code
      else if (!wrap.querySelector('.so-row .sure')) draw();
      if (view === 'add' && !tips) friends.say({ t: 'tips' });
    } else if (kind === 'tips') { tips = m.list; if (view === 'add') draw(); }
    else if (kind === 'found') { if (view === 'add') { found = m; body.scrollTop = 0; draw(); } }
    else if (kind === 'host') {
      const ok = m.how === 'ok';
      if (ok && profile.takeGuest()) sound('powerup');
      say(ok ? `+${INVITES.guest} 🎉` : m.how === 'late' ? L('Davet kodu artık kullanılamıyor.', 'The invite code can no longer be used.') : ANSWERS[m.how]?.() ?? '');
      draw();
    } else if (kind === 'line') draw();
    else if (kind === 'gone') { had = 0; bar.innerHTML = ''; body.innerHTML = ''; draw(); }
  });
  const close = () => { stop(); say.end(); wrap.remove(); friends.news('seen'); // the lobby's badge
    removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape' && !document.querySelector('.call-wrap')) close(); };
  addEventListener('keydown', onKey);

  wrap.addEventListener('click', (e) => {
    if (e.target.closest('.panel-x')) { close(); return; }
    const t = e.target.closest('[data-tab]');
    if (t) { if (friends.code) open(t.dataset.tab); else say(L('Önce BAŞLA\'ya bas!', 'Press START first!')); return; }
    const b = e.target.closest('[data-do]');
    if (b) acts[b.dataset.do]?.(b, b.closest('[data-code]')?.dataset.code);
  });
  wrap.addEventListener('keydown', (e) => {
    if (e.target.tagName !== 'INPUT') return;
    if (e.code !== 'Escape') e.stopPropagation(); // letters are not game keys here
    if (e.key !== 'Enter') return;
    if (e.target.classList.contains('so-q')) search();
    else if (e.target.classList.contains('so-host')) acts.host();
    else if ($('.so-hello')) acts.join($('[data-do="join"]'));
    else e.target.blur();
  });
  open(view);
}
