// Packs frames into one atlas image with a simple shelf packer and writes the
// TexturePacker "hash" JSON that Phaser's atlas loader reads.

import type { Frame } from './draw.ts';

/** Transparent gap around each frame so filtering never bleeds into a neighbour. */
const padding = 2;

export interface Atlas {
  width: number;
  height: number;
  data: Uint8Array;
  json: AtlasJson;
}

interface AtlasRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AtlasJson {
  frames: Record<
    string,
    {
      frame: AtlasRect;
      rotated: false;
      trimmed: false;
      spriteSourceSize: AtlasRect;
      sourceSize: { w: number; h: number };
    }
  >;
  meta: {
    app: string;
    image: string;
    format: 'RGBA8888';
    size: { w: number; h: number };
    scale: '1';
  };
}

/** Atlas height is rounded up to a multiple of this, not to a power of two, to save memory. */
const heightStep = 64;

/** Packs the frames in order, tallest first, into rows of the given width. */
export function pack(frames: readonly Frame[], width: number, image: string): Atlas {
  const order = [...frames].sort((a, b) => b.pixels.height - a.pixels.height);
  const places = new Map<string, AtlasRect>();
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  for (const frame of order) {
    const w = frame.pixels.width + padding * 2;
    const h = frame.pixels.height + padding * 2;
    if (x + w > width) {
      x = 0;
      y += rowHeight;
      rowHeight = 0;
    }
    places.set(frame.name, {
      x: x + padding,
      y: y + padding,
      w: frame.pixels.width,
      h: frame.pixels.height,
    });
    x += w;
    rowHeight = Math.max(rowHeight, h);
  }
  const height = Math.ceil((y + rowHeight) / heightStep) * heightStep;
  const data = new Uint8Array(width * height * 4);
  const json: AtlasJson = {
    frames: {},
    meta: {
      app: 'tools/make-placeholder-art.ts',
      image,
      format: 'RGBA8888',
      size: { w: width, h: height },
      scale: '1',
    },
  };
  for (const frame of frames) {
    const at = places.get(frame.name);
    if (at === undefined) continue;
    for (let row = 0; row < at.h; row += 1) {
      const from = row * at.w * 4;
      data.set(
        frame.pixels.data.subarray(from, from + at.w * 4),
        ((at.y + row) * width + at.x) * 4,
      );
    }
    json.frames[frame.name] = {
      frame: at,
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: at.w, h: at.h },
      sourceSize: { w: at.w, h: at.h },
    };
  }
  return { width, height, data, json };
}
