import { type Rect, rect } from '@layout/index';
import type { Scene } from 'phaser';
import { Button } from './Button';
import type { Focusable } from './focus';
import type { UiPlace, UiTheme } from './theme';

// Tabs (PLAN 8.1): a row of buttons, one per page; the selected one is drawn as primary.

const gap = 6;
/** Narrower than this per tab, the tabs go into two lines. */
export const minTabWidth = 100;
const textSize = 18;

export class Tabs {
  private readonly buttons: Button[];
  private current = 0;
  private readonly onSelect: (index: number) => void;

  constructor(
    scene: Scene,
    theme: UiTheme,
    options: {
      id: string;
      labels: readonly string[];
      depth?: number;
      onSelect: (index: number) => void;
    },
  ) {
    this.onSelect = options.onSelect;
    this.buttons = options.labels.map(
      (label, index) =>
        new Button(scene, theme, {
          id: `${options.id}${String(index)}`,
          style: index === 0 ? 'primary' : 'secondary',
          label,
          textSize,
          ...(options.depth === undefined ? {} : { depth: options.depth }),
          onPress: () => {
            this.select(index);
          },
        }),
    );
  }

  get selected(): number {
    return this.current;
  }

  /** Middle of each tab, for tests. */
  get centres(): { x: number; y: number }[] {
    return this.buttons.map((button) => button.centre);
  }

  get focusables(): Focusable[] {
    return this.buttons;
  }

  select(index: number): void {
    if (index < 0 || index >= this.buttons.length) return;
    this.current = index;
    this.buttons.forEach((button, i) => {
      button.setStyle(i === index ? 'primary' : 'secondary');
    });
    this.onSelect(index);
  }

  layout(box: Rect, place: UiPlace): void {
    const n = this.buttons.length;
    const cols = (box.w - (n - 1) * gap) / n >= minTabWidth ? n : Math.ceil(n / 2);
    const lines = Math.ceil(n / cols);
    const w = (box.w - (cols - 1) * gap) / cols;
    const h = (box.h - (lines - 1) * gap) / lines;
    this.buttons.forEach((button, i) => {
      const col = i % cols;
      const line = Math.floor(i / cols);
      button.layout(rect(box.x + col * (w + gap), box.y + line * (h + gap), w, h), place);
    });
  }

  destroy(): void {
    for (const button of this.buttons) button.destroy();
  }
}
