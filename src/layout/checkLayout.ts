// The layout rules every spec must meet (RESPONSIVE.md sections 1 and 4). Used by
// unit tests, the debug overlay and the browser layout report.

import { bottom, contains, epsilon, overlaps, type Rect } from './rect';
import type { LayoutSettings, LayoutSpec, RegionName } from './types';

/** Share of the screen height above which main buttons must sit in portrait (bottom 60%). */
export const mainReachTop = 0.4;

/** Returns a list of broken rules; empty when the layout is fine. */
export function checkLayout(spec: LayoutSpec, settings: LayoutSettings): string[] {
  const problems: string[] = [];
  const regions = Object.entries(spec.regions) as [RegionName, Rect][];

  for (const [name, region] of regions) {
    if (!contains(spec.content, region)) problems.push(`region ${name} leaves the safe area`);
    if (region.w <= epsilon || region.h <= epsilon) problems.push(`region ${name} is empty`);
  }
  for (let i = 0; i < regions.length; i++) {
    for (let j = i + 1; j < regions.length; j++) {
      const a = regions[i];
      const b = regions[j];
      if (a !== undefined && b !== undefined && overlaps(a[1], b[1])) {
        problems.push(`regions ${a[0]} and ${b[0]} overlap`);
      }
    }
  }

  const min = settings.minButtonSize - epsilon;
  spec.buttons.forEach((button, i) => {
    if (button.rect.w < min || button.rect.h < min)
      problems.push(`button ${button.id} is under the minimum size`);
    if (!contains(spec.content, button.rect))
      problems.push(`button ${button.id} leaves the safe area`);
    for (const other of spec.buttons.slice(i + 1)) {
      if (overlaps(button.rect, other.rect))
        problems.push(`buttons ${button.id} and ${other.id} overlap`);
    }
    if (spec.mode === 'portrait' && button.reach === 'main') {
      if (button.rect.y < spec.viewport.h * mainReachTop - epsilon) {
        problems.push(`button ${button.id} is above the bottom 60%`);
      }
    }
    if (bottom(button.rect) > bottom(spec.viewport) + epsilon)
      problems.push(`button ${button.id} is off screen`);
  });
  return problems;
}
