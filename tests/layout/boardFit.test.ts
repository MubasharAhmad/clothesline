import { loadConfig } from '@config/index';
import {
  boardRectToCss,
  boardToCss,
  computeLayout,
  contains,
  cssToBoard,
  fitBoard,
  layoutLineArea,
  padHitArea,
  rect,
  type LayoutInput,
  type LayoutSpec,
} from '@layout/index';
import { describe, expect, it } from 'vitest';

const settings = loadConfig().layout;
const board = { width: 1000, height: 1000 };

function gameplay(width: number, height: number, leftHanded = false): LayoutSpec {
  const input: LayoutInput = {
    width,
    height,
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    leftHanded,
    largeText: false,
    screen: 'gameplay',
  };
  return computeLayout(input, settings);
}

function region(spec: LayoutSpec, name: string) {
  const found = spec.regions[name as keyof typeof spec.regions];
  if (!found) {
    throw new Error(`missing region ${name}`);
  }
  return found;
}

describe('fitBoard', () => {
  for (const [w, h] of [
    [320, 480],
    [3840, 2160],
  ] as const) {
    it(`keeps the aspect and centres the board in the pile at ${String(w)} x ${String(h)}`, () => {
      const pile = region(gameplay(w, h), 'pile');
      const fit = fitBoard(board, pile);
      expect(fit.scale).toBeGreaterThan(0);
      expect(fit.rect.w).toBeCloseTo(fit.rect.h, 6);
      expect(contains(pile, fit.rect)).toBe(true);
      // Touches the region on the tighter axis.
      expect(Math.min(pile.w - fit.rect.w, pile.h - fit.rect.h)).toBeCloseTo(0, 6);
      // Equal gaps on both sides of each axis.
      expect(fit.rect.x - pile.x).toBeCloseTo(pile.x + pile.w - (fit.rect.x + fit.rect.w), 6);
      expect(fit.rect.y - pile.y).toBeCloseTo(pile.y + pile.h - (fit.rect.y + fit.rect.h), 6);
      // Corners map to the board's corners and back.
      const far = boardToCss(fit, 1000, 1000);
      expect(far.x).toBeCloseTo(fit.rect.x + fit.rect.w, 6);
      expect(far.y).toBeCloseTo(fit.rect.y + fit.rect.h, 6);
      const back = cssToBoard(fit, far.x, far.y);
      expect(back.x).toBeCloseTo(1000, 6);
      expect(back.y).toBeCloseTo(1000, 6);
    });
  }

  it('gives a small scale on the smallest screen and a large one on 4K', () => {
    const small = fitBoard(board, region(gameplay(320, 480), 'pile'));
    const large = fitBoard(board, region(gameplay(3840, 2160), 'pile'));
    expect(small.scale).toBeLessThan(0.25);
    expect(large.scale).toBeGreaterThan(small.scale * 3);
  });

  it('handles a wide board in a tall region', () => {
    const fit = fitBoard({ width: 2000, height: 500 }, rect(0, 0, 100, 400));
    expect(fit.scale).toBeCloseTo(0.05, 6);
    expect(fit.rect).toEqual({ x: 0, y: 187.5, w: 100, h: 25 });
  });

  it('returns a zero fit for an empty board or region', () => {
    expect(fitBoard({ width: 0, height: 10 }, rect(0, 0, 10, 10)).scale).toBe(0);
    const empty = fitBoard(board, rect(5, 5, 0, 10));
    expect(empty.scale).toBe(0);
    expect(cssToBoard(empty, 7, 7)).toEqual({ x: 0, y: 0 });
  });

  it('converts item rectangles in board units', () => {
    const fit = fitBoard(board, rect(10, 20, 500, 500));
    expect(boardRectToCss(fit, { x: 100, y: 200, w: 100, h: 50 })).toEqual({
      x: 60,
      y: 120,
      w: 50,
      h: 25,
    });
  });
});

