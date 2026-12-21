// Deterministic balance check. Simulates movement and shots, without powers or cosmetics.
import { Scene } from 'three';
import { CONFIG } from '../src/config/config.js';
import { Bot, styleFor } from '../src/ai/bot.js';
import { Player } from '../src/entities/player.js';
import { Ball } from '../src/entities/ball.js';

const dt = CONFIG.physics.fixedDt;
const half = CONFIG.court.netThickness / 2;
const net = { minX: -half, maxX: half, minY: 0, maxY: CONFIG.court.netHeight };
const ball = new Ball(new Scene());

function simulate(level, seed, stats) {
  Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const players = [new Player(-1), new Player(1)];
  const bot = new Bot(players[1], players[0], net, level, null, { stats });
  const score = [0, 0];
  for (let round = 0; round < 100; round++) {
    players.forEach((p) => p.reset());
    ball.reset((round % 2 ? 1 : -1) * CONFIG.player.startX);
    const history = [];
    for (let t = 0; t < 90 / dt; t++) {
      history.push(ball.x);
      const x = history[Math.max(0, t - 24)];
      bot.adapt(Math.min(5, score[0] - score[1]), 0);
      players.forEach((p, i) => {
        const input = i ? bot.input(dt, ball) : {
          action: t % 75 === 0, actionHold: t % 75 < 60, jumpHold: t % 75 < 60,
          right: x > p.x + 0.25, left: x < p.x - 0.25,
        };
        const dir = Number(!!input.right) - Number(!!input.left);
        if (input.action) p.pressSmart(input, ball);
        p.holdSmart(input, ball, -p.side * dir);
        p.step(dt, input);
        if (input.dig) p.queueDig(input.digDir ?? dir, !!input.setPass);
        if (input.smartDig) p.queueSmartDig(ball, dir);
        p.updateDig(dt, ball);
        if (input.smash) p.queueSmash(input.aim ?? -p.side * dir, input.smashMul ?? 1);
        p.updateSmash(dt, ball, [players[1 - i]]);
        p.events.length = 0;
      });
      ball.step(dt, net, players, {});
      if (!Number.isFinite(ball.x + ball.y)) throw Error('Invalid ball position');
      if (ball.landed) { score[ball.x < 0 ? 1 : 0]++; break; }
    }
  }
  return score;
}

const styles = new Map(CONFIG.blobs.map(({ stats }) => [styleFor(stats), stats]));
for (const [style, stats] of styles) {
  let previous = -1;
  for (const level of ['easy', 'medium', 'hard']) {
    const scores = [1, 23, 489].map((seed) => simulate(level, seed, stats));
    const sum = (i) => scores.reduce((n, s) => n + s[i], 0);
    const unfinished = 300 - sum(0) - sum(1);
    console.log(style, level, { player: sum(0), bot: sum(1), unfinished });
    if (unfinished || sum(1) <= previous) process.exitCode = 1;
    previous = sum(1);
  }
}
