// Board fitting (RESPONSIVE.md section 4.2): board units to CSS px, padded hit
// areas and the line area's rows and pegs. Pure maths, no Phaser.

import { centred, clamp, rect, type Rect } from './rect';
import type { LayoutSettings } from './types';

/** A board size in board units (same shape as the core's BoardSize). */
export interface BoardUnits {
  width: number;
  height: number;
}

/** How a board in board units sits inside a screen region. */
export interface BoardFit {
  /** CSS px per board unit (same on both axes, so the aspect is kept). */
  scale: number;
  /** Where the whole board lands, centred in the region, in CSS px. */
  rect: Rect;
}

/** Scales the board to fit the region, keeping its aspect, centred. */
export function fitBoard(board: BoardUnits, region: Rect): BoardFit {
  if (board.width <= 0 || board.height <= 0 || region.w <= 0 || region.h <= 0) {
    return { scale: 0, rect: centred(region, 0, 0) };
  }
  const scale = Math.min(region.w / board.width, region.h / board.height);
  return { scale, rect: centred(region, board.width * scale, board.height * scale) };
}

/** A point in board units to CSS px. */
export function boardToCss(fit: BoardFit, x: number, y: number): { x: number; y: number } {
  return { x: fit.rect.x + x * fit.scale, y: fit.rect.y + y * fit.scale };
}

/** A rectangle in board units to CSS px. */
export function boardRectToCss(fit: BoardFit, r: Rect): Rect {
  const at = boardToCss(fit, r.x, r.y);
  return rect(at.x, at.y, r.w * fit.scale, r.h * fit.scale);
}

/** A point in CSS px back to board units (for hit tests). */
export function cssToBoard(fit: BoardFit, x: number, y: number): { x: number; y: number } {
  if (fit.scale === 0) {
    return { x: 0, y: 0 };
  }
  return { x: (x - fit.rect.x) / fit.scale, y: (y - fit.rect.y) / fit.scale };
}

/** Grows a drawn rectangle around its centre so each side is at least `minSize`. */
export function padHitArea(drawn: Rect, minSize: number): Rect {
  const w = Math.max(drawn.w, minSize);
  const h = Math.max(drawn.h, minSize);
  return rect(drawn.x - (w - drawn.w) / 2, drawn.y - (h - drawn.h) / 2, w, h);
}

/** One washing line in CSS px. */
export interface LineSlot {
  /** Row of the line area this line owns. */
  row: Rect;
  /** Height of the rope. */
  y: number;
  /** Left and right pole positions. */
  startX: number;
  endX: number;
  /** Centre x of each peg, left to right. */
  pegs: number[];
}

/** The line area: one slot per active line and a box for the next-lines preview. */
export interface LineAreaLayout {
  lines: LineSlot[];
  preview: Rect;
  pegSpacing: number;
}

/**
 * Splits the line area into one row per active line plus a preview strip on
 * the right (on the left when left-handed). Line length and peg spacing scale
 * with the width; pegs sit in the middle of equal slots along the rope.
 */
export function layoutLineArea(
  area: Rect,
  lineCount: number,
  pegsPerLine: number,
  settings: LayoutSettings,
  leftHanded = false,
): LineAreaLayout {
  const lineArea = settings.lineArea;
  const previewW = area.w * lineArea.previewShare;
  const preview = leftHanded
    ? rect(area.x, area.y, previewW, area.h)
    : rect(area.x + area.w - previewW, area.y, previewW, area.h);
  const ropeArea = leftHanded
    ? rect(area.x + previewW, area.y, area.w - previewW, area.h)
    : rect(area.x, area.y, area.w - previewW, area.h);
  const poleInset = clamp(ropeArea.w * lineArea.poleInsetShare, 0, ropeArea.w / 2);
  const startX = ropeArea.x + poleInset;
  const endX = ropeArea.x + ropeArea.w - poleInset;
  const pegCount = Math.max(1, Math.floor(pegsPerLine));
  const pegSpacing = (endX - startX) / pegCount;
  const count = Math.max(0, Math.floor(lineCount));
  const rowH = count > 0 ? ropeArea.h / count : 0;
  const lines: LineSlot[] = [];
  for (let i = 0; i < count; i += 1) {
    const row = rect(ropeArea.x, ropeArea.y + i * rowH, ropeArea.w, rowH);
    const pegs: number[] = [];
    for (let p = 0; p < pegCount; p += 1) {
      pegs.push(startX + pegSpacing * (p + 0.5));
    }
    lines.push({ row, y: row.y + rowH * lineArea.ropeHeightShare, startX, endX, pegs });
  }
  return { lines, preview, pegSpacing };
}
