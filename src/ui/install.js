import { L } from '../core/i18n.js';

// The game as an app on the home screen: public/manifest.webmanifest describes it, public/sw.js keeps
// its files so it also opens without internet. The settings get a button to install it.
let prompt = null; // the browser's own install question, once it offers one
const standalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const apple = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function initInstall() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; });
  addEventListener('appinstalled', () => { prompt = null; });
  // Not inside another site's frame, and not while developing (it would serve old files).
  if (import.meta.env.PROD && window.top === window && 'serviceWorker' in navigator) {
    addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
}

export const install = {
  possible: () => !(import.meta.env.MODE === 'crazygames' || import.meta.env.VITE_ANDROID || standalone() || (!prompt && !apple)),
  // Returns what to tell the player.
  async ask() {
    if (!prompt) return L('Safari\'de Paylaş düğmesine bas, "Ana Ekrana Ekle"yi seç', 'In Safari tap Share, then "Add to Home Screen"');
    const p = prompt;
    prompt = null;
    p.prompt();
    const { outcome } = await p.userChoice;
    return outcome === 'accepted' ? L('Kuruldu, ana ekranına bak!', 'Installed, look at your home screen!') : L('Sonra yine kurabilirsin', 'You can install it later');
  },
};
