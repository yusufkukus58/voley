const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

// Score bar, center banner (point / game over) and a marker for a ball that
// flew above the screen. Styles live in index.html.
export class Hud {
  // actions: game-over buttons by name (again, menu, next, retry), mute() for the sound button.
  constructor(actions) {
    this.root = document.createElement('div');
    this.root.id = 'hud';
    this.root.innerHTML = `
      <div class="score">
        <span>0</span>
        <i>:</i>
        <span>0</span>
      </div>
      <div class="power p1"><b></b><span>SUPER · S</span></div>
      <div class="power p2"><b></b><span>SUPER · ↓</span></div>
      <div class="fxrow p1"></div><div class="fxrow p2"></div><div class="fxrow mid"></div>
      <div class="ready"></div><div class="ready"></div>
      <div class="flash"></div><div class="count"></div>
      <div class="banner hidden"></div>
      <div class="marker hidden">▲</div>
      <button class="pause-btn" title="Pause (Esc)">⏸</button>
      <button class="mute" title="Sound (M)"></button>
      <div class="pause-overlay hidden">
        <div class="pause-card">
          <h2>PAUSED</h2>
          <button data-act="resume">RESUME ▶</button>
          <button data-act="restart">RESTART ↻</button>
          <button data-act="menu">MAIN MENU</button>
          <p class="pause-hints">
            Move: A/D or ◀/▶ &nbsp;·&nbsp; Jump: W or ▲<br>
            Smash: Space / Enter (hold ◀/▶ to aim) &nbsp;·&nbsp; Dig/Manşet: Shift / E<br>
            Super: S / ▼ &nbsp;·&nbsp; 🟢 Buff &nbsp;·&nbsp; 🔴 Trap! &nbsp;·&nbsp; 🟡 Ball Mod
          </p>
        </div>
      </div>`;
    document.body.appendChild(this.root);

    this.scoreEls = this.root.querySelectorAll('.score span');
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
    this.muteBtn = this.root.querySelector('.mute');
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
    this.names = blobs.map((b) => b.name);
    this.colors = blobs.map((b) => hex(b.color));
    this.scoreEls.forEach((el, i) => { el.style.color = this.colors[i]; });
    this.powerEls.forEach((el, i) => el.style.setProperty('--c', this.colors[i]));
    this.powerEls[0].lastElementChild.textContent = twoP ? 'SUPER · S' : 'SUPER · S/↓';
    this.powerEls[1].lastElementChild.textContent = twoP ? 'SUPER · ↓' : 'SUPER';
  }

  // Super bars beside the score (0..1 each); full bars glow and show the key.
  setPower(values) {
    values.forEach((v, i) => {
      const el = this.powerEls[i];
      const w = `${Math.round(v * 100)}%`;
      if (el.firstElementChild.style.width !== w) el.firstElementChild.style.width = w;
      el.classList.toggle('full', v >= 1);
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

  setScores(scores) {
    scores.forEach((s, i) => {
      if (this.scoreEls[i].textContent === String(s)) return;
      this.scoreEls[i].textContent = s;
      this.scoreEls[i].classList.remove('bump');
      void this.scoreEls[i].offsetWidth; // restart the CSS animation
      this.scoreEls[i].classList.add('bump');
    });
  }

  // Brief "BLUE +1" popup after a point.
  point(scorer) {
    this.show(`${this.names[scorer]} +1`, this.colors[scorer], false);
  }

  // opts.title replaces the default title; opts.buttons: [[action, label], ...].
  // reward: html for the coins / XP lines.
  gameOver(winner, vsBot, reward = '', opts = {}) {
    const title = opts.title ?? (vsBot ? (winner === 0 ? 'YOU WIN!' : 'YOU LOSE') : `${this.names[winner]} WINS!`);
    const buttons = opts.buttons ?? [['again', 'PLAY AGAIN'], ['menu', 'MENU']];
    this.show(`${title}${reward}<div class="actions">
      ${buttons.map(([act, label]) => `<button data-act="${act}">${label}</button>`).join('')}</div>`,
    this.colors[winner], true);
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
