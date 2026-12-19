import type { Random } from '@core/random';
import type { GameObjects, Scene, Tweens } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';
import type { ItemView } from '../views/ItemView';
import type { Motion } from './motion';

// Line effects (PLAN step 4.2, FEATURES 17.3): clothes sway gently on their
// lines, and a full line dries with a sun glint and steam puffs before the
// clothes flutter off and the line rolls away. Reduced motion turns off the
// sway and the glint (a flash); the clothes then float off without turning.

/** A running effect the animation queue can end early: `finish` puts its end state in place. */
export interface FxPiece {
  tween: Tweens.Tween;
  finish: () => void;
}

export interface SwaySettings {
  /** Largest turn either way, radians. */
  angle: number;
  /** One full swing there and back, ms. */
  periodMs: number;
}

/** A fixed phase per item from its id, so neighbours don't swing in step. */
function phaseOf(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return ((hash >>> 0) % 1000) / 1000;
}

/** Gentle swinging of every item hanging on a line. */
export class LineSway {
  private readonly swinging = new Set<string>();
  private readonly views: ReadonlyMap<string, ItemView>;
  private readonly motion: Motion;
  private readonly settings: SwaySettings;
  private readonly stopListening: () => void;

  constructor(views: ReadonlyMap<string, ItemView>, motion: Motion, settings: SwaySettings) {
    this.views = views;
    this.motion = motion;
    this.settings = settings;
    // Switching to reduced motion stops the swing at once.
    this.stopListening = motion.onChange((setting) => {
      if (setting === 'reduced') for (const id of this.swinging) this.views.get(id)?.setSwing(0);
    });
  }

  /** Items swinging now. */
  get ids(): string[] {
    return [...this.swinging];
  }

  /** Starts an item swinging once it hangs on a line (logged once per item). */
  add(id: string): void {
    if (this.swinging.has(id)) return;
    this.swinging.add(id);
    this.motion.record('line.sway');
  }

  /** Stops an item (it dried, or left the line). */
  remove(id: string): void {
    if (!this.swinging.delete(id)) return;
    this.views.get(id)?.setSwing(0);
  }

  /** Makes the swinging set match the items hanging now (after undo, continue or a check). */
  sync(hanging: readonly string[]): void {
    for (const id of [...this.swinging]) if (!hanging.includes(id)) this.remove(id);
    for (const id of hanging) this.add(id);
  }

  /** Called every frame with the scene clock. */
  update(timeMs: number): void {
    if (this.motion.reduced) return;
    const { angle, periodMs } = this.settings;
    for (const id of this.swinging) {
      const phase = phaseOf(id);
      this.views.get(id)?.setSwing(Math.sin((timeMs / periodMs + phase) * Math.PI * 2) * angle);
    }
  }

  destroy(): void {
    this.stopListening();
    this.swinging.clear();
  }
}

export interface DryLook {
  /** Rope ends and height, CSS px. */
  startX: number;
  endX: number;
  ropeY: number;
  /** Size of a hung item, CSS px (puffs and the glint scale with it). */
  itemSize: number;
  glintColour: number;
  /** How far the clothes rise as they flutter off, CSS px. */
  rise: number;
  depth: number;
}

/** The sun glint: a sparkle that runs along the rope and flashes. Full motion only. */
export function glint(
  scene: Scene,
  look: DryLook,
  duration: number,
  motion: Motion,
): FxPiece | undefined {
  return motion.pick(
    'dry.glint',
    () => {
      const size = look.itemSize * 0.7;
      const image = scene.add
        .image(look.startX, look.ropeY, placeholderAtlas, partFrames.glint)
        .setTint(look.glintColour)
        .setDepth(look.depth)
        .setDisplaySize(size, size)
        .setAlpha(0);
      const progress = { t: 0 };
      const tween = scene.tweens.add({
        targets: progress,
        t: 1,
        duration,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          const t = progress.t;
          const pulse = Math.sin(t * Math.PI);
          image
            .setPosition(look.startX + (look.endX - look.startX) * t, look.ropeY)
            .setAlpha(pulse)
            .setDisplaySize(size * (0.6 + pulse * 0.6), size * (0.6 + pulse * 0.6))
            .setRotation(t * Math.PI);
        },
      });
      return {
        tween,
        finish: () => {
          image.destroy();
        },
      };
    },
    () => undefined,
  );
}

/** Steam puffs rising from each hung item as the line dries (both motion settings). */
export function puffs(
  scene: Scene,
  points: readonly { x: number; y: number }[],
  look: DryLook,
  duration: number,
  motion: Motion,
  random: Random,
): FxPiece {
  motion.record('dry.puffs');
  const images: GameObjects.Image[] = points.map((point) =>
    scene.add
      .image(point.x, point.y, placeholderAtlas, partFrames.puff)
      .setDepth(look.depth)
      .setAlpha(0),
  );
  const starts = points.map(() => random.next() * 0.3);
  const drift = points.map(() => (random.next() - 0.5) * look.itemSize * 0.6);
  const progress = { t: 0 };
  const tween = scene.tweens.add({
    targets: progress,
    t: 1,
    duration,
    onUpdate: () => {
      images.forEach((image, index) => {
        const start = starts[index] ?? 0;
        const point = points[index];
        if (point === undefined) return;
        const local = Math.max(0, Math.min(1, (progress.t - start) / (1 - start)));
        const size = look.itemSize * (0.5 + local * 0.7);
        image
          .setPosition(point.x + (drift[index] ?? 0) * local, point.y - look.rise * 0.5 * local)
          .setDisplaySize(size, size)
          .setAlpha(local === 0 ? 0 : 0.85 * (1 - local));
      });
    },
  });
  return {
    tween,
    finish: () => {
      for (const image of images) image.destroy();
    },
  };
}

/**
 * A dried item flutters up and off: it drifts sideways and turns back and
 * forth as it fades. Under reduced motion it floats straight up and fades.
 */
export function flutterAway(
  scene: Scene,
  view: ItemView,
  look: DryLook,
  options: { duration: number; delay: number; index: number },
  motion: Motion,
): Tweens.Tween {
  const from = { ...view.rect };
  const progress = { t: 0 };
  const side = options.index % 2 === 0 ? 1 : -1;
  const turning = !motion.reduced;
  motion.record('dry.flutter');
  return scene.tweens.add({
    targets: progress,
    t: 1,
    duration: options.duration,
    delay: options.delay,
    ease: 'Quad.easeIn',
    onUpdate: () => {
      const t = progress.t;
      const drift = turning ? Math.sin(t * Math.PI * 2) * from.w * 0.4 * side : 0;
      view.place({ ...from, x: from.x + drift, y: from.y - look.rise * t });
      if (turning) view.setRotation(Math.sin(t * Math.PI * 3) * 0.35 * side);
      view.setAlpha(1 - t);
    },
  });
}
