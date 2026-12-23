import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clothGeometry, drawBall, flagMaterial } from './flags.js';
import { createAds, createScreen, FONT } from './stadiumScreens.js';

// The stadium around every court: curved stands with stairs, railings and an awning on both sides,
// team banners, a low stand in the middle that leaves the view open, floodlight towers, and the
// sponsor boards and score screen of stadiumScreens.js.
// Built from merged shapes and instances, so all of it costs about twenty draw calls.
// Everything follows one arc: angle a (0 = behind the net) and d meters behind the front edge.

const R = 24;          // arc radius of the front edge
const CENTER_Z = 13.2; // so the front edge is 10.8 m behind the net
const ROW_D = 0.86;
const ROW_H = 0.62;
const FIRST_H = 1.05;  // the front row stands above the sponsor boards
const EDGE = 0.17;     // |angle| where the low middle ends and the tall sides begin
const END = 0.74;
const AISLE_W = 0.019; // half an aisle, in radians
const ROOF = { front: 1.45, back: 4.75, low: 5.72, high: 6.35, panels: 14 };

// Seat blocks: from angle, to angle, rows, where the stairs are.
export const BLOCKS = [
  { a0: -END, a1: -EDGE, rows: 5, roof: true, aisles: [-0.55, -0.36] },
  { a0: -EDGE + 0.012, a1: EDGE - 0.012, rows: 2, aisles: [] },
  { a0: EDGE, a1: END, rows: 5, roof: true, aisles: [0.36, 0.55] },
];
export const ROW = { depth: ROW_D, height: ROW_H, first: FIRST_H, R };
export const inAisle = (b, a) => b.aisles.some((x) => Math.abs(a - x) < AISLE_W + 0.013);

export function arc(a, d = 0, y = 0, out = new THREE.Vector3()) {
  return out.set(Math.sin(a) * (R + d), y, CENTER_Z - Math.cos(a) * (R + d));
}

// seat: the chairs, step: the concrete, wall: back and ends, roof: awning stripes, post: metal,
// ads: three board looks [left color, right color, text], screen: accent color.
const STYLES = {
  beach: { seat: 0x3d9ad6, step: 0xe9e2d4, wall: 0x2f6f9f, roof: [0xff6b5e, 0xfffaf0], post: 0xf2f6f9, screen: '#ffcc2e',
    ads: [['#0b3f7a', '#1769b5', '#ffffff'], ['#ffffff', '#e3eef7', '#0b3f7a'], ['#ff5a4d', '#ff8a5c', '#ffffff']] },
  ice: { seat: 0x5bb4ea, step: 0xe6f1f8, wall: 0x3a79ab, roof: [0x3b9fe0, 0xffffff], post: 0xf1f8fc, screen: '#7fe3ff',
    ads: [['#0b4a78', '#1f7fc0', '#ffffff'], ['#ffffff', '#dff2ff', '#0b4a78'], ['#17b3c9', '#4fd6de', '#ffffff']] },
  volcano: { seat: 0xb5472a, step: 0x6a4a40, wall: 0x3b2520, roof: [0x46281f, 0xd9571f], post: 0x5b4038, screen: '#ff9a2e', lit: true, beam: 0.07,
    ads: [['#3a0d04', '#7a1e08', '#ffb020'], ['#ff8a1f', '#ffb84a', '#3a0d04'], ['#1f1512', '#3b2620', '#ff7a3c']] },
  neon: { seat: 0x4a37b0, step: 0x2c2468, wall: 0x1a1446, roof: [0x1f175c, 0x35289a], post: 0x4a3fa0, screen: '#00f0ff', lit: true, trim: 0x00f0ff, towers: false, beam: 0.06,
    ads: [['#0a0724', '#1d1560', '#00f0ff'], ['#2a0a3c', '#5b1170', '#ff5fb0'], ['#06202e', '#0b4a5c', '#9dffef']] },
  space: { seat: 0x7688d8, step: 0xb9c4e0, wall: 0x46538f, roof: [0xe4eaf8, 0x7c6bd6], post: 0xd5ddf0, screen: '#b79dff', lit: true, trim: 0xa78bfa, beam: 0.06,
    ads: [['#120f33', '#33277a', '#d9ccff'], ['#e9ecff', '#c9cffa', '#2a2163'], ['#0d2b52', '#1f64a8', '#ffffff']] },
  dojo: { seat: 0xc9534a, step: 0xe9d6b4, wall: 0x7a332a, roof: [0xa8342b, 0x7d231c], post: 0x6b3626, screen: '#ffd166', towers: false,
    ads: [['#4a1210', '#8a241d', '#ffe3a8'], ['#fff3d9', '#f3dcb0', '#6c1b15'], ['#1f2b24', '#3c5a48', '#f5e6c0']] },
  candy: { seat: 0xff8db6, step: 0xfff1e0, wall: 0xb0508a, roof: [0xff5f97, 0xffffff], post: 0xfff5fa, screen: '#ffd24a', towers: false,
    ads: [['#8a1f5c', '#e0468c', '#ffffff'], ['#fff3f8', '#ffd9e8', '#b0246a'], ['#17a6c9', '#59d6ea', '#ffffff']] },
};
// Arenas that are dark need their lamps and beams.
const NIGHT = { sunset: { lit: true, beam: 0.05 }, night: { lit: true, beam: 0.09 } };

