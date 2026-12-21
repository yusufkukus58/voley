// Turns a front view picture (here the penguin in resimler/) into public/models/player_penguin.glb. Not part of the game: copy it to src/, import it in the dev page, call make() then save() (needs a small local receiver on port 5199).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// The picture in 1932 px wide coordinates: feet at 1671, 1338 px high, middle at 966.
const PIC = { w: 1932, cx: 966, foot: 1671, h: 1338 };
const X = (px) => (px - PIC.cx) / PIC.h;
const Y = (py) => (PIC.foot - py) / PIC.h;
const Q = 768; // one picture of the atlas: A front · B front without beak and scarf ends · C back · D colors
const SQ = 0.93;

// ---------- pictures ----------
async function frontPicture() {
  const img = new Image();
  img.src = '/resimler/Gemini_Generated_Image_1beb72d22c2e6861.jpeg';
  await img.decode();
  const k = img.naturalWidth / PIC.w;
  const cv = document.createElement('canvas');
  cv.width = cv.height = Q;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, (PIC.cx - PIC.h / 2) * k, (PIC.foot - PIC.h) * k, PIC.h * k, PIC.h * k, 0, 0, Q, Q);
  // White room around the figure: found from the border inward, then filled with the colors of the edge
  const im = g.getImageData(0, 0, Q, Q);
  const d = im.data;
  const bg = new Uint8Array(Q * Q);
  const todo = [];
  const test = (i) => {
    if (bg[i]) return;
    const [r, gg, b] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
    if (Math.min(r, gg, b) > 110 && Math.max(r, gg, b) - Math.min(r, gg, b) < 16) { bg[i] = 1; todo.push(i); }
  };
  for (let i = 0; i < Q; i++) { test(i * Q); test(i * Q + Q - 1); if (i < Q * 0.3 || i > Q * 0.7) test(i); test((Q - 1) * Q + i); }
  while (todo.length) {
    const i = todo.pop();
    const x = i % Q;
    if (x > 0) test(i - 1);
    if (x < Q - 1) test(i + 1);
    if (i >= Q) test(i - Q);
    if (i < Q * (Q - 1)) test(i + Q);
  }
  let empty = bg;
  for (let n = 0; n < 4; n++) { // the soft edge goes too
    const e = empty.slice();
    for (let i = Q; i < Q * (Q - 1); i++) if (empty[i - 1] || empty[i + 1] || empty[i - Q] || empty[i + Q]) e[i] = 1;
    empty = e;
  }
  for (let n = 0; n < 160; n++) {
    const was = empty.slice();
    for (let i = 0; i < Q * Q; i++) {
      if (!was[i]) continue;
      let c = 0, r = 0, gg = 0, b = 0;
      const x = i % Q;
      for (const j of [x > 0 ? i - 1 : -1, x < Q - 1 ? i + 1 : -1, i - Q, i + Q]) {
        if (j < 0 || j >= Q * Q || was[j]) continue;
        c++; r += d[j * 4]; gg += d[j * 4 + 1]; b += d[j * 4 + 2];
      }
      if (c) { d[i * 4] = r / c; d[i * 4 + 1] = gg / c; d[i * 4 + 2] = b / c; empty[i] = 0; }
    }
  }
  g.putImageData(im, 0, 0);
  return cv;
}

