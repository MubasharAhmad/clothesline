import type { ArtConfig } from '@config/index';
import type { GameObjects } from 'phaser';
import { hex } from '../assets/palette';
import type { LineSlotGeometry } from '../model/placement';

// The frost on a frozen line (FEATURES 5.2, PLAN 7.5): a band of ice along the rope with a frost
// flake in the middle, and one pip per item still to hang on other lines before it thaws.

const pipGap = 1.8;

/** Draws (or hides, for a line without frost) a slot's frost parts. */
export function drawFrost(
  ice: GameObjects.Graphics,
  flake: GameObjects.Image,
  g: LineSlotGeometry,
  left: number,
  total: number,
  art: ArtConfig,
): void {
  ice.clear();
  const frozen = left > 0;
  ice.setVisible(frozen);
  flake.setVisible(frozen);
  if (!frozen) return;
  const colour = hex(art.pieces.frostColour);
  const bandH = Math.max(6, g.itemSize * 0.25);
  ice
    .fillStyle(colour, art.pieces.frostAlpha)
    .fillRoundedRect(g.startX, g.ropeY - bandH / 2, g.endX - g.startX, bandH, bandH / 2);
  const side = Math.min(g.itemSize * 0.7, g.row.h * 0.5);
  const centre = (g.startX + g.endX) / 2;
  const flakeY = g.ropeY + side * 0.75;
  flake.setPosition(centre, flakeY).setDisplaySize(side, side).setTint(colour);
  const radius = Math.max(2, side * 0.09);
  const width = (total - 1) * radius * 2 * pipGap;
  for (let i = 0; i < total; i++) {
    ice
      .fillStyle(colour, i < left ? 1 : 0.3)
      .fillCircle(centre - width / 2 + i * radius * 2 * pipGap, flakeY + side * 0.65, radius);
  }
}