const at = (a, d, y) => arc(a, d, y);

export function createStadium(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const standMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  standMat.color.setScalar(1.3); // it stands in its own shade: lift it a bit
  const stand = new THREE.Mesh(new THREE.BufferGeometry(), standMat);
  const trimMat = new THREE.MeshBasicMaterial();
  const trim = new THREE.Mesh(trimGeometry(), trimMat);
  trim.userData.glow = true;
  root.add(stand, trim);

  const bulbs = createBulbs(root);
  const banners = createBanners(root);
  const roofFlags = createRoofFlags(root);
  const later = (...job) => scene.userData.later(...job);
  const ads = createAds(root, adGeometry, later);
  const towers = createTowers(root);
  const screen = createScreen(root, later);
  let colors = null;
  let names = ['', ''];
  const dress = () => {
    if (!colors) return;
    banners.draw(colors, names);
    roofFlags.paint(colors);
    scene.userData.stale?.();
  };
  document.fonts?.ready.then(dress);

  return {
    // Returns the style in use (the crowd wants the seat color).
    setArena(a) {
      const theme = a.theme ?? 'beach';
      const style = { ...STYLES[theme], ...NIGHT[a.id] };
      stand.geometry.dispose();
      stand.geometry = standGeometry(style);
      trim.visible = !!style.trim;
      if (style.trim) trimMat.color.set(style.trim);
      bulbs.setStyle(style);
      ads.setArena(a, style);
      towers.setStyle(style);
      screen.setStyle(style, theme);
      return style;
    },
    setScore(scores, cols) {
      screen.setScore(scores, cols);
      if (colors && cols[0] === colors[0] && cols[1] === colors[1]) return;
      colors = [...cols];
      ads.setColors(colors);
      dress();
    },
    setTeams(teams) {
      names = teams.map((t) => t.name ?? '');
      screen.setTeams(teams);
      dress();
    },
    // A point for team 0 (left) or 1 (right): boards and screen shout it.
    celebrate(team) {
      ads.celebrate(team);
      screen.celebrate(team);
    },
    champion(team) { screen.champion(team); },
    update(dt, t) {
      ads.update(dt, t);
      bulbs.update(t, ads.party);
      towers.update(t, ads.party);
      screen.update(dt);
    },
  };
}

// ---------- shapes ----------

// Collects colored quads (corners: low, low, high, high), then makes one flat-shaded geometry.
// The low and the high edge can be shaded differently, which gives soft corners for free.
function quads() {
  const pos = [];
  const col = [];
  const uv = [];
  const c = new THREE.Color();
  const push = (p, color, shade, u, v) => {
    c.set(color).multiplyScalar(shade);
    pos.push(p.x, p.y, p.z);
    col.push(c.r, c.g, c.b);
    uv.push(u, v);
  };
  return {
    add(p1, p2, p3, p4, color, low = 1, high = low, u0 = 0, u1 = 1) {
      push(p1, color, low, u0, 0);
      push(p2, color, low, u1, 0);
      push(p3, color, high, u1, 1);
      push(p1, color, low, u0, 0);
      push(p3, color, high, u1, 1);
      push(p4, color, high, u0, 1);
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    },
  };
}

