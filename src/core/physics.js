// Minimal 2D collision helpers on the X/Y plane (no physics library).
// A "hit" is { nx, ny, depth }: push-out normal and penetration depth.

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function circleVsPoint(cx, cy, r, qx, qy) {
  const dx = cx - qx;
  const dy = cy - qy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  const d = Math.sqrt(d2);
  if (d < 1e-6) return { nx: 0, ny: 1, depth: r };
  return { nx: dx / d, ny: dy / d, depth: r - d };
}

// Circle vs vertical capsule (segment x=px, yBottom..yTop, radius pr).
export function circleVsCapsule(cx, cy, cr, px, yBottom, yTop, pr) {
  return circleVsPoint(cx, cy, cr + pr, px, clamp(cy, yBottom, yTop));
}

// Circle vs axis-aligned rectangle.
export function circleVsRect(cx, cy, cr, minX, minY, maxX, maxY) {
  return circleVsPoint(cx, cy, cr, clamp(cx, minX, maxX), clamp(cy, minY, maxY));
}

// Resolve a hit: push the body out, reflect velocity relative to a
// (possibly moving) surface. Returns true if velocity was changed.
export function bounce(body, hit, restitution, surfVx = 0, surfVy = 0) {
  body.x += hit.nx * hit.depth;
  body.y += hit.ny * hit.depth;
  const vn = (body.vx - surfVx) * hit.nx + (body.vy - surfVy) * hit.ny;
  if (vn >= 0) return false; // already separating
  body.vx -= (1 + restitution) * vn * hit.nx;
  body.vy -= (1 + restitution) * vn * hit.ny;
  return true;
}

// Lowest launch angle (radians) for a projectile at speed v to pass through
// a point dx ahead (dx > 0) and dy up, under downward gravity g. null if out of reach.
export function launchAngle(v, dx, dy, g) {
  const v2 = v * v;
  const disc = v2 * v2 - g * (g * dx * dx + 2 * dy * v2);
  if (disc < 0) return null;
  return Math.atan((v2 - Math.sqrt(disc)) / (g * dx));
}

// Launch velocity whose parabola (gravity g) passes through two points
// (d1, h1) and (d2, h2), relative to the start, with 0 < d1 < d2.
// Returns { vx, vy } (vx > 0) or null if no downward-curving arc fits.
export function arcThrough(d1, h1, d2, h2, g) {
  const b = (h2 / d2 - h1 / d1) / (d2 - d1); // y = a*x + b*x^2
  if (b >= 0) return null;
  const a = h1 / d1 - b * d1;
  const vx = Math.sqrt(-g / (2 * b));
  return { vx, vy: a * vx };
}
