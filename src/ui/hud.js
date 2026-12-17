import { L, blobName, eventName } from '../core/i18n.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

const EMOTES = ['😎', '🔥', '😂', '👏'];

// Score bar, center banner, live clock, emotes, level-up ribbon and ball marker.
export class Hud {
  constructor(actions) {
    this.root = document.createElement('div');
    this.root.id = 'hud';
    this.root.innerHTML = `
      <div class="score">
        <span>0</span>
        <i>:</i>
        <span>0</span>
      </div>
      <div class="clock hidden"></div>
      <div class="rally-pill hidden"></div>
      <div class="event-pill hidden"></div>
      <div class="power p1"><b></b><span>${L('SÜPER · S', 'SUPER · S')}</span></div>
      <div class="power p2"><b></b><span>${L('SÜPER · ↓', 'SUPER · ↓')}</span></div>
      <div class="fxrow p1"></div><div class="fxrow p2"></div><div class="fxrow mid"></div>
      <div class="ready"></div><div class="ready"></div>
      <div class="emotes-layer"></div>
      <div class="emote-bar">
        <button class="emote-toggle" title="${L('İfadeler (1-4)', 'Emotes (1-4)')}">😄</button>
        <div class="emote-list hidden">
          ${EMOTES.map((em, idx) => `<button data-emote="${em}" title="${L('Tuş', 'Key')} ${idx + 1}">${em}</button>`).join('')}
        </div>
      </div>
      <div class="lvl-ribbon hidden"></div>
      <div class="onboard-hints hidden">
        <span><b>A / D</b> ${L('Hareket', 'Move')}</span>
        <span><b>SPACE</b> ${L('Manşet · Zıpla · Smaç (tek tuş)', 'Dig · Jump · Smash (one key)')}</span>
        <span><b>S / ▼</b> ${L('Süper', 'Super')}</span>
      </div>
      <div class="flash"></div><div class="count"></div>
      <div class="banner hidden"></div>
      <div class="marker hidden">▲</div>
      <button class="pause-btn" title="${L('Duraklat (Esc)', 'Pause (Esc)')}">⏸</button>
      <button class="music-btn" title="${L('Müzik', 'Music')}">🎵</button>
      <button class="mute" title="${L('Ses (M)', 'Sound (M)')}"></button>
      <div class="pause-overlay hidden">
        <div class="pause-card">
          <h2>${L('DURAKLATILDI', 'PAUSED')}</h2>
          <button data-act="resume">${L('DEVAM ET ▶', 'RESUME ▶')}</button>
          <button data-act="restart">${L('YENİDEN BAŞLAT ↻', 'RESTART ↻')}</button>
          <button data-act="menu">${L('ANA MENÜ', 'MAIN MENU')}</button>
          <p class="pause-hints">
            ${L(
              '<b>SPACE</b> her şeyi yapar: top alçaksa manşet, yüksekse zıpla, havadayken smaç<br>Basılı tut: smacı kendi vurur &nbsp;·&nbsp; Tam zamanında ikinci kez bas: KUSURSUZ<br>Hareket: A/D veya ◀/▶ &nbsp;·&nbsp; S / ▼: Mini (yarım bar) / Süper (dolu bar)<br>İstersen: havada W / ▲ plase, geri basılıyken parmak pas<br>Blok: rakip vururken filede zıpla &nbsp;·&nbsp; 🟢 Ödül &nbsp;·&nbsp; 🔴 Tuzak! &nbsp;·&nbsp; 🟡 Top Modu',
              '<b>SPACE</b> does it all: dig a low ball, jump for a high one, smash in the air<br>Keep it down: automatic smash &nbsp;·&nbsp; Time a second press: PERFECT<br>Move: A/D or ◀/▶ &nbsp;·&nbsp; S / ▼: Mini (half bar) / Super (full bar)<br>Optional: W / ▲ in the air = tip, held back = set<br>Block: jump at the net while the rival attacks &nbsp;·&nbsp; 🟢 Buff &nbsp;·&nbsp; 🔴 Trap! &nbsp;·&nbsp; 🟡 Ball Mod',
            )}
          </p>
        </div>
      </div>`;
    document.body.appendChild(this.root);

    this.scoreEls = this.root.querySelectorAll('.score span');
    this.clockEl = this.root.querySelector('.clock');
    this.rallyEl = this.root.querySelector('.rally-pill');
    this.eventEl = this.root.querySelector('.event-pill');
    this.banner = this.root.querySelector('.banner');
    this.powerEls = [...this.root.querySelectorAll('.power')];
    this.readyEls = [...this.root.querySelectorAll('.ready')];
    this.flashEl = this.root.querySelector('.flash');
    this.countEl = this.root.querySelector('.count');
    this.fxRows = [this.root.querySelector('.fxrow.p1'), this.root.querySelector('.fxrow.p2')];
    this.midFxRow = this.root.querySelector('.fxrow.mid');
    this.marker = this.root.querySelector('.marker');
    this.pauseBtn = this.root.querySelector('.pause-btn');
    this.pauseEl = this.root.querySelector('.pause-overlay');
    this.emotesLayer = this.root.querySelector('.emotes-layer');
    this.emoteList = this.root.querySelector('.emote-list');
    this.lvlRibbon = this.root.querySelector('.lvl-ribbon');
    this.hintsEl = this.root.querySelector('.onboard-hints');
    this.activeEmotes = [];
    this.musicBtn = this.root.querySelector('.music-btn');
    this.muteBtn = this.root.querySelector('.mute');
    this.root.querySelector('.emote-toggle').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.emoteList.classList.toggle('hidden');
    });
    this.emoteList.addEventListener('click', (e) => {
      const em = e.target.dataset?.emote;
      if (em) {
        actions.emote?.(em);
        this.emoteList.classList.add('hidden');
      }
    });
    this.musicBtn.addEventListener('click', () => { actions.music?.(); this.musicBtn.blur(); });
    this.muteBtn.addEventListener('click', () => { actions.mute(); this.muteBtn.blur(); });
    this.pauseBtn.addEventListener('click', () => { actions.pause?.(); this.pauseBtn.blur(); });
    this.pauseEl.addEventListener('click', (e) => {
      const act = e.target.dataset?.act;
      if (act) actions[act]?.();
    });
    this.banner.addEventListener('click', (e) => {
      const act = e.target.dataset?.act;
      if (act) actions[act]();
    });
  }

  // blobs: the two picked CONFIG.blobs entries (names and colors in the HUD).
  // twoP: player 2 is a person (show their super key).
  setPlayers(blobs, twoP = false) {
    this.names = blobs.map((b) => (b.id ? blobName(b) : b.name));
    this.colors = blobs.map((b) => hex(b.color));
    this.scoreEls.forEach((el, i) => { el.style.color = this.colors[i]; });
    this.powerEls.forEach((el, i) => el.style.setProperty('--c', this.colors[i]));
    this.powerEls[0].lastElementChild.textContent = twoP ? L('SÜPER · S', 'SUPER · S') : L('SÜPER · S/↓', 'SUPER · S/↓');
    this.powerEls[1].lastElementChild.textContent = twoP ? L('SÜPER · ↓', 'SUPER · ↓') : L('SÜPER', 'SUPER');
  }

  // Super bars beside the score (0..1 each); full bars glow and show the key.
  setPower(values) {
    values.forEach((v, i) => {
      const el = this.powerEls[i];
      const w = `${Math.round(v * 100)}%`;
      if (el.firstElementChild.style.width !== w) el.firstElementChild.style.width = w;
      el.classList.toggle('full', v >= 1);
      el.classList.toggle('half', v >= 0.5 && v < 1);
    });
  }

  // "Super ready" badge over player i's head at screen point at ({x, y}) with key text; null hides it.
  setReady(i, at, key) {
    const el = this.readyEls[i];
    el.classList.toggle('on', !!at);
    if (!at) return;
    if (el.dataset.key !== key) { el.dataset.key = key; el.textContent = `★ ${key}`; }
    el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
  }

  // Active power-up effects per player (and neutral ball effects in the center).
  setEffects(list, ballEffects = []) {
    const renderRow = (row, effs) => {
      const key = effs.map((e) => `${e.kind}:${e.cls}`).join();
      if (row.dataset.key !== key) {
        row.dataset.key = key;
        row.innerHTML = effs.map((e) => `<i class="${e.cls}"><span>${e.icon}</span></i>`).join('');
      }
      effs.forEach((e, k) => row.children[k].style.setProperty('--p', e.frac.toFixed(3)));
    };
    list.forEach((effs, i) => renderRow(this.fxRows[i], effs));
    renderRow(this.midFxRow, ballEffects);
  }

  setPaused(on) {
    this.pauseEl.classList.toggle('hidden', !on);
  }

  // Big 3-2-1-GO! in the middle of the screen ('' hides it).
  countdown(text) {
    const el = this.countEl;
    if (el.textContent === text) return;
    el.textContent = text;
    el.classList.remove('pop');
    void el.offsetWidth;
    if (text) el.classList.add('pop');
  }

  // Whole-screen color flash (super power).
  flash(color) {
    this.flashEl.style.background = color;
    this.flashEl.classList.remove('go');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('go');
  }

  // Timed match clock pill under the scoreboard (hidden in classic points mode).
  setClock(show, seconds, overtime) {
    this.clockEl.classList.toggle('hidden', !show);
    if (!show) return;
    if (overtime) {
      const otTxt = L('⚡ ALTIN SAYI', '⚡ GOLDEN POINT');
      if (this.clockEl.textContent !== otTxt) this.clockEl.textContent = otTxt;
      this.clockEl.classList.add('ot');
      this.clockEl.classList.remove('urgent');
      return;
    }
    const s = Math.ceil(Math.max(0, seconds));
    const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (this.clockEl.textContent !== txt) this.clockEl.textContent = txt;
    this.clockEl.classList.remove('ot');
    this.clockEl.classList.toggle('urgent', s <= 10 && s > 0);
  }

  setScores(scores) {
    scores.forEach((s, i) => {
      if (this.scoreEls[i].textContent === String(s)) return;
      this.scoreEls[i].textContent = s;
      this.scoreEls[i].classList.remove('bump');
      void this.scoreEls[i].offsetWidth; // restart the CSS animation
      this.scoreEls[i].classList.add('bump');
    });
  }

  // Rally Fever counter pill (appears from rally x3+, glows gold/red at x5+ for 2x points!).
  setRally(count) {
    const show = count >= 3;
    this.rallyEl.classList.toggle('hidden', !show);
    if (!show) return;
    const fever = count >= 5;
    const txt = fever
      ? L(`🔥 ATEŞLİ RALLİ x${count} · 2x SAYI!`, `🔥 FEVER x${count} · 2x PTS!`)
      : L(`🔥 RALLİ x${count}`, `🔥 RALLY x${count}`);
    if (this.rallyEl.textContent !== txt) this.rallyEl.textContent = txt;
    this.rallyEl.classList.toggle('fever', fever);
  }

  // Active Arena Live Event pill (Wind / Ice Rink / Lava Surge / Neon 2x Score).
  setEvent(ev, theme = 'beach') {
    this.eventEl.classList.toggle('hidden', !ev);
    if (!ev) return;
    const nm = eventName(theme, ev.id, ev.name);
    const txt = `${ev.icon} ${nm} · ${Math.ceil(ev.t)}${L('sn', 's')}`;
    if (this.eventEl.textContent !== txt) this.eventEl.textContent = txt;
    this.eventEl.style.borderColor = ev.color;
  }

  // Pop a comic speech-bubble emote above player `playerIdx` (tracks them for 1.8s).
  emote(playerIdx, emoji) {
    const prev = this.activeEmotes.find((x) => x.idx === playerIdx);
    if (prev) { prev.el.remove(); this.activeEmotes = this.activeEmotes.filter((x) => x !== prev); }
    const el = document.createElement('div');
    el.className = 'emote-bub';
    el.textContent = emoji;
    this.emotesLayer.appendChild(el);
    const entry = { idx: playerIdx, el, t: 1.8 };
    this.activeEmotes.push(entry);
  }

  updateEmotes(dt, getPos) {
    for (let i = this.activeEmotes.length - 1; i >= 0; i--) {
      const it = this.activeEmotes[i];
      it.t -= dt;
      if (it.t <= 0) {
        it.el.remove();
        this.activeEmotes.splice(i, 1);
        continue;
      }
      const pos = getPos(it.idx);
      if (pos) it.el.style.transform = `translate(${pos.x}px, ${pos.y}px) translate(-50%, -100%)`;
    }
  }

  // Celebratory Golden Level-Up Ribbon (Kafa Topu 2 style).
  showLevelUp(level) {
    this.lvlRibbon.innerHTML = `<div class="rib-stars">★ ★ ★</div><div class="rib-main">${L(`SEVİYE ATLADIN! · SV ${level}`, `LEVEL UP! · LV ${level}`)}</div>`;
    this.lvlRibbon.classList.remove('hidden');
    clearTimeout(this._ribT);
    this._ribT = setTimeout(() => this.lvlRibbon.classList.add('hidden'), 2400);
  }

  // Non-blocking first-match control pills shown briefly for new desktop players.
  showOnboardHints() {
    this.hintsEl.classList.remove('hidden', 'fade');
    clearTimeout(this._hintT);
    clearTimeout(this._hintT2);
    this._hintT = setTimeout(() => this.hintsEl.classList.add('fade'), 10500);
    this._hintT2 = setTimeout(() => this.hintsEl.classList.add('hidden'), 11400);
  }

  hideOnboardHints() {
    clearTimeout(this._hintT);
    clearTimeout(this._hintT2);
    this.hintsEl.classList.add('hidden');
  }

  setMusicOff(off) {
    this.musicBtn.classList.toggle('off', off);
    this.musicBtn.textContent = off ? '🎵✕' : '🎵';
  }

  // Brief "BLUE +1" (or "+2 🔥") popup after a point.
  point(scorer, pts = 1) {
    this.show(`${this.names[scorer]} +${pts}${pts > 1 ? ' 🔥' : ''}`, this.colors[scorer], false);
  }

  // Juicy Match End Summary Card (score, highlights, rewards, optional 1-click Open Chest!).
  gameOver(winner, vsBot, reward = '', opts = {}) {
    const win = !vsBot || winner === 0;
    const title = opts.title ?? (vsBot
      ? (winner === 0 ? L('🏆 ZAFER!', '🏆 VICTORY!') : L('YENİLDİN', 'DEFEAT'))
      : L(`🏆 ${this.names[winner]} KAZANDI!`, `🏆 ${this.names[winner]} WINS!`));
    const buttons = opts.buttons ?? [['again', L('TEKRAR OYNA', 'PLAY AGAIN')], ['menu', L('MENÜ', 'MENU')]];
    const scoreHtml = opts.scores
      ? `<div class="sum-score"><b style="color:${this.colors[0]}">${opts.scores[0]}</b><i>–</i><b style="color:${this.colors[1]}">${opts.scores[1]}</b></div>`
      : '';
    const st = opts.stats;
    const statsHtml = st
      ? `<div class="sum-stats">
          <span>⚡ <b>${st.perfects}</b> ${L('Kusursuz', 'Perfects')}</span>
          <span>🔥 <b>${st.clutches}</b> ${L('Kurtarış', 'Clutches')}</span>
          ${st.blocks ? `<span>🖐️ <b>${st.blocks}</b> ${L('Blok', 'Blocks')}</span>` : ''}
          ${st.aces ? `<span>🎯 <b>${st.aces}</b> ${L('As', 'Aces')}</span>` : ''}
          <span>🏐 <b>${st.maxRally}</b> ${L('En Uzun Ralli', 'Best Rally')}</span>
        </div>`
      : '';
    const allBtns = opts.hasChest ? [['openChest', L('🎁 SANDIĞI AÇ!', '🎁 OPEN CHEST!')], ...buttons] : buttons;
    const card = `<div class="summary-card ${win ? 'win' : 'lose'}">
      <div class="sum-title">${title}</div>
      ${scoreHtml}
      ${statsHtml}
      ${reward}
      <div class="actions">
        ${allBtns.map(([act, label]) => `<button data-act="${act}">${label}</button>`).join('')}
      </div>
    </div>`;
    this.show(card, this.colors[winner] ?? '#ffcc2e', true);
  }

  // Short text that floats up and fades at screen position (x, y) in CSS pixels.
  toast(text, color, x, y) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    el.style.cssText = `left:${x}px;top:${y}px;color:${color}`;
    this.root.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  show(html, color, over) {
    this.banner.innerHTML = html;
    this.banner.style.color = color;
    this.banner.classList.toggle('over', over);
    this.banner.classList.remove('hidden');
  }

  hideBanner() {
    this.banner.classList.add('hidden');
  }

  // x in CSS pixels where the ball is above the screen, or null to hide.
  ballMarker(x) {
    const show = Number.isFinite(x);
    this.marker.classList.toggle('hidden', !show);
    if (show) this.marker.style.left = `${x}px`;
  }

  setMuted(muted) {
    this.muteBtn.textContent = muted ? '🔇' : '🔊';
  }

  setVisible(v) {
    this.root.classList.toggle('hidden', !v);
  }
}
