import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { clamp } from '../core/physics.js';
import { SmashArm } from './smashArm.js';
import { StatusView } from './statusView.js';
import { createAuraRing } from './auras.js';
import { createCrown } from './crown.js';
import { liveFace } from './liveFace.js';
import { dancePose } from './dances.js';
import { entrancePose } from './entrances.js';

const P = CONFIG.player;
const A = CONFIG.anim;

// Visuals for one Player: crisp 3D blob with expressive squash/stretch, athletic spike whip,
// sleek energy slash & bump waves, reflex dive afterimages, victory flips, and shock reactions.
export class PlayerView {
  constructor(scene, player) {
    this.scene = scene;
    this.p = player;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.spin = new THREE.Group();
    this.turn = new THREE.Group();
    this.spin.position.y = P.height / 2;
    this.turn.position.y = -P.height / 2;
    this.root.add(this.body);
    this.body.add(this.spin);
    this.spin.add(this.turn);
    scene.add(this.root);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), contactShadow());
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.016;
    scene.add(this.shadow);

    this.arm = new SmashArm(this.spin, player.side, scene);
    this.status = new StatusView(this.root, player);
    this.aura = createAuraRing(P.radius * 1.05);
    this.root.add(this.aura.group);

    // Lightweight translucent afterimage spheres for Dash / Reflex Dive / Turbo trails
    this.ghosts = Array.from({ length: 5 }, () => {
      const g = new THREE.Mesh(
        new THREE.CapsuleGeometry(P.radius * 0.68, P.height * 0.25, 6, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
      );
      g.visible = false;
      scene.add(g);
      return { mesh: g, life: 0 };
    });
    this.nextGhost = 0;
    this.ghostCd = 0;

    this.size = 1;
    this.sq = 0;      // body spring: height above (+) or below (-) normal
    this.sqV = 0;
    this.fallV = 0;   // landing speed
    this.lastVx = 0;
    this.accel = 0;   // smoothed horizontal acceleration
    this.ready = 0;   // knees bent for the ball coming down (0..1)
    this.foot = 0;
    this.puff = null; // 'step' | 'skid': sand to kick up (feedback.js)
    this.skidCd = 0;
    this.spinT = -1;
    this.blinkT = 1 + Math.random() * 3;
    this.look = { x: 0, y: 0, yaw: 0, nod: 0 };
    this.face = null;
    this.t = Math.random() * 10;
    this.smashT = -1;
    this.smashAir = false;
    this.digT = -1;
    this.diveDir = 0;
    this.celebT = -1;
    this.shockT = -1;
    this.sad = false;
    this.stage = null; // on the podium: { floor, dance, t }; faces the camera (ceremony.js)
  }

  dispose() {
    this.face?.dispose();
    this.arm.dispose();
    this.scene.remove(this.root);
    this.scene.remove(this.shadow);
    this.shadow.material.dispose();
    this.ghosts.forEach((g) => this.scene.remove(g.mesh));
  }

  setModel(model, color, aura = 'none') {
    this.auraId = aura;
    this.aura.setAura(aura);
    if (model === this.model && color === this.color) return;
    this.model = model;
    this.color = color;
    this.arm.setStyle(color);
    this.ghosts.forEach((g) => g.mesh.material.color.set(color));
    this.turn.clear();
    this.face?.dispose();
    const copy = model?.clone();
    this.face = copy ? liveFace(copy) : null;
    const m = copy ? fitModel(copy) : capsule(color);
    this.turn.add(m);
    this.tentacles = ['tentacle-1','tentacle1'].map(name => m.getObjectByName(name)).filter(Boolean);
  }

  // Shown off with mastery: a crown over the head, gold sparks behind the feet (feedback.js).
  setLook({ crown = false, trail = false } = {}) {
    this.goldTrail = trail;
    if (crown && !this.crown) {
      this.crown = createCrown();
      this.spin.add(this.crown);
    }
    if (this.crown) this.crown.visible = crown;
  }

  spawnTrail(x, y) {
    const g = this.ghosts[this.nextGhost];
    this.nextGhost = (this.nextGhost + 1) % this.ghosts.length;
    g.life = 0.24;
    g.mesh.position.set(x, y + P.height * 0.45 * this.size, -0.08);
    g.mesh.scale.setScalar(this.size);
    g.mesh.material.opacity = 0.48;
    g.mesh.visible = true;
  }

  celebrate() {
    this.celebT = 0;
  }

  shock() {
    this.shockT = 0;
  }

  onEvent(e) {
    if (e === 'jump' || e === 'airJump') { this.sq = A.jumpCrouch; this.sqV = A.jumpPush; }
    if (e === 'land') { this.sqV = -Math.max(4.5, Math.min(11, this.fallV * A.landPush)); this.fallV = 0; }
    if (e === 'bonk') this.sqV += A.bonkPush;
    if (e === 'perfect') this.spinT = 0;
    if (e === 'smash' || e === 'perfect' || e === 'whiff' || e === 'block') {
      this.smashT = 0;
      this.smashAir = !this.p.onGround;
      this.arm.start(e === 'perfect');
    }
    if (e === 'dig' || e === 'clutch' || e === 'digWhiff' || e === 'dive' || e === 'tip' || e === 'set') {
      this.digT = 0;
      this.diveDir = Math.sign(this.p.vx);
      this.arm.startDig();
      if (e === 'dive' || e === 'clutch') this.spawnTrail(this.p.x, this.p.y);
    }
  }

  enter(id, delay, doubles, fx) {
    this.entry = id ? { id, t: -delay, doubles, fx, landed: false } : null;
    this.shockT = this.celebT = this.spinT = this.digT = this.smashT = -1;
    this.brace = this.ready = 0;
  }

  update(dt, alpha, ball) {
    const p = this.p;
    const { stage } = this;
    if (stage) ball = { x: p.x, y: p.y + P.height * 0.66, vy: 0 }; // look straight ahead
    this.t += dt;
    for (let left = dt; left > 0; left -= 1 / 120) { // small steps keep the spring steady
      const h = Math.min(left, 1 / 120);
      this.sqV += (-A.springK * this.sq - A.springC * this.sqV) * h;
      this.sq = clamp(this.sq + this.sqV * h, -0.36, 0.34);
    }
    if (!p.onGround) this.fallV = Math.max(0, -p.vy);
    if (dt > 0) {
      const a = clamp((p.vx - this.lastVx) / dt, -70, 70);
      this.accel += (a - this.accel) * Math.min(1, 14 * dt);
      this.lastVx = p.vx;
    }

    // Fade ghost afterimages
    for (const g of this.ghosts) {
      if (g.life <= 0) continue;
      g.life -= dt;
      if (g.life <= 0) g.mesh.visible = false;
      else g.mesh.material.opacity = (g.life / 0.24) * 0.45;
    }

    // Spawn ghost trail when diving or moving at turbo speed
    this.ghostCd -= dt;
    if (this.ghostCd <= 0 && (this.digT >= 0 && this.diveDir !== 0 || (p.effects.speed?.value > 1.2 && Math.abs(p.vx) > 7))) {
      this.spawnTrail(p.x, p.y);
      this.ghostCd = 0.055;
    }

    const run = Math.min(1, Math.abs(p.vx) / P.moveSpeed);
    const breathe = p.onGround ? A.breathe * Math.sin(this.t * A.breatheSpeed) * (1 - run) : 0;
    const stride = p.onGround ? Math.sin(this.t * A.hopSpeed) * run : 0;
    const hop = Math.abs(stride) * A.hopHeight;

    // Sand: a puff at every step while running, a bigger one while braking hard.
    const foot = Math.floor((this.t * A.hopSpeed) / Math.PI);
    if (foot !== this.foot && p.onGround && run > 0.55) this.puff ??= 'step';
    this.foot = foot;
    this.skidCd -= dt;
    const skid = p.onGround && Math.abs(p.vx) > A.skidSpeed && this.accel * p.vx < 0 && Math.abs(this.accel) > 22;
    if (skid && this.skidCd <= 0) { this.puff = 'skid'; this.skidCd = 0.07; }

    // The ball is dropping toward this hero: knees bend, ready to go.
    const near = p.onGround && ball.vy < 0 && Math.abs(ball.x - p.x) < 2.4 && Math.sign(ball.x) === p.side && ball.y < 5.5;
    this.ready += ((near ? 1 : 0) - this.ready) * Math.min(1, 9 * dt);
    // Brace for a fast incoming spike, then relax immediately after the save.
    const brace = near && ball.hot > 0 && ball.vx * p.side > 5 && ball.shot?.by?.side === -p.side;
    this.brace ??= 0;
    this.brace += ((brace ? 1 : 0) - this.brace) * Math.min(1, dt * 18);

    let lean = (-p.vx / P.moveSpeed) * A.moveLean - (p.onGround ? this.accel * A.accelLean : 0) + stride * A.waddle;
    let twist = (p.vx / P.moveSpeed) * 0.22 + stride * 0.1;
    let reach = 0;
    let flipZ = 0;
    let extraY = 0;
    lean -= p.side * this.brace * 0.14;
    let sy = 1 + this.sq + breathe - this.ready * A.readyCrouch - this.brace * 0.055
      + (p.onGround ? 0 : Math.min(0.13, Math.abs(p.vy) * A.airStretch));
    let sx = 1 / Math.sqrt(sy); // what is lost in height goes sideways

    if (this.smashT >= 0) {
      const s = smashPose(this.smashT / A.smashTime, this.smashAir);
      lean += p.side * s.lean;
      twist += -p.side * s.twist;
      sx *= s.sx;
      sy *= s.sy;
      this.smashT += dt;
      if (this.smashT >= A.smashTime) this.smashT = -1;
    }
    if (this.digT >= 0) {
      const d = digPose(this.digT / A.digTime, this.diveDir, p.side);
      lean += d.lean;
      reach = d.reach;
      sx *= d.sx;
      sy *= d.sy;
      this.digT += dt;
      if (this.digT >= A.digTime) this.digT = -1;
    }
    if (this.celebT >= 0) {
      const c = this.celebT / 0.65;
      this.celebT += dt;
      if (c >= 1) this.celebT = -1;
      else {
        extraY += Math.sin(c * Math.PI) * 0.95;
        flipZ = -p.side * c * Math.PI * 2;
      }
    }
    if (this.shockT >= 0) {
      const s = this.shockT / 0.45;
      this.shockT += dt;
      if (s >= 1) this.shockT = -1;
      else {
        lean += Math.sin(s * Math.PI * 6) * 0.16 * (1 - s);
        sx *= 1 + 0.14 * (1 - s);
        sy *= 1 - 0.14 * (1 - s);
      }
    }

    if (this.spinT >= 0) {
      const s = this.spinT / A.pirouette;
      this.spinT += dt;
      if (s >= 1) this.spinT = -1;
      else twist += -p.side * Math.PI * 2 * (1 - (1 - s) ** 3);
    }

    if (this.entry && !stage) {
      const entry = this.entry;
      entry.t += dt;
      const pose = entrancePose(entry.id, entry.t, p.side, entry.doubles);
      if (!pose) this.entry = null;
      else {
        reach += pose.x;
        extraY += pose.y;
        twist += pose.turn;
        flipZ += pose.flip;
        lean += pose.lean;
        sx /= Math.sqrt(pose.stretch);
        sy *= pose.stretch;
        if (pose.landed && !entry.landed) {
          entry.landed = true;
          entry.fx.arrival(p.x, p.side, pose.color, pose.style);
        }
      }
    }
    if (this.sad) { sx *= 1.08; sy *= 0.84; }
    if (stage?.dance) {
      const d = dancePose(stage.dance, stage.t);
      reach += d.x;
      extraY += d.y;
      lean += d.lean;
      flipZ += d.flip;
      twist += d.twist;
      sy *= d.sy;
      sx /= Math.sqrt(d.sy);
    }

    this.root.position.set(
      p.prevX + (p.x - p.prevX) * alpha + reach,
      p.prevY + (p.y - p.prevY) * alpha + hop + extraY,
      0,
    );
    this.size += (p.size - this.size) * Math.min(1, 8 * dt);
    this.root.scale.setScalar(this.size * P.drawScale);
    this.body.scale.set(sx, sy, sx);
    // Dark spot under the feet: smaller and fainter the higher the jump.
    const floor = stage?.floor ?? 0;
    const high = Math.max(0, this.root.position.y - floor);
    this.shadow.position.y = floor + 0.016;
    this.shadow.position.x = this.root.position.x;
    this.shadow.scale.set(1, 0.62, 1).multiplyScalar(2.5 * this.size * sx * Math.max(0.5, 1 - high * 0.12));
    this.shadow.material.opacity = 0.5 * Math.max(0.3, 1 - high * 0.2);
    this.arm.setFire(!!p.effects.fire);
    this.arm.setBarriers(!!p.effects.shield || p.guards > 0, !!p.effects.wall);
    this.arm.update(dt);
    this.aura.update(dt);
    this.status.update(dt);
    this.body.rotation.z = lean;
    this.spin.rotation.z = flipZ;
    const yaw = stage ? -p.side * 0.12
      : clamp(-p.side * P.modelYaw + clamp((ball.x - p.x) * P.lookAtBall, -0.4, 0.4), -A.maxYaw, A.maxYaw);
    this.turn.rotation.y = yaw + twist;
    this.tentacles?.forEach((arm,i) => {
      arm.rotation.z = (i ? 1 : -1) * (.16 * Math.sin(this.t * 4 + i) + (p.onGround ? 0 : .38));
    });
    if (this.crown?.visible) {
      this.crown.position.y = P.height / 2 + 0.1 + 0.035 * Math.sin(this.t * 2.6);
      this.crown.rotation.y = this.t * 0.9;
    }
    this.updateFace(dt, ball, yaw);
  }

  // Head, pupils and eyelids: they follow the ball wherever it is.
  updateFace(dt, ball, yaw) {
    if (!this.face) return;
    const p = this.p;
    const l = this.look;
    const dx = ball.x - p.x;
    const dy = ball.y - (p.y + P.height * 0.62 * this.size);
    const d = Math.hypot(dx, dy, 0.8);
    const k = Math.min(1, 13 * dt);
    const disappointed = this.shockT >= 0 ? Math.sin(Math.PI * Math.min(1, this.shockT / 0.45)) : 0;
    const away = this.sad ? 0 : 1 - disappointed;
    // Seen from the face: how far left / right and up / down the ball is.
    const turn = clamp(yaw + (dx / d) * A.headYaw * away, -A.maxYaw, A.maxYaw) - yaw;
    l.yaw += (turn - l.yaw) * k;
    l.nod += ((dy / d) * A.headNod * away - (this.sad ? 0.25 : 0) - l.nod) * k;
    const local = clamp((dx / d) * 1.25 * Math.cos(yaw + l.yaw), -1, 1);
    l.x += (local * away - l.x) * k;
    l.y += ((this.sad ? -0.9 : dy / d * away - disappointed * 0.8) - l.y) * k;
    this.face.head.set(l.yaw, l.nod);
    this.face.look.set(l.x, l.y).multiplyScalar(A.lookShift);

    // Blink now and then; squint while swinging, droop when sad.
    this.blinkT -= dt;
    if (this.blinkT < -0.15) this.blinkT = 1.6 + Math.random() * 3.4;
    const blink = this.blinkT < 0 ? Math.sin((-this.blinkT / 0.15) * Math.PI) : 0;
    const mood = this.sad ? 0.42 : this.smashT >= 0 ? 0.2 : this.p.frozen ? 0.35 : 0;
    const grin = this.celebT >= 0 ? Math.sin(Math.min(1, this.celebT / 0.65) * Math.PI) : 0;
    this.face.lid.value = Math.max(blink, mood, this.brace * 0.25, disappointed * 0.55, grin);
  }
}

