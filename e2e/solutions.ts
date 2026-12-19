// Winning tap orders for the levels the browser tests play, with seed 1.
// tests/game/solutions.test.ts checks each one still wins in the core.
export const solutions: Readonly<Record<string, readonly string[]>> = {
  'test-basic': ['b3', 'r3', 'b2', 'r1', 'b1', 'r2'],
  'test-queue': ['b3', 'r3', 'g3', 'r4', 'r5', 'r6', 'g1', 'r1', 'r2', 'g2', 'b1', 'b2'],
};

/** Tap orders that lose (the basket fills up), with seed 1. */
export const losses: Readonly<Record<string, readonly string[]>> = {
  'test-lose': ['g1', 'g2', 'g3', 'y1', 'y2'],
};
