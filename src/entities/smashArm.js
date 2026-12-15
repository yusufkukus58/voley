import * as THREE from 'three';
import { CONFIG } from '../config/config.js';
import { skinStyle } from './skins.js';

const A = CONFIG.anim;

// Arm angles (radians, 0 = straight up, + = back away from the net):
// wind up behind the head, then whip over the top and down toward the net.
const BACK_LOW = 2.3;
const BACK_HIGH = 0.28;
const FRONT_LOW = -1.95;
const HAND_PATH = 0.84;   // shoulder -> hand center distance when extended
const SEGMENTS = 24;

// Articulated 2-segment spiking arm + joined 2-arm manşet platform.
// Built for the left player (net at +X) and mirrored for the right player.
export class SmashArm {
  constructor(parent, side) {
    this.root = new THREE.Group();
    this.root.scale.x = -side;              // mirror for the right-hand player
    this.root.position.set(0, 0.3, 0.12);   // relative to body mid-height
    parent.add(this.root);

    this.shoulder = new THREE.Group();
    this.shoulder.position.x = 0.5;
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.35 });
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.28, 6, 12), this.mat);
    upper.position.y = 0.21;
    upper.castShadow = true;

    this.elbow = new THREE.Group();
    this.elbow.position.y = 0.42;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.28, 6, 12), this.mat);
    forearm.position.y = 0.20;
    forearm.castShadow = true;
    const hand = glove();
    hand.position.y = 0.42;
    this.elbow.add(forearm, hand);
    this.shoulder.add(upper, this.elbow);

    // Sleek swoosh ring along the hand's arc, tinted fiery orange when FIRE is active.
    this.swooshMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    });
    const startTheta = BACK_HIGH + Math.PI / 2;
    const geo = new THREE.RingGeometry(HAND_PATH - 0.16, HAND_PATH + 0.14, SEGMENTS, 1, startTheta, FRONT_LOW - BACK_HIGH);
    this.swoosh = new THREE.Mesh(geo, this.swooshMat);
    this.swoosh.position.copy(this.shoulder.position);
    this.swoosh.renderOrder = 2;

    this.digArms = buildDigArms(this.mat);
    this.root.add(this.shoulder, this.swoosh, this.digArms);
    this.t = -1;
    this.digT = -1;
    this.skin = 'none';
    this.skinT = 0;
    this.hide();
  }

  // Match the arm to the character's equipped skin, or the model's body color.
  setStyle(color, model, skin = 'none') {
    this.skin = skin;
    this.skinT = 0;
    const style = skinStyle(skin);
    Object.assign(this.mat, {
      metalness: 0,
      roughness: 0.35,
      emissiveIntensity: 1,
      emissiveMap: null,
      transparent: false,
      opacity: 1,
    });
    this.mat.emissive.set(0x000000);
    if (style) {
      const { color: c, emissive, ...rest } = style;
      this.mat.color.set(c);
      if (emissive !== undefined) this.mat.emissive.set(emissive);
      Object.assign(this.mat, rest);
    } else {
      this.mat.color.set(model ? bodyColor(model) ?? color : color);
    }
    this.mat.needsUpdate = true;
  }

  setFire(on) {
    this.swooshMat.color.set(on ? 0xff9630 : 0xffffff);
  }

  start() {
    this.t = 0;
  }

  startDig() {
    this.digT = 0;
  }

  hide() {
    this.shoulder.visible = this.swoosh.visible = this.digArms.visible = false;
  }

  update(dt) {
    this.skinT += dt;
    if (this.skin === 'rainbow') this.mat.color.setHSL((this.skinT * 0.22) % 1, 0.78, 0.60);
    if (this.skin === 'lava') this.mat.emissiveIntensity = 0.28 + 0.20 * Math.sin(this.skinT * 4);

    if (this.t >= 0) {
      const k = this.t / A.smashTime;
      this.t += dt;
      if (k >= 1) {
        this.t = -1;
        this.shoulder.visible = this.swoosh.visible = false;
      } else {
        let angle, elbowAngle, reach, sweep = 0;
        if (k < 0.24) {               // wind-up: cock elbow behind head
          const u = k / 0.24;
          angle = BACK_LOW + (BACK_HIGH - BACK_LOW) * u;
          elbowAngle = 0.95 * u;
          reach = 0.35 + 0.65 * u;
        } else if (k < 0.48) {        // whip strike: snap elbow straight into ball
          const u = (k - 0.24) / 0.24;
          sweep = u * u * (3 - 2 * u);
          angle = BACK_HIGH + (FRONT_LOW - BACK_HIGH) * sweep;
          elbowAngle = 0.95 - 1.2 * sweep;
          reach = 1.08;
        } else {                      // follow-through & tuck
          const u = (k - 0.48) / 0.52;
          angle = FRONT_LOW;
          elbowAngle = -0.25 * (1 - u);
          reach = 1.08 - 0.78 * u;
          sweep = 1;
        }
        this.shoulder.visible = true;
        this.shoulder.rotation.z = angle;
        this.shoulder.scale.set(1, reach, 1);
        this.elbow.rotation.z = elbowAngle;

        const fade = k < 0.48 ? 0.65 : 0.65 * Math.max(0, 1 - (k - 0.48) / 0.24);
        this.swoosh.visible = sweep > 0 && fade > 0;
        this.swoosh.geometry.setDrawRange(0, Math.ceil(SEGMENTS * sweep) * 6);
        this.swooshMat.opacity = fade;
      }
    }

    if (this.digT >= 0) {
      const k = this.digT / A.digTime;
      this.digT += dt;
      if (k >= 1) {
        this.digT = -1;
        this.digArms.visible = false;
      } else {
        const pop = k < 0.35
          ? Math.sin((k / 0.35) * (Math.PI / 2))
          : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2));
        this.digArms.visible = true;
        this.digArms.rotation.z = -0.35 + pop * 0.68;
        this.digArms.scale.setScalar(0.5 + 0.55 * pop);
      }
    }
  }
}

