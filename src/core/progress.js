// Counting things for achievements and paying out at match end. Only matches
// against a bot count (no menu demo, no 2-player farming). g: the Game.
const counts = (g) => g.mode !== 'demo' && g.mode !== '2p' && !g.intro;

// Player 1 did something worth counting: 'points', 'smashes', 'supers', 'bubbles'...
export function track(g, id, n = 1) {
  if (counts(g)) g.profile.count(id, n);
}

// Match over: count the result, pay coins + XP. Returns { coins, xp, levelUp }.
export function matchReward(g, won) {
  const [mine, theirs] = g.match.scores;
  if (counts(g) && won) {
    g.profile.count('wins');
    if (g.mode === 'hard') g.profile.count('hardWins');
    if (theirs === 0) g.profile.count('flawless');
  }
  return g.profile.reward(g.mode, won, mine);
}

// Lines under the game-over title: coins + XP, and a level-up note.
export function rewardHtml(r, level, bonus = 0) {
  const up = r.levelUp ? `<div class="lvl-up">⬆ LEVEL ${level}!</div>` : '';
  return `<div class="coins-won">+${r.coins + bonus} 🪙 <small>+${r.xp} XP</small></div>${up}`;
}
