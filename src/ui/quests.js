import { CONFIG } from '../config/config.js';
import { coinSvg, chestSvg, questSvg } from './icons.js';
import { L, questTitle, chestName } from '../core/i18n.js';

// Daily 3 Mini Quests + 3/3 Grand Bonus Gold Chest (Kafa Topu 2 181s style!).
export function showQuests(parent, profile, sound) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel quest-panel">
      <h3>${questSvg(30)} ${L('GÜNLÜK GÖREVLER', 'DAILY QUESTS')}</h3>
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
    const list = profile.dailyQuests();
    const doneCount = list.filter((q) => q.have >= q.goal).length;
    const grandClaimed = !!profile.quests.grandClaimed;
    const grandReady = profile.grandQuestReady;
    const grandBtn = grandClaimed
      ? `<b class="ach-done">✔ ${L('ALINDI', 'CLAIMED')}</b>`
      : grandReady
        ? `<button class="claim" data-grand="1">${L('AL', 'CLAIM')} ${chestSvg('gold', 22)} ${L('ALTIN SANDIK!', 'GOLD CHEST!')}</button>`
        : `<b class="ach-prize">${doneCount} / 3 ${L('BİTTİ', 'DONE')}</b>`;

    body.innerHTML = `
      <div class="ach grand-box ${grandReady ? 'ready' : ''}">
        <div class="ach-icon">${chestSvg('gold', 44)}</div>
        <div class="ach-main">
          <div class="ach-name">🎁 ${L('GÜNLÜK BÜYÜK ÖDÜL · ALTIN SANDIK', 'DAILY GRAND BONUS · GOLD CHEST')}</div>
          <div class="ach-desc">${L(`Bugünkü 3 görevi tamamla (${doneCount}/3)`, `Complete all 3 daily quests today (${doneCount}/3)`)}</div>
          <div class="ach-bar"><i style="width:${(doneCount / 3) * 100}%"></i></div>
        </div>
        ${grandBtn}
      </div>
      ${list.map((q) => {
        const frac = Math.min(1, q.have / q.goal);
        const rewardBadge = q.reward.chest
          ? `${chestSvg(q.reward.chest, 24)} ${chestName(q.reward.chest, CONFIG.chests[q.reward.chest].name)}`
          : `${q.reward.coins} ${coinSvg(16)}`;
        const btn = q.claimed
          ? `<b class="ach-done">✔ ${L('TAMAM', 'DONE')}</b>`
          : q.ready
            ? `<button class="claim" data-q="${q.id}">${L('AL', 'CLAIM')} ${rewardBadge}</button>`
            : `<b class="ach-prize coin-pill">${rewardBadge}</b>`;
        return `<div class="ach ${q.ready ? 'ready' : ''}">
          <div class="ach-icon">${q.icon}</div>
          <div class="ach-main">
            <div class="ach-name">${questTitle(q.id, q.title)}</div>
            <div class="ach-desc">${Math.min(q.have, q.goal)} / ${q.goal}</div>
            <div class="ach-bar"><i style="width:${frac * 100}%"></i></div>
          </div>
          ${btn}
        </div>`;
      }).join('')}`;
  };

  body.addEventListener('click', (e) => {
    const gBtn = e.target.closest('[data-grand]');
    if (gBtn && profile.claimGrandQuest()) {
      sound('win');
      draw();
      return;
    }
    const b = e.target.closest('[data-q]');
    if (b && profile.claimQuest(b.dataset.q)) {
      sound('win');
      draw();
    }
  });

  draw();
}
