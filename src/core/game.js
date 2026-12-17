import { CONFIG } from '../config/config.js';
import { createView } from './view.js';
import { startLoop } from './loop.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { Sfx } from './audio.js';
import { loadSetup, saveSetup, blobById, arenaById, randomOther } from './setup.js';
import * as feedback from './feedback.js';
import { fillPower, trySuper, updateSupers, clearTimers } from './supers.js';
import { Profile } from './profile.js';
import { startTournament, roundOver } from './tournament.js';
import { startTower, floorOver, cardMods } from './tower.js';
import { Tutorial, TUTORIAL_SETUP, TUTORIAL_REWARD } from './tutorial.js';
import { kitFor, trainingMods, KIT_RULES, RIVAL_LEVEL_GAP, RIVAL_TRAINING, TOWER } from '../config/powers.js';
import { matchReward, rewardHtml, track } from './progress.js';
import { ArenaEvents } from './arenaEvents.js';
import { L, eventName } from './i18n.js';
import { createCourt } from '../entities/court.js';
import { Net } from '../entities/net.js';
import { Player } from '../entities/player.js';
import { PlayerView } from '../entities/playerView.js';
import { Ball } from '../entities/ball.js';
import { Effects } from '../entities/effects.js';
import { Flame } from '../entities/flame.js';
import { Ceremony } from '../entities/ceremony.js';
import { PowerUps } from '../entities/powerups.js';
import { TargetPractice } from '../entities/targetMode.js';
import { Bot } from '../ai/bot.js';
import { Hud } from '../ui/hud.js';
import { Menu } from '../ui/menu.js';
import { renderPortraits } from '../ui/portraits.js';
import { createTouchControls } from '../ui/touch.js';

const M = CONFIG.models;
const AGAIN_KEYS = ['Space', 'Enter'];

