import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { circleVsCapsule, circleVsRect, bounce } from '../core/physics.js';

const B = CONFIG.ball;

// The ball: circle physics on X/Y, sphere + blob shadow for visuals.
export class Ball {
  constructor(scene, model, goldModel) {
    // mesh is centered on the ball so rotation spins it in place.
    this.mesh = new THREE.Group();
    this.normal = model ? fitModel(model) : placeholder();
    this.gold = goldModel ? fitModel(goldModel) : placeholder();
    this.gold.visible = false;
    this.mesh.add(this.normal, this.gold);
    this.mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(this.mesh);

    // Ground marker: helps read where the ball will land.
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(B.radius, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.01;
    scene.add(this.shadow);

    // Ring on the sand where the ball will come down.
    this.target = new THREE.Mesh(
      new THREE.RingGeometry(B.radius * 0.6, B.radius, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }),
    );
    this.target.rotation.x = -Math.PI / 2;
    this.target.position.y = 0.02;
    scene.add(this.target);
    this.pulse = 0;
    this.effects = {};
    this.visSize = 1;
  }

  addEffect(slot, kind, value, time) {
    this.effects[slot] = { kind, value, t: time, total: time };
  }

  clearEffects() {
    this.effects = {};
    this.visSize = 1;
    this.mesh.scale.setScalar(1);
  }

  get size() { return this.effects.size?.value ?? 1; }
  get radius() { return B.radius * this.size; }
  get gravityScale() { return B.gravityScale * (this.effects.grav?.value ?? 1); }

  // Trophy ceremony swaps in the golden ball.
  setGold(on) {
    this.normal.visible = !on;
    this.gold.visible = on;
  }

  reset(x) {
    this.x = this.prevX = x;
    this.y = this.prevY = B.spawnHeight;
    this.vx = this.vy = 0;
    this.spin = 0;
    this.landed = false;
    this.ignore = null;   // player the ball passes through right after their smash
    this.ignoreTime = 0;
    this.hot = 0;         // > 0 right after a smash: fiery trail
    this.lastTouch = null; // player who touched it last (collects power-ups)
    this.hold = B.serveHold; // ball hangs still before the serve drops
  }

  // landed is true for the step in which the ball touched the sand.
  step(dt, net, players) {
    this.landed = false;
    this.prevX = this.x;
    this.prevY = this.y;
    this.hot -= dt;
    if (this.hold > 0) { this.hold -= dt; return; }
    for (const [slot, e] of Object.entries(this.effects)) {
      if ((e.t -= dt) <= 0) delete this.effects[slot];
    }

    this.vy += CONFIG.physics.gravity * this.gravityScale * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.collideBounds();
    const netHit = circleVsRect(this.x, this.y, this.radius, net.minX, net.minY, net.maxX, net.maxY);
    if (netHit) bounce(this, netHit, B.netBounce);
    this.ignoreTime -= dt;
    for (const p of players) {
      if (p !== this.ignore || this.ignoreTime <= 0) this.collidePlayer(p);
    }

    // Cap speed so the ball never tunnels or gets silly.
    const speed = Math.hypot(this.vx, this.vy);
    const cap = this.hot > 0 ? B.hotMaxSpeed : B.maxSpeed;
    if (speed > cap) {
      this.vx *= cap / speed;
      this.vy *= cap / speed;
    }
    this.spin -= (this.vx / this.radius) * dt;
  }

  collideBounds() {
    const hw = CONFIG.court.halfWidth;
    const r = this.radius;
    if (this.x - r < -hw) { this.x = -hw + r; this.vx = Math.abs(this.vx) * B.wallBounce; }
    if (this.x + r > hw) { this.x = hw - r; this.vx = -Math.abs(this.vx) * B.wallBounce; }
    if (this.y - r < 0) {
      this.landed = true;
      this.y = r;
      this.vy = Math.abs(this.vy) * B.groundBounce;
      this.vx *= B.groundFriction;
    }
  }

