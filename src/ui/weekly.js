import { CONFIG } from '../config/config.js';
import { WEEKLY, WEEKLY_EVENTS, WEEKLY_STEPS, WEEKLY_TOP, weeklyEvent } from '../config/weekly.js';
import { TWISTS } from '../config/story.js';
import { ballSkinById } from '../entities/ballSkins.js';
import { blobById, arenaById } from '../core/setup.js';
import { ballPicture } from './portraits.js';
import { coinSvg, chestSvg } from './icons.js';
import { ico } from './art.js';
import { L, blobName, chestName, ballName } from '../core/i18n.js';
import './weekly.css';

const star = '<i class="wk-star">★</i>';
// '🌙 AY' → 'AY'
const ballLabel = (id) => ballName(ballSkinById(id)).split(' ').slice(1).join(' ');
const picture = (id, models) => `<img class="wk-ball" src="${ballPicture(ballSkinById(id), models) ?? ''}" alt="" draggable="false">`;

// "2 GÜN 5 SAAT"
function timeLeft(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d) return L(`${d} GÜN ${h % 24} SAAT`, `${d}D ${h % 24}H`);
  return h ? L(`${h} SAAT ${m % 60} DK`, `${h}H ${m % 60}M`) : L(`${m} DK`, `${m}M`);
}

const colors = (ev) => `--a:${ev.sky[0]};--b:${ev.sky[1]}`;

// The event's tile beside the PLAY button.
export function weekTileHtml(profile, models) {
  const { week, stars, plays } = profile.weeklyNow;
  const ev = weeklyEvent(week);
  return `<span class="wk-tile" style="${colors(ev)}">
    ${picture(ev.ball, models)}
    <em>${stars >= WEEKLY_TOP ? `✔ ${L('TAMAM', 'DONE')}` : `${star} ${stars}/${WEEKLY_TOP}`}</em>
    <span class="grp-txt"><b>${L(...ev.name)}</b><small>${L('HAFTALIK ETKİNLİK', 'WEEKLY EVENT')}</small></span>
    ${plays < 0 ? `<span class="wk-new">${L('YENİ', 'NEW')}</span>` : ''}</span>`;
}

function prizeHtml(s, ev, models) {
  if (s.ball) return `${picture(ev.ball, models)}<span>${L('ÖZEL TOP', 'SPECIAL BALL')}</span>`;
  if (s.chest) return `${chestSvg(s.chest, 34)}<span>${chestName(s.chest, CONFIG.chests[s.chest].name)}</span>`;
  return `${coinSvg(28)}<span>${s.coins}</span>`;
}

// The row on the result card. gain: what Profile.addWeekly gave.
export function weeklyRow(ev, gain, models) {
  const pct = (n) => `${(n / WEEKLY_TOP) * 100}%`;
  const won = gain.steps.map((s) => (s.ball
    ? `<span>${picture(s.ball, models)} ${L(`${ballLabel(s.ball)} TOPU SENİN!`, `${ballLabel(s.ball)} BALL IS YOURS!`)}</span>`
    : s.chest ? `<span>${chestSvg(s.chest, 24)} +1 ${chestName(s.chest, CONFIG.chests[s.chest].name)}</span>`
      : `<span>${coinSvg(18)} +${s.coins}</span>`)).join('');
  return `<div class="sum-week ${won ? 'up' : ''}" style="${colors(ev)};--from:${pct(gain.from)};--to:${pct(gain.to)}">
    <div><small>${L(...ev.name)}</small><em>${gain.to > gain.from ? `+${gain.to - gain.from} ${star}` : ''} ${gain.to}/${WEEKLY_TOP}</em></div>
    <div class="wk-bar"><i></i></div>
    ${won ? `<div class="wk-won">${won}</div>` : ''}</div>`;
}

// This week's event: its rules, the ball to win, the star path, play.
export function showWeekly(parent, { profile, setup, portraits, sound, models, rival, onPlay, onEquip }) {
  const { week, stars } = profile.weeklyNow;
  const ev = weeklyEvent(week);
  const next = weeklyEvent(week + 1);
  const owned = profile.owns(ev.ball);
  const nextStep = WEEKLY_STEPS.find((s) => stars < s.at);
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel week-panel" style="${colors(ev)}">
      <button class="panel-x">✕</button>
      <div class="panel-body">
        <div class="wk-top" style="--pic:url(${new URL(arenaById(ev.arena).texture, document.baseURI).href})">
          <div class="wk-what">
            <span class="wk-left">${L('HAFTALIK ETKİNLİK', 'WEEKLY EVENT')} · ⏳ ${timeLeft(profile.weekLeft)}</span>
            <h3>${L(...ev.name)}</h3>
            ${ev.rules.map((id) => `<p>${ico(TWISTS[id].icon)} <span>${L(...TWISTS[id].desc)}</span></p>`).join('')}
          </div>
          <div class="wk-prize"><i class="wk-rays"></i>${picture(ev.ball, models)}
            <b>${L(`${ballLabel(ev.ball)} TOPU`, `${ballLabel(ev.ball)} BALL`)}</b>
            <div class="wk-equip"></div></div>
        </div>
        <div class="wk-path">
          <div class="wk-bar"><i style="width:${(stars / WEEKLY_TOP) * 100}%"></i></div>
          ${WEEKLY_STEPS.map((s) => `
            <div class="wk-step ${stars >= s.at ? 'on' : ''} ${s === nextStep ? 'next' : ''}" style="left:${(s.at / WEEKLY_TOP) * 100}%">
              <div class="wk-box">${prizeHtml(s.ball && owned && stars < s.at ? { chest: WEEKLY.ballAgain } : s, ev, models)}</div>
              <b>${stars >= s.at ? '✔' : s.at}</b></div>`).join('')}
        </div>
        <div class="wk-go">
          <div class="wk-how"><b>${star} ${stars} / ${WEEKLY_TOP}</b>
            <small>${L(`Kazan +${WEEKLY.win} · Kaybet +${WEEKLY.lose}`, `Win +${WEEKLY.win} · Lose +${WEEKLY.lose}`)}</small></div>
          <button class="claim big">${L('OYNA ▶', 'PLAY ▶')}</button>
          <div class="wk-rival"><img src="${portraits[rival] ?? ''}" alt=""><small>${L('RAKİP', 'RIVAL')}<b>${blobName(blobById(rival))}</b></small></div>
        </div>
        <p class="wk-next">${L(`Pazartesi sıradaki: ${next.name[0]}. Bu top ${WEEKLY_EVENTS.length} hafta sonra yine gelir.`,
    `Next Monday: ${next.name[1]}. This ball is back in ${WEEKLY_EVENTS.length} weeks.`)}</p>
      </div>
    </div>`;
  parent.appendChild(wrap);

  // Won already: put the ball on right here.
  const drawEquip = () => {
    const on = setup.ball === ev.ball;
    wrap.querySelector('.wk-equip').innerHTML = !owned ? `<span>${star} ${WEEKLY_TOP}</span>`
      : on ? `<span>✔ ${L('TAKILI', 'IN USE')}</span>` : `<button>${L('BU TOPLA OYNA', 'USE THIS BALL')}</button>`;
  };
  drawEquip();

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape') close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
    else if (e.target.closest('.claim')) { sound('whoosh'); close(); onPlay(); }
    else if (e.target.closest('.wk-equip button')) { setup.ball = ev.ball; sound('powerup'); onEquip(); drawEquip(); }
  });
}
