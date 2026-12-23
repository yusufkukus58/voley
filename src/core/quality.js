import { CONFIG } from '../config/config.js';
import { sharp } from './sharpTest.js';

// Picture quality. Steps: 0 everything · 1 no glow · 2 no shadows, fewer pixels, half the crowd ·
// 3 few pixels, a quarter of the crowd, calm scenery. Two ways to it (settings panel):
//   auto   starts where this device ended last time and steps down while the game stutters;
//          phones have finer steps (RUNGS) and also climb: one up before a match, after a smooth one
//   high / fast   stays at the best / at the lowest step
const Q = CONFIG.quality;
const KEY = 'blobVolleyQuality';
const MEASURED = 3; // raise when the game got faster: older measurements count no more
const DAY = 86400000;
export const QUALITY_MODES = ['auto', 'high', 'fast'];
const LOWEST = 3;
// Phones: [step, pixels per CSS pixel]. More pixels are what one sees most, and with the scenery
// standing as one picture (still.js) they are what a phone can best afford.
const RUNGS = [[3, 0.8], [3, 1], [2, 1], [2, 1.25], [2, 1.5]];
const SMOOTH = 15;   // good seconds before the next try upward
const CAP_DAYS = 3;  // a rung that stuttered is not tried again this long
export const PHONE = matchMedia('(pointer: coarse)').matches;

// Milliseconds the game's own code spent on frames since the meter last spoke (loop.js).
// Low while the frame rate is low too: the phone waits for its picture, not for the code.
let work = 0;
export const noteWork = (ms) => { work += ms; };

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const write = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch {} };

export const qualityMode = () => (QUALITY_MODES.includes(read().mode) ? read().mode : 'auto');

// First guess for a device that has not been measured (or not for two weeks).
// Phones start light: real shadows cost them the most, and changing that during a match builds every shader again.
function firstLevel() {
  const { level, day, v } = read();
  if (v === MEASURED && level >= 0 && Date.now() / DAY - day < Q.remember) return Math.min(level, LOWEST);
  return 0;
}

function firstRung() {
  const { rung, day, v } = read();
  if (v === MEASURED && RUNGS[rung] && Date.now() / DAY - day < Q.remember) return rung;
  const weak = (navigator.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;
  return weak ? 0 : 2;
}

// apply(level, ratio) changes the picture (ratio: pixels per CSS pixel, or none = the usual of that step).
// Returns { level, track(dt, menu, rest), setMode(mode) }; rest: a change would not be noticed now.
export function createQuality(renderer, apply) {
  const fixed = () => (sharp ? 2 : { high: 0, fast: LOWEST }[mode]);
  let mode = qualityMode();
  let rung = null; // phones in auto mode only
  let level = 0;
  let good = 0; // smooth seconds in a row
  let t = 0;
  let frames = 0;
  let skip = Q.warmupChecks; // first checks include loading/compiling: ignore them
  let slow = 0;              // slow measurements in a row
  let meter = null;
  let worst = 0, late = 0, resumed = false;
  let samples = 0, elapsed = 0, stalls = 0, measuringMenu = null;
  let all = 0, allTime = 0; // the whole match, for the meter
  // The diagnostic APK and explicit web previews show a short rolling sample.
  if (import.meta.env?.MODE === 'deneme' || new URLSearchParams(location.search).has('fps')) {
    meter = document.createElement('div');
    meter.style.cssText = 'position:fixed;left:8px;top:22%;z-index:30;font:600 12px monospace;'
      + 'color:#fff;background:rgba(0,0,0,.55);padding:4px 8px;border-radius:6px;pointer-events:none';
    document.body.appendChild(meter);
  }
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown GPU';

  const set = (n, r = null) => {
    rung = r;
    level = r === null ? n : RUNGS[r][0];
    good = 0;
    document.body.classList.toggle('q-low', level >= 2); // the menus calm down too (mood.css)
    apply(level, r === null ? null : RUNGS[r][1]);
    skip = Math.max(skip, 1);
    slow = 0;
  };
  const start = () => {
    if (PHONE && fixed() === undefined) set(0, firstRung());
    else set(fixed() ?? firstLevel());
  };
  const keep = (more) => {
    const { cap, capDay } = read();
    write({ mode, cap, capDay, level, rung, v: MEASURED, day: Math.floor(Date.now() / DAY), ...more });
  };
  const climb = () => {
    const { cap, capDay, v } = read();
    const top = v === MEASURED && cap >= 0 && Date.now() / DAY - capDay < CAP_DAYS ? cap : RUNGS.length - 1;
    if (rung < top && RUNGS[rung + 1][1] <= Math.max(1, devicePixelRatio)) { set(0, rung + 1); keep(); }
    good = 0;
  };
  start();
  // Coming back from another tab or app says nothing about the speed.
  document.addEventListener('visibilitychange', () => { resumed = true; worst = late = t = frames = samples = elapsed = stalls = 0; skip = Math.max(skip, 1); });

  return {
    get level() { return level; },
    setMode(next) {
      mode = next;
      write({ mode });
      start();
    },
    track(dt, menu = false, rest = false) {
      if (resumed) { resumed = false; return; }
      if (menu !== measuringMenu) {
        measuringMenu = menu;
        worst = late = samples = elapsed = stalls = frames = t = slow = 0;
        all = 0;
        allTime = -3; // the first seconds are loading
      }
      if (meter) {
        samples++;
        worst = Math.max(worst, dt);
        elapsed += dt;
        allTime += dt;
        if (allTime > 0) all++;
        if (dt > 0.05) stalls++;
        if (elapsed >= 1) {
          const display = window.blobDisplayHz ? ' / ' + window.blobDisplayHz + 'Hz ' + (window.blobHardware ? 'HW' : 'SW') : '';
          meter.textContent = (menu ? 'UI ' : '') + Math.round(samples / elapsed) + ' FPS' + display + ' | max ' + Math.round(worst * 1000) + 'ms | JS ' + Math.round(work / samples) + 'ms | >50ms: ' + stalls + ' | Q' + level + (rung === null ? '' : ' x' + RUNGS[rung][1]);
          if (allTime > 1) meter.textContent += ' | ORT ' + (all / allTime).toFixed(1);
          if (sharp) meter.textContent += ' | NET ' + sharp.name;
          meter.title = gpu;
          worst = samples = elapsed = stalls = work = 0;
        }
      }
      if (menu) return;
      if (rest) {
        if (rung !== null && good >= SMOOTH) climb();
        return;
      }
      if (dt > 0.025) late++;
      t += dt;
      frames++;
      if (t < (PHONE ? 1 : Q.checkEvery)) return;
      const fps = frames / t;
      const uneven = PHONE && late >= 4 && late / frames > 0.06;
      t = frames = late = 0;

      if (skip > 0) { skip--; return; }
      good = fps > 56 && !uneven ? good + 1 : 0;
      slow = uneven || fps < (PHONE ? 55 : Q.minFps) ? slow + 1 : 0;
      // Really slow: at once. A little slow: only when it stays that way.
      if (sharp || mode !== 'auto' || !(slow > (rung === null ? 1 : 2) || fps < Q.minFps * 0.7)) return;
      if (rung !== null) {
        if (rung === 0) return;
        const to = Math.max(0, rung - (fps < Q.minFps / 2 ? 2 : 1));
        set(0, to);
        keep({ cap: to, capDay: Math.floor(Date.now() / DAY) });
        return;
      }
      if (level >= LOWEST) return;
      set(Math.min(LOWEST, level + (fps < Q.minFps / 2 ? 2 : 1)));
      keep();
    },
  };
}
