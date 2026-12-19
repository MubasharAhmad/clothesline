// Colour-blind patterns (FEATURES 20) as unit-square masks: true where the
// pattern shows. Each repeats a few times across an item.

import type { PatternName } from '../../src/game/assets/frames.ts';

const repeats = 5;

function frac(value: number): number {
  return value - Math.floor(value);
}

/** Position inside the pattern cell, from -1 to 1 on each axis. */
function cell(x: number, y: number): [number, number] {
  return [frac(x * repeats) * 2 - 1, frac(y * repeats) * 2 - 1];
}

function inStar(cx: number, cy: number, outer: number, inner: number): boolean {
  const angle = Math.atan2(cy, cx) + Math.PI / 2;
  const radius = Math.hypot(cx, cy);
  const sector = (Math.PI * 2) / 5;
  const t = Math.abs(frac(angle / sector) - 0.5) * 2; // 1 at a point, 0 between points
  return radius <= inner + (outer - inner) * t * t;
}

const masks: Record<PatternName, (x: number, y: number) => boolean> = {
  stripes: (x, y) => frac((x + y) * repeats) < 0.33,
  dots: (x, y) => {
    const [cx, cy] = cell(x, y);
    return cx * cx + cy * cy < 0.3;
  },
  stars: (x, y) => {
    const [cx, cy] = cell(x, y);
    return inStar(cx, cy, 0.8, 0.35);
  },
  checks: (x, y) => (Math.floor(x * repeats) + Math.floor(y * repeats)) % 2 === 0,
  waves: (x, y) => frac(y * repeats + 0.15 * Math.sin(x * repeats * Math.PI * 2)) < 0.3,
  zigzag: (x, y) => frac(y * repeats + Math.abs(frac(x * repeats) - 0.5) * 0.8) < 0.3,
  hearts: (x, y) => {
    const [cx, cy] = cell(x, y);
    const hx = cx * 1.3;
    const hy = -cy * 1.3 + 0.25;
    return (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3 < 0;
  },
  triangles: (x, y) => {
    const [cx, cy] = cell(x, y);
    return cy < 0.6 && cy > -0.6 && Math.abs(cx) < (cy + 0.6) * 0.6;
  },
  plain: () => false,
  crosshatch: (x, y) => frac((x + y) * repeats) < 0.16 || frac((x - y) * repeats) < 0.16,
};

/** The pattern mask for one pattern name. */
export function patternMask(pattern: PatternName): (x: number, y: number) => boolean {
  return masks[pattern];
}
