import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createAuraRing } from '../entities/auras.js';

// Live 3D showcase of the picked hero: stands on optional 3D Champion Podium with Aura & floating 3D Ball!
export class HeroView {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.usePodium = !!opts.podium;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.scene = new THREE.Scene();
    this.scene.environment = new THREE.PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.72;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a70, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.5);
    key.position.set(-2, 3.5, 4);
    const rim = new THREE.DirectionalLight(0xffe7a8, 1.7);
    rim.position.set(3, 2, -3);
    this.scene.add(key, rim);

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    if (this.usePodium) {
      this.camera.position.set(0, 0.78, 3.85);
      this.camera.lookAt(0, 0.42, 0);
    } else {
      this.camera.position.set(0, 0.64, 3.4);
      this.camera.lookAt(0, 0.52, 0);
    }

    this.podiumHolder = new THREE.Group();
    this.scene.add(this.podiumHolder);
    this.podiumHeight = 0;

    this.holder = new THREE.Group();
    this.scene.add(this.holder);

    this.ballHolder = new THREE.Group();
    this.ballHolder.position.set(0.56, 0.92, 0.12);
    this.scene.add(this.ballHolder);

    this.aura = createAuraRing(0.5);
    this.scene.add(this.aura.group);

    this.t = 0;
    this.pop = 1;
    this.running = false;
  }

  setPodium(podiumModel) {
    if (!this.usePodium || !podiumModel || this.podiumModel === podiumModel) return;
    this.podiumModel = podiumModel;
    this.podiumHolder.clear();
    const p = podiumModel.clone();
    const box = new THREE.Box3().setFromObject(p);
    const size = box.getSize(new THREE.Vector3());
    const scale = 0.36 / Math.max(0.001, size.y);
    p.scale.setScalar(scale);
    const nb = new THREE.Box3().setFromObject(p);
    const center = nb.getCenter(new THREE.Vector3());
    p.position.set(-center.x, -nb.min.y - 0.32, -center.z);
    this.podiumHolder.add(p);
    this.podiumHeight = 0.04;
    this.aura.group.position.y = this.podiumHeight + 0.02;
  }

  setBall(ballModel) {
    if (ballModel === this.ballModel) return;
    this.ballModel = ballModel;
    this.ballHolder.clear();
    if (!ballModel) return;
    const b = ballModel.clone();
    const box = new THREE.Box3().setFromObject(b);
    const size = box.getSize(new THREE.Vector3());
    b.scale.setScalar(0.35 / Math.max(0.001, size.x, size.y, size.z));
    const c = box.getCenter(new THREE.Vector3()).multiplyScalar(b.scale.x);
    b.position.sub(c);
    this.ballHolder.add(b);
  }

  show(model, aura = 'none') {
    this.aura.setAura(aura);
    if (model === this.model) return;
    this.model = model;
    this.holder.clear();
    if (!model) return;
    const m = model.clone();
    const box = new THREE.Box3().setFromObject(m);
    const h = Math.max(0.001, box.max.y - box.min.y);
    m.scale.setScalar(0.96 / h);
    const nb = new THREE.Box3().setFromObject(m);
    const c = nb.getCenter(new THREE.Vector3());
    m.position.set(-c.x, -nb.min.y, -c.z);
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
    const e = this.pop < 1 ? 1 - Math.cos(this.pop * Math.PI * 3) * (1 - this.pop) * 0.6 : 1;
    const bounce = Math.abs(Math.sin(this.t * 3.1));
    this.holder.scale.set(e * (1 + 0.04 * (1 - bounce)), e * (1 - 0.04 * (1 - bounce)), e);
    this.holder.position.y = this.podiumHeight + bounce * 0.05;
    this.holder.rotation.y = 0.25 + Math.sin(this.t * 0.85) * 0.48;
    if (this.podiumHolder.children.length) this.podiumHolder.rotation.y = this.t * 0.28;
    if (this.ballHolder.children.length) {
      this.ballHolder.position.y = this.podiumHeight + 0.88 + Math.sin(this.t * 2.6) * 0.06;
      this.ballHolder.rotation.y = this.t * 1.4;
      this.ballHolder.rotation.x = Math.sin(this.t * 1.1) * 0.25;
    }
    this.aura.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
