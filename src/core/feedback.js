import { CONFIG } from '../config/config.js';
import { TYPES, GOOD_COLOR, BAD_COLOR, NEUTRAL_COLOR } from '../entities/powerups.js';
import { track } from './progress.js';
import { calm } from './calm.js';
import { buzz } from './buzz.js';
import { L, blobName, powerupLabel } from './i18n.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// Game feel: turns things that happened (player events, points, power-ups)
// into animation, particles, camera shake, sounds and popups. g: the Game.
export function playerEvents(g) {
  g.finale.replay.capture();
  g.players.forEach((p, i) => {
    for (const e of p.events) {
      g.views[i].onEvent(e);
      g.online?.tell('e', i, e);
      g.sound(e);
      if (i === g.me && g.mode !== 'demo') buzz.play(e);
      if (e === 'jump') g.fx.dust(p.x, 0.6);
      if (e === 'airJump') { g.fx.ring(p.x, p.y + 0.2); g.fx.dust(p.x, 0.5); }
      if (e === 'land') g.fx.dust(p.x, 1);
      if (MOVES[e]) specialMove(g, p, i, e);
      if (e === 'dive') g.fx.dust(p.x, 1.1);
      if (e === 'dig' || e === 'clutch') {
        if (i === 0) {
          track(g, 'digs');
          if (g.matchStats) g.matchStats.digs++;
          if (e === 'clutch' && g.matchStats) g.matchStats.clutches++;
        }
        g.fx.dust(p.x, 0.9);
        if (e !== 'clutch') g.fx.ring(g.ball.x, g.ball.y);
        if (e === 'clutch') clutch(g, p, i);
      }
      // Online: the hit was shown at once, now the host says it was a special one.
      if (e === 'perfected') { g.sound('perfect'); g.fx.contact(g.ball, 'perfect', calm.matches); perfect(g, i); }
      if (e === 'clutched') { g.sound('clutch'); clutch(g, p, i); }
      if (e === 'smash' || e === 'perfect') {
        if (i === 0) {
          track(g, 'smashes');
          if (g.matchStats) {
            g.matchStats.smashes++;
            if (e === 'perfect') g.matchStats.perfects++;
          }
          if (e === 'perfect') track(g, 'perfect');
        }
        const perf = e === 'perfect';
        g.fx.contact(g.ball, e, calm.matches);
        g.view.shake(CONFIG.fx.smashShake * (perf ? 1.55 : 1), g.ball.vx, g.ball.vy);
        if (perf) perfect(g, i);
        g.freeze = CONFIG.smash.hitStop * (perf ? 1.45 : 1);
      }
    }
    p.events.length = 0;
  });
}

// The big moment: time slows down and the camera moves in on the hit.
function perfect(g, i) {
  const human = i === (g.me ?? 0) || g.mode === '2p';
  const big = human && g.slowCd <= 0 && g.mode !== 'demo';
  g.slowMo = Math.max(g.slowMo, big ? CONFIG.fx.perfectSlow : 0.14);
  if (big) {
    g.slowCd = CONFIG.fx.perfectSlowCd;
    g.view.focus(g.ball.x, g.ball.y, CONFIG.fx.perfectSlow * 0.8);
    g.hud.focus(CONFIG.fx.perfectSlow);
  } else g.view.zoomPunch?.(1.35);
  const at = g.view.toScreen(g.ball.x, g.ball.y + 0.8);
  g.hud.toast(L('⚡ KUSURSUZ!', '⚡ PERFECT!'), '#ffd54f', at.x, at.y);
  if (i > 0 && Math.random() < 0.45) g.botEmote?.(i, '😎');
}

function clutch(g, p, i) {
  g.slowMo = 0.22;
  g.view.zoomPunch?.(1.45);
  g.fx.contact(g.ball, 'clutch', calm.matches);
  const at = g.view.toScreen(p.x, p.y + p.height + 0.9);
  g.hud.toast(L('🔥 EFSANE KURTARIŞ!', '🔥 CLUTCH SAVE!'), '#ffd54f', at.x, at.y);
  if (i > 0) g.botEmote?.(i, '🔥');
}

// Volleyball moves beyond the smash: a label, sparks and a counter for quests / medals.
const MOVES = {
  lob: { text: ['AŞIRTMA!', 'LOB!'], color: '#86f3ff' },
  tip: { text: ['🪶 PLASE!', '🪶 TIP!'], color: '#f9a8d4', track: 'tips' },
  set: { text: ['🙌 PARMAK PAS', '🙌 SET'], color: '#a7f3d0' },
  block: { text: ['🖐️ BLOK!', '🖐️ BLOCK!'], color: '#7dd3fc', track: 'blocks' },
  combo: { text: ['🏐 3 PAS KOMBO!', '🏐 3-TOUCH COMBO!'], color: '#fde047', track: 'combos' },
  crush: { text: ['💢 DELİP GEÇTİ!', '💢 BREAKTHROUGH!'], color: '#fb923c' },
  electric: { text: ['⚡ ELEKTRİKLİ!', '⚡ ELECTRIC!'], color: '#67e8f9' },
};

