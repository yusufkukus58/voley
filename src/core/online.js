import { CONFIG } from '../config/config.js';
import { AURAS } from '../entities/auras.js';
import { BALL_SKINS } from '../entities/ballSkins.js';
import { DANCE_NAMES } from '../entities/dances.js';
import { blobById, arenaById } from './setup.js';
import { playVs } from '../ui/vsScreen.js';
import { trySuper, updateSupers, clearTimers } from './supers.js';
import { rewardHtml } from './progress.js';
import * as feedback from './feedback.js';
import { L, blobName, arenaName } from './i18n.js';
import { VERSION } from './server.js';
import { friends, cleanFriendCode } from './friends.js';

// ONLINE 1v1 with a room code. The two browsers talk directly (WebRTC); PeerJS' free public
// server only introduces them to each other.
//
// The host (left side) runs the real match and sends its state SEND times a second. The guest
// (right side) sends its buttons, moves its own hero at once so it feels quick, flies the ball
// on between two states, and is gently pulled to what the host says.

const PREFIX = 'blob-volley-';
const ALPHABET = 'ABCDEFGHJKLMNPRSTUVYZ23456789'; // nothing that looks alike
export const CODE_LENGTH = 5;
const SEND = 1 / 40;
const QUIET = 1250;      // allow one heartbeat before holding the rally
const GONE = 12000;      // ... and after this the rival counts as gone
const EMOTES = ['😎', '🔥', '😂', '👏'];
const MOVE_EVENTS = new Set(['jump', 'airJump', 'land', 'dive']); // a player's own ones are shown at once
const HELD = ['left', 'right', 'jump', 'jumpHold', 'actionHold'];
const TAPS = ['jumpTap', 'dig', 'super', 'action'];

const newCode = () => Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const r2 = (v) => Math.round(v * 100) / 100;

const ERRORS = {
  'peer-unavailable': () => L('Bu kodla açık bir oda yok. Kodu kontrol et.', 'There is no open room with this code.'),
  'browser-incompatible': () => L('Bu tarayıcı online maçı desteklemiyor.', 'This browser cannot play online.'),
};

// The line between two players. on: { code(code), ready(them), error(text), closed(), data(msg) }
export class Link {
  constructor(me, on) {
    this.me = me;       // { hero, name, talent, look, aura, ball, arena }
    this.on = on;
    this.dead = false;
    this.host = false;
  }

  async open(code = null) {
    this.host = !code;
    this.slow = setTimeout(() => this.fail(), 15000);
    try {
      const [{ Peer }, ice] = await Promise.all([import('peerjs'), this.relays?.()]);
      this.options = ice ? { config: { iceServers: ice } } : {};
      if (this.dead) return;
      this.makePeer(Peer, code);
    } catch {
      this.fail();
    }
  }

  makePeer(Peer, code) {
    const mine = this.host ? newCode() : null;
    const peer = mine ? new Peer(PREFIX + mine, this.options) : new Peer(this.options);
    this.peer = peer;
    peer.on('open', () => {
      if (this.dead || peer !== this.peer) return;
      clearTimeout(this.slow);
      if (this.host) this.on.code(mine);
      else this.use(peer.connect(PREFIX + code, { reliable: true, serialization: 'json' }));
    });
    peer.on('connection', (conn) => {
      if (!this.host || this.conn) { conn.on('open', () => conn.close()); return; } // the room is full
      this.use(conn);
    });
    // The introduction server dropped us while waiting for a friend: go back to it.
    peer.on('disconnected', () => setTimeout(() => {
      if (!this.dead && !this.them && !peer.destroyed && peer.disconnected) peer.reconnect();
    }, 1000));
    peer.on('error', (e) => {
      if (this.dead || peer !== this.peer) return;
      if (e.type === 'unavailable-id') { peer.destroy(); this.makePeer(Peer, code); return; }
      if (!this.them) this.fail(e.type); // once connected the introduction server does not matter
    });
  }

