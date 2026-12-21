import { CONFIG } from '../config/config.js';
import { TWISTS, STAGES, STAGE_COUNT, DAILY, stageOf, dailyMatch } from '../config/story.js';
import { WEEKLY, weeklyEvent, weeklyTwist } from '../config/weekly.js';
import { blobById, arenaById, randomOther } from './setup.js';
import { playVs } from '../ui/vsScreen.js';
import { rewardHtml } from './progress.js';
import { weeklyRow } from '../ui/weekly.js';
import { KIT_RULES } from '../config/powers.js';
import { L, blobName, arenaName } from './i18n.js';
import { ico } from '../ui/art.js';
import { LAVA } from './match.js';

export function startLava(g) {
  const { goal, lives } = LAVA;
  const setup = { ...g.setup, p2: randomOther(g.setup.p1), arena: 'volcano', powerups: false, rule: 'lava' };
  return play(g, {
    kind: 'lava', setup, rule: 'lava', winScore: goal, bot: 'medium',
    rivalLevel: Math.max(1, g.profile.blobLevel(setup.p1) - 1), extra: 0,
    subtitle: L(`LAV TOPU · ${lives} CAN · ${goal} SAYI`, `LAVA BALL · ${lives} LIVES · ${goal} PTS`),
    over(game, won) {
      const coins = 5 * game.match.scores[0] + (won ? 30 : 0);
      if (won) game.profile.count('wins');
      if (coins) game.profile.add(coins);
      game.onAgain = () => startLava(game);
      return {
        reward: rewardHtml({ coins, xp: 0 }, game.profile.level),
        opts: { title: won ? L('VOLKANI FETHETTİN!', 'VOLCANO CONQUERED!') : L('CANLAR BİTTİ', 'OUT OF LIVES') },
      };
    },
  });
}

// Matches with their own rules: story stages and the special match of the day (online matches
// use the same slot, see online.js). While one runs, g.special holds
//   { kind, setup, twist, rivalLevel, extra, over(g, won) → { reward, opts } }. g: the Game.

const twistOf = (id) => (id ? TWISTS[id] : null);

// VS screen, then the match. spec: what goes into g.special, plus { bot, boss, rule, winScore, time, tag, subtitle }.
async function play(g, spec) {
  const { setup } = spec;
  g.endTutorial();
  g.endSpecial();
  g.targets.stop();
  g.menu.leave();
  g.tour = null;
  g.tower = null;
  g.team2v2 = null;
  g.special = spec;
  g.bossRound = !!spec.boss;
  g.intro = true;
  g.hud.setVisible(false);
  g.finale.stop();
  g.hud.hideBanner();
  g.mode = spec.bot;
  g.applySetup(setup);
  document.body.classList.add('in-menu');
  const me = blobById(setup.p1);
  const rival = blobById(setup.p2);
  const tw = spec.twist;
  await playVs({
    left: { ...me, name: blobName(me), level: g.profile.blobLevel(me.id) },
    right: { ...rival, name: blobName(rival) },
    leftTag: L('SEN', 'YOU'),
    rightTag: spec.boss ? '👹 BOSS' : L('RAKİP', 'RIVAL'),
    subtitle: `${spec.subtitle}${tw ? ` · ${ico(tw.icon)} ${L(...tw.name)}` : ''}`,
    portraits: g.menu.portraits,
    sound: (n) => g.sfx.play(n),
  });
  if (g.special !== spec) return; // left while the intro was playing
  document.body.classList.remove('in-menu');
  g.intro = false;
  g.controllers = [() => g.input.get(0, true), g.botController(1, spec.bot, g.players[0])];
  g.match.rule = spec.rule;
  g.match.winScore = spec.winScore ?? CONFIG.rules.winScore;
  g.match.duration = spec.time ?? CONFIG.rules.matchTime;
  g.hud.setVisible(true);
  g.restart();
}

