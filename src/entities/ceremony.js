import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config/config.js';

const C = CONFIG.ceremony;
const P = CONFIG.player;
const WIDE = 3.9;   // the first place when a whole team stands on it

// End-of-match prize giving: a podium rises out of the sand on the winner's side, everybody hops
// onto their step, the winner dances, the loser looks at their feet, the golden trophy and ball
// turn on the third step and confetti shoots up from both sides. Purely visual.
// Two against two: only the winning team climbs up.
export class Ceremony {
  constructor(scene, trophyModel) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.first = block(2.1, C.steps[0], '1', CONFIG.colors.gold);
    this.firstWide = block(WIDE, C.steps[0], '1', CONFIG.colors.gold);
    this.second = block(2.1, C.steps[1], '2', 0xc9d4e0);
    this.third = block(1.6, C.steps[2], '★', 0xd9924e);
    this.blocks = [this.first, this.firstWide, this.second, this.third];
    this.rays = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 9),
      new THREE.MeshBasicMaterial({ map: rayPicture(), color: 0xfff0b0, transparent: true, opacity: 0, depthWrite: false, fog: false }),
    );
    this.rays.userData.noGlow = true;
    this.trophy = new THREE.Group();
    this.setTrophyModel(trophyModel);
    this.group.add(...this.blocks, this.rays, this.trophy);
    this.active = false;
  }

  // Also called when the lazy-loaded GLB arrives.
  setTrophyModel(trophyModel) {
    this.trophy.clear();
    this.trophy.add(trophyModel ? fitModel(trophyModel) : placeholder());
  }

  // players/views: 1 (targets), 2 or 4; winner: team 0 or 1; dances: one name per player;
  // hooks: { fx, sound(name), shake(amount), cheer() }.
  start(players, views, ball, winner, dances, hooks) {
    const champs = players.filter((p) => p.team === winner);
    const losers = players.filter((p) => p.team !== winner);
    const side = champs[0].side;
    const wide = champs.length > 1;
    Object.assign(this, { ball, views, hooks, active: true, t: 0, confettiT: 1.5, color: views[players.indexOf(champs[0])].color });

    const x1 = side * C.x;
    const toNet = -side;
    const half = (wide ? WIDE : 2.1) / 2;
    this.x = x1;
    this.first.visible = !wide;
    this.firstWide.visible = wide;
    this.second.visible = losers.length === 1;
    (wide ? this.firstWide : this.first).position.x = x1;
    this.second.position.x = x1 + toNet * (half + 1.05);
    this.third.position.x = x1 - toNet * (half + 0.8);
    this.blocks.forEach((b) => { b.userData.tint.color.set(this.color); });
    this.rays.position.set(x1, C.steps[0] + 1.1, -1.6);
    this.trophy.position.set(this.third.position.x, 0, 0.1);
    this.group.visible = true;
    this.place(0);

    // Who goes where, and when they jump (the winner last).
    this.actors = players.map((p, i) => {
      const win = p.team === winner;
      const nth = win ? champs.indexOf(p) : losers.indexOf(p);
      const a = { p, v: views[i], win, dance: dances[i], fromX: p.x, floor: 0, x: p.x, at: win ? 0.75 + nth * 0.18 : 0.4, landed: false };
      if (win) Object.assign(a, { x: x1 + (wide ? (nth - 0.5) * 1.86 : 0), floor: C.steps[0] });
      else if (losers.length === 1) Object.assign(a, { x: this.second.position.x, floor: C.steps[1] });
      else a.x = p.side * [2.3, 5.5][nth % 2];
      a.peak = Math.sign(a.fromX) !== Math.sign(a.x) ? 4.2 : 2; // clears the net if it has to
      p.vx = p.vy = 0;
      p.prevX = p.x;
      p.y = p.prevY = 0;
      p.onGround = true;
      a.v.stage = { floor: 0, dance: null, t: 0 };
      a.v.sad = false;
      return a;
    });

    ball.setGold(true);
    ball.vx = ball.vy = 0;
    ball.x = ball.prevX = this.third.position.x;
    ball.y = ball.prevY = -2;
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.group.visible = false;
    this.ball.setGold(false);
    this.views.forEach((v) => { v.sad = false; v.stage = null; });
  }

  // k 0..1: how far the steps are out of the sand, one after the other.
  place(t) {
    this.blocks.forEach((b) => {
      const order = b === this.third ? 0 : b === this.second ? 0.12 : 0.24;
      b.position.y = -(b.userData.h + 0.2) * (1 - backOut(clamp01((t - order) / 0.45)));
    });
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const { t, hooks, ball } = this;
    this.place(t);

    for (const a of this.actors) {
      const { p, v } = a;
      const k = clamp01((t - a.at) / C.jumpTime);
      p.prevX = p.x;
      p.prevY = p.y;
      if (k <= 0) continue;
      if (!a.off) { a.off = true; v.onEvent('jump'); hooks.sound('jump'); }
      p.x = a.fromX + (a.x - a.fromX) * k;
      p.y = a.floor * k + a.peak * 4 * k * (1 - k);
      p.onGround = k >= 1;
      v.stage.floor = k > 0.5 ? a.floor : 0;
      if (k >= 1 && !a.landed) {
        a.landed = true;
        v.fallV = 10;
        v.onEvent('land');
        hooks.sound('land');
        v.sad = !a.win;
        if (a.win) {
          v.stage.dance = a.dance;
          this.burst();
          hooks.cheer();
          hooks.shake(0.1);
        }
      }
      if (v.stage.dance) v.stage.t += dt;
    }

    // Trophy grows on its step, the golden ball floats above it.
    const r = backOut(clamp01((t - 0.55) / C.riseTime));
    const base = this.third.userData.h;
    this.trophy.scale.setScalar(Math.max(0.001, r));
    this.trophy.position.y = base;
    this.trophy.rotation.y += C.spinSpeed * dt;
    ball.prevX = ball.x;
    ball.prevY = ball.y;
    ball.y = base + (C.trophyHeight + 0.62 + 0.1 * Math.sin(t * 2.6)) * clamp01((t - 0.7) / 0.5) - 2 * (1 - clamp01((t - 0.6) / 0.2));
    ball.spin += dt * 1.6;

    this.rays.material.opacity = 0.5 * clamp01((t - 1.3) / 0.5);
    this.rays.rotation.z = t * 0.16;

    this.confettiT -= dt;
    if (this.confettiT <= 0) {
      this.confettiT = C.confettiEvery;
      this.burst();
    }
  }

  // Two confetti cannons beside the podium.
  burst() {
    const { fx } = this.hooks;
    [-1, 1].forEach((s) => {
      [this.color, CONFIG.colors.gold, 0xffffff].forEach((color) => {
        fx.burst(this.x + s * 2.9, 0.5, { count: 12, color, speed: 3.6, up: 13, size: 0.11, life: 1.5, gravity: -14 });
      });
    });
  }
}

