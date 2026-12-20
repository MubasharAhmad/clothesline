import { t, tf } from '@i18n/index';
import { type Rect, rect } from '@layout/index';
import { FittedText } from '@ui/text';
import type { UiPlace, UiTheme } from '@ui/theme';
import type { Scene } from 'phaser';
import type { PopupShape } from '../flow/PopupHost';
import { GamePopup, popupDepth } from './GamePopup';

// The continue popup (FEATURES 6.2 and 16.1 item 7, PLAN 8.8): after the basket fills, offer 2
// more slots for coins or a rewarded ad. Both are placeholders until the wallet (Phase 10) and ads
// (Phase 17): the coin price shows and the continue is free; the ad button stays disabled. A
// warning shows when giving up would end a win streak.

const textSize = 20;
const warningSize = 18;
const gap = 8;

export class ContinuePopup extends GamePopup {
  private readonly message: FittedText;
  private readonly streak: FittedText;
  private streakShown = false;

  constructor(scene: Scene, theme: UiTheme, actions: { accept: () => void; giveUp: () => void }) {
    super(scene, theme, {
      id: 'continue',
      title: t('continue.title'),
      buttons: [
        { id: 'tertiary', label: t('continue.giveUp'), onPress: actions.giveUp },
        { id: 'secondary', label: t('continue.ad'), icon: 'ad', onPress: () => undefined },
        { id: 'primary', label: '', icon: 'coin', onPress: actions.accept },
      ],
    });
    this.ui.button('secondary')?.setEnabled(false);
    this.message = new FittedText(scene, '', { size: textSize, colour: theme.text }, theme.sizes);
    this.message.object.setName('continueText').setDepth(popupDepth);
    this.streak = new FittedText(
      scene,
      '',
      { size: warningSize, colour: theme.secondaryText, bold: true },
      theme.sizes,
    );
    this.streak.object.setName('streakWarning').setDepth(popupDepth);
    this.setBodyVisible(false);
  }

  get shape(): PopupShape {
    return { buttons: 3, close: false };
  }

  /** Sets the offer before the popup opens: extra slots, coin price and the current win streak. */
  setOffer(slots: number, price: number, streak: number): void {
    this.message.setText(tf('continue.text', { slots }));
    this.ui.button('primary')?.setLabel(tf('continue.coins', { coins: price }));
    this.streakShown = streak > 0;
    this.streak.setText(this.streakShown ? tf('continue.streak', { streak }) : '');
  }

  protected layoutBody(box: Rect, place: UiPlace): void {
    if (this.streakShown) {
      const top = rect(box.x, box.y, box.w, (box.h - gap) * 0.55);
      this.message.layout({ box: top, ...place });
      this.streak.layout({
        box: rect(box.x, top.y + top.h + gap, box.w, box.h - top.h - gap),
        ...place,
      });
    } else {
      this.message.layout({ box, ...place });
    }
    this.setBodyVisible(this.visible);
  }

  protected setBodyVisible(visible: boolean): void {
    this.message.object.setVisible(visible);
    this.streak.object.setVisible(visible && this.streakShown);
  }

  protected destroyBody(): void {
    this.message.destroy();
    this.streak.destroy();
  }

  protected override texts(): Record<string, string> {
    return {
      text: this.message.object.text,
      streak: this.streakShown ? this.streak.object.text : '',
    };
  }
}
