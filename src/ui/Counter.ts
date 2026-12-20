import { type Rect, rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { drawIcon, type IconKind } from './icons';
import { FittedText } from './text';
import type { UiPlace, UiTheme } from './theme';

// A counter (PLAN 8.1): an icon and a number, for coins, lives and stars.

export type CounterKind = 'coins' | 'lives' | 'stars';

const icons: Record<CounterKind, IconKind> = { coins: 'coin', lives: 'heart', stars: 'star' };
const textSize = 20;
/** The icon's share of the box height. */
const iconShare = 0.8;
const gap = 6;

export class Counter {
  readonly kind: CounterKind;
  private readonly icon: GameObjects.Graphics;
  private readonly label: FittedText;
  private readonly theme: UiTheme;
  private amount: number;
  private box: Rect = rect(0, 0, 0, 0);
  private place: UiPlace = { textScale: 1, renderScale: 1 };
  private readonly format: (value: number) => string;

  /** `format` turns the number into the text shown, for example "+20" on the win screen. */
  constructor(
    scene: Scene,
    theme: UiTheme,
    kind: CounterKind,
    value: number,
    depth = 0,
    format: (value: number) => string = String,
  ) {
    this.kind = kind;
    this.theme = theme;
    this.amount = value;
    this.format = format;
    this.icon = scene.add.graphics().setDepth(depth).setName(`${kind}Icon`);
    this.label = new FittedText(
      scene,
      format(value),
      { size: textSize, colour: theme.text, bold: true, align: 'start' },
      theme.sizes,
    );
    this.label.object.setName(`${kind}Count`).setDepth(depth);
  }

  get value(): number {
    return this.amount;
  }

  /** Middle of the icon, where flying coins land. */
  get iconCentre(): { x: number; y: number } {
    const size = this.box.h * iconShare;
    return { x: this.box.x + size / 2, y: this.box.y + this.box.h / 2 };
  }

  setValue(value: number): void {
    this.amount = value;
    this.label.setText(this.format(value));
  }

  layout(box: Rect, place: UiPlace): void {
    this.box = box;
    this.place = place;
    const size = Math.min(box.h * iconShare, box.w / 2);
    const fill =
      this.kind === 'coins'
        ? this.theme.coin
        : this.kind === 'lives'
          ? this.theme.heart
          : this.theme.star;
    this.icon.clear();
    drawIcon(
      this.icon,
      icons[this.kind],
      rect(box.x, box.y + (box.h - size) / 2, size, size),
      fill,
      this.theme.panel,
    );
    const textX = box.x + size + gap;
    this.label.layout({
      box: rect(textX, box.y, Math.max(0, box.x + box.w - textX), box.h),
      ...this.place,
    });
  }

  setVisible(visible: boolean): void {
    this.icon.setVisible(visible);
    this.label.object.setVisible(visible);
  }

  destroy(): void {
    this.icon.destroy();
    this.label.destroy();
  }
}
