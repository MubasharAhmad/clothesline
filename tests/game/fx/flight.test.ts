import { arcLift, arcRect } from '@game/fx/flight';
import { describe, expect, it } from 'vitest';

// Step 4.1: the arc path the flight tween follows.

const settings = { arcShare: 0.3, minArc: 24, maxArc: 160 };
const from = { x: 0, y: 400, w: 60, h: 60 };
const to = { x: 300, y: 100, w: 40, h: 40 };

describe('arc flight path', () => {
  it('starts where the item is and ends on its target', () => {
    expect(arcRect(from, to, 0, 50)).toEqual(from);
    const end = arcRect(from, to, 1, 50);
    for (const key of ['x', 'y', 'w', 'h'] as const) expect(end[key]).toBeCloseTo(to[key]);
  });

  it('rises above the straight path in the middle', () => {
    const middle = arcRect(from, to, 0.5, 80);
    const straightY = (from.y + from.h / 2 + to.y + to.h / 2) / 2;
    expect(middle.y + middle.h / 2).toBeLessThan(straightY - 40);
    expect(middle.w).toBeCloseTo(50);
  });

  it('keeps the arc height inside its limits', () => {
    expect(arcLift(from, from, settings)).toBe(settings.minArc);
    const far = { ...to, x: 3000, y: -2000 };
    expect(arcLift(from, far, settings)).toBe(settings.maxArc);
    const mid = arcLift(from, to, settings);
    expect(mid).toBeCloseTo(Math.hypot(320 - 30, 430 - 120) * 0.3);
  });

  it('moves steadily along the path without jumps', () => {
    let previous = arcRect(from, to, 0, 60);
    for (let i = 1; i <= 50; i += 1) {
      const next = arcRect(from, to, i / 50, 60);
      expect(Math.hypot(next.x - previous.x, next.y - previous.y)).toBeLessThan(25);
      previous = next;
    }
  });
});
