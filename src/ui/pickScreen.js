import { CONFIG } from '../config/config.js';
import { HeroView } from './heroView.js';
import { PHONE } from '../core/quality.js';
import { calm } from '../core/calm.js';
import { BALL_SKINS } from '../entities/ballSkins.js';
import { AURAS } from '../entities/auras.js';
import { superOf } from '../core/supers.js';
import { arenaThumb } from '../entities/court.js';
import { coinSvg } from './icons.js';
import { showKit } from './kitPanel.js';
import { showHeroUp } from './upgradeShow.js';
import { medalHtml, showMastery } from './mastery.js';
import { KIT_RULES } from '../config/powers.js';
import { art, ico } from './art.js';
import './pickSolo.css';
import { PickStage } from './stage/pickStage.js';
import { heroCard, updateHeroCard, cardVars, powerOf, short } from './heroCard.js';
import { L, rarityName, arenaName, blobName, blobTitle, superName, superDesc, ballName, auraName } from '../core/i18n.js';

const BLOBS = CONFIG.blobs;
const RARITIES = CONFIG.rarities;
const COLS = 5;
const getStatNames = () => [['speed', L('HIZ', 'SPEED')], ['jump', L('ZIPLAMA', 'JUMP')], ['power', L('GÜÇ', 'POWER')]];
const KEYS = {
  p1: { KeyA: -1, KeyD: 1, KeyW: -COLS, KeyS: COLS },
  p2: { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS },
};

function pips(base, bonus) {
  const total = base + bonus;
  let html = '';
  for (let j = 0; j < Math.max(5, Math.ceil(total)); j++) {
    html += j < base ? '<i class="on"></i>' : j < total ? `<i class="up${total - j < 1 ? ' half' : ''}"></i>` : '<i></i>';
  }
  return html;
}

// One player: a bar per number. What the next level would add blinks behind it.
const ICONS = { speed: '👟', jump: '🐸', power: '💪' };
const TOP = 5 + CONFIG.upgrades.cost.length * CONFIG.upgrades.statBonus;
function bars(el, blob, bonus, next) {
  if (!el.querySelector('.sb')) {
    el.innerHTML = `${getStatNames().map(([k, label]) => `<div class="sb" data-k="${k}">${ico(ICONS[k])}<div><span>${label}</span><p><i class="nx"></i><i class="up"></i><i class="ba"></i></p></div><b></b></div>`).join('')}
      <div class="sb sum"><span>${L('TOPLAM GÜÇ', 'TOTAL POWER')}</span><b></b></div>`;
  }
  const width = (sel, box, v) => box.querySelector(sel).style.setProperty('--w', `${Math.min(100, (v / TOP) * 100)}%`);
  for (const [k] of getStatNames()) {
    const box = el.querySelector(`[data-k="${k}"]`);
    width('.ba', box, blob.stats[k]);
    width('.up', box, blob.stats[k] + bonus);
    width('.nx', box, blob.stats[k] + next);
    box.querySelector('b').textContent = short(blob.stats[k] + bonus);
  }
  el.querySelector('.sum b').textContent = `⚡ ${short(powerOf(blob) + bonus * 3)}`;
}

// Writes only what is different: the same text written again makes a phone lay the page out again.
const written = new WeakMap();
function put(el, html) {
  if (written.get(el) === html) return;
  written.set(el, html);
  el.innerHTML = html;
}

