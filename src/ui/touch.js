// Touch controls (phones/tablets only). They press the same key codes as
// player 1's keyboard, so the game code does not know the difference.
//   Left half of the screen: put a thumb down anywhere and slide left/right to move.
//   Right: one big button that jumps on the ground and smashes in the air.
const DEAD = 12;   // px of slide before a move registers
const MAX = 45;    // px the stick knob can travel; sliding further drags the stick along

export function createTouchControls(input) {
  if (!window.matchMedia('(pointer: coarse)').matches) return null;

  // Movement zone with a floating stick.
  const zone = el('div', 'touch-pad touch-zone', document.body);
  const base = el('div', 'stick', zone);
  const knob = el('div', 'knob', base);
  let id = null;
  let x0 = 0;

  const setMove = (dx) => {
    knob.style.transform = `translateX(${dx}px)`;
    (dx < -DEAD ? input.press : input.release).call(input, 'KeyA');
    (dx > DEAD ? input.press : input.release).call(input, 'KeyD');
  };
  zone.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    id = e.pointerId;
    x0 = e.clientX;
    base.classList.add('on');
    base.style.left = `${e.clientX}px`;
    base.style.top = `${e.clientY}px`;
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - x0;
    if (Math.abs(dx) > MAX) {
      // Drag the stick so reversing direction is instant.
      x0 = e.clientX - Math.sign(dx) * MAX;
      dx = Math.sign(dx) * MAX;
      base.style.left = `${x0}px`;
    }
    setMove(dx);
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    setMove(0);
    base.classList.remove('on');
    base.style.left = base.style.top = '';
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);

  // Action button, compact DIG button, plus a SUPER button that appears when the bar is full.
  const pad = el('div', 'touch-pad right', document.body);
  const sup = el('button', 'touch-btn super hidden', pad);
  sup.textContent = 'SUPER';
  sup.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    input.press('TouchSuper');
  });
  const supUp = () => input.release('TouchSuper');
  sup.addEventListener('pointerup', supUp);
  sup.addEventListener('pointercancel', supUp);

  const digBtn = el('button', 'touch-btn dig', pad);
  digBtn.textContent = 'DIG';
  digBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    input.press('TouchDig');
    digBtn.classList.add('on');
  });
  const digUp = () => { input.release('TouchDig'); digBtn.classList.remove('on'); };
  digBtn.addEventListener('pointerup', digUp);
  digBtn.addEventListener('pointercancel', digUp);

  const btn = el('button', 'touch-btn action', pad);
  btn.textContent = 'JUMP';
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    input.press('TouchAction');
    btn.classList.add('on');
  });
  const up = () => { input.release('TouchAction'); btn.classList.remove('on'); };
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);

  return {
    setSuper(ready) {
      sup.classList.toggle('hidden', !ready);
    },
    // Show what the button will do right now.
    setAir(air) {
      const label = air ? 'SMASH' : 'JUMP';
      if (btn.textContent !== label) {
        btn.textContent = label;
        btn.classList.toggle('smash', air);
      }
    },
    reset() {
      id = null;
      setMove(0);
      base.classList.remove('on');
      base.style.left = base.style.top = '';
      btn.classList.remove('on');
      digBtn.classList.remove('on');
      input.release('KeyA');
      input.release('KeyD');
      input.release('TouchAction');
      input.release('TouchDig');
      input.release('TouchSuper');
    },
  };
}

function el(tag, className, parent) {
  const e = document.createElement(tag);
  e.className = className;
  parent.appendChild(e);
  return e;
}
