import * as THREE from 'three';

// Accessories worn on head, face, or back anchors, bought with coins.
// Every blob model is normalized to height = 1, feet at y = 0, front toward +Z.
// Tripo accessory GLBs export facing +X, so default ry = -Math.PI / 2 aligns +X -> +Z.
export const COSTUMES = [
  { id: 'none', name: 'NO ITEM', price: 0 },
  { id: 'crown', name: '👑 CROWN', price: 150, model: 'acc_crown', scale: 0.56, y: 0.85, z: 0.01 },
  { id: 'glasses', name: '😎 SHADES', price: 150, model: 'acc_glasses', scale: 0.66, y: 0.52, z: 0.13 },
  { id: 'straw', name: '👒 BEACH HAT', price: 180, model: 'acc_straw', scale: 0.98, y: 0.78, z: 0.01 },
  { id: 'cap', name: '🧢 PROP CAP', price: 200, model: 'acc_cap', scale: 0.74, y: 0.74, z: 0.05, ry: 0 },
  { id: 'horns', name: '😈 HORNS', price: 220, model: 'acc_horns', scale: 0.85, y: 0.28, z: 0.0 },
  { id: 'pirate', name: '🏴‍☠️ PIRATE', price: 250, model: 'acc_pirate', scale: 0.94, y: 0.81, z: 0.01 },
  { id: 'cape', name: '🦸 CAPE', price: 300, model: 'acc_cape', scale: 1.08, y: 0.0, z: -0.38, doubleSide: true, back: true },
  { id: 'wings', name: '👼 WINGS', price: 350, model: 'acc_wings', scale: 1.24, y: 0.16, z: -0.37, back: true },
];

const ready = {}; // costume id -> anchored group, cloned for each wearer

// models: loaded GLBs by name (a missing one is simply not worn).
export function initCostumes(models) {
  for (const c of COSTUMES) if (models[c.model]) ready[c.id] = fit(models[c.model], c);
}

// Put accessory `id` on a blob model (a clone owned by the caller). Call after applySkin,
// so the skin does not repaint the accessory.
export function wearCostume(model, id) {
  if (ready[id]) model.add(ready[id].clone());
}

// Center the GLB on X/Z with its bottom at y = 0, then orient and anchor it onto the blob.
function fit(source, c) {
  const inner = source.clone();
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const center = box.getCenter(new THREE.Vector3());
  inner.position.set(-center.x, -box.min.y, -center.z);
  inner.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    if (c.doubleSide) {
      o.material = o.material.clone();
      o.material.side = THREE.DoubleSide;
    }
    o.userData.baseMaterial = o.material;
  });

  const group = new THREE.Group();
  group.add(inner);
  group.scale.setScalar(c.scale);
  group.rotation.set(c.rx ?? 0, c.ry ?? -Math.PI / 2, c.rz ?? 0);
  group.position.set(c.x ?? 0, c.y ?? 0, c.z ?? 0);
  return group;
}
