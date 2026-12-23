import { CONFIG } from '../config/config.js';
import { BALL_SKINS } from '../entities/ballSkins.js';
import { AURAS } from '../entities/auras.js';
import { WORLDS, STAGES, STAGE_COUNT, STORY } from '../config/story.js';
import { MASTERY, MASTERY_REWARDS, LOOK_AT, masteryAt } from '../config/mastery.js';
import { TEST, TEST_COINS, TEST_CARDS, TEST_CHESTS } from '../config/testMode.js';
import { DANCE_NAMES } from '../entities/dances.js';
import { WEEKLY, WEEKLY_STEPS, WEEKLY_TOP, weekOf, weekEndDay, weeklyEvent } from '../config/weekly.js';
import { SEASON_STEPS, SEASON_AGAIN, seasonIdOf, seasonOf, seasonEnd, stepsAt } from '../config/season.js';
import { TRAININGS, TRAINING_MAX, trainingCost, KIT_RULES, TOWER } from '../config/powers.js';
import { L } from './i18n.js';

const DEFAULT_NAMES = new Set(['', 'PLAYER', 'OYUNCU', 'JUGADOR', 'JOGADOR', 'SPIELER', 'JOUEUR']);

// Everything the player keeps between visits (localStorage): coins, trophies, unlocked blobs,
// character cards, chests, bought 3D balls & auras, level + XP, achievements & daily gift.
const REAL_KEY = 'blobVolleyProfile';
const KEY = TEST ? 'blobVolleyTest' : REAL_KEY;
const C = CONFIG.coins;
const SHOP = [...BALL_SKINS, ...AURAS];
const X = CONFIG.xp;
const U = CONFIG.upgrades;
const DAY = 24 * 60 * 60 * 1000;
const STARTERS = CONFIG.blobs.filter((b) => b.price === 0).map((b) => b.id);
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / DAY);
const bits = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

