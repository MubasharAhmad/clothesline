// Pieces with an intro demo (introDemos.ts must have a builder for each, which the type system
// checks). Kept apart from the demos so tests can read it without Phaser.
export const introDemoNames = [
  'faceDown',
  'sockPair',
  'bigTowel',
  'laundryBag',
  'muddy',
  'twoTone',
  'bird',
  'cat',
  'knotted',
  'rack',
  'wind',
  'frost',
  'delicates',
  'hamper',
] as const;

export type IntroDemoName = (typeof introDemoNames)[number];
