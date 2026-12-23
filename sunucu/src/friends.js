import { DurableObject } from 'cloudflare:workers';
import { cleanName, fold } from './names.js';

// Friends: everyone who wants friends gets a code. Whoever has your code can ask; you are friends once you
// say yes. Friends see each other online and can call each other into a match (played over the relay, like
// matches with strangers).
//
// Everyone with a code can be found by name or code and is suggested to others; the game says so before it asks
// for a code. Who invited whom is kept to count the invited players that reached level 3 (rewards are given by
// the game itself).
//
// Kept per player: code, name, hero, trophies, level, who invited them, friends, open and refused requests, last
// visit. No address, no e-mail. The key that proves "this code is mine" is only kept as a hash. 'forget' deletes all of it, and so
// does a year without a visit.

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const LENGTH = 6;
const MAX_FRIENDS = 50;
const MAX_ASKS = 20;
const MAX_TEXT = 500;
const PER_MINUTE = 60;       // messages one player may send
const RING = 30_000;         // a call can be answered this long
const DAY = 24 * 3600_000;
const YEAR = 365 * DAY;
const GROWN = 3;             // an invited player counts from this level on
const FOUND = 12;            // most players in one answer
const CARD = 'p.code, p.name, p.hero, p.cups'; // what others see

const newCode = () => [...crypto.getRandomValues(new Uint32Array(LENGTH))].map((n) => ALPHABET[n % ALPHABET.length]).join('');
const newKey = () => [...crypto.getRandomValues(new Uint8Array(20))].map((n) => n.toString(16).padStart(2, '0')).join('');
const isCode = (c) => typeof c === 'string' && c.length === LENGTH && [...c].every((x) => ALPHABET.includes(x));
const cleanHero = (s) => String(s ?? '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20);
const whole = (n, max) => (Number.isFinite(n) ? Math.max(0, Math.min(max, Math.floor(n))) : 0);
async function hash(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(d)].map((n) => n.toString(16).padStart(2, '0')).join('');
}

