import type { ArtConfig } from '@config/index';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { itemFrame, partFrames, patternFrame, placeholderAtlas } from '../assets/frames';
import { colourLook, hex, mix, shade } from '../assets/palette';
import type { ItemInfo } from '../model/boardModel';

// One clothing item on screen (PLAN step 3.3): a tinted greyscale shape and its
// colour-blind pattern on top. Face-down items show a crumpled grey shape.
// Effects (Phase 4) squash, turn, swing and brighten it without changing the
// rectangle it is placed in, so layout checks always see its real place.

/** How strongly the pattern shows (FEATURES 20: a subtle overlay by default). */
const patternAlpha = 0.45;
/** How far a revealed face-down item is washed towards grey in the level preview. */
const revealWash = 0.4;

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
  private scaleX = 1;
  private scaleY = 1;
  private angle = 0;
  /** Turn around the top middle (hanging from a peg) instead of the centre. */
  private swingFromTop = false;
  private shapeTint = 0xffffff;
  private patternTint = 0xffffff;
  private glow = 0;
  private glowColour = 0xffffff;
  private reveal = false;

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

  /**
   * Level preview only (PLAN 5.7): draw a face-down item's real shape and colour, washed
   * towards the face-down grey so it still reads as hidden from the player.
   */
  set revealFaceDown(on: boolean) {
    if (on === this.reveal) return;
    this.reveal = on;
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

  /** Draws the item filling a rectangle (effects such as squash stay on). */
  place(r: Rect): void {
    this.placed = { ...r };
    this.applyTransform();
  }

  /** Back to plain: no squash, turn, swing or glow. */
  resetEffects(): void {
    this.scaleX = 1;
    this.scaleY = 1;
    this.angle = 0;
    this.swingFromTop = false;
    this.applyTransform();
    this.setGlow(0);
  }

  setDepth(depth: number): void {
    for (const image of this.images()) image.setDepth(depth);
  }

  setVisible(visible: boolean): void {
    this.shape.setVisible(visible);
    this.pattern?.setVisible(visible && !(this.look.faceDown && !this.reveal));
  }

  setAlpha(alpha: number): void {
    this.shape.setAlpha(alpha);
    this.pattern?.setAlpha(alpha * patternAlpha);
  }

  /** Squeezes the item sideways (1 = normal), for the unfold flip. */
  setSqueeze(amount: number): void {
    this.setSquash(amount, 1);
  }

  /** Stretches the item around its centre (1, 1 = normal), for the landing squash. */
  setSquash(x: number, y: number): void {
    this.scaleX = x;
    this.scaleY = y;
    this.applyTransform();
  }

  /** Turns the item (radians) around its centre, for the blocked wobble. */
  setRotation(angle: number): void {
    this.angle = angle;
    this.swingFromTop = false;
    this.applyTransform();
  }

  /** Turns the item (radians) around its top middle, as clothes swing from a peg. */
  setSwing(angle: number): void {
    this.angle = angle;
    this.swingFromTop = true;
    this.applyTransform();
  }

  /** Current turn in radians (sway and wobble), for tests. */
  get rotation(): number {
    return this.angle;
  }

  /**
   * Tints the item toward a colour (white by default; 0 = normal, 1 = that
   * colour), the still version of motion effects.
   */
  setGlow(amount: number, colour = 0xffffff): void {
    this.glow = Math.max(0, Math.min(1, amount));
    this.glowColour = colour;
    this.shape.setTint(mix(this.shapeTint, colour, this.glow));
    this.pattern?.setTint(mix(this.patternTint, colour, this.glow));
  }

  /** How bright the item is drawn now (0 = normal). */
  get glowAmount(): number {
    return this.glow;
  }

  /** Both images, for tweens and clean-up. */
  images(): GameObjects.Image[] {
    return this.pattern === undefined ? [this.shape] : [this.shape, this.pattern];
  }

  private applyLook(): void {
    const look = colourLook(this.art, this.info.colour);
    const factor = this.look.covered ? this.art.coveredShade : 1;
    const hidden = this.look.faceDown && !this.reveal;
    if (hidden) {
      this.shape.setFrame(partFrames.crumpled);
      this.shapeTint = shade(hex(this.art.faceDownTint), factor);
    } else {
      this.shape.setFrame(itemFrame(this.info.kind));
      const fill = this.look.faceDown
        ? mix(look.fill, hex(this.art.faceDownTint), revealWash)
        : look.fill;
      this.shapeTint = shade(fill, factor);
    }
    this.patternTint = shade(look.patternTint, factor);
    this.setGlow(this.glow, this.glowColour);
    this.pattern?.setVisible(this.shape.visible && !hidden);
    // setFrame resets the display size to the frame's size.
    if (this.placed.w > 0) this.place(this.placed);
  }

  private applyTransform(): void {
    const r = this.placed;
    const w = r.w * this.scaleX;
    const h = r.h * this.scaleY;
    let x = r.x + r.w / 2;
    let y = r.y + r.h / 2;
    if (this.swingFromTop && this.angle !== 0) {
      // The centre turns around the top middle point.
      x -= Math.sin(this.angle) * (h / 2);
      y += (Math.cos(this.angle) - 1) * (h / 2);
    }
    for (const image of this.images()) {
      image.setPosition(x, y).setDisplaySize(w, h).setRotation(this.angle);
    }
  }
}
