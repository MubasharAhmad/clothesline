import { backingSize, cameraZoom, renderScaleFor } from '@platform/display';
import { describe, expect, it } from 'vitest';

describe('renderScaleFor', () => {
  it('caps the device pixel ratio at the maximum', () => {
    expect(renderScaleFor(1, 2)).toBe(1);
    expect(renderScaleFor(2.6, 2)).toBe(2);
    expect(renderScaleFor(3, 3)).toBe(3);
  });

  it('uses a forced scale from the address', () => {
    expect(renderScaleFor(1, 2, 3)).toBe(3);
  });

  it('falls back to 1 for a missing ratio', () => {
    expect(renderScaleFor(0, 2)).toBe(1);
    expect(renderScaleFor(Number.NaN, 2)).toBe(1);
  });
});

describe('backing size and camera zoom', () => {
  it('multiplies the CSS size by the render scale', () => {
    const display = { cssWidth: 393, cssHeight: 852, renderScale: 3 };
    expect(backingSize(display)).toEqual({ width: 1179, height: 2556 });
    expect(cameraZoom(display)).toEqual({ x: 3, y: 3 });
  });

  it('rounds to whole device pixels and zooms to match', () => {
    const display = { cssWidth: 412, cssHeight: 915, renderScale: 1.5 };
    expect(backingSize(display)).toEqual({ width: 618, height: 1373 });
    const zoom = cameraZoom(display);
    expect(zoom.x).toBe(1.5);
    expect(zoom.y).toBeCloseTo(1373 / 915, 10);
  });

  it('never makes a zero-sized canvas', () => {
    expect(backingSize({ cssWidth: 0, cssHeight: 0, renderScale: 2 })).toEqual({
      width: 1,
      height: 1,
    });
  });
});
