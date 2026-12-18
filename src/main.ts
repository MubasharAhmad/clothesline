import displayConfig from '@config/display.json';
import { BootScene, HomeScene, PreloadScene } from '@game/scenes/index';
import { AUTO, Game, Scale } from 'phaser';

const parent = document.getElementById('game');
if (parent === null) {
  throw new Error('Missing #game container in index.html');
}

// RESIZE keeps the canvas the size of the window. Render scale and the
// layout engine come in Phase 2 (see docs/RESPONSIVE.md).
new Game({
  type: AUTO,
  parent,
  // Read raw here only for the first frame's colour; BootScene checks the whole config.
  backgroundColor: displayConfig.backgroundColour,
  scale: {
    mode: Scale.RESIZE,
    width: '100%',
    height: '100%',
  },
  scene: [BootScene, PreloadScene, HomeScene],
});
