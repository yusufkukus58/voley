import { CONFIG } from '../config/config.js';
import { PickScreen } from './pickScreen.js';
import { HeroView } from './heroView.js';
import { playVs } from './vsScreen.js';
import { showAchievements, showDaily } from './panels.js';
import { medalHtml } from './mastery.js';
import { showChests, openNow } from './chests.js';
import { scratchNow } from '../core/market.js';
import { showTrophyRoad } from './trophyRoad.js';
import { showQuests } from './quests.js';
import { showMiniGames } from './miniGames.js';
import { showLeague } from './league.js';
import { showLeagueUp, showPlayerLevel } from './celebrate.js';
import { INVITES, LEAGUES } from '../core/profile.js';
import { showTraining } from './training.js';
import { showSettings } from './settings.js';
import { showStory, showDailyMatch } from './storyMap.js';
import { showOnline } from './onlinePanel.js';
import { showSocial } from './social.js';
import { setupCalls } from './friendCalls.js';
import { friends } from '../core/friends.js';
import { showWeekly, weekTileHtml } from './weekly.js';
import { showTowerIntro } from './towerIntro.js';
import { showSeason, seasonPillHtml } from './season.js';
import { ico, leagueIco, art, iconUrl } from './art.js';
import { initWallet } from './rewardFly.js';
import { createMood, moodOf } from './mood.js';
import { createBackdrop } from './backdrop.js';
import './lobby.css';
import { wipe, setWipe } from './wipe.js';
import { TWISTS, STAGE_COUNT } from '../config/story.js';
import { BALL_SKINS } from '../entities/ballSkins.js';
import { weeklyRival } from '../core/special.js';
import { saveSetup } from '../core/setup.js';
import { coinSvg, chestSvg, giftSvg, medalSvg, trophySvg, questSvg, wheelSvg, gearSvg } from './icons.js';
import { L, blobName, arenaName, leagueShort } from '../core/i18n.js';


const getModes = () => [
  { id: 'series', label: L('RÖVANŞ SERİSİ', 'BEST OF THREE'), sub: L('5 SAYI • 2 MAÇ KAZAN', '5 POINTS • WIN TWICE') },
  { id: 'story', panel: true, label: `${ico('🗺️')} ${L('HİKÂYE', 'STORY')}`, sub: '' },
  { id: 'tower', label: `${ico('🗼')} ${L('KULE', 'TOWER')}`, sub: L('KAT KAT ÇIK, HER KAT ZORLAŞIR', 'CLIMB FLOOR BY FLOOR') },
  { id: 'tournament', label: L('🏆 TURNUVA', '🏆 TOURNAMENT'), sub: L('3 TUR + FİNAL BOSS', '3 ROUNDS + BOSS') },
  { id: '2v2', label: L('🏐 2v2 TAKIM', '🏐 2v2 TEAM'), sub: L('PASÖR TAKIM ARKADAŞI', 'PRO SETTER ALLY') },
  { id: 'easy', label: L('KOLAY', 'EASY'), sub: L('RAHAT MAÇ', 'CASUAL MATCH') },
  { id: 'medium', label: L('ORTA', 'MEDIUM'), sub: L('ARCADE RAKİP', 'ARCADE RIVAL') },
  { id: 'hard', label: L('ZOR', 'HARD'), sub: L('ALTIN SANDIK ÖDÜLÜ', 'GOLD CHEST DROP') },
  { id: 'online', panel: true, label: `${ico('🌐')} ONLINE 1v1`, sub: friends.possible ? L('RAKİP BUL · ODA KODU', 'FIND A RIVAL · ROOM CODE') : L('KODLA ARKADAŞINI ÇAĞIR', 'INVITE A FRIEND BY CODE') },
  { id: 'mates', panel: true, label: `${ico('🤝')} ${L('ARKADAŞLARIM', 'MY FRIENDS')}`, sub: L('EKLE · MAÇA ÇAĞIR', 'ADD · CALL TO A MATCH') },
  { id: '2p', label: L('2 OYUNCU', '2 PLAYERS'), sub: L('AYNI KLAVYEDE', 'LOCAL KEYBOARD') },
  { id: 'dailyMatch', panel: true, label: '', sub: '' },
];
// The lobby shows PLAY and these picture tiles; each opens its own modes.
const getGroups = () => [
  { id: 'quick', icon: '🏐', label: L('HIZLI MAÇ', 'QUICK MATCH'), sub: L('KOLAY · ORTA · ZOR', 'EASY · MEDIUM · HARD'), modes: ['easy', 'medium', 'hard', 'series'] },
  { id: 'adventure', icon: '🗺️', label: L('MACERALAR', 'ADVENTURES'), sub: L('HİKÂYE · KULE · TURNUVA', 'STORY · TOWER · CUP'), modes: ['story', 'tower', 'tournament', 'dailyMatch'] },
  { id: 'friends', icon: '🌐', label: L('ARKADAŞLA', 'WITH FRIENDS'), sub: L('ONLINE · 2v2 TAKIM', 'ONLINE · 2v2 TEAM'), modes: friends.possible ? ['online', 'mates', '2v2', '2p'] : ['online', '2v2', '2p'] },
];
const LAST = 'blobVolleyLastQuick'; // difficulty of the PLAY button
const QUICK = ['easy', 'medium', 'hard'];
const modeName = (m) => ({
  tournament: L('TURNUVA', 'TOURNAMENT'),
  tower: L('KULE', 'TOWER'),
  series: L('RÖVANŞ SERİSİ', 'BEST OF THREE'),
  '2v2': L('2v2 TAKIM VOLEYBOL', '2v2 TEAM VOLLEY'),
  easy: L('KOLAY BOT', 'EASY BOT'),
  medium: L('ORTA BOT', 'MEDIUM BOT'),
  hard: L('ZOR BOT', 'HARD BOT'),
  '2p': L('2 OYUNCU', '2 PLAYERS'),
}[m] ?? m);

