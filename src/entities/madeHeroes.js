import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Heroes without a model file: shaped from simple round forms and painted here.
// They follow the same rules as the GLB heroes, so everything else works with them: one mesh with
// one picture, 1 high, feet on 0, looking at +z, eyes painted on the front (liveFace.js moves them).
//
// The picture is an atlas: the left half is the front and the back of the body as seen straight
// on (x -0.5..0.5, y 0..1), the right half holds plain colors for everything that is stuck on.

const S = 1024;
const HALF = S / 2;
const SWATCH = 8; // color fields per row in the right half

// ---------- atlas ----------

// extra: draws the lower right quarter itself (0..1 both ways, y down), for parts with a pattern.
function atlas(colors, front, back, extra) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const view = (draw, y0) => {
    g.save();
    g.beginPath();
    g.rect(0, y0, HALF, HALF);
    g.clip();
    g.translate(HALF / 2, y0 + HALF);
    g.scale(HALF, -HALF); // now in meters, y up
    draw(g);
    g.restore();
  };
  view(front, 0);
  view(back, HALF);
  const cell = HALF / SWATCH;
  colors.forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(HALF + (i % SWATCH) * cell, Math.floor(i / SWATCH) * cell, cell, cell);
  });
  if (extra) {
    g.save();
    g.translate(HALF, HALF);
    g.scale(HALF, HALF);
    extra(g);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

// Straight-on projection for the body: the side that looks forward reads the front picture.
function projectBody(geo) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  // Every triangle belongs to one side, so none stretches over both pictures.
  for (let i = 0; i < p.count; i += 3) {
    const back = n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2) < 0;
    for (let k = i; k < i + 3; k++) {
      uv[k * 2] = (Math.min(0.499, Math.max(-0.499, p.getX(k))) + 0.5) * 0.5;
      uv[k * 2 + 1] = ((1 - Math.min(0.998, Math.max(0.002, p.getY(k)))) * 0.5) + (back ? 0.5 : 0);
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// One plain color for a stuck-on part (or a ready uv: i is null).
function paint(geo, i) {
  if (i === null) return geo;
  const cell = 0.5 / SWATCH;
  const u = 0.5 + ((i % SWATCH) + 0.5) * cell;
  const v = (Math.floor(i / SWATCH) + 0.5) * cell;
  const uv = new Float32Array(geo.attributes.position.count * 2);
  for (let k = 0; k < uv.length; k += 2) { uv[k] = u; uv[k + 1] = v; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

const flat = (geo) => (geo.index ? geo.toNonIndexed() : geo);

// A round body from its outline [[radius, y], ...], smoothed.
function body(outline, squash = 0.92) {
  const curve = new THREE.CatmullRomCurve3(outline.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const pts = curve.getPoints(36).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const geo = new THREE.LatheGeometry(pts, 48);
  geo.scale(1, 1, squash);
  return flat(geo);
}

const ball = (r, [x, y, z], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0], seg = 18) => {
  const geo = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.65));
  geo.scale(sx, sy, sz);
  geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz);
  geo.translate(x, y, z);
  return flat(geo);
};
const tube = (points, r, seg = 10) => flat(new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 7));

// parts: [geometry, color number], the body already has its uv
function build(name, bodyGeo, parts, map, rough) {
  const geos = [projectBody(bodyGeo), ...parts.map(([geo, i]) => paint(geo, i))];
  const geo = mergeGeometries(geos.map((g) => { const c = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) c.setAttribute(k, g.attributes[k]); return c; }));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0 }));
  mesh.castShadow = true;
  const root = new THREE.Group();
  root.add(mesh);
  root.userData.model = name;
  return root;
}

// ---------- face ----------

const oval = (g, x, y, rx, ry, c, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };

