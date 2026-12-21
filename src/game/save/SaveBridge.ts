import type { SaveConfig } from '@config/index';
import {
  Autosave,
  type AutosaveTimers,
  type LoadResult,
  newSaveData,
  type SaveData,
  type SaveProblem,
  SaveStore,
} from '@meta/save/index';
import { forcedSettings, type Settings, settingsForSave } from '@meta/settings';
import type { SaveService } from '@services/save/SaveService';
import type { Game } from 'phaser';
import {
  coinsKey,
  getIntrosSeen,
  getProgress,
  getRenderScaleChoice,
  getResume,
  getSessionCoins,
  getSettings,
  introsKey,
  progressKey,
  renderScaleChoiceKey,
  resumeKey,
  setProgress,
  setResume,
  setSessionCoins,
  setSettings,
  settingsKey,
} from '../gameRegistry';

// Connects the save to the running game (PLAN 9.3 to 9.7, decision D41). At start it reads the
// save and puts progress, coins, intros seen, settings, the render scale choice and any level
// left in the middle into the registry; from then on every change to those keys asks for a
// write, and hiding or closing the page writes at once.

/** Registry keys whose changes go into the save. */
const savedKeys = new Set([
  progressKey,
  settingsKey,
  coinsKey,
  introsKey,
  renderScaleChoiceKey,
  resumeKey,
]);

/** The page events the bridge needs; the browser's document and window in the game. */
export interface PageEvents {
  onHide(callback: () => void): void;
}

export interface SaveBridgeOptions {
  game: Game;
  service: SaveService;
  config: SaveConfig;
  timers: AutosaveTimers;
  now: () => number;
  /** A new player's settings, before page flags. */
  defaults: Settings;
  /** Settings forced by page flags (`?lefthanded`, `?largetext`, `?motion=`); not saved. */
  forced: Partial<Settings>;
  page?: PageEvents;
  /** The saved render scale choice, to cap the render scale at start (step 2.13). */
  onRenderScale?: (scale: number) => void;
}

export class SaveBridge {
  /** Settles once the save is read and in the registry; the first screen waits for it. */
  readonly ready: Promise<void>;
  private readonly options: SaveBridgeOptions;
  private readonly store: SaveStore;
  private autosave: Autosave | undefined;
  /** The save as last read or written; keeps fields no running code owns yet (inventory, timers). */
  private base: SaveData;
  private forced: Partial<Settings>;
  private result: LoadResult | undefined;
  private readonly errors: string[] = [];

  constructor(options: SaveBridgeOptions) {
    this.options = options;
    this.store = new SaveStore(options.service, options.now);
    this.forced = { ...options.forced };
    this.base = newSaveData(options.defaults);
    this.ready = this.start();
  }

  /** How the save was read: empty, loaded (from the backup or not), broken or newer. */
  get loadKind(): LoadResult['kind'] | 'loading' {
    return this.result?.kind ?? 'loading';
  }

  get problems(): readonly SaveProblem[] {
    return this.result?.problems ?? [];
  }

  /** For the browser tests: how the save stands. */
  info(): Record<string, unknown> {
    const result = this.result;
    return {
      kind: this.loadKind,
      fromBackup: result?.kind === 'loaded' && result.fromBackup,
      problems: this.problems.map((problem) => ({ ...problem })),
      written: this.autosave?.written ?? 0,
      pending: this.autosave?.pending ?? false,
      saving: this.autosave !== undefined,
      errors: [...this.errors],
    };
  }

  /** Writes the waiting changes now (page hidden; tests). */
  flush(): Promise<void> {
    return this.autosave?.flush() ?? Promise.resolve();
  }

  /** "Delete my data" (PLAN 9.7): no more writes, then the save is removed from the device. */
  async deleteAll(): Promise<void> {
    this.autosave?.stop();
    this.autosave = undefined;
    await this.store.clear();
  }

  /** The save as it stands now, built from the registry. */
  snapshot(): SaveData {
    const game = this.options.game;
    const settings = settingsForSave(getSettings(game), this.base.settings, this.forced);
    return {
      ...this.base,
      progress: getProgress(game),
      currencies: { ...this.base.currencies, coins: getSessionCoins(game) },
      settings,
      flags: { ...this.base.flags, introsSeen: getIntrosSeen(game) },
      display: { renderScale: getRenderScaleChoice(game) ?? this.base.display.renderScale },
      resume: getResume(game),
    };
  }

  private async start(): Promise<void> {
    const { game, page } = this.options;
    let result: LoadResult;
    try {
      result = await this.store.load();
    } catch (error) {
      // A store that fails outright: play on without saving rather than not at all.
      result = { kind: 'broken', problems: [{ slot: 'all', reason: message(error) }] };
    }
    this.result = result;
    if (result.kind === 'loaded') this.apply(result.save);
    // A save from a newer game is never written over (decision D41).
    if (result.kind === 'newer') return;
    this.autosave = new Autosave({
      snapshot: () => this.snapshot(),
      write: async (save) => {
        await this.store.write(save);
        this.base = save;
      },
      timers: this.options.timers,
      delayMs: this.options.config.debounceMs,
      onError: (error) => {
        this.errors.push(message(error));
      },
    });
    const onChange = (_parent: unknown, key: string): void => {
      if (savedKeys.has(key)) this.changed(key);
    };
    game.registry.events.on('setdata', onChange);
    game.registry.events.on('changedata', onChange);
    page?.onHide(() => {
      void this.flush();
    });
  }

  private changed(key: string): void {
    if (key === settingsKey) {
      // A player who changes a setting a page flag forced takes it over: it is saved from now on.
      const settings = getSettings(this.options.game);
      this.forced = Object.fromEntries(
        Object.entries(this.forced).filter(
          ([name, value]) => settings[name as keyof Settings] === value,
        ),
      );
    }
    this.autosave?.request();
  }

  /** Puts a read save into the registry; page flags still win for this session. */
  private apply(save: SaveData): void {
    const game = this.options.game;
    this.base = save;
    setProgress(game, save.progress);
    setSessionCoins(game, save.currencies.coins);
    game.registry.set(introsKey, [...save.flags.introsSeen]);
    setSettings(game, forcedSettings(save.settings, this.forced));
    setResume(game, save.resume);
    const scale = save.display.renderScale;
    if (scale !== null) {
      game.registry.set(renderScaleChoiceKey, scale);
      this.options.onRenderScale?.(scale);
    }
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
