import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const C = CONFIG.colors;
const RING_TIME = 0.28;
const STAR_TIME = 0.15;

// A star with long and short points, 2 wide.
function starGeometry(size, z) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 20; i++) {
    const r = size * (i % 2 ? 0.52 : i % 4 ? 0.8 : 1);
    const a = (i / 20) * Math.PI * 2;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape).translate(0, 0, z);
}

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
    // The comic star behind the ball at a hard hit: a white one on a bigger colored one.
    this.star = new THREE.Group();
    this.star.add(...[[1, 0], [0.62, 0.01]].map(([size, z]) => new THREE.Mesh(
      starGeometry(size, z), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }),
    )));
    this.star.visible = false;
    scene.add(this.star);
    this.groundRing = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 1, 40),
      new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, depthWrite: false }),
    );
    this.groundRing.rotation.x = -Math.PI / 2;
    this.groundRing.position.y = 0.03;
    this.groundRing.visible = false;
    scene.add(this.groundRing);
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

  // The ball slams into the sand: a crown of grains, a low cloud and a ring running over the ground.
  // power: 0 soft .. 1 full smash.
  sandBurst(x, power) {
    const n = Math.round(20 + 44 * power);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const out = (1.2 + Math.random() * 1.6) * (0.8 + 1.5 * power);
      this.spawn(x + Math.cos(a) * 0.25, 0.06, Math.sin(a) * 0.25,
        Math.cos(a) * out, (2.2 + Math.random() * 3.4) * (0.7 + power), Math.sin(a) * out,
        0.045 + Math.random() * (0.05 + 0.05 * power), 0.5 + Math.random() * 0.45, i % 3 ? C.dust : C.wetDust, -13);
    }
    this.dust(x, 0.8 + 0.5 * power);
    const r = this.groundRing;
    r.position.x = x;
    r.userData = { t: 0, size: 1.1 + 2.1 * power };
    r.visible = true;
  }

  // Sand thrown to one side by a running or braking foot.
  kick(x, dir, amount = 1) {
    for (let i = 0; i < 3 * amount; i++) {
      this.spawn(x - dir * 0.1, 0.08, 0.2 + (Math.random() - 0.5) * 0.5,
        dir * (1 + Math.random() * 2.2) * amount, 0.8 + Math.random() * 1.5 * amount, (Math.random() - 0.3) * 0.8,
        0.07 + Math.random() * 0.07 * amount, 0.28 + Math.random() * 0.25, C.dust, -7);
    }
  }

  // Signature landing colors, using the same particle pool as the sand.
  arrival(x, side, color, style) {
    const skid = style === 'dash' || style === 'slide';
    if (skid) this.kick(x, side, 1.5);
    else this.dust(x, style === 'drop' ? 1.25 : 0.6);
    for (let i = 0; i < 14; i++) {
      const dir = skid ? side : (i % 2 ? 1 : -1);
      const speed = 1.4 + (i % 7) * 0.6;
      this.spawn(x + dir * 0.45, 0.12, -0.2, dir * speed, 1.8 + (i % 4) * 0.85,
        (i % 3 - 1) * 1.3, 0.09, 0.43, i % 4 ? color : 0xffffff, -9);
    }
  }

  // Leave the outgoing path clear. Both the arc and particles sit behind the ball.
  contact(ball, kind, quiet) {
    const colors = { perfect: 0xffca32, block: 0x51ddff, clutch: 0x56ffbc, smash: 0xfff3d6 };
    const color = colors[kind];
    const angle = Math.atan2(ball.vy, ball.vx);
    const count = quiet ? 5 : kind === 'smash' ? 10 : 18;
    const radius = ball.radius + 0.08;
    for (let i = 0; i < count; i++) {
      const a = angle + Math.PI + (i / (count - 1) - 0.5) * 3.9;
      const dx = Math.cos(a), dy = Math.sin(a);
      const speed = (quiet ? 1.5 : 4.5) * (1 + (i % 3) * 0.48);
      this.spawn(ball.x + dx * radius, ball.y + dy * radius, -0.18,
        dx * speed, dy * speed, -0.4, i % 3 ? 0.085 : 0.12, 0.26, i % 3 ? color : 0xffffff, -6);
    }
    if (quiet) return;
    this.ring(ball.x, ball.y, color, angle, kind === 'smash' ? 1 : 1.55);
    const s = this.star;
    s.position.set(ball.x, ball.y, -0.3);
    s.rotation.z = angle + Math.random() * 0.5;
    s.children[0].material.color.setHex(kind === 'smash' ? 0xffb52e : color);
    s.userData = { t: 0, size: ball.radius * (kind === 'smash' ? 3.1 : 4.2) };
    s.visible = true;
  }

  sparks(x, y, color = C.spark) {
    this.burst(x, y, { count: 26, color, speed: 9, up: 0, size: 0.16, life: 0.4, gravity: -8 });
  }

  // Confetti in the scorer's color.
  confetti(x, color) {
    this.burst(x, 1, { count: 40, color, speed: 6, up: 8, size: 0.12, life: 1.1, gravity: -14 });
  }

  // Fading dot left behind a fast ball (a smashed ball burns instead: see flame.js).
  trail(x, y, color = 0xffffff) {
    this.spawn(x, y, 0, 0, 0, 0, CONFIG.ball.radius * 0.6, 0.22, color, 0);
  }

  // Expanding shock ring at a smash contact.
  ring(x, y, color = 0xffffff, angle = 0, radius = 2) {
    const r = this.rings[this.nextRing];
    this.nextRing = (this.nextRing + 1) % this.rings.length;
    r.position.set(x, y, -0.1);
    r.material.color.setHex(color);
    r.rotation.z = angle;
    r.userData.radius = radius;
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

    const g = this.groundRing;
    if (g.visible) {
      g.userData.t += dt;
      const k = g.userData.t / 0.42;
      g.scale.setScalar(0.3 + g.userData.size * Math.sqrt(k));
      g.material.opacity = 0.75 * (1 - k);
      if (k >= 1) g.visible = false;
    }

    const s = this.star;
    if (s.visible) { // there at full size at once, then it shrinks away
      s.userData.t += dt;
      const k = s.userData.t / STAR_TIME;
      s.scale.setScalar(s.userData.size * (k < 0.25 ? 0.75 + k : 1 - (k - 0.25) * 0.45));
      for (const m of s.children) m.material.opacity = Math.min(1, 2 * (1 - k));
      if (k >= 1) s.visible = false;
    }

    for (const r of this.rings) {
      if (!r.visible) continue;
      r.userData.t += dt;
      const k = r.userData.t / RING_TIME;
      const size = 0.42 + r.userData.radius * Math.sqrt(k);
      r.scale.set(size * (r.userData.radius < 2 ? 0.6 : 1), size, 1);
      r.material.opacity = 1 - k;
      if (k >= 1) r.visible = false;
    }
  }
}
