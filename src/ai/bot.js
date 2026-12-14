import { CONFIG } from '../config/config.js';
import { clamp } from '../core/physics.js';
import { predictX } from '../entities/ball.js';

const B = CONFIG.ball;
const P = CONFIG.player;

// AI opponent. Every `reaction` seconds it re-reads the ball, predicts where it
// comes down on its side, and walks a bit behind that spot so a header goes
// forward. Returns the same input shape as a keyboard player.
export class Bot {
  constructor(player, opponent, net, level) {
    this.p = player;
    this.opp = opponent;
    this.net = net;
    this.L = CONFIG.bot[level];
    this.timer = 0;
    this.frame = 0;
    this.targetX = player.side * P.startX;
    this.incoming = false;
    this.plan = { jump: false, smash: false, miss: 0 };
  }

  input(dt, ball) {
    const p = this.p;
    const L = this.L;
    const mine = Math.sign(ball.x) === p.side;

    // Roll fresh intentions each time the ball heads over to our side.
    const incoming = mine || Math.sign(ball.vx) === p.side;
    if (incoming && !this.incoming) {
      this.plan.jump = Math.random() < L.jump;
      this.plan.smash = Math.random() < L.smash;
      this.plan.miss = Math.random() < L.blunder ? (Math.random() < 0.5 ? -1 : 1) * CONFIG.bot.blunderError : 0;
    }
    this.incoming = incoming;

    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = L.reaction;
      const x = predictX(ball, this.net, p.height + B.radius * 0.5);
      const land = x !== null && Math.sign(x) === p.side ? x : null;
      const target = land === null
        ? p.side * P.startX
        : land + p.side * L.offset + (Math.random() - 0.5) * 2 * L.error + this.plan.miss;
      this.targetX = clamp(target, p.minX, p.maxX);
    }

    // Easier bots only move part of the time (they feel slower).
    this.frame++;
    const moving = (this.frame % 10) < L.pace * 10;
    const dx = this.targetX - p.x;
    const out = { left: moving && dx < -0.15, right: moving && dx > 0.15, jump: false, smash: false };

    const bx = ball.x - p.x;
    const by = ball.y - p.capsuleTop;
    if (mine && this.plan.jump && p.onGround && ball.vy < 0 && Math.abs(bx) < 1.2 && by > 1.2 && by < 3.2) {
      out.jump = true;
    }
    const nearNet = Math.abs(ball.x) < CONFIG.bot.spikeZone;
    if (mine && nearNet && this.plan.smash && by > -0.2 && Math.hypot(bx, by) < CONFIG.smash.reach * 0.95) {
      out.smash = true;
      out.aim = this.aimAway();
      this.plan.smash = false;
    }
    // Super: fire it once the bar is full and the ball is over here.
    if (p.power >= 1 && mine && Math.random() < dt * L.jump) out.super = true;
    return out;
  }

  // Smash aim toward the open space: short if the opponent stands deep, deep if
  // they crowd the net, otherwise a coin flip. (-1 deep, +1 short, as in Player.smash)
  aimAway() {
    const d = Math.abs(this.opp.x);
    if (d > 4.2) return 1;
    if (d < 2.8) return -1;
    return Math.random() < 0.5 ? 1 : -1;
  }
}
