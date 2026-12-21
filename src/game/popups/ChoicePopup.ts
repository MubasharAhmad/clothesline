import type { Rect } from '@layout/index';
import type { PopupButton } from '@ui/Popup';
import { FittedText } from '@ui/text';
import type { UiPlace, UiTheme } from '@ui/theme';
import type { Scene } from 'phaser';
import type { PopupShape } from '../flow/PopupHost';
import { GamePopup, popupDepth } from './GamePopup';

// A popup with a title, a sentence and two choices: "Welcome back" on a resumed level (PLAN 9.4)
// and the "Delete my data" confirm (PLAN 9.7). The main choice is on the right.

const textSize = 20;

export interface ChoiceOptions {
  id: string;
  title: string;
  text: string;
  /** The main button (right; Enter presses it). */
  primary: Omit<PopupButton, 'id'>;
  /** The other choice (left). */
  secondary: Omit<PopupButton, 'id'>;
}

export class ChoicePopup extends GamePopup {
  private readonly message: FittedText;

  constructor(scene: Scene, theme: UiTheme, options: ChoiceOptions) {
    super(scene, theme, {
      id: options.id,
      title: options.title,
      buttons: [
        { id: 'secondary', style: 'secondary', ...options.secondary },
        { id: 'primary', ...options.primary },
      ],
    });
    this.message = new FittedText(
      scene,
      options.text,
      { size: textSize, colour: theme.text },
      theme.sizes,
    );
    this.message.object.setName(`${options.id}Text`).setDepth(popupDepth);
    this.message.object.setVisible(false);
  }

  get shape(): PopupShape {
    return { buttons: 2, close: false };
  }

  protected layoutBody(box: Rect, place: UiPlace): void {
    this.message.layout({ box, ...place });
  }

  protected setBodyVisible(visible: boolean): void {
    this.message.object.setVisible(visible);
  }

  protected destroyBody(): void {
    this.message.destroy();
  }

  protected override texts(): Record<string, string> {
    return { text: this.message.object.text };
  }
}