let shadowTex = null;
function contactShadow() {
  if (!shadowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,1)');
    r.addColorStop(0.55, 'rgba(0,0,0,.6)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(c);
  }
  return new THREE.MeshBasicMaterial({ map: shadowTex, color: 0x2b1c10, transparent: true, depthWrite: false });
}

// Athletic volleyball spike over k = 0..1: coil back & open torso, whip forward, settle.
function smashPose(k, air) {
  const wind = air ? A.smashWindup * 1.25 : A.smashWindup;
  const strike = air ? A.smashStrike * 1.25 : A.smashStrike;
  if (k < 0.22) {
    const u = k / 0.22;
    return { lean: -wind * u, twist: A.smashTwist[0] * u, sx: 1 + 0.16 * u, sy: 1 - 0.16 * u };
  }
  if (k < 0.46) {
    const u = (k - 0.22) / 0.24;
    return {
      lean: -wind + (wind + strike) * u,
      twist: A.smashTwist[0] + (A.smashTwist[1] - A.smashTwist[0]) * u,
      sx: 1.16 - 0.3 * u,
      sy: 0.84 + 0.38 * u,
    };
  }
  const u = 1 - (k - 0.46) / 0.54;
  const e = u * u;
  return { lean: strike * e, twist: A.smashTwist[1] * e, sx: 1 - 0.14 * e, sy: 1 + 0.22 * e };
}

function digPose(k, diveDir, side) {
  const pop = k < 0.35
    ? Math.sin((k / 0.35) * (Math.PI / 2))
    : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2));
  const lean = (diveDir ? -diveDir * 0.62 : side * 0.36) * pop;
  return { lean, reach: (diveDir || -side) * A.digLunge * pop, sx: 1 + 0.16 * pop, sy: 1 - 0.24 * pop };
}

function fitModel(model) {
  const box = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(P.height / (box.max.y - box.min.y));
  model.position.y = -box.min.y * model.scale.y;
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return model;
}

function capsule(color) {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(P.radius, P.height - P.radius * 2, 8, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.5 }),
  );
  mesh.position.y = P.height / 2;
  mesh.castShadow = true;
  return mesh;
}