// Wires everything together: entities, match flow (1v1 & 2v2 Team), controllers, UI.
export class Game {
  constructor(container, models) {
    this.models = models;
    this.view = createView(container);
    const { scene } = this.view;

    this.court = createCourt(scene, models);
    this.net = new Net(scene);
    this.players = [];
    this.views = [];
    this.blobs = [];
    this.teamColors = [0x3fa9e0, 0xf39a2b];
    this.setRosterSize(2);

    this.ball = new Ball(scene, models);
    this.fx = new Effects(scene);
    this.flame = new Flame(scene);
    this.ceremony = new Ceremony(scene, models[M.trophy]);
    this.items = new PowerUps(scene);
    this.targets = new TargetPractice(scene);
    this.arenaEvents = new ArenaEvents();
    this.rally = 0;
    this.rallySide = 0;
    this.slowMo = 0;
    this.emoteCd = [0, 0, 0, 0];
    this.bossRound = false;
    this.input = new Input();
    this.match = new Match();
    this.sfx = new Sfx();
    this.hud = new Hud({
      again: () => this.again(),
      menu: () => this.openMenu(),
      openChest: () => this.menu.openPanel('chests'),
      mute: () => this.toggleMute(),
      music: () => this.toggleMusic(),
      emote: (em) => this.triggerEmote(0, em),
      pause: () => this.togglePause(),
      resume: () => this.setPaused(false),
      // In the Tower a restart would undo a defeat, so it starts a new climb instead.
      restart: () => {
        this.setPaused(false);
        if (this.tutorial) this.startTutorial();
        else if (this.tower) startTower(this, this.tower.setup);
        else this.restart();
      },
    });
    this.hud.setMuted(this.sfx.muted);
    this.hud.setMusicOff(this.sfx.musicOff);
    this.paused = false;
    this.overDelay = 0;
    const QUICK_EMOTES = { Digit1: '😎', Digit2: '🔥', Digit3: '😂', Digit4: '👏' };
    addEventListener('keydown', (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if (e.code === 'KeyM') this.toggleMute();
      if (QUICK_EMOTES[e.code] && this.mode !== 'demo' && !this.paused && this.match.state !== 'over') {
        this.triggerEmote(0, QUICK_EMOTES[e.code]);
      }
      if ((e.code === 'Escape' || e.code === 'KeyP')
        && !document.querySelector('.panel-wrap')
        && this.menu.root.classList.contains('hidden')) {
        this.togglePause();
      }
    });
    const autoPause = () => {
      if (this.mode !== 'demo' && !this.intro && this.match.state !== 'over' && !this.paused) this.setPaused(true);
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        autoPause();
        this.sfx.ctx?.suspend?.();
      } else if (!this.paused) {
        this.sfx.ctx?.resume?.();
      }
    });
    window.addEventListener('blur', autoPause);

    this.profile = new Profile();
    this.setup = loadSetup();
    this.blobModels = Object.fromEntries(CONFIG.blobs.map((b) => [b.id, models[b.model]]));
    this.menu = new Menu({
      portraits: renderPortraits(this.blobModels),
      models: this.blobModels,
      allModels: this.models,
      setup: this.setup,
      profile: this.profile,
      sfx: this.sfx,
      onSyncAudio: () => {
        this.hud.setMuted(this.sfx.muted);
        this.hud.setMusicOff(this.sfx.musicOff);
      },
      onPreview: (s) => this.applySetup(s),
      onStart: (mode, s) => this.startMatch(mode, s),
      onTutorial: () => this.startTutorial(),
      sound: (name) => this.sfx.play(name),
      randomRival: randomOther,
    });
    this.touch = createTouchControls(this.input);

    this.freeze = 0;
    this.applySetup(this.setup);
    this.view.warmUp();
    this.openMenu();
  }

  // Create 1 player (Target Smash), 2 players (1v1), or 4 players (2v2).
  setRosterSize(count) {
    if (this.players.length === count) return;
    this.views.forEach((v) => v.dispose());
    const specs = count === 1
      ? [[-1, -CONFIG.player.startX]]
      : count === 4
        ? [[-1, -2.3], [-1, -5.5], [1, 2.3], [1, 5.5]]
        : [[-1, -CONFIG.player.startX], [1, CONFIG.player.startX]];
    this.players = specs.map(([side, sx]) => new Player(side, sx));
    this.views = this.players.map((p) => new PlayerView(this.view.scene, p));
  }

  triggerEmote(idx, emoji) {
    if ((this.emoteCd[idx] ?? 0) > 0 || !this.players[idx]) return;
    this.emoteCd[idx] = 1.4;
    this.hud.emote(idx, emoji);
    if (this.mode !== 'demo') this.sound('emote');
  }

  botEmote(idx, emoji) {
    if ((this.emoteCd[idx] ?? 0) > 0) return;
    this.emoteCd[idx] = 3.2;
    this.hud.emote(idx, emoji);
  }

  start() {
    const { fixedDt, maxFrameDt } = CONFIG.physics;
    startLoop((dt) => this.step(dt), (a, dt) => this.render(a, dt), fixedDt, maxFrameDt);
  }

  // Merge lazy-loaded models (9 themed heroes, extra 3D balls, themed arena props, trophy).
  mergeModels(extra) {
    Object.assign(this.models, extra);
    if (extra[M.trophy]) this.ceremony.setTrophyModel(extra[M.trophy]);
    this.ball.setModels(extra);
    this.court.syncProps(this.models);
    this.court.setScore(this.match.scores, this.hud.colors);

    const newBlobs = {};
    for (const b of CONFIG.blobs) {
      if (extra[b.model] && !this.blobModels[b.id]) {
        this.blobModels[b.id] = extra[b.model];
        newBlobs[b.id] = extra[b.model];
      }
    }
    const extraPortraits = Object.keys(newBlobs).length ? renderPortraits(newBlobs) : null;
    this.menu.mergeAssets(extra, extraPortraits);

    this.views.forEach((v) => { v.model = null; });
    this.applySetup(this.setup);
    if (this.menu.pick?.visible) this.menu.pick.refresh();
  }

  applySetup(s) {
    if (this.mode === 'tutorial') s = TUTORIAL_SETUP; // always the same hero, rival and beach
    const is2v2 = this.mode === '2v2';
    const isTargets = this.mode === 'targets';
    this.setRosterSize(isTargets ? 1 : is2v2 ? 4 : 2);

    if (isTargets) {
      this.team2v2 = null;
      this.blobs = [blobById(s.p1)];
    } else if (is2v2) {
      const p1 = blobById(s.p1);
      const pool = CONFIG.blobs.filter((b) => b.id !== p1.id).sort(() => Math.random() - 0.5);
      const ally = this.team2v2?.ally ?? pool[0];
      const r1 = this.team2v2?.r1 ?? blobById(s.p2);
      const r2 = this.team2v2?.r2 ?? pool.find((b) => b.id !== ally.id && b.id !== r1.id) ?? pool[1];
      this.team2v2 = { ally, r1, r2 };
      this.blobs = [p1, ally, r1, r2];
    } else {
      this.team2v2 = null;
      this.blobs = [blobById(s.p1), blobById(s.p2)];
    }

    const ballSkin = this.profile.owns(s.ball) ? s.ball : 'none';
    this.ball.setSkin(ballSkin);

    const aura1 = this.profile.owns(s.aura1) ? s.aura1 : 'none';
    const aura2 = this.mode === '2p' && this.profile.owns(s.aura2) ? s.aura2 : 'none';

    this.blobs.forEach((b, i) => {
      const p = this.players[i];
      const isBoss = this.bossRound && i === 1;
      const { level, kit, extra } = this.kitOf(b, i, s);
      const aura = i === 0 ? aura1 : isBoss ? (b.id === 'king' ? 'aura_royal' : 'aura_fire') : (this.mode === '2p' && i === 1 ? aura2 : 'none');
      this.views[i].setModel(this.models[b.model], b.color, aura);
      p.setKit(kit);
      p.setStats(b.stats, (level - 1) * CONFIG.upgrades.statBonus + extra + (isBoss ? 0.6 : 0));
    });

    const teamCaptains = isTargets
      ? [this.blobs[0], { name: L('HEDEFLER', 'TARGETS'), color: 0xfacc15 }]
      : is2v2 ? [this.blobs[0], this.blobs[2]] : [this.blobs[0], this.blobs[1]];
    this.teamColors = teamCaptains.map((b) => b.color);
    this.hud.setPlayers(teamCaptains, this.mode === '2p');
    const arena = arenaById(s.arena);
    this.arenaGravMul = arena.gravMul ?? 1;
    this.view.setArena(arena);
    this.court.setScore(this.match.scores, this.hud.colors);
    this.court.setArena(arena);
  }

  // Hero level and kit (passive, talent, evolution, trainings, Tower cards) of player i.
  // Bots are built from your own progress, but always stay behind it.
  kitOf(blob, i, setup) {
    if (this.mode === 'demo' || this.mode === 'tutorial' || !this.mode) return { level: 1, extra: 0, kit: kitFor(blob.id, 1) };
    if (this.mode === '2p') {
      const level = KIT_RULES.twoPlayerLevel;
      return { level, extra: 0, kit: kitFor(blob.id, level, this.profile.talent(blob.id)) };
    }
    const mine = this.profile.blobLevel(setup.p1);
    const mods = (share) => trainingMods(this.profile.trainings, share);
    if (i === 0) {
      const cards = this.tower ? cardMods(this.tower.cards) : null;
      return { level: mine, extra: 0, kit: kitFor(blob.id, mine, this.profile.talent(blob.id), mods(1), cards) };
    }
    const ally = this.players[i].team === 0;
    const floor = this.tower?.floor;
    const gap = ally ? 1 : RIVAL_LEVEL_GAP[this.mode] ?? 2;
    const level = floor ? TOWER.rivalLevel(floor)
      : Math.max(1, Math.min(KIT_RULES.max, mine - gap + (this.bossRound ? 1 : 0)));
    const talent = Math.random() < 0.5 ? 'a' : 'b';
    return {
      level,
      extra: floor ? TOWER.extraStats(floor) : 0,
      kit: kitFor(blob.id, level, talent, mods(RIVAL_TRAINING[this.mode] ?? 0.25)),
    };
  }

  // The playable lessons (core/tutorial.js): on the very first visit, or from the lobby.
  startTutorial() {
    this.endTutorial();
    this.menu.leave();
    this.targets.stop();
    this.tower = null;
    this.tour = null;
    this.team2v2 = null;
    this.bossRound = false;
    this.items.enabled = false;
    this.mode = 'tutorial';
    this.match.rule = 'points';
    this.applySetup(TUTORIAL_SETUP);
    this.controllers = [() => this.tutorial.controls(), () => ({})];
    this.onAgain = () => this.openMenu();
    this.hud.setVisible(true);
    this.restart();
    this.countdown = 0;
    this.arenaEvents.enabled = false;
    this.tutorial = new Tutorial(this);
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
  }

  endTutorial() {
    this.tutorial?.stop();
    this.tutorial = null;
  }

  startMatch(mode, setup) {
    this.endTutorial();
    saveSetup(setup);
    this.items.enabled = setup.powerups;
    this.arenaEvents.enabled = setup.powerups;
    this.onAgain = null;
    this.team2v2 = null;
    this.bossRound = false;
    this.tower = null;
    if (mode === 'tournament') { startTournament(this, setup); return; }
    this.tour = null;
    this.targets.stop();
    if (mode === 'tower') {
      startTower(this, setup);
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
      return;
    }
    if (mode === 'targets') {
      this.match.rule = 'time';
      this.match.duration = 30;
      this.match.winScore = 999;
      this.items.enabled = false;
      this.arenaEvents.enabled = false;
      this.mode = 'targets';
      this.applySetup(setup);
      this.controllers = [() => this.input.get(0, true)];
      this.targets.start();
      this.hud.setVisible(true);
      this.restart();
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
      return;
    }
    this.match.rule = setup.rule ?? 'time';
    this.match.duration = CONFIG.rules.matchTime;
    this.match.winScore = CONFIG.rules.winScore;
    this.mode = mode;
    this.applySetup(setup);

    if (mode === '2v2') {
      const [p1, ally, r1, r2] = this.players;
      this.controllers = [
        () => this.input.get(0, true),
        this.botController(1, 'medium', r1, { ally: p1, isSetter: true }),
        this.botController(2, 'medium', p1, { ally: r2 }),
        this.botController(3, 'medium', p1, { ally: r1 }),
      ];
    } else {
      this.controllers = [
        () => this.input.get(0, mode !== '2p'),
        mode === '2p' ? () => this.input.get(1) : this.botController(1, mode, this.players[0]),
      ];
    }
    this.hud.setVisible(true);
    this.restart();
    window.CrazyGames?.SDK?.game?.gameplayStart?.();
  }

  openMenu() {
    window.CrazyGames?.SDK?.game?.gameplayStop?.();
    this.setPaused(false);
    this.targets.stop();
    this.sfx.stopMusic();
    this.ball.clearEffects();
    this.input.clearAll();
    this.touch?.reset();
    this.endTutorial();
    this.countdown = 0;
    this.hud.countdown('');
    this.mode = 'demo';
    this.tour = null;
    this.tower = null;
    this.bossRound = false;
    this.team2v2 = null;
    this.intro = false;
    this.onAgain = null;
    this.match.rule = 'points';
    this.match.winScore = CONFIG.rules.winScore;
    this.items.enabled = true;
    this.arenaEvents.enabled = false;
    this.arenaEvents.reset();
    this.rally = 0;
    this.applySetup(this.setup);
    this.controllers = [
      this.botController(0, 'medium', this.players[1]),
      this.botController(1, 'medium', this.players[0]),
    ];
    this.hud.hideOnboardHints();
    this.hud.setVisible(false);
    this.menu.show();
    this.restart();
  }

  setPaused(on) {
    if (this.paused === on) return;
    this.paused = on;
    if (on) {
      this.input.clearAll();
      this.touch?.reset();
      window.CrazyGames?.SDK?.game?.gameplayStop?.();
    } else if (this.mode !== 'demo') {
      window.CrazyGames?.SDK?.game?.gameplayStart?.();
    }
    document.body.classList.toggle('paused', on);
    this.hud.setPaused(on);
  }

  togglePause() {
    if (this.mode === 'demo' || this.intro || this.match.state === 'over') return;
    this.setPaused(!this.paused);
  }

  showScores() {
    this.hud.setScores(this.match.scores);
    this.court.setScore(this.match.scores, this.hud.colors);
  }

  again() {
    (this.onAgain ?? (() => this.restart()))();
  }

  toggleMute() {
    this.hud.setMuted(this.sfx.toggleMute());
  }

  toggleMusic() {
    this.hud.setMusicOff(this.sfx.toggleMusic());
  }

  stepCountdown(dt) {
    const before = Math.ceil(this.countdown);
    this.countdown -= dt;
    const n = Math.ceil(this.countdown);
    if (n !== before || !this.hud.countEl.textContent) {
      this.hud.countdown(n > 0 ? String(n) : L('BAŞLA!', 'GO!'));
      this.sound(n > 0 ? 'tick' : 'go');
    }
    if (n <= 0) {
      this.input.clearPressed();
      setTimeout(() => this.hud.countdown(''), 600);
    }
  }

  sound(name) {
    if (this.mode !== 'demo') this.sfx.play(name);
  }

  botController(i, level, opp, opts = {}) {
    const bot = new Bot(this.players[i], opp, this.net, level, this.blobs[i]?.super ?? null, opts);
    return (dt) => bot.input(dt, this.ball);
  }

  restart() {
    this.setPaused(false);
    this.ceremony.stop();
    this.items.reset();
    const theme = arenaById(this.setup.arena).theme ?? 'beach';
    this.arenaEvents.enabled = this.mode !== 'demo' && !!this.setup.powerups;
    this.arenaEvents.reset(theme);
    this.ball.clearEffects();
    this.players.forEach((p) => p.startMatch());
    if (this.bossRound && this.players[1]) this.players[1].addEffect('size', 'big', 1.18, 999);
    this.input.clearPressed();
    this.touch?.reset();
    this.match.reset();
    this.matchStats = { perfects: 0, clutches: 0, maxRally: 0, smashes: 0, blocks: 0, aces: 0 };
    if (this.mode === 'targets') this.targets.start();
    this.showScores();
    this.serve();
    this.countdown = this.mode === 'demo' ? 0 : CONFIG.rules.countdown;
    if (this.mode !== 'demo') {
      this.sfx.startMusic(theme);
      this.maybeShowHints();
    } else {
      this.sfx.stopMusic();
    }
  }

  maybeShowHints() {
    if (this.touch || this.mode === 'tutorial') return;
    try {
      const seen = Number(localStorage.getItem('blobVolleyHints') || 0);
      if (seen < 2) {
        localStorage.setItem('blobVolleyHints', String(seen + 1));
        this.hud.showOnboardHints();
      }
    } catch { /* ignore storage errors */ }
  }

  serve() {
    clearTimers(this);
    this.rally = 0;
    this.rallySide = 0;
    this.players.forEach((p) => p.reset());
    const side = this.mode === 'targets' ? -1 : (this.match.server === 0 ? -1 : 1);
    this.ball.reset(side * CONFIG.player.startX);
    this.hud.hideBanner();
  }

  step(dt) {
    if (this.intro || this.paused) return;
    for (let i = 0; i < this.emoteCd.length; i++) if (this.emoteCd[i] > 0) this.emoteCd[i] -= dt;
    if (this.match.state === 'over') {
      if (this.mode === 'demo') this.restart();
      else {
        this.overDelay = Math.max(0, this.overDelay - dt);
        if (this.overDelay <= 0 && AGAIN_KEYS.some((k) => this.input.consume(k))) this.again();
        else this.ceremony.update(dt);
      }
      return;
    }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    if (this.countdown > 0) { this.stepCountdown(dt); return; }
    if (this.tutorial) {
      dt *= this.tutorial.tick();
      if (dt <= 0) return; // time stands still until the button is pressed
    }
    if (this.slowMo > 0) {
      this.slowMo -= dt;
      dt *= 0.28;
    }

    const gravMul = (this.arenaGravMul ?? 1) * (this.arenaEvents.lowGrav ? 0.72 : 1);
    const env = { windX: this.arenaEvents.windX, slippery: this.arenaEvents.slippery, gravMul };
    this.players.forEach((p, i) => {
      const input = this.controllers[i](dt);
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      // The one big button (Space / touch): jump, dig or smash, whatever the moment asks for.
      if (input.action) p.pressSmart(input, this.ball);
      p.holdSmart(input, this.ball, dir * -p.side);
      if (p.frozen && input.mash) {
        p.breakFree(input.mash * CONFIG.powerups.mash);
        this.sound('crack');
        this.fx.sparks(p.x, p.y + 1, 0xbfefff);
      }
      p.step(dt, input, env);
      if (input.dig) p.queueDig(input.digDir ?? dir, !!input.setPass);
      if (input.smartDig) p.queueSmartDig(this.ball, dir);
      p.updateDig(dt, this.ball);
      if (input.smash) p.queueSmash(input.aim ?? dir * -p.side, input.smashMul ?? 1);
      const rivals = this.players.filter((o) => o.side !== p.side);
      p.updateSmash(dt, this.ball, rivals);
      if (this.match.state === 'play' && input.super
        && trySuper(this, i, dir * -p.side) === 'super' && i === 0) {
        track(this, 'supers');
        this.tutorial?.see(['super']);
      }
    });
    if (this.match.state === 'play') updateSupers(this, dt);

    const prevTouchSide = this.ball.lastTouch?.side ?? 0;
    this.ball.step(dt, this.net, this.players, env);
    const curTouchSide = this.ball.lastTouch?.side ?? 0;
    if (this.match.state === 'play' && curTouchSide && curTouchSide !== this.rallySide) {
      this.rallySide = curTouchSide;
      this.rally++;
      if (this.matchStats && this.rally > this.matchStats.maxRally) this.matchStats.maxRally = this.rally;
      if (this.rally === 5 && this.mode !== 'demo') {
        this.sound('fever');
        this.hud.flash('#ff8a1f');
        const at = this.view.toScreen(0, 4.8);
        this.hud.toast(L('🔥 ATEŞLİ RALLİ · 2x SAYI!', '🔥 RALLY FEVER · 2x PTS!'), '#ffcc2e', at.x, at.y);
        track(this, 'rally');
      }
    }
    if (this.rally >= 5 && this.ball.hot < 0.25) this.ball.hot = 0.25;

    if (this.match.state === 'play' && this.mode !== 'demo') {
      const started = this.arenaEvents.update(dt, this.ball);
      if (started) {
        this.sound('event');
        const at = this.view.toScreen(0, 5.2);
        this.hud.toast(`${started.icon} ${eventName(this.arenaEvents.theme, started.id, started.name)}!`, started.color, at.x, at.y);
      }
    }
    if (this.ball.netHit) this.sound('net');
    if (this.ball.shieldSave) {
      this.sound('shield');
      this.fx.sparks(this.ball.x, this.ball.y, 0xffd54f);
      this.fx.ring(this.ball.x, this.ball.y);
      const at = this.view.toScreen(this.ball.x, 1.8);
      this.hud.toast(L('👑 KALKAN KURTARDI!', '👑 SHIELD SAVE!'), '#ffd54f', at.x, at.y);
    }
    if (this.ball.wallBlock) {
      this.sound('shield');
      this.fx.sparks(this.ball.x, this.ball.y, 0x93c5fd);
      this.fx.ring(this.ball.x, this.ball.y);
      this.view.shake(CONFIG.fx.smashShake * 0.9);
      const at = this.view.toScreen(this.ball.x, this.ball.y + 0.6);
      this.hud.toast(L('🛡️ DEMİR DUVAR!', '🛡️ IRON WALL!'), '#93c5fd', at.x, at.y);
    }

    if (this.ball.wallBroken) {
      this.sound('crack');
      this.sound('smash');
      this.fx.sparks(this.ball.x, this.ball.y, 0x93c5fd);
      this.view.shake(CONFIG.fx.smashShake * 1.6);
      const at = this.view.toScreen(this.ball.x, this.ball.y + 0.6);
      this.hud.toast(L('💥 DUVAR KIRILDI!', '💥 WALL BROKEN!'), '#fca5a5', at.x, at.y);
    }
    if (this.ball.warped) {
      this.sound('tip');
      this.fx.ring(this.ball.x, this.ball.y);
      this.fx.sparks(this.ball.x, this.ball.y, 0xc084fc);
    }

    if (this.match.state === 'play') fillPower(this, dt);
    this.tutorial?.see(this.players[0].events);
    feedback.playerEvents(this);
    if (this.tutorial?.drill) { this.tutorial.update(dt); return; }

    if (this.match.state === 'play') {
      const got = this.items.update(dt, this.ball, this.players);
      if (got) {
        feedback.powerUp(this, got);
        if (got.collector === this.players[0]) track(this, 'bubbles');
      }
    }

    // 30s Target Smash mini-game: hitting bullseye rings pays instant coins & feeds a fresh ball!
    if (this.mode === 'targets') {
      if (this.targets.update(dt, this.ball)) {
        this.match.scores[0]++;
        this.profile.add(15);
        this.showScores();
        this.sound('point');
        this.fx.sparks(this.targets.x, this.targets.y, 0xfacc15);
        this.fx.ring(this.targets.x, this.targets.y);
        const at = this.view.toScreen(this.players[0].x, 2.2);
        this.hud.toast('🎯 +15 🪙!', '#ffcc2e', at.x, at.y);
      }
      if (this.ball.landed) {
        this.fx.dust(this.ball.x, 1.0);
        this.sound('sand');
        // Instant toss reset on miss so player never waits!
        this.ball.reset(-CONFIG.player.startX);
        this.ball.hold = 0.25;
      }
      this.match.timeLeft = Math.max(0, this.match.timeLeft - dt);
      if (this.match.timeLeft <= 0) {
        this.match.state = 'over';
        this.onMatchOver(0);
      }
      return;
    }

    if (this.ball.landed) {
      this.fx.dust(this.ball.x, 1.3);
      if (this.ball.hot > 0) this.flame.blast(this.ball.x, 0.3);
      this.sound('sand');
      const pts = (this.rally >= 5 || this.arenaEvents.doubleScore) ? 2 : 1;
      const striker = this.ball.lastTouch;
      const scorer = this.match.ballLanded(this.ball.x, pts);
      if (scorer !== null && this.mode !== 'demo') feedback.point(this, scorer, pts);
      if (scorer !== null) {
        // Only one side touched the ball and it came down on the other: ace.
        if (this.rally === 1 && striker && striker.team === scorer) {
          striker.power = Math.min(1, striker.power + CONFIG.supers.fillAce + striker.mod('aceFill'));
          if (this.mode !== 'demo') feedback.ace(this, striker);
        }
        this.players.forEach((p) => {
          if (p.team !== scorer) p.power = Math.min(1, p.power + p.mod('concedeFill'));
        });
      }
      if (scorer === 0) track(this, 'points', pts);
      this.rally = 0;
      this.rallySide = 0;
    }

    const event = this.match.update(dt);
    if (event === 'tick') this.sound('tick');
    if (event === 'overtime') {
      this.sound('super');
      this.hud.flash('#ffcc2e');
      this.hud.countdown(L('⚡ ALTIN SAYI!', '⚡ GOLDEN POINT!'));
      setTimeout(() => this.hud.countdown(''), 1100);
    }
    if (event === 'serve') this.serve();
    if (event === 'over' && this.mode !== 'demo') this.onMatchOver(this.match.winner);
  }

  onMatchOver(winner) {
    window.CrazyGames?.SDK?.game?.gameplayStop?.();
    const vsBot = this.mode !== '2p';
    this.setPaused(false);
    this.items.remove();
    this.targets.stop();
    this.ball.clearEffects();
    this.players.forEach((p) => p.clearEffects());
    this.input.clearPressed();
    this.overDelay = 0.5;
    if (this.tutorial) {
      const first = this.profile.finishTutorial(TUTORIAL_REWARD);
      this.endTutorial();
      window.CrazyGames?.SDK?.game?.happytime?.();
      const { coins, chest } = TUTORIAL_REWARD;
      this.hud.gameOver(0, true, `${first ? rewardHtml({ coins, xp: 0, levelUp: 0, chest }, this.profile.level) : ''}
        <p class="tut-end">${first
    ? L('Bu altınla ilk yükseltmeni yap: KAHRAMANLAR ▸ GÜÇLER', 'Spend it on your first upgrade: HEROES ▸ POWERS')
    : L('Artık hazırsın, sahaya çık!', 'You are ready, hit the court!')}</p>`, {
        title: winner === 0 ? L('🎓 MEZUN OLDUN!', '🎓 YOU GRADUATED!') : L('🎓 ÖĞRENDİN, SIRA SENDE!', '🎓 LESSON LEARNED!'),
        scores: [...this.match.scores],
        buttons: [['menu', L('HADİ BAŞLAYALIM ▶', "LET'S PLAY ▶")]],
      });
    } else if (this.mode === 'targets') {
      const hits = this.match.scores[0];
      const earned = hits * 15;
      if (hits > 0) window.CrazyGames?.SDK?.game?.happytime?.();
      this.hud.gameOver(0, true, `<div class="sum-rewards"><div class="sum-pill coin">🎯 ${hits} ${L('HEDEF', 'TARGETS')} · +${earned}</div></div>`, {
        title: L('🎯 SÜRE DOLDU!', '🎯 TIME UP!'),
      });
    } else if (this.tower) {
      const { reward, opts } = floorOver(this, winner === 0);
      if (winner === 0) window.CrazyGames?.SDK?.game?.happytime?.();
      this.hud.gameOver(winner, true, reward, { ...opts, scores: [...this.match.scores], stats: this.matchStats });
    } else if (this.tour) {
      const { reward, opts } = roundOver(this, winner === 0);
      if (winner === 0) window.CrazyGames?.SDK?.game?.happytime?.();
      this.hud.gameOver(winner, true, reward, {
        ...opts,
        scores: [...this.match.scores],
        stats: this.matchStats,
        hasChest: winner === 0 && this.profile.totalChests > 0,
      });
    } else {
      const r = matchReward(this, winner === 0);
      if (winner === 0) window.CrazyGames?.SDK?.game?.happytime?.();
      if (r.levelUp) this.hud.showLevelUp(this.profile.level);
      this.hud.gameOver(winner, vsBot, rewardHtml(r, this.profile.level), {
        scores: [...this.match.scores],
        stats: vsBot ? this.matchStats : null,
        hasChest: !!r.chest,
      });
    }
    this.sound(this.mode !== 'targets' && vsBot && winner === 1 ? 'lose' : 'win');
    this.ceremony.start(this.players, this.views, this.ball, this.mode === 'targets' ? 0 : winner, {
      fx: this.fx,
      sound: (name) => this.sound(name),
    });
  }

  render(alpha, dt) {
    const b = this.ball;
    const animDt = this.paused ? 0 : dt;
    feedback.frameParticles(this);
    feedback.hudEffects(this);
    this.views.forEach((v) => v.update(animDt, alpha, b.x));
    const ring = (this.touch ? CONFIG.ball.ringModesTouch : CONFIG.ball.ringModes).includes(this.mode);
    b.render(alpha, ring && this.match.state === 'play' ? this.net : null, animDt);
    this.items.render();
    this.touch?.setMove(this.players[0].smartMove(b), !this.players[0].onGround);
    const barOpen = this.match.state === 'play' ? this.players[0].power : 0;
    this.touch?.setSuper(barOpen >= 1 ? 'super' : barOpen >= CONFIG.supers.miniCost ? 'mini' : null);

    const rivalCap = this.players.find((p) => p.team === 1) ?? this.players[0];
    this.hud.setPower([this.players[0].power, this.mode === 'targets' ? 0 : rivalCap.power]);
    const timed = this.mode !== 'demo' && this.match.rule === 'time';
    this.hud.setClock(timed, this.match.timeLeft, this.match.overtime);
    this.hud.setRally(this.mode !== 'demo' && this.match.state === 'play' ? this.rally : 0);
    this.hud.setEvent(this.mode !== 'demo' && this.match.state === 'play' ? this.arenaEvents.active : null, this.arenaEvents.theme);
    this.hud.updateEmotes(animDt, (idx) => {
      const pl = this.players[idx];
      return pl ? this.view.toScreen(pl.x, pl.y + pl.height + 0.65) : null;
    });
    this.sfx.setMusicFast(timed && (this.match.overtime || this.match.timeLeft <= 10));

    [this.players[0], rivalCap].forEach((p, i) => {
      const human = i === 0 || this.mode === '2p';
      const show = human && p.power >= 1 && this.match.state === 'play' && !p.frozen;
      const key = i === 1 ? '↓' : this.touch ? L('SÜPER', 'SUPER') : (this.mode === '2p' ? 'S' : 'S/↓');
      this.hud.setReady(i, show ? this.view.toScreen(p.x, p.y + p.height + 0.5) : null, key);
    });

    this.fx.update(animDt);
    if (this.freeze <= 0) this.flame.update(animDt, b, this.players);
    this.net.update(animDt);
    this.court.update(animDt);

    const top = this.view.toScreen(b.x, b.y - b.radius);
    this.hud.ballMarker(top.y < 0 ? this.view.toScreen(b.x, 0).x : null);
    this.view.render(animDt);
  }
}
