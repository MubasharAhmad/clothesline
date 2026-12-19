import { Pool } from '@game/fx/pool';
import { describe, expect, it } from 'vitest';

// Step 4.6: effects reuse pooled objects, so nothing new is made after warm-up.

interface Piece {
  id: number;
  shown: boolean;
}

function makePool() {
  let next = 0;
  return new Pool<Piece>(
    () => ({ id: (next += 1), shown: true }),
    (piece) => {
      piece.shown = false;
    },
  );
}

describe('object pool', () => {
  it('makes no new objects after warm-up, over many bursts', () => {
    const pool = makePool();
    pool.warm(40);
    expect(pool.created).toBe(40);
    for (let burst = 0; burst < 10; burst += 1) {
      const pieces = Array.from({ length: 40 }, () => pool.acquire());
      expect(new Set(pieces.map((piece) => piece.id)).size).toBe(40);
      expect(pool.active).toBe(40);
      for (const piece of pieces) pool.release(piece);
    }
    expect(pool.created).toBe(40);
    expect(pool.active).toBe(0);
  });

  it('hides objects as they come back, and grows only when empty', () => {
    const pool = makePool();
    pool.warm(1);
    const a = pool.acquire();
    a.shown = true;
    const b = pool.acquire();
    expect(pool.created).toBe(2);
    pool.release(a);
    expect(a.shown).toBe(false);
    expect(pool.acquire()).toBe(a);
    pool.release(b);
    pool.warm(1);
    expect(pool.created).toBe(2);
  });
});
