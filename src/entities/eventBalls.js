import * as THREE from 'three';
import { SEASONS } from '../config/season.js';

// The balls of the weekly events and of the seasons, drawn by the game itself: a real volleyball (six faces of three strips,
// neighbours turned) with painted panels. No files to download.
const S = 384;
const T = S / 3;

function ballGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1, 14, 14, 14);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  const nor = g.attributes.normal;
  const v = new THREE.Vector3();
  const perFace = pos.count / 6;
  for (let i = 0; i < pos.count; i++) {
    // tan: evenly sized squares, so the strips keep their width toward the edges
    v.set(...[pos.getX(i), pos.getY(i), pos.getZ(i)].map((c) => Math.tan(c * Math.PI / 2))).normalize();
    pos.setXYZ(i, v.x * 0.5, v.y * 0.5, v.z * 0.5);
    nor.setXYZ(i, v.x, v.y, v.z);
    if (Math.floor(i / perFace) >= 4) uv.setXY(i, uv.getY(i), 1 - uv.getX(i)); // front and back: strips stand up
  }
  g.computeBoundingSphere();
  return g;
}

function canvas(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  draw(c.getContext('2d'));
  return c;
}

// Leather with stitched seams; the same for every ball.
const bumps = () => canvas((x) => {
  x.fillStyle = '#aaa';
  x.fillRect(0, 0, S, S);
  for (let i = 0; i < 3; i++) {
    for (let w = 14; w > 0; w -= 2) {
      x.strokeStyle = `rgb(${[0, 1, 2].map(() => 170 - (14 - w) * 11).join()})`;
      x.lineWidth = w;
      x.strokeRect(0, i * T, S, T);
    }
  }
});

const strips = (x, colors) => colors.forEach((c, i) => {
  const g = x.createLinearGradient(0, i * T, 0, (i + 1) * T);
  g.addColorStop(0, c[0]);
  g.addColorStop(1, c[1] ?? c[0]);
  x.fillStyle = g;
  x.fillRect(0, i * T, S, T);
});
const dot = (x, cx, cy, r, color) => { x.fillStyle = color; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
// Turned a quarter: upright on the front of the ball, where the strips stand.
function shape(x, points, cx, cy, size, color, line) {
  x.beginPath();
  points.forEach(([a, b]) => x.lineTo(cx - b * size, cy + a * size));
  x.closePath();
  x.fillStyle = color;
  x.fill();
  if (line) { x.strokeStyle = line; x.lineWidth = 6; x.lineJoin = 'round'; x.stroke(); }
}
const STAR = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 0.45 : 1;
  return [Math.sin(i * Math.PI / 5) * r, -Math.cos(i * Math.PI / 5) * r];
});
const BOLT = [[0.25, -1], [-0.55, 0.15], [-0.05, 0.15], [-0.3, 1], [0.6, -0.25], [0.08, -0.25]];
const MID = S / 2;

