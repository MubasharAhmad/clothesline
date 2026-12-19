import { colours, itemKinds } from '@core/types';
import { displayChangedEvent, fitCamera, getDisplay } from '@platform/display';
import { type GameObjects, Scene } from 'phaser';
import { allFrames, itemFrame, patternFrame, placeholderAtlas } from '../assets/frames';
import { colourLook } from '../assets/palette';
import { getGameConfig } from '../gameRegistry';
import { SceneKey } from '../scenes/sceneKeys';
import { setTestHook } from './testHooks';

// Step 3.1 check scene (`?demo=art`): every item kind in every colour, with its
// pattern, so the placeholder atlas can be looked at in one screenshot.

const patternAlpha = 0.45;

export class ArtGalleryScene extends Scene {
  private cells: { shape: GameObjects.Image; pattern?: GameObjects.Image }[] = [];

  constructor() {
    super(SceneKey.ArtGallery);
  }

  create(): void {
    const art = getGameConfig(this).art;
    this.cells = [];
    for (const colour of colours) {
      const look = colourLook(art, colour);
      for (const kind of itemKinds) {
        const shape = this.add.image(0, 0, placeholderAtlas, itemFrame(kind)).setTint(look.fill);
        const frame = patternFrame(kind, look.pattern);
        const pattern =
          frame === undefined
            ? undefined
            : this.add
                .image(0, 0, placeholderAtlas, frame)
                .setTint(look.patternTint)
                .setAlpha(patternAlpha);
        this.cells.push(pattern === undefined ? { shape } : { shape, pattern });
      }
    }
    const texture = this.textures.get(placeholderAtlas);
    setTestHook('art', {
      missingFrames: () => allFrames(itemKinds).filter((name) => !texture.has(name)),
      drawn: () => this.cells.length,
    });
    this.place();
    this.game.events.on(displayChangedEvent, this.place);
    this.events.once('shutdown', () => this.game.events.off(displayChangedEvent, this.place));
    document.body.dataset.scene = SceneKey.ArtGallery;
  }

  private readonly place = (): void => {
    const display = getDisplay(this.game);
    fitCamera(this.cameras.main, display);
    const columns = itemKinds.length;
    const rows = colours.length;
    const size = Math.min(display.cssWidth / columns, display.cssHeight / rows);
    this.cells.forEach((cell, index) => {
      const x = (index % columns) * size + size / 2;
      const y = Math.floor(index / columns) * size + size / 2;
      cell.shape.setPosition(x, y).setDisplaySize(size, size);
      cell.pattern?.setPosition(x, y).setDisplaySize(size, size);
    });
  };
}
