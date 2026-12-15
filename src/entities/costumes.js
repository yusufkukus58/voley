import * as THREE from 'three';

// Clothes worn over a character, bought with coins. Any blob and any skin can wear them.
// To add one: put public/models/<model>.glb and a line here. Units are fractions of
// the blob's height (every blob model is 1 tall, feet at 0, front toward +z).
//   y: [bottom, top] where it sits on the body
//   tint: optional color multiplied onto the texture (pale ones wash out in the sun)
//   ring: for things worn around the body: model radius [inner, outer] -> worn radius [inner, outer]
export const COSTUMES = [
  { id: 'none', name: 'NO OUTFIT', price: 0 },
  { id: 'skirt', name: 'SKIRT', price: 100, model: 'costume_skirt', y: [0.11, 0.41], ring: [[0.18, 0.5], [0.41, 0.62]], tint: 0xff9cc8 },
];

const ready = {}; // costume id -> fitted object, cloned for each wearer

// models: loaded GLBs by name (a missing one is simply not worn).
export function initCostumes(models) {
  for (const c of COSTUMES) if (models[c.model]) ready[c.id] = fit(models[c.model], c);
}

// Put costume `id` on a blob model (a clone owned by the caller). Call after applySkin,
// so the skin does not repaint the clothes.
export function wearCostume(model, id) {
  if (ready[id]) model.add(ready[id].clone());
}

// Reshape the model's vertices so it hugs a blob: the waist widens, the frills keep their size.
function fit(source, c) {
  const obj = source.clone();
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const [[in0, out0], [in1, out1]] = c.ring;
  const v = new THREE.Vector3();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    const pos = o.geometry.attributes.position;
    const toLocal = o.matrixWorld.clone().invert();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const r = Math.hypot(v.x, v.z) || 1e-6;
      const k = (in1 + ((r - in0) / (out0 - in0)) * (out1 - in1)) / r;
      const h = (v.y - box.min.y) / (box.max.y - box.min.y);
      v.set(v.x * k, c.y[0] + h * (c.y[1] - c.y[0]), v.z * k).applyMatrix4(toLocal);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    o.geometry.computeBoundingSphere();
    o.material = o.material.clone();
    o.material.side = THREE.DoubleSide;
    if (c.tint) o.material.color.set(c.tint);
    o.castShadow = true;
  });
  return obj;
}
