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

export function showAchievements(parent, profile, sound) {
  const { body } = panel(parent, `${medalSvg(32)} ${L('MADALYALAR', 'ACHIEVEMENTS')} <span class="ach-total"></span>`, 'ach-panel');
  const total = body.parentElement.querySelector('.ach-total');
  const draw = () => {
    const list = profile.achievements();
    const got = list.reduce((s, a) => s + a.tier, 0);
    total.textContent = `★ ${got} / ${list.reduce((s, a) => s + a.tiers.length, 0)}`;
    // Ready ones first, then the ones in progress, finished ones last.
    const rank = (a) => (a.ready ? 0 : a.tier >= a.tiers.length ? 2 : 1);
    body.innerHTML = [...list].sort((a, b) => rank(a) - rank(b)).map((a) => {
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
  });
  draw();
}

// One day of the calendar: its picture and a short line.
const dayArt = (r, size) => (r.chest ? chestSvg(r.chest, size + 6) : coinSvg(size));
const dayText = (r) => [r.chest ? `${r.count ?? 1}×` : '', r.coins ? `${r.coins}` : ''].filter(Boolean).join(' + ');

// 21-day calendar: 3 weeks, every 7th day is a big one. Missing a day starts over.
// openChest(kind): opens a chest or card pack just won, with its show.
export function showDaily(parent, profile, sound, openChest) {
  const { body, close } = panel(parent, `${giftSvg(34)} ${L('21 GÜNLÜK ÖDÜL TAKVİMİ', '21-DAY REWARD CALENDAR')}`, 'daily-panel');
  const day = profile.dailyReady;
  const streak = day ? day - 1 : profile.daily.streak;
  const weeks = [0, 1, 2].map((w) => CONFIG.daily.slice(w * 7, w * 7 + 7));
  body.innerHTML = `
    <div class="cal">${weeks.map((wk, w) => `
      <div class="week"><span class="wk">${L(`${w + 1}. HAFTA`, `WEEK ${w + 1}`)}</span>
        <div class="days">${wk.map((r, k) => {
          const i = w * 7 + k;
          return `<div class="day ${k === 6 ? 'big' : ''} ${i < streak ? 'taken' : ''} ${day && i === day - 1 ? 'today' : ''}">
            <small>${L(`${i + 1}. GÜN`, `DAY ${i + 1}`)}</small><b>${dayArt(r, k === 6 ? 36 : 28)}</b><span>${dayText(r)}</span></div>`;
        }).join('')}</div></div>`).join('')}</div>
    <p>${day ? L(`Seri: ${day}. gün! Bir gün kaçırırsan baştan başlar.`, `Streak: day ${day}! Miss a day and it starts over.`)
      : L('Bugünkü ödülünü aldın. Yarın görüşürüz!', 'Already taken today. See you tomorrow!')}</p>
    ${day ? `<button class="claim big">${L('AL', 'CLAIM')} ${dayText(CONFIG.daily[day - 1])} ${dayArt(CONFIG.daily[day - 1], 22)}</button>` : ''}`;
  body.querySelector('.today')?.scrollIntoView({ block: 'center' });
  body.querySelector('.claim')?.addEventListener('click', () => {
    const r = profile.claimDaily();
    if (!r) return;
    sound('win');
    body.querySelector('.today')?.classList.replace('today', 'taken');
    body.querySelector('.claim').remove();
    setTimeout(() => { close(); if (r.chest) openChest?.(r.chest); }, r.chest ? 700 : 1100);
  });
}
