import { PHONE } from '../core/quality.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCKS, ROW, arc, inAisle } from './stadium.js';
import { clothGeometry, flagMaterial, tickFlags } from './flags.js';

// The crowd: the stadium's stands (stadium.js), full of little blobs on real seats. Left side fans
// wear the left team's color, right side the right team's: scarves, caps and big flags. They watch
// the ball, throw their arms up in a wave when their team scores, pull a long face when it does
// not, and get restless during a long rally.
// Cheap on purpose: every part is an instance, so the whole crowd is seven draw calls.

const GAP = 0.78;       // meters between two seats
const EMPTY = 0.05;     // share of empty seats
const FLAG_EVERY = 8;   // one fan in this many waves a flag
const HAZE = 0.1;       // fans fade a little toward the sky color, so the heroes stand out
const MAX = 260;

// Cells of the face picture.
const FACE = { smile: 0, grin: 1, joy: 2, sad: 3 };

const rnd = (a, b) => a + Math.random() * (b - a);

export function createCrowd(scene) {
  const root = new THREE.Group();
  scene.add(root);
  root.userData.live = true;
  const bright = () => new THREE.Color(1.45, 1.45, 1.45); // they sit in the roof's shade

  const arms = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); // left, right: 0 down .. 1 up
  const moods = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
  const bodyGeo = bodyGeometry();
  bodyGeo.setAttribute('aUp', arms);
  const faceGeo = faceGeometry();
  faceGeo.setAttribute('aFace', moods);

  const bodies = instanced(bodyGeo, armMaterial(bright()), MAX);
  const faces = instanced(faceGeo, faceMaterial(), MAX);
  const seats = instanced(seatGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, color: bright() }), MAX + 30);
  const scarves = instanced(scarfGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, color: bright() }), MAX);
  const caps = instanced(capGeometry(), new THREE.MeshLambertMaterial({ color: bright() }), MAX);
  const nFlags = Math.ceil(MAX / FLAG_EVERY);
  const poles = instanced(new THREE.CylinderGeometry(0.02, 0.02, 1.75, 5).translate(0, 0.72, 0), new THREE.MeshLambertMaterial({ color: 0xf4ead6 }), nFlags);
  const cloths = instanced(clothGeometry(0.98, 0.62).translate(0, 1.58, 0), flagMaterial(), nFlags);
  faces.renderOrder = 1;
  root.add(seats, bodies, faces, scarves, caps, poles, cloths);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const c = new THREE.Color();
  const haze = new THREE.Color();
  const hsl = {};

  let fans = [];
  let colors = ['#3fa9e0', '#f39a2b'];
  let ballX = 0;
  let standing = 0;
  let pressure = false;
  let ballY = 3;
  let hype = 0;          // 0 calm .. 1 long rally
  let cheer = null;      // { side, t, len }
  let nextWave = 6;
  let frame = 0;

  let last = null;
  let share = 1; // how many of the seats are taken, slower devices: fewer
  function build(arena) {
    last = arena;
    haze.set(arena.sky);
    fans = [];
    let nSeats = 0;
    const p = new THREE.Vector3();
    const seatColor = new THREE.Color(arena.seat);
    for (const b of BLOCKS) {
      for (let r = 0; r < b.rows; r++) {
        const d = r * ROW.depth + 0.42;
        const step = GAP / (ROW.R + d);
        const n = Math.floor((b.a1 - b.a0 - 0.02) / step);
        for (let i = 0; i < n; i++) {
          const a = (b.a0 + b.a1) / 2 + (i - (n - 1) / 2) * step;
          if (inAisle(b, a) || nSeats >= MAX) continue;
          const y = ROW.first + r * ROW.height;
          arc(a, d + 0.32, y, p);
          seats.setMatrixAt(nSeats, m.compose(p, q.setFromEuler(e.set(0, -a, 0)), scl.setScalar(1)));
          c.copy(seatColor).multiplyScalar((r + i) % 2 ? 1 : 0.86).multiplyScalar(1 - r * 0.06);
          seats.setColorAt(nSeats++, c);
          if (Math.random() < EMPTY || Math.random() > share) continue;
          arc(a, d, y + 0.02, p);
          const look = Math.random();
          fans.push({
            side: p.x < 0 ? -1 : 1,
            x: p.x,
            y: p.y,
            z: p.z,
            size: rnd(0.72, 0.9),
            ph: rnd(0, 6.28),
            order: Math.min(1, Math.abs(a) / 0.7), // how late the wave reaches this seat, from the middle outwards
            shade: rnd(-0.07, 0.08) - r * 0.018,   // the back rows sit in the shade
            hue: Math.random() < 0.26 ? Math.random() : null, // some just wear what they like
            yaw: 0,
            face: Math.random() < 0.35 ? FACE.grin : FACE.smile,
            flag: fans.length % FLAG_EVERY === 2,
            scarf: look < 0.36,
            cap: look > 0.7,
          });
        }
      }
    }
    seats.count = nSeats;
    bodies.count = faces.count = fans.length;
    poles.count = cloths.count = fans.filter((f) => f.flag).length;
    scarves.count = fans.filter((f) => f.scarf).length;
    caps.count = fans.filter((f) => f.cap).length;
    seats.instanceMatrix.needsUpdate = seats.instanceColor.needsUpdate = true;
    paint();
    place(0);
  }

  function paint() {
    let k = 0;
    let s = 0;
    let h = 0;
    fans.forEach((f, i) => {
      c.set(colors[f.side < 0 ? 0 : 1]);
      const { l } = c.getHSL(hsl);
      if (l < 0.46) c.offsetHSL(0, 0, 0.46 - l); // dark teams (Ninja) still show in the stands
      if (f.flag) cloths.setColorAt(k++, c);
      if (f.scarf) scarves.setColorAt(s++, c);
      if (f.cap) caps.setColorAt(h++, c);
      if (f.hue !== null) c.setHSL(f.hue, 0.55, 0.68);
      else if (f.scarf || f.cap) c.offsetHSL(0, -0.1, 0.13); // lighter than what they wear
      c.offsetHSL(0, 0, f.shade).lerp(haze, HAZE);
      bodies.setColorAt(i, c);
    });
    for (const mesh of [bodies, cloths, scarves, caps]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function place(t) {
    let k = 0;
    let w = 0;
    let h = 0;
    fans.forEach((f, i) => {
      // Small idle sway, faster and higher the longer the rally.
      const bounce = Math.abs(Math.sin(t * (2.2 + hype * 5) + f.ph)) * (0.02 + 0.13 * hype);
      let y = bounce;
      let sy = 1 + Math.sin(t * 2.4 + f.ph) * 0.025;
      let roll = Math.sin(t * 1.7 + f.ph) * 0.05;
      // The stands rise in sections, with a travelling clap as the clock runs down.
      const lift = Math.max(0, Math.min(1, standing * 1.55 - f.order * 0.55));
      y += lift * 0.21;
      sy += lift * 0.08;
      let wave = lift * (0.46 + 0.29 * Math.sin(t * 7 - f.order * 5));
      let face = f.face;
      if (cheer) {
        const local = cheer.t - f.order * 0.5;
        if ((!cheer.side || f.side === cheer.side) && local > 0 && cheer.t < cheer.len) {
          wave = Math.min(1, local * 5) * Math.min(1, (cheer.len - cheer.t) * 3);
          const jump = Math.max(0, Math.sin(local * 9 + (cheer.side ? f.ph * 0.25 : 0)));
          y += jump * (cheer.side ? 0.6 : 0.42) * wave;
          sy += (jump - 0.4) * 0.2 * wave;
          roll += Math.sin(local * 9) * 0.12 * wave;
          if (wave > 0.3) face = FACE.joy;
        } else if (cheer.side && f.side !== cheer.side && cheer.t < 1.9) {
          sy -= 0.14 * Math.sin(Math.min(1, cheer.t / 1.9) * Math.PI); // the other side slumps
          face = FACE.sad;
        }
      }
      const s = f.size;
      const nod = -Math.atan2(ballY - 1.5, 13) * 0.6;
      const clap = Math.sin(t * 14 + f.ph) * 0.12 * wave;
      const up = Math.max(wave * 0.92, hype > 0.6 && f.ph > 4 ? hype * 0.6 : 0);
      arms.setXY(i, up + clap, f.flag ? 0.72 + clap : up - clap);
      moods.setX(i, face);
      q.setFromEuler(e.set(nod, f.yaw, roll, 'YXZ'));
      m.compose(pos.set(f.x, f.y + y, f.z), q, scl.set(s / Math.sqrt(sy), s * sy, s / Math.sqrt(sy)));
      bodies.setMatrixAt(i, m);
      faces.setMatrixAt(i, m);
      if (f.scarf) scarves.setMatrixAt(w++, m);
      if (f.cap) caps.setMatrixAt(h++, m);
      if (f.flag) {
        const swing = -0.12 + Math.sin(t * (2 + wave * 6 + hype * 3) + f.ph) * (0.16 + 0.4 * wave);
        q.setFromEuler(e.set(0.08, f.yaw * 0.5 + Math.sin(t * 1.3 + f.ph) * 0.2, swing));
        m.compose(pos.set(f.x + Math.cos(f.yaw) * 0.56 * s, f.y + y + 0.55 * s, f.z + 0.16), q, scl.setScalar(1));
        poles.setMatrixAt(k, m);
        cloths.setMatrixAt(k, m);
        k++;
      }
    });
    arms.needsUpdate = moods.needsUpdate = true;
    for (const mesh of [bodies, faces, scarves, caps, poles, cloths]) mesh.instanceMatrix.needsUpdate = true;
  }

  build({ sky: 0x8fd3ff, seat: 0xffffff });

  return {
    // sky: color the fans fade toward, seat: color of the seats.
    setArena: (a) => build(a),
    // CSS colors of the left and right team.
    setColors(pair) {
      if (pair[0] === colors[0] && pair[1] === colors[1]) return;
      colors = [...pair];
      paint();
    },
    // Where the ball is and how long the rally has been going.
    watch(x, y, rally, tense = false) {
      pressure = tense;
      ballX = x;
      ballY = y;
      hype += (Math.min(1, rally / 7) - hype) * 0.04;
    },
    // A point for team 0 (left) or 1 (right).
    celebrate(team) { cheer = { side: team === 0 ? -1 : 1, t: 0, len: 2.4 }; },
    // quality: 0 best .. 3 lowest. Slower devices get fewer fans that move less often.
    update(dt, t, quality = 0) {
      standing += (Number(pressure) - standing) * (1 - Math.exp(-4 * dt));
      const want = [1, 1, 0.55, 0.3][quality];
      if (want !== share) { share = want; build(last); }
      // Fast mode includes the fans in the cached stadium instead of redrawing
      // the instanced meshes and updating every fan's pose throughout the match.
      const cached = quality === 3 || (PHONE && quality === 2);
      if (root.userData.live === cached) {
        root.userData.live = !cached;
        root.userData.still = cached;
        scene.userData.stale?.();
      }
      if (cached) { cheer = null; return; }
      tickFlags(t);
      if (cheer && (cheer.t += dt) > cheer.len) cheer = null;
      nextWave -= dt;
      if (nextWave <= 0) { // now and then a wave just for fun
        nextWave = rnd(14, 24);
        cheer ??= { side: 0, t: 0, len: 1.3 };
      }
      const k = Math.min(1, 5 * dt);
      for (const f of fans) f.yaw += (Math.atan2(ballX - f.x, 3 - f.z) * 1.15 - f.yaw) * k;
      if (frame++ % (quality + 1) === 0) place(t);
    },
  };
}

function instanced(geo, mat, n) {
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;
  return mesh;
}

// One value per vertex.
function fill(geo, name, size, fn) {
  const p = geo.attributes.position;
  const a = new Float32Array(p.count * size);
  for (let i = 0; i < p.count; i++) a.set([].concat(fn(p.getX(i), p.getY(i), p.getZ(i), i)), i * size);
  geo.setAttribute(name, new THREE.BufferAttribute(a, size));
  return geo;
}
const gray = (v) => [v, v, v];

// How wide the pudding body is at local height y (-0.5 .. 0.5 from its middle).
const taper = (y) => (y < 0 ? 0.92 : 0.92 - y * 0.35);

// A pudding with two arms, 1 high. Darker toward the bottom, like real soft shade.
function bodyGeometry() {
  const body = new THREE.SphereGeometry(0.5, 12, 9);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setXYZ(i, p.getX(i) * taper(y), y < 0 ? y * 0.86 : y, p.getZ(i) * taper(y) * 0.9);
  }
  body.translate(0, 0.5, 0);
  fill(body, 'aArm', 1, () => 0);
  const parts = [body];
  for (const s of [-1, 1]) {
    const arm = new THREE.SphereGeometry(0.115, 7, 5).scale(0.8, 1.75, 0.9).rotateZ(s * 0.42).translate(s * 0.455, 0.36, 0.06);
    parts.push(fill(arm, 'aArm', 1, () => s));
  }
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  return fill(geo, 'color', 3, (x, y) => gray(0.66 + 0.42 * Math.min(1, y * 1.25)));
}

