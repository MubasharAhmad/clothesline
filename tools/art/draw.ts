// Draws every placeholder atlas frame (PLAN step 3.1): greyscale shapes that the
// game tints, white pattern overlays, and simple line, basket and UI parts.

import { itemKinds } from '../../src/core/types.ts';
import {
  iconFrame,
  partFrames,
  patternFrame,
  patterns,
  itemFrame,
} from '../../src/game/assets/frames.ts';
import { patternMask } from './patterns.ts';
import {
  ellipse,
  nearEdge,
  type Pixels,
  polygon,
  rasterize,
  roundRect,
  type Sampler,
  type Shape,
  union,
} from './raster.ts';
import { type ClothingShape, clothingShape, crumpledShape } from './shapes.ts';

export interface Frame {
  name: string;
  pixels: Pixels;
}

type Rgb = readonly [number, number, number];

const outline: Rgb = [43, 45, 66];
const white: Rgb = [255, 255, 255];
/** Outline width as a share of the frame. */
const outlineWidth = 0.035;
/** Patterns keep this far from the outline so the edge stays clean. */
const patternEdge = outlineWidth * 1.6;
/** Fill brightness at the bottom of a shape (a soft top-down light). */
const shadeBottom = 0.88;
/** Icons show the pattern larger than items do. */
const iconPatternScale = 0.5;

function shaded(y: number): Rgb {
  const v = Math.round(255 * (1 - (1 - shadeBottom) * y));
  return [v, v, v];
}

function clothingSampler(shape: ClothingShape): Sampler {
  return (x, y) => {
    if (!shape.body(x, y)) return undefined;
    if (shape.details.some((detail) => detail(x, y))) return outline;
    if (nearEdge(shape.body, x, y, outlineWidth)) return outline;
    return shaded(y);
  };
}

function patternSampler(shape: ClothingShape, mask: (x: number, y: number) => boolean): Sampler {
  return (x, y) => {
    if (!shape.body(x, y) || !mask(x, y)) return undefined;
    if (shape.details.some((detail) => detail(x, y))) return undefined;
    return nearEdge(shape.body, x, y, patternEdge) ? undefined : white;
  };
}

/** A plain shape: white inside, dark outline. */
function solid(body: Shape, edge = outlineWidth): Sampler {
  return (x, y) => {
    if (!body(x, y)) return undefined;
    return nearEdge(body, x, y, edge) ? outline : white;
  };
}

function star(): Shape {
  const points: [number, number][] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? 0.46 : 0.2;
    points.push([0.5 + Math.cos(angle) * radius, 0.53 + Math.sin(angle) * radius]);
  }
  return polygon(points);
}

/** A four-point sparkle, white with no outline (sun glint). */
function sparkle(): Shape {
  const points: [number, number][] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? 0.48 : 0.12;
    points.push([0.5 + Math.cos(angle) * radius, 0.5 + Math.sin(angle) * radius]);
  }
  return polygon(points);
}

/** A soft cloud of three blobs (steam puff). */
const puffShape = union(
  ellipse(0.35, 0.58, 0.25, 0.22),
  ellipse(0.62, 0.55, 0.26, 0.24),
  ellipse(0.5, 0.38, 0.24, 0.22),
);

const coinIcon: Sampler = (x, y) => {
  const disc = ellipse(0.5, 0.5, 0.46, 0.46);
  if (!disc(x, y)) return undefined;
  if (nearEdge(disc, x, y, outlineWidth * 1.5)) return outline;
  const ring = ellipse(0.5, 0.5, 0.32, 0.32);
  if (ring(x, y) && nearEdge(ring, x, y, outlineWidth)) return outline;
  return shaded(y * 0.8);
};

const pauseIcon: Sampler = (x, y) => {
  const disc = ellipse(0.5, 0.5, 0.46, 0.46);
  if (!disc(x, y)) return undefined;
  if (nearEdge(disc, x, y, outlineWidth * 1.5)) return outline;
  const bars = union(
    roundRect(0.32, 0.28, 0.12, 0.44, 0.03),
    roundRect(0.56, 0.28, 0.12, 0.44, 0.03),
  );
  return bars(x, y) ? outline : white;
};

/** Every frame of the placeholder atlas, in a fixed order. */
export function drawFrames(itemSize: number): Frame[] {
  const frames: Frame[] = [];
  const add = (name: string, w: number, h: number, sampler: Sampler): void => {
    frames.push({ name, pixels: rasterize(w, h, sampler) });
  };
  for (const kind of itemKinds) {
    const shape = clothingShape(kind);
    add(itemFrame(kind), itemSize, itemSize, clothingSampler(shape));
    for (const pattern of patterns) {
      const name = patternFrame(kind, pattern);
      if (name !== undefined)
        add(name, itemSize, itemSize, patternSampler(shape, patternMask(pattern)));
    }
  }
  const iconSize = Math.round(itemSize / 2);
  const disc = ellipse(0.5, 0.5, 0.44, 0.44);
  for (const pattern of patterns) {
    const name = iconFrame(pattern);
    if (name === undefined) continue;
    const mask = patternMask(pattern);
    const inner = ellipse(0.5, 0.5, 0.36, 0.36);
    add(name, iconSize, iconSize, (x, y) =>
      inner(x, y) && mask(x * iconPatternScale, y * iconPatternScale) ? white : undefined,
    );
  }
  add(partFrames.crumpled, itemSize, itemSize, clothingSampler(crumpledShape));
  add(partFrames.tag, iconSize, iconSize, solid(disc, outlineWidth * 2));
  add(
    partFrames.peg,
    Math.round(itemSize / 4),
    Math.round(itemSize / 2),
    solid(roundRect(0.2, 0.04, 0.6, 0.92, 0.25), 0.12),
  );
  add(
    partFrames.pole,
    Math.round(itemSize / 6),
    itemSize,
    solid(roundRect(0.15, 0.01, 0.7, 0.98, 0.3), 0.15),
  );
  add(partFrames.slot, itemSize, itemSize, solid(roundRect(0.04, 0.04, 0.92, 0.92, 0.18), 0.03));
  add(partFrames.star, iconSize, iconSize, solid(star(), 0.05));
  add(partFrames.pause, iconSize, iconSize, pauseIcon);
  add(partFrames.booster, itemSize, itemSize, solid(ellipse(0.5, 0.5, 0.46, 0.46), 0.03));
  const glow = sparkle();
  add(partFrames.glint, iconSize, iconSize, (x, y) => (glow(x, y) ? white : undefined));
  add(partFrames.puff, iconSize, iconSize, (x, y) => (puffShape(x, y) ? white : undefined));
  add(
    partFrames.scrap,
    Math.round(iconSize / 2),
    Math.round(iconSize / 3),
    solid(roundRect(0.05, 0.08, 0.9, 0.84, 0.15), 0.1),
  );
  add(partFrames.coin, iconSize, iconSize, coinIcon);
  return frames;
}
