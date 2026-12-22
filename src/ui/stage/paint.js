import { CONFIG } from '../../config/config.js';
import { FRAMES, GEMS } from '../heroFrames.js';
import { sceneUrl } from '../heroScenes.js';
import { art, iconUrl } from '../art.js';
import { powerOf, short } from '../heroCard.js';
import { L, blobName, blobTitle, rarityName, superName, superDesc } from '../../core/i18n.js';
import { superOf } from '../../core/supers.js';
import { masteryAt, rankOf } from '../../config/mastery.js';

// Pictures for the heroes screen (pickStage.js), each painted once and then only moved by the graphics chip.
// They look like the same parts in heroCard.css and pickSolo.css, which stay for the other screens.
const INK = '#14233f';
const SHOW = "'Lilita One', 'Fredoka', sans-serif";
const TEXT = "'Fredoka', sans-serif";
const getStatNames = () => [['speed', L('HIZ', 'SPEED')], ['jump', L('ZIPLAMA', 'JUMP')], ['power', L('GÜÇ', 'POWER')]];
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
export const rarColor = (blob) => CONFIG.rarities[blob.rarity]?.color ?? '#8fa3b8';

// ---------- pictures these are made of ----------
const images = new Map();
function load(src) {
  if (!src) return Promise.resolve(null);
  if (!images.has(src)) {
    const img = new Image();
    const entry = { img: null };
    entry.done = new Promise((ok) => { img.onload = () => { entry.img = img; ok(img); }; img.onerror = () => ok(null); });
    img.src = src;
    images.set(src, entry);
  }
  return images.get(src).done;
}
const got = (src) => images.get(src)?.img ?? null;
const bare = (url) => url.slice(5, -2); // url("...")
const STAT_ICONS = { speed: '👟', jump: '🐸', power: '💪' };

export function loadPictures(blobs, portraits) {
  const list = [...Object.values(FRAMES), ...Object.values(GEMS)].map(bare);
  for (const b of blobs) list.push(bare(sceneUrl(b.id)), portraits[b.id], iconUrl(superOf(b).icon));
  for (const i of [...Object.values(STAT_ICONS), '⚡']) list.push(iconUrl(i));
  list.push(art('room'));
  const fonts = ["20px 'Lilita One'", "600 20px 'Fredoka'", "700 20px 'Fredoka'", "800 20px 'Fredoka'"].map((f) => document.fonts.load(f, 'AĞİŞç09').catch(() => null));
  return Promise.all([...list.map(load), ...fonts]);
}
export const loadPicture = load;

// The room with its shading in one picture (.pick-room and .solo::after in pickSolo.css). low: height of the strip and the buttons.
export function paintRoom(w, h, low, px) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * px); c.height = Math.round(h * px);
  const g = c.getContext('2d', { alpha: false });
  g.scale(px, px);
  g.fillStyle = '#1b1733';
  g.fillRect(0, 0, w, h);
  const img = got(art('room'));
  const rh = Math.max(w * 0.5625, h) * 1.1, rw = rh * 1.7778;
  if (img) g.drawImage(img, (w - rw) / 2, (h - low) * 0.875 - rh * 0.708, rw, rh);
  const shade = (x0, y0, x1, y1, stops) => {
    const f = g.createLinearGradient(x0, y0, x1, y1);
    for (const [at, col] of stops) f.addColorStop(Math.min(1, Math.max(0, at)), col);
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
  };
  shade(0, 0, w, 0, [[0, 'rgba(12,10,34,.46)'], [0.32, 'rgba(12,10,34,0)'], [0.68, 'rgba(12,10,34,0)'], [1, 'rgba(12,10,34,.46)']]);
  shade(0, h, 0, 0, [[(low * 0.72) / h, '#14112b'], [low / h, 'rgba(20,17,43,.5)'], [low / h + 0.09, 'rgba(20,17,43,0)']]);
  shade(0, 0, 0, h, [[0, 'rgba(12,10,34,.72)'], [0.18, 'rgba(12,10,34,0)']]);
  return c;
}

