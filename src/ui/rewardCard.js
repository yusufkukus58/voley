import { CONFIG } from '../config/config.js';
import { coinSvg } from './icons.js';
import { ballPicture } from './portraits.js';
import { heroCard } from './heroCard.js';
import { L, rarityName, ballName, auraName } from '../core/i18n.js';
import './chestShow.css';

// The cards that come out of chests (chestShow.js) and card packs (packShow.js).

export const RANK = ['common', 'rare', 'epic', 'legendary'];
export const rank = (r) => Math.max(0, RANK.indexOf(r.rarity));
export const isNew = (r) => r.kind === 'unlock' || r.kind === 'ball';
export const color = (r) => (r.kind === 'coins' ? '#ffcc2e' : (CONFIG.rarities[r.rarity] ?? CONFIG.rarities.common).color);
// Coins first, then cards, new things at the very end; rarer is later.
export const order = (r) => (r.kind === 'coins' ? -1 : r.kind === 'cards' ? 0 : 10) + rank(r);


// ctx: { portraits, models, profile }
export function picture(r, { portraits, models = {} }, small = false) {
  if (r.kind === 'coins') return coinSvg(small ? 26 : 96);
  if (r.kind === 'ball') {
    const src = r.ball.model && ballPicture(r.ball, models);
    return src ? `<img src="${src}" alt="">` : `<em>${cosmetic(r.ball)[0]}</em>`;
  }
  return portraits[r.blob.id] ? `<img src="${portraits[r.blob.id]}" alt="">` : '<em>⭐</em>';
}

// still: numbers are already counted up (cards in the summary).
export function front(r, ctx, still = false) {
  const { profile, portraits } = ctx;
  const rName = rarityName(r.rarity, CONFIG.rarities[r.rarity]?.name ?? '');
  const pic = `<div class="co-pic">${picture(r, ctx)}</div>`;
  const title = (t) => `<strong class="${t.length > 9 ? 'long' : ''}">${t}</strong>`;
  const stars = `<div class="co-stars">${'★'.repeat(rank(r) + 1)}</div>`;
  if (r.kind === 'coins') return `<small>${L('ALTIN', 'COINS')}</small>${pic}<strong data-n="${r.amount}">+${still ? r.amount : 0}</strong>`;
  if (r.kind === 'ball') return `<small>${r.ball.model ? L('YENİ TOP!', 'NEW BALL!') : L('YENİ AURA!', 'NEW AURA!')}</small>${pic}${stars}${title(cosmetic(r.ball)[1])}`;
  const portrait = portraits[r.blob.id] ?? '';
  if (r.kind === 'unlock') return `${heroCard(r.blob, { portrait, foot: '★'.repeat(rank(r) + 1), cls: 'big' })}<small>${L(`YENİ ${rName} KAHRAMAN!`, `NEW ${rName} HERO!`)}</small>`;
  const have = profile.blobCards(r.blob.id);
  const need = profile.upgradeCards(r.blob.id);
  return `${heroCard(r.blob, { portrait, level: profile.blobLevel(r.blob.id), have, need, from: Math.max(0, have - r.amount), cls: `${still ? '' : 'big'} ${need === null || have >= need ? 'full' : ''}` })}<b class="co-amt">+${r.amount}</b>`;
}

// The coin card counts up to its amount.
export function countUp(card, r) {
  const n = card.querySelector('[data-n]');
  if (!n) return;
  const t0 = performance.now();
  const tick = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / 600));
    n.textContent = `+${Math.round(r.amount * (1 - (1 - k) ** 3))}`;
    if (k < 1 && n.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Everything together at the end. more: how many of the same are left (a button opens the next one).
export function summaryHtml(list, ctx, title, more = 0) {
  return `<h4>${title}</h4>
      <div class="co-grid ${list.length > 6 ? 'many' : ''}">${list.map((r, i) => `<div class="co-card shown small r-${r.kind === 'coins' ? 'coins' : r.rarity} ${isNew(r) ? 'new' : ''}" style="--rc:${color(r)};--i:${i}">
        <div class="co-face front ${r.blob ? 'hero' : ''}">${front(r, ctx, true)}</div></div>`).join('')}</div>
      <div class="co-acts">${more > 0 ? `<button class="co-more">${L(`BİR TANE DAHA (${more})`, `ONE MORE (${more})`)}</button>` : ''}
        <button class="co-done">${L('TOPLA', 'COLLECT')} ✔</button></div>`;
}

// "🔥 LAVA" → ['🔥', 'LAVA']
function cosmetic(b) {
  const [emoji, ...name] = (b.id.startsWith('aura_') ? auraName(b) : ballName(b)).split(' ');
  return [emoji, name.join(' ')];
}

// Several chests at once: one list, the same hero's cards and all coins added up.
export function mergeRewards(results) {
  const out = [];
  for (const r of results.flatMap((x) => x.rewards)) {
    const same = r.amount && out.find((o) => o.kind === r.kind && o.blob?.id === r.blob?.id);
    if (same) same.amount += r.amount;
    else out.push({ ...r });
  }
  return out;
}
