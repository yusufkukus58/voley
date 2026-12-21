import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { clamp } from './physics.js';
import { L } from './i18n.js';

// BOSS moves: every now and then a boss does something to YOUR half of the court.
// All of them are announced first (red marks on the sand), so they can be dodged.
// They are built from five hazards:
//   zone    part of the sand burns or turns to ice for a while
//   strike  something comes down on a marked spot
//   wave    runs along the sand from the net: jump over it
//   column  a beam from the sky: do not stand in it
//   dark    the lights go out, except around you
// g: the Game. Boss = player 1 (right), victim = player 0 (left).

const HW = CONFIG.court.halfWidth;
const DEPTH = CONFIG.court.depth;
const SHAKE = CONFIG.fx.smashShake;
const rand = (a, b) => a + Math.random() * (b - a);
const spot = (x) => clamp(x, -HW + 0.9, -0.9);

const T = {
  first: 5,               // seconds of play before the first move
  every: [10, 13],
  angry: [6.5, 8.5],      // when the boss is losing
};

// hint: what to do about it. play(b, me, angry): b adds hazards.
const MOVES = {
  kraken: {
    icon: '🐙', name: ['KRAKEN GELGİTİ', 'KRAKEN TIDE'], hint: ['DALGAYI AŞ!', 'JUMP THE WAVE!'], color: 0x22e1db,
    play(b, me, angry) {
      const hit = () => { b.launch(me, 5, 3); b.slow(me, .65); };
      b.wave({warn: 1.2, speed: 5.8, height: .85, color: 0x20e2d5, hit});
      if (angry) b.wave({warn: 2.85, speed: 6.4, height: .95, color: 0xc16aff, hit});
    },
  },
  shark: {
    icon: '🌊', name: ['DEV DALGA', 'TIDAL WAVE'], hint: ['ZIPLA!', 'JUMP!'], color: 0x38bdf8,
    play(b, me, angry) {
      const hit = () => { b.launch(me, 8, 5); b.slow(me, 1.2); };
      b.wave({ warn: 0.9, speed: 7, height: 1.1, color: 0x38bdf8, hit });
      if (angry) b.wave({ warn: 2, speed: 8, height: 1.1, color: 0x38bdf8, hit });
    },
  },
  pirate: {
    icon: '💣', name: ['GÜLLE YAĞMURU', 'CANNON RAIN'], hint: ['KAÇ!', 'RUN!'], color: 0xf97316,
    play(b, me, angry) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < (angry ? 4 : 3); i++) {
        b.strike({ x: spot(me.x + dir * (i - 0.5) * 1.9), warn: 1.1 + i * 0.35, skin: 'iron', color: 0xff8a1f,
          hit: () => { b.launch(me, 6, 6); b.slow(me, 1); } });
      }
    },
  },
  phantom: {
    icon: '👻', name: ['KARANLIK', 'LIGHTS OUT'], hint: ['TOPA YAKIN DUR!', 'STAY CLOSE TO THE BALL!'], color: 0x818cf8,
    play(b, me, angry) { b.dark(angry ? 6.5 : 4.5); },
  },
  yeti: {
    icon: '❄️', name: ['BUZ PİSTİ', 'ICE RINK'], hint: ['KAYMA, SARKITTAN KAÇ!', 'DO NOT SLIP!'], color: 0x7dd3fc,
    play(b, me, angry) {
      b.zone({ x0: -HW, x1: -0.1, warn: 0.9, time: 6.5, color: 0x9bdcff, kind: 'ice' });
      for (let i = 0; i < (angry ? 3 : 2); i++) {
        b.strike({ x: () => spot(me.x), warn: 1.1, delay: 1.6 + i * 1.5, skin: 'ice', color: 0xbfefff, hit: () => b.freeze(me, 0.8) });
      }
    },
  },
  dragon: {
    icon: '🔥', name: ['ALEV SAHA', 'COURT ON FIRE'], hint: ['ATEŞTEN ÇIK!', 'GET OUT OF THE FIRE!'], color: 0xff6d00,
    play(b, me, angry) {
      const front = me.x > -3.8; // always the half you are standing in
      b.zone({ x0: front ? -3.8 : -HW, x1: front ? -0.1 : -3.8, warn: 1, time: angry ? 6.5 : 5, color: 0xff4d00, kind: 'fire' });
      if (angry) b.strike({ x: spot(front ? -5.6 : -2), warn: 1.2, delay: 1.4, skin: 'fire', color: 0xff6d00, hit: () => { b.launch(me, 5, 7); b.slow(me, 1); } });
    },
  },
  robot: {
    icon: '🔦', name: ['LAZER IZGARASI', 'LASER GRID'], hint: ['BOŞLUĞA GİR!', 'FIND THE GAP!'], color: 0x22d3ee,
    play(b, me, angry) {
      const lanes = [-6.2, -3.8, -1.4];
      const hit = () => b.freeze(me, 0.7);
      let safe = Math.floor(Math.random() * 3);
      for (let k = 0; k < (angry ? 3 : 2); k++) {
        const gap = safe;
        lanes.forEach((x, i) => { if (i !== gap) b.column({ x, w: 1.9, warn: 1, delay: k * 1.9, time: 0.5, color: 0x22d3ee, hit }); });
        safe = (safe + 1 + Math.floor(Math.random() * 2)) % 3;
      }
    },
  },
  alien: {
    icon: '🛸', name: ['KAÇIRMA IŞINI', 'ABDUCTION'], hint: ['DURMA, KOŞ!', 'KEEP RUNNING!'], color: 0x84cc16,
    play(b, me, angry) {
      for (let k = 0; k < (angry ? 3 : 2); k++) {
        b.column({ x: () => me.x, follow: me, w: 1.7, warn: 1.4, delay: k * 2.2, time: 0.5, color: 0x84cc16,
          hit: () => { b.launch(me, 0, 11); b.slow(me, 1.2); } });
      }
    },
  },
  samurai: {
    icon: '⚔️', name: ['RÜZGAR KESİĞİ', 'WIND CUT'], hint: ['İKİ KEZ ZIPLA!', 'JUMP TWICE!'], color: 0xf87171,
    play(b, me, angry) {
      const hit = () => { b.launch(me, 7, 4); b.slow(me, 1.2); };
      for (let k = 0; k < (angry ? 3 : 2); k++) b.wave({ warn: 0.9 + k * 1.15, speed: 12, height: 0.95, color: 0xff6b6b, thin: true, hit });
    },
  },
  king: {
    icon: '👑', name: ['KRAL FERMANI', 'ROYAL DECREE'], hint: ['TAÇLARDAN KAÇ!', 'DODGE THE CROWNS!'], color: 0xffcf40,
    play(b, me, angry, boss) {
      boss.addEffect('shield', 'shield', 1, 8);
      for (let i = 0; i < (angry ? 4 : 3); i++) {
        b.strike({ x: () => spot(me.x), warn: 0.95, delay: i * 0.75, skin: 'gold', color: 0xffcf40, hit: () => { b.launch(me, 3, 6); b.slow(me, 1.5); } });
      }
    },
  },
  knight: {
    icon: '🗡️', name: ['YER YARAN', 'GROUND SPLITTER'], hint: ['ZIPLA!', 'JUMP!'], color: 0x93c5fd,
    play(b, me, angry, boss) {
      boss.addEffect('reach', 'reach', 1.3, 6);
      const hit = () => { b.launch(me, 6, 6); b.slow(me, 1); };
      b.wave({ warn: 1, speed: 9, height: 1, color: 0xbfd7ff, thin: true, hit });
      if (angry) b.strike({ x: () => spot(me.x), warn: 1, delay: 1.8, skin: 'iron', color: 0x93c5fd, hit });
    },
  },
  dino: {
    icon: '🦖', name: ['DEPREM', 'EARTHQUAKE'], hint: ['YERDEYKEN SARSILMA, ZIPLA!', 'BE IN THE AIR!'], color: 0x22c55e,
    play(b, me, angry) {
      for (let k = 0; k < (angry ? 2 : 1); k++) {
        b.wave({ warn: 1 + k * 1.6, speed: 15, height: 0.8, color: 0xd6b27a, hit: () => b.launch(me, 3, 9), start: () => b.g.view.shake(SHAKE * 2.6) });
      }
    },
  },
  zeus: {
    icon: '⚡', name: ['ŞİMŞEK YAĞMURU', 'LIGHTNING STORM'], hint: ['DURMA, KOŞ!', 'KEEP RUNNING!'], color: 0xfef08a,
    play(b, me, angry) {
      for (let i = 0; i < (angry ? 5 : 3); i++) {
        b.strike({ x: () => spot(me.x), warn: 0.85, delay: i * 0.7, skin: 'bolt', color: 0xfef08a, hit: () => b.freeze(me, 0.6) });
      }
    },
  },
  cupcake: {
    icon: '🍒', name: ['KİRAZ YAĞMURU', 'CHERRY RAIN'], hint: ['KİRAZDAN KAÇ, KREMAYA BASMA!', 'DODGE THE CHERRIES, MIND THE CREAM!'], color: 0xff5f97,
    play(b, me, angry) {
      // Cream covers one half, cherries drop where you stand.
      const front = me.x > -3.8;
      b.zone({ x0: front ? -3.8 : -HW, x1: front ? -0.1 : -3.8, warn: 1, time: 6, color: 0xfff0f6, kind: 'ice' });
      for (let i = 0; i < (angry ? 4 : 3); i++) {
        b.strike({ x: () => spot(me.x), warn: 1, delay: 0.9 + i * 0.95, skin: 'cherry', color: 0xe8203a,
          hit: () => { b.launch(me, 3, 6); me.addEffect('size', 'tiny', 0.72, 2.6); } });
      }
    },
  },
  bee: {
    icon: '🐝', name: ['BAL GÖLÜ', 'HONEY LAKE'], hint: ['BALDAN ÇIK!', 'GET OUT OF THE HONEY!'], color: 0xffb300,
    play(b, me, angry) {
      const front = me.x > -3.8;
      b.zone({ x0: front ? -3.8 : -HW, x1: front ? -0.1 : -3.8, warn: 0.9, time: angry ? 6.5 : 5, color: 0xffa000, kind: 'honey' });
      if (angry) b.strike({ x: spot(front ? -5.6 : -2), warn: 1.2, delay: 1.4, skin: 'gold', color: 0xffb300, hit: () => b.slow(me, 1.6) });
    },
  },
};

