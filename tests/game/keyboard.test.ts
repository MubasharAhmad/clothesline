import { describe, expect, it } from 'vitest';
import { keyAction } from '../../src/game/input/Keyboard';

describe('keyAction', () => {
  it('maps the desktop shortcuts', () => {
    expect(keyAction('Escape', false)).toBe('pause');
    expect(keyAction('z', false)).toBe('undo');
    expect(keyAction('Z', true)).toBe('undo');
    expect(keyAction('Enter', false)).toBe('confirm');
    expect(keyAction(' ', false)).toBe('confirm');
    expect(keyAction('Tab', false)).toBe('focusNext');
    expect(keyAction('Tab', true)).toBe('focusBack');
    expect(keyAction('x', false)).toBeUndefined();
  });
});
