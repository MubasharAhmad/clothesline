import './styles.css';
import audioConfig from '@config/audio.json';
import displayConfig from '@config/display.json';
import { ArtGalleryScene } from '@game/debug/ArtGalleryScene';
import { GridTestScene } from '@game/debug/GridTestScene';
import { LayoutDemoScene } from '@game/debug/LayoutDemoScene';
import { LayoutOverlayScene } from '@game/debug/LayoutOverlay';
import { layoutReport } from '@game/debug/layoutReport';
import { enableTestHooks, setTestHook } from '@game/debug/testHooks';
import { watchFrameTimes } from '@game/frameWatch';
import { Motion, motionSettingFrom } from '@game/fx/motion';
import { setMotion, urlFlagsKey } from '@game/gameRegistry';
import { BootScene, HomeScene, LevelScene, PreloadScene } from '@game/scenes/index';
import { browserTimers, browserViewportSource } from '@platform/browserViewport';
import { applyDisplay, backingSize, getDisplay } from '@platform/display';
import { createCssInsetProbe } from '@platform/safeArea';
import { parseUrlFlags } from '@platform/urlFlags';
import { WebAudioService } from '@services/audio/WebAudioService';
import { setServices } from '@services/registry';
import { type Viewport, ViewportWatcher } from '@platform/viewport';
import { AUTO, Game, Scale } from 'phaser';

const parent = document.getElementById('game');
if (parent === null) {
  throw new Error('Missing #game container in index.html');
}
const flags = parseUrlFlags(window.location.search);
document.documentElement.style.setProperty('--world-background', displayConfig.backgroundColour);
if (flags.test) enableTestHooks();

// Raw config values are read here only to size the first frame and to watch
// frame times; BootScene checks the whole config before anything is drawn.
// The frame-time monitor may lower the scale cap later (step 2.13).
let renderScaleCap = displayConfig.maxRenderScale;
const source = browserViewportSource({
  container: parent,
  probe: createCssInsetProbe(document),
  maxRenderScale: () => renderScaleCap,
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
  // Sound goes through our own audio service (step 4.7), so Phaser makes no audio context.
  audio: { noAudio: true },
  scale: {
    mode: Scale.NONE,
    width: firstBacking.width,
    height: firstBacking.height,
  },
  scene: [
    BootScene,
    PreloadScene,
    HomeScene,
    LevelScene,
    GridTestScene,
    LayoutDemoScene,
    LayoutOverlayScene,
    ArtGalleryScene,
  ],
});
game.registry.set(urlFlagsKey, flags);
// Reduced motion (FEATURES 20) from ?motion= or the system setting, until the settings screen (Phase 9).
const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const motion = new Motion(motionSettingFrom(flags.motion, reducedQuery.matches));
setMotion(game, motion);
// Without a page flag, a change of the system setting applies at once (running sway and shakes stop).
if (flags.motion === undefined) {
  reducedQuery.addEventListener('change', () => {
    motion.set(motionSettingFrom(undefined, reducedQuery.matches));
  });
}

// Sound (step 4.7): unlocked by the first touch, silent while the page is hidden.
const audio = new WebAudioService(
  {
    createContext: () => new AudioContext(),
    fetchBytes: async (url) => (await fetch(url)).arrayBuffer(),
    fetchJson: async (url): Promise<unknown> => (await fetch(url)).json(),
    page: document,
  },
  { music: audioConfig.musicVolume, sfx: audioConfig.sfxVolume },
);
audio.start();
setServices({ audio });
// A sprite that fails to load leaves the game silent; every sound has a visual cue.
let audioError = '';
audio.load(audioConfig.spriteUrl, audioConfig.mapUrl).catch((error: unknown) => {
  audioError = error instanceof Error ? error.message : String(error);
});
setTestHook('audio', () => ({
  ready: audio.ready,
  unlocked: audio.unlocked,
  hidden: audio.hidden,
  state: audio.state,
  error: audioError,
  played: audio.played.map((entry) => ({ ...entry })),
}));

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

// A forced ?scale= wins, so the monitor only runs without one.
if (flags.scale === undefined) {
  watchFrameTimes(game, {
    settings: displayConfig.performance,
    startScale: watcher.current.renderScale,
    testMode: flags.test,
    onLower: (scale) => {
      renderScaleCap = scale;
      watcher.refresh();
    },
  });
}
