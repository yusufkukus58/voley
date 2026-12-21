import { TRAININGS, TRAINING_MAX, trainingCost } from '../config/powers.js';
import { coinSvg } from './icons.js';
import { ico } from './art.js';
import { L } from '../core/i18n.js';

// Trainings (Kafa Topu style power-up levels): spend coins, every hero gets stronger for good.
export function showTraining(parent, profile, sound) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel train-panel">
      <h3>${ico('💪')} ${L('GÜÇLENDİRME', 'TRAINING')}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body"></div>
    </div>`;
  parent.appendChild(wrap);
  const body = wrap.querySelector('.panel-body');

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape') close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });

  const draw = (justUp) => {
    body.innerHTML = `
      <div class="tr-head">
        <span>${L('Buradaki seviyeler bütün kahramanlarında geçerli ve kalıcıdır.', 'These levels are permanent and work with every hero.')}</span>
        <b class="coin-pill">${coinSvg(20)} ${profile.coins}</b>
      </div>
      <div class="train-grid">${TRAININGS.map((t) => {
        const lv = profile.trainingLevel(t.id);
        const max = lv >= TRAINING_MAX;
        const pips = Array.from({ length: TRAINING_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
        return `<div class="train ${max ? 'max' : ''} ${justUp === t.id ? 'up' : ''}">
          <span class="train-ico">${ico(t.icon)}</span>
          <div class="train-main">
            <div class="train-name"><b>${L(...t.name)}</b><em>${L('SV', 'LV')} ${lv}</em></div>
            <small>${L(...t.desc)}</small>
            <div class="train-pips">${pips}</div>
          </div>
          ${max ? `<b class="ach-done">${L('MAKS', 'MAX')} ✔</b>`
            : `<button class="claim ${profile.canTrain(t.id) ? '' : 'off'}" data-id="${t.id}">${trainingCost(lv)} ${coinSvg(16)}</button>`}
        </div>`;
      }).join('')}</div>`;
  };

  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    if (profile.train(b.dataset.id)) { sound('powerup'); draw(b.dataset.id); return; }
    b.classList.remove('nope');
    void b.offsetWidth;
    b.classList.add('nope');
  });
  draw();
}