  collidePlayer(p) {
    const hit = circleVsCapsule(
      this.x, this.y, this.radius, p.x, p.capsuleBottom, p.capsuleTop, p.radius,
    );
    if (!hit) return;
    const incoming = -((this.vx - p.vx) * hit.nx + (this.vy - p.vy) * hit.ny);
    const rest = incoming > B.hardHitSpeed ? B.hardHitBounce : B.playerBounce;
    if (!bounce(this, hit, rest, p.vx, p.vy)) return;
    if (p.bonkCd <= 0) {
      p.events.push('bonk');
      p.bonkCd = 0.1;
    }
    this.lastTouch = p;
    this.hot = 0;
    // Hidden aim assist: a header that goes up always carries some speed toward the net.
    const dir = -p.side;
    if (this.vy > 0 && this.vx * dir < B.assistVx) this.vx += (B.assistVx - this.vx * dir) * dir * B.assist;
    // Guarantee a lively pop along the contact normal.
    const vn = this.vx * hit.nx + this.vy * hit.ny;
    if (vn < B.minHitSpeed) {
      this.vx += (B.minHitSpeed - vn) * hit.nx;
      this.vy += (B.minHitSpeed - vn) * hit.ny;
    }
  }

  // net: pass it to show the landing ring, null to hide it (between points).
  render(alpha, net, dt) {
    this.visSize += (this.size - this.visSize) * Math.min(1, 8 * dt);
    this.mesh.scale.setScalar(this.visSize);
    const land = net ? predictX(this, net, this.radius) : null;
    this.target.visible = land !== null;
    if (land !== null) {
      this.pulse += dt;
      this.target.position.x = land;
      this.target.scale.setScalar((1 + 0.12 * Math.sin(this.pulse * 8)) * this.visSize);
      this.target.material.opacity = 0.75;
    }
    const x = this.prevX + (this.x - this.prevX) * alpha;
    // Gentle bob while it hangs before the serve.
    const bob = this.hold > 0 ? Math.sin(this.hold * 10) * 0.08 : 0;
    const y = this.prevY + (this.y - this.prevY) * alpha + bob;
    this.mesh.position.set(x, y, 0);
    this.mesh.rotation.z = this.spin;
    // Shadow shrinks and fades with height.
    const s = Math.max(0.4, 1.4 - y * 0.12);
    this.shadow.position.x = x;
    this.shadow.scale.setScalar(s * this.visSize);
    this.shadow.material.opacity = 0.3 * s;
  }
}

// Fly a copy of the ball (gravity, walls, net; players ignored) until it falls
// to height hitY. Returns that x, or null if it does not get there in time.
const SIM_DT = 1 / 60;
export function predictX(ball, net, hitY) {
  const b = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy };
  const r = ball.radius ?? B.radius;
  const g = CONFIG.physics.gravity * (ball.gravityScale ?? B.gravityScale);
  const hw = CONFIG.court.halfWidth - r;
  for (let t = 0; t < CONFIG.bot.predictTime; t += SIM_DT) {
    b.vy += g * SIM_DT;
    b.x += b.vx * SIM_DT;
    b.y += b.vy * SIM_DT;
    if (Math.abs(b.x) > hw) { b.x = Math.sign(b.x) * hw; b.vx *= -B.wallBounce; }
    const hit = circleVsRect(b.x, b.y, r, net.minX, net.minY, net.maxX, net.maxY);
    if (hit) bounce(b, hit, B.netBounce);
    if (b.vy < 0 && b.y <= hitY) return b.x;
  }
  return null;
}

// Scale a GLB to the ball diameter and center it on the origin.
function fitModel(model) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.scale.setScalar((B.radius * 2) / Math.max(size.x, size.y, size.z));
  const c = box.getCenter(new THREE.Vector3()).multiplyScalar(model.scale.x);
  model.position.sub(c);
  return model;
}

// Placeholder sphere with a stripe so the spin is visible.
function placeholder() {
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(B.radius, 24, 16),
    new THREE.MeshStandardMaterial({ color: CONFIG.colors.ball, roughness: 0.4 }),
  );
  sphere.add(new THREE.Mesh(
    new THREE.TorusGeometry(B.radius * 1.001, 0.04, 6, 32),
    new THREE.MeshStandardMaterial({ color: 0x2a6fdb }),
  ));
  return sphere;
}
