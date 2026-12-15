import { CONFIG } from './config/config.js';
import { loadModels } from './assets/loader.js';
import { Game } from './core/game.js';
import { COSTUMES, initCostumes } from './entities/costumes.js';

// Entry point: preload every model (characters, ball, net, trophy, props), then boot into #game.
const names = new Set([
  ...Object.values(CONFIG.models),
  ...CONFIG.blobs.map((b) => b.model),
  ...CONFIG.props.map((p) => p.model),
  ...COSTUMES.filter((c) => c.model).map((c) => c.model),
]);
const models = await loadModels([...names]);
initCostumes(models);
const game = new Game(document.getElementById('game'), models);
game.start();

// Dev only: inspect/drive the game from the browser console.
if (import.meta.env.DEV) window.game = game;
