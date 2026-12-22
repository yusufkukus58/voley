import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { Match } from '../src/core/match.js';
import { Input } from '../src/core/input.js';
import { Tutorial } from '../src/core/tutorial.js';
import { Player, aimShot } from '../src/entities/player.js';
import { Ball } from '../src/entities/ball.js';
import { TargetPractice } from '../src/entities/targetMode.js';
import { CONFIG } from '../src/config/config.js';
import { footwork } from '../src/core/controls.js';
import { entrances, entrancePose } from '../src/entities/entrances.js';
import { Effects } from '../src/entities/effects.js';
import { Bot, styleFor } from '../src/ai/bot.js';
import { Profile } from '../src/core/profile.js';
import { Platform } from '../src/core/platform.js';
import { slideDirection } from '../src/ui/touch.js';

test('a thumb can reverse direction without returning to the arrows', () => {
  const thumb = { dir: 0, anchor: 250 };
  assert.equal(slideDirection(thumb, 244), 0);
  assert.equal(slideDirection(thumb, 234), -1);
  assert.equal(slideDirection(thumb, 200), -1);
  assert.equal(slideDirection(thumb, 208), -1);
  assert.equal(slideDirection(thumb, 214), 1);
});
import { loadSetup } from '../src/core/setup.js';
import { existsSync } from 'node:fs';

