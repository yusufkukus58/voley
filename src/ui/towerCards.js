import { art, ico } from './art.js';
import { L } from '../core/i18n.js';

// Tower: full-screen choice of 1 out of 3 cards between floors (click, or keys 1-3).
// Resolves with the picked card's id. Styles live in index.html.
export function pickCard(offer, owned, floor, sound) {
  const el = document.createElement('div');
  el.id = 'tower-pick';
  const bg = art('tower/bg');
  const tower = art('tower/tower');
  if (bg) el.style.backgroundImage = `linear-gradient(rgba(12,10,30,.45), rgba(12,10,30,.7)), url(${bg})`;
  el.innerHTML = `
    ${tower ? `<img class="tc-tower" src="${tower}" alt="">` : ''}
    <h2>${ico('🗼')} ${L('KART SEÇ', 'PICK A CARD')}</h2>
    <p>${L(`${floor}. kata çıkıyorsun. Kart, tırmanış bitene kadar sende kalır.`, `Next: floor ${floor}. Cards last for the whole run.`)}</p>
    <div class="tc-row">${offer.map((c, i) => `
      <button class="tc" data-id="${c.id}" style="--d:${i * 0.08}s">
        <i class="tc-key">${i + 1}</i>
        <span class="tc-ico">${ico(c.icon)}</span>
        <b>${L(...c.name)}</b>
        <small>${L(...c.desc)}</small>
        ${c.max > 1 ? `<em>${owned[c.id] ?? 0}/${c.max}</em>` : ''}
      </button>`).join('')}</div>`;
  document.body.appendChild(el);
  sound('whoosh');

  return new Promise((resolve) => {
    let done = false;
    const choose = (id) => {
      if (done || !id) return;
      done = true;
      removeEventListener('keydown', onKey);
      sound('powerup');
      el.querySelector(`[data-id="${id}"]`).classList.add('picked');
      setTimeout(() => { el.remove(); resolve(id); }, 380);
    };
    const onKey = (e) => {
      const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (n >= 0) choose(offer[n]?.id);
    };
    // Ignore the click / key that opened this screen.
    setTimeout(() => {
      addEventListener('keydown', onKey);
      el.addEventListener('click', (e) => choose(e.target.closest('.tc')?.dataset.id));
    }, 250);
  });
}