// Joined two-arm forearm-pass (manşet) platform reaching forward (+X).
function buildDigArms(mat) {
  const g = new THREE.Group();
  g.position.set(0.32, -0.25, 0.05);
  const up = new THREE.Vector3(0, 1, 0);
  for (const zSign of [-1, 1]) {
    const start = new THREE.Vector3(0, 0, zSign * 0.24);
    const end = new THREE.Vector3(0.62, 0.14, zSign * 0.05);
    const dir = end.clone().sub(start);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, Math.max(0.1, dir.length() - 0.14), 6, 10), mat);
    arm.position.copy(start).addScaledVector(dir, 0.5);
    arm.quaternion.setFromUnitVectors(up, dir.normalize());
    arm.castShadow = true;
    g.add(arm);
  }
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const clasped = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), white);
  clasped.scale.set(1.1, 0.85, 1.15);
  clasped.position.set(0.66, 0.16, 0);
  clasped.castShadow = true;
  g.add(clasped);
  return g;
}

// White cartoon glove (fist + thumb + cuff) at the end of the arm.
function glove() {
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const g = new THREE.Group();
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), white);
  fist.scale.set(1, 0.9, 0.85);
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), white);
  thumb.position.set(0.18, -0.04, 0.09);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.055, 8, 16), white);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = -0.2;
  for (const m of [fist, thumb, cuff]) { m.castShadow = true; g.add(m); }
  return g;
}

// Most common color in the model's texture (sampled small, bucketed), in linear space.
const cache = new WeakMap();
function bodyColor(model) {
  let map = null;
  model.traverse((o) => { if (!map && o.isMesh && o.material?.map?.image) map = o.material.map; });
  if (!map) return null;
  if (cache.has(map)) return cache.get(map);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(map.image, 0, 0, 64, 64);
  const d = g.getImageData(0, 0, 64, 64).data;
  const buckets = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    const key = (d[i] >> 5) * 64 + (d[i + 1] >> 5) * 8 + (d[i + 2] >> 5);
    const b = buckets.get(key) ?? [0, 0, 0, 0];
    b[0] += d[i]; b[1] += d[i + 1]; b[2] += d[i + 2]; b[3]++;
    buckets.set(key, b);
  }
  const best = [...buckets.values()].sort((a, b) => b[3] - a[3])[0];
  const col = best ? new THREE.Color().setRGB(best[0] / best[3] / 255, best[1] / best[3] / 255, best[2] / best[3] / 255, THREE.SRGBColorSpace) : null;
  cache.set(map, col);
  return col;
}
