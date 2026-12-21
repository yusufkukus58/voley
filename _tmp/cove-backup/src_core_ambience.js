// The air of every arena: one or two soft layers of filtered noise that never stop (sea, wind, lava,
// hum) and little guests now and then (a gull, a cricket, a chime). Everything goes to the bus `air`.
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// layers: [filter, Hz, volume, how deep it swells 0..1, seconds of one swell]
// guests: played every `every` seconds. Arena ids first, then themes.
const gull = (s) => { const n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) { const f = rnd(1150, 1400); s.tone(f, f * 0.68, 0.22, 'triangle', 0.035, i * 0.27); } };
const cricket = (s) => { const f = rnd(4100, 4500); for (let i = 0; i < 6; i++) s.tone(f, f, 0.035, 'sine', 0.028, i * 0.06); };
const bird = (s) => { const f = rnd(2300, 3000); for (let i = 0; i < 3; i++) s.tone(f, f * rnd(1.1, 1.35), 0.07, 'sine', 0.03, i * 0.11); };
const PLACES = {
  beach: { layers: [['lowpass', 620, 0.2, 0.85, 7.5], ['highpass', 2600, 0.025, 0.9, 7.5]], every: [5, 12], guest: gull },
  night: { layers: [['lowpass', 520, 0.17, 0.85, 8.5]], every: [1.2, 3], guest: cricket },
  ice: { layers: [['bandpass', 520, 0.22, 0.75, 6.2], ['bandpass', 1250, 0.05, 0.9, 4.1]], every: [4, 9], guest: (s) => s.bell(pick([1568, 1760, 2093, 2349]), 1, 0.03) },
  volcano: { layers: [['lowpass', 130, 0.75, 0.4, 5], ['bandpass', 420, 0.07, 0.7, 2.3]], every: [0.5, 1.6], guest: (s) => { const f = rnd(90, 190); s.tone(f, f * 2.2, 0.1, 'sine', 0.13); } },
  neon: { layers: [['lowpass', 210, 0.3, 0.2, 3], ['bandpass', 3400, 0.018, 0.6, 1.5]], every: [2, 6], guest: (s) => { const f = pick([880, 1109, 1319, 1760]); s.tone(f, f, 0.06, 'square', 0.014); s.tone(f * 1.5, f * 1.5, 0.06, 'square', 0.012, 0.08); } },
  space: { layers: [['lowpass', 180, 0.42, 0.5, 11], ['bandpass', 760, 0.05, 0.9, 8]], every: [3, 8], guest: (s) => { const f = pick([523, 659, 784, 1175]); s.tone(f, f * 1.01, 1.6, 'sine', 0.03); s.tone(f * 1.5, f * 1.49, 1.6, 'sine', 0.02, 0.25); } },
  dojo: { layers: [['bandpass', 900, 0.07, 0.7, 6], ['highpass', 3600, 0.012, 0.8, 5]], every: [2.5, 6], guest: (s) => (Math.random() < 0.5 ? bird(s) : [1175, 1480, 1760].forEach((f, i) => s.bell(f * rnd(0.99, 1.01), 1.2, 0.028, i * rnd(0.1, 0.25)))) },
  candy: { layers: [['bandpass', 1300, 0.09, 0.7, 5]], every: [1.6, 4], guest: (s) => { const f = pick([1047, 1319, 1568, 2093]); s.bell(f, 0.7, 0.035); s.bell(f * 1.25, 0.7, 0.025, 0.12); } },
  cove: { layers: [['lowpass', 540, 0.24, 0.85, 6.4], ['bandpass', 280, 0.08, 0.7, 3.8]], every: [3.5, 8], guest: (s) => (Math.random() < 0.55 ? gull(s) : s.tone(rnd(110, 155), rnd(75, 105), 0.24, 'triangle', 0.045)) },
};

export class Ambience {
  // s: the sound engine (audio.js)
  constructor(s) {
    this.s = s;
    this.nodes = [];
    this.key = null;
    this.timer = null;
  }

  // arena: CONFIG.arenas entry. Needs a running sound engine.
  play(arena) {
    const key = PLACES[arena.id] ? arena.id : PLACES[arena.theme] ? arena.theme : 'beach';
    if (key === this.key) return;
    this.stop();
    this.key = key;
    const { ctx, air } = this.s;
    const place = PLACES[key];
    for (const [type, hz, vol, deep, swell] of place.layers) {
      const src = ctx.createBufferSource();
      src.buffer = this.s.hiss;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = hz;
      const gain = ctx.createGain();
      gain.gain.value = vol * (1 - deep / 2);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 1 / swell;
      const depth = ctx.createGain();
      depth.gain.value = vol * deep * 0.5;
      lfo.connect(depth).connect(gain.gain);
      src.connect(filter).connect(gain).connect(air);
      src.start(0, Math.random() * 1.5);
      lfo.start();
      this.nodes.push(src, lfo, gain);
    }
    const next = () => {
      this.timer = setTimeout(() => {
        if (this.s.live) this.s.into(air, () => place.guest(this.s));
        next();
      }, rnd(...place.every) * 1000);
    };
    next();
  }

  stop() {
    clearTimeout(this.timer);
    for (const n of this.nodes) { n.stop?.(); n.disconnect(); }
    this.nodes = [];
    this.key = null;
  }
}
