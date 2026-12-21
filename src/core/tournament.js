import { CONFIG } from '../config/config.js';
import { blobById } from './setup.js';
import { showLadder } from '../ui/ladder.js';
import { playVs } from '../ui/vsScreen.js';
import { matchReward, rewardHtml } from './progress.js';
import { L, blobName } from './i18n.js';

const T = CONFIG.tournament;

const BOSS_IDS = ['dragon', 'king', 'samurai'];

// Tournament: three rounds against different bots, easy → medium → FINAL BOSS!
// Win all three to become champion (bonus coins + Legend Chest); a loss lets you retry the round.
export function startTournament(g, setup) {
  const bosses = BOSS_IDS.filter((id) => id !== setup.p1);
  const bossId = bosses[Math.floor(Math.random() * bosses.length)] ?? 'dragon';
  const others = CONFIG.blobs.filter((b) => b.id !== setup.p1 && b.id !== bossId).map((b) => b.id);
  others.sort(() => Math.random() - 0.5);
  g.tour = { rivals: [...others.slice(0, T.levels.length - 1), bossId], round: 0, setup };
  playRound(g);
}

// Ladder screen, VS intro, then the round's match.
export async function playRound(g) {
  const t = g.tour;
  const isBoss = t.round === T.levels.length - 1;
  const level = T.levels[t.round];
  t.setup.p2 = t.rivals[t.round];
  g.bossRound = isBoss;
  g.intro = true;
  g.hud.setVisible(false);
  g.finale.stop();
  g.hud.hideBanner();
  g.mode = level;
  g.applySetup(t.setup);
  document.body.classList.add('in-menu');
  await showLadder({ you: t.setup.p1, rivals: t.rivals, round: t.round, levels: T.levels, portraits: g.menu.portraits, sound: (n) => g.sfx.play(n) });
  const timed = (t.setup.rule ?? 'time') === 'time';
  const lvTr = { easy: L('KOLAY', 'EASY'), medium: L('ORTA', 'MEDIUM'), hard: L('ZOR', 'HARD') }[level] ?? level.toUpperCase();
  const b1 = blobById(t.setup.p1);
  const b2 = blobById(t.setup.p2);
  await playVs({
    left: { ...b1, name: blobName(b1), level: g.profile.blobLevel(b1.id) },
    right: { ...b2, name: blobName(b2) },
    leftTag: L('SEN', 'YOU'),
    rightTag: isBoss ? L('👹 FİNAL BOSS', '👹 FINAL BOSS') : `${L('TUR', 'ROUND')} ${t.round + 1}`,
    subtitle: isBoss
      ? L(`🔥 BOSS SAVAŞI · ${timed ? `${T.matchTime}sn` : `${T.winScore} SAYI`} · EFSANE SANDIK ÖDÜLÜ`, `🔥 BOSS BATTLE · ${timed ? `${T.matchTime}s` : `FIRST TO ${T.winScore}`} · LEGEND CHEST REWARD`)
      : L(`TURNUVA · ${lvTr} · ${timed ? `${T.matchTime}sn SÜRELİ` : `${T.winScore} SAYI`}`, `TOURNAMENT · ${level.toUpperCase()} · ${timed ? `${T.matchTime}s TIMED` : `FIRST TO ${T.winScore}`}`),
    portraits: g.menu.portraits,
    sound: (n) => g.sfx.play(n),
  });
  document.body.classList.remove('in-menu');
  g.intro = false;
  g.controllers = [() => g.input.get(0, true), g.botController(1, level, g.players[0])];
  g.match.rule = t.setup.rule ?? 'time';
  g.match.duration = T.matchTime;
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
    g.bossRound = false;
    g.profile.count('champion');
    g.profile.add(CONFIG.coins.tournament);
    g.profile.grantChest('mega');
    reward = rewardHtml(r, g.profile.level, CONFIG.coins.tournament, 'mega');
    g.onAgain = () => startTournament(g, t.setup);
    return { reward, opts: { title: L('👑 BOSS YENİLDİ!', '👑 BOSS DEFEATED!'), buttons: [['again', L('YENİ TURNUVA', 'NEW TOURNAMENT')], ['menu', L('MENÜ', 'MENU')]] } };
  }
  if (won) {
    g.onAgain = () => { t.round++; playRound(g); };
    return { reward, opts: { title: L(`${t.round + 1}. TUR KAZANILDI!`, `ROUND ${t.round + 1} WON!`), buttons: [['again', L('SONRAKİ TUR ▶', 'NEXT ROUND ▶')], ['menu', L('MENÜ', 'MENU')]] } };
  }
  g.onAgain = () => g.restart();
  return { reward, opts: { title: L('ELENDİN', 'KNOCKED OUT'), buttons: [['again', L('TEKRAR DENE', 'TRY AGAIN')], ['menu', L('MENÜ', 'MENU')]] } };
}