function specialMove(g, p, i, e) {
  const m = MOVES[e];
  const b = g.ball;
  if (i === 0 && m.track) track(g, m.track);
  if (e !== 'block' && e !== 'lob') g.fx.ring(b.x, b.y);
  if (e === 'block') {
    g.fx.contact(b, e, calm.matches);
    g.view.shake(CONFIG.fx.smashShake * 1.3, b.vx, b.vy);
    g.freeze = CONFIG.smash.hitStop * 1.3;
    if (i === 0 && g.matchStats) g.matchStats.blocks++;
  }
  const lift = e === 'combo' || e === 'electric' || e === 'crush' ? 1.7 : 0.8;
  const at = g.view.toScreen(b.x, b.y + lift);
  g.hud.toast(L(...m.text), m.color, at.x, at.y);
}

// The ball hit the sand at x, coming down at `speed`: sand flies, the harder the higher.
export function splash(g, x, speed = 8) {
  const power = Math.min(1, Math.max(0, (speed - 4) / 13));
  g.fx.sandBurst(x, power);
  if (power > 0.45) g.view.shake(CONFIG.fx.smashShake * (0.5 + power));
  g.sound('sand');
}

// The serve (or first attack) landed untouched.
export function ace(g, p) {
  if (p === g.players[0]) {
    track(g, 'aces');
    if (g.matchStats) g.matchStats.aces++;
  }
  g.sound('ace');
  const at = g.view.toScreen(g.ball.x, 3.4);
  g.hud.toast(L('🎯 AS!', '🎯 ACE!'), '#fde047', at.x, at.y);
}

export function point(g, scorer, pts = 1) {
  g.finale.replay.scored(scorer, pts);
  g.showScores();
  g.hud.point(scorer, pts);
  g.sound('point');
  g.fx.confetti(g.ball.x, g.teamColors[scorer]);
  g.view.shake(CONFIG.fx.pointShake * (pts > 1 ? 1.5 : 1));
  g.players.forEach((p, idx) => {
    if (p.team === scorer) {
      g.views[idx].celebrate();
      if (idx > 0 && (pts > 1 || Math.random() < 0.45)) g.botEmote?.(idx, pts > 1 ? '🔥' : '😎');
    } else {
      g.views[idx].shock();
      if (idx > 0 && Math.random() < 0.35) g.botEmote?.(idx, '😱');
    }
  });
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

  const lbl = powerupLabel(got.kind, T.label);
  if (got.role === 'neutral') {
    const at = g.view.toScreen(got.x, got.y + 0.5);
    g.hud.toast(`${T.icon} ${lbl}`, hex(NEUTRAL_COLOR), at.x, at.y);
    return;
  }

  const t = got.target;
  g.fx.beam(got.x, got.y, t.x, t.y + t.height * 0.6, color);
  const bObj = g.blobs[g.players.indexOf(got.collector)];
  const by = bObj ? blobName(bObj) : 'BLOB';
  const at = g.view.toScreen(t.x, t.height + 1.2);
  g.hud.toast(`${T.icon} ${lbl}`, hex(color), at.x, at.y);
  if (got.role === 'bad') {
    const from = g.view.toScreen(got.x, got.y + 0.9);
    g.hud.toast(L(`${by} TUZAĞA DÜŞTÜ!`, `${by} CURSED!`), hex(BAD_COLOR), from.x, from.y);
  }
}

// Every frame: countdown rings for active effects in the HUD.
export function hudEffects(g) {
  const mapEffect = (e, cls) => ({
    kind: e.kind,
    icon: TYPES[e.kind]?.icon ?? '★',
    frac: Math.max(0, e.t / e.total),
    cls: cls ?? (TYPES[e.kind]?.good ? 'good' : 'bad'),
  });
  const byTeam = [0, 1].map((team) => {
    const list = [];
    g.players.forEach((p) => {
      if (p.team === team) list.push(...Object.values(p.effects).map((e) => mapEffect(e)));
    });
    return list;
  });
  g.hud.setEffects(
    byTeam,
    Object.values(g.ball.effects).map((e) => mapEffect(e, 'neutral')),
  );
}

// Every frame: ball trail, dust for FAST (fire: entities/flame.js).
export function frameParticles(g) {
  const b = g.ball;
  const fast = Math.hypot(b.vx, b.vy) > CONFIG.ball.trailSpeed;
  if (g.freeze > 0 || g.halted) return;
  if (fast && b.hot <= 0) g.fx.trail(b.x, b.y, b.trailColor);
  g.players.forEach((p, idx) => {
    const puff = g.views[idx].puff;
    g.views[idx].puff = null;
    if (puff) g.fx.kick(p.x, -Math.sign(p.vx) * (puff === 'skid' ? -1 : 1), puff === 'skid' ? 1.6 : 0.8);
    if (p.effects.speed?.value > 1 && p.onGround && Math.abs(p.vx) > 4 && Math.random() < 0.3) g.fx.dust(p.x, 0.3);
    const auraCol = g.views[idx]?.goldTrail ? 0xffcf40 : g.views[idx]?.aura?.trailColor;
    if (auraCol && (Math.abs(p.vx) > 2.2 || !p.onGround) && Math.random() < 0.35) {
      g.fx.spawn(
        p.x + (Math.random() - 0.5) * 0.7,
        p.y + 0.15 + Math.random() * 0.3,
        (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 0.8,
        0.9 + Math.random() * 0.9,
        0,
        0.11,
        0.42,
        auraCol,
        -1.5,
      );
    }
  });
}
