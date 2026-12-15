import { CONFIG } from '../config/config.js';
import { LEGACY_SKINS } from '../entities/skins.js';

// The match setup the player picked (blob per side + arena), remembered between visits.
// Stored as ids: { p1: 'blue', p2: 'orange', arena: 'day', powerups: true }.
const KEY = 'blobVolleySetup';
const DEFAULT = { p1: 'blue', p2: 'orange', arena: 'day', powerups: true, skin1: 'none', skin2: 'none' };

export function loadSetup() {
  try {
    const s = { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY)) };
    for (const k of ['skin1', 'skin2']) s[k] = LEGACY_SKINS[s[k]] ?? s[k];
    return s;
  } catch {
    return { ...DEFAULT };
  }
}

export function saveSetup(setup) {
  localStorage.setItem(KEY, JSON.stringify(setup));
}

export const blobById = (id) => CONFIG.blobs.find((b) => b.id === id) ?? CONFIG.blobs[0];
export const arenaById = (id) => CONFIG.arenas.find((a) => a.id === id) ?? CONFIG.arenas[0];

// A random blob id other than `id` (the bot's character).
export function randomOther(id) {
  const others = CONFIG.blobs.filter((b) => b.id !== id);
  return others[Math.floor(Math.random() * others.length)].id;
}
