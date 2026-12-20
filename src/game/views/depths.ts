// Draw order on the gameplay screen. Pile items use their layer number (0 and
// up, below `parts`); everything else sits in these bands.
export const depth = {
  /** Pieces lying on top of the pile (a sleeping cat), over every pile layer. */
  onPile: 90,
  /** Items dropped on the mystery hamper (each newer one a stack step higher). */
  onHamper: 91,
  /** Depth between items stacked in one place. */
  stackStep: 0.01,
  /** Lines (rope, poles, tags), the basket and the preview. */
  parts: 100,
  /** Items hung on a line or waiting in the basket. */
  placed: 200,
  /** Pegs, drawn over the tops of hung items. */
  pegs: 250,
  /** Items flying between places. */
  flying: 300,
  /** Glints, puffs, confetti and coins. */
  effects: 400,
  /** Win and lose panels. */
  overlay: 1000,
  /** Confetti and flying coins, over the win panel. */
  celebration: 1100,
} as const;
