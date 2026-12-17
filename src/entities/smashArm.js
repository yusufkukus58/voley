import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const A = CONFIG.anim;
const SEGMENTS = 28;
const ARC_START = Math.PI * 0.62;
const ARC_SPAN = -Math.PI * 1.18;

// Stylish anime/arcade energy action VFX (no grafted cartoon arms!):
//  - Tapered crescent energy slash on Smash / Perfect Smash
//  - Rising curved energy bump wave on Manşet / Dig
//  - Glowing Royal Shield floor aura (King) & Iron Wall net barrier (Knight)
export class SmashArm {
  constructor(parent, side, scene) {
    this.side = side;
    this.root = new THREE.Group();
    this.root.scale.x = -side;
    this.root.position.set(0.18, 0.28, 0.18);
    parent.add(this.root);

    // Outer colored energy slash + bright inner white core
    this.outerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    this.outerArc = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 1.16, SEGMENTS, 1, ARC_START, ARC_SPAN),
      this.outerMat,
    );
    this.coreArc = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1.02, SEGMENTS, 1, ARC_START, ARC_SPAN),
      this.coreMat,
    );
    this.outerArc.renderOrder = 3;
    this.coreArc.renderOrder = 4;

    // Upward curved manşet / bump wave shield
    this.digMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    this.digWave = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 20, 1, Math.PI * 0.15, Math.PI * 0.7),
      this.digMat,
    );
    this.digWave.position.set(0.35, -0.05, 0.05);
    this.digWave.renderOrder = 3;

    this.root.add(this.outerArc, this.coreArc, this.digWave);

    // World-space Super barrier visuals (King's Royal Shield & Knight's Iron Wall)
    this.worldFx = new THREE.Group();
    if (scene) scene.add(this.worldFx);

    this.shieldMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(CONFIG.court.halfWidth - 0.6, CONFIG.court.depth * 0.9),
      new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.shieldMesh.rotation.x = -Math.PI / 2;
    this.shieldMesh.position.set(side * (CONFIG.court.halfWidth / 2), 0.04, 0);
    this.shieldMesh.visible = false;

    this.wallMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, CONFIG.court.netHeight + 2.0, CONFIG.court.depth * 0.85),
      new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.36, depthWrite: false }),
    );
    this.wallMesh.position.set(side * 0.45, (CONFIG.court.netHeight + 2.0) / 2, 0);
    this.wallMesh.visible = false;

    this.worldFx.add(this.shieldMesh, this.wallMesh);

    this.baseColor = 0xffffff;
    this.sparkColor = CONFIG.colors.spark;
    this.t = -1;
    this.perfect = false;
    this.digT = -1;
    this.clock = 0;
    this.hide();
  }

  setStyle(color) {
    this.baseColor = color;
    this.sparkColor = color;
  }

  setFire(on) {
    this.fire = on;
  }

  setBarriers(hasShield, hasWall) {
    this.shieldMesh.visible = !!hasShield;
    this.wallMesh.visible = !!hasWall;
  }

  start(perfect = false) {
    this.t = 0;
    this.perfect = perfect;
  }

  startDig() {
    this.digT = 0;
  }

  hide() {
    this.outerArc.visible = this.coreArc.visible = this.digWave.visible = false;
  }

  dispose() {
    this.worldFx.parent?.remove(this.worldFx);
  }

  update(dt) {
    this.clock += dt;
    if (this.shieldMesh.visible) {
      this.shieldMesh.material.opacity = 0.22 + 0.12 * Math.sin(this.clock * 7);
    }
    if (this.wallMesh.visible) {
      this.wallMesh.material.opacity = 0.28 + 0.14 * Math.sin(this.clock * 9);
    }

    if (this.t >= 0) {
      const k = this.t / A.smashTime;
      this.t += dt;
      if (k >= 1) {
        this.t = -1;
        this.outerArc.visible = this.coreArc.visible = false;
      } else {
        const sweep = k < 0.18 ? 0 : Math.min(1, (k - 0.18) / 0.3);
        const fade = k < 0.48 ? 0.88 : 0.88 * Math.max(0, 1 - (k - 0.48) / 0.35);
        const col = this.perfect ? 0xffd54f : this.fire ? 0xff7b1c : this.baseColor;
        const scale = this.perfect ? 1.28 : 1.0;

        this.outerMat.color.set(col);
        this.outerMat.opacity = fade * 0.85;
        this.coreMat.opacity = fade;
        this.outerArc.scale.setScalar(scale);
        this.coreArc.scale.setScalar(scale);

        const count = Math.ceil(SEGMENTS * sweep) * 6;
        this.outerArc.geometry.setDrawRange(0, count);
        this.coreArc.geometry.setDrawRange(0, count);
        this.outerArc.visible = this.coreArc.visible = sweep > 0 && fade > 0.02;
      }
    }

    if (this.digT >= 0) {
      const k = this.digT / A.digTime;
      this.digT += dt;
      if (k >= 1) {
        this.digT = -1;
        this.digWave.visible = false;
      } else {
        this.digWave.visible = true;
        this.digWave.scale.setScalar(0.65 + k * 0.95);
        this.digWave.position.y = -0.1 + k * 0.55;
        this.digMat.opacity = (1 - k) * 0.82;
      }
    }
  }
}
