import * as THREE from 'three';
import { mergeSame } from '../core/merge.js';

// Golden crown that floats over the head of a hero at the top mastery level.
// Origin at its lower rim; about 0.5 wide and 0.33 high.
let parts = null;

function build() {
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc22e, metalness: 0.75, roughness: 0.24, emissive: 0x7a4300, emissiveIntensity: 0.55, side: THREE.DoubleSide });
  const gem = new THREE.MeshStandardMaterial({ color: 0xff3355, roughness: 0.15, emissive: 0xaa0022, emissiveIntensity: 0.6 });
  const R = 0.25;
  const TIPS = 6;
  // One ring whose upper edge goes up and down in points.
  const SEG = TIPS * 8;
  const band = new THREE.CylinderGeometry(R * 1.14, R, 0.16, SEG, 1, true);
  const pos = band.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 0) { pos.setY(i, 0); continue; }
    const k = ((i % (SEG + 1)) / SEG) * TIPS % 1;
    const up = Math.abs(k * 2 - 1);      // 1 at a point, 0 in the valley
    pos.setY(i, 0.13 + up * 0.15);
    const out = 1 + up * 0.12;
    pos.setX(i, pos.getX(i) * out);
    pos.setZ(i, pos.getZ(i) * out);
  }
  band.computeVertexNormals();
  const rim = new THREE.TorusGeometry(R * 1.02, 0.028, 8, 32).rotateX(Math.PI / 2).translate(0, 0.02, 0);
  const pearl = new THREE.SphereGeometry(0.036, 10, 8);
  const stone = new THREE.OctahedronGeometry(0.04, 0);
  const around = (i, r, y) => new THREE.Vector3(Math.sin((i / TIPS) * Math.PI * 2) * r, y, Math.cos((i / TIPS) * Math.PI * 2) * r);
  parts = [[band, gold], [rim, gold]];
  for (let i = 0; i < TIPS; i++) {
    const p = around(i, R * 1.28, 0.3);
    const s = around(i, R * 1.08, 0.085);
    parts.push([pearl.clone().translate(p.x, p.y, p.z), gold], [stone.clone().translate(s.x, s.y, s.z), gem]);
  }
}

export function createCrown() {
  if (!parts) build();
  const group = new THREE.Group();
  for (const [geo, mat] of parts) group.add(new THREE.Mesh(geo, mat));
  return mergeSame(group);
}
