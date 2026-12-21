// The picture behind the menu: the arena without players, small and soft, with the lobby's lamps and shading
// painted into it. One picture that covers everything: a phone paints it once instead of four layers per frame.
const WIDTH = 720;
const EDGE = 0.04; // stands out over the screen on every side (lobby.css)

export function createBackdrop(root) {
  const canvas = document.createElement('canvas');
  canvas.className = 'backdrop';
  root.prepend(canvas);
  const arena = document.createElement('canvas');
  let mood = null;

  const paint = () => {
    if (!arena.width || !mood) return;
    const w = canvas.width = arena.width, h = canvas.height = arena.height;
    const g = canvas.getContext('2d', { alpha: false });
    g.drawImage(arena, 0, 0);
    const x = (k) => ((k + EDGE) / (1 + 2 * EDGE)) * w, y = (k) => ((k + EDGE) / (1 + 2 * EDGE)) * h;
    const hex = (k) => Math.round(k * 255).toString(16).padStart(2, '0');
    const fill = (f) => { g.fillStyle = f; g.fillRect(-2 * w, -2 * h, 5 * w, 5 * h); };
    const line = (stops) => {
      const f = g.createLinearGradient(0, y(0), 0, y(1));
      for (const [at, col] of stops) f.addColorStop(at, col);
      fill(f);
    };
    const lamp = (cx, cy, col, k) => { // an oval light, faded out at 72%
      g.save();
      g.translate(x(cx), y(cy));
      g.scale((0.58 * w) / (1 + 2 * EDGE), (0.78 * h) / (1 + 2 * EDGE));
      const f = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      f.addColorStop(0, col + hex(k));
      f.addColorStop(0.72, col + '00');
      fill(f);
      g.restore();
    };
    line([[0.62, mood.b + '00'], [1, mood.b + hex(0.26)]]);
    lamp(0.96, 1, mood.b, 0.54);
    lamp(0.08, 0, mood.a, mood.air === 'spark' ? 0.3 : 0.56);
    line([[0, 'rgba(8,16,38,.55)'], [0.22, 'rgba(8,16,38,0)'], [0.62, 'rgba(8,16,38,0)'], [1, 'rgba(8,16,38,.6)']]);
    canvas.classList.add('on');
    root.classList.add('painted');
  };

  return {
    // source: the game canvas, right after it was drawn.
    take(source) {
      arena.width = WIDTH;
      arena.height = Math.round((WIDTH * source.height) / source.width);
      const g = arena.getContext('2d');
      g.filter = 'blur(3px) saturate(1.15)';
      g.drawImage(source, -6, -6, arena.width + 12, arena.height + 12);
      paint();
    },
    // The lamps of the picked arena (mood.js)
    light(next) {
      if (next === mood) return;
      mood = next;
      paint();
    },
    get ready() { return canvas.classList.contains('on'); },
  };
}
