import { calm } from '../core/calm.js';
import { CONFIG } from '../config/config.js';
import { createSparkles } from './sparkles.js';
import { coinSvg, chestSvg } from './icons.js';
import { art, leagueIco } from './art.js';
import { L, leagueName, chestName } from '../core/i18n.js';
import './celebrate.css';

// Big moments, full screen: something old drops in, shakes, fills with light and bursts; the new thing
// stands there with fireworks, a ribbon and the prize. Tap, Space or Enter goes on, Escape closes it.
// One stage for a new league (cup), a new level (star) and the top prize of a season (ball).

const PARTY = ['#ffcc2e', '#ff6fa0', '#5fe08a', '#5cc8ff', '#c084fc'];
const SHARDS = 12;

// kind: style name. from / to: html of the old and the new thing. colors: [before, after].
// small / title / ribbon: the texts. prize: html list. wait: ms the old thing shakes. onDone runs once, at the end.
// The stage opens once its pictures are ready to draw: on a phone the new cup would come late otherwise.
let coming = false;
function celebrate(o) {
  if (coming) return;
  coming = true;
  const urls = [...`${o.from}${o.to}`.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  if (o.hero) urls.push(o.hero);
  const ready = Promise.all(urls.map((src) => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); }));
  Promise.race([ready, new Promise((r) => setTimeout(r, 1500))]).then(() => { coming = false; stage(o); });
}

function stage({ kind, from, to, colors, small = '', title, ribbon, prize = [], button = L('SÜPER!', 'GREAT!'), wait = 1000, hero = '', big = true, sound = () => {}, onDone = () => {} }) {
  const el = document.createElement('div');
  el.className = `ce ce-${kind}`;
  el.style.setProperty('--c', colors[0]);
  el.innerHTML = `
    <i class="ce-tiles"></i><i class="ce-rays"></i><i class="ce-glow"></i>
    <div class="ce-beams"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <canvas></canvas>
    ${hero ? `<img class="ce-hero" src="${hero}" alt="" draggable="false">` : ''}
    <div class="ce-thing"><div class="ce-old">${from}<div class="ce-white">${from}</div></div><div class="ce-shards"></div><div class="ce-new">${to}<div class="ce-white">${to}</div></div></div>
    <div class="ce-small">${small}</div>
    <div class="ce-text">
      <div class="ce-title">${title}</div>
      <div class="ce-ribbon"><b>${ribbon}</b></div>
      ${prize.length ? `<div class="ce-prize">${prize.map((p) => `<span>${p}</span>`).join('')}</div>` : ''}
      <button class="ce-go">${button}</button>
    </div>
    <i class="ce-flash"></i>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s);
  const fx = createSparkles(q('canvas'));
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(() => { if (el.isConnected) fn(); }, ms));
  const centre = () => {
    const r = q('.ce-thing').getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height * 0.42];
  };
  const spark = kind === 'level' ? '#ffcc2e' : colors[1];
  let openAt = 0;

  function charge() {
    el.classList.add('charge');
    sound('packCharge');
    for (let i = 1; i < 5; i++) later(() => { const [x, y] = centre(); fx.burst(x, y, { count: 6 + i * 4, color: spark, speed: 260 + i * 90, size: 6 + i }); }, (wait * i) / 5);
  }

  // The moment itself. Skipping jumps here, so everything that counts is done here.
  function burst() {
    if (openAt) return;
    openAt = performance.now();
    timers.forEach(clearTimeout);
    const [x, y] = centre();
    if (!calm.matches) {
      q('.ce-shards').innerHTML = Array.from({ length: SHARDS }, (_, i) => {
        const at = (k) => { const a = (k / SHARDS) * Math.PI * 2; return `${(50 + Math.sin(a) * 90).toFixed(1)}% ${(45 - Math.cos(a) * 90).toFixed(1)}%`; };
        const a = ((i + 0.5) / SHARDS) * Math.PI * 2;
        const far = 70 + ((i * 37) % 50);
        return `<i style="clip-path:polygon(50% 45%,${at(i)},${at(i + 1)});--x:${(Math.sin(a) * far).toFixed(0)}vmin;--y:${(-Math.cos(a) * far * 0.8).toFixed(0)}vmin;--r:${((i * 83) % 260) - 130}deg">${from}</i>`;
      }).join('');
      later(() => { q('.ce-shards').innerHTML = ''; }, 1300);
    }
    el.classList.remove('charge');
    el.classList.add('open');
    el.style.setProperty('--c', colors[1]);
    sound('packTear');
    later(() => sound(big ? 'cardLegend' : 'levelUp'), 120);
    fx.ring(x, y, 420, '#ffffff');
    fx.ring(x, y, 260, colors[1]);
    fx.burst(x, y, { count: calm.matches ? 20 : 80, color: spark, speed: 980, size: 15 });
    if (!calm.matches) party();
  }

  // Rockets go up on both sides, fast at first, then now and then.
  function party() {
    let n = 0;
    const shoot = () => {
      const left = n % 2 === 0;
      const x = innerWidth * (left ? 0.06 + Math.random() * 0.2 : 0.74 + Math.random() * 0.2);
      fx.rocket(x, innerHeight * (0.12 + Math.random() * 0.3), n % 3 ? PARTY[n % 5] : colors[1], () => { if (n < 12) sound('firework'); });
      n++;
      if (n < (big ? 40 : 14)) later(shoot, n < 8 ? 330 : 1100);
    };
    later(shoot, 260);
    const bits = document.createElement('div');
    bits.className = 'ce-confetti';
    bits.innerHTML = Array.from({ length: 24 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--d:${((i * 0.29) % 2.6).toFixed(2)}s;--t:${(2.6 + ((i * 7) % 10) / 7).toFixed(2)}s;--k:${PARTY[i % 5]}"></i>`).join('');
    el.insertBefore(bits, q('canvas'));
  }

  function close() {
    if (!el.isConnected) return;
    timers.forEach(clearTimeout);
    removeEventListener('keydown', onKey, true);
    el.remove();
    onDone();
  }
  const born = performance.now();
  const next = () => {
    if (!openAt) { if (performance.now() - born > 400) burst(); } else if (performance.now() - openAt > 900) { sound('tap'); close(); }
  };
  // Keys belong to the show, not to the menu behind it.
  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.code === 'Escape') { e.preventDefault(); close(); } else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); next(); }
  }
  addEventListener('keydown', onKey, true);
  el.addEventListener('click', (e) => { e.stopPropagation(); next(); });

  if (calm.matches) { later(burst, 500); return; }
  later(() => sound('chestDrop'), 330);
  later(charge, 900);
  later(burst, 900 + wait);
}

