import './settings.css';
import { gearSvg, trophySvg } from './icons.js';
import { L, LANG, LANGS, setLang } from '../core/i18n.js';
import { QUALITY_MODES, qualityMode } from '../core/quality.js';
import { calm, setCalm } from '../core/calm.js';
import { buzz } from '../core/buzz.js';
import { controls, nextControls } from '../core/controls.js';
import { friends } from '../core/friends.js';
import { blobById } from '../core/setup.js';
import { TEST } from '../config/testMode.js';
import { sharp, pickSharp, SHARP_CHOICES } from '../core/sharpTest.js';
import { install } from './install.js';
import { esc, leagueBadge, shake, toast } from './page.js';

const PORTAL = import.meta.env.MODE === 'crazygames';
const touch = () => matchMedia('(pointer: coarse)').matches;

// White signs for the round buttons (24 x 24).
const line = (d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
const full = (d) => `<path d="${d}" fill="currentColor"/>`;
const SIGNS = {
  sfx: full('M3 9h4l6-5v16l-6-5H3z') + line('M16.5 9a4.5 4.5 0 0 1 0 6M19 6.2a8.5 8.5 0 0 1 0 11.6'),
  music: full('M8.5 5.2 20 3v13.2a3 3 0 1 1-2.6-3V7.6L11 8.9v9.3a3 3 0 1 1-2.5-3z'),
  quality: line('M3 5h18v11H3zM8.5 20h7M12 16v4'),
  fx: full('M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM18.5 3l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9zM18.5 15l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7z'),
  buzz: line('M8 3.5h8v17H8zM4.5 8v8M19.5 8v8M1.5 10v4M22.5 10v4'),
  controls: full('M7.5 6h9A5.5 5.5 0 0 1 22 11.6l.6 4a2.9 2.9 0 0 1-5.2 2.1L15.6 15H8.4l-1.8 2.7a2.9 2.9 0 0 1-5.2-2.1l.6-4A5.5 5.5 0 0 1 7.5 6zM7 8.4v1.4H5.6v1.8H7V13h1.8v-1.4h1.4V9.8H8.8V8.4zM15 8.6a1.2 1.2 0 1 0 .01 0zM17.5 10.8a1.2 1.2 0 1 0 .01 0z').replace('<path', '<path fill-rule="evenodd"'),
  lang: line('M12 3a9 9 0 1 0 .01 0zM3.5 9.5h17M3.5 14.5h17M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18'),
  account: full('M12 3a4.6 4.6 0 1 0 .01 0zM3 21c0-5 4-7.6 9-7.6s9 2.6 9 7.6z'),
  help: full('M12 4 1 9l11 5 11-5zM5.5 13v4c3.5 3 9.5 3 13 0v-4L12 16z') + line('M21.5 10v6'),
  privacy: full('M12 2l8.5 3v6.5c0 5-3.5 8.5-8.5 10.5-5-2-8.5-5.5-8.5-10.5V5zM7.3 11.8l3.5 3.6 6-6.3-1.7-1.7-4.3 4.5-1.8-1.8z').replace('<path', '<path fill-rule="evenodd"'),
  install: line('M12 3v11M7.5 10l4.5 4.5 4.5-4.5M4 16v4h16v-4'),
  sharp: line('M10 3.5a6.5 6.5 0 1 0 .01 0zM15 15l6 6'),
};
const sign = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${SIGNS[id]}</svg>`;

// SETTINGS: a whole screen of round buttons. A tap switches, or opens a page of its own (language, account,
// help, privacy). Like the social screen it stands still and hides the lobby behind it.
export function showSettings(parent, { profile, portraits, sfx, onSyncAudio, onTutorial, onQuality, openSocial }) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap so se';
  wrap.innerHTML = `
    <header class="so-top"><button class="se-back" data-go="main" aria-label="${L('Geri', 'Back')}">◀</button><h2></h2><button class="panel-x">✕</button></header>
    <div class="so-body"></div>`;
  parent.appendChild(wrap);
  const $ = (s) => wrap.querySelector(s);
  const body = $('.so-body');
  const say = toast(wrap);
  let view = 'main';
  const button = (act, text, cls = '') => `<button class="so-btn ${cls}" data-do="${act}">${text}</button>`;

  // ---- The round buttons ----

  const QUALITY = {
    auto: [L('OTOMATİK', 'AUTO'), L('Cihazına göre ayarlanır', 'Fits your device')],
    high: [L('GÜZEL', 'BEST'), L('Her şey açık, güçlü cihaz ister', 'Everything on, needs a strong device')],
    fast: [L('HIZLI', 'FAST'), L('En akıcı, pil dostu', 'Smoothest, saves battery')],
  };
  const CONTROL = {
    assist: [L('YARDIMLI', 'ASSIST'), touch() ? L('Tek dokunuşla zıpla ve smaç vur', 'Tap once to jump and smash') : L('Kolay maçta son adımı tamamlar', 'Small position assist in easy matches')],
    classic: [L('KLASİK', 'CLASSIC'), L('Otomatik smaç için basılı tut', 'Hold for auto smash')],
    manual: [L('MANUEL', 'MANUAL'), L('Tek kişilik maçta smaç için tekrar bas', 'Press again to smash in solo matches')],
  };
  const onOff = (on) => (on ? L('AÇIK', 'ON') : L('KAPALI', 'OFF'));
  // id, name, what it is set to, off?
  const tiles = () => [
    ['sfx', L('SESLER', 'SOUNDS'), onOff(!sfx.muted), sfx.muted],
    ['music', L('MÜZİK', 'MUSIC'), onOff(!sfx.musicOff), sfx.musicOff],
    ['quality', L('GÖRÜNTÜ', 'GRAPHICS'), QUALITY[qualityMode()][0]],
    ['fx', L('EFEKTLER', 'EFFECTS'), calm.matches ? L('SAKİN', 'CALM') : onOff(true), calm.matches],
    ...(buzz.can ? [['buzz', L('TİTREŞİM', 'VIBRATION'), onOff(buzz.on), !buzz.on]] : []),
    ['controls', L('KONTROL', 'CONTROLS'), CONTROL[controls][0]],
    ['lang', L('DİL', 'LANGUAGE'), LANGS[LANG]],
    ['account', L('HESABIM', 'MY ACCOUNT'), esc(profile.name)],
    ['help', L('NASIL OYNANIR?', 'HOW TO PLAY?')],
    ['privacy', L('GİZLİLİK', 'PRIVACY')],
    ...(install.possible() ? [['install', L('ANA EKRANA KUR', 'INSTALL THE GAME')]] : []),
    ...(TEST ? [['sharp', 'NETLİK DENEMESİ', sharp?.name ?? 'KAPALI']] : []),
  ];

  const pages = {
    main: {
      title: () => `${gearSvg(34)} ${L('AYARLAR', 'SETTINGS')}`,
      body: () => {
        const list = tiles();
        return `<div class="se-grid" style="--n:${list.length > 10 ? 6 : 5}">${list.map(([id, name, state, off]) => `
          <button class="se-tile ${off ? 'off' : ''}" data-tile="${id}"><i>${sign(id)}</i><b>${name}</b><small>${state ?? ''}</small></button>`).join('')}</div>`;
      },
    },
    lang: {
      title: () => L('DİL', 'LANGUAGE'),
      body: () => `<div class="se-langs">${Object.entries(LANGS).map(([id, name]) => `<button class="so-btn big ${id === LANG ? '' : 'plain'}" data-lang="${id}">${name}${id === LANG ? ' ✔' : ''}</button>`).join('')}</div>`,
    },
    account: {
      title: () => L('HESABIM', 'MY ACCOUNT'),
      body: () => {
        const hero = blobById(friends.me().hero).id;
        const social = friends.possible ? `<div class="se-row"><span>${L('OYUNCU KODUN', 'YOUR PLAYER CODE')}</span>${friends.code
          ? `<b class="so-code">${esc(friends.code)}</b>${button('copy', L('KOPYALA', 'COPY'), 'mini')}`
          : `<small>${L('SOSYAL ekranında BAŞLA\'ya basınca alırsın.', 'You get one with START on the SOCIAL screen.')}</small>${button('social', L('SOSYAL', 'SOCIAL'))}`}</div>` : '';
        return `<div class="se-account">
          <div class="se-card"><img src="${portraits[hero] ?? ''}" alt=""><b>${esc(profile.name)}</b>
            <p><span>${L('SV', 'LV')} ${profile.level}</span><span>${trophySvg(20)} ${profile.trophies}</span><img src="${leagueBadge(profile.trophies)}" alt=""></p></div>
          <div class="se-rows">
            <div class="se-row"><span>${L('OYUNCU ADI', 'PLAYER NAME')}</span><input class="se-nick" maxlength="14" value="${esc(profile.name)}" spellcheck="false" autocomplete="off">${button('name', L('KAYDET', 'SAVE'))}</div>
            ${social}
            <div class="se-row"><span>${L('KAYIT', 'SAVED GAME')}</span><small>${L('İlerlemen bu cihazda durur.', 'Your progress is kept on this device.')}</small>${button('erase', L('HESABIMI SİL', 'DELETE ACCOUNT'), 'red')}</div>
          </div></div>`;
      },
    },
    erase: {
      back: 'account',
      title: () => L('HESABIMI SİL', 'DELETE ACCOUNT'),
      body: () => `<div class="se-erase"><h3>${L('Her şey silinsin mi?', 'Delete everything?')}</h3>
        <p>${L('Seviyen, kupaların, altınların ve kahramanların bu cihazdan silinir.', 'Your level, trophies, coins and heroes are deleted from this device.')}
        ${friends.possible && friends.code ? L('Oyuncu kodun ve arkadaş listen de sunucudan silinir.', 'Your player code and friends list are deleted from the server too.') : ''}</p>
        <p><b>${L('Bu geri alınamaz!', 'This cannot be undone!')}</b></p>
        <div>${button('keep', L('VAZGEÇ', 'CANCEL'), 'big')}${button('gone', L('EVET, SİL', 'YES, DELETE'), 'big red')}</div></div>`,
    },
    help: {
      title: () => L('NASIL OYNANIR?', 'HOW TO PLAY?'),
      body: () => `<div class="se-text">${button('tutorial', `🎓 ${L('ÖĞRETİCİ ▶', 'TUTORIAL ▶')}`, 'big')}<p>${touch() ? L(
        'Solda kaydır veya oklara bas. Sağda dokunarak manşet al veya zıpla.<br>Yardımlı modda tek dokunuşla smaç vurursun. Kusursuz smaç için topa yaklaşınca tekrar dokun.',
        'Slide on the left or hold an arrow. Tap on the right to dig or jump.<br>In Assist, one tap also smashes. Tap again near the ball for a perfect smash.',
      ) : L(
        '<b>SPACE</b> (2. oyuncu: Enter) tek tuşla manşet, zıplama ve smaç. Basılı tut: smacı kendi vurur. Zamanında bas: KUSURSUZ.<br>Hareket: A/D veya ◀/▶ &nbsp;·&nbsp; Mini / Süper: S / ▼ &nbsp;·&nbsp; İfadeler: 1–4<br>İsteğe bağlı: W / ▲ zıpla, havada tekrar bas = plase (geri basılı: parmak pas) &nbsp;·&nbsp; Shift / E manşet',
        '<b>SPACE</b> (player 2: Enter) digs, jumps and smashes. Keep it down: automatic smash. Time it: PERFECT.<br>Move: A/D or ◀/▶ &nbsp;·&nbsp; Mini / Super: S / ▼ &nbsp;·&nbsp; Emotes: 1–4<br>Optional: W / ▲ jump, again in the air = tip (held back: set) &nbsp;·&nbsp; Shift / E dig',
      )}</p></div>`,
    },
    // Has to stay true: change it together with sunucu/src/friends.js, online.js and finder.js.
    privacy: {
      title: () => L('GİZLİLİK', 'PRIVACY'),
      body: () => `<div class="se-text left">
        <p><b>${L('Bu cihazda', 'On this device')}</b><br>${L('İlerlemen ve ayarların yalnızca bu cihazda saklanır.', 'Your progress and settings are kept only on this device.')}</p>
        ${friends.possible ? `<p><b>${L('Sosyal', 'Social')}</b><br>${L('Yalnızca SOSYAL ekranında BAŞLA\'ya basarsan sunucumuzda (Cloudflare) saklanır: oyuncu adın, kodun, kahramanın, kupan, seviyen, arkadaşların ve isteklerin, seni kimin davet ettiği ve son giriş zamanın. Diğer oyuncular adını, kodunu, kahramanını, kupanı ve çevrimiçi olup olmadığını görebilir. Bir yıl girmezsen silinir.', 'Only if you press START on the SOCIAL screen, our server (at Cloudflare) keeps: your player name, code, hero, trophies, level, friends and requests, who invited you and your last visit. Other players can see your name, code, hero, trophies and whether you are online. It is deleted after a year without a visit.')}</p>` : ''}
        <p><b>${L('Online maç', 'Online matches')}</b><br>${L('Oda kodunu PeerJS servisi eşleştirir. İki cihaz doğrudan bağlanabilir; karşı taraf IP adresini görebilir. Kodu yalnızca tanıdığın kişilere ver.', 'Room codes are matched by the PeerJS service. The two devices may connect directly, so the other side can see your IP address. Give the code only to people you know.')}
        ${friends.possible ? L('RAKİP BUL ve MEYDAN OKU maçları aradaki sunucudan geçer; rakibin IP adresini görmez.', 'FIND A RIVAL and CHALLENGE matches go through a server in between; your rival does not see your IP address.') : ''}</p>
        ${PORTAL ? `<p><b>CrazyGames</b><br>${L('Site ve reklamlar için CrazyGames\'in kendi gizlilik kuralları geçerlidir.', 'For the site and its ads the privacy rules of CrazyGames apply.')}</p>` : ''}
        <p><b>${L('Silmek', 'Deleting')}</b><br>${L('Hesabım sayfasındaki HESABIMI SİL, ilerlemeni ve sunucudaki bilgilerini hemen siler.', 'DELETE ACCOUNT on the My Account page deletes your progress and your data on the server at once.')}</p></div>`,
    },
    sharp: {
      title: () => 'NETLİK DENEMESİ',
      body: () => `<div class="se-langs">${SHARP_CHOICES.map((c) => `<button class="so-btn big ${c === sharp ? '' : 'plain'}" data-sharp="${c.id}">${c.name}</button>`).join('')}</div>
        <p class="so-empty">Seç, bir maç oyna, ORT sayısına bak. Seçiliye tekrar basınca kapanır.</p>`,
    },
  };

  const draw = () => {
    $('h2').innerHTML = pages[view].title();
    $('.se-back').hidden = view === 'main';
    $('.se-back').dataset.go = pages[view].back ?? 'main';
    body.innerHTML = pages[view].body();
  };
  const go = (id) => { view = id; say(''); draw(); body.scrollTop = 0; };

  // ---- What a tap does ----

  const taps = {
    sfx: () => { sfx.toggleMute(); onSyncAudio?.(); },
    music: () => { sfx.toggleMusic(); onSyncAudio?.(); },
    quality: () => { onQuality?.(QUALITY_MODES[(QUALITY_MODES.indexOf(qualityMode()) + 1) % QUALITY_MODES.length]); say(QUALITY[qualityMode()].join(': ')); },
    fx: () => { setCalm(!calm.matches); say(L('Patlamalar, ışıklar, sallanma', 'Bursts, lights, shaking')); },
    buzz: () => { buzz.toggle(); say(L('Topa vurunca telefon titrer', 'The phone ticks when you hit the ball')); },
    controls: () => { nextControls(); say(CONTROL[controls].join(': ')); },
    install: async () => say(await install.ask()),
  };
  const acts = {
    name: () => {
      const input = $('.se-nick');
      if (!input.value.trim()) { shake(input); return; }
      profile.setName(input.value);
      friends.refresh();
      sfx.play('powerup');
      draw();
      say(L('Kaydedildi!', 'Saved!'));
    },
    copy: async () => { try { await navigator.clipboard.writeText(friends.code); say(L('✔ KOPYALANDI', '✔ COPIED')); } catch { say(friends.code); } },
    social: () => { close(); openSocial(); },
    tutorial: () => { close(); onTutorial?.(); },
    erase: () => go('erase'),
    keep: () => go('account'),
    gone: async (b) => {
      b.disabled = true;
      if (friends.possible && !(await friends.forget())) { // first the server: without the code it could not be deleted later
        b.disabled = false;
        say(L('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.', 'Could not connect. Check your internet and try again.'));
        return;
      }
      profile.erase();
      location.reload();
    },
  };

  const close = () => { say.end(); wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => {
    if (e.code !== 'Escape' || document.querySelector('.call-wrap')) return;
    if (view === 'main') close(); else go(pages[view].back ?? 'main');
  };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const { go: to, tile, lang, sharp: sharpId, do: act } = b.dataset;
    if (b.classList.contains('panel-x')) close();
    else if (to) go(to);
    else if (tile && taps[tile]) { taps[tile](); draw(); }
    else if (tile) go(tile);
    else if (lang && lang !== LANG) { setLang(lang); location.reload(); }
    else if (sharpId) pickSharp(sharpId);
    else if (act) acts[act](b);
  });
  wrap.addEventListener('keydown', (e) => {
    if (e.target.tagName !== 'INPUT' || e.code === 'Escape') return;
    e.stopPropagation(); // letters are not game keys here
    if (e.key === 'Enter') acts.name();
  });
  draw();
}