test('retired courts fall back to Beach without changing hero or rule', () => {
  const old = globalThis.localStorage;
  try {
    globalThis.localStorage = { getItem: () => JSON.stringify({ arena: 'cove', p1: 'pirate', rule: 'points' }) };
    const setup = loadSetup();
    assert.equal(setup.arena, 'day');
    assert.equal(setup.p1, 'pirate');
    assert.equal(setup.rule, 'points');
    assert.equal(Profile.prototype.arenaOpen.call({ trophies: 9999 }, 'cove'), false);
  } finally {
    if (old === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = old;
  }
});

test('every playable hero has a dedicated super cut-in', () => {
  for (const { id } of CONFIG.blobs) {
    assert.ok(existsSync(new URL('../src/assets/art/super/' + id + '.webp', import.meta.url)), id);
  }
});

test('platform reports play, pause, resume and end once and keeps audio preferences independent', async () => {
  const calls = [];
  let listener;
  const game = Object.fromEntries(['loadingStart', 'loadingStop', 'gameplayStart', 'gameplayStop', 'happytime']
    .map(name => [name, () => calls.push(name)]));
  game.settings = { muteAudio: true };
  game.addSettingsChangeListener = fn => { listener = fn; };
  const platform = new Platform();
  await platform.attach({ init: async () => calls.push('init'), game });
  const audio = [];
  platform.ready({ setPlatformMuted: mute => audio.push(mute) });
  listener({ muteAudio: false });
  for (const active of [false, true, true, false, false, true, false]) platform.play(active);
  platform.celebrate();
  assert.deepEqual(audio, [true, false]);
  assert.deepEqual(calls, ['init', 'loadingStart', 'loadingStop', 'gameplayStart', 'gameplayStop',
    'gameplayStart', 'gameplayStop', 'happytime']);
});

test('slow SDK starts only the currently active game and does not replay old matches', async () => {
  const platform = new Platform();
  const calls = [];
  platform.ready({ setPlatformMuted() {} });
  platform.play(true);
  platform.play(false);
  platform.play(true);
  await platform.attach({ init: async () => {}, game: {
    loadingStart: () => calls.push('load'), loadingStop: () => calls.push('ready'),
    gameplayStart: () => calls.push('play'), gameplayStop: () => calls.push('stop'),
  } });
  assert.deepEqual(calls, ['load', 'ready', 'play']);
});

function freshProfile(t) {
  const store = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  return new Profile();
}

test('first easy win unlocks one starter upgrade, including after reloading', t => {
  const p = freshProfile(t);
  assert.equal(p.coins, 0);
  assert.equal(p.claimTrophy('tr1'), false);
  p.reward('easy', true, 3);
  assert.equal(p.trophies, 25);
  assert.equal(p.claimTrophy('tr1'), true);
  const saved = new Profile();
  assert.equal(saved.claimTrophy('tr1'), false);
  const before = saved.coins;
  const price = saved.upgradePrice('blue');
  assert.equal(saved.upgrade('blue'), true);
  assert.equal(new Profile().coins, before - price);
  assert.equal(new Profile().blobLevel('blue'), 2);
});

test('early disconnect gives no XP or coins, local and online wins give no trophies', t => {
  const p = freshProfile(t);
  for (let score = 0; score < 4; score++) assert.equal(p.onlineReward(true, 0, score, true), null);
  assert.equal(p.coins + p.xp, 0);
  assert.ok(p.onlineReward(true, 1, 3, true).coins > 0);
  assert.ok(p.onlineReward(true, 3, 0, false).xp > 0);
  p.reward('2p', true, 5);
  assert.equal(p.trophies, 0);
});

test('ten quick matches preserve progress, tutorial and road rewards pay only once', t => {
  const p = freshProfile(t);
  const prize = {coins: 150, chest: 'bronze'};
  assert.equal(p.finishTutorial(prize), true);
  assert.equal(p.finishTutorial(prize), false);
  for (let i = 0; i < 10; i++) p.reward('medium', i % 2 === 0, i % 2 === 0 ? 5 : 2);
  assert.equal(p.trophies, 175);
  assert.ok(p.level > 1);
  assert.equal(p.claimTrophy('ar_sunset'), true);
  const saved = new Profile();
  assert.equal(saved.claimTrophy('ar_sunset'), false);
  assert.equal(saved.coins, p.coins);
  assert.equal(saved.level, p.level);
  assert.equal(saved.xp, p.xp);
});

test('all four styles occur and adaptive difficulty bands stay distinct', () => {
  const styles = new Set(CONFIG.blobs.map(b => styleFor(b.stats)));
  assert.deepEqual(styles, new Set(['balanced', 'attacker', 'defender', 'trickster']));
  let previous;
  for (const level of ['easy', 'medium', 'hard']) {
    const bot = new Bot(new Player(1), new Player(-1), {}, level);
    bot.adapt(-10, -0.6);
    if (previous) assert.ok(previous.reaction > bot.L.reaction && previous.error > bot.L.error);
    bot.adapt(10, 1);
    previous = bot.L;
  }
});

const noop = () => {};
const net = { minX: -0.08, maxX: 0.08, minY: 0, maxY: CONFIG.court.netHeight };
const dt = CONFIG.physics.fixedDt;
globalThis.window = { addEventListener: noop };

test('all heroes land on their own half and finish before serve', () => {
  for (const b of CONFIG.blobs) {
    assert.ok(entrances[b.id], b.id);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 180; i++) {
        const pose = entrancePose(b.id, i / 120, side, true);
        if (!pose) break;
        const { x, y, stretch, lean, turn, flip } = pose;
        assert.ok(Number.isFinite(x + y + stretch + lean + turn + flip));
        assert.ok(x * side >= 0 && Math.abs(x) <= 0.91 && y >= 0 && stretch > 0);
      }
      const landed = entrancePose(b.id, entrances[b.id][4], side);
      assert.ok(landed.landed && !landed.x && !landed.y);
      assert.equal(entrancePose(b.id, CONFIG.rules.countdown - 0.36, side), null);
    }
  }
});

test('impact effects expire and reuse their meshes', () => {
  const scene = new Scene(), fx = new Effects(scene);
  const count = scene.children.length;
  for (const kind of ['smash', 'perfect', 'block', 'clutch']) {
    fx.arrival(4, 1, 0xffa300, 'drop');
    fx.contact({ x: 2, y: 3, vx: -4, vy: 1, radius: 0.42 }, kind, false);
    fx.update(dt);
    assert.ok(fx.mesh.instanceMatrix.array.every(Number.isFinite));
  }
  for (let i = 0; i < 150; i++) fx.update(dt);
  assert.ok(fx.parts.every((p) => p.life <= 0));
  assert.ok(fx.rings.every((r) => !r.visible));
  assert.equal(scene.children.length, count);
});

