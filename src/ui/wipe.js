import { calm as calmer } from '../core/calm.js';
import { ballPicture } from './portraits.js';
import './wipe.css';

// Change of screens: three slanted curtains in the arena's colors sweep over with the player's own
// ball, the screen behind changes, the curtains leave. People who asked for less motion get a fade.
const COVER = 400;
const LEAVE = 520;
const look = { a: '#ffcc2e', b: '#2d86cf', ball: null, models: {} };
let running = false;

// What it looks like from now on: { a, b, ball (skin), models }
export function setWipe(next) { Object.assign(look, next); }

export function wipe(change, sound) {
  if (running) return;
  running = true;
  const calm = calmer.matches;
  const pic = look.ball ? ballPicture(look.ball, look.models) : null;
  const el = document.createElement('div');
  el.className = `wipe ${calm ? 'calm' : ''}`;
  el.style.cssText = `--a:${look.a};--b:${look.b}`;
  el.innerHTML = `<i></i><i></i><i></i>${pic ? `<img src="${pic}" alt="">` : ''}`;
  document.body.appendChild(el);
  sound?.('curtain');
  setTimeout(() => {
    // Whatever goes wrong behind the curtain, it always opens again.
    try { change(); } finally {
      // The first pictures of a new screen are the slow ones: they are made while the curtain still covers all.
      let gone = false;
      const leave = () => {
        if (gone) return;
        gone = true;
        el.classList.add('out');
        setTimeout(() => { el.remove(); running = false; }, LEAVE);
      };
      let left = 3;
      const wait = () => { if (left--) requestAnimationFrame(wait); else leave(); };
      wait();
      setTimeout(leave, 700); // no pictures are made while the app is in the back
    }
  }, calm ? 220 : COVER);
}
