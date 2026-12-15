import { CONFIG } from '../config/config.js';
import { createView } from './view.js';
import { startLoop } from './loop.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { Sfx } from './audio.js';
import { loadSetup, saveSetup, blobById, arenaById, randomOther } from './setup.js';
import * as feedback from './feedback.js';
import { fillPower, trySuper } from './supers.js';
import { Profile } from './profile.js';
import { startTournament, roundOver } from './tournament.js';
import { matchReward, rewardHtml, track } from './progress.js';
import { createCourt } from '../entities/court.js';
import { Net } from '../entities/net.js';
import { Player } from '../entities/player.js';
import { PlayerView } from '../entities/playerView.js';
import { Ball } from '../entities/ball.js';
import { Effects } from '../entities/effects.js';
import { Ceremony } from '../entities/ceremony.js';
import { PowerUps } from '../entities/powerups.js';
import { Bot } from '../ai/bot.js';
import { Hud } from '../ui/hud.js';
import { Menu } from '../ui/menu.js';
import { renderPortraits } from '../ui/portraits.js';
import { createTouchControls } from '../ui/touch.js';

const M = CONFIG.models;
const AGAIN_KEYS = ['Space', 'Enter'];

// Wires everything together: entities, match flow, controllers, UI.
// While the menu is open two bots play a silent demo match in the background.
export class Game {
  constructor(container, models) {
    this.models = models;
    this.view = createView(container);
    const { scene } = this.view;

    this.court = createCourt(scene, models);
    this.net = new Net(scene, models[M.net]);
    this.players = [new Player(-1), new Player(+1)];
    this.views = this.players.map((p) => new PlayerView(scene, p));
    this.ball = new Ball(scene, models[M.ball], models[M.ballGold]);
    this.fx = new Effects(scene);
    this.ceremony = new Ceremony(scene, models[M.trophy]);
    this.items = new PowerUps(scene);
    this.input = new Input();
    this.match = new Match();
    this.sfx = new Sfx();
    this.hud = new Hud({
      again: () => this.again(),
      menu: () => this.openMenu(),
      mute: () => this.toggleMute(),
      pause: () => this.togglePause(),
      resume: () => this.setPaused(false),
      restart: () => { this.setPaused(false); this.restart(); },
    });
    this.hud.setMuted(this.sfx.muted);
    this.paused = false;
    this.overDelay = 0;
    addEventListener('keydown', (e) => {
      if (e.code === 'KeyM') this.toggleMute();
      if ((e.code === 'Escape' || e.code === 'KeyP')
        && !document.querySelector('.panel-wrap')
        && this.menu.root.classList.contains('hidden')) {
        this.togglePause();
      }
    });
    const autoPause = () => {
      if (this.mode !== 'demo' && !this.intro && this.match.state !== 'over' && !this.paused) this.setPaused(true);
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });
    window.addEventListener('blur', autoPause);

    this.profile = new Profile();
    this.setup = loadSetup();
    const blobModels = Object.fromEntries(CONFIG.blobs.map((b) => [b.id, models[b.model]]));
    this.menu = new Menu({
      portraits: renderPortraits(blobModels),
      models: blobModels,
      setup: this.setup,
      profile: this.profile,
      onPreview: (s) => this.applySetup(s),
      onStart: (mode, s) => this.startMatch(mode, s),
      sound: (name) => this.sfx.play(name),
      randomRival: randomOther,
    });
    this.touch = createTouchControls(this.input);

