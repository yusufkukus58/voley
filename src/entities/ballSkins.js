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
];

export function ballSkinById(id) {
  return BALL_SKINS.find((b) => b.id === id) ?? BALL_SKINS[0];
}
