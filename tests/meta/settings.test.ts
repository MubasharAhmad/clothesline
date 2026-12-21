import { forcedSettings, initialSettings, settingsForSave } from '@meta/settings';
import { describe, expect, it } from 'vitest';

// Step 9.5: saved settings apply on start; page flags win for the session but are not saved.

const saved = {
  ...initialSettings({ reducedMotion: false, leftHanded: false, largeText: false }),
  sound: false,
};

describe('saved settings and page flags', () => {
  it('puts forced settings over the saved ones', () => {
    const inPlay = forcedSettings(saved, { leftHanded: true });
    expect(inPlay.leftHanded).toBe(true);
    expect(inPlay.sound).toBe(false);
  });

  it('saves the player choice, not the flag, for a forced setting', () => {
    const inPlay = { ...forcedSettings(saved, { largeText: true }), music: false };
    const toSave = settingsForSave(inPlay, saved, { largeText: true });
    expect(toSave.largeText).toBe(false);
    expect(toSave.music).toBe(false);
    expect(settingsForSave(inPlay, saved, {})).toEqual(inPlay);
  });
});
