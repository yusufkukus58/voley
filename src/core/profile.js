import { CONFIG } from '../config/config.js';
import { BALL_SKINS } from '../entities/ballSkins.js';
import { AURAS } from '../entities/auras.js';
import { TRAININGS, TRAINING_MAX, trainingCost, KIT_RULES, TOWER } from '../config/powers.js';

// Everything the player keeps between visits (localStorage): coins, trophies, unlocked blobs,
// character cards, chests, bought 3D balls & auras, level + XP, achievements & daily gift.
const KEY = 'blobVolleyProfile';
const C = CONFIG.coins;
const SHOP = [...BALL_SKINS, ...AURAS];
const X = CONFIG.xp;
const U = CONFIG.upgrades;
const DAY = 24 * 60 * 60 * 1000;
const STARTERS = CONFIG.blobs.filter((b) => b.price === 0).map((b) => b.id);
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

const QUEST_POOL = [
  { id: 'perfect', icon: '⚡', title: 'Land 3 Perfect Smashes', goal: 3, reward: { coins: 100 } },
  { id: 'wins2v2', icon: '🏐', title: 'Win 1 2v2 Team Match', goal: 1, reward: { chest: 'bronze' } },
  { id: 'points', icon: '🎯', title: 'Score 12 Points', goal: 12, reward: { coins: 90 } },
  { id: 'smashes', icon: '💥', title: 'Hit 10 Smashes', goal: 10, reward: { coins: 85 } },
  { id: 'digs', icon: '🛡️', title: 'Make 4 Reflex Digs (Manşet)', goal: 4, reward: { coins: 90 } },
  { id: 'supers', icon: '⭐', title: 'Use 3 Signature Supers', goal: 3, reward: { coins: 95 } },
  { id: 'rally', icon: '🔥', title: 'Reach 1 Rally x5 Fever', goal: 1, reward: { coins: 120 } },
  { id: 'blocks', icon: '🖐️', title: 'Block 3 Attacks', goal: 3, reward: { coins: 110 } },
  { id: 'tips', icon: '🪶', title: 'Play 4 Tips', goal: 4, reward: { coins: 90 } },
  { id: 'floors', icon: '🗼', title: 'Clear 3 Tower Floors', goal: 3, reward: { chest: 'bronze' } },
];

const LEAGUES = [
  { id: 'lg_bronze', name: 'BRONZE LEAGUE', icon: '🥉', min: 0, color: '#d97706', reward: null },
  { id: 'lg_silver', name: 'SILVER LEAGUE', icon: '🥈', min: 100, color: '#94a3b8', reward: { coins: 150 } },
  { id: 'lg_gold', name: 'GOLD LEAGUE', icon: '🥇', min: 300, color: '#facc15', reward: { chest: 'gold' } },
  { id: 'lg_diamond', name: 'DIAMOND LEAGUE', icon: '💎', min: 800, color: '#38bdf8', reward: { coins: 350 } },
  { id: 'lg_champ', name: 'CHAMPION LEAGUE', icon: '👑', min: 1800, color: '#c084fc', reward: { chest: 'mega' } },
  { id: 'lg_legend', name: 'LEGEND LEAGUE', icon: '🔱', min: 3500, color: '#f43f5e', reward: { coins: 1500, chest: 'mega' } },
];

export { LEAGUES };

