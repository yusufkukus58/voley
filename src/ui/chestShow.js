import { calm } from '../core/calm.js';
import { CONFIG } from '../config/config.js';
import { art } from './art.js';
import { createSparkles } from './sparkles.js';
import { RANK, rank, isNew, color, order, picture, front, countUp, summaryHtml } from './rewardCard.js';
import { L, chestName } from '../core/i18n.js';
import './chestShow.css';

// Opening a chest, full screen: it drops in, cracks a bit more with each of three taps (the light
// that leaks out gives away the best thing inside), bursts open, and the rewards shoot out as
// face-down cards, the best one last. Tap anywhere, Space or Enter goes on; Escape jumps to the end.

const HITS = 3;

// rewards: what Profile.openChest gave. more: how many chests like this are left (a button opens
// the next one). models: { name: object3D } for pictures of balls. onDone(again).
export function showChestOpening({ chest, rewards, count = 1, more = 0, profile, portraits, models = {}, sound, onDone }) {
  const ctx = { profile, portraits, models };
  const list = [...rewards].sort((a, b) => order(a) - order(b));
  const best = Math.max(...list.map((r) => (isNew(r) ? Math.max(1, rank(r)) : r.kind === 'cards' ? Math.min(1, rank(r)) : 0)));
  const el = document.createElement('div');
  el.className = 'co';
  el.style.setProperty('--cc', chest.color);
  el.style.setProperty('--gc', '#fff3c4');
  el.innerHTML = `
    <i class="co-rays"></i><i class="co-spot"></i>
    <canvas></canvas>
    <div class="co-title">${chestName(chest.id, chest.name)}${count > 1 ? ` <b>×${count}</b>` : ''}</div>
    <div class="co-chest"><i class="co-shade"></i><div class="co-box">
      <img class="shut" src="ui/chest_${chest.id}.png" alt="" draggable="false">
      <img class="open" src="${art(`chest/${chest.id}_open`) ?? `ui/chest_${chest.id}.png`}" alt="" draggable="false">
      <i class="co-leak"></i>
    </div><b class="co-left"></b></div>
    <div class="co-card"></div>
    <div class="co-tray"></div>
    <div class="co-hint"></div>
    <button class="co-skip">${L('ATLA', 'SKIP')} ▶▶</button>
    <i class="co-flash"></i>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s);
  const chestEl = q('.co-chest');
  const box = q('.co-box');
  const cardEl = q('.co-card');
  const hint = q('.co-hint');
  const fx = createSparkles(q('canvas'));

  let phase = 'drop'; // 'drop' | 'shut' | 'burst' | 'fly' | 'shown' | 'sum'
  let hits = 0;
  let at = -1;
  let since = performance.now();
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(() => { if (el.isConnected) fn(); }, ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const go = (p) => { phase = p; since = performance.now(); el.dataset.phase = p; };
  const centre = (node, up = 0.5) => {
    const r = node.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height * up];
  };
  // Run a CSS animation class again from the start.
  const replay = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const say = (html) => { hint.innerHTML = html; replay(hint, 'in'); };
  const glitter = setInterval(() => {
    if (!el.isConnected) clearInterval(glitter);
    else if (!calm.matches) fx.drift(getComputedStyle(el).getPropertyValue('--gc').trim() || '#fff');
  }, 140);

  // ---- the closed chest ----
  go('drop');
  sound('whoosh');
  later(() => {
    const [x, y] = centre(chestEl, 0.95);
    fx.burst(x, y, { count: 16, color: chest.color, speed: 300, size: 7 });
    sound('chestDrop');
  }, 330);
  later(ready, 620);

  function ready() {
    go('shut');
    say(`${L('VUR, AÇ!', 'TAP TO CRACK IT!')} <span class="co-pips">${'<i></i>'.repeat(HITS)}</span>`);
  }

  function hit() {
    hits++;
    // Each crack may show a rarer light, the last one the best.
    const seen = Math.min(best, hits === HITS ? 3 : hits - 1);
    const light = seen > 0 ? CONFIG.rarities[RANK[seen]].color : '#fff3c4';
    el.style.setProperty('--gc', light);
    box.style.setProperty('--leak', hits / HITS);
    replay(box, 'hit');
    const [x, y] = centre(box, 0.42);
    fx.burst(x, y, { count: 12 + hits * 9, color: light, speed: 300 + hits * 110, up: 120 });
    fx.ring(x, y, 70 + hits * 40, light);
    if (hits > 1) fx.coins(x, y, { count: hits, power: 520, spread: 220, size: 11 });
    sound(`chestHit${hits}`);
    hint.querySelectorAll('.co-pips i').forEach((pip, i) => pip.classList.toggle('on', i < hits));
    if (hits === HITS) {
      go('burst');
      box.classList.add('full');
      later(burst, calm.matches ? 260 : 520);
    }
  }

  function burst() {
    go('burst');
    const [x, y] = centre(box, 0.45);
    el.classList.add('opened');
    replay(el, 'boom');
    fx.burst(x, y, { count: 70, color: getComputedStyle(el).getPropertyValue('--gc').trim(), speed: 900, size: 14 });
    fx.ring(x, y, 260);
    fx.coins(x, y, { count: calm.matches ? 10 : 34 });
    sound('chestOpen');
    hint.innerHTML = '';
    later(next, calm.matches ? 450 : 850);
  }

  // ---- the cards ----
  const left = () => { q('.co-left').textContent = list.length - 1 - at || ''; };

  function next() {
    if (at >= 0) keep(list[at]);
    at++;
    if (at >= list.length) { summary(); return; }
    const r = list[at];
    const big = isNew(r);
    go('fly');
    left();
    el.classList.toggle('big', big);
    el.style.setProperty('--gc', color(r));
    hint.innerHTML = '';
    cardEl.style.setProperty('--rc', color(r));
    cardEl.className = `co-card r-${r.kind === 'coins' ? 'coins' : r.rarity} ${big ? 'new' : ''}`;
    cardEl.innerHTML = `<div class="co-flip"><div class="co-face back"><i></i></div><div class="co-face front ${r.blob ? 'hero' : ''}">${front(r, ctx)}</div></div>`;
    replay(cardEl, 'fly');
    if (!calm.matches) replay(box, 'spit');
    const [x, y] = centre(chestEl, 0.3);
    fx.burst(x, y, { count: 12, color: color(r), speed: 420, up: 260 });
    sound('cardFly');
    // New things keep you waiting a moment longer.
    if (big) { later(() => cardEl.classList.add('tease'), 420); later(() => sound('chestHit2'), 480); }
    later(flip, big ? 1350 : 520);
  }

  function flip() {
    if (phase !== 'fly') return;
    clear();
    const r = list[at];
    go('shown');
    cardEl.classList.remove('tease');
    cardEl.classList.add('shown');
    sound(isNew(r) ? (rank(r) > 2 ? 'cardLegend' : 'cardNew') : r.kind === 'coins' ? 'coins' : 'cardFlip');
    later(() => {
      const [x, y] = centre(cardEl);
      const strong = isNew(r) ? 60 : 14 + rank(r) * 8;
      fx.burst(x, y, { count: strong, color: color(r), speed: isNew(r) ? 820 : 460, size: isNew(r) ? 14 : 9 });
      if (isNew(r)) { fx.ring(x, y, 300, color(r)); if (!calm.matches) replay(el, 'boom'); }
      if (r.kind === 'coins') fx.coins(x, y, { count: 14, power: 560 });
      countUp(cardEl, r);
    }, 170);
    later(() => say(at + 1 < list.length ? L('DEVAM İÇİN DOKUN', 'TAP TO GO ON') : L('HEPSİNİ GÖR', 'SEE THEM ALL')), 650);
  }

  // The seen card becomes a small one in the tray.
  function keep(r) {
    const t = document.createElement('span');
    t.style.setProperty('--rc', color(r));
    t.innerHTML = `${picture(r, ctx, true)}${r.amount ? `<b>${r.kind === 'coins' ? '' : '+'}${r.amount}</b>` : ''}`;
    q('.co-tray').appendChild(t);
  }

  function summary() {
    clear();
    el.classList.add('opened');
    el.classList.remove('big');
    cardEl.className = 'co-card';
    cardEl.innerHTML = '';
    go('sum');
    el.style.setProperty('--gc', chest.color);
    sound('powerup');
    const end = document.createElement('div');
    end.className = 'co-sum';
    end.innerHTML = summaryHtml(list, ctx, L('HEPSİ SENİN!', 'ALL YOURS!'), more);
    el.appendChild(end);
  }

  // ---- input ----
  function tap() {
    const age = performance.now() - since;
    if (phase === 'drop' && age > 330) { clear(); ready(); hit(); }
    else if (phase === 'shut') hit();
    else if (phase === 'fly' && age > (isNew(list[at]) ? 700 : 180)) flip();
    else if (phase === 'shown' && age > 320) { clear(); next(); }
  }

  function finish(again) {
    clear();
    clearInterval(glitter);
    removeEventListener('keydown', onKey, true);
    el.remove();
    onDone(again);
  }

  // Keys belong to the show while it is open, not to the panel or the match behind it.
  function onKey(e) {
    if (!['Space', 'Enter', 'Escape'].includes(e.code)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (phase === 'sum') { if (performance.now() - since > 450) finish(false); }
    else if (e.code === 'Escape') summary();
    else tap();
  }
  addEventListener('keydown', onKey, true);

  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('.co-done')) finish(false);
    else if (e.target.closest('.co-more')) finish(true);
    else if (e.target.closest('.co-skip')) summary();
  });
  el.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) tap(); });
}
