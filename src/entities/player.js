import { CONFIG } from '../config/config.js';
import { clamp, launchAngle, arcThrough } from '../core/physics.js';

const P = CONFIG.player;
const S = CONFIG.smash;
const D = CONFIG.dig;
const SM = CONFIG.smart;
const BK = CONFIG.block;
const PU = CONFIG.powerups;
const BAD_KINDS = new Set(['tiny', 'slow', 'freeze', 'slip']);

// Player physics. side = -1 (left) or +1 (right).
// x/y is the feet position; the collision shape is a vertical capsule.
// Things that happened this step are pushed to `events` for visuals/effects:
// 'jump' | 'airJump' | 'land' | 'smash' / 'perfect' (hit) | 'whiff' (missed swing) | 'bonk' (ball off
// the body) | 'dig' / 'clutch' | 'tip' (plase) | 'set' (parmak pas) | 'block' | 'combo' (3 touches)
// | 'electric' / 'crush' (smash that breaks through).
export class Player {
  constructor(side, spawnX = side * P.startX) {
    this.side = side;
    this.team = side < 0 ? 0 : 1;
    this.spawnX = spawnX;
    this.events = [];
    this.base = { speed: 1, jump: 1, power: 1 }; // from the character's stats
    this.effects = {};  // active power-ups: slot → { kind, value, t (seconds left) }
    this.power = 0;     // super bar, 0..1
    this.mods = {};     // passives, talents, trainings, Tower cards (see config/powers.js)
    this.evo = false;   // level 5: the super is evolved
    this.mini = 'focus'; // half-bar move
    this.smashes = 0;   // counts up to the next electrified smash
    this.crush = 0;     // perfect smashes fill this; at 1 the smash breaks through (see smash)
    this.guards = 0;    // balls this player still saves off the sand this match
    this.reset();
  }

  // Character stats (1..5, 3 = normal) → multipliers.
  // bonus: extra points on every stat (character upgrades). Call after setKit.
  setStats(stats, bonus = 0) {
    for (const k of ['speed', 'jump', 'power']) this.base[k] = 1 + (stats[k] + bonus - 3) * CONFIG.statStep[k] + this.mod(k);
  }

  setKit(kit) {
    this.mods = kit.mods;
    this.evo = kit.evo;
    this.mini = kit.mini;
  }

  mod(k) { return this.mods[k] ?? 0; }

  // Fresh match: effects gone, head start and saves back.
  startMatch() {
    this.clearEffects();
    this.power = Math.min(1, this.mod('startFill'));
    this.guards = this.mod('guard');
    this.smashes = 0;
    this.crush = 0;
  }

  // Power-up effect. slot: 'size' | 'speed' | 'jump' | 'fire' | 'freeze'...; a new one replaces the old.
  // Curses run out sooner for players with resistance.
  addEffect(slot, kind, value, time) {
    const t = BAD_KINDS.has(kind) ? time * (1 - Math.min(0.75, this.mod('resist'))) : time;
    this.effects[slot] = { kind, value, t, total: t };
  }

  // Wriggle out of the ice: every key press while frozen takes a bite off the timer.
  breakFree(seconds) {
    const f = this.effects.freeze;
    if (f) f.t -= seconds;
  }

  clearEffects() {
    this.effects = {};
    this.power = 0;
  }

  mul(slot) { return this.effects[slot]?.value ?? 1; }
  get frozen() { return !!this.effects.freeze; }
  get size() { return this.mul('size') * (1 + this.mod('size')); }
  get radius() { return P.radius * this.size; }
  get height() { return P.height * this.size; }
  // Own half of the court, kept clear of the net and wall by the current radius.
  get minX() { return this.side < 0 ? -CONFIG.court.halfWidth + this.radius : CONFIG.court.netThickness / 2 + this.radius; }
  get maxX() { return this.side < 0 ? -CONFIG.court.netThickness / 2 - this.radius : CONFIG.court.halfWidth - this.radius; }
  get smashSpeed() {
    const fireMul = this.effects.fire ? Math.max(PU.fireMul, this.effects.fire.value || PU.fireMul) : 1;
    const laserMul = this.effects.laser ? this.effects.laser.value : 1;
    const curveMul = this.effects.curve ? this.effects.curve.value : 1;
    return S.speed * this.base.power * fireMul * laserMul * curveMul;
  }

