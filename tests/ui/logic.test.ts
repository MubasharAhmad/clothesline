import { describe, expect, it } from 'vitest';
import { clampFirstRow, formatTimer, nextFocus, revealRow } from '../../src/ui/logic';

describe('formatTimer', () => {
  it('shows minutes and seconds, then hours, rounding up and never below zero', () => {
    expect(formatTimer(0)).toBe('0:00');
    expect(formatTimer(-5000)).toBe('0:00');
    expect(formatTimer(1)).toBe('0:01');
    expect(formatTimer(59_001)).toBe('1:00');
    expect(formatTimer(30 * 60 * 1000)).toBe('30:00');
    expect(formatTimer(3600 * 1000)).toBe('1:00:00');
    expect(formatTimer((2 * 3600 + 5 * 60 + 9) * 1000)).toBe('2:05:09');
  });
});

describe('nextFocus', () => {
  it('moves forward and back, skipping what cannot take focus and wrapping round', () => {
    const can = [true, false, true, true];
    expect(nextFocus(can, -1, 1)).toBe(0);
    expect(nextFocus(can, -1, -1)).toBe(3);
    expect(nextFocus(can, 0, 1)).toBe(2);
    expect(nextFocus(can, 3, 1)).toBe(0);
    expect(nextFocus(can, 0, -1)).toBe(3);
    expect(nextFocus(can, 2, -1)).toBe(0);
  });

  it('returns -1 when nothing can take focus', () => {
    expect(nextFocus([], -1, 1)).toBe(-1);
    expect(nextFocus([false, false], 0, 1)).toBe(-1);
  });
});

describe('list rows', () => {
  it('keeps the first row in range so the last page is full', () => {
    expect(clampFirstRow(-2, 10, 4)).toBe(0);
    expect(clampFirstRow(8, 10, 4)).toBe(6);
    expect(clampFirstRow(3, 3, 5)).toBe(0);
  });

  it('scrolls just enough to show a row', () => {
    expect(revealRow(0, 2, 10, 4)).toBe(0);
    expect(revealRow(0, 5, 10, 4)).toBe(2);
    expect(revealRow(6, 1, 10, 4)).toBe(1);
    expect(revealRow(6, 9, 10, 4)).toBe(6);
  });
});
