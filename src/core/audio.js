// Synthesized sound effects (Web Audio): no sound files needed.
// Browsers only allow audio after a user gesture, so the context starts on the first tap/key.
export class Sfx {
  constructor() {
    this.ctx = null;
    try {
      this.muted = localStorage.getItem('blobVolleyMuted') === '1';
    } catch {
      this.muted = false;
    }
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

  play(name) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const SOUNDS = {
      jump: () => this.tone(320, 640, 0.12, 'square', 0.05),
      land: () => this.noise(0.08, 0.12, 'lowpass', 700),
      bonk: () => { this.tone(260, 150, 0.12, 'sine', 0.35); this.noise(0.04, 0.12, 'bandpass', 1500); },
      smash: () => { this.tone(140, 45, 0.3, 'sine', 0.6); this.noise(0.22, 0.4, 'bandpass', 1100); },
      whiff: () => this.noise(0.14, 0.08, 'highpass', 2500),
      dig: () => { this.tone(200, 360, 0.11, 'sine', 0.38); this.noise(0.05, 0.14, 'bandpass', 1200); },
      dive: () => this.noise(0.16, 0.18, 'lowpass', 900),
      digWhiff: () => this.noise(0.1, 0.06, 'highpass', 2000),
      sand: () => this.noise(0.18, 0.25, 'lowpass', 450),
      point: () => [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.12, 'triangle', 0.18, i * 0.08)),
      win: () => [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.2, i * 0.12)),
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

  // Pitch glide from f0 to f1 with a quick attack and exponential fade.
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

  // Filtered white-noise burst (thuds, swishes, sand).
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