  reset() {
    this.x = this.prevX = this.spawnX;
    this.y = this.prevY = 0;
    this.vx = this.vy = 0;
    this.onGround = true;
    this.smashCooldown = 0;
    this.smashBuffer = 0;   // > 0 while a smash press is waiting for the ball
    this.digCooldown = 0;
    this.digBuffer = 0;
    this.digDir = 0;
    this.smashMul = 1;
    this.bonkCd = 0;
    this.aim = 0;
    this.jumpHeld = false;
    this.smartHeld = false;
    this.tapSpike = false;
    this.easySmash = false;
    this.airJumps = this.mod('doubleJump');
  }

  // Capsule segment used for ball collisions.
  get capsuleBottom() { return this.y + this.radius; }
  get capsuleTop() { return this.y + this.height - this.radius; }

  step(dt, input, env = {}) {
    this.smashCooldown -= dt;
    this.digCooldown = Math.max(0, this.digCooldown - dt);
    this.bonkCd = Math.max(0, this.bonkCd - dt);
    this.prevX = this.x;
    this.prevY = this.y;
    for (const [slot, e] of Object.entries(this.effects)) {
      if ((e.t -= dt) <= 0) delete this.effects[slot];
    }
    if (this.frozen) input = {};
    const hold = !!(input.jump || input.jumpHold);

    // Horizontal: accelerate toward target speed (Ice Rink event reduces ground traction!).
    const speed = P.moveSpeed * this.base.speed * this.mul('speed') * this.mul('chill');
    const target = input.assistVx == null
      ? ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * speed
      : clamp(input.assistVx, -speed, speed);
    const groundA = env.slippery || this.effects.slip ? P.groundAccel * 0.16 : P.groundAccel;
    const accel = (this.onGround ? groundA : P.airAccel) * dt;
    this.vx += clamp(target - this.vx, -accel, accel);

    if (input.jump && this.onGround) {
      this.vy = P.jumpVelocity * this.base.jump * this.mul('jump');
      this.onGround = false;
      this.events.push('jump');
    } else if (input.jump && !this.jumpHeld && !this.onGround && this.airJumps > 0) {
      this.airJumps--;
      this.vy = P.jumpVelocity * this.base.jump * 0.85;
      this.events.push('airJump');
    }
    this.jumpHeld = !!input.jump;

    // Better jumpers go higher in the same air time, so a strong jump never strands them up there.
    const spring = Math.max(1, this.base.jump * this.mul('jump'));
    let gravMul = spring * (this.effects.grav ? this.effects.grav.value : 1) * (env.gravMul ?? 1);
    if (this.vy < 0) gravMul *= hold ? 1 - this.mod('glide') : 1 + this.mod('fastFall');
    this.vy += CONFIG.physics.gravity * gravMul * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.y <= 0) {
      if (!this.onGround) this.events.push('land');
      this.y = 0;
      this.vy = 0;
      this.onGround = true;
      this.tapSpike = false;
      this.airJumps = this.mod('doubleJump');
    }