const steps = (a0, a1, size, fn) => {
  const n = Math.max(1, Math.round((a1 - a0) / size));
  for (let i = 0; i < n; i++) fn(a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n, i, n);
};
const rowTop = (r) => FIRST_H + r * ROW_H;

function standGeometry(S) {
  const q = quads();
  // A thin upright pole, and a rail along the arc.
  const pole = (a, d, y0, y1, w = 0.0022, shade = 1) => q.add(at(a - w, d, y0), at(a + w, d, y0), at(a + w, d, y1), at(a - w, d, y1), S.post, shade);
  const rail = (a0, a1, d, y, h = 0.05) => steps(a0, a1, 0.04, (a, e) => q.add(at(a, d, y - h), at(e, d, y - h), at(e, d, y), at(a, d, y), S.post, 0.85, 1.05));

  for (const b of BLOCKS) {
    const back = b.rows * ROW_D;
    const top = rowTop(b.rows - 1);
    const wall = b.roof ? ROOF.high : top + 0.7;
    steps(b.a0, b.a1, 0.045, (a, e) => {
      for (let r = 0; r < b.rows; r++) {
        const d = r * ROW_D;
        const h = rowTop(r);
        const low = r ? h - ROW_H : 0;
        const dim = 1 - r * 0.05;
        q.add(at(a, d, low), at(e, d, low), at(e, d, h), at(a, d, h), S.step, 0.58 * dim, 0.86 * dim);
        q.add(at(a, d, h), at(e, d, h), at(e, d + ROW_D, h), at(a, d + ROW_D, h), S.step, dim, 0.62 * dim);
        q.add(at(a, d - 0.012, h - 0.05), at(e, d - 0.012, h - 0.05), at(e, d - 0.012, h), at(a, d - 0.012, h), S.step, 1.2 * dim);
      }
      q.add(at(a, back, 0), at(e, back, 0), at(e, back, wall), at(a, back, wall), S.wall, 1.05, b.roof ? 0.5 : 0.95);
    });
    for (const a of [b.a0, b.a1]) { // closed ends with a railing
      for (let r = 0; r < b.rows; r++) {
        q.add(at(a, r * ROW_D, 0), at(a, (r + 1) * ROW_D, 0), at(a, (r + 1) * ROW_D, rowTop(r)), at(a, r * ROW_D, rowTop(r)), S.wall, 0.8, 1.15);
        pole(a, r * ROW_D, rowTop(r), rowTop(r) + 0.5, 0.0012);
      }
    }
    for (const a of b.aisles) { // stairs: two small steps per row, with a yellow edge
      for (let r = 0; r < b.rows; r++) {
        for (const half of r === b.rows - 1 ? [0] : [0, 1]) {
          const h = rowTop(r) + half * ROW_H * 0.5;
          const d = r * ROW_D + half * ROW_D * 0.5 - 0.02;
          const w = AISLE_W;
          q.add(at(a - w, d, h - ROW_H * 0.5), at(a + w, d, h - ROW_H * 0.5), at(a + w, d, h), at(a - w, d, h), S.step, 0.72, 1);
          q.add(at(a - w, d, h), at(a + w, d, h), at(a + w, d + ROW_D * 0.5, h), at(a - w, d + ROW_D * 0.5, h), S.step, 1.12, 0.95);
          q.add(at(a - w, d - 0.012, h - 0.07), at(a + w, d - 0.012, h - 0.07), at(a + w, d - 0.012, h), at(a - w, d - 0.012, h), 0xffc83d, 1);
        }
      }
    }
    // Railing above the boards.
    rail(b.a0, b.a1, -0.05, FIRST_H + 0.42);
    rail(b.a0, b.a1, -0.05, FIRST_H + 0.22, 0.03);
    steps(b.a0, b.a1, 0.048, (a) => pole(a, -0.05, FIRST_H, FIRST_H + 0.42, 0.001));
    pole(b.a1, -0.05, FIRST_H, FIRST_H + 0.42, 0.001);

    if (!b.roof) { rail(b.a0, b.a1, back - 0.02, wall + 0.06, 0.08); continue; }
    awning(q, b, S);
    for (let k = 0; k <= 4; k++) { // columns behind the last row and the beams they carry
      const a = b.a0 + 0.004 + ((b.a1 - b.a0 - 0.008) * k) / 4;
      pole(a, back - 0.08, 0, ROOF.high, 0.0032, 0.9);
      q.add(at(a, ROOF.front + 0.1, ROOF.low - 0.2), at(a, back, ROOF.high - 0.28), at(a, back, ROOF.high - 0.04), at(a, ROOF.front + 0.1, ROOF.low - 0.04), S.post, 0.75);
    }
  }
  return q.geometry();
}

