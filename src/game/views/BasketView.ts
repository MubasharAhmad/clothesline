import type { ArtConfig } from '@config/index';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene, Tweens } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';
import { hex } from '../assets/palette';
import type { BoardModel } from '../model/boardModel';
import type { BoardGeometry } from '../model/placement';
import { depth } from './depths';

// The basket (PLAN step 3.5, FEATURES 4.5): a wicker strip with one frame per
// slot. With one free slot left, that slot glows (the warning).

const stripAlpha = 0.85;
const cornerShare = 0.2;
const glowLow = 0.45;
const glowMs = 450;

export class BasketView {
  private readonly scene: Scene;
  private readonly art: ArtConfig;
  private readonly strip: GameObjects.Graphics;
  private readonly slots: GameObjects.Image[] = [];
  private glow: Tweens.Tween | undefined;
  private glowing = -1;

  constructor(scene: Scene, art: ArtConfig) {
    this.scene = scene;
    this.art = art;
    this.strip = scene.add.graphics().setDepth(depth.parts).setName('basket');
  }

  /** Slot frames as drawn now, for the browser tests. */
  get slotRects(): Rect[] {
    return this.slots
      .filter((slot) => slot.visible)
      .map((slot) => ({
        x: slot.x - slot.displayWidth / 2,
        y: slot.y - slot.displayHeight / 2,
        w: slot.displayWidth,
        h: slot.displayHeight,
      }));
  }

  /** Which slot glows (-1 for none). */
  get warningSlot(): number {
    return this.glowing;
  }

  draw(model: BoardModel, geom: BoardGeometry): void {
    const area = geom.basket;
    this.strip.clear();
    this.strip.fillStyle(hex(this.art.basketColour), stripAlpha);
    this.strip.fillRoundedRect(
      area.x,
      area.y,
      area.w,
      area.h,
      Math.min(area.w, area.h) * cornerShare,
    );
    geom.basketSlots.forEach((r, index) => {
      let slot = this.slots[index];
      if (slot === undefined) {
        slot = this.scene.add.image(0, 0, placeholderAtlas, partFrames.slot).setDepth(depth.parts);
        this.slots.push(slot);
      }
      slot
        .setVisible(true)
        .setPosition(r.x + r.w / 2, r.y + r.h / 2)
        .setDisplaySize(r.w, r.h);
    });
    for (const extra of this.slots.slice(geom.basketSlots.length)) extra.setVisible(false);
    this.setWarning(model.warning ? model.basket.length : -1);
  }

  /** Makes one slot glow, or none with -1. */
  private setWarning(slot: number): void {
    if (slot === this.glowing && this.glow !== undefined) return;
    this.glow?.stop();
    this.glow = undefined;
    this.glowing = slot;
    this.slots.forEach((image, index) => {
      image.setAlpha(1).setTint(hex(index === slot ? this.art.warningColour : this.art.slotColour));
    });
    const target = this.slots[slot];
    if (target === undefined) return;
    this.glow = this.scene.tweens.add({
      targets: target,
      alpha: glowLow,
      duration: glowMs,
      yoyo: true,
      repeat: -1,
    });
  }
}
