import { CONFIG } from './config/config.js';
import { loadModels } from './assets/loader.js';
import { Game } from './core/game.js';
import { loadSetup } from './core/setup.js';
import { initTapFx } from './ui/tapFx.js';
import { L } from './core/i18n.js';

initTapFx();

// Two-phase startup: load only essential core models first (3 starter blobs + active picks,
// classic ball, active arena props), start immediately (~1.4 MB), then stream the 9 themed
// unlockable heroes, themed arena props, extra 3D balls & trophy silently in the background!
const saved = loadSetup();
const activeBlobs = [saved.p1, saved.p2]
  .map((id) => CONFIG.blobs.find((b) => b.id === id)?.model)
  .filter(Boolean);
const activeTheme = CONFIG.arenas.find((a) => a.id === saved.arena)?.theme ?? 'beach';

const critical = new Set([
  CONFIG.models.ball,
  CONFIG.models.podium,
  ...CONFIG.blobs.filter((b) => b.rarity === 'common').map((b) => b.model),
  ...activeBlobs,
  ...CONFIG.props.filter((p) => (p.theme ?? 'beach') === activeTheme).slice(0, 3).map((p) => p.model),
]);

const deferred = new Set([
  ...Object.values(CONFIG.models),
  ...CONFIG.blobs.map((b) => b.model),
  ...CONFIG.props.map((p) => p.model),
]);
for (const name of critical) deferred.delete(name);

const loaderEl = document.getElementById('loader');
const loadBar = loaderEl?.querySelector('.load-bar i');
const loadMsg = loaderEl?.querySelector('.load-msg');

try {
  const models = await loadModels([...critical], (done, total) => {
    const pct = total ? Math.round((done / total) * 100) : 100;
    if (loadBar) loadBar.style.width = `${pct}%`;
    if (loadMsg) loadMsg.textContent = `${L('Yükleniyor', 'Loading')} ${pct}%`;
  });
  const game = new Game(document.getElementById('game'), models);
  game.start();
  if (game.profile.isNew) game.startTutorial();

  // Dev only: inspect/drive the game from the browser console.
  if (import.meta.env.DEV) window.game = game;

  if (loaderEl) {
    loaderEl.classList.add('done');
    setTimeout(() => loaderEl.remove(), 320);
  }

  // Background stream: unlockable heroes, themed scenery props, trophy & extra 3D balls.
  if (deferred.size) {
    loadModels([...deferred]).then((extra) => game.mergeModels(extra));
  }
} catch (err) {
  console.error('[boot] failed to start game:', err);
  if (loadMsg) loadMsg.textContent = L('Oyun yüklenemedi. Lütfen sayfayı yenileyin.', 'Failed to load game. Please refresh.');
}