// ---------- small helpers ----------
export function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, k, alpha = 1) => { // k of a, the rest b
  const p = rgb(a), q = rgb(b);
  return `rgba(${p.map((v, i) => Math.round(v * k + q[i] * (1 - k))).join(',')},${alpha})`;
};
function box(g, x, y, w, h, r) {
  const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r];
  g.beginPath();
  g.moveTo(x + a, y);
  g.arcTo(x + w, y, x + w, y + h, b);
  g.arcTo(x + w, y + h, x, y + h, c);
  g.arcTo(x, y + h, x, y, d);
  g.arcTo(x, y, x + w, y, a);
  g.closePath();
}
function fade(g, x0, y0, x1, y1, ...stops) {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => f.addColorStop(o, c));
  return f;
}
function glowOf(g, x, y, r, ...stops) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => f.addColorStop(o, c));
  return f;
}
function write(g, text, x, y, { size, font = SHOW, weight = 400, fill = '#fff', line = 0, ink = INK, align = 'left', space = 0, max = 0 }) {
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  if ('letterSpacing' in g) g.letterSpacing = `${space}px`;
  const base = y + size * 0.355; // y is the middle of the capitals
  const tall = max ? g.measureText(text).width : 0;
  if (tall > max) { // too long: narrower letters, same height
    g.save();
    g.translate(x, 0);
    g.scale(max / tall, 1);
    g.translate(-x, 0);
  }
  if (line) { g.lineWidth = line; g.strokeStyle = ink; g.strokeText(text, x, base); }
  g.fillStyle = fill;
  g.fillText(text, x, base);
  const w = g.measureText(text).width;
  if (tall > max) g.restore();
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return w;
}
const shadow = (g, color, blur, dx = 0, dy = 0) => { g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = dx; g.shadowOffsetY = dy; };
const noShadow = (g) => shadow(g, 'transparent', 0);

// ---------- the hero card ----------
// In hundredths of its width: 100 x 128, with room round it for the hat, the stone and the glow. Three
// pictures side by side: card, hero, writing. The hero can so move in front of its card.
export const CARD = { w: 100, h: 128, pad: 12, cellW: 124, cellH: 152 };

