import * as THREE from 'three';
import { CONFIG } from '../../config/config.js';
import { calm } from '../../core/calm.js';
import { CARD, INFO_PAD, sheet, loadPictures, loadPicture, paintCard, paintDot, paintInfo, paintMedal, paintPill, paintRoom, planInfo, rarColor } from './paint.js';
import { part, cardRow, textureOf, view, time, PICTURE, CARD_LOOK, RING_LOOK, BURST_LOOK, GLOW_LOOK, INFO_LOOK, ROOM_LOOK } from './shaders.js';

// The heroes screen for one player, drawn by the graphics chip like the screens of a game engine: every
// moving part (all the cards, name, numbers, lights) is a picture on the canvas of the 3D hero. The page
// below only keeps the room, the touches and the scrolling, so a change costs no layout and no painting.
// The buttons that never move stay part of the page. Without WebGL pictures ready the old page shows instead.
const BLOBS = CONFIG.blobs;
const TOP = 5 + CONFIG.upgrades.cost.length * CONFIG.upgrades.statBonus;
const FLIP = 0.13; // seconds until the old card stands on its edge
const color = (css) => new THREE.Color(css).convertLinearToSRGB();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const back = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; // lands a little too far
const near = (d, n) => Math.min((d + n) % n, (-d + n) % n);
const EMPTY = new THREE.Texture();
const COLS = 4; // the strip's cards on their common picture
const ROWS = Math.ceil(BLOBS.length / COLS);

