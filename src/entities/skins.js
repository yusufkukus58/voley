import * as THREE from 'three';

// Costumes bought with coins: real 3D pieces (scarf, tuxedo, cape, tutu, wings,
// jetpack...) fitted to each blob's measured body. A costume with a `model`
// uses that GLB (public/models/<model>.glb); without one, or while it is
// missing, a version built from simple shapes is used. The blob keeps its own
// colors and accessory; the costume is added on top.
export const SKINS = [
  { id: 'none', name: 'CLASSIC', price: 0 },
  { id: 'scarf', name: 'SCARF', price: 150, model: 'costume_scarf' },
  { id: 'tux', name: 'TUXEDO', price: 200, model: 'costume_tux' },
  { id: 'hero', name: 'SUPERHERO', price: 250, model: 'costume_hero' },
  { id: 'tutu', name: 'BALLERINA', price: 300 }, // no GLB yet: built from shapes
  { id: 'angel', name: 'ANGEL', price: 400, model: 'costume_angel' },
  { id: 'dragon', name: 'DRAGON', price: 550, model: 'costume_dragon' },
  { id: 'jetpack', name: 'JETPACK', price: 700, model: 'costume_jetpack' },
];

// How each costume GLB sits on the body (costume space: feet y=0, head top y=1).
//   y1..y2: heights it covers. rotY: turn the model first.
//   Worn around the body (band): the model's cross-section at that height
//   (0 = its bottom, 1 = its top) is matched to the body's, × w wide, × d deep.
//   Otherwise w: width × body width, d: depth × body depth (default: keeps the
//   model's proportions), z: 'center' on the body, 'back' (its front touches
//   the back, minus inset) or 'front' (its front at the chest).
//   at: body height those are measured at (default: the middle of y1..y2).
//   anim: 'sway' (cape), 'flap' (wings), 'flames' (jetpack).
const FIT = {
  scarf: { y1: -0.06, y2: 0.54, band: 0.85, w: 1.14, d: 1.16 },
  tux: { y1: 0.04, y2: 0.6, band: 0.35, w: 1.07, d: 1.1 },
  hero: { y1: 0.02, y2: 0.56, w: 1.15, z: 'back', inset: -0.2, anim: 'sway' },
  tutu: { y1: 0.1, y2: 0.3, band: 0.85, w: 1.06, d: 1.06 },
  jetpack: { y1: 0.1, y2: 0.66, w: 0.62, d: 1.15, z: 'front', rotY: Math.PI, anim: 'flames' },
  dragon: { y1: 0.04, y2: 0.86, w: 1.45, z: 'back', inset: -0.17, anim: 'flap' },
  angel: { y1: 0.22, y2: 0.98, w: 1.5, z: 'back', inset: 0.02, anim: 'flap' },
};

// Loaded costume models by costume id (setCostumeModels, called at boot).
const loaded = {};
export function setCostumeModels(models) {
  for (const s of SKINS) if (s.model && models[s.model]) loaded[s.id] = models[s.model];
}

// Old paint skins → the costume that replaced them (keeps what players bought).
export const LEGACY_SKINS = { gold: 'scarf', chrome: 'tux', ice: 'hero', lava: 'tutu', rainbow: 'angel', galaxy: 'jetpack' };

// Put costume `id` on a model (a clone owned by the caller). Returns an
// update(dt) for animated costumes (cape, wings, flames...), else null.
export function applySkin(model, id) {
  model.getObjectByName('costume')?.removeFromParent();
  const make = loaded[id] ? (c, prof) => fitModel(c, prof, loaded[id], FIT[id] ?? {}) : COSTUMES[id];
  if (!make) return null;
  const prof = profile(model);
  // Costume space: feet at y=0, top of the head at y=1, face toward +z.
  const c = new THREE.Group();
  c.name = 'costume';
  c.position.set(prof.cx, prof.y0, prof.cz);
  c.scale.setScalar(prof.h);
  const update = make(c, prof);
  c.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  model.add(c);
  if (!update) return null;
  let t = 0;
  return (dt) => { t += dt; update(t, dt); };
}

// ---------------------------------------------------------------------------
// Body shape, measured from the mesh in 40 height bands (cached per geometry):
// front(y) / back(y) = z of the surface on the center line, side(y) = half width
// without the arms. All in costume space.
const BANDS = 40;
const cache = new Map();

