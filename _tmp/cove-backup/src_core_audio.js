import { SOUNDS } from './sounds.js';
import { Ambience } from './ambience.js';

// The sound engine. Everything is made on the spot, there are no sound files:
//   effects (sounds.js), the air of every arena (ambience.js), and here the music and the stands.
// Browsers only allow audio after a user gesture, so the context starts on the first tap/key.
//
//   effects ─┬──────────────┐
//            └─ room (echo) ─┤
//   music ───────────────────┼─ master ─ limiter ─ speakers
//   air, crowd ──────────────┘

// Two phrases of 16 steps per arena (MIDI note numbers, 0 = rest); the tune goes A A B A.
const TUNES = {
  beach: {
    a: [72, 0, 76, 79, 84, 0, 79, 76, 74, 0, 79, 83, 81, 79, 76, 0],
    b: [81, 0, 84, 81, 79, 0, 76, 0, 77, 79, 81, 0, 79, 76, 74, 0],
    bass: [48, 0, 48, 0, 55, 0, 55, 0, 53, 0, 53, 0, 55, 0, 50, 0],
  },
  ice: {
    a: [76, 0, 79, 83, 88, 0, 83, 79, 78, 0, 81, 86, 83, 0, 79, 0],
    b: [83, 0, 0, 86, 88, 0, 86, 83, 81, 0, 79, 78, 76, 0, 0, 0],
    bass: [52, 0, 52, 0, 59, 0, 59, 0, 54, 0, 54, 0, 59, 0, 55, 0], voice: 'bell',
  },
  volcano: {
    a: [64, 67, 71, 0, 76, 74, 71, 67, 69, 0, 72, 76, 74, 71, 69, 67],
    b: [76, 0, 76, 79, 76, 74, 71, 0, 72, 0, 72, 76, 74, 71, 67, 0],
    bass: [40, 0, 40, 43, 45, 0, 43, 0, 45, 0, 45, 48, 47, 0, 43, 0], voice: 'triangle', drums: 1.3,
  },
  neon: {
    a: [69, 0, 72, 76, 81, 0, 79, 76, 74, 76, 79, 0, 83, 81, 76, 0],
    b: [81, 81, 0, 84, 81, 0, 79, 0, 76, 79, 0, 81, 79, 76, 74, 72],
    bass: [45, 45, 0, 48, 52, 0, 50, 0, 50, 50, 0, 52, 55, 0, 52, 0], voice: 'square', drums: 1.3,
  },
  space: {
    a: [74, 0, 81, 0, 86, 84, 81, 0, 79, 0, 84, 86, 88, 0, 81, 0],
    b: [86, 0, 0, 84, 81, 0, 79, 0, 81, 0, 0, 79, 74, 0, 0, 0],
    bass: [50, 0, 57, 0, 55, 0, 50, 0, 48, 0, 55, 0, 57, 0, 50, 0], drums: 0.8,
  },
  dojo: {
    a: [74, 76, 79, 0, 81, 79, 76, 74, 71, 0, 74, 76, 79, 81, 74, 0],
    b: [86, 0, 83, 81, 79, 0, 81, 0, 76, 79, 81, 0, 79, 76, 74, 0],
    bass: [50, 0, 50, 55, 57, 0, 55, 0, 50, 0, 47, 50, 55, 0, 50, 0], voice: 'triangle',
  },
  candy: {
    a: [79, 0, 84, 79, 76, 0, 79, 0, 81, 0, 86, 81, 77, 0, 81, 0],
    b: [84, 86, 88, 0, 84, 0, 79, 0, 83, 84, 86, 0, 79, 0, 0, 0],
    bass: [48, 0, 55, 0, 52, 0, 55, 0, 53, 0, 57, 0, 55, 0, 50, 0], voice: 'bell',
  },
  cove: {
    a: [62, 0, 69, 69, 69, 70, 72, 0, 72, 74, 69, 69, 67, 65, 62, 0],
    b: [74, 0, 74, 76, 77, 76, 74, 0, 72, 70, 69, 67, 69, 65, 62, 0],
    bass: [38, 0, 45, 0, 48, 0, 45, 0, 43, 0, 45, 0, 41, 45, 38, 0], voice: 'triangle', drums: 1.25,
  },
  // The lobby: slower, no drums
  menu: {
    a: [72, 0, 0, 76, 79, 0, 0, 0, 81, 0, 79, 0, 76, 0, 0, 0],
    b: [77, 0, 0, 81, 84, 0, 83, 0, 79, 0, 0, 76, 74, 0, 0, 0],
    bass: [48, 0, 0, 0, 55, 0, 0, 0, 53, 0, 0, 0, 55, 0, 0, 0], voice: 'bell', drums: 0, step: 0.235, vol: 0.8,
  },
};
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const AHEAD = 0.18; // seconds of music written in advance

