// Coins, sparks, stars and shock rings on a canvas over a screen (the chest show uses it).
// Positions are CSS pixels inside the canvas. Without anything to show it is switched off, so an empty
// canvas over the whole screen costs nothing; it stops for good once the canvas is gone.
import { PHONE } from '../core/quality.js';

const coinPicture = new Image();
coinPicture.src = 'ui/coin.png';

const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

export function createSparkles(canvas) {
  const g = canvas.getContext('2d');
  let parts = [];
  let last = performance.now();
  let w = 0;
  let h = 0;
  let awake = false;

  const resize = () => {
    if (!canvas.isConnected) { removeEventListener('resize', resize); return; }
    const dpr = Math.min(PHONE ? 1.5 : 2, devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  addEventListener('resize', resize);
  resize();
  canvas.style.visibility = 'hidden';

  const draw = (p) => {
    const age = 1 - p.life / p.max;
    g.save();
    g.translate(p.x, p.y);
    if (p.kind === 'ring') {
      g.globalAlpha = (1 - age) * 0.9;
      g.globalCompositeOperation = 'lighter';
      g.lineWidth = p.size * 0.07 * (1 - age) + 1;
      g.strokeStyle = p.color;
      g.beginPath();
      g.arc(0, 0, p.size * (0.2 + 0.8 * (1 - (1 - age) ** 3)), 0, TAU);
      g.stroke();
    } else if (p.kind === 'coin') {
      g.globalAlpha = Math.min(1, p.life * 4);
      g.rotate(p.rot);
      g.scale(Math.max(0.16, Math.abs(Math.cos(p.turn))), 1); // turns around its own axis
      if (coinPicture.complete && coinPicture.naturalWidth) g.drawImage(coinPicture, -p.size, -p.size, p.size * 2, p.size * 2);
      else { g.fillStyle = '#ffcc2e'; g.beginPath(); g.arc(0, 0, p.size, 0, TAU); g.fill(); }
    } else {
      // Four-pointed star (or a streak that points where it flies).
      g.globalAlpha = Math.min(1, p.life * 3) * (p.kind === 'star' ? 0.55 + 0.45 * Math.sin(p.turn * 3) : 1);
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = p.color;
      const s = p.size * (1 - age * 0.6);
      if (p.kind === 'streak') { g.rotate(Math.atan2(p.vy, p.vx)); g.scale(2.4, 0.5); } else g.rotate(p.rot);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? s * 0.3 : s;
        g.lineTo(Math.cos((i / 8) * TAU) * r, Math.sin((i / 8) * TAU) * r);
      }
      g.fill();
    }
    g.restore();
  };

  const frame = (now) => {
    if (!canvas.isConnected) { removeEventListener('resize', resize); return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.clearRect(0, 0, w, h);
    parts = parts.filter((p) => (p.life -= dt) > 0 && p.y < h + 80);
    for (const p of parts) {
      p.vx *= Math.exp(-p.drag * dt);
      p.vy = p.vy * Math.exp(-p.drag * dt) + p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.turn += p.spin * dt;
      p.rot += p.spin * 0.2 * dt;
      draw(p);
    }
    if (parts.length) { requestAnimationFrame(frame); return; }
    awake = false;
    canvas.style.visibility = 'hidden';
  };

  const add = (kind, x, y, o) => {
    if (parts.length > 420) return;
    parts.push({ kind, x, y, vx: 0, vy: 0, g: 0, drag: 0, size: 8, color: '#fff', rot: rnd(0, TAU), turn: rnd(0, TAU), spin: rnd(-9, 9), life: 1, ...o, max: o.life ?? 1 });
    if (awake) return;
    awake = true;
    last = performance.now();
    canvas.style.visibility = '';
    requestAnimationFrame(frame);
  };

  return {
    // Sparks flying out on all sides.
    burst(x, y, { count = 24, color = '#ffe9a0', speed = 420, size = 9, up = 0 } = {}) {
      for (let i = 0; i < count; i++) {
        const a = rnd(0, TAU);
        const v = rnd(0.25, 1) * speed;
        add(i % 3 ? 'streak' : 'star', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: 500, drag: 2, color: i % 4 ? color : '#ffffff', size: rnd(0.5, 1) * size, life: rnd(0.4, 1) });
      }
    },
    // Bits of silver falling off a scratch card.
    flakes(x, y, n = 4) {
      for (let i = 0; i < n; i++) add('streak', x + rnd(-14, 14), y + rnd(-10, 10), { vx: rnd(-130, 130), vy: rnd(-190, 40), g: 900, color: i % 2 ? '#e8edf4' : '#9aa5b5', size: rnd(3, 6), life: rnd(0.35, 0.7) });
    },
    // Coins thrown up like a fountain.
    coins(x, y, { count = 26, power = 820, spread = 300, size = 15 } = {}) {
      for (let i = 0; i < count; i++) {
        add('coin', x + rnd(-30, 30), y, { vx: rnd(-1, 1) * spread, vy: -rnd(0.55, 1) * power, g: 1500, size: rnd(0.7, 1.1) * size, life: rnd(1.4, 2.2), spin: rnd(5, 14) });
      }
    },
    // Slow glitter rising from the bottom, for the background.
    drift(color) {
      add('star', rnd(0, w), h + 8, { vx: rnd(-12, 12), vy: -rnd(26, 70), color, size: rnd(2, 5.5), life: rnd(4, 8), spin: rnd(-2, 2) });
    },
    // A firework: a spark climbs from the bottom to height y, then a ball of streaks opens (bang is called then).
    rocket(x, y, color, bang = () => {}) {
      const rise = 0.55;
      add('streak', x, h, { vx: rnd(-20, 20), vy: (y - h) / rise, color: '#ffffff', size: 9, life: rise });
      setTimeout(() => {
        if (!canvas.isConnected) return;
        bang();
        const n = 34;
        const v = rnd(250, 380);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const k = i % 2 ? 1 : 0.62;
          add(i % 5 ? 'streak' : 'star', x, y, { vx: Math.cos(a) * v * k, vy: Math.sin(a) * v * k, g: 170, drag: 1.5, color: i % 2 ? color : '#fff6d0', size: rnd(6, 9), life: rnd(0.9, 1.3) });
        }
        add('ring', x, y, { size: 90, color, life: 0.4 });
      }, rise * 1000);
    },
    ring(x, y, size, color = '#ffffff') {
      add('ring', x, y, { size, color, life: 0.6 });
    },
  };
}
