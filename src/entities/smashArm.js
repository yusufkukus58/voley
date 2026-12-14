import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const A = CONFIG.anim;

// Arm angles (radians, 0 = straight up, + = back away from the net):
// wind up behind the head, then whip over the top and down toward the net.
const BACK_LOW = 2.4;
const BACK_HIGH = 0.25;
const FRONT_LOW = -2.0;
const HAND_PATH = 0.78;   // shoulder → hand center distance
const SEGMENTS = 24;

// A stretchy blob arm that pops out of the (unrigged) body for each smash and
// whips over the head with a white swoosh behind the hand. Built for the left
// player (net at +x) and mirrored for the right one.
export class SmashArm {
  constructor(parent, side) {
    this.root = new THREE.Group();
    this.root.scale.x = -side;              // mirror for the right-hand player
    this.root.position.set(0, 0.3, 0.12);   // relative to the body's mid-height, on its side
    parent.add(this.root);

    this.shoulder = new THREE.Group();
    this.shoulder.position.x = 0.66;
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.35 });
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.46, 6, 12), this.mat);
    upper.position.y = 0.37;
    upper.castShadow = true;
    this.shoulder.add(upper, glove());

    // Swoosh: ring segment along the hand's path, revealed as the hand passes.
    this.swooshMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    });
    const startTheta = BACK_HIGH + Math.PI / 2;
    const geo = new THREE.RingGeometry(HAND_PATH - 0.24, HAND_PATH + 0.22, SEGMENTS, 1, startTheta, FRONT_LOW - BACK_HIGH);
    this.swoosh = new THREE.Mesh(geo, this.swooshMat);
    this.swoosh.position.copy(this.shoulder.position);
    this.swoosh.renderOrder = 2;

    this.root.add(this.shoulder, this.swoosh);
    this.t = -1;
    this.hide();
  }

  // Match the arm to the model: its texture's most common color (the body),
  // or the team color if the model has no texture.
  setColor(color, model) {
    this.mat.color.set(model ? bodyColor(model) ?? color : color);
  }

  start() {
    this.t = 0;
  }

  hide() {
    this.shoulder.visible = this.swoosh.visible = false;
  }

  update(dt) {
    if (this.t < 0) return;
    const k = this.t / A.smashTime;
    this.t += dt;
    if (k >= 1) { this.t = -1; this.hide(); return; }

    let angle, reach, sweep = 0;
    if (k < 0.2) {                 // wind-up: pop out behind the head
      const u = k / 0.2;
      angle = BACK_LOW + (BACK_HIGH - BACK_LOW) * u;
      reach = 0.3 + 0.7 * u;
    } else if (k < 0.45) {         // strike: whip over the top toward the net
      const u = (k - 0.2) / 0.25;
      sweep = u * u * (3 - 2 * u);
      angle = BACK_HIGH + (FRONT_LOW - BACK_HIGH) * sweep;
      reach = 1.1;
    } else {                       // follow-through, then tuck back in
      const u = (k - 0.45) / 0.55;
      angle = FRONT_LOW;
      reach = 1.1 - 0.8 * u;
      sweep = 1;
    }
    this.shoulder.visible = true;
    this.shoulder.rotation.z = angle;
    this.shoulder.scale.set(1, reach, 1);

    // Swoosh trails the hand during the strike, then fades.
    const fade = k < 0.45 ? 0.85 : 0.85 * Math.max(0, 1 - (k - 0.45) / 0.25);
    this.swoosh.visible = sweep > 0 && fade > 0;
    this.swoosh.geometry.setDrawRange(0, Math.ceil(SEGMENTS * sweep) * 6);
    this.swooshMat.opacity = fade;
  }
}

// White cartoon glove (fist + thumb + cuff) at the end of the arm: reads as a hand at a glance.
function glove() {
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const g = new THREE.Group();
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), white);
  fist.scale.set(1, 0.9, 0.85);
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), white);
  thumb.position.set(0.2, -0.04, 0.1);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.06, 8, 16), white);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = -0.22;
  for (const m of [fist, thumb, cuff]) { m.castShadow = true; g.add(m); }
  g.position.y = HAND_PATH;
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
