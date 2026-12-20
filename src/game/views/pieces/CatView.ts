import type { ArtConfig } from '@config/index';
import { boardRectToCss, centred, type Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../../assets/frames';
import { hex } from '../../assets/palette';
import type { FxPiece } from '../../fx/lineFx';
import type { Motion } from '../../fx/motion';
import type { BoardModel } from '../../model/boardModel';
import type { BoardGeometry } from '../../model/placement';
import { depth } from '../depths';

// Sleeping cats on the pile (FEATURES 5.2, PLAN 7.1): a curled-up cat over the part of the pile
// it lies on (the items there are drawn darker by the pile view). When enough lines have dried
// it stretches, hops off upwards and is gone (a fade under reduced motion).

export class CatView {
  private readonly scene: Scene;
  private readonly art: ArtConfig;
  private readonly images: GameObjects.Image[] = [];

  constructor(scene: Scene, art: ArtConfig) {
    this.scene = scene;
    this.art = art;
  }

  /** Where each sleeping cat is drawn now (null for a cat that has left), for tests. */
  get rects(): (Rect | null)[] {
    return this.images.map((image) =>
      image.visible
        ? {
            x: image.x - image.displayWidth / 2,
            y: image.y - image.displayHeight / 2,
            w: image.displayWidth,
            h: image.displayHeight,
          }
        : null,
    );
  }

  /** The cat's picture inside the rectangle it lies on: square, as large as fits, at the bottom. */
  static catRect(area: Rect, scale: number): Rect {
    const side = Math.min(area.w, area.h) * scale;
    const r = centred(area, side, side);
    return { ...r, y: area.y + area.h - side - (area.h - side) * 0.15 };
  }

  draw(model: BoardModel, geom: BoardGeometry): void {
    model.cats.forEach((cat, index) => {
      const image = this.image(index);
      if (cat === null) {
        image.setVisible(false);
        return;
      }
      const r = CatView.catRect(boardRectToCss(geom.fit, cat), this.art.pieces.catSize);
      image
        .setVisible(true)
        .setAlpha(1)
        .setAngle(0)
        .setPosition(r.x + r.w / 2, r.y + r.h / 2)
        .setDisplaySize(r.w, r.h);
    });
    for (let i = model.cats.length; i < this.images.length; i++) this.images[i]?.setVisible(false);
  }

  /** The cat wakes: a stretch, then a hop up and away. */
  wake(index: number, duration: number, motion: Motion): FxPiece | undefined {
    const image = this.images[index];
    if (image?.visible !== true) return undefined;
    const { x, y, scaleX, scaleY } = image;
    const rise = image.displayHeight * 1.5;
    const tween = motion.pick(
      'cat.wake',
      () =>
        this.scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration,
          onUpdate: (counter) => {
            const t = counter.getValue() ?? 1;
            // First 40%: a stretch (wider, flatter); then a hop up and away.
            const stretch = t < 0.4 ? Math.sin((t / 0.4) * Math.PI) * 0.15 : 0;
            const hop = t < 0.4 ? 0 : (t - 0.4) / 0.6;
            image
              .setScale(scaleX * (1 + stretch), scaleY * (1 - stretch))
              .setPosition(x, y - rise * hop * hop)
              .setAngle(10 * hop)
              .setAlpha(1 - hop);
          },
        }),
      () => this.scene.tweens.add({ targets: image, alpha: 0, duration }),
    );
    return {
      tween,
      finish: () => {
        image.setVisible(false).setAlpha(1).setAngle(0).setScale(scaleX, scaleY).setPosition(x, y);
      },
    };
  }

  private image(index: number): GameObjects.Image {
    let image = this.images[index];
    if (image === undefined) {
      image = this.scene.add
        .image(0, 0, placeholderAtlas, partFrames.cat)
        .setDepth(depth.onPile)
        .setTint(hex(this.art.pieces.catColour))
        .setName(`cat:${String(index)}`);
      this.images[index] = image;
    }
    return image;
  }
}
