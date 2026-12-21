import { LEAGUES } from '../core/profile.js';
import { coinSvg, chestSvg, trophySvg } from './icons.js';
import { leagueIco } from './art.js';
import { showLeagueUp } from './celebrate.js';
import { L, leagueShort } from '../core/i18n.js';

const AI_RIVALS = [
  ['KING_SLAYER', 1.35],
  ['VOLLEY_PRO', 1.18],
  ['SPIKE_BOSS', 1.05],
  ['SAND_NINJA', 0.92],
  ['CYBER_ACE', 0.82],
  ['FROST_YETI', 0.7],
  ['BLAZE_REX', 0.55],
  ['CAPTAIN_7', 0.42],
  ['ROOKIE_BLOB', 0.25],
];

// Amateur -> Champion League Tiers & 10-Player Standings Table (Kafa Topu 2 223s style!).
export function showLeague(parent, profile, sound, hero) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel league-panel">
      <h3>${trophySvg(32)} ${L('LİG SIRALAMASI', 'LEAGUE STANDINGS')}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body"></div>
    </div>`;
  parent.appendChild(wrap);
  const body = wrap.querySelector('.panel-body');

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape' && !document.querySelector('.ce')) close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });

  const draw = () => {
    const cur = profile.currentLeague();
    const base = Math.max(40, cur.min + 60);
    const rows = [
      { name: profile.name, trophies: profile.trophies, me: true },
      ...AI_RIVALS.map(([name, mul], i) => ({
        name,
        trophies: Math.max(5, Math.round(base * mul + ((i * 13) % 19))),
        me: false,
      })),
    ].sort((a, b) => b.trophies - a.trophies);

    body.innerHTML = `
      <div class="lg-tiers">
        ${LEAGUES.map((lg) => {
          const reached = profile.trophies >= lg.min;
          const claimed = profile.claimedLeagues.has(lg.id);
          const ready = lg.reward && reached && !claimed;
          const prize = !lg.reward ? L('BAŞLANGIÇ', 'STARTER')
            : claimed ? `✔ ${L('ALINDI', 'CLAIMED')}`
              : ready ? `<button class="claim" data-lg="${lg.id}">${L('AL!', 'CLAIM!')}</button>`
                : lg.reward.chest ? `${chestSvg(lg.reward.chest, 20)}` : `${lg.reward.coins} ${coinSvg(14)}`;
          return `<div class="lg-tier ${cur.id === lg.id ? 'cur' : ''} ${reached ? 'on' : ''}" style="--lc:${lg.color}">
            <div class="lg-ico">${leagueIco(lg)}</div>
            <div class="lg-nm">${leagueShort(lg)}</div>
            <div class="lg-min">${lg.min}+ 🏆</div>
            <div class="lg-prz">${prize}</div>
          </div>`;
        }).join('')}
      </div>
      <div class="lg-table">
        ${rows.map((r, idx) => `
          <div class="lg-row ${r.me ? 'me' : ''}">
            <b class="lg-rk">#${idx + 1}</b>
            <span class="lg-who">${r.name}${r.me ? L(' (SEN)', ' (YOU)') : ''}</span>
            <b class="lg-tr">${trophySvg(16)} ${r.trophies}</b>
          </div>`).join('')}
      </div>`;
  };

  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lg]');
    const i = LEAGUES.findIndex((lg) => lg.id === b?.dataset.lg);
    if (i < 1) return;
    const lg = LEAGUES[i];
    showLeagueUp({ from: LEAGUES[i - 1], to: lg, prizes: [lg.reward], hero, sound, onDone: () => { if (profile.claimLeague(lg.id)) draw(); } });
  });

  draw();
}