// Big shiny cartoon eyes like the other heroes have: eye = [x, y, rx, ry] of the left one.
function face(g, [ex, ey, rx, ry], { iris, iris2, ink = '#2a1a12', cheek, mouth = 1, brow = null }) {
  for (const s of [1, -1]) {
    const x = ex * s;
    oval(g, x, ey, rx, ry, ink);
    oval(g, x, ey, rx * 0.9, ry * 0.9, '#ffffff');
    const px = x - s * -rx * 0.06;
    oval(g, px, ey - ry * 0.04, rx * 0.72, ry * 0.76, ink);
    const gr = g.createRadialGradient(px, ey - ry * 0.35, rx * 0.05, px, ey - ry * 0.1, rx * 0.68);
    gr.addColorStop(0, iris2);
    gr.addColorStop(1, iris);
    oval(g, px, ey - ry * 0.06, rx * 0.62, ry * 0.66, gr);
    oval(g, px, ey, rx * 0.36, ry * 0.42, '#0d0a14');
    oval(g, px - rx * 0.2, ey + ry * 0.3, rx * 0.24, ry * 0.24, '#ffffff');
    oval(g, px + rx * 0.24, ey - ry * 0.3, rx * 0.12, ry * 0.12, 'rgba(255,255,255,.85)');
    if (cheek) oval(g, x * 1.5, ey - ry * 1.3, 0.044, 0.027, cheek);
    if (brow) {
      g.strokeStyle = brow;
      g.lineWidth = 0.022;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - s * rx * -0.95, ey + ry * 1.5);
      g.lineTo(x - s * rx * 0.75, ey + ry * 1.18);
      g.stroke();
    }
  }
  // A happy mouth with a little tongue
  const my = ey - ry * 1.12;
  const w = 0.058 * mouth;
  g.fillStyle = '#6b1a22';
  g.strokeStyle = ink;
  g.lineWidth = 0.009;
  g.beginPath();
  g.moveTo(-w, my);
  g.quadraticCurveTo(0, my - 0.018, w, my);
  g.quadraticCurveTo(w * 0.9, my - 0.078 * mouth, 0, my - 0.078 * mouth);
  g.quadraticCurveTo(-w * 0.9, my - 0.078 * mouth, -w, my);
  g.fill();
  g.stroke();
  oval(g, 0, my - 0.058 * mouth, w * 0.5, 0.018 * mouth, '#ff7d86');
}

const shade = (g, a, b, top = 1, bottom = 0) => {
  const gr = g.createLinearGradient(0, top, 0, bottom);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  g.fillStyle = gr;
  g.fillRect(-0.5, 0, 1, 1);
};

// ---------- BEE ----------

