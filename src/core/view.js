import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from '../config/config.js';

const cam = CONFIG.camera;

// Renderer, scene, side-view camera, lights, screen shake and auto quality.
export function createView(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CONFIG.colors.sky);
  scene.fog = new THREE.Fog(CONFIG.colors.sky, 1, 2); // range set in resize()

  // Soft studio reflections so the glossy toy materials (and gold) read well.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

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
  const lookY = (cam.viewTop + cam.viewBottom) / 2;
  const base = new THREE.Vector3();
  let shake = 0;
  let zoom = 0;

  // Closest distance that keeps both the court width and the play height on screen.
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h);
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

  const tmp = new THREE.Vector3();
  const perf = createPerf(renderer, sun);
  return {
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
    },

    // Kick the camera; fades out on its own.
    shake(amount) { shake = Math.max(shake, amount); },

    // Subtle zoom-in punch on Perfect Smashes & Super activations.
    zoomPunch(amount = 1.2) { zoom = Math.max(zoom, amount); },

    render(dt) {
      perf.track(dt);
      shake *= Math.exp(-CONFIG.fx.shakeDecay * dt);
      zoom *= Math.exp(-9 * dt);
      camera.position.set(
        base.x + (Math.random() - 0.5) * shake,
        base.y + (Math.random() - 0.5) * shake,
        base.z - zoom,
      );
      camera.lookAt(0, lookY, 0);
      renderer.render(scene, camera);
    },

    // World point (z = 0 plane) to CSS pixels.
    toScreen(x, y) {
      tmp.set(x, y, 0).project(camera);
      return { x: (tmp.x + 1) / 2 * container.clientWidth, y: (1 - tmp.y) / 2 * container.clientHeight };
    },
  };
}

// Watches the frame rate and lowers quality on slow devices: first shadows off,
// then a lower render resolution. With ?fps in the URL (or in dev) it also shows
// the frame rate and the graphics device the browser is using.
function createPerf(renderer, sun) {
  const Q = CONFIG.quality;
  let t = 0;
  let frames = 0;
  let level = 0;
  let skip = Q.warmupChecks; // first checks include loading/compiling: ignore them
  let meter = null;
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('fps')) {
    meter = document.createElement('div');
    meter.style.cssText = 'position:fixed;left:8px;top:8px;z-index:30;font:600 12px monospace;'
      + 'color:#fff;background:rgba(0,0,0,.55);padding:4px 8px;border-radius:6px;pointer-events:none';
    document.body.appendChild(meter);
  }
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown GPU';

  function lower() {
    level++;
    if (level === 1) sun.castShadow = false;
    if (level === 2) renderer.setPixelRatio(Q.lowPixelRatio);
  }

  return {
    track(dt) {
      if (dt > 0.1) return; // tab was in the background
      t += dt;
      frames++;
      if (t < Q.checkEvery) return;
      const fps = frames / t;
      t = frames = 0;
      if (skip > 0) skip--;
      else if (fps < Q.minFps && level < 2) lower();
      if (meter) meter.textContent = `${fps.toFixed(0)} FPS · quality ${2 - level}/2 · ${gpu}`;
    },
  };
}
