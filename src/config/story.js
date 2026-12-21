// Match twists, the story map (9 worlds × 5 stages) and the special match of the day.
// Texts are [Turkish, English].

// What a twist can change (all optional):
//   mods        for both players, see config/powers.js
//   ball        { size, grav } multipliers of the ball
//   grav        gravity for everything     wind   pushes the ball, turns around now and then
//   slip        icy sand                   double every point counts twice
//   rush        { step, max }: the whole match speeds up with every touch of a rally
//   bubbles     seconds between power-up bubbles [min, max]
export const TWISTS = {
  giantBall: { icon: '🏐', name: ['DEV TOP', 'GIANT BALL'], desc: ['Top kocaman', 'The ball is huge'], ball: { size: 1.55 } },
  tinyBall: { icon: '🐜', name: ['MİNİ TOP', 'TINY BALL'], desc: ['Top minicik, gözünü ayırma', 'The ball is tiny, keep your eye on it'], ball: { size: 0.72 } },
  moon: { icon: '🌙', name: ['AY YERÇEKİMİ', 'MOON GRAVITY'], desc: ['Herkes ve top yavaş düşer', 'Everything falls slowly'], grav: 0.7 },
  heavy: { icon: '🪨', name: ['KAYA TOP', 'ROCK BALL'], desc: ['Top ağır, çabuk düşer', 'The ball is heavy and drops fast'], ball: { grav: 1.4 } },
  wind: { icon: '💨', name: ['FIRTINA', 'STORM'], desc: ['Rüzgar topu bir o yana bir bu yana iter', 'The wind pushes the ball around'], wind: 4.2 },
  ice: { icon: '🧊', name: ['BUZLU KUM', 'ICY SAND'], desc: ['Yer kayıyor, erken fren yap', 'The sand is slippery'], slip: true },
  giants: { icon: '💪', name: ['DEVLER MAÇI', 'CLASH OF GIANTS'], desc: ['İki taraf da dev', 'Both sides are giants'], mods: { size: 0.28 } },
  minis: { icon: '🐜', name: ['MİNİKLER', 'LITTLE ONES'], desc: ['İki taraf da ufacık', 'Both sides are tiny'], mods: { size: -0.25 } },
  turbo: { icon: '⚡', name: ['TURBO MAÇ', 'TURBO MATCH'], desc: ['Herkes çok hızlı koşar', 'Everybody runs very fast'], mods: { speed: 0.3 } },
  electric: { icon: '🌩️', name: ['ELEKTRİKLİ', 'ELECTRIFIED'], desc: ['Her 2. smaç elektriklenir', 'Every 2nd smash is electrified'], mods: { nth: 2 } },
  superRush: { icon: '⭐', name: ['SÜPER ŞENLİĞİ', 'SUPER RUSH'], desc: ['Süper bar 3 kat hızlı dolar', 'Supers charge 3× faster'], mods: { fill: 2 } },
  double: { icon: '✖️', name: ['ÇİFTE SAYI', 'DOUBLE POINTS'], desc: ['Her sayı 2 puan', 'Every point counts twice'], double: true },
  bubbles: { icon: '🫧', name: ['BALON YAĞMURU', 'BUBBLE RAIN'], desc: ['Güç balonları peş peşe gelir', 'Power-up bubbles keep coming'], bubbles: [1.5, 3] },
  rush: { icon: '⏩', name: ['HIZLANAN RALLİ', 'SPEEDING RALLY'], desc: ['Ralli uzadıkça maç hızlanır', 'The longer the rally, the faster it gets'], rush: { step: 0.05, max: 0.45 } },
  springs: { icon: '🦘', name: ['ÇİFT ZIPLAMA', 'DOUBLE JUMP'], desc: ['Herkes havada bir kez daha zıplar', 'Everybody can jump again in the air'], mods: { doubleJump: 1 } },
};