// Lambert, plus arms that swing up from the shoulder.
function armMaterial(color) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, color });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aArm; attribute vec2 aUp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if ( aArm != 0.0 ) {
          float a = aArm * ( aArm < 0.0 ? aUp.x : aUp.y ) * 2.25;
          vec2 shoulder = vec2( aArm * 0.36, 0.5 );
          vec2 d = transformed.xy - shoulder;
          transformed.xy = shoulder + vec2( cos( a ) * d.x - sin( a ) * d.y, sin( a ) * d.x + cos( a ) * d.y );
        }`);
  };
  mat.customProgramCacheKey = () => 'fanBody';
  return mat;
}

// The face: a curved patch that hugs the body; the picture on it changes with the mood.
function faceGeometry() {
  const geo = new THREE.PlaneGeometry(0.62, 0.43, 6, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + 0.1;
    const w = taper(y);
    const x = p.getX(i);
    p.setXYZ(i, x, y + 0.5, 0.9 * w * Math.sqrt(Math.max(0.01, 0.25 - y * y - (x / w) ** 2)) + 0.014);
  }
  return geo;
}

function faceMaterial() {
  const mat = new THREE.MeshBasicMaterial({ map: facePicture(), transparent: true, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFace;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vMapUv = ( vMapUv + vec2( mod( aFace, 2.0 ), 1.0 - floor( aFace / 2.0 ) ) ) * 0.5;`);
  };
  mat.customProgramCacheKey = () => 'fanFace';
  return mat;
}

