import { L } from '../core/i18n.js';
import './finale.css';

// Film bars and captions over the replay and the podium (core/finale.js). While it is open,
// body.cine hides the match HUD and the touch buttons.
export function createCinema() {
  const el = document.createElement('div');
  el.id = 'cinema';
  el.className = 'hidden';
  document.body.appendChild(el);
  let timer = 0;

  const open = (kind, color, html) => {
    clearTimeout(timer);
    el.className = kind;
    el.style.setProperty('--c', color);
    el.innerHTML = `<i class="wipe"></i><i class="bar top"></i><i class="bar bottom"></i>${html}<span class="skip">${L('GEÇ', 'SKIP')} ▶▶</span>`;
    document.body.classList.add('cine');
  };
  const face = (src) => (src ? `<img src="${src}" alt="">` : '');

  return {
    replay({ title, name, color, portrait }) {
      open('replay', color, `<div class="tag"><b><i></i>${L('TEKRAR', 'REPLAY')}</b><span>${title}</span></div>
        <div class="who">${face(portrait)}<b></b></div>`);
      el.querySelector('.who b').textContent = name;
    },
    podium({ name, color, portrait }) {
      open('podium', color, `<div class="champ">${face(portrait)}<div><small>${L('🏆 MAÇIN GALİBİ', '🏆 MATCH WINNER')}</small><b></b></div></div>`);
      el.querySelector('.champ b').textContent = name;
    },
    hide() {
      document.body.classList.remove('cine');
      if (el.classList.contains('hidden')) return;
      el.classList.add('out');
      clearTimeout(timer);
      timer = setTimeout(() => { el.className = 'hidden'; el.innerHTML = ''; }, 260);
    },
  };
}
