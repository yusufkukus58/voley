import { CONFIG } from '../config/config.js';
import { SKINS } from '../entities/skins.js';
import { COSTUMES } from '../entities/costumes.js';

// Everything the player keeps between visits (localStorage): coins, bought skins and costumes,
// level + XP, character upgrade levels, achievement counters and the daily gift.
const KEY = 'blobVolleyProfile';
const C = CONFIG.coins;
const SHOP = [...SKINS, ...COSTUMES];
const X = CONFIG.xp;
const U = CONFIG.upgrades;
const DAY = 24 * 60 * 60 * 1000;
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);

export class Profile {
  constructor() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* fresh start */ }
    this.coins = s.coins ?? 0;
    this.owned = new Set(s.owned ?? ['none']);
    this.level = s.level ?? 1;
    this.xp = s.xp ?? 0;
    this.blobLevels = s.blobLevels ?? {};
    this.counts = s.counts ?? {};
    this.claimed = s.claimed ?? {}; // achievement id -> tiers already paid out
    this.daily = s.daily ?? { day: -1, streak: 0 };
    this.listeners = [];
  }

  save() {
    const { coins, level, xp, blobLevels, counts, claimed, daily } = this;
    try {
      localStorage.setItem(KEY, JSON.stringify({ coins, owned: [...this.owned], level, xp, blobLevels, counts, claimed, daily }));
    } catch { /* storage blocked or full */ }
    this.listeners.forEach((f) => f());
  }

  onChange(f) {
    this.listeners.push(f);
  }

  add(coins) {
    this.coins += coins;
    this.save();
  }

  // ---- Shop: skins and costumes ----
  owns(itemId) {
    return this.owned.has(itemId);
  }

  // Returns true if bought (or already owned).
  buy(itemId) {
    const item = SHOP.find((s) => s.id === itemId);
    if (!item || this.owns(itemId)) return !!item;
    if (this.coins < item.price) return false;
    this.coins -= item.price;
    this.owned.add(itemId);
    this.save();
    return true;
  }

  // ---- Character upgrades ----
  blobLevel(id) {
    return this.blobLevels[id] ?? 1;
  }

  // Coins for the next level of blob `id`, or null at max level.
  upgradeCost(id) {
    return U.cost[this.blobLevel(id) - 1] ?? null;
  }

  upgrade(id) {
    const cost = this.upgradeCost(id);
    if (cost === null || this.coins < cost) return false;
    this.coins -= cost;
    this.blobLevels[id] = this.blobLevel(id) + 1;
    this.save();
    return true;
  }

  // ---- Match rewards: coins + XP. Returns { coins, xp, levelUp } ----
  reward(mode, won, myPoints) {
    const mult = C.levelMult[mode] ?? 1;
    let coins = Math.round((C.played + C.perPoint * myPoints + (won ? C.win : 0)) * mult);
    const xp = Math.round((X.played + X.perPoint * myPoints + (won ? X.win : 0)) * mult);
    this.xp += xp;
    let levelUp = 0;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level++;
      levelUp++;
      coins += X.levelUpCoins;
    }
    this.coins += coins;
    this.save();
    return { coins, xp, levelUp };
  }

  get xpNeeded() {
    return X.base + X.step * (this.level - 1);
  }

  // ---- Achievements ----
  count(id, n = 1) {
    this.counts[id] = (this.counts[id] ?? 0) + n;
  }

  // [{ ...achievement, have, tier (next tier index, or tiers.length when all done), ready }]
  achievements() {
    return CONFIG.achievements.map((a) => {
      const have = this.counts[a.id] ?? 0;
      const tier = this.claimed[a.id] ?? 0;
      return { ...a, have, tier, ready: tier < a.tiers.length && have >= a.tiers[tier] };
    });
  }

  get achievementsReady() {
    return this.achievements().filter((a) => a.ready).length;
  }

  // Pay out achievement `id`'s current tier. Returns the coins (0 if not ready).
  claim(id) {
    const a = this.achievements().find((x) => x.id === id);
    if (!a?.ready) return 0;
    this.claimed[id] = a.tier + 1;
    this.coins += a.coins[a.tier];
    this.save();
    return a.coins[a.tier];
  }

  // ---- Daily gift ----
  // Day of the streak (1-based) the gift would be for, or 0 if already taken today.
  get dailyReady() {
    const d = today();
    if (this.daily.day === d) return 0;
    const keep = this.daily.day === d - 1 && this.daily.streak < CONFIG.daily.length;
    return keep ? this.daily.streak + 1 : 1;
  }

  claimDaily() {
    const day = this.dailyReady;
    if (!day) return 0;
    this.daily = { day: today(), streak: day };
    const coins = CONFIG.daily[day - 1];
    this.add(coins);
    return coins;
  }
}
