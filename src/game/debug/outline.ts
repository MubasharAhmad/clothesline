import type { Rect } from '@layout/index';
import type { GameObjects } from 'phaser';

/**
 * Draws a rectangle's border as four filled strips. Filled rectangles are far
 * cheaper to render than stroked paths, which matters in the software
 * renderer the browser tests use.
 */
export function outline(
  graphics: GameObjects.Graphics,
  area: Rect,
  colour: number,
  width = 1,
): void {
  const w = Math.min(width, area.w / 2, area.h / 2);
  graphics.fillStyle(colour);
  graphics.fillRect(area.x, area.y, area.w, w);
  graphics.fillRect(area.x, area.y + area.h - w, area.w, w);
  graphics.fillRect(area.x, area.y + w, w, area.h - 2 * w);
  graphics.fillRect(area.x + area.w - w, area.y + w, w, area.h - 2 * w);
}
