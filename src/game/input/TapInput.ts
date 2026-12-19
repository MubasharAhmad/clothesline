import type { Rect } from '@layout/index';
import type { GameObjects, Input, Scene } from 'phaser';

// Taps on the pile (PLAN step 3.6, RESPONSIVE.md section 7): one invisible
// zone over the pile region turns a pointer press into a point in CSS px.
// Which item it means is decided by `pickItem` (src/game/model/placement.ts).

export class TapInput {
  private readonly zone: GameObjects.Zone;
  /** False during the win or lose sequence, when taps are ignored. */
  enabled = true;

  constructor(scene: Scene, onTap: (x: number, y: number) => void, name = 'pileTaps') {
    this.zone = scene.add.zone(0, 0, 1, 1).setOrigin(0).setName(name).setInteractive();
    this.zone.on('pointerdown', (pointer: Input.Pointer) => {
      if (this.enabled) onTap(pointer.worldX, pointer.worldY);
    });
  }

  /** Places the zone over a region; an empty region hides it (a level with no wash tub). */
  layout(region: Rect): void {
    // setSize also resizes the zone's hit area.
    const empty = region.w <= 0 || region.h <= 0;
    this.zone.setVisible(!empty);
    if (!empty) this.zone.setPosition(region.x, region.y).setSize(region.w, region.h);
  }
}
