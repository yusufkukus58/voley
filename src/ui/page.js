import './social.css';
import { LEAGUES } from '../core/profile.js';
import { art } from './art.js';

// What the whole-screen pages (social, settings) share.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const leagueBadge = (cups) => art(`league/${LEAGUES.findLast((l) => cups >= l.min)?.id ?? 'lg_bronze'}`) ?? '';

export const shake = (el) => { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); };

// A short message at the bottom of the page: say(text), say.end() when the page closes.
export function toast(wrap) {
  const el = document.createElement('div');
  el.className = 'so-say';
  el.hidden = true;
  wrap.appendChild(el);
  let timer = 0;
  const say = (text) => {
    el.textContent = text;
    el.hidden = !text;
    clearTimeout(timer);
    timer = setTimeout(() => { el.hidden = true; }, 2800);
  };
  say.end = () => clearTimeout(timer);
  return say;
}
