import { CONFIG } from '../config/config.js';
import { L } from './i18n.js';
import { Replay } from './replay.js';
import { danceOf } from '../entities/dances.js';
import { createCinema } from '../ui/cinema.js';

// The show after a match: the winning point again in slow motion (only for a person who won),
// then the podium, then the result card beside it. A tap or a key skips to the next part.
// Rewards are already paid when it starts, the HUD just holds the card back.

const SKIP = ['Space', 'Enter', 'Escape', 'TouchAction'];
const LOCK = 0.6;      // seconds a tap does nothing: players are still hammering the smash button
const SHOW = { won: 3.6, lost: 2.5 }; // seconds of podium before the card

export class Finale {
  constructor(g) {
    this.g = g;
    this.replay = new Replay(g);
    this.cinema = createCinema();
    this.phase = null;   // 'replay' | 'podium' | 'card'
    this.t = 0;
    addEventListener('pointerdown', () => { if (this.running) this.skip(); });
  }

  get running() { return this.phase === 'replay' || this.phase === 'podium'; }

  // How fast the heroes and particles move on screen.
  get rate() { return this.phase === 'replay' ? this.replay.rate : 1; }

  // cheerful: the person at this screen won (or both play here). jingle: 'win' | 'lose'.
  start(winner, { cheerful, jingle, replay }) {
    Object.assign(this, { winner, cheerful, jingle });
    const pick = replay && cheerful ? this.replay.pick(winner) : null;
    if (!pick) { this.podium(); return; }
    this.phase = 'replay';
    this.t = 0;
    this.replay.play(pick.clip);
    this.cinema.replay({
      title: pick.final ? L('SON SAYI', 'FINAL POINT') : L('MAÇIN SAYISI', 'POINT OF THE MATCH'),
      ...this.hero(),
    });
    this.g.sound('whoosh');
    this.film(true);
  }

  hero() {
    const { g, winner } = this;
    const i = Math.max(0, g.players.findIndex((p) => p.team === winner));
    return { name: g.hud.names[winner], color: g.hud.colors[winner], portrait: g.menu.portraits[g.blobs[i]?.id] };
  }

  // Camera of the replay: low and close, gliding along with the ball.
  film(cut) {
    const { g } = this;
    const { clip } = this.replay;
    const b = g.ball;
    const side = clip.x < 0 ? -1 : 1;
    const near = Math.abs(clip.x - b.x) < 5 ? 0.5 : 0.35;
    g.view.frame({
      x: b.x + (clip.x - b.x) * near, y: Math.max(2.5, Math.min(4.8, b.y * 0.5 + 1.2)),
      width: 11, height: 7.4, yaw: -side * 0.2, rise: -0.5,
    }, { cut, speed: 5, still: { x: clip.x * 0.4, y: 2.9, width: 13, height: 7.9 } });
  }

  podium() {
    const { g, winner } = this;
    this.replay.stop();
    this.phase = 'podium';
    this.t = 0;
    this.length = this.cheerful ? SHOW.won : SHOW.lost;
    g.ceremony.start(g.players, g.views, g.ball, winner, g.blobs.map((b, i) => g.lookOf(i).dance ?? danceOf(b.id)), {
      fx: g.fx,
      sound: (name) => g.sound(name),
      shake: (n) => g.view.shake(n),
      cheer: () => g.court.celebrate(winner),
    });
    g.court.champion(winner);
    g.sound(this.jingle);
    if (g.mode === 'targets') this.cinema.hide(); else this.cinema.podium(this.hero());
    g.view.frame({ x: g.ceremony.x - Math.sign(g.ceremony.x) * 0.15, y: 2.05, width: 9, height: 7.2 }, { cut: true });
  }

  // The result card slides in on the free side, the podium moves over to make room.
  card() {
    const { g } = this;
    this.phase = 'card';
    this.cinema.hide();
    const wide = innerWidth / innerHeight > 1.35;
    const right = g.ceremony.x < 0;
    g.hud.releaseCard(wide ? (right ? 'right' : 'left') : null);
    const cardW = Math.min(490, innerWidth * 0.54) + innerWidth * 0.025; // --card in finale.css
    const free = wide ? 1 - cardW / innerWidth : 1;
    g.view.frame({ x: g.ceremony.x, y: 2.55, width: 6.9 / free, height: 6, off: (right ? -1 : 1) * (1 - free) }, { speed: 4 });
    g.overDelay = 0.5;
    g.input.clearPressed();
  }

  skip() {
    if (this.t < LOCK) return;
    if (this.phase === 'replay') this.podium();
    else if (this.phase === 'podium') this.card();
  }

  // Returns true while the replay or the podium entrance is on.
  step(dt) {
    if (!this.phase) return false;
    const { g } = this;
    this.t += dt;
    if (this.running && SKIP.map((k) => g.input.consume(k)).some(Boolean)) this.skip();
    if (this.phase === 'replay') {
      const on = this.replay.step(dt, (i, e) => this.event(i, e), (c) => this.landed(c));
      if (on) this.film(false); else this.podium();
      return true;
    }
    g.ceremony.update(dt);
    if (this.phase === 'podium' && this.t >= this.length) this.card();
    return this.phase === 'podium';
  }

  event(i, e) {
    const { g } = this;
    if (!g.views[i]) return;
    g.views[i].onEvent(e);
    g.sound(e);
    const b = g.ball;
    if (e === 'smash' || e === 'perfect' || e === 'block') {
      b.squash = 1;
      g.fx.sparks(b.x, b.y, e === 'perfect' ? 0xffd54f : g.views[i].arm.sparkColor);
      g.fx.ring(b.x, b.y);
      g.view.shake(CONFIG.fx.smashShake * 0.7);
    } else if (e === 'dig' || e === 'clutch') { g.fx.ring(b.x, b.y); g.fx.dust(g.players[i].x, 0.9); }
    else if (e === 'jump' || e === 'land') g.fx.dust(g.players[i].x, 0.7);
  }

  landed(c) {
    const { g } = this;
    g.fx.sandBurst(c.x, Math.min(1, Math.max(0.3, (c.speed - 4) / 13)));
    g.fx.confetti(c.x, g.teamColors[c.team]);
    g.view.shake(CONFIG.fx.smashShake);
    g.sound('sand');
    g.sound('point');
    g.court.celebrate(c.team);
  }

  stop() {
    if (!this.phase) return;
    this.phase = null;
    this.replay.stop();
    this.cinema.hide();
    this.g.ceremony.stop();
    this.g.court.champion(null);
    this.g.hud.dropCard();
    this.g.view.frame(null);
  }
}
