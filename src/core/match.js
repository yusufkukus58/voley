import { CONFIG } from '../config/config.js';

const R = CONFIG.rules;

// Match flow: play → point pause → next serve, until someone reaches winScore.
// Player index 0 = left side, 1 = right side.
export class Match {
  constructor() {
    this.winScore = R.winScore; // tournaments play shorter rounds
    this.reset();
  }

  reset() {
    this.scores = [0, 0];
    this.server = 0;
    this.state = 'play'; // 'play' | 'point' | 'over'
    this.timer = 0;
  }

  // Ball touched the sand at x. Returns the scorer, or null if not in play.
  ballLanded(x) {
    if (this.state !== 'play') return null;
    const scorer = x < 0 ? 1 : 0;
    this.scores[scorer]++;
    this.server = scorer; // point winner serves
    this.state = 'point';
    this.timer = R.pointPause;
    return scorer;
  }

  // Advance the pause. Returns 'serve' or 'over' when it ends.
  update(dt) {
    if (this.state !== 'point') return null;
    this.timer -= dt;
    if (this.timer > 0) return null;
    this.state = this.scores[this.server] >= this.winScore ? 'over' : 'play';
    return this.state === 'over' ? 'over' : 'serve';
  }
}
