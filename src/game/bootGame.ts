import audioConfig from '@config/audio.json';
import saveConfig from '@config/save.json';
import displayConfig from '@config/display.json';
import { ArtGalleryScene } from '@game/debug/ArtGalleryScene';
import { GridTestScene } from '@game/debug/GridTestScene';
import { LayoutDemoScene } from '@game/debug/LayoutDemoScene';
import { LayoutOverlayScene } from '@game/debug/LayoutOverlay';
import { layoutReport } from '@game/debug/layoutReport';
import { enableTestHooks, setTestHook } from '@game/debug/testHooks';
import { watchFrameTimes } from '@game/frameWatch';
import { Motion, motionSettingFrom } from '@game/fx/motion';
import {
  getSettings,
  setMotion,
  setSettings,
  settingsChangedEvent,
  settingsDataEvent,
  setSaveBridge,
  urlFlagsKey,
} from '@game/gameRegistry';
import { forcedSettings, initialSettings, type Settings } from '@meta/settings';
import { UiGalleryScene } from '@game/debug/UiGalleryScene';
import { BootScene, HomeScene, LevelScene, PreloadScene, SettingsScene } from '@game/scenes/index';
import { browserTimers, browserViewportSource } from '@platform/browserViewport';
import { applyDisplay, backingSize, getDisplay } from '@platform/display';
import { createCssInsetProbe } from '@platform/safeArea';
import { parseUrlFlags } from '@platform/urlFlags';
import { WebAudioService } from '@services/audio/WebAudioService';
import { MemorySaveService } from '@services/save/MemorySaveService';
import { createWebSaveService } from '@services/save/webSave';
import { SaveBridge } from '@game/save/SaveBridge';
import { setServices } from '@services/registry';
import { type Viewport, ViewportWatcher } from '@platform/viewport';
import { AUTO, Game, Scale } from 'phaser';

// Starts the game in a container: the main page (src/main.ts) and the level preview page
// (tools/preview/) share this so both run exactly the same setup.

export interface BootOptions {
  /** The element the canvas fills. Its size is the game's viewport. */
  parent: HTMLElement;
  /** The page's query string, for the debug and test flags. */
  search: string;
  /** Prefix for asset paths, for a page that is not at the site root (the preview page). */
  assetBase?: string;
  /** False keeps the save in memory, so the page never touches the player's save (the preview). */
  save?: boolean;
}

export interface BootedGame {
  game: Game;
  /** Measures the container again, after the page changed its size without a window resize. */
  refreshViewport: () => void;
}

/** Creates the Phaser game with the display, viewport, motion, audio and test hooks set up. */
export function bootGame(options: BootOptions): BootedGame {
  const parent = options.parent;
  const asset = (url: string): string => (options.assetBase ?? '') + url;
  const flags = parseUrlFlags(options.search);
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
    ...(options.assetBase === undefined ? {} : { loader: { baseURL: options.assetBase } }),
    scene: [
      BootScene,
      PreloadScene,
      HomeScene,
      LevelScene,
      SettingsScene,
      UiGalleryScene,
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
  // A new player's settings; page flags force theirs on top for this session only (PLAN 9.5).
  const defaults = initialSettings({
    reducedMotion: reducedQuery.matches,
    leftHanded: false,
    largeText: false,
  });
  const forced: Partial<Settings> = {
    ...(flags.motion === undefined ? {} : { reducedMotion: motion.setting === 'reduced' }),
    ...(flags.leftHanded === true ? { leftHanded: true } : {}),
    ...(flags.largeText === true ? { largeText: true } : {}),
  };
  setSettings(game, forcedSettings(defaults, forced));
  // Without a page flag, a change of the system setting applies at once (running sway and shakes stop).
  if (flags.motion === undefined) {
    reducedQuery.addEventListener('change', () => {
      const reduced = motionSettingFrom(undefined, reducedQuery.matches) === 'reduced';
      setSettings(game, { ...getSettings(game), reducedMotion: reduced });
    });
  }

  // Sound (step 4.7): unlocked by the first touch, silent while the page is hidden.
  const audio = new WebAudioService(
    {
      createContext: () => new AudioContext(),
      fetchBytes: async (url) => (await fetch(asset(url))).arrayBuffer(),
      fetchJson: async (url): Promise<unknown> => (await fetch(asset(url))).json(),
      page: document,
    },
    { music: audioConfig.musicVolume, sfx: audioConfig.sfxVolume },
  );
  audio.start();
  // The save (Phase 9): the device's storage, or memory only for a page that must not touch it.
  const save =
    options.save === false ? new MemorySaveService() : createWebSaveService(saveConfig.largeChars);
  setServices({ audio, save });
  // Settings changed on the settings screen or the pause popup apply at once (PLAN 8.9).
  game.registry.events.on(settingsDataEvent, (_parent: unknown, value: Settings) => {
    audio.setVolumes({
      music: value.music ? audioConfig.musicVolume : 0,
      sfx: value.sound ? audioConfig.sfxVolume : 0,
    });
    motion.set(value.reducedMotion ? 'reduced' : 'full');
    game.events.emit(settingsChangedEvent);
  });
  setTestHook('settings', () => ({ ...getSettings(game) }));

  // Reads the save and keeps it up to date (PLAN 9.3); the first screen waits for it.
  const bridge = new SaveBridge({
    game,
    service: save,
    config: saveConfig,
    timers: browserTimers,
    now: () => Date.now(),
    defaults,
    forced,
    page: {
      onHide: (callback) => {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'hidden') callback();
        });
        window.addEventListener('pagehide', callback);
      },
    },
    onRenderScale: (scale) => {
      // The frame-time monitor lowered the scale on an earlier visit: start there (step 2.13).
      if (flags.scale === undefined && scale < renderScaleCap) {
        renderScaleCap = scale;
        watcher.refresh();
      }
    },
  });
  setSaveBridge(game, bridge);
  setTestHook('save', {
    info: () => bridge.info(),
    flush: () => bridge.flush(),
    snapshot: () => bridge.snapshot(),
  });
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

  // A forced ?scale= wins, so the monitor only runs without one. It starts once the save has
  // given back any earlier choice, from the scale in use then.
  if (flags.scale === undefined) {
    void bridge.ready.then(() =>
      watchFrameTimes(game, {
        settings: displayConfig.performance,
        startScale: watcher.current.renderScale,
        testMode: flags.test,
        onLower: (scale) => {
          renderScaleCap = scale;
          watcher.refresh();
        },
      }),
    );
  }
  return {
    game,
    refreshViewport: () => {
      watcher.refresh();
    },
  };
}