  use(conn) {
    this.conn = conn;
    conn.on('open', () => this.send({ t: 'hi', v: VERSION, ...this.me, ...(this.stranger && { name: '' }) }));
    conn.on('data', (m) => {
      if (this.dead || !m || typeof m !== 'object') return;
      this.heard = performance.now();
      if (m.t === 'hi') this.greet(m);
      else if (this.them) this.on.data?.(m);
    });
    conn.on('close', () => this.lost());
    conn.on('error', () => this.lost());
    if (!this.found) this.slow = setTimeout(() => { if (!this.them) this.fail(); }, 15000);
  }

  // Never trust what the other browser says about itself.
  greet(m) {
    if (this.them) return;
    if (m.v !== VERSION) { this.fail('version'); return; }
    clearTimeout(this.slow);
    this.them = {
      hero: blobById(m.hero).id,
      stranger: this.stranger, // a name anyone could have typed is not shown
      name: String(m.name ?? '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 14) || 'PLAYER',
      talent: m.talent === 'b' ? 'b' : 'a',
      look: {
        dance: DANCE_NAMES.includes(m.look?.dance) ? m.look.dance : null,
        trail: m.look?.trail === true,
        crown: m.look?.crown === true,
      },
      aura: AURAS.some((a) => a.id === m.aura) ? m.aura : 'none',
      ball: BALL_SKINS.some((b) => b.id === m.ball) ? m.ball : 'none',
      arena: arenaById(m.arena).id,
    };
    this.on.ready(this.them);
  }

  send(m) {
    if (this.conn?.open) this.conn.send(m);
  }

  fail(type) {
    if (this.dead) return;
    this.close();
    this.on.error(type === 'version'
      ? L('İkinizin oyun sürümü farklı. Sayfayı yenileyin.', 'You have different versions of the game. Refresh the page.')
      : (ERRORS[type] ?? (() => L('Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.', 'Could not connect. Check your internet and try again.')))());
  }

  lost() {
    if (this.dead) return;
    const had = !!this.them;
    this.close();
    if (had) this.on.closed?.();
    else this.on.error(L('Oda dolu ya da bağlantı koptu.', 'The room is full or the connection was lost.'));
  }

  close() {
    this.dead = true;
    clearTimeout(this.slow);
    this.conn?.close();
    this.peer?.destroy();
  }
}

// ---------------------------------------------------------------- the match

export class OnlineMatch {
  constructor(g, link) {
    this.g = g;
    this.link = link;
    this.host = link.host;
    this.me = link.host ? 0 : 1;       // index of the player in front of this screen
    this.log = [];                     // host: things that happened since the last state
    this.held = {};
    this.taps = {};
    this.mash = 0;
    this.since = 0;
    this.rtt = 0.08;
    this.wantAgain = false;
    this.theyWant = false;
    this.theirCode = '';               // the rival wants to be friends: the code to ask
    link.heard = performance.now();
    link.on.data = (m) => this.receive(m);
    link.on.closed = () => this.rivalLeft();
    this.still = true;
    this.watch = setInterval(() => this.check(), 1000);
    this.bye = () => {
      if (!link.dead) link.send({ t: 'bye' });
      link.close();
    };
    addEventListener('pagehide', this.bye);
    this.noteEl = document.createElement('div');
    this.noteEl.id = 'net-note';
    this.noteEl.className = 'hidden';
    document.body.appendChild(this.noteEl);
  }

  stop() {
    clearInterval(this.watch);
    removeEventListener('pagehide', this.bye);
    this.noteEl.remove();
    this.bye();
  }

  // Match setup both sides agree on: heroes from each, arena and ball from the host.
  get setup() {
    const { me, them } = this.link;
    const [a, b] = this.host ? [me, them] : [them, me];
    return { p1: a.hero, p2: b.hero, arena: a.arena, aura1: a.aura, aura2: b.aura, ball: a.ball, powerups: false, rule: 'time' };
  }

  get talents() {
    const { me, them } = this.link;
    return this.host ? [me.talent, them.talent] : [them.talent, me.talent];
  }

  get looks() {
    const { me, them } = this.link;
    return this.host ? [me.look, them.look] : [them.look, me.look];
  }

