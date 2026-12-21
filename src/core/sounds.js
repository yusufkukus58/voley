// Every sound effect of the game, drawn with three brushes of the sound engine (audio.js):
//   s.tone(from Hz, to Hz, seconds, wave, volume, delay)        a gliding note
//   s.noise(seconds, volume, filter, Hz, delay, { to, attack })  air: hits, swishes, sand
//   s.bell(Hz, seconds, volume, delay)                           a little glass or metal bell
// and s.cheer(loudness) / s.ooh() for the stands.
const run = (s, notes, step, time, wave, vol, delay = 0) => notes.forEach((f, i) => s.tone(f, f * 1.004, time, wave, vol, delay + i * step));
const bells = (s, notes, step, time, vol, delay = 0) => notes.forEach((f, i) => s.bell(f, time, vol, delay + i * step));
const near = (f, by = 0.05) => f * (1 + (Math.random() * 2 - 1) * by); // never exactly the same twice

export const SOUNDS = {
  // ---- play ----
  jump: (s) => { const f = near(300); s.tone(f, f * 2.1, 0.13, 'triangle', 0.16); s.noise(0.08, 0.06, 'lowpass', 900); },
  airJump: (s) => { s.tone(near(440), 940, 0.14, 'triangle', 0.17); s.noise(0.12, 0.07, 'highpass', 2400); },
  land: (s) => { s.noise(0.1, 0.16, 'lowpass', near(620)); s.tone(110, 62, 0.08, 'sine', 0.2); },
  // A leather ball: a short knock with a springy body under it
  bonk: (s) => {
    const f = near(270, 0.07);
    s.tone(f, f * 0.56, 0.13, 'sine', 0.42);
    s.tone(f * 2.3, f * 1.3, 0.05, 'triangle', 0.14);
    s.noise(0.035, 0.2, 'bandpass', 1700);
  },
  smash: (s) => {
    s.noise(0.09, 0.12, 'highpass', 1800, 0, { to: 5200 });
    s.tone(165, 44, 0.28, 'sine', 0.75);
    s.tone(420, 130, 0.07, 'triangle', 0.26);
    s.noise(0.16, 0.5, 'bandpass', 1250, 0, { to: 420 });
  },
  perfect: (s) => {
    s.tone(150, 36, 0.42, 'sine', 0.85);
    s.noise(0.26, 0.6, 'bandpass', 1900, 0, { to: 380 });
    s.noise(0.5, 0.1, 'highpass', 5200);
    bells(s, [1319, 1976], 0.06, 0.5, 0.13, 0.02);
    s.ooh();
  },
  shield: (s) => { bells(s, [784, 1175, 1568], 0.05, 0.6, 0.16); s.tone(240, 480, 0.22, 'triangle', 0.22); s.ooh(); },
  whiff: (s) => s.noise(0.17, 0.12, 'bandpass', 2600, 0, { to: 900, attack: 0.05 }),
  dig: (s) => { const f = near(205); s.tone(f, f * 1.75, 0.12, 'sine', 0.42); s.noise(0.05, 0.18, 'bandpass', 1200); },
  clutch: (s) => { s.tone(230, 740, 0.24, 'triangle', 0.36); bells(s, [988, 1480], 0.06, 0.4, 0.14, 0.08); s.ooh(); },
  block: (s) => { s.tone(200, 52, 0.26, 'sine', 0.75); s.noise(0.12, 0.5, 'bandpass', 760); s.noise(0.05, 0.22, 'highpass', 3000); s.ooh(); },
  tip: (s) => { s.tone(near(620), 400, 0.11, 'sine', 0.28); s.noise(0.02, 0.1, 'bandpass', 2400); },
  set: (s) => { s.tone(near(420), 660, 0.13, 'sine', 0.3); s.noise(0.04, 0.07, 'highpass', 2500); },
  dive: (s) => { s.noise(0.2, 0.2, 'bandpass', 600, 0, { to: 1500, attack: 0.04 }); s.noise(0.22, 0.16, 'lowpass', 700, 0.1); },
  digWhiff: (s) => s.noise(0.12, 0.08, 'bandpass', 1900, 0, { to: 800, attack: 0.03 }),
  net: (s) => { s.tone(185, 92, 0.12, 'triangle', 0.26); s.tone(370, 190, 0.07, 'sine', 0.1, 0.03); s.noise(0.09, 0.16, 'bandpass', 950); },
  sand: (s) => { s.noise(0.26, 0.34, 'lowpass', 520); s.noise(0.16, 0.1, 'highpass', 3600, 0.02); s.tone(95, 46, 0.14, 'sine', 0.4); },
  electric: (s) => { s.tone(1500, 160, 0.2, 'sawtooth', 0.08); s.tone(2100, 260, 0.12, 'square', 0.035, 0.05); s.noise(0.2, 0.2, 'highpass', 4200); },
  crush: (s) => { s.tone(95, 28, 0.45, 'sine', 0.8); s.noise(0.28, 0.42, 'lowpass', 1000); },
  crack: (s) => { s.noise(0.05, 0.35, 'highpass', 3200); s.noise(0.14, 0.2, 'highpass', 4600, 0.05); bells(s, [2350, 1860], 0.04, 0.2, 0.07); },
  combo: (s) => bells(s, [659, 988, 1319], 0.055, 0.35, 0.16),
  fever: (s) => { run(s, [587, 740, 880, 1175], 0.05, 0.16, 'triangle', 0.17); s.noise(0.4, 0.09, 'bandpass', 800, 0, { to: 3200, attack: 0.25 }); s.ooh(); },

  // ---- match ----
  point: (s) => { run(s, [523, 659, 784], 0.08, 0.14, 'triangle', 0.2); s.bell(1047, 0.6, 0.14, 0.24); s.cheer(0.7); },
  ace: (s) => { run(s, [784, 1047, 1319, 1568], 0.06, 0.15, 'triangle', 0.18); bells(s, [2093], 0, 0.6, 0.1, 0.24); s.cheer(1); },
  event: (s) => { bells(s, [440, 554, 659, 880], 0.07, 0.4, 0.14); s.noise(0.5, 0.1, 'bandpass', 500, 0, { to: 2400, attack: 0.3 }); },
  tick: (s) => { s.tone(660, 655, 0.1, 'triangle', 0.2); s.noise(0.015, 0.1, 'highpass', 3000); },
  // The referee's whistle: two close notes that beat against each other
  go: (s) => {
    for (const t of [0, 0.15]) { s.tone(2150, 2190, t ? 0.3 : 0.1, 'triangle', 0.1, t); s.tone(2235, 2210, t ? 0.3 : 0.1, 'triangle', 0.09, t); s.noise(t ? 0.28 : 0.09, 0.04, 'bandpass', 2200, t); }
    s.cheer(0.45);
  },
  win: (s) => {
    run(s, [523, 659, 784, 1047], 0.12, 0.24, 'triangle', 0.2);
    [523, 659, 784, 1047].forEach((f) => s.tone(f, f, 0.7, 'triangle', 0.08, 0.5));
    bells(s, [1568, 2093, 2637], 0.09, 0.8, 0.1, 0.52);
    s.cheer(1.1);
  },
  lose: (s) => { [392, 349, 311, 262].forEach((f, i) => s.tone(f, f * 0.965, i === 3 ? 0.6 : 0.24, 'triangle', 0.18, i * 0.17)); },
  powerup: (s) => { run(s, [659, 880, 1175, 1568], 0.05, 0.11, 'triangle', 0.15); s.bell(2093, 0.4, 0.1, 0.2); },
  curse: (s) => { s.tone(520, 110, 0.5, 'sawtooth', 0.1); s.tone(527, 104, 0.5, 'square', 0.05); s.tone(90, 60, 0.4, 'sine', 0.3); },
  freeze: (s) => { bells(s, [1568, 2093, 1760, 2349, 2794], 0.045, 0.45, 0.1); s.noise(0.4, 0.14, 'highpass', 5200, 0, { attack: 0.08 }); },
  super: (s) => {
    s.noise(0.35, 0.3, 'bandpass', 300, 0, { to: 4200, attack: 0.28 });
    run(s, [392, 523, 659, 784, 1047], 0.045, 0.2, 'sawtooth', 0.08);
    s.tone(90, 34, 0.7, 'sine', 0.8, 0.24);
    s.noise(0.4, 0.35, 'lowpass', 1500, 0.24);
    s.ooh();
  },
  mini: (s) => { s.tone(440, 900, 0.17, 'triangle', 0.22); s.bell(1320, 0.3, 0.12, 0.06); },
  emote: (s) => { s.tone(near(520), 800, 0.09, 'sine', 0.18); s.tone(near(800), 1040, 0.08, 'triangle', 0.12, 0.07); },
  vs: (s) => {
    s.tone(120, 34, 0.8, 'sine', 0.9); s.noise(0.5, 0.55, 'lowpass', 1500);
    s.noise(0.12, 0.3, 'highpass', 3600); s.tone(220, 208, 0.6, 'sawtooth', 0.08); s.tone(330, 312, 0.6, 'sawtooth', 0.05);
  },
  honey: (s) => { s.tone(180, 70, 0.3, 'sine', 0.5); s.tone(320, 120, 0.22, 'sine', 0.25, 0.08); s.noise(0.2, 0.2, 'lowpass', 500, 0.04); },
  buzz: (s) => { s.tone(210, 250, 0.4, 'sawtooth', 0.07); s.tone(217, 240, 0.4, 'sawtooth', 0.07); },
  cream: (s) => { s.noise(0.22, 0.4, 'lowpass', 800, 0, { to: 250 }); s.tone(240, 80, 0.2, 'sine', 0.4); bells(s, [1568, 2093], 0.05, 0.3, 0.08, 0.05); },

  // ---- menu ----
  tap: (s) => { s.tone(near(560, 0.03), 800, 0.055, 'sine', 0.15); s.noise(0.012, 0.07, 'highpass', 3500); },
  open: (s) => { s.noise(0.16, 0.1, 'bandpass', 700, 0, { to: 2600, attack: 0.08 }); s.tone(392, 784, 0.12, 'triangle', 0.12); s.bell(1175, 0.25, 0.06, 0.08); },
  close: (s) => { s.noise(0.13, 0.08, 'bandpass', 2000, 0, { to: 600, attack: 0.03 }); s.tone(660, 360, 0.1, 'triangle', 0.11); },
  no: (s) => { s.tone(220, 200, 0.09, 'triangle', 0.2); s.tone(185, 165, 0.14, 'triangle', 0.2, 0.1); },
  select: (s) => { s.tone(523, 660, 0.08, 'triangle', 0.16); s.bell(1047, 0.22, 0.07, 0.05); },
  whoosh: (s) => s.noise(0.32, 0.26, 'bandpass', 500, 0, { to: 1900, attack: 0.14 }),
  // The curtain: cloth sweeping over with the ball rolling along
  curtain: (s) => {
    s.noise(0.42, 0.3, 'bandpass', 350, 0, { to: 2200, attack: 0.2 });
    [0.1, 0.19, 0.3].forEach((t, i) => s.tone(210 - i * 18, 130, 0.08, 'sine', 0.22 - i * 0.05, t));
    s.noise(0.36, 0.2, 'bandpass', 1900, 0.5, { to: 420, attack: 0.08 });
  },
  spinTick: (s) => { s.tone(880, 600, 0.04, 'triangle', 0.14); s.noise(0.01, 0.08, 'highpass', 3000); },
  coins: (s) => [1319, 1568, 1319, 1760, 1568, 2093].forEach((f, i) => { s.bell(near(f, 0.01), 0.2, 0.1, i * 0.065); }),
  // A step of the season road: a stamp, then a rising shimmer
  season: (s) => { s.tone(170, 70, 0.14, 'sine', 0.5); s.noise(0.05, 0.25, 'bandpass', 1400); bells(s, [784, 988, 1319, 1568], 0.06, 0.45, 0.13, 0.05); },
  levelUp: (s) => {
    s.noise(0.5, 0.14, 'bandpass', 400, 0, { to: 4000, attack: 0.4 });
    run(s, [523, 659, 784, 1047, 1319], 0.07, 0.22, 'triangle', 0.18);
    bells(s, [1568, 2093, 2637], 0.07, 0.9, 0.11, 0.38);
  },

  firework: (s) => { s.tone(near(120, 0.1), 38, 0.3, 'sine', 0.34); s.noise(0.28, 0.2, 'lowpass', near(1500, 0.2)); for (let i = 0; i < 5; i++) s.noise(0.02, 0.06, 'highpass', 3600, 0.16 + i * near(0.06, 0.3)); },

  // ---- chests and cards (ui/chestShow.js) ----
  chestDrop: (s) => { s.tone(130, 40, 0.32, 'sine', 0.75); s.noise(0.16, 0.42, 'lowpass', 650); s.noise(0.05, 0.16, 'bandpass', 2200, 0.1); },
  chestHit1: (s) => { s.tone(190, 90, 0.16, 'triangle', 0.42); s.noise(0.07, 0.32, 'bandpass', 900); s.bell(523, 0.3, 0.1, 0.04); },
  chestHit2: (s) => { s.tone(220, 95, 0.18, 'triangle', 0.46); s.noise(0.09, 0.36, 'bandpass', 1300); bells(s, [659, 784], 0.06, 0.3, 0.12, 0.04); },
  chestHit3: (s) => { s.tone(250, 70, 0.25, 'triangle', 0.5); s.noise(0.5, 0.24, 'highpass', 2200, 0, { attack: 0.3 }); s.tone(260, 1250, 0.5, 'sawtooth', 0.06, 0.04); },
  chestOpen: (s) => {
    s.tone(100, 32, 0.7, 'sine', 0.85);
    s.noise(0.5, 0.45, 'lowpass', 2000);
    run(s, [523, 659, 784, 1047, 1319], 0.055, 0.4, 'triangle', 0.13, 0.05);
    bells(s, [1568, 2093, 2637, 3136], 0.07, 0.9, 0.08, 0.3);
  },
  // A card pack: it spins in, draws itself together and then tears open
  packIn: (s) => { s.noise(0.4, 0.28, 'bandpass', 700, 0, { to: 3200, attack: 0.25 }); s.bell(2093, 0.6, 0.1, 0.42); s.bell(3136, 0.5, 0.07, 0.5); },
  packCharge: (s) => {
    s.noise(0.85, 0.24, 'bandpass', 300, 0, { to: 4200, attack: 0.75 });
    s.tone(110, 900, 0.85, 'sawtooth', 0.07);
    for (let i = 0; i < 9; i++) s.noise(0.03, 0.16, 'highpass', 3400, 0.1 + i * 0.08); // foil crackling
  },
  packTear: (s) => {
    s.noise(0.16, 0.5, 'highpass', 1800);
    s.tone(120, 30, 0.8, 'sine', 0.9);
    s.noise(0.7, 0.4, 'lowpass', 2600, 0.04);
    bells(s, [1047, 1319, 1568, 2093, 2637], 0.06, 0.9, 0.1, 0.16);
  },
  scratch: (s) => { s.noise(0.09, 0.26, 'bandpass', near(3000, 0.25), 0, { to: near(4600, 0.2), attack: 0.02 }); s.noise(0.04, 0.12, 'highpass', 6000, 0.02); },
  scratchHit1: (s) => { bells(s, [784, 1175], 0.06, 0.4, 0.15); },
  scratchHit2: (s) => { bells(s, [988, 1480], 0.06, 0.45, 0.17); s.tone(330, 660, 0.3, 'triangle', 0.1); },
  scratchHit3: (s) => { bells(s, [1175, 1568, 2349], 0.06, 0.6, 0.18); s.tone(330, 1320, 0.42, 'triangle', 0.14); },
  cardFly: (s) => { s.noise(0.24, 0.22, 'bandpass', 900, 0, { to: 2600, attack: 0.1 }); s.tone(300, 760, 0.18, 'sine', 0.12); },
  cardFlip: (s) => { s.noise(0.05, 0.22, 'highpass', 2600); bells(s, [659, 988], 0.07, 0.4, 0.15, 0.05); },
  cardNew: (s) => { run(s, [523, 659, 784, 1047], 0.08, 0.3, 'triangle', 0.17); bells(s, [1568, 2093], 0.1, 0.8, 0.12, 0.34); s.cheer(0.8); },
  cardLegend: (s) => {
    s.tone(85, 34, 0.9, 'sine', 0.85);
    s.noise(0.5, 0.2, 'bandpass', 400, 0, { to: 5000, attack: 0.42 });
    run(s, [392, 523, 659, 784, 1047, 1319, 1568], 0.075, 0.45, 'triangle', 0.14);
    [523, 659, 784].forEach((f) => s.tone(f, f, 1, 'triangle', 0.06, 0.58));
    bells(s, [2093, 2637, 3136], 0.1, 1.1, 0.09, 0.6);
    s.cheer(1.5);
  },
};
