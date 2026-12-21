import { describe, expect, it } from 'vitest';
import { firstScreen } from '../../src/game/flow/mainFlow';
import {
  isFirstLaunch,
  levelFailed,
  levelStarted,
  levelWon,
  newProgress,
} from '../../src/meta/progress';
import { initialSettings, withSetting } from '../../src/meta/settings';

describe('progress', () => {
  it('starts at level 1 on a first launch', () => {
    const progress = newProgress();
    expect(progress.level).toBe(1);
    expect(isFirstLaunch(progress)).toBe(true);
    expect(isFirstLaunch(levelStarted(progress))).toBe(false);
  });

  it('unlocks the next level on a win, keeps the best stars and counts the streak', () => {
    let progress = levelWon(levelStarted(newProgress()), 1, 2);
    expect(progress).toMatchObject({ level: 2, won: 1, winStreak: 1, stars: { 1: 2 } });
    progress = levelWon(progress, 1, 1);
    expect(progress).toMatchObject({ level: 2, won: 2, winStreak: 2, stars: { 1: 2 } });
    progress = levelWon(progress, 2, 3);
    expect(progress.level).toBe(3);
    progress = levelFailed(progress);
    expect(progress.winStreak).toBe(0);
    expect(progress.level).toBe(3);
  });
});

describe('first screen', () => {
  const fresh = newProgress();
  const played = levelStarted(fresh);

  it('opens level 1 straight away on a first launch, Home after that', () => {
    expect(firstScreen({}, fresh)).toBe('firstLevel');
    expect(firstScreen({}, played)).toBe('home');
  });

  it('lets the address ask for a level, a demo or Home', () => {
    expect(firstScreen({ level: 'dev-2' }, fresh)).toBe('level');
    expect(firstScreen({ demo: 'ui' }, fresh)).toBe('demo');
    expect(firstScreen({ home: true }, fresh)).toBe('home');
  });

  it('offers a level left in the middle before Home (step 9.4), after address flags', () => {
    expect(firstScreen({}, played, true)).toBe('resume');
    expect(firstScreen({ home: true }, played, true)).toBe('home');
    expect(firstScreen({ level: 'dev-2' }, played, true)).toBe('level');
  });
});

describe('settings', () => {
  it('starts with sound on and follows the flags for motion, left-handed and large text', () => {
    const settings = initialSettings({ reducedMotion: true, leftHanded: false, largeText: true });
    expect(settings).toMatchObject({
      sound: true,
      music: true,
      reducedMotion: true,
      leftHanded: false,
      largeText: true,
    });
    expect(withSetting(settings, 'sound', false).sound).toBe(false);
    expect(settings.sound).toBe(true);
  });
});
