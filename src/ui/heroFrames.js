// Card frames and the stone on their bottom edge, one set per rarity, drawn as small SVG pictures.
// Frames are 120 x 120 and cut in nine (border-image, slice 40), so the corners never stretch.
const INK = '#14233f';
export const svgUrl = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

const grad = (id, ...stops) => `<linearGradient id="${id}" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
// Two outlines p px from the edge: rounded corners, or corners cut off.
const round = (p, r) => {
  const q = 120 - p;
  return `M${p + r} ${p}H${q - r}Q${q} ${p} ${q} ${p + r}V${q - r}Q${q} ${q} ${q - r} ${q}H${p + r}Q${p} ${q} ${p} ${q - r}V${p + r}Q${p} ${p} ${p + r} ${p}z`;
};
const chop = (p, c) => {
  const q = 120 - p;
  return `M${p + c} ${p}H${q - c}L${q} ${p + c}V${q - c}L${q - c} ${q}H${p + c}L${p} ${q - c}V${p + c}z`;
};
const ring = (shape, o, i, ro, ri, fill) => `<path fill-rule="evenodd" fill="${fill}" d="${shape(o, ro)}${shape(i, ri)}"/>`;
const corners = (svg) => [0, 90, 180, 270].map((a) => `<g transform="rotate(${a} 60 60)">${svg}</g>`).join('');
const frame = (defs, body) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><defs>${defs}</defs>${body}</svg>`);
const gem = (defs, body) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40" width="160" height="80"><defs>${defs}</defs>${body}</svg>`);

export const FRAMES = {
  common: frame(grad('a', [0, '#ffffff'], [0.3, '#c9d5e3'], [0.52, '#8698ae'], [0.56, '#b7c5d6'], [1, '#6d7f97']),
    ring(round, 0, 16, 18, 8, INK) + ring(round, 2, 14, 16, 9, 'url(#a)') + ring(round, 5, 7, 13, 12, 'rgba(255,255,255,.75)')),
  // Blue metal with riveted corner plates
  rare: frame(grad('a', [0, '#d3f5ff'], [0.25, '#4ec2f7'], [0.52, '#1769c0'], [0.56, '#3ba4ec'], [1, '#0f4f9c']) + grad('b', [0, '#eafaff'], [1, '#2f93e0']),
    ring(round, 0, 17, 18, 8, INK) + ring(round, 2, 15, 16, 9, 'url(#a)') + ring(round, 5, 7, 13, 12, 'rgba(255,255,255,.65)')
    + corners(`<path fill="${INK}" d="M0 32V16Q0 0 16 0H32L26 18 18 26z"/><path fill="url(#b)" d="M3 28V17Q3 3 17 3H28L23 16 16 23z"/><circle cx="13" cy="13" r="4" fill="#fff"/><circle cx="13" cy="14" r="2.6" fill="#0f4f9c"/>`)),
  // Purple crystal
  epic: frame(grad('a', [0, '#f9dcff'], [0.3, '#c36bff'], [0.52, '#6f22c9'], [0.56, '#a94bf2'], [1, '#4d1398']) + grad('b', [0, '#ffe6ff'], [0.5, '#d07bff'], [1, '#7a27d8']),
    ring(chop, 0, 17, 18, 10, INK) + ring(chop, 2, 15, 17, 10, 'url(#a)') + ring(chop, 5, 7, 15, 14, 'rgba(255,255,255,.6)')
    + corners(`<path fill="${INK}" d="M0 36V14L10 0 14 1 36 0 22 20z"/><path fill="url(#b)" d="M2 31 4 14 11 3 16 4 30 2 19 18z"/><path fill="#fff" opacity=".75" d="M4 14 11 3 14 14z"/><path fill="#5a14a8" opacity=".45" d="M14 14 30 2 19 18z"/>`)),
  // Ornate gold with red stones
  legendary: frame(grad('a', [0, '#fffbe0'], [0.22, '#ffd94f'], [0.5, '#c67708'], [0.55, '#ffc531'], [0.85, '#e08a0c'], [1, '#8a4a04']) + grad('b', [0, '#fff8c9'], [0.5, '#ffc22e'], [1, '#b8660a']),
    ring(round, 0, 19, 18, 8, INK) + ring(round, 2, 17, 16, 9, 'url(#a)') + ring(round, 4, 6, 14, 12, 'rgba(255,255,255,.8)') + ring(round, 11, 13, 10, 9, 'rgba(110,50,0,.55)')
    + corners(`<path fill="${INK}" d="M0 40Q-1 26 5 22 0 10 5 5 10 0 22 5 26 -1 40 0 40 8 28 14 24 26 14 28 8 40z"/><path fill="url(#b)" d="M2 36Q2 27 8 24 2 12 7 7 12 2 24 8 27 2 36 2 34 8 25 12 22 23 12 25 8 34z"/><circle cx="13.5" cy="13.5" r="6.5" fill="#7a1020"/><circle cx="13.5" cy="13.5" r="5" fill="#ff4460"/><circle cx="11.8" cy="11.5" r="1.8" fill="#fff"/>`)),
};

export const GEMS = {
  common: gem(grad('a', [0, '#fff'], [1, '#8fa1b8']), `<path fill="${INK}" d="M40 6 56 20 40 34 24 20z"/><path fill="url(#a)" d="M40 10 51 20 40 30 29 20z"/>`),
  rare: gem(grad('a', [0, '#e6fbff'], [1, '#1c86e0']), `<path fill="${INK}" d="M40 3 60 20 40 37 20 20z"/><path fill="url(#a)" d="M40 7 55 20 40 33 25 20z"/><path fill="#fff" opacity=".7" d="M40 7 47 18H33z"/>`),
  epic: gem(grad('a', [0, '#ffe3ff'], [1, '#8a2be2']), `<path fill="${INK}" d="M40 0 52 14 72 12 58 34 40 40 22 34 8 12 28 14z"/><path fill="url(#a)" d="M40 5 49 18 47 33 40 36 33 33 31 18zM13 15 27 19 29 31 24 30zM67 15 53 19 51 31 56 30z"/><path fill="#fff" opacity=".7" d="M40 5 45 18 40 22 35 18z"/>`),
  legendary: gem(grad('a', [0, '#fff6bf'], [0.5, '#ffc22e'], [1, '#b8660a']), `<path fill="${INK}" d="M40 1 54 10 80 4 70 26 54 32 40 40 26 32 10 26 0 4 26 10z"/><path fill="url(#a)" d="M40 5 53 13 75 8 67 23 52 29 40 36 28 29 13 23 5 8 27 13z"/><path stroke="#8a4a04" stroke-width="1.5" d="M58 16 70 12M58 21 66 19M22 16 10 12M22 21 14 19"/><path fill="#7a1020" d="M40 8 51 19 40 32 29 19z"/><path fill="#ff4460" d="M40 11 48 19 40 29 32 19z"/><path fill="#fff" opacity=".8" d="M40 11 44 18H36z"/>`),
};
