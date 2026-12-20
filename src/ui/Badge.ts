import { rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import { FittedText } from './text';
import type { UiPlace, UiTheme } from './theme';

// A badge (PLAN 8.1): a small red circle with a number, on the corner of a button to say
// something new is waiting there.

const textSize = 14;

export class Badge {
  private readonly circle: GameObjects.Graphics;
  private readonly label: FittedText;
  private readonly theme: UiTheme;
  private shown = true;

  constructor(scene: Scene, theme: UiTheme, id: string, text: string, depth = 0) {
    this.theme = theme;
    this.circle = scene.add.graphics().setDepth(depth);
    this.label = new FittedText(
      scene,
      text,
      { size: textSize, colour: theme.badgeText, bold: true },
      theme.sizes,
    );
    this.label.object.setName(`${id}Badge`).setDepth(depth);
  }

  get text(): string {
    return this.label.object.text;
  }

  setText(text: string): void {
    this.label.setText(text);
  }

  /** Puts the badge's middle at (x, y) with the given diameter. */
  layout(x: number, y: number, diameter: number, place: UiPlace): void {
    this.circle
      .clear()
      .fillStyle(this.theme.badge)
      .fillCircle(x, y, diameter / 2);
    this.label.layout({
      box: rect(x - diameter / 2, y - diameter / 2, diameter, diameter),
      ...place,
    });
    this.setVisible(this.shown);
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    this.circle.setVisible(visible);
    this.label.object.setVisible(visible);
  }

  destroy(): void {
    this.circle.destroy();
    this.label.destroy();
  }
}
