import './heroCard.css';
import { CONFIG } from '../config/config.js';
import { FRAMES, GEMS } from './heroFrames.js';
import { sceneUrl } from './heroScenes.js';
import { L, blobName } from '../core/i18n.js';

// The hero card, the same everywhere: pick screen, chests, upgrades, the VS screen. It scales with its
// own width (container units in heroCard.css). Frame and stone come from the rarity, the world from the hero.
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

export const powerOf = (blob, level = 1) => blob.stats.speed + blob.stats.jump + blob.stats.power + (level - 1) * CONFIG.upgrades.statBonus * 3;
export const short = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

const share = (have, need) => (need === undefined ? 0 : need === null ? 100 : Math.min(100, Math.round((have / need) * 100)));
const barText = (locked, have, need) => (locked || need === undefined ? '' : need === null ? L('SON SV', 'MAX') : `${have}/${need}`);

// Style text with the card's colors and world. raw: for el.style.cssText; otherwise it goes into an HTML attribute.
export function cardVars(blob, raw = false) {
  const css = `--c:${hex(blob.color)};--rc:${CONFIG.rarities[blob.rarity]?.color ?? '#8fa3b8'};--scene:${sceneUrl(blob.id)}`;
  return raw ? css : css.replaceAll('"', '&quot;');
}

// opts: portrait, level, locked, have / need (cards collected; need null = top level), from (older have), foot (text instead of the bar)
export function heroCard(blob, { portrait = '', level = 1, locked = false, have = 0, need, from, foot = '', name = blobName(blob), cls = '' } = {}) {
  return `<div class="hc r-${blob.rarity ?? 'common'} ${locked ? 'locked' : ''} ${cls}" style="${cardVars(blob)}"><div class="hc-in">
    <div class="hc-scene"><i class="hc-light"></i></div>
    <i class="hc-frame"></i><i class="hc-floor"></i>
    <img class="hc-hero" src="${portrait}" alt="">
    <div class="hc-glass"><i class="hc-shine"></i></div>
    <b class="hc-name ${name.length > 8 ? 'long' : ''}">${name}</b>
    <div class="hc-bar"><i style="width:${locked ? 0 : share(have, need)}%${from === undefined ? '' : `;--from:${share(from, need)}%`}"></i><span>${foot || barText(locked, have, need)}</span></div>
    <i class="hc-gem"></i>
    <b class="hc-lv">${locked ? '🔒' : level}</b><b class="hc-pw">${short(powerOf(blob, level))}</b>
  </div></div>`;
}

// Bring an existing card up to date without drawing it again.
export function updateHeroCard(el, blob, { level = 1, locked = false, have = 0, need } = {}) {
  const set = (sel, text) => {
    const n = el.querySelector(sel);
    if (n.textContent !== text) n.textContent = text;
  };
  el.classList.toggle('locked', locked);
  el.classList.toggle('full', !locked && (need === null || have >= need));
  set('.hc-lv', locked ? '🔒' : String(level));
  set('.hc-pw', short(powerOf(blob, level)));
  set('.hc-bar span', barText(locked, have, need));
  el.querySelector('.hc-bar i').style.width = `${locked ? 0 : share(have, need)}%`;
}

// Frames and stones as CSS variables, and the lean: a card under the pointer turns toward it and its light moves.
export function initHeroCards() {
  const css = document.createElement('style');
  css.textContent = Object.keys(FRAMES).map((r) => `.r-${r} { --frame: ${FRAMES[r]}; --gem: ${GEMS[r]}; }`).join('\n');
  document.head.appendChild(css);

  let on = null;
  const rest = () => {
    if (!on) return;
    on.classList.remove('tilt');
    on.style.removeProperty('--tx');
    on.style.removeProperty('--ty');
    on = null;
  };
  addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.hc');
    if (card !== on) rest();
    if (!card) return;
    on = card;
    const r = card.getBoundingClientRect(); // the outer box stands still while the inside leans
    card.classList.add('tilt');
    card.style.setProperty('--tx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    card.style.setProperty('--ty', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  }, { passive: true });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') rest(); }, { passive: true });
  addEventListener('pointercancel', rest, { passive: true });
  document.documentElement.addEventListener('pointerleave', rest);
}
