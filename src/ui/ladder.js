import { CONFIG } from '../config/config.js';
import { L, blobName } from '../core/i18n.js';

// Tournament ladder between rounds: you on the left, the three rivals in a row,
// beaten ones stamped, the next one glowing. Resolves after ~2 s or on a click / key.
// Styles live in index.html.
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const blob = (id) => CONFIG.blobs.find((b) => b.id === id);
const lvlLabel = (lv) => ({ easy: L('KOLAY', 'EASY'), medium: L('ORTA', 'MEDIUM'), hard: L('ZOR', 'HARD') }[lv] ?? lv.toUpperCase());

export function showLadder({ you, rivals, round, levels, portraits, sound }) {
  const el = document.createElement('div');
  el.id = 'ladder';
  const card = (id, cls, label) => `
    <div class="lad-card ${cls}" style="--c:${hex(blob(id).color)}">
      <img src="${portraits[id] ?? ''}" alt=""><b>${blobName(blob(id))}</b><small>${label}</small></div>`;
  el.innerHTML = `
    <h2>🏆 ${L('TURNUVA', 'TOURNAMENT')}</h2>
    <div class="lad-row">
      ${card(you, 'you', L('SEN', 'YOU'))}
      <div class="lad-arrow">▶</div>
      ${rivals.map((id, i) => card(id, i < round ? 'beaten' : i === round ? 'next' : '', i === rivals.length - 1 ? L('👹 FİNAL BOSS', '👹 FINAL BOSS') : `${L('TUR', 'ROUND')} ${i + 1} · ${lvlLabel(levels[i])}`)).join('')}
    </div>
    <p>${L(`${round + 1}. TUR / ${rivals.length}`, `ROUND ${round + 1} OF ${rivals.length}`)}</p>`;
  document.body.appendChild(el);
  sound('whoosh');

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(auto);
      removeEventListener('keydown', finish);
      el.classList.add('out');
      setTimeout(() => el.remove(), 250);
      resolve();
    };
    const auto = setTimeout(finish, 2200);
    setTimeout(() => {
      el.addEventListener('pointerdown', finish);
      addEventListener('keydown', finish);
    }, 400);
  });
}