function profile(model) {
  model.updateMatrixWorld(true);
  const inv = model.matrixWorld.clone().invert();
  const meshes = [];
  model.traverse((o) => { if (o.isMesh && o.name !== 'costume') meshes.push(o); });
  const key = meshes.map((m) => m.geometry.uuid).join();
  let pts = cache.get(key);
  if (!pts) {
    pts = [];
    const v = new THREE.Vector3();
    for (const m of meshes) {
      const mat = inv.clone().multiply(m.matrixWorld);
      const pos = m.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 60000));
      for (let i = 0; i < pos.count; i += step) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(mat).toArray());
    }
    cache.set(key, pts);
  }
  const box = new THREE.Box3();
  for (const p of pts) box.expandByPoint(new THREE.Vector3(...p));
  const h = box.max.y - box.min.y;
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const front = new Array(BANDS).fill(null);
  const back = new Array(BANDS).fill(null);
  const side = new Array(BANDS).fill(null);
  for (const [px, py, pz] of pts) {
    const x = (px - cx) / h, y = (py - box.min.y) / h, z = (pz - cz) / h;
    const b = Math.min(BANDS - 1, Math.floor(y * BANDS));
    if (Math.abs(x) < 0.05) {
      if (front[b] === null || z > front[b]) front[b] = z;
      if (back[b] === null || z < back[b]) back[b] = z;
    }
    if (Math.abs(z) < 0.05 && (side[b] === null || Math.abs(x) > side[b])) side[b] = Math.abs(x);
  }
  const fill = (a, d) => {
    for (let i = 0; i < BANDS; i++) if (a[i] === null) a[i] = a[i - 1] ?? a.find((x) => x !== null) ?? d;
  };
  fill(front, 0.38); fill(back, -0.38); fill(side, 0.42);
  const at = (a) => (y) => {
    const f = Math.min(BANDS - 1, Math.max(0, y * BANDS - 0.5));
    const i = Math.floor(f), j = Math.min(BANDS - 1, i + 1);
    return a[i] + (a[j] - a[i]) * (f - i);
  };
  const fr = at(front), bk = at(back);
  // Body depth radius; the width follows it (arms would stretch the measured width).
  const r = (y) => Math.max(fr(y), -bk(y));
  const wide = Math.min(1.25, Math.max(1, side[Math.floor(BANDS * 0.2)] / r(0.2)));
  return { h, cx, cz, y0: box.min.y, front: fr, back: bk, r, wide };
}