// Worlds in order. rivals: stages 1-4, boss: stage 5. twists: stages 2 and 4.
export const WORLDS = [
  { arena: 'day', rivals: ['orange', 'pink', 'panda', 'cowboy'], boss: 'shark', twists: ['giantBall', 'bubbles'], chest: 'bronze' },
  { arena: 'sunset', rivals: ['pink', 'cowboy', 'orange', 'panda'], boss: 'pirate', twists: ['wind', 'springs'], chest: 'bronze' },
  { arena: 'night', rivals: ['ninja', 'panda', 'wizard', 'alien'], boss: 'phantom', twists: ['tinyBall', 'superRush'], chest: 'gold' },
  { arena: 'ice', rivals: ['panda', 'penguin', 'robot', 'knight'], boss: 'yeti', twists: ['ice', 'minis'], chest: 'gold' },
  { arena: 'volcano', rivals: ['cowboy', 'dino', 'knight', 'samurai'], boss: 'dragon', twists: ['electric', 'heavy'], chest: 'gold' },
  { arena: 'neon', rivals: ['ninja', 'astronaut', 'phantom', 'wizard'], boss: 'robot', twists: ['turbo', 'double'], chest: 'gold' },
  { arena: 'space', rivals: ['robot', 'astronaut', 'phantom', 'zeus'], boss: 'alien', twists: ['moon', 'giantBall'], chest: 'mega' },
  { arena: 'dojo', rivals: ['ninja', 'fox', 'king', 'zeus'], boss: 'samurai', twists: ['giants', 'electric'], chest: 'mega' },
  { arena: 'candy', rivals: ['bee', 'pink', 'dino', 'king'], boss: 'cupcake', twists: ['springs', 'superRush'], chest: 'mega' },
];
export const STAGES = 5;
// Where the five stages sit on the world's picture, in % of its width and height.
export const STAGE_PATH = [[10, 68], [30, 44], [50, 66], [69, 40], [89, 56]];

// Third star: something to pull off during the match. key: a number in game.matchStats.
const SKILLS = {
  smashes: (n) => [`${n} smaç vur`, `Hit ${n} smashes`],
  perfects: (n) => [`${n} KUSURSUZ smaç vur`, `Hit ${n} PERFECT smash${n > 1 ? 'es' : ''}`],
  maxRally: (n) => [`${n} vuruşluk ralli yap`, `Reach a rally of ${n}`],
  digs: (n) => [`${n} manşet yap`, `Make ${n} digs`],
  supers: (n) => [`Süperini ${n} kez kullan`, `Use your super ${n > 1 ? `${n} times` : 'once'}`],
};

// Stage n = 0..44. Everything a match needs to know about it.
export function stageOf(n, heroId = null) {
  const w = Math.floor(n / STAGES);
  const i = n % STAGES;
  const world = WORLDS[w];
  if (!world) return null;
  const boss = i === STAGES - 1;
  const skill = [['smashes', 3 + Math.floor(w / 2)], ['perfects', 1 + Math.floor(w / 3)], ['maxRally', 6 + w], ['digs', 2 + Math.floor(w / 2)], ['supers', 1]][i];
  const twist = i === 1 ? world.twists[0] : i === 3 ? world.twists[1] : null;
  const twice = twist && TWISTS[twist].double ? 2 : 1;
  const concede = (boss ? 4 : 2) * twice;
  const rival = boss ? world.boss : world.rivals[i];
  return {
    n,
    w,
    i,
    boss,
    arena: world.arena,
    // Never yourself (a boss stays: that duel is a mirror match).
    rival: rival === heroId && !boss ? (heroId === 'orange' ? 'blue' : 'orange') : rival,
    twist,
    bot: n < 7 ? 'easy' : n < 23 ? 'medium' : 'hard',
    rivalLevel: Math.min(5, 1 + Math.floor(n / 8)),
    extra: Math.min(0.5, Math.max(0, n - 30) * 0.05),
    winScore: (boss ? 7 : 5) * twice,
    coins: 40 + 6 * n + (boss ? 60 : 0),
    goals: [
      { text: boss ? ['Boss\'u yen', 'Beat the boss'] : ['Maçı kazan', 'Win the match'], done: (won) => won },
      { text: [`En fazla ${concede} sayı ye`, `Concede ${concede} points at most`], done: (won, scores) => won && scores[1] <= concede },
      { text: SKILLS[skill[0]](skill[1]), done: (won, scores, stats) => won && (stats[skill[0]] ?? 0) >= skill[1] },
    ],
  };
}
export const STAGE_COUNT = WORLDS.length * STAGES;
export const STORY = {
  starCoins: 30,      // for every star after the first
  replayCoins: 15,    // winning a stage again
  bossCards: 6,       // cards of the boss hero for the first win
  worldChest: 'mega', // all 15 stars of a world
};

// The special match of the day: one prize a day, the same match for everybody.
const DAILY_TWISTS = ['giantBall', 'moon', 'bubbles', 'giants', 'superRush', 'wind', 'minis', 'double', 'electric', 'turbo', 'tinyBall', 'springs', 'heavy', 'ice'];
export const DAILY = { coins: 150, chest: 'gold', matchTime: 60 };

// day: days since 1970 in local time. heroes / arenas: ids to pick from.
export function dailyMatch(day, heroes, arenas, heroId) {
  const rivals = heroes.filter((id) => id !== heroId);
  return {
    day,
    twist: DAILY_TWISTS[day % DAILY_TWISTS.length],
    arena: arenas[(day * 3) % arenas.length],
    rival: rivals[(day * 7) % rivals.length],
  };
}