// Four faces in one picture: smile, grin, joy (eyes shut, mouth wide open), sad.
function facePicture() {
  const W = 256;
  const H = 176;
  const cv = document.createElement('canvas');
  cv.width = W * 2;
  cv.height = H * 2;
  const g = cv.getContext('2d');
  const oval = (x, y, rx, ry, fillStyle) => {
    g.fillStyle = fillStyle;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  const dark = '#1d2733';
  g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate((i % 2) * W, Math.floor(i / 2) * H);
    for (const s of [-1, 1]) {
      const x = 128 + s * 46;
      oval(128 + s * 88, 112, 20, 13, 'rgba(255,90,110,.5)');
      if (i === FACE.joy) { // happy shut eyes
        g.strokeStyle = dark;
        g.lineWidth = 11;
        g.beginPath();
        g.arc(x, 76, 22, Math.PI * 1.12, Math.PI * 1.88);
        g.stroke();
        continue;
      }
      oval(x, 64, 29, 34, '#ffffff');
      const down = i === FACE.sad ? 9 : 0;
      oval(x - s * 5, 67 + down, 18, 22, dark);
      oval(x - s * 5 + 7, 58 + down, 7, 8, '#ffffff');
      if (i === FACE.sad) { // worried brows
        g.strokeStyle = dark;
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(x - s * 20, 16);
        g.lineTo(x + s * 20, 28);
        g.stroke();
      }
    }
    g.strokeStyle = dark;
    g.lineWidth = 8;
    if (i === FACE.smile) {
      g.beginPath();
      g.arc(128, 104, 20, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
    } else if (i === FACE.sad) {
      g.beginPath();
      g.arc(128, 144, 18, Math.PI * 1.2, Math.PI * 1.8);
      g.stroke();
    } else {
      const big = i === FACE.joy ? 1.45 : 1;
      g.save();
      g.beginPath();
      g.moveTo(128 - 24 * big, 108);
      g.quadraticCurveTo(128, 112, 128 + 24 * big, 108);
      g.quadraticCurveTo(128 + 20 * big, 108 + 34 * big, 128, 108 + 34 * big);
      g.quadraticCurveTo(128 - 20 * big, 108 + 34 * big, 128 - 24 * big, 108);
      g.fillStyle = '#7c1f33';
      g.fill();
      g.clip();
      oval(128, 108 + 34 * big, 17 * big, 13 * big, '#ff7d8f');
      g.restore();
    }
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// A stadium seat: back with a rounded top, and the pan.
function seatGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0.06);
  s.lineTo(-0.3, 0.46);
  s.quadraticCurveTo(-0.3, 0.6, -0.16, 0.6);
  s.lineTo(0.16, 0.6);
  s.quadraticCurveTo(0.3, 0.6, 0.3, 0.46);
  s.lineTo(0.3, 0.06);
  const back = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 3 });
  const pan = new THREE.BoxGeometry(0.6, 0.07, 0.42).translate(0, 0.14, 0.24).toNonIndexed();
  return fill(mergeGeometries([back, pan]), 'color', 3, (x, y) => gray(0.62 + 0.55 * Math.min(1, y * 1.7)));
}