const u = (px) => ((px - PIC.cx) / PIC.h + 0.5) * Q;
const v = (py) => ((py - PIC.foot) / PIC.h + 1) * Q;
const copy = (src) => { const c = document.createElement('canvas'); c.width = c.height = Q; c.getContext('2d').drawImage(src, 0, 0); return c; };
// Puts `src` over `dst` only inside the soft shape
function patch(dst, src, shape, blur) {
  const c = copy(src);
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'destination-in';
  g.filter = `blur(${blur}px)`;
  g.fillStyle = '#000';
  g.beginPath(); shape(g); g.fill();
  dst.getContext('2d').drawImage(c, 0, 0);
}
const mirrored = (src) => { const c = document.createElement('canvas'); c.width = c.height = Q; const g = c.getContext('2d'); g.translate(Q, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; };
const pixel = (cv, px, py) => { const [r, g, b] = cv.getContext('2d').getImageData(u(px), v(py), 1, 1).data; return `rgb(${r},${g},${b})`; };

// Rows of small overlapping feathers: the lower back and the flippers
function feathers(g, color, width) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  const w = Q * 0.036;
  for (let row = 0, y = Q * 0.5; y < Q * 0.95; y += w * 0.85, row++) {
    for (let x = (row % 2) * w / 2 - w; x < Q + w; x += w) {
      const X0 = Math.abs(x / Q - 0.5);
      g.globalAlpha = X0 > 0.325 ? 0.75 : 0.2 * Math.max(0, 1 - X0 / 0.27); // flippers clearly, the back only a hint
      g.beginPath(); g.moveTo(x - w * 0.48, y); g.quadraticCurveTo(x - w * 0.42, y + w * 0.9, x, y + w * 1.15); g.quadraticCurveTo(x + w * 0.42, y + w * 0.9, x + w * 0.48, y); g.stroke();
    }
  }
  g.globalAlpha = 1;
}

async function atlas() {
  const A = await frontPicture();
  const M = mirrored(A);
  const B = copy(A);
  // scarf ends → clean belly, with the light of this side
  { const g = M.getContext('2d'); g.fillStyle = 'rgba(120,96,70,.07)'; g.fillRect(0, 0, Q, Q); }
  patch(B, M, (g) => g.rect(u(1010), v(1040), u(1330) - u(1010), v(1350) - v(1040)), 13);
  const cream = copy(A);
  { const g = cream.getContext('2d'); g.fillStyle = pixel(A, 966, 860); g.fillRect(0, 0, Q, Q); }
  patch(B, cream, (g) => g.ellipse(u(966), v(758), 78, 40, 0, 0, 7), 4); // beak
  // Back: every row has the color of the figure's edge at that height, so no seam shows
  const C = copy(A);
  {
    const g = C.getContext('2d');
    const px = B.getContext('2d').getImageData(0, 0, Q, Q).data;
    const rows = [];
    for (let y = 0; y < Q; y++) {
      const R = radius(1 - y / Q);
      const got = [];
      for (const s of [-1, 1]) for (const f of [0.95, 0.975, 0.99]) {
        const i = (y * Q + Math.round((0.5 + s * R * f) * (Q - 1))) * 4;
        const c = [px[i], px[i + 1], px[i + 2]];
        if (Math.max(...c) - Math.min(...c) < 40 && Math.max(...c) < 120 && (y < Q * 0.36 || y > Q * 0.53) && y > Q * 0.02 && y < Q * 0.93) got.push(c);
      }
      rows.push(got.length ? [0, 1, 2].map((k) => got.reduce((t, c) => t + c[k], 0) / got.length) : null);
    }
    for (let y = 0; y < Q; y++) {
      const sum = [0, 0, 0]; let n = 0;
      for (let span = 40; !n; span += 20) for (let k = Math.max(0, y - span); k <= Math.min(Q - 1, y + span); k++) if (rows[k]) { n++; rows[k].forEach((c, j) => { sum[j] += c; }); }
      g.fillStyle = `rgb(${sum.map((c, j) => Math.round(c / n * 0.6 + [62, 62, 68][j] * 0.4))})`;
      g.fillRect(0, y, Q, 1);
    }
  }
  {
    const g = C.getContext('2d');
    const sh = g.createLinearGradient(0, Q * 0.5, 0, Q * 0.62);
    sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, Q * 0.5, Q, Q * 0.12);
    // The front melts into these colors toward its edge, so the side shows no line
    const b = B.getContext('2d');
    const im = b.getImageData(0, 0, Q, Q), d = im.data;
    const c = g.getImageData(0, 0, Q, Q).data;
    for (let y = 0; y < Q; y++) {
      const R = Math.max(0.001, radius(1 - y / Q));
      for (let x = 0; x < Q; x++) {
        const t = THREE.MathUtils.smoothstep(Math.abs((x + 0.5) / Q - 0.5) / R, 0.84, 0.985);
        const i = (y * Q + x) * 4;
        if (!t || d[i] > 125) continue; // only the dark coat
        for (let k = 0; k < 3; k++) d[i + k] += (c[i + k] - d[i + k]) * t;
      }
    }
    b.putImageData(im, 0, 0);
    feathers(g, 'rgba(190,200,230,.13)', 1.4);
  }
  // Scarf: only its red, the clean left half twice, on a red ground. Below it plain colors.
  const D = copy(A);
  {
    const g = D.getContext('2d', { willReadFrequently: true });
    const w = copy(A).getContext('2d').getImageData(0, 0, Q, Q);
    const im = g.getImageData(0, 0, Q, Q);
    for (let y = 0; y < Q; y++) for (let x = 0; x < Q; x++) {
      const i = (y * Q + x) * 4, j = (y * Q + (x < Q / 2 ? x : Q - 1 - x)) * 4;
      const red = w.data[j] > w.data[j + 1] * 1.9 && w.data[j] > 90;
      for (let k = 0; k < 3; k++) im.data[i + k] = red ? w.data[j + k] : [164, 38, 42][k];
    }
    g.putImageData(im, 0, 0);
    const feet = g.createLinearGradient(0, Q * 0.8, 0, Q);
    feet.addColorStop(0, '#ffc04a'); feet.addColorStop(0.45, '#f3a32b'); feet.addColorStop(1, '#b8620f');
    g.fillStyle = feet; g.fillRect(0, Q * 0.8, Q / 2, Q * 0.2);
    g.fillStyle = '#b5302f'; g.fillRect(Q / 2, Q * 0.8, Q / 2, Q * 0.2);
  }
  const all = document.createElement('canvas');
  all.width = all.height = Q * 2;
  const g = all.getContext('2d');
  g.filter = 'brightness(.85) contrast(1.36) saturate(1.1)'; // the game's sun is stronger than the picture's
  g.drawImage(A, 0, 0); g.drawImage(B, Q, 0); g.drawImage(C, 0, Q); g.drawImage(D, Q, Q);
  const small = document.createElement('canvas');
  small.width = small.height = 1024;
  const o = small.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(all, 0, 0, 1024, 1024);
  { // a deeper black for the coat only (as dark as the panda's); eyes, fur and scarf keep theirs
    const im = o.getImageData(0, 0, 1024, 1024), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const top = Math.max(d[i], d[i + 1], d[i + 2]);
      const k = 0.5 + 0.5 * THREE.MathUtils.smoothstep(top, 40, 130);
      if (top - Math.min(d[i], d[i + 1], d[i + 2]) < 40) for (let j = 0; j < 3; j++) d[i + j] *= k;
    }
    o.putImageData(im, 0, 0);
  }
  return { all, small }; // the relief is read from the big one
}

