import { CONFIG } from '../config/config.js';

// The match setup the player picked (blob per side + arena), remembered between visits.
// Stored as ids: { p1: 'blue', p2: 'orange', arena: 'day', powerups: true }.
const KEY = 'blobVolleySetup';
const DEFAULT = { p1: 'blue', p2: 'orange', arena: 'day', powerups: true, rule: 'time', aura1: 'none', aura2: 'none', ball: 'none' };

export function loadSetup() {
  try {
    const setup = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY)) };
    setup.arena = arenaById(setup.arena).id;
    return setup;
  } catch {
    return { ...DEFAULT };
  }
}

export function saveSetup(setup) {
  try {
    localStorage.setItem(KEY, JSON.stringify(setup));
  } catch { /* storage blocked or full */ }
}

export const blobById = (id) => CONFIG.blobs.find((b) => b.id === id) ?? CONFIG.blobs[0];
export const arenaById = (id) => CONFIG.arenas.find((a) => a.id === id) ?? CONFIG.arenas[0];

// A random blob id other than `id` (the bot's character).
export function randomOther(id) {
  const others = CONFIG.blobs.filter((b) => b.id !== id);
  return others[Math.floor(Math.random() * others.length)].id;
}
