// Placeholder clothing shapes in a unit square (PLAN step 3.1). Each kind has an
// outline shape and optional detail strokes (seams, cuffs), drawn dark.

import type { ItemKind } from '../../src/core/types.ts';
import { ellipse, intersect, polygon, roundRect, segment, type Shape, union } from './raster.ts';

export interface ClothingShape {
  body: Shape;
  details: Shape[];
}

const seam = 0.025;

const shapes: Record<ItemKind, ClothingShape> = {
  tshirt: {
    body: polygon([
      [0.32, 0.14],
      [0.42, 0.12],
      [0.5, 0.18],
      [0.58, 0.12],
      [0.68, 0.14],
      [0.92, 0.3],
      [0.82, 0.44],
      [0.74, 0.38],
      [0.74, 0.9],
      [0.26, 0.9],
      [0.26, 0.38],
      [0.18, 0.44],
      [0.08, 0.3],
    ]),
    details: [],
  },
  shirt: {
    body: polygon([
      [0.3, 0.12],
      [0.42, 0.1],
      [0.5, 0.2],
      [0.58, 0.1],
      [0.7, 0.12],
      [0.9, 0.74],
      [0.8, 0.78],
      [0.72, 0.4],
      [0.72, 0.92],
      [0.28, 0.92],
      [0.28, 0.4],
      [0.2, 0.78],
      [0.1, 0.74],
    ]),
    details: [
      segment(0.5, 0.22, 0.5, 0.9, seam),
      segment(0.42, 0.11, 0.5, 0.2, seam),
      segment(0.58, 0.11, 0.5, 0.2, seam),
    ],
  },
  trousers: {
    body: polygon([
      [0.28, 0.08],
      [0.72, 0.08],
      [0.78, 0.92],
      [0.56, 0.92],
      [0.5, 0.4],
      [0.44, 0.92],
      [0.22, 0.92],
    ]),
    details: [segment(0.28, 0.17, 0.72, 0.17, seam)],
  },
  shorts: {
    body: polygon([
      [0.24, 0.2],
      [0.76, 0.2],
      [0.84, 0.78],
      [0.56, 0.8],
      [0.5, 0.5],
      [0.44, 0.8],
      [0.16, 0.78],
    ]),
    details: [segment(0.24, 0.29, 0.76, 0.29, seam)],
  },
  skirt: {
    body: polygon([
      [0.36, 0.15],
      [0.64, 0.15],
      [0.88, 0.85],
      [0.12, 0.85],
    ]),
    details: [segment(0.35, 0.24, 0.65, 0.24, seam)],
  },
  dress: {
    body: polygon([
      [0.38, 0.08],
      [0.46, 0.08],
      [0.5, 0.14],
      [0.54, 0.08],
      [0.62, 0.08],
      [0.62, 0.3],
      [0.58, 0.4],
      [0.86, 0.92],
      [0.14, 0.92],
      [0.42, 0.4],
      [0.38, 0.3],
    ]),
    details: [segment(0.42, 0.4, 0.58, 0.4, seam)],
  },
  sock: {
    body: polygon([
      [0.34, 0.08],
      [0.58, 0.08],
      [0.58, 0.6],
      [0.78, 0.66],
      [0.88, 0.75],
      [0.85, 0.87],
      [0.74, 0.91],
      [0.44, 0.91],
      [0.36, 0.83],
      [0.34, 0.7],
    ]),
    details: [segment(0.34, 0.2, 0.58, 0.2, seam)],
  },
  scarf: {
    body: union(roundRect(0.08, 0.28, 0.84, 0.2, 0.06), roundRect(0.56, 0.3, 0.18, 0.62, 0.05)),
    details: [segment(0.58, 0.82, 0.72, 0.82, seam)],
  },
  cap: {
    body: union(
      intersect(ellipse(0.46, 0.6, 0.34, 0.34), (_x, y) => y <= 0.6),
      ellipse(0.62, 0.62, 0.32, 0.08),
    ),
    details: [segment(0.46, 0.27, 0.46, 0.58, seam)],
  },
  hoodie: {
    body: union(
      polygon([
        [0.3, 0.18],
        [0.7, 0.18],
        [0.9, 0.76],
        [0.8, 0.8],
        [0.72, 0.44],
        [0.72, 0.92],
        [0.28, 0.92],
        [0.28, 0.44],
        [0.2, 0.8],
        [0.1, 0.76],
      ]),
      ellipse(0.5, 0.18, 0.17, 0.13),
    ),
    details: [
      segment(0.38, 0.66, 0.62, 0.66, seam),
      segment(0.44, 0.24, 0.44, 0.4, seam),
      segment(0.56, 0.24, 0.56, 0.4, seam),
    ],
  },
  towel: {
    body: roundRect(0.18, 0.1, 0.64, 0.8, 0.04),
    details: [segment(0.18, 0.74, 0.82, 0.74, seam), segment(0.18, 0.8, 0.82, 0.8, seam)],
  },
  pillowcase: {
    body: roundRect(0.08, 0.24, 0.84, 0.52, 0.1),
    details: [segment(0.24, 0.3, 0.24, 0.7, seam)],
  },
  onesie: {
    body: polygon([
      [0.34, 0.1],
      [0.44, 0.1],
      [0.5, 0.16],
      [0.56, 0.1],
      [0.66, 0.1],
      [0.86, 0.26],
      [0.78, 0.36],
      [0.7, 0.32],
      [0.7, 0.66],
      [0.74, 0.9],
      [0.56, 0.9],
      [0.5, 0.74],
      [0.44, 0.9],
      [0.26, 0.9],
      [0.3, 0.66],
      [0.3, 0.32],
      [0.22, 0.36],
      [0.14, 0.26],
    ]),
    details: [segment(0.5, 0.18, 0.5, 0.6, seam)],
  },
  apron: {
    body: polygon([
      [0.38, 0.1],
      [0.62, 0.1],
      [0.64, 0.36],
      [0.82, 0.42],
      [0.76, 0.9],
      [0.24, 0.9],
      [0.18, 0.42],
      [0.36, 0.36],
    ]),
    details: [segment(0.36, 0.6, 0.64, 0.6, seam), segment(0.5, 0.6, 0.5, 0.74, seam)],
  },
  jumper: {
    body: polygon([
      [0.32, 0.12],
      [0.42, 0.12],
      [0.5, 0.17],
      [0.58, 0.12],
      [0.68, 0.12],
      [0.9, 0.76],
      [0.8, 0.8],
      [0.72, 0.42],
      [0.72, 0.9],
      [0.28, 0.9],
      [0.28, 0.42],
      [0.2, 0.8],
      [0.1, 0.76],
    ]),
    details: [segment(0.28, 0.83, 0.72, 0.83, seam)],
  },
};

/** The clothing shape for one item kind. */
export function clothingShape(kind: ItemKind): ClothingShape {
  return shapes[kind];
}

/** A crumpled, face-down item: a lumpy ball with creases. */
export const crumpledShape: ClothingShape = {
  body: union(
    ellipse(0.5, 0.52, 0.34, 0.3),
    ellipse(0.34, 0.42, 0.18, 0.16),
    ellipse(0.66, 0.4, 0.17, 0.17),
    ellipse(0.62, 0.68, 0.2, 0.16),
    ellipse(0.36, 0.68, 0.17, 0.15),
  ),
  details: [
    segment(0.36, 0.44, 0.52, 0.56, seam),
    segment(0.58, 0.38, 0.64, 0.6, seam),
    segment(0.42, 0.68, 0.58, 0.64, seam),
  ],
};
