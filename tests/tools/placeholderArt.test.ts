import { readFileSync } from 'node:fs';
import { itemKinds } from '@core/types';
import { allFrames } from '@game/assets/frames';
import { describe, expect, it } from 'vitest';
import { readPng } from '../../e2e/png.ts';
import { writePng } from '../../tools/art/png.ts';

// Step 3.1: the committed atlas holds every frame the game asks for, and the
// image matches its JSON.

interface AtlasFile {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
  meta: { size: { w: number; h: number } };
}

const dir = new URL('../../public/assets/placeholder/', import.meta.url);
const atlas = JSON.parse(readFileSync(new URL('atlas.json', dir), 'utf8')) as AtlasFile;
const image = readPng(readFileSync(new URL('atlas.png', dir)));

describe('placeholder atlas', () => {
  it('has exactly the frames the game uses', () => {
    expect(Object.keys(atlas.frames).sort()).toEqual(allFrames(itemKinds).sort());
  });

  it('has a shape for every item kind and a pattern for every patterned colour', () => {
    expect(allFrames(itemKinds)).toContain('item-onesie');
    expect(allFrames(itemKinds)).toContain('pattern-onesie-crosshatch');
    expect(allFrames(itemKinds)).not.toContain('pattern-onesie-plain');
  });

  it('keeps every frame inside the image, without overlaps', () => {
    expect({ w: image.width, h: image.height }).toEqual(atlas.meta.size);
    const rects = Object.values(atlas.frames).map((entry) => entry.frame);
    for (const r of rects) {
      expect(r.x + r.w).toBeLessThanOrEqual(image.width);
      expect(r.y + r.h).toBeLessThanOrEqual(image.height);
    }
    for (const [i, a] of rects.entries()) {
      for (const b of rects.slice(i + 1)) {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart).toBe(true);
      }
    }
  });

  it('draws something in every frame', () => {
    for (const [name, entry] of Object.entries(atlas.frames)) {
      const { x, y, w, h } = entry.frame;
      let opaque = 0;
      for (let row = y; row < y + h; row += 1) {
        for (let col = x; col < x + w; col += 1) {
          if ((image.data[(row * image.width + col) * 4 + 3] ?? 0) > 0) opaque += 1;
        }
      }
      expect(opaque, name).toBeGreaterThan(0);
    }
  });

  it('writes PNG files that read back the same', () => {
    const pixels = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 128, 0, 0, 255, 0, 9, 9, 9, 9]);
    const back = readPng(writePng(2, 2, pixels));
    expect({ w: back.width, h: back.height }).toEqual({ w: 2, h: 2 });
    expect([...back.data]).toEqual([...pixels]);
  });
});
