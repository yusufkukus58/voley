import { Link } from './online.js';
import { LOCAL, MATCH_SERVER, serverUrl } from './server.js';

// FIND A RIVAL: the queue on our own small server (sunucu/). It only brings two players together; the match
// itself runs over a relay, so strangers never see each other's internet address.

const NOBODY = 12000;  // this long nobody: a match against the computer
const CONNECT = 9000;  // ... and this long for the line once a rival is found

// Relay servers for a room with a code: helps friends on difficult networks. null: do without.
export async function relays() {
  if (!MATCH_SERVER) return null;
  try {
    const r = await fetch(serverUrl('http', '/ice'), { signal: AbortSignal.timeout(2500) });
    const { ice } = await r.json();
    return ice?.length ? ice : null;
  } catch { return null; }
}

// on: like Link, plus nobody() when there is no rival right now. room: a friend's call, only the two who know it
// meet there.
export class StrangerLink extends Link {
  constructor(me, on, room = '') {
    super(me, on);
    this.found = true;       // over our server, not by a room code
    this.stranger = !room;
    this.room = room;
  }

  async open() {
    this.until = performance.now() + NOBODY;
    this.search();
  }

  search() {
    if (this.dead) return;
    this.drop();
    const left = this.until - performance.now();
    if (left < 500) { this.nobody(); return; }
    this.slow = setTimeout(() => this.nobody(), left);
    const ws = new WebSocket(serverUrl('ws', '/ara') + (this.room && `&room=${this.room}`));
    this.ws = ws;
    const mine = (fn) => (e) => { if (!this.dead && ws === this.ws) fn(e); };
    ws.onmessage = mine((e) => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'match') this.meet(m);
      else if (m.t === 'letter') this.read(m).catch(() => this.again());
      else if (m.t === 'gone') this.again();
      else if (m.t === 'sorry') this.nobody();
    });
    ws.onclose = mine(() => { if (!this.lineUp) this.again(); });
  }

  // The rival left or the line did not work: back into the queue for the time that is left.
  again() {
    if (this.dead || this.them) return;
    this.drop();
    setTimeout(() => this.search(), 400);
  }

  drop() {
    clearTimeout(this.slow);
    const { ws, pc } = this;
    this.ws = this.pc = this.conn = null;
    this.lineUp = false;
    this.early = [];
    if (ws) { ws.onmessage = ws.onclose = null; ws.close(); }
    pc?.close();
  }

  nobody() {
    if (this.dead || this.them) return;
    this.close();
    this.on.nobody();
  }

  meet({ host, ice }) {
    clearTimeout(this.slow);
    this.slow = setTimeout(() => this.again(), CONNECT);
    this.host = !!host;
    // Only with the server on this computer, which has no relay, may the line be a direct one.
    const direct = LOCAL && !ice?.length;
    const pc = new RTCPeerConnection({ iceServers: ice ?? [], iceTransportPolicy: direct ? 'all' : 'relay' });
    this.pc = pc;
    pc.onicecandidate = (e) => { if (e.candidate && pc === this.pc) this.post({ ice: e.candidate }); };
    pc.onconnectionstatechange = () => {
      if (pc !== this.pc || !['failed', 'closed'].includes(pc.connectionState)) return;
      if (this.them) this.lost(); else this.again();
    };
    if (this.host) {
      this.talk(pc.createDataChannel('match'));
      pc.setLocalDescription().then(() => this.post({ sdp: pc.localDescription })).catch(() => this.again());
    } else pc.ondatachannel = (e) => { if (pc === this.pc) this.talk(e.channel); };
  }

  post(m) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ t: 'letter', ...m })); }

  async read({ sdp, ice }) {
    const { pc } = this;
    if (!pc) return;
    if (sdp) {
      await pc.setRemoteDescription(sdp);
      if (!this.host) { await pc.setLocalDescription(); this.post({ sdp: pc.localDescription }); }
      for (const c of this.early.splice(0)) await pc.addIceCandidate(c);
    } else if (ice) {
      if (pc.remoteDescription) await pc.addIceCandidate(ice); else this.early.push(ice);
    }
  }

  // The channel, dressed as the kind of connection Link knows.
  talk(ch) {
    const on = {};
    const conn = {
      on: (name, fn) => { on[name] = fn; },
      send: (m) => ch.send(JSON.stringify(m)),
      close: () => ch.close(),
      get open() { return ch.readyState === 'open'; },
    };
    ch.onopen = () => {
      this.lineUp = true;
      const { ws } = this;
      this.ws = null;
      if (ws) { ws.onmessage = ws.onclose = null; ws.close(4000); } // the queue is done with us
      on.open?.();
    };
    ch.onmessage = (e) => { try { on.data?.(JSON.parse(e.data)); } catch {} };
    ch.onclose = () => { if (ch === this.channel && this.them) on.close?.(); };
    this.channel = ch;
    this.use(conn);
  }

  close() {
    super.close();
    const { pc } = this;
    // A last "bye" may still be on its way.
    this.pc = null;
    if (this.ws) { this.ws.onmessage = this.ws.onclose = null; this.ws.close(); this.ws = null; }
    if (pc) setTimeout(() => pc.close(), 300);
  }
}
