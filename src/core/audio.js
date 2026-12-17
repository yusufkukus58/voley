// Synthesized sound effects + lightweight procedural BGM + stadium crowd reactions (0 KB).
// Browsers only allow audio after a user gesture, so the context starts on the first tap/key.

// Cheerful 16-step melody patterns (MIDI note numbers, 0 = rest) per arena vibe.
const BGM_MELODY = {
  beach: [72, 0, 76, 79, 84, 0, 79, 76, 74, 0, 79, 83, 81, 79, 76, 0],
  ice: [76, 0, 79, 83, 88, 0, 83, 79, 78, 0, 81, 86, 83, 0, 79, 0],
  volcano: [64, 67, 71, 0, 76, 74, 71, 67, 69, 0, 72, 76, 74, 71, 69, 67],
  neon: [69, 0, 72, 76, 81, 0, 79, 76, 74, 76, 79, 0, 83, 81, 76, 0],
  space: [74, 0, 81, 0, 86, 84, 81, 0, 79, 0, 84, 86, 88, 0, 81, 0],
  dojo: [74, 76, 79, 0, 81, 79, 76, 74, 71, 0, 74, 76, 79, 81, 74, 0],
};
const BGM_BASS = {
  beach: [48, 0, 48, 0, 55, 0, 55, 0, 53, 0, 53, 0, 55, 0, 50, 0],
  ice: [52, 0, 52, 0, 59, 0, 59, 0, 54, 0, 54, 0, 59, 0, 55, 0],
  volcano: [40, 0, 40, 43, 45, 0, 43, 0, 45, 0, 45, 48, 47, 0, 43, 0],
  neon: [45, 45, 0, 48, 52, 0, 50, 0, 50, 50, 0, 52, 55, 0, 52, 0],
  space: [50, 0, 57, 0, 55, 0, 50, 0, 48, 0, 55, 0, 57, 0, 50, 0],
  dojo: [50, 0, 50, 55, 57, 0, 55, 0, 50, 0, 47, 50, 55, 0, 50, 0],
};
const midiHz = (n) => 440 * 2 ** ((n - 69) / 12);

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
    this.bgmPlaying = false;
    this.bgmTheme = 'beach';
    this.bgmFast = false;
    this.bgmStep = 0;
    this.bgmTimer = null;

    const unlock = () => {
      this.ctx ??= new AudioContext();
      if (this.ctx.state !== 'running') this.ctx.resume();
    };
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
  }

  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem('blobVolleyMuted', this.muted ? '1' : '0'); } catch {}
    return this.muted;
  }

  toggleMusic() {
    this.musicOff = !this.musicOff;
    try { localStorage.setItem('blobVolleyMusicOff', this.musicOff ? '1' : '0'); } catch {}
    return this.musicOff;
  }

  startMusic(theme = 'beach') {
    this.bgmTheme = BGM_MELODY[theme] ? theme : 'beach';
    if (this.bgmPlaying) return;
    this.bgmPlaying = true;
    this.bgmStep = 0;
    this.scheduleBgm();
  }

  stopMusic() {
    this.bgmPlaying = false;
    this.bgmFast = false;
    if (this.bgmTimer) { clearTimeout(this.bgmTimer); this.bgmTimer = null; }
  }

  setMusicFast(fast) {
    this.bgmFast = !!fast;
  }

  scheduleBgm() {
    if (!this.bgmPlaying) return;
    if (this.ctx && this.ctx.state === 'running' && !this.muted && !this.musicOff) {
      const theme = this.bgmTheme;
      const mel = (BGM_MELODY[theme] ?? BGM_MELODY.beach)[this.bgmStep % 16];
      const bass = (BGM_BASS[theme] ?? BGM_BASS.beach)[this.bgmStep % 16];
      if (mel) this.tone(midiHz(mel), midiHz(mel) * 1.003, 0.14, theme === 'neon' ? 'triangle' : 'sine', 0.048);
      if (bass) this.tone(midiHz(bass), midiHz(bass), 0.18, 'triangle', 0.055);
      if (this.bgmStep % 2 === 1) this.noise(0.03, 0.018, 'highpass', 5500);
      this.bgmStep++;
    }
    const stepMs = this.bgmFast ? 148 : 180;
    this.bgmTimer = setTimeout(() => this.scheduleBgm(), stepMs);
  }

  play(name) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const SOUNDS = {
      jump: () => this.tone(320, 640, 0.12, 'square', 0.05),
      land: () => this.noise(0.08, 0.12, 'lowpass', 700),
      bonk: () => { this.tone(260, 150, 0.12, 'sine', 0.35); this.noise(0.04, 0.12, 'bandpass', 1500); },
      smash: () => { this.tone(140, 45, 0.3, 'sine', 0.6); this.noise(0.22, 0.4, 'bandpass', 1100); },
      perfect: () => {
        this.tone(120, 42, 0.34, 'sine', 0.68);
        this.noise(0.24, 0.45, 'bandpass', 1400);
        this.tone(880, 1320, 0.16, 'triangle', 0.18);
        this.crowdOoh();
      },
      shield: () => { this.tone(520, 980, 0.2, 'triangle', 0.26); this.tone(780, 1180, 0.16, 'sine', 0.18, 0.05); this.crowdOoh(); },
      whiff: () => this.noise(0.14, 0.08, 'highpass', 2500),
      dig: () => { this.tone(200, 360, 0.11, 'sine', 0.38); this.noise(0.05, 0.14, 'bandpass', 1200); },
      clutch: () => {
        this.tone(240, 720, 0.24, 'triangle', 0.35);
        this.tone(720, 1080, 0.2, 'sine', 0.22, 0.06);
        this.crowdOoh();
      },
      block: () => { this.tone(180, 60, 0.22, 'sine', 0.6); this.noise(0.12, 0.4, 'bandpass', 700); this.crowdOoh(); },
      tip: () => this.tone(620, 420, 0.1, 'sine', 0.26),
      set: () => { this.tone(420, 640, 0.12, 'sine', 0.28); this.noise(0.03, 0.06, 'highpass', 2500); },
      airJump: () => this.tone(460, 900, 0.13, 'square', 0.05),
      electric: () => { this.tone(1400, 200, 0.18, 'sawtooth', 0.08); this.noise(0.16, 0.16, 'highpass', 4000); },
      crush: () => { this.tone(90, 30, 0.4, 'sine', 0.7); this.noise(0.2, 0.35, 'lowpass', 900); },
      combo: () => [659, 988, 1319].forEach((f, i) => this.tone(f, f * 1.02, 0.12, 'triangle', 0.16, i * 0.05)),
      ace: () => { [784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, f, 0.14, 'triangle', 0.18, i * 0.06)); this.crowdCheer(0.8); },
      mini: () => { this.tone(440, 880, 0.16, 'triangle', 0.2); this.tone(660, 1100, 0.12, 'sine', 0.12, 0.05); },
      crack: () => { this.noise(0.14, 0.3, 'highpass', 3000); this.tone(900, 300, 0.12, 'square', 0.06); },
      emote: () => { this.tone(520, 780, 0.09, 'sine', 0.14); this.tone(780, 980, 0.08, 'triangle', 0.1, 0.06); },
      spinTick: () => this.tone(820, 620, 0.04, 'triangle', 0.09),
      dive: () => this.noise(0.16, 0.18, 'lowpass', 900),
      digWhiff: () => this.noise(0.1, 0.06, 'highpass', 2000),
      net: () => { this.tone(170, 95, 0.09, 'triangle', 0.22); this.noise(0.06, 0.14, 'bandpass', 950); },
      sand: () => this.noise(0.18, 0.25, 'lowpass', 450),
      point: () => {
        [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.12, 'triangle', 0.18, i * 0.08));
        this.crowdCheer(0.55);
      },
      fever: () => {
        [587, 740, 880, 1175].forEach((f, i) => this.tone(f, f * 1.03, 0.14, 'triangle', 0.16, i * 0.05));
        this.crowdOoh();
      },
      event: () => [440, 554, 659, 880].forEach((f, i) => this.tone(f, f, 0.12, 'sine', 0.14, i * 0.06)),
      win: () => {
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.2, i * 0.12));
        this.crowdCheer(0.95);
      },
      powerup: () => [659, 880, 1175, 1568].forEach((f, i) => this.tone(f, f * 1.02, 0.1, 'square', 0.07, i * 0.05)),
      curse: () => { this.tone(500, 120, 0.45, 'sawtooth', 0.1); this.tone(503, 118, 0.45, 'square', 0.05); },
      freeze: () => { [1568, 2093, 1760, 2349].forEach((f, i) => this.tone(f, f, 0.12, 'sine', 0.12, i * 0.04)); this.noise(0.3, 0.12, 'highpass', 5000); },
      super: () => { [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, f * 1.01, 0.16, 'sawtooth', 0.09, i * 0.045)); this.tone(80, 40, 0.5, 'sine', 0.6); },
      whoosh: () => this.noise(0.3, 0.25, 'bandpass', 900),
      vs: () => { this.tone(110, 40, 0.6, 'sine', 0.7); this.noise(0.4, 0.45, 'lowpass', 1400); this.tone(220, 210, 0.5, 'sawtooth', 0.08); },
      tick: () => this.tone(660, 660, 0.12, 'square', 0.08),
      go: () => { this.tone(990, 990, 0.35, 'square', 0.09); this.tone(1320, 1320, 0.35, 'triangle', 0.08); },
      lose: () => [392, 330, 262].forEach((f, i) => this.tone(f, f * 0.97, 0.25, 'triangle', 0.18, i * 0.16)),
    };
    SOUNDS[name]?.();
  }

  // Stadium crowd cheer swell (filtered noise swell + warm formant shimmer).
  crowdCheer(dur = 0.6) {
    this.noise(dur, 0.11, 'bandpass', 1100);
    this.noise(dur * 0.8, 0.07, 'bandpass', 2200);
  }

  // Brief stadium "OOOOH!" crowd reaction on hype moments.
  crowdOoh() {
    this.noise(0.32, 0.09, 'bandpass', 850);
    this.tone(260, 380, 0.26, 'sine', 0.055);
  }

  tone(f0, f1, time, type, vol, delay = 0) {
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + time);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + time);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + time + 0.02);
  }

  noise(time, vol, filterType, freq) {
    const t = this.ctx.currentTime;
    const len = Math.ceil(this.ctx.sampleRate * time);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
  }
}
