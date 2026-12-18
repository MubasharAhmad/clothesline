import { loadConfig } from '@config/index';
import { Scene } from 'phaser';
import { setGameConfig } from '../gameRegistry';
import { SceneKey } from './sceneKeys';

/** First scene: checks the config and hands over to the loader. */
export class BootScene extends Scene {
  constructor() {
    super(SceneKey.Boot);
  }

  create(): void {
    setGameConfig(this, loadConfig());
    this.scene.start(SceneKey.Preload);
  }
}
