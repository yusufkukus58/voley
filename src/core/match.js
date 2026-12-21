import { CONFIG } from '../config/config.js';

export const LAVA = { goal: 7, lives: 3, step: 0.055, max: 0.38 };

const R = CONFIG.rules;

// Match flow: supports timed Kafa Topu style matches (75s + Golden Point Sudden Death)
// as well as classic first-to-winScore matches. Player 0 = left, 1 = right.
export class Match {
  constructor() {
    this.rule = 'time';         // 'time' | 'points'
    this.duration = R.matchTime;
    this.winScore = R.winScore;
    this.reset();
  }

  reset() {
    this.scores = [0, 0];
    this.server = 0;
    this.winner = 0;
    this.state = 'play';        // 'play' | 'point' | 'over'
    this.timer = 0;
    this.timeLeft = this.duration;
    this.overtime = false;
    this.lastBall = false;
    this.endedByPoint = false;  // a point decided it, not the clock
  }

  // Ball touched the sand at x. points = 1 (normal) or 2 (Rally Fever / Neon 2x!).
  // Returns the scorer, or null if not in play.
  ballLanded(x, points = 1) {
    if (this.state !== 'play') return null;
    const scorer = x < 0 ? 1 : 0;
    if (this.rule === 'lava') points = 1;
    this.scores[scorer] += points;
    this.lastPoints = points;
    this.server = scorer; // point winner serves
    this.state = 'point';
    this.timer = R.pointPause;
    return scorer;
  }

  // Timed matches finish the last live rally. An equalizer needs a fresh golden serve.
  update(dt, inFlight = true) {
    if (this.state === 'play' && this.rule === 'time' && !this.overtime && !this.lastBall) {
      const prevSec = Math.ceil(this.timeLeft);
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      const curSec = Math.ceil(this.timeLeft);
      if (this.timeLeft <= 0) {
        if (this.scores[0] !== this.scores[1]) {
          if (inFlight) {
            this.lastBall = true;
            return 'lastBall';
          }
          this.winner = this.scores[0] > this.scores[1] ? 0 : 1;
          this.state = 'over';
          return 'over';
        }
        this.overtime = true;
        return 'overtime';
      }
      if (curSec !== prevSec && curSec <= 10 && curSec > 0) return 'tick';
      return null;
    }

    if (this.state !== 'point') return null;
    this.timer -= dt;
    if (this.timer > 0) return null;
    this.endedByPoint = true;

    if (this.overtime && this.scores[0] !== this.scores[1]) {
      this.winner = this.scores[0] > this.scores[1] ? 0 : 1;
      this.state = 'over';
      return 'over';
    }
    const limit = this.rule === 'lava' ? (this.server === 0 ? LAVA.goal : LAVA.lives) : this.winScore;
    if ((this.rule === 'points' || this.rule === 'lava') && this.scores[this.server] >= limit) {
      this.winner = this.server;
      this.state = 'over';
      return 'over';
    }
    if (this.rule === 'time' && this.timeLeft <= 0 && this.scores[0] !== this.scores[1]) {
      this.winner = this.scores[0] > this.scores[1] ? 0 : 1;
      this.state = 'over';
      return 'over';
    }
    this.state = 'play';
    this.endedByPoint = false;
    if (this.lastBall) {
      this.lastBall = false;
      this.overtime = true;
      return 'goldenServe';
    }
    return 'serve';
  }
}
