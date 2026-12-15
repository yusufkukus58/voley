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
const loaderEl = document.getElementById('loader');
const loadBar = loaderEl?.querySelector('.load-bar i');
const loadMsg = loaderEl?.querySelector('.load-msg');

try {
  const models = await loadModels([...names], (done, total) => {
    const pct = total ? Math.round((done / total) * 100) : 100;
    if (loadBar) loadBar.style.width = `${pct}%`;
    if (loadMsg) loadMsg.textContent = `Loading ${pct}%`;
  });
  initCostumes(models);
  const game = new Game(document.getElementById('game'), models);
  game.start();

  // Dev only: inspect/drive the game from the browser console.
  if (import.meta.env.DEV) window.game = game;

  if (loaderEl) {
    loaderEl.classList.add('done');
    setTimeout(() => loaderEl.remove(), 320);
  }
} catch (err) {
  console.error('[boot] failed to start game:', err);
  if (loadMsg) loadMsg.textContent = 'Failed to load game. Please refresh.';
}
