import { CONFIG } from '../config/config.js';
import { clamp } from './physics.js';
import { BAD_COLOR } from '../entities/powerups.js';
import { aimShot, openSpot } from '../entities/player.js';
import { L, superName } from './i18n.js';
import { superCut } from '../ui/superCut.js';

// Super bar, full-bar signature supers (with their level 5 evolutions) and half-bar mini moves.
const S = CONFIG.supers;
const AIM = CONFIG.smash.aimX;
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

const SLOT_MAP = {
  big: 'size',
  tiny: 'size',
  fast: 'speed',
  slow: 'chill', // own slot: a curse never wipes the victim's own speed boost
  zeroG: 'grav',
};

export const superOf = (blob) => S[blob.super] ?? S.giant;

// Half-bar moves: cheaper and weaker than the super, no signature action.
export const MINIS = {
  dash: { icon: '💨', name: ['DEPAR', 'DASH'], effects: [['fast', 'self', 1.4, 1.8]] },
  hop: { icon: '🐸', name: ['YAY', 'SPRING'], effects: [['jump', 'self', 1.15, 3.5], ['focus', 'self', 1, 3.5]] },
  focus: { icon: '🎯', name: ['ODAK', 'FOCUS'], effects: [['focus', 'self', 1, 5]] },
  reach: { icon: '🙌', name: ['UZUN KOL', 'LONG ARMS'], effects: [['reach', 'self', 1.55, 4]] },
  chill: { icon: '🥶', name: ['ÜRPERTİ', 'CHILL'], effects: [['slow', 'rival', 0.7, 2]] },
};

// ---------------------------------------------------------------- bar

const FILL = {
  bonk: ['fillTouch'],
  smash: ['fillSmash', 'smashFill'],
  perfect: ['fillSmash', 'smashFill', 'perfectFill'],
  dig: ['fillDig', 'digFill'],
  clutch: ['fillDig', 'digFill'],
  tip: ['fillTip', 'tipFill'],
  set: ['fillDig', 'digFill'],
  block: ['fillBlock', 'blockFill'],
  combo: ['fillCombo'],
  ace: ['fillAce', 'aceFill'],
};

// Fill power bars for every active player (supports 2 in 1v1 and 4 in 2v2).
export function fillPower(g, dt) {
  for (const p of g.players) {
    let add = S.fillPerSecond * dt;
    for (const e of p.events) {
      const [base, ...mods] = FILL[e] ?? [];
      if (base) add += S[base] + mods.reduce((a, m) => a + p.mod(m), 0);
    }
    if (g.arenaEvents?.sugar) add *= 2.5;
    p.power = Math.min(1, p.power + add * (1 + p.mod('fill')));
  }
}

// ---------------------------------------------------------------- delayed actions

// Run fn after t seconds of play. Dropped (cancel is called) when the point ends first.
function later(g, t, fn, cancel) {
  (g.timers ??= []).push({ t, fn, cancel });
}

export function clearTimers(g) {
  const old = g.timers ?? [];
  g.timers = [];
  old.forEach((x) => x.cancel?.());
}

// Every step while the ball is in play: delayed actions and the evolved giant's stomps.
export function updateSupers(g, dt) {
  const due = [];
  g.timers = (g.timers ?? []).filter((x) => ((x.t -= dt) > 0 ? true : (due.push(x), false)));
  due.forEach((x) => x.fn());
  g.players.forEach((p, i) => {
    if (!p.evo || g.blobs[i].super !== 'giant' || !p.effects.size || !p.events.includes('land')) return;
    g.view.shake(CONFIG.fx.smashShake * 1.6);
    for (const r of rivalsOf(g, p)) {
      if (r.onGround) curse(g, r, 'slow', 0.65, 1.1, 0xf2d49b);
    }
  });
}

// ---------------------------------------------------------------- helpers

const rivalsOf = (g, p) => g.players.filter((o) => o.side !== p.side);

function curse(g, r, kind, value, time, color) {
  r.addEffect(SLOT_MAP[kind] ?? kind, kind, value, time);
  g.fx.sparks(r.x, r.y + 0.8, color);
}

function launchRival(g, r, side, vx, vy, color) {
  r.vx = side * vx;
  r.vy = Math.max(r.vy, vy);
  r.onGround = false;
  g.fx.sparks(r.x, r.y + 0.8, color);
}

// p strikes the ball by magic: always clears the net and lands inside the rival court.
function strike(g, p, past, speed, curve, hot = 1) {
  const b = g.ball;
  b.hold = 0;
  p.touch(b);
  aimShot(b, p.side, past, speed, { curve });
  b.hot = hot;
  b.shot = { by: p, perfect: false, pierce: false, knock: 0, slow: 0 };
}

