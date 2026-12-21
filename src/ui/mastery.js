import { CONFIG } from '../config/config.js';
import { MASTERY_REWARDS, MASTERY_MAX, LOOK_AT, rankOf, masteryAt } from '../config/mastery.js';
import { DANCE_NAMES, danceOf, dancePose } from '../entities/dances.js';
import { coinSvg, chestSvg } from './icons.js';
import { ico } from './art.js';
import { L, blobName, chestName } from '../core/i18n.js';
import './mastery.css';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const DANCE_TEXT = {
  bounce: ['ZIPZIP', 'BOUNCE'], twirl: ['FIRILDAK', 'TWIRL'], flip: ['TAKLA', 'FLIP'], robot: ['ROBOT', 'ROBOT'],
  hula: ['HULA', 'HULA'], stomp: ['DEPREM', 'QUAKE'], float: ['UZAY', 'FLOAT'], bow: ['SELAM', 'BOW'],
};
const LOOKS = {
  dance: { icon: '🤸', name: ['ZAFER DANSI SEÇ', 'PICK A VICTORY DANCE'] },
  trail: { icon: '⭐', name: ['ALTIN İZ', 'GOLDEN TRAIL'], desc: ['Koşarken arkanda altın yıldızlar', 'Gold sparks behind you as you run'] },
  crown: { icon: '👑', name: ['ALTIN TAÇ', 'GOLDEN CROWN'], desc: ['Maçta başının üstünde durur', 'Floats over your head in matches'] },
};

// Round medal: the number is the level, the ring shows how close the next one is.
export function medalHtml(points) {
  const { level, share } = masteryAt(points);
  return `<i class="mm" style="--t:${rankOf(level).color};--p:${Math.round(share * 100)}%"><b>${level}</b></i>`;
}

function rewardHtml(r) {
  const out = [];
  if (r.open) out.push(`<span>${ico(LOOKS[r.open].icon)} ${L(...LOOKS[r.open].name)}</span>`);
  if (r.coins) out.push(`<span>${coinSvg(20)} ${r.coins}</span>`);
  if (r.cards) out.push(`<span>${ico('🃏')} ${L(`${r.cards} KART`, `${r.cards} CARDS`)}</span>`);
  if (r.chest) out.push(`<span>${chestSvg(r.chest, 26)} ${chestName(r.chest, CONFIG.chests[r.chest].name)}</span>`);
  return out.join('');
}

// The row on the result card. gain: what Profile.addMastery gave.
export function masteryRow(blob, gain, portrait) {
  const a = masteryAt(gain.from);
  const b = masteryAt(gain.to);
  const up = gain.levels.length > 0;
  const pct = (x) => `${Math.round(x * 100)}%`;
  return `<div class="sum-mast ${up ? 'up' : ''}" style="--t:${rankOf(b.level).color};--from:${up ? 0 : pct(a.share)};--to:${pct(b.share)}">
    <img src="${portrait ?? ''}" alt="">
    <div><small>${up ? L(`${blobName(blob)} USTALIK ${b.level} OLDU!`, `${blobName(blob)} REACHED MASTERY ${b.level}!`) : L(`${blobName(blob)} USTALIĞI`, `${blobName(blob)} MASTERY`)}</small>
      <div class="mast-bar"><i></i></div>
      ${up ? `<div class="mast-won">${gain.levels.map((lv) => rewardHtml(MASTERY_REWARDS[lv])).join('')}</div>` : ''}</div>
    ${up ? '' : `<em>+${gain.to - gain.from}</em>`}
    ${medalHtml(gain.to)}
  </div>`;
}

