import { parseInsets } from '@platform/insets';
import { type InsetProbe, readSafeArea } from '@platform/safeArea';
import { parseUrlFlags } from '@platform/urlFlags';
import { describe, expect, it } from 'vitest';

function probe(top: number, right: number, bottom: number, left: number): InsetProbe {
  return { read: () => ({ top, right, bottom, left }) };
}

describe('readSafeArea', () => {
  it('reports what the probe reads', () => {
    expect(readSafeArea(probe(59, 0, 34, 0))).toEqual({ top: 59, right: 0, bottom: 34, left: 0 });
  });

  it('reads again each time, so a rotation shows up', () => {
    let rotated = false;
    const live: InsetProbe = {
      read: () =>
        rotated
          ? { top: 0, right: 59, bottom: 21, left: 59 }
          : { top: 59, right: 0, bottom: 34, left: 0 },
    };
    expect(readSafeArea(live).top).toBe(59);
    rotated = true;
    expect(readSafeArea(live)).toEqual({ top: 0, right: 59, bottom: 21, left: 59 });
  });

  it('turns broken values into 0', () => {
    expect(readSafeArea(probe(Number.NaN, -3, 10, Infinity))).toEqual({
      top: 0,
      right: 0,
      bottom: 10,
      left: 0,
    });
  });

  it('uses the ?insets= override instead of the probe', () => {
    const override = parseUrlFlags('?insets=47,0,34,0').insets;
    expect(readSafeArea(probe(0, 0, 0, 0), override)).toEqual({
      top: 47,
      right: 0,
      bottom: 34,
      left: 0,
    });
  });
});

describe('parseInsets', () => {
  it('reads four numbers', () => {
    expect(parseInsets('0, 59, 21, 59')).toEqual({ top: 0, right: 59, bottom: 21, left: 59 });
  });

  it('rejects the wrong count, negative or non-number values', () => {
    expect(parseInsets('')).toBeUndefined();
    expect(parseInsets('1,2,3')).toBeUndefined();
    expect(parseInsets('1,2,3,-4')).toBeUndefined();
    expect(parseInsets('a,b,c,d')).toBeUndefined();
  });

  it('is ignored in the address when broken', () => {
    expect(parseUrlFlags('?insets=1,2').insets).toBeUndefined();
  });
});
