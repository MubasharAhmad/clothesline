import { getProgress, getResume, getSettings, setProgress, setSettings } from '@game/gameRegistry';
import { SaveBridge } from '@game/save/SaveBridge';
import { levelWon, newProgress } from '@meta/progress';
import { newSaveData, SaveStore, slotKeys } from '@meta/save/index';
import { initialSettings } from '@meta/settings';
import { MemorySaveService } from '@services/save/MemorySaveService';
import type { Game } from 'phaser';
import { describe, expect, it } from 'vitest';
import { ManualTimers } from '../../meta/save/fakeTimers';

// Steps 9.3 to 9.5: the bridge puts the save into the registry at start, writes registry changes
// back, writes at once when the page hides, keeps page flags out of the save, and stops writing
// after "Delete my data".

type Listener = (parent: unknown, key: string, value: unknown) => void;

/** The parts of Phaser's registry the bridge and gameRegistry use. */
class FakeRegistry {
  readonly values = new Map<string, unknown>();
  private readonly listeners = new Map<string, Listener[]>();
  readonly events = {
    on: (event: string, listener: Listener) => {
      this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    },
  };
  get(key: string): unknown {
    return this.values.get(key);
  }
  set(key: string, value: unknown): void {
    const had = this.values.has(key);
    this.values.set(key, value);
    for (const listener of this.listeners.get(had ? 'changedata' : 'setdata') ?? [])
      listener(this, key, value);
  }
}

const defaults = initialSettings({ reducedMotion: false, leftHanded: false, largeText: false });

function setup(service = new MemorySaveService(), forced = {}) {
  const registry = new FakeRegistry();
  const game = { registry } as unknown as Game;
  setSettings(game, { ...defaults, ...forced });
  const timers = new ManualTimers();
  let hide: (() => void) | undefined;
  const scales: number[] = [];
  const bridge = new SaveBridge({
    game,
    service,
    config: { debounceMs: 400, largeChars: 100_000 },
    timers,
    now: () => 0,
    defaults,
    forced,
    page: {
      onHide: (callback) => {
        hide = callback;
      },
    },
    onRenderScale: (scale) => scales.push(scale),
  });
  return { game, bridge, timers, service, hidePage: () => hide?.(), scales };
}

async function stored(service: MemorySaveService) {
  const result = await new SaveStore(service, () => 0).load();
  if (result.kind !== 'loaded') throw new Error(result.kind);
  return result.save;
}

describe('save bridge', () => {
  it('starts a new player with an empty save and writes the first change', async () => {
    const { game, bridge, timers, service } = setup();
    await bridge.ready;
    expect(bridge.loadKind).toBe('empty');
    setProgress(game, levelWon(newProgress(), 1, 3));
    timers.advance(400);
    await bridge.flush();
    expect((await stored(service)).progress.stars).toEqual({ 1: 3 });
  });

  it('puts a saved game into the registry at start', async () => {
    const service = new MemorySaveService();
    const save = newSaveData(defaults);
    save.progress = { ...save.progress, level: 5, played: 6 };
    save.currencies.coins = 120;
    save.settings.music = false;
    save.flags.introsSeen = ['bird'];
    save.display.renderScale = 1.5;
    save.resume = { levelId: 'dev-2', number: 5, game: '{}' };
    await new SaveStore(service, () => 0).write(save);
    const { game, bridge, scales } = setup(service);
    await bridge.ready;
    expect(getProgress(game).level).toBe(5);
    expect(getSettings(game).music).toBe(false);
    expect(game.registry.get('sessionCoins')).toBe(120);
    expect(game.registry.get('introsSeen')).toEqual(['bird']);
    expect(getResume(game)?.levelId).toBe('dev-2');
    expect(scales).toEqual([1.5]);
    expect(bridge.snapshot()).toEqual(save);
  });

  it('writes at once when the page is hidden', async () => {
    const { game, bridge, service, hidePage } = setup();
    await bridge.ready;
    setSettings(game, { ...getSettings(game), sound: false });
    hidePage();
    expect(service.writes.map((w) => w.key)).toEqual([slotKeys[0]]);
    expect((await stored(service)).settings.sound).toBe(false);
  });

  it('keeps settings forced by page flags out of the save until the player changes them', async () => {
    const { game, bridge, service } = setup(new MemorySaveService(), { leftHanded: true });
    await bridge.ready;
    expect(getSettings(game).leftHanded).toBe(true);
    setSettings(game, { ...getSettings(game), music: false });
    await bridge.flush();
    expect((await stored(service)).settings).toEqual({ ...defaults, music: false });
    // Switching it off on the settings screen is the player's own choice: saved from then on.
    setSettings(game, { ...getSettings(game), leftHanded: false });
    setSettings(game, { ...getSettings(game), leftHanded: true });
    await bridge.flush();
    expect((await stored(service)).settings.leftHanded).toBe(true);
  });

  it('never writes over a save from a newer game', async () => {
    const service = new MemorySaveService();
    const text = JSON.stringify({ ...newSaveData(defaults), version: 99 });
    const sum = (await import('@meta/save/index')).fnv1a(text);
    service.data.set(
      slotKeys[0],
      JSON.stringify({ format: 'clothesline-save', seq: 1, savedAt: 0, sum, data: text }),
    );
    const { game, bridge, hidePage } = setup(service);
    await bridge.ready;
    expect(bridge.loadKind).toBe('newer');
    setProgress(game, levelWon(newProgress(), 1, 1));
    hidePage();
    await bridge.flush();
    expect(service.writes).toHaveLength(0);
  });

  it('removes the save and writes nothing more after delete', async () => {
    const { game, bridge, service, hidePage } = setup();
    await bridge.ready;
    setProgress(game, levelWon(newProgress(), 1, 2));
    await bridge.flush();
    await bridge.deleteAll();
    expect(service.data.size).toBe(0);
    setProgress(game, levelWon(newProgress(), 2, 2));
    hidePage();
    await bridge.flush();
    expect(service.data.size).toBe(0);
  });
});
