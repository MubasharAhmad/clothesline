import { Autosave, newSaveData, type SaveData, SaveStore, slotKeys } from '@meta/save/index';
import { initialSettings } from '@meta/settings';
import { MemorySaveService } from '@services/save/MemorySaveService';
import { describe, expect, it } from 'vitest';
import { ManualTimers } from './fakeTimers';

// Step 9.3: writes are debounced, one at a time, go out at once when the page hides, and go to
// the copy not in use before that copy counts as current (write new, then swap).

const settings = initialSettings({ reducedMotion: false, leftHanded: false, largeText: false });

function setup(delayMs = 400) {
  const service = new MemorySaveService();
  const store = new SaveStore(service, () => 1000);
  const timers = new ManualTimers();
  let save = newSaveData(settings);
  const errors: unknown[] = [];
  const autosave = new Autosave({
    snapshot: () => structuredClone(save),
    write: (data) => store.write(data),
    timers,
    delayMs,
    onError: (error) => errors.push(error),
  });
  return {
    service,
    store,
    timers,
    autosave,
    errors,
    change: (edit: (data: SaveData) => void) => {
      edit(save);
      autosave.request();
    },
    replace: (data: SaveData) => {
      save = data;
    },
  };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe('save store writes', () => {
  it('writes the copy not in use, then reads back the newest', async () => {
    const { service, store } = setup();
    const save = newSaveData(settings);
    await store.write({ ...save, progress: { ...save.progress, level: 2 } });
    await store.write({ ...save, progress: { ...save.progress, level: 3 } });
    expect(service.writes.map((w) => w.key)).toEqual(['save-a', 'save-b']);
    await store.write({ ...save, progress: { ...save.progress, level: 4 } });
    expect(service.writes.map((w) => w.key)).toEqual(['save-a', 'save-b', 'save-a']);
    const fresh = new SaveStore(service, () => 0);
    const loaded = await fresh.load();
    expect(loaded.kind).toBe('loaded');
    if (loaded.kind === 'loaded') expect(loaded.save.progress.level).toBe(4);
    // The next write after a load goes to the other copy, keeping the one just read.
    await fresh.write(save);
    expect(service.writes.at(-1)?.key).toBe('save-b');
  });

  it('keeps the current copy when a write fails', async () => {
    const { service, store } = setup();
    const save = newSaveData(settings);
    await store.write({ ...save, progress: { ...save.progress, level: 2 } });
    service.failWrites = true;
    await expect(
      store.write({ ...save, progress: { ...save.progress, level: 9 } }),
    ).rejects.toThrow();
    service.failWrites = false;
    const loaded = await new SaveStore(service, () => 0).load();
    if (loaded.kind !== 'loaded') throw new Error(loaded.kind);
    expect(loaded.save.progress.level).toBe(2);
  });

  it('reports an empty device as a new player', async () => {
    expect((await new SaveStore(new MemorySaveService(), () => 0).load()).kind).toBe('empty');
  });
});

describe('autosave', () => {
  it('makes one write for a burst of changes', async () => {
    const { service, timers, change, autosave } = setup();
    change((s) => (s.progress.level = 2));
    timers.advance(200);
    change((s) => (s.progress.level = 3));
    change((s) => (s.currencies.coins = 40));
    timers.advance(399);
    expect(service.writes).toHaveLength(0);
    expect(autosave.pending).toBe(true);
    timers.advance(1);
    await settle();
    expect(service.writes).toHaveLength(1);
    expect(autosave.pending).toBe(false);
    const loaded = await new SaveStore(service, () => 0).load();
    if (loaded.kind !== 'loaded') throw new Error(loaded.kind);
    expect(loaded.save.progress.level).toBe(3);
    expect(loaded.save.currencies.coins).toBe(40);
  });

  it('writes at once on flush (page hidden), starting before it returns', () => {
    const { service, change, autosave, timers } = setup();
    change((s) => (s.progress.won = 1));
    void autosave.flush();
    // MemorySaveService records the write synchronously, like localStorage.
    expect(service.writes.map((w) => w.key)).toEqual([slotKeys[0]]);
    expect(timers.count).toBe(0);
  });

  it('writes once more when a change comes in during a write', async () => {
    const { service, change, autosave } = setup();
    change((s) => (s.progress.level = 2));
    const first = autosave.flush();
    change((s) => (s.progress.level = 5));
    const second = autosave.flush();
    await Promise.all([first, second]);
    expect(service.writes).toHaveLength(2);
    const loaded = await new SaveStore(service, () => 0).load();
    if (loaded.kind !== 'loaded') throw new Error(loaded.kind);
    expect(loaded.save.progress.level).toBe(5);
  });

  it('reports a failed write and tries again on the next change', async () => {
    const { service, change, autosave, errors, timers } = setup();
    service.failWrites = true;
    change((s) => (s.progress.level = 2));
    await autosave.flush();
    expect(errors).toHaveLength(1);
    service.failWrites = false;
    change((s) => (s.progress.level = 3));
    timers.advance(400);
    await settle();
    expect(autosave.written).toBe(1);
  });

  it('writes nothing after stop', async () => {
    const { service, change, autosave, timers } = setup();
    change((s) => (s.progress.level = 2));
    autosave.stop();
    timers.advance(1000);
    await autosave.flush();
    change((s) => (s.progress.level = 3));
    timers.advance(1000);
    await settle();
    expect(service.writes).toHaveLength(0);
  });
});

describe('autosave with nothing to write', () => {
  it('writes nothing when the page hides with no change waiting', async () => {
    const { service, change, autosave } = setup();
    await autosave.flush();
    expect(service.writes).toHaveLength(0);
    change((s) => (s.progress.level = 2));
    await autosave.flush();
    await autosave.flush();
    expect(service.writes).toHaveLength(1);
  });
});
