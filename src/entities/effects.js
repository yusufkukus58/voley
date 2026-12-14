import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const C = CONFIG.colors;
const FIRE = [0xff4d1a, 0xff8a1f, 0xffc23b];
const RING_TIME = 0.28;

// Tiny particle system: one instanced mesh, particles shrink away over their life.
export class Effects {
  constructor(scene) {
    const n = CONFIG.fx.maxParticles;
    this.mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      n,
    );
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.parts = Array.from({ length: n }, () => ({ life: 0 }));
    this.next = 0;
    this.color = new THREE.Color();
    this.matrix = new THREE.Matrix4();

    // A few reusable shock rings (flat, facing the camera).
    this.rings = Array.from({ length: 3 }, () => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1, 40),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }),
      );
      m.visible = false;
      scene.add(m);
      return m;
    });
    this.nextRing = 0;
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0));
      this.mesh.setColorAt(i, this.color);
    }
  }

  // Sand puff at the feet (jump/land) or where the ball hits the sand.
  dust(x, amount = 1) {
    this.burst(x, 0.1, { count: 10 * amount, color: C.dust, speed: 2.5 * amount, up: 2,
      size: 0.16, life: 0.55, gravity: -6 });
  }

  // Bright star burst at a smash contact.
  sparks(x, y) {
    this.burst(x, y, { count: 26, color: C.spark, speed: 9, up: 0, size: 0.16, life: 0.4, gravity: -8 });
  }

  // Confetti in the scorer's color.
  confetti(x, color) {
    this.burst(x, 1, { count: 40, color, speed: 6, up: 8, size: 0.12, life: 1.1, gravity: -14 });
  }

  // Fading dot left behind a fast ball; bigger fire-colored puffs right after a smash.
  trail(x, y, hot) {
    if (!hot) {
      this.spawn(x, y, 0, 0, 0, 0, CONFIG.ball.radius * 0.6, 0.22, 0xffffff, 0);
      return;
    }
    const color = FIRE[Math.floor(Math.random() * FIRE.length)];
    const j = () => (Math.random() - 0.5) * 0.3;
    this.spawn(x + j(), y + j(), 0, j(), 1 + j(), 0, CONFIG.ball.radius * 0.85, 0.3, color, 0);
  }

  // Expanding shock ring at a smash contact.
  ring(x, y) {
    const r = this.rings[this.nextRing];
    this.nextRing = (this.nextRing + 1) % this.rings.length;
    r.position.set(x, y, 0.5);
    r.userData.t = 0;
    r.visible = true;
  }

  burst(x, y, o) {
    for (let i = 0; i < o.count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = o.speed * (0.4 + Math.random() * 0.6);
      this.spawn(
        x, y, (Math.random() - 0.5) * 0.6,
        Math.cos(a) * v, Math.abs(Math.sin(a)) * v * 0.6 + o.up * Math.random(), (Math.random() - 0.5) * v,
        o.size * (0.6 + Math.random() * 0.8), o.life * (0.7 + Math.random() * 0.6), o.color, o.gravity,
      );
    }
  }

  // Streak of glowing dots from (x0, y0) to (x1, y1): shows where a power-up went.
  beam(x0, y0, x1, y1, color) {
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const jx = (Math.random() - 0.5) * 0.15;
      const jy = (Math.random() - 0.5) * 0.15;
      this.spawn(x0 + (x1 - x0) * k + jx, y0 + (y1 - y0) * k + jy, 0.6, 0, 0, 0, 0.2, 0.25 + k * 0.35, color, 0);
    }
  }

  spawn(x, y, z, vx, vy, vz, size, life, color, gravity) {
    const i = this.next;
    this.next = (this.next + 1) % this.parts.length;
    Object.assign(this.parts[i], { x, y, z, vx, vy, vz, size, life, maxLife: life, gravity });
    this.mesh.setColorAt(i, this.color.set(color));
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.parts.forEach((p, i) => {
      if (p.life <= 0) return;
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.02, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const s = p.life > 0 ? p.size * (p.life / p.maxLife) : 0;
      this.matrix.makeScale(s, s, s).setPosition(p.x, p.y, p.z);
      this.mesh.setMatrixAt(i, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      if (!r.visible) continue;
      r.userData.t += dt;
      const k = r.userData.t / RING_TIME;
      r.scale.setScalar(0.4 + 2 * Math.sqrt(k));
      r.material.opacity = 1 - k;
      if (k >= 1) r.visible = false;
    }
  }
}
