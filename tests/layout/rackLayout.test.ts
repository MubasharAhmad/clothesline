import { loadConfig } from '@config/index';
import { checkLayout, computeLayout, type LayoutInput, type LayoutMode } from '@layout/index';
import { describe, expect, it } from 'vitest';
import { deviceMatrix } from '../../e2e/devices.ts';

// The clothes rack's region (PLAN 7.3): a side column taken from the pile's row, in every mode.

const settings = loadConfig().layout;

function input(device: (typeof deviceMatrix)[number], extra: Partial<LayoutInput>): LayoutInput {
  const [top, right, bottom, left] = device.insets;
  return {
    width: device.width,
    height: device.height,
    insets: { top, right, bottom, left },
    leftHanded: false,
    largeText: false,
    screen: 'gameplay',
    ...extra,
  };
}

describe('clothes rack region', () => {
  const modes = new Set<LayoutMode>();
  for (const device of deviceMatrix) {
    for (const leftHanded of [false, true]) {
      for (const largeText of [false, true]) {
        it(`${device.name}${leftHanded ? ', left-handed' : ''}${largeText ? ', large text' : ''}: a rack region beside or under the pile, and the layout still passes its checks`, () => {
          const plain = computeLayout(input(device, { leftHanded, largeText }), settings);
          const spec = computeLayout(
            input(device, { leftHanded, largeText, rack: true }),
            settings,
          );
          modes.add(spec.mode);
          expect(checkLayout(spec, settings)).toEqual([]);
          const rack = spec.regions.rack;
          const pile = spec.regions.pile;
          const before = plain.regions.pile;
          if (rack === undefined || pile === undefined || before === undefined) {
            throw new Error('missing a region');
          }
          const sizes = settings.regions.rack;
          if (spec.mode === 'landscape-compact') {
            // A row along the bottom of the old pile region.
            expect(rack.x).toBeCloseTo(before.x, 6);
            expect(rack.w).toBeCloseTo(before.w, 6);
            expect(pile.h + rack.h).toBeCloseTo(before.h, 6);
            expect(pile.y + pile.h).toBeCloseTo(rack.y, 6);
            expect(rack.h).toBeGreaterThanOrEqual(Math.min(sizes.min, before.h / 2));
          } else {
            // A column sharing the old pile's row: right of the pile, or left when left-handed.
            expect(rack.y).toBe(before.y);
            expect(rack.h).toBe(before.h);
            expect(pile.w + rack.w).toBeCloseTo(before.w, 6);
            expect(rack.w).toBeGreaterThanOrEqual(Math.min(sizes.min, before.w / 2));
            if (leftHanded) expect(rack.x + rack.w).toBeCloseTo(pile.x, 6);
            else expect(pile.x + pile.w).toBeCloseTo(rack.x, 6);
          }
          expect(plain.regions.rack).toBeUndefined();
        });
      }
    }
  }

  it('is tried in all three modes', () => {
    expect([...modes].sort()).toEqual(['landscape-compact', 'landscape-frame', 'portrait']);
  });

  it('appears only on the gameplay screen', () => {
    const device = deviceMatrix[0];
    if (device === undefined) throw new Error('no device');
    for (const screen of ['home', 'popup'] as const) {
      expect(
        computeLayout(input(device, { screen, rack: true }), settings).regions.rack,
      ).toBeUndefined();
    }
  });
});
