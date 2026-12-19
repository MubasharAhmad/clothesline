import { firstLevelId, getLevel, levelNumber, nextLevelId, playOrderIds } from '@game/levels';
import { describe, expect, it } from 'vitest';

describe('bundled levels', () => {
  it('opens test levels by id', () => {
    expect(getLevel('test-basic')?.id).toBe('test-basic');
    expect(getLevel('nope')).toBeUndefined();
    expect(levelNumber('test-basic')).toBe(0);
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
});
