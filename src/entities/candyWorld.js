import * as THREE from 'three';
import { mergeSame } from '../core/merge.js';
import { PHONE } from '../core/quality.js';

// CANDY LAND, all built from simple shapes: lollipop trees, candy canes, gumdrops, an ice cream cone
// as tall as a palm, gummy bears that hop to the beat, cotton candy clouds and drifting sprinkles.
// The shapes are exported too: the painted background (public/textures/bg_candy.jpg) was made of them.

const rnd = (a, b) => a + Math.random() * (b - a);
// Phones get a glossy look without the second, expensive layer of varnish.
const shiny = (color, extra = {}) => (PHONE ? new THREE.MeshStandardMaterial({ color, roughness: 0.22, ...extra })
  : new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.25, ...extra }));
const soft = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};
const cache = new Map();
const keep = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

// A picture on canvas as a texture.
function paint(w, h, draw, repeat = null) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

const swirl = (c1, c2) => paint(256, 256, (g) => {
  g.fillStyle = c1;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = c2;
  for (let k = 0; k < 5; k++) { // curved arms from the middle to the edge
    g.beginPath();
    for (let i = 0; i <= 40; i++) { const r = i * 3.4; const a = k * 1.2566 + i * 0.055; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
    for (let i = 40; i >= 0; i--) { const r = i * 3.4; const a = k * 1.2566 + i * 0.055 + 0.62; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
    g.fill();
  }
});
const stripes = (c1, c2, n) => paint(64, 64, (g) => {
  g.fillStyle = c1;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = c2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(64, 64); g.fill();
  g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 64); g.lineTo(0, 64); g.fill();
}, [1, n]);

// ---------- shapes, all standing on y = 0 ----------

export function lollipop(h, c1, c2) {
  const g = new THREE.Group();
  const r = h * 0.27;
  g.add(mesh(new THREE.CylinderGeometry(h * 0.022, h * 0.026, h * 0.76, 12), shiny(0xffffff), 0, h * 0.38));
  const tex = swirl(c1, c2);
  const rim = shiny(c2);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, h * 0.075, 48).rotateX(Math.PI / 2), [rim, shiny(0xffffff, { map: tex }), shiny(0xffffff, { map: tex })]);
  disc.castShadow = true;
  const edge = mesh(new THREE.TorusGeometry(r * 0.95, h * 0.042, 14, 48), rim);
  const head = new THREE.Group();
  head.position.y = h * 0.73;
  head.add(disc, edge);
  const bow = shiny(0xff5f97);
  for (const s of [-1, 1]) {
    const b = mesh(new THREE.SphereGeometry(h * 0.045, 14, 10), bow, s * h * 0.05, h * 0.455, h * 0.03);
    b.scale.set(1.25, 0.8, 0.5);
    b.rotation.z = s * 0.35;
    g.add(b);
  }
  g.add(head, mesh(new THREE.SphereGeometry(h * 0.026, 12, 10), bow, 0, h * 0.455, h * 0.045));
  g.userData.head = head;
  return g;
}

export function cane(h, c = '#f0304f') {
  const r = h * 0.17;
  const pts = [[0, 0], [0, h * 0.3], [0, h * 0.6], [0, h - r]];
  for (let i = 1; i <= 7; i++) { const a = Math.PI - (i / 7) * Math.PI * 1.06; pts.push([r + Math.cos(a) * r, h - r + Math.sin(a) * r]); }
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const map = stripes('#ffffff', c, 1);
  map.repeat.set(9, 1);
  const g = new THREE.Group();
  g.add(mesh(new THREE.TubeGeometry(curve, 60, h * 0.052, 14), shiny(0xffffff, { map })));
  const end = curve.getPoint(1);
  g.add(mesh(new THREE.SphereGeometry(h * 0.052, 14, 10), shiny(c), end.x, end.y));
  return g;
}

