import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createAuraRing } from '../entities/auras.js';
import { createCrown } from '../entities/crown.js';
import { createStageLight } from '../entities/stageLight.js';
import { calm } from '../core/calm.js';
import { liveFace } from '../entities/liveFace.js';
import '../core/look.js'; // the tone mapping below is ours
import { danceOf, dancePose } from '../entities/dances.js';
import { PHONE, noteWork } from '../core/quality.js';
import { CONFIG } from '../config/config.js';

// Where the mouse or the last touch is: the heroes look at it.
const pointer = { x: 0, y: 0, at: -1e9 };
const aimAt = (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.at = performance.now(); };
addEventListener('pointermove', aimAt, { passive: true });
addEventListener('pointerdown', aimAt, { passive: true });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Phones draw the hero sharp as long as they keep up. One that falls below 56 pictures a second while the
// hero only stands there goes a step down, for all views and until the game is opened again.
const STEPS = PHONE ? [1.5, 1.25, 1] : [2]; // (a match is drawn with 1)
let step = 0;

// A screen that hides the menu lies on top (on a phone any panel): the hero behind it takes a break.
const HIDES = `body > :is(.mk-wrap, .so, .co, .ce, .sc${PHONE ? ', .panel-wrap' : ''})`;

// What a tapped hero does: (seconds since the tap, hero id) => pose, null when it is over.
const REACTIONS = [
  // a jump with a full turn
  (t) => (t > 0.75 ? null : { y: 0.3 * Math.sin((t / 0.75) * Math.PI), twist: (1 - (1 - t / 0.75) ** 2) * Math.PI * 2, sy: 1 + 0.1 * Math.sin((t / 0.75) * Math.PI * 2) }),
  // tickled
  (t) => (t > 0.9 ? null : { lean: 0.2 * Math.sin(t * 34) * (1 - t / 0.9), sy: 1 - 0.14 * Math.abs(Math.sin(t * 17)) * (1 - t / 0.9), lid: 1 }),
  // its victory dance
  (t, id) => {
    if (t > 4.06) return null;
    const p = dancePose(danceOf(id), t);
    return { ...p, x: p.x * 0.5, y: p.y * 0.26 };
  },
];

// Another hero steps up on the stage: a small hop out of a turn.
const ENTER = (t) => (t > 0.55 ? null : { y: 0.13 * Math.sin((t / 0.55) * Math.PI), twist: -2.6 * (1 - t / 0.55) ** 3 });

