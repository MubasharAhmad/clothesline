import { t } from '@i18n/index';
import type { LayoutSpec } from '@layout/index';
import { FittedText } from '@ui/text';
import type { GameObjects } from 'phaser';
import { setTestHook } from '../debug/testHooks';
import { getGameConfig } from '../gameRegistry';
import { BackgroundView } from '../views/BackgroundView';
import { BaseScene } from './BaseScene';
import { placeholderAtlas } from './PreloadScene';
import { SceneKey } from './sceneKeys';

/** Home screen for now: the game title and two placeholder items where Play will go. */
export class HomeScene extends BaseScene {
  protected readonly screen = 'home';
  private background?: BackgroundView;
  private title?: FittedText;
  private items: GameObjects.Image[] = [];

  constructor() {
    super(SceneKey.Home);
  }

  create(): void {
    const config = getGameConfig(this);
    const display = config.display;
    const ui = display.ui;
    const background = new BackgroundView(this, display.background);
    this.background = background;
    setTestHook('background', { bounds: () => background.bounds });
    this.title = new FittedText(
      this,
      t('game.title'),
      { size: ui.titleFontSize, colour: ui.textColour, bold: true },
      config.layout.text,
    );
    this.title.object.setName('title');
    this.items = [
      this.add.image(0, 0, placeholderAtlas, 'shirt'),
      this.add.image(0, 0, placeholderAtlas, 'sock'),
    ];
    this.startLayout();

    // Lets browser tests wait until the boot flow has finished.
    document.body.dataset.scene = SceneKey.Home;
  }

  protected onLayout(spec: LayoutSpec): void {
    this.background?.layout(spec);
    const gap = getGameConfig(this).display.ui.titleGap;
    const title = spec.regions.title ?? spec.column;
    this.title?.layout({ box: title, textScale: spec.textScale, renderScale: this.renderScale });
    // The placeholders sit where the Play button will go (Phase 4).
    const play = spec.regions.play ?? spec.column;
    this.items.forEach((item, index) => {
      const offset = (index - (this.items.length - 1) / 2) * (item.width + gap);
      item.setPosition(play.x + play.w / 2 + offset, play.y + play.h / 2);
    });
  }
}
