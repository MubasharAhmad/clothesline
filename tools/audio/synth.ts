// Small sound synthesis helpers for the placeholder sounds (PLAN step 4.8).
// Everything is plain maths on sample arrays; noise uses the seeded PRNG so
// the output is the same on every run.

import { Random } from '../../src/core/random.ts';

export const sampleRate = 22050;

export function samples(seconds: number): Float32Array {
  return new Float32Array(Math.round(seconds * sampleRate));
}

/** Adds a sine tone whose frequency slides from f0 to f1, shaped by an envelope. */
export function tone(
  out: Float32Array,
  start: number,
  seconds: number,
  f0: number,
  f1: number,
  level: number,
  envelope: (t: number) => number,
  harmonics: readonly number[] = [1],
): void {
  const first = Math.round(start * sampleRate);
  const count = Math.round(seconds * sampleRate);
  let phase = 0;
  for (let i = 0; i < count && first + i < out.length; i += 1) {
    const t = i / count;
    const f = f0 + (f1 - f0) * t;
    phase += (2 * Math.PI * f) / sampleRate;
    let v = 0;
    harmonics.forEach((weight, h) => {
      v += Math.sin(phase * (h + 1)) * weight;
    });
    out[first + i] = (out[first + i] ?? 0) + v * level * envelope(t);
  }
}

/**
 * Adds noise through a one-pole low-pass filter whose cutoff (0 to 1, share of
 * the sample rate) follows `cutoff(t)`, shaped by an envelope.
 */
export function noise(
  out: Float32Array,
  start: number,
  seconds: number,
  level: number,
  envelope: (t: number) => number,
  cutoff: (t: number) => number,
  random: Random,
): void {
  const first = Math.round(start * sampleRate);
  const count = Math.round(seconds * sampleRate);
  let low = 0;
  for (let i = 0; i < count && first + i < out.length; i += 1) {
    const t = i / count;
    const white = random.next() * 2 - 1;
    const a = Math.max(0.001, Math.min(1, cutoff(t)));
    low += (white - low) * a;
    out[first + i] = (out[first + i] ?? 0) + low * level * envelope(t);
  }
}

/** Fast attack, then an exponential fall. */
export function pluck(decay: number, attack = 0.01): (t: number) => number {
  return (t) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));
}

/** Rises and falls once (a soft swell). */
export function swell(t: number): number {
  return Math.sin(Math.PI * t) ** 2;
}

/** Scales a sound so its loudest sample is `peak`. */
export function normalise(sound: Float32Array, peak: number): Float32Array {
  let max = 0;
  for (const v of sound) max = Math.max(max, Math.abs(v));
  if (max === 0) return sound;
  return sound.map((v) => (v / max) * peak);
}

export { Random };
