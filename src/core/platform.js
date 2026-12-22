import { followSite } from './i18n.js';

// Keep the game playable when the platform is slow or unavailable.
export class Platform {
  playing = false;
  loaded = false;

  async attach(sdk) {
    await sdk.init();
    this.game = sdk.game;
    // Only while the loading screen is up: texts are made once, so another language needs a fresh start.
    if (followSite(sdk.user?.systemInfo?.locale) && !this.loaded) { this.restart(); return; }
    this.emit('loadingStart');
    if (this.loaded) this.emit('loadingStop');
    if (this.playing) this.emit('gameplayStart');
    const settings = value => {
      this.muted = !!value?.muteAudio;
      this.audio?.setPlatformMuted(this.muted);
    };
    settings(this.game.settings);
    this.game.addSettingsChangeListener?.(settings);
  }

  restart() { location.reload(); }

  emit(name) {
    try {
      this.game?.[name]?.()?.catch?.(console.warn);
    } catch (error) { console.warn('[platform]', name, error); }
  }

  ready(audio) {
    this.audio = audio;
    audio.setPlatformMuted(!!this.muted);
    if (!this.loaded) this.emit('loadingStop');
    this.loaded = true;
  }

  play(active) {
    if (this.playing === active) return;
    this.playing = active;
    this.emit(active ? 'gameplayStart' : 'gameplayStop');
  }

  celebrate() { this.emit('happytime'); }
}

export const platform = new Platform();
export function loadPlatform() {
  const script = document.createElement('script');
  script.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
  script.onload = () => platform.attach(window.CrazyGames?.SDK).catch(error => console.warn('[SDK]', error));
  script.onerror = () => console.warn('[SDK] CrazyGames unavailable');
  document.head.append(script);
}
