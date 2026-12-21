// Dynamic arena-specific live events that fire periodically when Power-Ups are enabled.
const EVENTS = {
  beach: { id: 'wind', icon: '💨', name: 'SEA BREEZE', color: '#38bdf8', duration: 6.5 },
  ice: { id: 'slip', icon: '❄️', name: 'ICE RINK', color: '#7dd3fc', duration: 6.5 },
  volcano: { id: 'surge', icon: '🌋', name: 'LAVA SURGE', color: '#ff6d00', duration: 6.5 },
  neon: { id: 'double', icon: '⚡', name: '2x SCORE TIME', color: '#f472b6', duration: 8.0 },
  space: { id: 'lowg', icon: '🌌', name: 'ZERO-G SURGE', color: '#a78bfa', duration: 7.0 },
  dojo: { id: 'wind', icon: '🌸', name: 'SAKURA WIND', color: '#f472b6', duration: 6.5 },
  candy: { id: 'sugar', icon: '🍭', name: 'SUGAR RUSH · SUPERS FILL FAST', color: '#ff5f97', duration: 7.0 },
};

export class ArenaEvents {
  constructor() {
    this.enabled = true;
    this.theme = 'beach';
    this.reset();
  }

  reset(theme = this.theme) {
    this.theme = theme;
    this.active = null;      // { id, icon, name, color, t, total, dir }
    this.cooldown = 16;      // seconds before first arena event
  }

  get windX() {
    return this.active?.id === 'wind' ? this.active.dir * 5.2 : 0;
  }

  get slippery() {
    return this.active?.id === 'slip';
  }

  get lavaSurge() {
    return this.active?.id === 'surge';
  }

  get doubleScore() {
    return this.active?.id === 'double';
  }

  // Super bars fill much faster (supers.js)
  get sugar() {
    return this.active?.id === 'sugar';
  }

  get lowGrav() {
    return this.active?.id === 'lowg';
  }

  // Returns newly started event object on the exact step it triggers, else null.
  update(dt, ball) {
    if (!this.enabled) return null;
    if (this.active) {
      this.active.t -= dt;
      if (this.active.id === 'surge' && ball.hot < 0.3) ball.hot = 0.3;
      if (this.active.t <= 0) {
        this.active = null;
        this.cooldown = 18 + Math.random() * 8;
      }
      return null;
    }
    this.cooldown -= dt;
    if (this.cooldown <= 0) {
      const def = EVENTS[this.theme] ?? EVENTS.beach;
      this.active = {
        ...def,
        t: def.duration,
        total: def.duration,
        dir: Math.random() < 0.5 ? -1 : 1,
      };
      return this.active;
    }
    return null;
  }
}
