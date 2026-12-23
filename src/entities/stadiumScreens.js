import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { L, arenaName } from '../core/i18n.js';
import { PHONE } from '../core/quality.js';
import { drawBall } from './flags.js';

// Everything in the stadium that shows a picture: the moving sponsor boards and the score screen.
// The sponsors are made up.

const K = PHONE ? 0.5 : 1; // phones get smaller pictures: each point paints and sends them again

export const FONT = "'Lilita One', 'Fredoka', system-ui, sans-serif";

// ---------- sponsor boards ----------
// strip(y0, y1, d): builds the long curved strip they run on (stadium.js).
// later(what, paint, texture, done): paints it in a quiet moment (core/chores.js).
export function createAds(root, strip, later) {
  const base = adPicture();
  const goals = [adPicture(), adPicture()]; // one per team, ready before the point
  const mat = new THREE.MeshBasicMaterial({ map: base.tex, side: THREE.DoubleSide });
  const frame = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const strips = new THREE.Mesh(strip(0.06, 0.94), mat);
  strips.userData.live = true; // they run (core/still.js)
  root.add(strips, new THREE.Mesh(strip(0.94, 1.02, -0.42), frame), new THREE.Mesh(strip(0, 0.07, -0.42), frame));
  let party = 0;
  let boards = [];
  const paint = () => boards.length && base.draw(boards);
  document.fonts?.ready.then(paint);
  return {
    // Seconds of point celebration left.
    get party() { return party; },
    setArena(a, S) {
      frame.color.set(S.post);
      const [x, y, z] = S.ads;
      boards = [
        { text: 'BLOB VOLLEY', icon: 'ball', look: x },
        { text: L('KUMSAL KOLA', 'BEACH COLA'), icon: 'cup', look: z },
        { text: arenaName(a.id, a.name), icon: 'star', look: y },
        { text: L('SMAÇ SPOR', 'SPIKE SPORTS'), icon: 'bolt', look: x },
        { text: L('HOP AYRAN', 'HOP SODA'), icon: 'cup', look: y },
        { text: L('PALMİYE TATİL', 'PALM RESORT'), icon: 'sun', look: z },
      ];
      paint();
      mat.map = base.tex;
      party = 0;
    },
    setColors(colors) {
      const text = L('SAYI!', 'POINT!');
      goals.forEach((goal, i) => {
        const solid = { text, icon: 'star', look: [colors[i], colors[i], '#ffffff'] };
        const light = { text, icon: 'ball', look: ['#ffffff', '#ffffff', colors[i]] };
        later(`goal${i}`, () => goal.draw([solid, light, solid, light, solid, light]), goal.tex);
      });
    },
    celebrate(team) {
      mat.map = goals[team].tex;
      party = 2.2;
    },
    update(dt, t) {
      base.tex.offset.x = (t * 0.022) % 1;
      for (const goal of goals) goal.tex.offset.x = (t * 0.2) % 1;
      if (party > 0 && (party -= dt) <= 0) mat.map = base.tex;
    },
  };
}

function adPicture() {
  const c = document.createElement('canvas');
  const W = 2560;
  const H = 128;
  c.width = W * K;
  c.height = H * K;
  const g = c.getContext('2d');
  g.scale(K, K);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return {
    tex,
    draw(boards) {
      const w = W / boards.length;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      boards.forEach(({ text, icon, look: [from, to, ink] }, i) => {
        const x = Math.round(i * w);
        const bg = g.createLinearGradient(x, 0, x + w, 0);
        bg.addColorStop(0, from);
        bg.addColorStop(1, to);
        g.fillStyle = bg;
        g.fillRect(x, 0, Math.ceil(w), H);
        g.fillStyle = 'rgba(255,255,255,.1)'; // a slanted shine
        g.beginPath();
        g.moveTo(x + w * 0.62, H);
        g.lineTo(x + w * 0.74, 0);
        g.lineTo(x + w, 0);
        g.lineTo(x + w, H);
        g.fill();
        let px = 62;
        do { g.font = `400 ${px}px ${FONT}`; px -= 3; } while (g.measureText(text).width > w - 130 && px > 30);
        const left = x + (w - g.measureText(text).width - 74) / 2;
        drawIcon(g, icon, left + 27, 64, 27, ink, from);
        g.fillStyle = ink;
        g.fillText(text, left + 74, 68);
        g.fillStyle = 'rgba(0,0,0,.28)'; // the gap between two boards
        g.fillRect(x - 2, 0, 4, H);
      });
      tex.needsUpdate = true;
    },
  };
}

