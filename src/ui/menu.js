import { CONFIG } from '../config/config.js';
import { PickScreen } from './pickScreen.js';
import { playVs } from './vsScreen.js';
import { showAchievements, showDaily } from './panels.js';

// Start menu. Screen 1: pick a bot level or local 2-player.
// Screen 2 (PickScreen): characters, arena, power-ups. Then a VS intro and the match.
// Styles live in index.html.
const MODES = [
  { id: 'tournament', label: '🏆 TOURNAMENT' },
  { id: 'easy', label: 'EASY' },
  { id: 'medium', label: 'MEDIUM' },
  { id: 'hard', label: 'HARD' },
  { id: '2p', label: '2 PLAYERS' },
];
const MODE_NAMES = { tournament: 'TOURNAMENT', easy: 'EASY BOT', medium: 'MEDIUM BOT', hard: 'HARD BOT', '2p': '2 PLAYERS' };

export class Menu {
  // portraits / models: by blob id. setup: { p1, p2, arena, powerups }, changed in place.
  // onPreview(setup): update the scene behind the menu. onStart(mode, setup): begin a match.
  // sound(name): play a sound effect. randomRival(id): a blob id for the bot.
  constructor({ portraits, models, setup, profile, onPreview, onStart, sound, randomRival }) {
    Object.assign(this, { portraits, setup, profile, onStart, sound, randomRival });

    this.root = document.createElement('div');
    this.root.id = 'menu';
    this.root.innerHTML = `
      <div class="screen modes-screen">
        <div class="lobby-top">
          <div class="lvl"><b class="lvl-star"></b><div class="xpbar"><i></i><span></span></div></div>
          <div class="coins"></div>
        </div>
        <div class="lobby-side">
          <button class="side-btn" data-panel="daily">🎁<span>DAILY GIFT</span><em></em></button>
          <button class="side-btn" data-panel="achievements">🏅<span>ACHIEVEMENTS</span><em></em></button>
        </div>
        <h1>BLOB<span>VOLLEY</span></h1>
        <div class="modes">${MODES.map((m) => `<button data-mode="${m.id}">${m.label}</button>`).join('')}</div>
        <p class="keys">1P: A/D or ◀/▶ move &nbsp;·&nbsp; W/▲ jump &nbsp;·&nbsp; Space/Enter smash &nbsp;·&nbsp; Shift/E manşet &nbsp;·&nbsp; S/▼ super<br>
          2P: P1 WASD + Space + E + S &nbsp;|&nbsp; P2 Arrows + Enter + R.Shift + ↓</p>
      </div>`;
    document.body.appendChild(this.root);
    this.modesScreen = this.root.querySelector('.modes-screen');
    this.pick = new PickScreen(this.root, {
      portraits, models, setup, profile,
      onChange: () => onPreview(setup),
      onBack: () => this.showModes(),
      onPlay: () => this.play(),
      sound,
    });
    profile.onChange(() => this.refreshLobby());

    this.modesScreen.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      b.blur();
      if (b.dataset.panel) { this.openPanel(b.dataset.panel); return; }
      this.mode = b.dataset.mode;
      this.modesScreen.classList.add('hidden');
      this.root.classList.add('picking');
      this.pick.show(this.mode);
    });
  }

  openPanel(name) {
    this.sound('whoosh');
    (name === 'daily' ? showDaily : showAchievements)(document.body, this.profile, this.sound);
  }

  // Level, XP bar, coins and the "!" badges on the lobby buttons.
  refreshLobby() {
    const p = this.profile;
    const q = (s) => this.modesScreen.querySelector(s);
    q('.lvl-star').textContent = p.level;
    q('.xpbar i').style.width = `${Math.round((p.xp / p.xpNeeded) * 100)}%`;
    q('.xpbar span').textContent = `${p.xp} / ${p.xpNeeded} XP`;
    q('.coins').textContent = `🪙 ${p.coins}`;
    const ach = p.achievementsReady;
    q('[data-panel="daily"] em').textContent = p.dailyReady ? '!' : '';
    q('[data-panel="achievements"] em').textContent = ach || '';
  }

  showModes() {
    this.refreshLobby();
    this.pick.hide();
    this.root.classList.remove('picking');
    this.modesScreen.classList.remove('hidden');
  }

  async play() {
    const s = this.setup;
    const twoP = this.mode === '2p';
    this.pick.hide();
    this.root.classList.add('hidden');
    if (this.mode === 'tournament') { this.onStart(this.mode, s); return; } // the game runs its own intros
    if (!twoP) s.p2 = this.randomRival(s.p1); // a fresh rival every match
    const blob = (id) => CONFIG.blobs.find((b) => b.id === id);
    const arena = CONFIG.arenas.find((a) => a.id === s.arena);
    await playVs({
      left: blob(s.p1),
      right: blob(s.p2),
      leftTag: twoP ? 'PLAYER 1' : 'YOU',
      rightTag: twoP ? 'PLAYER 2' : 'RIVAL',
      subtitle: `${MODE_NAMES[this.mode]} · ${arena?.name ?? ''} ARENA`,
      portraits: this.portraits,
      sound: this.sound,
    });
    document.body.classList.remove('in-menu');
    this.onStart(this.mode, s);
  }

  // body.in-menu hides the touch buttons while the menu is up.
  show() {
    this.showModes();
    this.root.classList.remove('hidden');
    document.body.classList.add('in-menu');
    // The daily gift pops up by itself once a day.
    if (this.profile.dailyReady && !document.querySelector('.panel-wrap')) setTimeout(() => this.openPanel('daily'), 600);
  }
}
