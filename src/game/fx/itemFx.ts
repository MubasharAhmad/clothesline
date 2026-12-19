import type { Scene, Tweens } from 'phaser';
import type { ItemView } from '../views/ItemView';
import type { Motion } from './motion';

// Item effects (PLAN step 4.3, FEATURES 4.3 and 17.3): a face-down item
// unfolds with a small flip when it is uncovered, and a tap on a covered item
// gives a soft wobble. Under reduced motion both are a brief tint instead.

export interface RevealSettings {
  duration: number;
  /** How much the item grows at the middle of the flip (0.1 = 10%). */
  pop: number;
  /** How bright the still version gets (0 to 1). */
  glow: number;
}

/**
 * The unfold: the item narrows to nothing, changes to its colour at the middle
 * (`atMiddle`), and widens again with a small pop. Reduced motion: it changes
 * at once and glows briefly.
 */
export function reveal(
  scene: Scene,
  view: ItemView,
  settings: RevealSettings,
  motion: Motion,
  atMiddle: () => void,
): Tweens.Tween {
  const progress = { t: 0 };
  return motion.pick(
    'item.reveal',
    () => {
      let turned = false;
      return scene.tweens.add({
        targets: progress,
        t: 1,
        duration: settings.duration,
        onUpdate: () => {
          if (!turned && progress.t >= 0.5) {
            turned = true;
            atMiddle();
          }
          const grow = 1 + Math.sin(progress.t * Math.PI) * settings.pop;
          view.setSquash(Math.abs(1 - 2 * progress.t) * grow, grow);
        },
        onComplete: () => {
          if (!turned) atMiddle();
          view.setSquash(1, 1);
        },
      });
    },
    () => {
      atMiddle();
      return scene.tweens.add({
        targets: progress,
        t: 1,
        duration: settings.duration,
        onUpdate: () => {
          view.setGlow(Math.sin(progress.t * Math.PI) * settings.glow);
        },
        onComplete: () => {
          view.setGlow(0);
        },
      });
    },
  );
}

export interface BlockedSettings {
  duration: number;
  /** Largest turn of the wobble, radians. */
  angle: number;
  /** Tint of the still version, and how strong it gets. */
  tint: number;
  tintAmount: number;
}

/** A tap on a covered item: a soft side-to-side wobble, or a brief tint under reduced motion. */
export function blocked(
  scene: Scene,
  view: ItemView,
  settings: BlockedSettings,
  motion: Motion,
): Tweens.Tween {
  const progress = { t: 0 };
  return motion.pick(
    'item.blocked',
    () =>
      scene.tweens.add({
        targets: progress,
        t: 1,
        duration: settings.duration,
        onUpdate: () => {
          const t = progress.t;
          view.setRotation(Math.sin(t * Math.PI * 4) * settings.angle * (1 - t));
        },
        onComplete: () => {
          view.setRotation(0);
        },
      }),
    () =>
      scene.tweens.add({
        targets: progress,
        t: 1,
        duration: settings.duration,
        onUpdate: () => {
          view.setGlow(Math.sin(progress.t * Math.PI) * settings.tintAmount, settings.tint);
        },
        onComplete: () => {
          view.setGlow(0);
        },
      }),
  );
}
