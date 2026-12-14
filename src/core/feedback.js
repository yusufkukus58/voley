import { CONFIG } from '../config/config.js';
import { TYPES, GOOD_COLOR, BAD_COLOR } from '../entities/powerups.js';
import { track } from './progress.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// Game feel: turns things that happened (player events, points, power-ups)
// into animation, particles, camera shake, sounds and popups. g: the Game.
export function playerEvents(g) {
  g.players.forEach((p, i) => {
    for (const e of p.events) {
      g.views[i].onEvent(e);
      g.sound(e);
      if (e === 'jump') g.fx.dust(p.x, 0.6);
      if (e === 'land') g.fx.dust(p.x, 1);
      if (e === 'smash') {
        if (i === 0) track(g, 'smashes');
        g.fx.sparks(g.ball.x, g.ball.y);
        g.fx.ring(g.ball.x, g.ball.y);
        g.view.shake(CONFIG.fx.smashShake);
        g.freeze = CONFIG.smash.hitStop;
      }
    }
    p.events.length = 0;
  });
}

export function point(g, scorer) {
  g.showScores();
  g.hud.point(scorer);
  g.sound('point');
  g.fx.confetti(g.ball.x, g.blobs[scorer].color);
  g.view.shake(CONFIG.fx.pointShake);
}

// A power-up bubble was popped: burst where it was, a sound, and a label
// floating over the player it affects.
export function powerUp(g, got) {
  const T = TYPES[got.kind];
  g.fx.ring(got.x, got.y);
  g.fx.sparks(got.x, got.y);
  g.fx.confetti(got.x, T.good ? GOOD_COLOR : BAD_COLOR);
  g.sound(got.kind === 'freeze' ? 'freeze' : T.good ? 'powerup' : 'curse');
  // Beam from the bubble to whoever it affects, and say who popped it.
  const t = got.target;
  g.fx.beam(got.x, got.y, t.x, t.y + t.height * 0.6, T.good ? GOOD_COLOR : BAD_COLOR);
  const by = g.blobs[g.players.indexOf(got.collector)].name;
  const at = g.view.toScreen(t.x, t.height + 1.2);
  g.hud.toast(`${T.icon} ${T.label}`, hex(T.good ? GOOD_COLOR : BAD_COLOR), at.x, at.y);
  if (!T.good) {
    const from = g.view.toScreen(got.x, got.y + 0.9);
    g.hud.toast(`${by} ATTACKS!`, hex(BAD_COLOR), from.x, from.y);
  }
}

// Every frame: countdown rings for active effects in the HUD.
export function hudEffects(g) {
  g.hud.setEffects(g.players.map((p) => Object.values(p.effects).map((e) => ({
    kind: e.kind, icon: TYPES[e.kind].icon, frac: Math.max(0, e.t / e.total), good: TYPES[e.kind].good,
  }))));
}

// Every frame: ball trail, burning hands for FIRE, dust for FAST.
export function frameParticles(g) {
  const b = g.ball;
  const fast = Math.hypot(b.vx, b.vy) > CONFIG.ball.trailSpeed;
  if (g.freeze > 0) return;
  if (fast || b.hot > 0) g.fx.trail(b.x, b.y, b.hot > 0);
  for (const p of g.players) {
    if (p.effects.fire && Math.random() < 0.5) g.fx.trail(p.x + (Math.random() - 0.5) * p.radius, p.y + p.height * 0.9, true);
    if (p.effects.speed?.value > 1 && p.onGround && Math.abs(p.vx) > 4 && Math.random() < 0.3) g.fx.dust(p.x, 0.3);
  }
}