const PAINT = {
  ball_ev_moon(x) {
    strips(x, [['#efe6c8', '#d8cba0'], ['#4a3bb0', '#33268a'], ['#efe6c8', '#d8cba0']]);
    for (const [a, b, r] of [[60, 40, 20], [150, 84, 13], [250, 44, 26], [338, 88, 15], [90, 306, 24], [190, 340, 14], [290, 300, 19], [350, 350, 12]]) {
      dot(x, a, b, r, '#bfb083');
      dot(x, a + 3, b + 4, r * 0.78, '#cfc195');
    }
    shape(x, STAR, MID, MID, 42, '#ffd84a', '#1d1650');
    shape(x, STAR, 70, MID - 18, 16, '#fff');
    shape(x, STAR, 312, MID + 20, 18, '#fff');
  },
  ball_ev_candy(x) {
    strips(x, [['#ff8ed0', '#ff5fb4'], ['#fff6fb', '#ffe3f2'], ['#62d9f5', '#2fb8e6']]);
    x.save();
    x.beginPath();
    x.rect(0, T, S, T);
    x.clip();
    x.strokeStyle = '#ff5fb4';
    x.lineWidth = 22;
    for (let i = -2; i < 9; i++) { x.beginPath(); x.moveTo(i * 60, T - 10); x.lineTo(i * 60 + 90, 2 * T + 10); x.stroke(); }
    x.restore();
    for (const [a, b, r] of [[50, 60, 22], [140, 36, 12], [210, 88, 17], [320, 54, 26], [70, 330, 14], [160, 310, 24], [270, 344, 16], [345, 300, 12]]) {
      dot(x, a, b, r, 'rgba(255,255,255,.85)');
      dot(x, a, b, r * 0.72, b < T ? '#ff8ed0' : '#62d9f5');
      dot(x, a - r * 0.3, b - r * 0.3, r * 0.24, '#fff');
    }
  },
  ball_ev_storm(x) {
    strips(x, [['#19b5a8', '#0e8f93'], ['#f4fbff', '#dbeef5'], ['#134e6f', '#0d3a57']]);
    x.lineCap = 'round';
    const swirl = (cx, cy, r, color) => {
      x.strokeStyle = color;
      x.lineWidth = 11;
      x.beginPath();
      for (let a = 0; a < 11; a += 0.2) x.lineTo(cx + Math.cos(a) * r * (a / 11), cy + Math.sin(a) * r * (a / 11));
      x.stroke();
    };
    swirl(MID, MID, 52, '#0e8f93');
    swirl(80, MID, 34, '#134e6f');
    swirl(304, MID, 34, '#134e6f');
    for (const [a, b, l] of [[40, 40, 120], [200, 66, 140], [70, 96, 90], [50, 300, 150], [230, 330, 110], [90, 352, 80]]) {
      x.strokeStyle = 'rgba(255,255,255,.8)';
      x.lineWidth = 9;
      x.beginPath();
      x.moveTo(a, b);
      x.lineTo(a + l, b);
      x.stroke();
    }
  },
  ball_ev_titan(x) {
    strips(x, [['#4b5563', '#333c49'], ['#f5b52e', '#d98a0f'], ['#4b5563', '#333c49']]);
    for (const cy of [T / 2, S - T / 2]) {
      for (let i = 0; i < 5; i++) {
        shape(x, [[-1, 0.5], [-1, -0.1], [0, -0.6], [1, -0.1], [1, 0.5], [0, 0]], 40 + i * 76, cy, 34, '#e2571f');
      }
    }
    for (let i = 0; i < 6; i++) { dot(x, 32 + i * 64, MID, 17, '#8a5206'); dot(x, 30 + i * 64, MID - 3, 13, '#ffe08a'); }
  },
  ball_ev_snow(x) {
    strips(x, [['#ffffff', '#dff2ff'], ['#3f9cf0', '#2271d0'], ['#ffffff', '#dff2ff']]);
    const flake = (cx, cy, r, color, w) => {
      x.strokeStyle = color;
      x.lineWidth = w;
      x.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        x.save();
        x.translate(cx, cy);
        x.rotate(i * Math.PI / 3);
        x.beginPath();
        x.moveTo(0, 0); x.lineTo(0, -r);
        x.moveTo(-r * 0.3, -r * 0.85); x.lineTo(0, -r * 0.55); x.lineTo(r * 0.3, -r * 0.85);
        x.stroke();
        x.restore();
      }
    };
    flake(MID, MID, 50, '#fff', 8);
    flake(76, MID, 28, '#cfe9ff', 6);
    flake(308, MID, 28, '#cfe9ff', 6);
    for (const [a, b, r] of [[64, 62, 34], [190, 58, 24], [316, 66, 36], [70, 322, 26], [196, 320, 36], [322, 318, 24]]) flake(a, b, r, '#69b9f5', 6);
  },
  ball_ev_bolt(x) {
    strips(x, [['#6d3df0', '#4a22bd'], ['#1e1b4b', '#141238'], ['#6d3df0', '#4a22bd']]);
    shape(x, BOLT, MID, MID, 58, '#ffe14a', '#fff7c2');
    shape(x, BOLT, 74, MID, 40, '#ffe14a');
    shape(x, BOLT, 310, MID, 40, '#ffe14a');
    for (const [a, b] of [[60, 64], [190, 60], [320, 68], [60, 322], [190, 318], [320, 326]]) shape(x, BOLT, a, b, 36, '#b79bff');
  },
  ball_ev_pixel(x) {
    const colors = ['#ff4d8d', '#22d3a8', '#ffd23f', '#4aa8ff', '#1b1440'];
    const n = 12;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const strip = Math.floor(j / 4);
        const c = strip === 1 ? ((i + j) % 2 ? 4 : 1) : (i * 7 + j * 3 + ((i * j) % 5)) % 5;
        x.fillStyle = colors[c];
        x.fillRect(i * S / n, j * S / n, S / n + 1, S / n + 1);
      }
    }
  },
  ball_ev_dragon(x) {
    strips(x, [['#dc2626', '#a01313'], ['#f8c23a', '#e08d12'], ['#dc2626', '#a01313']]);
    for (const top of [0, 2 * T]) {
      x.save();
      x.beginPath();
      x.rect(0, top, S, T);
      x.clip();
      for (let j = 4; j >= 0; j--) {
        for (let i = -1; i < 7; i++) {
          const cx = i * 64 + (j % 2) * 32 + 32;
          const cy = top + j * 32 - 10;
          dot(x, cx, cy, 36, '#f8a91f');
          dot(x, cx, cy - 4, 33, j % 2 ? '#cf1f1f' : '#b01616');
        }
      }
      x.restore();
    }
    const FLAME = [[0, -1], [0.35, -0.35], [0.6, -0.5], [0.62, 0.3], [0.3, 0.85], [-0.3, 0.85], [-0.62, 0.3], [-0.5, -0.25], [-0.25, -0.1]];
    for (const [a, s] of [[MID, 54], [82, 40], [302, 40]]) {
      shape(x, FLAME, a, MID, s, '#c21717');
      shape(x, FLAME, a - s * 0.3, MID, s * 0.5, '#fff0a6');
    }
  },
};

