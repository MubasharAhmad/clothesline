import {
  checkSaveData,
  migrateSave,
  NewerSaveError,
  newSaveData,
  SaveFormatError,
  saveDataVersion,
} from '@meta/save/index';
import { initialSettings } from '@meta/settings';
import { describe, expect, it } from 'vitest';

// Step 9.2: one save model with a version and a migration chain.

const settings = initialSettings({ reducedMotion: false, leftHanded: true, largeText: false });

/** A version 1 save: what Phase 8 kept for the session. */
const v1 = {
  version: 1,
  progress: { level: 4, played: 5, won: 3, winStreak: 2, stars: { '1': 3, '2': 2, '3': 1 } },
  coins: 60,
  introsSeen: ['faceDown', 'sockPair'],
  settings: {
    sound: false,
    music: true,
    haptics: true,
    patterns: true,
    reducedMotion: true,
    leftHanded: false,
    largeText: true,
  },
};

describe('save model', () => {
  it('starts a new player at level 1 with the given settings', () => {
    const save = newSaveData(settings);
    expect(save.version).toBe(saveDataVersion);
    expect(save.progress.level).toBe(1);
    expect(save.settings.leftHanded).toBe(true);
    expect(save.resume).toBeNull();
    expect(checkSaveData(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('migrates a version 1 save to the current version', () => {
    const save = migrateSave(structuredClone(v1));
    expect(save.version).toBe(saveDataVersion);
    expect(save.progress).toEqual(v1.progress);
    expect(save.currencies.coins).toBe(60);
    expect(save.flags.introsSeen).toEqual(['faceDown', 'sockPair']);
    expect(save.settings).toEqual({ ...v1.settings, language: 'en' });
    expect(save.inventory).toEqual({});
    expect(save.timers).toEqual({});
    expect(save.display.renderScale).toBeNull();
    expect(save.resume).toBeNull();
  });

  it('passes a current save through unchanged', () => {
    const save = newSaveData(settings);
    save.progress.level = 7;
    save.resume = { levelId: 'dev-2', number: 7, game: '{"version":3}' };
    expect(migrateSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('refuses a save from a newer game, so it is never written over', () => {
    expect(() => migrateSave({ ...newSaveData(settings), version: saveDataVersion + 1 })).toThrow(
      NewerSaveError,
    );
  });

  it.each([
    ['not an object', 'save'],
    ['no version', { progress: {} }],
    ['version 0', { version: 0 }],
    ['a missing field', { ...v1, coins: undefined }],
    ['a wrong type', { ...v1, coins: 'lots' }],
    ['negative coins', { ...v1, coins: -5 }],
    ['an unknown field', { ...newSaveData(settings), extra: 1 }],
    ['stars above 3', { ...v1, progress: { ...v1.progress, stars: { '1': 4 } } }],
    ['a bad level number in stars', { ...v1, progress: { ...v1.progress, stars: { x: 1 } } }],
  ])('rejects a save with %s', (_name, value) => {
    expect(() => migrateSave(value)).toThrow(SaveFormatError);
  });
});
