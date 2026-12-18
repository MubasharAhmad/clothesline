import { Display, Scene } from 'phaser';
import { getGameConfig } from '../gameRegistry';
import { SceneKey } from './sceneKeys';

export const placeholderAtlas = 'placeholder';

/** Shows a loading bar while the first assets load, then opens Home. */
export class PreloadScene extends Scene {
  constructor() {
    super(SceneKey.Preload);
  }

  preload(): void {
    const bar = getGameConfig(this).display.ui.loadingBar;
    const { width, height } = this.scale;
    const x = Math.round((width - bar.width) / 2);
    const y = Math.round((height - bar.height) / 2);

    const track = this.add.graphics();
    track.fillStyle(Display.Color.HexStringToColor(bar.trackColour).color);
    track.fillRect(x, y, bar.width, bar.height);
    const fill = this.add.graphics();
    const fillColour = Display.Color.HexStringToColor(bar.colour).color;

    this.load.on('progress', (progress: number) => {
      fill.clear();
      fill.fillStyle(fillColour);
      fill.fillRect(x, y, bar.width * progress, bar.height);
    });

    // Relative path so the build works from any folder (vite.config.ts base: './').
    this.load.atlas(
      placeholderAtlas,
      'assets/placeholder/atlas.png',
      'assets/placeholder/atlas.json',
    );
  }

  create(): void {
    this.scene.start(SceneKey.Home);
  }
}
