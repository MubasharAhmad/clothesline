import type { DisplayConfig } from '@config/schemas';
import { t } from '@i18n/index';
import type { Rect } from '@layout/index';
import { Display, type GameObjects, type Scene } from 'phaser';

type UiConfig = DisplayConfig['ui'];

/** Draws above everything else in the scene. */
const panelDepth = 10_000;

/**
 * The friendly "Please make the window a little bigger" panel (RESPONSIVE.md
 * section 3.3). It covers the whole viewport so nothing behind it can be tapped.
 */
export class TooSmallPanel {
  private readonly fill: GameObjects.Rectangle;
  private readonly message: GameObjects.Text;
  private readonly padding: number;

  constructor(scene: Scene, ui: UiConfig) {
    this.padding = ui.messagePadding;
    this.fill = scene.add
      .rectangle(0, 0, 1, 1, Display.Color.HexStringToColor(ui.panelColour).color)
      .setOrigin(0)
      .setDepth(panelDepth)
      .setInteractive();
    this.message = scene.add
      .text(0, 0, t('screen.tooSmall'), {
        fontFamily: 'system-ui, sans-serif',
        fontSize: `${String(ui.messageFontSize)}px`,
        color: ui.textColour,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(panelDepth);
    this.hide();
  }

  get visible(): boolean {
    return this.fill.visible;
  }

  get text(): string {
    return this.message.text;
  }

  /** Shows the panel over the whole viewport. */
  show(viewport: Rect, renderScale: number): void {
    this.fill.setPosition(viewport.x, viewport.y).setSize(viewport.w, viewport.h);
    this.fill.setVisible(true);
    const wrapWidth = Math.max(1, viewport.w - 2 * this.padding);
    this.message
      .setResolution(renderScale)
      .setWordWrapWidth(wrapWidth)
      .setPosition(viewport.x + viewport.w / 2, viewport.y + viewport.h / 2)
      .setVisible(true);
  }

  hide(): void {
    this.fill.setVisible(false);
    this.message.setVisible(false);
  }
}
