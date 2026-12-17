import { CONFIG } from '../config/config.js';
import { PickScreen } from './pickScreen.js';
import { HeroView } from './heroView.js';
import { playVs } from './vsScreen.js';
import { showAchievements, showDaily } from './panels.js';
import { showChests } from './chests.js';
import { showTrophyRoad } from './trophyRoad.js';
import { showQuests } from './quests.js';
import { showMiniGames } from './miniGames.js';
import { showLeague } from './league.js';
import { showTraining } from './training.js';
import { showSettings } from './settings.js';
import { BALL_SKINS } from '../entities/ballSkins.js';
import { coinSvg, chestSvg, giftSvg, medalSvg, trophySvg, questSvg, wheelSvg, gearSvg } from './icons.js';
import { L, blobName, arenaName, leagueShort } from '../core/i18n.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

const getModes = () => [
  { id: 'tower', label: L('🗼 KULE', '🗼 TOWER'), sub: L('KART TOPLA, SONSUZ TIRMAN', 'COLLECT CARDS, CLIMB FOREVER') },
  { id: 'tournament', label: L('🏆 TURNUVA', '🏆 TOURNAMENT'), sub: L('3 TUR + FİNAL BOSS', '3 ROUNDS + BOSS') },
  { id: '2v2', label: L('🏐 2v2 TAKIM', '🏐 2v2 TEAM'), sub: L('PASÖR TAKIM ARKADAŞI', 'PRO SETTER ALLY') },
  { id: 'easy', label: L('KOLAY', 'EASY'), sub: L('RAHAT MAÇ', 'CASUAL MATCH') },
  { id: 'medium', label: L('ORTA', 'MEDIUM'), sub: L('ARCADE RAKİP', 'ARCADE RIVAL') },
  { id: 'hard', label: L('ZOR', 'HARD'), sub: L('ALTIN SANDIK ÖDÜLÜ', 'GOLD CHEST DROP') },
  { id: '2p', label: L('2 OYUNCU', '2 PLAYERS'), sub: L('AYNI KLAVYEDE', 'LOCAL KEYBOARD') },
];
const modeName = (m) => ({
  tournament: L('TURNUVA', 'TOURNAMENT'),
  tower: L('KULE', 'TOWER'),
  '2v2': L('2v2 TAKIM VOLEYBOL', '2v2 TEAM VOLLEY'),
  easy: L('KOLAY BOT', 'EASY BOT'),
  medium: L('ORTA BOT', 'MEDIUM BOT'),
  hard: L('ZOR BOT', 'HARD BOT'),
  '2p': L('2 OYUNCU', '2 PLAYERS'),
}[m] ?? m);

export class Menu {
  constructor({ portraits, models, allModels, setup, profile, sfx, onSyncAudio, onPreview, onStart, onTutorial, sound, randomRival }) {
    Object.assign(this, { portraits, models, allModels: allModels ?? {}, setup, profile, sfx, onSyncAudio, onStart, onTutorial, sound, randomRival });

    this.root = document.createElement('div');
    this.root.id = 'menu';
    this.root.innerHTML = `
      <div class="screen modes-screen">
        <div class="lobby-top">
          <div class="lvl"><b class="lvl-star"></b><div class="xpbar"><i></i><span></span></div>
            <button class="tut-pill" data-panel="tutorial">🎓 <span>${L('ÖĞRETİCİ', 'TUTORIAL')} <b>+150</b></span></button></div>
          <div class="lobby-pills">
            <button class="league-pill" data-panel="league"></button>
            <div class="trophies-pill"></div>
            <div class="coins"></div>
            <button class="gear-btn" data-panel="settings" title="${L('Ayarlar', 'Settings')}">${gearSvg(26)}</button>
          </div>
        </div>

        <h1>BLOB<span>VOLLEY</span></h1>

        <div class="lobby-center">
          <button class="podium-card" data-quick-hero="1" title="${L('Kahraman, Aura ve Top Seç', 'Customize Hero, Aura & Ball')}">
            <div class="pod-league"></div>
            <canvas class="pod-canvas"></canvas>
            <div class="pod-name"></div>
            <div class="pod-meta"></div>
          </button>
          <div class="modes">${getModes().map((m) => `
            <button data-mode="${m.id}"><b>${m.label}</b><small>${m.sub}</small></button>`).join('')}
          </div>
        </div>

        <nav class="lobby-dock">
          <button class="dock-btn train-btn" data-panel="training"><i class="dock-emo">💪</i><span>${L('GÜÇLENDİR', 'TRAINING')}</span><em></em></button>
          <button class="dock-btn chests-btn" data-panel="chests">${chestSvg('gold', 34)}<span>${L('SANDIK', 'CHESTS')}</span><em></em></button>
          <button class="dock-btn quest-btn" data-panel="quests">${questSvg(34)}<span>${L('GÖREVLER', 'QUESTS')}</span><em></em></button>
          <button class="dock-btn mini-btn" data-panel="mini">${wheelSvg(34)}<span>${L('ÇARK & HEDEF', 'SPIN & AIM')}</span><em></em></button>
          <button class="dock-btn trophy-btn" data-panel="trophies">${trophySvg(32)}<span>${L('KUPA YOLU', 'ROAD')}</span><em></em></button>
          <button class="dock-btn daily-btn" data-panel="daily">${giftSvg(32)}<span>${L('GÜNLÜK', 'DAILY')}</span><em></em></button>
          <button class="dock-btn medal-btn" data-panel="achievements">${medalSvg(32)}<span>${L('MADALYA', 'MEDALS')}</span><em></em></button>
        </nav>
      </div>`;
    document.body.appendChild(this.root);
    this.modesScreen = this.root.querySelector('.modes-screen');
    this.lobbyHero = new HeroView(this.modesScreen.querySelector('.pod-canvas'), { podium: true });
    if (this.allModels.podium) this.lobbyHero.setPodium(this.allModels.podium);

    this.pick = new PickScreen(this.root, {
      portraits, models, allModels: this.allModels, setup, profile,
      onChange: () => { onPreview(setup); this.refreshLobby(); },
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
      if (b.dataset.quickHero) {
        this.mode = 'medium';
        this.openPick();
        return;
      }
      this.mode = b.dataset.mode;
      this.openPick();
    });
  }

