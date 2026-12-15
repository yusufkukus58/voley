import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { clamp } from '../core/physics.js';
import { SmashArm } from './smashArm.js';
import { StatusView } from './statusView.js';
import { applySkin } from './skins.js';
import { wearCostume } from './costumes.js';

const P = CONFIG.player;
const A = CONFIG.anim;

// Visuals for one Player: unrigged model animated with scale, lean, flip and yaw only.
//   root (feet) → body (squash/stretch + lean, pivot at feet)
//     → spin (air-smash flip, pivot at mid-height) → turn (yaw) → model
export class PlayerView {
  constructor(scene, player) {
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
    this.arm = new SmashArm(this.spin, player.side);
    this.status = new StatusView(this.root, player);

    this.size = 1;                    // shown size, eased toward the player's (power-ups)
    this.sx = this.sy = 1;            // squash/stretch, eased back to 1
    this.t = Math.random() * 10;      // animation clock (offset so players differ)
    this.smashT = -1;                 // seconds into the smash swing, -1 = idle
    this.smashAir = false;
    this.digT = -1;                   // seconds into the manşet/dive pass, -1 = idle
    this.diveDir = 0;
    this.sad = false;                 // lost the match: slumped pose
  }

  // Swap the character (model may be null → colored capsule). Uses a clone,
  // so the same loaded model can be shown again later.
  // skin: id from SKINS ('none' = original look). costume: id from COSTUMES.
  setModel(model, color, skin = 'none', costume = 'none') {
    if (model === this.model && skin === this.skin && costume === this.costume) return;
    this.model = model;
    this.skin = skin;
    this.costume = costume;
    this.color = color;
    this.arm.setStyle(color, model, skin);
    this.turn.traverse((o) => {
      if (o.isMesh && o.material && o.material !== o.userData?.baseMaterial) o.material.dispose?.();
    });
    this.turn.clear();
    const m = model ? fitModel(model.clone()) : capsule(color);
    this.skinUpdate = applySkin(m, skin);
    if (model) wearCostume(m, costume);
    this.turn.add(m);
  }

  // React to a physics event (see Player).
  onEvent(e) {
    if (e === 'jump') [this.sx, this.sy] = A.jumpStretch;
    if (e === 'land') [this.sx, this.sy] = A.landSquash;
    if (e === 'bonk') [this.sx, this.sy] = A.bonkSquash;
    if (e === 'smash' || e === 'whiff') { this.smashT = 0; this.smashAir = !this.p.onGround; this.arm.start(); }
    if (e === 'dig' || e === 'digWhiff' || e === 'dive') {
      this.digT = 0;
      this.diveDir = Math.sign(this.p.vx);
      this.arm.startDig();
    }
  }

  update(dt, alpha, ballX) {
    const p = this.p;
    this.t += dt;
    const k = Math.min(1, A.squashRecover * dt);
    this.sx += (1 - this.sx) * k;
    this.sy += (1 - this.sy) * k;

    // Idle breathing fades out as the player speeds up; running adds little hops.
    const run = Math.min(1, Math.abs(p.vx) / P.moveSpeed);
    const breathe = p.onGround ? A.breathe * Math.sin(this.t * A.breatheSpeed) * (1 - run) : 0;
    const hop = p.onGround ? Math.abs(Math.sin(this.t * A.hopSpeed)) * A.hopHeight * run : 0;

    let lean = (-p.vx / P.moveSpeed) * A.moveLean;
    let twist = 0;
    let [sx, sy] = [this.sx - breathe / 2, this.sy + breathe];
    if (this.smashT >= 0) {
      const s = smashPose(this.smashT / A.smashTime, this.smashAir);
      lean += p.side * s.lean;        // positive s.lean = toward the net
      twist += -p.side * s.twist;
      sx *= s.sx;
      sy *= s.sy;
      this.smashT += dt;
      if (this.smashT >= A.smashTime) this.smashT = -1;
    }
    if (this.digT >= 0) {
      const d = digPose(this.digT / A.digTime, this.diveDir, p.side);
      lean += d.lean;
      sx *= d.sx;
      sy *= d.sy;
      this.digT += dt;
      if (this.digT >= A.digTime) this.digT = -1;
    }

    if (this.sad) { sx *= 1.08; sy *= 0.84; }

    this.root.position.set(
      p.prevX + (p.x - p.prevX) * alpha,
      p.prevY + (p.y - p.prevY) * alpha + hop,
      0,
    );
    this.size += (p.size - this.size) * Math.min(1, 8 * dt);
    this.root.scale.setScalar(this.size);
    this.body.scale.set(sx, sy, sx);
    this.arm.setFire(!!p.effects.fire);
    this.arm.update(dt);
    this.skinUpdate?.(dt);
    this.status.update(dt);
    this.body.rotation.z = lean;
    this.spin.rotation.z = 0;
    // Face the net in 3/4 view, turning toward the ball + spike shoulder twist.
    this.turn.rotation.y = -p.side * P.modelYaw + clamp((ballX - p.x) * P.lookAtBall, -0.4, 0.4) + twist;
  }
}

// Athletic volleyball spike over k = 0..1: coil back & open torso, whip forward, settle.
function smashPose(k, air) {
  const wind = air ? A.smashWindup * 1.15 : A.smashWindup;
  const strike = air ? A.smashStrike * 1.15 : A.smashStrike;
  if (k < 0.24) {
    const u = k / 0.24;
    return { lean: -wind * u, twist: -0.38 * u, sx: 1 + 0.14 * u, sy: 1 - 0.14 * u };
  }
  if (k < 0.48) {
    const u = (k - 0.24) / 0.24;
    return {
      lean: -wind + (wind + strike) * u,
      twist: -0.38 + 0.63 * u,
      sx: 1.14 - 0.26 * u,
      sy: 0.86 + 0.34 * u,
    };
  }
  const u = 1 - (k - 0.48) / 0.52;
  const e = u * u;
  return { lean: strike * e, twist: 0.25 * e, sx: 1 - 0.12 * e, sy: 1 + 0.2 * e };
}

// Low forearm-bump crouch (or horizontal dive lunge when diving sideways).
function digPose(k, diveDir, side) {
  const pop = k < 0.35
    ? Math.sin((k / 0.35) * (Math.PI / 2))
    : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2));
  const lean = (diveDir ? -diveDir * 0.42 : side * 0.24) * pop;
  return { lean, sx: 1 + 0.18 * pop, sy: 1 - 0.22 * pop };
}

// GLB model: scaled to player height, feet on y = 0.
function fitModel(model) {
  const box = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(P.height / (box.max.y - box.min.y));
  model.position.y = -box.min.y * model.scale.y;
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return model;
}

// Placeholder if the GLB is missing.
function capsule(color) {
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(P.radius, P.height - P.radius * 2, 8, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.5 }),
  );
  mesh.position.y = P.height / 2;
  mesh.castShadow = true;
  return mesh;
}
