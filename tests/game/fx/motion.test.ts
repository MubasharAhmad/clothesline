import { Motion, motionSettingFrom } from '@game/fx/motion';
import { describe, expect, it } from 'vitest';

// Step 4.9: one motion setting that every effect asks before it plays.

describe('motion setting', () => {
  it('plays the full version by default and logs it', () => {
    const motion = new Motion();
    const result = motion.pick(
      'sway',
      () => 'full',
      () => 'reduced',
    );
    expect(result).toBe('full');
    expect(motion.log).toEqual([{ fx: 'sway', path: 'full' }]);
  });

  it('switches every later effect to the reduced version when toggled', () => {
    const motion = new Motion();
    const heard: string[] = [];
    motion.onChange((setting) => heard.push(setting));
    motion.pick(
      'shake',
      () => 1,
      () => 0,
    );
    motion.set('reduced');
    expect(motion.reduced).toBe(true);
    const calls = ['shake', 'flash', 'sway'].map((fx) =>
      motion.pick(
        fx,
        () => 'moved',
        () => 'still',
      ),
    );
    expect(calls).toEqual(['still', 'still', 'still']);
    expect(motion.log.map((record) => record.path)).toEqual([
      'full',
      'reduced',
      'reduced',
      'reduced',
    ]);
    expect(heard).toEqual(['reduced']);
    motion.set('reduced');
    expect(heard).toEqual(['reduced']);
  });

  it('stops telling a listener once it unsubscribes', () => {
    const motion = new Motion();
    const heard: string[] = [];
    const stop = motion.onChange((setting) => heard.push(setting));
    stop();
    motion.set('reduced');
    expect(heard).toEqual([]);
  });

  it('keeps only the newest log records', () => {
    const motion = new Motion();
    for (let i = 0; i < 1000; i += 1) motion.record(`fx${String(i)}`);
    expect(motion.log.length).toBeLessThanOrEqual(400);
    expect(motion.log.at(-1)?.fx).toBe('fx999');
  });

  it('takes the page flag first, then the system preference', () => {
    expect(motionSettingFrom(undefined, false)).toBe('full');
    expect(motionSettingFrom(undefined, true)).toBe('reduced');
    expect(motionSettingFrom('full', true)).toBe('full');
    expect(motionSettingFrom('reduced', false)).toBe('reduced');
  });
});