// One hero's mastery: the path with its prizes, the victory dance and the looks.
export function showMastery(parent, profile, blob, portrait, sound) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel mast-panel" style="--c:${hex(blob.color)}">
      <h3>${blobName(blob)} · ${L('USTALIK', 'MASTERY')}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body">
        <div class="mast-head">
          <div class="mast-stage"><i></i><img src="${portrait ?? ''}" alt=""></div>
          <div class="mast-now"></div>
        </div>
        <div class="mast-path"></div>
        <div class="mast-looks"></div>
      </div>
    </div>`;
  parent.appendChild(wrap);
  const q = (s) => wrap.querySelector(s);

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey, true); };
  // Capture: the pick screen below must not react to the same keys.
  const onKey = (e) => {
    e.stopPropagation();
    if (e.code === 'Escape') close();
  };
  addEventListener('keydown', onKey, true);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });

  // The picture dances what is chosen (a closed dance can be watched too).
  let dance = profile.heroLook(blob.id).dance ?? danceOf(blob.id);
  let t0 = performance.now();
  const img = q('.mast-stage img');
  const frame = (now) => {
    if (!wrap.isConnected) return;
    const p = dancePose(dance, (now - t0) / 1000);
    const turn = Math.cos(p.twist);
    img.style.transform = `translate(${p.x * 40}%, ${-p.y * 34}%) rotate(${-(p.lean + p.flip)}rad) scale(${(Math.abs(turn) < 0.12 ? 0.12 : turn) / Math.sqrt(p.sy)}, ${p.sy})`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  const draw = () => {
    const points = profile.masteryPoints(blob.id);
    const { level, have, need, share } = masteryAt(points);
    const rank = rankOf(level);
    const look = profile.heroLook(blob.id);
    q('.mast-panel').style.setProperty('--t', rank.color);
    q('.mast-now').innerHTML = `
      ${medalHtml(points)}
      <div><b>${L(...rank.name)}</b>
        <div class="mast-bar"><i style="width:${share * 100}%"></i><span>${need ? `${have} / ${need}` : L('EN ÜST SEVİYE', 'TOP LEVEL')}</span></div>
        <small>${need ? L('Bu kahramanla maç yap, ustalığı artsın. Kazanırsan daha hızlı artar.', 'Play matches with this hero to grow its mastery. Winning is faster.')
    : L('Bu kahramanın bütün ödüllerini aldın!', 'You have every prize of this hero!')}</small></div>`;
    q('.mast-path').innerHTML = Object.entries(MASTERY_REWARDS).map(([lv, r]) => `
      <div class="mast-step ${level >= lv ? 'on' : ''} ${level + 1 === +lv ? 'next' : ''} ${+lv === MASTERY_MAX ? 'top' : ''}">
        <b>${lv}</b>${rewardHtml(r)}${level >= lv ? '<em>✔</em>' : ''}</div>`).join('');

    const canDance = level >= LOOK_AT.dance;
    const extra = (id) => {
      const open = level >= LOOK_AT[id];
      return `<button class="mast-tog ${open && look[id] ? 'on' : ''} ${open ? '' : 'shut'}" data-look="${id}">
        <span>${ico(LOOKS[id].icon)}</span><div><b>${L(...LOOKS[id].name)}</b><small>${L(...LOOKS[id].desc)}</small></div>
        <em>${open ? (look[id] ? L('AÇIK', 'ON') : L('KAPALI', 'OFF')) : `🔒 ${LOOK_AT[id]}`}</em></button>`;
    };
    q('.mast-looks').innerHTML = `
      <h4>${L('ZAFER DANSI', 'VICTORY DANCE')} ${canDance ? '' : `<small>🔒 ${L(`${LOOK_AT.dance}. seviyede seçebilirsin, izlemek serbest`, `pick one at level ${LOOK_AT.dance}, watching is free`)}</small>`}</h4>
      <div class="mast-dances">${DANCE_NAMES.map((d) => `
        <button class="${(look.dance ?? danceOf(blob.id)) === d ? 'on' : ''} ${dance === d ? 'seen' : ''} ${canDance ? '' : 'shut'}" data-dance="${d}">${L(...DANCE_TEXT[d])}</button>`).join('')}</div>
      <div class="mast-togs">${extra('trail')}${extra('crown')}</div>`;
  };

  wrap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dance], [data-look]');
    if (!b) return;
    if (b.dataset.dance) {
      dance = b.dataset.dance;
      t0 = performance.now();
      profile.setLook(blob.id, { dance });
      sound('tick');
      draw();
      return;
    }
    const id = b.dataset.look;
    if (profile.setLook(blob.id, { [id]: !profile.heroLook(blob.id)[id] })) { sound('tick'); draw(); return; }
    b.classList.remove('nope');
    void b.offsetWidth;
    b.classList.add('nope');
  });
  draw();
}
