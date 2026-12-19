import type { Rect } from '@layout/index';
import type { Scene, Tweens } from 'phaser';
import type { ItemView } from '../views/ItemView';

// Simple motion from Phase 3, still used for basket shifts. Phase 4 effects
// live in flight.ts, lineFx.ts and itemFx.ts.

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Moves an item from where it is to a rectangle. */
export function flyTo(
  scene: Scene,
  view: ItemView,
  to: Rect,
  duration: number,
  onComplete?: () => void,
): Tweens.Tween {
  const from = { ...view.rect };
  const progress = { t: 0 };
  return scene.tweens.add({
    targets: progress,
    t: 1,
    duration,
    ease: 'Cubic.easeOut',
    onUpdate: () => {
      view.place({
        x: lerp(from.x, to.x, progress.t),
        y: lerp(from.y, to.y, progress.t),
        w: lerp(from.w, to.w, progress.t),
        h: lerp(from.h, to.h, progress.t),
      });
    },
    onComplete: () => {
      view.place(to);
      onComplete?.();
    },
  });
}