// ---------- shapes ----------
const OUT = [[0, 1612], [150, 1604], [238, 1580], [301, 1552], [366, 1495], [414, 1400], [428, 1300], [416, 1200], [386, 1090], [358, 1000], [352, 920], [370, 850], [391, 770], [388, 700], [366, 600], [324, 500], [243, 420], [152, 370], [70, 342], [0, 333]]
  .map(([r, py]) => new THREE.Vector2(r / PIC.h, Y(py)));
const line = new THREE.CatmullRomCurve3(OUT.map((p) => new THREE.Vector3(p.x, p.y, 0)), false, 'centripetal').getPoints(38);
const radius = (y) => { for (let i = 1; i < line.length; i++) if (line[i].y >= y) { const [a, b] = [line[i - 1], line[i]]; return a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y || 1)); } return 0; };
const skin = (x, y) => SQ * Math.sqrt(Math.max(0.0001, radius(y) ** 2 - x * x));
// How far the face stands out: glassy eyes, round cheeks, a little muzzle
const puff = (x, y) => {
  let d = 0.013 * Math.exp(-(((Math.abs(x) - 0.205) / 0.06) ** 2) - ((y - 0.655) / 0.055) ** 2) + 0.01 * Math.exp(-((x / 0.085) ** 2) - ((y - 0.675) / 0.05) ** 2);
  const e = ((Math.abs(x) - 0.14) / 0.06) ** 2 + ((y - 0.739) / 0.065) ** 2;
  if (e < 1) d += 0.016 * Math.sqrt(1 - e);
  return d;
};
const ringY = (x) => 0.545 - 0.06 * Math.max(0, 1 - (x / 0.317) ** 2);

