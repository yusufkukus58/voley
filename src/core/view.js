import { calm } from './calm.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from '../config/config.js';
import { setRim } from './look.js';
import { createGlow } from './glow.js';
import { createQuality, PHONE } from './quality.js';
import { createStill } from './still.js';
import { createChores } from './chores.js';
import { sharp } from './sharpTest.js';

// Hidden things (props of the other arenas, unused effects) need no positions: three.js would
// work them all out again every frame.
const updateAll = THREE.Object3D.prototype.updateMatrixWorld;
THREE.Object3D.prototype.updateMatrixWorld = function updateMatrixWorld(force) {
  if (this.visible) updateAll.call(this, force);
};

const cam = CONFIG.camera;

// Renderer, scene, side-view camera, lights, screen shake and auto quality.
export function createView(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: sharp ? sharp.smooth : !PHONE, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // asking for errors makes the page wait
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, PHONE ? 1 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.CustomToneMapping; // look.js
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CONFIG.colors.sky);
  scene.fog = new THREE.Fog(CONFIG.colors.sky, 1, 2); // range set in resize()

  // Soft studio reflections so the glossy toy materials (and gold) read well.
  const surround = () => { scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; };
  surround();

  // Colors and strengths come from the arena (setArena).
  const hemi = new THREE.HemisphereLight();
  scene.add(hemi);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -6, far: 60 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.1, 300);
  const glow = createGlow(renderer, scene, camera);
  const still = createStill(renderer, scene, camera);
  scene.userData.stale = still.stale; // scenery calls this when it changes
  const chores = createChores(renderer);
  scene.userData.later = chores.add; // ... and this for a picture it needs soon
  renderer.domElement.addEventListener('webglcontextrestored', () => { surround(); still.stale(); }); // a phone drops pictures of an app left in the back
  let live = false;
  const size = { w: 1, h: 1 }; // of the screen; asking the page for it every frame makes it lay everything out
  const lookY = (cam.viewTop + cam.viewBottom) / 2;
  const base = new THREE.Vector3();
  let shake = 0;
  const push = { x: 1, y: 0, t: 0 }; // the way the camera was knocked, and how long ago
  let zoom = 0;
  let glowPower = 1;
  const focus = { x: 0, y: 0, hold: 0, k: 0 };
  // Film shots (finale): pose = where the camera is and looks, want = the shot it glides to.
  let want = null;
  let pose = null;
  let glide = 5;

  // Closest distance that keeps both the court width and the play height on screen.
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    Object.assign(size, { w, h });
    renderer.setSize(w, h);
    still.stale();
    glow.resize(w, h);
    camera.aspect = w / h;
    const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const fitW = (CONFIG.court.halfWidth + cam.sideMargin) / (tanV * camera.aspect);
    const fitH = (cam.viewTop - cam.viewBottom) / 2 / tanV;
    const dist = Math.max(fitW, fitH);
    base.set(0, lookY + cam.tilt, dist);
    scene.fog.near = dist + cam.fogStart;
    scene.fog.far = dist + cam.fogEnd;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // A shot { x, y, width, height, yaw, rise, off } as camera numbers: what it shows is at least
  // width x height meters around (x, y); off slides that spot sideways (-1 left edge .. 1 right edge).
  function aim({ x, y, width, height, yaw = 0, rise = 0.5, off = 0 }) {
    const tanV = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const dist = Math.max(width / 2 / (tanV * camera.aspect), height / 2 / tanV);
    const slide = off * dist * tanV * camera.aspect;
    return { x: x - slide, y, px: x - slide + Math.sin(yaw) * dist, py: Math.max(0.7, y + rise), pz: Math.cos(yaw) * dist };
  }

  // Getting new materials ready (see prepare): id of the running one, 0 = none.
  let waiting = 0;
  let cold = false; // effects that were never drawn yet
  let lastId = 0;

  const tmp = new THREE.Vector3();
  const perf = createQuality(renderer, (level, ratio) => {
    sun.castShadow = level < 2;
    const dpr = window.devicePixelRatio;
    renderer.setPixelRatio([Math.min(dpr, 2), Math.min(dpr, PHONE ? 1.5 : 2), Math.min(dpr, sharp?.ratio ?? (PHONE ? 1 : CONFIG.quality.midPixelRatio)), CONFIG.quality.lowPixelRatio][level]);
    if (ratio && !sharp) renderer.setPixelRatio(Math.min(dpr, ratio));
    still.stale();
  });
  return {
    renderer,
    scene,
    camera,

    // Build every shader up front (hidden objects too), so the first smash ring
    // or landing ring does not stall a frame mid-game.
    warmUp() {
      const hidden = [];
      scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
      renderer.compile(scene, camera);
      hidden.forEach((o) => { o.visible = false; });
    },

    // New heroes or a new arena: let the graphics card build their shaders and take their pictures
    // without stopping the game. Until then the last picture stays on screen (busy).
    get busy() { return waiting > 0; },
    prepare() {
      still.stale();
      const fresh = [];
      const pictures = new Set();
      scene.traverse((o) => {
        for (const m of o.material ? [o.material].flat() : []) if (!renderer.properties.get(m).currentProgram) { fresh.push(o); break; }
      });
      if (!fresh.length) return;
      scene.traverseVisible((o) => {
        for (const m of o.material ? [o.material].flat() : []) {
          for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) if (m[k]?.image) pictures.add(m[k]);
        }
      });
      const id = waiting = ++lastId;
      const done = () => { if (id === waiting) { waiting = 0; cold = true; } };
      const upload = () => {
        if (id !== waiting) return;
        const end = performance.now() + 6;
        for (const t of pictures) {
          pictures.delete(t);
          renderer.initTexture(t);
          if (performance.now() > end) break;
        }
        if (pictures.size) setTimeout(upload, 8); else done();
      };
      const left = new Set();
      for (const o of fresh.length > 12 ? [scene] : fresh) renderer.compile(o, camera, scene).forEach((m) => left.add(m));
      // (three's own compileAsync never ends when a material is thrown away meanwhile)
      const wait = () => {
        if (id !== waiting) return;
        for (const m of left) {
          const { currentProgram } = renderer.properties.get(m);
          if (!currentProgram || currentProgram.isReady()) left.delete(m);
        }
        if (left.size) setTimeout(wait, 10); else upload();
      };
      wait();
      setTimeout(done, 2500); // never longer than this
    },
    track(dt, menu, rest) { if (!waiting) perf.track(dt, menu, rest); },

    // Sky, fog and lights for an arena from CONFIG.arenas.
    setArena(a) {
      scene.background.set(a.sky);
      scene.fog.color.set(a.sky);
      hemi.color.set(a.hemi[0]);
      hemi.groundColor.set(a.hemi[1]);
      hemi.intensity = a.hemi[2];
      sun.color.set(a.sun[0]);
      sun.intensity = a.sun[1];
      sun.position.set(a.sun[2], a.sun[3], a.sun[4]);
      scene.environmentIntensity = a.env;
      setRim(...(a.rim ?? [a.sun[0], 1]));
      glowPower = a.glow ?? 1;
      glow.tag();
    },

    // Quality step: 0 best .. 3 lowest (quality.js).
    get quality() { return perf.level; },
    // on: draw everything for real, also on weak devices (the menu's backdrop picture).
    setLive(on) { live = on; },
    setQualityMode(mode) { perf.setMode(mode); },

    // Knock the camera (dx, dy: the way of the hit, else any): it swings back and forth and comes to rest.
    shake(amount, dx = 0, dy = 0) {
      if (amount < shake) return;
      shake = amount;
      const a = dx || dy ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
      Object.assign(push, { x: Math.cos(a), y: Math.sin(a), t: 0 });
    },

    // Subtle zoom-in punch on Perfect Smashes & Super activations.
    zoomPunch(amount = 1.2) { zoom = Math.max(zoom, amount); },

    // Move in on a spot for a moment (perfect smash), then glide back.
    focus(x, y, seconds) {
      if (calm.matches) return;
      Object.assign(focus, { x, y, hold: seconds });
    },

    // Film a spot (see aim), or null to go back to the court. cut: jump there at once; speed: how
    // quickly it glides. still: the shot for people who asked for less motion, they get cuts only.
    frame(spec, { cut = false, speed = 5, still = null } = {}) {
      if (!spec) { want = pose = null; return; }
      want = calm.matches && still ? still : spec;
      glide = speed;
      if (cut || calm.matches || !pose) pose = null;
    },

    render(dt) {
      const flat = perf.level >= 2 && !want && !live && !waiting;
      if (flat && !still.ready) {
        camera.position.copy(base);
        camera.lookAt(0, lookY, 0);
        still.take(size.w, size.h, base.z, Math.min(window.devicePixelRatio, sharp?.ratio ?? (PHONE ? Math.max(1, renderer.getPixelRatio()) : CONFIG.quality.midPixelRatio)));
      }
      focus.hold -= dt;
      focus.k += ((focus.hold > 0 ? 1 : 0) - focus.k) * Math.min(1, (focus.hold > 0 ? 13 : 5) * dt);
      const fx = focus.x * CONFIG.fx.focusPull * focus.k;
      const fy = ((focus.y - lookY) * CONFIG.fx.focusPull - 0.5) * focus.k; // a bit down: feet stay on screen
      shake *= Math.exp(-CONFIG.fx.shakeDecay * dt);
      zoom *= Math.exp(-9 * dt);
      push.t += dt;
      const swing = shake * Math.cos(push.t * 42);
      const sway = shake * 0.35 * Math.sin(push.t * 57);
      const [sx, sy] = [push.x * swing - push.y * sway, push.y * swing + push.x * sway];
      camera.position.set(
        base.x + fx + sx,
        base.y + fy + sy,
        base.z - zoom - CONFIG.fx.focusZoom * focus.k,
      );
      camera.lookAt(fx, lookY + fy, 0);
      if (want) {
        const to = aim(want);
        const from = pose ?? to;
        const k = Math.min(1, glide * dt);
        pose = {};
        for (const i in to) pose[i] = from[i] + (to[i] - from[i]) * k;
        camera.position.set(pose.px + sx, pose.py + sy, pose.pz);
        camera.lookAt(pose.x, pose.y, 0);
      }
      chores.run(waiting ? 6 : 0);
      if (waiting) return;
      if (cold) { // draw every effect once, on a single pixel: otherwise the first smash or super waits for it
        cold = false;
        const hidden = [];
        for (const o of scene.children) if (!o.userData.still) o.traverse((x) => { if (!x.visible && !x.isLight) hidden.push(x); });
        hidden.forEach((o) => { o.visible = true; });
        renderer.setViewport(0, 0, 1, 1);
        renderer.render(scene, camera);
        renderer.setViewport(0, 0, size.w, size.h);
        hidden.forEach((o) => { o.visible = false; });
      }
      if (flat) { still.render(); return; }
      renderer.render(scene, camera);
      if (perf.level === 0) glow.render(dt, glowPower);
    },

    // World point (z = 0 plane) to CSS pixels.
    toScreen(x, y) {
      tmp.set(x, y, 0).project(camera);
      return { x: (tmp.x + 1) / 2 * size.w, y: (1 - tmp.y) / 2 * size.h };
    },
  };
}
