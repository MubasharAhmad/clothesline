import { t } from '@i18n/index';
import type { LayoutSpec } from '@layout/index';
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
  private title?: GameObjects.Text;
  private items: GameObjects.Image[] = [];

  constructor() {
    super(SceneKey.Home);
  }

  create(): void {
    const display = getGameConfig(this).display;
    const ui = display.ui;
    const background = new BackgroundView(this, display.background);
    this.background = background;
    setTestHook('background', { bounds: () => background.bounds });
    this.title = this.add
      .text(0, 0, t('game.title'), {
        fontFamily: 'system-ui, sans-serif',
        fontSize: `${String(ui.titleFontSize)}px`,
        fontStyle: 'bold',
        color: ui.textColour,
      })
      .setOrigin(0.5);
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
    this.title?.setResolution(this.renderScale);
    this.title?.setPosition(title.x + title.w / 2, title.y + title.h / 2);
    // The placeholders sit where the Play button will go (Phase 4).
    const play = spec.regions.play ?? spec.column;
    this.items.forEach((item, index) => {
      const offset = (index - (this.items.length - 1) / 2) * (item.width + gap);
      item.setPosition(play.x + play.w / 2 + offset, play.y + play.h / 2);
    });
  }
}
