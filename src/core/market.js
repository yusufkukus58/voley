import { CONFIG } from '../config/config.js';
import { TEST } from '../config/testMode.js';
import { BALL_SKINS } from '../entities/ballSkins.js';
import { AURAS } from '../entities/auras.js';
import { today } from './profile.js';

// The market's daily things: scratch cards and three offers. Only coins from the game, no real money.
// Kept in profile.market: { day, free: free card used, bought: cards bought today, deals: [...] }.

const K = CONFIG.scratch;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const heroes = (p) => CONFIG.blobs.filter((b) => p.hasBlob(b.id));

function roll(p) {
  if (p.market?.day === today()) return p.market;
  const D = CONFIG.deals;
  const deals = [];
  const pool = heroes(p).filter((b) => p.upgradeCards(b.id) !== null);
  const cards = () => {
    const b = pool.length ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0] : pick(heroes(p));
    const n = D.cards[0] + Math.floor(Math.random() * (D.cards[1] - D.cards[0] + 1));
    const old = n * D.cardPrice;
    return { kind: 'cards', id: b.id, n, old, price: cut(old) };
  };
  const cut = (old) => Math.round((old * (1 - D.off)) / 5) * 5;
  deals.push(cards());
  const item = pick([...BALL_SKINS, ...AURAS].filter((x) => x.price > 0 && !x.event && (TEST || !p.owns(x.id))));
  deals.push(item ? { kind: 'item', id: item.id, old: item.price, price: cut(item.price) } : cards());
  deals.push(cards());
  p.market = { day: today(), free: false, bought: 0, deals };
  p.save();
  return p.market;
}

export const marketItem = (id) => [...BALL_SKINS, ...AURAS].find((x) => x.id === id);
export const dayLeft = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d; };
export const dealsToday = (p) => roll(p).deals;

// Returns true when the offer is now the player's.
export function buyDeal(p, i) {
  const d = roll(p).deals[i];
  if (!d || d.got || p.coins < d.price) return false;
  p.coins -= d.price;
  d.got = true;
  if (d.kind === 'cards') p.cards[d.id] = p.blobCards(d.id) + d.n;
  else p.owned.add(d.id);
  p.save();
  return true;
}

// { free: the day's free card is there, left: cards that can still be bought today, price }
export function scratchNow(p) {
  const m = roll(p);
  return { free: !m.free, left: TEST ? 99 : Math.max(0, K.perDay - m.bought), price: K.price };
}

// Take a card: free first, then for coins. The prize is paid at once, so nothing is lost when the game closes.
// Returns { prize, cells: six prizes, three of them the same as `prize`, hero } or null.
export function takeScratch(p) {
  const m = roll(p);
  const now = scratchNow(p);
  if (now.free) m.free = true;
  else if (now.left && p.coins >= K.price) { p.coins -= K.price; m.bought++; } else return null;

  let r = Math.random() * K.prizes.reduce((n, x) => n + x.weight, 0);
  const prize = K.prizes.find((x) => (r -= x.weight) < 0) ?? K.prizes[0];
  const hero = pick(heroes(p));
  const cells = [prize, prize, prize];
  while (cells.length < 6) { // the others never make three as well
    const other = pick(K.prizes);
    if (other !== prize && cells.filter((c) => c === other).length < 2) cells.push(other);
  }
  for (let i = 5; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }

  if (prize.coins) p.coins += prize.coins;
  if (prize.chest) p.chests[prize.chest] = (p.chests[prize.chest] ?? 0) + 1;
  if (prize.cards) p.cards[hero.id] = p.blobCards(hero.id) + prize.cards;
  p.count('scratched');
  p.save();
  return { prize, cells, hero };
}