export class Sfx {
  constructor() {
    this.ctx = null;
    try {
      this.muted = localStorage.getItem('blobVolleyMuted') === '1';
      this.musicOff = localStorage.getItem('blobVolleyMusicOff') === '1';
    } catch {
      this.muted = false;
      this.musicOff = false;
    }
    this.tune = null;  // playing now: key of TUNES
    this.fast = false; // last seconds of a match
    this.step = 0;
    this.nextAt = 0;
    this.place = null; // arena whose air is heard
    this.inMatch = false;
    this.ambience = new Ambience(this);

    const unlock = () => {
      if (!this.ctx) this.build(new AudioContext());
      if (this.ctx.state !== 'running') this.ctx.resume();
    };
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
  }

  get live() { return !!this.ctx && this.ctx.state === 'running' && !this.muted; }

  build(ctx) {
    this.ctx = ctx;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.16;
    limiter.connect(ctx.destination);
    this.master = gain(this.muted || this.platformMuted ? 0 : 1, limiter);
    this.effects = gain(0.9, this.master);
    this.music = gain(this.musicOff ? 0 : 1, this.master);
    this.air = gain(0.5, this.master);
    this.crowd = gain(0, this.master);
    this.out = this.effects;

    // Two seconds of noise, used by everything that hisses
    this.hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // A short echo: the stadium around the court
    const echo = ctx.createBuffer(2, ctx.sampleRate * 0.7, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = echo.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2;
    }
    const room = ctx.createConvolver();
    room.buffer = echo;
    this.effects.connect(gain(0.16, room));
    room.connect(this.master);

    // The murmur of the stands
    for (const [f, v] of [[430, 0.5], [1050, 0.22]]) {
      const src = ctx.createBufferSource();
      src.buffer = this.hiss;
      src.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = f;
      band.Q.value = 0.8;
      src.connect(band).connect(gain(v, this.crowd));
      src.start(0, f / 900);
    }
    if (this.place) this.ambience.play(this.place);
    setInterval(() => this.writeMusic(), 60);
  }

  // ---- switches ----

