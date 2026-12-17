import { CONFIG } from '../config/config.js';
import { coinSvg, trophySvg, chestSvg } from '../ui/icons.js';
import { L, chestName } from './i18n.js';

// Counting things for achievements and paying out at match end. Only matches
// against a bot count (no menu demo, no 2-player farming). g: the Game.
const counts = (g) => g.mode !== 'demo' && g.mode !== 'tutorial' && g.mode !== '2p' && !g.intro;

// Player 1 did something worth counting: 'points', 'smashes', 'supers', 'bubbles'...
export function track(g, id, n = 1) {
  if (counts(g)) g.profile.count(id, n);
}

// Match over: count the result, pay coins + XP + win chest. Returns { coins, xp, levelUp, chest }.
export function matchReward(g, won) {
  const [mine, theirs] = g.match.scores;
  let chest = null;
  if (counts(g) && won) {
    g.profile.count('wins');
    if (g.mode === '2v2') g.profile.questProgress('wins2v2', 1);
    if (g.mode === 'hard') g.profile.count('hardWins');
    if (theirs === 0) g.profile.count('flawless');
    chest = g.mode === 'hard' ? 'gold' : 'bronze';
    g.profile.grantChest(chest);
  }
  const arenaMul = CONFIG.arenas.find((a) => a.id === g.setup?.arena)?.coinMul ?? 1;
  const r = g.profile.reward(g.mode, won, mine, arenaMul * (1 + (g.players[0]?.mod('coin') ?? 0)));
  return { ...r, chest };
}

// Structured reward pills inside the Victory/Defeat Summary Card.
export function rewardHtml(r, level, bonus = 0, extraChest = null) {
  const chestKind = extraChest ?? r.chest;
  const chestDef = chestKind ? CONFIG.chests[chestKind] : null;
  const totalCoins = r.coins + bonus;
  const chestHtml = chestDef
    ? `<div class="sum-chest">${chestSvg(chestKind, 34)}<span>+1 ${chestName(chestKind, chestDef.name)}!</span></div>`
    : '';
  const trHtml = r.trophies
    ? `<div class="sum-pill tr">${trophySvg(18)} +${r.trophies}</div>`
    : '';
  const up = r.levelUp ? `<div class="lvl-up">${L(`★ SEVİYE ${level} OLDU! ★`, `★ LEVEL ${level} REACHED! ★`)}</div>` : '';
  return `<div class="sum-rewards">
      <div class="sum-pill coin">${coinSvg(20)} +${totalCoins}</div>
      ${r.xp ? `<div class="sum-pill xp">+${r.xp} XP</div>` : ''}
      ${trHtml}
    </div>${chestHtml}${up}`;
}
