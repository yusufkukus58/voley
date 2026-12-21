import { L } from '../core/i18n.js';

// The game as an app on the home screen: public/manifest.webmanifest describes it, public/sw.js keeps
// its files so it also opens without internet. The settings panel gets a row to install it.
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

export const installRow = {
  html: () => (import.meta.env.MODE === 'crazygames' || import.meta.env.VITE_ANDROID || standalone() || (!prompt && !apple) ? '' : `<div class="set-row">
      <span>${L('ANA EKRANA KUR', 'INSTALL THE GAME')}<small class="inst-note">${L('Tam ekran açılır, internetsiz de çalışır', 'Full screen, works offline too')}</small></span>
      <button class="set-tog inst-btn">📲 ${L('KUR', 'INSTALL')}</button></div>`),
  bind(root) {
    root.querySelector('.inst-btn')?.addEventListener('click', async (e) => {
      const note = root.querySelector('.inst-note');
      if (!prompt) { // Safari never asks by itself
        note.textContent = L('Safari\'de Paylaş düğmesine bas, "Ana Ekrana Ekle"yi seç', 'In Safari tap Share, then "Add to Home Screen"');
        return;
      }
      const btn = e.currentTarget;
      prompt.prompt();
      const { outcome } = await prompt.userChoice;
      prompt = null;
      btn.disabled = true;
      note.textContent = outcome === 'accepted' ? L('Kuruldu, ana ekranına bak!', 'Installed, look at your home screen!') : L('Sonra yine kurabilirsin', 'You can install it later');
    });
  },
};
