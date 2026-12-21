import { CONFIG } from '../config/config.js';
import { MASTERY } from '../config/mastery.js';
import { masteryRow } from '../ui/mastery.js';
import { coinSvg, trophySvg, chestSvg } from '../ui/icons.js';
import { L, chestName, arenaName } from './i18n.js';
import { arenaThumb } from '../entities/court.js';
import { seasonRow } from '../ui/season.js';

// Counting things for achievements and paying out at match end. Only matches
// against a bot count (no menu demo, no 2-player or online farming). g: the Game.
const counts = (g) => g.mode !== 'demo' && g.mode !== 'tutorial' && g.mode !== '2p' && g.mode !== 'online' && !g.intro;

// Player 1 did something worth counting: 'points', 'smashes', 'supers', 'bubbles'...
export function track(g, id, n = 1) {
  if (counts(g) && g.participated) g.profile.count(id, n);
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

// The hero played with grows. Returns the row for the result card ('' when the match does not count).
export function matchMastery(g, won) {
  if (['demo', 'tutorial', '2p', 'targets'].includes(g.mode)) return '';
  const mine = g.match.scores[g.players[g.me].team];
  const all = g.match.scores[0] + g.match.scores[1];
  if (g.online?.left && all < 4) return '';
  const blob = g.blobs[g.me];
  const M = MASTERY;
  const points = M.played + Math.min(M.pointCap, mine * M.perPoint) + (won ? M.win : 0);
  const gain = g.profile.addMastery(blob.id, Math.round(points * (g.tower ? M.tower : M.mul[g.mode] ?? 1)));
  if (gain.levels.length) g.views[g.me].setLook(g.lookOf(g.me)); // a new crown is already on at the podium
  return masteryRow(blob, gain, g.menu.portraits[blob.id]);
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
  const arenas = (r.newArenas ?? []).map((a) => `<div class="sum-arena" style="background-image:url(${arenaThumb(a)})">
      <small>${L('🔓 YENİ ARENA AÇILDI!', '🔓 NEW ARENA UNLOCKED!')}</small><b>${arenaName(a.id, a.name)}</b>
      <em>${L('Kupa Yolundan hediyeni al', 'Claim your gift on the Trophy Road')}</em></div>`).join('');
  const up = r.levelUp ? `<div class="lvl-up">${L(`★ SEVİYE ${level} OLDU! ★`, `★ LEVEL ${level} REACHED! ★`)}</div>` : '';
  return `<div class="sum-rewards">
      <div class="sum-pill coin">${coinSvg(20)} +${totalCoins}</div>
      ${r.xp ? `<div class="sum-pill xp">+${r.xp} XP</div>` : ''}
      ${trHtml}
    </div>${chestHtml}${arenas}${up}${seasonRow(r.season)}`;
}