function drawIcon(g, kind, x, y, r, ink, back) {
  if (kind === 'ball') { drawBall(g, x, y, r, ink, back); return; }
  g.save();
  g.translate(x, y);
  g.fillStyle = ink;
  g.beginPath();
  if (kind === 'star') {
    for (let i = 0; i < 10; i++) {
      const k = i % 2 ? r * 0.48 : r * 1.08;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
  } else if (kind === 'bolt') {
    for (const [px, py] of [[0.25, -1.1], [-0.65, 0.2], [-0.05, 0.2], [-0.25, 1.1], [0.7, -0.25], [0.08, -0.25]]) g.lineTo(px * r, py * r);
  } else if (kind === 'cup') { // with lid and straw
    for (const [px, py] of [[-0.7, -0.45], [0.7, -0.45], [0.48, 1.05], [-0.48, 1.05]]) g.lineTo(px * r, py * r);
    g.closePath();
    g.rect(-0.85 * r, -0.78 * r, 1.7 * r, 0.22 * r);
    g.rect(0.12 * r, -1.3 * r, 0.16 * r, 0.52 * r);
  } else { // sun
    g.arc(0, 0, r * 0.58, 0, Math.PI * 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.moveTo(Math.cos(a - 0.2) * r * 0.74, Math.sin(a - 0.2) * r * 0.74);
      g.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15);
      g.lineTo(Math.cos(a + 0.2) * r * 0.74, Math.sin(a + 0.2) * r * 0.74);
    }
  }
  g.fill();
  g.restore();
}

// ---------- the big screen ----------
function roundRect(shape, w, h, r) {
  const x = w / 2;
  const y = h / 2;
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.quadraticCurveTo(x, -y, x, -y + r);
  shape.lineTo(x, y - r);
  shape.quadraticCurveTo(x, y, x - r, y);
  shape.lineTo(-x + r, y);
  shape.quadraticCurveTo(-x, y, -x, y - r);
  shape.lineTo(-x, -y + r);
  shape.quadraticCurveTo(-x, -y, -x + r, -y);
  return shape;
}

