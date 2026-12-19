import { LineSway } from '@game/fx/lineFx';
import { Motion } from '@game/fx/motion';
import type { ItemView } from '@game/views/ItemView';
import { describe, expect, it } from 'vitest';

// Step 4.2: clothes sway on their lines, and stop under reduced motion.

class FakeView {
  swing = 0;
  setSwing(angle: number): void {
    this.swing = angle;
  }
}

function setup(setting: 'full' | 'reduced' = 'full') {
  const views = new Map(['a', 'b', 'c'].map((id) => [id, new FakeView()]));
  const motion = new Motion(setting);
  // Safe: LineSway only calls setSwing on its views.
  const sway = new LineSway(views as unknown as Map<string, ItemView>, motion, {
    angle: 0.07,
    periodMs: 2600,
  });
  return { views, motion, sway };
}

describe('line sway', () => {
  it('swings hanging items within the angle, out of step with each other', () => {
    const { views, sway, motion } = setup();
    sway.add('a');
    sway.add('b');
    sway.add('a');
    expect(motion.log.filter((record) => record.fx === 'line.sway')).toHaveLength(2);
    const seen = new Set<string>();
    for (let t = 0; t < 2600; t += 100) {
      sway.update(t);
      const a = views.get('a')?.swing ?? 0;
      const b = views.get('b')?.swing ?? 0;
      expect(Math.abs(a)).toBeLessThanOrEqual(0.07);
      seen.add((a - b).toFixed(3));
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(views.get('c')?.swing).toBe(0);
  });

  it('does not swing under reduced motion, and stops at once when switched', () => {
    const { views, sway, motion } = setup();
    sway.add('a');
    sway.update(500);
    expect(views.get('a')?.swing).not.toBe(0);
    motion.set('reduced');
    expect(views.get('a')?.swing).toBe(0);
    sway.update(900);
    expect(views.get('a')?.swing).toBe(0);
  });

  it('follows the items that hang now', () => {
    const { views, sway } = setup();
    sway.sync(['a', 'b']);
    sway.update(400);
    sway.sync(['b', 'c']);
    expect(sway.ids.sort()).toEqual(['b', 'c']);
    expect(views.get('a')?.swing).toBe(0);
    sway.remove('b');
    expect(sway.ids).toEqual(['c']);
    sway.destroy();
    expect(sway.ids).toEqual([]);
  });
});
