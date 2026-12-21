import { SEASONS } from '../config/season.js';

// Unlockable 3D GLB volleyball skins (8 compressed Tripo models in public/models).
export const BALL_SKINS = [
  { id: 'none', name: '🏐 CLASSIC', price: 0, model: 'ball', trail: 0xffffff },
  { id: 'ball_gold', name: '🏆 GOLDEN', price: 220, model: 'ball_gold', trail: 0xffd54f },
  { id: 'ball_fire', name: '🔥 LAVA', price: 280, model: 'ball_fire', trail: 0xff6d00 },
  { id: 'ball_ice', name: '❄️ FROST', price: 280, model: 'ball_ice', trail: 0x40c4ff },
  { id: 'ball_neon', name: '⚡ NEON', price: 320, model: 'ball_neon', trail: 0x00e5ff },
  { id: 'ball_galaxy', name: '🌌 GALAXY', price: 380, model: 'ball_galaxy', trail: 0xc084fc },
  { id: 'ball_sakura', name: '🌸 SAKURA', price: 420, model: 'ball_sakura', trail: 0xf472b6 },
  { id: 'ball_plasma', name: '🌩️ PLASMA', price: 480, model: 'ball_plasma', trail: 0x38bdf8 },
  // Only won in the weekly event (config/weekly.js), never sold or dropped. Painted by eventBalls.js.
  { id: 'ball_ev_moon', name: '🌙 MOON', price: 0, event: true, model: 'ball_ev_moon', trail: 0xffe28a },
  { id: 'ball_ev_candy', name: '🍬 CANDY', price: 0, event: true, model: 'ball_ev_candy', trail: 0xff8ed0 },
  { id: 'ball_ev_storm', name: '💨 STORM', price: 0, event: true, model: 'ball_ev_storm', trail: 0x5eead4 },
  { id: 'ball_ev_titan', name: '💪 TITAN', price: 0, event: true, model: 'ball_ev_titan', trail: 0xffb52e },
  { id: 'ball_ev_snow', name: '❄️ SNOWFLAKE', price: 0, event: true, model: 'ball_ev_snow', trail: 0xbfe6ff },
  { id: 'ball_ev_bolt', name: '🌩️ THUNDER', price: 0, event: true, model: 'ball_ev_bolt', trail: 0xb79bff },
  { id: 'ball_ev_pixel', name: '👾 PIXEL', price: 0, event: true, model: 'ball_ev_pixel', trail: 0x22d3a8 },
  { id: 'ball_ev_dragon', name: '🐉 DRAGON', price: 0, event: true, model: 'ball_ev_dragon', trail: 0xff5a36 },
  // The last prize of every season road (config/season.js).
  ...SEASONS.map((s) => ({
    id: s.ballId, name: `${s.icon} ${s.ball.name[1]}`, tr: `${s.icon} ${s.ball.name[0]}`, price: 0, event: true, model: s.ballId, trail: parseInt(s.ball.strips[0].slice(1), 16),
  })),
];

export function ballSkinById(id) {
  return BALL_SKINS.find((b) => b.id === id) ?? BALL_SKINS[0];
}
