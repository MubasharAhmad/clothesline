// Display setup (decision D4 in docs/DECISIONS.md): the canvas backing store is
// CSS size × render scale device pixels, its CSS size is the viewport, and each
// scene's main camera is zoomed by the render scale. Game objects are placed in
// CSS px and never multiply by devicePixelRatio themselves.

import type { Cameras, Game } from 'phaser';
import type { Viewport } from './viewport';

export interface DisplaySize {
  /** Viewport width in CSS px. */
  cssWidth: number;
  /** Viewport height in CSS px. */
  cssHeight: number;
  /** Device pixels per CSS px used for the canvas backing store. */
  renderScale: number;
}

/** Render scale = min(devicePixelRatio, maxRenderScale), unless a test forces it (`?scale=`). */
export function renderScaleFor(
  devicePixelRatio: number,
  maxRenderScale: number,
  forced?: number,
): number {
  if (forced !== undefined) return forced;
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(ratio, maxRenderScale);
}

/** Backing store size in whole device pixels. */
export function backingSize(display: DisplaySize): { width: number; height: number } {
  return {
    width: Math.max(1, Math.round(display.cssWidth * display.renderScale)),
    height: Math.max(1, Math.round(display.cssHeight * display.renderScale)),
  };
}

/** Camera zoom per axis: device pixels per CSS px after rounding the backing size. */
export function cameraZoom(display: DisplaySize): { x: number; y: number } {
  const backing = backingSize(display);
  return {
    x: backing.width / Math.max(1, display.cssWidth),
    y: backing.height / Math.max(1, display.cssHeight),
  };
}

const displayKey = 'display';

/** Game event emitted with the new Viewport after the canvas changed; scenes re-fit and re-lay out. */
export const displayChangedEvent = 'display-changed';

/** The current viewport (size, render scale and insets), stored by applyDisplay. */
export function getDisplay(game: Game): Viewport {
  const value: unknown = game.registry.get(displayKey);
  if (value === undefined) throw new Error('Display is not set up yet; call applyDisplay first.');
  // Safe: only applyDisplay writes this key.
  return value as Viewport;
}

/**
 * Resizes the canvas: backing store in device pixels, CSS size in CSS px.
 * Phaser's NONE scale mode leaves the CSS size to us; refresh() then works out
 * the pointer scale from the canvas's real on-page size.
 */
export function applyDisplay(game: Game, display: Viewport): void {
  const backing = backingSize(display);
  game.registry.set(displayKey, { ...display, insets: { ...display.insets } });
  game.scale.resize(backing.width, backing.height);
  const style = game.canvas.style;
  style.width = `${String(display.cssWidth)}px`;
  style.height = `${String(display.cssHeight)}px`;
  game.scale.refresh();
  game.events.emit(displayChangedEvent, getDisplay(game));
}

/** Points a scene camera at CSS px: world (0, 0) at the top left, zoomed by the render scale. */
export function fitCamera(camera: Cameras.Scene2D.Camera, display: DisplaySize): void {
  const backing = backingSize(display);
  const zoom = cameraZoom(display);
  camera.setSize(backing.width, backing.height);
  camera.setOrigin(0, 0);
  camera.setZoom(zoom.x, zoom.y);
  camera.setScroll(0, 0);
}
