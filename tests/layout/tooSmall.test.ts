import { isTooSmall } from '@layout/index';
import { describe, expect, it } from 'vitest';
import { deviceMatrix } from '../../e2e/devices.ts';

const min = { width: 320, height: 480 };

describe('isTooSmall', () => {
  it('accepts the exact minimums in both orientations', () => {
    expect(isTooSmall(320, 480, min)).toBe(false);
    expect(isTooSmall(480, 320, min)).toBe(false);
  });

  it('rejects anything below both minimums', () => {
    expect(isTooSmall(300, 400, min)).toBe(true);
    expect(isTooSmall(319, 480, min)).toBe(true);
    expect(isTooSmall(480, 319, min)).toBe(true);
    expect(isTooSmall(400, 400, min)).toBe(true);
    expect(isTooSmall(1000, 300, min)).toBe(true);
  });

  it('never flags a matrix device', () => {
    for (const device of deviceMatrix) {
      expect(isTooSmall(device.width, device.height, min)).toBe(false);
    }
  });
});