    // Stay on own half.
    const cx = clamp(this.x, this.minX, this.maxX);
    if (cx !== this.x) { this.x = cx; this.vx = 0; }
  }

  // ---- The one-button controls ----
  // What the big button does right now: 'jump', 'dig' (the ball is too low to spike) or 'smash'.
  smartMove(ball) {
    if (!this.onGround) {
      const far = Math.hypot(ball.x - this.x, ball.y - this.capsuleTop) > S.reach * 1.25;
      return this.airJumps > 0 && far ? 'jump' : 'smash';
    }
    if (ball.hold > 0) return 'jump';
    if (ball.loose && ball.x * this.side > 0) return 'dig';
    const g = CONFIG.physics.gravity * ball.gravityScale * (ball.envGrav ?? 1) + (ball.curve ?? 0);
    const reach = D.reach * this.size * (1 + this.mod('digReach')) * this.mul('reach') * 0.92;
    // High enough to spike by the time a jump gets there?
    const later = ball.y + ball.vy * SM.jumpTime + (g * SM.jumpTime ** 2) / 2;
    if (later > SM.spikeY) return 'jump';
    for (let t = 0; t <= SM.digTime; t += 0.04) {
      const bx = ball.x + ball.vx * t;
      const by = ball.y + ball.vy * t + (g * t * t) / 2;
      if (bx * this.side < 0 || by < 0) continue;
      const gap = Math.max(0, Math.abs(bx - this.x) - D.diveSpeed * 0.7 * t);
      if (Math.hypot(gap, by - (this.y + this.height * 0.55)) < reach) return 'dig';
    }
    return 'jump';
  }

  // Big button pressed: turn it into the right plain input.
  pressSmart(input, ball, tapAssist = false) {
    const move = this.smartMove(ball);
    if (move === 'dig') input.smartDig = true;
    else input[move] = true;
    this.smartHeld = move === 'jump';
    this.tapSpike = this.smartHeld && tapAssist && !!input.touchAction && !this.frozen;
  }

  // Kept down through the jump it spikes by itself once the ball is in reach. That is the easy
  // way and never PERFECT; a well timed second press is. Jump pressed again in the air = tip.
  holdSmart(input, ball, aim) {
    const d = Math.hypot(ball.x - this.x, ball.y - this.capsuleTop);
    if (input.jumpTap && !this.onGround && d < S.reach * this.size * 1.15) {
      input.dig = true;
      this.jumpHeld = true; // not a double jump
    }
    // A tap arms only this jump. Explicit shots always override the assist.
    if (input.dig || input.smash || this.frozen) {
      this.tapSpike = this.smartHeld = false;
      return;
    }
    if (!input.actionHold && !this.tapSpike) this.smartHeld = false;
    if (!this.smartHeld || this.onGround || this.vy > SM.autoVy || this.smashCooldown > 0 || ball.ignore === this) return;
    if (d > S.reach * this.size * 0.9) return;
    this.queueSmash(aim);
    this.easySmash = true;
    this.tapSpike = false;
    this.smartHeld = false;
  }

  // Dig that runs to the ball and waits for it, so pressing a bit early is fine.
  queueSmartDig(ball, dir) {
    if (this.digCooldown > 0 || this.frozen) return;
    const dx = ball.x + ball.vx * 0.15 - this.x;
    this.queueDig(Math.abs(dx) > 0.7 ? Math.sign(dx) : 0);
    this.digDir = dir;
    this.digBuffer = SM.digTime + 0.08;
  }

  // Smash button pressed. aim: -1 deep, 0 middle, +1 short (direction held).
  // The press is buffered so pressing slightly early still hits.
  queueSmash(aim, speedMul = 1) {
    if (this.smashCooldown > 0 || this.frozen) return;
    this.smashBuffer = S.buffer;
    this.easySmash = false;
    this.aim = aim;
    this.smashMul = speedMul;
  }

  // Every step after moving: fire the buffered smash once the ball is in reach,
  // or count it as a miss when the buffer runs out.
  updateSmash(dt, ball, rivals = []) {
    if (this.smashBuffer <= 0) return;
    this.smashBuffer -= dt;
    if (this.smash(ball, this.aim, this.smashMul, rivals)) {
      this.smashBuffer = 0;
    } else if (this.smashBuffer <= 0) {
      this.events.push('whiff');
      this.smashCooldown = S.cooldown;
    }
  }

  // A buffered hit may wait for the leading edge to cross the net, never steal
  // a ball entirely on the other side or hit a just-released pass twice.
  canPlay(ball) {
    return ball.hold <= 0 && ball.x * this.side >= -ball.radius &&
      !(ball.ignore === this && ball.ignoreTime > 0);
  }

  // Every touch goes through here: a rival's smash takes its toll, and the touches
  // of this side are counted for the pass - set - spike combo.
  touch(ball) {
    const shot = ball.shot;
    if (shot && shot.by.side !== this.side) {
      const push = shot.by.mod('knock') + shot.knock;
      const slow = shot.by.mod('slowHit') + shot.slow;
      if (push) this.vx = this.side * push;
      if (slow) this.addEffect('chill', 'slow', 0.65, slow);
    }
    if (ball.lastTouch?.side !== this.side) ball.chain = 0;
    ball.shot = null;
    ball.loose = false;
    ball.hot = 0;
    ball.curve = 0;
    ball.warp = null;
    ball.lastTouch = this;
  }

  // Manşet button. On the ground: forearm bump / dive save. In the air: soft touches, see airTouch.
  // dir: -1 left, 0 still, +1 right.
  // setPass: true when a 2v2 ally bot is lifting a high soft set to the front spiker.
  queueDig(dir = 0, setPass = false) {
    if (this.digCooldown > 0 || this.frozen) return;
    this.digBuffer = D.buffer;
    this.digDir = dir;
    this.digSet = setPass;
    this.digAir = !this.onGround;
    if (this.onGround && dir !== 0) {
      this.vx = dir * D.diveSpeed * (1 + this.mod('diveSpeed'));
      this.events.push('dive');
    }
  }

  updateDig(dt, ball) {
    if (this.digBuffer <= 0) return;
    this.digBuffer -= dt;
    if (this.digAir ? this.airTouch(ball) : this.dig(ball)) {
      this.digBuffer = 0;
    } else if (this.digBuffer <= 0) {
      this.digCooldown = D.cooldown * 0.65;
      this.events.push('digWhiff');
    }
  }

  // In the air: PLASE (tip) drops the ball softly right behind the net, over the block.
  // Holding away from the net plays a PARMAK PAS (overhead set) to yourself instead.
  airTouch(ball) {
    if (!this.canPlay(ball)) return false;
    if (Math.hypot(ball.x - this.x, ball.y - this.capsuleTop) > S.reach * this.size * (1 + this.mod('smashReach'))) return false;
    this.digCooldown = D.cooldown;
    this.touch(ball);
    ball.ignore = this;
    ball.ignoreTime = D.ignoreTime;
    ball.impact?.(Math.PI / 2, 0.5);
    const isSet = this.digDir === this.side;
    this.events.push(isSet ? 'set' : 'tip');
    if (isSet) {
      ball.chain++;
      ball.vx = clamp(this.side * 1.9 - ball.x, -3.2, 3.2);
      ball.vy = D.setVy;
    } else {
      aimShot(ball, this.side, D.tipPast, 0, { clear: D.tipClear });
    }
    return true;
  }

  // Bump pass: lifts the ball cleanly up in an arc (or lobs over the net if moving toward it).
  // Digging a falling ball inches above the sand (< 1.1m) triggers a cinematic 🔥 CLUTCH SAVE!
  dig(ball) {
    if (!this.canPlay(ball)) return false;
    const reach = D.reach * this.size * (1 + this.mod('digReach')) * this.mul('reach');
    if (Math.hypot(ball.x - this.x, ball.y - (this.y + this.height * 0.55)) > reach) return false;
    this.digCooldown = D.cooldown;
    const isClutch = ball.y < 1.12 && ball.vy < -2.2 && !this.digSet;
    this.events.push(isClutch ? 'clutch' : 'dig');
    if (isClutch) this.power = Math.min(1, this.power + 0.22);
    ball.impact?.(Math.PI / 2, 0.85);
    this.touch(ball);
    ball.chain++;
    ball.ignore = this;
    ball.ignoreTime = D.ignoreTime;
    const dir = -this.side;
    if (this.digSet) {
      // 2v2 Setter Pass: aim a juicy high set right into the front-net spiking zone!
      const targetX = this.side * 2.1;
      const flight = 1.15;
      ball.vx = clamp((targetX - ball.x) / flight, -7.5, 7.5);
      ball.vy = D.passVy * 1.06;
      return true;
    }
    const nearNet = Math.abs(this.x) < 2.2;
    if (this.digDir === dir && this.mod('fireDig')) {
      aimShot(ball, this.side, 4.6, S.speed, { curve: -9 });
      ball.hot = 1;
      ball.shot = { by: this, perfect: false, pierce: false, knock: 0, slow: 0 };
    } else if (this.digDir === dir) {
      ball.vx = dir * D.lobVx;
      ball.vy = D.passVy;
    } else {
      ball.vx = dir * (nearNet ? 1.4 : D.passVx);
      ball.vy = D.passVy;
    }
    return true;
  }

  // BLOK: in the air at the net while the rival's attack comes over: the ball goes straight back down.
  // Needs no button, only a well timed jump. Called by the ball before body contact.
  tryBlock(ball) {
    if (this.onGround || this.frozen || Math.abs(this.x) > BK.zone || ball.y < BK.minY) return false;
    if (!ball.lastTouch || ball.lastTouch.side === this.side || ball.shot?.pierce) return false;
    if (ball.vx * this.side < BK.minSpeed) return false;
    const reach = BK.reach * this.size * (1 + this.mod('blockReach'));
    if (Math.hypot(ball.x - this.x, ball.y - this.capsuleTop) > reach) return false;
    this.touch(ball);
    aimShot(ball, this.side, BK.past, BK.speed, { curve: BK.curve });
    ball.hot = 0.6;
    ball.ignore = this;
    ball.ignoreTime = S.ignoreTime;
    ball.impact?.(0, 0.9);
    this.events.push('block');
    return true;
  }

  // Smash: sends the ball into the opponent court. In the air, with the ball above the net and
  // close to the sweet spot over the head, it is a ⚡ PERFECT SMASH with extra topspin.
  // Third touch after a pass and a set: combo bonus.
  smash(ball, aim = 0, speedMul = 1, rivals = []) {
    if (!this.canPlay(ball)) return false;
    const d = Math.hypot(ball.x - this.x, ball.y - this.capsuleTop);
    if (d > S.reach * this.size * (1 + this.mod('smashReach'))) return false;
    this.smashCooldown = S.cooldown;
    const focus = !!this.effects.focus;
    delete this.effects.focus;
    const isPerfect = focus || (!this.easySmash && !this.onGround && d <= S.sweet * this.size
      && ball.y >= CONFIG.court.netHeight - 0.12 && Math.abs(ball.x) < 5.0);
    const isServe = !ball.lastTouch;
    const isCombo = ball.lastTouch?.side === this.side && ball.chain >= 2;
    const nth = this.mod('nth');
    const isElectric = nth > 0 && ++this.smashes % nth === 0;
    this.events.push(isPerfect ? 'perfect' : 'smash');
    if (isCombo) this.events.push('combo');
    if (isElectric) this.events.push('electric');
    // Out-muscling: perfect smashes wear the rival down, quicker the stronger you are than them.
    let isCrush = false;
    if (isPerfect && rivals.length) {
      const rivalPower = rivals.reduce((a, o) => a + o.base.power, 0) / rivals.length;
      this.crush += Math.max(S.crushMin, S.crushBase + (this.base.power - rivalPower) * S.crushPerPower);
      if (this.crush >= 1) { this.crush = 0; isCrush = true; this.events.push('crush'); }
    }
    if (!this.onGround && this.vy < S.airLift) this.vy = S.airLift;

    const force = (this.smashSpeed / S.speed) * speedMul * (isPerfect ? 1.16 : 1) * (isCombo ? 1.12 : 1);
    // Topspin: the stronger the smash, the faster it dives. The aim below accounts for it.
    const spin = Math.max(0, force - 1) * S.spinPerForce + (isPerfect ? S.perfectSpin : 0)
      + (this.effects.curve ? S.superSpin : 0) + (isElectric ? S.electricSpin : 0)
      + this.mod('curve') + (isServe ? this.mod('serve') : 0);

    // Cyber Laser Lock auto-targets the farthest open spot from rivals!
    let past = S.aimX[aim + 1];
    if (this.effects.laser && rivals.length) past = openSpot(rivals);

    this.touch(ball);
    // A deep directional shot can clear a jumping blocker. The higher arc
    // also gives a defender in the back court more time to recover.
    const lob = aim === -1 && !this.onGround && Math.abs(ball.x) > 1.1 &&
      rivals.some((r) => Math.abs(r.x) < BK.zone && !r.onGround && r.vy > -7);
    if (lob) {
      aimShot(ball, this.side, past, 0, { clear: 2.65 });
      this.events.push('lob');
    }
    else aimShot(ball, this.side, past, S.speed * force, { curve: -Math.min(S.maxSpin, spin) });
    ball.hot = S.hotTime * (this.effects.fire || isElectric ? 2 : isPerfect ? 1.4 : 1);
    ball.shot = {
      by: this,
      perfect: isPerfect,
      heavy: !!(this.effects.fire || this.effects.curve || isElectric || isCrush),
      pierce: !!this.mod('pierce') || !!this.effects.pierce,
      knock: this.effects.knock?.value ?? 0,
      slow: this.effects.burn?.value ?? 0,
    };
    ball.ignore = this;
    ball.ignoreTime = S.ignoreTime;
    if (this.effects.decoy) ball.split?.();
    ball.impact?.(Math.atan2(ball.vy, ball.vx), isPerfect ? 1 : 0.8);
    return true;
  }
}

