import type { ArtConfig } from '@config/index';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../../assets/frames';
import { hex } from '../../assets/palette';
import type { BoardModel } from '../../model/boardModel';
import type { BoardGeometry } from '../../model/placement';
import { depth } from '../depths';

// The wash tub beside the basket (FEATURES 5.2, PLAN 6.6): a tub frame, and one pip per move
// the item in it needs; pips fill as moves go by, and all glow once the item is clean.

const pipShare = 0.12;
const pipGapShare = 0.06;
const pipEmptyAlpha = 0.35;

export class TubView {
  private readonly art: ArtConfig;
  private readonly washMoves: number;
  private readonly tub: GameObjects.Image;
  private readonly pips: GameObjects.Graphics;
  private frame: Rect | undefined;

  constructor(scene: Scene, art: ArtConfig, washMoves: number) {
    this.art = art;
    this.washMoves = washMoves;
    this.tub = scene.add
      .image(0, 0, placeholderAtlas, partFrames.tub)
      .setDepth(depth.parts)
      .setName('washTub')
      .setVisible(false);
    this.pips = scene.add.graphics().setDepth(depth.pegs);
  }

  /** The tub frame as drawn now, or undefined in a level without one (tests and taps). */
  get rect(): Rect | undefined {
    return this.frame;
  }

  /** Pips filled now, for tests. */
  filled(model: BoardModel): number {
    return model.tub === null ? 0 : this.washMoves - model.tub.movesLeft;
  }

  draw(model: BoardModel, geom: BoardGeometry): void {
    const r = geom.tubSlot;
    this.frame = r;
    this.pips.clear();
    if (r === undefined) {
      this.tub.setVisible(false);
      return;
    }
    this.tub
      .setVisible(true)
      .setPosition(r.x + r.w / 2, r.y + r.h / 2)
      .setDisplaySize(r.w, r.h)
      .setTint(hex(this.art.slotColour));
    const size = r.w * pipShare;
    const gap = r.w * pipGapShare;
    const total = this.washMoves * size + (this.washMoves - 1) * gap;
    const filled = this.filled(model);
    const clean = model.tub?.movesLeft === 0;
    for (let i = 0; i < this.washMoves; i++) {
      const on = i < filled;
      this.pips
        .fillStyle(
          hex(clean ? this.art.fx.glintColour : this.art.pieces.mudColour),
          on ? 1 : pipEmptyAlpha,
        )
        .fillCircle(
          r.x + (r.w - total) / 2 + i * (size + gap) + size / 2,
          r.y + r.h - size,
          size / 2,
        );
    }
  }
}