// Spacious 20-Hero Pick Screen (5×4 rarity grid, live 3D Podium + spinning 3D Ball preview,
// hides unused Rival box in 1P/2v2/Tournament, 8 themed arenas, 8 3D balls, card progress on cards).
export class PickScreen {
  constructor(parent, { portraits, models, allModels, setup, profile, onChange, onBack, onPlay, sound }) {
    Object.assign(this, { portraits, models, allModels: allModels ?? {}, setup, profile, onChange, onPlay, sound });
    profile.onChange(() => this.visible && this.refresh());
    addEventListener('resize', () => { this.places = null; });
    // Browsing a locked hero must not leave it picked: going back restores an owned one.
    const back = onBack;
    onBack = () => { this.keepOwned(); back(); };
    this.el = document.createElement('div');
    this.el.className = 'screen pick-screen hidden';
    const hero = (slot) => `
      <div class="hero" data-slot="${slot}">
        <i class="hc-rim"></i>
        <div class="h-left"><div class="h-card"></div><button class="hero-mast" title="${L('Ustalık', 'Mastery')}"></button>
          <div class="hero-btns"><button class="kit">🌟 ${L('GÜÇLER', 'POWERS')}</button><button class="upgrade"></button></div></div>
        <div class="h-mid"><div class="hero-tag"></div><div class="hero-rar"></div><canvas></canvas>
        <button class="hero-step prev" data-hero-step="-1" aria-label="${L('Önceki', 'Previous')}">‹</button><button class="hero-step next" data-hero-step="1" aria-label="${L('Sonraki', 'Next')}">›</button>
        <div class="wear">
          <div class="skin-row">
            <button class="skin-step" data-aura-step="-1">‹</button>
            <button class="skin-label aura-label"></button>
            <button class="skin-step" data-aura-step="1">›</button>
          </div>
        </div>
        </div><div class="h-right">
        <div class="hero-name"></div><div class="hero-title"></div><div class="hero-pwr"></div><div class="stats"></div>
        <div class="hero-super"></div>
        <div class="hero-super-desc"></div>
        </div>
      </div>`;

    this.el.innerHTML = `
      <img class="pick-room" src="${art('room')}" alt="" draggable="false">
      <h2 class="pick-title">${L('KAHRAMANINI SEÇ', 'CHOOSE YOUR HERO')}</h2><div class="coins"></div>
      <div class="pick-main">${hero('p1')}
        <div class="grid">${BLOBS.map((b, i) => `
            <button class="card hcard" data-blob="${b.id}" aria-label="${blobName(b)}" style="--i:${i}">
              ${heroCard(b, { portrait: portraits[b.id] ?? '' })}
              <i class="up-dot">▲</i><i class="badge b1">${L('O1', 'P1')}</i><i class="badge b2">${L('O2', 'P2')}</i>
            </button>`).join('')}</div>
        ${hero('p2')}</div>
      <div class="pick-bottom">
        <div class="arenas">${CONFIG.arenas.map((a) => `
          <button class="arena" data-arena="${a.id}" style="background-image:url(${arenaThumb(a)})">
            ${a.coinMul > 1 ? `<em class="arena-mul">×${a.coinMul}</em>` : ''}<span>${arenaName(a.id, a.name)}</span>
            ${a.trophies ? `<i class="arena-lock">🔒 ${a.trophies} 🏆</i>` : ''}
          </button>`).join('')}</div>
        <div class="pick-opts">
          <button class="arena-open"></button>
          <div class="ball-pick">
            <button class="ball-step" data-ball-step="-1">‹</button>
            <button class="ball-label"></button>
            <button class="ball-step" data-ball-step="1">›</button>
          </div>
          <button class="rule-toggle"></button>
          <button class="toggle"></button>
          <button class="back">${L('GERİ', 'BACK')}</button><button class="play">${L('OYNA ▶', 'PLAY ▶')}</button>
        </div>
      </div>`;
    parent.appendChild(this.el);
    this.heroes = { p1: this.el.querySelector('[data-slot="p1"]'), p2: this.el.querySelector('[data-slot="p2"]') };
    this.views = {
      p1: new HeroView(this.heroes.p1.querySelector('canvas'), { podium: true }),
      p2: null,
    };
    if (!new URLSearchParams(location.search).has('sayfa')) this.stage = this.views.p1.stage = new PickStage(this.views.p1, this.el, this.portraits); // ?sayfa: the old page, to compare
    this.syncModels(this.allModels);

    // The strip of heroes also moves with a mouse wheel.
    const strip = this.el.querySelector('.grid');
    strip.addEventListener('wheel', (e) => {
      if (this.twoP || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      strip.scrollLeft += e.deltaY;
    }, { passive: false });

    this.el.addEventListener('click', (e) => {
      if (!this.twoP && (e.target.tagName === 'CANVAS' || e.target.classList.contains('h-mid'))) { this.sound?.(['jump', 'emote', 'fever'][this.views.p1.poke()]); return; }
      const open = e.target.closest('.arena-open');
      const shut = !open && this.el.classList.contains('tray') && !e.target.closest('.arenas');
      if (open || shut) { this.el.classList.toggle('tray'); this.sound?.('tick'); if (open) return; }
      const b = e.target.closest('button, .hero');
      if (!b) return;
      b.blur?.();
      const slot = b.closest('.hero')?.dataset.slot;
      if (b.dataset.heroStep) this.stepHero('p1', +b.dataset.heroStep);
      else if (b.dataset.ballStep) this.stepBall(+b.dataset.ballStep);
      else if (b.dataset.auraStep) this.stepAura(slot, +b.dataset.auraStep);
      else if (b.classList.contains('aura-label')) this.buyAura(slot, b);
      else if (b.classList.contains('ball-label')) this.buyBall(b);
      else if (b.classList.contains('kit')) {
        const blob = BLOBS.find((x) => x.id === this.setup[slot]);
        this.sound?.('whoosh');
        showKit(document.body, this.profile, blob, this.portraits[blob.id], (n) => this.sound?.(n));
      } else if (b.classList.contains('hero-mast')) {
        const blob = BLOBS.find((x) => x.id === this.setup[slot]);
        this.sound?.('whoosh');
        showMastery(document.body, this.profile, blob, this.portraits[blob.id], (n) => this.sound?.(n));
      } else if (b.classList.contains('upgrade')) this.upgradeOrUnlock(slot, b);
      else if (b.dataset.blob) this.pick(this.active, b.dataset.blob, true);
      else if (b.dataset.arena && !this.profile.arenaOpen(b.dataset.arena)) { shake(b); this.sound?.('whoosh'); }
      else if (b.dataset.arena) { setup.arena = b.dataset.arena; this.el.classList.remove('tray'); this.sound?.('tick'); this.refresh(); }
      else if (b.classList.contains('hero') && this.twoP) { this.active = b.dataset.slot; this.refresh(); }
      else if (b.classList.contains('rule-toggle')) { setup.rule = (setup.rule ?? 'time') === 'time' ? 'points' : 'time'; this.sound?.('tick'); this.refresh(); }
      else if (b.classList.contains('toggle')) { setup.powerups = !setup.powerups; this.sound?.('tick'); this.refresh(); }
      else if (b.classList.contains('back')) onBack();
      else if (b.classList.contains('play')) this.tryPlay(b);
    });
    addEventListener('keydown', (e) => this.onKey(e, onBack));
  }

  get visible() { return !this.el.classList.contains('hidden') && !this.el.closest('.hidden'); }

  warm() {
    if (this.visible) return;
    this.views.p1.setStage(true);
    this.views.p1.warm(this.models[this.setup.p1]);
    this.views.p1.preload(this.around(this.setup.p1));
    this.stage?.warm(this.cardData());
  }

  // Models of the other heroes, the nearest first. Two views at once or a weak phone: only the neighbours.
  around(id) {
    const n = BLOBS.length, at = BLOBS.findIndex((b) => b.id === id);
    const far = (i) => Math.min((i - at + n) % n, (at - i + n) % n);
    const list = BLOBS.map((b, i) => i).sort((a, b) => far(a) - far(b)).slice(1).map((i) => this.models[BLOBS[i].id]);
    return PHONE && (this.twoP || (navigator.deviceMemory ?? 8) <= 3) ? list.slice(0, 4) : list;
  }

  // What the cards on the canvas show.
  cardData() {
    const p = this.profile;
    return Object.fromEntries(BLOBS.map(({ id }) => {
      const locked = !p.hasBlob(id);
      return [id, { locked, level: p.blobLevel(id), have: p.blobCards(id), need: p.upgradeCards(id), up: !locked && p.canUpgrade(id), points: p.masteryPoints(id) }];
    }));
  }

  syncModels(all) {
    this.allModels = all;
    if (all.podium) {
      this.views.p1.setPodium(all.podium);
      this.views.p2?.setPodium(all.podium);
    }
    if (this.visible) this.refresh();
  }

  updatePortraits(extra) {
    for (const [id, src] of Object.entries(extra)) {
      if (!src) continue;
      this.portraits[id] = src;
      this.stage?.portrait(id, src);
      const img = this.el.querySelector(`.card[data-blob="${id}"] img`);
      if (img) img.src = src;
    }
    if (this.visible) this.refresh();
  }

  onKey(e, onBack) {
    if (!this.visible || document.querySelector('.panel-wrap')) return;
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); this.tryPlay(this.el.querySelector('.play')); return; }
    if (e.code === 'Escape') {
      if (this.el.classList.contains('tray')) { this.el.classList.remove('tray'); this.sound?.('tick'); return; }
      onBack();
      return;
    }
    for (const slot of ['p1', 'p2']) {
      const step = KEYS[slot][e.code];
      if (step === undefined) continue;
      this.stepHero(this.twoP ? slot : 'p1', this.twoP ? step : Math.sign(step));
    }
  }

  stepHero(who, step) {
    let i = BLOBS.findIndex((b) => b.id === this.setup[who]);
    do i = (i + step + BLOBS.length) % BLOBS.length;
    while (this.twoP && BLOBS[i].id === this.setup[who === 'p1' ? 'p2' : 'p1']);
    this.pick(who, BLOBS[i].id, false);
  }

  // One player: brings the picked card into the middle of the strip.
  center(smooth) {
    const strip = this.el.querySelector('.grid');
    if (!smooth || !this.places) { // measured when the screen opens, not at each change
      this.places = {};
      for (const c of strip.querySelectorAll('[data-blob]')) this.places[c.dataset.blob] = c.offsetLeft + c.offsetWidth / 2 - strip.clientWidth / 2;
    }
    const left = this.places[this.setup.p1];
    if (left === undefined) return;
    if (!smooth) { strip.scrollTo({ left, behavior: 'instant' }); return; }
    cancelAnimationFrame(this.sliding); // flipping quickly: one slide, to the last one
    this.sliding = requestAnimationFrame(() => strip.scrollTo({ left, behavior: 'smooth' }));
  }

  keepOwned() {
    let changed = false;
    for (const slot of ['p1', 'p2']) {
      if (this.profile.hasBlob(this.setup[slot]) || !this.entry?.[slot]) continue;
      this.setup[slot] = this.entry[slot];
      changed = true;
    }
    if (changed) this.onChange();
  }

  tryPlay(btn) {
    if (!this.profile.hasBlob(this.setup.p1) || (this.twoP && !this.profile.hasBlob(this.setup.p2))) {
      shake(btn);
      return;
    }
    this.onPlay();
  }

  show(mode) {
    this.mode = mode;
    this.twoP = mode === '2p';
    if (this.twoP && !this.views.p2) {
      this.views.p2 = new HeroView(this.heroes.p2.querySelector('canvas'), { podium: true });
      if (this.allModels?.podium) this.views.p2.setPodium(this.allModels.podium);
    }
    this.active = 'p1';
    if (!this.profile.hasBlob(this.setup.p1)) this.setup.p1 = BLOBS[0].id;
    if (!this.profile.arenaOpen(this.setup.arena)) this.setup.arena = CONFIG.arenas[0].id;
    if (this.twoP && (!this.profile.hasBlob(this.setup.p2) || this.setup.p1 === this.setup.p2)) {
      this.setup.p2 = BLOBS.find((b) => b.id !== this.setup.p1 && this.profile.hasBlob(b.id))?.id ?? BLOBS[1].id;
    }
    this.entry = { p1: this.setup.p1, p2: this.twoP ? this.setup.p2 : null };
    this.el.classList.toggle('two', this.twoP);
    this.el.classList.toggle('solo', !this.twoP);
    this.el.classList.remove('tray');
    this.heroes.p1.querySelector('.stats').innerHTML = '';
    this.shown = null;
    this.views.p1.setStage(!this.twoP);
    if (this.twoP) this.stage?.close(); else this.stage?.open();
    this.el.querySelector('.pick-title').textContent = mode === '2v2'
      ? L('2v2 TAKIM · KAHRAMANINI SEÇ', '2v2 TEAM · CHOOSE YOUR HERO')
      : this.twoP ? L('KAHRAMANLARINIZI SEÇİN', 'CHOOSE YOUR HEROES') : L('KAHRAMANINI SEÇ', 'CHOOSE YOUR HERO');
    this.el.classList.remove('hidden');
    this.views.p1.start();
    clearInterval(this.hopTimer);
    this.hopTimer = setInterval(() => this.hopNext(), 480);
    if (this.twoP) this.views.p2.start();
    else this.views.p2?.stop();
    this.refresh();
    if (!this.twoP) this.center(false);
  }

  // On weak devices the green arrows hop one after another, not two dozen at once, which cost a phone a
  // sixth of its pictures. Only those in sight take part.
  hopNext() {
    if (this.stage?.on || document.hidden || calm.matches || performance.now() - (this.pickedAt ?? 0) < 900 || !document.body.classList.contains('q-low')) return;
    const strip = this.el.querySelector('.grid');
    const x = this.twoP ? 0 : strip.scrollLeft;
    const seen = [...strip.children].filter((c) => c.classList.contains('can-up') && (this.twoP || !this.places || Math.abs(this.places[c.dataset.blob] - x) < innerWidth / 2));
    if (!seen.length) return;
    this.hop = ((this.hop ?? -1) + 1) % seen.length;
    seen[this.hop].querySelector('.up-dot').animate([{ transform: 'none' }, { transform: 'translateY(-6px) scale(1.18)' }, { transform: 'none' }], { duration: 420, easing: 'ease-in-out' });
  }

  hide() {
    clearInterval(this.hopTimer);
    this.stage?.close();
    this.el.classList.add('hidden');
    this.views.p1.stop();
    this.views.p2?.stop();
  }

  pick(slot, id, byPointer) {
    const other = slot === 'p1' ? 'p2' : 'p1';
    if (this.twoP && this.setup[other] === id) return;
    this.setup[slot] = id;
    this.pickedAt = performance.now();
    if (byPointer && this.twoP) this.active = other;
    this.sound?.('tick');
    this.refresh(true);
    if (!this.twoP) this.center(true);
  }

  heroUp(id, unlock = false) {
    showHeroUp({ blob: BLOBS.find((b) => b.id === id), portrait: this.portraits[id], level: this.profile.blobLevel(id), unlock, sound: (n) => this.sound?.(n) });
  }

  stepAura(slot, step) {
    const key = slot === 'p1' ? 'aura1' : 'aura2';
    const i = AURAS.findIndex((a) => a.id === this.setup[key]);
    this.setup[key] = AURAS[(Math.max(0, i) + step + AURAS.length) % AURAS.length].id;
    this.sound?.('tick');
    this.refresh();
  }

  buyAura(slot, label) {
    const id = this.setup[slot === 'p1' ? 'aura1' : 'aura2'] ?? 'none';
    if (this.profile.owns(id)) return;
    if (this.profile.buy(id)) { this.sound?.('powerup'); this.onChange(); return; }
    shake(label);
  }

  stepBall(step) {
    const list = BALL_SKINS.filter((b) => !b.event || this.profile.owns(b.id)); // event balls show up once won
    const i = list.findIndex((b) => b.id === this.setup.ball);
    this.setup.ball = list[(Math.max(0, i) + step + list.length) % list.length].id;
    this.sound?.('tick');
    this.refresh();
  }

  buyBall(label) {
    const id = this.setup.ball ?? 'none';
    if (this.profile.owns(id)) return;
    if (this.profile.buy(id)) { this.sound?.('powerup'); this.onChange(); return; }
    shake(label);
  }

  upgradeOrUnlock(slot, btn) {
    const id = this.setup[slot];
    if (!this.profile.hasBlob(id)) {
      if (this.profile.unlockBlob(id)) { this.refresh(); this.heroUp(id, true); return; }
      shake(btn);
      return;
    }
    if (this.profile.upgrade(id)) { this.heroUp(id); return; }
    shake(btn);
  }

  // spread (another hero picked): the hero and its numbers change at once, the card and the buttons in the
  // pictures right after. All of it in one picture was a stop of a tenth of a second on a phone.
  refresh(spread = false) {
    const jobs = [];
    const later = spread && !this.twoP ? (fn) => jobs.push(fn) : (fn) => fn();
    cancelAnimationFrame(this.spreading); // what an earlier change left undone is done again here
    this.fill(later);
    const next = () => { jobs.shift()?.(); if (jobs.length) this.spreading = requestAnimationFrame(next); };
    if (jobs.length) this.spreading = requestAnimationFrame(() => { this.spreading = requestAnimationFrame(next); });
  }

  fill(later) {
    const s = this.setup;
    // The canvas shows the hero's card, name, numbers and the strip: of those the page writes nothing.
    if (!this.twoP) this.stage?.show(BLOBS.find((x) => x.id === s.p1) ?? BLOBS[0], this.cardData());
    const drawn = !this.twoP && !!this.stage?.on;
    const ball = BALL_SKINS.find((x) => x.id === s.ball) ?? BALL_SKINS[0];
    const ballModel = this.allModels[ball.model] ?? this.allModels.ball;

    for (const slot of ['p1', 'p2']) {
      const h = this.heroes[slot];
      const hideRival = slot === 'p2' && !this.twoP;
      h.classList.toggle('hidden', hideRival);
      if (hideRival) continue;

      h.classList.toggle('active', this.twoP && this.active === slot);
      put(h.querySelector('.hero-tag'), this.twoP
        ? L(`${slot[1]}. OYUNCU`, `PLAYER ${slot[1]}`)
        : (this.mode === '2v2' ? L('KAPTAN', 'CAPTAIN') : L('SEN', 'YOU')));

      const b = BLOBS.find((x) => x.id === s[slot]) ?? BLOBS[0];
      const rar = RARITIES[b.rarity] ?? RARITIES.common;
      const unlocked = this.profile.hasBlob(b.id);
      // One player: the colours go only to the parts that show them. On the whole hero box they made every part be worked out again.
      h.style.cssText = this.twoP ? cardVars(b, true) : '';
      if (!drawn) for (const part of ['.h-mid', '.hero-title']) h.querySelector(part).style.setProperty('--rc', rar.color);
      h.querySelector('.hc-rim').className = `hc-rim r-${b.rarity}`;
      if (!drawn) {
        const rarEl = h.querySelector('.hero-rar');
        rarEl.textContent = rarityName(b.rarity, rar.name);
        rarEl.style.background = rar.color;
        h.querySelector('.hero-name').textContent = blobName(b);
        h.querySelector('.hero-name').style.setProperty('--len', blobName(b).length);
        h.querySelector('.hero-title').textContent = blobTitle(b);
      }

      const lvl = this.twoP ? KIT_RULES.twoPlayerLevel : this.profile.blobLevel(b.id);
      const bonus = (lvl - 1) * CONFIG.upgrades.statBonus;
      const pwr = (b.stats.speed + b.stats.jump + b.stats.power + bonus * 3).toFixed(1);
      if (!drawn) h.querySelector('.hero-pwr').textContent = `⚡ ${L('TOPLAM', 'TOTAL')} ${pwr}`;
      if (drawn) h.querySelector('.hero-mast').hidden = !unlocked;
      else if (!this.twoP) {
        const more = unlocked && this.profile.upgradePrice(b.id) !== null ? CONFIG.upgrades.statBonus : 0;
        bars(h.querySelector('.stats'), b, bonus, bonus + more);
        const box = h.querySelector('.h-card');
        const fresh = this.shown !== b.id; // another hero than before: the card turns (the beam of light: entities/stageLight.js)
        later(() => {
          box.innerHTML = heroCard(b, { portrait: this.portraits[b.id] ?? '', level: lvl, locked: !unlocked, have: this.profile.blobCards(b.id), need: this.profile.upgradeCards(b.id) });
          this.shown = b.id;
          box.classList.toggle('new', fresh); // (its card is a new element: the turn starts by itself)
        });
      } else h.querySelector('.stats').innerHTML = getStatNames().map(([k, label]) => `
        <div class="stat"><span>${label}</span><b>${pips(b.stats[k], bonus)}</b></div>`).join('');

      if (!drawn) later(() => {
        const mast = h.querySelector('.hero-mast');
        mast.hidden = !unlocked;
        put(mast, `${medalHtml(this.profile.masteryPoints(b.id))}<small>${L('USTALIK', 'MASTERY')}</small>`);
      });

      const up = h.querySelector('.upgrade');
      if (!unlocked) {
        up.hidden = false;
        put(up, `🔓 ${L('AÇ', 'UNLOCK')} <b>${b.price}</b> ${coinSvg(14)}`);
        up.classList.toggle('afford', this.profile.coins >= b.price);
        up.classList.remove('max');
      } else {
        up.hidden = slot === 'p2' || this.twoP;
        const cost = this.profile.upgradePrice(b.id);
        const ready = this.profile.canUpgrade(b.id);
        put(up, cost === null
          ? (this.twoP ? `${L('SV', 'LV')} ${lvl} ✔` : L('SON SEVİYE ✔', 'TOP LEVEL ✔'))
          : !this.twoP ? `${L('YÜKSELT', 'UPGRADE')} <b>${cost}</b> ${coinSvg(17)}` : `${L('SV', 'LV')} ${lvl} <span>▲</span> ${lvl + 1} · <b>${cost}</b> ${coinSvg(13)}`);
        up.classList.toggle('afford', ready);
        up.classList.toggle('max', cost === null);
      }

      const aKey = slot === 'p1' ? 'aura1' : 'aura2';
      const aura = AURAS.find((x) => x.id === s[aKey]) ?? AURAS[0];
      const aOwned = this.profile.owns(aura.id);
      const al = h.querySelector('.aura-label');
      const aNm = auraName(aura);
      put(al, aOwned ? aNm : `🔒 ${aNm} <b>${aura.price}</b> ${coinSvg(13)}`);
      al.classList.toggle('locked', !aOwned);
      al.classList.toggle('afford', !aOwned && this.profile.coins >= aura.price);

      const sp = superOf(b);
      if (!drawn) later(() => {
        put(h.querySelector('.hero-super'), `${ico(sp.icon)} ${superName(b.super, sp.name)}`);
        put(h.querySelector('.hero-super-desc'), superDesc(b.super, sp.desc));
      });
      if (!this.twoP) this.views[slot].light?.setRarity(b.rarity, rar.color);
      this.views[slot].show(this.models[b.id], aura.id, this.twoP && this.profile.heroLook(b.id).crown, b.id);
      // The others get ready meanwhile, the nearest first.
      this.views[slot].preload(this.around(b.id));
      this.views[slot].setBall(slot === 'p1' ? ballModel : null);
    }

    const ballOwned = this.profile.owns(ball.id);
    const bl = this.el.querySelector('.ball-label');
    const bNm = ballName(ball);
    put(bl, ballOwned ? bNm : `🔒 ${bNm} <b>${ball.price}</b> ${coinSvg(14)}`);
    bl.classList.toggle('locked', !ballOwned);
    bl.classList.toggle('afford', !ballOwned && this.profile.coins >= ball.price);

    if (!drawn) this.el.querySelectorAll('.card').forEach((c) => {
      const id = c.dataset.blob;
      const locked = !this.profile.hasBlob(id);
      const lvl = this.profile.blobLevel(id);
      const need = this.profile.upgradeCards(id);
      const have = this.profile.blobCards(id);
      updateHeroCard(c.querySelector('.hc'), BLOBS.find((b) => b.id === id), { level: lvl, locked, have, need });
      c.classList.toggle('sel', s.p1 === id || (this.twoP && s.p2 === id));
      c.classList.toggle('can-up', !locked && this.profile.canUpgrade(id));
      c.classList.toggle('p1', s.p1 === id);
      c.classList.toggle('p2', this.twoP && s.p2 === id);
    });

    const playBtn = this.el.querySelector('.play');
    const playable = this.profile.hasBlob(s.p1) && (!this.twoP || this.profile.hasBlob(s.p2));
    put(playBtn, playable ? L('OYNA ▶', 'PLAY ▶') : L('🔒 KİLİTLİ', '🔒 LOCKED'));
    playBtn.classList.toggle('locked', !playable);

    this.el.querySelector('.rule-toggle').hidden = ['tower', 'series'].includes(this.mode);
    const timed = (s.rule ?? 'time') === 'time';
    const rt = this.el.querySelector('.rule-toggle');
    put(rt, timed ? `⏱ <b>${CONFIG.rules.matchTime}${L('sn', 's')}</b>` : `🏐 <b>${CONFIG.rules.winScore} ${L('SAYI', 'PTS')}</b>`);

    put(this.el.querySelector('.coins'), `${coinSvg(20)} ${this.profile.coins}`);
    const here = CONFIG.arenas.find((a) => a.id === s.arena) ?? CONFIG.arenas[0];
    const door = this.el.querySelector('.arena-open');
    put(door, arenaName(here.id, here.name));
    door.style.backgroundImage = `url(${arenaThumb(here)})`;
    this.el.querySelectorAll('.arena').forEach((a) => {
      a.classList.toggle('on', a.dataset.arena === s.arena);
      a.classList.toggle('locked', !this.profile.arenaOpen(a.dataset.arena));
    });
    put(this.el.querySelector('.toggle'), `${L('GÜÇ BALONU', 'POWER-UPS')} <b>${s.powerups ? L('AÇIK', 'ON') : L('KAPALI', 'OFF')}</b>`);
    this.el.querySelector('.toggle').classList.toggle('off', !s.powerups);
    this.onChange();
  }
}

function shake(el) {
  if (!el) return;
  el.classList.remove('nope');
  void el.offsetWidth;
  el.classList.add('nope');
}
