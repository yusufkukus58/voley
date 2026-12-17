import * as THREE from 'three';

// Unlockable 3D Ground Auras & Footstep Trails (0 KB, zero clipping with any hero!).
export const AURAS = [
  { id: 'none', name: '✨ NO AURA', price: 0, color: 0xffffff, trail: null },
  { id: 'aura_fire', name: '🔥 FLAME RING', price: 220, color: 0xff6d00, accent: 0xffd54f, trail: 0xff6d00 },
  { id: 'aura_bolt', name: '⚡ THUNDER', price: 240, color: 0x00e5ff, accent: 0xfef08a, trail: 0x38bdf8 },
  { id: 'aura_frost', name: '❄️ FROST RING', price: 240, color: 0x7dd3fc, accent: 0xffffff, trail: 0xbae6fd },
  { id: 'aura_star', name: '🌟 STARDUST', price: 300, color: 0xe879f9, accent: 0x38bdf8, trail: 0xf472b6, rainbow: true },
  { id: 'aura_royal', name: '👑 ROYAL GOLD', price: 360, color: 0xffcf40, accent: 0xfff8b0, trail: 0xffd54f },
];

export function auraById(id) {
  return AURAS.find((a) => a.id === id) ?? AURAS[0];
}

// Create a rotating holographic ring + orbiting sparkle motes that sit cleanly under a blob's feet.
export function createAuraRing(radius = 0.85) {
  const group = new THREE.Group();
  group.position.y = 0.03;
  group.visible = false;

  const ringMat = new THREE.MeshBasicMaterial({
    map: makeAuraRingTex(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.4, radius * 2.4), ringMat);
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);

  const moteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const moteGeo = new THREE.OctahedronGeometry(radius * 0.11, 0);
  const motes = Array.from({ length: 5 }, (_, i) => {
    const m = new THREE.Mesh(moteGeo, moteMat);
    group.add(m);
    return { m, phase: (i / 5) * Math.PI * 2 };
  });

  let cur = AURAS[0];
  let t = 0;

  return {
    group,
    get trailColor() { return cur.trail; },
    setAura(id = 'none') {
      cur = auraById(id);
      group.visible = cur.id !== 'none';
      if (group.visible) {
        ringMat.color.set(cur.color);
        moteMat.color.set(cur.accent ?? cur.color);
      }
    },
    update(dt) {
      if (!group.visible) return;
      t += dt;
      ring.rotation.z = t * 1.45;
      const pulse = 1 + 0.06 * Math.sin(t * 4.5);
      ring.scale.setScalar(pulse);
      if (cur.rainbow) {
        ringMat.color.setHSL((t * 0.25) % 1, 0.9, 0.62);
        moteMat.color.setHSL(((t * 0.25) + 0.35) % 1, 0.95, 0.72);
      }
      for (const item of motes) {
        const a = t * 2.4 + item.phase;
        const r = radius * 1.05;
        item.m.position.set(Math.cos(a) * r, 0.18 + Math.sin(t * 4 + item.phase) * 0.14, Math.sin(a) * r);
        item.m.rotation.y = a * 2;
      }
    },
  };
}

let cachedTex = null;
function makeAuraRingTex() {
  if (cachedTex) return cachedTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);

  // Soft outer glow
  const rad = g.createRadialGradient(128, 128, 66, 128, 128, 124);
  rad.addColorStop(0, 'rgba(255,255,255,0)');
  rad.addColorStop(0.55, 'rgba(255,255,255,0.65)');
  rad.addColorStop(0.82, 'rgba(255,255,255,0.95)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rad;
  g.beginPath();
  g.arc(128, 128, 124, 0, Math.PI * 2);
  g.fill();

  // Crisp inner rune/dash arcs
  g.strokeStyle = '#ffffff';
  g.lineWidth = 7;
  g.setLineDash([28, 16]);
  g.beginPath();
  g.arc(128, 128, 88, 0, Math.PI * 2);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (cachedTex = tex);
}
