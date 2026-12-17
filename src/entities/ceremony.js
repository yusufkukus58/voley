import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const C = CONFIG.ceremony;
const P = CONFIG.player;

// End-of-match celebration: the winner steps to their spot and juggles the
// golden ball on their head, a golden trophy rises out of the sand beside them
// and spins, confetti keeps popping. The loser slumps. Purely visual.
export class Ceremony {
  constructor(scene, trophyModel) {
    this.trophy = new THREE.Group();
    this.trophy.add(trophyModel ? fitModel(trophyModel) : placeholder());
    this.trophy.visible = false;
    scene.add(this.trophy);
    this.active = false;
  }

  // Upgrade placeholder trophy once lazy-loaded GLB arrives.
  setTrophyModel(trophyModel) {
    if (!trophyModel) return;
    this.trophy.clear();
    this.trophy.add(fitModel(trophyModel));
  }

  // players/views: 2 (1v1) or 4 (2v2); winner: team 0 or 1; hooks: { fx, sound(name) }.
  start(players, views, ball, winner, hooks) {
    Object.assign(this, { players, views, ball, winner, hooks, active: true, t: 0, confettiT: 0 });
    this.winIdx = Math.max(0, players.findIndex((p) => p.team === winner));
    const w = players[this.winIdx];
    this.fromX = w.x;
    this.homeX = w.side * P.startX;
    this.trophy.position.set(this.homeX - w.side * 1.6, 0, 0.8);
    this.trophy.scale.setScalar(0.001);
    this.trophy.visible = true;
    ball.setGold(true);
    ball.vx = ball.vy = 0;
    players.forEach((p, idx) => {
      views[idx].sad = p.team !== winner;
      p.vx = p.vy = 0;
      p.y = p.prevY = 0;
      p.onGround = true;
    });
    this.lastBounce = 0;
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.trophy.visible = false;
    this.ball.setGold(false);
    this.views.forEach((v) => { v.sad = false; });
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const w = this.players[this.winIdx];
    const { fx } = this.hooks;

    // Winner slides back to their spot (eased).
    const k = Math.min(1, this.t / 0.5);
    w.prevX = w.x;
    w.x = this.fromX + (this.homeX - this.fromX) * (1 - (1 - k) ** 2);

    // Gold ball bounces on the winner's head; each touch squashes them.
    const b = this.ball;
    const phase = this.t / C.juggleTime;
    const bounce = Math.floor(phase);
    b.prevX = b.x;
    b.prevY = b.y;
    b.x = w.x;
    b.y = w.capsuleTop + w.radius + CONFIG.ball.radius + C.juggleHeight * Math.sin(Math.PI * (phase % 1));
    b.spin += dt * 4;
    if (bounce > this.lastBounce) {
      this.lastBounce = bounce;
      this.views[this.winIdx].onEvent('bonk');
      this.hooks.sound('bonk');
      fx.sparks(b.x, b.y - CONFIG.ball.radius);
    }

    // Trophy grows out of the sand with a little overshoot, then spins and bobs.
    const r = Math.min(1, this.t / C.riseTime);
    const grow = 1 + 2.2 * (r - 1) ** 3 + 1.2 * (r - 1) ** 2; // ease-out-back
    this.trophy.scale.setScalar(Math.max(0.001, grow));
    this.trophy.rotation.y += C.spinSpeed * dt;
    this.trophy.position.y = r < 1 ? 0 : 0.08 * Math.sin(this.t * 3);

    this.confettiT -= dt;
    if (this.confettiT <= 0) {
      this.confettiT = C.confettiEvery;
      fx.confetti(w.x + (Math.random() - 0.5) * 4, this.views[this.winIdx].color);
      fx.confetti(this.trophy.position.x, CONFIG.colors.gold);
    }
  }
}

// GLB trophy scaled to its configured height, base on the sand, centered.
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
