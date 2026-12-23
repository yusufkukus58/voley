import { PHONE } from './quality.js';

// A short tick of the phone's motor when the player hits the ball. Can be switched off in the settings.
const KEY = 'blobVolleyBuzz';
let on = true;
try { on = localStorage.getItem(KEY) !== 'off'; } catch { /* blocked */ }

const TICKS = { dig: 12, set: 10, tip: 8, smash: 24, block: 28, clutch: 30, perfect: [16, 30, 34] };

export const buzz = {
  can: PHONE && 'vibrate' in navigator,
  get on() { return on; },
  toggle() {
    on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* blocked */ }
    if (on) this.play('smash');
  },
  play(hit) { if (on && this.can && TICKS[hit]) navigator.vibrate(TICKS[hit]); },
};
