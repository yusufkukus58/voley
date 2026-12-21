import { CONFIG } from '../config/config.js';
import { clamp } from '../core/physics.js';
import { predictX } from '../entities/ball.js';

const P = CONFIG.player;
// When a bot fires its super: the ball is on its side ('own'), on the rival's ('rival') or anywhere.
const SUPER_WINDOW = { freezeRay: 'rival', arcaneWarp: 'rival', lassoPull: 'rival', ufoBeam: 'rival', ironWall: 'rival', royalShield: 'rival' };

const LEVELS = ['easy', 'medium', 'hard'];
// Preferences only change decisions, never player physics or reach.
const STYLES = {
  balanced: { home: 3.3, smash: 1, dig: 1, tip: 1, block: 1 },
  attacker: { home: 2.8, smash: 1.22, dig: 0.78, tip: 0.55, block: 1.1 },
  defender: { home: 4.1, smash: 0.86, dig: 1.45, tip: 1, block: 1.4 },
  trickster: { home: 3.5, smash: 1, dig: 1.08, tip: 2.3, block: 0.8 },
};

export function styleFor(stats) {
  if (!stats || (stats.speed === stats.jump && stats.jump === stats.power)) return 'balanced';
  if (stats.power >= Math.max(stats.speed, stats.jump)) return 'attacker';
  return stats.jump >= stats.speed ? 'defender' : 'trickster';
}
const CHANCES = new Set(['time', 'pace', 'jump', 'smash', 'dig', 'blunder', 'read', 'tip', 'block']);

// Bot numbers at any point of the easy (0) .. medium (1) .. hard (2) scale, also a little past both ends.
function levelAt(v) {
  const i = v < 1 ? 0 : 1;
  const [a, b] = [CONFIG.bot[LEVELS[i]], CONFIG.bot[LEVELS[i + 1]]];
  const out = {};
  for (const k of Object.keys(a)) {
    const x = a[k] + (b[k] - a[k]) * (v - i);
    out[k] = CHANCES.has(k) ? clamp(x, 0, 1) : Math.max(0.05, x);
  }
  return out;
}

// AI player for both 1v1 opponents and 2v2 teammates/rivals.
// In 2v2, `ally` enables smart court coverage (front/back split) and setter passes!
export class Bot {
  constructor(player, opponent, net, level, superKind = null, opts = {}) {
    this.p = player;
    this.opp = opponent;
    this.ally = opts.ally ?? null;
    this.style = STYLES[styleFor(opts.stats)];
    this.isSetter = !!opts.isSetter; // human's 2v2 ally: loves setting high balls to the net!
    this.net = net;
    this.base = Math.max(0, LEVELS.indexOf(CONFIG.bot[level] ? level : 'medium'));
    this.shift = 0;
    this.L = levelAt(this.base);
    this.superKind = superKind;
    this.timer = 0;
    this.frame = 0;
    this.targetX = player.spawnX;
    this.incoming = false;
    this.plan = { jump: false, smash: false, dig: false, tip: false, block: false, time: false, miss: 0, fooled: false };
  }

  // behind: how many points this bot's team trails by (negative: it leads).
  // form: levels on top, from how the player did lately. See CONFIG.bot.smart.
  adapt(behind, form = 0) {
    const S = CONFIG.bot.smart;
    const over = Math.sign(behind) * Math.max(0, Math.abs(behind) - S.slack);
    // Keep the three levels distinct even when the player builds a lead.
    const shift = clamp(form + over * S.step, -Math.min(S.down, 0.45), Math.min(S.up, 0.45));
    if (shift === this.shift) return;
    this.shift = shift;
    this.L = levelAt(clamp(this.base + shift, -0.6, 2.5));
  }

