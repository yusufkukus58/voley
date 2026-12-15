import { CONFIG } from '../config/config.js';
import { TYPES, GOOD_COLOR, BAD_COLOR, NEUTRAL_COLOR } from '../entities/powerups.js';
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
      if (e === 'dive') g.fx.dust(p.x, 1.1);
      if (e === 'dig') {
        g.fx.dust(p.x, 0.7);
        g.fx.ring(g.ball.x, g.ball.y);
      }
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
// floating over the affected player (or over the bubble for neutral ball mods).
export function powerUp(g, got) {
  const T = TYPES[got.kind];
  const color = got.role === 'good' ? GOOD_COLOR : got.role === 'bad' ? BAD_COLOR : NEUTRAL_COLOR;
  g.fx.ring(got.x, got.y);
  g.fx.sparks(got.x, got.y);
  g.fx.confetti(got.x, color);
  g.sound(got.kind === 'freeze' ? 'freeze' : got.role === 'bad' ? 'curse' : 'powerup');

  if (got.role === 'neutral') {
    const at = g.view.toScreen(got.x, got.y + 0.5);
    g.hud.toast(`${T.icon} ${T.label}`, hex(NEUTRAL_COLOR), at.x, at.y);
    return;
  }

  const t = got.target;
  g.fx.beam(got.x, got.y, t.x, t.y + t.height * 0.6, color);
  const by = g.blobs[g.players.indexOf(got.collector)].name;
  const at = g.view.toScreen(t.x, t.height + 1.2);
  g.hud.toast(`${T.icon} ${T.label}`, hex(color), at.x, at.y);
  if (got.role === 'bad') {
    const from = g.view.toScreen(got.x, got.y + 0.9);
    g.hud.toast(`${by} CURSED!`, hex(BAD_COLOR), from.x, from.y);
  }
}

// Every frame: countdown rings for active effects in the HUD.
export function hudEffects(g) {
  const mapEffect = (e, cls) => ({
    kind: e.kind,
    icon: TYPES[e.kind].icon,
    frac: Math.max(0, e.t / e.total),
    cls: cls ?? (TYPES[e.kind].good ? 'good' : 'bad'),
  });
  g.hud.setEffects(
    g.players.map((p) => Object.values(p.effects).map((e) => mapEffect(e))),
    Object.values(g.ball.effects).map((e) => mapEffect(e, 'neutral')),
  );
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