test('Lava Ball costs one life per miss, wins at seven and resets', () => {
  const m = new Match();
  m.rule = 'lava';
  for (const [x, limit] of [[-2, 3], [2, 7]]) {
    m.reset();
    for (let i = 1; i <= limit; i++) {
      m.ballLanded(x, 2);
      assert.equal(m.update(2), i === limit ? 'over' : 'serve');
    }
    assert.equal(m.winner, x < 0 ? 1 : 0);
    assert.equal(m.scores[m.winner], limit);
  }
});

test('trailing side can tie on the last ball and win the golden serve', () => {
  const m = new Match();
  m.scores = [3, 2];
  assert.equal(m.update(80), 'lastBall');
  assert.equal(m.update(20), null);
  m.ballLanded(-1);
  assert.equal(m.update(2), 'goldenServe');
  assert.equal(m.server, 1);
  assert.equal(m.overtime, true);
  m.ballLanded(-1);
  assert.equal(m.update(2), 'over');
  assert.equal(m.winner, 1);
  m.reset();
  assert.equal(m.lastBall || m.overtime, false);
});

test('last ball can reverse a one point lead with a double', () => {
  const m = new Match();
  m.scores = [3, 2];
  m.update(80);
  m.ballLanded(-1, 2);
  assert.equal(m.update(2), 'over');
  assert.equal(m.winner, 1);
});

test('no extra serve once time expires with a lead', () => {
  const m = new Match();
  m.scores = [5, 4];
  assert.equal(m.update(80, false), 'over');
  m.reset();
  assert.equal(m.update(80), 'overtime');
});

test('target returns impact position and clears the previous shot', () => {
  const scene = new Scene(), b = new Ball(scene), t = new TargetPractice(scene);
  t.start();
  const x = t.x, y = t.y;
  b.reset(x);
  b.y = y;
  b.shot = { heavy: true };
  assert.deepEqual(t.update(dt, b), { x, y: y + Math.sin(dt * 3.2) * 0.28 });
  assert.equal(b.shot, null);
  assert.equal(b.x, b.prevX);
  assert.equal(t.hits, 1);
});

test('reset clears key taps and freeze escape count', () => {
  const input = new Input();
  input.press('Space');
  input.press('Enter');
  input.clearAll();
  assert.equal(input.get(0, true).mash, 0);
  assert.equal(input.down.size + input.pressed.size, 0);
});

test('no attacks across the net or during serve hold', () => {
  const p = new Player(-1), b = new Ball(new Scene());
  p.x = p.maxX;
  b.reset(-1);
  b.y = p.capsuleTop;
  assert.equal(p.smash(b), false);
  b.hold = 0;
  b.x = 0.7;
  assert.equal(p.smash(b), false);
  b.x = -0.7;
  assert.equal(p.smash(b), true);
  assert.equal(p.airTouch(b), false);
});

test('near-net trajectory stays within the camera height', () => {
  const b = new Ball(new Scene());
  for (const x of [0.15, 0.4, 0.7, 1.2, 4]) {
    b.reset(x);
    b.y = 3.1;
    aimShot(b, 1, 5.8, 0, { clear: 2.65 });
    assert.ok(b.y + Math.max(0, b.vy) ** 2 / (-2 * CONFIG.physics.gravity * b.gravityScale) <= 8.401);
  }
});

test('assist only nudges a close ball when the player releases movement', () => {
  const p = new Player(-1), b = new Ball(new Scene());
  b.reset(p.x + 0.6);
  Object.assign(b, { hold: 0, vy: -2, y: 3 });
  assert.ok(footwork(p, b, net, {}) > 0);
  assert.equal(footwork(p, b, net, { left: true }), 0);
  b.x = p.x + 2;
  assert.equal(footwork(p, b, net, {}), 0);
});

