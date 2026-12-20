import { type Rect, rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { FittedText } from './text';
import type { UiPlace, UiTheme } from './theme';

// A progress bar (PLAN 8.1): a rounded track that fills from the left, with an optional label
// beside it ("3/10").

const textSize = 16;
/** Share of the box width the label takes when there is one. */
const labelShare = 0.28;
const gap = 8;

export class ProgressBar {
  private readonly bar: GameObjects.Graphics;
  private readonly label: FittedText | undefined;
  private readonly theme: UiTheme;
  private amount = 0;
  private trackBox: Rect = rect(0, 0, 0, 0);

  constructor(
    scene: Scene,
    theme: UiTheme,
    options: { id: string; label?: string; depth?: number },
  ) {
    this.theme = theme;
    const depth = options.depth ?? 0;
    this.bar = scene.add.graphics().setDepth(depth).setName(options.id);
    if (options.label !== undefined) {
      this.label = new FittedText(
        scene,
        options.label,
        { size: textSize, colour: theme.text, bold: true },
        theme.sizes,
      );
      this.label.object.setName(`${options.id}Label`).setDepth(depth);
    }
  }

  /** 0 to 1. */
  get value(): number {
    return this.amount;
  }

  setValue(value: number, label?: string): void {
    this.amount = Math.min(1, Math.max(0, value));
    if (label !== undefined) this.label?.setText(label);
    this.draw();
  }

  layout(box: Rect, place: UiPlace): void {
    if (this.label === undefined) {
      this.trackBox = box;
    } else {
      const labelW = box.w * labelShare;
      this.trackBox = rect(box.x, box.y, box.w - labelW - gap, box.h);
      this.label.layout({ box: rect(box.x + box.w - labelW, box.y, labelW, box.h), ...place });
    }
    this.draw();
  }

  setVisible(visible: boolean): void {
    this.bar.setVisible(visible);
    this.label?.object.setVisible(visible);
  }

  destroy(): void {
    this.bar.destroy();
    this.label?.destroy();
  }

  private draw(): void {
    const b = this.trackBox;
    const r = b.h / 2;
    this.bar.clear().fillStyle(this.theme.progressTrack).fillRoundedRect(b.x, b.y, b.w, b.h, r);
    const fill = b.w * this.amount;
    if (fill >= b.h)
      this.bar.fillStyle(this.theme.progress).fillRoundedRect(b.x, b.y, fill, b.h, r);
    else if (fill > 0)
      this.bar.fillStyle(this.theme.progress).fillCircle(b.x + r, b.y + r, r * (fill / b.h));
  }
}
