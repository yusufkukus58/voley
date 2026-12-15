import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { applySkin } from '../entities/skins.js';
import { COSTUMES, wearCostume } from '../entities/costumes.js';

// Live 3D showcase of the picked character on the pick screen: the blob sways,
// bounces, and pops in when the pick changes. Own small renderer on `canvas`;
// only draws while running (start/stop).
export class HeroView {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    // Reflections for metal skins.
    this.scene.environment = new THREE.PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.6;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a70, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-2, 3, 4);
    const rim = new THREE.DirectionalLight(0xffffff, 1.6);
    rim.position.set(3, 2, -3);
    this.scene.add(key, rim);
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    this.camera.position.set(0, 0.66, 3.55);
    this.camera.lookAt(0, 0.58, 0);
    this.holder = new THREE.Group();
    this.scene.add(this.holder);
    this.t = 0;
    this.pop = 1;
    this.running = false;
    this.isBack = false;
  }

  show(model, skin = 'none', costume = 'none') {
    if (model === this.model && skin === this.skin && costume === this.costume) return;
    this.model = model;
    this.skin = skin;
    this.costume = costume;
    this.isBack = !!COSTUMES.find((c) => c.id === costume)?.back;
    this.holder.clear();
    if (!model) return;
    const m = model.clone();
    const box = new THREE.Box3().setFromObject(m);
    m.scale.setScalar(1 / (box.max.y - box.min.y));
    m.position.y = -box.min.y * m.scale.y;
    this.skinUpdate = applySkin(m, skin);
    wearCostume(m, costume);
    this.holder.add(m);
    this.pop = 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    let last = performance.now();
    const frame = (now) => {
      if (!this.running) return;
      this.draw(Math.min(0.05, (now - last) / 1000));
      last = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  stop() {
    this.running = false;
  }

  draw(dt) {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    const pr = this.renderer.getPixelRatio();
    if (this.canvas.width !== Math.round(w * pr) || this.canvas.height !== Math.round(h * pr)) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 3);
    this.skinUpdate?.(dt);
    // Elastic pop-in after a change, then a gentle idle bounce and sway.
    const e = this.pop < 1 ? 1 - Math.cos(this.pop * Math.PI * 3) * (1 - this.pop) * 0.6 : 1;
    const bounce = Math.abs(Math.sin(this.t * 3.2));
    this.holder.scale.set(e * (1 + 0.04 * (1 - bounce)), e * (1 - 0.04 * (1 - bounce)), e);
    this.holder.position.y = bounce * 0.05;
    this.holder.rotation.y = this.isBack
      ? 0.75 + Math.sin(this.t * 1.1) * 0.95
      : 0.35 + Math.sin(this.t * 0.9) * 0.55;
    this.renderer.render(this.scene, this.camera);
  }
}