// least: the smallest writing allowed, in card units (a card is 100 wide), so small screens stay readable.
export function paintCard(blob, { portrait, level, locked, have, need, least = 0 }, px) {
  const k = px / CARD.cellW;
  const c = sheet(px * 3, CARD.cellH * k);
  const cell = c.width / 3;
  const g = c.getContext('2d');
  const rc = rarColor(blob);
  const cellAt = (n) => g.setTransform(k, 0, 0, k, cell * n + CARD.pad * k, CARD.pad * k);

  // card
  cellAt(0);
  shadow(g, 'rgba(4,9,22,.75)', 6 * k, 0, 3 * k);
  g.fillStyle = INK;
  box(g, 3, 4, 94, 121, 13);
  g.fill();
  noShadow(g);
  g.save();
  box(g, 5, 5, 90, 118, 8);
  g.clip();
  g.fillStyle = hex(blob.color);
  g.fillRect(5, 5, 90, 118);
  const world = got(bare(sceneUrl(blob.id)));
  if (world) g.drawImage(world, 4.6, 5, 90.8, 118);
  const lx = 50, ly = 52;
  g.globalAlpha = 0.55;
  g.fillStyle = glowOf(g, lx, ly, 60, [0, 'rgba(255,255,255,.95)'], [0.34, mix(rc, '#ffffff', 0.45, 0.72)], [0.74, mix(rc, '#ffffff', 0.45, 0)]);
  g.fillRect(-10, -8, 120, 120);
  if (blob.rarity === 'epic' || blob.rarity === 'legendary') {
    g.fillStyle = glowOf(g, lx, ly, 60, [0.2, 'rgba(255,255,255,0)'], [0.34, 'rgba(255,255,255,.5)'], [0.92, 'rgba(255,255,255,0)']);
    for (let a = 0; a < 16; a++) {
      const t = ((a * 22.5 - 90) * Math.PI) / 180;
      g.beginPath();
      g.moveTo(lx, ly);
      g.arc(lx, ly, 60, t, t + (8 * Math.PI) / 180);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  const low = mix(rc, '#0a1228', 0.3, 0.97);
  g.fillStyle = fade(g, 0, 5, 0, 123, [0.46, mix(rc, '#0a1228', 0.3, 0)], [0.84, low], [1, low]);
  g.fillRect(5, 5, 90, 118);
  g.restore();
  const edge = got(bare(FRAMES[blob.rarity] ?? FRAMES.common));
  if (edge) {
    const xs = [[0, 40, 0, 20], [40, 40, 20, 60], [80, 40, 80, 20]];
    const ys = [[0, 40, 0, 20], [40, 40, 20, 88], [80, 40, 108, 20]];
    xs.forEach(([sx, sw, dx, dw], i) => ys.forEach(([sy, sh, dy, dh], j) => { if (i !== 1 || j !== 1) g.drawImage(edge, sx, sy, sw, sh, dx, dy, dw, dh); }));
  }
  g.save();
  g.translate(50, 80.5);
  g.scale(1, 0.18);
  g.fillStyle = glowOf(g, 0, 0, 30, [0, 'rgba(4,9,22,.6)'], [1, 'rgba(4,9,22,0)']);
  g.fillRect(-30, -30, 60, 60);
  g.restore();
  if (locked) {
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(16,24,48,.42)';
    g.fillRect(-12, -12, 124, 152);
    g.globalCompositeOperation = 'source-over';
  }

  // hero
  cellAt(1);
  const face = got(portrait);
  if (face) {
    const fit = 90 / Math.max(face.width, face.height);
    const w = face.width * fit, h = face.height * fit;
    const at = [5 + (90 - w) / 2, -6 + (90 - h) / 2, w, h];
    if (locked) {
      const dark = sheet(w * k, h * k);
      const d = dark.getContext('2d');
      d.drawImage(face, 0, 0, dark.width, dark.height);
      d.globalCompositeOperation = 'source-in';
      d.fillStyle = '#05070f';
      d.fillRect(0, 0, dark.width, dark.height);
      shadow(g, rc, 4 * k);
      g.drawImage(dark, ...at);
    } else {
      shadow(g, 'rgba(4,9,22,.6)', 3.4 * k, 0, 2.5 * k);
      g.drawImage(face, ...at);
    }
    noShadow(g);
  }

  // writing
  cellAt(2);
  const name = blobName(blob);
  const long = name.length > 8;
  const size = Math.max(long ? 12 : 15, least);
  write(g, name, 50, locked ? 103.9 : 101.4 - size / 2 - (long && !least ? 7.5 - 6 : 0), { size, line: 3.4, align: 'center', fill: locked ? '#cfd9e8' : '#fff', space: 0.2 * k, max: 90 });
  if (!locked && need !== undefined) {
    g.fillStyle = INK;
    box(g, 11.7, 101.7, 76.6, 15.6, 7.8);
    g.fill();
    g.fillStyle = '#fff';
    box(g, 13, 103, 74, 13, 6.5);
    g.fill();
    g.save();
    box(g, 14.4, 104.4, 71.2, 10.2, 5.1);
    g.clip();
    g.fillStyle = '#0b1322';
    g.fillRect(14, 104, 72, 11);
    const full = need === null || have >= need;
    const part = need === null ? 1 : Math.min(1, have / need);
    g.fillStyle = fade(g, 14.4, 0, 85.6, 0, [0, full ? '#ffb21e' : '#2bb3ff'], [1, full ? '#ffe27a' : '#5ff0c0']);
    g.fillRect(14.4, 104.4, 71.2 * part, 10.2);
    g.fillStyle = fade(g, 0, 104.4, 0, 114.6, [0, 'rgba(255,255,255,.55)'], [0.48, 'rgba(255,255,255,0)']);
    g.fillRect(14.4, 104.4, 71.2 * part, 10.2);
    g.restore();
    write(g, need === null ? L('SON SV', 'MAX') : `${have}/${need}`, 50, 109.6, { size: Math.max(9.6, least), font: TEXT, weight: 700, line: 2.2, align: 'center' });
  }
  const stone = got(bare(GEMS[blob.rarity] ?? GEMS.common));
  if (stone) g.drawImage(stone, 35, 118, 30, 15);
  const plate = (d) => {
    const x = -4 + d, y = -4 + d, w = 29 - 2 * d, h = 31 - 2 * d;
    g.beginPath();
    [[0.5, 0], [1, 0.22], [1, 0.7], [0.5, 1], [0, 0.7], [0, 0.22]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + w * a, y + h * b));
    g.closePath();
  };
  g.fillStyle = INK;
  plate(0);
  g.fill();
  g.fillStyle = locked ? fade(g, 0, -2, 0, 25, [0, '#7b8aa3'], [1, '#3b475e']) : fade(g, 0, -2, 0, 25, [0, mix(rc, '#ffffff', 0.35)], [0.45, rc], [1, mix(rc, INK, 0.55)]);
  plate(2);
  g.fill();
  if (locked) write(g, '🔒', 10.5, 11.5, { size: 12, align: 'center' });
  else write(g, String(level), 10.5, 11.5, { size: Math.max(18, least), line: 3.4, align: 'center' });
  const pw = short(powerOf(blob, level));
  const ps = Math.max(11, least), pk = ps / 11; // the whole pill grows with its number
  g.font = `400 ${ps}px ${SHOW}`;
  const tw = g.measureText(pw).width;
  const wide = tw + 14 * pk;
  g.fillStyle = INK;
  box(g, 100 - wide, 2, wide, 13.8 * pk, 6.9 * pk);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.28)';
  g.lineWidth = 1;
  box(g, 100.5 - wide, 2.5, wide - 1, 13.8 * pk - 1, 6.9 * pk - 0.5);
  g.stroke();
  bolt(g, 100 - wide + 2.6 * pk, 2 + 2.4 * pk, 7 * pk, 9 * pk);
  write(g, pw, 100 - wide + 10.6 * pk, 2 + 7.1 * pk, { size: ps, fill: '#ffe27a' });
  return c;
}

