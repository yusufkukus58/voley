import { CONFIG } from '../config/config.js';
import { clamp, launchAngle, arcThrough } from '../core/physics.js';

const P = CONFIG.player;
const S = CONFIG.smash;
const PU = CONFIG.powerups;

// Player physics. side = -1 (left) or +1 (right).
// x/y is the feet position; the collision shape is a vertical capsule.
// Things that happened this step are pushed to `events` for visuals/effects:
// 'jump' | 'land' | 'smash' (hit) | 'whiff' (missed swing) | 'bonk' (ball off the body).
export class Player {
  constructor(side) {
    this.side = side;
    this.events = [];
    this.base = { speed: 1, jump: 1, power: 1 }; // from the character's stats
    this.effects = {};  // active power-ups: slot → { kind, value, t (seconds left) }
    this.power = 0;     // super bar, 0..1
    this.reset();
  }

  // Character stats (1..5, 3 = normal) → multipliers.
  // bonus: extra points on every stat (character upgrades).
  setStats(stats, bonus = 0) {
    for (const k of ['speed', 'jump', 'power']) this.base[k] = 1 + (stats[k] + bonus - 3) * CONFIG.statStep[k];
  }

  // Power-up effect. slot: 'size' | 'speed' | 'jump' | 'fire' | 'freeze'; a new one replaces the old.
  addEffect(slot, kind, value, time) {
    this.effects[slot] = { kind, value, t: time, total: time };
  }

  clearEffects() {
    this.effects = {};
    this.power = 0;
  }

  mul(slot) { return this.effects[slot]?.value ?? 1; }
  get frozen() { return !!this.effects.freeze; }
  get size() { return this.mul('size'); }
  get radius() { return P.radius * this.size; }
  get height() { return P.height * this.size; }
  // Own half of the court, kept clear of the net and wall by the current radius.
  get minX() { return this.side < 0 ? -CONFIG.court.halfWidth + this.radius : CONFIG.court.netThickness / 2 + this.radius; }
  get maxX() { return this.side < 0 ? -CONFIG.court.netThickness / 2 - this.radius : CONFIG.court.halfWidth - this.radius; }
  get smashSpeed() { return S.speed * this.base.power * (this.effects.fire ? PU.fireMul : 1); }

  reset() {
    this.x = this.prevX = this.side * P.startX;
    this.y = this.prevY = 0;
    this.vx = this.vy = 0;
    this.onGround = true;
    this.smashCooldown = 0;
    this.smashBuffer = 0;   // > 0 while a smash press is waiting for the ball
    this.aim = 0;
  }

  // Capsule segment used for ball collisions.
  get capsuleBottom() { return this.y + this.radius; }
  get capsuleTop() { return this.y + this.height - this.radius; }

  step(dt, input) {
    this.smashCooldown -= dt;
    this.prevX = this.x;
    this.prevY = this.y;
    for (const [slot, e] of Object.entries(this.effects)) {
      if ((e.t -= dt) <= 0) delete this.effects[slot];
    }
    if (this.frozen) input = {};

    // Horizontal: accelerate toward target speed.
    const speed = P.moveSpeed * this.base.speed * this.mul('speed');
    const target = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * speed;
    const accel = (this.onGround ? P.groundAccel : P.airAccel) * dt;
    this.vx += clamp(target - this.vx, -accel, accel);

    if (input.jump && this.onGround) {
      this.vy = P.jumpVelocity * this.base.jump * this.mul('jump');
      this.onGround = false;
      this.events.push('jump');
    }

    this.vy += CONFIG.physics.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.y <= 0) {
      if (!this.onGround) this.events.push('land');
      this.y = 0;
      this.vy = 0;
      this.onGround = true;
    }

    // Stay on own half.
    const cx = clamp(this.x, this.minX, this.maxX);
    if (cx !== this.x) { this.x = cx; this.vx = 0; }
  }

  // Smash button pressed. aim: -1 deep, 0 middle, +1 short (direction held).
  // The press is buffered so pressing slightly early still hits.
  queueSmash(aim) {
    if (this.smashCooldown > 0 || this.frozen) return;
    this.smashBuffer = S.buffer;
    this.aim = aim;
  }

  // Every step after moving: fire the buffered smash once the ball is in reach,
  // or count it as a miss when the buffer runs out.
  updateSmash(dt, ball) {
    if (this.smashBuffer <= 0) return;
    this.smashBuffer -= dt;
    if (this.smash(ball, this.aim)) {
      this.smashBuffer = 0;
    } else if (this.smashBuffer <= 0) {
      this.events.push('whiff');
      this.smashCooldown = S.cooldown;
    }
  }

  // Smash: if the ball is within reach of the head, send it into the opponent
  // court. A fast spike when its path clears the net (high, near the net),
  // otherwise an arc over the net that lands on the aimed spot. Returns true on contact.
  smash(ball, aim = 0) {
    if (Math.hypot(ball.x - this.x, ball.y - this.capsuleTop) > S.reach * this.size) return false;
    this.smashCooldown = S.cooldown;
    this.events.push('smash');
    ball.hot = S.hotTime * (this.effects.fire ? 2 : 1);
    ball.lastTouch = this;
    ball.ignore = this;
    ball.ignoreTime = S.ignoreTime;

    const dir = -this.side;            // toward the net
    const dist = -dir * ball.x;        // ball-to-net distance (>0 on own side)
    const g = -CONFIG.physics.gravity * CONFIG.ball.gravityScale;
    const r = CONFIG.ball.radius;
    // Where the ball's edge reaches the net, and how high its center must be there.
    const toNet = Math.max(0.1, dist - r - CONFIG.court.netThickness / 2);
    const netTop = CONFIG.court.netHeight + r - ball.y; // relative to ball

    const landX = dist + S.aimX[aim + 1];
    const speed = this.smashSpeed;
    let v = null;
    const spike = launchAngle(speed, landX, r - ball.y, g);
    if (spike !== null) v = { vx: speed * Math.cos(spike), vy: speed * Math.sin(spike) };
    // Not a clean spike: arc over the net, raising the clearance until it passes.
    for (let k = 1; k <= 3 && !(v && clearsNet(ball.y, dist, v, g, S.spikeClear)); k++) {
      v = arcThrough(toNet, netTop + S.netClear * k, landX, r - ball.y, g);
    }
    v ??= { vx: speed * Math.cos(S.fallbackAngle), vy: speed * Math.sin(S.fallbackAngle) };
    ball.vx = dir * v.vx;
    ball.vy = v.vy;
    return true;
  }
}

// Does a ball launched at (vx, vy) from height y0, dist meters before the net,
// pass over the whole net box with `margin` to spare? Samples the crossing.
function clearsNet(y0, dist, v, g, margin) {
  if (dist <= 0) return true; // already over or past the net
  const r = CONFIG.ball.radius;
  const t = CONFIG.court.netThickness / 2;
  const H = CONFIG.court.netHeight;
  for (let d = Math.max(0, dist - r - t); d <= dist + r + t; d += 0.04) {
    const y = y0 + d * (v.vy / v.vx) - (g * d * d) / (2 * v.vx * v.vx);
    const gapX = Math.max(0, Math.abs(dist - d) - t);
    const gapY = Math.max(0, y - H);
    if (Math.hypot(gapX, gapY) < r + margin) return false;
  }
  return true;
}
