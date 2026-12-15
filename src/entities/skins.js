import * as THREE from 'three';

// Character skins bought with coins. A skin swaps every mesh's material for a
// new one; the model's texture is kept in grayscale so faces still show.
export const SKINS = [
  { id: 'none', name: 'CLASSIC', price: 0 },
  { id: 'gold', name: 'GOLD', price: 150 },
  { id: 'chrome', name: 'SILVER', price: 250 },
  { id: 'ice', name: 'CRYSTAL', price: 300 },
  { id: 'lava', name: 'MAGMA', price: 400 },
  { id: 'rainbow', name: 'PRISM', price: 500 },
  { id: 'galaxy', name: 'GALAXY', price: 700 },
];

const MATERIALS = {
  gold: () => ({ color: 0xffd24a, metalness: 0.62, roughness: 0.22, emissive: 0x3b2200, emissiveIntensity: 0.25 }),
  chrome: () => ({ color: 0xeef5ff, metalness: 0.72, roughness: 0.14, emissive: 0x1a2636, emissiveIntensity: 0.18 }),
  ice: () => ({ color: 0x5ae2ff, metalness: 0.18, roughness: 0.12, emissive: 0x1680b8, emissiveIntensity: 0.28 }),
  lava: () => ({ color: 0xff511a, metalness: 0.12, roughness: 0.34, emissive: 0xff4500, emissiveIntensity: 0.35 }),
  rainbow: () => ({ color: 0xff6b8b, metalness: 0.18, roughness: 0.25 }),
  galaxy: () => ({ color: 0x5230b5, metalness: 0.22, roughness: 0.32, emissive: 0xffffff, emissiveMap: starTexture(), emissiveIntensity: 0.75 }),
};

export function skinStyle(id) {
  return MATERIALS[id] ? MATERIALS[id]() : null;
}

// Put skin `id` on a model (a clone owned by the caller). Returns an
// update(dt) for animated skins (lava pulse, rainbow), else null.
export function applySkin(model, id) {
  const meshes = [];
  model.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) {
    m.userData.baseMaterial ??= m.material;
    if (id === 'none' || !MATERIALS[id]) { m.material = m.userData.baseMaterial; continue; }
    const mat = new THREE.MeshStandardMaterial({ ...MATERIALS[id](), map: m.userData.baseMaterial.map ?? null });
    if (mat.map) faceSafeSkin(mat);
    m.material = mat;
  }
  if (id === 'lava') {
    let t = 0;
    return (dt) => {
      t += dt;
      for (const m of meshes) m.material.emissiveIntensity = 0.28 + 0.20 * Math.sin(t * 4);
    };
  }
  if (id === 'rainbow') {
    let t = 0;
    return (dt) => {
      t += dt;
      for (const m of meshes) m.material.color.setHSL((t * 0.22) % 1, 0.78, 0.60);
    };
  }
  return null;
}

// Keep crisp white sclera and dark pupils/mouth untouched while tinting the body.
function faceSafeSkin(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 texelColor = texture2D(map, vMapUv);
        float maxC = max(texelColor.r, max(texelColor.g, texelColor.b));
        float minC = min(texelColor.r, min(texelColor.g, texelColor.b));
        float sat = maxC - minC;
        float lum = dot(texelColor.rgb, vec3(0.299, 0.587, 0.114));
        float keepWhite = smoothstep(0.60, 0.72, minC) * (1.0 - smoothstep(0.18, 0.30, sat));
        float keepDark = 1.0 - smoothstep(0.16, 0.28, maxC);
        float keepFace = clamp(keepWhite + keepDark, 0.0, 1.0);
        vec3 skinRgb = diffuseColor.rgb * (0.58 + 0.50 * min(1.0, lum * 1.35));
        diffuseColor.rgb = mix(skinRgb, texelColor.rgb, keepFace);
      #endif`,
    );
  };
  mat.customProgramCacheKey = () => 'faceSafeSkin';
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
