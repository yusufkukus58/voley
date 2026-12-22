import { CONFIG } from '../config/config.js';
import { KITS, KIT_RULES } from '../config/powers.js';
import { MINIS, superOf } from '../core/supers.js';
import { coinSvg } from './icons.js';
import { ico } from './art.js';
import { showHeroUp } from './upgradeShow.js';
import { L, blobName, superName, superDesc } from '../core/i18n.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const R = KIT_RULES;

// One hero's power path: what every level opens, the level 3 choice and the upgrade button.
export function showKit(parent, profile, blob, portrait, sound) {
  const K = KITS[blob.id];
  const sp = superOf(blob);
  const mini = MINIS[K.mini];
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.innerHTML = `
    <div class="panel kit-panel" style="--c:${hex(blob.color)}">
      <h3>${blobName(blob)}</h3>
      <button class="panel-x">✕</button>
      <div class="panel-body"></div>
    </div>`;
  parent.appendChild(wrap);
  const body = wrap.querySelector('.panel-body');

  const close = () => { wrap.remove(); removeEventListener('keydown', onKey, true); };
  // Capture: the pick screen below must not react to the same keys.
  const onKey = (e) => {
    if (document.querySelector('.hu')) return; // the level-up show is open above it
    e.stopPropagation();
    if (e.code === 'Escape') close();
  };
  addEventListener('keydown', onKey, true);
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.classList.contains('panel-x')) close();
  });

  const row = (level, lvl, icon, name, desc, extra = '') => `
    <div class="kit-row ${lvl >= level ? 'on' : ''} ${lvl + 1 === level ? 'next' : ''}">
      <b class="kit-lv">${L('SV', 'LV')}${level}</b>
      <span class="kit-ico">${ico(icon)}</span>
      <div class="kit-txt"><b>${name}</b><small>${desc}</small></div>
      ${extra || (lvl >= level ? '<i class="kit-ok">✔</i>' : '<i class="kit-ok">🔒</i>')}
    </div>`;

  const draw = () => {
    const owned = profile.hasBlob(blob.id);
    const lvl = owned ? profile.blobLevel(blob.id) : 0;
    const pick = profile.talent(blob.id);
    const cost = profile.upgradePrice(blob.id);
    const off = profile.upgradeDiscount(blob.id);
    const missing = Math.max(0, (cost ?? 0) - profile.coins);
    const foot = footOf(owned, lvl, cost, off, missing);
    const talent = (key) => {
      const t = K[key];
      const on = lvl >= R.talentAt && pick === key;
      return `<button class="kit-tal ${on ? 'on' : ''}" data-tal="${key}" ${lvl < R.talentAt ? 'disabled' : ''}>
        <span>${ico(t.icon)}</span><b>${L(...t.name)}</b><small>${L(...t.desc)}</small></button>`;
    };
    // Low screens show two columns: hero and button on the left, the levels on the right (index.html).
    body.innerHTML = `
      <div class="kit-side"><div class="kit-head">
        <img src="${portrait ?? ''}" alt="">
        <div>
          <div class="kit-half"><b>${L('YARIM BAR', 'HALF BAR')}</b> ${ico(mini.icon)} ${L(...mini.name)}</div>
          <div class="kit-full"><b>${L('DOLU BAR', 'FULL BAR')}</b> ${ico(sp.icon)} ${superName(blob.super, sp.name)}</div>
          <small>${superDesc(blob.super, sp.desc)}</small>
        </div>
        <b class="coin-pill kit-coins">${coinSvg(18)} ${profile.coins}</b>
      </div><div class="kit-foot">${foot}</div></div>
      <div class="kit-rows">${row(2, lvl, K.passive.icon, L(...K.passive.name), L(...K.passive.desc))}
      <div class="kit-row kit-choice ${lvl >= 3 ? 'on' : ''} ${lvl === 2 ? 'next' : ''}">
        <b class="kit-lv">${L('SV', 'LV')}3</b>
        <div class="kit-tals">${talent('a')}<i>${L('VEYA', 'OR')}</i>${talent('b')}</div>
      </div>
      ${row(4, lvl, '🔋', L('HIZLI ŞARJ', 'QUICK CHARGE'), L(`Süper bar %${R.fillBonus * 100} hızlı dolar`, `Super charges ${R.fillBonus * 100}% faster`))}
      ${row(5, lvl, sp.icon, `${L('EVRİM', 'EVOLUTION')}: ${superName(blob.super, sp.name)} ★`, L(...K.evo))}</div>`;
  };
  const footOf = (owned, lvl, cost, off, missing) => (!owned ? `<p class="kit-note">${L('Önce bu kahramanın kilidini aç.', 'Unlock this hero first.')}</p>`
    : cost === null ? `<p class="kit-note">✔ ${L('Bu kahraman son seviyede!', 'This hero is maxed out!')}</p>`
      : `<button class="claim big kit-up ${missing ? 'off' : ''}">
              ▲ ${L(`SEVİYE ${lvl + 1} YAP`, `UPGRADE TO LEVEL ${lvl + 1}`)} · ${off ? `<s>${cost + off}</s> ` : ''}${cost} ${coinSvg(20)}</button>
            <p class="kit-note small">${L('HIZ, ZIPLAMA ve GÜÇ +0.5', 'SPEED, JUMP and POWER +0.5')} · ${
  missing ? `<b class="miss">${L(`${missing} altın daha lazım`, `${missing} more coins needed`)}</b>`
    : off ? L(`🃏 kartların ${off} altın indirdi`, `🃏 your cards saved ${off} coins`)
      : L('🃏 sandıktan çıkan kartlar ucuzlatır', '🃏 cards from chests make it cheaper')}</p>`);

  body.addEventListener('click', (e) => {
    const tal = e.target.closest('[data-tal]');
    if (tal && profile.setTalent(blob.id, tal.dataset.tal)) { sound('tick'); draw(); return; }
    const up = e.target.closest('.kit-up');
    if (!up) return;
    if (profile.upgrade(blob.id)) { draw(); showHeroUp({ blob, portrait, level: profile.blobLevel(blob.id), sound }); return; }
    up.classList.remove('nope');
    void up.offsetWidth;
    up.classList.add('nope');
  });
  draw();
}
