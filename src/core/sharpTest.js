import { TEST } from '../config/testMode.js';

// Only in the phone test app: play with a fixed resolution and see what the phone can take (settings panel).
// While one is picked the automatic quality rests. The choice needs a fresh start: smooth edges are
// decided when the canvas is made.
const KEY = 'blobVolleySharpTest';
export const SHARP_CHOICES = [[1, false], [1.25, false], [1.5, false], [1, true], [1.25, true], [1.5, true]]
  .map(([ratio, smooth]) => ({ id: `${ratio}${smooth ? '+' : ''}`, ratio, smooth, name: `${String(ratio).replace('.', ',')}${smooth ? ' + YUMUŞAK' : ''}` }));

const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const sharp = TEST ? SHARP_CHOICES.find((c) => c.id === read()) ?? null : null;

// The one in use picked again: back to normal.
export function pickSharp(id) {
  try { if (id === sharp?.id) localStorage.removeItem(KEY); else localStorage.setItem(KEY, id); } catch { return; }
  location.reload();
}
