import { coinSvg, trophySvg } from './icons.js';
import './rewardFly.css';

// Coins and cups fly from where they were won to their counter, and the counter goes up as they land.
const ICON = { coin: coinSvg, trophy: trophySvg };
const middle = (el) => {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};
const onScreen = (el) => {
  const r = el?.getBoundingClientRect();
  return !!r && r.width > 0 && r.bottom > 0 && r.top < innerHeight;
};

// Count from one number to another; write(n) shows it.
export function countTo(from, to, ms, write, wait = 0) {
  const t0 = performance.now() + wait;
  const tick = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / ms));
    if (write(Math.round(from + (to - from) * (1 - (1 - k) ** 2))) !== false && k < 1) requestAnimationFrame(tick);
  };
  write(from);
  requestAnimationFrame(tick);
  setTimeout(() => write(to), wait + ms + 60); // also right when the page was in the background
}

// Pictures fly in an arc from (x, y) to the middle of `to`.
export function flyTo(kind, [x, y], to, count = 8, land = () => {}) {
  const [tx, ty] = middle(to);
  for (let i = 0; i < count; i++) {
    const el = document.createElement('i');
    el.className = 'fly-bit';
    el.innerHTML = ICON[kind](26);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    const a = Math.random() * Math.PI * 2;
    const d = 34 + Math.random() * 62;
    const [ox, oy] = [Math.cos(a) * d, Math.sin(a) * d - 24];
    const move = el.animate([
      { transform: 'translate(-50%, -50%) scale(.2)', opacity: 0 },
      { transform: `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px)) scale(1.25)`, opacity: 1, offset: 0.32, easing: 'cubic-bezier(.6, 0, .8, .4)' },
      { transform: `translate(calc(-50% + ${tx - x}px), calc(-50% + ${ty - y}px)) scale(.7)`, opacity: 1 },
    ], { duration: 620 + i * 55, easing: 'ease-out', fill: 'both' });
    const end = () => {
      if (!el.isConnected) return;
      el.remove();
      to.animate?.([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 170 });
      land(i);
    };
    move.onfinish = end;
    setTimeout(end, 1500 + i * 55); // a page in the background does not play animations
  }
}

// Watch the purse. Anything won in the menus flies from the last tap; what a match brought flies in on the
// way back to the lobby. counters: { coin, trophy } = the lobby's pills. sound(name).
export function initWallet(profile, counters, sound) {
  const now = () => ({ coin: profile.coins, trophy: profile.trophies });
  let seen = now();
  let tap = null;
  let queued = false;
  addEventListener('pointerdown', (e) => { tap = [e.clientX, e.clientY, performance.now()]; }, { capture: true, passive: true });

  const busy = () => !document.body.classList.contains('in-menu') || document.querySelector('.co, .hu, .ce, .sc, #vs, .wipe, #loader');
  const start = () => (tap && performance.now() - tap[2] < 2500 ? tap.slice(0, 2) : [innerWidth / 2, innerHeight * 0.6]);

  // With a panel open the lobby's counters are behind it: show a purse on top instead.
  function purse(kind, value) {
    const el = document.createElement('div');
    el.className = `fly-purse ${kind}`;
    el.innerHTML = `${ICON[kind](24)} <b>${value}</b>`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 2100);
    setTimeout(() => el.remove(), 2500);
    return el;
  }

  function show() {
    queued = false;
    if (busy()) { wait(250); return; }
    const before = seen;
    seen = now();
    for (const kind of ['coin', 'trophy']) {
      const gain = seen[kind] - before[kind];
      if (gain <= 0) continue;
      const panel = document.querySelector('.panel-wrap, .story');
      const shop = kind === 'coin' && document.querySelector('.mk-wrap .mk-coins'); // the market has a purse of its own
      const pill = shop || (panel || !onScreen(counters[kind]) ? purse(kind, before[kind]) : counters[kind]);
      const total = seen[kind];
      const write = (n) => {
        const b = pill.querySelector('b');
        if (!pill.isConnected || (n !== total && profile[kind === 'coin' ? 'coins' : 'trophies'] !== total)) return false; // spent meanwhile
        if (b) b.textContent = n;
        return true;
      };
      flyTo(kind, start(), pill, Math.min(12, 4 + Math.ceil(gain / 40)));
      countTo(before[kind], total, 750, write, 560);
      sound('coins');
    }
  }
  function wait(ms) {
    if (queued) return;
    queued = true;
    setTimeout(show, ms);
  }
  profile.onChange(() => {
    const n = now();
    if (n.coin < seen.coin) seen.coin = n.coin; // spending is not a show
    if (n.trophy < seen.trophy) seen.trophy = n.trophy;
    if (n.coin > seen.coin || n.trophy > seen.trophy) wait(60);
  });
}

// The match-end card: its reward pills count up while coins and cups fly into them.
export function playRewards(card) {
  const from = card.querySelector('.sum-score') ?? card;
  card.querySelectorAll('.sum-pill').forEach((pill, i) => {
    const text = [...pill.childNodes].find((n) => n.nodeType === 3 && /\+\d+/.test(n.textContent));
    if (!text) return;
    const full = text.textContent;
    const total = +full.match(/\+(\d+)/)[1];
    if (!total) return;
    const write = (n) => { text.textContent = full.replace(/\+\d+/, `+${n}`); return pill.isConnected; };
    countTo(0, total, 800, write, 850 + i * 160);
    const kind = pill.classList.contains('tr') ? 'trophy' : pill.classList.contains('coin') ? 'coin' : '';
    if (kind) setTimeout(() => { if (onScreen(pill)) flyTo(kind, middle(from), pill, 7); }, 420 + i * 160);
  });
}