// ---------------------------------------------------------------------------
// Put a costume GLB on the body as FIT describes. Returns its animation, if any.
function fitModel(c, prof, scene, f) {
  const inner = scene.clone();
  inner.rotation.y = f.rotY ?? 0;
  const holder = new THREE.Group();
  holder.add(inner);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  const size = box.getSize(new THREE.Vector3());
  // Origin at the top center of the model, so swaying pivots at the shoulders.
  inner.position.set(-(box.min.x + box.max.x) / 2, -box.max.y, -(box.min.z + box.max.z) / 2);

  const y1 = f.y1 ?? 0.1, y2 = f.y2 ?? 0.6, ym = f.at ?? (y1 + y2) / 2;
  const bodyW = 2 * prof.r(ym) * prof.wide, bodyD = prof.front(ym) - prof.back(ym);
  const sy = (y2 - y1) / size.y;
  let sx, sz, z, half;
  if (f.band !== undefined) {
    // Match the model's cross-section at `band` to the body at that height.
    const s = section(holder, box, size, f.band);
    const yb = y1 + (y2 - y1) * f.band;
    sx = (prof.r(yb) * prof.wide * f.w) / s.hw;
    sz = ((prof.front(yb) - prof.back(yb)) * f.d) / (s.fz - s.bz);
    half = (size.z * sz) / 2;
    z = (prof.front(yb) + prof.back(yb)) / 2 - ((s.fz + s.bz) / 2) * sz;
  } else {
    sx = (bodyW * (f.w ?? 1.1)) / size.x;
    sz = f.d ? (bodyD * f.d) / size.z : (sx + sy) / 2;
    half = (size.z * sz) / 2;
    z = f.z === 'front' ? prof.front(ym) + 0.02 - half
      : f.z === 'back' ? prof.back(ym) - (f.inset ?? 0) - half
        : (prof.front(ym) + prof.back(ym)) / 2;
  }
  const g = new THREE.Group();
  g.add(inner);
  g.scale.set(sx, sy, sz);
  g.position.set(0, y2, z);
  c.add(g);

  if (f.anim === 'sway') {
    return (t) => {
      g.rotation.x = -0.06 - Math.sin(t * 2.2) * 0.06;
      g.rotation.z = Math.sin(t * 1.7) * 0.025;
    };
  }
  if (f.anim === 'flap') {
    const wings = splitWings(inner);
    return (t) => {
      const a = 0.18 + Math.sin(t * 3.5) * 0.16;
      wings.forEach(([p, s]) => { p.rotation.y = s * a; });
    };
  }
  if (f.anim === 'flames') {
    // Flames under the two nozzles at the bottom of the pack.
    const flames = [-1, 1].map((s) => {
      const fire = new THREE.Group();
      fire.position.set(s * bodyW * (f.w ?? 1) * 0.3, y1 + 0.01, z - half * 0.55);
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 12), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85 }));
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 12), new THREE.MeshBasicMaterial({ color: 0xfff1a0 }));
      outer.rotation.x = core.rotation.x = Math.PI;
      outer.position.y = -0.12;
      core.position.y = -0.07;
      fire.add(outer, core);
      c.add(fire);
      return fire;
    });
    return (t) => flames.forEach((fl, i) => {
      fl.scale.set(1, 0.8 + 0.35 * Math.abs(Math.sin(t * 23 + i * 2.1)) + 0.15 * Math.sin(t * 41 + i), 1);
    });
  }
  return null;
}

// The model's cross-section at height `band` (0 = bottom, 1 = top), measured
// from its center: half width at the sides (hw), front (fz) and back (bz) z on
// the center line.
function section(holder, box, size, band) {
  const y = box.min.y + size.y * band, tol = size.y * 0.06;
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  let hw = 0, fz = -Infinity, bz = Infinity;
  const v = new THREE.Vector3();
  holder.traverse((m) => {
    if (!m.isMesh) return;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (Math.abs(v.y - y) > tol) continue;
      const dx = v.x - cx, dz = v.z - cz;
      if (Math.abs(dz) < size.z * 0.12) hw = Math.max(hw, Math.abs(dx));
      if (Math.abs(dx) < size.x * 0.08) { fz = Math.max(fz, dz); bz = Math.min(bz, dz); }
    }
  });
  if (!hw) hw = size.x / 2;
  if (!(fz > bz)) { fz = size.z / 2; bz = -size.z / 2; }
  return { hw, fz, bz };
}

// Cut a pair-of-wings mesh into a left and a right half, each on its own pivot
// at the middle. Returns [[pivot, side]] (side +1 = right).
function splitWings(root) {
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const out = [];
  for (const m of meshes) {
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const pos = geo.attributes.position;
    for (const side of [-1, 1]) {
      const keep = [];
      for (let i = 0; i < pos.count; i += 3) {
        const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
        if (Math.sign(cx || 1) === side) keep.push(i);
      }
      const part = new THREE.BufferGeometry();
      for (const [name, attr] of Object.entries(geo.attributes)) {
        const n = attr.itemSize, arr = new attr.array.constructor(keep.length * 3 * n);
        keep.forEach((v, k) => { for (let j = 0; j < 3 * n; j++) arr[k * 3 * n + j] = attr.array[v * n + j]; });
        part.setAttribute(name, new THREE.BufferAttribute(arr, n, attr.normalized));
      }
      const pivot = new THREE.Group();
      pivot.position.copy(m.position);
      pivot.quaternion.copy(m.quaternion);
      pivot.scale.copy(m.scale);
      pivot.add(new THREE.Mesh(part, m.material));
      m.parent.add(pivot);
      out.push([pivot, side]);
    }
    m.removeFromParent();
  }
  return out;
}

// ---------------------------------------------------------------------------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