  // Once a second (also in a hidden tab): say that we are still here, see if they are.
  check() {
    if (this.link.dead) return;
    this.link.send({ t: 'k', away: document.hidden });
    const quiet = performance.now() - this.link.heard;
    if (quiet > GONE) { this.link.close(); this.rivalLeft(); return; }
    if (this.g.match.state === 'over') return; // the note is about the rematch now
    this.note(this.away ? L('Rakibin oyundan çıktı, dönmesi bekleniyor…', 'Your rival switched away, waiting…')
      : quiet > QUIET ? L('Rakibin bağlantısı bekleniyor…', 'Waiting for your rival…') : '');
  }

  note(text) {
    this.noteEl.textContent = text;
    this.noteEl.classList.toggle('hidden', !text);
  }

  receive(m) {
    const { g } = this;
    if (m.t === 'bye') { this.link.close(); this.rivalLeft(); return; }
    if (m.t === 'k') {
      this.away = !!m.away;
      if (this.away) this.held = {};
    } else if (m.t === 'i' && this.host) {
      HELD.forEach((k, i) => { this.held[k] = !!(m.h & (1 << i)); });
      TAPS.forEach((k, i) => { if (m.p & (1 << i)) this.taps[k] = true; });
      this.mash += Math.min(10, num(m.m));
      this.echo = num(m.s);
    } else if (m.t === 's' && !this.host) this.state = m; // used by the next guestStep
    else if (m.t === 'e' && EMOTES.includes(m.e)) g.hud.emote(1 - this.me, m.e);
    else if (m.t === 'again') {
      this.theyWant = true;
      if (g.match.state === 'over' && !this.wantAgain) this.note(L('Rakibin tekrar oynamak istiyor!', 'Your rival wants a rematch!'));
      this.tryAgain();
    } else if (m.t === 'f' && this.link.them?.stranger && friends.possible) {
      this.theirCode = cleanFriendCode(m.c);
      if (this.wantFriend) this.shake();
      else if (g.match.state === 'over') this.note(L('Rakibin arkadaşın olmak istiyor!', 'Your rival wants to be friends!'));
    } else if (m.t === 'go' && !this.host) this.begin();
    // A state may carry things that happened: keep them even if a newer state overtakes it.
    if (m.t === 's' && Array.isArray(m.q)) (this.todo ??= []).push(...m.q);
  }

  emote(e) { this.link.send({ t: 'e', e }); }

  // ---- Friends: only if both press the button ----

  async befriend(button) {
    if (this.wantFriend || this.link.dead) return;
    if (button) button.disabled = true;
    if (!(await friends.join())) { if (button) button.disabled = false; this.note(L('Bağlantı kurulamadı. Tekrar deneyin.', 'Could not connect. Try again.')); return; }
    if (this.link.dead) return;
    this.wantFriend = true;
    this.link.send({ t: 'f', c: friends.code });
    if (this.theirCode) this.shake();
    else this.note(L('Rakibin de basarsa arkadaş olursunuz.', 'If your rival presses it too, you become friends.'));
  }

  // Both sides ask each other, the server makes them friends.
  shake() {
    friends.say({ t: 'add', code: this.theirCode });
    this.note(L('Artık arkadaşsınız!', 'You are friends now!'));
  }

  // ---- Rematch ----

  again() {
    if (this.link.dead) { this.g.openMenu(); return; }
    if (this.wantAgain) return;
    this.wantAgain = true;
    this.link.send({ t: 'again' });
    this.note(L('Rakibin onayı bekleniyor…', 'Waiting for your rival to agree…'));
    this.tryAgain();
  }

  tryAgain() {
    if (!this.host || !this.wantAgain || !this.theyWant) return;
    this.link.send({ t: 'go' });
    this.begin();
  }

  begin() {
    this.wantAgain = this.theyWant = false;
    this.state = null;
    this.still = true; // until the host says the ball is in play
    this.todo = [];
    this.log = [];
    this.note('');
    this.g.restart();
    if (!this.host) this.g.countdown = 0; // the host counts for both
    const p = this.g.players[this.me];
    const at = this.g.view.toScreen(p.x, p.height + 1);
    this.g.hud.toast(L('▼ SEN', '▼ YOU'), '#ffcc2e', at.x, at.y);
  }