    this.freeze = 0;     // hit-stop timer
    this.applySetup(this.setup);
    this.view.warmUp();
    this.openMenu();
  }

  start() {
    const { fixedDt, maxFrameDt } = CONFIG.physics;
    startLoop((dt) => this.step(dt), (a, dt) => this.render(a, dt), fixedDt, maxFrameDt);
  }

  // Show the picked characters and arena (also live while browsing the menu).
  applySetup(s) {
    this.blobs = [blobById(s.p1), blobById(s.p2)];
    this.superIds = [
      s.super1 && CONFIG.supers[s.super1] ? s.super1 : this.blobs[0].super,
      this.mode === '2p' && s.super2 && CONFIG.supers[s.super2] ? s.super2 : this.blobs[1].super,
    ];
    // Skins and costumes: only owned ones; a bot rival plays in the classic look.
    const worn = (a, b) => [a, this.mode === '2p' ? b : 'none'].map((k) => (this.profile.owns(k) ? k : 'none'));
    const skins = worn(s.skin1, s.skin2);
    const costumes = worn(s.costume1, s.costume2);
    // Upgrades count against bots only; a bot gets a share of your level.
    const U = CONFIG.upgrades;
    const vsBot = this.mode !== '2p' && this.mode !== 'demo';
    const mine = vsBot ? (this.profile.blobLevel(s.p1) - 1) * U.statBonus : 0;
    const bonus = [mine, mine * (U.rivalShare[this.mode] ?? 0)];
    this.blobs.forEach((b, i) => {
      this.views[i].setModel(this.models[b.model], b.color, skins[i], costumes[i]);
      this.players[i].setStats(b.stats, bonus[i]);
    });
    this.hud.setPlayers(this.blobs, this.mode === '2p');
    const arena = arenaById(s.arena);
    this.view.setArena(arena);
    this.court.setScore(this.match.scores, this.hud.colors);
    this.court.setArena(arena);
  }

  // mode: 'easy' | 'medium' | 'hard' vs bot, or '2p' (both on keyboard).
  startMatch(mode, setup) {
    saveSetup(setup);
    this.items.enabled = setup.powerups;
    this.onAgain = null;
    if (mode === 'tournament') { startTournament(this, setup); return; }
    this.tour = null;
    this.match.winScore = CONFIG.rules.winScore;
    this.mode = mode;
    this.applySetup(setup);
    this.controllers = [
      () => this.input.get(0, mode !== '2p'),
      mode === '2p' ? () => this.input.get(1) : this.botController(1, mode),
    ];
    this.hud.setVisible(true);
    this.restart();
  }

  openMenu() {
    this.setPaused(false);
    this.ball.clearEffects();
    this.input.clearAll();
    this.touch?.reset();
    this.mode = 'demo';
    this.tour = null;
    this.intro = false;
    this.onAgain = null;
    this.match.winScore = CONFIG.rules.winScore;
    this.items.enabled = true;
    this.controllers = [this.botController(0, 'medium'), this.botController(1, 'medium')];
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
    }
    document.body.classList.toggle('paused', on);
    this.hud.setPaused(on);
  }

  togglePause() {
    if (this.mode === 'demo' || this.intro || this.match.state === 'over') return;
    this.setPaused(!this.paused);
  }

  // Score in the HUD and on the wooden sign.
  showScores() {
    this.hud.setScores(this.match.scores);
    this.court.setScore(this.match.scores, this.hud.colors);
  }

  // PLAY AGAIN / Space after a match: next tournament round, retry, or a rematch.
  again() {
    (this.onAgain ?? (() => this.restart()))();
  }

  toggleMute() {
    this.hud.setMuted(this.sfx.toggleMute());
  }

  // 3-2-1 before a match: everyone waits, then GO!
  stepCountdown(dt) {
    const before = Math.ceil(this.countdown);
    this.countdown -= dt;
    const n = Math.ceil(this.countdown);
    if (n !== before || !this.hud.countEl.textContent) {
      this.hud.countdown(n > 0 ? String(n) : 'GO!');
      this.sound(n > 0 ? 'tick' : 'go');
    }
    if (n <= 0) {
      this.input.clearPressed();
      setTimeout(() => this.hud.countdown(''), 600);
    }
  }

  // Sounds only during a real match, not the silent menu demo.
  sound(name) {
    if (this.mode !== 'demo') this.sfx.play(name);
  }

  botController(i, level) {
    const bot = new Bot(this.players[i], this.players[1 - i], this.net, level, this.superIds?.[i] ?? this.blobs?.[i]?.super ?? null);
    return (dt) => bot.input(dt, this.ball);
  }

  restart() {
    this.setPaused(false);
    this.ceremony.stop();
    this.items.reset();
    this.ball.clearEffects();
    this.players.forEach((p) => p.clearEffects());
    this.input.clearPressed();
    this.touch?.reset();
    this.match.reset();
    this.showScores();
    this.serve();
    this.countdown = this.mode === 'demo' ? 0 : CONFIG.rules.countdown;
  }

  // Players back to their spots, ball dropped above the serving side.
  serve() {
    this.players.forEach((p) => p.reset());
    const side = this.match.server === 0 ? -1 : 1;
    this.ball.reset(side * CONFIG.player.startX);
    this.hud.hideBanner();
  }

  step(dt) {
    if (this.intro || this.paused) return; // tournament ladder / VS on screen, or paused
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

    this.players.forEach((p, i) => {
      const input = this.controllers[i](dt);
      // One-button play (touch): jump on the ground, smash in the air.
      if (input.action) input[p.onGround ? 'jump' : 'smash'] = true;
      p.step(dt, input);
      if (input.dig) p.queueDig((input.right ? 1 : 0) - (input.left ? 1 : 0));
      p.updateDig(dt, this.ball);
      // Direction held while smashing aims it: toward the net = short.
      if (input.smash) p.queueSmash(input.aim ?? ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * -p.side, input.smashMul ?? 1);
      p.updateSmash(dt, this.ball);
      if (this.match.state === 'play' && input.super && trySuper(this, i) && i === 0) track(this, 'supers');
    });
    this.ball.step(dt, this.net, this.players);
    if (this.match.state === 'play') fillPower(this, dt);
    feedback.playerEvents(this);

    if (this.match.state === 'play') {
      const got = this.items.update(dt, this.ball, this.players);
      if (got) {
        feedback.powerUp(this, got);
        if (got.collector === this.players[0]) track(this, 'bubbles');
      }
    }

    if (this.ball.landed) {
      this.fx.dust(this.ball.x, 1.3);
      this.sound('sand');
      const scorer = this.match.ballLanded(this.ball.x);
      if (scorer !== null && this.mode !== 'demo') feedback.point(this, scorer);
      if (scorer === 0) track(this, 'points');
    }

    const event = this.match.update(dt);
    if (event === 'serve') this.serve();
    if (event === 'over' && this.mode !== 'demo') this.onMatchOver(this.match.server);
  }

  onMatchOver(winner) {
    const vsBot = this.mode !== '2p';
    this.setPaused(false);
    this.items.remove();
    this.ball.clearEffects();
    this.players.forEach((p) => p.clearEffects());
    this.input.clearPressed();
    this.overDelay = 0.5;
    if (this.tour) {
      const { reward, opts } = roundOver(this, winner === 0);
      this.hud.gameOver(winner, true, reward, opts);
    } else {
      const r = matchReward(this, winner === 0);
      this.hud.gameOver(winner, vsBot, rewardHtml(r, this.profile.level));
    }
    this.sound(vsBot && winner === 1 ? 'lose' : 'win');
    this.ceremony.start(this.players, this.views, this.ball, winner, {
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
    this.touch?.setAir(!this.players[0].onGround);
    this.touch?.setSuper(this.players[0].power >= 1 && this.match.state === 'play');
    this.hud.setPower(this.players.map((p) => p.power));
    this.players.forEach((p, i) => {
      const human = i === 0 || this.mode === '2p';
      const show = human && p.power >= 1 && this.match.state === 'play' && !p.frozen;
      const key = i === 1 ? '↓' : this.touch ? 'SUPER' : (this.mode === '2p' ? 'S' : 'S/↓');
      this.hud.setReady(i, show ? this.view.toScreen(p.x, p.y + p.height + 0.5) : null, key);
    });
    this.fx.update(animDt);

    // Ball above the top of the screen: show where it is.
    const top = this.view.toScreen(b.x, b.y - b.radius);
    this.hud.ballMarker(top.y < 0 ? this.view.toScreen(b.x, 0).x : null);
    this.view.render(animDt);
  }
}