const WIDE = 1.08, DEEP = 1.12; // the other heroes are rounder than the picture
const FRONT = 0, CLEAN = 1, DARK = 2;
const ORANGE = (x, y) => [3, 0.25, 0.985 - Math.min(1, Math.max(0, y / 0.088)) * 0.17];
const RED = () => [3, 0.75, 0.9];
// Gives every triangle its picture by where it looks
function skinned(geo, kind) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const back = n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2) < -0.02;
    for (let k = i; k < i + 3; k++) {
      const [q, a, b] = typeof kind === 'function' ? kind(p.getX(k), p.getY(k), p.getZ(k), back)
        : [back ? 2 : kind, Math.min(0.995, Math.max(0.005, p.getX(k) + 0.5)), Math.min(0.995, Math.max(0.005, 1 - p.getY(k)))];
      uv[k * 2] = ((q % 2) + a) / 2;
      uv[k * 2 + 1] = ((q >> 1) + b) / 2;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const ball = (s, at, rot = [0, 0, 0], seg = 22) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)).scale(...s).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot))).translate(...at);

function ring() {
  const NU = 60, NV = 15;
  const pos = [], idx = [];
  for (let i = 0; i <= NU; i++) {
    const a = (i / NU) * Math.PI * 2;
    for (let j = 0; j <= NV; j++) {
      const b = (j / NV) * Math.PI * 2;
      const out = Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** 0.6;
      const up = Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** 0.75;
      // four soft ribs on the outside, and folds that wander around the neck
      const rib = out > 0 ? 0.0045 * Math.cos((up * 2 + 0.5) * Math.PI * 2) * out : 0;
      const r = 0.272 + 0.043 * out + rib + 0.004 * out * Math.sin(a * 5 + up * 2.2) + 0.003 * out * Math.sin(a * 9 + 1);
      const x = Math.sin(a) * r;
      const c2 = Math.cos(a) ** 2;
      pos.push(x, 0.545 - 0.06 * c2 + up * (0.063 - 0.013 * c2), Math.cos(a) * r * SQ);
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return finish(pos, idx);
}
function finish(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// A cloth end lying on the belly. rows: [py, left px, right px]
function strap(rows, thick, lift) {
  const NU = 10, NV = 18;
  const pos = [], idx = [];
  for (let j = 0; j <= NV; j++) {
    const t = (j / NV) * (rows.length - 1);
    const i = Math.min(rows.length - 2, Math.floor(t));
    const [py, l, r] = rows[i].map((a, k) => a + (rows[i + 1][k] - a) * (t - i));
    for (let k = 0; k <= NU; k++) {
      const w = k / NU;
      const x = X(l + (r - l) * w);
      const y = Y(py);
      const edge = Math.min(1, Math.min(w, 1 - w) * 7, (1 - Math.abs(j / NV * 2 - 1)) * 8);
      const round = Math.sqrt(1 - (1 - edge) ** 2);
      // over the ring it rides on top of it
      const dy = Math.abs(y - ringY(x)) / 0.075;
      const over = dy < 1 ? SQ * Math.sqrt(0.318 ** 2 - x * x) * 1 + lift : 0;
      const on = THREE.MathUtils.smoothstep(1 - dy, 0, 0.45);
      const base = skin(x, y);
      pos.push(x, y, Math.max(base, base + (over - base) * on) - 0.006 - 0.02 * on + (thick + 0.006 + 0.02 * on) * round * (1 + 0.1 * Math.cos(w * Math.PI * 8)) + 0.004 * Math.sin(t * 2.1 + w * 2) * round);
    }
  }
  for (let j = 0; j < NV; j++) for (let k = 0; k < NU; k++) { const a = j * (NU + 1) + k, b = a + NU + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return finish(pos, idx);
}
const thread = (px, py0, py1, lean, r = 0.0098) => {
  const pts = [0, 0.5, 1].map((t) => { const x = X(px + lean * t), y = Y(py0 + (py1 - py0) * t); return new THREE.Vector3(x, y, skin(x, y) + 0.008); });
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 7, r, 5);
  { // two strands wound around each other
    const p = tube.attributes.position, n = tube.attributes.normal;
    for (let i = 0; i < p.count; i++) { const row = Math.floor(i / 6), k = i % 6; const d = r * 0.13 * Math.cos((k / 5) * Math.PI * 4 + row * 1.6); p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); }
    tube.computeVertexNormals();
  }
  return [tube, ball([r * 1.15, r * 1.3, r * 1.15], pts[2].toArray(), [0, 0, 0], 6)];
};

// The scarf's picture goes around evenly instead of smearing at the sides
const KNIT = (x, y, z) => {
  const a = Math.atan2(x, Math.abs(z) / SQ);
  const xp = 0.296 * (0.45 * Math.sin(a) + 0.55 * a / (Math.PI / 2));
  const c2 = Math.cos(a) ** 2;
  const yp = ringY(xp) + (y - (0.545 - 0.06 * c2)) * 0.82;
  return [3, xp + 0.5, 1 - yp];
};
const BEAK = (x, y) => [0, 0.5 + x * 0.82, 1 - (Y(752) + (y - Y(752)) * 0.7)];
export function shape() {
  const SEG = 56;
  const lathe = new THREE.LatheGeometry(line.map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), SEG, Math.PI).scale(1, 1, SQ);
  {
    const p = lathe.attributes.position, n = lathe.attributes.normal;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) { const d = puff(p.getX(i), p.getY(i)); p.setXYZ(i, p.getX(i) + n.getX(i) * d * 0.3, p.getY(i), p.getZ(i) + d); }
    lathe.computeVertexNormals();
    const rows = line.length;
    for (let j = 0; j < rows; j++) { // close the seam on the back
      const a = new THREE.Vector3().fromBufferAttribute(n, j).add(new THREE.Vector3().fromBufferAttribute(n, SEG * rows + j)).normalize();
      n.setXYZ(j, ...a); n.setXYZ(SEG * rows + j, ...a);
    }
    for (let i = 0; i <= SEG; i++) { n.setXYZ(i * rows, 0, -1, 0); n.setXYZ(i * rows + rows - 1, 0, 1, 0); }
  }
  const parts = [skinned(lathe, CLEAN), skinned(ring(), KNIT)];
  parts.push(skinned(strap([[1070, 1056, 1128], [1130, 1054, 1128], [1198, 1052, 1126]], 0.014, 0), FRONT));
  parts.push(skinned(strap([[922, 1086, 1212], [960, 1090, 1238], [1010, 1106, 1246], [1080, 1120, 1250], [1160, 1134, 1264], [1252, 1146, 1277]], 0.026, 0.004), FRONT));
  for (const [x, l] of [[1163, 1], [1192, 3], [1221, 3], [1249, 4], [1274, 6]]) parts.push(...thread(x, 1240, 1306, l).map((g) => skinned(g, RED)));
  for (const [x, l] of [[1066, -8], [1094, 0], [1119, 6]]) parts.push(...thread(x, 1188, 1250, l, 0.0085).map((g) => skinned(g, RED)));
  // Beak: round at the face, narrower toward the tip
  for (const [w, h, d, at, droop] of [[0.053, 0.026, 0.06, 0.6705, 0], [0.067, 0.034, 0.082, 0.6965, 0.012]]) { // lower, upper
    const beak = ball([w, h, d], [0, 0, 0], [0, 0, 0], 18);
    const p = beak.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = Math.max(0, p.getZ(i) / d);
      // a ridge along the top, corners that smile
      const ridge = droop ? 0.005 * Math.exp(-((p.getX(i) / 0.016) ** 2)) * Math.max(0, p.getY(i) / h) : 0;
      p.setXYZ(i, p.getX(i) * (1 - 0.3 * t * t), p.getY(i) * (1 - 0.15 * t) - droop * t * t + ridge + 0.5 * p.getX(i) ** 2 / w * 0.12, p.getZ(i));
    }
    beak.computeVertexNormals();
    parts.push(skinned(beak.translate(0, at, skin(0, at) + 0.0), BEAK));
  }
  for (const s of [-1, 1]) {
    // Flippers: flat, wide in the middle
    const arm = ball([0.06, 0.172, 0.036], [0, 0, 0], [0, 0, 0], 20);
    const p = arm.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 0.172; const root = Math.max(0, t) ** 2; p.setX(i, p.getX(i) * (1 + 0.18 * t) + s * 0.016 * (1 - t * t)); p.setZ(i, p.getZ(i) * (1 + 0.9 * root)); /* a thick shoulder */ }
    arm.computeVertexNormals();
    arm.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.1, s * -0.18, s * 0.58))).translate(s * 0.322, 0.374, 0.01);
    {
      const n = arm.attributes.normal, q = new THREE.Vector3(), m = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const far = Math.hypot(x, z / SQ) - radius(y);
        const k = (1 - THREE.MathUtils.smoothstep(far, 0.0, 0.05)) * THREE.MathUtils.smoothstep(y, 0.3, 0.42);
        m.set(x, 0, z / SQ / SQ).normalize();
        q.set(n.getX(i), n.getY(i), n.getZ(i)).lerp(m, k).normalize();
        n.setXYZ(i, q.x, q.y, q.z);
      }
    }
    parts.push(skinned(arm, DARK));
    // Feet with three toes
    const foot = [ball([0.056, 0.05, 0.075], [0, 0.036, 0.01], [0.12, 0, 0], 12)];
    for (const a of [-1, 0, 1]) {
      foot.push(ball([0.028, 0.028, 0.064], [a * 0.052, 0.028, 0.07 + (a ? 0 : 0.02)], [0.1, a * 0.45, 0], 10)); // toe
      foot.push(ball([0.02, 0.021, 0.02], [a * 0.074, 0.022, 0.115 + (a ? 0 : 0.028)], [0, 0, 0], 8)); // its round tip
      if (a) foot.push(ball([0.026, 0.012, 0.05], [a * 0.028, 0.02, 0.07], [0.12, a * 0.25, 0], 8)); // web
    }
    for (const g of foot) parts.push(skinned(g.rotateY(s * 0.22).translate(s * 0.163, 0.002, 0.085), ORANGE));
  }
  parts.push(skinned(ball([0.07, 0.026, 0.1], [0, 0.135, -0.275], [0.55, 0, 0], 12), DARK)); // tail
  const done = mergeVertices(mergeGeometries(parts.map((g) => { const c = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) c.setAttribute(k, g.attributes[k]); return c; })), 1e-5);
  done.scale(WIDE, 1, DEEP);
  done.computeBoundingBox();
  const { min, max } = done.boundingBox;
  done.translate(0, -min.y, 0).scale(1, 1 / (max.y - min.y), 1);
  return done;
}