export class PickStage {
  constructor(hero, el, portraits) {
    Object.assign(this, { hero, el, portraits });
    this.on = false;
    this.ready = false;
    this.back = new THREE.Scene();
    this.front = new THREE.Scene();
    this.data = {};      // what each card shows: { level, locked, have, need, up }
    this.small = {};     // cards of the strip
    this.kept = new Map(); // painted big cards and columns, the last used ones
    this.jobs = [];
    this.scroll = 0;
    this.since = 0;
    this.pointer = { x: -1e4, y: -1e4, down: false, mouse: false };

    this.glow = part(GLOW_LOOK, { uColor: { value: new THREE.Color(1, 1, 1) } });
    this.room = part(ROOM_LOOK, { uMap: { value: EMPTY }, uCome: { value: 1 } }, -1);
    this.room.material.blending = THREE.NoBlending;
    this.back.add(this.room, this.glow);
    this.burst = part(BURST_LOOK, { uColor: { value: new THREE.Color(1, 1, 1) }, uAge: { value: 9 }, uSoft: { value: 0.3 } }, 1);
    this.big = this.card(3);
    this.info = part(INFO_LOOK, {
      uMap: { value: EMPTY }, uOld: { value: EMPTY }, uSize: { value: new THREE.Vector2(1, 1) }, uMelt: { value: 1 }, uAge: { value: 9 }, uPad: { value: INFO_PAD }, uAlpha: { value: 1 },
      uTop: { value: 0 }, uBarH: { value: 8 }, uSharp: { value: 2 }, uBarX: { value: new THREE.Vector2(0, 1) }, uBarY: { value: new THREE.Vector3() },
      uBase: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uNext: { value: new THREE.Vector3() },
    }, 1);
    this.pill = part(PICTURE, { uMap: { value: EMPTY }, uAlpha: { value: 1 } }, 1);
    this.medal = part(PICTURE, { uMap: { value: EMPTY }, uAlpha: { value: 1 } }, 4);
    this.ring = part(RING_LOOK, { uSize: { value: new THREE.Vector2(1, 1) }, uK: { value: 1 }, uSparks: { value: 0 }, uColor: { value: new THREE.Color(1, 1, 1) } }, 7);
    this.row = cardRow(BLOBS.length, COLS, ROWS);
    this.row.renderOrder = 5;
    this.row.u.uMap.value = this.row.u.uDotMap.value = EMPTY;
    this.front.add(this.burst, this.big, this.info, this.pill, this.medal, this.row, this.ring);
    this.goal = { base: new THREE.Vector3(), up: new THREE.Vector3(), next: new THREE.Vector3() };

    this.strip = el.querySelector('.grid');
    this.strip.addEventListener('scroll', () => { this.scroll = this.strip.scrollLeft; }, { passive: true });
    addEventListener('resize', () => { this.places = null; });
    const aim = (e) => { Object.assign(this.pointer, { x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' }); };
    addEventListener('pointermove', aim, { passive: true });
    addEventListener('pointerdown', (e) => { aim(e); this.pointer.down = true; }, { passive: true });
    const up = (e) => { this.pointer.down = false; if (e.pointerType !== 'mouse') this.pointer.x = -1e4; };
    addEventListener('pointerup', up, { passive: true });
    addEventListener('pointercancel', up, { passive: true });
  }

  card(order) {
    const m = part(CARD_LOOK, {
      uMap: { value: EMPTY }, uDotMap: { value: EMPTY }, uAlpha: { value: 1 }, uShine: { value: 3 }, uFoil: { value: 0 }, uPop: { value: 1 },
      uDot: { value: 0 }, uHop: { value: 0 }, uFlash: { value: 0 }, uLean: { value: new THREE.Vector2() },
      uCell: { value: new THREE.Vector2() }, uGrid: { value: new THREE.Vector2(1 / COLS, 1 / ROWS) },
    }, order);
    return m;
  }

  // ---------- getting ready ----------
  // Loads what the cards are made of, then paints the strip bit by bit; called while the lobby is open.
  warm(cards) {
    this.data = cards;
    this.load();
    const step = () => {
      this.idle = null;
      if (this.hero.running) return;
      if (!document.body.classList.contains('in-menu')) { this.idle = setTimeout(step, 1500); return; } // a match needs the device for itself
      const job = this.jobs.shift();
      // The nearest heroes too; the far ones wait until the heroes screen is open.
      if (job) job(); else if (this.loaded && (this.hero.ready >= 9 || !this.hero.loadPiece())) return;
      this.idle = setTimeout(step, 120);
    };
    if (!this.idle) this.idle = setTimeout(step, 70);
  }

  load() {
    this.loading ??= loadPictures(BLOBS, this.portraits).then(() => { this.loaded = true; this.forget(); this.queueStrip(); });
    if (this.loaded) this.queueStrip();
  }

  get cardW() { return innerWidth >= 960 && innerHeight >= 600 ? Math.min(innerWidth * 0.089, innerHeight * 0.175, 185) : clamp(innerHeight * 0.128, 50, 94); }
  get sharp() { return Math.min(devicePixelRatio, 2); }

  // One picture of all cards, sharp enough for the big card too: showing another hero paints no card.
  queueStrip() {
    const least = this.cardW < 100 ? Math.min(21, 1120 / this.cardW) : 0; // writing of about 11 px at least
    const big = innerWidth >= 960 && innerHeight >= 600 ? Math.min(innerWidth * 0.14, innerHeight * 0.22, 190) : clamp(innerHeight * 0.25, 84, 190);
    const px = Math.min(300, Math.ceil((Math.max(this.cardW * 1.1, big) * CARD.cellW * this.sharp) / 100));
    if (this.sheetPx !== px) { // another screen size: a new common picture
      this.sheetPx = px;
      this.sheetH = Math.ceil((px * CARD.cellH) / CARD.cellW);
      this.sheet = sheet(px * 3 * COLS, this.sheetH * ROWS);
      this.row.u.uMap.value.dispose();
      this.row.u.uMap.value = this.big.u.uMap.value = textureOf(this.sheet, true);
      this.row.u.uDotMap.value = this.dot ??= textureOf(paintDot(64), true);
      this.small = {};
    }
    let changed = false;
    BLOBS.forEach((b, i) => {
      const d = this.data[b.id];
      if (!d) return;
      const key = `${px}|${least}|${d.level}|${d.locked}|${d.have}|${d.need}|${this.portraits[b.id]?.length}`;
      const c = (this.small[b.id] ??= { scale: 1 });
      if (c.key === key) return;
      c.key = key;
      changed = true;
      this.jobs.push(() => {
        if (c.key !== key) return;
        const x = (i % COLS) * px * 3, y = Math.floor(i / COLS) * this.sheetH, g = this.sheet.getContext('2d');
        g.clearRect(x, y, px * 3, this.sheetH);
        g.drawImage(paintCard(b, { ...d, least, portrait: this.portraits[b.id] }, px), x, y, px * 3, this.sheetH);
        c.painted = true;
      });
    });
    if (changed) this.jobs.push(() => { // sent to the graphics chip once, when all are painted
      this.row.u.uMap.value.needsUpdate = true;
      this.hero.renderer.initTexture(this.row.u.uMap.value);
      this.build();
    });
  }

  // The shaders get built in the background. A device that cannot build one keeps the old page.
  async build() {
    if (this.building) return;
    this.building = true;
    const { renderer, camera } = this.hero;
    try {
      await Promise.all([renderer.compileAsync(this.back, camera), renderer.compileAsync(this.front, camera)]);
      const gl = renderer.getContext();
      this.ready = [...this.back.children, ...this.front.children].every((m) => {
        const p = renderer.properties.get(m.material).currentProgram?.program;
        return p && gl.getProgramParameter(p, gl.LINK_STATUS);
      });
    } catch { /* stays on the page */ }
  }

  // A portrait that came later
  async portrait(id, src) {
    await loadPicture(src);
    if (this.loaded) this.queueStrip(); // only the cards show portraits
  }

  // What got painted before its pictures were there is painted again; the old ones leave the graphics memory.
  forget() {
    if (!this.kept.size) return;
    for (const tex of this.kept.values()) (tex.tex ?? tex).dispose();
    this.kept.clear();
    this.places = null; // measured and shown again with the next frame
  }

  // Painted once, kept for the last ones used.
  keep(key, make) {
    let t = this.kept.get(key);
    if (t) this.kept.delete(key);
    else { t = make(); this.painted = (this.painted ?? 0) + 1; }
    this.kept.set(key, t);
    if (this.kept.size > BLOBS.length + 10) {
      const [old, tex] = this.kept.entries().next().value;
      this.kept.delete(old);
      (tex.tex ?? tex).dispose();
    }
    return t;
  }
  infoOf(b) {
    const bonus = (this.data[b.id].level - 1) * CONFIG.upgrades.statBonus;
    return this.keep(`i|${b.id}|${bonus}|${this.pr}|${this.at.nr}`, () => textureOf(paintInfo(b, this.plan, bonus, this.pr)));
  }

  // ---------- where the page has room ----------
  measure() {
    const spot = (e) => {
      let x = 0, y = 0;
      for (let n = e; n && n !== this.el; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      return { x, y, w: e.offsetWidth, h: e.offsetHeight };
    };
    const q = (s) => this.el.querySelector(`.hero[data-slot="p1"] ${s}`);
    const right = q('.h-right');
    const css = getComputedStyle(right);
    this.pr = this.sharp;
    this.dotSize = 0;
    this.places = {};
    const strip = spot(this.strip);
    for (const c of this.strip.querySelectorAll('[data-blob]')) this.places[c.dataset.blob] = { x: strip.x + c.offsetLeft + c.offsetWidth / 2, y: strip.y + c.offsetTop + c.offsetHeight / 2, w: c.offsetWidth };
    this.at = { w: this.el.clientWidth, h: this.el.clientHeight, mid: spot(q('.h-mid')), card: spot(q('.h-card')), mast: spot(q('.hero-mast')), right: spot(right), nr: (this.at?.nr ?? 0) + 1 };
    this.scroll = this.strip.scrollLeft;
    const { right: r } = this.at;
    const bottom = r.y + r.h - parseFloat(css.paddingBottom);
    this.plan = planInfo(BLOBS, r.w, innerWidth, innerHeight);
    const room = bottom - r.y - 6;
    const fit = Math.min(1, room / this.plan.h);
    const h = this.plan.h * fit;
    const y = css.justifyContent === 'center' ? r.y + parseFloat(css.paddingTop) + Math.max(0, (bottom - r.y - parseFloat(css.paddingTop) - h) / 2) : bottom - h + 10 * fit;
    this.column = { x: r.x + (r.w - r.w * fit) / 2, y, fit };
    const small = getComputedStyle(q('.hero-mast small') ?? document.body);
    this.medalWord = small.display === 'none' ? 0 : parseFloat(small.fontSize);
    this.medalSize = q('.hero-mast .mm')?.offsetWidth ?? 44;
    const u = this.info.u, p = this.plan;
    u.uTop.value = p.panelY - 1;
    u.uBarH.value = p.barH;
    u.uBarX.value.set(p.barX, p.barW);
    u.uBarY.value.fromArray(p.barY);
    u.uSharp.value = this.pr;
    u.uSize.value.set(p.w + INFO_PAD * 2, p.h + INFO_PAD * 2);
    this.placeInfo(0);
    const size = `${this.at.w}|${this.at.h}|${strip.y}`;
    if (this.roomSize !== size) {
      this.roomSize = size;
      const low = this.at.h - q('.h-mid').offsetHeight;
      this.room.u.uMap.value.dispose();
      this.room.u.uMap.value = textureOf(paintRoom(this.at.w, this.at.h, low, Math.min(devicePixelRatio, 1.5)));
    }
    const c = this.hero.canvas.style;
    const m = this.at.mid;
    c.left = `${-m.x}px`; c.top = `${-m.y}px`; c.right = 'auto'; c.bottom = 'auto'; c.width = `${this.at.w}px`; c.height = `${this.at.h}px`;
    this.hero.sizeDirty = true;
  }

  placeInfo(shift) {
    const { x, y, fit } = this.column, p = this.plan;
    const w = (p.w + INFO_PAD * 2) * fit, h = (p.h + INFO_PAD * 2) * fit;
    const snap = (v) => Math.round(v * this.pr) / this.pr; // one point of the picture on one of the screen
    this.info.at(snap(x - INFO_PAD * fit) + w / 2 + shift, snap(y - INFO_PAD * fit) + h / 2, w, h);
  }

  // ---------- on and off ----------
  open() {
    this.since = 0;
    this.blob = null;
    this.places = null;
    this.wanted = true;
  }
  close() {
    this.wanted = false;
    this.turn(false);
  }
  turn(on) {
    if (this.on === on) return;
    this.on = on;
    this.el.classList.toggle('gl', on);
    this.el.closest('#menu')?.classList.toggle('covered', on);
    this.hero.sizeDirty = true;
    if (!on) for (const k of ['left', 'top', 'right', 'bottom', 'width', 'height']) this.hero.canvas.style[k] = '';
    this.onTurn?.(on);
  }

  // cards: see data. blob: the picked hero.
  show(blob, cards) {
    this.data = cards;
    this.next = blob;
    this.load();
    if (!this.on) return;
    if (!this.places) this.measure();
    const d = cards[blob.id];
    const other = this.blob !== blob;
    const first = !this.blob;
    const bonus = (d.level - 1) * CONFIG.upgrades.statBonus;
    const more = !d.locked && d.need !== null ? CONFIG.upgrades.statBonus : 0;
    ['speed', 'jump', 'power'].forEach((k, i) => {
      this.goal.base.setComponent(i, Math.min(1, blob.stats[k] / TOP));
      this.goal.up.setComponent(i, Math.min(1, (blob.stats[k] + bonus) / TOP));
      this.goal.next.setComponent(i, Math.min(1, (blob.stats[k] + bonus + more) / TOP));
    });
    const info = this.infoOf(blob);
    const u = this.info.u;
    if (u.uMap.value !== info) {
      u.uOld.value = first ? info : u.uMap.value;
      u.uMap.value = info;
      u.uMelt.value = first ? 1 : 0;
      u.uAge.value = 0;
    }
    if (other) {
      this.blob = blob;
      this.color = color(rarColor(blob));
      const pill = this.keep(`p|${blob.rarity}|${this.pr}|${innerHeight}`, () => { const p = paintPill(blob, innerHeight, this.pr); return { ...p, tex: textureOf(p.canvas) }; });
      this.pill.u.uMap.value = pill.tex;
      const m = this.at.mid;
      this.pill.at(Math.round(m.x + m.w / 2), Math.round(m.y + clamp(innerHeight * 0.034, 12, 26) + pill.h / 2 - pill.pad), pill.w, pill.h);
      this.ring.u.uSparks.value = { epic: 5, legendary: 7 }[blob.rarity] ?? 0;
      this.ring.u.uColor.value.copy(this.color);
      this.ringAge = 0;
    }
    this.medal.visible = !d.locked;
    if (!d.locked) {
      const pic = this.keep(`m|${d.points}|${this.medalSize}|${this.medalWord}|${this.pr}`, () => { const p = paintMedal(d.points, this.medalSize, this.medalWord, this.pr); return { ...p, tex: textureOf(p.canvas) }; });
      if (this.medal.u.uMap.value !== pic.tex) this.medalAge = 0;
      this.medal.u.uMap.value = pic.tex;
      this.medalPic = pic;
    }
    // The card turns over; one that only changed (an upgrade) is swapped with a flash.
    if (other && !first && !calm.matches) this.flip = Math.min(this.flip ?? 9, 9) < FLIP ? this.flip : 0;
    else { this.setBig(blob); this.big.u.uFlash.value = first ? 0 : 0.7; }
    // The columns of the others get ready in quiet moments, the nearest first.
    const from = BLOBS.indexOf(blob), n = BLOBS.length;
    this.ahead = BLOBS.filter((b) => b !== blob).sort((a, b) => near(BLOBS.indexOf(a) - from, n) - near(BLOBS.indexOf(b) - from, n));
    this.aheadAt = time.value + 0.35;
  }

  setBig(blob) {
    const u = this.big.u;
    const i = BLOBS.indexOf(blob);
    u.uCell.value.set(i % COLS, Math.floor(i / COLS));
    u.uFoil.value = blob.rarity === 'legendary' && !this.data[blob.id].locked ? 0.42 : 0;
    this.burst.u.uColor.value.copy(color(rarColor(blob)));
    this.burst.u.uSoft.value = { common: 0.14, rare: 0.22, epic: 0.32, legendary: 0.4 }[blob.rarity] ?? 0.2;
    this.bigId = blob.id;
  }

  // ---------- every picture ----------
  update(dt) {
    time.value = (time.value + dt) % 3600;
    if (this.jobs.length && this.wanted) for (let i = this.on ? 1 : 3; i && this.jobs.length; i--) this.jobs.shift()();
    if (this.wanted && this.ready && !this.on && this.next) { this.turn(true); this.show(this.next, this.data); }
    if (!this.on) return;
    if (!this.places) { this.measure(); const b = this.blob; this.blob = null; this.show(b ?? this.next, this.data); }
    view.value.set(this.at.w, this.at.h);
    this.since += dt;
    const t = time.value;
    const still = calm.matches;
    const ease = (speed) => 1 - Math.exp(-dt * speed);

    this.room.at(this.at.w / 2, this.at.h / 2, this.at.w, this.at.h);
    this.room.u.uCome.value = still ? 1 : 1 - (1 - clamp(this.since / 0.9, 0, 1)) ** 3;
    const m = this.at.mid;
    const gw = Math.min(m.w * 0.86, innerHeight * 0.62), gh = m.h * 0.96;
    this.glow.at(m.x + m.w / 2, m.y + m.h * 0.96 - gh / 2, gw, gh);
    this.glow.u.uColor.value.lerp(this.color, ease(9));

    // name and numbers
    const iu = this.info.u;
    iu.uMelt.value = still ? 1 : Math.min(1, iu.uMelt.value + dt * 5.5);
    iu.uAge.value += dt;
    const fill = still ? 1 : ease(9);
    iu.uBase.value.lerp(this.goal.base, fill);
    iu.uUp.value.lerp(this.goal.up, fill);
    iu.uNext.value.lerp(this.goal.next, fill);
    const come = still ? 1 : clamp((this.since - 0.05) / 0.45, 0, 1);
    iu.uAlpha.value = come;
    this.placeInfo((1 - come) ** 3 * 60);

    // big card
    const c = this.at.card;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    let turn = 0, size = 1;
    if (this.flip !== undefined && this.flip < 9) {
      this.flip += dt;
      if (this.flip >= FLIP && this.bigId !== this.blob.id) { this.setBig(this.blob); this.burst.u.uAge.value = 0; this.sweep = 0; }
      if (this.flip < FLIP) turn = -(this.flip / FLIP) * 1.5;
      else {
        const k = clamp((this.flip - FLIP) / 0.42, 0, 1);
        turn = (1 - back(k)) * 1.5;
        size = 1 + 0.13 * Math.sin(k * Math.PI);
        if (k >= 1) this.flip = 9;
      }
    }
    this.sweep = (this.sweep ?? 0) + dt;
    const close = Math.abs(this.pointer.x - cx) < c.w * 0.7 && Math.abs(this.pointer.y - cy) < c.h * 0.6;
    const lean = (this.lean ??= { x: 0, y: 0 });
    const k = ease(10);
    lean.x += ((close ? clamp((this.pointer.x - cx) / c.w * 2, -1, 1) : still ? 0 : Math.sin(t * 0.9) * 0.34) - lean.x) * k;
    lean.y += ((close ? clamp((this.pointer.y - cy) / c.h * 2, -1, 1) : still ? 0 : Math.cos(t * 0.7) * 0.22) - lean.y) * k;
    const b = this.big.u;
    b.uRot.value.set(-lean.y * 0.2, turn + lean.x * 0.26);
    b.uLean.value.set(lean.x, lean.y);
    b.uShine.value = still ? 3 : this.sweep < 1.1 ? this.sweep * 1.9 - 0.4 : ((this.sweep - 1.1) % 4.2) * 1.5 - 0.4;
    b.uFlash.value *= 1 - ease(6);
    b.uPop.value = size * (1 + 0.015 * Math.sin(t * 2.2));
    const inX = (1 - come) ** 3 * -60;
    b.uAlpha.value = come;
    this.big.at(cx + inX, cy + (CARD.cellH / 2 - CARD.pad - CARD.h / 2) * (c.w / 100), (c.w * CARD.cellW / 100) * size, (c.w * CARD.cellH / 100) * size);
    this.burst.u.uAge.value += still ? 9 : dt;
    this.burst.at(cx, cy, c.w * 2.3, c.w * 2.5);

    if (this.medal.visible && this.medalPic) {
      const p = this.medalPic, a = this.at.mast;
      this.medalAge = (this.medalAge ?? 0) + dt;
      const grow = still ? 1 : 0.7 + 0.3 * back(clamp(this.medalAge / 0.35, 0, 1));
      this.medal.at(a.x + a.w / 2 + inX, a.y + a.h / 2, p.w * grow, p.h * grow);
      this.medal.u.uAlpha.value = come;
    }

    // the strip
    this.ringAge = (this.ringAge ?? 0) + dt;
    const mouse = this.pointer.mouse && !document.querySelector('.panel-wrap');
    let row = 0, shown = 0;
    const out = this.row.data;
    const put = (n, i, x, y, w, alpha, shine, foil, pop, dot, hop, lean) => {
      const unit = w / 100;
      out.set([x, y + (CARD.cellH / 2 - CARD.pad - CARD.h / 2) * unit, unit * CARD.cellW, unit * CARD.cellH, alpha, shine, foil, pop, dot, hop, lean, 0, (i % COLS), Math.floor(i / COLS), 0, 0], n * 16);
    };
    let top = null; // the picked card is drawn last, above its neighbours
    for (let i = 0; i < BLOBS.length; i++) {
      const id = BLOBS[i].id;
      const s = this.small[id], at = this.places[id];
      if (!s?.painted || !at) continue;
      const x = at.x - this.scroll;
      const seen = x > -at.w && x < this.at.w + at.w;
      if (!seen) { s.scale = 1; continue; }
      const sel = BLOBS[i] === this.blob;
      const over = Math.abs(this.pointer.x - x) < at.w / 2 && Math.abs(this.pointer.y - at.y) < at.w * 0.64;
      const want = (over && this.pointer.down) ? 0.94 : sel ? 1.12 : over && mouse ? 1.07 : 1;
      // a spring: grows a little too far and settles
      s.speed = ((s.speed ?? 0) + (want - s.scale) * 520 * dt) * Math.exp(-dt * 19);
      s.scale = still ? want : clamp(s.scale + s.speed * dt, 0.85, 1.25);
      const rise = still ? 1 : clamp((this.since - row++ * 0.022) / 0.38, 0, 1);
      const w = at.w * s.scale;
      const y = at.y - (s.scale - 1) * 30 + (1 - back(rise)) * 70;
      const gold = BLOBS[i].rarity === 'legendary';
      const look = [i, x, y, w, Math.min(1, rise * 2),
        still || (!sel && !gold) ? 3 : ((t * (sel ? 0.42 : 0.2) + i * 0.13) % 1) * (sel ? 3 : 5) - 0.4,
        gold && !this.data[id].locked ? (sel ? 0.42 : 0.24) : 0,
        sel ? 1.05 + 0.025 * Math.sin(t * 4.8) : 1,
        this.data[id].up ? 100 * (this.dotSize ||= clamp(innerHeight * 0.036, 15, 22) / at.w) : 0,
        still ? 0 : Math.max(0, Math.sin(t * 3.4 - i * 0.55)) ** 3,
        sel ? Math.sin(t * 1.3) * 0.6 : clamp((x - this.at.w / 2) / this.at.w, -1, 1)];
      if (sel) top = look; else put(shown++, ...look);
      if (sel) {
        const r = still ? 1 : clamp(this.ringAge / 0.25, 0, 1);
        const wide = w * 1.6 * (1.12 - 0.12 * r);
        this.ring.u.uK.value = r * rise;
        this.ring.u.uSize.value.set(wide, wide * 1.24);
        this.ring.at(x, y, wide, wide * 1.24);
      }
    }
    if (top) put(shown++, ...top);
    this.row.fill(shown);
    const picked = this.places[this.blob.id];
    this.ring.visible = !!picked && Math.abs(picked.x - this.scroll - this.at.w / 2) < this.at.w;

    // one neighbour per picture, only while nothing else is going on
    if (this.ahead?.length && t > this.aheadAt && !this.jobs.length) {
      const had = this.painted;
      while (this.ahead.length && this.painted === had) {
        const tex = this.infoOf(this.ahead.shift());
        if (this.painted !== had) this.hero.renderer.initTexture(tex);
      }
      this.aheadAt = t + 0.06;
    }
  }
}
