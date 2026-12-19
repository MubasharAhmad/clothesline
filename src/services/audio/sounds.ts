// Sound effect names (PLAN step 4.8, FEATURES 18.2). Shared by the audio tool
// (tools/make-placeholder-audio.ts) and the game. No runtime imports: Node
// runs the tool straight from these sources.

export const soundKeys = [
  'snap',
  'whoosh',
  'dry',
  'thump',
  'warning',
  'unfold',
  'win',
  'fail',
] as const;

export type SoundKey = (typeof soundKeys)[number];

/** Where each sound sits in the audio sprite, in seconds. */
export interface SpriteEntry {
  start: number;
  duration: number;
}

/** The sprite map file written next to the sprite. */
export interface SpriteMap {
  sampleRate: number;
  sounds: Record<SoundKey, SpriteEntry>;
}
