// Victory dances. Heroes have no arms to wave, so a dance is made of jumps, leans, turns and
// squashes of the whole body, always on the beat.
// Every dance: (beat) => { x, y, lean, flip, twist, sy }; missing values mean "nothing".
// beat counts up by 1 per beat; a fraction of 0 is the moment the feet touch the ground.

export const BPM = 118;

const { sin, cos, abs, PI, floor, min, max } = Math;
const ease = (k) => k * k * (3 - 2 * k);
const hop = (f) => 4 * f * (1 - f);                          // a jump over one beat, 0..1
const land = (f) => max(0, 1 - f * 5) + max(0, (f - 0.86) * 5); // squash around touching down

const DANCES = {
  // Left, right, left, right.
  bounce: (b) => {
    const f = b % 1;
    const s = floor(b) % 2 ? 1 : -1;
    return { x: s * 0.16 * cos(f * PI) * -1, y: 0.42 * hop(f), lean: s * 0.2 * sin(f * PI), sy: 1 - 0.16 * land(f) };
  },
  // Hips left and right, with a full turn every fourth beat.
  twirl: (b) => {
    const f = b % 1;
    if (floor(b) % 4 === 3) return { y: 0.75 * hop(f), twist: ease(f) * PI * 2, sy: 1 - 0.18 * land(f) + 0.06 * hop(f) };
    return { twist: 0.6 * sin(b * PI), lean: 0.14 * sin(b * PI), y: 0.1 * abs(sin(b * PI)), sy: 1 - 0.08 * land(f) };
  },
  // Two small hops, then a somersault.
  flip: (b) => {
    const p = b % 4;
    if (p < 2) return { y: 0.25 * hop(p % 1), lean: 0.12 * sin(p * PI), sy: 1 - 0.12 * land(p % 1) };
    if (p < 2.4) return { sy: 1 - 0.24 * ((p - 2) / 0.4) };
    const f = min(1, (p - 2.4) / 1.3);
    return { y: 1.5 * hop(f), flip: ease(f) * PI * 2, sy: 1 + 0.1 * hop(f) - (f === 1 ? 0.14 : 0) };
  },
  // Stiff steps that stop dead.
  robot: (b) => {
    const step = floor(b * 2) % 8;
    const k = ease(min(1, (b * 2 % 1) * 3.2));
    const T = [0, 0.55, 0.55, 0, 0, -0.55, -0.55, 0];
    const A = [0, 0, 0.2, 0.2, 0, 0, -0.2, -0.2];
    const S = [1, 0.93, 1, 0.93, 1.04, 0.93, 1, 0.93];
    const mix = (list) => list[(step + 7) % 8] + (list[step] - list[(step + 7) % 8]) * k;
    return { twist: mix(T), lean: mix(A), sy: mix(S) };
  },
  // Hips draw a circle.
  hula: (b) => ({
    x: 0.2 * sin(b * PI), lean: -0.26 * sin(b * PI), twist: 0.3 * cos(b * PI), y: 0.04, sy: 1 + 0.07 * cos(b * PI * 2),
  }),
  // One big jump and a slam that shakes the ground.
  stomp: (b) => {
    const p = b % 2;
    const f = min(1, p / 1.1);
    const after = max(0, p - 1.1);
    return f < 1 ? { y: 1.05 * hop(f), sy: 1 + 0.12 * sin(f * PI), lean: 0.1 * sin(f * PI * 2) }
      : { sy: 1 - 0.3 * Math.exp(-after * 5) * cos(after * 14), lean: 0 };
  },
  // Hovers and slowly rolls over, as if there were no gravity.
  float: (b) => {
    const p = b % 12;
    const roll = p > 8 ? ease((p - 8) / 4) * PI * 2 : 0;
    return { x: 0.18 * sin(b * 0.7), y: 0.62 + 0.2 * sin(b * 0.9), lean: 0.14 * sin(b * 0.6), twist: 0.4 * sin(b * 0.45), flip: -roll, sy: 1 + 0.04 * sin(b * 1.8) };
  },
  // Slow, proud bows to both sides.
  bow: (b) => {
    const p = b % 8;
    const down = p < 3 ? sin((p / 3) * PI) : p > 4 && p < 7 ? sin(((p - 4) / 3) * PI) : 0;
    const s = p < 4 ? 1 : -1;
    return { twist: s * 0.45 * down, lean: -s * 0.34 * down, sy: 1 - 0.1 * down + 0.025 * sin(b * PI * 2), y: p % 4 > 3 ? 0.35 * hop(p % 1) : 0 };
  },
};

const HERO = {
  blue: 'bounce', orange: 'flip', pink: 'twirl', panda: 'hula', ninja: 'flip', robot: 'robot', pirate: 'hula',
  shark: 'twirl', cowboy: 'bounce', yeti: 'stomp', wizard: 'twirl', astronaut: 'float', alien: 'hula', phantom: 'float',
  dragon: 'stomp', king: 'bow', knight: 'bow', samurai: 'bow', dino: 'stomp', zeus: 'stomp',
  bee: 'twirl', penguin: 'hula', cupcake: 'hula', fox: 'flip',
};

export const DANCE_NAMES = Object.keys(DANCES);
export const danceOf = (heroId) => HERO[heroId] ?? 'bounce';

export function dancePose(name, t) {
  const p = (DANCES[name] ?? DANCES.bounce)(max(0, t) * (BPM / 60));
  return { x: 0, y: 0, lean: 0, flip: 0, twist: 0, sy: 1, ...p };
}
