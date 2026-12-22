import { gearSvg } from './icons.js';
import { L, LANG, LANGS, setLang } from '../core/i18n.js';
import { QUALITY_MODES, qualityMode } from '../core/quality.js';
import { calm, setCalm } from '../core/calm.js';
import { installRow } from './install.js';
import { controls, nextControls } from '../core/controls.js';

// Clean Settings modal: Player Nickname, Language Switch (TR/EN), Audio/Music toggles, Controls reference.
export function showSettings(parent, profile, sfx, onSyncAudio, onTutorial, onQuality) {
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
        <div class="set-row lang-row">
          <span>🌐 ${L('DİL', 'LANGUAGE')}</span>
          <div class="lang-pick">${Object.entries(LANGS).map(([id, name]) => `<button class="set-tog lang-btn ${id === LANG ? '' : 'off'}" data-lang="${id}">${name}</button>`).join('')}</div>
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
          <span>${L('GÖRÜNTÜ', 'GRAPHICS')}<small class="set-note"></small></span>
          <button class="set-tog" data-tog="quality"></button>
        </div>
        <div class="set-row">
          <span>${L('HAREKETLİ EFEKTLER', 'MOVING EFFECTS')}<small>${L('Patlamalar, ışıklar, sallanma', 'Bursts, lights, shaking')}</small></span>
          <button class="set-tog" data-tog="fx"></button>
        </div>
        <div class="set-row">
          <span>${L('KONTROL', 'CONTROLS')}<small class="control-note"></small></span>
          <button class="set-tog" data-tog="controls"></button>
        </div>
        ${installRow.html()}
        <div class="set-row">
          <span>${L('NASIL OYNANIR?', 'HOW TO PLAY?')}</span>
          <button class="set-tog tut-btn">🎓 ${L('ÖĞRETİCİ ▶', 'TUTORIAL ▶')}</button>
        </div>
        <div class="set-help">
          <b>${L('KONTROLLER', 'CONTROLS')}</b><br>
          ${matchMedia('(pointer: coarse)').matches ? L(
            'Solda kaydır veya oklara bas. Sağda dokunarak manşet al veya zıpla.<br>Yardımlı modda tek dokunuşla smaç vurursun. Kusursuz smaç için topa yaklaşınca tekrar dokun.',
            'Slide on the left or hold an arrow. Tap on the right to dig or jump.<br>In Assist, one tap also smashes. Tap again near the ball for a perfect smash.',
          ) : L(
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

  const gfxBtn = wrap.querySelector('[data-tog="quality"]');
  const GFX = {
    auto: [L('OTOMATİK ⚙️', 'AUTO ⚙️'), L('Cihazına göre ayarlanır', 'Fits your device')],
    high: [L('GÜZEL ✨', 'BEST ✨'), L('Her şey açık, güçlü cihaz ister', 'Everything on, needs a strong device')],
    fast: [L('HIZLI 🚀', 'FAST 🚀'), L('En akıcı, pil dostu', 'Smoothest, saves battery')],
  };
  gfxBtn.addEventListener('click', () => {
    onQuality?.(QUALITY_MODES[(QUALITY_MODES.indexOf(qualityMode()) + 1) % QUALITY_MODES.length]);
    sync();
  });
  const fxBtn = wrap.querySelector('[data-tog="fx"]');
  fxBtn.addEventListener('click', () => { setCalm(!calm.matches); sync(); });
  installRow.bind(wrap);
  const controlBtn = wrap.querySelector('[data-tog="controls"]');
  controlBtn.addEventListener('click', () => { nextControls(); sync(); });

  const sync = () => {
    const [controlName, controlNote] = {
      assist: [L('YARDIMLI', 'ASSIST'), matchMedia('(pointer: coarse)').matches ? L('Tek dokunuşla zıpla ve smaç vur', 'Tap once to jump and smash') : L('Kolay maçta son adımı tamamlar', 'Small position assist in easy matches')],
      classic: [L('KLASİK', 'CLASSIC'), L('Otomatik smaç için basılı tut', 'Hold for auto smash')],
      manual: [L('MANUEL', 'MANUAL'), L('Tek kişilik maçta smaç için tekrar bas', 'Press again to smash in solo matches')],
    }[controls];
    controlBtn.textContent = controlName;
    wrap.querySelector('.control-note').textContent = controlNote;
    const [name, note] = GFX[qualityMode()];
    gfxBtn.textContent = name;
    wrap.querySelector('.set-note').textContent = note;
    sfxBtn.textContent = sfx.muted ? L('KAPALI 🔇', 'OFF 🔇') : L('AÇIK 🔊', 'ON 🔊');
    sfxBtn.classList.toggle('off', sfx.muted);
    musBtn.textContent = sfx.musicOff ? L('KAPALI 🎵✕', 'OFF 🎵✕') : L('AÇIK 🎵', 'ON 🎵');
    musBtn.classList.toggle('off', sfx.musicOff);
    fxBtn.textContent = calm.matches ? L('SAKİN', 'CALM') : L('AÇIK ✨', 'ON ✨');
    fxBtn.classList.toggle('off', calm.matches);
  };

  wrap.querySelector('.lang-pick').addEventListener('click', (e) => {
    const lang = e.target.closest('button')?.dataset.lang;
    if (!lang || lang === LANG) return;
    setLang(lang);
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