export const BEE_EYE = [-0.135, 0.585, 0.077, 0.088];
function bee() {
  const coat = (g, withFace) => {
    shade(g, '#ffc414', '#ff9c00');
    // Dark bands around the belly, bent like the body
    g.lineCap = 'butt';
    for (const [y, w] of [[0.335, 0.075], [0.185, 0.07]]) {
      g.strokeStyle = '#3b2418';
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(-0.52, y + 0.045);
      g.quadraticCurveTo(0, y - 0.05, 0.52, y + 0.045);
      g.stroke();
    }
    if (!withFace) { oval(g, 0, 0.62, 0.2, 0.13, 'rgba(255,255,255,.16)'); return; }
    oval(g, 0, 0.545, 0.265, 0.165, '#ffdb6b');
    face(g, BEE_EYE, { iris: '#c65a08', iris2: '#ffb52e', cheek: 'rgba(255,110,90,.55)' });
  };
  const map = atlas(['#3b2418', '#ffc828', '#e6f7ff', '#fff6d8', '#ff8f1f', '#bfe6ff'], (g) => coat(g, true), (g) => coat(g, false));
  const shape = body([[0, 0.035], [0.17, 0.045], [0.3, 0.12], [0.355, 0.26], [0.345, 0.42], [0.325, 0.56], [0.28, 0.7], [0.18, 0.8], [0, 0.835]]);
  const parts = [];
  for (const s of [-1, 1]) {
    // Two round wings on the back, the big one up
    parts.push([ball(0.2, [s * 0.37, 0.66, -0.2], [1.1, 0.74, 0.16], [0, s * -0.35, s * 0.55]), 2]);
    parts.push([ball(0.17, [s * 0.37, 0.663, -0.185], [1.02, 0.62, 0.14], [0, s * -0.35, s * 0.55]), 5]);
    parts.push([ball(0.14, [s * 0.36, 0.43, -0.21], [1.1, 0.7, 0.17], [0, s * -0.3, s * -0.2]), 2]);
    // Feelers
    parts.push([tube([[s * 0.085, 0.78, 0.06], [s * 0.12, 0.89, 0.1], [s * 0.2, 0.935, 0.12]], 0.0145), 0]);
    parts.push([ball(0.042, [s * 0.212, 0.945, 0.125]), 4]);
    // Arms and feet
    parts.push([ball(0.075, [s * 0.362, 0.37, 0.1], [0.82, 1.2, 0.9], [0, 0, s * 0.45]), 0]);
    parts.push([ball(0.098, [s * 0.145, 0.058, 0.085], [1, 0.6, 1.32]), 0]);
    parts.push([ball(0.05, [s * 0.1, 0.4, 0.275], [1.1, 1, 0.6]), 3]); // fluffy collar
    parts.push([ball(0.05, [s * 0.2, 0.43, 0.235], [1.1, 1, 0.6]), 3]);
  }
  parts.push([ball(0.055, [0, 0.39, 0.29], [1.1, 1, 0.6]), 3]);
  parts.push([flat(new THREE.ConeGeometry(0.05, 0.17, 18).rotateX(-Math.PI / 2 - 0.35).translate(0, 0.2, -0.37)), 0]); // sting
  return build('player_bee', shape, parts, map, 0.34);
}

// ---------- CUPCAKE KING ----------

