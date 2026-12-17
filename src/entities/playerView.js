import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { clamp } from '../core/physics.js';
import { SmashArm } from './smashArm.js';
import { StatusView } from './statusView.js';
import { createAuraRing } from './auras.js';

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
    this.sx = this.sy = 1;
    this.t = Math.random() * 10;
    this.smashT = -1;
    this.smashAir = false;
    this.digT = -1;
    this.diveDir = 0;
    this.celebT = -1;
    this.shockT = -1;
    this.sad = false;
  }

  dispose() {
    this.arm.dispose();
    this.scene.remove(this.root);
    this.ghosts.forEach((g) => this.scene.remove(g.mesh));
  }

  setModel(model, color, aura = 'none') {
    this.aura.setAura(aura);
    if (model === this.model && color === this.color) return;
    this.model = model;
    this.color = color;
    this.arm.setStyle(color);
    this.ghosts.forEach((g) => g.mesh.material.color.set(color));
    this.turn.clear();
    const m = model ? fitModel(model.clone()) : capsule(color);
    this.turn.add(m);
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
    if (e === 'jump' || e === 'airJump') [this.sx, this.sy] = A.jumpStretch;
    if (e === 'land') [this.sx, this.sy] = A.landSquash;
    if (e === 'bonk') [this.sx, this.sy] = A.bonkSquash;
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

  update(dt, alpha, ballX) {
    const p = this.p;
    this.t += dt;
    const k = Math.min(1, A.squashRecover * dt);
    this.sx += (1 - this.sx) * k;
    this.sy += (1 - this.sy) * k;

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
    const hop = p.onGround ? Math.abs(Math.sin(this.t * A.hopSpeed)) * A.hopHeight * run : 0;

    let lean = (-p.vx / P.moveSpeed) * A.moveLean;
    let twist = 0;
    let flipZ = 0;
    let extraY = 0;
    let [sx, sy] = [this.sx - breathe / 2, this.sy + breathe];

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

    if (this.sad) { sx *= 1.08; sy *= 0.84; }

    this.root.position.set(
      p.prevX + (p.x - p.prevX) * alpha,
      p.prevY + (p.y - p.prevY) * alpha + hop + extraY,
      0,
    );
    this.size += (p.size - this.size) * Math.min(1, 8 * dt);
    this.root.scale.setScalar(this.size);
    this.body.scale.set(sx, sy, sx);
    this.arm.setFire(!!p.effects.fire);
    this.arm.setBarriers(!!p.effects.shield || p.guards > 0, !!p.effects.wall);
    this.arm.update(dt);
    this.aura.update(dt);
    this.status.update(dt);
    this.body.rotation.z = lean;
    this.spin.rotation.z = flipZ;
    this.turn.rotation.y = -p.side * P.modelYaw + clamp((ballX - p.x) * P.lookAtBall, -0.4, 0.4) + twist;
  }
}

// Athletic volleyball spike over k = 0..1: coil back & open torso, whip forward, settle.
function smashPose(k, air) {
  const wind = air ? A.smashWindup * 1.25 : A.smashWindup;
  const strike = air ? A.smashStrike * 1.25 : A.smashStrike;
  if (k < 0.22) {
    const u = k / 0.22;
    return { lean: -wind * u, twist: -0.42 * u, sx: 1 + 0.16 * u, sy: 1 - 0.16 * u };
  }
  if (k < 0.46) {
    const u = (k - 0.22) / 0.24;
    return {
      lean: -wind + (wind + strike) * u,
      twist: -0.42 + 0.72 * u,
      sx: 1.16 - 0.3 * u,
      sy: 0.84 + 0.38 * u,
    };
  }
  const u = 1 - (k - 0.46) / 0.54;
  const e = u * u;
  return { lean: strike * e, twist: 0.3 * e, sx: 1 - 0.14 * e, sy: 1 + 0.22 * e };
}

function digPose(k, diveDir, side) {
  const pop = k < 0.35
    ? Math.sin((k / 0.35) * (Math.PI / 2))
    : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2));
  const lean = (diveDir ? -diveDir * 0.55 : side * 0.28) * pop;
  return { lean, sx: 1 + 0.2 * pop, sy: 1 - 0.24 * pop };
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