  rivalLeft() {
    const { g } = this;
    this.note('');
    if (g.special?.online !== this) return;
    if (g.match.state === 'over') { this.note(L('Rakip ayrıldı.', 'Your rival left.')); return; }
    this.left = true;
    g.intro = false;
    g.countdown = 0;
    g.hud.countdown('');
    g.hud.setVisible(true);
    document.body.classList.remove('in-menu');
    g.match.state = 'over';
    g.match.winner = this.me;
    g.onMatchOver(this.me);
  }

  // ---- Host ----

  get waiting() {
    // Keep sending snapshots and heartbeats while simulation is suspended.
    return !this.link.dead && performance.now() - this.link.heard > QUIET;
  }

  // What the guest is pressing, as a controller for player 2.
  remoteInput() {
    const input = { ...this.held, ...this.taps, mash: this.mash };
    this.taps = {};
    this.mash = 0;
    return input;
  }

  // Remember something the guest has to see or hear: ['p', scorer, points], ['e', player, event]...
  tell(...what) {
    if (this.host) this.log.push(what);
  }

  // Every frame, also while the match stands still.
  tick(dt) {
    this.since += dt;
    if (!this.host || this.g.intro || this.since < SEND) return;
    this.since = 0;
    const { g } = this;
    const b = g.ball;
    const m = g.match;
    const fx = (o) => Object.entries(o.effects).map(([slot, e]) => [slot, e.kind, r2(num(e.value, 1)), r2(e.t), r2(e.total)]);
    this.link.send({
      t: 's',
      e: this.echo,
      b: [b.x, b.y, b.vx, b.vy, b.spin, b.curve, b.hot, b.hold, b.ghostTime, b.ghostSide].map((v) => r2(num(v))),
      f: fx(b),
      p: g.players.map((p) => [...[p.x, p.y, p.vx, p.vy, p.power].map(r2), p.onGround ? 1 : 0, fx(p)]),
      m: [m.scores[0], m.scores[1], m.state, r2(m.timeLeft), m.overtime ? 1 : 0, m.winner, m.lastBall ? 1 : 0],
      r: g.rally,
      z: g.freeze > 0 || g.countdown > 0 || this.waiting ? 1 : 0,
      q: this.log,
    });
    this.log = [];
  }

  // ---- Guest ----

  guestStep(dt) {
    const { g } = this;
    const p = g.players[this.me];
    const them = g.players[1 - this.me];
    const input = g.input.get(0, true);
    this.sendInput(input, dt);

    const s = this.state;
    this.state = null;
    if (s) this.apply(s);
    if (!this.still) {
      // Own hero: moves right away. Digs and smashes are decided by the host.
      if (input.action) p.pressSmart(input, g.ball);
      if (input.smartDig) {
        p.queueSmartDig(g.ball, (input.right ? 1 : 0) - (input.left ? 1 : 0));
        p.digCooldown = Math.max(p.digCooldown, 0.4);
      }
      p.step(dt, input, { gravMul: g.arenaGravMul });
      them.events.length = 0;
      them.prevX = them.x;
      them.prevY = them.y;
      them.x += them.vx * dt;
      if (!them.onGround) {
        them.vy += CONFIG.physics.gravity * dt;
        them.y = Math.max(0, them.y + them.vy * dt);
      }
      g.ball.step(dt, g.net, [], { gravMul: g.arenaGravMul });
      updateSupers(g, dt);
      if (g.match.state === 'play' && !g.match.overtime) g.match.timeLeft = Math.max(0, g.match.timeLeft - dt);
    } else {
      for (const o of [...g.players, g.ball]) { o.prevX = o.x; o.prevY = o.y; }
    }
    let todo = this.todo ?? [];
    if (todo.length > 40) todo = todo.filter(([kind]) => kind === 'o' || kind === 't'); // back from another tab
    this.todo = [];
    todo.forEach((q) => this.happen(q));
    feedback.playerEvents(g);
    g.freeze = g.slowMo = 0; // the host already slowed down for both
  }

