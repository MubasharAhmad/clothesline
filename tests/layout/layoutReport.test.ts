import { describe, expect, it } from 'vitest';
import { checkLayoutReport, type LayoutReport } from '@layout/layoutReport';

function report(overrides: Partial<LayoutReport> = {}): LayoutReport {
  return {
    scene: 'Demo',
    mode: 'portrait',
    screen: 'gameplay',
    viewport: { x: 0, y: 0, w: 390, h: 844 },
    safe: { x: 0, y: 47, w: 390, h: 763 },
    content: { x: 8, y: 55, w: 374, h: 747 },
    tooSmall: false,
    interactive: [],
    texts: [],
    ...overrides,
  };
}

describe('checkLayoutReport', () => {
  it('passes a screen with everything inside', () => {
    expect(
      checkLayoutReport(
        report({
          interactive: [{ name: 'Demo/button:pause', bounds: { x: 8, y: 55, w: 44, h: 44 } }],
          texts: [
            {
              name: 'Demo/title',
              bounds: { x: 20, y: 100, w: 200, h: 30 },
              box: { x: 10, y: 90, w: 300, h: 50 },
              fits: true,
            },
          ],
        }),
      ),
    ).toEqual([]);
  });

  it('allows a pixel of drift from measured text', () => {
    const texts = [{ name: 'Demo/edge', bounds: { x: -0.6, y: 46.5, w: 391, h: 20 } }];
    expect(checkLayoutReport(report({ texts }))).toEqual([]);
  });

  it('reports interactive objects outside the content area', () => {
    const interactive = [{ name: 'Demo/button:pause', bounds: { x: 2, y: 55, w: 44, h: 44 } }];
    expect(checkLayoutReport(report({ interactive }))).toEqual([
      'Demo/button:pause leaves the safe area',
    ]);
  });

  it('reports text cut off by the notch, spilling out of its box, or not fitting', () => {
    const texts = [
      { name: 'Demo/top', bounds: { x: 10, y: 20, w: 100, h: 20 } },
      {
        name: 'Demo/long',
        bounds: { x: 10, y: 100, w: 300, h: 20 },
        box: { x: 10, y: 100, w: 200, h: 40 },
        fits: false,
      },
    ];
    expect(checkLayoutReport(report({ texts }))).toEqual([
      'text Demo/top is cut off by the screen edge',
      'text Demo/long spills out of its box',
      'text Demo/long does not fit at the minimum size',
    ]);
  });

  it('checks nothing while the too-small panel covers the screen', () => {
    const interactive = [{ name: 'Demo/panel', bounds: { x: 0, y: 0, w: 390, h: 844 } }];
    expect(checkLayoutReport(report({ tooSmall: true, interactive }))).toEqual([]);
  });
});
