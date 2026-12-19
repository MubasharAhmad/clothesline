// Text fitting (RESPONSIVE.md section 5): shrink to fit down to the minimum
// size, then wrap. Measuring is passed in, so this stays pure and testable.

export interface TextSize {
  width: number;
  height: number;
}

/** Measures `text` at `fontSize` CSS px, wrapped at `wrapWidth` when given. */
export type MeasureText = (text: string, fontSize: number, wrapWidth?: number) => TextSize;

export interface TextSizes {
  /** Smallest size any text may use (14 CSS px). */
  minSize: number;
  /** Largest size any text may use (48 CSS px). */
  maxSize: number;
}

export interface TextFit {
  fontSize: number;
  /** Set when the text had to wrap at the minimum size. */
  wrapWidth?: number;
  size: TextSize;
  /** False when even wrapped at the minimum size the text is taller than the box. */
  fits: boolean;
}

/** Clamps a wanted size (already multiplied by the text scale) to the allowed range. */
export function clampFontSize(wanted: number, sizes: TextSizes): number {
  return Math.min(Math.max(wanted, sizes.minSize), sizes.maxSize);
}

/**
 * Wrapped text is wrapped this many CSS px inside the box: a text canvas rounds its width up to
 * whole device pixels, so a line wrapped at exactly the box width can measure a fraction wider.
 */
export const wrapSlack = 2;

function within(size: TextSize, box: TextSize): boolean {
  return size.width <= box.width && size.height <= box.height;
}

/**
 * Picks the largest whole font size from `wanted` down to the minimum at which
 * the text fits the box on its natural lines; if none does, wraps it just inside the box
 * width at the minimum size.
 */
export function fitText(
  text: string,
  wanted: number,
  box: TextSize,
  sizes: TextSizes,
  measure: MeasureText,
): TextFit {
  const start = Math.floor(clampFontSize(wanted, sizes));
  for (let fontSize = start; fontSize >= sizes.minSize; fontSize -= 1) {
    const size = measure(text, fontSize);
    if (within(size, box)) return { fontSize, size, fits: true };
  }
  const fontSize = sizes.minSize;
  const wrapWidth = Math.max(1, box.width - wrapSlack);
  const size = measure(text, fontSize, wrapWidth);
  return { fontSize, wrapWidth, size, fits: within(size, box) };
}
