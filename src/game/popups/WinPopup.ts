import { t, tf } from '@i18n/index';
import { type Rect, rect } from '@layout/index';
import { Button } from '@ui/Button';
import { Counter } from '@ui/Counter';
import type { Focusable } from '@ui/focus';
import { drawIcon } from '@ui/icons';
import type { UiPlace, UiTheme } from '@ui/theme';
import type { GameObjects, Scene } from 'phaser';
import type { PopupShape } from '../flow/PopupHost';
import { GamePopup, popupDepth } from './GamePopup';

// The win screen (FEATURES 16.1 item 6, PLAN 8.7): stars, the coins won, a double-coins button
// (it needs rewarded ads, so it stays disabled until Phase 17) and Next, with Home beside it.

const starCount = 3;
const starGap = 0.15;
const maxStar = 72;
const rowHeight = 48;
const gap = 8;

export class WinPopup extends GamePopup {
  private readonly stars: GameObjects.Graphics;
  private readonly coins: Counter;
  private readonly double: Button;
  private earned = 0;

  constructor(scene: Scene, theme: UiTheme, actions: { next: () => void; home: () => void }) {
    super(scene, theme, {
      id: 'win',
      title: t('result.won'),
      buttons: [
        { id: 'secondary', label: t('win.home'), icon: 'home', onPress: actions.home },
        { id: 'primary', label: t('win.next'), icon: 'play', onPress: actions.next },
      ],
    });
    this.stars = scene.add.graphics().setDepth(popupDepth).setName('winStars');
    this.coins = new Counter(scene, theme, 'coins', 0, popupDepth, (value) =>
      tf('win.coins', { coins: value }),
    );
    this.double = new Button(scene, theme, {
      id: 'doubleCoins',
      style: 'secondary',
      label: t('win.double'),
      icon: 'ad',
      textSize: 18,
      depth: popupDepth,
      onPress: () => undefined,
    });
    this.double.setEnabled(false);
    this.setBodyVisible(false);
  }

  get shape(): PopupShape {
    return { buttons: 2, close: false };
  }

  get starsShown(): number {
    return this.earned;
  }

  setResult(stars: number, coins: number): void {
    this.earned = stars;
    this.coins.setValue(coins);
  }

  protected layoutBody(box: Rect, place: UiPlace): void {
    const rowH = Math.max(44, Math.min(rowHeight * place.textScale, box.h / 2));
    const starsBox = rect(box.x, box.y, box.w, Math.max(0, box.h - rowH - gap));
    this.drawStars(starsBox);
    const row = rect(box.x, box.y + box.h - rowH, box.w, rowH);
    const coinsW = Math.min(row.w * 0.4, 160 * place.textScale);
    const doubleW = Math.min(row.w - coinsW - gap, 200);
    const startX = row.x + (row.w - coinsW - gap - doubleW) / 2;
    this.coins.layout(rect(startX, row.y, coinsW, row.h), place);
    this.double.layout(rect(startX + coinsW + gap, row.y, doubleW, row.h), place);
  }

  protected setBodyVisible(visible: boolean): void {
    this.stars.setVisible(visible);
    this.coins.setVisible(visible);
    this.double.setVisible(visible);
  }

  protected destroyBody(): void {
    this.stars.destroy();
    this.coins.destroy();
    this.double.destroy();
  }

  protected override bodyFocusables(): Focusable[] {
    return [this.double];
  }

  protected override texts(): Record<string, string> {
    return { coins: String(this.coins.value) };
  }

  private drawStars(area: Rect): void {
    const size = Math.min(maxStar, area.h, area.w / (starCount + (starCount - 1) * starGap));
    const space = size * starGap;
    const total = starCount * size + (starCount - 1) * space;
    this.stars.clear();
    for (let i = 0; i < starCount; i += 1) {
      const box = rect(
        area.x + (area.w - total) / 2 + i * (size + space),
        area.y + (area.h - size) / 2,
        size,
        size,
      );
      drawIcon(
        this.stars,
        'star',
        box,
        i < this.earned ? this.theme.star : this.theme.starEmpty,
        this.theme.panel,
      );
    }
  }
}