  input(dt, ball) {
    const p = this.p;
    const L = this.L;
    if (p.frozen) p.breakFree(dt * L.thaw);
    const mine = Math.sign(ball.x) === p.side;
    if (ball.hold > 0) {
      this.incoming = false;
      this.timer = 0;
      return {};
    }

    const incoming = mine || Math.sign(ball.vx) === p.side;
    if (incoming && !this.incoming) {
      this.plan.jump = Math.random() < L.jump;
      this.plan.smash = Math.random() < L.smash * this.style.smash;
      this.plan.dig = Math.random() < (this.isSetter ? 0.85 : L.dig * this.style.dig);
      this.plan.time = Math.random() < L.time;
      const deep = Math.abs(this.opp.x) > 4.4;
      this.plan.tip = Math.random() < Math.min(0.8, L.tip * this.style.tip * (deep && this.base === 2 ? 2.2 : 1));
      this.plan.fooled = !!ball.decoy && Math.random() < 0.6;
      this.plan.miss = Math.random() < L.blunder ? (Math.random() < 0.5 ? -1 : 1) * CONFIG.bot.blunderError : 0;
    }
    if (!incoming && this.incoming) this.plan.block = Math.random() < L.block * this.style.block;
    this.incoming = incoming;

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = L.reaction;
      const seen = this.plan.fooled && ball.decoy ? { ...ball.decoy, envGrav: ball.envGrav } : ball;
      // Intercept a falling lob at jumping height instead of running under it.
      const attack = (this.base === 2 || (this.base === 1 && this.plan.time)) && this.plan.smash && !this.ally &&
        seen.y > p.height + 1.9 && seen.vy < 1 && !ball.loose;
      const high = attack ? predictX(seen, this.net, p.height + 1.9, L.read) : null;
      const x = high !== null && high * p.side > 0.5 ? high : predictX(seen, this.net, p.height + ball.radius * 0.5, L.read);
      const land = x !== null && Math.sign(x) === p.side ? x : null;

      // 2v2 role coordination: if our ally is clearly closer to the landing spot,
      // cover the complementary zone (front net if ally is deep, backcourt if ally is forward).
      let takeBall = land !== null;
      if (takeBall && this.ally) {
        const myDist = Math.abs(land - p.x);
        const allyDist = Math.abs(land - this.ally.x);
        if (allyDist + 0.55 < myDist) takeBall = false;
      }

      let target;
      if (!takeBall) {
        if (this.ally) {
          const allyNearNet = Math.abs(this.ally.x) < 3.8;
          target = p.side * (allyNearNet ? 5.6 : 2.3);
        } else {
          target = this.base > 0 && !mine ? p.side * this.style.home : p.spawnX;
        }
      } else {
        target = land + p.side * L.offset + (Math.random() - 0.5) * 2 * L.error * (ball.ghostTime > 0 ? 3 : 1) + this.plan.miss;
      }
      if (this.blocking(ball, mine)) target = p.side * 1.45;
      this.targetX = clamp(target, p.minX, p.maxX);
    }

    this.frame++;
    const moving = (this.frame % 10) < L.pace * 10;
    const dx = this.targetX - p.x;
    // Faster heroes let go of the key earlier, or they would run past the ball.
    const pace = p.base.speed * p.mul('speed');
    const stop = 0.15 + 0.4 * Math.max(0, pace * pace - 1);
    const out = { left: moving && dx < -stop, right: moving && dx > stop, jump: false, smash: false, dig: false, setPass: false };

    const bx = ball.x - p.x;
    const by = ball.y - p.capsuleTop;
    const nearNet = Math.abs(ball.x) < CONFIG.bot.spikeZone + this.base * 0.8;

    // Turn a low, deep reception into a second-touch attack. No extra speed or reach.
    if ((this.base === 2 || (this.base === 1 && this.plan.time)) && !this.ally && mine && p.onGround && !ball.loose &&
        ball.lastTouch !== p && this.plan.dig && ball.vy < -2 && ball.y < 2.6 &&
        Math.abs(p.x) > 4 && Math.abs(bx) < 1.65 && p.digCooldown <= 0) {
      out.dig = true;
      out.digDir = 0;
      out.setPass = true;
      this.plan.dig = false;
      this.plan.smash = true;
      this.plan.time = true;
      return out;
    }