// Striped awning seen from below: shade grows toward the back; in front hangs a round-cut edge
// under a metal gutter.
function awning(q, b, S) {
  const { front, back, low, high } = ROOF;
  const drop = (u) => low - 0.16 - Math.sin(u * Math.PI) * 0.22;
  steps(b.a0, b.a1, (b.a1 - b.a0) / ROOF.panels, (a, e, i) => {
    const color = S.roof[i % 2];
    q.add(at(a, front, low), at(e, front, low), at(e, back, high), at(a, back, high), color, 0.92, 0.5);
    for (let k = 0; k < 6; k++) {
      const u0 = k / 6;
      const u1 = (k + 1) / 6;
      const x0 = a + (e - a) * u0;
      const x1 = a + (e - a) * u1;
      q.add(at(x0, front - 0.02, drop(u0)), at(x1, front - 0.02, drop(u1)), at(x1, front - 0.02, low), at(x0, front - 0.02, low), color, 0.84, 1.08);
    }
    q.add(at(a, front - 0.06, low - 0.03), at(e, front - 0.06, low - 0.03), at(e, front - 0.06, low + 0.1), at(a, front - 0.06, low + 0.1), S.post, 0.8, 1.1);
  });
}

// Light strips along the steps and the roof edge (neon and space).
function trimGeometry() {
  const q = quads();
  const { front, low } = ROOF;
  for (const b of BLOCKS) {
    steps(b.a0, b.a1, 0.05, (a, e) => {
      for (let r = 0; r < b.rows; r += 2) {
        const d = r * ROW_D - 0.03;
        q.add(at(a, d, rowTop(r) - 0.06), at(e, d, rowTop(r) - 0.06), at(e, d, rowTop(r)), at(a, d, rowTop(r)), 0xffffff);
      }
      if (b.roof) q.add(at(a, front - 0.09, low), at(e, front - 0.09, low), at(e, front - 0.09, low + 0.06), at(a, front - 0.09, low + 0.06), 0xffffff);
    });
  }
  return q.geometry();
}

// A strip in front of the stands, d meters off the edge; its picture is 20 times wider than high.
// u grows to the right so text reads the right way.
function adGeometry(y0, y1, d = -0.4) {
  const q = quads();
  const turns = (1.4 * (R - 0.4)) / ((y1 - y0) * 20);
  steps(-0.7, 0.7, 0.035, (a, e, i, n) => q.add(at(a, d, y0), at(e, d, y0), at(e, d, y1), at(a, d, y1), 0xffffff, 1, 1, (i / n) * turns, ((i + 1) / n) * turns));
  return q.geometry();
}