// A band of cloth around the body between heights y1 (top) and y2 (bottom).
// out(y, k) is how far it stands off the body (k: 0 at the top, 1 at the
// bottom); phi0..phi1 is the part of the circle covered (0 = front, PI = back).
function wrap(prof, y1, y2, out, material, phi0 = 0, phi1 = Math.PI * 2, rows = 8, segs = 48) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const k = i / rows, y = y1 + (y2 - y1) * k, o = out(y, k);
    const fz = prof.front(y) + o, bz = -prof.back(y) + o, sx = prof.r(y) * prof.wide + o;
    for (let j = 0; j <= segs; j++) {
      const phi = phi0 + (phi1 - phi0) * (j / segs);
      const c = Math.cos(phi);
      pos.push(Math.sin(phi) * sx, y, c * (c > 0 ? fz : bz));
      uv.push(j / segs, 1 - k);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * (segs + 1) + j, b = a + segs + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(g, material);
}

// A flat shape (wing, star...) made thick.
function slab(shape, depth, material) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth / 2, bevelSize: depth / 2, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -depth / 2);
  return new THREE.Mesh(g, material);
}

function stripes(a, b, n) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 8;
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect((i * 128) / n, 0, 128 / n + 1, 8); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

function star(r1, r2) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? r2 : r1;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}

// Point (x, y) on the front or back surface of the body.
const onFront = (prof, x, y, out = 0) => new THREE.Vector3(x, y, prof.front(y) * Math.sqrt(Math.max(0, 1 - (x / (prof.r(y) * prof.wide)) ** 2)) + out);
const onBack = (prof, x, y, out = 0) => new THREE.Vector3(x, y, prof.back(y) * Math.sqrt(Math.max(0, 1 - (x / (prof.r(y) * prof.wide)) ** 2)) - out);