// ---- a new league ----

const cup = (lg) => `<div class="ce-cup"><img src="${art(`cup/${lg.id}`)}" alt="" draggable="false"></div>`;

// prizes: the rewards of all leagues this passed, [{ coins, chest }]
export function showLeagueUp({ from, to, prizes = [], hero, sound, onDone }) {
  const coins = prizes.reduce((n, p) => n + (p.coins ?? 0), 0);
  const chests = {};
  for (const p of prizes) if (p.chest) chests[p.chest] = (chests[p.chest] ?? 0) + 1;
  celebrate({
    kind: 'league', sound, onDone, hero,
    from: cup(from), to: cup(to), colors: [from.color, to.color],
    small: leagueName(from),
    title: L('LİG ATLADIN!', 'LEAGUE UP!'),
    ribbon: `${leagueIco(to)} ${leagueName(to)}`,
    prize: [
      ...(coins ? [`${coinSvg(30)} +${coins}`] : []),
      ...Object.entries(chests).map(([id, n]) => `${chestSvg(id, 40)} ${n > 1 ? `${n}× ` : ''}${chestName(id, CONFIG.chests[id].name)}`),
    ],
    button: coins || prizes.length ? L('ÖDÜLÜ AL!', 'COLLECT!') : undefined,
  });
}

// ---- a new player level ----

let stars = 0; // every star needs its own gradient: one inside a hidden star would not paint
const star = (n, id = `ceStar${++stars}`) => `<div class="ce-star"><svg viewBox="0 0 100 100"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset=".45" stop-color="#ffcf33"/><stop offset="1" stop-color="#f28a12"/></linearGradient></defs>
  <path d="M50 5 63 35 96 38 71 60 79 93 50 75 21 93 29 60 4 38 37 35z" fill="url(#${id})" stroke="#14233f" stroke-width="6" stroke-linejoin="round"/><path d="M50 14 60 38 85 41 66 57 50 52 34 57 15 41 40 38z" fill="#fff" opacity=".28"/></svg><b>${n}</b></div>`;

export function showPlayerLevel({ from, to, coins, hero, sound, onDone }) {
  celebrate({
    kind: 'level', sound, onDone, hero, big: false, wait: 620,
    from: star(from), to: star(to), colors: ['#6a55d8', '#2f9bff'],
    title: L('SEVİYE ATLADIN!', 'LEVEL UP!'),
    ribbon: L(`SEVİYE ${to}`, `LEVEL ${to}`),
    prize: coins ? [`${coinSvg(30)} +${coins}`] : [],
  });
}

// ---- the top prize of a season ----

export function showTopPrize({ picture, name, color, hero, sound, onDone }) {
  const pic = `<img class="ce-ball" src="${picture}" alt="" draggable="false">`;
  celebrate({
    kind: 'top', sound, onDone, hero,
    from: pic, to: pic, colors: ['#3a2a78', color],
    title: L('BÜYÜK ÖDÜL!', 'TOP PRIZE!'),
    ribbon: name,
    button: L('HARİKA!', 'AWESOME!'),
  });
}
