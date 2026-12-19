import { parseUrlFlags } from '@platform/urlFlags';
import { describe, expect, it } from 'vitest';

describe('parseUrlFlags', () => {
  it('returns no flags for an empty address', () => {
    expect(parseUrlFlags('')).toEqual({ test: false });
  });

  it('reads scale, demo and test', () => {
    expect(parseUrlFlags('?scale=1.5&demo=grid&test')).toEqual({
      scale: 1.5,
      demo: 'grid',
      test: true,
    });
  });

  it('ignores a bad scale or demo name', () => {
    expect(parseUrlFlags('?scale=abc&demo=../x')).toEqual({ test: false });
    expect(parseUrlFlags('?scale=9')).toEqual({ test: false });
    expect(parseUrlFlags('?scale=0.1')).toEqual({ test: false });
  });

  it('reads the left-handed and large text switches', () => {
    expect(parseUrlFlags('?lefthanded&largetext')).toEqual({
      test: false,
      leftHanded: true,
      largeText: true,
    });
  });

  it('reads a debug overlay name and ignores a bad one', () => {
    expect(parseUrlFlags('?debug=layout')).toEqual({ test: false, debug: 'layout' });
    expect(parseUrlFlags('?debug=<x>')).toEqual({ test: false });
  });

  it('reads a test debounce only in test mode', () => {
    expect(parseUrlFlags('?test&debounce=1500')).toEqual({ test: true, debounceMs: 1500 });
    expect(parseUrlFlags('?debounce=1500')).toEqual({ test: false });
    expect(parseUrlFlags('?test&debounce=-1')).toEqual({ test: true });
    expect(parseUrlFlags('?test&debounce=9999')).toEqual({ test: true });
  });

  it('reads a level id and ignores a bad one', () => {
    expect(parseUrlFlags('?level=dev-1')).toEqual({ test: false, level: 'dev-1' });
    expect(parseUrlFlags('?level=../x')).toEqual({ test: false });
  });

  it('reads the motion setting and ignores a bad one', () => {
    expect(parseUrlFlags('?motion=reduced')).toEqual({ test: false, motion: 'reduced' });
    expect(parseUrlFlags('?motion=full')).toEqual({ test: false, motion: 'full' });
    expect(parseUrlFlags('?motion=wobbly')).toEqual({ test: false });
  });

  it('reads an animation speed only in test runs', () => {
    expect(parseUrlFlags('?test&animspeed=50')).toEqual({ test: true, animSpeed: 50 });
    expect(parseUrlFlags('?animspeed=50')).toEqual({ test: false });
    expect(parseUrlFlags('?test&animspeed=0')).toEqual({ test: true });
  });
});
