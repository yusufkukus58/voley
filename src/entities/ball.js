import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { circleVsCapsule, circleVsRect, bounce } from '../core/physics.js';
import { BALL_SKINS, ballSkinById } from './ballSkins.js';
import { aimShot } from './player.js';

const B = CONFIG.ball;

// The ball: circle physics on X/Y, sphere + blob shadow for visuals.
export class Ball {
  constructor(scene, models = {}) {
    // deform outer group squashes/stretches along velocity; inner spinGroup rotates in place.
    this.mesh = new THREE.Group();
    this.deform = new THREE.Group();
    this.spinGroup = new THREE.Group();
    this.skinMeshes = {};
    this.normal = models.ball ? fitModel(models.ball.clone()) : placeholder();
    this.skinMeshes.none = this.normal;
    this.spinGroup.add(this.normal);
    this.deform.add(this.spinGroup);
    this.mesh.add(this.deform);
    // Dark rim around the ball for the bright arenas (snow, sugar), so it never melts into them.
    this.rim = new THREE.Mesh(
      new THREE.SphereGeometry(B.radius * 1.075, 32, 20),
      new THREE.MeshBasicMaterial({ color: 0x17457c, side: THREE.BackSide }),
    );
    this.rim.visible = false;
    this.deform.add(this.rim);
    this.squash = 0;      // > 0 right after impact
    this.squashAngle = 0; // impact normal angle
    this.skinId = 'none';
    this.ceremonyGold = false;
    this.trailColor = 0xffffff;
    this.setModels(models);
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

    // Evolved Samurai: the fake half of a split ball.
    this.decoyMesh = new THREE.Group();
    this.decoyMesh.visible = false;
    scene.add(this.decoyMesh);
    this.decoy = null;
  }

  addEffect(slot, kind, value, time) {
    this.effects[slot] = { kind, value, t: time, total: time };
  }

  clearEffects() {
    this.effects = {};
    this.visSize = 1;
    this.mesh.scale.setScalar(1);
  }

  // Size and weight for the whole match (special matches), on top of the bubbles.
  setBase({ size = 1, grav = 1 } = {}) {
    this.baseSize = size;
    this.baseGrav = grav;
  }

  get size() { return Math.min(1.9, (this.effects.size?.value ?? 1) * (this.baseSize ?? 1)); }
  get radius() { return B.radius * this.size; }
  get gravityScale() { return B.gravityScale * (this.effects.grav?.value ?? 1) * (this.baseGrav ?? 1); }

  // Register any newly lazy-loaded 3D ball GLBs (gold, fire, ice, neon).
  setModels(models) {
    for (const s of BALL_SKINS) {
      if (s.id === 'none' || !models[s.model] || this.skinMeshes[s.id]) continue;
      const m = fitModel(models[s.model].clone());
      m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      m.visible = false;
      this.skinMeshes[s.id] = m;
      this.spinGroup.add(m);
    }
    this.syncVisual();
  }

  // Select the equipped ball skin from BALL_SKINS.
  setSkin(id = 'none') {
    this.skinId = id;
    this.trailColor = ballSkinById(id).trail;
    this.syncVisual();
  }

  setArena(a) {
    this.rimmed = a.theme === 'ice' || a.theme === 'candy';
    this.target.material.color.set(this.rimmed ? 0x1d6fc4 : 0xffffff);
  }

  // Trophy ceremony swaps in the golden ball.
  setGold(on) {
    this.ceremonyGold = on;
    this.syncVisual();
  }

  syncVisual() {
    const wanted = this.ceremonyGold ? 'ball_gold' : this.skinId;
    const active = this.skinMeshes[wanted] ? wanted : 'none';
    for (const [k, m] of Object.entries(this.skinMeshes)) m.visible = k === active;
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
    this.ghostTime = 0;   // > 0 during Phantom's Ghost Ball super
    this.ghostSide = 0;   // rival side where the ball fades ghostly
    this.curve = 0;       // downward topspin dive acceleration (smashes; the aim accounts for it)
    this.shot = null;     // the smash in flight: { by, perfect, pierce, knock, slow }
    this.loose = false;   // a heavy smash just broke through: dig it
    this.chain = 0;       // passes / sets in a row on one side (3-touch combo)
    this.warp = null;     // evolved Wizard: { side } dives once over that side
    this.heavy = null;    // evolved Astro: { side, mul, t } extra gravity over that side
    this.phase = false;   // evolved Phantom: flies through the net while ghostly
    this.decoy = null;    // evolved Samurai: fake ball { x, y, vx, vy, curve }
    this.warped = false;
    this.wallBroken = null;
    this.envGrav = 1;
    this.shieldSave = null; // player who triggered Royal Shield floor save this step
    this.wallBlock = null;  // player who triggered Iron Wall deflection this step
    this.lastTouch = null; // player who touched it last (collects power-ups)
    this.hold = B.serveHold; // ball hangs still before the serve drops
  }

