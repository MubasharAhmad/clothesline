import type { ArtConfig } from '@config/index';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene, Tweens } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';
import { hex, mix } from '../assets/palette';
import type { FxPiece } from '../fx/lineFx';
import type { Motion } from '../fx/motion';
import type { BoardModel } from '../model/boardModel';
import type { BoardGeometry } from '../model/placement';
import { depth } from './depths';

// The basket (PLAN steps 3.5 and 4.4, FEATURES 4.5): a wicker strip with one
// frame per slot. With one free slot left (4 of 5), the basket shakes slightly
// now and then and the empty slot glows. Under reduced motion there is no
// shake and the glow stays steady instead of pulsing (no flashing).

const stripAlpha = 0.85;
const cornerShare = 0.2;
const glowLow = 0.45;
const glowMs = 450;
/** Shake: how far, how long, and the pause before the next one, while the warning lasts. */
const shakeShare = 0.04;
const shakeMs = 360;
const shakeEveryMs = 2200;

export class BasketView {
  private readonly scene: Scene;
  private readonly art: ArtConfig;
  private readonly strip: GameObjects.Graphics;
  private readonly slots: GameObjects.Image[] = [];
  private readonly motion: Motion;
  private glow: Tweens.Tween | undefined;
  private shake: Tweens.Tween | undefined;
  private glowing = -1;
  private area: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private slotCentres: { x: number; y: number }[] = [];
  private readonly stopListening: () => void;

  constructor(scene: Scene, art: ArtConfig, motion: Motion) {
    this.scene = scene;
    this.art = art;
    this.motion = motion;
    this.strip = scene.add.graphics().setDepth(depth.parts).setName('basket');
    // Switching motion while the warning shows changes it at once.
    this.stopListening = motion.onChange(() => {
      const slot = this.glowing;
      this.setWarning(-1);
      this.setWarning(slot);
    });
  }

  /** Stops listening to the motion setting (the scene is ending). */
  destroy(): void {
    this.stopListening();
    this.glow?.stop();
    this.shake?.stop();
  }

  /** The warning as shown now, for the browser tests. */
  get warningState(): { slot: number; shaking: boolean; pulsing: boolean } {
    return {
      slot: this.glowing,
      shaking: this.shake !== undefined,
      pulsing: this.glow !== undefined,
    };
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
    this.area = area;
    this.slotCentres = geom.basketSlots.map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 }));
    this.strip.setX(0);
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
        slot = this.scene.add
          .image(0, 0, placeholderAtlas, partFrames.slot)
          .setDepth(depth.parts)
          .setTint(hex(this.art.slotColour));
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

  /** Makes one slot glow and the basket shake, or stops both with -1. */
  private setWarning(slot: number): void {
    if (slot === this.glowing) return;
    this.glow?.stop();
    this.glow = undefined;
    this.stopShake();
    this.glowing = slot;
    this.slots.forEach((image, index) => {
      image.setAlpha(1).setTint(hex(index === slot ? this.art.warningColour : this.art.slotColour));
    });
    const target = this.slots[slot];
    if (target === undefined) return;
    this.motion.pick(
      'basket.warning',
      () => {
        this.glow = this.scene.tweens.add({
          targets: target,
          alpha: glowLow,
          duration: glowMs,
          yoyo: true,
          repeat: -1,
        });
        this.startShake();
      },
      () => undefined,
    );
  }

  /**
   * The basket overflowed (the fail sound's visual cue): it flushes the warning
   * colour, with a shake under full motion.
   */
  fail(duration: number): FxPiece {
    const shaking = this.motion.pick(
      'fail.basket',
      () => true,
      () => false,
    );
    this.setWarning(-1);
    const reach = Math.max(3, this.area.h * shakeShare * 2);
    const warm = hex(this.art.warningColour);
    const plain = hex(this.art.slotColour);
    const progress = { t: 0 };
    const tween = this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration,
      onUpdate: () => {
        const t = progress.t;
        const strength = Math.sin(Math.PI * t);
        for (const image of this.slots) image.setTint(mix(plain, warm, strength));
        if (shaking) this.offset(Math.sin(t * Math.PI * 8) * reach * (1 - t));
      },
    });
    return {
      tween,
      finish: () => {
        // The basket stays warm-tinted: the level is lost and the panel shows next.
        for (const image of this.slots) image.setTint(warm);
        this.offset(0);
      },
    };
  }

  /** A small side-to-side shake, again every few seconds while the warning lasts. */
  private startShake(): void {
    const reach = Math.max(2, this.area.h * shakeShare);
    const progress = { t: 0 };
    this.shake = this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration: shakeMs,
      repeat: -1,
      repeatDelay: shakeEveryMs,
      onUpdate: () => {
        this.offset(Math.sin(progress.t * Math.PI * 6) * reach * (1 - progress.t));
      },
      onRepeat: () => {
        this.offset(0);
      },
    });
  }

  private stopShake(): void {
    this.shake?.stop();
    this.shake = undefined;
    this.offset(0);
  }

  /** Moves the strip and slot frames sideways (0 = at rest). */
  private offset(x: number): void {
    this.strip.setX(x);
    this.slots.forEach((image, index) => {
      const centre = this.slotCentres[index];
      if (centre !== undefined) image.setX(centre.x + x);
    });
  }
}
