import type { Rect } from '@layout/index';
import type { Scene, Tweens } from 'phaser';
import type { ItemView } from '../views/ItemView';
import type { Motion } from './motion';

// Arc flight (PLAN step 4.1, FEATURES 17.3 and 19): an item flies from where it
// is to its peg or basket slot along an eased arc, then lands with a small
// squash. The tween is made inside the tap handler, so the item moves on the
// first frame drawn after the tap. Under reduced motion the landing is a brief
// brightening instead of a squash.

export interface ArcSettings {
  /** Arc height as a share of the flight distance. */
  arcShare: number;
  /** Arc height limits, CSS px. */
  minArc: number;
  maxArc: number;
}

interface Point {
  x: number;
  y: number;
}

function centre(r: Rect): Point {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/** How high the arc rises above the straight path, CSS px. */
export function arcLift(from: Rect, to: Rect, settings: ArcSettings): number {
  const a = centre(from);
  const b = centre(to);
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  return Math.min(settings.maxArc, Math.max(settings.minArc, distance * settings.arcShare));
}

/**
 * The item's rectangle at progress t (0 to 1) along the arc: its centre follows
 * a curve whose middle point is `lift` px above the straight path; its size
 * changes evenly.
 */
export function arcRect(from: Rect, to: Rect, t: number, lift: number): Rect {
  const a = centre(from);
  const b = centre(to);
  const control = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
  const u = 1 - t;
  const x = u * u * a.x + 2 * u * t * control.x + t * t * b.x;
  const y = u * u * a.y + 2 * u * t * control.y + t * t * b.y;
  const w = from.w + (to.w - from.w) * t;
  const h = from.h + (to.h - from.h) * t;
  return { x: x - w / 2, y: y - h / 2, w, h };
}

export interface FlightOptions {
  duration: number;
  arc: ArcSettings;
  /** Called when the item first moves, inside the call that starts the flight (timing checks). */
  onFirstFrame?: () => void;
}

/** Flies an item along an arc to a rectangle. */
export function flyArc(
  scene: Scene,
  view: ItemView,
  to: Rect,
  options: FlightOptions,
): Tweens.Tween {
  const from = { ...view.rect };
  const lift = arcLift(from, to, options.arc);
  const progress = { t: 0 };
  view.resetEffects();
  const tween = scene.tweens.add({
    targets: progress,
    t: 1,
    duration: options.duration,
    // Fast start: the item leaves the pile at once, then eases onto its peg.
    ease: 'Quad.easeOut',
    onUpdate: () => {
      view.place(arcRect(from, to, progress.t, lift));
    },
    onComplete: () => {
      view.place(to);
    },
  });
  // Tweens first update on the next game step; place the item one frame along
  // now, so the very next frame drawn after the tap already shows it moving.
  view.place(
    arcRect(from, to, quadOut(Math.min(1, frameMs / Math.max(1, options.duration))), lift),
  );
  options.onFirstFrame?.();
  return tween;
}

/** One frame at 60 fps, ms. */
const frameMs = 1000 / 60;

function quadOut(t: number): number {
  return t * (2 - t);
}

export interface LandingSettings {
  duration: number;
  /** How much the item squashes at most (0.15 = 15% wider and shorter). */
  squash: number;
  /** How bright the still version gets (0 to 1). */
  glow: number;
}

/** The landing: a squash and a tiny bounce back, or a brief brightening under reduced motion. */
export function land(
  scene: Scene,
  view: ItemView,
  settings: LandingSettings,
  motion: Motion,
): Tweens.Tween {
  const progress = { t: 0 };
  return motion.pick(
    'flight.land',
    () =>
      scene.tweens.add({
        targets: progress,
        t: 1,
        duration: settings.duration,
        onUpdate: () => {
          // One squash that eases out with a small overshoot (the bounce).
          const s = Math.sin(progress.t * Math.PI * 1.5) * (1 - progress.t) * settings.squash;
          view.setSquash(1 + s, 1 - s);
        },
        onComplete: () => {
          view.setSquash(1, 1);
        },
      }),
    () =>
      scene.tweens.add({
        targets: progress,
        t: 1,
        duration: settings.duration,
        onUpdate: () => {
          view.setGlow(Math.sin(progress.t * Math.PI) * settings.glow);
        },
        onComplete: () => {
          view.setGlow(0);
        },
      }),
  );
}
