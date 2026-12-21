import { CONFIG } from '../config/config.js';
import { coinSvg, chestSvg, trophySvg } from './icons.js';
import { L, roadLabel, arenaName } from '../core/i18n.js';
import { arenaThumb } from '../entities/court.js';

const giftText = (r) => [r.coins ? `${r.coins} ${coinSvg(16)}` : '', r.chest ? `${r.count ?? 1}× ${chestSvg(r.chest, 22)}` : ''].filter(Boolean).join(' + ');

// Horizontal scrollable Brawl Stars-style Trophy Road milestone modal.
export function showTrophyRoad(parent, profile, sound) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel trophy-panel">
      <h3>${trophySvg(34)} ${L('KUPA & ARENA YOLU', 'TROPHY & ARENA ROAD')}</h3>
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
    const next = profile.nextArena;
    const nextHtml = next
      ? `<div class="tr-next" style="background-image:url(${arenaThumb(next)})"><span>${L('SIRADAKİ ARENA', 'NEXT ARENA')}</span>
          <b>${arenaName(next.id, next.name)}</b><em>${trophySvg(16)} ${profile.trophies} / ${next.trophies}</em>
          <i style="width:${Math.min(100, (profile.trophies / next.trophies) * 100)}%"></i></div>`
      : `<div class="tr-next all"><b>${L('BÜTÜN ARENALAR AÇIK! 🏆', 'EVERY ARENA IS OPEN! 🏆')}</b></div>`;
    body.innerHTML = `
      <div class="tr-head">
        <span>${L('Maç kazan, kupa topla: yeni arenalar ve ödüller açılır. Üst arenalarda daha çok altın kazanırsın!', 'Win matches, collect trophies: new arenas and rewards open. Higher arenas pay more coins!')}</span>
        <b class="coin-pill">${trophySvg(22)} ${profile.trophies}</b>
      </div>
      ${nextHtml}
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
          if (m.arena) {
            const open = profile.trophies >= m.goal;
            return `<div class="tr-card arena-gate ${open ? 'open' : ''} ${m.ready ? 'ready' : ''} ${m.claimed ? 'done' : ''}" style="background-image:url(${arenaThumb(m.arena)})">
            <div class="tr-goal">${m.goal} 🏆</div>
            <div class="gate-tag">${open ? L('ARENA AÇIK', 'ARENA OPEN') : `🔒 ${L('ARENA', 'ARENA')}`}</div>
            <div class="gate-name">${arenaName(m.arena.id, m.arena.name)}</div>
            <div class="gate-mul">${L('ALTIN', 'COINS')} ×${m.arena.coinMul}</div>
            <div class="tr-lbl">${giftText(m.reward)}</div>
            ${btn}
          </div>`;
          }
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
  // The badge promised a reward: open right at it.
  body.querySelector('.tr-card.ready')?.scrollIntoView({ block: 'center' });
}