  openPick() {
    this.lobbyHero.stop();
    this.modesScreen.classList.add('hidden');
    this.root.classList.add('picking');
    this.pick.show(this.mode);
  }

  openPanel(name) {
    this.sound('whoosh');
    if (name === 'tutorial') { this.onTutorial(); return; }
    if (name === 'chests') showChests(document.body, this.profile, this.portraits, this.sound);
    else if (name === 'training') showTraining(document.body, this.profile, this.sound);
    else if (name === 'trophies') showTrophyRoad(document.body, this.profile, this.sound);
    else if (name === 'quests') showQuests(document.body, this.profile, this.sound);
    else if (name === 'league') showLeague(document.body, this.profile, this.sound);
    else if (name === 'settings') showSettings(document.body, this.profile, this.sfx, this.onSyncAudio, () => this.onTutorial());
    else if (name === 'mini') {
      showMiniGames(document.body, this.profile, this.sound, () => {
        this.leave();
        this.onStart('targets', this.setup);
      });
    } else if (name === 'daily') showDaily(document.body, this.profile, this.sound);
    else showAchievements(document.body, this.profile, this.sound);
  }

  mergeAssets(extraModels, extraPortraits) {
    Object.assign(this.allModels, extraModels);
    if (extraModels.podium) this.lobbyHero.setPodium(extraModels.podium);
    if (extraPortraits) {
      Object.assign(this.portraits, extraPortraits);
      this.pick.updatePortraits(extraPortraits);
    }
    this.pick.syncModels(this.allModels);
    this.refreshLobby();
  }