function bolt(g, x, y, w, h) {
  g.fillStyle = '#ffd23d';
  g.beginPath();
  [[0.6, 0], [0.08, 0.58], [0.44, 0.58], [0.3, 1], [0.92, 0.38], [0.54, 0.38], [0.8, 0]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + w * a, y + h * b));
  g.fill();
}

// ---------- name, numbers and super power ----------
const clamp = (a, v, b) => Math.max(a, Math.min(v, b));
function wrap(g, text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const more = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (g.measureText(more).width > width && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = more;
  }
  return lines;
}

// Where everything stands in a column w wide, for a window vw x vh. The same for every hero, so nothing jumps.
export function planInfo(blobs, w, vw, vh) {
  const u = vh / 100;
  const g = sheet(1, 1).getContext('2d');
  const p = { w, u, vw, gap: clamp(3, u, 9), title: vh > 390 };
  p.nameH = clamp(22, 7.4 * u, 50);
  p.titleSize = clamp(11, 2.3 * u, 14);
  p.row = clamp(11.5, 2.8 * u, 17);
  p.padX = clamp(8, 2 * u, 16);
  p.padY = clamp(6, 1.8 * u, 14);
  p.rowGap = clamp(4, 1.2 * u, 10);
  p.barH = clamp(7, 1.9 * u, 13);
  p.superSize = clamp(12, 3.1 * u, 19);
  p.descSize = clamp(11, 2.35 * u, 14);
  p.round = clamp(9, 2 * u, 14);
  g.font = `600 ${p.descSize}px ${TEXT}`;
  p.lines = Math.max(...blobs.map((b) => wrap(g, superDesc(b.super, superOf(b).desc), w - 24).length));
  p.rowH = p.row * (0.86 + 0.19) + p.barH;
  let y = 4;
  p.nameY = y; y += p.nameH;
  p.titleY = y; if (p.title) y += p.titleSize * 1.25 + clamp(0, 0.6 * u, 6);
  y += p.gap;
  p.panelY = y;
  p.rows = [0, 1, 2].map((i) => y + p.padY + i * (p.rowH + p.rowGap));
  p.sumY = y + p.padY + 3 * (p.rowH + p.rowGap);
  p.sumPad = clamp(3, 0.9 * u, 8);
  p.panelH = p.sumY + p.sumPad + p.row * 1.4 + p.padY - y;
  y += p.panelH + p.gap + clamp(2, 0.8 * u, 8);
  p.superY = y;
  p.superH = p.superSize * 1.22 + 6;
  y += p.superH;
  p.descY = y;
  p.descH = p.lines * p.descSize * 1.15 + 10;
  p.h = y + p.descH + 10;
  p.icon = p.row * 1.75;
  p.gapX = clamp(6, 1.6 * u, 12);
  p.barX = p.padX + p.icon * 1.12 + p.gapX;
  p.barW = w - p.padX - p.barX - p.row * 1.85 - p.gapX;
  p.barY = p.rows.map((r) => r + p.row * 1.05);
  return p;
}

