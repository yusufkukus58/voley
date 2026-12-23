import { DurableObject } from 'cloudflare:workers';
export { Friends } from './friends.js';

// Three jobs:
//   /ara  (WebSocket) the queue: whoever comes second meets whoever is waiting. The server passes their
//         connection letters on, then both leave and the match runs over Cloudflare's relay (TURN).
//         Neither ever learns the other's internet address. With &room= only the two who know that room
//         meet (a friend's call, see friends.js).
//   /ice  relay passwords for rooms with a code, so friends also connect on difficult networks.
//   /dost (WebSocket) friends: friends.js, which also says what is kept.
// Otherwise nothing about players is stored or logged, only how many lines were handed out today.

const VERSIONS = ['1'];           // same number as VERSION in src/core/online.js
const FRESH = 40_000;             // someone waiting longer than this has gone (the game gives up earlier)
const MAX_LETTER = 16_000;
const MAX_LETTERS = 80;
const HOUR = 3600;

const HOSTS = [/(^|\.)crazygames\.[a-z]{2,3}(\.[a-z]{2})?$/, /^blobvolley\.app\.local$/, /^localhost$/, /^127\.0\.0\.1$/];
export function allowed(origin) {
  try { return HOSTS.some((h) => h.test(new URL(origin).hostname)); } catch { return false; }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin');
    if (!['/ara', '/ice', '/dost'].includes(url.pathname)) return new Response('Blob Volley', { status: 404 });
    if (!allowed(origin)) return new Response('no', { status: 403 });
    const cors = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Cache-Control': 'no-store' };
    const v = url.searchParams.get('v');
    if (!VERSIONS.includes(v)) return new Response('version', { status: 400, headers: cors });
    const { success } = await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'local' });
    if (!success) return new Response('slow down', { status: 429, headers: cors });
    if (url.pathname === '/ice') {
      const ice = await purse(env).ice();
      return Response.json({ ice }, { status: ice ? 200 : 503, headers: cors });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    if (url.pathname === '/dost') return env.FRIENDS.get(env.FRIENDS.idFromName('all')).fetch(req);
    const room = url.searchParams.get('room');
    if (room !== null && !/^[0-9a-f]{32}$/.test(room)) return new Response('room', { status: 400 });
    return env.LOBBY.get(env.LOBBY.idFromName(room ? `room-${room}` : `v${v}`)).fetch(req);
  },
};

// The one lobby that hands out relay passwords and counts them, for all queues and rooms together.
const purse = (env) => env.LOBBY.get(env.LOBBY.idFromName('purse'));

export class Lobby extends DurableObject {
  // Everything about a socket is kept on the socket: the object may sleep while people wait.
  // { id, at, mate: id of the rival or null, sent: letters so far }
  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const me = { id: crypto.randomUUID(), at: Date.now(), mate: null, sent: 0 };
    const waiting = this.others(server).find((w) => !w.info.mate && !w.info.left && me.at - w.info.at < FRESH);
    if (waiting) me.mate = waiting.info.id;
    server.serializeAttachment(me);
    if (waiting) {
      // Both are taken before anything is awaited: a third one cannot slip in between.
      waiting.ws.serializeAttachment({ ...waiting.info, mate: me.id });
      this.ctx.waitUntil(this.introduce(waiting.ws, server));
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async introduce(host, guest) {
    const ice = await purse(this.env).ice().catch(() => null);
    // No relay, no match: strangers never get a direct line.
    if (!ice) { for (const ws of [host, guest]) { say(ws, { t: 'sorry' }); shut(ws); } return; }
    say(guest, { t: 'match', host: false, ice });
    say(host, { t: 'match', host: true, ice });
  }

  others(ws) {
    return this.ctx.getWebSockets().filter((w) => w !== ws && w.readyState === WebSocket.OPEN)
      .map((w) => ({ ws: w, info: w.deserializeAttachment() })).filter((w) => w.info);
  }

  webSocketMessage(ws, text) {
    const me = ws.deserializeAttachment();
    if (typeof text !== 'string' || text.length > MAX_LETTER || !me?.mate || me.sent >= MAX_LETTERS) { shut(ws); return; }
    let m;
    try { m = JSON.parse(text); } catch { shut(ws); return; }
    if (m?.t !== 'letter') return;
    ws.serializeAttachment({ ...me, sent: me.sent + 1 });
    const mate = this.others(ws).find((w) => w.info.id === me.mate);
    if (mate) say(mate.ws, { t: 'letter', sdp: m.sdp, ice: m.ice });
  }

  webSocketClose(ws, code) { this.gone(ws, code); shut(ws); }
  webSocketError(ws) { this.gone(ws, 1006); }

  // 4000: the line stands, the queue is no longer needed.
  gone(ws, code) {
    const me = ws.deserializeAttachment();
    if (!me) return;
    ws.serializeAttachment({ ...me, left: true });
    if (code === 4000 || !me.mate) return;
    const mate = this.others(ws).find((w) => w.info.id === me.mate);
    if (mate) { say(mate.ws, { t: 'gone' }); shut(mate.ws); }
  }

  // Relay servers with a password for one hour, or null: no key, over today's limit, or Cloudflare said no.
  // DAILY_LINES: a match moves about 3 MB through the relay (measured), 1,000 a day is about 100 GB a month of
  // the 1,000 GB that are free. It counts lines, not traffic: no hard guarantee against a bill.
  async ice() {
    const { TURN_KEY_ID: id, TURN_KEY_API_TOKEN: token, LOCAL_TEST } = this.env;
    if (!id || !token) return LOCAL_TEST === 'yes' ? [] : null;
    const day = new Date().toISOString().slice(0, 10);
    const count = (await this.ctx.storage.get('count')) ?? {};
    const n = count.day === day ? count.n : 0;
    if (n >= Number(this.env.DAILY_LINES)) return null;
    await this.ctx.storage.put('count', { day, n: n + 1 });
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: HOUR }),
      });
      if (!r.ok) return null;
      const { iceServers } = await r.json();
      return iceServers?.some((s) => s.credential) ? iceServers : null;
    } catch { return null; }
  }
}

function say(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
function shut(ws) { try { ws.close(1000, 'bye'); } catch {} }