export class Friends extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (code TEXT PRIMARY KEY, key TEXT NOT NULL, name TEXT NOT NULL, hero TEXT NOT NULL, seen INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS by_seen ON players (seen);
      CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, PRIMARY KEY (a, b));
      CREATE TABLE IF NOT EXISTS asks (who TEXT NOT NULL, whom TEXT NOT NULL, PRIMARY KEY (who, whom));
      CREATE INDEX IF NOT EXISTS by_whom ON asks (whom);
      CREATE TABLE IF NOT EXISTS refused (who TEXT NOT NULL, whom TEXT NOT NULL, PRIMARY KEY (who, whom));`);
    // Later additions. low: the name as it is searched for.
    const has = new Set(this.sql.exec('PRAGMA table_info(players)').toArray().map((c) => c.name));
    if (!has.has('cups')) {
      this.sql.exec(`ALTER TABLE players ADD COLUMN cups INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE players ADD COLUMN level INTEGER NOT NULL DEFAULT 1;
        ALTER TABLE players ADD COLUMN host TEXT;
        ALTER TABLE players ADD COLUMN low TEXT NOT NULL DEFAULT '';
        CREATE INDEX by_low ON players (low);
        CREATE INDEX by_host ON players (host);`);
    }
    // Answered without waking this object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    // Who is here: code -> sockets (several tabs). Rebuilt from the sockets after a sleep.
    this.here = new Map();
    for (const ws of ctx.getWebSockets()) {
      const me = ws.deserializeAttachment();
      if (me?.code) this.enter(me.code, ws);
    }
  }

  // Socket: { greeted, code, busy, call: { to, at } | null, n: messages in the minute that began at 'from' }
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code: null, busy: false, call: null, n: 0, from: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }

  enter(code, ws) { if (!this.here.has(code)) this.here.set(code, new Set()); this.here.get(code).add(ws); }

  async webSocketMessage(ws, text) {
    const me = ws.deserializeAttachment();
    const now = Date.now();
    if (now - me.from > 60_000) { me.from = now; me.n = 0; }
    me.n++;
    ws.serializeAttachment(me);
    if (typeof text !== 'string' || text.length > MAX_TEXT || me.n > PER_MINUTE) { shut(ws); return; }
    let m;
    try { m = JSON.parse(text); } catch { shut(ws); return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') { if (!me.greeted) { this.set(ws, { greeted: true }); await this.hello(ws, m); } return; }
    if (!me.code) return;
    const { code } = me;
    const other = isCode(m.code) && m.code !== code ? m.code : null;
    if (m.t === 'me') this.rename(code, m);
    else if (m.t === 'find') this.find(ws, code, m.q);
    else if (m.t === 'tips') this.tips(ws, code);
    else if (m.t === 'busy') { this.set(ws, { busy: !!m.busy }); this.tellFriends(code); }
    else if (m.t === 'forget') this.forget(code);
    else if (m.t === 'stop') this.hangUp(ws);
    else if (m.t === 'host') say(ws, { t: 'host', how: other ? this.setHost(code, other) : isCode(m.code) ? 'self' : 'none' });
    else if (!other) { if (m.t === 'add') say(ws, { t: 'added', how: isCode(m.code) ? 'self' : 'none' }); }
    else if (m.t === 'add') say(ws, { t: 'added', how: this.add(code, other), code: other });
    else if (m.t === 'yes') { if (this.asked(other, code)) this.add(code, other); }
    else if (m.t === 'no') {
      if (!this.asked(other, code)) return;
      this.sql.exec('DELETE FROM asks WHERE who = ? AND whom = ?', other, code);
      this.sql.exec('INSERT OR IGNORE INTO refused (who, whom) VALUES (?, ?)', other, code); // asking again stays unheard
      this.list(code);
    }
    else if (m.t === 'drop') this.drop(code, other);
    else if (m.t === 'call') this.call(ws, code, other);
    else if (m.t === 'take') this.answer(code, other, true);
    else if (m.t === 'deny') this.answer(code, other, false);
  }

  webSocketClose(ws) { this.leave(ws); shut(ws); }
  webSocketError(ws) { this.leave(ws); }

  leave(ws) {
    const { code } = ws.deserializeAttachment() ?? {};
    if (!code) return;
    this.hangUp(ws);
    const all = this.here.get(code);
    if (!all?.delete(ws)) return;
    if (!all.size) this.here.delete(code);
    this.tellFriends(code);
  }

  // ---- Who are you ----

  async hello(ws, m) {
    let { code } = m;
    const now = Date.now();
    if (code) {
      const h = await hash(m.key);
      const row = isCode(code) ? this.player(code) : null;
      if (!row || row.key !== h) { say(ws, { t: 'unknown' }); shut(ws); return; }
    } else {
      const key = newKey();
      const h = await hash(key);
      do code = newCode(); while (this.player(code));
      this.sql.exec("INSERT INTO players (code, key, name, hero, seen) VALUES (?, ?, '', '', ?)", code, h, now);
      say(ws, { t: 'you', code, key });
      for (const old of this.sql.exec('SELECT code FROM players WHERE seen < ? LIMIT 5', now - YEAR).toArray()) this.erase(old.code);
    }
    this.write(code, m);
    if (ws.readyState !== WebSocket.OPEN) return; // gone while we were counting
    this.set(ws, { code });
    this.enter(code, ws);
    this.list(code);
    this.tellFriends(code);
  }

  player(code) { return this.sql.exec('SELECT * FROM players WHERE code = ?', code).toArray()[0] ?? null; }

  write(code, m) {
    const name = cleanName(m.name);
    this.sql.exec('UPDATE players SET name = ?, low = ?, hero = ?, cups = ?, level = MAX(level, ?), seen = ? WHERE code = ?',
      name, fold(name), cleanHero(m.hero), whole(m.cups, 99999), whole(m.level, 999), Date.now(), code);
  }

  rename(code, m) {
    const was = this.player(code);
    this.write(code, m);
    this.tellFriends(code);
    if (was.host && was.level < GROWN && whole(m.level, 999) >= GROWN) this.list(was.host);
  }

  // ---- Meeting people ----

  // Players whose name starts with q, or the one with this code.
  find(ws, code, q) {
    const low = fold(String(q ?? '').slice(0, 14)).trim();
    const exact = String(q ?? '').trim().toUpperCase();
    const list = isCode(exact) ? this.sql.exec(`SELECT ${CARD} FROM players p WHERE p.code = ?`, exact).toArray() : [];
    if (low.length >= 2) {
      list.push(...this.sql.exec(`SELECT ${CARD} FROM players p WHERE p.low >= ? AND p.low < ? AND p.code != ? ORDER BY p.low, p.seen DESC LIMIT ?`,
        low, `${low}\u{10ffff}`, exact, FOUND).toArray());
    }
    say(ws, { t: 'found', q: String(q ?? '').slice(0, 14), list: this.known(code, list.filter((p) => p.code !== code)) });
  }

  // Some of those who played last and have nothing to do with me yet.
  tips(ws, code) {
    const list = this.sql.exec(`SELECT ${CARD} FROM players p WHERE p.code != ?1 AND p.seen > ?2
        AND NOT EXISTS (SELECT 1 FROM friends WHERE a = ?1 AND b = p.code)
        AND NOT EXISTS (SELECT 1 FROM asks WHERE (who = ?1 AND whom = p.code) OR (whom = ?1 AND who = p.code))
        AND NOT EXISTS (SELECT 1 FROM refused WHERE (who = ?1 AND whom = p.code) OR (whom = ?1 AND who = p.code))
        ORDER BY p.seen DESC LIMIT 40`, code, Date.now() - 30 * DAY).toArray();
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    say(ws, { t: 'tips', list: this.known(code, list.slice(0, 8)) });
  }

  known(code, list) {
    return list.map((p) => ({ ...p, on: this.state(p.code), is: this.areFriends(code, p.code) ? 'friend' : this.asked(code, p.code) ? 'asked' : '' }));
  }

  // "Who told you about the game?" Once, and only for new players.
  setHost(code, other) {
    const me = this.player(code);
    const host = this.player(other);
    if (!host) return 'none';
    if (me.host || me.level >= GROWN || host.host === code) return 'late';
    this.sql.exec('UPDATE players SET host = ? WHERE code = ?', other, code);
    if (!this.areFriends(code, other)) this.add(code, other);
    this.list(code);
    this.list(other);
    return 'ok';
  }

  forget(code) {
    const near = [...this.friendsOf(code), ...this.sql.exec('SELECT whom FROM asks WHERE who = ?', code).toArray().map((r) => r.whom)];
    const mine = [...(this.here.get(code) ?? [])];
    mine.forEach((ws) => this.hangUp(ws));
    this.here.delete(code);
    this.erase(code);
    for (const ws of mine) { this.set(ws, { code: null }); say(ws, { t: 'forgotten' }); shut(ws); }
    near.forEach((c) => this.list(c));
  }

  erase(code) {
    this.sql.exec('DELETE FROM players WHERE code = ?', code);
    this.sql.exec('DELETE FROM friends WHERE a = ? OR b = ?', code, code);
    this.sql.exec('DELETE FROM asks WHERE who = ? OR whom = ?', code, code);
    this.sql.exec('DELETE FROM refused WHERE who = ? OR whom = ?', code, code);
    this.sql.exec('UPDATE players SET host = NULL WHERE host = ?', code);
  }

  // ---- The list ----

  friendsOf(code) { return this.sql.exec('SELECT b FROM friends WHERE a = ?', code).toArray().map((r) => r.b); }
  areFriends(a, b) { return this.sql.exec('SELECT 1 FROM friends WHERE a = ? AND b = ?', a, b).toArray().length > 0; }
  asked(who, whom) { return this.sql.exec('SELECT 1 FROM asks WHERE who = ? AND whom = ?', who, whom).toArray().length > 0; }

  state(code) {
    const all = [...(this.here.get(code) ?? [])];
    if (!all.length) return 'off';
    return all.some((ws) => ws.deserializeAttachment()?.busy) ? 'busy' : 'on';
  }

  list(code) {
    if (!this.here.has(code)) return;
    const friends = this.sql.exec(`SELECT ${CARD} FROM friends f JOIN players p ON p.code = f.b WHERE f.a = ?`, code).toArray()
      .map((p) => ({ ...p, on: this.state(p.code) }));
    const asks = this.sql.exec(`SELECT ${CARD} FROM asks q JOIN players p ON p.code = q.who WHERE q.whom = ?`, code).toArray();
    const guests = this.sql.exec('SELECT COUNT(*) AS n, COALESCE(SUM(level >= ?), 0) AS grown FROM players WHERE host = ?', GROWN, code).one();
    this.tell(code, { t: 'list', friends, asks, guests: guests.n, grown: guests.grown, hosted: !!this.player(code)?.host });
  }

  tellFriends(code) {
    const p = this.player(code);
    if (!p) return;
    const m = { t: 'is', code, name: p.name, hero: p.hero, cups: p.cups, on: this.state(code) };
    for (const f of this.friendsOf(code)) this.tell(f, m);
  }

  add(code, other) {
    if (!this.player(other)) return 'none';
    if (this.areFriends(code, other)) return 'already';
    if (this.friendsOf(code).length >= MAX_FRIENDS || this.friendsOf(other).length >= MAX_FRIENDS) return 'full';
    if (this.asked(other, code)) { // both want it
      this.sql.exec('DELETE FROM asks WHERE (who = ? AND whom = ?) OR (who = ? AND whom = ?)', other, code, code, other);
      this.sql.exec('INSERT OR IGNORE INTO friends (a, b) VALUES (?, ?), (?, ?)', code, other, other, code);
      this.list(code);
      this.list(other);
      return 'friends';
    }
    if (this.sql.exec('SELECT 1 FROM refused WHERE who = ? AND whom = ?', code, other).toArray().length) return 'asked';
    this.sql.exec('DELETE FROM refused WHERE who = ? AND whom = ?', other, code); // I changed my mind
    if (this.sql.exec('SELECT COUNT(*) AS n FROM asks WHERE whom = ?', other).one().n >= MAX_ASKS) return 'full';
    this.sql.exec('INSERT OR IGNORE INTO asks (who, whom) VALUES (?, ?)', code, other);
    this.list(other);
    return 'asked';
  }

  drop(code, other) {
    this.sql.exec('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', code, other, other, code);
    this.list(code);
    this.list(other);
  }

  // ---- Come and play ----

  call(ws, code, other) {
    this.hangUp(ws);
    if (!this.areFriends(code, other) || this.state(other) !== 'on') { say(ws, { t: 'deny', code: other }); return; }
    this.set(ws, { call: { to: other, at: Date.now() } });
    const p = this.player(code);
    this.tell(other, { t: 'call', code, name: p.name, hero: p.hero });
  }

  hangUp(ws) {
    const { code, call } = ws.deserializeAttachment() ?? {};
    if (!call) return;
    this.set(ws, { call: null });
    this.tell(call.to, { t: 'stop', code });
  }

  // code answers the call of other.
  answer(code, other, yes) {
    const ws = [...(this.here.get(other) ?? [])].find((w) => {
      const { call } = w.deserializeAttachment();
      return call?.to === code && Date.now() - call.at < RING;
    });
    if (!ws) { if (yes) this.tell(code, { t: 'stop', code: other }); return; }
    this.set(ws, { call: null });
    if (!yes) { say(ws, { t: 'deny', code }); return; }
    const room = crypto.randomUUID().replaceAll('-', '');
    say(ws, { t: 'meet', room });
    this.tell(code, { t: 'meet', room });
  }

  set(ws, more) { ws.serializeAttachment({ ...ws.deserializeAttachment(), ...more }); }
  tell(code, m) { for (const ws of this.here.get(code) ?? []) say(ws, m); }
}

function say(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
function shut(ws) { try { ws.close(1000, 'bye'); } catch {} }
