import { gearSvg } from './icons.js';
import { L, LANG, setLang } from '../core/i18n.js';

// Clean Settings modal: Player Nickname, Language Switch (TR/EN), Audio/Music toggles, Controls reference.
export function showSettings(parent, profile, sfx, onSyncAudio, onTutorial) {
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel set-panel">
      <h3>${gearSvg(28)} ${L('AYARLAR', 'SETTINGS')}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body">
        <div class="set-row">
          <span>${L('OYUNCU ADI', 'PLAYER NAME')}</span>
          <div class="set-name">
            <input type="text" maxlength="14" value="${profile.name}" spellcheck="false" />
            <button class="claim save-name">${L('KAYDET', 'SAVE')}</button>
          </div>
        </div>
        <div class="set-row">
          <span>${L('DİL / LANGUAGE', 'LANGUAGE / DİL')}</span>
          <button class="set-tog lang-btn">${LANG === 'tr' ? '🇹🇷 TÜRKÇE' : '🇬🇧 ENGLISH'}</button>
        </div>
        <div class="set-row">
          <span>${L('SES EFEKTLERİ', 'SOUND EFFECTS')}</span>
          <button class="set-tog" data-tog="sfx"></button>
        </div>
        <div class="set-row">
          <span>${L('ARKA PLAN MÜZİĞİ', 'BACKGROUND MUSIC')}</span>
          <button class="set-tog" data-tog="music"></button>
        </div>
        <div class="set-row">
          <span>${L('NASIL OYNANIR?', 'HOW TO PLAY?')}</span>
          <button class="set-tog tut-btn">🎓 ${L('ÖĞRETİCİ ▶', 'TUTORIAL ▶')}</button>
        </div>
        <div class="set-help">
          <b>${L('KONTROLLER', 'CONTROLS')}</b><br>
          ${L(
            '<b>SPACE</b> (2. oyuncu: Enter) tek tuşla manşet, zıplama ve smaç. Basılı tut: smacı kendi vurur. Zamanında bas: KUSURSUZ.<br>Hareket: A/D veya ◀/▶ &nbsp;·&nbsp; Mini / Süper: S / ▼ &nbsp;·&nbsp; İfadeler: 1–4<br>İsteğe bağlı: W / ▲ zıpla, havada tekrar bas = plase (geri basılı: parmak pas) &nbsp;·&nbsp; Shift / E manşet',
            '<b>SPACE</b> (player 2: Enter) digs, jumps and smashes. Keep it down: automatic smash. Time it: PERFECT.<br>Move: A/D or ◀/▶ &nbsp;·&nbsp; Mini / Super: S / ▼ &nbsp;·&nbsp; Emotes: 1–4<br>Optional: W / ▲ jump, again in the air = tip (held back: set) &nbsp;·&nbsp; Shift / E dig',
          )}
        </div>
      </div>
    </div>`;
  parent.appendChild(wrap);

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.code === 'Escape') close(); };
  addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });

  const sfxBtn = wrap.querySelector('[data-tog="sfx"]');
  const musBtn = wrap.querySelector('[data-tog="music"]');
  const input = wrap.querySelector('input');

  const sync = () => {
    sfxBtn.textContent = sfx.muted ? L('KAPALI 🔇', 'OFF 🔇') : L('AÇIK 🔊', 'ON 🔊');
    sfxBtn.classList.toggle('off', sfx.muted);
    musBtn.textContent = sfx.musicOff ? L('KAPALI 🎵✕', 'OFF 🎵✕') : L('AÇIK 🎵', 'ON 🎵');
    musBtn.classList.toggle('off', sfx.musicOff);
  };

  wrap.querySelector('.lang-btn').addEventListener('click', () => {
    setLang(LANG === 'tr' ? 'en' : 'tr');
    location.reload();
  });
  wrap.querySelector('.tut-btn').addEventListener('click', () => { close(); onTutorial?.(); });
  sfxBtn.addEventListener('click', () => { sfx.toggleMute(); onSyncAudio?.(); sync(); });
  musBtn.addEventListener('click', () => { sfx.toggleMusic(); onSyncAudio?.(); sync(); });
  wrap.querySelector('.save-name').addEventListener('click', () => {
    profile.setName(input.value);
    sfx.play('powerup');
    close();
  });
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.code === 'Enter') wrap.querySelector('.save-name').click();
  });

  sync();
}
