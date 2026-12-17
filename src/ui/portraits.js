import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SIZE = 256;

// Render a small picture of each character from its 3D model (for the menu).
// models: { id: object3D | null } → returns { id: image URL | null }.
// Uses its own throwaway renderer, released when done.
export function renderPortraits(models) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.65;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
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