// A run lasts two or three short games. Keep the rival, change the tactics.
export function startSeries(g, rival = randomOther(g.setup.p1), us = 0, them = 0) {
  const bot = ['easy', 'medium', 'hard'][us + them];
  const label = L('SERİ', 'SERIES');
  return play(g, {
    kind: 'series', bot, setup: { ...g.setup, p2: rival, rule: 'points' },
    rule: 'points', winScore: 5, extra: 0,
    rivalLevel: Math.max(1, g.profile.blobLevel(g.setup.p1) - (us + them === 0 ? 1 : 0)),
    subtitle: `${label}  ${us} – ${them}  ·  ${L('5 SAYI', '5 PTS')}`,
    over(game, won) {
      const a = us + Number(won);
      const b = them + Number(!won);
      const done = Math.max(a, b) === 2;
      const prize = a === 2 ? 'gold' : null;
      if (prize) game.profile.grantChest(prize);
      if (won) game.profile.count('wins');
      const r = game.profile.reward('series', won, game.match.scores[0]);
      game.onAgain = done ? () => startSeries(game) : () => startSeries(game, rival, a, b);
      return {
        reward: rewardHtml(r, game.profile.level, 0, prize),
        opts: {
          title: `${done ? (won ? L('SERİYİ KAZANDIN', 'SERIES WON') : L('SERİ BİTTİ', 'SERIES OVER')) : label}  ${a} – ${b}`,
          buttons: [['again', done ? L('YENİ SERİ', 'NEW SERIES') : L('SONRAKİ MAÇ', 'NEXT MATCH')], ['menu', L('MENÜ', 'MENU')]],
        },
      };
    },
  });
}

// ---------------------------------------------------------------- story

export function startStage(g, n) {
  const st = stageOf(n, g.setup.p1);
  if (!st) return null;
  const arena = arenaById(st.arena);
  return play(g, {
    kind: 'story',
    setup: { ...g.setup, p2: st.rival, arena: st.arena, powerups: !st.boss },
    twist: twistOf(st.twist),
    bot: st.bot,
    boss: st.boss,
    rivalLevel: st.rivalLevel,
    extra: st.extra,
    rule: 'points',
    winScore: st.winScore,
    subtitle: `${arenaName(arena.id, arena.name)} ${st.i + 1}/${STAGES} · ${L(`${st.winScore} SAYI`, `FIRST TO ${st.winScore}`)}`,
    over: (game, won) => stageOver(game, st, won),
  });
}

function stageOver(g, st, won) {
  const P = g.profile;
  const before = P.stageMask(st.n);
  const mask = st.goals.reduce((m, goal, i) => m | (goal.done(won, g.match.scores, g.matchStats) ? 1 << i : 0), 0);
  const r = P.stageResult(st, mask);
  if (r.levelUp) g.hud.showLevelUp(P.level);
  const goals = `<div class="goal-list">${st.goals.map((goal, i) => {
    const now = mask & (1 << i);
    const had = before & (1 << i);
    return `<div class="${now || had ? 'on' : ''} ${now && !had ? 'new' : ''}"><i>★</i>${L(...goal.text)}</div>`;
  }).join('')}</div>`;
  const extras = [
    r.cards ? `🃏 +${r.cards} ${blobName(blobById(st.rival))} ${L('KARTI', 'CARDS')}` : '',
    r.worldDone ? L('🌟 DÜNYANIN BÜTÜN YILDIZLARI: +1 EFSANE SANDIK!', '🌟 ALL STARS OF THIS WORLD: +1 LEGEND CHEST!') : '',
  ].filter(Boolean).map((t) => `<p class="tut-end">${t}</p>`).join('');
  const next = won && st.n + 1 < STAGE_COUNT;
  g.onAgain = () => startStage(g, next ? st.n + 1 : st.n);
  return {
    reward: goals + (won ? rewardHtml(r, P.level) : '') + extras,
    opts: {
      title: won
        ? st.n + 1 === STAGE_COUNT ? L('👑 HİKÂYEYİ BİTİRDİN!', '👑 STORY COMPLETE!') : st.boss ? L('👑 BOSS YENİLDİ!', '👑 BOSS DEFEATED!') : L('BÖLÜM GEÇİLDİ!', 'STAGE CLEARED!')
        : st.boss ? L('BOSS KAZANDI', 'THE BOSS WINS') : L('YENİLDİN', 'DEFEAT'),
      buttons: [
        ['again', next ? L('SONRAKİ BÖLÜM ▶', 'NEXT STAGE ▶') : L('TEKRAR DENE ↻', 'TRY AGAIN ↻')],
        ['map', L('HARİTA', 'MAP')],
      ],
    },
  };
}

