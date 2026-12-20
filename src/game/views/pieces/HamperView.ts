import type { ArtConfig } from '@config/index';
import { boardRectToCss, type Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../../assets/frames';
import { hex } from '../../assets/palette';
import type { BoardModel } from '../../model/boardModel';
import type { BoardGeometry } from '../../model/placement';
import { depth } from '../depths';

// The mystery hamper on the pile (FEATURES 5.2, PLAN 7.7): a wicker hamper with a question mark,
// and a row of dots under it, one for each item still inside. Each time a line dries an item pops
// out on top of it (the board places dropped items there); the newest one can be tapped.

/** Dots under the hamper, at most this many in a row. */
const dotColumns = 8;

export class HamperView {
  private readonly art: ArtConfig;
  private readonly image: GameObjects.Image;
  private readonly dots: GameObjects.Graphics;
  private area: Rect | undefined;

  constructor(scene: Scene, art: ArtConfig) {
    this.art = art;
    this.image = scene.add
      .image(0, 0, placeholderAtlas, partFrames.hamper)
      .setDepth(depth.onPile)
      .setName('mysteryHamper')
      .setVisible(false);
    this.dots = scene.add.graphics().setDepth(depth.onPile);
  }

  /** The hamper's rectangle as drawn now, or undefined in a level without one. */
  get rect(): Rect | undefined {
    return this.area;
  }

  draw(model: BoardModel, geom: BoardGeometry): void {
    this.dots.clear();
    const hamper = model.hamper;
    if (hamper === null) {
      this.area = undefined;
      this.image.setVisible(false);
      return;
    }
    const r = boardRectToCss(geom.fit, hamper.spot);
    this.area = r;
    const colour = hex(this.art.pieces.hamperColour);
    this.image
      .setVisible(true)
      .setPosition(r.x + r.w / 2, r.y + r.h / 2)
      .setDisplaySize(r.w, r.h)
      .setTint(colour);
    const cell = Math.min(r.w / dotColumns, r.h * 0.12);
    const shown = Math.min(hamper.left, dotColumns);
    const left = r.x + (r.w - cell * shown) / 2;
    for (let i = 0; i < shown; i++) {
      this.dots
        .fillStyle(colour, 1)
        .fillCircle(left + cell * (i + 0.5), r.y + r.h - cell * 0.5, cell * 0.32);
    }
  }
}
