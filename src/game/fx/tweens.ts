import type { Rect } from '@layout/index';
import type { Scene, Tweens } from 'phaser';
import type { ItemView } from '../views/ItemView';

// Simple placeholder motion for Phase 3. Phase 4 replaces these with the arc
// flight, squash, unfold and wobble from FEATURES 17.3 and 19.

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

/** Floats an item up and fades it out, as a dried line's clothes blow away. */
export function blowAway(
  scene: Scene,
  view: ItemView,
  rise: number,
  duration: number,
  onComplete: () => void,
): Tweens.Tween {
  const from = { ...view.rect };
  const progress = { t: 0 };
  return scene.tweens.add({
    targets: progress,
    t: 1,
    duration,
    ease: 'Quad.easeIn',
    onUpdate: () => {
      view.place({ ...from, y: from.y - rise * progress.t });
      view.setAlpha(1 - progress.t);
    },
    onComplete,
  });
}

const wobbleAngle = 0.12;

/** A short side-to-side wobble for a tap on a covered item. */
export function wobble(scene: Scene, view: ItemView, duration: number): Tweens.Tween {
  const progress = { t: 0 };
  return scene.tweens.add({
    targets: progress,
    t: 1,
    duration,
    onUpdate: () => {
      view.setRotation(Math.sin(progress.t * Math.PI * 4) * wobbleAngle * (1 - progress.t));
    },
    onComplete: () => {
      view.setRotation(0);
    },
  });
}

/** A flip: the item narrows to nothing, changes look at the middle, and widens again. */
export function flip(
  scene: Scene,
  view: ItemView,
  duration: number,
  atMiddle: () => void,
): Tweens.Tween {
  const progress = { t: 0 };
  let turned = false;
  return scene.tweens.add({
    targets: progress,
    t: 1,
    duration,
    onUpdate: () => {
      if (!turned && progress.t >= 0.5) {
        turned = true;
        atMiddle();
      }
      view.setSqueeze(Math.abs(1 - 2 * progress.t));
    },
    onComplete: () => {
      if (!turned) atMiddle();
      view.setSqueeze(1);
    },
  });
}