// Live 3D showcase of the picked hero: stands on optional 3D Champion Podium with Aura & floating 3D Ball!
export class HeroView {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.usePodium = !!opts.podium;
    this.loaded = new WeakSet(); // models whose face photo and pictures this renderer has
    this.toLoad = [];
    this.shaders = new Set(); // kinds of hero shader; one material of each stays, so none is ever built twice
    // Avoid forcing a layout after other menu animations have changed styles.
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => { this.sizeDirty = true; });
      this.observer.observe(canvas);
    }
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.debug.checkShaderErrors = import.meta.env?.DEV ?? false; // asking for errors makes the page wait
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, STEPS[step]));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.CustomToneMapping; // rich colors, the same as in a match
    this.renderer.toneMappingExposure = 1;
    this.scene = new THREE.Scene();
    const surround = () => { this.scene.environment = new THREE.PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture; };
    surround();
    this.renderer.domElement.addEventListener('webglcontextrestored', surround);
    this.scene.environmentIntensity = 0.5;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x9a8a70, 1.15);
    this.scene.add(this.hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2);
    key.position.set(-2, 3.5, 4);
    const rim = new THREE.DirectionalLight(0xffe7a8, 1.7);
    rim.position.set(3, 2, -3);
    this.scene.add(key, rim);
    this.lamps = { key, rim };

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
    this.shade = null;
    this.fitCamera();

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

    this.crown = createCrown(); // top mastery
    this.crown.scale.setScalar(0.56);
    this.crown.visible = false;
    this.scene.add(this.crown);

    this.t = 0;
    this.pop = 1;
    this.running = false;
    this.react = null; // { f, t } while answering a tap
    this.taps = 0;
    this.gaze = { x: 0, y: 0 };
    this.blinkT = 2;
  }

  fitCamera() {
    const stage = !!this.shade?.visible;
    const aspect = this.camera.aspect || 1;
    if (this.usePodium) {
      const pull = stage ? Math.max(1, 0.68 / aspect) : Math.max(1, 0.78 / aspect);
      this.camera.position.set(0, stage ? 0.95 : 0.88, (stage ? 3.3 : 3.55) * pull);
      this.camera.lookAt(0, stage ? 0.6 : 0.5, 0);
    } else {
      this.camera.position.set(0, 0.64, 3.4 * Math.max(1, 0.72 / aspect));
      this.camera.lookAt(0, 0.52, 0);
    }
  }

  // Lamps in the colors of the arena: a from the front, b from behind.
  setMood({ a, b }) {
    this.lamps.key.color.set(0xffffff).lerp(new THREE.Color(a), 0.45);
    this.lamps.rim.color.set(b);
    this.lamps.rim.intensity = 4.2;
    this.hemi.color.set(0xffffff).lerp(new THREE.Color(b), 0.28);
  }

  // Tapped: the hero answers, every time differently. Returns which answer it is (0, 1, 2).
  poke() {
    const n = this.taps++ % REACTIONS.length;
    this.react = { f: REACTIONS[n], t: 0 };
    return n;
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
    this.podiumHeight = this.podiumHolder.visible ? 0.04 : 0;
    this.aura.group.position.y = this.podiumHeight + 0.02;
  }

  // On a painted stage (the heroes screen) instead of the podium: only a soft shadow lies under the hero.
  setStage(on) {
    this.podiumHolder.visible = !on;
    this.podiumHeight = on || !this.podiumModel ? 0 : 0.04;
    this.aura.group.position.y = this.podiumHeight + 0.02;
    if (on && !this.shade) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
      r.addColorStop(0, 'rgba(20,8,40,.85)');
      r.addColorStop(0.48, 'rgba(20,8,40,.47)');
      r.addColorStop(1, 'rgba(20,8,40,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
      this.shade = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
      this.shade.rotation.x = -Math.PI / 2;
      this.shade.position.y = 0.005;
      this.scene.add(this.shade);
    }
    if (this.shade) this.shade.visible = on;
    if (on && !this.light) { this.light = createStageLight(); this.scene.add(this.light.group); }
    if (this.light) this.light.group.visible = on;
    this.fitCamera();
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

  show(model, aura = 'none', crown = false, id = '') {
    this.aura.setAura(aura);
    this.crown.visible = crown;
    if (model === this.model) return;
    this.model = model;
    this.heroId = id;
    this.react = null;
    this.holder.clear();
    // Thrown away only after the next hero is drawn: both use the same shader, which then stays.
    this.drop(this.retired);
    this.retired = this.face;
    this.face = null;
    if (!model) return;
    this.loaded.add(model);
    this.loadAfter = performance.now() + 180; // first the change itself, then its neighbours
    const m = model.clone();
    this.face = liveFace(m, this.renderer);
    const box = new THREE.Box3().setFromObject(m);
    const h = Math.max(0.001, box.max.y - box.min.y);
    m.scale.setScalar(0.96 / h);
    const nb = new THREE.Box3().setFromObject(m);
    const c = nb.getCenter(new THREE.Vector3());
    m.position.set(-c.x, -nb.min.y, -c.z);
    this.holder.add(m);
    this.pop = 0;
    this.flips = (this.flips ?? 0) + 1;
    if (this.running && this.shade?.visible && !calm.matches) { this.light.flash(); this.react = { f: ENTER, t: 0 }; }
  }

  // Heroes likely shown next: their pictures and face photo get ready in small pieces, one per frame,
  // so flipping quickly through the list never waits for them.
  preload(models) {
    this.toLoad = models.filter((m) => m && !this.loaded.has(m));
  }

  drop(face) {
    if (!face) return;
    const kind = this.renderer.properties.get(face.mat).currentProgram?.cacheKey;
    if (!kind || this.shaders.has(kind)) face.dispose();
    else this.shaders.add(kind);
  }

  // The next small piece of loading. Returns false when nothing is left.
  loadPiece() {
    if (!this.pieces?.length) {
      let model;
      do model = this.toLoad.shift(); while (model && this.loaded.has(model));
      if (!model) return false;
      this.loaded.add(model);
      this.pieces = [];
      model.traverse((o) => {
        for (const mat of [o.material ?? []].flat()) for (const v of new Set(Object.values(mat))) if (v?.isTexture) this.pieces.push(() => this.renderer.initTexture(v));
      });
      this.pieces.push(() => this.loadFace(model));
    }
    this.pieces.shift()();
    if (!this.pieces.length) this.ready = (this.ready ?? 0) + 1;
    return true;
  }

  loadFace(model) {
    const m = model.clone(); // shares shapes and pictures with the original
    const face = liveFace(m, this.renderer);
    this.renderer.compile(m, this.camera, this.scene); // built in the background
    this.drop(face);
  }

  // Gets the first picture ready while nobody is looking (on a phone that takes a second or two).
  warm(model) {
    if (!model || this.running || this.model) return;
    this.show(model);
    this.renderer.compileAsync(this.scene, this.camera).catch(() => {});
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.sizeDirty = true;
    this.quiet = 0;
    this.spent = 0;
    let last = null;
    const frame = (now) => {
      if (!this.running) return;
      if (last === null) last = now;
      else if (PHONE && now - last < 10) { this.frameId = requestAnimationFrame(frame); return; }
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      if (now > last) last = now;
      if (document.querySelector(HIDES)) { this.quiet = this.spent = 0; this.frameId = requestAnimationFrame(frame); return; }
      const began = performance.now();
      this.draw(dt);
      noteWork(performance.now() - began);
      this.frameId = requestAnimationFrame(frame);
    };
    this.frameId = requestAnimationFrame(frame);
  }

  stop() {
    this.running = false;
    if (this.frameId != null) cancelAnimationFrame(this.frameId);
    this.frameId = null;
  }

  draw(dt) {
    this.stage?.update(dt); // the rest of the heroes screen on this canvas (stage/pickStage.js)
    const layer = this.stage?.on ? this.stage : null;
    let refit = false;
    if (this.sizeDirty || !this.observer) {
      this.w = layer ? layer.at.w : this.canvas.clientWidth;
      this.h = layer ? layer.at.h : this.canvas.clientHeight;
      this.sizeDirty = false;
      refit = true;
    }
    const { w, h } = this;
    if (!w || !h) return;
    this.keepUp(dt);
    const pr = this.renderer.getPixelRatio();
    // Match WebGLRenderer.setSize at fractional display scales (125%, 150%).
    const resize = this.canvas.width !== Math.floor(w * pr) || this.canvas.height !== Math.floor(h * pr);
    if (resize) this.renderer.setSize(w, h, false);
    if (resize || refit) {
      if (layer) { const m = layer.at.mid; this.camera.setViewOffset(m.w, m.h, -m.x, -m.y, w, h); } // the hero keeps its place on the bigger canvas
      else { this.camera.clearViewOffset(); this.camera.aspect = w / h; }
      this.fitCamera();
      this.camera.updateProjectionMatrix();
    }
    this.t += dt;
    this.pop = Math.min(1, this.pop + dt * 3);
    const e = this.pop < 1 ? 1 - Math.cos(this.pop * Math.PI * 3) * (1 - this.pop) * (this.usePodium ? 0.22 : 0.6) : 1;
    const bounce = Math.abs(Math.sin(this.t * 3.1));
    let pose = null;
    if (this.react) {
      this.react.t += dt;
      pose = this.react.f(this.react.t, this.heroId);
      if (!pose) this.react = null;
    }
    const { x = 0, y = 0, lean = 0, flip = 0, twist = 0, sy = 1 } = pose ?? {};
    const idle = pose ? 0 : 1;
    const stage = !!this.shade?.visible;
    const turn = Math.sin(this.t * 0.85) * 0.09 + this.gaze.x * 0.075;
    const breath = 0.012 * (1 - bounce) * idle;
    this.holder.scale.set((e * (1 + breath)) / Math.sqrt(sy), e * (1 - breath) * sy, e);
    this.holder.position.set(x, this.podiumHeight + bounce * 0.01 * idle + y, 0);
    if (stage) {
      this.shade.position.x = x;
      this.shade.material.opacity = clamp(1 - y * 2, 0.3, 1);
    }
    this.holder.rotation.set(flip, turn + twist, lean);
    this.lookAround(dt, turn, pose?.lid ?? 0);
    if (this.podiumHolder.children.length) this.podiumHolder.rotation.y = this.t * 0.28;
    if (this.ballHolder.children.length) {
      const narrow = this.camera.aspect < 1.16;
      this.ballHolder.scale.setScalar(stage ? (narrow ? 0.65 : 0.85) : (this.camera.aspect < 0.75 ? 0.76 : 0.88));
      this.ballHolder.position.x = stage
        ? Math.min(0.78, this.camera.aspect * 0.60)
        : Math.min(0.54, Math.max(0.36, this.camera.aspect * 0.54));
      this.ballHolder.position.y = this.podiumHeight + (stage && narrow ? 1.18 : 0.92) + Math.sin(this.t * 2.6) * 0.035;
      this.ballHolder.rotation.y = this.t * 1.4;
      this.ballHolder.rotation.x = Math.sin(this.t * 1.1) * 0.25;
    }
    this.crown.position.y = this.holder.position.y + 0.96 * this.holder.scale.y + 0.05;
    this.crown.rotation.y = this.t * 0.9;
    this.aura.update(dt);
    if (stage) this.light.update(calm.matches ? 0 : dt, this.canvas.height);
    if (layer) {
      this.renderer.autoClear = false;
      this.renderer.clear();
      this.renderer.render(layer.back, this.camera);
      this.renderer.render(this.scene, this.camera);
      this.renderer.render(layer.front, this.camera);
      this.renderer.autoClear = true;
    } else this.renderer.render(this.scene, this.camera);
    if (this.retired) { this.drop(this.retired); this.retired = null; } else if (performance.now() > this.loadAfter && this.loadPiece()) this.loadAfter = performance.now() + 40;
  }

  keepUp(dt) {
    const want = Math.min(devicePixelRatio, STEPS[step]);
    if (this.renderer.getPixelRatio() !== want) this.renderer.setPixelRatio(want);
    if (step >= STEPS.length - 1) return;
    if (document.querySelector('.wipe, .panel-wrap')) { this.quiet = 0; this.spent = 0; return; }
    this.quiet = (this.quiet ?? 0) + 1;
    if (this.quiet <= 40) return; // the screen settles first
    this.spent += dt;
    if (this.quiet < 160) return;
    if (this.spent / (this.quiet - 40) > 1 / (this.flips ? 48 : 56)) step++;
    this.flips = 0;
    this.quiet = 0;
    this.spent = 0;
  }

  // Turn the whole model above. Bending a single mesh distorts hats and eye patches.
  lookAround(dt, turn, lid) {
    if (!this.face) return;
    let gx = Math.sin(this.t * 0.7) * 0.6;
    let gy = Math.sin(this.t * 0.43) * 0.25;
    if (performance.now() - pointer.at < 4000) {
      if (!this.rect || this.t - this.rectAt > 0.5) { this.rect = this.canvas.parentElement.getBoundingClientRect(); this.rectAt = this.t; }
      const r = this.rect;
      gx = clamp((pointer.x - r.left - r.width / 2) / 260, -1, 1);
      gy = clamp((r.top + r.height * 0.45 - pointer.y) / 220, -1, 1);
    }
    const k = Math.min(1, dt * 9);
    this.gaze.x += (gx - this.gaze.x) * k;
    this.gaze.y += (gy - this.gaze.y) * k;
    this.face.head.set(0, 0);
    this.face.look.set(clamp(this.gaze.x - turn * 0.6, -1, 1), this.gaze.y).multiplyScalar(CONFIG.anim.lookShift * 0.35);
    this.blinkT -= dt;
    if (this.blinkT < -0.15) this.blinkT = 1.6 + Math.random() * 3.2;
    this.face.lid.value = Math.max(lid, this.blinkT < 0 ? Math.sin((-this.blinkT / 0.15) * Math.PI) : 0);
  }
}
