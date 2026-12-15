import { CONFIG } from '../config/config.js';
import { BAD_COLOR } from '../entities/powerups.js';

const S = CONFIG.supers;
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

export const SUPER_IDS = ['giant', 'turbo', 'rocket', 'fireball', 'freezeRay', 'shrinkRay'];

// The super power of a blob (CONFIG.blobs entry) → { name, effects }.
export const superOf = (blob) => S[blob.super];

// Fill both power bars: a little every second, more for each touch / smash.
export function fillPower(g, dt) {
  for (const p of g.players) {
    let add = S.fillPerSecond * dt;
    for (const e of p.events) {
      if (e === 'bonk') add += S.fillTouch;
      if (e === 'smash') add += S.fillSmash;
      if (e === 'dig') add += S.fillDig;
    }
    p.power = Math.min(1, p.power + add);
  }
}

// Player i pressed the super key: if the bar is full, apply the character's
// effects and make a big show of it (flash, ring, shake, sound, title).
export function trySuper(g, i) {
  const p = g.players[i];
  if (p.power < 1 || p.frozen) return false;
  p.power = 0;
  const blob = g.blobs[i];
  const sp = S[g.superIds?.[i] ?? blob.super];
  const rival = g.players[1 - i];
  for (const [kind, target, value, time] of sp.effects) {
    const slot = { big: 'size', tiny: 'size', fast: 'speed', jump: 'jump', fire: 'fire', freeze: 'freeze' }[kind];
    const who = target === 'self' ? p : rival;
    who.addEffect(slot, kind, value, time);
    if (kind === 'freeze') who.vx = 0;
  }
  g.views[i].onEvent('land');
  g.fx.ring(p.x, p.height * 0.6);
  g.fx.sparks(p.x, p.height);
  g.fx.confetti(p.x, blob.color);
  g.view.shake(CONFIG.fx.smashShake * 1.5);
  g.sound('super');
  g.hud.flash(hex(blob.color));
  const at = g.view.toScreen(p.x, p.height + 1.6);
  g.hud.toast(`${sp.name}!`, hex(blob.color), at.x, at.y);
  const curse = sp.effects.find((e) => e[1] === 'rival');
  if (curse) {
    const r = g.view.toScreen(rival.x, rival.height + 1.2);
    setTimeout(() => g.hud.toast(curse[0] === 'freeze' ? '❄️ FROZEN!' : '🐜 TINY!', hex(BAD_COLOR), r.x, r.y), 250);
  }
  return true;
}