// The relief, read from the pictures themselves: stitches stand out, the light fur lies over the
// dark coat, feathers have edges.
function relief(cv) {
  const N = Q * 2;
  const read = (blur, draw) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.filter = blur ? `blur(${blur}px)` : 'none';
    if (draw) draw(g); else g.drawImage(cv, 0, 0);
    return g.getImageData(0, 0, N, N).data;
  };
  const sharp = read(0.6), soft = read(5);
  const lum = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  // where is fur, where is wool (soft masks)
  const mask = document.createElement('canvas'); mask.width = mask.height = N;
  { const g = mask.getContext('2d'); const im = g.createImageData(N, N); const raw = read(0);
    for (let i = 0; i < raw.length; i += 4) {
      const [R, G, B] = [raw[i], raw[i + 1], raw[i + 2]];
      im.data[i] = R > 140 && R - B < 120 ? 255 : 0;
      im.data[i + 1] = R > 80 && R > G * 1.8 && Math.abs(G - B) < 40 ? 255 : 0;
      im.data[i + 3] = 255;
    }
    // the eyes are smooth glass, not fur
    g.putImageData(im, 0, 0);
    g.fillStyle = '#f00';
    for (const q of [0, 1]) for (const e of [-1, 1]) { g.beginPath(); g.ellipse((q + 0.5 + e * 0.14) * Q, (1 - 0.739) * Q, 0.062 * Q, 0.067 * Q, 0, 0, 7); g.fill(); }
  }
  const M = read(2.5, (g) => g.drawImage(mask, 0, 0));
  const plume = read(0.8, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.save(); g.translate(0, Q); g.beginPath(); g.rect(0, 0, Q, Q); g.clip(); feathers(g, '#fff', 3); g.restore(); });
  const h = new Float32Array(N * N);
  for (let i = 0, k = 0; k < h.length; i += 4, k++) {
    const wool = M[i + 1] / 255;
    h[k] = (lum(sharp, i) - lum(soft, i)) * wool * 0.085 + (M[i] / 255) * 2.2 - (plume[i] / 255) * 0.9;
  }
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d');
  const im = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x;
    const dx = x > 0 && x < N - 1 ? h[k + 1] - h[k - 1] : 0;
    const dy = y > 0 && y < N - 1 ? h[k + N] - h[k - N] : 0;
    const l = Math.hypot(dx, dy, 2);
    im.data.set([127.5 - dx / l * 127.5, 127.5 + dy / l * 127.5, 127.5 + 2 / l * 127.5, 255], k * 4);
  }
  g.putImageData(im, 0, 0);
  const out = document.createElement('canvas'); out.width = out.height = 1024;
  const o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(c, 0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(out);
  t.flipY = false;
  t.anisotropy = 4;
  t.userData.mimeType = 'image/jpeg';
  return t;
}

