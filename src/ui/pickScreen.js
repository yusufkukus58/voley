import { CONFIG } from '../config/config.js';
import { HeroView } from './heroView.js';
import { SKINS } from '../entities/skins.js';
import { COSTUMES } from '../entities/costumes.js';
import { SUPER_IDS } from '../core/supers.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const BLOBS = CONFIG.blobs;
const COLS = 3;
// What a character can wear, each browsed with its own ‹ › row. Setup keys per slot.
const WEAR = {
  skin: { items: SKINS, p1: 'skin1', p2: 'skin2' },
  costume: { items: COSTUMES, p1: 'costume1', p2: 'costume2' },
};
const STAT_NAMES = [['speed', 'SPEED'], ['jump', 'JUMP'], ['power', 'POWER']];
// Grid moves per key, for P1 and P2 (both used by P1 against a bot).
const KEYS = {
  p1: { KeyA: -1, KeyD: 1, KeyW: -COLS, KeyS: COLS },
  p2: { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS },
};

// Stat pips: base ones gold, upgrade bonus green (half pip for .5), at least 5 slots.
function pips(base, bonus) {
  const total = base + bonus;
  let html = '';
  for (let j = 0; j < Math.max(5, Math.ceil(total)); j++) {
    html += j < base ? '<i class="on"></i>' : j < total ? `<i class="up${total - j < 1 ? ' half' : ''}"></i>` : '<i></i>';
  }
  return html;
}

