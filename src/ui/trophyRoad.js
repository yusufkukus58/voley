import { CONFIG } from '../config/config.js';
import { coinSvg, chestSvg, trophySvg } from './icons.js';
import { L, roadLabel } from '../core/i18n.js';

// Horizontal scrollable Brawl Stars-style Trophy Road milestone modal.
export function showTrophyRoad(parent, profile, sound) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel trophy-panel">
      <h3>${trophySvg(34)} ${L('KUPA YOLU', 'TROPHY ROAD')}</h3>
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

  const draw = () => {
    const road = profile.trophyRoad();
    const maxGoal = road[road.length - 1]?.goal ?? 900;
    const pct = Math.min(100, Math.round((profile.trophies / maxGoal) * 100));
    body.innerHTML = `
      <div class="tr-head">
        <span>${L('Bot, 2v2 ve Turnuva kazanarak Kupa Yolunda ilerle!', 'Win Bot, 2v2 & Tournament matches to climb the Trophy Road!')}</span>
        <b class="coin-pill">${trophySvg(22)} ${profile.trophies}</b>
      </div>
      <div class="tr-bar"><i style="width:${pct}%"></i><span>${profile.trophies} / ${maxGoal} 🏆</span></div>
      <div class="tr-list">
        ${road.map((m) => {
          const art = m.icon === 'bronze' || m.icon === 'gold' || m.icon === 'mega'
            ? chestSvg(m.icon, 48)
            : m.icon === '🪙' ? coinSvg(44) : `<span class="tr-emo">${m.icon}</span>`;
          const btn = m.claimed
            ? `<b class="ach-done">✔ ${L('ALINDI', 'CLAIMED')}</b>`
            : m.ready
              ? `<button class="claim" data-tr="${m.id}">${L('AL!', 'CLAIM!')}</button>`
              : `<b class="tr-lock">${m.goal} 🏆</b>`;
          return `<div class="tr-card ${m.ready ? 'ready' : ''} ${m.claimed ? 'done' : ''}">
            <div class="tr-goal">${m.goal} 🏆</div>
            <div class="tr-art">${art}</div>
            <div class="tr-lbl">${roadLabel(m)}</div>
            ${btn}
          </div>`;
        }).join('')}
      </div>`;
  };

  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-tr]');
    if (!b) return;
    if (profile.claimTrophy(b.dataset.tr)) {
      sound('win');
      draw();
    }
  });

  draw();
}
