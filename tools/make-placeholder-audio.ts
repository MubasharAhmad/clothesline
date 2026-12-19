// Makes the placeholder audio sprite (PLAN step 4.8): `npm run audio:placeholder`.
// Writes public/assets/placeholder/audio/sfx.wav and sfx.json. The output is the
// same on every run, so a changed file always means a changed sound.

import { mkdirSync, writeFileSync } from 'node:fs';
import { soundKeys } from '../src/services/audio/sounds.ts';
import { makeSounds } from './audio/sounds.ts';
import { sampleRate } from './audio/synth.ts';
import { writeWav } from './audio/wav.ts';

const seed = 4;
/** Silence between sounds, so a slice never catches the start of the next. */
const gapSeconds = 0.1;
const outDir = new URL('../public/assets/placeholder/audio/', import.meta.url);

const sounds = makeSounds(seed);
const gap = Math.round(gapSeconds * sampleRate);
const total = soundKeys.reduce((sum, key) => sum + sounds[key].length + gap, 0);
const sprite = new Float32Array(total);
const map: Record<string, { start: number; duration: number }> = {};
let at = 0;
for (const key of soundKeys) {
  const sound = sounds[key];
  sprite.set(sound, at);
  map[key] = {
    start: Number((at / sampleRate).toFixed(5)),
    duration: Number((sound.length / sampleRate).toFixed(5)),
  };
  at += sound.length + gap;
}
mkdirSync(outDir, { recursive: true });
writeFileSync(new URL('sfx.wav', outDir), writeWav(sprite, sampleRate));
writeFileSync(
  new URL('sfx.json', outDir),
  `${JSON.stringify({ sampleRate, sounds: map }, null, 2)}\n`,
);
console.log(
  `Placeholder audio: ${String(soundKeys.length)} sounds, ${(total / sampleRate).toFixed(2)} s`,
);
