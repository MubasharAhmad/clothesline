import type { Rect } from '@layout/index';
import type { GameObjects, Scene } from 'phaser';
import type { UiTheme } from './theme';

// A panel (PLAN 8.1): a rounded card, with an optional dimmed backdrop over the whole screen for
// popups. The backdrop only darkens: screens stop their own taps while a popup is open, so no
// tap zone has to leave the safe area.

const radius = 16;

export class Panel {
  private readonly dim: GameObjects.Graphics | undefined;
  private readonly card: GameObjects.Graphics;
  private readonly theme: UiTheme;

  constructor(scene: Scene, theme: UiTheme, options: { dim: boolean; depth?: number }) {
    this.theme = theme;
    const depth = options.depth ?? 0;
    this.dim = options.dim ? scene.add.graphics().setDepth(depth) : undefined;
    this.card = scene.add.graphics().setDepth(depth);
  }

  /** Draws the card in `box`; `viewport` is the whole screen, for the backdrop. */
  layout(box: Rect, viewport: Rect): void {
    this.dim
      ?.clear()
      .fillStyle(this.theme.dim, this.theme.dimAlpha)
      .fillRect(viewport.x, viewport.y, viewport.w, viewport.h);
    this.card
      .clear()
      .fillStyle(this.theme.panel)
      .fillRoundedRect(box.x, box.y, box.w, box.h, radius);
  }

  setVisible(visible: boolean): void {
    this.dim?.setVisible(visible);
    this.card.setVisible(visible);
  }

  destroy(): void {
    this.dim?.destroy();
    this.card.destroy();
  }
}