const clamp01 = (k) => Math.min(1, Math.max(0, k));
const backOut = (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;

// One step: colored body, metal top, the place written on the front.
function block(w, h, label, metal) {
  const g = new THREE.Group();
  const tint = new THREE.MeshStandardMaterial({ roughness: 0.45 });
  const rim = new THREE.MeshStandardMaterial({ color: metal, metalness: 0.55, roughness: 0.3 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(w - 0.1, h + 0.2, 1.9, 3, 0.08).translate(0, h / 2 - 0.2, 0), tint);
  const top = new THREE.Mesh(new RoundedBoxGeometry(w, 0.16, 2.04, 3, 0.07).translate(0, h - 0.08, 0), rim);
  const size = Math.min(0.78, h * 0.72);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size).translate(0, (h - 0.16) / 2, 0.965),
    new THREE.MeshBasicMaterial({ map: labelPicture(label, metal), transparent: true }),
  );
  body.castShadow = body.receiveShadow = top.receiveShadow = true;
  g.add(body, top, sign);
  g.userData = { h, tint };
  return g;
}

function labelPicture(label, metal) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = `#${metal.toString(16).padStart(6, '0')}`;
    g.beginPath();
    g.arc(64, 64, 60, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = '#ffffff';
    g.beginPath();
    g.arc(64, 64, 55, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#14334a';
    g.font = `400 ${label === '★' ? 74 : 84}px 'Lilita One', 'Fredoka', system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 64, 69);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  return tex;
}

// Sun rays that fade out toward the edge.
function rayPicture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(128, 128);
    g.arc(128, 128, 128, a, a + Math.PI / 12);
    g.fill();
  }
  g.globalCompositeOperation = 'destination-in';
  const r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  r.addColorStop(0, 'rgba(0,0,0,1)');
  r.addColorStop(0.45, 'rgba(0,0,0,.6)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// GLB trophy scaled to its configured height, base at 0, centered.
function fitModel(model) {
  const box = new THREE.Box3().setFromObject(model);
  const s = C.trophyHeight / (box.max.y - box.min.y);
  model.scale.setScalar(s);
  const c = box.getCenter(new THREE.Vector3());
  model.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return model;
}

// Simple gold cup if the GLB is missing.
function placeholder() {
  const mat = new THREE.MeshStandardMaterial({ color: CONFIG.colors.gold, metalness: 0.9, roughness: 0.25 });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.15, 0.7, 24), mat);
  cup.position.y = 1.1;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.3, 0.75, 16), mat);
  stem.position.y = 0.38;
  const g = new THREE.Group();
  g.add(cup, stem);
  return g;
}
