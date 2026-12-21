import { calm } from '../core/calm.js';
import { CONFIG } from '../config/config.js';
import { createSparkles } from './sparkles.js';
import { RANK, rank, isNew, color, order, picture, front, countUp, summaryHtml } from './rewardCard.js';
import { L, chestName } from '../core/i18n.js';
import './packShow.css';

// Opening a card pack, full screen: the pack spins in as a white flash of foil, waits for a tap, draws
// itself together, light breaks out on four sides until everything is white, and the torn pack sends up
// its cards one by one, the best one last. Tap, Space or Enter goes on; Escape jumps to the end.

const CHARGE = 980; // ms from the tap to the white screen

// The same options as showChestOpening (chestShow.js).
export function showPackOpening({ chest, rewards, count = 1, more = 0, profile, portraits, models = {}, sound, onDone }) {
  const ctx = { profile, portraits, models };
  const list = [...rewards].sort((a, b) => order(a) - order(b));
  const best = Math.max(...list.map((r) => (isNew(r) ? Math.max(2, rank(r)) : rank(r) > 2 ? 1 : 0)));
  const pic = `ui/${chest.id}.webp`;
  const el = document.createElement('div');
  el.className = 'co pk';
  el.style.setProperty('--cc', chest.color);
  el.style.setProperty('--gc', chest.light);
  el.innerHTML = `
    <i class="pk-tiles"></i><i class="pk-light"></i><i class="co-rays"></i>
    <div class="pk-beams"><i></i><i></i><i></i><i></i></div>
    <div class="co-title">${chestName(chest.id, chest.name)}${count > 1 ? ` <b>×${count}</b>` : ''}</div>
    <div class="pk-pack"><div class="pk-foil"><img src="${pic}" alt="" draggable="false"><img class="white" src="${pic}" alt="" draggable="false"><i class="pk-shine" style="--pic:url(${new URL(pic, document.baseURI).href})"></i></div><i class="pk-glint"></i></div>
    <i class="pk-column"></i>
    <div class="co-card"></div>
    <div class="pk-low"><img src="${pic}" alt="" draggable="false"><b class="co-left"></b></div>
    <img class="pk-strip" src="${pic}" alt="" draggable="false">
    <canvas></canvas>
    <div class="co-tray"></div>
    <div class="co-hint"></div>
    <button class="co-skip">${L('ATLA', 'SKIP')} ▶▶</button>
    <i class="pk-flash"></i><i class="co-flash"></i>`;
  document.body.appendChild(el);
  const q = (s) => el.querySelector(s);
  const pack = q('.pk-pack');
  const low = q('.pk-low');
  const cardEl = q('.co-card');
  const hint = q('.co-hint');
  const fx = createSparkles(q('canvas'));

  let phase = 'in'; // 'in' | 'wait' | 'charge' | 'fly' | 'shown' | 'sum'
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
  const replay = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const say = (html) => { hint.innerHTML = html; replay(hint, 'in'); };
  const light = () => getComputedStyle(el).getPropertyValue('--gc').trim() || '#fff';
  const glitter = setInterval(() => {
    if (!el.isConnected) clearInterval(glitter);
    else if (!calm.matches && phase !== 'charge') fx.drift(light());
  }, 160);

  go('in');
  sound('packIn');
  later(() => {
    go('wait');
    say(L('DOKUN, AÇ!', 'TAP TO OPEN!'));
    later(charge, 3200); // nobody taps: it opens by itself
  }, 950);

  function charge() {
    clear();
    // The light gives away the best thing inside.
    if (best > 0) el.style.setProperty('--gc', CONFIG.rarities[RANK[best]].color);
    hint.innerHTML = '';
    if (calm.matches) { later(open, 300); go('charge'); return; }
    go('charge');
    sound('packCharge');
    const [x, y] = centre(pack);
    [240, 420, 600].forEach((ms, i) => later(() => fx.burst(x, y, { count: 10 + i * 8, color: light(), speed: 380 + i * 160, size: 8 + i * 2 }), ms));
    later(open, CHARGE);
  }

  // Everything is white now: swap the closed pack for the torn one.
  function open() {
    el.classList.add('opened');
    go('fly');
    sound('packTear');
    later(() => {
      const [x, y] = centre(low, 0.1);
      fx.ring(x, y, 320, light());
      fx.burst(x, y, { count: calm.matches ? 16 : 54, color: light(), speed: 760, size: 13, up: 420 });
    }, 110);
    later(next, calm.matches ? 300 : 620);
  }

  function next() {
    if (at >= 0) keep(list[at]);
    at++;
    if (at >= list.length) { summary(); return; }
    const r = list[at];
    const big = isNew(r);
    go('fly');
    q('.co-left').textContent = list.length - 1 - at || '';
    el.classList.toggle('big', false);
    el.style.setProperty('--gc', rank(r) > 1 ? color(r) : chest.light);
    hint.innerHTML = '';
    cardEl.style.setProperty('--rc', color(r));
    cardEl.className = `co-card shown r-${r.rarity} ${big ? 'new' : ''}`;
    cardEl.innerHTML = `<div class="co-face front ${r.blob ? 'hero' : ''}">${front(r, ctx)}</div><i class="pk-white"></i>`;
    replay(cardEl, 'rise');
    replay(low, 'spit');
    const [x, y] = centre(low, 0.06);
    fx.burst(x, y, { count: 14, color: color(r), speed: 420, up: 380 });
    sound('cardFly');
    later(shown, big ? 1150 : 560); // new things stay white a moment longer
  }

  function shown() {
    if (phase !== 'fly') return;
    clear();
    const r = list[at];
    const big = isNew(r);
    go('shown');
    cardEl.classList.add('lit');
    el.classList.toggle('big', big);
    sound(big ? (rank(r) > 2 ? 'cardLegend' : 'cardNew') : 'cardFlip');
    const [x, y] = centre(cardEl);
    fx.burst(x, y, { count: big ? 64 : 12 + rank(r) * 9, color: color(r), speed: big ? 860 : 460, size: big ? 14 : 8 });
    if (big) { fx.ring(x, y, 320, color(r)); if (!calm.matches) replay(el, 'boom'); }
    countUp(cardEl, r);
    if (big) later(() => say(L('DEVAM İÇİN DOKUN', 'TAP TO GO ON')), 700);
    else later(next, 1150); // cards keep coming by themselves
  }

  // The seen card becomes a small one at the side.
  function keep(r) {
    const t = document.createElement('span');
    t.style.setProperty('--rc', color(r));
    t.innerHTML = `${picture(r, ctx, true)}${r.amount ? `<b>+${r.amount}</b>` : ''}`;
    q('.co-tray').appendChild(t);
  }

  function summary() {
    clear();
    el.classList.add('opened');
    el.classList.remove('big');
    cardEl.className = 'co-card';
    cardEl.innerHTML = '';
    go('sum');
    el.style.setProperty('--gc', chest.light);
    sound('powerup');
    const end = document.createElement('div');
    end.className = 'co-sum';
    end.innerHTML = summaryHtml(list, ctx, L('HEPSİ SENİN!', 'ALL YOURS!'), more);
    el.appendChild(end);
    if (!calm.matches) {
      const bits = document.createElement('div');
      bits.className = 'pk-confetti';
      bits.innerHTML = Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;--d:${((i * 0.29) % 2.6).toFixed(2)}s;--t:${(2.6 + ((i * 7) % 10) / 7).toFixed(2)}s;--k:${['#ffcc2e', '#ff6fa0', '#5fe08a', '#5cc8ff', '#c084fc'][i % 5]}"></i>`).join('');
      el.insertBefore(bits, end);
    }
  }

  function tap() {
    const age = performance.now() - since;
    if ((phase === 'in' && age > 500) || phase === 'wait') charge();
    else if (phase === 'fly' && at >= 0 && age > (isNew(list[at]) ? 800 : 260)) shown();
    else if (phase === 'shown' && age > 260) { clear(); next(); }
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
  el.addEventListener('pointerdown', (e) => { if (!e.target.closest('button') && phase !== 'sum') tap(); });
}
