// A small level that can't be won, for solver, bot and levels:check tests.

/** Green items cover everything and their line comes third: three must wait, but the basket holds two. */
export const unsolvableJson = {
  version: 1,
  id: 'unsolvable',
  difficulty: 'normal',
  colours: ['red', 'blue', 'green'],
  board: { width: 1000, height: 1000 },
  activeLines: 2,
  basketSlots: 2,
  lines: [
    { colour: 'red', pegs: 3 },
    { colour: 'blue', pegs: 3 },
    { colour: 'green', pegs: 3 },
  ],
  items: [
    ...['r1', 'r2', 'r3', 'b1', 'b2', 'b3'].map((id, i) => ({
      id,
      kind: 'tshirt',
      colour: id.startsWith('r') ? 'red' : 'blue',
      x: (i % 3) * 330,
      y: Math.floor(i / 3) * 400,
      w: 300,
      h: 300,
      layer: 0,
    })),
    ...['g1', 'g2', 'g3'].map((id) => ({
      id,
      kind: 'sock',
      colour: 'green',
      x: 0,
      y: 0,
      w: 1000,
      h: 1000,
      layer: 1,
    })),
  ],
};