describe('padHitArea', () => {
  it('pads a small item at 320 x 480 up to 40 px around its centre', () => {
    const fit = fitBoard(board, region(gameplay(320, 480), 'pile'));
    const drawn = boardRectToCss(fit, { x: 400, y: 400, w: 120, h: 80 });
    expect(drawn.w).toBeLessThan(settings.minItemHitSize);
    const hit = padHitArea(drawn, settings.minItemHitSize);
    expect(hit.w).toBe(settings.minItemHitSize);
    expect(hit.h).toBe(settings.minItemHitSize);
    expect(hit.x + hit.w / 2).toBeCloseTo(drawn.x + drawn.w / 2, 6);
    expect(hit.y + hit.h / 2).toBeCloseTo(drawn.y + drawn.h / 2, 6);
  });

  it('leaves a big item at 3840 x 2160 as drawn', () => {
    const fit = fitBoard(board, region(gameplay(3840, 2160), 'pile'));
    const drawn = boardRectToCss(fit, { x: 400, y: 400, w: 120, h: 80 });
    expect(padHitArea(drawn, settings.minItemHitSize)).toEqual(drawn);
  });

  it('pads only the short side of a long thin item', () => {
    expect(padHitArea(rect(0, 0, 100, 10), 40)).toEqual({ x: 0, y: -15, w: 100, h: 40 });
  });
});

describe('layoutLineArea', () => {
  for (const [w, h] of [
    [320, 480],
    [3840, 2160],
  ] as const) {
    it(`fits 4 lines of 4 pegs inside the line region at ${String(w)} x ${String(h)}`, () => {
      const lines = region(gameplay(w, h), 'lines');
      const area = layoutLineArea(lines, 4, 4, settings);
      expect(area.lines).toHaveLength(4);
      expect(contains(lines, area.preview)).toBe(true);
      expect(area.preview.x + area.preview.w).toBeCloseTo(lines.x + lines.w, 6);
      for (const line of area.lines) {
        expect(contains(lines, line.row)).toBe(true);
        expect(line.startX).toBeGreaterThanOrEqual(lines.x);
        expect(line.endX).toBeLessThanOrEqual(area.preview.x + 1e-6);
        expect(line.y).toBeGreaterThan(line.row.y);
        expect(line.y).toBeLessThan(line.row.y + line.row.h);
        expect(line.pegs).toHaveLength(4);
        for (let i = 1; i < line.pegs.length; i += 1) {
          expect((line.pegs[i] ?? 0) - (line.pegs[i - 1] ?? 0)).toBeCloseTo(area.pegSpacing, 6);
        }
        expect((line.pegs[0] ?? 0) - line.startX).toBeCloseTo(area.pegSpacing / 2, 6);
      }
      // Rows stack with no gaps or overlaps.
      for (let i = 1; i < area.lines.length; i += 1) {
        const above = area.lines[i - 1]?.row;
        const row = area.lines[i]?.row;
        expect(row?.y).toBeCloseTo((above?.y ?? 0) + (above?.h ?? 0), 6);
      }
    });
  }

  it('scales peg spacing with the region width', () => {
    const narrow = layoutLineArea(rect(0, 0, 300, 100), 2, 3, settings);
    const wide = layoutLineArea(rect(0, 0, 600, 100), 2, 3, settings);
    expect(wide.pegSpacing).toBeCloseTo(narrow.pegSpacing * 2, 6);
  });

  it('puts the preview on the left when left-handed', () => {
    const area = layoutLineArea(rect(100, 0, 400, 200), 2, 3, settings, true);
    expect(area.preview.x).toBe(100);
    expect(area.lines[0]?.startX).toBeGreaterThan(area.preview.x + area.preview.w - 1e-6);
  });

  it('copes with zero lines and a bad peg count', () => {
    const area = layoutLineArea(rect(0, 0, 200, 100), 0, 0, settings);
    expect(area.lines).toEqual([]);
    expect(area.pegSpacing).toBeGreaterThan(0);
  });
});
