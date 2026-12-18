import { isCovered, overlaps, revealUncovered, takeFromPile, tappableItems } from '@core/board';
import { describe, expect, it } from 'vitest';
import { level } from './fixtures';
import { item } from './helpers';

const ids = (items: { id: string }[]): string[] => items.map((entry) => entry.id).sort();

describe('overlaps', () => {
  it('needs shared area; touching edges do not count', () => {
    const a = { x: 0, y: 0, w: 2, h: 2 };
    expect(overlaps(a, { x: 1, y: 1, w: 2, h: 2 })).toBe(true);
    expect(overlaps(a, { x: 2, y: 0, w: 2, h: 2 })).toBe(false);
    expect(overlaps(a, { x: 0, y: 2, w: 2, h: 2 })).toBe(false);
    expect(overlaps(a, { x: 5, y: 5, w: 1, h: 1 })).toBe(false);
    expect(overlaps(a, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 })).toBe(true);
  });
});

describe('isCovered', () => {
  it('is covered by one overlapping item on a higher layer', () => {
    const bottom = item('a', 'red');
    const top = item('b', 'blue', { x: 1, y: 1, layer: 1 });
    expect(isCovered(bottom, [bottom, top])).toBe(true);
    expect(isCovered(top, [bottom, top])).toBe(false);
  });

  it('is not covered by items on the same or a lower layer, or that do not overlap', () => {
    const middle = item('a', 'red', { layer: 1 });
    const same = item('b', 'red', { x: 1, layer: 1 });
    const lower = item('c', 'red', { layer: 0 });
    const apart = item('d', 'red', { x: 2, layer: 5 });
    expect(isCovered(middle, [middle, same, lower, apart])).toBe(false);
  });

  it('stays covered until every cover is gone', () => {
    const bottom = item('a', 'red', { w: 4, h: 4 });
    const left = item('b', 'blue', { x: 0, layer: 1 });
    const right = item('c', 'blue', { x: 2, y: 2, layer: 2 });
    const pile = [bottom, left, right];
    expect(isCovered(bottom, pile)).toBe(true);
    takeFromPile(pile, 'b');
    expect(isCovered(bottom, pile)).toBe(true);
    takeFromPile(pile, 'c');
    expect(isCovered(bottom, pile)).toBe(false);
  });
});

describe('tappableItems', () => {
  it('lists the uncovered items of a test level', () => {
    expect(ids(tappableItems({ pile: level('basic').items }))).toEqual(['b3', 'r3']);
    expect(ids(tappableItems({ pile: level('queue').items }))).toEqual([
      'b3',
      'g1',
      'g2',
      'g3',
      'r3',
      'r4',
      'r5',
      'r6',
    ]);
  });

  it('uncovers several items at once when their shared cover is taken', () => {
    const pile = level('basic').items;
    takeFromPile(pile, 'r3');
    expect(ids(tappableItems({ pile }))).toEqual(['b2', 'b3']);
    takeFromPile(pile, 'b2');
    expect(ids(tappableItems({ pile }))).toEqual(['b1', 'b3', 'r1', 'r2']);
  });
});

describe('revealUncovered', () => {
  it('turns face-up only the face-down items nothing covers', () => {
    const pile = level('queue').items;
    expect(revealUncovered(pile)).toEqual([]);
    takeFromPile(pile, 'g1');
    takeFromPile(pile, 'r1');
    const revealed = revealUncovered(pile);
    expect(ids(revealed)).toEqual(['r2']);
    expect(pile.find((entry) => entry.id === 'r2')?.faceDown).toBe(false);
    expect(pile.find((entry) => entry.id === 'b2')?.faceDown).toBe(true);
  });
});

describe('takeFromPile', () => {
  it('removes and returns the item, or undefined when it is not on the pile', () => {
    const pile = [item('a', 'red'), item('b', 'red')];
    expect(takeFromPile(pile, 'a')?.id).toBe('a');
    expect(ids(pile)).toEqual(['b']);
    expect(takeFromPile(pile, 'a')).toBeUndefined();
  });
});
