import { t } from '@i18n/index';
import { displayChangedEvent, fitCamera, getDisplay } from '@platform/display';
import { type GameObjects, Scene } from 'phaser';
import { getGameConfig } from '../gameRegistry';
import { placeholderAtlas } from './PreloadScene';
import { SceneKey } from './sceneKeys';

/** Empty home screen for now: the game title and two placeholder items. */
export class HomeScene extends Scene {
  private title?: GameObjects.Text;
  private items: GameObjects.Image[] = [];

  constructor() {
    super(SceneKey.Home);
  }

  create(): void {
    const ui = getGameConfig(this).display.ui;
    this.title = this.add
      .text(0, 0, t('game.title'), {
        fontFamily: 'system-ui, sans-serif',
        fontSize: `${String(ui.titleFontSize)}px`,
        fontStyle: 'bold',
        color: ui.textColour,
      })
      .setOrigin(0.5)
      .setResolution(getDisplay(this.game).renderScale);
    this.items = [
      this.add.image(0, 0, placeholderAtlas, 'shirt'),
      this.add.image(0, 0, placeholderAtlas, 'sock'),
    ];

    this.place();
    this.game.events.on(displayChangedEvent, this.place);
    this.events.once('shutdown', () => this.game.events.off(displayChangedEvent, this.place));

    // Lets browser tests wait until the boot flow has finished.
    document.body.dataset.scene = SceneKey.Home;
  }

  // Simple centring until the layout engine arrives in Phase 2.
  private readonly place = (): void => {
    const display = getDisplay(this.game);
    fitCamera(this.cameras.main, display);
    this.title?.setResolution(display.renderScale);
    const { cssWidth: width, cssHeight: height } = display;
    const gap = getGameConfig(this).display.ui.titleGap;
    this.title?.setPosition(width / 2, height / 2);
    const titleBottom = height / 2 + (this.title?.height ?? 0) / 2;
    this.items.forEach((item, index) => {
      const offset = (index - (this.items.length - 1) / 2) * (item.width + gap);
      item.setPosition(width / 2 + offset, titleBottom + gap + item.height / 2);
    });
  };
}
