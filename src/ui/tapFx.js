// Cat Runner-style tactile tap/click juice: every tap/click bursts a crisp ripple ring
// plus playful flying mini volleyball & star sparkles right under the finger/cursor!
const SYMBOLS = ['✦', '★', '🏐', '✨', '★'];
const COLORS = ['#ffcc2e', '#38bdf8', '#f472b6', '#4ade80', '#ffffff'];

export function initTapFx() {
  addEventListener('pointerdown', (e) => {
    // Skip touch gameplay pads so controls stay 100% crisp during play
    if (e.target.closest?.('.touch-pad')) return;
    spawnTapBurst(e.clientX, e.clientY);
  }, { passive: true });
}

export function spawnTapBurst(x, y) {
  const ring = document.createElement('div');
  ring.className = 'tap-ring';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  document.body.appendChild(ring);
  setTimeout(() => ring.remove(), 460);

  const count = 6;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'tap-spark';
    p.textContent = SYMBOLS[i % SYMBOLS.length];
    const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
    const dist = 26 + Math.random() * 24;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.color = COLORS[(i + Math.floor(Math.random() * COLORS.length)) % COLORS.length];
    p.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
    p.style.setProperty('--rot', `${(Math.random() - 0.5) * 260}deg`);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 520);
  }
}