for (const touch of [false, true]) test('guided movement, dig and jump reach a live match via ' + (touch ? 'single tap' : 'keyboard'), () => {
  const element = () => ({
    classList: { toggle: noop, remove: noop, add: noop }, dataset: {},
    appendChild: noop, addEventListener: noop, querySelector: () => ({}), remove: noop,
  });
  globalThis.document = { body: element(), createElement: element };
  const scene = new Scene(), p = new Player(-1), b = new Ball(scene);
  const g = {
    view: { scene }, profile: { isNew: true }, menu: { portraits: {} }, match: new Match(),
    input: new Input(), players: [p, new Player(1)], ball: b, sound: noop,
    fx: { confetti: noop, dust: noop }, controllers: [], botController: noop, showScores: noop, serve: noop,
  };
  g.touch = touch;
  const tut = new Tutorial(g);
  const seen = new Set();
  for (let t = 0; t < 2400 && tut.drill; t++) {
    seen.add(tut.id);
    if (tut.id === 'move') g.input.press('KeyD');
    else g.input.release('KeyD');
    if (tut.frozen) {
      g.input.press(touch ? 'TouchAction' : 'Space');
      if (touch) g.input.release('TouchAction');
    }
    const step = dt * tut.tick();
    if (!step) continue;
    const a = tut.controls();
    if (tut.id !== 'jump') g.input.release('Space');
    if (a.action) p.pressSmart(a, b, touch);
    p.holdSmart(a, b, 0);
    p.step(step, a);
    if (a.smartDig) p.queueSmartDig(b, 0);
    p.updateDig(step, b);
    if (a.smash) p.queueSmash(0);
    p.updateSmash(step, b);
    b.step(step, net, g.players, {});
    tut.see(p.events);
    p.events.length = 0;
    tut.update(step);
  }
  assert.deepEqual([...seen], ['move', 'dig', 'jump']);
  assert.equal(tut.drill, null);
  assert.equal(g.match.winScore, 3);
  tut.stop();
});

test('the game starts in English and every language has every text', async () => {
  const { DEFAULT_LANG, LANGS, L, T, setLang, leagueShort, ballName } = await import('../src/core/i18n.js');
  assert.equal(DEFAULT_LANG, 'en');
  const all = await Promise.all(Object.keys(LANGS).filter((l) => l !== 'en' && l !== 'tr')
    .map(async (l) => [l, (await import(`../src/lang/${l}.js`)).default]));
  const keys = Object.keys(all[0][1]).sort();
  for (const [lang, words] of all) {
    assert.deepEqual(Object.keys(words).sort(), keys, lang);
    for (const [en, to] of Object.entries(words)) for (const n of to.match(/\{\d\}/g) ?? []) assert.ok(en.includes(n), `${lang}: ${en}`);
  }
  setLang('de');
  assert.equal(L('OYNA', 'PLAY'), 'SPIELEN');
  assert.equal(T('250 COINS'), '250 MÜNZEN');
  assert.equal(T('Use your super 3 times'), 'Nutze deinen Super 3-mal');
  assert.equal(T('👑 ROYAL'), '👑 KÖNIGLICH');
  assert.equal(T('not in the list'), 'not in the list');
  assert.equal(leagueShort({ id: 'lg_gold', name: 'GOLD LEAGUE' }), 'GOLD');
  assert.equal(ballName({ id: 'none', name: '🏐 CLASSIC' }), '🏐 KLASSISCH');
  setLang('tr');
  assert.equal(L('OYNA', 'PLAY'), 'OYNA');
  setLang('en');
});

test('on CrazyGames the game opens in the language of the player until they pick one', async () => {
  const keep = {};
  globalThis.localStorage = { getItem: (k) => keep[k] ?? null, setItem: (k, v) => { keep[k] = String(v); } };
  try {
    const { followSite, LANG } = await import('../src/core/i18n.js');
    assert.equal(LANG, 'en');
    for (const [locale, restart, lang] of [[undefined, false, undefined], ['ja-JP', false, 'en'], ['en-US', false, 'en'],
      ['pt-BR', true, 'pt'], ['de', true, 'de'], ['es_MX', true, 'es'], ['tr-TR', true, 'tr']]) {
      assert.equal(followSite(locale), restart, locale);
      assert.equal(keep.blobVolleySiteLang, lang);
    }
    let restarts = 0;
    const sdk = { init: async () => {}, game: { settings: {}, loadingStart() {} }, user: { systemInfo: { locale: 'fr-FR' } } };
    for (const loaded of [false, true]) { // a game that is open already does not start again
      const platform = new Platform();
      platform.restart = () => { restarts++; };
      platform.loaded = loaded;
      await platform.attach(sdk);
    }
    assert.equal(restarts, 1);
    keep.blobVolleyLang = 'en'; // picked by hand
    assert.equal(followSite('fr-FR'), false);
  } finally { delete globalThis.localStorage; }
});
