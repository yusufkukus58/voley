// Pictures painted while the game runs (stadium screen, sponsor boards). Painting one and sending it
// to the graphics chip takes a phone most of a frame, so they are made ahead of time, one small
// piece per frame, and the big moment itself only swaps ready pictures.
export function createChores(renderer) {
  const list = new Map(); // what -> pieces still to do
  return {
    // what: names the picture; asked for again before it is done, only the newest counts.
    // done(): called when tex is on the chip.
    add(what, paint, tex, done) {
      list.delete(what);
      list.set(what, [paint, () => { renderer.initTexture(tex); done?.(); }]);
    },
    // ms: how long to go on (0 = one piece).
    run(ms = 0) {
      const end = performance.now() + ms;
      do {
        const [what, pieces] = list.entries().next().value ?? [];
        if (!pieces) return;
        pieces.shift()();
        if (!pieces.length && list.get(what) === pieces) list.delete(what);
      } while (performance.now() < end);
    },
  };
}