// ---------------------------------------------------------------------------
const COSTUMES = {
  // Striped knit scarf with a hanging end.
  scarf(c, prof) {
    const knit = stripes('#e8453c', '#fff4e0', 10);
    const y = 0.5;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.06, 12, 48),
      mat(0xffffff, { map: knit, roughness: 0.9 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(prof.r(y) * prof.wide + 0.03, prof.r(y) + 0.03, 1);
    ring.position.y = y;
    const endTex = stripes('#e8453c', '#fff4e0', 6);
    endTex.rotation = Math.PI / 2;
    endTex.center.set(0.5, 0.5);
    const tail = new THREE.Group();
    const p = onFront(prof, 0.14, y, 0.06);
    tail.position.copy(p);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.035), mat(0xffffff, { map: endTex, roughness: 0.9 }));
    cloth.position.y = -0.13;
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), mat(0xe8453c, { roughness: 1 }));
    fringe.position.y = -0.27;
    tail.add(cloth, fringe);
    tail.rotation.set(-0.15, 0, 0.12);
    c.add(ring, tail);
    return (t) => { tail.rotation.z = 0.12 + Math.sin(t * 2.4) * 0.08; };
  },

  // Black tailcoat open at the front, white shirt, bow tie and buttons.
  tux(c, prof) {
    const black = () => mat(0x1d1f2b, { roughness: 0.45 });
    const coat = wrap(prof, 0.52, 0.2, (y, k) => 0.014 + k * 0.02, black(), 0.75, Math.PI * 2 - 0.75);
    // Two coat tails at the back.
    const tails = [-1, 1].map((s) => wrap(prof, 0.22, 0.06, (y, k) => 0.035 + k * 0.035, black(), Math.PI + s * 0.04, Math.PI + s * 0.55, 4, 8));
    const shirt = wrap(prof, 0.5, 0.2, () => 0.008, mat(0xf7f7f2, { roughness: 0.7 }), -0.78, 0.78);
    const red = mat(0xd1263b, { roughness: 0.4 });
    const bow = new THREE.Group();
    bow.position.copy(onFront(prof, 0, 0.47, 0.035));
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 4), red);
      wing.rotation.z = (s * Math.PI) / 2;
      wing.position.x = -s * 0.05;
      wing.scale.z = 0.5;
      bow.add(wing);
    }
    bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), red));
    c.add(coat, ...tails, shirt, bow);
    for (const y of [0.36, 0.25]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mat(0x1d1f2b));
      b.position.copy(onFront(prof, 0, y, 0.01));
      c.add(b);
    }
    return null;
  },

  // Red cape that flutters, gold collar and a star on the chest.
  hero(c, prof) {
    const capeMat = mat(0xd8262f, { roughness: 0.5 });
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.56, 0);
    const cape = wrap(prof, 0.56, 0.03, (y, k) => 0.035 + k * k * 0.2, capeMat, Math.PI - 1.25, Math.PI + 1.25, 10);
    cape.position.y = -0.56;
    pivot.add(cape);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 8, 40), mat(0xffc531, { metalness: 0.6, roughness: 0.3 }));
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(prof.r(0.53) * prof.wide + 0.02, prof.r(0.53) + 0.02, 1);
    collar.position.y = 0.53;
    const emblem = slab(star(0.09, 0.04), 0.02, mat(0xffc531, { metalness: 0.6, roughness: 0.3 }));
    emblem.position.copy(onFront(prof, 0, 0.3, 0.012));
    emblem.rotation.x = -0.15;
    c.add(pivot, collar, emblem);
    return (t) => {
      pivot.rotation.x = -0.12 - Math.sin(t * 2.2) * 0.07;
      pivot.rotation.z = Math.sin(t * 1.7) * 0.03;
    };
  },

  // Pink layered tutu skirt and a bow.
  tutu(c, prof) {
    const layers = [[0.27, 0.15, 0xff8fc8], [0.24, 0.17, 0xffb3da], [0.21, 0.19, 0xffd1e8]];
    const skirts = layers.map(([y, flare, color], i) => {
      const m = wrap(prof, y, y - 0.07, (yy, k) => 0.01 + k * flare, mat(color, { roughness: 0.8 }), 0, Math.PI * 2, 3);
      // Ruffle the hem.
      const pos = m.geometry.attributes.position;
      const v = new THREE.Vector3();
      for (let j = 0; j < pos.count; j++) {
        v.fromBufferAttribute(pos, j);
        if (v.y < y - 0.05) {
          const a = Math.atan2(v.x, v.z);
          const s = 1 + 0.06 * Math.sin(a * 14 + i);
          pos.setXYZ(j, v.x * s, v.y + 0.012 * Math.cos(a * 14 + i), v.z * s);
        }
      }
      m.geometry.computeVertexNormals();
      return m;
    });
    const waist = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 8, 48), mat(0xff5aa8));
    waist.rotation.x = Math.PI / 2;
    waist.scale.set(prof.r(0.27) * prof.wide + 0.012, prof.r(0.27) + 0.012, 1);
    waist.position.y = 0.27;
    const bow = new THREE.Group();
    bow.position.copy(onFront(prof, 0, 0.27, 0.025));
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), mat(0xff5aa8));
      loop.scale.set(1, 0.6, 0.4);
      loop.position.x = s * 0.04;
      bow.add(loop);
    }
    c.add(...skirts, waist, bow);
    return (t) => skirts.forEach((s, i) => { s.rotation.y = Math.sin(t * 2 + i) * 0.05; });
  },

  // Feathered white wings and a floating golden halo.
  angel(c, prof) {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.bezierCurveTo(0.1, 0.18, 0.3, 0.3, 0.46, 0.26);
    wingShape.bezierCurveTo(0.42, 0.18, 0.4, 0.14, 0.42, 0.1);
    wingShape.bezierCurveTo(0.34, 0.08, 0.36, 0.02, 0.38, -0.03);
    wingShape.bezierCurveTo(0.28, -0.04, 0.28, -0.1, 0.3, -0.14);
    wingShape.bezierCurveTo(0.18, -0.14, 0.08, -0.1, 0, 0);
    const white = mat(0xffffff, { roughness: 0.7 });
    const wings = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      pivot.position.copy(onBack(prof, s * 0.08, 0.48, 0.01));
      const w = slab(wingShape, 0.025, white);
      w.scale.set(s * 1.5, 1.5, 1);
      pivot.add(w);
      c.add(pivot);
      return [pivot, s];
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.026, 10, 40), mat(0xffd54a, { emissive: 0xffb300, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3 }));
    halo.rotation.x = Math.PI / 2 - 0.15;
    c.add(halo);
    return (t) => {
      for (const [p, s] of wings) p.rotation.y = s * (0.45 + Math.sin(t * 4) * 0.25);
      halo.position.y = 1.14 + Math.sin(t * 2) * 0.02;
    };
  },

  // Bat wings with a scalloped edge and a spiky tail.
  dragon(c, prof) {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.lineTo(0.18, 0.22);
    wingShape.lineTo(0.48, 0.3);
    wingShape.quadraticCurveTo(0.42, 0.12, 0.46, -0.04);
    wingShape.quadraticCurveTo(0.36, 0.02, 0.3, -0.1);
    wingShape.quadraticCurveTo(0.22, -0.02, 0.14, -0.12);
    wingShape.quadraticCurveTo(0.08, -0.04, 0, 0);
    const skin = mat(0x2f8f4e, { roughness: 0.6 });
    const bone = mat(0x1d5e32, { roughness: 0.6 });
    const spike = mat(0xffc531, { roughness: 0.4 });
    const wings = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      pivot.position.copy(onBack(prof, s * 0.08, 0.52, 0.01));
      const w = slab(wingShape, 0.018, skin);
      w.scale.set(s * 1.3, 1.3, 1);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.011, 0.68, 6), bone);
      arm.position.set(s * 0.31, 0.2, 0.014);
      arm.rotation.z = -s * 1.2;
      pivot.add(w, arm);
      c.add(pivot);
      return [pivot, s];
    });
    // Tail: shrinking segments from the lower back, curling up at the tip.
    const tail = new THREE.Group();
    tail.position.copy(onBack(prof, 0, 0.14, -0.02));
    c.add(tail);
    let parent = tail;
    const segs = [];
    for (let i = 0; i < 6; i++) {
      const r = 0.065 - i * 0.009;
      const seg = new THREE.Group();
      if (i) seg.position.z = -0.075;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), skin);
      ball.scale.z = 1.3;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, r * 1.1, 6), spike);
      sp.position.y = r * 0.9;
      seg.add(ball, sp);
      seg.rotation.x = i ? -0.28 : 0.35;
      parent.add(seg);
      parent = seg;
      segs.push(seg);
    }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 4), spike);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.06;
    parent.add(tip);
    return (t) => {
      for (const [p, s] of wings) p.rotation.y = s * (0.5 + Math.sin(t * 3) * 0.2);
      segs.forEach((g, i) => { g.rotation.y = Math.sin(t * 3 - i * 0.6) * 0.18; });
    };
  },

  // Silver jetpack on shoulder straps, with flickering flames.
  jetpack(c, prof) {
    const metal = mat(0xc9d2dc, { metalness: 0.8, roughness: 0.25 });
    const dark = mat(0x3b4250, { metalness: 0.5, roughness: 0.4 });
    const pack = new THREE.Group();
    pack.position.copy(onBack(prof, 0, 0.42, 0.08));
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.1), dark);
    pack.add(box);
    const flames = [];
    for (const s of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.2, 6, 16), metal);
      tank.position.set(s * 0.12, 0, -0.03);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.05, 16), dark);
      nozzle.position.set(s * 0.12, -0.18, -0.03);
      const fire = new THREE.Group();
      fire.position.set(s * 0.12, -0.2, -0.03);
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 12), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85 }));
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 12), new THREE.MeshBasicMaterial({ color: 0xfff1a0 }));
      outer.rotation.x = inner.rotation.x = Math.PI;
      outer.position.y = -0.12;
      inner.position.y = -0.07;
      fire.add(outer, inner);
      pack.add(tank, nozzle, fire);
      flames.push(fire);
    }
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), new THREE.MeshBasicMaterial({ color: 0x47e06b }));
    light.position.set(0, 0.07, -0.055);
    pack.add(light);
    c.add(pack);
    // Belt around the chest with a buckle in front.
    const belt = wrap(prof, 0.47, 0.42, () => 0.012, mat(0x3b4250, { roughness: 0.6 }), 0, Math.PI * 2, 2);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.065, 0.02), metal);
    buckle.position.copy(onFront(prof, 0, 0.445, 0.02));
    c.add(belt, buckle);
    return (t) => {
      flames.forEach((f, i) => {
        const k = 0.8 + 0.35 * Math.abs(Math.sin(t * 23 + i * 2.1)) + 0.15 * Math.sin(t * 41 + i);
        f.scale.set(1, k, 1);
      });
      light.visible = Math.sin(t * 5) > -0.3;
    };
  },
};
