import './mood.css';

// The lobby takes on the light of the picked arena: two soft lamps in its colors and something small
// in the air (snow, embers, petals ...). a: the warm lamp, b: the other one, also used by the 3D hero.
const MOODS = {
  day: { a: '#ffe08a', b: '#6fd3ff', air: 'spark' },
  sunset: { a: '#ff9a4a', b: '#ff5c8a', air: 'spark' },
  night: { a: '#9db8ff', b: '#4d5fe0', air: 'firefly' },
  ice: { a: '#e2f7ff', b: '#4fbcff', air: 'snow' },
  volcano: { a: '#ff8a30', b: '#e0262c', air: 'ember' },
  neon: { a: '#ff4fd8', b: '#25dcff', air: 'pixel' },
  space: { a: '#b98fff', b: '#3f7bff', air: 'star' },
  dojo: { a: '#ffc9a8', b: '#ff82aa', air: 'petal' },
  candy: { a: '#ffd0f0', b: '#ff6fae', air: 'sprinkle' },
  cove: { a: '#ffcf6b', b: '#2cb8e8', air: 'spark' },
};
export const moodOf = (arenaId) => MOODS[arenaId] ?? MOODS.day;

const COUNT = 16;

// The layer behind the menu. Returns set(arenaId).
export function createMood(root) {
  const el = document.createElement('div');
  el.className = 'mood';
  el.innerHTML = Array.from({ length: COUNT }, (_, i) => {
    const r = (k) => ((Math.sin((i + 1) * k) * 43758.5) % 1 + 1) % 1;
    return `<i style="left:${Math.round(r(12.9) * 100)}%;--t:${(8 + r(7.3) * 9).toFixed(1)}s;--d:-${(r(3.1) * 17).toFixed(1)}s;--s:${(0.6 + r(5.7)).toFixed(2)};--x:${Math.round((r(9.1) - 0.5) * 160)}px"></i>`;
  }).join('');
  root.prepend(el);
  let now = null;
  return (arenaId) => {
    if (arenaId === now) return;
    now = arenaId;
    const m = moodOf(arenaId);
    el.dataset.air = m.air;
    el.style.setProperty('--ma', m.a);
    el.style.setProperty('--mb', m.b);
  };
}