const PAD = 8; // room round the column for shadows
export const INFO_PAD = PAD;
export function paintInfo(blob, plan, bonus, pr) {
  const p = plan;
  const c = sheet((p.w + PAD * 2) * pr, (p.h + PAD * 2) * pr);
  const g = c.getContext('2d');
  g.setTransform(pr, 0, 0, pr, PAD * pr, PAD * pr);
  const rc = rarColor(blob);

  const name = blobName(blob);
  let size = Math.min(p.nameH, (0.38 * p.vw) / name.length);
  g.font = `400 ${size}px ${SHOW}`;
  size = Math.min(size, (size * p.w) / (g.measureText(name).width + name.length + 4));
  shadow(g, 'rgba(0,0,0,.45)', 3 * pr, 0, 2 * pr);
  write(g, name, 1, p.nameY + p.nameH - size * 0.5, { size, line: 3.4, ink: '#14334a', space: 1 });
  noShadow(g);
  write(g, name, 1, p.nameY + p.nameH - size * 0.5, { size, space: 1, fill: fade(g, 0, p.nameY + p.nameH - size, 0, p.nameY + p.nameH, [0.3, '#ffffff'], [0.95, mix(rc, '#ffffff', 0.3)]) });
  if (p.title) {
    shadow(g, '#000', 3 * pr, 0, pr);
    write(g, blobTitle(blob), 0, p.titleY + p.titleSize * 0.65, { size: p.titleSize, font: TEXT, weight: 800, fill: mix(rc, '#ffffff', 0.6), space: 1.5 });
    noShadow(g);
  }

  // panel with the numbers (the filling of the bars: pickStage.js)
  shadow(g, 'rgba(0,0,0,.3)', 7 * pr, 0, 3 * pr);
  g.fillStyle = 'rgba(15,21,38,.78)';
  box(g, 0, p.panelY, p.w, p.panelH, p.round + 1);
  g.fill();
  noShadow(g);
  g.lineWidth = 2;
  g.strokeStyle = mix(rc, '#ffffff', 0.35, 0.3);
  box(g, 0, p.panelY, p.w, p.panelH, p.round + 1);
  g.stroke();
  getStatNames().forEach(([key, label], i) => {
    const y = p.rows[i];
    const img = got(iconUrl(STAT_ICONS[key]));
    if (img) {
      const f = p.icon / img.height;
      g.drawImage(img, p.padX + (p.icon * 1.12 - img.width * f) / 2, y + (p.rowH - p.icon) / 2, img.width * f, p.icon);
    }
    shadow(g, '#000', 2 * pr, 0, pr);
    write(g, label, p.barX, y + p.row * 0.45, { size: p.row * 0.86, space: 0.5 });
    noShadow(g);
    g.fillStyle = 'rgba(255,255,255,.28)';
    box(g, p.barX - 1.5, p.barY[i] - 1.5, p.barW + 3, p.barH + 3, p.barH / 2 + 1.5);
    g.fill();
    g.fillStyle = '#0a0f1e';
    box(g, p.barX, p.barY[i], p.barW, p.barH, p.barH / 2);
    g.fill();
    write(g, short(blob.stats[key] + bonus), p.w - p.padX, y + p.rowH / 2, { size: p.row * 1.15, fill: '#ffd94a', align: 'right' });
  });
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(p.padX, p.sumY, p.w - p.padX * 2, 1.5);
  const sy = p.sumY + p.sumPad + p.row * 0.75;
  write(g, L('TOPLAM GÜÇ', 'TOTAL POWER'), p.padX, sy, { size: p.row });
  const sum = write(g, short(powerOf(blob) + bonus * 3), p.w - p.padX, sy, { size: p.row * 1.4, fill: '#ffd94a', align: 'right' });
  const zap = got(iconUrl('⚡'));
  const zh = p.row * 1.7;
  if (zap) g.drawImage(zap, p.w - p.padX - sum - zh * (zap.width / zap.height) - 6, sy - zh / 2, zh * (zap.width / zap.height), zh);
  else bolt(g, p.w - p.padX - sum - zh * 0.7 - 6, sy - zh / 2, zh * 0.7, zh);

  // super power
  const sp = superOf(blob);
  g.fillStyle = fade(g, 0, p.superY, 0, p.superY + p.superH, [0, '#ffe36b'], [1, '#ffb21d']);
  box(g, 0, p.superY, p.w, p.superH, [p.round, p.round, 0.01, 0.01]);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)';
  box(g, 3, p.superY + 1.5, p.w - 6, 2, 1);
  g.fill();
  const si = got(iconUrl(sp.icon));
  const ih = p.superSize * 1.3;
  if (si) { const f = ih / Math.max(si.width, si.height); g.drawImage(si, 12 + (ih - si.width * f) / 2, p.superY + (p.superH - si.height * f) / 2, si.width * f, si.height * f); }
  else write(g, sp.icon, 12, p.superY + p.superH / 2, { size: p.superSize });
  let ss = p.superSize;
  const sn = superName(blob.super, sp.name);
  g.font = `400 ${ss}px ${SHOW}`;
  ss = Math.min(ss, (ss * (p.w - ih - 30)) / (g.measureText(sn).width + sn.length * 0.8));
  write(g, sn, 12 + ih + 6, p.superY + p.superH / 2, { size: ss, fill: '#14334a', space: 0.8 });
  g.fillStyle = 'rgba(15,21,38,.8)';
  box(g, 0, p.descY, p.w, p.descH, [0.01, 0.01, p.round, p.round]);
  g.fill();
  g.font = `600 ${p.descSize}px ${TEXT}`;
  const lines = wrap(g, superDesc(blob.super, sp.desc), p.w - 24);
  const top = p.descY + 4 + ((p.lines - lines.length) * p.descSize * 1.15) / 2;
  lines.forEach((t, i) => write(g, t, 12, top + (i + 0.5) * p.descSize * 1.15 + 0.5, { size: p.descSize, font: TEXT, weight: 600 }));
  return c;
}

