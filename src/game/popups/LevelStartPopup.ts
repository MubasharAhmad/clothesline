import type { Difficulty } from '@core/index';
import { t, tf } from '@i18n/index';
import { clamp, type Rect, rect } from '@layout/index';
import { Button } from '@ui/Button';
import type { Focusable } from '@ui/focus';
import { FittedText } from '@ui/text';
import type { UiPlace, UiTheme } from '@ui/theme';
import type { GameObjects, Scene } from 'phaser';
import type { PopupShape } from '../flow/PopupHost';
import { GamePopup, popupDepth } from './GamePopup';

// The level start popup (FEATURES 16.1 item 3, PLAN 8.5): the level number, a difficulty tag,
// the three pre-level booster slots (locked until boosters arrive in Phase 10) and Play.

const boosters = ['booster.bigBasket', 'booster.headStart', 'booster.cleanSweep'] as const;
const difficultyText = {
  normal: 'difficulty.normal',
  hard: 'difficulty.hard',
  superHard: 'difficulty.superHard',
} as const;
const tagTextSize = 18;
const captionSize = 16;
const boosterTextSize = 15;
const gap = 8;
/** Below this many CSS px the caption is left out so the booster slots keep their size. */
const minCaption = 18;

export class LevelStartPopup extends GamePopup {
  private readonly tag: GameObjects.Graphics;
  private readonly tagText: FittedText;
  private readonly caption: FittedText;
  private readonly slots: Button[];
  private difficulty: Difficulty = 'normal';
  private captionShown = true;

  constructor(scene: Scene, theme: UiTheme, options: { onPlay: () => void; onClose: () => void }) {
    super(scene, theme, {
      id: 'levelStart',
      title: '',
      buttons: [{ id: 'primary', label: t('start.play'), icon: 'play', onPress: options.onPlay }],
      onClose: options.onClose,
    });
    this.tag = scene.add.graphics().setDepth(popupDepth).setVisible(false);
    this.tagText = new FittedText(
      scene,
      '',
      { size: tagTextSize, colour: theme.primaryText, bold: true },
      theme.sizes,
    );
    this.tagText.object.setName('difficultyTag').setDepth(popupDepth).setVisible(false);
    this.caption = new FittedText(
      scene,
      t('start.boosters'),
      { size: captionSize, colour: theme.text },
      theme.sizes,
    );
    this.caption.object.setName('boostersCaption').setDepth(popupDepth).setVisible(false);
    this.slots = boosters.map((key, index) => {
      const slot = new Button(scene, theme, {
        id: `preBooster${String(index + 1)}`,
        style: 'secondary',
        label: t(key),
        icon: 'lock',
        textSize: boosterTextSize,
        depth: popupDepth,
        onPress: () => undefined,
      });
      slot.setEnabled(false);
      slot.setVisible(false);
      return slot;
    });
  }

  get shape(): PopupShape {
    return { buttons: 1, close: true };
  }

  /** Sets what the popup shows before it opens. */
  setLevel(number: number, difficulty: Difficulty): void {
    this.ui.setTitle(tf('start.title', { number }));
    this.difficulty = difficulty;
    this.tagText.setText(t(difficultyText[difficulty]));
  }

  protected layoutBody(box: Rect, place: UiPlace): void {
    const tagH = clamp(box.h * 0.22, 28, 40 * place.textScale);
    const slotsH = clamp(box.h * 0.4, 44, 72);
    const captionH = box.h - tagH - slotsH - 2 * gap;
    this.captionShown = captionH >= minCaption;
    const tagW = Math.min(box.w, Math.max(120, box.w * 0.45));
    const tagBox = rect(box.x + (box.w - tagW) / 2, box.y, tagW, tagH);
    this.tag
      .clear()
      .fillStyle(this.theme.tags[this.difficulty])
      .fillRoundedRect(tagBox.x, tagBox.y, tagBox.w, tagBox.h, tagBox.h / 2);
    this.tagText.layout({ box: rect(tagBox.x + 8, tagBox.y, tagBox.w - 16, tagBox.h), ...place });
    if (this.captionShown) {
      this.caption.layout({ box: rect(box.x, tagBox.y + tagH + gap, box.w, captionH), ...place });
    }
    const slotW = (box.w - 2 * gap) / 3;
    const slotY = box.y + box.h - slotsH;
    this.slots.forEach((slot, index) => {
      slot.layout(rect(box.x + index * (slotW + gap), slotY, slotW, slotsH), place);
    });
    this.caption.object.setVisible(this.visible && this.captionShown);
  }

  protected setBodyVisible(visible: boolean): void {
    this.tag.setVisible(visible);
    this.tagText.object.setVisible(visible);
    this.caption.object.setVisible(visible && this.captionShown);
    for (const slot of this.slots) slot.setVisible(visible);
  }

  protected destroyBody(): void {
    this.tag.destroy();
    this.tagText.destroy();
    this.caption.destroy();
    for (const slot of this.slots) slot.destroy();
  }

  protected override bodyFocusables(): Focusable[] {
    return this.slots;
  }

  protected override texts(): Record<string, string> {
    return { difficulty: this.tagText.object.text };
  }
}
