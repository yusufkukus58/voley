import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { art } from './art.js';
import '../core/look.js'; // the tone mapping below is ours

const SIZE = 256;

// Pictures of the heroes: ready files (src/assets/art/faces, made with tools/hero_faces.js). Drawing
// them here at the start froze phones for seconds, so that is only for a hero without a file.
// models: { id: object3D | null } -> { id: url | null }
export function heroFaces(models) {
  const left = Object.entries(models).filter(([id, m]) => m && !art(`faces/${id}`));
  const drawn = left.length ? renderPortraits(Object.fromEntries(left)) : {};
  return Object.fromEntries(Object.keys(models).map((id) => [id, art(`faces/${id}`) ?? drawn[id] ?? null]));
}

// Picture of a ball from BALL_SKINS: also a ready file, or drawn (undefined while its model is still loading).
const balls = {};
export function ballPicture(ball, models) {
  balls[ball.id] ??= art(`faces/${ball.model}`);
  if (!balls[ball.id] && models[ball.model]) balls[ball.id] = renderPortraits({ ball: models[ball.model] }).ball;
  return balls[ball.id];
}

// Render a small picture of each character from its 3D model (for the menu).
// models: { id: object3D | null } → returns { id: image URL | null }.
// Uses its own throwaway renderer, released when done.
export function renderPortraits(models) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.CustomToneMapping; // the colors of the match and of the big card (heroView.js)
  renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a70, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(-2, 3, 4);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);

  const out = {};
  for (const [id, model] of Object.entries(models)) {
    if (!model) { out[id] = null; continue; }
    const m = model.clone();
    // Fit to a unit height, feet at 0, turned a little toward the camera's right.
    const box = new THREE.Box3().setFromObject(m);
    m.scale.setScalar(1 / (box.max.y - box.min.y));
    m.position.y = -box.min.y * m.scale.y;
    m.rotation.y = 0.35;
    scene.add(m);
    camera.position.set(0, 0.55, 2.3);
    camera.lookAt(0, 0.48, 0);
    renderer.render(scene, camera);
    out[id] = renderer.domElement.toDataURL('image/png');
    scene.remove(m);
  }
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}