export const CAKE_EYE = [-0.14, 0.475, 0.078, 0.084];
function cupcake() {
  const side = (g, withFace) => {
    shade(g, '#ffd7a0', '#eda860');
    // The paper cup: pink pleats with a wavy edge
    const n = 14;
    for (let i = 0; i < n; i++) {
      const at = (k) => Math.sin(((k / n) - 0.5) * Math.PI) * 0.5; // pleats get narrow toward the sides
      g.fillStyle = i % 2 ? '#ff5f97' : '#ff8db6';
      const x0 = at(i);
      const x1 = at(i + 1);
      g.beginPath();
      g.moveTo(x0, 0);
      g.lineTo(x0, 0.285);
      g.quadraticCurveTo((x0 + x1) / 2, 0.335, x1, 0.285);
      g.lineTo(x1, 0);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < n; i++) { const x = Math.sin((((i + 0.5) / n) - 0.5) * Math.PI) * 0.5; g.beginPath(); g.arc(x, 0.262, 0.011, 0, 7); g.fill(); }
    if (withFace) face(g, CAKE_EYE, { iris: '#8c1f5c', iris2: '#ff7fb5', cheek: 'rgba(255,80,110,.55)', brow: '#7a3b1c' });
  };
  const map = atlas(
    ['#fff4f8', '#ffc2dc', '#e8203a', '#3fae4c', '#ffd24a', '#ff5f97', '#59c9f5', '#8be06a', '#b883ff', '#fff0a8', '#ff8f1f'],
    (g) => side(g, true), (g) => side(g, false),
  );
  const shape = body([[0, 0.03], [0.21, 0.035], [0.255, 0.06], [0.3, 0.2], [0.345, 0.33], [0.36, 0.42], [0.35, 0.53], [0.3, 0.61], [0.15, 0.65], [0, 0.66]]);
  const parts = [];
  // Three rolls of cream, each a little smaller, with drips over the forehead
  for (const [y, R, r, c] of [[0.615, 0.262, 0.094, 0], [0.715, 0.178, 0.083, 1], [0.8, 0.095, 0.072, 0]]) {
    const geo = new THREE.TorusGeometry(R, r, 12, 48).rotateX(Math.PI / 2 + 0.07);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { // waves, so it looks squeezed out of a bag
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.045 * Math.sin(a * 9 + y * 40);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) + 0.008 * Math.sin(a * 9), p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    parts.push([flat(geo.translate(0, y, 0)), c]);
  }
  parts.push([ball(0.2, [0, 0.7, 0], [1, 0.8, 1]), 0]);
  for (const [x, y, z, h] of [[-0.27, 0.56, 0.18, 1.5], [0.285, 0.555, 0.15, 1.2], [0.03, 0.575, 0.325, 0.75]]) parts.push([ball(0.05, [x, y, z], [1, h, 0.75]), 0]);
  // Cherry with a stalk, and a small golden crown around it
  parts.push([ball(0.066, [0, 0.905, 0]), 2]);
  parts.push([tube([[0, 0.96, 0], [0.02, 0.985, 0], [0.05, 0.998, 0.01]], 0.008), 3]);
  const crown = new THREE.CylinderGeometry(0.098, 0.084, 0.05, 30, 1, true);
  const inner = crown.clone();
  inner.scale(0.9, 1, 0.9);
  parts.push([flat(crown.translate(0, 0.865, 0)), 4]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    parts.push([flat(new THREE.ConeGeometry(0.027, 0.062, 10).translate(Math.sin(a) * 0.094, 0.915, Math.cos(a) * 0.094)), 4]);
    parts.push([ball(0.0125, [Math.sin(a) * 0.094, 0.948, Math.cos(a) * 0.094], undefined, undefined, 10), 5]);
  }
  // Sprinkles on the cream
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4;
    const low = i % 3;
    const [y, R, r] = [[0.615, 0.262, 0.094], [0.715, 0.178, 0.083], [0.8, 0.095, 0.072]][low];
    const up = 0.35 + ((i * 37) % 10) / 14;
    const d = R + Math.cos(up) * r * 1.02;
    const geo = new THREE.CapsuleGeometry(0.0085, 0.026, 2, 5).rotateZ(i * 1.3).rotateX(0.5).rotateY(a);
    parts.push([flat(geo.translate(Math.sin(a) * d, y + Math.sin(up) * r * 1.02, Math.cos(a) * d)), 5 + (i % 5)]);
  }
  for (const s of [-1, 1]) {
    parts.push([ball(0.082, [s * 0.375, 0.335, 0.09], [0.8, 1.2, 0.9], [0, 0, s * 0.5]), 10]);
    parts.push([ball(0.1, [s * 0.14, 0.05, 0.1], [1, 0.58, 1.3]), 10]);
  }
  return build('player_cupcake', shape, parts, map, 0.42);
}

// ---------- FOX ----------

export const FOX_EYE = [-0.148, 0.592, 0.078, 0.088];
const FUR = { light: '#ff9a35', deep: '#ea6a17', cream: '#fff8ec', sock: '#7a3a1e', ear: '#ffb5a8' };

// uv into the pattern quarter: strip from x0 to x1, v running down
const strip = (geo, x0, x1, at) => {
  const p = geo.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [a, b] = at(p.getX(i), p.getY(i), p.getZ(i), i);
    uv[i * 2] = 0.5 + 0.5 * (x0 + (x1 - x0) * (0.06 + 0.88 * a));
    uv[i * 2 + 1] = 0.5 + 0.5 * (0.01 + 0.98 * Math.min(1, Math.max(0, b)));
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
};