// ---------------------------------------------------------------- special match of the day

export const todaysMatch = (profile, heroId) => dailyMatch(
  profile.today, CONFIG.blobs.map((b) => b.id), CONFIG.arenas.map((a) => a.id), heroId,
);

export function startDaily(g) {
  const d = todaysMatch(g.profile, g.setup.p1);
  const lvl = g.profile.blobLevel(g.setup.p1);
  return play(g, {
    kind: 'daily',
    setup: { ...g.setup, p2: d.rival, arena: d.arena, powerups: true },
    twist: twistOf(d.twist),
    bot: 'medium',
    rivalLevel: Math.min(KIT_RULES.max, lvl),
    extra: 0,
    rule: 'time',
    time: DAILY.matchTime,
    subtitle: L('GÜNÜN ÖZEL MAÇI', 'SPECIAL MATCH OF THE DAY'),
    over: (game, won) => dailyOver(game, d, won),
  });
}

function dailyOver(g, d, won) {
  const first = won && g.profile.finishDaily(d.day, DAILY);
  g.onAgain = () => startDaily(g);
  return {
    reward: first ? rewardHtml({ coins: DAILY.coins, xp: 0, levelUp: 0, chest: DAILY.chest }, g.profile.level)
      : `<p class="tut-end">${won
        ? L('Bugünün ödülünü zaten aldın. Yarın yeni maç var!', 'You already have today\'s prize. New match tomorrow!')
        : L('Ödül hâlâ seni bekliyor, istediğin kadar dene.', 'The prize is still waiting, try as often as you like.')}</p>`,
    opts: {
      title: won ? L('📅 GÜNÜN MAÇI KAZANILDI!', '📅 DAILY MATCH WON!') : L('YENİLDİN', 'DEFEAT'),
      buttons: [['again', L('TEKRAR OYNA', 'PLAY AGAIN')], ['menu', L('MENÜ', 'MENU')]],
    },
  };
}

// ---------------------------------------------------------------- weekly event

// Every match another rival of the event.
export function weeklyRival(profile, heroId) {
  const { week, plays } = profile.weeklyNow;
  const { rivals } = weeklyEvent(week);
  const list = rivals.filter((id) => id !== heroId);
  return list[Math.max(0, plays) % list.length];
}

export function startWeekly(g) {
  const P = g.profile;
  const { week } = P;
  const ev = weeklyEvent(week);
  return play(g, {
    kind: 'weekly',
    setup: { ...g.setup, p2: weeklyRival(P, g.setup.p1), arena: ev.arena, powerups: true },
    twist: weeklyTwist(ev),
    bot: P.level < 4 ? 'easy' : 'medium',
    rivalLevel: Math.min(KIT_RULES.max, P.blobLevel(g.setup.p1)),
    extra: 0,
    rule: 'time',
    time: WEEKLY.matchTime,
    subtitle: L('HAFTALIK ETKİNLİK', 'WEEKLY EVENT'),
    over: (game, won) => weeklyOver(game, week, won),
  });
}

// Pays like any match (without its chest: those are on the event's path) plus event stars.
function weeklyOver(g, week, won) {
  const P = g.profile;
  if (won) P.count('wins');
  const r = P.reward(g.mode, won, g.match.scores[0], 1 + (g.players[0]?.mod('coin') ?? 0));
  if (r.levelUp) g.hud.showLevelUp(P.level);
  const gain = P.addWeekly(week, won);
  g.onAgain = () => startWeekly(g);
  return {
    reward: rewardHtml(r, P.level) + weeklyRow(weeklyEvent(week), gain, g.models),
    opts: {
      buttons: [['again', L('TEKRAR OYNA', 'PLAY AGAIN')], ['week', L('ETKİNLİK', 'EVENT')]],
    },
  };
}

// ---------------------------------------------------------------- twist rules

// Wind direction turns around every few seconds.
export function twistEnv(g, env) {
  const tw = g.special?.twist;
  if (!tw) return env;
  if (tw.wind) env.windX = (env.windX ?? 0) + tw.wind * Math.sign(Math.sin(performance.now() / 4200) || 1);
  if (tw.slip) env.slippery = true;
  return env;
}