// Distance past the net that is farthest from the rivals.
export function openSpot(rivals) {
  const avg = rivals.reduce((a, o) => a + Math.abs(o.x), 0) / rivals.length;
  return avg > 3.8 ? 1.45 : 6.1;
}

// Launch the ball from where it is so it clears the net and lands `past` meters behind it
// on the far side of `side`. Tries a straight spike at `speed` first (0 = only an arc).
// curve: topspin (extra downward pull, negative) that stays on the ball during the flight.
export function aimShot(ball, side, past, speed, { curve = 0, clear = S.netClear } = {}) {
  const dir = -side;
  const dist = -dir * ball.x;
  const g = -CONFIG.physics.gravity * ball.gravityScale * (ball.envGrav ?? 1) - curve;
  const r = ball.radius;
  const toNet = Math.max(0.1, dist - r - CONFIG.court.netThickness / 2);
  const netTop = CONFIG.court.netHeight + r - ball.y;
  const landX = Math.max(0.4, dist + past);
  let v = null;
  if (speed > 0) {
    const spike = launchAngle(speed, landX, r - ball.y, g);
    if (spike !== null) v = { vx: speed * Math.cos(spike), vy: speed * Math.sin(spike) };
  }
  for (let k = 1; k <= 9 && !(v && clearsNet(ball.y, dist, v, g, S.spikeClear, r)); k++) {
    v = arcThrough(toNet, netTop + clear * k, landX, r - ball.y, g);
  }
  v ??= { vx: (speed || 8) * Math.cos(S.fallbackAngle), vy: (speed || 8) * Math.sin(S.fallbackAngle) };
  // A near-vertical arc through a point only centimetres away can launch the
  // ball above the camera. Bound its apex and solve again for the same landing.
  const maxRise = Math.max(0.5, 8.4 - ball.y);
  const maxVy = Math.sqrt(2 * g * maxRise);
  if (v.vy > maxVy) {
    const time = (maxVy + Math.sqrt(maxVy * maxVy + 2 * g * Math.max(0, ball.y - r))) / g;
    v = { vx: landX / time, vy: maxVy };
  }
  ball.vx = dir * v.vx;
  ball.vy = v.vy;
  ball.curve = curve;
}

// Does a ball launched at (vx, vy) from height y0, dist meters before the net,
// pass over the whole net box with `margin` to spare? Samples the crossing.
function clearsNet(y0, dist, v, g, margin, r = CONFIG.ball.radius) {
  if (dist <= 0) return true; // already over or past the net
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