  // landed is true for the step in which the ball touched the sand.
  // env: optional { windX } from ArenaEvents.
  step(dt, net, players, env = {}) {
    this.landed = false;
    this.netHit = false;
    this.shieldSave = null;
    this.wallBlock = null;
    this.wallBroken = null;
    this.warped = false;
    this.prevX = this.x;
    this.prevY = this.y;
    this.hot -= dt;
    if (this.ghostTime > 0) this.ghostTime = Math.max(0, this.ghostTime - dt);
    if (this.hold > 0) { this.hold -= dt; return; }
    for (const [slot, e] of Object.entries(this.effects)) {
      if ((e.t -= dt) <= 0) delete this.effects[slot];
    }

    if (env.windX) this.vx += env.windX * dt;
    let gMul = env.gravMul ?? 1;
    this.envGrav = gMul;
    if (this.heavy) {
      if (Math.sign(this.x) === this.heavy.side) gMul *= this.heavy.mul;
      if ((this.heavy.t -= dt) <= 0) this.heavy = null;
    }
    if (this.warp && Math.sign(this.x) === this.warp.side && Math.abs(this.x) > 1.5) {
      this.warp = null;
      this.warped = true;
      this.vx *= 0.15;
      this.vy = Math.min(this.vy, -9);
    }
    this.stepDecoy(dt, gMul);
    this.vy += (CONFIG.physics.gravity * this.gravityScale * gMul + this.curve) * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Knight Iron Wall: tall glowing shield on the defending side of the net reflects rival shots.
    // Counterplay: every perfect smash cracks it, the second one breaks through
    // (evolved: the fourth).
    for (const p of players) {
      const wall = p.effects.wall;
      if (!wall) continue;
      const wallX = p.side * 0.45;
      const headingIntoWall = Math.sign(this.vx) === p.side;
      if (headingIntoWall && Math.abs(this.x - wallX) < this.radius + 0.16 && this.y < CONFIG.court.netHeight + 2.1) {
        if (this.shot?.perfect && --wall.value <= 0) {
          delete p.effects.wall;
          this.wallBroken = p;
          this.vx *= 0.7;
          break;
        }
        this.x = wallX - p.side * (this.radius + 0.18);
        p.touch(this);
        this.vx = -p.side * Math.max(13, Math.abs(this.vx) * 1.12);
        this.vy = Math.max(5.5, Math.abs(this.vy) * 0.65);
        this.hot = 0.7;
        this.wallBlock = p;
        break;
      }
    }

    // Shields (King, Panda...) and saves from passives: rescue a ball right before it can score.
    if (this.y - this.radius <= 0.08 && this.vy < 0) {
      const defender = players.find((p) => (p.effects.shield || p.guards > 0) && Math.sign(this.x) === p.side);
      if (defender) {
        const shield = defender.effects.shield;
        if (!shield) defender.guards--;
        else if (--shield.value <= 0) delete defender.effects.shield;
        this.y = this.radius + 0.12;
        defender.touch(this);
        if (shield?.strike) aimShot(this, defender.side, 5.2, 18, { curve: -10 });
        else {
          this.vy = 14.5;
          this.vx = -defender.side * 4.5;
        }
        this.hot = 0.6;
        this.shieldSave = defender;
      }
    }

    this.collideBounds();
    const throughNet = this.phase && this.ghostTime > 0;
    const netHit = throughNet ? null
      : circleVsRect(this.x, this.y, this.radius, net.minX, net.minY, net.maxX, net.maxY);
    if (netHit) {
      const speed = Math.hypot(this.vx, this.vy);
      const dir = Math.sign(this.vx) || 1;
      if (bounce(this, netHit, B.netBounce) && speed > 1.5) {
        net.hit?.(dir, speed, this.y);
        this.netHit = true;
        this.curve = 0;
        this.impact(Math.atan2(netHit.ny, netHit.nx), Math.min(1, speed / 18));
      }
    }
    this.ignoreTime -= dt;
    for (const p of players) {
      if (p !== this.ignore || this.ignoreTime <= 0) {
        if (!p.tryBlock(this)) this.collidePlayer(p);
      }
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

  // A copy flies off with a different speed: rivals have to guess which one is real.
  split() {
    this.decoy = { x: this.x, y: this.y, prevX: this.x, prevY: this.y, vx: this.vx * 0.72, vy: this.vy + 3.2, curve: this.curve };
    this.decoyMesh.clear();
    const src = this.skinMeshes[this.skinId] ?? this.normal;
    const copy = src.clone();
    copy.visible = true;
    this.decoyMesh.add(copy);
  }

  stepDecoy(dt, gMul) {
    const d = this.decoy;
    if (!d) return;
    d.prevX = d.x;
    d.prevY = d.y;
    d.vy += (CONFIG.physics.gravity * this.gravityScale * gMul + d.curve) * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    const hw = CONFIG.court.halfWidth - this.radius;
    if (Math.abs(d.x) > hw) { d.x = Math.sign(d.x) * hw; d.vx *= -B.wallBounce; }
    if (d.y < this.radius) this.decoy = null;
  }

  impact(angle = Math.PI / 2, power = 0.7) {
    this.squash = Math.max(this.squash, Math.min(1, power));
    this.squashAngle = angle;
  }

  collideBounds() {
    const hw = CONFIG.court.halfWidth;
    const r = this.radius;
    if (this.x - r < -hw) { this.x = -hw + r; this.vx = Math.abs(this.vx) * B.wallBounce; this.impact(0, 0.55); }
    if (this.x + r > hw) { this.x = hw - r; this.vx = -Math.abs(this.vx) * B.wallBounce; this.impact(0, 0.55); }
    if (this.y - r < 0) {
      this.landed = true;
      this.landSpeed = Math.hypot(this.vx, this.vy);
      this.y = r;
      this.vy = Math.abs(this.vy) * B.groundBounce;
      this.vx *= B.groundFriction;
      this.impact(Math.PI / 2, 0.9);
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
    this.impact(Math.atan2(hit.ny, hit.nx), Math.min(1, incoming / 16));
    if (p.bonkCd <= 0) {
      p.events.push('bonk');
      p.bonkCd = 0.1;
    }
    const heavy = this.shot?.heavy && this.shot.by.side !== p.side;
    p.touch(this);
    this.decoy = null;
    if (heavy) {
      // Fire, cannon and electric smashes cannot be headed back: the ball breaks through and
      // drops behind the body. Only a quick dig saves it.
      this.loose = true;
      this.ignore = p;
      this.ignoreTime = 0.5;
      this.vx = p.side * B.heavyBack;
      this.vy = B.heavyPop;
      return;
    }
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
    const land = net && this.hold <= 0 ? predictX(this, net, this.radius) : null;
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
    const d = this.decoy;
    this.decoyMesh.visible = !!d;
    if (d) {
      this.decoyMesh.position.set(d.prevX + (d.x - d.prevX) * alpha, d.prevY + (d.y - d.prevY) * alpha, 0);
      this.decoyMesh.rotation.z = this.spin;
      this.decoyMesh.scale.setScalar(this.visSize);
    }
    this.spinGroup.rotation.z = this.spin;

    // Velocity stretch + impact squash on the outer deform group
    this.squash = Math.max(0, this.squash - dt * 6.5);
    const spd = Math.hypot(this.vx, this.vy);
    if (this.squash > 0.05) {
      const sq = 1 - this.squash * 0.38;
      const st = 1 + this.squash * 0.28;
      this.deform.rotation.z = this.squashAngle;
      this.deform.scale.set(sq, st, st);
      this.spinGroup.rotation.z = this.spin - this.squashAngle;
    } else if (spd > 11 && this.hold <= 0) {
      const ang = Math.atan2(this.vy, this.vx);
      const st = 1 + Math.min(0.26, (spd - 11) * 0.016);
      const sq = 1 / Math.sqrt(st);
      this.deform.rotation.z = ang;
      this.deform.scale.set(st, sq, sq);
      this.spinGroup.rotation.z = this.spin - ang;
    } else {
      this.deform.rotation.z = 0;
      this.deform.scale.set(1, 1, 1);
    }
    // Shadow shrinks and fades with height.
    const s = Math.max(0.4, 1.4 - y * 0.12);
    this.shadow.position.x = x;
    this.shadow.scale.setScalar(s * this.visSize);
    this.shadow.material.opacity = 0.3 * s;

    // Phantom's Ghost Ball flicker when flying on rival's side!
    const ghostly = this.ghostTime > 0 && Math.sign(this.x) === this.ghostSide;
    this.spinGroup.visible = !ghostly || Math.sin(performance.now() * 0.032) > 0.45;
    this.rim.visible = this.rimmed && !ghostly;
  }
}

// Fly a copy of the ball (gravity, topspin, walls, net; players ignored) until it falls
// to height hitY. Returns that x, or null if it does not get there in time.
// readSpin: how much of the topspin is taken into account (weak bots misread spin).
const SIM_DT = 1 / 60;
export function predictX(ball, net, hitY, readSpin = 1) {
  const b = { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy };
  const r = ball.radius ?? B.radius;
  const g = CONFIG.physics.gravity * (ball.gravityScale ?? B.gravityScale) * (ball.envGrav ?? 1)
    + (ball.curve ?? 0) * readSpin;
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

function goldFallback() {
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(B.radius, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xffd23b, metalness: 0.85, roughness: 0.18 }),
  );
  return sphere;
}
