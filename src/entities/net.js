import * as THREE from 'three';
import { CONFIG } from '../config/config.js';

const C = CONFIG.court;

// The net: a thin solid rectangle at x = 0 for physics, GLB or placeholder for looks.
export class Net {
  constructor(scene, model) {
    // Physics rectangle (X/Y plane).
    this.minX = -C.netThickness / 2;
    this.maxX = C.netThickness / 2;
    this.minY = 0;
    this.maxY = C.netHeight;

    scene.add(model ? fitModel(model) : placeholder());
  }
}

// Scale the GLB so its posts top out at the physics net height, centered on x/z = 0.
function fitModel(model) {
  const box = new THREE.Box3().setFromObject(model);
  const s = C.netHeight / (box.max.y - box.min.y);
  model.scale.setScalar(s);
  const c = box.getCenter(new THREE.Vector3());
  model.position.set(-c.x * s, -box.min.y * s, -c.z * s);
  model.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return model;
}

// Posts, see-through mesh and a solid top band.
function placeholder() {
  const group = new THREE.Group();
  const c = CONFIG.colors;
  const postMat = new THREE.MeshStandardMaterial({ color: c.post });
  for (const z of [-C.depth / 2, C.depth / 2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, C.netHeight + 0.2), postMat);
    post.position.set(0, (C.netHeight + 0.2) / 2, z);
    post.castShadow = true;
    group.add(post);
  }

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(C.netThickness, C.netHeight * 0.55, C.depth),
    new THREE.MeshStandardMaterial({ color: c.net, transparent: true, opacity: 0.35 }),
  );
  mesh.position.set(0, C.netHeight * 0.725, 0);
  group.add(mesh);

  const band = new THREE.Mesh(
    new THREE.BoxGeometry(C.netThickness * 1.3, 0.12, C.depth),
    new THREE.MeshStandardMaterial({ color: c.net }),
  );
  band.position.set(0, C.netHeight - 0.06, 0);
  band.castShadow = true;
  group.add(band);
  return group;
}