// Pull the ball above p's head, over the net if it is on the other side.
function pull(g, p, color) {
  const b = g.ball;
  g.fx.beam(p.x, p.y + 1.2, b.x, b.y, color);
  g.fx.ring(b.x, b.y);
  b.hold = 0;
  p.touch(b);
  if (Math.sign(b.x) === p.side) {
    b.vx = clamp((p.x - p.side * 0.4 - b.x) * 3.2, -13, 13);
    b.vy = Math.max(7.5, (p.y + 3.2 - b.y) * 3.2);
  } else {
    aimShot(b, -p.side, Math.abs(p.x) - 0.3, 0, { clear: 0.9 });
  }
}

const ownSide = (g, p) => Math.sign(g.ball.x) === p.side;

// ---------------------------------------------------------------- signature actions

// c: { g, p, i, blob, rivals, T (duration factor), aim (-1 deep, 0, +1 short: held direction) }
const ACTIONS = {
  ironWall({ p }) {
    if (p.evo) p.effects.wall.value = 4;
  },

  turbo({ p, T }) {
    if (p.evo) p.addEffect('curve', 'curve', 1, 6 * T);
  },

  rocket({ p, T }) {
    if (p.evo) p.addEffect('fire', 'fire', 1.35, 6 * T);
  },

  shadowDash(c) {
    const { g, p, i, blob, rivals } = c;
    const blink = () => {
      const fromX = p.x;
      const toX = clamp(ownSide(g, p) ? g.ball.x + p.side * 0.45 : p.side * 2.2, p.minX, p.maxX);
      g.fx.beam(fromX, p.y + 0.9, toX, p.y + 0.9, blob.color);
      g.views[i].spawnTrail(fromX, p.y);
      p.x = p.prevX = toX;
      p.vx = 0;
    };
    blink();
    if (p.mod('twice')) later(g, 1.5, blink);
    if (p.mod('smoke')) rivals.forEach((r) => curse(g, r, 'slow', 0.65, 1.4, blob.color));
    if (p.evo) p.addEffect('shield', 'shield', 1, 8);
  },

  laserLock({ p, T }) {
    if (p.evo) p.addEffect('pierce', 'pierce', 1, 6 * T);
  },

  cannonCurve({ p, T }) {
    if (p.evo) p.addEffect('knock', 'knock', 9, 6 * T);
  },

  freezeRay({ g, p, rivals }) {
    rivals.forEach((r) => {
      r.vx = 0;
      if (p.evo) r.addEffect('slip', 'slip', 1, 5);
      if (p.mod('frostbite')) r.addEffect('chill', 'slow', 0.65, (r.effects.freeze?.t ?? 0) + 2);
      g.fx.sparks(r.x, r.y + 0.8, 0xbfefff);
    });
  },

  arcaneWarp({ g, p, aim }) {
    const b = g.ball;
    g.fx.ring(b.x, b.y);
    g.fx.sparks(b.x, b.y, 0xc084fc);
    if (ownSide(g, p)) {
      strike(g, p, AIM[(p.mod('aimSuper') ? aim : 0) + 1], 14, -12, 0.9);
      if (p.evo) b.warp = { side: -p.side };
    } else {
      p.touch(b);
      b.vx *= 0.4;
      b.vy = Math.min(b.vy, p.evo ? -10 : -6);
      b.hot = 0.9;
    }
  },

  zeroG({ g, p, T }) {
    if (p.evo) g.ball.heavy = { side: -p.side, mul: 1.7, t: 6.5 * T };
  },

  meteor({ p, T }) {
    if (!p.evo) return;
    p.addEffect('burn', 'burn', 1.1, 6.5 * T);
    p.addEffect('knock', 'knock', 7, 6.5 * T);
  },

  royalShield({ p }) {
    if (p.evo) p.effects.shield.strike = true;
  },

  bambooBounce({ p }) {
    if (p.evo) p.effects.shield.value = 2;
  },

  tidalWave({ g, p, rivals }) {
    g.fx.beam(p.x, 1.0, p.x - p.side * 7, 1.2, 0x38bdf8);
    for (const r of rivals) {
      launchRival(g, r, r.side, 9, 4.5, 0x38bdf8);
      if (p.mod('undertow')) r.addEffect('chill', 'slow', 0.65, 2.5);
      if (p.evo) r.addEffect('slip', 'slip', 1, 5);
    }
    if (ownSide(g, p)) strike(g, p, 3.2, 15, -5);
  },

  lassoPull({ g, p, rivals }) {
    pull(g, p, 0xffd54f);
    if (p.evo) rivals.forEach((r) => curse(g, r, 'slow', 0.5, 1.6, 0xffd54f));
  },

  lightningCut({ p, T }) {
    if (p.evo) p.addEffect('decoy', 'decoy', 1, 6 * T);
  },

  ufoBeam({ g, p, rivals }) {
    for (const r of rivals) {
      g.fx.beam(r.x, 7.8, r.x, r.y + 0.6, 0x84cc16);
      launchRival(g, r, r.side, 0, 7.5, 0x84cc16);
    }
    pull(g, p, 0x84cc16);
    if (p.evo) later(g, 2, () => pull(g, p, 0x84cc16));
  },

  ghostBall({ g, p, rivals, T }) {
    const b = g.ball;
    g.fx.ring(b.x, b.y);
    g.fx.sparks(b.x, b.y, 0x38bdf8);
    if (p.mod('scare')) rivals.forEach((r) => curse(g, r, 'slow', 0.65, 1.6, 0x38bdf8));
    if (ownSide(g, p)) {
      if (p.evo) {
        // Straight through the net: no need to fly over it.
        b.hold = 0;
        p.touch(b);
        b.phase = true;
        b.vx = -p.side * 17;
        b.vy = clamp((2.2 - b.y) * 2 + 2.5, -2, 6);
        b.hot = 0.85;
      } else strike(g, p, 4.4, 16, -6, 0.85);
    }
    b.ghostTime = 2.6 * T;
    b.ghostSide = -p.side;
  },

  quakeRoar({ g, p, rivals }) {
    const quake = (power) => {
      g.view.shake(CONFIG.fx.smashShake * 2.4 * power);
      for (const r of rivals) {
        launchRival(g, r, r.side, 4 * power, 7.5 * power, 0x22c55e);
        g.fx.ring(r.x, 0.25);
      }
    };
    quake(1);
    if (ownSide(g, p)) strike(g, p, 4.4, 15, -4);
    if (p.evo) later(g, 1.4, () => quake(0.75));
  },

  // The bolt announces itself first: the rival gets a moment to run under the ball.
  thunderStrike({ g, p, rivals, aim }) {
    const b = g.ball;
    const mark = () => g.fx.beam(b.x, 9.2, b.x, b.y, 0x38bdf8);
    mark();
    later(g, 0.2, mark);
    later(g, 0.4, mark);
    later(g, 0.6, () => {
      g.fx.beam(b.x + 0.12, 9.2, b.x - 0.12, b.y, 0xfef08a);
      g.fx.sparks(b.x, b.y, 0xfef08a);
      g.fx.ring(b.x, b.y);
      g.view.shake(CONFIG.fx.smashShake * 2.1);
      g.sound('smash');
      strike(g, p, p.evo && aim ? AIM[aim + 1] : openSpot(rivals), 18, -10, 1.2);
    }, () => { p.power = Math.max(p.power, 0.6); }); // the point ended first: most of the bar back
  },

  honeyTrap({ g, p, rivals }) {
    for (const r of rivals) {
      r.vx = 0;
      g.fx.ring(r.x, 0.2);
      for (let k = 0; k < 3; k++) g.fx.sparks(r.x, r.y + 0.3 + k * 0.5, 0xffb300);
    }
    g.sound('honey');
    if (p.evo) later(g, 1.2, () => { pull(g, p, 0xffb300); g.sound('buzz'); });
  },

  iceSlide({ g, p, rivals }) {
    for (const r of rivals) {
      g.fx.ring(r.x, 0.15);
      for (let k = -2; k <= 2; k++) g.fx.sparks(r.x + k * 0.7, 0.3, 0xbfeaff);
    }
    g.sound('freeze');
    if (ownSide(g, p)) strike(g, p, openSpot(rivals), 17, -5, 1);
    if (p.evo) {
      later(g, 1, () => {
        for (const r of rivals) {
          r.addEffect('freeze', 'freeze', 1, 0.8);
          g.fx.sparks(r.x, r.y + 1, 0xffffff);
        }
        g.sound('freeze');
      });
    }
  },

  // Half of each rival's energy flies over to the fox (it keeps at most 60%, so no endless chain).
  foxTheft({ g, p, rivals, T }) {
    let loot = 0;
    for (const r of rivals) {
      const part = r.power * 0.5;
      r.power -= part;
      loot += part;
      g.fx.beam(r.x, r.y + 0.9, p.x, p.y + 0.9, 0xffb347);
      g.fx.sparks(r.x, r.y + 0.9, 0xffe08a);
    }
    p.power = Math.min(0.6, p.power + loot);
    g.fx.ring(p.x, p.y + 0.8);
    g.sound('powerup');
    if (ownSide(g, p)) strike(g, p, openSpot(rivals), 15, -5, 0.9);
    if (p.evo) p.addEffect('decoy', 'decoy', 1, 6 * T);
  },

  creamBomb({ g, p, rivals }) {
    for (const r of rivals) {
      g.fx.sparks(r.x, r.y + 0.8, 0xffffff);
      g.fx.confetti(r.x, 0xff9ec4);
      if (p.evo) r.addEffect('slip', 'slip', 1, 5);
    }
    g.sound('cream');
    if (ownSide(g, p)) strike(g, p, openSpot(rivals), 16, -7, 1);
  },
};

