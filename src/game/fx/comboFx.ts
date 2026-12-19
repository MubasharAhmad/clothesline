import type { LayoutConfig } from '@config/index';
import type { Rect } from '@layout/index';
import { FittedText } from '@ui/text';
import type { GameObjects, Scene } from 'phaser';
import type { FxPiece } from './lineFx';
import type { Motion } from './motion';

// The line-dry payoff (PLAN step 4.5, FEATURES 19): when a line dries the
// screen glows briefly (after a small hit pause, which the animation queue
// adds), and when two or more lines dry from one tap a "Double dry!" text pops
// up over the lines. The glow is a flash, so reduced motion leaves it out; the
// text then fades in and out without the pop.

export interface ComboSettings {
  glowColour: number;
  glowAlpha: number;
  textColour: string;
  textSize: number;
  /** How much the text grows as it pops in (0.3 = 30%). */
  textPop: number;
}

export interface TextPlace {
  box: Rect;
  textScale: number;
  renderScale: number;
}

export class ComboFx {
  private readonly scene: Scene;
  private readonly motion: Motion;
  private readonly settings: ComboSettings;
  private readonly glowRect: GameObjects.Graphics;
  private readonly text: FittedText;
  private readonly shownTexts: string[] = [];

  constructor(
    scene: Scene,
    motion: Motion,
    settings: ComboSettings,
    sizes: LayoutConfig['text'],
    depth: number,
  ) {
    this.scene = scene;
    this.motion = motion;
    this.settings = settings;
    this.glowRect = scene.add.graphics().setDepth(depth).setVisible(false).setName('dryGlow');
    this.text = new FittedText(
      scene,
      '',
      { size: settings.textSize, colour: settings.textColour, bold: true, align: 'centre' },
      sizes,
    );
    this.text.object
      .setDepth(depth)
      .setVisible(false)
      .setName('comboText')
      .setStroke('#2b2d42', Math.max(2, settings.textSize / 8));
  }

  /** Combo texts shown so far, for the browser tests. */
  get shown(): readonly string[] {
    return this.shownTexts;
  }

  /** A brief warm glow over the whole screen. Full motion only. */
  glow(viewport: Rect, duration: number): FxPiece | undefined {
    return this.motion.pick(
      'dry.glow',
      () => {
        const rect = this.glowRect;
        rect.clear();
        rect.fillStyle(this.settings.glowColour, 1);
        rect.fillRect(viewport.x, viewport.y, viewport.w, viewport.h);
        rect.setVisible(true).setAlpha(this.settings.glowAlpha);
        const progress = { t: 0 };
        const tween = this.scene.tweens.add({
          targets: progress,
          t: 1,
          duration,
          ease: 'Quad.easeOut',
          onUpdate: () => {
            rect.setAlpha(this.settings.glowAlpha * (1 - progress.t));
          },
        });
        return {
          tween,
          finish: () => {
            rect.setVisible(false);
          },
        };
      },
      () => undefined,
    );
  }

  /** The combo text ("Double dry!") over the lines, for `duration` ms. */
  combo(label: string, place: TextPlace, duration: number): FxPiece {
    this.shownTexts.push(label);
    this.text.setText(label);
    this.text.layout(place);
    const object = this.text.object.setVisible(true).setAlpha(0).setScale(1);
    const popping = !this.motion.reduced;
    this.motion.record('dry.combo');
    const progress = { t: 0 };
    const tween = this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration,
      onUpdate: () => {
        const t = progress.t;
        // In over the first fifth, hold, out over the last third.
        const alpha = Math.min(1, t * 5, (1 - t) * 3);
        object.setAlpha(alpha);
        if (popping) {
          const pop = t < 0.2 ? 1 + this.settings.textPop * Math.sin((t / 0.2) * Math.PI) : 1;
          object.setScale(pop);
        }
      },
    });
    return {
      tween,
      finish: () => {
        object.setVisible(false).setScale(1);
      },
    };
  }

  destroy(): void {
    this.text.destroy();
    this.glowRect.destroy();
  }
}
