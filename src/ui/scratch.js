import { calm } from '../core/calm.js';
import { CONFIG } from '../config/config.js';
import { scratchNow, takeScratch } from '../core/market.js';
import { createSparkles } from './sparkles.js';
import { coinSvg, chestSvg } from './icons.js';
import { art } from './art.js';
import { L, chestName, blobName } from '../core/i18n.js';
import './scratch.css';

// A scratch card, full screen: rub the silver off with a finger or the mouse, three of the same win.
// Space or "scratch all" opens everything. The prize already belongs to the player (core/market.js).

const COLS = 3;
const ROWS = 2;
const GRID = 8; // how finely each field is watched, per side

function symbol(x, hero, portraits) {
  if (x.coins) return `${coinSvg(60)}<b>${x.coins}</b>`;
  if (x.chest) return `${chestSvg(x.chest, 70)}`;
  return `<img class="sc-hero" src="${portraits[hero.id] ?? ''}" alt="" draggable="false"><b>×${x.cards}</b>`;
}
function label(x, hero) {
  if (x.coins) return L(`${x.coins} ALTIN`, `${x.coins} COINS`);
  if (x.chest) return chestName(x.chest, CONFIG.chests[x.chest].name);
  return L(`${x.cards} ${blobName(hero)} KARTI`, `${x.cards} ${blobName(hero)} CARDS`);
}