  sendInput(input, dt) {
    const h = HELD.reduce((a, k, i) => a | (input[k] ? 1 << i : 0), 0);
    const t = TAPS.reduce((a, k, i) => a | (input[k] ? 1 << i : 0), 0);
    this.quietFor = (this.quietFor ?? 0) + dt;
    if (h === this.lastHeld && !t && !input.mash && this.quietFor < 0.1) return;
    this.lastHeld = h;
    this.quietFor = 0;
    this.link.send({ t: 'i', h, p: t, m: input.mash, s: Math.round(performance.now()) });
  }

  apply(s) {
    const { g } = this;
    if (!Array.isArray(s.b) || !Array.isArray(s.p) || !Array.isArray(s.m)) return;
    if (s.e && s.e !== this.echoed) this.rtt += (Math.min(0.4, Math.max(0, (performance.now() - s.e) / 1000)) - this.rtt) * 0.1;
    this.echoed = s.e;
    const lag = Math.min(0.08, this.rtt / 2); // how old this state is
    this.still = !!s.z;

    const b = g.ball;
    const v = s.b.map((x) => num(x));
    [b.vx, b.vy, b.spin, b.curve, b.hot, b.hold, b.ghostTime, b.ghostSide] = v.slice(2);
    const moving = !this.still && b.hold <= 0;
    this.pull(b, v[0] + (moving ? v[2] * lag : 0), v[1] + (moving ? v[3] * lag : 0), 0.4, 1.6);
    b.effects = effects(s.f);

    s.p.slice(0, 2).forEach((d, i) => {
      const p = g.players[i];
      const mine = i === this.me;
      const [x, y, vx, vy, power] = d.slice(0, 5).map((n) => num(n));
      p.power = power;
      p.effects = effects(d[6]);
      if (mine) {
        // Pulled softly: the host sees our moves a moment later than we do.
        const far = Math.abs(x - p.x) > 2.2 || Math.abs(y - p.y) > 2.6;
        const air = !d[5] && !p.onGround;
        this.pull(p, x, far || air ? y : p.y, far ? 1 : 0.07, 9);
        if (far) { p.vx = vx; p.vy = vy; p.onGround = !!d[5]; }
      } else {
        p.vx = vx;
        p.vy = vy;
        p.onGround = !!d[5];
        this.pull(p, x + vx * lag, Math.max(0, y), 0.45, 1.8);
      }
    });

    const m = g.match;
    const [a, c, state, time, ot, winner, lastBall] = s.m;
    if (m.state !== 'over') {
      const changed = m.scores[0] !== a || m.scores[1] !== c;
      m.scores = [num(a), num(c)];
      if (changed) g.showScores();
      if (state === 'play' || state === 'point') m.state = state;
      m.timeLeft = num(time);
      m.overtime = !!ot;
      m.lastBall = !!lastBall;
      m.winner = winner ? 1 : 0;
    }
    g.rally = num(s.r);
  }

  // Move o toward (x, y): a bit at a time, or at once when it is too far off.
  pull(o, x, y, share, snap) {
    const k = Math.hypot(x - o.x, y - o.y) > snap ? 1 : share;
    o.x += (x - o.x) * k;
    o.y += (y - o.y) * k;
    if (k === 1) { o.prevX = o.x; o.prevY = o.y; }
  }

