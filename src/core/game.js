import { platform } from './platform.js';
import { Color } from 'three';
import { CONFIG } from '../config/config.js';
import { createView } from './view.js';
import { setFaceRenderer } from '../entities/liveFace.js';
import { startLoop } from './loop.js';
import { Input } from './input.js';
import { Match, LAVA } from './match.js';
import { Sfx } from './audio.js';
import { loadSetup, saveSetup, blobById, arenaById, randomOther } from './setup.js';
import * as feedback from './feedback.js';
import { fillPower, trySuper, updateSupers, clearTimers } from './supers.js';
import { Profile } from './profile.js';
import { startTournament, roundOver } from './tournament.js';
import { startTower, floorOver, cardMods } from './tower.js';
import { startStage, startDaily, startWeekly, startSeries, startLava, todaysMatch, twistEnv } from './special.js';
import { eventBallModels } from '../entities/eventBalls.js';
import { startOnline } from './online.js';
import { BossMoves } from './bossMoves.js';
import { Tutorial, TUTORIAL_SETUP, TUTORIAL_REWARD } from './tutorial.js';
import { kitFor, trainingMods, KIT_RULES, RIVAL_LEVEL_GAP, RIVAL_TRAINING, TOWER } from '../config/powers.js';
import { matchReward, matchMastery, rewardHtml, track } from './progress.js';
import { ArenaEvents } from './arenaEvents.js';
import { L, eventName } from './i18n.js';
import { PHONE } from './quality.js';
import { createCourt } from '../entities/court.js';
import { Net } from '../entities/net.js';
import { Player } from '../entities/player.js';
import { PlayerView } from '../entities/playerView.js';
import { Ball } from '../entities/ball.js';
import { Effects } from '../entities/effects.js';
import { Flame } from '../entities/flame.js';
import { Ceremony } from '../entities/ceremony.js';
import { Finale } from './finale.js';
import { PowerUps } from '../entities/powerups.js';
import { TargetPractice } from '../entities/targetMode.js';
import { Bot } from '../ai/bot.js';
import { controls, footwork } from './controls.js';
import { calm } from './calm.js';
import { Hud } from '../ui/hud.js';
import { readyCuts } from '../ui/superCut.js';
import { Menu } from '../ui/menu.js';
import { heroFaces } from '../ui/portraits.js';
import { createTouchControls } from '../ui/touch.js';

const M = CONFIG.models;
const AGAIN_KEYS = ['Space', 'Enter'];

// Team colors a player could mix up: close in hue, or both nearly gray and close in brightness.
function tooAlike(a, b) {
  const [p, q] = [a, b].map((c) => new Color(c).getHSL({}));
  const gray = (c) => c.s < 0.18 || c.l > 0.9 || c.l < 0.12;
  if (gray(p) || gray(q)) return gray(p) && gray(q) && Math.abs(p.l - q.l) < 0.3;
  const turn = Math.abs(p.h - q.h);
  return Math.min(turn, 1 - turn) < 0.05;
}