// ---------------------------------------------------------------- triggers

function applyEffects(g, p, list, T = 1) {
  const rivals = rivalsOf(g, p);
  for (const [kind, target, value, time] of list ?? []) {
    for (const who of target === 'self' ? [p] : rivals) who.addEffect(SLOT_MAP[kind] ?? kind, kind, value, time * T);
  }
}

// Player i pressed Super. Full bar: signature super. Half bar: mini move.
// aim: held direction, like for a smash. Returns 'super' | 'mini' | false.
export function trySuper(g, i, aim = 0) {
  const p = g.players[i];
  if (p.frozen || p.power < S.miniCost) return false;
  if (p.power < 1) return tryMini(g, i);
  p.power = 0;
  const blob = g.blobs[i];
  const sp = superOf(blob);
  const T = 1 + p.mod('superTime');
  const rivals = rivalsOf(g, p);

  applyEffects(g, p, sp.effects, T);
  ACTIONS[blob.super]?.({ g, p, i, blob, rivals, T, aim });

  g.views[i].onEvent('land');
  g.fx.ring(p.x, p.height * 0.6);
  g.fx.sparks(p.x, p.height, blob.color);
  g.fx.confetti(p.x, blob.color);
  if (p.evo) g.fx.beam(p.x, 0.2, p.x, 8, blob.color);
  g.view.shake(CONFIG.fx.smashShake * 1.5);
  g.view.zoomPunch?.(p.evo ? 1.3 : 1.15);
  g.sound('super');
  g.hud.flash(hex(blob.color));
  if (g.mode !== 'demo') {
    g.freeze = Math.max(g.freeze, 0.34); // nobody misses the ball behind the splash
    superCut({ blob, icon: sp.icon, name: superName(blob.super, sp.name), portrait: g.menu.portraits[blob.id], right: p.side > 0 });
  }
  const at = g.view.toScreen(p.x, p.height + 1.6);
  g.hud.toast(`${sp.icon} ${superName(blob.super, sp.name)}${p.evo ? ' ★' : ''}!`, hex(blob.color), at.x, at.y);

  const curseFx = (sp.effects ?? []).find((e) => e[1] === 'rival');
  if (curseFx && rivals[0]) {
    const r = g.view.toScreen(rivals[0].x, rivals[0].height + 1.2);
    const msg = curseFx[0] === 'freeze'
      ? (rivals[0] === g.players[0] || g.mode === '2p' ? L('❄️ TUŞLARA BAS, BUZU KIR!', '❄️ MASH KEYS TO BREAK FREE!') : L('❄️ DONDU!', '❄️ FROZEN!'))
      : curseFx[0] === 'slip' ? L('🧊 AYAĞI KAYIYOR!', '🧊 SLIPPING!')
        : curseFx[0] === 'tiny' ? L('🧁 MİNİCİK KALDI!', '🧁 SO TINY!')
        : L('🐌 YAVAŞLADI!', '🐌 SLOWED!');
    setTimeout(() => g.hud.toast(msg, hex(BAD_COLOR), r.x, r.y), 220);
  }
  return 'super';
}

function tryMini(g, i) {
  const p = g.players[i];
  const m = MINIS[p.mini] ?? MINIS.focus;
  p.power -= S.miniCost;
  applyEffects(g, p, m.effects);
  const color = hex(g.blobs[i].color);
  g.fx.ring(p.x, p.y + p.height * 0.6);
  g.fx.sparks(p.x, p.y + p.height, g.blobs[i].color);
  g.sound('mini');
  const at = g.view.toScreen(p.x, p.y + p.height + 0.9);
  g.hud.toast(`${m.icon} ${L(...m.name)}`, color, at.x, at.y);
  return 'mini';
}
