import { MATCH_SERVER, serverUrl } from './server.js';

// The friends list on our own server (sunucu/src/friends.js). Nothing is sent before the player asks for a
// friend code; from then on the game says hello each time it opens, so friends see each other online.

const KEY = 'blobVolleyFriends'; // { code, key }: the key proves the code is ours
export const FRIEND_CODE = 6;
export const cleanFriendCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, FRIEND_CODE);
const RETRY = [2000, 5000, 15000, 60000];
const PING = 40000;

class Friends {
  constructor() {
    this.list = [];       // { code, name, hero, cups, on: 'on' | 'busy' | 'off' }
    this.asks = [];       // { code, name, hero, cups }
    this.guests = 0;      // players who came by my invitation ...
    this.grown = 0;       // ... and those of them who reached level 3
    this.hosted = false;  // somebody invited me
    this.online = false;  // the line stands
    this.tries = 0;
    this.playing = false;
    this.heard = new Set();
    try { this.id = JSON.parse(localStorage.getItem(KEY)); } catch { /* blocked */ }
    if (!this.id?.code || !this.id?.key) this.id = null;
  }

  get possible() { return !!MATCH_SERVER; }
  get code() { return this.id?.code ?? ''; }

  // fn(kind, message) on every news; returns the way to stop listening.
  listen(fn) { this.heard.add(fn); return () => this.heard.delete(fn); }
  news(kind, m) { [...this.heard].forEach((fn) => fn(kind, m)); }

  // me: () => ({ name, hero, cups, level }). Called once when the game opens.
  begin(me) {
    this.me = me;
    if (!this.possible) return;
    addEventListener('visibilitychange', () => { if (!document.hidden && this.id && !this.online) { this.tries = 0; this.connect(); } });
    setInterval(() => { if (this.online && !document.hidden) this.ping(); }, PING);
    if (this.id) this.connect();
  }

  // Get a code (first time) or make sure the line stands. Resolves to true once we are in.
  join() {
    if (this.online) return Promise.resolve(true);
    return new Promise((done) => {
      const end = (ok) => { stop(); clearTimeout(t); done(ok); };
      const stop = this.listen((kind) => { if (kind === 'list') end(true); });
      const t = setTimeout(() => end(false), 8000);
      this.connect();
    });
  }

  connect() {
    clearTimeout(this.again);
    if (this.ws) { this.ws.onclose = this.ws.onmessage = null; this.ws.close(); }
    const ws = new WebSocket(serverUrl('ws', '/dost'));
    this.ws = ws;
    ws.onopen = () => { this.told = JSON.stringify(this.me()); this.say({ t: 'hi', ...this.id, ...this.me() }); };
    ws.onmessage = (e) => {
      this.pong = true;
      if (e.data === 'pong') return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      this.read(m);
    };
    ws.onclose = () => this.lost();
  }

  lost() {
    this.ws = null;
    const was = this.online;
    this.online = false;
    if (was) this.news('line');
    if (!this.id) return;
    this.again = setTimeout(() => this.connect(), RETRY[Math.min(this.tries++, RETRY.length - 1)]);
  }

  // A line that died without a word is noticed when no answer comes.
  ping() {
    this.pong = false;
    try { this.ws.send('ping'); } catch { /* closing */ }
    setTimeout(() => { if (this.online && !this.pong && this.ws) { this.ws.onclose = null; this.ws.close(); this.lost(); } }, 8000);
  }

  keep(id) {
    this.id = id;
    try { if (id) localStorage.setItem(KEY, JSON.stringify(id)); else localStorage.removeItem(KEY); } catch { /* blocked */ }
  }

  read(m) {
    if (m.t === 'you') this.keep({ code: String(m.code), key: String(m.key) });
    else if (m.t === 'unknown' || m.t === 'forgotten') { // the server does not know this code (any more)
      this.keep(null);
      this.list = [];
      this.asks = [];
      this.guests = this.grown = 0;
      this.hosted = false;
      this.news('gone');
    } else if (m.t === 'list') {
      const first = !this.online;
      this.online = true;
      this.tries = 0;
      this.list = m.friends;
      this.asks = m.asks;
      this.guests = m.guests ?? 0;
      this.grown = m.grown ?? 0;
      this.hosted = !!m.hosted;
      if (first && this.playing) this.say({ t: 'busy', busy: true });
      this.news('list');
    } else if (m.t === 'is') {
      const f = this.list.find((x) => x.code === m.code);
      if (f) Object.assign(f, { name: m.name, hero: m.hero, cups: m.cups, on: m.on });
      this.news('list');
    } else this.news(m.t, m); // added, found, tips, host, call, stop, deny, meet
  }

  say(m) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }

  // Delete my code and everything the server knows about me. False: could not reach it.
  forget() {
    if (!this.id) return Promise.resolve(true);
    if (!this.online) return Promise.resolve(false);
    return new Promise((done) => {
      const end = (ok) => { stop(); clearTimeout(t); done(ok); };
      const stop = this.listen((kind) => { if (kind === 'gone') end(true); });
      const t = setTimeout(() => end(false), 8000);
      this.say({ t: 'forget' });
    });
  }

  // In a match friends see "playing" and cannot call.
  setPlaying(on) {
    if (this.playing === on) return;
    this.playing = on;
    if (this.online) this.say({ t: 'busy', busy: on });
  }

  // Name, hero, trophies or level may have changed since the last time.
  refresh() {
    if (!this.online) return;
    const now = JSON.stringify(this.me());
    if (this.told !== now) this.say({ t: 'me', ...this.me() });
    this.told = now;
  }
}

export const friends = new Friends();