// It has three pictures, painted ahead of time (core/chores.js): the score, and for each team
// the shout for its next point.
export function createScreen(root, later) {
  const W = 1024;
  const H = 464;
  const page = () => {
    const c = document.createElement('canvas');
    c.width = W * K;
    c.height = H * K;
    const ctx = c.getContext('2d');
    ctx.scale(K, K);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return { ctx, tex };
  };
  const board = page();
  const shouts = [page(), page()];
  let g = board.ctx; // the picture being painted
  const group = new THREE.Group();
  root.add(group);
  group.userData.live = true;

  // Dark rounded housing, a thin light line around the picture, speakers on both sides, truss legs.
  const caseMat = new THREE.MeshLambertMaterial({ color: 0x22324a });
  const metal = new THREE.MeshLambertMaterial();
  const lineMat = new THREE.MeshBasicMaterial();
  const housing = new THREE.ExtrudeGeometry(roundRect(new THREE.Shape(), 6.7, 3.26, 0.3), {
    depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 5,
  }).translate(0, 0, -0.25);
  const ring = roundRect(new THREE.Shape(), 6.44, 3.0, 0.2);
  ring.holes.push(roundRect(new THREE.Path(), 6.32, 2.88, 0.16));
  const line = new THREE.Mesh(new THREE.ShapeGeometry(ring, 5).translate(0, 0, 0.12), lineMat);
  line.userData.glow = true;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(6.28, 2.84).translate(0, 0, 0.115), new THREE.MeshBasicMaterial({ map: board.tex }));
  const boxes = [];
  const cones = [];
  const legs = [];
  for (const s of [-1, 1]) {
    boxes.push(new THREE.BoxGeometry(0.72, 2.5, 0.5).translate(s * 3.82, 0, -0.12));
    for (const y of [-0.8, 0, 0.8]) cones.push(new THREE.RingGeometry(0.1, 0.27, 16).translate(s * 3.82, y, 0.14));
    for (const x of [2.3, 2.7]) legs.push(new THREE.BoxGeometry(0.09, 5, 0.09).translate(s * x, -3.9, -0.1));
    for (let y = -2.1; y > -6; y -= 0.55) legs.push(new THREE.BoxGeometry(0.42, 0.06, 0.06).rotateZ(s * 0.6).translate(s * 2.5, y, -0.1));
  }
  group.add(
    new THREE.Mesh(housing, caseMat),
    line,
    face,
    new THREE.Mesh(mergeGeometries(boxes), caseMat),
    new THREE.Mesh(mergeGeometries(cones), new THREE.MeshLambertMaterial({ color: 0x5a6f8c })),
    new THREE.Mesh(mergeGeometries(legs), metal),
  );

  let scores = [0, 0];
  let colors = ['#3fa9e0', '#f39a2b'];
  let teams = [{}, {}];
  let accent = '#ffcc2e';
  let shout = null; // { team, t }
  let champ = null; // the team that won the match
  const pictures = new Map();

  const picture = (url) => {
    if (!url) return null;
    if (!pictures.has(url)) {
      const img = new Image();
      img.onload = draw;
      img.src = url;
      pictures.set(url, img);
    }
    const img = pictures.get(url);
    return img.complete && img.naturalWidth ? img : null;
  };
  const text = (str, x, y, px, color, max) => {
    do { g.font = `400 ${px}px ${FONT}`; px -= 3; } while (g.measureText(str).width > max && px > 14);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillText(str, x, y + px * 0.07);
    g.fillStyle = color;
    g.fillText(str, x, y);
  };
  // Hero picture in a white ring.
  const badge = (i, x, y, r) => {
    const bg = g.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(1, colors[i]);
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = bg;
    g.fill();
    g.clip();
    const img = picture(teams[i].portrait);
    if (img) g.drawImage(img, x - r * 1.02, y - r * 0.98, r * 2.04, r * 2.04);
    g.restore();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.lineWidth = r * 0.09;
    g.strokeStyle = '#ffffff';
    g.stroke();
  };
  // Fine lamp rows and a soft shine from above.
  const finish = () => {
    g.fillStyle = 'rgba(0,0,0,.07)';
    for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2);
    const shine = g.createLinearGradient(0, 0, 0, H * 0.5);
    shine.addColorStop(0, 'rgba(255,255,255,.14)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shine;
    g.fillRect(0, 0, W, H * 0.5);
  };

  function drawShout(i, word, score) {
    g.fillStyle = colors[i];
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.15)';
    const cx = W * 0.25;
    const cy = H * 0.5;
    for (let k = 0; k < 14; k++) { // rays behind the hero
      const a = (k / 14) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * 1200, cy + Math.sin(a) * 1200);
      g.lineTo(cx + Math.cos(a + 0.22) * 1200, cy + Math.sin(a + 0.22) * 1200);
      g.fill();
    }
    badge(i, cx, cy, 190);
    text(word, W * 0.71, H * 0.38, 190, '#ffffff', 470);
    text(`${score[0]} - ${score[1]}`, W * 0.69, H * 0.76, 120, '#fff3b0', 500);
  }

  function drawScore() {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1b2f57');
    bg.addColorStop(1, '#0a1530');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    [0, 1].forEach((i) => {
      const X = (v) => (i ? W - v : v); // the right half mirrors the left
      const side = g.createLinearGradient(X(0), 0, X(390), 0);
      side.addColorStop(0, colors[i]);
      side.addColorStop(1, 'rgba(10,21,48,.2)');
      g.fillStyle = side;
      g.beginPath();
      g.moveTo(X(0), 0);
      g.lineTo(X(392), 0);
      g.lineTo(X(312), H);
      g.lineTo(X(0), H);
      g.fill();
      g.strokeStyle = accent;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(X(392), 0);
      g.lineTo(X(312), H);
      g.stroke();
      badge(i, X(176), 182, 138);
      const left = i ? W - 320 : 0;
      g.fillStyle = 'rgba(8,16,36,.72)';
      g.fillRect(left, H - 112, 320, 112);
      g.fillStyle = colors[i];
      g.fillRect(left, H - 112, 320, 8);
      text(teams[i].name ?? '', X(160), H - 50, 62, '#ffffff', 290);
      text(String(scores[i]), X(W / 2 - 86), H * 0.5, 200, '#ffffff', 140);
    });
    g.fillStyle = accent;
    for (const y of [0.4, 0.58]) {
      g.beginPath();
      g.arc(W / 2, H * y, 13, 0, Math.PI * 2);
      g.fill();
    }
  }

  const paint = (what, to, how, done) => later(what, () => {
    g = to.ctx;
    how();
    finish();
    to.tex.needsUpdate = true;
  }, to.tex, done);
  const said = ['', '']; // the score each shout has on it
  const paintShout = (i, score, word = L('SAYI!', 'POINT!'), done) => {
    said[i] = score.join();
    paint(`shout${i}`, shouts[i], () => drawShout(i, word, score), done);
  };
  // The shouts for the next point; not while one of them is up.
  const guess = () => {
    if (!shout && champ === null) shouts.forEach((_, i) => paintShout(i, scores.map((s, k) => s + (k === i ? 1 : 0))));
  };
  const show = () => { face.material.map = (shout ? shouts[shout.team] : board).tex; };
  function draw() {
    paint('score', board, drawScore);
    guess();
  }
  draw();
  document.fonts?.ready.then(draw);

  return {
    color: (team) => colors[team] ?? '#ffcc2e',
    setStyle(S, theme) {
      accent = S.screen;
      lineMat.color.set(accent);
      metal.color.set(S.post);
      group.position.set(0, theme === 'dojo' ? 6.3 : 5.9, -14.2);
      shout = champ = null;
      show();
      draw();
    },
    setScore(s, cols) {
      if (s[0] === scores[0] && s[1] === scores[1] && cols[0] === colors[0] && cols[1] === colors[1]) return;
      scores = [...s];
      const plain = cols[0] === colors[0] && cols[1] === colors[1];
      colors = [...cols];
      if (plain) paint('score', board, drawScore); // the shouts follow when this one is over
      else draw();
    },
    setTeams(list) { teams = list; draw(); },
    champion(team) {
      champ = team;
      shout = null;
      if (team === null) { show(); guess(); return; }
      paintShout(team, scores, L('KAZANDI!', 'WINNER!'), () => { if (champ === team) face.material.map = shouts[team].tex; });
    },
    celebrate(team) {
      shout = { team, t: 2.2 };
      show();
      if (said[team] !== scores.join()) paintShout(team, scores); // two points at once: right a moment later
    },
    update(dt) {
      if (!shout || (shout.t -= dt) > 0) return;
      shout = null;
      if (champ === null) show();
      guess();
    },
  };
}
