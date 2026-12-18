import { contains, coverFit, rect, type CoverArt } from '@layout/index';
import { describe, expect, it } from 'vitest';
import { deviceMatrix } from '../../e2e/devices.ts';

const art: CoverArt = { width: 1600, height: 1000, keep: rect(500, 300, 600, 400) };

describe('coverFit', () => {
  for (const device of deviceMatrix) {
    it(`covers the whole ${device.id} viewport and keeps the keep box on screen`, () => {
      const viewport = rect(0, 0, device.width, device.height);
      const fit = coverFit(art, viewport);
      expect(contains(fit.rect, viewport)).toBe(true);
      expect(fit.rect.w / fit.rect.h).toBeCloseTo(art.width / art.height, 6);
      const keep = rect(
        fit.rect.x + art.keep.x * fit.scale,
        fit.rect.y + art.keep.y * fit.scale,
        art.keep.w * fit.scale,
        art.keep.h * fit.scale,
      );
      if (keep.w <= viewport.w && keep.h <= viewport.h) {
        expect(contains(viewport, keep)).toBe(true);
      }
    });
  }

  it('centres the art when the keep box is in the middle', () => {
    const fit = coverFit(
      { width: 200, height: 100, keep: rect(50, 25, 100, 50) },
      rect(0, 0, 100, 100),
    );
    expect(fit.scale).toBe(1);
    expect(fit.rect).toEqual({ x: -50, y: 0, w: 200, h: 100 });
  });

  it('slides an off-centre keep box into view without opening a gap', () => {
    const fit = coverFit(
      { width: 400, height: 100, keep: rect(0, 0, 50, 100) },
      rect(0, 0, 100, 100),
    );
    expect(fit.rect.x).toBe(0);
  });

  it('works for a viewport that does not start at zero', () => {
    const viewport = rect(10, 20, 300, 100);
    const fit = coverFit(art, viewport);
    expect(contains(fit.rect, viewport)).toBe(true);
  });

  it('returns an empty fit for empty art', () => {
    expect(
      coverFit({ width: 0, height: 0, keep: rect(0, 0, 0, 0) }, rect(0, 0, 10, 10)).scale,
    ).toBe(0);
  });
});