// A thick tail along a curve: round, fullest past the middle, with a pointed tip.
function brush(points, fat) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const [NT, NA] = [24, 16];
  const frames = curve.computeFrenetFrames(NT, false);
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= NT; i++) {
    const t = i / NT;
    const c = curve.getPointAt(t);
    const r = fat * (t < 0.58 ? 0.42 + 0.58 * Math.sin((t / 0.58) * Math.PI / 2) : Math.max(0, Math.cos(((t - 0.58) / 0.42) * Math.PI / 2)) ** 0.8);
    for (let j = 0; j <= NA; j++) {
      const a = (j / NA) * Math.PI * 2;
      const v = c.clone().addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
      pos.push(v.x, v.y, v.z);
      uv.push(0.5 + 0.25 * (j / NA), 0.5 + 0.5 * (0.01 + 0.98 * t));
    }
  }
  for (let i = 0; i < NT; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j; const b = a + NA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return flat(geo);
}

function fox() {
  const coat = (g, withFace) => {
    shade(g, FUR.light, FUR.deep, 0.9, 0.05);
    if (!withFace) return;
    // Cream: the cheeks around the snout, and the belly
    g.fillStyle = FUR.cream;
    g.beginPath();
    g.ellipse(0, 0.19, 0.225, 0.2, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(0, 0.6);
    for (const s of [1, -1]) {
      if (s < 0) g.moveTo(0, 0.6);
      g.bezierCurveTo(s * 0.05, 0.6, s * 0.06, 0.5, s * 0.14, 0.495);
      g.bezierCurveTo(s * 0.22, 0.49, s * 0.25, 0.53, s * 0.5, 0.63);
      g.lineTo(s * 0.5, 0.41);
      g.bezierCurveTo(s * 0.3, 0.42, s * 0.2, 0.345, 0, 0.345);
      g.closePath();
    }
    g.fill();
    // a soft shadow where the chin ends
    g.strokeStyle = 'rgba(190,110,50,.28)';
    g.lineWidth = 0.014;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-0.17, 0.372);
    g.quadraticCurveTo(0, 0.318, 0.17, 0.372);
    g.stroke();
    for (const s of [1, -1]) oval(g, s * 0.125, 0.735, 0.038, 0.019, FUR.cream, s * -0.15);
    face(g, FOX_EYE, { iris: '#7a3210', iris2: '#f09a3c', cheek: 'rgba(255,120,90,.5)', mouth: 0.95 });
  };
  const map = atlas([FUR.sock, '#2a1712', FUR.cream, FUR.ear, FUR.deep], (g) => coat(g, true), (g) => coat(g, false), (g) => {
    // tail: orange with a white tip, the edge in points
    g.fillStyle = FUR.deep;
    g.fillRect(0, 0, 1, 1);
    const tail = g.createLinearGradient(0, 0, 0, 0.7);
    tail.addColorStop(0, FUR.deep);
    tail.addColorStop(1, FUR.light);
    g.fillStyle = tail;
    g.fillRect(0, 0, 0.5, 1);
    g.fillStyle = FUR.cream;
    g.beginPath();
    g.moveTo(0, 1);
    for (let k = 0; k <= 12; k++) g.lineTo((k / 12) * 0.5, k % 2 ? 0.58 : 0.7);
    g.lineTo(0.5, 1);
    g.fill();
    // arms (0.5..0.75) and ears (0.75..1): dark toward the tip
    for (const [x, from, to] of [[0.5, 0.5, 0.72], [0.75, 0.55, 0.75]]) {
      const gr = g.createLinearGradient(0, from, 0, to);
      gr.addColorStop(0, x < 0.7 ? '#f07a20' : FUR.light);
      gr.addColorStop(1, FUR.sock);
      g.fillStyle = gr;
      g.fillRect(x, 0, 0.25, 1);
    }
  });

  // Body with a little snout pushed out of it; the seam is at the back, under the tail
  const line = new THREE.CatmullRomCurve3([[0, 0.04], [0.2, 0.048], [0.315, 0.11], [0.372, 0.235], [0.368, 0.38], [0.345, 0.52], [0.302, 0.65], [0.23, 0.76], [0.13, 0.825], [0, 0.848]].map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const SEG = 54;
  const egg = new THREE.LatheGeometry(line.getPoints(34).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), SEG, Math.PI).scale(1, 1, 0.92);
  const p = egg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    if (z > 0) p.setZ(i, z + 0.082 * Math.exp(-((x / 0.112) ** 2) - ((y - 0.512) / 0.075) ** 2) + 0.014 * Math.exp(-(((Math.abs(x) - 0.148) / 0.07) ** 2) - ((y - 0.592) / 0.08) ** 2));
  }
  egg.computeVertexNormals();
  const n = egg.attributes.normal;
  const row = egg.attributes.position.count / (SEG + 1);
  for (let j = 0; j < row; j++) { // both edges of the seam get one normal
    const a = new THREE.Vector3().fromBufferAttribute(n, j).add(new THREE.Vector3().fromBufferAttribute(n, SEG * row + j)).normalize();
    n.setXYZ(j, a.x, a.y, a.z);
    n.setXYZ(SEG * row + j, a.x, a.y, a.z);
  }

  const parts = [];
  parts.push([ball(0.036, [0, 0.553, 0.372], [1.3, 0.88, 0.85]), 1]); // nose
  const cone = [[0, 0], [0.1, 0.002], [0.112, 0.04], [0.098, 0.12], [0.064, 0.2], [0.028, 0.255], [0, 0.27]];
  const earOf = (k) => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(cone.map(([r, y]) => new THREE.Vector3(r * k, y * k, 0)), false, 'centripetal').getPoints(11).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), 18);
  const tuft = (len, rad) => new THREE.LatheGeometry(
    new THREE.CatmullRomCurve3([[0, 0], [rad, len * 0.18], [rad * 0.72, len * 0.55], [rad * 0.28, len * 0.86], [0, len]].map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal')
      .getPoints(10).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)), 14);
  for (const s of [-1, 1]) {
    const place = (geo) => flat(geo.rotateZ(s * -0.34).rotateY(s * 0.12).translate(s * 0.185, 0.728, 0.01));
    const ear = earOf(1).scale(1, 1, 0.52);
    parts.push([place(strip(ear, 0.75, 1, (x, y) => [0.5, y / 0.27])), null]);
    parts.push([place(earOf(0.72).scale(0.95, 1, 0.4).translate(0, 0.022, 0.034)), 3]);
    parts.push([ball(0.036, [s * 0.165, 0.772, 0.048], [0.85, 0.95, 0.36], [0, s * 0.12, s * -0.45]), 2]); // fluff
    // Pointed cheek fur tufts curving outward from the face
    parts.push([flat(tuft(0.115, 0.042).scale(1, 1, 0.58).rotateZ(s * -1.32).rotateY(s * -0.28).translate(s * 0.305, 0.482, 0.105)), 2]);
    parts.push([flat(tuft(0.095, 0.035).scale(1, 1, 0.55).rotateZ(s * -1.58).rotateY(s * -0.24).translate(s * 0.312, 0.432, 0.112)), 2]);
    // Arms and feet with dark socks
    const arm = ball(0.076, [0, 0, 0], [0.82, 1.75, 0.86], [0, 0, 0], 22);
    strip(arm, 0.5, 0.75, (x, y) => [0.5, 0.5 - y / 0.266]);
    parts.push([arm.rotateZ(s * 0.5).translate(s * 0.392, 0.31, 0.05), null]);
    parts.push([ball(0.1, [s * 0.15, 0.055, 0.075], [1, 0.62, 1.3]), 0]);
  }
  parts.push([brush([[0, 0.17, -0.27], [0.17, 0.12, -0.41], [0.32, 0.22, -0.43], [0.365, 0.42, -0.37], [0.32, 0.6, -0.32], [0.27, 0.7, -0.31]], 0.124), null]);
  return build('player_fox', flat(egg), parts, map, 0.3);
}

export const madeHeroes = { player_bee: bee, player_cupcake: cupcake, player_fox: fox };
