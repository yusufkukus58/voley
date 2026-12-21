import { TEST } from '../config/testMode.js';

// Full effects or calm ones (no flashes, shaking, turning rays). Until the player chooses in the
// settings the device decides; the test version always shows everything. Styles use html.still.
const KEY = 'blobVolleyEffects';
const device = matchMedia('(prefers-reduced-motion: reduce)');
const chosen = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const decide = () => {
  const c = chosen();
  return c ? c === 'calm' : !TEST && device.matches;
};

export const calm = { matches: false };
const apply = () => {
  calm.matches = decide();
  document.documentElement.classList.toggle('still', calm.matches);
};
export function setCalm(on) {
  try { localStorage.setItem(KEY, on ? 'calm' : 'full'); } catch { /* blocked */ }
  apply();
}
device.addEventListener('change', apply);
apply();