export function gumdrop(h, color) {
  const pts = [[0, 0], [0.5, 0], [0.56, 0.08], [0.53, 0.3], [0.43, 0.62], [0.28, 0.88], [0.12, 0.98], [0, 1]].map(([x, y]) => new THREE.Vector2(x * h, y * h));
  const sugar = keep('sugar', () => paint(128, 128, (g) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '225,205,225'},.8)`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  }, [3, 2]));
  const g = new THREE.Group();
  g.add(mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(26), 30), new THREE.MeshStandardMaterial({ color, map: sugar, roughness: 0.55, side: THREE.DoubleSide })));
  return g;
}

export function cone(h, scoops = [0xff9ec4, 0xfff0c9, 0x9fe3d0]) {
  const waffle = keep('waffle', () => paint(64, 64, (g) => {
    g.fillStyle = '#e8ab5c';
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#bd7a32';
    g.lineWidth = 7;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
  }, [9, 4]));
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(h * 0.2, h * 0.11, h * 0.36, 28), new THREE.MeshStandardMaterial({ map: waffle, roughness: 0.7 }), 0, h * 0.18));
  g.add(mesh(new THREE.TorusGeometry(h * 0.2, h * 0.025, 12, 36).rotateX(Math.PI / 2), soft(0xd9974a), 0, h * 0.355));
  scoops.forEach((c, i) => {
    const r = h * (0.215 - i * 0.04);
    const y = h * (0.45 + i * 0.19);
    g.add(mesh(new THREE.SphereGeometry(r, 28, 20), soft(c), 0, y));
    const skirt = new THREE.TorusGeometry(r * 0.93, r * 0.17, 10, 44).rotateX(Math.PI / 2);
    const p = skirt.attributes.position;
    for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + Math.sin(Math.atan2(p.getZ(k), p.getX(k)) * 8) * r * 0.06);
    skirt.computeVertexNormals();
    g.add(mesh(skirt, soft(c), 0, y - r * 0.36));
  });
  const top = h * (0.45 + (scoops.length - 1) * 0.19) + h * (0.215 - (scoops.length - 1) * 0.04);
  g.add(mesh(new THREE.SphereGeometry(h * 0.055, 18, 14), shiny(0xe8203a), 0, top + h * 0.035));
  return g;
}

export function donut(r, glaze = 0xff7fb5) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(r, r * 0.42, 20, 48), soft(0xdb9a55)));
  const top = mesh(new THREE.TorusGeometry(r, r * 0.435, 20, 48), shiny(glaze), 0, 0, r * 0.07);
  top.scale.set(0.985, 0.985, 0.95);
  g.add(top);
  const colors = [0xffd24a, 0x59c9f5, 0xffffff, 0x8be06a, 0xb883ff];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const t = (((i * 29) % 13) / 13 - 0.5) * 1.7;
    const s = mesh(new THREE.CapsuleGeometry(r * 0.032, r * 0.11, 4, 8), shiny(colors[i % 5]),
      Math.cos(a) * (r + Math.sin(t) * r * 0.42), Math.sin(a) * (r + Math.sin(t) * r * 0.42), r * 0.07 + Math.cos(t) * r * 0.41);
    s.rotation.z = i;
    g.add(s);
  }
  return g;
}

export function gummyBear(h, color) {
  const mat = shiny(color, { roughness: 0.18, emissive: color, emissiveIntensity: 0.16, transparent: true, opacity: 0.93 });
  const g = new THREE.Group();
  const part = (r, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r * h, 20, 14), mat, x * h, y * h, z * h); m.scale.set(sx, sy, sz); g.add(m); return m; };
  part(0.25, 0, 0.34, 0, 1, 1.15, 0.85);
  part(0.2, 0, 0.74, 0.02);
  part(0.085, 0, 0.7, 0.19, 1.1, 0.8, 0.8);
  for (const s of [-1, 1]) {
    part(0.075, s * 0.15, 0.92, 0);
    part(0.085, s * 0.25, 0.46, 0.08, 1, 1.5, 1).rotation.z = s * 0.6;
    part(0.11, s * 0.14, 0.09, 0.1, 1, 0.85, 1.25);
    const eye = mesh(new THREE.SphereGeometry(0.026 * h, 10, 8), new THREE.MeshBasicMaterial({ color: 0x2a1020 }), s * 0.08 * h, 0.79 * h, 0.195 * h);
    g.add(eye);
  }
  return g;
}

export function cottonCloud(s, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 1, emissive: color, emissiveIntensity: 0.28 });
  for (const [x, y, r] of [[-1.1, 0, 0.62], [-0.45, 0.32, 0.8], [0.4, 0.38, 0.86], [1.1, 0.05, 0.66], [0, -0.08, 0.78]]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 3), mat);
    m.position.set(x * s, y * s, (x * 0.2) * s);
    g.add(m);
  }
  return g;
}

// ---------- the arena ----------

const CANDY = [0xff5f97, 0xffc02e, 0x59c9f5, 0x7ddc6a, 0xb883ff];

export function candyDecor(parent, sparks) {
  const put = (o, x, z, yaw = 0, y = 0) => { o.position.set(x, y, z); o.rotation.y = yaw; parent.add(mergeSame(o)); return o; };
  const pops = [
    put(lollipop(6, '#ff4f8b', '#ffd9e8'), -11.9, -6.2, 0.35),
    put(lollipop(4.1, '#8b5cf6', '#ffe27a'), -9.7, -7, 0.2),
    put(lollipop(4.4, '#17b3d9', '#ffffff'), 9.5, -7, -0.2),
  ];
  put(cone(6.2), 12.2, -6.3, -0.4);
  put(cane(3.1), -7.9, -6.1, 0.15);
  put(cane(2.5, '#22b573'), -7.2, -6.5, Math.PI - 0.3);
  put(cane(3.1), 7.4, -6.3, Math.PI - 0.15);
  [[-10.6, -4.6, 0.95, 0], [-9.9, -4, 0.65, 1], [-11.4, -3.9, 0.7, 3], [10.4, -4.6, 1, 4], [11.2, -3.9, 0.7, 2], [9.7, -4.1, 0.62, 0], [2.9, -7.1, 0.6, 3], [-3.1, -7.2, 0.55, 2]]
    .forEach(([x, z, h, c]) => put(gumdrop(h, CANDY[c]), x, z));
  const ring = put(donut(0.62), 5.9, -6.4, -0.35, 0.82);

  const bears = [[-6.1, -6, 0xff3b5c], [-5.1, -6.4, 0x35c759], [4.4, -6.3, 0xffb300], [8.5, -5.6, 0xff7a1a]].map(([x, z, c], i) => ({
    o: put(gummyBear(1.15 + (i % 2) * 0.16, c), x, z, x > 0 ? -0.3 : 0.3), ph: i * 0.7, party: 0,
  }));

  const clouds = [[-13, 9.6, -19, 1.15, 0xffc4e0], [-3.5, 11, -21, 0.9, 0xd9ccff], [6, 10.1, -19.5, 1.1, 0xffd9ec], [15, 11.2, -21, 1.25, 0xc8ecff]].map(([x, y, z, s, c], i) => {
    const o = cottonCloud(s, c);
    parent.add(mergeSame(o));
    return { o, x, y, z, v: 0.16 + i * 0.05 };
  });

  // Sprinkles that sail down all the time
  const N = 46;
  const rain = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.028, 0.1, 3, 6), new THREE.MeshBasicMaterial(), N);
  rain.frustumCulled = false;
  const color = new THREE.Color();
  const bits = Array.from({ length: N }, (_, i) => {
    rain.setColorAt(i, color.set(CANDY[i % CANDY.length]));
    return { x: rnd(-13, 13), y: rnd(0, 10.5), z: rnd(-11, 2.5), v: rnd(0.5, 1), ph: rnd(0, 6.28) };
  });
  parent.add(rain);
  const d = new THREE.Object3D();

  return {
    update(dt, t, low) {
      pops.forEach((p, i) => {
        p.rotation.z = Math.sin(t * 0.9 + i * 1.9) * 0.02;
        p.userData.head.rotation.z = t * (i % 2 ? 0.5 : -0.4);
      });
      ring.rotation.z = Math.sin(t * 0.8) * 0.3;
      for (const b of bears) {
        b.party = Math.max(0, b.party - dt);
        const beat = t * (b.party ? 9 : 3.4) + b.ph;
        const hop = Math.abs(Math.sin(beat));
        b.o.position.y = hop * (b.party ? 0.75 : 0.1);
        const sq = 1 - (1 - hop) * (b.party ? 0.2 : 0.07);
        b.o.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
        b.o.rotation.z = Math.sin(beat) * (b.party ? 0.16 : 0.05);
      }
      for (const c of clouds) {
        c.x += c.v * dt;
        if (c.x > 24) c.x = -24;
        c.o.position.set(c.x, c.y + Math.sin(t * 0.5 + c.z) * 0.2, c.z);
      }
      rain.count = low ? N / 2 : N;
      for (let i = 0; i < rain.count; i++) {
        const b = bits[i];
        b.y -= b.v * dt;
        if (b.y < 0.05) { b.y = 10.5; b.x = rnd(-13, 13); }
        d.position.set(b.x + Math.sin(t + b.ph) * 0.3, b.y, b.z);
        d.rotation.set(t * 1.4 + b.ph, b.ph, t + b.ph);
        d.updateMatrix();
        rain.setMatrixAt(i, d.matrix);
      }
      rain.instanceMatrix.needsUpdate = true;
    },
    celebrate(side, low) {
      bears.forEach((b) => { b.party = 2.4; });
      for (const x of [5.2, 9.4]) sparks.burst({ x: side * x, y: 0.6, z: -6.8, n: low ? 14 : 26, speed: 5, up: 4, cone: 0.35, colors: CANDY, grav: 7, life: 1.7, size: 1.5 });
    },
  };
}