export class Profile {
  constructor() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* fresh start */ }
    this.coins = s.coins ?? 0;
    this.trophies = s.trophies ?? 0;
    this.name = s.name ?? 'PLAYER';
    this.spinDay = s.spinDay ?? -1;
    this.claimedLeagues = new Set(s.claimedLeagues ?? []);
    this.claimedRoad = new Set(s.claimedRoad ?? []);
    this.owned = new Set(s.owned ?? ['none']);
    this.owned.add('none');
    this.unlockedBlobs = new Set([...STARTERS, ...(s.unlockedBlobs ?? [])]);
    this.cards = s.cards ?? {};
    this.chests = s.chests ?? { bronze: 1, gold: 0, mega: 0 }; // 1 free starter chest!
    this.level = s.level ?? 1;
    this.xp = s.xp ?? 0;
    this.blobLevels = s.blobLevels ?? {};
    this.talents = s.talents ?? {};       // blob id → 'a' | 'b' (level 3 choice)
    this.trainings = s.trainings ?? {};   // training id → level 0..10
    this.towerBest = s.towerBest ?? 0;    // highest Tower floor cleared
    this.tutorial = s.tutorial ?? 0;      // 0 never seen | 1 skipped | 2 finished
    this.counts = s.counts ?? {};
    this.claimed = s.claimed ?? {};
    this.daily = s.daily ?? { day: -1, streak: 0 };
    this.quests = s.quests ?? { day: -1, items: [] };
    this.ensureDailyQuests();
    this.listeners = [];
  }

  ensureDailyQuests() {
    const d = today();
    if (this.quests.day === d && this.quests.items?.length === 3) return;
    // Deterministic-ish 3 quests per day
    const pool = [...QUEST_POOL];
    const items = [];
    for (let i = 0; i < 3; i++) {
      const idx = (d * 7 + i * 3) % pool.length;
      const q = pool.splice(idx, 1)[0];
      items.push({ id: q.id, have: 0, claimed: false });
    }
    this.quests = { day: d, items, grandClaimed: false };
  }

  save() {
    const { coins, trophies, name, spinDay, level, xp, blobLevels, talents, trainings, towerBest, tutorial, cards, chests, counts, claimed, daily, quests } = this;
    try {
      localStorage.setItem(KEY, JSON.stringify({
        coins,
        trophies,
        name,
        spinDay,
        claimedLeagues: [...this.claimedLeagues],
        claimedRoad: [...this.claimedRoad],
        owned: [...this.owned],
        unlockedBlobs: [...this.unlockedBlobs],
        cards,
        chests,
        level,
        xp,
        blobLevels,
        talents,
        trainings,
        towerBest,
        tutorial,
        counts,
        claimed,
        daily,
        quests,
      }));
    } catch { /* storage blocked or full */ }
    this.listeners.forEach((f) => f());
  }

  setName(newName) {
    const clean = String(newName ?? '').trim().slice(0, 14) || 'PLAYER';
    this.name = clean.toUpperCase();
    this.save();
  }

  // ---- Tutorial ----
  // First visit ever: nothing played, earned or seen yet.
  get isNew() {
    return this.tutorial === 0 && this.level === 1 && this.xp === 0 && this.trophies === 0;
  }

  skipTutorial() {
    if (this.tutorial === 0) { this.tutorial = 1; this.save(); }
  }

  // Finished: pays once. Returns true the first time.
  finishTutorial({ coins, chest }) {
    if (this.tutorial === 2) return false;
    this.tutorial = 2;
    this.coins += coins;
    this.chests[chest] = (this.chests[chest] ?? 0) + 1;
    this.save();
    return true;
  }

  // ---- Lucky Spin Wheel ----
  get freeSpinReady() {
    return this.spinDay !== today();
  }

  useSpin(freeCost = 100) {
    if (this.freeSpinReady) {
      this.spinDay = today();
      this.save();
      return true;
    }
    if (this.coins < freeCost) return false;
    this.coins -= freeCost;
    this.save();
    return true;
  }

  // ---- Leagues ----
  currentLeague() {
    let cur = LEAGUES[0];
    for (const lg of LEAGUES) if (this.trophies >= lg.min) cur = lg;
    return cur;
  }

  get leagueReady() {
    return LEAGUES.filter((lg) => lg.reward && this.trophies >= lg.min && !this.claimedLeagues.has(lg.id)).length;
  }

  claimLeague(id) {
    const lg = LEAGUES.find((x) => x.id === id);
    if (!lg?.reward || this.trophies < lg.min || this.claimedLeagues.has(id)) return false;
    this.claimedLeagues.add(id);
    if (lg.reward.coins) this.coins += lg.reward.coins;
    if (lg.reward.chest) this.chests[lg.reward.chest] = (this.chests[lg.reward.chest] ?? 0) + 1;
    this.save();
    return true;
  }

  onChange(f) {
    this.listeners.push(f);
  }

  add(coins) {
    this.coins += coins;
    this.save();
  }

  // ---- Shop: accessories & 3D balls ----
  owns(itemId) {
    return this.owned.has(itemId);
  }

  buy(itemId) {
    const item = SHOP.find((s) => s.id === itemId);
    if (!item || this.owns(itemId)) return !!item;
    if (this.coins < item.price) return false;
    this.coins -= item.price;
    this.owned.add(itemId);
    this.save();
    return true;
  }

  // ---- Characters: unlock + card-based leveling ----
  hasBlob(id) {
    return this.unlockedBlobs.has(id);
  }

  unlockBlob(id) {
    const blob = CONFIG.blobs.find((b) => b.id === id);
    if (!blob || this.hasBlob(id)) return !!blob;
    if (this.coins < blob.price) return false;
    this.coins -= blob.price;
    this.unlockedBlobs.add(id);
    this.save();
    return true;
  }

  blobLevel(id) {
    return this.blobLevels[id] ?? 1;
  }

  blobCards(id) {
    return this.cards[id] ?? 0;
  }

  upgradeCost(id) {
    return U.cost[this.blobLevel(id) - 1] ?? null;
  }

  upgradeCards(id) {
    return U.cards[this.blobLevel(id) - 1] ?? null;
  }

  // Coins taken off by the cards you hold (up to half the price).
  upgradeDiscount(id) {
    const need = this.upgradeCards(id);
    if (need === null) return 0;
    const share = Math.min(1, this.blobCards(id) / need);
    return Math.round((this.upgradeCost(id) * U.cardDiscount * share) / 5) * 5;
  }

  // What the next level really costs; null at the top level.
  upgradePrice(id) {
    const cost = this.upgradeCost(id);
    return cost === null ? null : cost - this.upgradeDiscount(id);
  }

  canUpgrade(id) {
    const price = this.upgradePrice(id);
    return this.hasBlob(id) && price !== null && this.coins >= price;
  }

  upgrade(id) {
    if (!this.canUpgrade(id)) return false;
    const used = Math.min(this.blobCards(id), this.upgradeCards(id));
    this.coins -= this.upgradePrice(id);
    this.cards[id] = this.blobCards(id) - used;
    this.blobLevels[id] = this.blobLevel(id) + 1;
    this.save();
    return true;
  }

  // ---- Talents: level 3 choice, free to swap ----
  talent(id) {
    return this.talents[id] ?? 'a';
  }

  setTalent(id, which) {
    if (this.blobLevel(id) < KIT_RULES.talentAt) return false;
    this.talents[id] = which === 'b' ? 'b' : 'a';
    this.save();
    return true;
  }

  // ---- Trainings: permanent boosts for every hero ----
  trainingLevel(id) {
    return this.trainings[id] ?? 0;
  }

  canTrain(id) {
    const lv = this.trainingLevel(id);
    return lv < TRAINING_MAX && this.coins >= trainingCost(lv);
  }

  train(id) {
    if (!TRAININGS.some((t) => t.id === id) || !this.canTrain(id)) return false;
    this.coins -= trainingCost(this.trainingLevel(id));
    this.trainings[id] = this.trainingLevel(id) + 1;
    this.save();
    return true;
  }

  get trainingsReady() {
    return TRAININGS.filter((t) => this.canTrain(t.id)).length;
  }

  // ---- Tower ----
  // Floor cleared: pays coins, XP, trophies and maybe a chest; remembers the record.
  towerReward(floor, coins, chest) {
    this.towerBest = Math.max(this.towerBest, floor);
    this.trophies += TOWER.trophies;
    if (chest) this.chests[chest] = (this.chests[chest] ?? 0) + 1;
    this.count('floors');
    const xp = X.win + floor * 3;
    const levelUp = this.gainXp(xp);
    const total = coins + levelUp * X.levelUpCoins;
    this.coins += total;
    this.save();
    return { coins: total, xp, levelUp, trophies: TOWER.trophies };
  }

  // Adds XP and returns how many levels that gave.
  gainXp(xp) {
    this.xp += xp;
    let levelUp = 0;
    while (this.xp >= this.xpNeeded) {
      this.xp -= this.xpNeeded;
      this.level++;
      levelUp++;
    }
    return levelUp;
  }

  // ---- Chests & Card Packs ----
  get totalChests() {
    return (this.chests.bronze ?? 0) + (this.chests.gold ?? 0) + (this.chests.mega ?? 0);
  }

  grantChest(kind = 'bronze') {
    if (!CONFIG.chests[kind]) return;
    this.chests[kind] = (this.chests[kind] ?? 0) + 1;
    this.save();
  }

  // Open an earned chest (buy = false) or buy & open directly (buy = true).
  // Returns { chest, rewards } or null if unavailable / insufficient coins.
  openChest(kind, buy = false) {
    const chest = CONFIG.chests[kind];
    if (!chest) return null;
    if (buy) {
      if (this.coins < chest.price) return null;
      this.coins -= chest.price;
    } else {
      if ((this.chests[kind] ?? 0) <= 0) return null;
      this.chests[kind]--;
    }

    const rewards = [];
    // 1. Coins
    const coinsWon = randInt(chest.coins[0], chest.coins[1]);
    this.coins += coinsWon;
    rewards.push({ kind: 'coins', amount: coinsWon, rarity: 'common' });

    // 2. Chance to unlock a new character (weighted by chest tier)
    const locked = CONFIG.blobs.filter((b) => !this.hasBlob(b.id));
    if (locked.length && Math.random() < chest.unlockChance) {
      const pool = pickWeightedLocked(locked, kind);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.unlockedBlobs.add(pick.id);
      rewards.push({ kind: 'unlock', blob: pick, rarity: pick.rarity });
    }

    // 3. Character card stacks for upgrading
    const unlocked = CONFIG.blobs.filter((b) => this.hasBlob(b.id));
    const shuffled = [...unlocked].sort(() => Math.random() - 0.5);
    const stacks = Math.min(chest.cardStacks, shuffled.length);
    for (let i = 0; i < stacks; i++) {
      const b = shuffled[i];
      const amt = randInt(chest.cardsEach[0], chest.cardsEach[1]);
      this.cards[b.id] = (this.cards[b.id] ?? 0) + amt;
      rewards.push({ kind: 'cards', blob: b, amount: amt, rarity: b.rarity });
    }

    // 4. Bonus chance to drop an unowned 3D Ball or Ground Aura
    const lockedCosmetics = [...BALL_SKINS, ...AURAS].filter((x) => x.price > 0 && !this.owns(x.id));
    if (lockedCosmetics.length && Math.random() < chest.ballChance) {
      const pick = lockedCosmetics[Math.floor(Math.random() * lockedCosmetics.length)];
      this.owned.add(pick.id);
      rewards.push({ kind: 'ball', ball: pick, rarity: 'epic' });
    }

    this.save();
    return { chest, rewards };
  }

  // ---- Match rewards: coins (scaled by mode + arena!) + XP + trophies ----
  reward(mode, won, myPoints, arenaMul = 1) {
    const mult = (C.levelMult[mode] ?? 1) * arenaMul;
    let coins = Math.round((C.played + C.perPoint * myPoints + (won ? C.win : 0)) * mult);
    const xp = Math.round((X.played + X.perPoint * myPoints + (won ? X.win : 0)) * (C.levelMult[mode] ?? 1));
    const levelUp = this.gainXp(xp);
    coins += levelUp * X.levelUpCoins;
    this.coins += coins;
    const tr = CONFIG.trophies;
    const trophyGain = mode === '2p' ? 0 : (won ? (tr.win[mode] ?? 25) : (tr.lose[mode] ?? 0));
    this.trophies += trophyGain;
    this.save();
    return { coins, xp, levelUp, trophies: trophyGain };
  }

  // ---- Trophy Road ----
  trophyRoad() {
    return CONFIG.trophies.road.map((m) => {
      const claimed = this.claimedRoad.has(m.id);
      return { ...m, claimed, ready: !claimed && this.trophies >= m.goal };
    });
  }

  get trophyReady() {
    return this.trophyRoad().filter((m) => m.ready).length;
  }

  claimTrophy(id) {
    const m = this.trophyRoad().find((x) => x.id === id);
    if (!m?.ready) return false;
    this.claimedRoad.add(id);
    if (m.reward.coins) this.coins += m.reward.coins;
    if (m.reward.chest) this.chests[m.reward.chest] = (this.chests[m.reward.chest] ?? 0) + (m.reward.count ?? 1);
    if (m.reward.item) this.owned.add(m.reward.item);
    this.save();
    return true;
  }

  get xpNeeded() {
    return X.base + X.step * (this.level - 1);
  }

  // ---- Daily Quests ----
  questProgress(id, n = 1) {
    this.ensureDailyQuests();
    const item = this.quests.items.find((q) => q.id === id);
    if (item && !item.claimed) item.have += n;
  }

  dailyQuests() {
    this.ensureDailyQuests();
    return this.quests.items.map((it) => {
      const def = QUEST_POOL.find((x) => x.id === it.id) ?? QUEST_POOL[0];
      return { ...def, have: it.have, claimed: it.claimed, ready: !it.claimed && it.have >= def.goal };
    });
  }

  get grandQuestReady() {
    this.ensureDailyQuests();
    return !this.quests.grandClaimed && this.dailyQuests().every((q) => q.have >= q.goal);
  }

  claimGrandQuest() {
    if (!this.grandQuestReady) return false;
    this.quests.grandClaimed = true;
    this.chests.gold = (this.chests.gold ?? 0) + 1;
    this.save();
    return true;
  }

  get questsReady() {
    return this.dailyQuests().filter((q) => q.ready).length + (this.grandQuestReady ? 1 : 0);
  }

  claimQuest(id) {
    this.ensureDailyQuests();
    const it = this.quests.items.find((q) => q.id === id);
    const def = QUEST_POOL.find((x) => x.id === id);
    if (!it || !def || it.claimed || it.have < def.goal) return false;
    it.claimed = true;
    if (def.reward.coins) this.coins += def.reward.coins;
    if (def.reward.chest) this.chests[def.reward.chest] = (this.chests[def.reward.chest] ?? 0) + 1;
    this.save();
    return true;
  }

  // ---- Achievements ----
  count(id, n = 1) {
    this.counts[id] = (this.counts[id] ?? 0) + n;
    this.questProgress(id, n);
  }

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

  claim(id) {
    const a = this.achievements().find((x) => x.id === id);
    if (!a?.ready) return 0;
    this.claimed[id] = a.tier + 1;
    this.coins += a.coins[a.tier];
    this.save();
    return a.coins[a.tier];
  }

  // ---- Daily gift ----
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

function pickWeightedLocked(locked, chestKind) {
  const pref = chestKind === 'bronze'
    ? ['rare', 'epic', 'legendary']
    : chestKind === 'gold'
      ? ['epic', 'rare', 'legendary']
      : ['legendary', 'epic', 'rare'];
  for (const r of pref) {
    const sub = locked.filter((b) => b.rarity === r);
    if (sub.length && (chestKind === 'mega' || Math.random() < 0.72)) return sub;
  }
  return locked;
}
