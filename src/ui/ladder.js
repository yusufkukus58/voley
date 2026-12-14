import { CONFIG } from '../config/config.js';

// Tournament ladder between rounds: you on the left, the three rivals in a row,
// beaten ones stamped, the next one glowing. Resolves after ~2 s or on a click / key.
// Styles live in index.html.
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const blob = (id) => CONFIG.blobs.find((b) => b.id === id);

export function showLadder({ you, rivals, round, levels, portraits, sound }) {
  const el = document.createElement('div');
  el.id = 'ladder';
  const card = (id, cls, label) => `
    <div class="lad-card ${cls}" style="--c:${hex(blob(id).color)}">
      <img src="${portraits[id] ?? ''}" alt=""><b>${blob(id).name}</b><small>${label}</small></div>`;
  el.innerHTML = `
    <h2>🏆 TOURNAMENT</h2>
    <div class="lad-row">
      ${card(you, 'you', 'YOU')}
      <div class="lad-arrow">▶</div>
      ${rivals.map((id, i) => card(id, i < round ? 'beaten' : i === round ? 'next' : '', `ROUND ${i + 1} · ${levels[i].toUpperCase()}`)).join('')}
    </div>
    <p>ROUND ${round + 1} OF ${rivals.length}</p>`;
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
