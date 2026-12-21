// Visual choreography only. It runs inside the existing countdown.
// Motion, lateral distance, height, signature color and landing time.
export const entrances = {
  blue:      ['bounce', 1.25, 0.85, 0x39cfff, 0.65],
  orange:    ['roll', 1.75, 0.74, 0xff852c, 0.72],
  pink:      ['twirl', 0.85, 1.12, 0xff71bc, 0.86],
  panda:     ['roll', 1.55, 0.46, 0x74efac, 0.84],
  ninja:     ['dash', 2.05, 0.32, 0x956cff, 0.44],
  robot:     ['drop', 0.15, 2.25, 0x55faff, 0.55],
  pirate:    ['bounce', 1.52, 0.78, 0xffbf37, 0.77],
  fox:       ['dash', 1.74, 0.74, 0xff6f28, 0.58],
  shark:     ['breach', 1.35, 1.54, 0x29bfff, 0.81],
  cowboy:    ['slide', 1.9, 0.23, 0xffb44c, 0.68],
  yeti:      ['drop', 0.32, 1.83, 0x99edff, 0.61],
  wizard:    ['float', 0.42, 1.24, 0xbc74ff, 1.02],
  astronaut: ['float', 1.3, 1.67, 0x91c8ff, 1.15],
  alien:     ['twirl', 0.2, 1.35, 0x8afa4d, 0.95],
  phantom:   ['float', 1.05, 0.92, 0x977cff, 0.93],
  bee:       ['flutter', 1.5, 0.92, 0xffdc32, 0.95],
  penguin:   ['slide', 2.22, 0.1, 0x63e7ff, 0.78],
  dragon:    ['flutter', 1.76, 1.6, 0xff5321, 1.02],
  king:      ['twirl', 0.44, 0.72, 0xffcf41, 0.72],
  knight:    ['drop', 0.2, 1.53, 0x87caff, 0.49],
  samurai:   ['dash', 1.86, 0.16, 0xff4155, 0.55],
  dino:      ['bounce', 1.4, 1.05, 0x76ee66, 0.82],
  zeus:      ['drop', 0, 2.8, 0xffed74, 0.52],
  cupcake:   ['bounce', 0.75, 1.32, 0xff82c8, 0.93],
};

export function entrancePose(id, seconds, side, doubles = false) {
  const [style, distance, height, color, land] = entrances[id] ?? entrances.blue;
  if (seconds >= land + 0.36) return null;
  const u = Math.max(0, Math.min(1, seconds / land));
  const settle = Math.max(0, (seconds - land) / 0.36);
  const ease = u * (2 - u);
  const arc = 4 * u * (1 - u);
  const spring = Math.sin(2 * Math.PI * settle) * (1 - settle) ** 2;
  const x = side * (doubles ? Math.min(distance, 0.9) : distance) * (1 - ease);
  let y = arc * height, lean = side * 0.15 * arc, turn = 0, flip = 0;
  switch (style) {
    case 'roll': flip = side * 2 * Math.PI * u; break;
    case 'twirl': turn = -side * 2 * Math.PI * ease; break;
    case 'breach': lean = side * Math.sin(u * 2 * Math.PI) * 0.72; break;
    case 'drop': y = height * (1 - u * u); lean = 0; break;
    case 'float': y = height * (1 - u * u) * (1 + 0.09 * Math.sin(u * 10)); break;
    case 'dash': lean = side * 0.55 * Math.sin(Math.PI * ease); break;
    case 'slide': lean = -side * 0.65 * arc; break;
    case 'flutter': y = height * (1 - u ** 3) * (0.9 + 0.1 * Math.cos(15 * u)); break;
  }
  const stretch = 1 + (style === 'drop' ? 0.12 * u * (1 - settle) : 0) - spring * 0.28;
  return { x, y, lean, turn, flip, stretch, color, landed: seconds >= land, style };
}