// ---------- rarity label ----------
export function paintPill(blob, vh, pr) {
  const size = clamp(10, 2.5 * (vh / 100), 15);
  const text = rarityName(blob.rarity, CONFIG.rarities[blob.rarity]?.name ?? '');
  const m = sheet(1, 1).getContext('2d');
  m.font = `800 ${size}px ${TEXT}`;
  const w = m.measureText(text).width + text.length + 28;
  const h = size * 1.22 + 5;
  const pad = 14;
  const c = sheet((w + pad * 2) * pr, (h + pad * 2) * pr);
  const g = c.getContext('2d');
  g.setTransform(pr, 0, 0, pr, pad * pr, pad * pr);
  const rc = rarColor(blob);
  shadow(g, rc, 12 * pr);
  g.fillStyle = '#0f1526';
  box(g, -2.5, -2.5, w + 5, h + 5, h / 2 + 2.5);
  g.fill();
  noShadow(g);
  g.fillStyle = fade(g, 0, 0, 0, h, [0, mix(rc, '#ffffff', 0.6)], [0.5, rc]);
  box(g, 0, 0, w, h, h / 2);
  g.fill();
  write(g, text, w / 2 + 0.5, h / 2, { size, font: TEXT, weight: 800, fill: INK, align: 'center', space: 1 });
  return { canvas: c, w: w + pad * 2, h: h + pad * 2, pad };
}

