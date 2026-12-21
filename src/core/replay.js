import { CONFIG } from '../config/config.js';

// Remembers the last seconds of play, keeps the best and the latest point of each team, and
// plays one of them back in slow motion by moving the real heroes and the real ball.
// Online guests record what they see, so it works on both screens.

const EVERY = 2;             // keep every second simulation step (60 a second)
const FPS = 1 / (CONFIG.physics.fixedDt * EVERY);
const KEEP = 3.2 * FPS;      // frames remembered during play
const TAIL = 0.4 * FPS;      // frames after the ball came down
const BEFORE = [1.1, 2.1];   // seconds shown before that: shortest, longest
const LEAD = 0.95;           // seconds shown before the deciding hit
const HITS = new Set(['smash', 'perfect', 'tip', 'block']);

export class Replay {
  constructor(g) {
    this.g = g;
    this.clear();
    this.clip = null;        // playing now
  }

  // New match: forget everything.
  clear() {
    this.cutRally();
    this.best = [null, null];
    this.last = null;
  }

  // New serve: the next point starts here.
  cutRally() {
    this.finishClip();
    this.frames = [];
    this.events = [];
    this.n = 0;
  }

  // Once per simulation step, before the players' events are used up.
  capture() {
    const { g } = this;
    if (g.mode === 'demo' || g.mode === 'targets' || g.tutorial || this.clip) return;
    g.players.forEach((p, i) => { for (const e of p.events) this.events.push([i, e]); });
    if (this.n++ % EVERY) return;
    const b = g.ball;
    this.frames.push({
      ball: { x: b.x, y: b.y, vx: b.vx, vy: b.vy, spin: b.spin, hot: b.hot, ghostTime: b.ghostTime, ghostSide: b.ghostSide },
      ballEffects: { ...b.effects },
      heroes: g.players.map((p) => ({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.onGround, effects: { ...p.effects } })),
      events: this.events,
    });
    this.events = [];
    if (this.open) {
      if (--this.open.tail <= 0) this.finishClip();
    } else if (this.frames.length > KEEP) this.frames.shift();
  }

  // The ball came down: this rally becomes a clip once its last frames are in.
  scored(team, pts) {
    if (!this.frames?.length || this.open) return;
    const { ball, rally } = this.g;
    this.open = { team, pts, rally, x: ball.x, speed: ball.landSpeed ?? 8, mark: this.frames.length - 1, tail: TAIL };
  }

  finishClip() {
    const c = this.open;
    this.open = null;
    if (!c) return;
    const events = (i) => c.frames[i].events.map(([, e]) => e);
    c.frames = this.frames;
    // Begin shortly before the hit that won the point.
    let hit = -1;
    for (let i = 0; i <= c.mark; i++) if (events(i).some((e) => HITS.has(e))) hit = i;
    c.hit = hit;
    const from = hit < 0 ? c.mark - BEFORE[0] * FPS : hit - LEAD * FPS;
    c.from = Math.round(Math.max(0, c.mark - BEFORE[1] * FPS, Math.min(from, c.mark - BEFORE[0] * FPS)));
    c.value = c.pts * 2 + Math.min(10, c.rally) * 0.35 + Math.min(20, c.speed) * 0.1
      + (hit >= 0 && events(hit).includes('perfect') ? 2 : 0) + (hit >= 0 ? 1 : 0);
    this.frames = [];
    this.last = c;
    if (!this.best[c.team] || c.value >= this.best[c.team].value) this.best[c.team] = c;
  }

  // The point to show for this team: the one that just ended the match, else its best one.
  pick(team) {
    this.finishClip();
    const final = this.g.match.timer <= 0 && this.g.match.endedByPoint && this.last?.team === team;
    const clip = final ? this.last : this.best[team];
    return clip && clip.frames.length > 20 ? { clip, final } : null;
  }

  play(clip) {
    this.clip = clip;
    this.at = clip.from;
    this.told = clip.from - 1;
    this.down = false;
    this.rate = 1;
    const b = this.g.ball;
    b.hold = 0;
    b.decoy = null;
    this.pose(0, true);
  }

  stop() {
    if (!this.clip) return;
    this.clip = null;
    const { ball, players } = this.g;
    ball.hot = ball.ghostTime = 0;
    ball.effects = {};
    players.forEach((p) => { p.effects = {}; });
  }

  // Returns false when the clip is over. onEvent(player, event), onLanded(clip): sounds and sparks.
  step(dt, onEvent, onLanded) {
    const c = this.clip;
    if (!c) return false;
    // Slow all along, slower still around the hit and as the ball comes down.
    const near = (i, span) => Math.max(0, 1 - Math.abs(this.at - i) / (span * FPS));
    const drama = Math.max(c.hit >= 0 ? near(c.hit, 0.2) : 0, near(c.mark, 0.22));
    this.rate = 0.62 - 0.36 * drama;
    this.at += dt * FPS * this.rate;
    const end = c.frames.length - 1;
    const now = Math.min(end, Math.floor(this.at));
    while (this.told < now) {
      this.told++;
      c.frames[this.told].events.forEach(([i, e]) => onEvent(i, e));
      if (this.told === c.mark) onLanded(c);
    }
    this.pose(dt);
    return this.at < end;
  }

  // Put everybody where they were, in between two frames.
  pose(dt, cut = false) {
    const { frames } = this.clip;
    const { ball, players } = this.g;
    const i = Math.min(frames.length - 1, Math.floor(this.at));
    const a = frames[i];
    const z = frames[Math.min(frames.length - 1, i + 1)];
    const k = Math.min(1, this.at - i);
    const move = (o, from, to) => {
      o.prevX = o.x;
      o.prevY = o.y;
      o.x = from.x + (to.x - from.x) * k;
      o.y = from.y + (to.y - from.y) * k;
      if (cut) { o.prevX = o.x; o.prevY = o.y; }
      o.vx = from.vx;
      o.vy = from.vy;
    };
    move(ball, a.ball, z.ball);
    ball.spin = a.ball.spin + (z.ball.spin - a.ball.spin) * k;
    ball.hot = a.ball.hot;
    ball.ghostTime = a.ball.ghostTime;
    ball.ghostSide = a.ball.ghostSide;
    ball.effects = a.ballEffects;
    players.forEach((p, j) => {
      if (!a.heroes[j]) return;
      move(p, a.heroes[j], z.heroes[j]);
      p.onGround = a.heroes[j].onGround;
      p.effects = a.heroes[j].effects;
    });
  }
}
