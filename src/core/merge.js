import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Things built from many simple shapes are drawn piece by piece, and every piece costs a phone time.
// This glues the direct children of a group that look the same into one mesh. Only for pieces that
// never move against each other; child groups stay as they are.

const look = (m) => [m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.clearcoat,
  m.opacity, m.transparent, m.depthWrite, m.side, m.map?.uuid].join();

export function mergeSame(group) {
  const sets = new Map();
  for (const o of group.children) {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material) || !o.visible) continue;
    const key = `${look(o.material)},${o.castShadow},${o.receiveShadow},${o.renderOrder}`;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(o);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const geo = mergeGeometries(list.map((o) => {
      o.updateMatrix();
      return (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
    }));
    if (!geo) continue;
    const one = new THREE.Mesh(geo, list[0].material);
    one.castShadow = list[0].castShadow;
    one.receiveShadow = list[0].receiveShadow;
    one.renderOrder = list[0].renderOrder;
    group.remove(...list);
    group.add(one);
  }
  return group;
}
