// Rectangle helpers for the layout engine. All values are CSS px.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Tolerance for comparing positions made from sums of fractions. */
export const epsilon = 1e-6;

export function rect(x: number, y: number, w: number, h: number): Rect {
  return { x, y, w: Math.max(0, w), h: Math.max(0, h) };
}

export function right(r: Rect): number {
  return r.x + r.w;
}

export function bottom(r: Rect): number {
  return r.y + r.h;
}

/** Shrinks a rectangle by the same amount on every side. */
export function inset(r: Rect, by: number): Rect {
  return rect(r.x + by, r.y + by, r.w - 2 * by, r.h - 2 * by);
}

/** True when the two rectangles share some area (touching edges don't count). */
export function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < right(b) - epsilon &&
    b.x < right(a) - epsilon &&
    a.y < bottom(b) - epsilon &&
    b.y < bottom(a) - epsilon
  );
}

/** True when `inner` lies fully inside `outer`. */
export function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x - epsilon &&
    inner.y >= outer.y - epsilon &&
    right(inner) <= right(outer) + epsilon &&
    bottom(inner) <= bottom(outer) + epsilon
  );
}

/** A box of the given size centred in `r`. */
export function centred(r: Rect, w: number, h: number): Rect {
  return rect(r.x + (r.w - w) / 2, r.y + (r.h - h) / 2, w, h);
}

/** Mirrors a rectangle left to right about the vertical line x = axis. */
export function mirror(r: Rect, axis: number): Rect {
  return rect(2 * axis - r.x - r.w, r.y, r.w, r.h);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}
