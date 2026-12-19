import { clampFontSize, fitText, type MeasureText, wrapSlack } from '@layout/index';
import { describe, expect, it } from 'vitest';

const sizes = { minSize: 14, maxSize: 48 };
const charWidth = 0.5;
const lineHeight = 1.2;

// Each character is half the font size wide; wrapping breaks at spaces.
const measure: MeasureText = (text, fontSize, wrapWidth) => {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (wrapWidth !== undefined && line !== '' && next.length * fontSize * charWidth > wrapWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  lines.push(line);
  const longest = Math.max(...lines.map((entry) => entry.length));
  return { width: longest * fontSize * charWidth, height: lines.length * fontSize * lineHeight };
};

describe('clampFontSize', () => {
  it('keeps sizes between 14 and 48', () => {
    expect(clampFontSize(10, sizes)).toBe(14);
    expect(clampFontSize(20, sizes)).toBe(20);
    expect(clampFontSize(60, sizes)).toBe(48);
  });
});

describe('fitText', () => {
  it('keeps the wanted size when the text fits', () => {
    const fit = fitText('Play', 32, { width: 200, height: 60 }, sizes, measure);
    expect(fit).toMatchObject({ fontSize: 32, fits: true });
    expect(fit.wrapWidth).toBeUndefined();
  });

  it('shrinks before wrapping', () => {
    // 20 characters: fits 200 px at 20 px (200 wide), not at 32.
    const fit = fitText('Please make it big!!', 32, { width: 200, height: 60 }, sizes, measure);
    expect(fit).toMatchObject({ fontSize: 20, fits: true });
    expect(fit.wrapWidth).toBeUndefined();
  });

  it('wraps at the minimum size when shrinking is not enough', () => {
    const text = 'Please make the window a little bigger so everything fits';
    const fit = fitText(text, 16, { width: 150, height: 200 }, sizes, measure);
    expect(fit.fontSize).toBe(14);
    expect(fit.wrapWidth).toBe(150 - wrapSlack);
    expect(fit.size.width).toBeLessThanOrEqual(150);
    expect(fit.fits).toBe(true);
  });

  it('reports text that cannot fit even wrapped', () => {
    const text = 'one two three four five six seven eight nine ten';
    const fit = fitText(text, 16, { width: 60, height: 20 }, sizes, measure);
    expect(fit.fits).toBe(false);
  });

  it('starts from the clamped size for huge wanted sizes', () => {
    expect(fitText('Hi', 500, { width: 1000, height: 1000 }, sizes, measure).fontSize).toBe(48);
  });
});
