// Winning tap orders for the levels the browser tests play, with seed 1.
// tests/game/solutions.test.ts checks each one still wins in the core.
export const solutions: Readonly<Record<string, readonly string[]>> = {
  'dev-1': ['r1', 'b1', 'r2', 'b2', 'r3', 'b3'],
  'dev-2': ['r1', 'b1', 'y1', 'b2', 'y2', 'r2', 'y3', 'r3', 'b3'],
  'dev-3': ['o1', 'g1', 'p1', 'o2', 'g2', 'p2', 'o3', 'g3', 'p3'],
  'dev-4': ['p3', 'b3', 'p2', 'r1', 'b2', 't1', 'p1', 'r3', 'b1', 't3', 'r2', 't2'],
  'dev-5': ['b3', 'y1', 'r1', 'g2', 'y2', 'g3', 'r3', 'y3', 'b1', 'g1', 'r2', 'b2'],
  'test-basic': ['b3', 'r3', 'b2', 'r1', 'b1', 'r2'],
  // Four in the basket (the warning), then green dries, blue arrives and fills
  // from the basket and dries too (a double dry), and yellow takes the last one.
  'test-double': ['b1', 'b2', 'b3', 'y1', 'g1', 'g2', 'g3', 'r1', 'r2', 'r3', 'y2', 'y3'],
  'test-queue': ['b3', 'r3', 'g3', 'r4', 'r5', 'r6', 'g1', 'r1', 'r2', 'g2', 'b1', 'b2'],
  // Piece levels (Phase 6), from the solver.
  'piece-face-down': ['y3', 'b3', 'r3', 'r1', 'r2', 'g3', 'b1', 'y1', 'g1', 'b2', 'g2', 'y2'],
  'piece-big-towel': ['t4', 'y4', 'y1', 'p3', 't2', 'p1', 'p4', 't1', 'y2', 't3', 'p2', 'y3'],
  'piece-laundry-bag': [
    'g6',
    'r6',
    'g5',
    'b5',
    'b3',
    'g1',
    'b2',
    'r5',
    'r1',
    'g4',
    'b4',
    'r4',
    'b1',
    'r2',
    'g2',
    'r3',
    'g3',
  ],
  // p4, w3 and o2 are muddy: each is tapped once into the wash tub and once out of it.
  'piece-muddy': [
    'p4',
    'o4',
    'w4',
    'w1',
    'p4',
    'w3',
    'o1',
    'p1',
    'p2',
    'w3',
    'o2',
    'w2',
    'o3',
    'p3',
    'o2',
  ],
  'piece-two-tone': ['b3', 'y3', 'yr1', 'y1', 'r3', 'b1', 'r1', 'rb1', 'b2', 'y2', 'r2', 'by1'],
  'piece-sock-pair': ['b4', 'b5', 'p4', 'o3', 'p2', 'p1', 'b1', 'o1', 'b2', 'o2', 'b3', 'p3'],
};

/** Tap orders that lose (the basket fills up), with seed 1. */
export const losses: Readonly<Record<string, readonly string[]>> = {
  'test-lose': ['g1', 'g2', 'g3', 'y1', 'y2'],
};
