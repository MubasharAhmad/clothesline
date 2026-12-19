// The placeholder sound effects (PLAN step 4.8, FEATURES 18.2), made from sine
// tones and filtered noise. Phase 15 replaces them with recorded sounds.

import type { SoundKey } from '../../src/services/audio/sounds.ts';
import { noise, normalise, pluck, Random, samples, swell, tone } from './synth.ts';

const peak = 0.8;

type Maker = (random: Random) => Float32Array;

/** Clothespin snap: a bright click with a short wooden body. */
const snap: Maker = (random) => {
  const out = samples(0.09);
  noise(out, 0, 0.012, 0.9, pluck(0.003, 0.001), () => 0.9, random);
  tone(out, 0, 0.09, 2300, 1900, 0.5, pluck(0.12));
  tone(out, 0, 0.07, 900, 760, 0.35, pluck(0.15));
  return out;
};

/** Fabric whoosh: noise that brightens and fades as the item flies. */
const whoosh: Maker = (random) => {
  const out = samples(0.28);
  noise(out, 0, 0.28, 1, swell, (t) => 0.04 + 0.25 * Math.sin(Math.PI * t), random);
  return out;
};

/** Line drying: a warm three-note chime over a soft breeze. */
const dry: Maker = (random) => {
  const out = samples(1.0);
  noise(out, 0, 1.0, 0.25, swell, () => 0.05, random);
  [1046.5, 1318.5, 1568].forEach((f, index) => {
    tone(out, index * 0.08, 0.9 - index * 0.08, f, f, 0.4, pluck(0.25), [1, 0.25, 0.1]);
  });
  return out;
};

/** Basket drop: a soft, low wicker thump. */
const thump: Maker = (random) => {
  const out = samples(0.18);
  tone(out, 0, 0.18, 120, 70, 1, pluck(0.18, 0.005));
  noise(out, 0, 0.05, 0.4, pluck(0.2, 0.002), () => 0.15, random);
  return out;
};

/** Basket warning: two gentle falling beeps. */
const warning: Maker = () => {
  const out = samples(0.36);
  tone(out, 0, 0.15, 660, 660, 0.7, swell, [1, 0.2]);
  tone(out, 0.18, 0.15, 520, 520, 0.7, swell, [1, 0.2]);
  return out;
};

/** Unfold: a cloth rustle with a small rising tone. */
const unfold: Maker = (random) => {
  const out = samples(0.3);
  noise(out, 0, 0.3, 0.8, swell, (t) => 0.1 + 0.3 * t, random);
  tone(out, 0.05, 0.25, 420, 720, 0.3, swell);
  return out;
};

/** Win fanfare: a bright rising arpeggio. */
const win: Maker = () => {
  const out = samples(1.3);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, index) => {
    tone(out, index * 0.16, 1.3 - index * 0.16, f, f, 0.45, pluck(0.35), [1, 0.35, 0.12]);
  });
  return out;
};

/** Fail: three soft falling notes, gentle rather than harsh. */
const fail: Maker = () => {
  const out = samples(0.9);
  [392, 329.63, 261.63].forEach((f, index) => {
    tone(out, index * 0.22, 0.9 - index * 0.22, f, f * 0.98, 0.45, pluck(0.3, 0.03), [1, 0.15]);
  });
  return out;
};

const makers: Record<SoundKey, Maker> = { snap, whoosh, dry, thump, warning, unfold, win, fail };

/** Every placeholder sound, each normalised to the same peak. */
export function makeSounds(seed: number): Record<SoundKey, Float32Array> {
  const random = new Random(seed);
  const out: Partial<Record<SoundKey, Float32Array>> = {};
  for (const [key, make] of Object.entries(makers) as [SoundKey, Maker][]) {
    out[key] = normalise(make(random), peak);
  }
  // Safe: every key of makers was filled above, and makers covers every SoundKey.
  return out as Record<SoundKey, Float32Array>;
}
