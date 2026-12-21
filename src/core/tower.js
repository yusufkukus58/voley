import { CONFIG } from '../config/config.js';
import { TOWER, TOWER_CARDS, mergeMods, scaleMods } from '../config/powers.js';
import { blobById } from './setup.js';
import { playVs } from '../ui/vsScreen.js';
import { pickCard } from '../ui/towerCards.js';
import { rewardHtml } from './progress.js';
import { L, blobName } from './i18n.js';
import { ico } from '../ui/art.js';

// KULE (Tower): endless climb. Short matches against tougher and tougher bots; after every
// win you pick 1 of 3 cards that stay for the whole run. One defeat ends it.
// State lives in g.tower: { floor, cards: { id: count }, setup, coins, rival }. g: the Game.

export const isBossFloor = (floor) => floor % TOWER.bossEvery === 0;

const levelOf = (floor) => (floor <= TOWER.easyUntil ? 'easy' : floor <= TOWER.mediumUntil ? 'medium' : 'hard');

// Everything the picked cards add up to.
export const cardMods = (cards) => mergeMods(
  ...TOWER_CARDS.filter((c) => cards[c.id]).map((c) => scaleMods(c.mods, c.mods.nth ? 1 : cards[c.id])),
);

export function startTower(g, setup) {
  g.tour = null;
  g.tower = { floor: 1, cards: {}, setup, coins: 0, used: [] };
  return playFloor(g);
}

export async function playFloor(g) {
  const t = g.tower;
  const boss = isBossFloor(t.floor);
  const level = levelOf(t.floor);
  // No rival twice until everybody had a turn; bosses are legendary.
  const free = CONFIG.blobs.filter((b) => b.id !== t.setup.p1 && !t.used.includes(b.id));
  const pool = boss ? CONFIG.blobs.filter((b) => b.id !== t.setup.p1 && b.rarity === 'legendary') : free;
  const rival = pool[Math.floor(Math.random() * pool.length)] ?? CONFIG.blobs[1];
  t.used = free.length > 2 ? [...t.used, rival.id] : [];
  t.setup.p2 = rival.id;

  g.bossRound = boss;
  g.intro = true;
  g.hud.setVisible(false);
  g.finale.stop();
  g.hud.hideBanner();
  g.mode = level;
  g.applySetup(t.setup);
  document.body.classList.add('in-menu');
  const me = blobById(t.setup.p1);
  await playVs({
    left: { ...me, name: blobName(me), level: g.profile.blobLevel(me.id) },
    right: { ...rival, name: blobName(rival) },
    leftTag: L('SEN', 'YOU'),
    rightTag: boss ? L('👹 KULE BOSSU', '👹 TOWER BOSS') : L(`${t.floor}. KAT`, `FLOOR ${t.floor}`),
    subtitle: L(`🗼 KULE · ${t.floor}. KAT · ${TOWER.matchTime}sn`, `🗼 TOWER · FLOOR ${t.floor} · ${TOWER.matchTime}s`),
    portraits: g.menu.portraits,
    sound: (n) => g.sfx.play(n),
  });
  document.body.classList.remove('in-menu');
  if (g.tower !== t) return; // left while the intro was playing
  g.intro = false;
  g.controllers = [() => g.input.get(0, true), g.botController(1, level, g.players[0])];
  g.match.rule = 'time';
  g.match.duration = TOWER.matchTime;
  g.hud.setVisible(true);
  g.restart();
}

// A floor ended. Returns { reward (html), opts } for hud.gameOver and sets g.onAgain.
export function floorOver(g, won) {
  const t = g.tower;
  const P = g.profile;
  if (!won) {
    const best = P.towerBest;
    g.onAgain = () => startTower(g, t.setup);
    return {
      reward: `<div class="sum-rewards">
          <div class="sum-pill tr">🗼 ${L(`${t.floor - 1} KAT GEÇTİN`, `${t.floor - 1} FLOORS CLEARED`)}</div>
          <div class="sum-pill xp">🏅 ${L('REKOR', 'BEST')} ${best}</div>
        </div>${cardsHtml(t.cards)}`,
      opts: {
        title: L('KULEDEN DÜŞTÜN', 'TOWER RUN OVER'),
        buttons: [['again', L('BAŞTAN TIRMAN ↻', 'CLIMB AGAIN ↻')], ['menu', L('MENÜ', 'MENU')]],
      },
    };
  }
  const arenaMul = CONFIG.arenas.find((a) => a.id === t.setup.arena)?.coinMul ?? 1;
  const chest = TOWER.chest(t.floor);
  const r = P.towerReward(t.floor, Math.round(TOWER.coins(t.floor) * arenaMul * (1 + g.players[0].mod('coin'))), chest);
  if (r.levelUp) g.hud.showLevelUp(P.level);
  g.onAgain = () => nextFloor(g);
  return {
    reward: rewardHtml({ ...r, chest }, P.level) + cardsHtml(t.cards),
    opts: {
      title: isBossFloor(t.floor) ? L('👑 BOSS YENİLDİ!', '👑 BOSS DEFEATED!') : L(`${t.floor}. KAT GEÇİLDİ!`, `FLOOR ${t.floor} CLEARED!`),
      buttons: [['again', L('KART SEÇ ▶', 'PICK A CARD ▶')], ['menu', L('BIRAK', 'LEAVE')]],
    },
  };
}

async function nextFloor(g) {
  const t = g.tower;
  g.onAgain = () => {}; // the card screen decides now, not Space / Enter
  g.hud.hideBanner();
  const free = TOWER_CARDS.filter((c) => (t.cards[c.id] ?? 0) < c.max);
  const offer = free.sort(() => Math.random() - 0.5).slice(0, 3);
  if (offer.length) {
    const id = await pickCard(offer, t.cards, t.floor + 1, (n) => g.sfx.play(n));
    if (g.tower !== t) return;
    t.cards[id] = (t.cards[id] ?? 0) + 1;
  }
  t.floor++;
  playFloor(g);
}

function cardsHtml(cards) {
  const own = TOWER_CARDS.filter((c) => cards[c.id]);
  if (!own.length) return '';
  return `<div class="tower-own">${own.map((c) => `<span title="${L(...c.name)}">${ico(c.icon)}${cards[c.id] > 1 ? `<b>×${cards[c.id]}</b>` : ''}</span>`).join('')}</div>`;
}
