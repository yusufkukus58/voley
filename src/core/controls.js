import { predictX } from '../entities/ball.js';

const KEY = 'blobVolleyControls';
const MODES = ['assist', 'classic', 'manual'];
export let controls = 'assist';
try {
  const saved = globalThis.window?.localStorage?.getItem(KEY);
  if (MODES.includes(saved)) controls = saved;
} catch { /* session only */ }

export function nextControls() {
  controls = MODES[(MODES.indexOf(controls) + 1) % MODES.length];
  try { localStorage.setItem(KEY, controls); } catch { /* session only */ }
}

// Small correction after the player releases movement. Never override aim or jump.
export function footwork(p, b, net, input) {
  if (!p.onGround || p.frozen || input.left || input.right || input.action ||
      input.jump || input.dig || input.super || b.hold > 0 || b.vy >= 0 ||
      b.x * p.side <= 0 || b.y > p.height + 2.6 || b.y < p.capsuleTop ||
      b.lastTouch === p || b.ghostTime > 0) return 0;
  const x = predictX(b, net, p.height + b.radius * 0.5);
  if (x === null || x * p.side <= 0) return 0;
  const dx = x - p.x;
  if (Math.abs(dx) > 1.25 || Math.abs(dx) < 0.18) return 0;
  return Math.sign(dx) * Math.min(3.5, Math.abs(dx) * 6);
}