// Signs of the season balls (config/season.js): (canvas, x, y, size, color, color behind it)
const petals = (x, cx, cy, r, color, n, wide) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    dot(x, cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58, r * wide, color);
  }
};
const HEART = Array.from({ length: 40 }, (_, i) => {
  const a = (i / 40) * Math.PI * 2;
  return [Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];
});
const SIGNS = {
  star: (x, cx, cy, r, c) => shape(x, STAR, cx, cy, r, c),
  heart: (x, cx, cy, r, c) => shape(x, HEART, cx, cy, r * 0.9, c),
  bolt: (x, cx, cy, r, c) => shape(x, BOLT, cx, cy, r, c, '#16204a'),
  gem: (x, cx, cy, r, c) => { shape(x, [[-0.5, -0.8], [0.5, -0.8], [1, -0.2], [0, 1], [-1, -0.2]], cx, cy, r * 0.9, c); shape(x, [[-0.35, -0.25], [0.35, -0.25], [0, 0.6]], cx, cy, r * 0.9, '#fff3c4'); },
  drop: (x, cx, cy, r, c) => { shape(x, Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.sin(a) * Math.sin(a / 2) * 0.85, -Math.cos(a)]; }), cx, cy, r, c); dot(x, cx - r * 0.45, cy - r * 0.2, r * 0.16, '#fff'); },
  leaf: (x, cx, cy, r, c) => {
    shape(x, Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.sin(a) * 0.62 * Math.abs(Math.sin(a)) ** 0.6, -Math.cos(a)]; }), cx, cy, r, c);
    shape(x, [[-0.05, -0.8], [0.05, -0.8], [0.05, 1.2], [-0.05, 1.2]], cx, cy, r, 'rgba(255,255,255,.65)');
  },
  flower: (x, cx, cy, r, c) => { petals(x, cx, cy, r, c, 5, 0.42); dot(x, cx, cy, r * 0.28, '#ffe27a'); },
  gear: (x, cx, cy, r, c, back) => { petals(x, cx, cy, r * 1.35, c, 8, 0.15); dot(x, cx, cy, r * 0.78, c); dot(x, cx, cy, r * 0.34, back); },
  moon: (x, cx, cy, r, c, back) => { dot(x, cx, cy, r * 0.9, c); dot(x, cx + r * 0.34, cy - r * 0.34, r * 0.74, back); },
  planet: (x, cx, cy, r, c) => {
    dot(x, cx, cy, r * 0.6, c);
    x.strokeStyle = '#fff';
    x.lineWidth = r * 0.16;
    x.beginPath();
    x.ellipse(cx, cy, r * 1.05, r * 0.3, 1.1, 0, 7);
    x.stroke();
  },
  flake: (x, cx, cy, r, c) => {
    x.strokeStyle = c;
    x.lineWidth = r * 0.17;
    x.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      x.save();
      x.translate(cx, cy);
      x.rotate(i * Math.PI / 3);
      x.beginPath();
      x.moveTo(0, 0); x.lineTo(0, -r);
      x.moveTo(-r * 0.3, -r * 0.85); x.lineTo(0, -r * 0.55); x.lineTo(r * 0.3, -r * 0.85);
      x.stroke();
      x.restore();
    }
  },
};
for (const { ballId, ball } of SEASONS) {
  PAINT[ballId] = (x) => {
    strips(x, ball.strips.map((c) => [c, `#${new THREE.Color(c).multiplyScalar(0.72).getHexString()}`]));
    const sign = SIGNS[ball.sign];
    sign(x, MID, MID, 46, ball.ink, ball.strips[1]);
    sign(x, 70, MID, 26, ball.ink, ball.strips[1]);
    sign(x, 314, MID, 26, ball.ink, ball.strips[1]);
    for (const a of [64, MID, S - 64]) {
      sign(x, a, T / 2, 22, 'rgba(255,255,255,.75)', ball.strips[0]);
      sign(x, a, S - T / 2, 22, 'rgba(255,255,255,.75)', ball.strips[2]);
    }
  };
}

const GLOW = { ball_ev_bolt: 0.35, ball_ev_pixel: 0.3, ball_ev_moon: 0.2, ball_se_galaxy: 0.2, ball_se_mystery: 0.2 };

// { ball_ev_moon: Object3D, ... }, used like the loaded ball models.
export function eventBallModels() {
  const geo = ballGeometry();
  const bump = new THREE.CanvasTexture(bumps());
  return Object.fromEntries(Object.entries(PAINT).map(([id, paint]) => {
    const map = new THREE.CanvasTexture(canvas((x) => {
      paint(x);
      x.strokeStyle = 'rgba(12,16,34,.55)'; // seams
      x.lineWidth = 7;
      for (let i = 0; i < 3; i++) x.strokeRect(0, i * T, S, T);
    }));
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2, roughness: 0.42, metalness: id === 'ball_ev_titan' ? 0.35 : 0.02 });
    if (GLOW[id]) Object.assign(mat, { emissive: new THREE.Color(0xffffff), emissiveMap: map, emissiveIntensity: GLOW[id] });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(geo, mat));
    return [id, group];
  }));
}
