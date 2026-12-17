import { L } from '../core/i18n.js';

// Touch controls (phones/tablets only). They press the same key codes as
// player 1's keyboard, so the game code does not know the difference.
//   Left half of the screen: put a thumb down anywhere and slide left/right to move.
//   Right half: tap anywhere. One action that digs, jumps or smashes by context
//   (the big button shows which). A small TIP button appears while in the air.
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
  const actZone = el('div', 'touch-pad act-zone', document.body);
  const pad = el('div', 'touch-pad right', document.body);
  const sup = el('button', 'touch-btn super hidden', pad);
  sup.textContent = L('SÜPER', 'SUPER');
  sup.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    input.press('TouchSuper');
  });
  const supUp = () => input.release('TouchSuper');
  sup.addEventListener('pointerup', supUp);
  sup.addEventListener('pointercancel', supUp);

  const digBtn = el('button', 'touch-btn dig', pad);
  digBtn.textContent = L('PLASE', 'TIP');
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
  btn.textContent = L('ZIPLA', 'JUMP');
  const up = () => { input.release('TouchAction'); btn.classList.remove('on'); };
  for (const target of [actZone, btn]) {
    target.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      input.release('TouchAction'); // a second finger counts as a new press
      input.press('TouchAction');
      btn.classList.add('on');
    });
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  }

  let shown = 'jump';
  return {
    // ready: 'super' (full bar), 'mini' (half bar) or null.
    setSuper(ready) {
      sup.classList.toggle('hidden', !ready);
      sup.classList.toggle('mini', ready === 'mini');
      const label = ready === 'mini' ? L('MİNİ', 'MINI') : L('SÜPER', 'SUPER');
      if (ready && sup.textContent !== label) sup.textContent = label;
    },
    // move: what the big button does right now ('jump' | 'dig' | 'smash').
    setMove(move, air) {
      if (move !== shown) {
        shown = move;
        btn.textContent = { jump: L('ZIPLA', 'JUMP'), dig: L('MANŞET', 'DIG'), smash: L('SMAÇ', 'SMASH') }[move];
        btn.classList.toggle('smash', move === 'smash');
        btn.classList.toggle('bump', move === 'dig');
      }
      digBtn.classList.toggle('off', !air);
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
