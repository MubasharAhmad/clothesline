import { readFileSync } from 'node:fs';
import { parseSpriteMap } from '@services/audio/WebAudioService';
import { soundKeys } from '@services/audio/sounds';
import { describe, expect, it } from 'vitest';
import { makeSounds } from '../../tools/audio/sounds.ts';
import { readWav, writeWav } from '../../tools/audio/wav.ts';

// Step 4.8: the committed audio sprite holds every sound effect, each audible,
// apart, and inside the file.

const dir = new URL('../../public/assets/placeholder/audio/', import.meta.url);
const wav = readWav(new Uint8Array(readFileSync(new URL('sfx.wav', dir))));
const map = parseSpriteMap(JSON.parse(readFileSync(new URL('sfx.json', dir), 'utf8')));

function rms(from: number, to: number): number {
  let sum = 0;
  for (let i = from; i < to; i += 1) sum += (wav.samples[i] ?? 0) ** 2;
  return Math.sqrt(sum / Math.max(1, to - from));
}

describe('placeholder audio sprite', () => {
  it('is 16-bit mono at the map rate', () => {
    expect({ rate: wav.rate, channels: wav.channels, bits: wav.bits }).toEqual({
      rate: map.sampleRate,
      channels: 1,
      bits: 16,
    });
  });

  it('has an audible slice for every sound, in order, without overlaps', () => {
    let end = 0;
    for (const key of soundKeys) {
      const { start, duration } = map.sounds[key];
      expect(start, key).toBeGreaterThanOrEqual(end);
      end = start + duration;
      const from = Math.round(start * wav.rate);
      const to = Math.round(end * wav.rate);
      expect(to, key).toBeLessThanOrEqual(wav.samples.length);
      expect(rms(from, to), key).toBeGreaterThan(0.02);
    }
  });

  it('makes the same sounds on every run', () => {
    const a = makeSounds(4);
    const b = makeSounds(4);
    for (const key of soundKeys) expect([...a[key]]).toEqual([...b[key]]);
  });

  it('writes WAV files that read back the same', () => {
    const sound = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const back = readWav(writeWav(sound, 8000));
    expect(back.rate).toBe(8000);
    [...sound].forEach((v, i) => {
      expect(back.samples[i]).toBeCloseTo(v, 3);
    });
  });
});
