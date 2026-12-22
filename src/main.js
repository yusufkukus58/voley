import { CONFIG } from './config/config.js';
import './ui/polish.css';
import './ui/content.css';
import './ui/panels.css';
import { streamModels, loadModels } from './assets/loader.js';
import { Game } from './core/game.js';
import { loadSetup } from './core/setup.js';
import { initTapFx } from './ui/tapFx.js';
import { initPanelFx } from './ui/panelFx.js';
import { initHeroCards } from './ui/heroCard.js';
import { initInstall } from './ui/install.js';
import { L } from './core/i18n.js';
import { art, iconUrl } from './ui/art.js';

import { loadPlatform, platform } from './core/platform.js';

if (import.meta.env.MODE === 'crazygames') loadPlatform();
else if (!import.meta.env.VITE_ANDROID) initInstall();
initTapFx();
initPanelFx();
initHeroCards();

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

// The browser does not let us save (profile.js): a small note, once.
addEventListener('blob-unsaved', () => {
  const note = document.createElement('div');
  note.className = 'unsaved-note';
  note.textContent = L('⚠️ İlerlemen kaydedilemiyor. Tarayıcında site verilerine izin ver.', '⚠️ Your progress cannot be saved. Allow site data in your browser.');
  const show = () => {
    if (document.getElementById('loader')) { setTimeout(show, 500); return; }
    document.body.append(note);
    setTimeout(() => note.remove(), 8000);
  };
  show();
}, { once: true });

document.querySelector('#rotate span').textContent = L('Telefonunu yan çevir', 'Turn your phone sideways');

const loaderEl = document.getElementById('loader');
const loadBar = loaderEl?.querySelector('.load-bar i');
const loadMsg = loaderEl?.querySelector('.load-msg');

// The bar covers the whole start: code (creeps by CSS), models and pictures, then building the game.
// It moves by a transform transition, which keeps going even while building blocks the page.
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const painted = () => Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), nap(120)]);
const barAt = () => {
  const width = loadBar?.offsetWidth;
  return width ? Math.max(0, 100 + (new DOMMatrixReadOnly(getComputedStyle(loadBar).transform).m41 / width) * 100) : 0;
};
let barGoal = 0;
function moveBar(pct, ms) {
  if (!loadBar || pct <= barGoal) return;
  if (!barGoal) {
    loadBar.style.transform = `translateX(${barAt() - 100}%)`;
    loadBar.style.animation = 'none';
    loadBar.getBoundingClientRect();
  }
  barGoal = pct;
  loadBar.style.transition = `transform ${ms}ms cubic-bezier(.2,.6,.4,1)`;
  loadBar.style.transform = `translateX(${pct - 100}%)`;
}
let counting = true;
(function count() {
  if (!counting || !loadMsg) return;
  loadMsg.textContent = `${L('Yükleniyor', 'Loading')} ${L('%', '')}${Math.round(barAt())}${L('', '%')}`;
  requestAnimationFrame(count);
})();

// A random tip under the loading bar; its picture (assets/art/tips/<n>) shows once it is drawn.
const touch = matchMedia('(pointer: coarse)').matches;
const key = touch ? L('butona', 'the button') : L('SPACE', 'SPACE');
const TIPS = [
  L(`Top alçaktan gelirken <b>${key}</b> bas: manşetle havaya kaldır.`, `Ball coming low? Press <b>${key}</b> to bump it up.`),
  touch ? L('Yardımlı modda <b>sağa bir kez dokun</b>, zıplayıp smaç vur!', 'In Assist, <b>tap the right side once</b> to jump and smash!')
    : L(`Top yüksekteyken <b>basılı tut</b>: blob zıplar ve smaçı kendisi vurur.`, `Ball high? <b>Hold</b> it: your blob jumps and smashes by itself.`),
  L(`Zıplayınca top tepedeyken <b>bir daha bas</b>: ⚡ KUSURSUZ SMAÇ!`, `In the air, press <b>again</b> at the top: ⚡ PERFECT SMASH!`),
  L(`Süper çubuğu dolunca <b>${touch ? 'SÜPER butonuna' : 'S'}</b> bas, gücünü patlat!`, `Super bar full? Press <b>${touch ? 'SUPER' : 'S'}</b> and unleash it!`),
  L(`Sahadaki <b>güç balonlarını</b> topla patlat, sürpriz güçler kazan.`, `Pop the <b>power bubbles</b> with the ball for surprise powers.`),
  L(`Rakip smaç atarken filede zıpla: <b>BLOK!</b>`, `Jump at the net when the rival smashes: <b>BLOCK!</b>`),
];
const tipEl = loaderEl?.querySelector('.load-tip');
if (tipEl) {
  const n = Math.floor(Math.random() * TIPS.length);
  const pic = art(`tips/${n + 1}`);
  tipEl.innerHTML = `${pic ? `<img src="${pic}" alt="">` : ''}<span>💡 ${TIPS[n]}</span>`;
}

// The lobby's pictures come along with the first models, so no tile is ever empty.
const lobbyPics = [
  ...['gift', 'wheel', 'medal', 'quest', 'trophy', 'coin', 'gear'].map((n) => `ui/${n}.png`), 'ui/pack_star.webp',
  art('tower/bg'), art('tower/tower'), iconUrl('💪'), iconUrl('🏐'), (CONFIG.arenas.find((a) => a.id === saved.arena) ?? CONFIG.arenas[0]).texture,
].filter(Boolean).map((src) => {
  const img = new Image();
  img.src = src;
  return img.decode().catch(() => {});
});
const parts = critical.size + lobbyPics.length;
let partsDone = 0;
const partDone = () => moveBar(30 + (50 * ++partsDone) / parts, 350);
lobbyPics.forEach((pic) => pic.then(partDone));
const picsReady = Promise.race([Promise.all(lobbyPics), new Promise((r) => setTimeout(r, 6000))]);

try {
  const models = await loadModels([...critical], partDone);
  await picsReady;
  counting = false;
  if (loadMsg) loadMsg.textContent = L('Saha hazırlanıyor...', 'Preparing the court...');
  moveBar(96, 1500);
  await painted(); // the move must be on screen before building blocks the page
  const game = new Game(document.getElementById('game'), models);
  platform.ready(game.sfx);
  game.start();
  // Invite link (?oda=CODE): straight to the online panel with the code filled in.
  const room = new URLSearchParams(location.search).get('oda');
  if (room) {
    history.replaceState(null, '', location.pathname);
    game.menu.openPanel('online', room);
  } else if (game.profile.isNew) game.startTutorial();

  // Dev only: inspect/drive the game from the browser console.
  if (import.meta.env.DEV) window.game = game;

  if (loaderEl) {
    await painted();
    moveBar(100, 180);
    await nap(240);
    loaderEl.classList.add('done');
    setTimeout(() => loaderEl.remove(), 320);
  }

  // Background stream: unlockable heroes, themed scenery props, trophy & extra 3D balls.
  if (deferred.size) {
    streamModels([...deferred], models, (name, model) => game.refreshModel(name, model))
      .then((extra) => game.mergeModels(extra))
      .catch((err) => console.warn('[assets] background load failed', err));
  }
} catch (err) {
  console.error('[boot] failed to start game:', err);
  counting = false;
  if (loadMsg) loadMsg.textContent = L('Oyun yüklenemedi. Lütfen sayfayı yenileyin.', 'Failed to load game. Please refresh.');
}
