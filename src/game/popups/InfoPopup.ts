import { t } from '@i18n/index';
import type { Rect } from '@layout/index';
import { FittedText } from '@ui/text';
import type { UiPlace, UiTheme } from '@ui/theme';
import type { Scene } from 'phaser';
import type { PopupShape } from '../flow/PopupHost';
import { GamePopup, popupDepth } from './GamePopup';

// A popup with a title, a sentence and OK: news waiting on Home, and "coming soon" for screens
// that arrive in later phases (shop, daily reward, events, missions).

const textSize = 20;

export class InfoPopup extends GamePopup {
  readonly priority: number;
  private readonly message: FittedText;

  constructor(
    scene: Scene,
    theme: UiTheme,
    options: { id: string; title: string; text: string; priority?: number; onOk: () => void },
  ) {
    super(scene, theme, {
      id: options.id,
      title: options.title,
      buttons: [{ id: 'primary', label: t('popup.ok'), onPress: options.onOk }],
    });
    this.priority = options.priority ?? 0;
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
    return { buttons: 1, close: false };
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
