import { friends } from '../core/friends.js';
import { StrangerLink } from '../core/finder.js';
import { onlineMe } from './onlinePanel.js';
import { blobById } from '../core/setup.js';
import { L } from '../core/i18n.js';
import { esc } from './page.js';

const RING = 20000; // a call rings this long
// Calls in both directions, wherever the menu is. onStart(link): both are connected, the match may begin.
export function setupCalls({ profile, setup, portraits, sound, onStart, free }) {
  let card = null; // { wrap, code, mine, timer }
  let link = null;

  const close = () => { clearTimeout(card?.timer); card?.wrap.remove(); card = null; };
  const open = (code, mine, html) => {
    close();
    const wrap = document.createElement('div');
    wrap.className = 'panel-wrap call-wrap';
    wrap.innerHTML = `<div class="panel call-panel"><h3>⚡ ${L('MAÇ', 'MATCH')}</h3><div class="panel-body">${html}</div></div>`;
    document.body.appendChild(wrap);
    card = { wrap, code, mine };
    wrap.addEventListener('click', (e) => { const act = e.target.closest('[data-do]')?.dataset.do; if (act) press(act); });
  };
  const face = (p) => `<img src="${portraits[blobById(p.hero).id] ?? ''}" alt="">`;
  const button = (act, text, cls = '') => `<button class="claim ${cls}" data-do="${act}">${text}</button>`;
  const tell = (text) => {
    open('', false, `<p>${text}</p><div class="call-btns">${button('close', L('TAMAM', 'OK'))}</div>`);
    card.timer = setTimeout(close, 3500);
  };

  addEventListener('friendcall', ({ detail: f }) => {
    open(f.code, true, `${face(f)}<p><b>${esc(f.name)}</b><br><i class="spin"></i>${L('Çağrılıyor…', 'Calling…')}</p><div class="call-btns">${button('stop', L('VAZGEÇ', 'CANCEL'), 'no')}</div>`);
    friends.say({ t: 'call', code: f.code });
    card.timer = setTimeout(() => { friends.say({ t: 'stop' }); tell(L('Arkadaşın cevap vermedi.', 'Your friend did not answer.')); }, RING);
  });

  const press = (act) => {
    if (act === 'stop') friends.say({ t: 'stop' });
    if (act === 'deny') friends.say({ t: 'deny', code: card.code });
    if (act === 'leave') { link?.close(); link = null; }
    if (act === 'take') {
      friends.say({ t: 'take', code: card.code });
      card.mine = true; // this window plays, should the game be open twice
      card.wrap.querySelector('.call-btns').innerHTML = '<i class="spin"></i>';
      clearTimeout(card.timer);
      card.timer = setTimeout(() => tell(L('Bağlantı kurulamadı. Tekrar deneyin.', 'Could not connect. Try again.')), 6000);
      return;
    }
    close();
  };

  const meet = (room) => {
    // Whatever was open (chests, looking for a rival) makes room for the match.
    document.querySelectorAll('.panel-wrap:not(.call-wrap) .panel-x').forEach((x) => x.click());
    open('', true, `<p><i class="spin"></i>${L('Bağlanıyor…', 'Connecting…')}</p><div class="call-btns">${button('leave', L('VAZGEÇ', 'CANCEL'), 'no')}</div>`);
    const failed = () => { link = null; tell(L('Bağlantı kurulamadı. Tekrar deneyin.', 'Could not connect. Try again.')); };
    link = new StrangerLink(onlineMe(profile, setup), {
      ready: () => { const l = link; link = null; close(); onStart(l); },
      error: failed,
      nobody: failed,
    }, room);
    link.open();
  };

  friends.listen((kind, m) => {
    if (kind === 'call') {
      const f = friends.list.find((x) => x.code === m.code);
      if (!f || card || !free()) { friends.say({ t: 'deny', code: m.code }); return; }
      sound('powerup');
      open(m.code, false, `${face(f)}<p><b>${esc(f.name)}</b><br>${L('seni maça çağırıyor!', 'is calling you into a match!')}</p><div class="call-btns">${button('take', L('KABUL ET', 'ACCEPT'))}${button('deny', L('ŞİMDİ OLMAZ', 'NOT NOW'), 'no')}</div>`);
      card.timer = setTimeout(close, RING + 2000);
    } else if (kind === 'stop' && card?.code === m.code && !link) close();
    else if (kind === 'deny' && card?.mine && card.code === m.code) tell(L('Arkadaşın şu an oynayamıyor.', 'Your friend cannot play right now.'));
    else if (kind === 'meet') { if (card?.mine) meet(m.room); else close(); }
  });
}
