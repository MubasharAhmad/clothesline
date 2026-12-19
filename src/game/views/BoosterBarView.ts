import type { LayoutSpec } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';

// The booster bar (FEATURES 4.1, 10.1): an empty slot per booster button for
// now. Boosters arrive in Phase 10, so the slots are drawn faded and take no taps.

const emptyAlpha = 0.5;

export class BoosterBarView {
  private readonly slots: GameObjects.Image[] = [];
  private readonly scene: Scene;
  private readonly tint: number;

  constructor(scene: Scene, tint: number) {
    this.scene = scene;
    this.tint = tint;
  }

  layout(spec: LayoutSpec): void {
    const buttons = spec.buttons.filter((button) => button.id.startsWith('booster'));
    buttons.forEach((button, index) => {
      let slot = this.slots[index];
      if (slot === undefined) {
        slot = this.scene.add
          .image(0, 0, placeholderAtlas, partFrames.booster)
          .setName(`booster:${String(index + 1)}`)
          .setTint(this.tint)
          .setAlpha(emptyAlpha);
        this.slots.push(slot);
      }
      slot.setVisible(true);
      slot.setPosition(button.rect.x + button.rect.w / 2, button.rect.y + button.rect.h / 2);
      slot.setDisplaySize(button.rect.w, button.rect.h);
    });
    for (const extra of this.slots.slice(buttons.length)) extra.setVisible(false);
  }
}
