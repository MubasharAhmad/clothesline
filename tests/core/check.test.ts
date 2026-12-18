import { CheckError, nullable, num, record, str } from '@core/check';
import { describe, expect, it } from 'vitest';

describe('core checks', () => {
  it('allows null with nullable', () => {
    const check = nullable(str());
    expect(check(null, 'x')).toBeNull();
    expect(check('a', 'x')).toBe('a');
    expect(() => check(3, 'x')).toThrow('x must be a string, got 3');
  });

  it('checks every value of a record', () => {
    const check = record(num());
    expect(check({ a: 1, b: 2 }, 'r')).toEqual({ a: 1, b: 2 });
    expect(() => check({ a: 'one' }, 'r')).toThrow('r.a must be a number');
    expect(() => check([1], 'r')).toThrow(CheckError);
  });

  it('checks number limits', () => {
    expect(() => num({ max: 2 })(3, 'n')).toThrow('n must be a number, at most 2, got 3');
    expect(() => num()(Number.NaN, 'n')).toThrow(CheckError);
  });
});