// Wires everything together: entities, match flow (1v1 & 2v2 Team), controllers, UI.
export class Game {
  constructor(container, models) {
    this.models = Object.assign(models, eventBallModels());
    this.view = createView(container);
    setFaceRenderer(this.view.renderer);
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
    this.slowCd = 0;    // until the next long slow motion
    this.timeScale = 1;
    this.emoteCd = [0, 0, 0, 0];
    this.bossRound = false;
    this.input = new Input();
    this.match = new Match();
    this.sfx = new Sfx();
    this.hud = new Hud({
      again: () => this.again(),
      menu: () => this.menu.swap(() => this.openMenu()),
      map: () => this.menu.swap(() => { this.openMenu(); this.menu.openPanel('story'); }),
      week: () => this.menu.swap(() => { this.openMenu(); this.menu.openPanel('weekly'); }),
      friend: (b) => this.online?.befriend(b),
      openChest: () => this.menu.openPanel('chests'),
      mute: () => this.toggleMute(),
      music: () => this.toggleMusic(),
      emote: (em) => this.triggerEmote(this.me, em),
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
    this.special = null; // story stage, match of the day or online match (special.js, online.js)
    this.bossMoves = new BossMoves(this);
    this.paused = false;
    this.overDelay = 0;
    const QUICK_EMOTES = { Digit1: '😎', Digit2: '🔥', Digit3: '😂', Digit4: '👏' };
    addEventListener('keydown', (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if (e.code === 'KeyM') this.toggleMute();
      if (QUICK_EMOTES[e.code] && this.mode !== 'demo' && !this.paused && this.match.state !== 'over') {
        this.triggerEmote(this.me, QUICK_EMOTES[e.code]);
      }
      if ((e.code === 'Escape' || e.code === 'KeyP')
        && !document.querySelector('.panel-wrap')
        && this.menu.root.classList.contains('hidden')) {
        this.togglePause();
      }
    });
    const autoPause = () => {
      // The rival plays on: an online match never stops.
      if (this.mode !== 'demo' && !this.online && !this.intro && this.match.state !== 'over' && !this.paused) this.setPaused(true);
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
      portraits: heroFaces(this.blobModels),
      models: this.blobModels,
      allModels: this.models,
      setup: this.setup,
      profile: this.profile,
      sfx: this.sfx,
      onQuality: (mode) => this.view.setQualityMode(mode),
      onSyncAudio: () => {
        this.hud.setMuted(this.sfx.muted);
        this.hud.setMusicOff(this.sfx.musicOff);
      },
      onPreview: (s) => {
        // The picker has its own preview. Only an arena switch changes the blurred court.
        // Keep the VS pre-warm when the menu has already closed.
        if (PHONE && this.menuOpen && this.previewArena === s.arena) return;
        this.applySetup(s);
      },
      onStart: (mode, s) => this.startMatch(mode, s),
      onTutorial: () => this.startTutorial(),
      onStory: (n) => { saveSetup(this.setup); startStage(this, n); },
      onDailyMatch: () => { saveSetup(this.setup); startDaily(this); },
      dailyMatch: () => todaysMatch(this.profile, this.setup.p1),
      onWeekly: () => { saveSetup(this.setup); startWeekly(this); },
      onOnline: (link) => { saveSetup(this.setup); startOnline(this, link); },
      sound: (name) => this.sfx.play(name),
      randomRival: randomOther,
    });
    this.touch = createTouchControls(this.input);
    // Every button clicks, every panel swishes open and shut.
    addEventListener('panelopen', () => this.sfx.play('open'));
    addEventListener('click', (e) => {
      const b = e.target.closest?.('button');
      if (b?.classList.contains('panel-x') || e.target.classList?.contains('panel-wrap')) this.sfx.play('close');
      else if (b && !b.closest('.touch-pad')) this.sfx.play(b.disabled ? 'no' : 'tap');
    }, true);
    this.hud.onLevelUp = () => this.sfx.play('levelUp');
    this.finale = new Finale(this); // replay, podium, result card

    this.freeze = 0;
    this.openMenu();
    this.view.warmUp();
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

  get online() { return this.special?.online ?? null; }

  // Index of the player in front of this screen (the right side for an online guest).
  get me() { return this.online?.me ?? 0; }

  // Match setup in use: special matches bring their own.
  get matchSetup() { return this.special?.setup ?? this.setup; }

  endSpecial() {
    this.online?.stop();
    this.special = null;
    document.body.classList.remove('online');
  }

  triggerEmote(idx, emoji) {
    if ((this.emoteCd[idx] ?? 0) > 0 || !this.players[idx]) return;
    this.online?.emote(emoji);
    this.emoteCd[idx] = 1.4;
    this.hud.emote(idx, emoji);
    if (this.mode !== 'demo') this.sound('emote');
  }

  botEmote(idx, emoji) {
    if (this.online || this.mode === '2p') return;
    if ((this.emoteCd[idx] ?? 0) > 0) return;
    this.emoteCd[idx] = 3.2;
    this.hud.emote(idx, emoji);
  }

  start() {
    const { fixedDt, maxFrameDt } = CONFIG.physics;
    startLoop((dt) => { if (!this.menuOpen) this.step(dt); }, (a, dt, elapsed) => {
      const menu = this.menuOpen;
      // Fully covered by the menu's picture: the phone need not lay the court under it every time.
      const covered = menu && this.menu.backdrop.ready;
      if (covered !== this.covered) { this.covered = covered; this.view.renderer.domElement.style.visibility = covered ? 'hidden' : ''; }
      this.view.track(elapsed, menu, this.intro || this.countdown > 0);
      if (menu) { this.drawBackdrop(); return; }
      this.render(a, dt);
    }, fixedDt, maxFrameDt);
  }

  get menuOpen() { return this.mode === 'demo' && !this.menu.root.classList.contains('hidden'); }

  // Behind the menu stands one picture of the empty arena (ui/backdrop.js); a new setup means a new picture.
  drawBackdrop() {
    if (!this.backdropDue || this.view.busy) return;
    if (PHONE && this.menu.pick?.visible) return;
    this.backdropDue--;
    const actors = [...this.views.flatMap((v) => [v.root, v.shadow]), this.ball.mesh, this.ball.shadow, this.ball.target];
    this.view.setLive(true);
    if (PHONE) this.court.update(0.016, this.view.quality);
    else this.render(1, 0.016);
    const seen = actors.map((o) => o.visible);
    actors.forEach((o) => { o.visible = false; });
    this.view.render(0.016);
    if (!this.backdropDue) this.menu.backdrop.take(this.view.renderer.domElement);
    actors.forEach((o, i) => { o.visible = seen[i]; });
    this.view.setLive(false);
  }

  // A late model must not re-roll the bot's talent or reset the player's kit.
  refreshModel(name, model) {
    if (!model) return;
    this.blobs.forEach((b, i) => {
      const view = this.views[i];
      if (b.model === name && view) view.setModel(model, b.color, view.auraId);
    });
  }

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
    const extraPortraits = Object.keys(newBlobs).length ? heroFaces(newBlobs) : null;
    this.menu.mergeAssets(extra, extraPortraits);

    this.backdropDue = PHONE ? 1 : 3;
    if (this.menu.pick?.visible) this.menu.pick.refresh();
  }

  applySetup(s) {
    this.backdropDue = PHONE ? 1 : 3;
    if (this.mode === 'demo') this.previewArena = s.arena;
    if (this.mode === 'tutorial') s = TUTORIAL_SETUP; // always the same hero, rival and beach
    else if (this.special) s = this.special.setup;
    const is2v2 = this.mode === '2v2';
    const isTargets = this.mode === 'targets';
    this.setRosterSize(isTargets ? 1 : is2v2 ? 4 : 2);

    if (isTargets) {
      this.team2v2 = null;
      this.blobs = [blobById(s.p1)];
    } else if (is2v2) {
      const p1 = blobById(s.p1);
      const pool = CONFIG.blobs.filter((b) => b.id !== p1.id).sort(() => Math.random() - 0.5);
      pool.sort((a, b) => Number(!!this.models[b.model]) - Number(!!this.models[a.model]));
      const captain = blobById(s.p2);
      const r1 = this.team2v2?.r1 ?? (captain.id === p1.id ? pool[0] : captain);
      const ally = this.team2v2?.ally ?? pool.find((b) => b.id !== r1.id);
      const r2 = this.team2v2?.r2 ?? pool.find((b) => b.id !== ally.id && b.id !== r1.id) ?? pool[1];
      this.team2v2 = { ally, r1, r2 };
      this.blobs = [p1, ally, r1, r2];
    } else {
      this.team2v2 = null;
      this.blobs = [blobById(s.p1), blobById(s.p2)];
    }

    // Online each side brings what they own.
    const owns = (id) => !!this.online || this.profile.owns(id);
    const twoAuras = this.mode === '2p' || !!this.online;
    const ballSkin = owns(s.ball) ? s.ball : 'none';
    this.ball.setSkin(ballSkin);

    const aura1 = owns(s.aura1) ? s.aura1 : 'none';
    const aura2 = twoAuras && owns(s.aura2) ? s.aura2 : 'none';

    this.blobs.forEach((b, i) => {
      const p = this.players[i];
      const isBoss = this.bossRound && i === 1;
      const { level, kit, extra } = this.kitOf(b, i, s);
      const aura = i === 0 ? aura1 : isBoss ? (b.id === 'king' ? 'aura_royal' : 'aura_fire') : (i === 1 ? aura2 : 'none');
      this.views[i].setModel(this.models[b.model], b.color, aura);
      this.views[i].setLook(this.lookOf(i));
      p.setKit(kit);
      p.setStats(b.stats, (level - 1) * CONFIG.upgrades.statBonus + extra + (isBoss ? 0.6 : 0));
    });

    const teamCaptains = isTargets
      ? [this.blobs[0], { name: L('HEDEFLER', 'TARGETS'), color: 0xfacc15 }]
      : is2v2 ? [this.blobs[0], this.blobs[2]] : [this.blobs[0], this.blobs[1]];
    // Two heroes of nearly the same color: the right one gets another color on scoreboard and stands.
    if (tooAlike(teamCaptains[0].color, teamCaptains[1].color)) {
      teamCaptains[1] = { ...teamCaptains[1], color: tooAlike(teamCaptains[0].color, 0xf39a2b) ? 0x3fa9e0 : 0xf39a2b };
    }
    this.teamColors = teamCaptains.map((b) => b.color);
    this.hud.setPlayers(teamCaptains, this.mode === '2p', this.me, this.menu?.portraits);
    readyCuts(this.blobs, this.menu?.portraits);
    this.ball.setBase(this.special?.twist?.ball);
    const arena = arenaById(s.arena);
    this.arenaGravMul = arena.gravMul ?? 1;
    this.view.setArena(arena);
    this.court.setScore(this.match.scores, this.hud.colors);
    this.court.setArena(arena);
    this.ball.setArena(arena);
    if (this.mode === 'demo') this.sfx.setPlace(arena, false);
    this.court.setTeams(teamCaptains.map((b, i) => ({ name: this.hud.names[i], portrait: this.menu?.portraits[b.id] })));
    this.view.prepare();
  }

  // What player i shows off with their hero's mastery; bots have none.
  lookOf(i) {
    if (this.mode === 'tutorial') return {};
    if (this.online) return this.online.looks[i] ?? {};
    return i === 0 || this.mode === '2p' ? this.profile.heroLook(this.blobs[i].id) : {};
  }

  // Hero level and kit (passive, talent, evolution, trainings, Tower cards) of player i.
  // Bots are built from your own progress, but always stay behind it.
  kitOf(blob, i, setup) {
    if (this.mode === 'demo' || this.mode === 'tutorial' || !this.mode) return { level: 1, extra: 0, kit: kitFor(blob.id, 1) };
    if (this.mode === '2p') {
      const level = KIT_RULES.twoPlayerLevel;
      return { level, extra: 0, kit: kitFor(blob.id, level, this.profile.talent(blob.id)) };
    }
    if (this.online) {
      const level = KIT_RULES.max; // a fair fight: everybody at full power, no trainings
      return { level, extra: 0, kit: kitFor(blob.id, level, this.online.talents[i]) };
    }
    const sp = this.special;
    const mine = this.profile.blobLevel(setup.p1);
    const mods = (share) => trainingMods(this.profile.trainings, share);
    if (i === 0) {
      const cards = this.tower ? cardMods(this.tower.cards) : sp?.twist?.mods;
      return { level: mine, extra: 0, kit: kitFor(blob.id, mine, this.profile.talent(blob.id), mods(1), cards) };
    }
    const ally = this.players[i].team === 0;
    const floor = this.tower?.floor;
    const gap = ally ? 1 : RIVAL_LEVEL_GAP[this.mode] ?? 2;
    const level = sp ? sp.rivalLevel : floor ? TOWER.rivalLevel(floor)
      : Math.max(1, Math.min(KIT_RULES.max, mine - gap + (this.bossRound ? 1 : 0)));
    const talent = Math.random() < 0.5 ? 'a' : 'b';
    return {
      level,
      extra: sp ? sp.extra : floor ? TOWER.extraStats(floor) : 0,
      kit: kitFor(blob.id, level, talent, mods(RIVAL_TRAINING[this.mode] ?? 0.25), sp?.twist?.mods),
    };
  }

  // The playable lessons (core/tutorial.js): on the very first visit, or from the lobby.
  startTutorial() {
    this.endTutorial();
    this.endSpecial();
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
  }

  endTutorial() {
    this.tutorial?.stop();
    this.tutorial = null;
  }

  startMatch(mode, setup) {
    this.endTutorial();
    this.endSpecial();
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
    if (mode === 'series') { startSeries(this); return; }
    if (mode === 'lava') { startLava(this); return; }
    if (mode === 'tower') {
      startTower(this, setup);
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
      this.hud.setVisible(true);
      this.restart();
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
  }

  openMenu() {
    platform.play(false);
    this.setPaused(false);
    this.targets.stop();
    this.ball.clearEffects();
    this.input.clearAll();
    this.touch?.reset();
    this.endTutorial();
    this.endSpecial();
    this.bossMoves.start(null);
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
      platform.play(false);
    }
    document.body.classList.toggle('paused', on);
    const solo = !this.online && this.mode !== '2p';
    this.hud.setPaused(on, solo && controls === 'manual' && !this.tutorial, solo && controls === 'assist');
  }

  // The pause card is open and time stands still (online it does not).
  get halted() { return this.paused && !this.online; }

  togglePause() {
    if (this.mode === 'demo' || this.intro || this.match.state === 'over') return;
    this.hud.setPauseTitle(this.online ? L('MAÇ SÜRÜYOR!', 'MATCH IS ON!') : L('DURAKLATILDI', 'PAUSED'));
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
      this.online?.tell('c', n);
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
    const hero = this.blobs[i];
    const bot = new Bot(this.players[i], opp, this.net, level, hero?.super ?? null, { ...opts, stats: hero?.stats });
    const team = this.players[i].team;
    return (dt) => {
      // Smart difficulty: only in real matches against a person.
      if (this.mode !== 'demo' && !this.tutorial) {
        bot.adapt(this.match.scores[1 - team] - this.match.scores[team], team === 1 ? this.profile.form : 0);
      }
      return bot.input(dt, this.ball);
    };
  }

  restart() {
    this.setPaused(false);
    this.finale.stop();
    this.finale.replay.clear();
    this.items.every = this.special?.twist?.bubbles ?? null;
    this.items.reset();
    const { arena, powerups } = this.matchSetup;
    const theme = arenaById(arena).theme ?? 'beach';
    this.arenaEvents.enabled = !['demo', 'targets', 'tutorial'].includes(this.mode) && !!powerups;
    if (this.special) this.items.enabled = !!powerups;
    this.bossMoves.start(this.bossRound ? this.blobs[1]?.id : null);
    this.arenaEvents.reset(theme);
    this.ball.clearEffects();
    this.players.forEach((p) => p.startMatch());
    if (this.bossRound && this.players[1]) this.players[1].addEffect('size', 'big', 1.18, 999);
    this.input.clearPressed();
    this.touch?.reset();
    this.match.reset();
    this.participated = false;
    this.matchStats = { perfects: 0, clutches: 0, maxRally: 0, smashes: 0, blocks: 0, aces: 0, digs: 0, supers: 0 };
    if (this.mode === 'targets') this.targets.start();
    this.showScores();
    this.serve();
    this.countdown = this.mode === 'demo' ? 0 : CONFIG.rules.countdown;
    const walkIn = this.countdown > 0 && !calm.matches && !['tutorial', 'targets'].includes(this.mode);
    this.views.forEach((view, i) => {
      view.enter(walkIn ? this.blobs[i].id : null, i * 0.12, this.players.length === 4, this.fx);
    });
    this.sfx.setPlace(arenaById(arena), this.mode !== 'demo');
    if (this.mode !== 'demo') this.maybeShowHints();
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
    this.finale.replay.cutRally();
    clearTimers(this);
    this.bossMoves.clear();
    this.online?.tell('v');
    this.rally = 0;
    this.rallySide = 0;
    this.players.forEach((p) => p.reset());
    const side = this.mode === 'targets' ? -1 : (this.match.server === 0 ? -1 : 1);
    this.ball.reset(side * CONFIG.player.startX);
    this.hud.hideBanner();
  }

  step(dt) {
    if (this.intro || this.halted) return;
    for (let i = 0; i < this.emoteCd.length; i++) if (this.emoteCd[i] > 0) this.emoteCd[i] -= dt;
    if (this.match.state === 'over') {
      if (this.mode === 'demo') this.restart();
      else if (!this.finale.step(dt)) {
        this.overDelay = Math.max(0, this.overDelay - dt);
        if (this.overDelay <= 0 && AGAIN_KEYS.some((k) => this.input.consume(k))) this.again();
      }
      return;
    }
    if (this.online?.waiting) {
      platform.play(false);
      return;
    }
    if (this.online && !this.online.host) {
      this.online.guestStep(dt);
      if (this.online && !this.online.still && !this.paused && this.match.state !== 'over') platform.play(true);
      return;
    }
    if (this.freeze > 0) { this.freeze -= dt; return; }
    if (this.countdown > 0) { if (!this.view.busy) this.stepCountdown(dt); return; }
    if (!this.paused && this.mode !== 'demo') platform.play(true);
    if (this.tutorial) {
      dt *= this.tutorial.tick();
      if (dt <= 0) return; // time stands still until the button is pressed
    }
    this.slowCd -= dt;
    this.timeScale = 1;
    if (this.slowMo > 0) {
      // Glides back to full speed at the end.
      this.timeScale = 1 - (1 - CONFIG.fx.slowMo) * Math.min(1, this.slowMo / 0.16);
      this.slowMo -= dt;
      dt *= this.timeScale;
    }

    const lava = this.match.rule === 'lava';
    const rush = lava ? LAVA : this.special?.twist?.rush;
    if (rush) dt *= 1 + Math.min(rush.max, this.rally * rush.step);

    const gravMul = (this.arenaGravMul ?? 1) * (this.arenaEvents.lowGrav ? 0.72 : 1) * (this.special?.twist?.grav ?? 1);
    const env = twistEnv(this, { windX: this.arenaEvents.windX, slippery: this.arenaEvents.slippery, gravMul });
    this.windX = env.windX;
    this.players.forEach((p, i) => {
      const input = this.controllers[i](dt);
      if (i === 0 && this.match.state === 'play' &&
          (input.left || input.right || input.jump || input.action || input.dig || input.super)) this.participated = true;
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      // The one big button (Space / touch): jump, dig or smash, whatever the moment asks for.
      const solo = i === 0 && !this.online && ['easy', 'medium', 'hard', '2v2', 'targets'].includes(this.mode);
      const assistedTap = i === 0 && controls === 'assist' && (solo ||
        (this.tutorial && (!this.tutorial.drill || this.tutorial.id === 'jump')));
      if (input.action) p.pressSmart(input, this.ball, assistedTap);
      if (solo && controls === 'manual') input.actionHold = false;
      p.holdSmart(input, this.ball, dir * -p.side);
      if (i === 0 && controls === 'assist' && this.match.state === 'play' &&
          (((this.mode === 'easy' || (this.touch && solo && ['medium', 'hard'].includes(this.mode))) &&
            !this.special && !this.tour && !this.tower && !this.online) ||
           (this.tutorial && !this.tutorial.drill))) {
        const vx = footwork(p, this.ball, this.net, input);
        if (vx) input.assistVx = vx;
      }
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
      if (this.match.state === 'play' && input.super) {
        const used = trySuper(this, i, dir * -p.side);
        if (used) this.online?.tell('s', i, used);
        if (used === 'super' && i === 0) {
          track(this, 'supers');
          this.matchStats.supers++;
          this.tutorial?.see(['super']);
        }
      }
    });
    if (this.match.state === 'play') {
      updateSupers(this, dt);
      this.bossMoves.step(dt);
    }

    const prevTouchSide = this.ball.lastTouch?.side ?? 0;
    this.ball.step(dt, this.net, this.players, env);
    const curTouchSide = this.ball.lastTouch?.side ?? 0;
    if (this.match.state === 'play' && curTouchSide && curTouchSide !== this.rallySide) {
      this.rallySide = curTouchSide;
      this.rally++;
      if (this.matchStats && this.rally > this.matchStats.maxRally) this.matchStats.maxRally = this.rally;
      if (this.rally === 5 && this.mode !== 'demo' && !lava) {
        this.sound('fever');
        this.hud.flash('#ff8a1f');
        const at = this.view.toScreen(0, 4.8);
        this.hud.toast(L('🔥 ATEŞLİ RALLİ · 2x SAYI!', '🔥 RALLY FEVER · 2x PTS!'), '#ffcc2e', at.x, at.y);
        track(this, 'rally');
      }
    }
    if (this.rally >= 5 && this.ball.hot < 0.25) this.ball.hot = 0.25;
    if (lava && this.ball.hold <= 0) this.ball.hot = Math.max(this.ball.hot, 0.12 + Math.min(7, this.rally) * 0.045);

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
      const hit = this.targets.update(dt, this.ball);
      if (hit) {
        this.match.scores[0]++;
        this.profile.add(15);
        this.showScores();
        this.sound('point');
        this.fx.sparks(hit.x, hit.y, 0xfacc15);
        this.fx.ring(hit.x, hit.y);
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
      feedback.splash(this, this.ball.x, this.match.state === 'play' ? this.ball.landSpeed : this.ball.landSpeed * 0.6);
      if (this.ball.hot > 0) this.flame.blast(this.ball.x, 0.3);
      const pts = !lava && (this.rally >= 5 || this.arenaEvents.doubleScore || this.special?.twist?.double) ? 2 : 1;
      const striker = this.ball.lastTouch;
      const scorer = this.match.ballLanded(this.ball.x, pts);
      this.online?.tell('l', this.ball.x, Math.round(this.ball.landSpeed));
      if (scorer !== null && this.mode !== 'demo') feedback.point(this, scorer, pts);
      if (scorer !== null) {
        this.bossMoves.clear();
        this.online?.tell('p', scorer, pts);
      }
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
      if (scorer !== null) this.court.celebrate(scorer);
      if (scorer === 0) track(this, 'points', pts);
      this.rally = 0;
      this.rallySide = 0;
    }

    const event = this.match.update(dt, this.ball.hold <= 0);
    if (event === 'tick') this.sound('tick');
    if (event === 'lastBall') {
      this.sound('fever');
      this.hud.flash('#ff9836');
    }
    if (event === 'goldenServe') this.serve();
    if (event === 'overtime' || event === 'goldenServe') {
      this.goldenPoint();
      this.online?.tell('t');
    }
    if (event === 'serve') this.serve();
    if (event === 'over' && this.mode !== 'demo') {
      this.online?.tell('o', this.match.winner, this.match.endedByPoint ? 1 : 0);
      this.onMatchOver(this.match.winner);
    }
  }

  goldenPoint() {
    this.sound('super');
    this.hud.flash('#ffcc2e');
    this.hud.countdown(L('⚡ ALTIN SAYI!', '⚡ GOLDEN POINT!'));
    setTimeout(() => this.hud.countdown(''), 1100);
  }

  // The rule of a special match, always on screen; a storm also shows where it blows.
  twistPill() {
    if (this.match.rule === 'lava' && this.match.state !== 'over') {
      const n = Math.max(0, LAVA.lives - this.match.scores[1]);
      const heat = Math.round(100 * Math.min(LAVA.max, this.rally * LAVA.step));
      return `${'♥'.repeat(n)}${'♡'.repeat(LAVA.lives - n)}  ·  ${this.match.scores[0]}/${LAVA.goal}  ·  🔥 +${heat}%`;
    }
    if (this.special?.kind === 'series' && this.match.state !== 'over') return this.special.subtitle;
    const tw = this.special?.twist;
    if (!tw || this.match.state === 'over') return null;
    return `${tw.icon} ${L(...tw.name)}${tw.wind ? (this.windX > 0 ? ' ▶▶' : ' ◀◀') : ''}`;
  }

  onMatchOver(winner) {
    platform.play(false);
    const vsBot = this.mode !== '2p';
    const won = winner === this.me;
    this.setPaused(false);
    this.bossMoves.clear();
    this.items.remove();
    this.targets.stop();
    this.ball.clearEffects();
    this.players.forEach((p) => p.clearEffects());
    this.input.clearPressed();
    this.freeze = this.slowMo = 0;
    this.hud.holdCard(); // the finale lets it go
    if (this.tutorial) {
      const first = this.profile.finishTutorial(TUTORIAL_REWARD);
      this.endTutorial();
      platform.celebrate();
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
      if (hits > 0) platform.celebrate();
      this.hud.gameOver(0, true, `<div class="sum-rewards"><div class="sum-pill coin">🎯 ${hits} ${L('HEDEF', 'TARGETS')} · +${earned}</div></div>`, {
        title: L('🎯 SÜRE DOLDU!', '🎯 TIME UP!'),
      });
    } else if (vsBot && !this.online && !this.participated) {
      this.onAgain = () => this.openMenu();
      this.hud.gameOver(winner, true, L('Ödül kazanmak için maça katıl.', 'Play to earn match rewards.'), {
        scores: [...this.match.scores], buttons: [['menu', L('MENÜ', 'MENU')]],
      });
    } else if (this.special) {
      if (!this.online && this.match.rule !== 'lava') this.profile.noteForm(this.match.scores[0] - this.match.scores[1]);
      const { reward, opts } = this.special.over(this, won);
      const mastery = matchMastery(this, won);
      if (won && !this.online?.left) platform.celebrate();
      this.hud.gameOver(winner, true, reward + mastery, {
        win: won,
        scores: [...this.match.scores],
        stats: this.online ? null : this.matchStats,
        ...opts,
      });
    } else if (this.tower) {
      this.profile.noteForm(this.match.scores[0] - this.match.scores[1]);
      const { reward, opts } = floorOver(this, winner === 0);
      if (winner === 0) platform.celebrate();
      this.hud.gameOver(winner, true, reward + matchMastery(this, won), { ...opts, scores: [...this.match.scores], stats: this.matchStats });
    } else if (this.tour) {
      this.profile.noteForm(this.match.scores[0] - this.match.scores[1]);
      const { reward, opts } = roundOver(this, winner === 0);
      if (winner === 0) platform.celebrate();
      this.hud.gameOver(winner, true, reward + matchMastery(this, won), {
        ...opts,
        scores: [...this.match.scores],
        stats: this.matchStats,
        hasChest: winner === 0 && this.profile.totalChests > 0,
      });
    } else {
      if (vsBot) this.profile.noteForm(this.match.scores[0] - this.match.scores[1]);
      const r = matchReward(this, winner === 0);
      if (winner === 0) platform.celebrate();
      if (r.levelUp) this.hud.showLevelUp(this.profile.level);
      this.hud.gameOver(winner, vsBot, rewardHtml(r, this.profile.level) + matchMastery(this, won), {
        scores: [...this.match.scores],
        stats: vsBot ? this.matchStats : null,
        hasChest: !!r.chest,
      });
    }
    const targets = this.mode === 'targets';
    const cheerful = targets || !vsBot || won;
    this.finale.start(targets ? 0 : winner, {
      cheerful,
      jingle: cheerful ? 'win' : 'lose',
      replay: !targets && this.mode !== 'tutorial' && !this.online?.left,
    });
  }

  render(alpha, dt) {
    const b = this.ball;
    const animDt = this.halted ? 0 : dt;
    const me = this.players[this.me] ?? this.players[0];
    this.online?.tick(dt);
    this.bossMoves.render();
    feedback.frameParticles(this);
    feedback.hudEffects(this);
    const slowDt = animDt * (this.slowMo > 0 ? this.timeScale : 1) * this.finale.rate;
    this.views.forEach((v) => {
      if (v.entry && (calm.matches || (!this.countdown && !this.online?.still) || this.match.state === 'over')) v.entry = null;
      v.update(slowDt, alpha, b);
    });
    const ring = this.mode === 'tutorial' || (controls !== 'manual' &&
      (this.touch || controls === 'assist' ? CONFIG.ball.ringModesTouch : CONFIG.ball.ringModes).includes(this.mode));
    b.render(alpha, ring && this.match.state === 'play' ? this.net : null, this.freeze > 0 || this.online?.hold > 0 ? 0 : animDt); // stays flat during a hit stop
    this.items.render();
    this.touch?.setMove(me.smartMove(b), !me.onGround);
    const barOpen = this.match.state === 'play' ? me.power : 0;
    this.touch?.setSuper(barOpen >= 1 ? 'super' : barOpen >= CONFIG.supers.miniCost ? 'mini' : null);

    const rivalCap = this.players.find((p) => p.team === 1) ?? this.players[0];
    this.hud.setPower([this.players[0].power, this.mode === 'targets' ? 0 : rivalCap.power]);
    const timed = this.mode !== 'demo' && this.match.rule === 'time';
    this.hud.setClock(timed, this.match.timeLeft, this.match.overtime, this.match.lastBall);
    this.hud.setRally(this.mode !== 'demo' && this.match.rule !== 'lava' && this.match.state === 'play' ? this.rally : 0);
    this.hud.setEvent(this.mode !== 'demo' && this.match.state === 'play' ? this.arenaEvents.active : null, this.arenaEvents.theme, this.twistPill());
    this.hud.updateEmotes(animDt, (idx) => {
      const pl = this.players[idx];
      return pl ? this.view.toScreen(pl.x, pl.y + pl.height + 0.65) : null;
    });
    this.sfx.setMusicFast(timed && this.match.state !== 'over' && this.match.timeLeft <= 15);
    const live = this.match.state === 'play' && !this.countdown && !this.intro &&
      !['demo', 'tutorial', 'targets'].includes(this.mode);
    const pressure = live && (timed
      ? this.match.timeLeft <= 15 && Math.abs(this.match.scores[0] - this.match.scores[1]) <= 2
      : Math.max(...this.match.scores) >= this.match.winScore - 1 ||
        (this.match.rule === 'lava' && this.match.scores[1] === LAVA.lives - 1));
    if (this.mode !== 'demo') this.sfx.setHype(this.match.state === 'play'
      ? Math.min(1, this.rally / 8 + (pressure ? 0.5 : 0)) : this.match.state === 'over' ? 0.7 : 0.2);

    [this.players[0], rivalCap].forEach((p, i) => {
      const human = i === this.me || this.mode === '2p';
      const show = human && p.power >= 1 && this.match.state === 'play' && !p.frozen;
      const key = i === 1 && this.mode === '2p' ? '↓' : this.touch ? L('SÜPER', 'SUPER') : (this.mode === '2p' ? 'S' : 'S/↓');
      this.hud.setReady(i, show ? this.view.toScreen(p.x, p.y + p.height + 0.5) : null, key);
    });

    this.fx.update(slowDt);
    if (this.freeze <= 0) this.flame.update(animDt, b, this.players);
    this.net.update(slowDt);
    this.court.watch(b.x, b.y, live ? this.rally : 0, pressure && !calm.matches);
    this.court.update(animDt, this.view.quality);

    const top = this.view.toScreen(b.x, b.y - b.radius);
    this.hud.ballMarker(top.y < 0 ? this.view.toScreen(b.x, 0).x : null);
    const mid = this.view.toScreen(b.x, b.y);
    this.hud.seeBall(mid.x, mid.y, mid.y - this.view.toScreen(b.x, b.y + b.radius).y);
    this.view.render(animDt);
  }
}
