import {
  brokenKey,
  fnv1a,
  newSaveData,
  type SaveData,
  saveDataVersion,
  SaveStore,
  slotKeys,
} from '@meta/save/index';
import { initialSettings } from '@meta/settings';
import { MemorySaveService } from '@services/save/MemorySaveService';
import { describe, expect, it } from 'vitest';

// Step 9.6: bad or partial data falls back to the last good copy and never throws.

const settings = initialSettings({ reducedMotion: false, leftHanded: false, largeText: false });

function saveAt(level: number): SaveData {
  const save = newSaveData(settings);
  return { ...save, progress: { ...save.progress, level } };
}

/** Two good writes: level 2 in save-a (older), level 3 in save-b (newer). */
async function twoCopies(): Promise<MemorySaveService> {
  const service = new MemorySaveService();
  const store = new SaveStore(service, () => 0);
  await store.write(saveAt(2));
  await store.write(saveAt(3));
  return service;
}

async function load(service: MemorySaveService) {
  return new SaveStore(service, () => 0).load();
}

function envelope(seq: number, data: string, sum = fnv1a(data)): string {
  return JSON.stringify({ format: 'clothesline-save', seq, savedAt: 0, sum, data });
}

describe('corrupt save handling', () => {
  it.each([
    ['cut short', (text: string) => text.slice(0, Math.floor(text.length / 2))],
    ['empty', () => ''],
    ['not JSON', () => 'garbage {'],
    ['changed by hand', (text: string) => text.replace('"level\\":3', '"level\\":30')],
    ['a different format', () => JSON.stringify({ hello: 'world' })],
  ])('loads the backup when the newest copy is %s', async (_name, damage) => {
    const service = await twoCopies();
    const newest = service.data.get(slotKeys[1]) ?? '';
    service.data.set(slotKeys[1], damage(newest));
    const result = await load(service);
    expect(result.kind).toBe('loaded');
    if (result.kind !== 'loaded') return;
    expect(result.save.progress.level).toBe(2);
    expect(result.fromBackup).toBe(true);
    expect(result.problems.map((p) => p.slot)).toEqual([slotKeys[1]]);
  });

  it('loads the backup when the newest copy has a whole envelope but bad save data', async () => {
    const service = await twoCopies();
    const bad = JSON.stringify({ ...saveAt(9), currencies: { coins: -1 } });
    service.data.set(slotKeys[1], envelope(5, bad));
    const result = await load(service);
    if (result.kind !== 'loaded') throw new Error(result.kind);
    expect(result.save.progress.level).toBe(2);
    expect(result.problems[0]?.reason).toContain('coins');
  });

  it('writes over the bad copy next, keeping the good one', async () => {
    const service = await twoCopies();
    service.data.set(slotKeys[1], 'broken');
    const store = new SaveStore(service, () => 0);
    await store.load();
    await store.write(saveAt(4));
    expect(service.writes.at(-1)?.key).toBe(slotKeys[1]);
    const result = await load(service);
    if (result.kind !== 'loaded') throw new Error(result.kind);
    expect(result.save.progress.level).toBe(4);
    expect(result.fromBackup).toBe(false);
  });

  it('starts fresh, keeping the newest bad copy aside, when no copy can be read', async () => {
    const service = await twoCopies();
    service.data.set(slotKeys[0], 'bad a');
    service.data.set(slotKeys[1], envelope(7, '{"version":2}'));
    const result = await load(service);
    expect(result.kind).toBe('broken');
    expect(result.problems).toHaveLength(2);
    expect(service.data.get(brokenKey)).toBe(envelope(7, '{"version":2}'));
  });

  it('does not throw when the device cannot be read', async () => {
    const service = new MemorySaveService();
    service.load = () => Promise.reject(new Error('blocked'));
    const result = await load(service);
    expect(result.kind).toBe('empty');
    expect(result.problems.map((p) => p.reason)).toEqual([
      'could not read: blocked',
      'could not read: blocked',
    ]);
  });

  it('reports a save from a newer game instead of loading or replacing it', async () => {
    const service = new MemorySaveService();
    const data = JSON.stringify({ ...saveAt(5), version: saveDataVersion + 1 });
    service.data.set(slotKeys[0], envelope(3, data));
    expect((await load(service)).kind).toBe('newer');
  });

  it('migrates an older save found on the device', async () => {
    const service = new MemorySaveService();
    const v1 = JSON.stringify({
      version: 1,
      progress: { level: 6, played: 6, won: 5, winStreak: 1, stars: {} },
      coins: 100,
      introsSeen: [],
      settings: { ...settings, language: undefined },
    });
    service.data.set(slotKeys[0], envelope(1, v1));
    const result = await load(service);
    if (result.kind !== 'loaded') throw new Error(result.kind);
    expect(result.save.progress.level).toBe(6);
    expect(result.save.currencies.coins).toBe(100);
  });
});
