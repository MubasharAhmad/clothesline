import {
  allLinesDone,
  canHang,
  createLines,
  dryLine,
  findLineFor,
  freePegs,
  hangItem,
  isFull,
  lineAt,
  nextLinesPreview,
  usedPegs,
} from '@core/lines';
import type { LineSpec } from '@core/types';
import { describe, expect, it } from 'vitest';
import { item } from './helpers';

const specs: LineSpec[] = [
  { colour: 'red', pegs: 3 },
  { colour: 'blue', pegs: 3 },
  { colour: 'green', pegs: 3 },
  { colour: 'red', pegs: 4 },
];

describe('createLines', () => {
  it('puts the first lines on screen and queues the rest, with ids', () => {
    const lines = createLines(specs, 2);
    expect(lines.active.map((line) => line?.id)).toEqual(['line-0', 'line-1']);
    expect(lines.queue.map((line) => line.id)).toEqual(['line-2', 'line-3']);
    expect(lines.dried).toEqual([]);
  });

  it('leaves empty slots when there are fewer lines than slots', () => {
    expect(createLines(specs.slice(0, 1), 2).active[1]).toBeNull();
  });
});

describe('filling a line', () => {
  it('counts used and free pegs, with 2-peg items counting 2', () => {
    const lines = createLines(specs, 2);
    hangItem(lines, 0, item('a', 'red'));
    hangItem(lines, 0, item('b', 'red', { pegs: 2 }));
    const line = lineAt(lines, 0);
    expect(usedPegs(line)).toBe(3);
    expect(freePegs(line)).toBe(0);
    expect(isFull(line)).toBe(true);
  });

  it('refuses an item of another colour or one that does not fit', () => {
    const lines = createLines(specs, 2);
    expect(() => hangItem(lines, 0, item('a', 'blue'))).toThrow("item a can't hang on line-0");
    hangItem(lines, 0, item('a', 'red'));
    hangItem(lines, 0, item('b', 'red'));
    expect(canHang(lineAt(lines, 0), item('c', 'red', { pegs: 2 }))).toBe(false);
    expect(() => hangItem(lines, 0, item('c', 'red', { pegs: 2 }))).toThrow(RangeError);
  });

  it('throws for an empty or missing slot', () => {
    const lines = createLines(specs.slice(0, 1), 2);
    expect(() => lineAt(lines, 1)).toThrow('no active line in slot 1');
    expect(() => lineAt(lines, 7)).toThrow(RangeError);
  });
});

describe('findLineFor', () => {
  it('finds the active line of the item colour, or -1', () => {
    const lines = createLines(specs, 2);
    expect(findLineFor(lines, item('a', 'blue'))).toBe(1);
    expect(findLineFor(lines, item('a', 'green'))).toBe(-1);
  });

  it('skips a line without enough free pegs', () => {
    const lines = createLines(specs, 2);
    hangItem(lines, 0, item('a', 'red'));
    hangItem(lines, 0, item('b', 'red'));
    expect(findLineFor(lines, item('c', 'red', { pegs: 2 }))).toBe(-1);
    expect(findLineFor(lines, item('c', 'red'))).toBe(0);
  });

  it('prefers the matching line closest to full, then the leftmost', () => {
    const lines = createLines(
      [
        { colour: 'red', pegs: 3 },
        { colour: 'red', pegs: 3 },
        { colour: 'red', pegs: 3 },
      ],
      3,
    );
    expect(findLineFor(lines, item('x', 'red'))).toBe(0);
    hangItem(lines, 1, item('a', 'red'));
    expect(findLineFor(lines, item('x', 'red'))).toBe(1);
  });
});

describe('drying and the queue', () => {
  it('dries a full line and slides the next queued line into its slot', () => {
    const lines = createLines(specs, 2);
    for (const id of ['a', 'b', 'c']) hangItem(lines, 0, item(id, 'red'));
    const { dried, arrived } = dryLine(lines, 0);
    expect(dried.id).toBe('line-0');
    expect(arrived?.id).toBe('line-2');
    expect(lines.active[0]?.id).toBe('line-2');
    expect(lines.dried.map((line) => line.id)).toEqual(['line-0']);
    expect(nextLinesPreview(lines, 2)).toEqual(['red']);
  });

  it('refuses to dry a line that is not full', () => {
    const lines = createLines(specs, 2);
    expect(() => dryLine(lines, 0)).toThrow("line-0 is not full, so it can't dry");
  });

  it('leaves the slot empty when the queue is empty', () => {
    const lines = createLines(specs.slice(0, 2), 2);
    for (const id of ['a', 'b', 'c']) hangItem(lines, 1, item(id, 'blue'));
    expect(dryLine(lines, 1).arrived).toBeNull();
    expect(lines.active[1]).toBeNull();
  });

  it('previews the next colours in queue order, up to the count asked', () => {
    const lines = createLines(specs, 2);
    expect(nextLinesPreview(lines, 2)).toEqual(['green', 'red']);
    expect(nextLinesPreview(lines, 1)).toEqual(['green']);
    expect(nextLinesPreview(createLines(specs, 4), 2)).toEqual([]);
  });

  it('is done when no line holds clothes and the queue is empty', () => {
    const lines = createLines(specs.slice(0, 2), 2);
    expect(allLinesDone(createLines(specs, 2))).toBe(false);
    expect(allLinesDone(lines)).toBe(true);
    hangItem(lines, 0, item('a', 'red'));
    expect(allLinesDone(lines)).toBe(false);
  });
});
