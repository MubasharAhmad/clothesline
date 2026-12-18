// Safe area insets (RESPONSIVE.md section 3.2): read from CSS env(safe-area-inset-*)
// through a hidden probe element, re-read on every resize, with a ?insets= override.

import { type Insets, noInsets } from './insets';

/** Anything that can report the current insets; the browser probe or a test fake. */
export interface InsetProbe {
  read(): Insets;
}

function clean(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/** The insets the game should use: the override when set, otherwise the probe's values. */
export function readSafeArea(probe: InsetProbe, override?: Insets): Insets {
  const raw = override ?? probe.read();
  return {
    top: clean(raw.top),
    right: clean(raw.right),
    bottom: clean(raw.bottom),
    left: clean(raw.left),
  };
}

/**
 * A hidden element padded by env(safe-area-inset-*). Its computed padding is the
 * inset in CSS px; browsers without safe areas report 0.
 */
export function createCssInsetProbe(doc: Document): InsetProbe {
  const element = doc.createElement('div');
  element.setAttribute('aria-hidden', 'true');
  Object.assign(element.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '0',
    height: '0',
    visibility: 'hidden',
    pointerEvents: 'none',
    paddingTop: 'env(safe-area-inset-top, 0px)',
    paddingRight: 'env(safe-area-inset-right, 0px)',
    paddingBottom: 'env(safe-area-inset-bottom, 0px)',
    paddingLeft: 'env(safe-area-inset-left, 0px)',
  });
  doc.body.appendChild(element);
  const view = doc.defaultView;
  return {
    read(): Insets {
      if (view === null) return { ...noInsets };
      const style = view.getComputedStyle(element);
      return {
        top: parseFloat(style.paddingTop),
        right: parseFloat(style.paddingRight),
        bottom: parseFloat(style.paddingBottom),
        left: parseFloat(style.paddingLeft),
      };
    },
  };
}