  setPlatformMuted(value) {
    this.platformMuted = value;
    this.master?.gain.setTargetAtTime(this.muted || value ? 0 : 1, this.ctx.currentTime, 0.03);
  }

  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem('blobVolleyMuted', this.muted ? '1' : '0'); } catch {}
    this.setPlatformMuted(this.platformMuted);
    return this.muted;
  }

  toggleMusic() {
    this.musicOff = !this.musicOff;
    try { localStorage.setItem('blobVolleyMusicOff', this.musicOff ? '1' : '0'); } catch {}
    this.music?.gain.setTargetAtTime(this.musicOff ? 0 : 1, this.ctx.currentTime, 0.05);
    return this.musicOff;
  }

  // Where we are: the arena's air, its music (the lobby has its own tune) and the stands.
  setPlace(arena, inMatch) {
    this.place = arena;
    this.inMatch = inMatch;
    const tune = inMatch ? (TUNES[arena.theme] ? arena.theme : 'beach') : 'menu';
    if (tune !== this.tune) { this.tune = tune; this.step = 0; this.nextAt = 0; }
    this.fast = false;
    if (!this.ctx) return;
    this.ambience.play(arena);
    this.air.gain.setTargetAtTime(inMatch ? 0.4 : 0.55, this.ctx.currentTime, 0.4);
    if (!inMatch) this.setHype(0);
  }

  setMusicFast(fast) { this.fast = !!fast; }

  // The stands get louder with the rally: hype 0..1, called every frame.
  setHype(hype) {
    if (!this.ctx) return;
    const want = this.inMatch ? 0.03 + 0.11 * hype : 0;
    if (Math.abs(want - (this.hypeNow ?? 0)) < 0.004) return;
    this.hypeNow = want;
    this.crowd.gain.setTargetAtTime(want, this.ctx.currentTime, 0.5);
  }

  // ---- effects ----

  play(name) {
    if (this.live) SOUNDS[name]?.(this);
  }

  // Lead the sounds made inside `make` to another bus.
  into(bus, make) {
    this.out = bus;
    try { make(); } finally { this.out = this.effects; }
  }

  // The stands cheer: a swell of air, voices calling, hands clapping.
  cheer(power = 0.7) {
    const len = 0.7 + power * 0.9;
    this.noise(len, 0.13 * power + 0.05, 'bandpass', 950, 0, { to: 1300, attack: 0.14 });
    this.noise(len * 0.8, 0.07 * power + 0.02, 'bandpass', 2300, 0.05, { attack: 0.12 });
    for (let i = 0; i < 4; i++) {
      const f = 260 + Math.random() * 260;
      this.tone(f, f * (1.25 + Math.random() * 0.3), len * 0.6, 'triangle', 0.02 * power, Math.random() * 0.2);
    }
    const claps = Math.round(9 * power);
    for (let i = 0; i < claps; i++) this.noise(0.03, 0.05, 'bandpass', 1200 + Math.random() * 900, 0.15 + Math.random() * len);
  }

  // "OOOH!"
  ooh() {
    this.noise(0.4, 0.1, 'bandpass', 620, 0, { to: 900, attack: 0.1 });
    for (const f of [215, 262, 330]) this.tone(f, f * 1.32, 0.34, 'triangle', 0.028, Math.random() * 0.05);
  }

  tone(f0, f1, time, type, vol, delay = 0) {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + time);
    gain.gain.value = 0; // silent until t: one early sample would click
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.01, time * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + time);
    osc.connect(gain).connect(this.out);
    osc.start(t);
    osc.stop(t + time + 0.02);
  }

  // to: the filter glides there; attack: seconds until it is loudest
  noise(time, vol, filterType, freq, delay = 0, { to = freq, attack = 0.004 } = {}) {
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.hiss;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t);
    if (to !== freq) filter.frequency.exponentialRampToValueAtTime(to, t + time);
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + Math.min(attack, time * 0.9));
    gain.gain.linearRampToValueAtTime(0, t + time);
    src.connect(filter).connect(gain).connect(this.out);
    src.start(t, Math.random() * 0.4, time + 0.02);
  }

  bell(f, time, vol, delay = 0) {
    this.tone(f, f, time, 'sine', vol, delay);
    this.tone(f * 2.76, f * 2.76, time * 0.45, 'sine', vol * 0.35, delay);
    this.tone(f * 5.4, f * 5.4, time * 0.18, 'sine', vol * 0.16, delay);
  }

  // ---- music ----

  // Writes the next steps a moment ahead, on the audio clock: a slow frame cannot make it stumble.
  writeMusic() {
    if (!this.tune || !this.live || this.musicOff) return;
    const now = this.ctx.currentTime;
    if (this.nextAt < now) this.nextAt = now + 0.05;
    while (this.nextAt < now + AHEAD) {
      const tune = TUNES[this.tune];
      this.into(this.music, () => this.musicStep(tune, this.step, this.nextAt - now));
      this.step++;
      this.nextAt += (tune.step ?? 0.18) * (this.fast ? 0.82 : 1);
    }
  }

  musicStep(tune, n, at) {
    const i = n % 16;
    const part = Math.floor(n / 16) % 4;
    const vol = tune.vol ?? 1;
    const note = (part === 2 ? tune.b : tune.a)[i];
    const bass = tune.bass[i];
    if (note) {
      if (tune.voice === 'bell') this.bell(hz(note), 0.5, 0.042 * vol, at);
      else this.tone(hz(note), hz(note) * 1.003, 0.2, tune.voice ?? 'sine', (tune.voice === 'square' ? 0.018 : 0.05) * vol, at);
      if (part === 3) this.tone(hz(note - 12), hz(note - 12), 0.16, 'sine', 0.025 * vol, at);
    }
    if (bass) this.tone(hz(bass), hz(bass), 0.22, 'triangle', 0.075 * vol, at);
    // A soft chord under every half bar
    if (i % 8 === 0) for (const k of [12, 19, 24]) this.tone(hz(bass + k), hz(bass + k), 1.3, 'sine', 0.016 * vol, at);
    const d = tune.drums ?? 1;
    if (!d) return;
    if (i % 8 === 0 || (part === 3 && i === 10)) this.tone(125, 42, 0.13, 'sine', 0.16 * d, at);
    if (i % 8 === 4) { this.noise(0.09, 0.05 * d, 'bandpass', 1900, at); this.tone(210, 150, 0.05, 'triangle', 0.04 * d, at); }
    if (i % 2 === 1 || this.fast) this.noise(0.03, 0.022 * d, 'highpass', 6500, at);
  }
}
