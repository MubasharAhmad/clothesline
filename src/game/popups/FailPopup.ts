import { t, tf } from '@i18n/index';
import { type Rect, rect } from '@layout/index';
import { FittedText } from '@ui/text';
import type { UiPlace, UiTheme } from '@ui/theme';
import type { Scene } from 'phaser';
import type { PopupShape } from '../flow/PopupHost';
import { GamePopup, popupDepth } from './GamePopup';

// The fail screen (FEATURES 16.1 item 8, PLAN 8.8): why the level ended, how close the player
// came ("You were 3 items away!"), and Retry or Home.

const reasonSize = 20;
const awaySize = 24;
const gap = 8;

export class FailPopup extends GamePopup {
  private readonly reason: FittedText;
  private readonly away: FittedText;

  constructor(scene: Scene, theme: UiTheme, actions: { retry: () => void; home: () => void }) {
    super(scene, theme, {
      id: 'fail',
      title: t('fail.title'),
      buttons: [
        { id: 'secondary', label: t('fail.home'), icon: 'home', onPress: actions.home },
        { id: 'primary', label: t('fail.retry'), icon: 'retry', onPress: actions.retry },
      ],
    });
    this.reason = new FittedText(scene, '', { size: reasonSize, colour: theme.text }, theme.sizes);
    this.reason.object.setName('failReason').setDepth(popupDepth);
    this.away = new FittedText(
      scene,
      '',
      { size: awaySize, colour: theme.text, bold: true },
      theme.sizes,
    );
    this.away.object.setName('failAway').setDepth(popupDepth);
    this.setBodyVisible(false);
  }

  get shape(): PopupShape {
    return { buttons: 2, close: false };
  }

  setResult(reason: string, itemsLeft: number): void {
    this.reason.setText(reason);
    this.away.setText(itemsLeft === 1 ? t('fail.awayOne') : tf('fail.away', { count: itemsLeft }));
  }

  protected layoutBody(box: Rect, place: UiPlace): void {
    const half = (box.h - gap) / 2;
    this.reason.layout({ box: rect(box.x, box.y, box.w, half), ...place });
    this.away.layout({ box: rect(box.x, box.y + half + gap, box.w, half), ...place });
  }

  protected setBodyVisible(visible: boolean): void {
    this.reason.object.setVisible(visible);
    this.away.object.setVisible(visible);
  }

  protected destroyBody(): void {
    this.reason.destroy();
    this.away.destroy();
  }

  protected override texts(): Record<string, string> {
    return { reason: this.reason.object.text, away: this.away.object.text };
  }
}