// Striped scarf with a hanging end.
function scarfGeometry() {
  const ring = new THREE.TorusGeometry(0.425, 0.062, 5, 16).rotateX(Math.PI / 2).scale(1, 1.15, 0.9).translate(0, 0.37, 0).toNonIndexed();
  const end = new THREE.BoxGeometry(0.15, 0.27, 0.045, 1, 4, 1).rotateX(-0.12).translate(0.14, 0.25, 0.42).toNonIndexed();
  fill(ring, 'color', 3, (x, y, z, i) => gray(Math.floor(i / 6) % 2 ? 1.6 : 0.9));
  fill(end, 'color', 3, (x, y, z, i) => gray(Math.floor(i / 6) % 2 ? 1.6 : 0.9));
  return mergeGeometries([ring, end]);
}

function capGeometry() {
  const dome = new THREE.SphereGeometry(0.335, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.82, 0.95);
  const brim = new THREE.CylinderGeometry(0.22, 0.22, 0.035, 12).scale(1.05, 1, 0.95).translate(0, 0.01, 0.3);
  const knob = new THREE.SphereGeometry(0.04, 6, 4).translate(0, 0.275, 0);
  return mergeGeometries([dome, brim, knob]).rotateX(-0.16).translate(0, 0.785, -0.02);
}
