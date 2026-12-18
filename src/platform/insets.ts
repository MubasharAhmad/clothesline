/** Safe area insets in CSS px: the space taken by notches, rounded corners and system bars. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const noInsets: Readonly<Insets> = { top: 0, right: 0, bottom: 0, left: 0 };

/** Reads `t,r,b,l` (as in `?insets=47,0,34,0`); returns undefined for anything else. */
export function parseInsets(raw: string): Insets | undefined {
  const parts = raw.split(',').map((part) => Number(part.trim()));
  if (parts.length !== 4 || raw.trim() === '') return undefined;
  if (parts.some((value) => !Number.isFinite(value) || value < 0)) return undefined;
  const [top = 0, right = 0, bottom = 0, left = 0] = parts;
  return { top, right, bottom, left };
}
