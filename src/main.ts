import './styles.css';
import displayConfig from '@config/display.json';
import { GridTestScene } from '@game/debug/GridTestScene';
import { enableTestHooks, setTestHook } from '@game/debug/testHooks';
import { urlFlagsKey } from '@game/gameRegistry';
import { BootScene, HomeScene, PreloadScene } from '@game/scenes/index';
import {
  applyDisplay,
  backingSize,
  type DisplaySize,
  getDisplay,
  renderScaleFor,
} from '@platform/display';
import { createCssInsetProbe, readSafeArea } from '@platform/safeArea';
import { parseUrlFlags } from '@platform/urlFlags';
import { AUTO, Game, Scale } from 'phaser';

const parent = document.getElementById('game');
if (parent === null) {
  throw new Error('Missing #game container in index.html');
}
const container = parent;
const flags = parseUrlFlags(window.location.search);
document.documentElement.style.setProperty('--world-background', displayConfig.backgroundColour);
if (flags.test) enableTestHooks();

function measure(): DisplaySize {
  return {
    cssWidth: container.clientWidth,
    cssHeight: container.clientHeight,
    // Read raw here; BootScene checks the whole config before anything is drawn.
    renderScale: renderScaleFor(window.devicePixelRatio, displayConfig.maxRenderScale, flags.scale),
  };
}

const first = measure();
const firstBacking = backingSize(first);

// NONE: we size the canvas ourselves (decision D4): backing store in device
// pixels, CSS size in CSS px, cameras zoomed by the render scale.
const game = new Game({
  type: AUTO,
  parent: container,
  backgroundColor: displayConfig.backgroundColour,
  // No browser context menu on the canvas only (RESPONSIVE.md section 7).
  disableContextMenu: true,
  scale: {
    mode: Scale.NONE,
    width: firstBacking.width,
    height: firstBacking.height,
  },
  scene: [BootScene, PreloadScene, HomeScene, GridTestScene],
});
game.registry.set(urlFlagsKey, flags);
const insetProbe = createCssInsetProbe(document);
setTestHook('display', () => ({ ...getDisplay(game) }));
setTestHook('safeArea', () => readSafeArea(insetProbe, flags.insets));

function resizeToPage(): void {
  applyDisplay(game, measure());
}

// Phaser boots at once when the page is already parsed (it always is for a
// module script); otherwise wait for its boot so the Scale Manager exists.
if (game.isBooted) resizeToPage();
else game.events.once('boot', resizeToPage);

// Step 2.4 replaces this with the debounced viewport watcher.
window.addEventListener('resize', resizeToPage);
