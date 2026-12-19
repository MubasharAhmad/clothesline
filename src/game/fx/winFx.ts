import type { Random } from '@core/random';
import type { Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';
import type { FxPiece } from './lineFx';
import type { Motion } from './motion';
import { Pool } from './pool';

// Win effects (PLAN step 4.6, FEATURES 19): fabric-scrap confetti falls over
// the screen, and coins fly from the lines to the coin counter, which ticks up
// as they land. Both use object pools, warmed when the level starts, so a win
// makes no new objects. Reduced motion keeps both (they are not shake, flash
// or sway) but the scraps fall without spinning.

export interface WinSettings {
  confettiCount: number;
  coinCount: number;
  /** Scrap size as a share of the screen's shorter side. */
  scrapShare: number;
}

export interface PoolStats {
  created: number;
  active: number;
}

interface Scrap {
  image: GameObjects.Image;
  x: number;
  delay: number;
  swing: number;
  spin: number;
  phase: number;
}

export class WinFx {
  private readonly scene: Scene;
  private readonly motion: Motion;
  private readonly settings: WinSettings;
  private readonly random: Random;
  private readonly scraps: Pool<GameObjects.Image>;
  private readonly coinImages: Pool<GameObjects.Image>;

  constructor(scene: Scene, motion: Motion, settings: WinSettings, random: Random, depth: number) {
    this.scene = scene;
    this.motion = motion;
    this.settings = settings;
    this.random = random;
    const hide = (image: GameObjects.Image): void => {
      image.setVisible(false).setRotation(0).setAlpha(1);
    };
    this.scraps = new Pool(
      () => scene.add.image(0, 0, placeholderAtlas, partFrames.scrap).setDepth(depth),
      hide,
    );
    this.coinImages = new Pool(
      () => scene.add.image(0, 0, placeholderAtlas, partFrames.coin).setDepth(depth),
      hide,
    );
    this.scraps.warm(settings.confettiCount);
    this.coinImages.warm(settings.coinCount);
  }

  /** How many pooled objects exist and are in use, for the browser tests. */
  get pools(): { confetti: PoolStats; coins: PoolStats } {
    return {
      confetti: { created: this.scraps.created, active: this.scraps.active },
      coins: { created: this.coinImages.created, active: this.coinImages.active },
    };
  }

  /** Scraps in the level's colours fall from above the screen and flutter down. */
  confetti(viewport: Rect, colours: readonly number[], duration: number): FxPiece {
    this.motion.record('win.confetti');
    const spinning = !this.motion.reduced;
    const size = Math.min(viewport.w, viewport.h) * this.settings.scrapShare;
    const scraps: Scrap[] = [];
    for (let i = 0; i < this.settings.confettiCount; i += 1) {
      const image = this.scraps.acquire();
      const colour = colours[i % Math.max(1, colours.length)] ?? 0xffffff;
      image
        .setTint(colour)
        .setDisplaySize(size, size * 0.66)
        .setVisible(true)
        .setPosition(0, viewport.y - size * 2);
      scraps.push({
        image,
        x: viewport.x + this.random.next() * viewport.w,
        delay: this.random.next() * 0.35,
        swing: (0.5 + this.random.next()) * size * 1.5,
        spin: (this.random.next() - 0.5) * Math.PI * 6,
        phase: this.random.next() * Math.PI * 2,
      });
    }
    const progress = { t: 0 };
    const fall = viewport.h + size * 4;
    const tween = this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration,
      onUpdate: () => {
        for (const scrap of scraps) {
          const local = Math.max(0, (progress.t - scrap.delay) / (1 - scrap.delay));
          const y = viewport.y - size * 2 + fall * local * (0.6 + 0.4 * local);
          const x = scrap.x + Math.sin(local * Math.PI * 3 + scrap.phase) * scrap.swing;
          scrap.image.setPosition(x, y).setAlpha(local > 0.85 ? (1 - local) / 0.15 : 1);
          if (spinning) scrap.image.setRotation(scrap.phase + scrap.spin * local);
        }
      },
    });
    return {
      tween,
      finish: () => {
        for (const scrap of scraps) this.scraps.release(scrap.image);
      },
    };
  }

  /**
   * Coins fly one after another from `from` to the counter at `to`; `onLand`
   * hears how many have landed so far (the counter ticks up with it).
   */
  coins(
    from: Rect,
    to: { x: number; y: number; size: number },
    duration: number,
    onLand: (landed: number, total: number) => void,
  ): FxPiece {
    this.motion.record('win.coins');
    const total = this.settings.coinCount;
    const images = Array.from({ length: total }, () => this.coinImages.acquire());
    const starts = images.map(() => ({
      x: from.x + this.random.next() * from.w,
      y: from.y + this.random.next() * from.h,
    }));
    const flight = 0.55;
    const stagger = (1 - flight) / Math.max(1, total - 1);
    let landed = 0;
    const progress = { t: 0 };
    const tween = this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration,
      onUpdate: () => {
        images.forEach((image, index) => {
          const start = starts[index];
          if (start === undefined) return;
          const local = (progress.t - index * stagger) / flight;
          if (local <= 0) return;
          if (local >= 1) {
            if (image.visible) {
              image.setVisible(false);
              landed += 1;
              onLand(landed, total);
            }
            return;
          }
          // Up and over to the counter, shrinking a little on the way.
          const e = local * local * (3 - 2 * local);
          const lift = Math.sin(local * Math.PI) * to.size * 2;
          const size = to.size * (1.3 - 0.3 * e);
          image
            .setVisible(true)
            .setPosition(start.x + (to.x - start.x) * e, start.y + (to.y - start.y) * e - lift)
            .setDisplaySize(size, size);
        });
      },
    });
    return {
      tween,
      finish: () => {
        for (const image of images) this.coinImages.release(image);
        if (landed < total) onLand(total, total);
      },
    };
  }
}
