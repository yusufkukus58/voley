import * as THREE from 'three';

// Character skins bought with coins. A skin swaps every mesh's material for a
// new one; the model's texture is kept in grayscale so faces still show.
export const SKINS = [
  { id: 'none', name: 'CLASSIC', price: 0 },
  { id: 'gold', name: 'GOLD', price: 150 },
  { id: 'chrome', name: 'CHROME', price: 250 },
  { id: 'ice', name: 'ICE', price: 300 },
  { id: 'lava', name: 'LAVA', price: 400 },
  { id: 'rainbow', name: 'RAINBOW', price: 500 },
  { id: 'galaxy', name: 'GALAXY', price: 700 },
];

const MATERIALS = {
  gold: () => ({ color: 0xffc83d, metalness: 0.95, roughness: 0.25 }),
  chrome: () => ({ color: 0xe8eef5, metalness: 1, roughness: 0.08 }),
  ice: () => ({ color: 0xa8e6ff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.82, emissive: 0x1a6a96, emissiveIntensity: 0.35 }),
  lava: () => ({ color: 0x3a0a02, metalness: 0.2, roughness: 0.6, emissive: 0xff3c00, emissiveIntensity: 0.5 }),
  rainbow: () => ({ color: 0xff0000, metalness: 0.15, roughness: 0.3 }),
  galaxy: () => ({ color: 0x40227f, metalness: 0.3, roughness: 0.35, emissive: 0xffffff, emissiveMap: starTexture(), emissiveIntensity: 1 }),
};

// Put skin `id` on a model (a clone owned by the caller). Returns an
// update(dt) for animated skins (lava pulse, rainbow), else null.
export function applySkin(model, id) {
  const meshes = [];
  model.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) {
    m.userData.baseMaterial ??= m.material;
    if (id === 'none' || !MATERIALS[id]) { m.material = m.userData.baseMaterial; continue; }
    const mat = new THREE.MeshStandardMaterial({ ...MATERIALS[id](), map: m.userData.baseMaterial.map ?? null });
    if (mat.map) grayMap(mat);
    m.material = mat;
  }
  if (id === 'lava') {
    let t = 0;
    return (dt) => {
      t += dt;
      for (const m of meshes) m.material.emissiveIntensity = 0.45 + 0.3 * Math.sin(t * 4);
    };
  }
  if (id === 'rainbow') {
    let t = 0;
    return (dt) => {
      t += dt;
      for (const m of meshes) m.material.color.setHSL((t * 0.25) % 1, 0.85, 0.55);
    };
  }
  return null;
}

// Use only the brightness of the texture (×1.6), so the skin color shows
// through while eyes and mouth stay readable.
function grayMap(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 texelColor = texture2D(map, vMapUv);
        float lum = dot(texelColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb *= vec3(min(1.0, lum * 1.6));
      #endif`,
    );
  };
  mat.customProgramCacheKey = () => 'grayMap';
}

// Little star field painted on a canvas (galaxy glow).
let stars = null;
function starTexture() {
  if (stars) return stars;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const r = Math.random() < 0.1 ? 1.8 : 0.8;
    g.fillStyle = ['#ffffff', '#9fd0ff', '#ffb3f0', '#fff0a0'][i % 4];
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2);
    g.fill();
  }
  stars = new THREE.CanvasTexture(c);
  stars.colorSpace = THREE.SRGBColorSpace;
  return stars;
}
