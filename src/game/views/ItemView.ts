import type { ArtConfig } from '@config/index';
import type { Colour } from '@core/index';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { itemFrame, partFrames, patternFrame, placeholderAtlas } from '../assets/frames';
import { colourLook, hex, mix, shade } from '../assets/palette';
import type { ItemInfo } from '../model/boardModel';

// One clothing item on screen (PLAN step 3.3): a tinted greyscale shape and its
// colour-blind pattern on top. Face-down items show a crumpled grey shape.
// Effects (Phase 4) squash, turn, swing and brighten it without changing the
// rectangle it is placed in, so layout checks always see its real place.
// Special pieces (Phase 6) add parts: a sock pair is two socks and a knot, a
// two-tone shirt has stripes of its second colour, a muddy item mud blotches.

/** How strongly the pattern shows (FEATURES 20: a subtle overlay by default). */
const patternAlpha = 0.45;
/** How far a revealed face-down item is washed towards grey in the level preview. */
const revealWash = 0.4;
/** Mud blotches: their colour and how strongly they show. */
const mudColour = 0x6b4a2b;
const mudAlpha = 0.85;
/** Second-colour stripes on a two-tone item. */
const stripeAlpha = 0.95;

export interface ItemLook {
  faceDown: boolean;
  /** Covered pile items are drawn darker (FEATURES 4.3). */
  covered: boolean;
  /** Muddy items show mud until washed (FEATURES 5.2). */
  muddy?: boolean;
}

/** What a part shows: the item's shape, its pattern, second-colour stripes, mud or a knot. */
type Role = 'shape' | 'pattern' | 'second' | 'mud' | 'knot';

interface Part {
  image: GameObjects.Image;
  role: Role;
  /** Place inside the item's rectangle, as shares of it (0 to 1). */
  box: Rect;
}

const whole: Rect = { x: 0, y: 0, w: 1, h: 1 };
/** A sock pair: two socks side by side, overlapping a little, tied at the top. */
const pairBoxes: Rect[] = [
  { x: 0, y: 0, w: 0.58, h: 1 },
  { x: 0.42, y: 0, w: 0.58, h: 1 },
];
const knotBox: Rect = { x: 0.4, y: 0.06, w: 0.2, h: 0.16 };

export class ItemView {
  readonly info: ItemInfo;
  private readonly parts: Part[] = [];
  private readonly art: ArtConfig;
  private placed: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private look: ItemLook = { faceDown: false, covered: false, muddy: false };
  private scaleX = 1;
  private scaleY = 1;
  private angle = 0;
  /** Turn around the top middle (hanging from a peg) instead of the centre. */
  private swingFromTop = false;
  private glow = 0;
  private glowColour = 0xffffff;
  private reveal = false;
  private shown = true;
  private alpha = 1;

  constructor(scene: Scene, info: ItemInfo, art: ArtConfig) {
    this.info = info;
    this.art = art;
    const look = colourLook(art, info.colour);
    const boxes = info.piece === 'sockPair' ? pairBoxes : [whole];
    const add = (frame: string, role: Role, box: Rect): void => {
      const image = scene.add.image(0, 0, placeholderAtlas, frame);
      if (role === 'shape' && this.parts.length === 0) image.setName(`item:${info.id}`);
      this.parts.push({ image, role, box });
    };
    for (const box of boxes) add(itemFrame(info.kind), 'shape', box);
    const pattern = patternFrame(info.kind, look.pattern);
    if (pattern !== undefined) for (const box of boxes) add(pattern, 'pattern', box);
    const second = this.secondColour;
    if (second !== undefined) {
      const stripes = patternFrame(info.kind, 'stripes');
      if (stripes !== undefined) add(stripes, 'second', whole);
    }
    if (info.piece === 'muddy') {
      const dots = patternFrame(info.kind, 'dots');
      if (dots !== undefined) add(dots, 'mud', whole);
    }
    if (info.piece === 'sockPair') add(partFrames.tag, 'knot', knotBox);
    this.look.muddy = info.piece === 'muddy';
    this.applyLook();
  }

