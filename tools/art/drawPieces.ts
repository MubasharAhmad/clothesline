// Placeholder frames for the Phase 7 special pieces (FEATURES 5.2): a sleeping cat, a clothes
// hanger, a mystery hamper, a frost flake and a wind swirl. Greyscale with dark outlines, like
// the other parts, so the game can tint them.

import {
  ellipse,
  minus,
  nearEdge,
  polygon,
  roundRect,
  type Sampler,
  segment,
  union,
} from './raster.ts';

type Rgb = readonly [number, number, number];

const outline: Rgb = [43, 45, 66];
const white: Rgb = [255, 255, 255];
const outlineWidth = 0.035;

function shaded(y: number): Rgb {
  const v = Math.round(255 * (1 - 0.12 * y));
  return [v, v, v];
}

/** A cat curled up asleep: round body, head on the left with ears, tail wrapped round the front. */
const catBody = union(ellipse(0.56, 0.62, 0.36, 0.26), ellipse(0.26, 0.5, 0.18, 0.16));
const catEars = union(
  polygon([
    [0.1, 0.42],
    [0.12, 0.24],
    [0.24, 0.36],
  ]),
  polygon([
    [0.26, 0.35],
    [0.36, 0.22],
    [0.4, 0.42],
  ]),
);
const catTail = minus(ellipse(0.5, 0.78, 0.36, 0.14), ellipse(0.5, 0.74, 0.3, 0.1));
export const catIcon: Sampler = (x, y) => {
  const body = union(catBody, catEars, catTail);
  if (!body(x, y)) return undefined;
  // Closed eyes: two short strokes.
  const eyes = union(segment(0.16, 0.5, 0.22, 0.52, 0.018), segment(0.28, 0.52, 0.34, 0.5, 0.018));
  if (eyes(x, y) || nearEdge(body, x, y, outlineWidth)) return outline;
  if (catTail(x, y) && nearEdge(catTail, x, y, outlineWidth * 0.8)) return outline;
  return shaded(y);
};

/** A clothes hanger: a hook over a wide triangle. */
const hangerShape = union(
  segment(0.5, 0.36, 0.06, 0.78, 0.05),
  segment(0.5, 0.36, 0.94, 0.78, 0.05),
  segment(0.06, 0.78, 0.94, 0.78, 0.05),
  segment(0.5, 0.36, 0.5, 0.24, 0.045),
  minus(ellipse(0.58, 0.18, 0.09, 0.09), ellipse(0.58, 0.18, 0.05, 0.05)),
);
export const hangerIcon: Sampler = (x, y) => {
  if (!hangerShape(x, y)) return undefined;
  return nearEdge(hangerShape, x, y, outlineWidth * 0.6) ? outline : white;
};

/** A wicker hamper with a lid and a question mark on the front. */
const hamperBox = polygon([
  [0.12, 0.34],
  [0.88, 0.34],
  [0.8, 0.94],
  [0.2, 0.94],
]);
const hamperLid = roundRect(0.06, 0.2, 0.88, 0.16, 0.06);
const hamperShape = union(hamperBox, hamperLid, roundRect(0.42, 0.1, 0.16, 0.12, 0.05));
const question = union(
  minus(ellipse(0.5, 0.52, 0.11, 0.1), ellipse(0.5, 0.52, 0.055, 0.05)),
  segment(0.5, 0.6, 0.5, 0.7, 0.04),
  ellipse(0.5, 0.79, 0.035, 0.035),
);
export const hamperIcon: Sampler = (x, y) => {
  if (!hamperShape(x, y)) return undefined;
  if (nearEdge(hamperShape, x, y, outlineWidth)) return outline;
  if (hamperLid(x, y) && nearEdge(hamperLid, x, y, outlineWidth * 0.7)) return outline;
  if (question(x, y) && !(x > 0.38 && x < 0.5 && y > 0.5 && y < 0.6)) return outline;
  // Weave: faint diagonal bands.
  return Math.floor((x + y) * 10) % 2 === 0 ? shaded(y) : [215, 215, 215];
};

/** A six-armed frost flake. */
function flakeShape(): (x: number, y: number) => boolean {
  const arms = [0, 1, 2].map((i) => {
    const a = (i * Math.PI) / 3;
    const dx = Math.cos(a) * 0.42;
    const dy = Math.sin(a) * 0.42;
    return segment(0.5 - dx, 0.5 - dy, 0.5 + dx, 0.5 + dy, 0.07);
  });
  const twigs = [0, 1, 2, 3, 4, 5].flatMap((i) => {
    const a = (i * Math.PI) / 3;
    const bx = 0.5 + Math.cos(a) * 0.28;
    const by = 0.5 + Math.sin(a) * 0.28;
    return [-1, 1].map((side) => {
      const b = a + (side * Math.PI) / 4;
      return segment(bx, by, bx + Math.cos(b) * 0.12, by + Math.sin(b) * 0.12, 0.05);
    });
  });
  return union(...arms, ...twigs);
}
const flake = flakeShape();
export const flakeIcon: Sampler = (x, y) => {
  if (!flake(x, y)) return undefined;
  return nearEdge(flake, x, y, outlineWidth * 0.8) ? outline : white;
};

/** Three gusts of wind, each a line ending in a curl. */
const windShape = union(
  segment(0.08, 0.3, 0.62, 0.3, 0.06),
  minus(ellipse(0.66, 0.22, 0.1, 0.1), ellipse(0.66, 0.22, 0.045, 0.045)),
  segment(0.04, 0.52, 0.82, 0.52, 0.06),
  minus(ellipse(0.84, 0.42, 0.11, 0.11), ellipse(0.84, 0.42, 0.05, 0.05)),
  segment(0.14, 0.74, 0.58, 0.74, 0.06),
);
export const windIcon: Sampler = (x, y) => {
  if (!windShape(x, y)) return undefined;
  return nearEdge(windShape, x, y, outlineWidth * 0.8) ? outline : white;
};
