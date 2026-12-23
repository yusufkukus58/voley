import { ico } from './art.js';
import { playRewards } from './rewardFly.js';
import './hud.css';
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
      <div class="plate p1"><img alt=""><b></b></div>
      <div class="plate p2"><img alt=""><b></b></div>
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
        <span><b>${L('SPACE', 'SPACE')}</b> ${L('Manşet · Zıpla · Smaç (tek tuş)', 'Dig · Jump · Smash (one key)')}</span>
        <span><b>S / ▼</b> ${L('Süper', 'Super')}</span>
      </div>
      <div class="boss-call"></div>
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
            ${matchMedia('(pointer: coarse)').matches ? L(
              '<b>Sağdaki büyük tuş</b> her şeyi yapar: manşet, zıplama, smaç<br>Havadayken basılı tut: smacı kendi vurur &nbsp;·&nbsp; 🟢 Ödül &nbsp;·&nbsp; 🔴 Tuzak!',
              '<b>The big button</b> does it all: dig, jump, smash<br>Keep it down in the air: automatic smash &nbsp;·&nbsp; 🟢 Buff &nbsp;·&nbsp; 🔴 Trap!',
            ) : L(
              '<b>SPACE</b> her şeyi yapar: top alçaksa manşet, yüksekse zıpla, havadayken smaç<br>Basılı tut: smacı kendi vurur &nbsp;·&nbsp; Tam zamanında ikinci kez bas: KUSURSUZ<br>Hareket: A/D veya ◀/▶ &nbsp;·&nbsp; S / ▼: Mini (yarım bar) / Süper (dolu bar)<br>İstersen: havada W / ▲ plase, geri basılıyken parmak pas<br>Blok: rakip vururken filede zıpla &nbsp;·&nbsp; 🟢 Ödül &nbsp;·&nbsp; 🔴 Tuzak! &nbsp;·&nbsp; 🟡 Top Modu',
              '<b>SPACE</b> does it all: dig a low ball, jump for a high one, smash in the air<br>Keep it down: automatic smash &nbsp;·&nbsp; Time a second press: PERFECT<br>Move: A/D or ◀/▶ &nbsp;·&nbsp; S / ▼: Mini (half bar) / Super (full bar)<br>Optional: W / ▲ in the air = tip, held back = set<br>Block: jump at the net while the rival attacks &nbsp;·&nbsp; 🟢 Buff &nbsp;·&nbsp; 🔴 Trap! &nbsp;·&nbsp; 🟡 Ball Mod',
            )}
          </p>
        </div>
      </div>`;
    document.body.appendChild(this.root);

    this.scoreEls = this.root.querySelectorAll('.score span');
    this.clockEl = this.root.querySelector('.clock');
    this.plateEls = [...this.root.querySelectorAll('.plate')];
    this.rallyEl = this.root.querySelector('.rally-pill');
    this.eventEl = this.root.querySelector('.event-pill');
    this.banner = this.root.querySelector('.banner');
    this.powerEls = [...this.root.querySelectorAll('.power')];
    this.readyEls = [...this.root.querySelectorAll('.ready')];
    this.flashEl = this.root.querySelector('.flash');
    this.callEl = this.root.querySelector('.boss-call');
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
      if (act) actions[act](e.target);
    });
  }

  // blobs: the two picked CONFIG.blobs entries (names and colors in the HUD).
  // twoP: player 2 is a person (show their super key). me: which side sits at this screen.
  // portraits: { hero id: picture }.
  setPlayers(blobs, twoP = false, me = 0, portraits = {}) {
    this.names = blobs.map((b) => (b.id ? blobName(b) : b.name));
    this.colors = blobs.map((b) => hex(b.color));
    this.scoreEls.forEach((el, i) => { el.style.color = this.colors[i]; });
    this.colors.forEach((c, i) => this.root.style.setProperty(`--c${i + 1}`, c));
    this.plateEls.forEach((el, i) => {
      const img = el.firstElementChild;
      const src = portraits[blobs[i].id] ?? '';
      el.style.setProperty('--c', this.colors[i]);
      el.classList.remove('cheer');
      el.lastElementChild.textContent = this.names[i];
      el.classList.toggle('long', this.names[i].length > 9);
      img.hidden = !src;
      if (src && img.getAttribute('src') !== src) img.src = src;
    });
    this.powerEls.forEach((el, i) => el.style.setProperty('--c', this.colors[i]));
    this.powerEls[0].lastElementChild.textContent = twoP ? L('SÜPER · S', 'SUPER · S') : L('SÜPER · S/↓', 'SUPER · S/↓');
    this.powerEls[1].lastElementChild.textContent = twoP ? L('SÜPER · ↓', 'SUPER · ↓') : L('SÜPER', 'SUPER');
    if (me === 1) {
      const [a, b] = this.powerEls.map((el) => el.lastElementChild);
      [a.textContent, b.textContent] = [b.textContent, a.textContent];
    }
  }

  // Super bars beside the score (0..1 each); full bars glow and show the key.
  setPower(values) {
    values.forEach((v, i) => {
      const el = this.powerEls[i];
      const w = v >= 1 ? 100 : Math.min(99, Math.floor(v * 100));
      if (el.shown === w) return;
      el.shown = w;
      el.firstElementChild.style.transform = `scaleX(${w / 100})`;
      el.classList.toggle('full', v >= 1);
      this.plateEls[i].classList.toggle('charged', v >= 1);
      el.classList.toggle('half', v >= 0.5 && v < 1);
    });
  }

  // "Super ready" badge over player i's head at screen point at ({x, y}) with key text; null hides it.
  setReady(i, at, key) {
    const el = this.readyEls[i];
    el.classList.toggle('on', !!at);
    if (!at) return;
    if (el.dataset.key !== key) { el.dataset.key = key; el.textContent = `★ ${key}`; }
    const t = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -100%)`;
    if (el.moved !== t) { el.moved = t; el.style.transform = t; }
  }

  // Active power-up effects per player (and neutral ball effects in the center).
  setEffects(list, ballEffects = []) {
    const renderRow = (row, effs) => {
      const key = effs.map((e) => `${e.kind}:${e.cls}`).join();
      if (row.dataset.key !== key) {
        row.dataset.key = key;
        row.innerHTML = effs.map((e) => `<i class="${e.cls}"><span>${ico(e.icon)}</span></i>`).join('');
      }
      effs.forEach((e, k) => {
        const p = (Math.ceil(e.frac * 40) / 40).toFixed(3); // the ring is painted anew with each step
        if (row.children[k].p !== p) { row.children[k].p = p; row.children[k].style.setProperty('--p', p); }
      });
    };
    list.forEach((effs, i) => renderRow(this.fxRows[i], effs));
    renderRow(this.midFxRow, ballEffects);
  }

  setPaused(on, manual = false, assisted = false) {
    const hints = this.pauseEl.querySelector('.pause-hints');
    if (on && hints) {
      this.standardHints ??= hints.innerHTML;
      const touch = matchMedia('(pointer: coarse)').matches;
      hints.innerHTML = assisted && touch ? L(
        '<b>Solda kaydır</b> veya okları kullan.<br><b>Sağa bir kez dokun</b> ve top alçaksa manşet al, yüksekse zıplayıp smaç vur. Kusursuz smaç için havada tekrar dokun.',
        '<b>Slide on the left</b> or use the arrows.<br><b>Tap the right side once</b> to dig a low ball or jump and smash a high one. Tap again in the air for a perfect smash.',
      ) : manual && touch ? L(
        'Sağ tuşla manşet al veya zıpla. Smaç için havadayken tekrar dokun. Blokçuyu aşmak için geriye basarak smaç vur.',
        'Tap the right button to dig or jump. Tap again in the air to smash. Hold back while smashing to lob over a blocker.',
      ) : manual ? L(
        '<b>MANUEL</b> · A/D veya oklarla yürü. SPACE ile manşet al veya zıpla.<br>Havadayken tekrar SPACE ile smaç vur.<br>Blokçuyu aşmak için geriye basarak smaç vur.<br>W ile havada plase · S ile mini veya süper güç',
        '<b>MANUAL</b> · Move with A/D or arrows. SPACE to dig or jump.<br>Press SPACE again in the air to smash.<br>Hold back while smashing to lob over a blocker.<br>W in the air to tip · S for mini or super',
      ) : this.standardHints;
    }
    this.pauseEl.classList.toggle('hidden', !on);
  }

  setPauseTitle(text) {
    this.pauseEl.querySelector('h2').textContent = text;
  }

  // A boss announces its move: what it is, and what to do about it.
  call(title, hint, color) {
    const el = this.callEl;
    el.innerHTML = `<b>${title}</b><span>${hint}</span>`;
    el.style.setProperty('--c', color);
    el.classList.remove('go');
    void el.offsetWidth;
    el.classList.add('go');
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
  // Slow motion: dark edges draw the eye to the hit.
  focus(seconds) {
    this.focusEl ??= this.flashEl.parentNode.appendChild(Object.assign(document.createElement('div'), { className: 'focus-fx' }));
    this.focusEl.style.animationDuration = `${seconds + 0.35}s`;
    this.focusEl.classList.remove('go');
    void this.focusEl.offsetWidth;
    this.focusEl.classList.add('go');
  }

  flash(color) {
    this.flashEl.style.background = color;
    this.flashEl.classList.remove('go');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('go');
  }

  // Timed match clock pill under the scoreboard (hidden in classic points mode).
  setClock(show, seconds, overtime, lastBall = false) {
    // Touching the page costs a phone time even when nothing changes: only when the clock says something new.
    const now = !show ? '' : overtime ? 'ot' : lastBall ? 'last' : Math.ceil(Math.max(0, seconds));
    if (now === this.clockNow) return;
    this.clockNow = now;
    this.clockEl.classList.toggle('hidden', !show);
    if (!show) return;
    if (lastBall) {
      this.clockEl.textContent = L('SON TOP', 'LAST BALL');
      this.clockEl.classList.add('ot');
      this.clockEl.classList.remove('urgent');
      return;
    }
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
    this.clockEl.classList.toggle('urgent', s <= 15 && s > 0);
  }

  setScores(scores) {
    scores.forEach((s, i) => {
      if (this.scoreEls[i].textContent === String(s)) return;
      this.scoreEls[i].textContent = s;
      this.scoreEls[i].classList.remove('bump');
      void this.scoreEls[i].offsetWidth; // restart the CSS animation
      this.scoreEls[i].classList.add('bump');
      if (s > 0) {
        const plate = this.plateEls[i];
        plate.classList.remove('cheer');
        void plate.offsetWidth;
        plate.classList.add('cheer');
      }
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
  // rule: text shown while there is no event (the rule of a special match).
  setEvent(ev, theme = 'beach', rule = null) {
    this.eventEl.classList.toggle('hidden', !ev && !rule);
    if (!ev) {
      if (rule && this.eventEl.textContent !== rule) {
        this.eventEl.textContent = rule;
        this.eventEl.style.borderColor = '#ffcc2e';
      }
      return;
    }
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
    if (this.held) { this.held.push(() => this.showLevelUp(level)); return; }
    this.lvlRibbon.innerHTML = `<div class="rib-stars">★ ★ ★</div><div class="rib-main">${L(`SEVİYE ATLADIN! · SV ${level}`, `LEVEL UP! · LV ${level}`)}</div>`;
    this.lvlRibbon.classList.remove('hidden');
    this.onLevelUp?.();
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
    if (this.held) { this.held.push(() => this.gameOver(winner, vsBot, reward, opts)); return; }
    const win = opts.win ?? (!vsBot || winner === 0);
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
  // Floating labels. The same text twice (a block answered by a block) pops again in place
  // of stacking, and at most 3 float at once so a busy rally stays readable.
  toast(text, color, x, y) {
    this.toasts ??= [];
    for (const old of this.toasts.filter((t) => t.textContent === text)) old.remove();
    this.toasts = this.toasts.filter((t) => t.isConnected);
    while (this.toasts.length >= 3) this.toasts.shift().remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    el.style.cssText = `left:${x}px;top:${y}px;color:${color}`;
    this.root.appendChild(el);
    this.toasts.push(el);
    setTimeout(() => el.remove(), 1300);
  }

  // The match-end card (and the level-up ribbon) wait until the show is over.
  holdCard() {
    this.held = [];
    this.hideBanner();
    this.hideOnboardHints();
  }

  // side: 'left' | 'right' of the screen, null = middle.
  releaseCard(side) {
    const held = this.held ?? [];
    this.held = null;
    held.forEach((f) => f());
    this.root.classList.toggle('beside', !!side);
    this.banner.classList.toggle('left', side === 'left');
    this.banner.classList.toggle('right', side === 'right');
    document.body.classList.add('result');
    // A long card on a low screen (phones) shrinks until every button is in reach.
    const card = this.banner.querySelector('.summary-card');
    if (card) {
      card.style.zoom = 1;
      const fit = Math.min(1, (innerHeight - 70) / card.offsetHeight);
      if (fit < 1) card.style.zoom = fit;
      playRewards(card);
    }
  }

  dropCard() {
    this.held = null;
    this.root.classList.remove('beside');
    document.body.classList.remove('result');
  }

  show(html, color, over) {
    this.banner.innerHTML = html;
    this.banner.style.color = color;
    this.banner.classList.toggle('over', over);
    this.banner.classList.remove('left', 'right');
    this.banner.classList.remove('hidden');
  }

  hideBanner() {
    this.banner.classList.add('hidden');
  }

  // The scoreboard turns see-through while the ball (screen x, y, radius r) is behind it.
  seeBall(x, y, r) {
    const now = performance.now();
    if (!this.boardBox || now - this.boardAt > 1000) { // measured once a second, not every frame
      this.boardAt = now;
      this.boardBox = [...this.root.querySelectorAll('.score, .plate, .clock')]
        .map((e) => e.getBoundingClientRect()).filter((q) => q.width);
    }
    const pad = r + 6;
    const over = y + r > 0 && this.boardBox.some((q) => x > q.left - pad && x < q.right + pad && y < q.bottom + pad);
    if (over !== this.ballBehind) this.root.classList.toggle('ball-behind', this.ballBehind = over);
  }

  // x in CSS pixels where the ball is above the screen, or null to hide.
  ballMarker(x) {
    const show = Number.isFinite(x);
    this.marker.classList.toggle('hidden', !show);
    if (show) this.marker.style.transform = `translateX(${Math.round(x)}px) translateX(-50%)`;
  }

  setMuted(muted) {
    this.muteBtn.textContent = muted ? '🔇' : '🔊';
  }

  setVisible(v) {
    this.root.classList.toggle('hidden', !v);
  }
}
