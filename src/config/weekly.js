import { TWISTS } from './story.js';

// The weekly event: every Monday a new one, for seven days. It mixes two match rules and its top
// prize is a ball that only this event gives (the event is back when all the others had their turn).
// Texts are [Turkish, English].
//   rules  twists of story.js played together      ball  id in ballSkins.js     sky  colors of the panel
export const WEEKLY_EVENTS = [
  { id: 'moonFest', icon: '🌙', name: ['AY FESTİVALİ', 'MOON FESTIVAL'], rules: ['moon', 'giantBall'], arena: 'space',
    rivals: ['alien', 'astronaut', 'robot', 'phantom'], ball: 'ball_ev_moon', sky: ['#6d4fe0', '#1d1650'] },
  { id: 'bubbleParty', icon: '🫧', name: ['BALON PARTİSİ', 'BUBBLE PARTY'], rules: ['bubbles', 'superRush'], arena: 'day',
    rivals: ['pink', 'panda', 'orange', 'shark'], ball: 'ball_ev_candy', sky: ['#ff7ac6', '#8a2c86'] },
  { id: 'stormCup', icon: '💨', name: ['FIRTINA KUPASI', 'STORM CUP'], rules: ['wind', 'double'], arena: 'sunset',
    rivals: ['pirate', 'cowboy', 'shark', 'ninja'], ball: 'ball_ev_storm', sky: ['#1fb6b0', '#0c4a63'] },
  { id: 'titans', icon: '💪', name: ['DEVLERİN SAVAŞI', 'BATTLE OF TITANS'], rules: ['giants', 'heavy'], arena: 'volcano',
    rivals: ['dragon', 'dino', 'knight', 'yeti'], ball: 'ball_ev_titan', sky: ['#f06a2c', '#6d1d16'] },
  { id: 'iceShow', icon: '❄️', name: ['BUZ ŞÖLENİ', 'ICE SHOW'], rules: ['ice', 'turbo'], arena: 'ice',
    rivals: ['yeti', 'panda', 'astronaut', 'knight'], ball: 'ball_ev_snow', sky: ['#4cb8f5', '#173f86'] },
  { id: 'thunder', icon: '🌩️', name: ['ŞİMŞEK GECESİ', 'THUNDER NIGHT'], rules: ['electric', 'springs'], arena: 'night',
    rivals: ['zeus', 'wizard', 'ninja', 'phantom'], ball: 'ball_ev_bolt', sky: ['#7c5cf0', '#1a1a4a'] },
  { id: 'tinyWorld', icon: '🐜', name: ['MİNİK DÜNYA', 'TINY WORLD'], rules: ['minis', 'tinyBall'], arena: 'neon',
    rivals: ['robot', 'pink', 'alien', 'ninja'], ball: 'ball_ev_pixel', sky: ['#22c7a9', '#4a1d7c'] },
  { id: 'dragonRush', icon: '🔥', name: ['EJDER KOŞUSU', 'DRAGON RUSH'], rules: ['rush', 'superRush'], arena: 'dojo',
    rivals: ['samurai', 'ninja', 'king', 'dragon'], ball: 'ball_ev_dragon', sky: ['#ef4444', '#5b1020'] },
];

export const WEEKLY = { win: 3, lose: 1, matchTime: 60, ballAgain: 'mega' }; // ballAgain: chest when the ball is already owned
// Event stars → prize, paid by itself. The last step is the ball.
export const WEEKLY_STEPS = [
  { at: 3, coins: 100 },
  { at: 9, chest: 'bronze' },
  { at: 15, coins: 250 },
  { at: 22, chest: 'gold' },
  { at: 30, ball: true },
];
export const WEEKLY_TOP = WEEKLY_STEPS.at(-1).at;

// Weeks start on Monday. day: days since 1 January 1970 (a Thursday) in local time.
export const weekOf = (day) => Math.floor((day + 3) / 7);
export const weekEndDay = (week) => (week + 1) * 7 - 3;
export const weeklyEvent = (week) => WEEKLY_EVENTS[((week % WEEKLY_EVENTS.length) + WEEKLY_EVENTS.length) % WEEKLY_EVENTS.length];

// The event's two rules as one twist.
export function weeklyTwist(ev) {
  const out = { icon: ev.icon, name: ev.name };
  for (const { icon, name, desc, mods, ball, ...rest } of ev.rules.map((id) => TWISTS[id])) {
    Object.assign(out, rest);
    if (mods) out.mods = { ...out.mods, ...mods };
    if (ball) out.ball = { ...out.ball, ...ball };
  }
  return out;
}
