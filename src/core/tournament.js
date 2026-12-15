import { CONFIG } from '../config/config.js';
import { blobById } from './setup.js';
import { showLadder } from '../ui/ladder.js';
import { playVs } from '../ui/vsScreen.js';
import { matchReward, rewardHtml } from './progress.js';

const T = CONFIG.tournament;

// Tournament: three rounds against different bots, easy → medium → hard.
// Win all three to become champion (bonus coins); a loss lets you retry the round.
// g: the Game. These functions drive it between rounds.
export function startTournament(g, setup) {
  const others = CONFIG.blobs.filter((b) => b.id !== setup.p1).map((b) => b.id);
  others.sort(() => Math.random() - 0.5);
  g.tour = { rivals: others.slice(0, T.levels.length), round: 0, setup };
  playRound(g);
}

// Ladder screen, VS intro, then the round's match.
export async function playRound(g) {
  const t = g.tour;
  const level = T.levels[t.round];
  t.setup.p2 = t.rivals[t.round];
  g.intro = true;
  g.hud.setVisible(false);
  g.ceremony.stop();
  g.hud.hideBanner();
  g.mode = level;
  g.applySetup(t.setup);
  document.body.classList.add('in-menu');
  await showLadder({ you: t.setup.p1, rivals: t.rivals, round: t.round, levels: T.levels, portraits: g.menu.portraits, sound: (n) => g.sfx.play(n) });
  await playVs({
    left: blobById(t.setup.p1),
    right: blobById(t.setup.p2),
    leftTag: 'YOU',
    rightTag: `ROUND ${t.round + 1}`,
    subtitle: `TOURNAMENT · ${level.toUpperCase()} · FIRST TO ${T.winScore}`,
    portraits: g.menu.portraits,
    sound: (n) => g.sfx.play(n),
  });
  document.body.classList.remove('in-menu');
  g.intro = false;
  g.controllers = [() => g.input.get(0, true), g.botController(1, level)];
  g.match.winScore = T.winScore;
  g.hud.setVisible(true);
  g.restart();
}

// A round ended: title, coins and buttons for what comes next.
// Returns { reward (html), opts } for hud.gameOver, and sets g.onAgain (Space / Enter).
export function roundOver(g, won) {
  const t = g.tour;
  const r = matchReward(g, won);
  const last = t.round === T.levels.length - 1;
  let reward = rewardHtml(r, g.profile.level);
  if (won && last) {
    g.profile.count('champion');
    g.profile.add(CONFIG.coins.tournament);
    reward = rewardHtml(r, g.profile.level, CONFIG.coins.tournament);
    g.onAgain = () => startTournament(g, t.setup);
    return { reward, opts: { title: '🏆 CHAMPION!', buttons: [['again', 'NEW TOURNAMENT'], ['menu', 'MENU']] } };
  }
  if (won) {
    g.onAgain = () => { t.round++; playRound(g); };
    return { reward, opts: { title: `ROUND ${t.round + 1} WON!`, buttons: [['again', 'NEXT ROUND ▶'], ['menu', 'MENU']] } };
  }
  g.onAgain = () => g.restart();
  return { reward, opts: { title: 'KNOCKED OUT', buttons: [['again', 'TRY AGAIN'], ['menu', 'MENU']] } };
}
