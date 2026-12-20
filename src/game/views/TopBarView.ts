import type { LayoutConfig } from '@config/index';
import type { LayoutSpec, Rect } from '@layout/index';
import { rect } from '@layout/index';
import { FittedText } from '@ui/text';
import { type Focusable, focusTarget } from '@ui/focus';
import type { GameObjects, Scene, Tweens } from 'phaser';
import { partFrames, placeholderAtlas } from '../assets/frames';

// The gameplay top bar (FEATURES 4.1): the level name, the coin counter and
// the pause button, which opens the pause popup (PLAN 8.6). The counter sits
// next to the pause button and ticks up as win coins land (step 4.6).

const titleSize = 22;
const coinTextSize = 20;
/** Space kept between the title, the counter and the pause button, CSS px. */
const gap = 8;
/** The counter takes at most this share of the bar, and this many bar heights. */
const coinsShare = 0.32;
const coinsHeights = 3.2;
/** Coin icon size as a share of the bar height. */
const iconShare = 0.62;
/** Counter grows this much as it ticks (a small bump). */
const tickBump = 0.25;

export class TopBarView {
  private readonly scene: Scene;
  private readonly title: FittedText;
  private readonly pause: GameObjects.Image;
  private readonly coinIcon: GameObjects.Image;
  private readonly coinText: FittedText;
  private shownCoins: number;
  private bump: Tweens.Tween | undefined;
  private iconSize = 0;
  private readonly pauseZone: GameObjects.Zone;
  private pauseRect: Rect = rect(0, 0, 0, 0);
  private pauseUsable = true;
  /** The pause button for the keyboard focus ring. */
  readonly pauseTarget: Focusable;

  constructor(
    scene: Scene,
    label: string,
    colour: string,
    text: LayoutConfig['text'],
    coins: number,
    coinTint: number,
    onPause: () => void = () => undefined,
  ) {
    this.scene = scene;
    this.pauseZone = scene.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setName('button:pause')
      .setInteractive();
    this.pauseZone.on('pointerup', () => {
      if (this.pauseUsable) onPause();
    });
    this.pauseTarget = focusTarget(
      'pause',
      () => this.pauseRect,
      () => this.pauseUsable,
      onPause,
    );
    this.title = new FittedText(
      scene,
      label,
      { size: titleSize, colour, bold: true, align: 'start' },
      text,
    );
    this.title.object.setName('levelTitle');
    this.pause = scene.add.image(0, 0, placeholderAtlas, partFrames.pause).setName('pause');
    this.coinIcon = scene.add
      .image(0, 0, placeholderAtlas, partFrames.coin)
      .setTint(coinTint)
      .setName('coinIcon');
    this.shownCoins = coins;
    this.coinText = new FittedText(
      scene,
      String(coins),
      { size: coinTextSize, colour, bold: true, align: 'start' },
      text,
    );
    this.coinText.object.setName('coins');
  }

  /** Coins the counter shows now. */
  get coins(): number {
    return this.shownCoins;
  }

  /** Where coins fly to: the middle of the coin icon, and its size. */
  get coinTarget(): { x: number; y: number; size: number } {
    return { x: this.coinIcon.x, y: this.coinIcon.y, size: this.iconSize };
  }

  /** Taps on pause work only while the level is being played. */
  setPauseEnabled(enabled: boolean): void {
    this.pauseUsable = enabled;
    if (enabled) this.pauseZone.setInteractive();
    else this.pauseZone.disableInteractive();
  }

  /** Shows a new coin count, with a small bump when it goes up. */
  setCoins(value: number): void {
    const up = value > this.shownCoins;
    this.shownCoins = value;
    this.coinText.setText(String(value));
    if (!up) return;
    this.bump?.stop();
    const progress = { t: 0 };
    const icon = this.coinIcon;
    const size = this.iconSize;
    this.bump = this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration: 160,
      onUpdate: () => {
        const grow = 1 + Math.sin(progress.t * Math.PI) * tickBump;
        icon.setDisplaySize(size * grow, size * grow);
      },
      onComplete: () => {
        icon.setDisplaySize(size, size);
      },
    });
  }

  layout(spec: LayoutSpec, renderScale: number): void {
    const bar = spec.regions.topBar;
    const button = spec.buttons.find((entry) => entry.id === 'pause')?.rect;
    if (bar === undefined) return;
    if (button !== undefined) {
      this.pause.setPosition(button.x + button.w / 2, button.y + button.h / 2);
      this.pause.setDisplaySize(button.w, button.h);
      this.pauseRect = button;
      this.pauseZone.setPosition(button.x, button.y).setSize(button.w, button.h);
    }
    // The pause button sits on one side (left when left-handed); the counter
    // goes next to it, and the title takes the rest of the bar.
    const pauseOnRight = button === undefined || button.x + button.w / 2 >= bar.x + bar.w / 2;
    const coinsW = Math.min(bar.w * coinsShare, bar.h * coinsHeights);
    let coins: Rect;
    let title: Rect;
    if (pauseOnRight) {
      const edge = button === undefined ? bar.x + bar.w : button.x - gap;
      coins = rect(edge - coinsW, bar.y, coinsW, bar.h);
      title = rect(bar.x, bar.y, Math.max(0, coins.x - gap - bar.x), bar.h);
    } else {
      const edge = button.x + button.w + gap;
      coins = rect(edge, bar.y, coinsW, bar.h);
      const start = coins.x + coins.w + gap;
      title = rect(start, bar.y, Math.max(0, bar.x + bar.w - start), bar.h);
    }
    this.title.layout({ box: title, textScale: spec.textScale, renderScale });
    this.iconSize = Math.min(bar.h * iconShare, coins.w * 0.4);
    this.bump?.stop();
    this.coinIcon
      .setPosition(coins.x + this.iconSize / 2, coins.y + coins.h / 2)
      .setDisplaySize(this.iconSize, this.iconSize);
    const textX = coins.x + this.iconSize + gap / 2;
    this.coinText.layout({
      box: rect(textX, coins.y, Math.max(0, coins.x + coins.w - textX), coins.h),
      textScale: spec.textScale,
      renderScale,
    });
  }
}
