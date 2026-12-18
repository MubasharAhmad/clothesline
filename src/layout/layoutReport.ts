// The runtime layout probe (RESPONSIVE.md section 10.1, check 3). Test builds
// gather the bounds of every visible interactive and text object into a report;
// this file checks it. Pure and with type-only imports, so the browser tests
// can import it directly.

import type { Rect } from './rect';
import type { LayoutMode, ScreenKind } from './types';

/** Allowed drift in CSS px: text bounds are measured from canvas pixels. */
export const reportTolerance = 1;

export interface ReportObject {
  /** Scene key and object name, for messages. */
  name: string;
  bounds: Rect;
}

export interface ReportText extends ReportObject {
  /** Box the text was fitted to, when it came from the text factory. */
  box?: Rect;
  /** False when the text factory could not fit it even at the minimum size. */
  fits?: boolean;
}

export interface LayoutReport {
  scene: string;
  mode: LayoutMode;
  screen: ScreenKind;
  viewport: Rect;
  safe: Rect;
  content: Rect;
  /** True while the "make the window bigger" panel covers the screen. */
  tooSmall: boolean;
  interactive: ReportObject[];
  texts: ReportText[];
}

function inside(outer: Rect, inner: Rect, tolerance: number): boolean {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    inner.x + inner.w <= outer.x + outer.w + tolerance &&
    inner.y + inner.h <= outer.y + outer.h + tolerance
  );
}

/**
 * Returns the broken rules; empty when the screen is fine. Interactive objects
 * must stay inside the content area (safe area minus margin), text must stay
 * inside the safe area and inside its box, and fitted text must fit. While the
 * too-small panel shows, only that panel is on screen and nothing is checked.
 */
export function checkLayoutReport(report: LayoutReport, tolerance = reportTolerance): string[] {
  if (report.tooSmall) return [];
  const problems: string[] = [];
  for (const object of report.interactive) {
    if (!inside(report.content, object.bounds, tolerance)) {
      problems.push(`${object.name} leaves the safe area`);
    }
  }
  for (const text of report.texts) {
    if (!inside(report.safe, text.bounds, tolerance)) {
      problems.push(`text ${text.name} is cut off by the screen edge`);
    }
    if (text.box !== undefined && !inside(text.box, text.bounds, tolerance)) {
      problems.push(`text ${text.name} spills out of its box`);
    }
    if (text.fits === false) problems.push(`text ${text.name} does not fit at the minimum size`);
  }
  return problems;
}
