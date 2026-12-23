import { L } from '../core/i18n.js';

// Touch controls (phones/tablets only). They press the same key codes as
// player 1's keyboard, so the game code does not know the difference.
//   Left half of the screen: two big arrows. A thumb anywhere on that half counts for the arrow on
//   its side, and it can slide from one to the other without being lifted.
//   Right half: tap anywhere. One action that digs, jumps or smashes by context
//   (the big button shows which). A small TIP button appears while in the air.
// Outside the arrows the thumb can start anywhere and reverse with a short slide.
export function slideDirection(state, x) {
  const delta = x - state.anchor;
  if (Math.abs(delta) >= 12) {
    state.dir = Math.sign(delta);
    state.anchor = x;
  } else if (delta * state.dir > 0) state.anchor = x;
  return state.dir;
}

export function createTouchControls(input) {
  if (!window.matchMedia('(pointer: coarse)').matches) return null;

  // Movement: the newest finger on the zone decides, lifting it gives way to the one before.
  const zone = el('div', 'touch-pad touch-zone', document.body);
  const arrows = [-1, 1].map((dir) => {
    const b = el('div', `move-btn ${dir < 0 ? 'left' : 'right'}`, zone);
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M16.5 4.2v15.6a1.3 1.3 0 0 1-2 1.1L4 13.1a1.3 1.3 0 0 1 0-2.2l10.5-7.8a1.3 1.3 0 0 1 2 1.1z"/></svg>';
    return b;
  });
  const fingers = new Map();
  const setMove = () => {
    const dir = [...fingers.values()].at(-1)?.dir ?? 0;
    input[dir < 0 ? 'press' : 'release']('KeyA');
    input[dir > 0 ? 'press' : 'release']('KeyD');
    arrows[0].classList.toggle('on', dir < 0);
    arrows[1].classList.toggle('on', dir > 0);
  };
  zone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    fingers.delete(e.pointerId);
    const x = e.clientX;
    const edge = arrows[1].offsetLeft + arrows[1].offsetWidth;
    const middle = (arrows[0].offsetLeft + edge) / 2;
    const dir = x > edge + 18 ? 0 : x < middle ? -1 : 1;
    fingers.set(e.pointerId, { dir, anchor: x });
    setMove();
  });
  zone.addEventListener('pointermove', (e) => {
    const state = fingers.get(e.pointerId);
    if (!state) return;
    const was = state.dir;
    if (slideDirection(state, e.clientX) !== was) setMove();
  });
  const end = (e) => { if (fingers.delete(e.pointerId)) setMove(); };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
  zone.addEventListener('lostpointercapture', end);

  // Action button, compact DIG button, plus a SUPER button that appears when the bar is full.
  const actZone = el('div', 'touch-pad act-zone', document.body);
  const pad = el('div', 'touch-pad right', document.body);
  const sup = el('button', 'touch-btn super hidden', pad);
  sup.textContent = L('SÜPER', 'SUPER');
  sup.dataset.tap = L('BAS!', 'TAP!');
  sup.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    input.press('TouchSuper');
  });
  const supUp = () => input.release('TouchSuper');
  sup.addEventListener('pointerup', supUp);
  sup.addEventListener('pointercancel', supUp);
  sup.addEventListener('lostpointercapture', supUp);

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
  digBtn.addEventListener('lostpointercapture', digUp);

  const btn = el('button', 'touch-btn action', pad);
  btn.textContent = L('ZIPLA', 'JUMP');
  const actionFingers = new Set();
  const up = (e) => {
    if (!actionFingers.delete(e.pointerId) || actionFingers.size) return;
    input.release('TouchAction');
    btn.classList.remove('on');
  };
  for (const target of [actZone, btn]) {
    target.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      actionFingers.add(e.pointerId);
      input.release('TouchAction'); // a second finger counts as a new press
      input.press('TouchAction');
      btn.classList.add('on');
    });
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
    target.addEventListener('lostpointercapture', up);
  }

  let shown = 'jump';
  let readyAt = 0; // since when the full bar has been waiting
  return {
    // ready: 'super' (full bar), 'mini' (half bar) or null.
    setSuper(ready) {
      sup.classList.toggle('hidden', !ready);
      sup.classList.toggle('mini', ready === 'mini');
      // New players do not notice a full bar: rings go out from the button, and after a while it asks to be tapped.
      if (ready !== 'super') readyAt = 0;
      else readyAt ||= performance.now();
      sup.classList.toggle('full', ready === 'super');
      sup.classList.toggle('waits', !!readyAt && performance.now() - readyAt > 2500);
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
      fingers.clear();
      actionFingers.clear();
      setMove();
      btn.classList.remove('on');
      digBtn.classList.remove('on');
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
