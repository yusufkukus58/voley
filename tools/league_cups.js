// The six league cups (src/assets/art/cup/<league>.webp) from one drawn picture on green: the green goes
// away, the gold and the blue parts get each league's colors. Dev page only: `await cups(url, send)`.
const [W, H] = [600, 643];
const CROP = [240, 232, 1452, 1556]; // x, y, width, height in a picture 1932 wide

const hsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const M = Math.max(r, g, b);
  const c = M - Math.min(r, g, b);
  const l = M - c / 2;
  const h = !c ? 0 : M === r ? ((g - b) / c + 6) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return [h * 60, c ? c / (1 - Math.abs(2 * l - 1)) : 0, l];
};
const rgb = (h, s, l) => {
  s = Math.min(1, s);
  l = Math.max(0, Math.min(1, l));
  h = ((h % 360) + 360) % 360;
  const f = (n) => { const k = (n + h / 30) % 12; return (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; };
  return [f(0), f(8), f(4)];
};
const goldTrim = (h, s, l) => [44 - (1 - l) * 8, s * 1.2, l * 1.35];

// [metal, trim (base and stone)]: (hue, saturation, lightness) -> the same, recolored
const LOOKS = {
  lg_bronze: [(h, s, l) => [h - 19, s * 0.95, l * 0.84], (h, s, l) => [165, s * 0.6, l * 0.9]],
  lg_silver: [(h, s, l) => [214, s * 0.16, l * 1.16 + 0.03], (h, s, l) => [212, s * 0.75, l]],
  lg_gold: [(h, s, l) => [h + 3, s * 1.35, l * 1.08], (h, s, l) => [h, s * 1.1, l]],
  lg_diamond: [(h, s, l) => [198, s * 0.62, l * 1.18 + 0.06], (h, s, l) => [h - 18, s * 1.1, l * 1.12]],
  lg_champ: [(h, s, l) => [272 + (l - 0.5) * 36, s * 0.95, l * 1.1 + 0.02], goldTrim],
  lg_legend: [(h, s, l) => [l > 0.62 ? 352 + (l - 0.62) * 110 : 350, s * 1.45, l * 0.98], goldTrim],
};

export async function cups(url, send) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = img.width / 1932;
  const big = Object.assign(document.createElement('canvas'), { width: W * 2, height: H * 2 });
  const g = big.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, ...CROP.map((v) => v * k), 0, 0, big.width, big.height);
  const base = g.getImageData(0, 0, big.width, big.height).data;
  for (let i = 0; i < base.length; i += 4) {
    const top = Math.max(base[i], base[i + 2]);
    const green = base[i + 1] - top;
    if (green > 0) base[i + 1] = top; // no green rim
    base[i + 3] = 255 * (1 - Math.min(1, Math.max(0, (green - 18) / 130)));
  }
  const out = {};
  for (const [id, [metal, trim]] of Object.entries(LOOKS)) {
    const d = new Uint8ClampedArray(base);
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const c = hsl(d[i], d[i + 1], d[i + 2]);
      d.set(rgb(...(c[1] > 0.12 && c[0] > 150 && c[0] < 300 ? trim : metal)(...c)), i);
    }
    g.putImageData(new ImageData(d, big.width, big.height), 0, 0);
    const small = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const s = small.getContext('2d');
    s.imageSmoothingQuality = 'high';
    s.drawImage(big, 0, 0, W, H);
    const blob = await new Promise((r) => small.toBlob(r, 'image/webp', 0.88));
    await send(id, blob);
    out[id] = small;
  }
  return out;
}
