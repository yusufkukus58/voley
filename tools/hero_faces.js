// The small pictures of the heroes and balls on cards and tiles: src/assets/art/faces/<hero id | ball model>.webp.
// They are ready files, because drawing them all at the start froze phones for seconds.
// After a new hero or a changed model: in the dev page `await import('/tools/hero_faces.js')`, then
// `faces(send)` with a function (name, blob) that stores the file.
import { renderPortraits } from '/src/ui/portraits.js';
import { BALL_SKINS } from '/src/entities/ballSkins.js';

export async function faces(send) {
  const { blobModels, models } = window.game;
  const pics = renderPortraits({ ...blobModels, ...Object.fromEntries(BALL_SKINS.map((b) => [b.model, models[b.model]])) });
  const sizes = {};
  for (const [id, src] of Object.entries(pics)) {
    if (!src) continue;
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = img.width;
    c.getContext('2d').drawImage(img, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.9));
    sizes[id] = Math.round(blob.size / 1024);
    await send(id, blob);
  }
  return sizes;
}
