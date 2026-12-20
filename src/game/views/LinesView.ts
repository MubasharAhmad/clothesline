import type { ArtConfig } from '@config/index';
import type { Colour } from '@core/index';
import { rect, type Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { iconFrame, partFrames, placeholderAtlas } from '../assets/frames';
import { colourLook, hex } from '../assets/palette';
import type { BoardModel } from '../model/boardModel';
import { type BoardGeometry, lineSlot } from '../model/placement';
import { depth } from './depths';
import { drawFrost } from './lineFrost';
import type { FxPiece } from '../fx/lineFx';
import type { Motion } from '../fx/motion';

// The washing lines (PLAN step 3.4, FEATURES 4.2): a rope in the line's colour
// between two poles, its pegs, a colour tag with the pattern icon on the left
// pole, and the next-lines preview. Each slot has a back layer (rope, poles,
// tag) and a front layer (pegs, drawn over the hung clothes), so a slot can
// slide in and out as one.

const ropeThickness = 3;
const ropeEdge = 1;
/** Pole width and tag size as shares of the row height. */
const poleShare = 0.08;
const minPoleWidth = 4;
const tagShare = 0.45;
/** Peg width as a share of a hung item; pegs are twice as tall as wide. */
const pegShare = 0.2;
const minPegWidth = 5;
/** Share of the preview box a preview tag uses. */
const previewTagShare = 0.7;
/** Queued line colours shown in the preview (FEATURES 4.1). */
export const previewCount = 2;

interface SlotParts {
  back: GameObjects.Container;
  front: GameObjects.Container;
  rope: GameObjects.Graphics;
  poles: [GameObjects.Image, GameObjects.Image];
  tag: GameObjects.Image;
  icon: GameObjects.Image;
  pegs: GameObjects.Image[];
  /** The bird on the last peg (FEATURES 5.2), shown while the line has one. */
  bird: GameObjects.Image;
  /** Frost on a frozen line (PLAN 7.5): an ice band with pips, and a flake. */
  ice: GameObjects.Graphics;
  flake: GameObjects.Image;
}

interface PreviewTag {
  tag: GameObjects.Image;
  icon: GameObjects.Image;
}

export class LinesView {
  private readonly scene: Scene;
  private readonly art: ArtConfig;
  private readonly slots: SlotParts[] = [];
  private readonly preview: PreviewTag[] = [];
  private region: Rect = rect(0, 0, 0, 0);
  /** Line colours by id, for the preview (set once by the board). */
  catalog?: ReadonlyMap<string, { colour: Colour }>;
  /** Items to hang elsewhere before a frozen line thaws, for its pips (set by the board). */
  frostItems = 0;

  constructor(scene: Scene, art: ArtConfig, slotCount: number) {
    this.scene = scene;
    this.art = art;
    for (let i = 0; i < slotCount; i += 1) this.slots.push(this.makeSlot(i));
    for (let i = 0; i < previewCount; i += 1) {
      this.preview.push({
        tag: scene.add.image(0, 0, placeholderAtlas, partFrames.tag).setDepth(depth.parts),
        icon: scene.add.image(0, 0, placeholderAtlas, partFrames.tag).setDepth(depth.parts),
      });
    }
  }

  /** How far a slot slides to leave or enter, CSS px. */
  get slideDistance(): number {
    return this.region.w;
  }

  /** Redraws every slot and the preview from the model. */
  draw(model: BoardModel, geom: BoardGeometry): void {
    this.region = geom.lines;
    this.slots.forEach((_, slot) => {
      this.drawSlot(model, geom, slot);
    });
    this.drawPreview(model, geom);
  }

  /** Redraws one slot, at rest (no slide). */
  drawSlot(model: BoardModel, geom: BoardGeometry, slot: number): void {
    const parts = this.slots[slot];
    if (parts === undefined) return;
    this.setOffset(slot, 0);
    this.setOffsetY(slot, 0);
    const line = model.lines[slot];
    parts.back.setVisible(line !== null && line !== undefined);
    parts.front.setVisible(line !== null && line !== undefined);
    if (line === null || line === undefined) return;
    const g = lineSlot(geom, slot, line.pegs);
    const look = colourLook(this.art, line.colour);
    parts.rope.clear();
    parts.rope.fillStyle(hex(this.art.outlineColour));
    parts.rope.fillRect(
      g.startX,
      g.ropeY - ropeThickness / 2 - ropeEdge,
      g.endX - g.startX,
      ropeThickness + 2 * ropeEdge,
    );
    parts.rope.fillStyle(look.fill);
    parts.rope.fillRect(g.startX, g.ropeY - ropeThickness / 2, g.endX - g.startX, ropeThickness);
    const poleW = Math.max(minPoleWidth, g.row.h * poleShare);
    const poleTop = g.row.y + g.row.h * (1 - tagShare) * 0.1;
    const poleH = g.row.y + g.row.h - poleTop;
    parts.poles.forEach((pole, side) => {
      const x = side === 0 ? g.startX : g.endX;
      pole.setPosition(x, poleTop + poleH / 2).setDisplaySize(poleW, poleH);
    });
    // The tag sits on the left pole and never reaches past the region's edge.
    const tagSize = Math.min(g.row.h * tagShare, 2 * (g.startX - g.row.x));
    this.placeTag(parts.tag, parts.icon, line.colour, g.startX, g.row.y + tagSize / 2, tagSize);
    const pegW = Math.max(minPegWidth, g.itemSize * pegShare);
    g.pegs.forEach((x, index) => {
      let peg = parts.pegs[index];
      if (peg === undefined) {
        peg = this.scene.add
          .image(0, 0, placeholderAtlas, partFrames.peg)
          .setTint(hex(this.art.pegColour));
        parts.front.add(peg);
        parts.pegs.push(peg);
      }
      // A delicates line has clothes hangers instead of pegs (PLAN 7.6).
      if (line.delicates) {
        const side = Math.min(g.pegSpacing * this.art.pieces.hangerSize, g.row.h * 0.4);
        peg
          .setFrame(partFrames.hanger)
          .setTint(hex(this.art.pieces.hangerColour))
          .setVisible(true)
          .setPosition(x, g.ropeY + side * 0.25)
          .setDisplaySize(side, side);
        return;
      }
      peg
        .setFrame(partFrames.peg)
        .setTint(hex(this.art.pegColour))
        .setVisible(true)
        .setPosition(x, g.ropeY)
        .setDisplaySize(pegW, pegW * 2);
    });
    for (const extra of parts.pegs.slice(g.pegs.length)) extra.setVisible(false);
    drawFrost(parts.ice, parts.flake, g, line.frost, this.frostItems, this.art);
    const birdRect = this.birdRect(geom, slot, line.pegs);
    parts.bird.setVisible(line.bird && birdRect !== undefined);
    if (birdRect !== undefined) {
      parts.bird
        .setPosition(birdRect.x + birdRect.w / 2, birdRect.y + birdRect.h / 2)
        .setDisplaySize(birdRect.w, birdRect.h)
        .setAlpha(1);
    }
  }

  /** Redraws only a slot's frost (it can change while the slot slides in). */
  drawFrostOf(model: BoardModel, geom: BoardGeometry, slot: number): void {
    const parts = this.slots[slot];
    const line = model.lines[slot];
    if (parts === undefined || line === null || line === undefined) return;
    drawFrost(
      parts.ice,
      parts.flake,
      lineSlot(geom, slot, line.pegs),
      line.frost,
      this.frostItems,
      this.art,
    );
  }

  /** Where a bird sits on a line's last peg: just above the rope. */
  birdRect(geom: BoardGeometry, slot: number, pegs: number): Rect | undefined {
    const g = lineSlot(geom, slot, pegs);
    const last = g.pegs.at(-1);
    if (last === undefined) return undefined;
    const size = Math.max(8, g.pegSpacing * this.art.pieces.birdSize);
    const top = Math.max(g.row.y, g.ropeY - size * 0.9);
    return rect(last - size / 2, top, size, size);
  }

  /**
   * The bird on a slot's line flies off up and away (a fade under reduced motion). The slot's
   * resting bird hides at once; a copy plays the flight and is removed at the end.
   */
  flyAway(
    geom: BoardGeometry,
    slot: number,
    pegs: number,
    duration: number,
    motion: Motion,
  ): FxPiece | undefined {
    const parts = this.slots[slot];
    const from = this.birdRect(geom, slot, pegs);
    if (parts === undefined || from === undefined) return undefined;
    parts.bird.setVisible(false);
    const flyer = this.scene.add
      .image(from.x + from.w / 2, from.y + from.h / 2, placeholderAtlas, partFrames.bird)
      .setDisplaySize(from.w, from.h)
      .setTint(hex(this.art.pieces.birdColour))
      .setDepth(depth.effects);
    const tween = motion.pick(
      'bird.fly',
      () =>
        this.scene.tweens.add({
          targets: flyer,
          x: from.x - this.region.w * 0.4,
          y: this.region.y - from.h,
          angle: -20,
          duration,
          ease: 'Quad.easeIn',
        }),
      () => this.scene.tweens.add({ targets: flyer, alpha: 0, duration }),
    );
    return {
      tween,
      finish: () => {
        flyer.destroy();
      },
    };
  }

  /** Moves a slot sideways (0 = at rest), for the dry and arrive slides. */
  setOffset(slot: number, x: number): void {
    const parts = this.slots[slot];
    parts?.back.setX(x);
    parts?.front.setX(x);
  }

  /** Moves a slot up or down (0 = at rest), for a wind gust's swap. */
  setOffsetY(slot: number, y: number): void {
    const parts = this.slots[slot];
    parts?.back.setY(y);
    parts?.front.setY(y);
  }

  /** The two layers of a slot, for slide tweens. */
  layers(slot: number): GameObjects.Container[] {
    const parts = this.slots[slot];
    return parts === undefined ? [] : [parts.back, parts.front];
  }

  /** Slots that are not at rest (none once animations have settled). */
  offsetSlots(): number[] {
    return this.slots.flatMap((parts, slot) =>
      parts.back.x !== 0 || parts.front.x !== 0 || parts.back.y !== 0 || parts.front.y !== 0
        ? [slot]
        : [],
    );
  }

  /** Shows the colours of the next queued lines in the preview box. */
  drawPreview(model: BoardModel, geom: BoardGeometry): void {
    const box = geom.preview;
    const cellH = box.h / previewCount;
    const size = Math.min(box.w, cellH) * previewTagShare;
    this.preview.forEach((entry, index) => {
      const id = model.queue[index];
      const line =
        model.queue.length > index && id !== undefined ? this.colourOf(model, id) : undefined;
      entry.tag.setVisible(line !== undefined);
      entry.icon.setVisible(false);
      if (line === undefined) return;
      this.placeTag(
        entry.tag,
        entry.icon,
        line,
        box.x + box.w / 2,
        box.y + cellH * (index + 0.5),
        size,
      );
    });
  }

  /** Bounds of every visible line part and preview tag, for the browser tests. */
  partBounds(): { name: string; rect: Rect }[] {
    const out: { name: string; rect: Rect }[] = [];
    const add = (name: string, object: GameObjects.Image): void => {
      if (!object.visible) return;
      const b = object.getBounds();
      out.push({ name, rect: rect(b.x, b.y, b.width, b.height) });
    };
    this.slots.forEach((parts, slot) => {
      if (!parts.back.visible) return;
      for (const part of [...parts.poles, parts.tag, ...parts.pegs, parts.bird])
        add(`line ${String(slot)}`, part);
    });
    for (const entry of this.preview) add('preview', entry.tag);
    return out;
  }

  private colourOf(model: BoardModel, lineId: string): Colour | undefined {
    return (
      this.catalog?.get(lineId)?.colour ?? model.lines.find((line) => line?.id === lineId)?.colour
    );
  }

  private placeTag(
    tag: GameObjects.Image,
    icon: GameObjects.Image,
    colour: Colour,
    x: number,
    y: number,
    size: number,
  ): void {
    const look = colourLook(this.art, colour);
    tag.setTint(look.fill).setPosition(x, y).setDisplaySize(size, size).setVisible(true);
    const frame = iconFrame(look.pattern);
    icon.setVisible(frame !== undefined);
    if (frame === undefined) return;
    icon.setFrame(frame).setTint(look.patternTint).setPosition(x, y).setDisplaySize(size, size);
  }

  private makeSlot(slot: number): SlotParts {
    const scene = this.scene;
    const rope = scene.add.graphics();
    const poles: [GameObjects.Image, GameObjects.Image] = [
      scene.add.image(0, 0, placeholderAtlas, partFrames.pole).setTint(hex(this.art.poleColour)),
      scene.add.image(0, 0, placeholderAtlas, partFrames.pole).setTint(hex(this.art.poleColour)),
    ];
    const tag = scene.add.image(0, 0, placeholderAtlas, partFrames.tag);
    const icon = scene.add.image(0, 0, placeholderAtlas, partFrames.tag);
    const back = scene.add
      .container(0, 0, [rope, ...poles, tag, icon])
      .setDepth(depth.parts)
      .setName(`line:${String(slot)}`);
    const front = scene.add
      .container(0, 0)
      .setDepth(depth.pegs)
      .setName(`pegs:${String(slot)}`);
    const bird = scene.add
      .image(0, 0, placeholderAtlas, partFrames.bird)
      .setTint(hex(this.art.pieces.birdColour))
      .setVisible(false)
      .setName(`bird:${String(slot)}`);
    front.add(bird);
    const ice = scene.add.graphics().setVisible(false);
    const flake = scene.add
      .image(0, 0, placeholderAtlas, partFrames.flake)
      .setVisible(false)
      .setName(`frost:${String(slot)}`);
    front.add([ice, flake]);
    return { back, front, rope, poles, tag, icon, pegs: [], bird, ice, flake };
  }
}
