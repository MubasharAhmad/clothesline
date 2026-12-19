import type { LayoutConfig } from '@config/index';
import type { LayoutSpec } from '@layout/index';
import { rect } from '@layout/index';
import { FittedText } from '@ui/text';
import type { GameObjects, Scene } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';

// The gameplay top bar (FEATURES 4.1): the level name and the pause button.
// Pause opens nothing yet; the pause popup comes with the screen flow (Phase 8).

const titleSize = 22;
/** Space kept between the title and the pause button, CSS px. */
const gap = 8;

export class TopBarView {
  private readonly title: FittedText;
  private readonly pause: GameObjects.Image;

  constructor(scene: Scene, label: string, colour: string, text: LayoutConfig['text']) {
    this.title = new FittedText(
      scene,
      label,
      { size: titleSize, colour, bold: true, align: 'start' },
      text,
    );
    this.title.object.setName('levelTitle');
    this.pause = scene.add.image(0, 0, placeholderAtlas, partFrames.pause).setName('pause');
  }

  layout(spec: LayoutSpec, renderScale: number): void {
    const bar = spec.regions.topBar;
    const button = spec.buttons.find((entry) => entry.id === 'pause')?.rect;
    if (bar === undefined) return;
    if (button !== undefined) {
      this.pause.setPosition(button.x + button.w / 2, button.y + button.h / 2);
      this.pause.setDisplaySize(button.w, button.h);
    }
    // The title takes the bar, minus the pause button's side.
    const leftOfButton = button === undefined ? bar.w : Math.max(0, button.x - bar.x - gap);
    const rightOfButton =
      button === undefined ? 0 : Math.max(0, bar.x + bar.w - (button.x + button.w) - gap);
    const box =
      leftOfButton >= rightOfButton
        ? rect(bar.x, bar.y, leftOfButton, bar.h)
        : rect(bar.x + bar.w - rightOfButton, bar.y, rightOfButton, bar.h);
    this.title.layout({ box, textScale: spec.textScale, renderScale });
  }
}
