import { AUTO, Game, Scale } from 'phaser';

// Placeholder sky colour until display.json arrives in step 0.8.
const backgroundColour = '#8ecae6';

const parent = document.getElementById('game');
if (parent === null) {
  throw new Error('Missing #game container in index.html');
}

// RESIZE keeps the canvas the size of the window. Render scale and the
// layout engine come in Phase 2 (see docs/RESPONSIVE.md).
new Game({
  type: AUTO,
  parent,
  backgroundColor: backgroundColour,
  scale: {
    mode: Scale.RESIZE,
    width: '100%',
    height: '100%',
  },
});
