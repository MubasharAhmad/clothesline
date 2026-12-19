import type { ArtConfig } from '@config/index';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { itemFrame, partFrames, patternFrame, placeholderAtlas } from '../assets/frames';
import { colourLook, hex, shade } from '../assets/palette';
import type { ItemInfo } from '../model/boardModel';

// One clothing item on screen (PLAN step 3.3): a tinted greyscale shape and its
// colour-blind pattern on top. Face-down items show a crumpled grey shape.

/** How strongly the pattern shows (FEATURES 20: a subtle overlay by default). */
const patternAlpha = 0.45;

export interface ItemLook {
  faceDown: boolean;
  /** Covered pile items are drawn darker (FEATURES 4.3). */
  covered: boolean;
}

export class ItemView {
  readonly info: ItemInfo;
  readonly shape: GameObjects.Image;
  readonly pattern: GameObjects.Image | undefined;
  private readonly art: ArtConfig;
  private placed: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private look: ItemLook = { faceDown: false, covered: false };

  constructor(scene: Scene, info: ItemInfo, art: ArtConfig) {
    this.info = info;
    this.art = art;
    this.shape = scene.add
      .image(0, 0, placeholderAtlas, itemFrame(info.kind))
      .setName(`item:${info.id}`);
    const frame = patternFrame(info.kind, colourLook(art, info.colour).pattern);
    this.pattern =
      frame === undefined
        ? undefined
        : scene.add.image(0, 0, placeholderAtlas, frame).setAlpha(patternAlpha);
    this.applyLook();
  }

  /** The rectangle the item is drawn in now, CSS px. */
  get rect(): Rect {
    return this.placed;
  }

  /** Face-down and covered, as drawn now. */
  get currentLook(): ItemLook {
    return { ...this.look };
  }

  get visible(): boolean {
    return this.shape.visible;
  }

  /** Changes how the item looks: face-down or not, covered or not. */
  setLook(look: ItemLook): void {
    if (look.faceDown === this.look.faceDown && look.covered === this.look.covered) return;
    this.look = look;
    this.applyLook();
  }

  /** Draws the item filling a rectangle. */
  place(r: Rect): void {
    this.placed = { ...r };
    for (const image of this.images()) {
      image.setPosition(r.x + r.w / 2, r.y + r.h / 2).setDisplaySize(r.w, r.h);
    }
  }

  setDepth(depth: number): void {
    for (const image of this.images()) image.setDepth(depth);
  }

  setVisible(visible: boolean): void {
    this.shape.setVisible(visible);
    this.pattern?.setVisible(visible && !this.look.faceDown);
  }

  setAlpha(alpha: number): void {
    this.shape.setAlpha(alpha);
    this.pattern?.setAlpha(alpha * patternAlpha);
  }

  /** Squeezes the item sideways (1 = normal), for the unfold flip. */
  setSqueeze(amount: number): void {
    for (const image of this.images()) image.setDisplaySize(this.placed.w * amount, this.placed.h);
  }

  /** Turns the item (radians) around its centre, for the blocked wobble. */
  setRotation(angle: number): void {
    for (const image of this.images()) image.setRotation(angle);
  }

  /** Both images, for tweens and clean-up. */
  images(): GameObjects.Image[] {
    return this.pattern === undefined ? [this.shape] : [this.shape, this.pattern];
  }

  private applyLook(): void {
    const look = colourLook(this.art, this.info.colour);
    const factor = this.look.covered ? this.art.coveredShade : 1;
    if (this.look.faceDown) {
      this.shape.setFrame(partFrames.crumpled).setTint(shade(hex(this.art.faceDownTint), factor));
    } else {
      this.shape.setFrame(itemFrame(this.info.kind)).setTint(shade(look.fill, factor));
    }
    this.pattern?.setTint(shade(look.patternTint, factor));
    this.pattern?.setVisible(this.shape.visible && !this.look.faceDown);
    // setFrame resets the display size to the frame's size.
    if (this.placed.w > 0) this.place(this.placed);
  }
}
