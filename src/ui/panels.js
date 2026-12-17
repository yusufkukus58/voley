import { CONFIG } from '../config/config.js';
import { coinSvg, giftSvg, medalSvg, chestSvg } from './icons.js';
import { L, achName, achDesc } from '../core/i18n.js';

// Pop-up panels over the lobby: achievements and the daily gift (with glossy vector icons).
function panel(parent, title, cls) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `<div class="panel ${cls}"><h3>${title}</h3><button class="panel-x">✕</button><div class="panel-body"></div></div>`;
  parent.appendChild(wrap);
  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape') close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });
  return { body: wrap.querySelector('.panel-body'), close };
}

function popCoins(el, coins) {
  const t = document.createElement('div');
  t.className = 'coin-burst';
  t.innerHTML = `+${coins} ${coinSvg(34)}`;
  el.appendChild(t);
  setTimeout(() => t.remove(), 900);
}

export function showAchievements(parent, profile, sound) {
  const { body } = panel(parent, `${medalSvg(32)} ${L('MADALYALAR', 'ACHIEVEMENTS')}`, 'ach-panel');
  const draw = () => {
    body.innerHTML = profile.achievements().map((a) => {
      const done = a.tier >= a.tiers.length;
      const goal = a.tiers[Math.min(a.tier, a.tiers.length - 1)];
      const frac = done ? 1 : Math.min(1, a.have / goal);
      const stars = a.tiers.map((_, k) => `<i class="${k < a.tier ? 'on' : ''}">★</i>`).join('');
      const btn = done ? `<b class="ach-done">✔ ${L('TAMAM', 'DONE')}</b>`
        : a.ready ? `<button class="claim" data-id="${a.id}">${L('AL', 'CLAIM')} ${a.coins[a.tier]} ${coinSvg(16)}</button>`
        : `<b class="ach-prize">${a.coins[a.tier]} ${coinSvg(16)}</b>`;
      return `<div class="ach ${a.ready ? 'ready' : ''}">
        <div class="ach-icon">${a.icon}</div>
        <div class="ach-main"><div class="ach-name">${achName(a)} <span class="ach-stars">${stars}</span></div>
          <div class="ach-desc">${achDesc(a)} · ${Math.min(a.have, goal)} / ${goal}</div>
          <div class="ach-bar"><i style="width:${frac * 100}%"></i></div></div>
        ${btn}</div>`;
    }).join('');
  };
  body.addEventListener('click', (e) => {
    const b = e.target.closest('.claim');
    if (!b) return;
    const coins = profile.claim(b.dataset.id);
    if (!coins) return;
    sound('powerup');
    draw();
    popCoins(body, coins);
  });
  draw();
}

export function showDaily(parent, profile, sound) {
  const { body, close } = panel(parent, `${giftSvg(34)} ${L('GÜNLÜK HEDİYE', 'DAILY GIFT')}`, 'daily-panel');
  const day = profile.dailyReady;
  const streak = day ? day - 1 : profile.daily.streak;
  body.innerHTML = `
    <div class="days">${CONFIG.daily.map((c, i) => `
      <div class="day ${i < streak ? 'taken' : ''} ${day && i === day - 1 ? 'today' : ''}">
        <small>${L(`${i + 1}. GÜN`, `DAY ${i + 1}`)}</small>
        <b>${i === CONFIG.daily.length - 1 ? chestSvg('gold', 40) : coinSvg(34)}</b>
        <span>${c}</span>
      </div>`).join('')}</div>
    <p>${day ? L('Her gün gel, daha büyük ödüller kap!', 'Come back every day for bigger rewards!') : L('Bugünkü ödülünü aldın. Yarın görüşürüz!', 'Already taken today. See you tomorrow!')}</p>
    ${day ? `<button class="claim big">${L('AL', 'CLAIM')} ${CONFIG.daily[day - 1]} ${coinSvg(22)}</button>` : ''}`;
  body.querySelector('.claim')?.addEventListener('click', () => {
    const coins = profile.claimDaily();
    sound('win');
    popCoins(body, coins);
    body.querySelector('.today')?.classList.replace('today', 'taken');
    body.querySelector('.claim').remove();
    setTimeout(close, 900);
  });
}
