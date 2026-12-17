import { CONFIG } from '../config/config.js';
import { HeroView } from './heroView.js';
import { BALL_SKINS } from '../entities/ballSkins.js';
import { AURAS } from '../entities/auras.js';
import { superOf } from '../core/supers.js';
import { arenaThumb } from '../entities/court.js';
import { coinSvg } from './icons.js';
import { showKit } from './kitPanel.js';
import { KIT_RULES } from '../config/powers.js';
import { L, rarityName, arenaName, blobName, blobTitle, superName, superDesc, ballName, auraName } from '../core/i18n.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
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

// Spacious 20-Hero Pick Screen (5×4 rarity grid, live 3D Podium + spinning 3D Ball preview,
// hides unused Rival box in 1P/2v2/Tournament, 8 themed arenas, 8 3D balls, card progress on cards).
export class PickScreen {
  constructor(parent, { portraits, models, allModels, setup, profile, onChange, onBack, onPlay, sound }) {
    Object.assign(this, { portraits, models, allModels: allModels ?? {}, setup, profile, onChange, onPlay, sound });
    profile.onChange(() => this.visible && this.refresh());
    this.el = document.createElement('div');
    this.el.className = 'screen pick-screen hidden';
    const hero = (slot) => `
      <div class="hero" data-slot="${slot}">
        <div class="hero-tag"></div><div class="hero-rar"></div><canvas></canvas>
        <div class="wear">
          <div class="skin-row">
            <button class="skin-step" data-aura-step="-1">‹</button>
            <button class="skin-label aura-label"></button>
            <button class="skin-step" data-aura-step="1">›</button>
          </div>
        </div>
        <div class="hero-name"></div><div class="hero-title"></div><div class="hero-pwr"></div><div class="stats"></div>
        <div class="hero-super"></div>
        <div class="hero-super-desc"></div>
        <div class="hero-btns"><button class="kit">🌟 ${L('GÜÇLER', 'POWERS')}</button><button class="upgrade"></button></div>
      </div>`;

    this.el.innerHTML = `
      <h2 class="pick-title">${L('KAHRAMANINI SEÇ', 'CHOOSE YOUR HERO')}</h2><div class="coins"></div>
      <div class="pick-main">${hero('p1')}
        <div class="grid">${BLOBS.map((b) => {
          const rar = RARITIES[b.rarity] ?? RARITIES.common;
          return `
            <button class="card rar-${b.rarity}" data-blob="${b.id}" style="--c:${hex(b.color)};--rc:${rar.color}">
              <em class="card-lv"></em>
              <img src="${portraits[b.id] ?? ''}" alt="">
              <span>${blobName(b)}</span>
              <div class="card-prog"><i></i></div>
              <i class="lock-tag">🔒</i><i class="up-dot">▲</i>
              <i class="badge b1">O1</i><i class="badge b2">O2</i>
            </button>`;
        }).join('')}</div>
        ${hero('p2')}</div>
      <div class="pick-bottom">
        <div class="arenas">${CONFIG.arenas.map((a) => `
          <button class="arena" data-arena="${a.id}" style="background-image:url(${arenaThumb(a)})">
            ${a.coinMul > 1 ? `<em class="arena-mul">×${a.coinMul}</em>` : ''}<span>${arenaName(a.id, a.name)}</span>
          </button>`).join('')}</div>
        <div class="pick-opts">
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
      p2: new HeroView(this.heroes.p2.querySelector('canvas'), { podium: true }),
    };
    this.syncModels(this.allModels);

    this.el.addEventListener('click', (e) => {
      const b = e.target.closest('button, .hero');
      if (!b) return;
      b.blur?.();
      const slot = b.closest('.hero')?.dataset.slot;
      if (b.dataset.ballStep) this.stepBall(+b.dataset.ballStep);
      else if (b.dataset.auraStep) this.stepAura(slot, +b.dataset.auraStep);
      else if (b.classList.contains('aura-label')) this.buyAura(slot, b);
      else if (b.classList.contains('ball-label')) this.buyBall(b);
      else if (b.classList.contains('kit')) {
        const blob = BLOBS.find((x) => x.id === this.setup[slot]);
        this.sound?.('whoosh');
        showKit(document.body, this.profile, blob, this.portraits[blob.id], (n) => this.sound?.(n));
      } else if (b.classList.contains('upgrade')) this.upgradeOrUnlock(slot, b);
      else if (b.dataset.blob) this.pick(this.active, b.dataset.blob, true);
      else if (b.dataset.arena) { setup.arena = b.dataset.arena; this.sound?.('tick'); this.refresh(); }
      else if (b.classList.contains('hero') && this.twoP) { this.active = b.dataset.slot; this.refresh(); }
      else if (b.classList.contains('rule-toggle')) { setup.rule = (setup.rule ?? 'time') === 'time' ? 'points' : 'time'; this.sound?.('tick'); this.refresh(); }
      else if (b.classList.contains('toggle')) { setup.powerups = !setup.powerups; this.sound?.('tick'); this.refresh(); }
      else if (b.classList.contains('back')) onBack();
      else if (b.classList.contains('play')) this.tryPlay(b);
    });
    addEventListener('keydown', (e) => this.onKey(e, onBack));
  }

  get visible() { return !this.el.classList.contains('hidden') && !this.el.closest('.hidden'); }

  syncModels(all) {
    this.allModels = all;
    if (all.podium) {
      this.views.p1.setPodium(all.podium);
      this.views.p2.setPodium(all.podium);
    }
    if (this.visible) this.refresh();
  }

  updatePortraits(extra) {
    for (const [id, src] of Object.entries(extra)) {
      if (!src) continue;
      this.portraits[id] = src;
      const img = this.el.querySelector(`.card[data-blob="${id}"] img`);
      if (img) img.src = src;
    }
    if (this.visible) this.refresh();
  }

  onKey(e, onBack) {
    if (!this.visible || document.querySelector('.panel-wrap')) return;
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); this.tryPlay(this.el.querySelector('.play')); return; }
    if (e.code === 'Escape') { onBack(); return; }
    for (const slot of ['p1', 'p2']) {
      const step = KEYS[slot][e.code];
      if (step === undefined) continue;
      const who = this.twoP ? slot : 'p1';
      let i = BLOBS.findIndex((b) => b.id === this.setup[who]);
      do i = (i + step + BLOBS.length) % BLOBS.length;
      while (this.twoP && BLOBS[i].id === this.setup[who === 'p1' ? 'p2' : 'p1']);
      this.pick(who, BLOBS[i].id, false);
    }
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
    this.active = 'p1';
    if (!this.profile.hasBlob(this.setup.p1)) this.setup.p1 = BLOBS[0].id;
    if (this.twoP && (!this.profile.hasBlob(this.setup.p2) || this.setup.p1 === this.setup.p2)) {
      this.setup.p2 = BLOBS.find((b) => b.id !== this.setup.p1 && this.profile.hasBlob(b.id))?.id ?? BLOBS[1].id;
    }
    this.el.classList.toggle('two', this.twoP);
    this.el.querySelector('.pick-title').textContent = mode === '2v2'
      ? L('2v2 TAKIM · KAHRAMANINI SEÇ', '2v2 TEAM · CHOOSE YOUR HERO')
      : this.twoP ? L('KAHRAMANLARINIZI SEÇİN', 'CHOOSE YOUR HEROES') : L('KAHRAMANINI SEÇ', 'CHOOSE YOUR HERO');
    this.el.classList.remove('hidden');
    this.views.p1.start();
    if (this.twoP) this.views.p2.start();
    else this.views.p2.stop();
    this.refresh();
  }

  hide() {
    this.el.classList.add('hidden');
    this.views.p1.stop();
    this.views.p2.stop();
  }

  pick(slot, id, byPointer) {
    const other = slot === 'p1' ? 'p2' : 'p1';
    if (this.twoP && this.setup[other] === id) return;
    this.setup[slot] = id;
    if (byPointer && this.twoP) this.active = other;
    this.sound?.('tick');
    this.refresh();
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
    const i = BALL_SKINS.findIndex((b) => b.id === this.setup.ball);
    this.setup.ball = BALL_SKINS[(Math.max(0, i) + step + BALL_SKINS.length) % BALL_SKINS.length].id;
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
      if (this.profile.unlockBlob(id)) { this.sound?.('win'); this.refresh(); return; }
      shake(btn);
      return;
    }
    if (this.profile.upgrade(id)) { this.sound?.('powerup'); return; }
    shake(btn);
  }

  refresh() {
    const s = this.setup;
    const ball = BALL_SKINS.find((x) => x.id === s.ball) ?? BALL_SKINS[0];
    const ballModel = this.allModels[ball.model] ?? this.allModels.ball;

    for (const slot of ['p1', 'p2']) {
      const h = this.heroes[slot];
      const hideRival = slot === 'p2' && !this.twoP;
      h.classList.toggle('hidden', hideRival);
      if (hideRival) continue;

      h.classList.toggle('active', this.twoP && this.active === slot);
      h.querySelector('.hero-tag').textContent = this.twoP
        ? L(`${slot[1]}. OYUNCU`, `PLAYER ${slot[1]}`)
        : (this.mode === '2v2' ? L('KAPTAN', 'CAPTAIN') : L('SEN', 'YOU'));

      const b = BLOBS.find((x) => x.id === s[slot]) ?? BLOBS[0];
      const rar = RARITIES[b.rarity] ?? RARITIES.common;
      const unlocked = this.profile.hasBlob(b.id);
      h.style.setProperty('--c', hex(b.color));
      const rarEl = h.querySelector('.hero-rar');
      rarEl.textContent = rarityName(b.rarity, rar.name);
      rarEl.style.background = rar.color;
      h.querySelector('.hero-name').textContent = blobName(b);
      h.querySelector('.hero-title').textContent = blobTitle(b);

      const lvl = this.twoP ? KIT_RULES.twoPlayerLevel : this.profile.blobLevel(b.id);
      const bonus = (lvl - 1) * CONFIG.upgrades.statBonus;
      const pwr = (b.stats.speed + b.stats.jump + b.stats.power + bonus * 3).toFixed(1);
      h.querySelector('.hero-pwr').textContent = `⚡ ${L('TOPLAM', 'TOTAL')} ${pwr}`;
      h.querySelector('.stats').innerHTML = getStatNames().map(([k, label]) => `
        <div class="stat"><span>${label}</span><b>${pips(b.stats[k], bonus)}</b></div>`).join('');

      const up = h.querySelector('.upgrade');
      if (!unlocked) {
        up.hidden = false;
        up.innerHTML = `🔓 ${L('AÇ', 'UNLOCK')} <b>${b.price}</b> ${coinSvg(14)}`;
        up.classList.toggle('afford', this.profile.coins >= b.price);
        up.classList.remove('max');
      } else {
        up.hidden = slot === 'p2' || this.twoP;
        const cost = this.profile.upgradePrice(b.id);
        const ready = this.profile.canUpgrade(b.id);
        up.innerHTML = cost === null
          ? `${L('SV', 'LV')} ${lvl} ✔`
          : `${L('SV', 'LV')} ${lvl} <span>▲</span> ${lvl + 1} · <b>${cost}</b> ${coinSvg(13)}`;
        up.classList.toggle('afford', ready);
        up.classList.toggle('max', cost === null);
      }

      const aKey = slot === 'p1' ? 'aura1' : 'aura2';
      const aura = AURAS.find((x) => x.id === s[aKey]) ?? AURAS[0];
      const aOwned = this.profile.owns(aura.id);
      const al = h.querySelector('.aura-label');
      const aNm = auraName(aura);
      al.innerHTML = aOwned ? aNm : `🔒 ${aNm} <b>${aura.price}</b> ${coinSvg(13)}`;
      al.classList.toggle('locked', !aOwned);
      al.classList.toggle('afford', !aOwned && this.profile.coins >= aura.price);

      const sp = superOf(b);
      h.querySelector('.hero-super').textContent = `${sp.icon} ${superName(b.super, sp.name)}`;
      h.querySelector('.hero-super-desc').textContent = superDesc(b.super, sp.desc);
      this.views[slot].show(this.models[b.id], aura.id);
      this.views[slot].setBall(slot === 'p1' ? ballModel : null);
    }

    const ballOwned = this.profile.owns(ball.id);
    const bl = this.el.querySelector('.ball-label');
    const bNm = ballName(ball);
    bl.innerHTML = ballOwned ? bNm : `🔒 ${bNm} <b>${ball.price}</b> ${coinSvg(14)}`;
    bl.classList.toggle('locked', !ballOwned);
    bl.classList.toggle('afford', !ballOwned && this.profile.coins >= ball.price);

    this.el.querySelectorAll('.card').forEach((c) => {
      const id = c.dataset.blob;
      const locked = !this.profile.hasBlob(id);
      const lvl = this.profile.blobLevel(id);
      const need = this.profile.upgradeCards(id);
      const have = this.profile.blobCards(id);
      const pct = locked ? 0 : need === null ? 100 : Math.min(100, Math.round((have / need) * 100));
      c.classList.toggle('locked', locked);
      c.classList.toggle('can-up', !locked && this.profile.canUpgrade(id));
      c.classList.toggle('p1', s.p1 === id);
      c.classList.toggle('p2', this.twoP && s.p2 === id);
      c.querySelector('.card-lv').textContent = locked ? '' : `${L('SV', 'LV')}${lvl}`;
      c.querySelector('.card-prog i').style.width = `${pct}%`;
    });

    const playBtn = this.el.querySelector('.play');
    const playable = this.profile.hasBlob(s.p1) && (!this.twoP || this.profile.hasBlob(s.p2));
    playBtn.textContent = playable ? L('OYNA ▶', 'PLAY ▶') : L('🔒 KİLİTLİ', '🔒 LOCKED');
    playBtn.classList.toggle('locked', !playable);

    this.el.querySelector('.rule-toggle').hidden = this.mode === 'tower'; // the Tower has its own clock
    const timed = (s.rule ?? 'time') === 'time';
    const rt = this.el.querySelector('.rule-toggle');
    rt.innerHTML = timed ? `⏱ <b>${CONFIG.rules.matchTime}${L('sn', 's')}</b>` : `🏐 <b>${CONFIG.rules.winScore} ${L('SAYI', 'PTS')}</b>`;

    this.el.querySelector('.coins').innerHTML = `${coinSvg(20)} ${this.profile.coins}`;
    this.el.querySelectorAll('.arena').forEach((a) => a.classList.toggle('on', a.dataset.arena === s.arena));
    this.el.querySelector('.toggle').innerHTML = `${L('GÜÇ BALONU', 'POWER-UPS')} <b>${s.powerups ? L('AÇIK', 'ON') : L('KAPALI', 'OFF')}</b>`;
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
