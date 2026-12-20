// Pieces shared by the save and move-log formats: the rule numbers' check, and the values that
// older files get for rule numbers they came before.

import { num } from './check';

/** The rule numbers a save or log holds (GameRules). */
export const rulesShape = {
  continueExtraSlots: num({ min: 0, integer: true }),
  threeStarBasketMax: num({ min: 0, integer: true }),
  washMoves: num({ min: 1, integer: true }),
  catLines: num({ min: 1, integer: true }),
  windMoves: num({ min: 1, integer: true }),
  frostItems: num({ min: 1, integer: true }),
};

/**
 * Rule numbers files from before Phase 7 lack. No such game had a sleeping cat, wind or a frozen
 * line, so the numbers are never used; they get the launch values.
 */
export const phase7Rules = { catLines: 2, windMoves: 8, frostItems: 3 } as const;
