import { loadConfig } from '@config/index';
import { fitBoard, computeLayout, contains, rect, type LayoutSpec } from '@layout/index';
import { basketItemRect, boardGeometry, hungRect, lineSlot, pickItem } from '@game/model/placement';
import { describe, expect, it } from 'vitest';
import { deviceMatrix } from '../../e2e/devices.ts';
import { item } from '../core/helpers';

// Steps 3.3 to 3.6: pile, lines and basket fit their regions on every matrix
// device, basket slots stay at least 40 px, and taps pick the right item.

const settings = loadConfig().layout;
const board = { width: 1000, height: 1000 };

function specFor(device: (typeof deviceMatrix)[number], leftHanded = false): LayoutSpec {
  const [top, right, bottom, left] = device.insets;
  return computeLayout(
    {
      width: device.width,
      height: device.height,
      insets: { top, right, bottom, left },
      leftHanded,
      largeText: false,
      screen: 'gameplay',
    },
    settings,
  );
}

describe('board placement on every matrix device', () => {
  for (const device of deviceMatrix) {
    for (const leftHanded of [false, true]) {
      it(`${device.name}${leftHanded ? ', left-handed' : ''}`, () => {
        const spec = specFor(device, leftHanded);
        const lines = spec.regions.lines;
        const basket = spec.regions.basket;
        const pile = spec.regions.pile;
        expect(lines && basket && pile).toBeTruthy();
        if (lines === undefined || basket === undefined || pile === undefined) return;
        for (const count of [2, 3, 4]) {
          for (const pegs of [3, 4]) {
            const geom = boardGeometry(board, count, 5, spec, settings);
            expect(contains(lines, geom.preview)).toBe(true);
            for (let slot = 0; slot < count; slot += 1) {
              const line = lineSlot(geom, slot, pegs);
              expect(line.pegs).toHaveLength(pegs);
              expect(line.itemSize).toBeGreaterThan(0);
              for (let peg = 0; peg < pegs; peg += 1) {
                expect(contains(lines, hungRect(line, peg, 1))).toBe(true);
                if (peg + 1 < pegs) expect(contains(lines, hungRect(line, peg, 2))).toBe(true);
              }
            }
          }
        }
        for (const slots of [5, 6, 7]) {
          const geom = boardGeometry(board, 3, slots, spec, settings);
          expect(geom.basketSlots).toHaveLength(slots);
          for (const slot of geom.basketSlots) {
            expect(contains(basket, slot)).toBe(true);
            expect(contains(slot, basketItemRect(slot))).toBe(true);
            if (slots <= 6) expect(Math.min(slot.w, slot.h)).toBeGreaterThanOrEqual(40);
          }
        }
        const geom = boardGeometry(board, 3, 5, spec, settings);
        expect(contains(pile, geom.fit.rect)).toBe(true);
      });
    }
  }
});

describe('picking the tapped item', () => {
  const fit = fitBoard({ width: 10, height: 10 }, rect(0, 0, 100, 100));
  const bottom = item('bottom', 'red', { x: 0, y: 0, w: 4, h: 4, layer: 0 });
  const top = item('top', 'blue', { x: 2, y: 2, w: 4, h: 4, layer: 1 });
  const tiny = item('tiny', 'green', { x: 8, y: 8, w: 1, h: 1, layer: 0 });
  const pile = [bottom, top, tiny];

  it('takes the topmost item under the finger', () => {
    expect(pickItem(pile, fit, 45, 45, 40)).toBe('top');
  });

  it('takes a small uncovered item through its padded hit area', () => {
    // tiny is 10 px drawn; padded to 40 px around its centre (85, 85).
    expect(pickItem(pile, fit, 99, 70, 40)).toBe('tiny');
  });

  it('gives the covered item under the finger when nothing tappable is near', () => {
    expect(pickItem(pile, fit, 5, 5, 10)).toBe('bottom');
  });

  it('gives nothing on empty board', () => {
    expect(pickItem(pile, fit, 95, 5, 10)).toBeUndefined();
  });
});