const QUEST_POOL = [
  { id: 'perfect', icon: '⚡', title: 'Land 3 Perfect Smashes', goal: 3, reward: { coins: 100 } },
  { id: 'wins2v2', icon: '🏐', title: 'Win 1 2v2 Team Match', goal: 1, reward: { chest: 'pack_sand' } },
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

// Invited players who reached level 3 → rewards, in this order. guest: coins for the one who was invited.
export const INVITES = Object.assign([
  { need: 1, coins: 150 },
  { need: 3, chest: 'gold' },
  { need: 5, coins: 500 },
  { need: 10, chest: 'mega' },
  { need: 20, chest: 'mega', coins: 1500 },
], { guest: 100 });

export { LEAGUES };

export class Profile {
  constructor() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* fresh start */ }
    this.coins = s.coins ?? 0;
    this.trophies = s.trophies ?? 0;
    this._name = DEFAULT_NAMES.has(String(s.name ?? '').toUpperCase()) ? '' : s.name;
    this.spinDay = s.spinDay ?? -1;
    this.claimedLeagues = new Set(s.claimedLeagues ?? []);
    this.claimedRoad = new Set(s.claimedRoad ?? []);
    this.owned = new Set(s.owned ?? ['none']);
    this.owned.add('none');
    this.unlockedBlobs = new Set([...STARTERS, ...(s.unlockedBlobs ?? [])]);
    this.cards = s.cards ?? {};
    this.chests = { pack_sand: 1, ...(s.chests ?? { bronze: 1, gold: 0, mega: 0 }) }; // a free starter chest and card pack
    this.level = s.level ?? 1;
    this.xp = s.xp ?? 0;
    this.blobLevels = s.blobLevels ?? {};
    this.talents = s.talents ?? {};       // blob id → 'a' | 'b' (level 3 choice)
    this.trainings = s.trainings ?? {};   // training id → level 0..10
    this.mastery = s.mastery ?? {};       // blob id → mastery points
    this.looks = s.looks ?? {};           // blob id → { dance, trail, crown } picked with mastery
    this.towerBest = s.towerBest ?? 0;    // highest Tower floor cleared
    this.form = s.form ?? 0;              // smart difficulty: levels added to every rival bot
    this.tutorial = s.tutorial ?? 0;      // 0 never seen | 1 skipped | 2 finished
    this.story = s.story ?? {};           // stage 0..39 → stars earned (bits 1, 2, 4)
    this.dailyMatchDay = s.dailyMatchDay ?? -1; // last day its prize was won
    this.weekly = s.weekly ?? { week: -1, stars: 0, plays: 0 }; // weekly event: which week, stars, matches
    this.market = s.market ?? null; // the day's scratch cards and offers (core/market.js)
    this.season = s.season ?? { id: -1, points: 0, claimed: [], seen: false }; // season road of which month
    this.cheered = s.cheered ?? null;     // { level, league } the player has already been celebrated for
    this.invites = { taken: 0, guest: false, ...s.invites }; // invitation rewards collected, was I invited
    this.counts = s.counts ?? {};
    this.claimed = s.claimed ?? {};
    this.daily = s.daily ?? { day: -1, streak: 0 };
    this.quests = s.quests ?? { day: -1, items: [] };
    this.ensureDailyQuests();
    this.listeners = [];
    this.rollSeason();
    if (TEST) this.openAll(!s.name);
    this.cheered ??= { level: this.level, league: LEAGUES.indexOf(this.currentLeague()) };
  }

  // Test mode (config/testMode.js): nothing is locked.
  openAll(first) {
    if (first) try { this.name = JSON.parse(localStorage.getItem(REAL_KEY))?.name ?? this.name; } catch { /* no save yet */ }
    for (const b of CONFIG.blobs) {
      this.unlockedBlobs.add(b.id);
      this.mastery[b.id] = Math.max(this.masteryPoints(b.id), MASTERY.steps.at(-1));
    }
    for (const x of SHOP) this.owned.add(x.id);
    this.trophies = Math.max(this.trophies, ...CONFIG.arenas.map((a) => a.trophies ?? 0), ...LEAGUES.map((l) => l.min));
    this.season.points = Math.max(this.season.points, SEASON_STEPS.at(-1).at);
    this.fillUp();
  }

  fillUp() {
    this.coins = TEST_COINS;
    for (const b of CONFIG.blobs) this.cards[b.id] = TEST_CARDS;
    for (const kind of Object.keys(CONFIG.chests)) this.chests[kind] = TEST_CHESTS;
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

  // A match against a bot ended: the next rival fits how it went. margin: my points - theirs.
  noteForm(margin) {
    const S = CONFIG.bot.smart;
    const step = Math.max(-S.formJump, Math.min(S.formJump, (margin - S.formGoal) * S.formStep));
    this.form = Math.max(S.formMin, Math.min(S.formMax, this.form + step));
    this.save();
  }

  save() {
    if (TEST) this.fillUp();
    const { coins, trophies, spinDay, level, xp, blobLevels, talents, trainings, mastery, looks, towerBest, form, tutorial, story, dailyMatchDay, weekly, season, market, cheered, invites, cards, chests, counts, claimed, daily, quests } = this;
    try {
      localStorage.setItem(KEY, JSON.stringify({
        coins,
        trophies,
        ...(this._name ? { name: this._name } : {}),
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
        mastery,
        looks,
        towerBest,
        form,
        tutorial,
        story,
        dailyMatchDay,
        weekly,
        season,
        market,
        cheered,
        invites,
        counts,
        claimed,
        daily,
        quests,
      }));
    } catch { // storage blocked or full: play on, but tell the player once (main.js)
      if (!this.unsaved) globalThis.dispatchEvent?.(new Event('blob-unsaved'));
      this.unsaved = true;
    }
    this.listeners.forEach((f) => f());
  }

  get name() {
    return this._name || L('OYUNCU', 'PLAYER');
  }

  set name(v) {
    const clean = String(v ?? '').trim().slice(0, 14).toUpperCase();
    this._name = DEFAULT_NAMES.has(clean) ? '' : clean;
  }

  setName(newName) {
    this.name = newName;
    this.save();
  }

  // Delete everything saved on this device (settings like language and sound stay). Reload afterwards.
  erase() {
    this.save = () => {}; // nothing may write it back
    try { for (const key of [KEY, 'blobVolleySetup', 'blobVolleyLastQuick', 'blobVolleyHints']) localStorage.removeItem(key); } catch { /* blocked */ }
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

  // ---- Story ----
  stageMask(n) { return this.story[n] ?? 0; }

  // First stage that has not been won yet (= how far the map is open).
  get storyNext() {
    if (TEST) return STAGE_COUNT; // every stage can be played
    let n = 0;
    while (n < STAGE_COUNT && this.stageMask(n) & 1) n++;
    return n;
  }

  worldStars(w) {
    let sum = 0;
    for (let i = 0; i < STAGES; i++) sum += bits(this.stageMask(w * STAGES + i));
    return sum;
  }

  get storyStars() {
    return WORLDS.reduce((a, _, w) => a + this.worldStars(w), 0);
  }

  // A stage ended. st: stageOf(n), mask: goals reached this time. Pays only what is new.
  stageResult(st, mask) {
    const before = this.stageMask(st.n);
    const out = { coins: 0, xp: 0, levelUp: 0, trophies: 0, chest: null, cards: 0, worldDone: false };
    if (!(mask & 1)) return out;
    const full = STAGES * 3;
    const wasFull = this.worldStars(st.w) === full;
    this.story[st.n] = before | mask;
    const first = !(before & 1);
    const stars = bits(mask & ~before & 6);
    const gotStars = bits(mask & ~before);
    if (gotStars) this.count('stars', gotStars);
    out.coins = (first ? st.coins : STORY.replayCoins) + stars * STORY.starCoins;
    out.xp = first ? X.win : Math.round(X.win / 3);
    this.count('wins');
    if (first) {
      out.trophies = CONFIG.trophies.win[st.bot] ?? 0;
      if (st.boss) {
        out.chest = WORLDS[st.w].chest;
        out.cards = STORY.bossCards;
        this.chests[out.chest] = (this.chests[out.chest] ?? 0) + 1;
        this.cards[st.rival] = this.blobCards(st.rival) + out.cards;
      }
    }
    if (!wasFull && this.worldStars(st.w) === full) {
      out.worldDone = true;
      this.chests[STORY.worldChest] = (this.chests[STORY.worldChest] ?? 0) + 1;
    }
    out.levelUp = this.gainXp(out.xp);
    out.coins += out.levelUp * X.levelUpCoins;
    this.coins += out.coins;
    out.newArenas = this.addTrophies(out.trophies);
    out.season = this.seasonUp;
    this.save();
    return out;
  }

  // ---- Special match of the day ----
  get today() { return today(); }
  get dailyMatchDone() { return this.dailyMatchDay === today(); }

  // Won: pays once a day. Returns true when it paid.
  finishDaily(day, { coins, chest }) {
    if (this.dailyMatchDay === day) return false;
    this.dailyMatchDay = day;
    this.coins += coins;
    this.chests[chest] = (this.chests[chest] ?? 0) + 1;
    this.save();
    return true;
  }

  // ---- Weekly event ----
  get week() { return weekOf(today()); }
  get weekLeft() { // ms until the next event
    return weekEndDay(this.week) * DAY - (Date.now() - new Date().getTimezoneOffset() * 60000);
  }

  // { week, stars, plays } of this week's event; plays -1: not even looked at yet.
  get weeklyNow() {
    return this.weekly.week === this.week ? this.weekly : { week: this.week, stars: 0, plays: -1 };
  }

  seeWeekly() {
    if (this.weekly.week === this.week) return;
    this.weekly = { week: this.week, stars: 0, plays: 0 };
    this.save();
  }

  // An event match of that week ended: adds its stars and pays every step reached.
  addWeekly(week, won) {
    if (this.weekly.week !== week) this.weekly = { week, stars: 0, plays: 0 };
    const w = this.weekly;
    const from = w.stars;
    w.plays++;
    w.stars = Math.min(WEEKLY_TOP, from + (won ? WEEKLY.win : WEEKLY.lose));
    const steps = WEEKLY_STEPS.filter((s) => from < s.at && w.stars >= s.at).map((s) => {
      if (!s.ball) return s;
      const { ball } = weeklyEvent(week);
      if (this.owns(ball)) return { at: s.at, chest: WEEKLY.ballAgain };
      this.owned.add(ball);
      return { at: s.at, ball };
    });
    for (const s of steps) {
      this.coins += s.coins ?? 0;
      if (s.chest) this.chests[s.chest] = (this.chests[s.chest] ?? 0) + 1;
    }
    this.save();
    return { from, to: w.stars, steps };
  }

  // ---- Season road (config/season.js) ----
  // A new month: prizes nobody collected are paid, then the road starts over. Never goes back in time.
  rollSeason() {
    const id = seasonIdOf(new Date());
    if (id <= this.season.id) return;
    const old = this.season;
    if (old.id >= 0) SEASON_STEPS.forEach((s, i) => { if (old.points >= s.at && !old.claimed.includes(i)) this.paySeason(i, old.id); });
    this.season = { id, points: 0, claimed: [], seen: false };
    if (old.id >= 0) this.save(); // the first visit has nothing to write yet
  }

  // Everything the road shows: { def, points, steps: [{ ...prize, got, ready }], left: ms, seen }
  get seasonNow() {
    this.rollSeason();
    const { id, points, claimed, seen } = this.season;
    const def = seasonOf(id);
    return {
      def, points, seen,
      left: seasonEnd(id) - Date.now(),
      steps: SEASON_STEPS.map((s, i) => ({ ...s, got: claimed.includes(i), ready: points >= s.at && !claimed.includes(i) })),
    };
  }

  get seasonReady() { return this.seasonNow.steps.filter((s) => s.ready).length; }

  seeSeason() {
    if (this.season.seen) return;
    this.season.seen = true;
    this.save();
  }

  // Adds points (the caller saves); returns how many new steps that reached.
  addSeason(points) {
    this.rollSeason();
    const before = stepsAt(this.season.points);
    this.season.points += points;
    return stepsAt(this.season.points) - before;
  }

  // Collect step i. Returns what it really paid ({ coins | chest | cards + hero | hero | ball }) or null.
  claimSeason(i) {
    this.rollSeason();
    const s = SEASON_STEPS[i];
    if (!s || this.season.points < s.at || this.season.claimed.includes(i)) return null;
    this.season.claimed.push(i);
    const won = this.paySeason(i, this.season.id);
    this.save();
    return won;
  }

  paySeason(i, seasonId) {
    const s = SEASON_STEPS[i];
    const def = seasonOf(seasonId);
    let won = { coins: s.coins, chest: s.chest, cards: s.cards };
    if (s.hero) {
      if (this.hasBlob(def.hero)) won = { chest: SEASON_AGAIN };
      else { this.unlockedBlobs.add(def.hero); this.count('heroes'); won = { hero: def.hero }; }
    } else if (s.ball) {
      if (this.owns(def.ballId)) won = { chest: SEASON_AGAIN };
      else { this.owned.add(def.ballId); won = { ball: def.ballId }; }
    }
    this.coins += won.coins ?? 0;
    if (won.chest) this.chests[won.chest] = (this.chests[won.chest] ?? 0) + 1;
    if (won.cards) this.cards[def.hero] = this.blobCards(def.hero) + won.cards;
    return won;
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

  // What happened since the last celebration: { level: [from, to] | null, league: [from, to] | null }.
  // Asking counts as celebrated.
  takeNews() {
    const was = this.cheered;
    const league = LEAGUES.indexOf(this.currentLeague());
    const news = {
      level: this.level > was.level ? [was.level, this.level] : null,
      league: league > was.league ? [LEAGUES[was.league], LEAGUES[league]] : null,
    };
    if (news.level || news.league) {
      this.cheered = { level: this.level, league: Math.max(league, was.league) };
      this.save();
    }
    return news;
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

  // The next invitation reward, if enough invited players have grown up. Returns what was given.
  takeInvite(grown) {
    const step = INVITES[this.invites.taken];
    if (!step || grown < step.need) return null;
    this.invites.taken++;
    this.coins += step.coins ?? 0;
    if (step.chest) this.chests[step.chest] = (this.chests[step.chest] ?? 0) + 1;
    this.save();
    return step;
  }

  // I typed the code of the one who invited me: once.
  takeGuest() {
    if (this.invites.guest) return false;
    this.invites.guest = true;
    this.add(INVITES.guest);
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
    if (item.event) return false; // won in the weekly event only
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
    this.count('heroes');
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
    this.count('upgrades');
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

  // ---- Mastery: grows by playing with a hero (config/mastery.js) ----
  masteryPoints(id) {
    return this.mastery[id] ?? 0;
  }

  // Adds points and pays the prizes of every level reached. Returns { from, to, levels }.
  addMastery(id, points) {
    const from = this.masteryPoints(id);
    const to = from + points;
    const levels = [];
    this.mastery[id] = to;
    for (let lv = masteryAt(from).level + 1; lv <= masteryAt(to).level; lv++) {
      const r = MASTERY_REWARDS[lv];
      levels.push(lv);
      this.coins += r.coins ?? 0;
      if (r.cards) this.cards[id] = this.blobCards(id) + r.cards;
      if (r.chest) this.chests[r.chest] = (this.chests[r.chest] ?? 0) + 1;
    }
    this.save();
    return { from, to, levels };
  }

  // What this hero shows off: { dance: name or null (its own), trail, crown }. On once opened.
  heroLook(id) {
    const { level } = masteryAt(this.masteryPoints(id));
    const s = this.looks[id] ?? {};
    return {
      dance: level >= LOOK_AT.dance && DANCE_NAMES.includes(s.dance) ? s.dance : null,
      trail: level >= LOOK_AT.trail && s.trail !== false,
      crown: level >= LOOK_AT.crown && s.crown !== false,
    };
  }

  setLook(id, look) {
    const { level } = masteryAt(this.masteryPoints(id));
    if (Object.keys(look).some((k) => level < LOOK_AT[k])) return false;
    this.looks[id] = { ...this.looks[id], ...look };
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

  // ---- Tower ----
  // Floor cleared: pays coins, XP, trophies and maybe a chest; remembers the record.
  towerReward(floor, coins, chest) {
    this.towerBest = Math.max(this.towerBest, floor);
    const newArenas = this.addTrophies(TOWER.trophies);
    if (chest) this.chests[chest] = (this.chests[chest] ?? 0) + 1;
    this.count('floors');
    const xp = X.win + floor * 3;
    const levelUp = this.gainXp(xp);
    const total = coins + levelUp * X.levelUpCoins;
    this.coins += total;
    this.save();
    return { coins: total, xp, levelUp, trophies: TOWER.trophies, newArenas, season: this.seasonUp };
  }

  // Adds XP (and as many season points) and returns how many levels that gave.
  gainXp(xp) {
    this.xp += xp;
    this.seasonUp = this.addSeason(xp); // steps of the season road this reached (result card)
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
    return Object.keys(CONFIG.chests).reduce((n, id) => n + (this.chests[id] ?? 0), 0);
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
    this.count('chestsOpened');
    // 1. Coins (card packs have none)
    if (chest.coins) {
      const coinsWon = randInt(chest.coins[0], chest.coins[1]);
      this.coins += coinsWon;
      rewards.push({ kind: 'coins', amount: coinsWon, rarity: 'common' });
    }

    // 2. Chance to unlock a new character (weighted by chest tier)
    const locked = CONFIG.blobs.filter((b) => !this.hasBlob(b.id));
    if (locked.length && Math.random() < chest.unlockChance) {
      const pool = pickWeightedLocked(locked, chest.like ?? kind);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.unlockedBlobs.add(pick.id);
      this.count('heroes');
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

  onlineReward(won, mine, theirs, left) {
    if (left && mine + theirs < 4) return null;
    return this.reward('online', won, mine);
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
    const newArenas = this.addTrophies(trophyGain);
    this.save();
    return { coins, xp, levelUp, trophies: trophyGain, newArenas, season: this.seasonUp };
  }

  // ---- Trophy Road ----
  // Trophy Road = the reward milestones + the arena gates (Arena Road), sorted by trophies.
  trophyRoad() {
    const arenas = CONFIG.arenas.filter((a) => a.trophies > 0)
      .map((a) => ({ id: `ar_${a.id}`, goal: a.trophies, arena: a, reward: a.gift ?? {} }));
    return [...CONFIG.trophies.road, ...arenas].sort((a, b) => a.goal - b.goal).map((m) => {
      const claimed = this.claimedRoad.has(m.id);
      return { ...m, claimed, ready: !claimed && this.trophies >= m.goal };
    });
  }

  // ---- Arena Road ----
  arenaOpen(id) {
    const a = CONFIG.arenas.find((x) => x.id === id);
    return !!a && this.trophies >= (a.trophies ?? 0);
  }

  // Next arena still closed (null when all are open).
  get nextArena() {
    return CONFIG.arenas.find((a) => this.trophies < (a.trophies ?? 0)) ?? null;
  }

  // Adds (or removes) trophies; returns the arenas this opened for the first time.
  addTrophies(n) {
    const before = this.trophies;
    this.trophies = Math.max(0, before + n);
    const opened = CONFIG.arenas.filter((a) => a.trophies > before && a.trophies <= this.trophies);
    if (opened.length) this.count('arenas', opened.length);
    return opened;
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

  // Returns the day's reward ({ coins, chest, count }) or null.
  claimDaily() {
    const day = this.dailyReady;
    if (!day) return null;
    this.daily = { day: today(), streak: day };
    const r = CONFIG.daily[day - 1];
    if (r.chest) this.chests[r.chest] = (this.chests[r.chest] ?? 0) + (r.count ?? 1);
    this.coins += r.coins ?? 0;
    this.count('dailyDays');
    this.save();
    return r;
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