export const bossMoveOf = (blobId) => MOVES[blobId] ?? null;

const flat = (color, opacity) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
});
const glow = (color, opacity) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});

// Side views of the things that run along the sand to the left, 1 high.
const WAVE = [[1.5, 0], [0.95, 0.18], [0.6, 0.55], [0.15, 0.92], [-0.3, 1], [-0.62, 0.82], [-0.66, 0.56], [-0.38, 0.68], [-0.12, 0.56], [-0.2, 0.25], [-0.42, 0]];
const FOAM = [[0.6, 0.62], [0.15, 0.99], [-0.33, 1.08], [-0.72, 0.86], [-0.74, 0.46], [-0.58, 0.72], [-0.3, 0.9], [0.1, 0.85]];
const BLADE = [[0.75, 0], [0.2, 0.18], [-0.12, 0.5], [0.2, 0.84], [0.75, 1], [0.05, 0.97], [-0.5, 0.5], [0.05, 0.03]];

function extrude(points) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[points.length - 1]);
  // Smooth curve: every corner is a control point, the middles are on the line.
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  shape.moveTo(...mid(points[points.length - 1], points[0]));
  points.forEach((p, i) => shape.quadraticCurveTo(...p, ...mid(p, points[(i + 1) % points.length])));
  return new THREE.ExtrudeGeometry(shape, { depth: DEPTH * 0.7, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -DEPTH * 0.35);
}