// Character + arena pick: a big live 3D showcase with stats for each player,
// a 3×2 grid of cards between them, arenas and options below.
// Mouse/touch: a card goes to the highlighted player (in 2P it then passes to the other).
export class PickScreen {
  // setup: see core/setup.js, changed in place. onChange(): picks changed.
  // profile: coins and bought skins / costumes (Profile).
  constructor(parent, { portraits, models, setup, profile, onChange, onBack, onPlay, sound }) {
    Object.assign(this, { portraits, models, setup, profile, onChange, onPlay, sound });
    profile.onChange(() => this.visible && this.refresh());
    this.el = document.createElement('div');
    this.el.className = 'screen pick-screen hidden';
    const hero = (slot) => `
      <div class="hero" data-slot="${slot}">
        <div class="hero-tag"></div><canvas></canvas><div class="hero-q">?</div>
        <div class="wear">${Object.keys(WEAR).map((kind) => `
          <div class="skin-row" data-kind="${kind}"><button class="skin-step" data-step="-1">‹</button><button class="skin-label"></button><button class="skin-step" data-step="1">›</button></div>`).join('')}</div>
        <div class="hero-name"></div><div class="hero-title"></div><div class="stats"></div>
        <div class="super-row">
          <button class="super-step" data-super-step="-1">‹</button>
          <span class="hero-super"></span>
          <button class="super-step" data-super-step="1">›</button>
        </div>
        <div class="hero-super-desc"></div>
        <button class="upgrade"></button>
      </div>`;
    this.el.innerHTML = `
      <h2 class="pick-title">CHOOSE YOUR BLOB</h2><div class="coins"></div>
      <div class="pick-main">${hero('p1')}
        <div class="grid">${BLOBS.map((b) => `
          <button class="card" data-blob="${b.id}" style="--c:${hex(b.color)}">
            <img src="${portraits[b.id] ?? ''}" alt=""><span>${b.name}</span>
            <i class="badge b1">P1</i><i class="badge b2">P2</i></button>`).join('')}</div>
        ${hero('p2')}</div>
      <div class="pick-bottom">
        <div class="arenas">${CONFIG.arenas.map((a) => `
          <button class="arena" data-arena="${a.id}" style="background-image:url(${a.texture})"><span>${a.name}</span></button>`).join('')}</div>
        <button class="toggle"></button>
        <button class="back">BACK</button><button class="play">PLAY ▶</button>
      </div>`;
    parent.appendChild(this.el);
    this.heroes = { p1: this.el.querySelector('[data-slot="p1"]'), p2: this.el.querySelector('[data-slot="p2"]') };
    this.views = { p1: new HeroView(this.heroes.p1.querySelector('canvas')), p2: new HeroView(this.heroes.p2.querySelector('canvas')) };
    this.customSuper = { p1: false, p2: false };

    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('button, .hero');
      if (!b) return;
      b.blur?.();
      const slot = b.closest('.hero')?.dataset.slot;
      const kind = b.closest('.skin-row')?.dataset.kind;
      if (b.dataset.step) this.stepWear(kind, slot, +b.dataset.step);
      else if (b.dataset.superStep) this.stepSuper(slot, +b.dataset.superStep);
      else if (b.classList.contains('skin-label')) this.buyWear(kind, slot, b);
      else if (b.classList.contains('upgrade')) this.upgrade(b);
      else if (b.dataset.blob) this.pick(this.active, b.dataset.blob, true);
      else if (b.dataset.arena) { setup.arena = b.dataset.arena; this.refresh(); }
      else if (b.classList.contains('hero') && this.twoP) { this.active = b.dataset.slot; this.refresh(); }
      else if (b.classList.contains('toggle')) { setup.powerups = !setup.powerups; this.refresh(); }
      else if (b.classList.contains('back')) onBack();
      else if (b.classList.contains('play')) onPlay();
    });
    addEventListener('keydown', (e) => this.onKey(e, onBack));
  }

  get visible() { return !this.el.classList.contains('hidden') && !this.el.closest('.hidden'); }

  onKey(e, onBack) {
    if (!this.visible) return;
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); this.onPlay(); return; }
    if (e.code === 'Escape') { onBack(); return; }
    for (const slot of ['p1', 'p2']) {
      const step = KEYS[slot][e.code];
      if (step === undefined) continue;
      const who = this.twoP ? slot : 'p1';
      let i = BLOBS.findIndex((b) => b.id === this.setup[who]);
      // Skip the blob the other player holds.
      do i = (i + step + BLOBS.length) % BLOBS.length;
      while (this.twoP && BLOBS[i].id === this.setup[who === 'p1' ? 'p2' : 'p1']);
      this.pick(who, BLOBS[i].id, false);
    }
  }

  show(mode) {
    this.twoP = mode === '2p';
    this.active = 'p1';
    this.customSuper = { p1: false, p2: false };
    if (this.twoP && this.setup.p1 === this.setup.p2) this.setup.p2 = BLOBS.find((b) => b.id !== this.setup.p1).id;
    this.el.classList.toggle('two', this.twoP);
    this.el.querySelector('.pick-title').textContent = this.twoP ? 'CHOOSE YOUR BLOBS' : 'CHOOSE YOUR BLOB';
    this.el.classList.remove('hidden');
    this.views.p1.start();
    if (this.twoP) this.views.p2.start();
    this.refresh();
  }

  hide() {
    this.el.classList.add('hidden');
    this.views.p1.stop();
    this.views.p2.stop();
  }

  // slot gets blob id (refused if the other 2P player has it). byPointer: in 2P
  // the next tap goes to the other player.
  pick(slot, id, byPointer) {
    const other = slot === 'p1' ? 'p2' : 'p1';
    if (this.twoP && this.setup[other] === id) return;
    if (this.setup[slot] !== id && !this.customSuper[slot]) this.setup[slot === 'p1' ? 'super1' : 'super2'] = null;
    this.setup[slot] = id;
    if (byPointer && this.twoP) this.active = other;
    this.refresh();
  }

  stepSuper(slot, step) {
    const key = slot === 'p1' ? 'super1' : 'super2';
    const blob = BLOBS.find((b) => b.id === this.setup[slot]);
    const cur = this.setup[key] ?? blob.super;
    const i = Math.max(0, SUPER_IDS.indexOf(cur));
    this.setup[key] = SUPER_IDS[(i + step + SUPER_IDS.length) % SUPER_IDS.length];
    this.customSuper[slot] = true;
    this.sound?.('tick');
    this.refresh();
  }

  // Browse skins or costumes (locked ones preview too; they are bought from the label).
  stepWear(kind, slot, step) {
    const { items, [slot]: key } = WEAR[kind];
    const i = items.findIndex((k) => k.id === this.setup[key]);
    this.setup[key] = items[(Math.max(0, i) + step + items.length) % items.length].id;
    this.refresh();
  }

  buyWear(kind, slot, label) {
    const id = this.setup[WEAR[kind][slot]];
    if (this.profile.owns(id)) return;
    if (this.profile.buy(id)) { this.sound?.('powerup'); this.onChange(); return; }
    label.classList.remove('nope');
    void label.offsetWidth;
    label.classList.add('nope'); // not enough coins: shake
  }

  // Spend coins on the next level of player 1's blob (shakes if too poor).
  upgrade(btn) {
    if (this.profile.upgrade(this.setup.p1)) { this.sound?.('powerup'); return; }
    btn.classList.remove('nope');
    void btn.offsetWidth;
    btn.classList.add('nope');
  }

  // One ‹ name › row: the item's name, or its price while locked. Returns the item's id.
  refreshWear(h, kind, slot) {
    const { items, [slot]: key } = WEAR[kind];
    const item = items.find((k) => k.id === this.setup[key]) ?? items[0];
    const owned = this.profile.owns(item.id);
    const label = h.querySelector(`[data-kind="${kind}"] .skin-label`);
    label.innerHTML = owned ? item.name : `🔒 ${item.name} <b>${item.price} 🪙</b>`;
    label.classList.toggle('locked', !owned);
    label.classList.toggle('afford', !owned && this.profile.coins >= item.price);
    return item.id;
  }

  refresh() {
    const s = this.setup;
    for (const slot of ['p1', 'p2']) {
      const h = this.heroes[slot];
      const rival = slot === 'p2' && !this.twoP;
      h.classList.toggle('rival', rival);
      h.classList.toggle('active', this.twoP && this.active === slot);
      h.querySelector('.hero-tag').textContent = this.twoP ? `PLAYER ${slot[1]}` : rival ? 'RIVAL' : 'YOU';
      if (rival) {
        h.style.setProperty('--c', '#33475b');
        h.querySelector('.hero-name').textContent = 'RANDOM';
        h.querySelector('.hero-title').textContent = 'A SURPRISE RIVAL';
        h.querySelector('.stats').innerHTML = '';
        h.querySelector('.hero-super').textContent = '';
        h.querySelector('.hero-super-desc').textContent = '';
        h.querySelector('.upgrade').hidden = true;
        continue;
      }
      const b = BLOBS.find((x) => x.id === s[slot]);
      h.style.setProperty('--c', hex(b.color));
      h.querySelector('.hero-name').textContent = b.name;
      h.querySelector('.hero-title').textContent = b.title;
      // Upgrades (vs bots only) show as green pips after the base ones.
      const lvl = this.twoP ? 1 : this.profile.blobLevel(b.id);
      const bonus = (lvl - 1) * CONFIG.upgrades.statBonus;
      h.querySelector('.stats').innerHTML = STAT_NAMES.map(([k, label]) => `
        <div class="stat"><span>${label}</span><b>${pips(b.stats[k], bonus)}</b></div>`).join('');
      const up = h.querySelector('.upgrade');
      up.hidden = slot === 'p2' || this.twoP;
      const cost = this.profile.upgradeCost(b.id);
      up.innerHTML = cost === null ? `LV ${lvl} · MAX ✔` : `LV ${lvl} <span>▲ UPGRADE</span> <b>${cost} 🪙</b>`;
      up.classList.toggle('afford', cost !== null && this.profile.coins >= cost);
      up.classList.toggle('max', cost === null);
      const spId = s[slot === 'p1' ? 'super1' : 'super2'] ?? b.super;
      const sp = CONFIG.supers[spId] ?? CONFIG.supers[b.super];
      h.querySelector('.hero-super').textContent = `${sp.icon} ${sp.name}`;
      h.querySelector('.hero-super-desc').textContent = sp.desc;
      const [skin, costume] = Object.keys(WEAR).map((kind) => this.refreshWear(h, kind, slot));
      this.views[slot].show(this.models[b.id], skin, costume);
    }
    this.el.querySelectorAll('.card').forEach((c) => {
      c.classList.toggle('p1', s.p1 === c.dataset.blob);
      c.classList.toggle('p2', this.twoP && s.p2 === c.dataset.blob);
    });
    this.el.querySelector('.coins').textContent = `🪙 ${this.profile.coins}`;
    this.el.querySelectorAll('.arena').forEach((a) => a.classList.toggle('on', a.dataset.arena === s.arena));
    this.el.querySelector('.toggle').innerHTML = `POWER-UPS <b>${s.powerups ? 'ON' : 'OFF'}</b>`;
    this.el.querySelector('.toggle').classList.toggle('off', !s.powerups);
    this.onChange();
  }
}
