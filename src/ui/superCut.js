import { art, ico } from './art.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const ready = new Map(); // picture address → decoded picture, kept so a phone does not decode it mid-match
let el = null;

// The match's heroes: their pictures get decoded now, not when the super goes off.
export function readyCuts(blobs, portraits = {}) {
  for (const b of blobs) {
    const src = art(`super/${b.id}`) ?? portraits[b.id];
    if (!src || ready.has(src)) continue;
    const img = new Image();
    img.src = src;
    ready.set(src, img);
    img.decode().catch(() => {});
  }
}

// Full-screen flash of the hero when a super goes off. Shows the drawn pose
// (src/assets/art/super/<hero>.png) or, until there is one, the hero's portrait.
// One element, used again each time: building it anew costs a phone a frame.
export function superCut({ blob, icon, name, portrait, right = false }) {
  if (!el) {
    el = document.createElement('div');
    el.id = 'cut';
    el.innerHTML = '<div class="cut-band"></div><img alt=""><b></b>';
  }
  clearTimeout(el.hideAt);
  const pose = art(`super/${blob.id}`);
  const src = pose ?? portrait ?? '';
  el.className = `${right ? 'right' : ''} ${pose ? 'pose' : ''}`;
  el.style.setProperty('--c', hex(blob.color));
  const img = el.querySelector('img');
  if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  el.querySelector('b').innerHTML = `${ico(icon)} ${name}`;
  el.remove(); // and back in: the animations start again
  document.body.appendChild(el);
  el.hideAt = setTimeout(() => el.remove(), 900);
}
