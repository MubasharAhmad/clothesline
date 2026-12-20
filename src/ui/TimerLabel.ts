import type { Rect } from '@layout/index';
import type { Scene } from 'phaser';
import { formatTimer } from './logic';
import { FittedText } from './text';
import type { UiPlace, UiTheme } from './theme';

// A timer label (PLAN 8.1): time left as "m:ss" or "h:mm:ss", for lives refills, events and
// offers. The screen tells it the time left; it never reads a clock itself, so tests stay fixed.

const textSize = 18;

export class TimerLabel {
  private readonly text: FittedText;
  private left = 0;

  constructor(scene: Scene, theme: UiTheme, id: string, depth = 0) {
    this.text = new FittedText(
      scene,
      formatTimer(0),
      { size: textSize, colour: theme.text, bold: true },
      theme.sizes,
    );
    this.text.object.setName(id).setDepth(depth);
  }

  get remainingMs(): number {
    return this.left;
  }

  get shown(): string {
    return this.text.object.text;
  }

  setRemaining(ms: number): void {
    this.left = Math.max(0, ms);
    const next = formatTimer(this.left);
    if (next !== this.text.object.text) this.text.setText(next);
  }

  layout(box: Rect, place: UiPlace): void {
    this.text.layout({ box, ...place });
  }

  setVisible(visible: boolean): void {
    this.text.object.setVisible(visible);
  }

  destroy(): void {
    this.text.destroy();
  }
}