// open(kind): opens the chest or pack that was won. onDone: the screen is closed.
export function showScratch({ profile, portraits, sound = () => {}, open, onDone = () => {} }) {
  const game = takeScratch(profile);
  if (!game) return false;
  const { prize, cells, hero } = game;
  const el = document.createElement('div');
  el.className = 'sc';
  el.innerHTML = `
    <i class="sc-rays"></i>
    <div class="sc-card">
      <div class="sc-win">
        ${cells.map((c, i) => `<div class="sc-cell ${c === prize ? 'hit' : ''}" data-i="${i}"><span>${symbol(c, hero, portraits)}</span></div>`).join('')}
        <canvas class="sc-foil"></canvas>
      </div>
      <img class="sc-frame" src="${art('scratch/frame')}" alt="" draggable="false">
      <img class="sc-show" src="ui/coin.png" alt="" draggable="false">
    </div>
    <div class="sc-side">
      <h2>${L('KAZI KAZAN', 'SCRATCH CARD')}</h2>
      <div class="sc-play">
        <p>${L('3 AYNISINI BUL!', 'FIND 3 OF A KIND!')}</p>
        <div class="sc-list">${CONFIG.scratch.prizes.map((x) => `<span>${symbol(x, hero, portraits)}</span>`).join('')}</div>
        <button class="sc-all">${L('HEPSİNİ KAZI', 'SCRATCH ALL')}</button>
      </div>
      <div class="sc-prize"><div class="sc-big"><i></i>${symbol(prize, hero, portraits)}</div><h3>${label(prize, hero)}</h3><div class="sc-btns"></div></div>
    </div>
    <img class="sc-coin" src="ui/coin.png" alt="" draggable="false">
    <canvas class="sc-fx"></canvas>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s);
  const foil = q('.sc-foil');
  const coin = q('.sc-coin');
  const fx = createSparkles(q('.sc-fx'));
  const g = foil.getContext('2d', { willReadFrequently: false });
  const seen = cells.map(() => new Set());
  const opened = new Set();
  let done = false;
  let doneAt = 0;
  let down = null;
  let lastNoise = 0;
  let touched = false;

  // The silver, with the word on it. Painted once the picture is there (plain grey until then).
  const W = Math.max(1, foil.clientWidth);
  const H = Math.max(1, foil.clientHeight);
  const dpr = Math.min(2, devicePixelRatio || 1);
  foil.width = W * dpr;
  foil.height = H * dpr;
  const silver = (img) => {
    if (touched) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (img) g.drawImage(img, 0, 0, W, H);
    else { g.fillStyle = '#b9bec6'; g.fillRect(0, 0, W, H); }
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(-0.14);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${H * 0.17}px "Lilita One", sans-serif`;
    const word = L('KAZI!', 'SCRATCH!');
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 2; x++) {
        const px = x * H * 0.82 + (y % 2) * H * 0.41;
        g.fillStyle = 'rgba(255,255,255,.75)';
        g.fillText(word, px + 1.5, y * H * 0.28 + 1.5);
        g.fillStyle = 'rgba(92,100,114,.5)';
        g.fillText(word, px, y * H * 0.28);
      }
    }
    g.restore();
  };
  silver();
  const pic = new Image();
  pic.src = art('scratch/foil');
  pic.decode().then(() => silver(pic)).catch(() => {});

  const R = H * 0.115;
  function rub(x0, y0, x1, y1) {
    touched = true;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineWidth = R * 2;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1 + 0.01, y1);
    g.stroke();
    for (let k = 0; k < 4; k++) { // ragged edge
      const a = Math.random() * 7;
      g.beginPath();
      g.arc(x1 + Math.cos(a) * R, y1 + Math.sin(a) * R, R * (0.15 + Math.random() * 0.2), 0, 7);
      g.fill();
    }
    // What is bare now?
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (R * 0.6)));
    const [sx, sy] = [W / COLS / GRID, H / ROWS / GRID];
    for (let i = 0; i <= n; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n];
      for (let gx = Math.max(0, Math.floor((x - R) / sx)); gx <= Math.min(COLS * GRID - 1, (x + R) / sx); gx++) {
        for (let gy = Math.max(0, Math.floor((y - R) / sy)); gy <= Math.min(ROWS * GRID - 1, (y + R) / sy); gy++) {
          if (Math.hypot((gx + 0.5) * sx - x, (gy + 0.5) * sy - y) > R) continue;
          seen[Math.floor(gy / GRID) * COLS + Math.floor(gx / GRID)].add((gy % GRID) * GRID + (gx % GRID));
        }
      }
    }
    seen.forEach((s, i) => { if (s.size > GRID * GRID * 0.5) reveal(i); });
  }

  function reveal(i) {
    if (opened.has(i)) return;
    opened.add(i);
    const cell = el.querySelector(`[data-i="${i}"]`);
    cell.classList.add('open');
    const hits = [...opened].filter((k) => cells[k] === prize).length;
    if (done) return;
    sound(cells[i] === prize ? `scratchHit${Math.min(3, hits)}` : 'cardFlip');
    if (hits === 3) setTimeout(finish, calm.matches ? 100 : 420);
  }

  // Three of a kind are out: the rest of the silver goes, the prize comes.
  function finish() {
    if (done || !el.isConnected) return;
    done = true;
    doneAt = performance.now();
    down = null;
    cells.forEach((_, i) => reveal(i));
    el.classList.add('done');
    const great = !!prize.great;
    sound(great ? 'cardLegend' : 'cardNew');
    const b = q('.sc-big').getBoundingClientRect();
    const at = [b.left + b.width / 2, b.top + b.height / 2];
    fx.ring(...at, 240, '#ffe27a');
    fx.burst(...at, { count: calm.matches ? 12 : 50, color: '#ffcc2e', speed: 620, size: 12 });
    el.querySelectorAll('.sc-cell.hit').forEach((c) => {
      const r = c.getBoundingClientRect();
      fx.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 14, color: '#ffe27a', speed: 340, size: 9 });
    });
    if (prize.coins && !calm.matches) fx.coins(at[0], at[1], { count: Math.min(40, 8 + prize.coins / 20), power: 700, spread: 220, size: 13 });
    if (great && !calm.matches) {
      ['#ff6fa0', '#5fe08a', '#5cc8ff', '#ffcc2e', '#c084fc', '#ff6fa0'].forEach((c, i) => setTimeout(() => {
        if (el.isConnected) fx.rocket(innerWidth * (0.1 + ((i * 0.37) % 0.8)), innerHeight * (0.15 + (i % 3) * 0.1), c, () => sound('firework'));
      }, 200 + i * 300));
    }
    const now = scratchNow(profile);
    const again = now.left > 0 && profile.coins >= now.price;
    q('.sc-btns').innerHTML = `
      ${prize.chest ? `<button class="sc-go open">${L('HEMEN AÇ!', 'OPEN NOW!')}</button>` : `<button class="sc-go ok">${L('SÜPER!', 'GREAT!')}</button>`}
      ${again ? `<button class="sc-go more">${L('BİR DAHA', 'ONE MORE')} ${now.price} ${coinSvg(20)}</button>` : ''}
      ${prize.chest ? `<button class="sc-go ok small">${L('SONRA', 'LATER')}</button>` : ''}`;
  }

  // A tap on "scratch all": the coin runs over the card in a zigzag by itself.
  function all() {
    if (done || el.classList.contains('auto')) return;
    el.classList.add('auto');
    down = null;
    if (calm.matches) { finish(); return; }
    const path = Array.from({ length: 11 }, (_, i) => [(i / 10) * W, i % 2 ? H * 0.96 : H * 0.04]);
    const t0 = performance.now();
    let last = path[0];
    let corner = 0;
    const step = (t) => {
      if (!el.isConnected || done) return;
      const k = Math.min(9.999, Math.max(0, ((t - t0) / 1150) * 10));
      const i = Math.floor(k);
      const p = [0, 1].map((a) => path[i][a] + (path[i + 1][a] - path[i][a]) * (k - i));
      while (corner < i) { corner++; scrape(last, path[corner]); last = path[corner]; } // slow frames skip no stroke
      scrape(last, p);
      last = p;
      if (k < 9.99) requestAnimationFrame(step); else setTimeout(finish, 300);
    };
    requestAnimationFrame(step);
  }

  function scrape(a, b) {
    rub(...a, ...b);
    const r = foil.getBoundingClientRect();
    const [x, y] = [r.left + b[0], r.top + b[1]];
    coin.style.translate = `${x}px ${y}px`;
    const now = performance.now();
    if (now - lastNoise > 75 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 1) {
      lastNoise = now;
      sound('scratch');
      if (!calm.matches) fx.flakes(x, y, 4);
    }
  }

  const spot = (e) => { const r = foil.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const card = q('.sc-card');
  card.addEventListener('pointerdown', (e) => {
    if (done || el.classList.contains('auto')) return;
    down = spot(e);
    el.classList.add('rub');
    try { card.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    scrape(down, down);
  });
  card.addEventListener('pointermove', (e) => {
    if (!down || done) return;
    for (const m of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = spot(m); scrape(down, p); down = p; if (done) return; }
  });
  const up = () => { down = null; };
  card.addEventListener('pointerup', up);
  card.addEventListener('pointercancel', up);

  function close() {
    removeEventListener('keydown', onKey, true);
    el.remove();
    onDone();
  }
  function onKey(e) {
    e.stopImmediatePropagation();
    if (!['Space', 'Enter', 'Escape'].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!done) { if (e.code === 'Escape') finish(); else all(); } else if (performance.now() - doneAt > 600) close();
  }
  addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('sc-all')) { all(); return; }
    if (performance.now() - doneAt < 300) return;
    sound('tap');
    if (b.classList.contains('more')) { close(); showScratch({ profile, portraits, sound, open, onDone }); } else if (b.classList.contains('open')) { close(); open(prize.chest); } else close();
  });
  sound('packIn');
  return true;
}
