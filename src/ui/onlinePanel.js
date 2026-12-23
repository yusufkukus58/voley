import { Link, cleanCode, CODE_LENGTH } from '../core/online.js';
import { StrangerLink, relays } from '../core/finder.js';
import { MATCH_SERVER } from '../core/server.js';
import { blobById } from '../core/setup.js';
import { L, blobName } from '../core/i18n.js';
import { CONFIG } from '../config/config.js';

// The Android app (android/) has no web address of its own to share.
const IN_APP = location.hostname === 'blobvolley.app.local';
// Inside CrazyGames the address is the game's own frame, not a page a friend could open: only the code is shared.
const CODE_ONLY = import.meta.env?.MODE === 'crazygames';

// What the rival gets to know about me.
export function onlineMe(profile, setup) {
  const hero = profile.hasBlob(setup.p1) ? blobById(setup.p1) : CONFIG.blobs[0];
  return {
    hero: hero.id,
    name: profile.name,
    talent: profile.talent(hero.id),
    look: profile.heroLook(hero.id),
    aura: profile.owns(setup.aura1) ? setup.aura1 : 'none',
    ball: profile.owns(setup.ball) ? setup.ball : 'none',
    arena: setup.arena,
  };
}

// Online 1v1: open a room and send the code (or link) to a friend, or type a friend's code.
// onStart(link) runs once both are connected. code: join this room right away (invite link).
export function showOnline(parent, { profile, setup, portrait, sound, onStart, onComputer, code = '' }) {
  let link = null;
  let room = '';
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel online-panel">
      <h3>🌐 ONLINE 1v1</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body"></div>
    </div>`;
  parent.appendChild(wrap);
  const body = wrap.querySelector('.panel-body');

  const close = () => { link?.close(); link = null; wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape') close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });

  const hero = blobById(setup.p1);
  const me = onlineMe(profile, setup);

  const start = (joinCode = null, stranger = false) => {
    link?.close();
    link = new (stranger ? StrangerLink : Link)(me, {
      code: (c) => { room = c; draw('room'); sound('powerup'); },
      ready: () => {
        const l = link;
        link = null; // it belongs to the match now
        wrap.remove();
        removeEventListener('keydown', onKey);
        onStart(l);
      },
      error: (text) => { link = null; draw('home', text); },
      nobody: () => {
        link = null;
        draw('nobody');
        setTimeout(() => { if (wrap.isConnected) { close(); onComputer(); } }, 2200);
      },
    });
    link.relays = relays;
    draw(stranger ? 'search' : 'wait');
    link.open(joinCode);
  };

  const draw = (view, error = '') => {
    if (view === 'wait') {
      body.innerHTML = `<p class="on-wait"><i class="spin"></i>${L('Bağlanıyor…', 'Connecting…')}</p>`;
      return;
    }
    if (view === 'search' || view === 'nobody') {
      body.innerHTML = view === 'search'
        ? `<p class="on-wait big"><i class="spin"></i>${L('Rakip aranıyor…', 'Looking for a rival…')}</p>`
        : `<p class="on-wait big">${L('Şu an başka oyuncu yok.', 'Nobody else is here right now.')}<br>${L('Bilgisayara karşı oynuyorsun!', 'You play against the computer!')}</p>`;
      return;
    }
    if (view === 'room') {
      body.innerHTML = `
        <p class="on-note">${L('Bu kodu arkadaşına gönder:', 'Send this code to your friend:')}</p>
        <div class="on-code">${room}</div>
        <div class="on-btns">
          <button class="claim" data-copy="code">${L('KODU KOPYALA', 'COPY CODE')}</button>
          ${CODE_ONLY ? '' : `<button class="claim" data-copy="link">${L('LİNKİ KOPYALA', 'COPY LINK')}</button>`}
        </div>
        <p class="on-wait"><i class="spin"></i>${L('Arkadaşın bekleniyor, bu pencere açık kalsın…', 'Waiting for your friend, keep this window open…')}</p>`;
      return;
    }
    body.innerHTML = `
      ${error ? `<p class="on-error">${error}</p>` : ''}
      <div class="on-me"><img src="${portrait ?? ''}" alt=""><div><b>${blobName(hero)}</b>
        <small>${L('Online maçta herkes tam güçte (SV 5) oynar, eşit kapışırsınız.', 'Online, every hero plays at full power (LV 5), so it is a fair fight.')}</small></div></div>
      ${MATCH_SERVER ? `<button class="claim big on-find" data-go="find">⚡ ${L('RAKİP BUL', 'FIND A RIVAL')}</button>` : ''}
      <div class="on-cols">
        <div class="on-box"><b>${L('ODA KUR', 'OPEN A ROOM')}</b>
          <small>${L('Kod alırsın, arkadaşına atarsın', 'You get a code for your friend')}</small>
          <button class="claim big" data-go="host">${L('ODA KUR', 'CREATE')}</button></div>
        <div class="on-box"><b>${L('ODAYA KATIL', 'JOIN A ROOM')}</b>
          <input class="on-input" maxlength="${CODE_LENGTH}" placeholder="${L('KOD', 'CODE')}" autocomplete="off" autocapitalize="characters" spellcheck="false">
          <button class="claim big" data-go="join">${L('KATIL', 'JOIN')}</button></div>
      </div>
      <p class="on-note small">${L('Maç doğrudan iki cihaz arasında oynanır; IP adresiniz birbirinize görünür. Tanıdığın biriyle oyna.', 'The match runs directly between your two devices, so you can see each other\'s IP address. Play with people you know.')}</p>`;
    const input = body.querySelector('.on-input');
    input.value = cleanCode(code);
    input.addEventListener('input', () => { input.value = cleanCode(input.value); });
    input.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'NumpadEnter') join(); });
  };

  const join = () => {
    const input = body.querySelector('.on-input');
    const c = cleanCode(input.value);
    if (c.length === CODE_LENGTH) { start(c); return; }
    input.classList.remove('nope');
    void input.offsetWidth;
    input.classList.add('nope');
    input.focus();
  };

  body.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.go === 'find') start(null, true);
    if (b.dataset.go === 'host') start();
    if (b.dataset.go === 'join') join();
    if (b.dataset.copy) {
      const url = IN_APP ? room : `${location.origin}${location.pathname}?oda=${room}`;
      try {
        await navigator.clipboard.writeText(b.dataset.copy === 'link' ? url : room);
        b.textContent = L('✔ KOPYALANDI', '✔ COPIED');
      } catch {
        b.textContent = room;
      }
    }
  });
  draw('home');
}
