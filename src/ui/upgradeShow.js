import { calm } from '../core/calm.js';
import { CONFIG } from '../config/config.js';
import { KITS, KIT_RULES } from '../config/powers.js';
import { superOf } from '../core/supers.js';
import { ico } from './art.js';
import { createSparkles } from './sparkles.js';
import { heroCard, updateHeroCard, powerOf, short } from './heroCard.js';
import { L, superName } from '../core/i18n.js';
import './upgradeShow.css';

// A hero goes up a level, or joins: the card charges up, spins, light bursts out and the new numbers
// count up beside it. Tap, Space or Enter goes on; Escape closes it.

// What this level opens: [icon, title, text]
function perk(blob, level) {
  const K = KITS[blob.id];
  const sp = superOf(blob);
  if (!K) return null;
  if (level === 2) return [K.passive.icon, L(...K.passive.name), L(...K.passive.desc)];
  if (level === KIT_RULES.talentAt) return ['🌟', L('YENİ SEÇİM AÇILDI', 'NEW CHOICE OPEN'), L('GÜÇLER ekranından yeteneğini seç', 'Pick your talent under POWERS')];
  if (level === 4) return ['🔋', L('HIZLI ŞARJ', 'QUICK CHARGE'), L(`Süper bar %${KIT_RULES.fillBonus * 100} hızlı dolar`, `Super charges ${KIT_RULES.fillBonus * 100}% faster`)];
  if (level === 5) return [sp.icon, `${L('EVRİM', 'EVOLUTION')}: ${superName(blob.super, sp.name)} ★`, L(...K.evo)];
  return null;
}

// level: the new level. unlock: the hero is new (dark shape gains its colors).
export function showHeroUp({ blob, portrait, level = 1, unlock = false, sound = () => {} }) {
  const old = unlock ? 1 : level - 1;
  const bonus = CONFIG.upgrades.statBonus;
  const stats = [['speed', '💨', L('HIZ', 'SPEED')], ['jump', '🦘', L('ZIPLAMA', 'JUMP')], ['power', '💪', L('GÜÇ', 'POWER')]]
    .map(([key, icon, label]) => ({ icon, label, from: unlock ? 0 : blob.stats[key] + (old - 1) * bonus, to: blob.stats[key] + (level - 1) * bonus }));
  stats.push({ icon: '⚡', label: L('TOPLAM', 'TOTAL'), from: unlock ? 0 : powerOf(blob, old), to: powerOf(blob, level), all: true });
  const sp = superOf(blob);
  const gift = unlock ? [sp.icon, superName(blob.super, sp.name), L('Yeni süper gücün hazır!', 'Your new super is ready!')] : perk(blob, level);

  const el = document.createElement('div');
  el.className = 'hu';
  el.style.setProperty('--rc', CONFIG.rarities[blob.rarity].color);
  el.innerHTML = `
    <i class="hu-rays"></i><canvas></canvas>
    <div class="hu-title">${unlock ? L('YENİ KAHRAMAN!', 'NEW HERO!') : L('SEVİYE ATLADI!', 'LEVEL UP!')}</div>
    <div class="hu-main">
      <div class="hu-card">${heroCard(blob, { portrait, level: old, locked: unlock, cls: 'big', foot: unlock ? '' : `${L('SEVİYE', 'LEVEL')} ${old}` })}</div>
      <div class="hu-side">${stats.map((s, i) => `
        <div class="hu-stat ${s.all ? 'all' : ''}" style="--i:${i}"><span>${ico(s.icon)}</span><b>${s.label}</b><em data-i="${i}">${short(s.from)}</em>${unlock ? '' : `<i>+${short(s.to - s.from)}</i>`}</div>`).join('')}
        ${gift ? `<div class="hu-gift"><span>${ico(gift[0])}</span><div><b>${gift[1]}</b><small>${gift[2]}</small></div></div>` : ''}
      </div>
    </div>
    <div class="hu-hint">${L('DEVAM İÇİN DOKUN', 'TAP TO GO ON')}</div>
    <i class="hu-flash"></i>`;
  document.body.appendChild(el);

  const card = el.querySelector('.hu-card');
  const fx = createSparkles(el.querySelector('canvas'));
  const color = CONFIG.rarities[blob.rarity].color;
  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(() => { if (el.isConnected) fn(); }, ms));
  const centre = () => {
    const r = card.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height * 0.45];
  };
  let done = false;

  // The new level shows: everything that counts happens here, so skipping can jump straight to it.
  function reveal() {
    if (done) return;
    done = true;
    const hc = card.firstElementChild;
    updateHeroCard(hc, blob, { level, locked: false });
    hc.querySelector('.hc-bar span').textContent = `${L('SEVİYE', 'LEVEL')} ${level}`;
    el.classList.add('open');
    const [x, y] = centre();
    fx.burst(x, y, { count: calm.matches ? 24 : 80, color, speed: 900, size: 14 });
    fx.ring(x, y, 330, color);
    fx.ring(x, y, 190, '#ffffff');
    sound(unlock ? (blob.rarity === 'legendary' ? 'cardLegend' : 'cardNew') : 'levelUp');
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0 - 250) / 750));
      const e = 1 - (1 - k) ** 3;
      el.querySelectorAll('em[data-i]').forEach((n) => {
        const s = stats[n.dataset.i];
        n.textContent = k < 1 ? (s.from + (s.to - s.from) * e).toFixed(1) : short(s.to);
      });
      if (k < 1 && el.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  sound('whoosh');
  later(() => { el.classList.add('charge'); sound('mini'); }, 420);
  if (!calm.matches) [520, 700, 860].forEach((ms) => later(() => { const [x, y] = centre(); fx.ring(x, y, 150, color); fx.burst(x, y, { count: 8, color, speed: 260 }); }, ms));
  later(() => { el.classList.remove('charge'); el.classList.add('turn'); sound('cardFly'); }, 1050);
  later(reveal, 1480);

  const close = () => {
    timers.forEach(clearTimeout);
    removeEventListener('keydown', onKey, true);
    el.remove();
  };
  const opened = performance.now();
  let shownAt = 0;
  const next = () => {
    if (!done) { if (performance.now() - opened > 350) { el.classList.remove('charge'); reveal(); shownAt = performance.now(); } return; }
    if (performance.now() - shownAt > 400) close();
  };
  later(() => { shownAt ||= performance.now(); }, 1480);
  // Capture: nothing below may react to the same keys.
  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.code === 'Escape') close();
    else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); next(); }
  }
  addEventListener('keydown', onKey, true);
  el.addEventListener('click', next);
}