// ---------- mastery medal ----------
export function paintMedal(points, s, small, pr) {
  const { level, share } = masteryAt(points);
  const color = rankOf(level).color;
  const pad = 5;
  const word = L('USTALIK', 'MASTERY');
  const m = sheet(1, 1).getContext('2d');
  m.font = `700 ${small}px ${TEXT}`;
  const tw = small ? m.measureText(word).width + 14 + word.length * 0.3 : 0;
  const w = Math.max(s, tw);
  const h = s + (small ? 1 + small * 1.22 : 0);
  const c = sheet((w + pad * 2) * pr, (h + pad * 2) * pr);
  const g = c.getContext('2d');
  g.setTransform(pr, 0, 0, pr, (pad + w / 2) * pr, (pad + s / 2) * pr);
  const r = s / 2;
  shadow(g, 'rgba(0,0,0,.4)', 5 * pr, 0, 2 * pr);
  g.fillStyle = '#26324a';
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  noShadow(g);
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share); g.fill();
  g.fillStyle = INK;
  g.beginPath(); g.arc(0, 0, r * 0.8 + 1.5, 0, 7); g.fill();
  const f = g.createRadialGradient(-r * 0.26, -r * 0.38, 0, -r * 0.26, -r * 0.38, r * 1.65);
  f.addColorStop(0, '#fff'); f.addColorStop(0.42, color); f.addColorStop(1, mix(color, INK, 0.55));
  g.fillStyle = f;
  g.beginPath(); g.arc(0, 0, r * 0.8, 0, 7); g.fill();
  write(g, String(level), 0, 0, { size: s * 0.48, line: s * 0.09, align: 'center' });
  if (small) {
    const y = r + 1, hh = small * 1.22;
    g.fillStyle = '#14334a';
    box(g, -tw / 2, y, tw, hh, hh / 2);
    g.fill();
    write(g, word, 0, y + hh / 2, { size: small, font: TEXT, weight: 700, align: 'center', space: 0.3 });
  }
  return { canvas: c, w: w + pad * 2, h: h + pad * 2, pad };
}

// ---------- the green "can be upgraded" dot ----------
export function paintDot(px) {
  const c = sheet(px, px);
  const g = c.getContext('2d');
  g.scale(px / 20, px / 20);
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(10, 10, 9.4, 0, 7); g.fill();
  g.fillStyle = fade(g, 0, 2, 0, 18, [0, '#a4f77e'], [1, '#48b82c']);
  g.beginPath(); g.arc(10, 10, 7.6, 0, 7); g.fill();
  g.fillStyle = INK;
  g.beginPath(); g.moveTo(10, 5.6); g.lineTo(14, 12.6); g.lineTo(6, 12.6); g.closePath(); g.fill();
  return c;
}