  // Something the host told us about.
  happen([kind, a, c]) {
    const { g } = this;
    if (kind === 'e') {
      if (g.players[a] && !(a === this.me && MOVE_EVENTS.has(c))) g.players[a].events.push(String(c));
    } else if (kind === 's' && g.players[a]) {
      g.players[a].power = c === 'super' ? 1 : 0.6; // show the same super here
      trySuper(g, a);
    } else if (kind === 'p') { feedback.point(g, a ? 1 : 0, num(c, 1)); g.court.celebrate(a ? 1 : 0); }
    else if (kind === 'l') feedback.splash(g, num(a), num(c, 8));
    else if (kind === 'v') { g.finale.replay.cutRally(); clearTimers(g); g.hud.hideBanner(); }
    else if (kind === 'c') {
      g.hud.countdown(a > 0 ? String(num(a)) : L('BAŞLA!', 'GO!'));
      g.sound(a > 0 ? 'tick' : 'go');
      if (!(a > 0)) setTimeout(() => g.hud.countdown(''), 600);
    } else if (kind === 't') g.goldenPoint();
    else if (kind === 'o') {
      g.match.state = 'over';
      g.match.winner = a ? 1 : 0;
      g.match.endedByPoint = !!c;
      g.onMatchOver(g.match.winner);
    }
  }
}

function effects(list) {
  const out = Object.create(null);
  for (const e of Array.isArray(list) ? list : []) {
    const [slot, kind, value, t, total] = e;
    out[String(slot)] = { kind: String(kind), value: Math.min(5, num(value, 1)), t: num(t), total: num(total, 1) || 1 };
  }
  return out;
}

// ---------------------------------------------------------------- start and end

export async function startOnline(g, link) {
  g.endTutorial();
  g.endSpecial();
  g.targets.stop();
  g.menu.leave();
  g.tour = null;
  g.tower = null;
  g.team2v2 = null;
  g.bossRound = false;
  const online = new OnlineMatch(g, link);
  const { setup } = online;
  const spec = { kind: 'online', online, setup, twist: null, over: (game, won) => onlineOver(game, online, won) };
  g.special = spec;
  document.body.classList.add('online');
  g.intro = true;
  g.hud.setVisible(false);
  g.mode = 'online';
  g.applySetup(setup);
  document.body.classList.add('in-menu');
  const name = (o) => (o.stranger ? blobName(blobById(o.hero)) : `${o.name} · ${blobName(blobById(o.hero))}`);
  const [a, b] = online.host ? [link.me, link.them] : [link.them, link.me];
  await playVs({
    left: { ...blobById(a.hero), name: name(a) },
    right: { ...blobById(b.hero), name: name(b) },
    leftTag: online.host ? L('SEN', 'YOU') : L('RAKİP', 'RIVAL'),
    rightTag: online.host ? L('RAKİP', 'RIVAL') : L('SEN', 'YOU'),
    subtitle: `🌐 ONLINE · ${arenaName(setup.arena, arenaById(setup.arena).name)} · ${CONFIG.rules.matchTime}${L('sn', 's')}`,
    portraits: g.menu.portraits,
    sound: (n) => g.sfx.play(n),
  });
  if (g.special !== spec || online.left) return;
  document.body.classList.remove('in-menu');
  g.intro = false;
  g.controllers = [() => g.input.get(0, true), () => online.remoteInput()];
  g.match.rule = 'time';
  g.match.duration = CONFIG.rules.matchTime;
  g.match.winScore = CONFIG.rules.winScore;
  g.hud.setVisible(true);
  online.begin();
}

function onlineOver(g, online, won) {
  g.onAgain = () => online.again();
  const { left, link } = online;
  const [a, b] = g.match.scores;
  const r = g.profile.onlineReward(won, online.host ? a : b, online.host ? b : a, left);
  if (r?.levelUp) g.hud.showLevelUp(g.profile.level);
  return {
    reward: r ? rewardHtml(r, g.profile.level) : L('Rakip 4 sayı oynanmadan ayrıldı. Ödül verilmedi.', 'Opponent left before 4 points. No rewards.'),
    opts: {
      title: left ? L('RAKİP AYRILDI, KAZANDIN!', 'YOUR RIVAL LEFT, YOU WIN!')
        : won ? L('🏆 ZAFER!', '🏆 VICTORY!') : L('YENİLDİN', 'DEFEAT'),
      buttons: left ? [['menu', L('MENÜ', 'MENU')]] : [['again', L('RÖVANŞ ↻', 'REMATCH ↻')], ...(link.them?.stranger && friends.possible && !online.wantFriend ? [['friend', L('🤝 ARKADAŞ EKLE', '🤝 ADD FRIEND')]] : []), ['menu', L('MENÜ', 'MENU')]],
    },
  };
}