  /** The two-tone item's second colour, or undefined. */
  private get secondColour(): Colour | undefined {
    const second = this.info.params.second;
    return this.info.piece === 'twoTone' && typeof second === 'string'
      ? (second as Colour)
      : undefined;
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

  /** The first shape image (named `item:<id>`). */
  get shape(): GameObjects.Image {
    const first = this.parts[0];
    /* v8 ignore next -- every item has a shape part */
    if (first === undefined) throw new Error('item view has no parts');
    return first.image;
  }

  /** The rectangle the item is drawn in now, CSS px. */
  get rect(): Rect {
    return this.placed;
  }

  /** Face-down, covered and muddy, as drawn now. */
  get currentLook(): ItemLook {
    return { ...this.look };
  }

  get visible(): boolean {
    return this.shown;
  }

  /** Changes how the item looks: face-down or not, covered or not, muddy or not. */
  setLook(look: ItemLook): void {
    const muddy = look.muddy ?? this.look.muddy ?? false;
    if (
      look.faceDown === this.look.faceDown &&
      look.covered === this.look.covered &&
      muddy === this.look.muddy
    )
      return;
    this.look = { faceDown: look.faceDown, covered: look.covered, muddy };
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
    this.shown = visible;
    this.applyVisibility();
  }

  setAlpha(alpha: number): void {
    this.alpha = alpha;
    for (const part of this.parts) part.image.setAlpha(alpha * this.partAlpha(part.role));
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
    for (const part of this.parts)
      part.image.setTint(mix(this.tintOf(part.role), colour, this.glow));
  }

  /** How bright the item is drawn now (0 = normal). */
  get glowAmount(): number {
    return this.glow;
  }

  /** Every image, for tweens and clean-up. */
  images(): GameObjects.Image[] {
    return this.parts.map((part) => part.image);
  }

  private get hidden(): boolean {
    return this.look.faceDown && !this.reveal;
  }

  private partAlpha(role: Role): number {
    if (role === 'pattern') return patternAlpha;
    if (role === 'mud') return mudAlpha;
    if (role === 'second') return stripeAlpha;
    return 1;
  }

  private tintOf(role: Role): number {
    const look = colourLook(this.art, this.info.colour);
    const factor = this.look.covered ? this.art.coveredShade : 1;
    switch (role) {
      case 'shape': {
        if (this.hidden) return shade(hex(this.art.faceDownTint), factor);
        const fill = this.look.faceDown
          ? mix(look.fill, hex(this.art.faceDownTint), revealWash)
          : look.fill;
        return shade(fill, factor);
      }
      case 'pattern':
        return shade(look.patternTint, factor);
      case 'second': {
        const second = this.secondColour;
        return shade(second === undefined ? look.fill : colourLook(this.art, second).fill, factor);
      }
      case 'mud':
        return shade(mudColour, factor);
      case 'knot':
        return shade(hex(this.art.faceDownTint), factor * 0.6);
    }
  }

  private applyVisibility(): void {
    for (const part of this.parts) {
      const extra = part.role !== 'shape';
      let visible = this.shown;
      if (extra && this.hidden) visible = false;
      if (part.role === 'mud' && this.look.muddy !== true) visible = false;
      // A face-down sock pair shows one crumpled shape, not two.
      if (part.role === 'shape' && this.hidden && part !== this.parts[0]) visible = false;
      part.image.setVisible(visible);
    }
  }

  private applyLook(): void {
    for (const part of this.parts) {
      if (part.role !== 'shape') continue;
      part.image.setFrame(this.hidden ? partFrames.crumpled : itemFrame(this.info.kind));
    }
    this.setGlow(this.glow, this.glowColour);
    this.applyVisibility();
    this.setAlpha(this.alpha);
    // setFrame resets the display size to the frame's size.
    if (this.placed.w > 0) this.place(this.placed);
  }

  private applyTransform(): void {
    const r = this.placed;
    const w = r.w * this.scaleX;
    const h = r.h * this.scaleY;
    let cx = r.x + r.w / 2;
    let cy = r.y + r.h / 2;
    if (this.swingFromTop && this.angle !== 0) {
      // The centre turns around the top middle point.
      cx -= Math.sin(this.angle) * (h / 2);
      cy += (Math.cos(this.angle) - 1) * (h / 2);
    }
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const crumpledWhole = this.hidden;
    for (const part of this.parts) {
      // A face-down item is one crumpled shape filling its whole rectangle.
      const box = crumpledWhole && part.role === 'shape' ? whole : part.box;
      const ox = (box.x + box.w / 2 - 0.5) * w;
      const oy = (box.y + box.h / 2 - 0.5) * h;
      part.image
        .setPosition(cx + ox * cos - oy * sin, cy + ox * sin + oy * cos)
        .setDisplaySize(box.w * w, box.h * h)
        .setRotation(this.angle);
    }
  }
}
