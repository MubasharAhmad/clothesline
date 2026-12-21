import { MemorySaveService } from '@services/save/MemorySaveService';
import {
  type KeyValueStore,
  memoryStore,
  type StorageLike,
  storageStore,
} from '@services/save/KeyValueStore';
import { WebSaveService } from '@services/save/WebSaveService';
import { getServices } from '@services/registry';
import { describe, expect, it } from 'vitest';

// Step 9.1: the save service keeps texts by key; small ones in localStorage, large ones (or
// ones localStorage refuses) in IndexedDB; clear removes only the game's own data.

class FakeStorage implements StorageLike {
  readonly items = new Map<string, string>();
  /** Longest value accepted, like a browser's quota; null for no limit. */
  quota: number | null = null;
  broken = false;
  get length(): number {
    return this.items.size;
  }
  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    if (this.broken) throw new Error('SecurityError');
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.broken) throw new Error('SecurityError');
    if (this.quota !== null && value.length > this.quota) throw new Error('QuotaExceededError');
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
}

function web(storage: FakeStorage, large: KeyValueStore | undefined, largeChars = 100) {
  return new WebSaveService(
    { local: storageStore(storage, 'cl.'), ...(large === undefined ? {} : { large }) },
    largeChars,
  );
}

describe('storage store', () => {
  it('keeps keys behind its prefix and clears only those', async () => {
    const storage = new FakeStorage();
    storage.items.set('other', 'keep me');
    const store = storageStore(storage, 'cl.');
    await store.set('a', '1');
    expect(storage.items.get('cl.a')).toBe('1');
    expect(await store.get('a')).toBe('1');
    expect(await store.get('missing')).toBeUndefined();
    await store.clear();
    expect([...storage.items.keys()]).toEqual(['other']);
  });

  it('writes before it returns, so a write made while the page closes lands', () => {
    const storage = new FakeStorage();
    void storageStore(storage, 'cl.').set('a', 'now');
    expect(storage.items.get('cl.a')).toBe('now');
  });

  it('rejects instead of throwing when storage is turned off', async () => {
    const storage = new FakeStorage();
    storage.broken = true;
    const store = storageStore(storage, 'cl.');
    await expect(store.set('a', '1')).rejects.toThrow('SecurityError');
    await expect(store.get('a')).rejects.toThrow('SecurityError');
  });
});

describe('web save service', () => {
  it('saves, loads and clears small texts in localStorage', async () => {
    const storage = new FakeStorage();
    const large = memoryStore();
    const service = web(storage, large);
    await service.save('save-a', 'hello');
    expect(storage.items.get('cl.save-a')).toBe('hello');
    expect(large.data.size).toBe(0);
    expect(await service.load('save-a')).toBe('hello');
    await service.clear();
    expect(await service.load('save-a')).toBeUndefined();
  });

  it('starts the localStorage write before its first await', () => {
    const storage = new FakeStorage();
    void web(storage, memoryStore()).save('save-a', 'closing');
    expect(storage.items.get('cl.save-a')).toBe('closing');
  });

  it('puts large texts in IndexedDB and reads them back', async () => {
    const storage = new FakeStorage();
    const large = memoryStore();
    const service = web(storage, large, 10);
    const text = 'x'.repeat(50);
    await service.save('save-a', text);
    expect(storage.items.has('cl.save-a')).toBe(false);
    expect(large.data.get('save-a')).toBe(text);
    expect(await service.load('save-a')).toBe(text);
  });

  it('falls back to IndexedDB when localStorage is full', async () => {
    const storage = new FakeStorage();
    storage.items.set('cl.save-a', 'old');
    storage.quota = 3;
    const large = memoryStore();
    const service = web(storage, large);
    await service.save('save-a', 'too long');
    expect(large.data.get('save-a')).toBe('too long');
    // The old short copy must not win the next read.
    expect(storage.items.has('cl.save-a')).toBe(false);
    expect(await service.load('save-a')).toBe('too long');
  });

  it('removes the IndexedDB copy when a key fits localStorage again', async () => {
    const storage = new FakeStorage();
    const large = memoryStore();
    const service = web(storage, large, 10);
    await service.save('save-a', 'y'.repeat(20));
    await service.save('save-a', 'short');
    expect(large.data.has('save-a')).toBe(false);
    expect(await service.load('save-a')).toBe('short');
  });

  it('works with IndexedDB alone when localStorage is turned off', async () => {
    const storage = new FakeStorage();
    storage.broken = true;
    const large = memoryStore();
    const service = web(storage, large);
    await service.save('save-a', 'kept');
    expect(await service.load('save-a')).toBe('kept');
  });

  it('rejects a save when no store takes it', async () => {
    const storage = new FakeStorage();
    storage.quota = 1;
    await expect(web(storage, undefined).save('save-a', 'too long')).rejects.toThrow('no room');
    await expect(new WebSaveService({}, 10).save('k', 'v')).rejects.toThrow('no room');
  });

  it('clears both stores', async () => {
    const storage = new FakeStorage();
    const large = memoryStore();
    const service = web(storage, large, 3);
    await service.save('a', 'ab');
    await service.save('b', 'abcdef');
    await service.clear();
    expect(storage.items.size).toBe(0);
    expect(large.data.size).toBe(0);
  });
});

describe('memory save service', () => {
  it('is the registry default and can fail its writes', async () => {
    expect(getServices().save).toBeInstanceOf(MemorySaveService);
    const fake = new MemorySaveService();
    await fake.save('k', 'v');
    expect(await fake.load('k')).toBe('v');
    fake.failWrites = true;
    await expect(fake.save('k', 'w')).rejects.toThrow('full');
    expect(await fake.load('k')).toBe('v');
    await fake.clear();
    expect(await fake.load('k')).toBeUndefined();
  });
});
