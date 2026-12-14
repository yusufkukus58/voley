import { CONFIG } from '../config/config.js';

// Pop-up panels over the lobby: achievements and the daily gift.
// Styles live in index.html.

// A dimmed overlay with a card; closes on ✕, a click outside, or Escape.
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

// Coin burst text where a reward was claimed.
function popCoins(el, coins) {
  const t = document.createElement('div');
  t.className = 'coin-burst';
  t.textContent = `+${coins} 🪙`;
  el.appendChild(t);
  setTimeout(() => t.remove(), 900);
}

export function showAchievements(parent, profile, sound) {
  const { body } = panel(parent, '🏅 ACHIEVEMENTS', 'ach-panel');
  const draw = () => {
    body.innerHTML = profile.achievements().map((a) => {
      const done = a.tier >= a.tiers.length;
      const goal = a.tiers[Math.min(a.tier, a.tiers.length - 1)];
      const frac = done ? 1 : Math.min(1, a.have / goal);
      const stars = a.tiers.map((_, k) => `<i class="${k < a.tier ? 'on' : ''}">★</i>`).join('');
      const btn = done ? '<b class="ach-done">✔ DONE</b>'
        : a.ready ? `<button class="claim" data-id="${a.id}">CLAIM ${a.coins[a.tier]} 🪙</button>`
        : `<b class="ach-prize">${a.coins[a.tier]} 🪙</b>`;
      return `<div class="ach ${a.ready ? 'ready' : ''}">
        <div class="ach-icon">${a.icon}</div>
        <div class="ach-main"><div class="ach-name">${a.name} <span class="ach-stars">${stars}</span></div>
          <div class="ach-desc">${a.desc} · ${Math.min(a.have, goal)} / ${goal}</div>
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
  const { body, close } = panel(parent, '🎁 DAILY GIFT', 'daily-panel');
  const day = profile.dailyReady;
  const streak = day ? day - 1 : profile.daily.streak; // days already taken in this streak
  body.innerHTML = `
    <div class="days">${CONFIG.daily.map((c, i) => `
      <div class="day ${i < streak ? 'taken' : ''} ${day && i === day - 1 ? 'today' : ''}">
        <small>DAY ${i + 1}</small><b>${i === CONFIG.daily.length - 1 ? '💰' : '🪙'}</b><span>${c}</span></div>`).join('')}</div>
    <p>${day ? 'Come back every day for bigger gifts!' : 'Already taken today. See you tomorrow!'}</p>
    ${day ? `<button class="claim big">CLAIM ${CONFIG.daily[day - 1]} 🪙</button>` : ''}`;
  body.querySelector('.claim')?.addEventListener('click', () => {
    const coins = profile.claimDaily();
    sound('win');
    popCoins(body, coins);
    body.querySelector('.today')?.classList.replace('today', 'taken');
    body.querySelector('.claim').remove();
    setTimeout(close, 900);
  });
}