    // A heavy smash broke through: one quick dig can still save it.
    if (!ball.loose) this.plan.rescue = null;
    else if (mine) {
      this.plan.rescue ??= Math.random() < (L.dig ?? 0) * 0.8 ? 0.16 : Infinity;
      if ((this.plan.rescue -= dt) <= 0 && p.onGround) { out.dig = true; return out; }
    }

    // Block: up together with the attacker.
    if (p.onGround && Math.abs(p.x) < 2.1 && this.blocking(ball, mine) && !this.opp.onGround && this.opp.vy > 0
      && Math.hypot(ball.x - this.opp.x, ball.y - this.opp.capsuleTop) < 2.4) {
      out.jump = true;
      this.plan.block = false;
    }
    // Second jump toward a ball that is still too high.
    if (mine && !p.onGround && p.airJumps > 0 && p.vy < 1 && Math.abs(bx) < 1.4 && by > CONFIG.smash.reach && by < 3.6) out.jump = true;

    // 2v2 Setter Bot: when defending mid/back court, pop a juicy high set to the net for the human!
    if (this.isSetter && mine && p.onGround && ball.vy < 0 && ball.y < 2.8 && Math.abs(bx) < 2.0 && Math.abs(p.x) > 3.2) {
      out.dig = true;
      out.setPass = true;
      return out;
    }

    if (mine && p.onGround && ball.vy < 1 && Math.abs(bx) < 1.5
      && ((nearNet && this.plan.smash && by > 0.7 && by < 3.4) || (this.plan.jump && ball.vy < 0 && by > 1.2 && by < 3.2))) {
      out.jump = true;
    }
    if (mine && nearNet && this.plan.smash && by > -0.35 && Math.hypot(bx, by) < this.smashRange(ball)) {
      if (this.plan.tip && !p.onGround && Math.abs(this.opp.x) > 3.4) {
        out.dig = true;
        out.digDir = 0;
      } else {
        out.smash = true;
        out.aim = this.aimAway();
        out.smashMul = L.smashMul ?? 1;
      }
      this.plan.smash = false;
    }
    if (mine && this.plan.dig && p.onGround && ball.vy < 0 && ball.y < 2.4 && Math.abs(bx) < 2.2
      && (ball.hot > 0 || Math.hypot(ball.vx, ball.vy) > 12 || Math.abs(bx) > 1.1)) {
      out.dig = true;
      out.setPass = !!this.ally && Math.abs(p.x) > 3.6;
      this.plan.dig = false;
    }

    const superWindow = SUPER_WINDOW[this.superKind] === 'rival' ? !mine : mine;
    if (p.power >= 1 && superWindow && Math.random() < dt * L.jump * 1.6) out.super = true;
    // Now and then a mini move instead of saving up.
    if (p.power >= CONFIG.supers.miniCost && p.power < 0.7 && mine && Math.random() < dt * 0.06) out.super = true;
    return out;
  }

  // Good bots let the ball come to the sweet spot; on the way down they take what they get.
  smashRange(ball) {
    const S = CONFIG.smash;
    const wait = this.plan.time && !this.p.onGround && this.p.vy > -3 && ball.y > CONFIG.court.netHeight;
    return (wait ? S.sweet * 0.97 : S.reach * 0.95) * this.p.size;
  }

  // Is this a moment to go up for a block? (the rival is about to attack at the net)
  blocking(ball, mine) {
    return this.plan.block && !mine && Math.abs(ball.x) < 3.2 && Math.abs(this.opp.x) < 3.6 && ball.y > 2;
  }

  aimAway() {
    // Lead a running defender and hit behind them, especially on hard.
    const d = Math.abs(this.opp.x + this.opp.vx * this.base * 0.09);
    // Less experienced rivals sometimes attack straight into a block.
    if (this.base < 2 && d < CONFIG.block.zone && !this.opp.onGround && !this.plan.time) return 0;
    if (d > 4.2) return 1;
    if (d < 2.8) return -1;
    return Math.random() < 0.5 ? 1 : -1;
  }
}
