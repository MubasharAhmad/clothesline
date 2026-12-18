import './styles.css';
import displayConfig from '@config/display.json';
import { GridTestScene } from '@game/debug/GridTestScene';
import { LayoutDemoScene } from '@game/debug/LayoutDemoScene';
import { LayoutOverlayScene } from '@game/debug/LayoutOverlay';
import { layoutReport } from '@game/debug/layoutReport';
import { enableTestHooks, setTestHook } from '@game/debug/testHooks';
import { urlFlagsKey } from '@game/gameRegistry';
import { BootScene, HomeScene, PreloadScene } from '@game/scenes/index';
import { browserTimers, browserViewportSource } from '@platform/browserViewport';
import { applyDisplay, backingSize, getDisplay } from '@platform/display';
import { createCssInsetProbe } from '@platform/safeArea';
import { parseUrlFlags } from '@platform/urlFlags';
import { type Viewport, ViewportWatcher } from '@platform/viewport';
import { AUTO, Game, Scale } from 'phaser';

const parent = document.getElementById('game');
if (parent === null) {
  throw new Error('Missing #game container in index.html');
}
const flags = parseUrlFlags(window.location.search);
document.documentElement.style.setProperty('--world-background', displayConfig.backgroundColour);
if (flags.test) enableTestHooks();

// Raw config values are read here only to size the first frame; BootScene
// checks the whole config before anything is drawn.
const source = browserViewportSource({
  container: parent,
  probe: createCssInsetProbe(document),
  maxRenderScale: () => displayConfig.maxRenderScale,
  ...(flags.scale === undefined ? {} : { forcedScale: flags.scale }),
  ...(flags.insets === undefined ? {} : { forcedInsets: flags.insets }),
});
const watcher = new ViewportWatcher(
  source,
  browserTimers,
  flags.debounceMs ?? displayConfig.resizeDebounceMs,
);
const firstBacking = backingSize(watcher.current);

// NONE: we size the canvas ourselves (decision D4): backing store in device
// pixels, CSS size in CSS px, cameras zoomed by the render scale.
const game = new Game({
  type: AUTO,
  parent,
  backgroundColor: displayConfig.backgroundColour,
  // No browser context menu on the canvas only (RESPONSIVE.md section 7).
  disableContextMenu: true,
  scale: {
    mode: Scale.NONE,
    width: firstBacking.width,
    height: firstBacking.height,
  },
  scene: [BootScene, PreloadScene, HomeScene, GridTestScene, LayoutDemoScene, LayoutOverlayScene],
});
game.registry.set(urlFlagsKey, flags);

const viewportLog: Viewport[] = [];
setTestHook('display', () => ({ ...getDisplay(game) }));
setTestHook('safeArea', () => ({ ...getDisplay(game).insets }));
setTestHook('layoutReport', () => layoutReport(game));
setTestHook('viewportEvents', () => viewportLog.map((entry) => ({ ...entry })));

function show(viewport: Viewport): void {
  applyDisplay(game, viewport);
}

// Phaser boots at once when the page is already parsed (it always is for a
// module script); otherwise wait for its boot so the Scale Manager exists.
if (game.isBooted) show(watcher.current);
else
  game.events.once('boot', () => {
    show(watcher.current);
  });

watcher.onChange((viewport) => {
  viewportLog.push(viewport);
  show(viewport);
});
watcher.start();
