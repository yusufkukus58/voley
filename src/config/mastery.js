// Hero mastery: play with a hero and it grows from level 1 to 10. It never makes a hero
// stronger (that is what upgrades are for); it pays prizes and opens things to show off.

export const MASTERY = {
  played: 10,        // points for a finished match
  perPoint: 2,       // ... for every point scored in it
  pointCap: 20,      // ... but not more than this
  win: 15,
  mul: { easy: 1, medium: 1.2, hard: 1.5, '2v2': 1.2, online: 0.6 },
  tower: 0.7,        // Tower floors are short
  // All points needed for level 1, 2, 3 ... 10. A won match gives about 35.
  steps: [0, 50, 140, 270, 450, 680, 980, 1350, 1800, 2400],
};
export const MASTERY_MAX = MASTERY.steps.length;

// What a level gives: { coins, cards (of that hero), chest } and / or open: a look.
export const MASTERY_REWARDS = {
  2: { coins: 75 },
  3: { open: 'dance' },
  4: { cards: 5 },
  5: { chest: 'bronze' },
  6: { coins: 200 },
  7: { open: 'trail' },
  8: { chest: 'gold' },
  9: { coins: 400 },
  10: { open: 'crown', chest: 'mega' },
};
export const LOOK_AT = Object.fromEntries(
  Object.entries(MASTERY_REWARDS).filter(([, r]) => r.open).map(([lv, r]) => [r.open, +lv]),
);

// [from level, [Turkish, English], color of the medal]
const RANKS = [
  [1, ['ACEMİ', 'ROOKIE'], '#c98a56'],
  [3, ['YETENEKLİ', 'SKILLED'], '#a9bccf'],
  [5, ['USTA', 'MASTER'], '#ffc933'],
  [8, ['BÜYÜK USTA', 'GRANDMASTER'], '#c084fc'],
  [10, ['EFSANE', 'LEGEND'], '#ff5d73'],
];

export function rankOf(level) {
  const [, name, color] = RANKS.findLast(([from]) => level >= from);
  return { name, color };
}

// points → { level, have, need (both inside this level; need 0 at the top), share 0..1 }
export function masteryAt(points) {
  const level = MASTERY.steps.findLastIndex((s) => points >= s) + 1;
  if (level >= MASTERY_MAX) return { level, have: 0, need: 0, share: 1 };
  const from = MASTERY.steps[level - 1];
  const need = MASTERY.steps[level] - from;
  return { level, have: points - from, need, share: (points - from) / need };
}
