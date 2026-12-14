// "BLUE vs ORANGE" intro before a match: the two sides slide in, VS slams down.
// Resolves when done (about 2.4 s) or right away on a click / key press.
// left/right: CONFIG.blobs entries. Styles live in index.html.
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

export function playVs({ left, right, leftTag, rightTag, subtitle, portraits, sound }) {
  const el = document.createElement('div');
  el.id = 'vs';
  const side = (b, cls, tag) => `
    <div class="vs-side ${cls}" style="--c:${hex(b.color)}">
      <img src="${portraits[b.id] ?? ''}" alt="">
      <div class="vs-name"><small>${tag}</small>${b.name}</div>
    </div>`;
  el.innerHTML = `${side(left, 'left', leftTag)}${side(right, 'right', rightTag)}
    <div class="vs-text">VS</div><div class="vs-sub">${subtitle}</div>`;
  document.body.appendChild(el);
  sound('whoosh');
  const slam = setTimeout(() => sound('vs'), 450);

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(slam);
      clearTimeout(auto);
      removeEventListener('keydown', finish);
      el.classList.add('out');
      setTimeout(() => el.remove(), 300);
      resolve();
    };
    const auto = setTimeout(finish, 2400);
    // Ignore the very click/key that started the match.
    setTimeout(() => {
      el.addEventListener('pointerdown', finish);
      addEventListener('keydown', finish);
    }, 400);
  });
}