export class BossMoves {
  constructor(g) {
    this.g = g;
    this.move = null;
    this.hazards = [];
    this.geo = {
      plane: new THREE.PlaneGeometry(1, DEPTH).rotateX(-Math.PI / 2),
      ring: new THREE.RingGeometry(0.82, 1, 36).rotateX(-Math.PI / 2),
      disc: new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2),
      wave: extrude(WAVE),
      foam: extrude(FOAM),
      blade: extrude(BLADE),
      box: new THREE.BoxGeometry(1, 9, 1.2).translate(0, 4.5, 0),
      ball: new THREE.SphereGeometry(0.55, 20, 14),
      cone: new THREE.ConeGeometry(0.42, 1.7, 8).rotateX(Math.PI),
      crown: new THREE.CylinderGeometry(0.62, 0.48, 0.6, 8, 1, true),
    };
    this.darkEl = document.createElement('div');
    this.darkEl.id = 'boss-dark';
    document.body.insertBefore(this.darkEl, g.hud.root);
  }

  // New match against blobId (null: no boss).
  start(blobId) {
    this.clear();
    this.move = blobId ? MOVES[blobId] ?? null : null;
    this.cooldown = T.first;
    this.used = 0;
  }

  clear() {
    this.hazards.forEach((h) => this.drop(h));
    this.hazards = [];
    this.darkT = 0;
    this.darkEl.style.opacity = 0;
  }

  // Is there something to dodge right now?
  get active() { return this.hazards.length > 0 || this.darkT > 0; }

  // While the ball is in play.
  step(dt) {
    if (!this.move) return;
    const { g } = this;
    const [me, boss] = g.players;
    this.darkT = Math.max(0, this.darkT - dt);
    this.hazards = this.hazards.filter((h) => {
      if (h.delay > 0) { h.delay -= dt; return true; }
      if (!h.mesh) h.begin();
      h.t += dt;
      const alive = h.step(dt, me);
      if (!alive) this.drop(h);
      return alive;
    });
    if (this.active || g.ball.hold > 0 || boss.frozen) return;
    this.cooldown -= dt;
    if (this.cooldown > 0) return;
    const [mine, his] = g.match.scores;
    const angry = mine - his >= 2 || (g.match.rule === 'points' && mine >= g.match.winScore - 2 && mine >= his);
    this.cooldown = rand(...(angry ? T.angry : T.every));
    this.fire(angry);
  }

  fire(angry = false) {
    const { g, move } = this;
    const [me, boss] = g.players;
    this.used++;
    g.sound('event');
    g.hud.call(`${move.icon} ${L(...move.name)}`, L(...move.hint), `#${move.color.toString(16).padStart(6, '0')}`);
    g.fx.ring(boss.x, boss.y + boss.height * 0.6);
    g.fx.sparks(boss.x, boss.y + boss.height, move.color);
    g.views[1].onEvent('land');
    g.botEmote(1, angry ? '😡' : '😈');
    move.play(this, me, angry, boss);
  }

  // ---- What a hit does ----

  launch(p, vx, vy) {
    p.vx = p.side * vx;
    p.vy = Math.max(p.vy, vy);
    p.onGround = false;
    this.ouch(p);
  }

  slow(p, time) { p.addEffect('chill', 'slow', 0.65, time); }

  freeze(p, time) {
    p.addEffect('freeze', 'freeze', 1, time);
    p.vx = 0;
    this.g.sound('freeze');
    this.ouch(p);
  }

  ouch(p) {
    const { g } = this;
    g.view.shake(SHAKE * 1.8);
    g.fx.sparks(p.x, p.y + 1, this.move.color);
    g.hud.flash('#ef4444');
    g.sound('crush');
  }

  // ---- Hazards ----

  // build: () => Object3D once the delay is over. step: false when it is finished.
  add({ delay = 0, build, step }) {
    const h = { delay, t: 0, mesh: null, step };
    h.begin = () => { h.mesh = build(); this.g.view.scene.add(h.mesh); };
    this.hazards.push(h);
    return h;
  }

  drop(h) {
    if (!h.mesh) return;
    this.g.view.scene.remove(h.mesh);
    h.mesh.traverse((o) => o.material?.dispose());
    h.mesh = null;
  }

  zone({ x0, x1, warn, time, color, kind }) {
    const w = x1 - x0;
    let mat;
    let puff = 0;
    const h = this.add({
      build: () => {
        mat = flat(0xff2d2d, 0.2);
        const m = new THREE.Mesh(this.geo.plane, mat);
        m.scale.x = w;
        m.position.set((x0 + x1) / 2, 0.035, 0);
        return m;
      },
      step: (dt, me) => {
        const { g } = this;
        if (h.t < warn) { mat.opacity = 0.18 + 0.2 * Math.abs(Math.sin(h.t * 9)); return true; }
        const left = warn + time - h.t;
        if (left <= 0) return false;
        mat.color.set(color);
        mat.opacity = (kind === 'ice' ? 0.62 : 0.5 + 0.1 * Math.sin(h.t * 17)) * Math.min(1, left * 2);
        if ((puff -= dt) <= 0) {
          puff = kind === 'fire' ? 0.018 : 0.07;
          const x = rand(x0 + 0.2, x1 - 0.2);
          const z = rand(-1.6, 1.8);
          if (kind === 'fire') g.flame.spawn(0, x, 0.35, z, 0, rand(1.8, 3.6), rand(1.2, 2.2), rand(0.4, 0.75), true);
          else g.fx.spawn(x, 0.1, z, 0, 0.8, 0, 0.06, 0.6, 0xffffff, 0);
        }
        if (me.onGround && me.x > x0 - 0.2 && me.x < x1 + 0.2) {
          if (kind === 'ice') me.addEffect('slip', 'slip', 1, 0.25);
          else {
            if (!me.effects.chill) { g.sound('curse'); g.fx.sparks(me.x, 0.6, color); }
            this.slow(me, 0.4);
          }
        }
        return true;
      },
    });
  }

  // x: number, or a function read when the mark appears. r: how close counts as hit.
  strike({ x, warn, delay = 0, skin, color, r = 1.05, hit }) {
    const FALL = 0.34;
    let at = 0;
    let ring;
    let disc;
    let body;
    const h = this.add({
      delay,
      build: () => {
        at = typeof x === 'function' ? x() : x;
        const root = new THREE.Group();
        root.position.set(at, 0.04, 0);
        ring = new THREE.Mesh(this.geo.ring, flat(0xff2d2d, 0.9));
        disc = new THREE.Mesh(this.geo.disc, flat(0xff2d2d, 0.3));
        ring.scale.setScalar(r);
        root.add(ring, disc);
        if (skin !== 'bolt') {
          const geo = skin === 'ice' ? this.geo.cone : skin === 'gold' ? this.geo.crown : this.geo.ball;
          body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
            color: skin === 'iron' ? 0x2b2f3a : skin === 'fire' ? 0x7c2d12 : color,
            metalness: skin === 'iron' || skin === 'gold' ? 0.7 : 0.1,
            roughness: 0.3,
            emissive: skin === 'fire' ? 0xff4d00 : 0x000000,
            side: THREE.DoubleSide,
          }));
          body.visible = false;
          root.add(body);
        }
        this.g.sound('tick');
        return root;
      },
      step: (dt, me) => {
        const { g } = this;
        disc.scale.setScalar(Math.max(0.01, r * Math.min(1, h.t / warn)));
        ring.material.opacity = 0.5 + 0.4 * Math.sin(h.t * 18);
        const k = (h.t - (warn - FALL)) / FALL;
        if (body && k > 0) {
          body.visible = true;
          body.position.y = 9.5 * (1 - k) + 0.5;
          body.rotation.y += dt * 8;
          if (skin === 'fire') g.flame.spawn(0, at, body.position.y + 0.3, 0.2, 0, 4, 1.3, 0.35, true);
        }
        if (h.t < warn) return true;
        g.view.shake(SHAKE * 1.2);
        g.sound(skin === 'bolt' ? 'electric' : 'smash');
        g.fx.ring(at, 0.4);
        if (skin === 'bolt') {
          g.fx.beam(at + 0.15, 9.2, at - 0.1, 0.1, color);
          g.fx.beam(at - 0.1, 9.2, at + 0.1, 0.1, 0xffffff);
        }
        if (skin === 'fire') g.flame.blast(at, 0.3);
        else g.fx.sparks(at, 0.5, color);
        g.fx.dust(at, 1.4);
        if (Math.abs(me.x - at) < r + me.radius * 0.35 && me.y < 2.4) hit();
        return false;
      },
    });
  }

  // Runs from the net to the back wall. thin: a blade instead of water.
  wave({ warn, speed, height, color, thin = false, hit, start }) {
    let mark;
    let body;
    let done = false;
    let began = false;
    const h = this.add({
      build: () => {
        const root = new THREE.Group();
        mark = new THREE.Mesh(this.geo.plane, flat(0xff2d2d, 0.2));
        mark.scale.x = HW;
        mark.position.set(-HW / 2, 0.03, 0);
        body = new THREE.Group();
        if (thin) body.add(new THREE.Mesh(this.geo.blade, flat(color, 0.9)));
        else {
          body.add(new THREE.Mesh(this.geo.wave, flat(color, 0.82)), new THREE.Mesh(this.geo.foam, flat(0xffffff, 0.95)));
          body.children[1].position.z = 0.05;
        }
        body.scale.set(1, height * 1.15, 1);
        body.visible = false;
        root.add(mark, body);
        return root;
      },
      step: (dt, me) => {
        const { g } = this;
        if (h.t < warn) {
          // Waves that wait for an earlier one show their mark only at the end.
          mark.material.opacity = h.t > warn - 0.9 ? 0.14 + 0.16 * Math.abs(Math.sin(h.t * 9)) : 0;
          return true;
        }
        if (!began) { began = true; g.sound('whoosh'); start?.(); }
        const x = -0.4 - (h.t - warn) * speed;
        mark.visible = false;
        body.visible = true;
        body.position.x = x;
        for (let i = 0; i < 2; i++) {
          g.fx.spawn(x + rand(-0.3, 0.3), rand(0.1, height), rand(-1.5, 1.8), rand(0, 2), rand(1, 4), 0, rand(0.06, 0.16), 0.4, color, -9);
        }
        if (!done && Math.abs(me.x - x) < 0.35 + me.radius * 0.5 && me.y < height * 0.8) { done = true; hit(); }
        return x > -HW;
      },
    });
  }

  // follow: the column drifts after that player while it is warming up.
  column({ x, w, warn, delay = 0, time, color, follow = null, hit }) {
    let line;
    let mark;
    let done = false;
    let at = 0;
    const h = this.add({
      delay,
      build: () => {
        at = typeof x === 'function' ? x() : x;
        const root = new THREE.Group();
        line = new THREE.Mesh(this.geo.box, glow(color, 0.25));
        line.scale.x = 0.08;
        mark = new THREE.Mesh(this.geo.disc, flat(0xff2d2d, 0.45));
        mark.scale.setScalar(w / 2);
        mark.position.y = 0.04;
        root.add(line, mark);
        root.position.x = at;
        this.g.sound('tick');
        return root;
      },
      step: (dt, me) => {
        const { g } = this;
        if (h.t < warn) {
          // Stops a moment before it fires: whoever keeps running gets away.
          if (follow && h.t < warn - 0.4) at += clamp(follow.x - at, -6 * dt, 6 * dt);
          h.mesh.position.x = at;
          mark.material.opacity = 0.3 + 0.25 * Math.sin(h.t * 18);
          return true;
        }
        const k = (h.t - warn) / time;
        if (k >= 1) return false;
        if (line.scale.x < 0.2) { g.sound('electric'); g.view.shake(SHAKE); }
        line.scale.x = w;
        line.material.opacity = 0.75 * (1 - k * k);
        g.fx.spawn(at + rand(-w / 2, w / 2), rand(0, 7), 0.5, 0, 6, 0, 0.09, 0.3, color, 0);
        if (!done && Math.abs(me.x - at) < w / 2 + me.radius * 0.3) { done = true; hit(); }
        return true;
      },
    });
  }

  dark(time) {
    this.darkT = time;
    this.g.sound('curse');
  }

  // Every frame: the light around you while it is dark.
  render() {
    const on = this.darkT > 0 && this.g.match.state === 'play';
    const want = on ? Math.min(1, this.darkT * 2) : 0;
    const now = Number(this.darkEl.style.opacity) || 0;
    if (!want && !now) return;
    this.darkEl.style.opacity = Math.abs(want - now) < 0.02 ? want : (now + (want - now) * 0.18).toFixed(3);
    const me = this.g.players[0];
    const at = this.g.view.toScreen(me.x, me.y + 1.6);
    this.darkEl.style.setProperty('--x', `${at.x}px`);
    this.darkEl.style.setProperty('--y', `${at.y}px`);
  }
}
