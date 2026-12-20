import type { Rect } from '@layout/index';
import type { Focusable } from '@ui/focus';
import { Popup, type PopupButton, type PopupFrame } from '@ui/Popup';
import type { UiPlace, UiTheme } from '@ui/theme';
import type { Scene } from 'phaser';
import type { PopupInfo, PopupShape, ScenePopup } from '../flow/PopupHost';

// Base for the game's popups (PLAN 8.5 to 8.8): a UI kit Popup plus the owner's body content,
// shown one at a time through a PopupHost.

/** Popups draw over the gameplay views and the win effects' backdrop. */
export const popupDepth = 1000;

export abstract class GamePopup implements ScenePopup {
  readonly id: string;
  protected readonly scene: Scene;
  protected readonly theme: UiTheme;
  protected readonly ui: Popup;

  constructor(
    scene: Scene,
    theme: UiTheme,
    options: { id: string; title: string; buttons: readonly PopupButton[]; onClose?: () => void },
  ) {
    this.id = options.id;
    this.scene = scene;
    this.theme = theme;
    this.ui = new Popup(scene, theme, {
      id: options.id,
      title: options.title,
      buttons: options.buttons,
      ...(options.onClose === undefined ? {} : { onClose: options.onClose }),
      depth: popupDepth,
    });
  }

  abstract get shape(): PopupShape;

  get visible(): boolean {
    return this.ui.visible;
  }

  show(): void {
    this.ui.setVisible(true);
    this.setBodyVisible(true);
  }

  hide(): void {
    this.ui.setVisible(false);
    this.setBodyVisible(false);
  }

  layout(frame: PopupFrame): void {
    this.ui.layout(frame);
    this.layoutBody(this.ui.contentBox, frame.place);
  }

  focusables(): Focusable[] {
    return [...this.bodyFocusables(), ...this.ui.focusables()];
  }

  mainAction(): void {
    this.ui.button('primary')?.press();
  }

  info(): PopupInfo {
    const buttons: Record<string, { x: number; y: number }> = {};
    for (const id of ['primary', 'secondary', 'tertiary']) {
      const button = this.ui.button(id);
      if (button?.visible === true) buttons[id] = button.centre;
    }
    const close = this.ui.close;
    if (close?.visible === true) buttons.close = close.centre;
    return { id: this.id, title: this.ui.title, buttons, text: this.texts() };
  }

  destroy(): void {
    this.ui.destroy();
    this.destroyBody();
  }

  /** Middle of the main button, for tests. */
  get primaryCentre(): { x: number; y: number } {
    return this.ui.button('primary')?.centre ?? { x: 0, y: 0 };
  }

  protected abstract layoutBody(box: Rect, place: UiPlace): void;
  protected abstract setBodyVisible(visible: boolean): void;
  protected abstract destroyBody(): void;

  protected bodyFocusables(): Focusable[] {
    return [];
  }

  /** Body text shown now, by name, for tests. */
  protected texts(): Record<string, string> {
    return {};
  }
}
