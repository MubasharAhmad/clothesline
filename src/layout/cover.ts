// Background "cover" fitting (RESPONSIVE.md section 4): the art fills the
// whole viewport with no empty bars, crops at the edges, and keeps its
// central "keep" box on screen whenever the viewport is big enough for it.

import { clamp, rect, type Rect } from './rect';

export interface CoverArt {
  /** Art size in art units. */
  width: number;
  height: number;
  /** The part that should stay visible, in art units. */
  keep: Rect;
}

export interface CoverFit {
  /** CSS px per art unit. */
  scale: number;
  /** Where the whole art lands, in CSS px (it may stick out past the viewport). */
  rect: Rect;
}

/**
 * Scales the art so it covers the viewport, then shifts it so the keep box is
 * centred, without ever opening a gap at an edge.
 */
export function coverFit(art: CoverArt, viewport: Rect): CoverFit {
  if (art.width <= 0 || art.height <= 0) {
    return { scale: 0, rect: rect(viewport.x, viewport.y, 0, 0) };
  }
  const scale = Math.max(viewport.w / art.width, viewport.h / art.height);
  const w = art.width * scale;
  const h = art.height * scale;
  const keepCentreX = (art.keep.x + art.keep.w / 2) * scale;
  const keepCentreY = (art.keep.y + art.keep.h / 2) * scale;
  // Ideal offset centres the keep box; clamping keeps the art over every edge.
  const x = clamp(
    viewport.x + viewport.w / 2 - keepCentreX,
    viewport.x + viewport.w - w,
    viewport.x,
  );
  const y = clamp(
    viewport.y + viewport.h / 2 - keepCentreY,
    viewport.y + viewport.h - h,
    viewport.y,
  );
  return { scale, rect: rect(x, y, w, h) };
}