// How shiny every part is (green: roughness): smooth coat, woolly scarf, wet eyes. A matte coat
// would take the light of the whole sky and turn its black into gray.
function shine(cv) {
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(cv, 0, 0, N, N);
  const im = g.getImageData(0, 0, N, N);
  for (let i = 0; i < im.data.length; i += 4) {
    const [r, gg, b] = [im.data[i], im.data[i + 1], im.data[i + 2]];
    const wool = r > 90 && r > gg * 1.9 && Math.abs(gg - b) < 40;
    im.data[i] = 255; im.data[i + 1] = wool ? 200 : 60; im.data[i + 2] = 0;
  }
  g.putImageData(im, 0, 0);
  for (const q of [0, 1]) for (const s of [-1, 1]) {
    g.fillStyle = 'rgb(255,28,0)';
    g.beginPath(); g.ellipse((q + 0.5 + s * 0.14) * N / 2, (1 - 0.739) * N / 2, 0.054 * N / 2, 0.058 * N / 2, 0, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.userData.mimeType = 'image/jpeg';
  return t;
}

export async function make() {
  const { all, small: cv } = await atlas();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.userData.mimeType = 'image/jpeg';
  const mesh = new THREE.Mesh(shape(), new THREE.MeshStandardMaterial({ name: 'penguin', map: tex, roughness: 1, metalness: 0 }));
  mesh.material.roughnessMap = mesh.material.metalnessMap = shine(cv);
  mesh.material.normalMap = relief(all);
  mesh.material.normalScale.set(1, -1); // the picture's v runs down; the loader does the same
  mesh.name = 'penguin';
  mesh.castShadow = true;
  const root = new THREE.Group();
  root.add(mesh);
  root.userData.model = 'player_penguin';
  return { root, cv, verts: mesh.geometry.attributes.position.count };
}

export async function save(root) {
  root.userData = {};
  const glb = await new GLTFExporter().parseAsync(root, { binary: true });
  await fetch('http://127.0.0.1:5199/player_penguin.glb', { method: 'POST', mode: 'no-cors', body: new Blob([glb]) });
  return glb.byteLength;
}

// Photos of some models next to each other, turned by the angles
export function line3d(models, yaws, w = 1240, h = 420, look = THREE.NeutralToneMapping) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(w, h); r.setPixelRatio(1);
  r.toneMapping = look;
  const s = new THREE.Scene();
  s.background = new THREE.Color(0xdfeaf2);
  s.add(new THREE.HemisphereLight(0xffffff, 0xb0a898, 2));
  const sun = new THREE.DirectionalLight(0xfff4e4, 2.2); sun.position.set(-3, 5, 6); s.add(sun);
  const n = models.length;
  const cam = new THREE.PerspectiveCamera(14, w / h, 0.1, 50);
  cam.position.set(0, 0.75, 4.6 * (n * 1.02 * h / w > 1.1 ? n * 1.02 * h / w : 1.1)); cam.lookAt(0, 0.5, 0);
  models.forEach((m, i) => { const o = m.clone(); o.position.x = (i - (n - 1) / 2) * 1.08; o.rotation.y = yaws[i]; s.add(o); });
  r.render(s, cam);
  return r.domElement;
}