export class Menu {
  constructor({ portraits, models, allModels, setup, profile, sfx, onSyncAudio, onPreview, onStart, onTutorial, onStory, onDailyMatch, dailyMatch, onWeekly, onOnline, onQuality, sound, randomRival }) {
    Object.assign(this, { portraits, models, allModels: allModels ?? {}, setup, profile, sfx, onSyncAudio, onStart, onTutorial, onStory, onDailyMatch, dailyMatch, onWeekly, onOnline, onQuality, sound, randomRival, onPreview });

    this.root = document.createElement('div');
    this.root.id = 'menu';
    const groups = getGroups();
    const modes = getModes();
    this.root.innerHTML = `
      <div class="screen modes-screen">
        <div class="lobby-top">
          <div class="lvl"><b class="lvl-star"></b><div class="xpbar"><i></i><span></span></div>
            <button class="tut-pill" data-panel="tutorial">🎓 <span>${L('ÖĞRETİCİ', 'TUTORIAL')} <b>+150</b></span></button><button class="season-btn" data-panel="season" title="${L('Sezon yolu', 'Season road')}"></button></div>
          <div class="lobby-pills">
            <button class="league-pill" data-panel="league"></button>
            <div class="trophies-pill"></div>
            <div class="coins"></div>
            <button class="gear-btn" data-panel="settings" title="${L('Ayarlar', 'Settings')}">${gearSvg(26)}</button>
          </div>
        </div>

        <div class="lobby-side ${friends.possible ? 'four' : ''}">
          <button class="lb" data-panel="daily" style="--i:1">${giftSvg()}<span>${L('GÜNLÜK', 'DAILY')}</span><em></em></button>
          <button class="lb" data-panel="mini" style="--i:2" title="${L('Çark, Hedef Smaç ve Lav Topu', 'Spin, Target Smash and Lava Ball')}">${wheelSvg()}<span>${L('MİNİ', 'MINI')}</span><em></em></button>
          <button class="lb" data-panel="achievements" style="--i:3">${medalSvg()}<span>${L('MADALYA', 'MEDALS')}</span><em></em></button>
          ${friends.possible ? `<button class="lb so-lb" data-panel="mates" style="--i:4"><img alt=""><img alt=""><span>${L('SOSYAL', 'SOCIAL')}</span><em></em></button>` : ''}
        </div>

        <button class="stage" data-quick-hero="1" title="${L('Kahraman, Aura ve Top Seç', 'Customize Hero, Aura & Ball')}">
          <canvas class="pod-canvas"></canvas>
          <span class="pod-plate"><i class="pod-league"></i><span class="pod-text"><b class="pod-name"></b><span class="pod-meta"></span></span><span class="pod-mast"></span></span>
        </button>

        <div class="play-col">
          <div class="play-home">
            <button class="grp grp-quick" data-group="quick"><img class="foe" alt=""><img class="me" alt=""><i class="vs">VS</i><span class="grp-txt"><b>${groups[0].label}</b><small>${groups[0].sub}</small></span></button>
            <button class="grp grp-adventure" data-group="adventure" style="--pic:url(${art('tower/bg')})"><img src="${art('tower/tower')}" alt=""><span class="grp-txt"><b>${groups[1].label}</b><small>${groups[1].sub}</small></span></button>
            <button class="grp week-tile" data-panel="weekly" title="${L('Haftalık etkinlik', 'Weekly event')}"></button>
            <button class="grp grp-friends" data-group="friends"><img alt=""><img alt=""><span class="grp-txt"><b>${groups[2].label}</b><small>${groups[2].sub}</small></span><em></em></button>
          </div>
          ${groups.map((g) => `
            <div class="group-page" data-page="${g.id}" hidden>
              <div class="group-head"><button class="group-back" data-group="" title="${L('Geri', 'Back')}">◀</button><h2>${ico(g.icon)} ${g.label}</h2></div>
              <div class="modes n${g.modes.length}">${g.modes.map((id) => modes.find((m) => m.id === id)).map((m) => `
                <button data-mode="${m.id}" ${m.panel ? `data-panel="${m.id}"` : ''}><b>${m.label}</b><small>${m.sub}</small>${m.id === 'mates' ? '<em></em>' : ''}</button>`).join('')}
              </div>
            </div>`).join('')}
        </div>

        <nav class="lobby-dock">
          <button class="lb heroes-btn" data-quick-hero="1" style="--i:4"><img alt=""><span>${L('KAHRAMANLAR', 'HEROES')}</span></button>
          <button class="lb" data-panel="training" style="--i:5"><img src="${iconUrl('💪')}" alt=""><span>${L('GÜÇLENDİR', 'TRAINING')}</span></button>
          <button class="lb" data-panel="chests" style="--i:6">${chestSvg('pack_star')}<span>${L('MARKET', 'MARKET')}</span><em></em></button>
          <button class="lb" data-panel="quests" style="--i:7">${questSvg()}<span>${L('GÖREVLER', 'QUESTS')}</span><em></em></button>
          <button class="lb" data-panel="trophies" style="--i:8">${trophySvg()}<span>${L('KUPA YOLU', 'ROAD')}</span><em></em></button>
          <button class="play-big" data-play="1"><b>${ico('🏐')} ${L('OYNA', 'PLAY')}</b><small></small></button>
        </nav>
      </div>`;
    document.body.appendChild(this.root);
    this.setMood = createMood(this.root);
    this.backdrop = createBackdrop(this.root);
    this.modesScreen = this.root.querySelector('.modes-screen');
    initWallet(this.profile, { coin: this.modesScreen.querySelector('.coins'), trophy: this.modesScreen.querySelector('.trophies-pill') }, (n) => this.sound?.(n));
    this.lobbyHero = new HeroView(this.modesScreen.querySelector('.pod-canvas'), { podium: true });
    if (this.allModels.podium) this.lobbyHero.setPodium(this.allModels.podium);

    this.pick = new PickScreen(this.root, {
      portraits, models, allModels: this.allModels, setup, profile,
      onChange: () => { onPreview(setup); this.refreshLobby(); },
      onBack: () => this.swap(() => this.showModes()),
      onPlay: () => this.play(),
      sound,
    });
    profile.onChange(() => this.refreshLobby());
    this.startFriends();
    // Left open overnight: the new day's gift, spin and quests show up when the player is back.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.refreshLobby(); });
    addEventListener('focus', () => this.refreshLobby());
    addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' || this.root.classList.contains('hidden') || this.modesScreen.classList.contains('hidden') || document.querySelector('.panel-wrap,.ce,.hu')) return;
      if (this.modesScreen.querySelector('.play-home').hidden) { this.sound('close'); this.openGroup(''); }
    });

    this.modesScreen.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      b.blur();
      if (b.dataset.group !== undefined) { this.sound('whoosh'); this.openGroup(b.dataset.group); return; }
      if (b.dataset.play) { this.quickPlay(); return; }
      if (b.dataset.panel) { this.openPanel(b.dataset.panel); return; }
      if (b.dataset.quickHero) {
        if (e.target.classList.contains('pod-canvas')) { this.pokeHero(); return; } // the hero itself answers
        this.mode = this.lastQuick;
        this.swap(() => this.openPick());
        return;
      }
      this.mode = b.dataset.mode;
      if (this.mode === 'tower') {
        this.sound('whoosh');
        showTowerIntro(document.body, this.profile, this.sound, () => { this.mode = 'tower'; this.swap(() => this.openPick()); });
        return;
      }
      this.swap(() => this.openPick());
    });
  }

  // The friends server: say hello if the player has a code, show requests, take calls.
  startFriends() {
    const { profile, setup, portraits, sound } = this;
    friends.begin(() => ({ name: profile.name, hero: profile.hasBlob(setup.p1) ? setup.p1 : CONFIG.blobs[0].id, cups: profile.trophies, level: profile.level }));
    if (!friends.possible) return;
    const badge = () => this.root.querySelectorAll('.so-lb em, .grp-friends em, [data-mode="mates"] em').forEach((em) => { em.textContent = friends.asks.length || (friends.grown >= INVITES[profile.invites.taken]?.need ? '!' : ''); });
    friends.listen(badge);
    setupCalls({ profile, setup, portraits, sound, onStart: this.onOnline, free: () => !this.root.classList.contains('hidden') });
  }

  // Change the screen behind a sweeping curtain.
  swap(change) { wipe(change, this.sound); }

  pokeHero() {
    const n = this.lobbyHero.poke();
    this.sound(['jump', 'emote', 'fever'][n]);
    const card = this.modesScreen.querySelector('.stage');
    card.querySelector('.pod-say')?.remove();
    const say = document.createElement('span');
    say.className = 'pod-say';
    say.textContent = [L('Hadi maça!', "Let's play!"), L('Hihi, gıdıklandım!', 'Hihi, that tickles!'), L('Dans zamanı!', 'Dance time!')][n];
    card.appendChild(say);
    setTimeout(() => say.remove(), 1500);
  }

  // '' goes back to the PLAY button and the three doors.
  openGroup(id) {
    this.modesScreen.querySelector('.play-home').hidden = !!id;
    this.modesScreen.querySelectorAll('.group-page').forEach((p) => { p.hidden = p.dataset.page !== id; });
  }

  // One tap and the match starts: same hero, same arena, the difficulty played last.
  quickPlay() {
    if (this.busy) return;
    this.busy = true;
    setTimeout(() => { this.busy = false; }, 800);
    const s = this.setup;
    if (!this.profile.hasBlob(s.p1)) s.p1 = CONFIG.blobs[0].id;
    if (!this.profile.arenaOpen(s.arena)) s.arena = CONFIG.arenas[0].id;
    this.mode = this.lastQuick;
    this.play();
  }

  // New players start on easy.
  get lastQuick() {
    let m = null;
    try { m = localStorage.getItem(LAST); } catch { /* blocked */ }
    return QUICK.includes(m) ? m : this.profile.level < 4 ? 'easy' : 'medium';
  }

  openPick() {
    this.lobbyHero.stop();
    this.modesScreen.classList.add('hidden');
    this.root.classList.add('picking');
    this.pick.show(this.mode);
  }

  // arg: room code for 'online' (invite link).
  openPanel(name, arg) {
    this.sound('whoosh');
    const { profile, setup, portraits, sound } = this;
    if (['story', 'dailyMatch', 'weekly', 'online'].includes(name) && !profile.hasBlob(setup.p1)) {
      setup.p1 = CONFIG.blobs[0].id; // was only looking at a locked hero
      this.refreshLobby();
    }
    if (name === 'story') {
      showStory(document.body, {
        profile, setup, portraits, sound,
        onPlay: this.onStory,
        onHero: () => { this.mode = 'story'; this.swap(() => this.openPick()); },
      });
      return;
    }
    if (name === 'dailyMatch') {
      showDailyMatch(document.body, { profile, match: this.dailyMatch(), portraits, sound, onPlay: this.onDailyMatch });
      return;
    }
    if (name === 'weekly') {
      profile.seeWeekly();
      showWeekly(document.body, {
        profile, setup, portraits, sound, models: this.allModels,
        rival: weeklyRival(profile, setup.p1),
        onPlay: this.onWeekly,
        onEquip: () => { saveSetup(setup); this.onPreview(setup); this.refreshLobby(); },
      });
      return;
    }
    if (name === 'season') {
      profile.seeSeason();
      showSeason(document.body, { profile, portraits, sound, models: this.allModels });
      return;
    }
    if (name === 'online') {
      showOnline(document.body, { profile, setup, portrait: portraits[setup.p1], sound, onStart: this.onOnline, onComputer: () => this.quickPlay(), code: arg });
      return;
    }
    if (name === 'mates') { friends.refresh(); showSocial(document.body, { profile, portraits, sound }); return; }
    if (name === 'tutorial') { this.swap(() => this.onTutorial()); return; }
    const openChest = (kind) => openNow(kind, { profile, portraits, sound, models: this.allModels });
    if (name === 'chests') showChests(document.body, this.profile, this.portraits, this.sound, this.allModels);
    else if (name === 'training') showTraining(document.body, this.profile, this.sound);
    else if (name === 'trophies') showTrophyRoad(document.body, this.profile, this.sound);
    else if (name === 'quests') showQuests(document.body, this.profile, this.sound);
    else if (name === 'league') showLeague(document.body, this.profile, this.sound, this.heroPose);
    else if (name === 'settings') showSettings(document.body, {
      profile, portraits, sfx: this.sfx, onSyncAudio: this.onSyncAudio, onQuality: this.onQuality,
      onTutorial: () => this.swap(() => this.onTutorial()), openSocial: () => this.openPanel('mates'),
    });
    else if (name === 'mini') {
      showMiniGames(document.body, this.profile, this.sound, (mode) => this.swap(() => {
        if (!profile.hasBlob(setup.p1)) setup.p1 = CONFIG.blobs[0].id;
        if (!profile.arenaOpen(setup.arena)) setup.arena = CONFIG.arenas[0].id;
        this.leave();
        this.onStart(mode, this.setup);
      }));
    } else if (name === 'daily') showDaily(document.body, this.profile, this.sound, openChest);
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
    setTimeout(() => { if (document.body.classList.contains('in-menu')) this.pick.warm(); }, 1200);
  }

  // While the heroes screen is open the lobby is out of sight: only what plays a part there changes
  // (colors, the ball of the wipe). The rest, above all the second 3D hero, waits for showModes.
  refreshLobby() {
    const p = this.profile;
    if (this.pick?.visible) {
      const mood = moodOf(this.setup.arena);
      this.setMood(this.setup.arena);
      this.backdrop.light(mood);
      setWipe({ a: mood.a, b: mood.b, ball: BALL_SKINS.find((x) => x.id === (p.owns(this.setup.ball) ? this.setup.ball : 'none')) ?? BALL_SKINS[0], models: this.allModels });
      return;
    }
    const q = (s) => this.modesScreen.querySelector(s);
    q('.lvl-star').textContent = p.level;
    q('.xpbar i').style.width = `${Math.round((p.xp / p.xpNeeded) * 100)}%`;
    q('.xpbar span').textContent = `${p.xp} / ${p.xpNeeded} XP`;

    const lg = p.currentLeague();
    const lgBtn = q('.league-pill');
    lgBtn.innerHTML = `${leagueIco(lg)} <span>${leagueShort(lg)}</span>${p.leagueReady ? ' <i>!</i>' : ''}`;
    lgBtn.style.borderColor = lg.color;

    q('.trophies-pill').innerHTML = `${trophySvg(18)} <b>${p.trophies}</b>`;
    q('.coins').innerHTML = `${coinSvg(18)} <b>${p.coins}</b>`;

    // Live 3D Hero Podium Showcase
    const b = CONFIG.blobs.find((x) => x.id === this.setup.p1) ?? CONFIG.blobs[0];
    const lvl = p.blobLevel(b.id);
    const bonus = (lvl - 1) * CONFIG.upgrades.statBonus;
    const pwr = (b.stats.speed + b.stats.jump + b.stats.power + bonus * 3).toFixed(1);
    q('.stage').style.setProperty('--rc', CONFIG.rarities[b.rarity]?.color ?? '#8fa3b8');
    q('.pod-league').innerHTML = leagueIco(lg);
    q('.pod-name').textContent = p.name;
    q('.pod-meta').textContent = `${blobName(b)} · ${L('SV', 'LV')} ${lvl} · ⚡${pwr}`;

    // The tiles: my hero against today's rival in the picked arena, two friends, and the next hero in the list.
    const heroes = CONFIG.blobs.filter((x) => x.id !== b.id && this.portraits[x.id]);
    const day = Math.floor(Date.now() / 86400000);
    const face = (k) => this.portraits[heroes[(day + k) % Math.max(1, heroes.length)]?.id] ?? '';
    const pic = (sel, src) => { const img = q(sel); if (src && img.getAttribute('src') !== src) img.src = src; };
    pic('.grp-quick .me', this.portraits[b.id]);
    pic('.grp-quick .foe', face(5));
    pic('.grp-friends img:nth-of-type(1)', this.portraits[b.id]);
    pic('.grp-friends img:nth-of-type(2)', face(11));
    pic('.heroes-btn img', face(2));
    if (friends.possible) { pic('.so-lb img:nth-of-type(1)', this.portraits.fox); pic('.so-lb img:nth-of-type(2)', this.portraits.blue); }
    const arena = CONFIG.arenas.find((a) => a.id === this.setup.arena) ?? CONFIG.arenas[0];
    q('.grp-quick').style.setProperty('--pic', `url("${new URL(arena.texture, document.baseURI).href}")`);

    q('.pod-mast').innerHTML = p.hasBlob(b.id) ? medalHtml(p.masteryPoints(b.id)) : '';

    const aura1 = p.owns(this.setup.aura1) ? this.setup.aura1 : 'none';
    const ballDef = BALL_SKINS.find((x) => x.id === (p.owns(this.setup.ball) ? this.setup.ball : 'none')) ?? BALL_SKINS[0];
    const mood = moodOf(this.setup.arena);
    this.setMood(this.setup.arena);
    this.backdrop.light(mood);
    this.lobbyHero.setMood(mood);
    setWipe({ a: mood.a, b: mood.b, ball: ballDef, models: this.allModels });
    if (this.allModels.podium) this.lobbyHero.setPodium(this.allModels.podium);
    this.lobbyHero.show(this.models[b.id], aura1, p.heroLook(b.id).crown, b.id);
    this.lobbyHero.setBall(this.allModels[ballDef.model] ?? this.allModels.ball);

    q('.play-big small').textContent = `${L('HIZLI MAÇ', 'QUICK MATCH')} · ${{ easy: L('KOLAY', 'EASY'), medium: L('ORTA', 'MEDIUM'), hard: L('ZOR', 'HARD') }[this.lastQuick]}`;

    q('.tut-pill').hidden = p.tutorial === 2;
    // Red badges: only where something free is waiting to be taken, never for things to buy.
    q('[data-panel="chests"] em').textContent = p.totalChests + (scratchNow(p).free ? 1 : 0) || '';
    q('[data-mode="tower"] small').textContent = p.towerBest
      ? L(`REKOR: ${p.towerBest}. KAT`, `BEST: FLOOR ${p.towerBest}`)
      : L('KART TOPLA, SONSUZ TIRMAN', 'COLLECT CARDS, CLIMB FOREVER');
    q('[data-mode="story"] small').textContent = p.storyStars
      ? `★ ${p.storyStars} / ${STAGE_COUNT * 3}` : L('9 DÜNYA, 9 BOSS', '9 WORLDS, 9 BOSSES');
    const tw = TWISTS[this.dailyMatch().twist];
    q('[data-mode="dailyMatch"]').innerHTML = `<b>${ico('📅')} ${L('GÜNÜN MAÇI', 'DAILY MATCH')}</b><small>${ico(tw.icon)} ${L(...tw.name)}${
      p.dailyMatchDone ? ' ✔' : ''}</small>`;
    q('.week-tile').innerHTML = weekTileHtml(p, this.allModels);
    q('.season-btn').innerHTML = seasonPillHtml(p);
    q('[data-panel="trophies"] em').textContent = p.trophyReady || '';
    q('[data-panel="quests"] em').textContent = p.questsReady || '';
    q('[data-panel="mini"] em').textContent = p.freeSpinReady ? '!' : '';
    q('[data-panel="daily"] em').textContent = p.dailyReady ? '!' : '';
    q('[data-panel="achievements"] em').textContent = p.achievementsReady || '';
  }

  showModes() {
    this.pick.hide();
    this.refreshLobby();
    this.root.classList.remove('picking');
    this.modesScreen.classList.remove('hidden');
    this.lobbyHero.start();
  }

  async play() {
    const s = this.setup;
    const twoP = this.mode === '2p';
    if (!this.profile.hasBlob(s.p1)) return;
    if (this.mode === 'story') { this.swap(() => { this.showModes(); this.openPanel('story'); }); return; } // hero picked, back to the map
    if (twoP && !this.profile.hasBlob(s.p2)) return;
    this.pick.hide();
    this.lobbyHero.stop();
    this.root.classList.add('hidden');
    if (QUICK.includes(this.mode)) try { localStorage.setItem(LAST, this.mode); } catch { /* blocked */ }
    if (['tournament', 'tower', 'series'].includes(this.mode)) { this.onStart(this.mode, s); return; }
    if (!twoP) s.p2 = this.randomRival(s.p1);
    const blob = (id) => CONFIG.blobs.find((b) => b.id === id) ?? CONFIG.blobs[0];
    const arena = CONFIG.arenas.find((a) => a.id === s.arena);
    const ruleTxt = (s.rule ?? 'time') === 'time'
      ? L(`${CONFIG.rules.matchTime}sn SÜRELİ`, `${CONFIG.rules.matchTime}s TIMED`)
      : L(`${CONFIG.rules.winScore} SAYI`, `FIRST TO ${CONFIG.rules.winScore}`);
    // The court gets ready while the cards stand still.
    setTimeout(() => this.onPreview(s), 700);
    await playVs({
      left: { ...blob(s.p1), name: blobName(blob(s.p1)), level: twoP ? undefined : this.profile.blobLevel(s.p1) },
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
    friends.setPlaying(true);
    this.pick.hide();
    this.lobbyHero.stop();
    this.root.classList.add('hidden');
    document.body.classList.remove('in-menu');
  }

  show() {
    friends.setPlaying(false);
    friends.refresh();
    this.openGroup('');
    this.showModes();
    this.root.classList.remove('hidden');
    document.body.classList.add('in-menu');
    // The gift badge stays visible. Never put a popup over the next match.
    clearTimeout(this.newsTimer);
    this.newsTimer = setTimeout(() => {
      if (this.root.classList.contains('hidden') || this.root.classList.contains('picking') ||
          document.querySelector('.panel-wrap') || this.modesScreen.querySelector('.play-home').hidden) return;
      const news = this.profile.takeNews();
      if (news.level || news.league) this.cheer(news, () => {});
    }, 420);
  }

  // The picked hero as it looks in its best moment.
  get heroPose() { return art(`super/${this.setup.p1}`) ?? this.portraits[this.setup.p1] ?? ''; }

  // Back from a match with a new level or league: first that is celebrated, then comes the rest.
  cheer({ level, league }, then) {
    const { profile, sound, heroPose: hero } = this;
    if (level) {
      showPlayerLevel({ from: level[0], to: level[1], coins: (level[1] - level[0]) * CONFIG.xp.levelUpCoins, hero, sound, onDone: () => this.cheer({ league }, then) });
    } else if (league) {
      const [from, to] = league;
      const open = LEAGUES.slice(LEAGUES.indexOf(from) + 1, LEAGUES.indexOf(to) + 1).filter((lg) => lg.reward && !profile.claimedLeagues.has(lg.id));
      showLeagueUp({ from, to, prizes: open.map((lg) => lg.reward), hero, sound, onDone: () => { open.forEach((lg) => profile.claimLeague(lg.id)); then(); } });
    } else then();
  }
}