// ---------- light bulbs along the awning ----------
function createBulbs(root) {
  const spots = [];
  for (const b of BLOCKS.filter((x) => x.roof)) {
    for (let i = 0; i <= ROOF.panels; i++) spots.push(b.a0 + ((b.a1 - b.a0) * i) / ROOF.panels);
  }
  const mat = new THREE.MeshBasicMaterial();
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), mat, spots.length);
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  spots.forEach((a, i) => mesh.setMatrixAt(i, m.makeTranslation(arc(a, ROOF.front - 0.08, ROOF.low - 0.2, p))));
  root.add(mesh);
  const base = new THREE.Color();
  let lit = false;
  return {
    setStyle(S) {
      lit = !!S.lit;
      mesh.userData.glow = lit;
      base.set(S.trim ?? 0xffe2a0);
      mat.color.copy(base);
    },
    update(t, party) {
      const shine = party > 0 ? 0.6 + 0.7 * Math.abs(Math.sin(t * 8)) : lit ? 0.95 + 0.08 * Math.sin(t * 3) : 1;
      mat.color.copy(base).multiplyScalar(shine);
    },
  };
}

// ---------- team banners on the back wall ----------
function createBanners(root) {
  const sides = BLOCKS.filter((b) => b.roof).map((b) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 96;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    const q = quads();
    const y0 = 4.62;
    const y1 = 5.57;
    const d = b.rows * ROW_D - 0.1;
    const turns = ((b.a1 - b.a0) * (R + 4)) / ((y1 - y0) * (c.width / c.height));
    steps(b.a0 + 0.01, b.a1 - 0.01, 0.045, (a, e, i, n) => {
      q.add(at(a, d, y0), at(e, d, y0), at(e, d, y1), at(a, d, y1), 0xffffff, 1, 0.72, (i / n) * turns, ((i + 1) / n) * turns);
    });
    root.add(new THREE.Mesh(q.geometry(), new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide })));
    return { c, tex };
  });
  return {
    draw(colors, names) {
      sides.forEach(({ c, tex }, i) => {
        const g = c.getContext('2d');
        g.fillStyle = colors[i];
        g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = 'rgba(0,0,0,.16)';
        for (let x = -128; x < c.width; x += 128) { // slanted shade stripes
          g.beginPath();
          g.moveTo(x, c.height);
          g.lineTo(x + 50, 0);
          g.lineTo(x + 110, 0);
          g.lineTo(x + 60, c.height);
          g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,.9)';
        g.fillRect(0, 0, c.width, 6);
        g.fillRect(0, c.height - 6, c.width, 6);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (const x of [0, 512]) {
          g.fillStyle = '#ffffff';
          g.font = `400 58px ${FONT}`;
          g.fillText(names[i], x + 290, 51, 380);
          drawBall(g, x + 46, 48, 28, '#ffffff', colors[i]);
        }
        tex.needsUpdate = true;
      });
    },
  };
}

// ---------- big team flags on the roof ----------
function createRoofFlags(root) {
  const spots = [];
  for (const side of [-1, 1]) for (const a of [0.2, 0.31, 0.42, 0.53, 0.64]) spots.push({ a: side * a, side });
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.04, 2, 6).translate(0, 1, 0), new THREE.MeshLambertMaterial({ color: 0xf4f7fa }), spots.length);
  const cloths = new THREE.InstancedMesh(clothGeometry(1.5, 0.92).translate(0, 1.95, 0), flagMaterial(0.8), spots.length);
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  spots.forEach((s, i) => {
    m.makeTranslation(arc(s.a, 3.4, 6.05, p));
    poles.setMatrixAt(i, m);
    cloths.setMatrixAt(i, m);
  });
  poles.frustumCulled = cloths.frustumCulled = false;
  poles.userData.live = cloths.userData.live = true;
  root.add(poles, cloths);
  const c = new THREE.Color();
  return {
    paint(colors) {
      spots.forEach((s, i) => cloths.setColorAt(i, c.set(colors[s.side < 0 ? 0 : 1])));
      cloths.instanceColor.needsUpdate = true;
    },
  };
}

