import { waitForHeroes } from '../assets/loader.js';
import { L } from '../core/i18n.js';
import { calm } from '../core/calm.js';
import { heroCard, cardVars } from './heroCard.js';
import './vsScreen.css';

// Intro before a match: the two hero cards fly in, clash in the middle, lightning strikes between them.
// Resolves when done (about 2.6 s) or right away on a click / key press.
// left/right: CONFIG.blobs entries with the name to show; `level` (optional) is written on the card.
const HIT = 450; // ms until the cards meet (vsClash in vsScreen.css)

export function playVs({ left, right, leftTag, rightTag, subtitle, portraits, sound }) {
  const el = document.createElement('div');
  el.id = 'vs';
  const half = (b, cls) => `<div class="vs-side ${cls}" style="${cardVars(b)}"></div>`;
  const card = (b, cls, tag) => `<div class="vs-card ${cls} ${b.level ? '' : 'plain'}">
      <div class="vs-hold">${heroCard(b, { portrait: portraits[b.id] ?? '', level: b.level ?? 1, name: b.name, cls: 'big' })}</div><div class="vs-tag">${tag}</div></div>`;
  el.innerHTML = `${half(left, 'left')}${half(right, 'right')}<canvas></canvas>
    ${card(left, 'one', leftTag)}${card(right, 'two', rightTag)}
    <div class="vs-text">VS</div><div class="vs-sub">${subtitle}</div>`;
  document.body.appendChild(el);
  sound('whoosh');
  const slam = setTimeout(() => { sound('vs'); sound('electric'); }, HIT);
  lightning(el.querySelector('canvas'), HIT);

  return new Promise((resolve) => {
    let done = false;
    const finish = async () => {
      if (done) return;
      done = true;
      const ready = waitForHeroes(left, right);
      if (ready) {
        el.querySelector('.vs-sub').textContent = L('Kahramanlar geliyor...', 'Heroes are on their way...');
        await Promise.race([ready, new Promise((r) => setTimeout(r, 3000))]).catch(() => {});
      }
      clearTimeout(slam);
      clearTimeout(auto);
      removeEventListener('keydown', finish);
      el.classList.add('out');
      setTimeout(() => el.remove(), 300);
      resolve();
    };
    const auto = setTimeout(finish, 2600);
    // Ignore the very click/key that started the match.
    setTimeout(() => {
      if (done) return;
      el.addEventListener('pointerdown', finish);
      addEventListener('keydown', finish);
    }, 400);
  });
}

// Jagged bolts along the slanted line between the two halves, redrawn a few times a second.
function lightning(canvas, delay) {
  const g = canvas.getContext('2d');
  const w = (canvas.width = innerWidth);
  const h = (canvas.height = innerHeight);
  const start = performance.now() + delay;
  const at = (k) => w * (0.5 + (0.5 - k) * 0.16); // same slant as the halves
  const still = calm.matches;
  let last = -1;

  const bolt = (spread, width, color, blur) => {
    g.beginPath();
    g.moveTo(at(0), -10);
    const n = 13;
    for (let i = 1; i <= n; i++) g.lineTo(at(i / n) + (Math.random() - 0.5) * spread, (i / n) * (h + 20) - 10);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.shadowColor = '#7fd4ff';
    g.shadowBlur = blur;
    g.stroke();
  };
  const frame = (t) => {
    if (!canvas.isConnected) return;
    requestAnimationFrame(frame);
    const age = t - start;
    const step = still ? 0 : Math.floor(age / 70);
    if (age < 0 || step === last) return;
    last = step;
    const power = Math.max(0.35, 1 - age / 900);
    g.clearRect(0, 0, w, h);
    g.globalAlpha = power;
    g.lineJoin = 'round';
    bolt(h * 0.16, 12 * power + 4, 'rgba(110, 205, 255, .55)', 34);
    bolt(h * 0.12, 5 * power + 2, '#ffffff', 22);
    if (age < 700) bolt(h * 0.34, 2.5, '#d8f4ff', 14);
  };
  requestAnimationFrame(frame);
}
