import {
  firstLevelId,
  getLevel,
  levelIds,
  levelNumber,
  nextLevelId,
  playOrderIds,
} from '@game/levels';
import { loadConfig } from '@config/index';
import { boardRectToCss, computeLayout } from '@layout/index';
import { boardGeometry } from '@game/model/placement';
import { describe, expect, it } from 'vitest';

describe('bundled levels', () => {
  it('opens test levels by id', () => {
    expect(getLevel('test-basic')?.id).toBe('test-basic');
    expect(getLevel('nope')).toBeUndefined();
    expect(levelNumber('test-basic')).toBe(0);
  });

  it('lists every bundled level, play order first', () => {
    const ids = levelIds();
    expect(ids.slice(0, playOrderIds().length)).toEqual(playOrderIds());
    expect(ids).toContain('test-basic');
    for (const id of ids) expect(getLevel(id)?.id).toBe(id);
  });

  it('plays the dev levels in order and starts again after the last', () => {
    const ids = playOrderIds();
    expect(firstLevelId()).toBe(ids[0] ?? 'test-basic');
    ids.forEach((id, index) => {
      expect(levelNumber(id)).toBe(index + 1);
      expect(nextLevelId(id)).toBe(ids[(index + 1) % ids.length]);
    });
    expect(nextLevelId('test-basic')).toBe(firstLevelId());
  });

  it('has five dev levels with 2 to 4 colours, covers and basket use', () => {
    const levels = playOrderIds().map((id) => getLevel(id));
    expect(levels.map((level) => level?.id)).toEqual(['dev-1', 'dev-2', 'dev-3', 'dev-4', 'dev-5']);
    const colourCounts = levels.map((level) => level?.colours.length ?? 0);
    expect(Math.min(...colourCounts)).toBe(2);
    expect(Math.max(...colourCounts)).toBe(4);
    expect(levels.some((level) => (level?.items ?? []).some((item) => item.layer > 0))).toBe(true);
    expect(levels.some((level) => (level?.lines.length ?? 0) > (level?.activeLines ?? 0))).toBe(
      true,
    );
  });

  // RESPONSIVE.md 4.2: no item below 32 CSS px on the smallest viewports.
  for (const [width, height] of [
    [320, 480],
    [480, 320],
  ] as const) {
    it(`draws every dev level item at least 32 px at ${String(width)} x ${String(height)}`, () => {
      const settings = loadConfig().layout;
      const spec = computeLayout(
        {
          width,
          height,
          insets: { top: 0, right: 0, bottom: 0, left: 0 },
          leftHanded: false,
          largeText: false,
          screen: 'gameplay',
        },
        settings,
      );
      for (const id of playOrderIds()) {
        const level = getLevel(id);
        if (level === undefined) continue;
        const geom = boardGeometry(
          level.board,
          level.activeLines,
          level.basketSlots,
          spec,
          settings,
        );
        for (const item of level.items) {
          const r = boardRectToCss(geom.fit, item);
          expect(Math.min(r.w, r.h), `${id} ${item.id}`).toBeGreaterThanOrEqual(32);
        }
      }
    });
  }
});