  refreshLobby() {
    const p = this.profile;
    const q = (s) => this.modesScreen.querySelector(s);
    q('.lvl-star').textContent = p.level;
    q('.xpbar i').style.width = `${Math.round((p.xp / p.xpNeeded) * 100)}%`;
    q('.xpbar span').textContent = `${p.xp} / ${p.xpNeeded} XP`;

    const lg = p.currentLeague();
    const lgBtn = q('.league-pill');
    lgBtn.innerHTML = `${lg.icon} <span>${leagueShort(lg)}</span>${p.leagueReady ? ' <i>!</i>' : ''}`;
    lgBtn.style.borderColor = lg.color;

    q('.trophies-pill').innerHTML = `${trophySvg(18)} ${p.trophies}`;
    q('.coins').innerHTML = `${coinSvg(18)} ${p.coins}`;

    // Live 3D Hero Podium Showcase
    const b = CONFIG.blobs.find((x) => x.id === this.setup.p1) ?? CONFIG.blobs[0];
    const lvl = p.blobLevel(b.id);
    const bonus = (lvl - 1) * CONFIG.upgrades.statBonus;
    const pwr = (b.stats.speed + b.stats.jump + b.stats.power + bonus * 3).toFixed(1);
    const pod = q('.podium-card');
    pod.style.setProperty('--c', hex(b.color));
    q('.pod-league').textContent = `${lg.icon} ${p.name}`;
    q('.pod-name').textContent = `${blobName(b)} · ${L('SV', 'LV')} ${lvl}`;
    q('.pod-meta').textContent = `⚡ ${L('TOPLAM', 'TOTAL')} ${pwr} · ${L('KAHRAMANLAR ▶', 'HEROES ▶')}`;

    const aura1 = p.owns(this.setup.aura1) ? this.setup.aura1 : 'none';
    const ballDef = BALL_SKINS.find((x) => x.id === (p.owns(this.setup.ball) ? this.setup.ball : 'none')) ?? BALL_SKINS[0];
    if (this.allModels.podium) this.lobbyHero.setPodium(this.allModels.podium);
    this.lobbyHero.show(this.models[b.id], aura1);
    this.lobbyHero.setBall(this.allModels[ballDef.model] ?? this.allModels.ball);

    const ach = p.achievementsReady;
    q('.tut-pill').hidden = p.tutorial === 2;
    q('[data-panel="chests"] em').textContent = p.totalChests || '';
    q('[data-panel="training"] em').textContent = p.trainingsReady || '';
    q('[data-mode="tower"] small').textContent = p.towerBest
      ? L(`REKOR: ${p.towerBest}. KAT`, `BEST: FLOOR ${p.towerBest}`)
      : L('KART TOPLA, SONSUZ TIRMAN', 'COLLECT CARDS, CLIMB FOREVER');
    q('[data-panel="trophies"] em').textContent = p.trophyReady || '';
    q('[data-panel="quests"] em').textContent = p.questsReady || '';
    q('[data-panel="mini"] em').textContent = p.freeSpinReady ? '!' : '';
    q('[data-panel="daily"] em').textContent = p.dailyReady ? '!' : '';
    q('[data-panel="achievements"] em').textContent = ach || '';
  }

  showModes() {
    this.refreshLobby();
    this.pick.hide();
    this.root.classList.remove('picking');
    this.modesScreen.classList.remove('hidden');
    this.lobbyHero.start();
  }

  async play() {
    const s = this.setup;
    const twoP = this.mode === '2p';
    if (!this.profile.hasBlob(s.p1)) return;
    if (twoP && !this.profile.hasBlob(s.p2)) return;
    this.pick.hide();
    this.lobbyHero.stop();
    this.root.classList.add('hidden');
    if (this.mode === 'tournament' || this.mode === 'tower') { this.onStart(this.mode, s); return; }
    if (!twoP) s.p2 = this.randomRival(s.p1);
    const blob = (id) => CONFIG.blobs.find((b) => b.id === id) ?? CONFIG.blobs[0];
    const arena = CONFIG.arenas.find((a) => a.id === s.arena);
    const ruleTxt = (s.rule ?? 'time') === 'time'
      ? L(`${CONFIG.rules.matchTime}sn SÜRELİ`, `${CONFIG.rules.matchTime}s TIMED`)
      : L(`${CONFIG.rules.winScore} SAYI`, `FIRST TO ${CONFIG.rules.winScore}`);
    await playVs({
      left: { ...blob(s.p1), name: blobName(blob(s.p1)) },
      right: { ...blob(s.p2), name: blobName(blob(s.p2)) },
      leftTag: this.mode === '2v2' ? L('TAKIMIN', 'YOUR TEAM') : twoP ? L('1. OYUNCU', 'PLAYER 1') : this.profile.name,
      rightTag: this.mode === '2v2' ? L('RAKİP TAKIM', 'RIVAL TEAM') : twoP ? L('2. OYUNCU', 'PLAYER 2') : L('RAKİP', 'RIVAL'),
      subtitle: `${modeName(this.mode)} · ${arena ? arenaName(arena.id, arena.name) : ''} · ${ruleTxt}`,
      portraits: this.portraits,
      sound: this.sound,
    });
    document.body.classList.remove('in-menu');
    this.onStart(this.mode, s);
  }

  // Hide the menu: a match, the tutorial or a mini game starts.
  leave() {
    this.pick.hide();
    this.lobbyHero.stop();
    this.root.classList.add('hidden');
    document.body.classList.remove('in-menu');
  }

  show() {
    this.showModes();
    this.root.classList.remove('hidden');
    document.body.classList.add('in-menu');
    setTimeout(() => {
      const busy = this.root.classList.contains('hidden') || document.querySelector('.panel-wrap');
      if (this.profile.dailyReady && !busy) this.openPanel('daily');
    }, 600);
  }
}