// ---------- floodlights ----------
function createTowers(root) {
  const metal = new THREE.MeshLambertMaterial();
  const dark = new THREE.MeshLambertMaterial({ color: 0x2c3b4d });
  const lampMat = new THREE.MeshBasicMaterial();
  const ringMat = new THREE.MeshLambertMaterial({ color: 0xb9c6d2 });
  const haloMat = new THREE.MeshBasicMaterial({ map: haloPicture(), color: 0xfff0c8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xfff3d0) }, uPower: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uPower; varying vec2 vUv;
      void main() { float side = 1.0 - abs(vUv.x * 2.0 - 1.0); gl_FragColor = vec4(uColor * uPower * smoothstep(0.0, 0.8, side) * pow(vUv.y, 1.6), 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });

  // Lattice mast: two legs, rungs and crossed braces.
  const bar = (x0, y0, x1, y1, w) => new THREE.BoxGeometry(w, Math.hypot(x1 - x0, y1 - y0), w)
    .rotateZ(Math.atan2(x0 - x1, y1 - y0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const mast = [bar(-0.34, 0, -0.26, 8, 0.1), bar(0.34, 0, 0.26, 8, 0.1)];
  for (let y = 5; y < 7.9; y += 0.7) mast.push(bar(-0.29, y, 0.29, y + 0.7, 0.05), bar(0.29, y, -0.29, y + 0.7, 0.05), bar(-0.29, y, 0.29, y, 0.06));
  const mastGeo = mergeGeometries(mast);
  const edgeGeo = mergeGeometries([bar(-1.45, 0.8, 1.45, 0.8, 0.12), bar(-1.45, -0.8, 1.45, -0.8, 0.12), bar(-1.45, -0.86, -1.45, 0.86, 0.12), bar(1.45, -0.86, 1.45, 0.86, 0.12)]);

  const group = new THREE.Group();
  root.add(group);
  const beams = [];
  const m = new THREE.Matrix4();
  for (const side of [-1, 1]) {
    const t = new THREE.Group();
    t.position.copy(arc(side * 0.46, 5.6));
    const head = new THREE.Group();
    head.position.y = 8.65;
    head.rotation.set(0.24, -side * 0.4, 0, 'YXZ');
    const lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(0.2, 18), lampMat, 12);
    const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.195, 0.26, 18), ringMat, 12);
    lamps.userData.glow = true;
    for (let i = 0; i < 12; i++) {
      m.makeTranslation(-1.05 + (i % 4) * 0.7, 0.5 - Math.floor(i / 4) * 0.5, 0.14);
      lamps.setMatrixAt(i, m);
      rings.setMatrixAt(i, m);
    }
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 4), haloMat);
    halo.position.z = 0.3;
    halo.userData.noGlow = true;
    head.add(new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.6, 0.2), dark), new THREE.Mesh(edgeGeo, metal), rings, lamps, halo);
    t.add(new THREE.Mesh(mastGeo, metal), head);
    // A flat fan of light from the lamps down to the court.
    const fan = new THREE.BufferGeometry();
    fan.setAttribute('position', new THREE.Float32BufferAttribute([-1.1, 0, 0, 1.1, 0, 0, 5, -17, 0, -5, -17, 0], 3));
    fan.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
    fan.setIndex([0, 1, 2, 0, 2, 3]);
    const beam = new THREE.Mesh(fan, beamMat);
    beam.userData.noGlow = true;
    beam.position.set(0, 8.65, 0.3);
    t.add(beam);
    beams.push({ beam, side });
    group.add(t);
  }
  let power = 0;
  let halo = 0;
  return {
    setStyle(S) {
      group.visible = S.towers !== false;
      metal.color.set(S.post);
      power = S.beam ?? 0;
      halo = S.lit ? 0.75 : 0.34;
      beams.forEach((b) => { b.beam.visible = power > 0; });
      lampMat.color.set(S.lit ? 0xfffbe8 : 0xfff6dc);
    },
    update(t, party) {
      if (!group.visible) return;
      const flash = party > 0 ? Math.abs(Math.sin(t * 9)) : 0;
      haloMat.opacity = halo + flash * 0.25;
      if (!power) return;
      beamMat.uniforms.uPower.value = power * (1 + 1.2 * flash);
      beams.forEach((b) => { b.beam.rotation.z = -b.side * (0.5 + Math.sin(t * 0.5 + b.side) * 0.06); });
    },
  };
}

function haloPicture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,.75)');
  r.addColorStop(0.4, 'rgba(255,255,255,.25)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
