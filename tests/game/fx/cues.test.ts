import { soundCues } from '@game/fx/cues';
import { soundKeys } from '@services/audio/sounds';
import { describe, expect, it } from 'vitest';

// Step 4.8: every sound has a visual cue (FEATURES 20, sound not required).

describe('sound cues', () => {
  it('names a visual effect for every sound', () => {
    expect(Object.keys(soundCues).sort()).toEqual([...soundKeys].sort());
    for (const key of soundKeys) expect(soundCues[key]).toMatch(/^[a-z]+\.[a-z]+$/);
  });
});
