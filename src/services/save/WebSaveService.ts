import type { KeyValueStore } from './KeyValueStore';
import type { SaveService } from './SaveService';

// The web save service (PLAN 9.1, decision D40): small texts go to localStorage, which writes at
// once (so a save made as the page closes lands); a text longer than `largeChars`, or one that
// localStorage refuses (full, or turned off as in some private windows), goes to IndexedDB.
// Reads look in localStorage first. A key moved to the other store is removed from the first,
// so an old copy never comes back.

export interface WebSaveStores {
  /** localStorage; undefined when the browser has none or refuses access. */
  local?: KeyValueStore;
  /** IndexedDB; undefined when the browser has none. */
  large?: KeyValueStore;
}

export class WebSaveService implements SaveService {
  private readonly local: KeyValueStore | undefined;
  private readonly large: KeyValueStore | undefined;
  private readonly largeChars: number;
  /** Keys whose current text is in IndexedDB. */
  private readonly inLarge = new Set<string>();

  constructor(stores: WebSaveStores, largeChars: number) {
    this.local = stores.local;
    this.large = stores.large;
    this.largeChars = largeChars;
  }

  async load(key: string): Promise<string | undefined> {
    const local = await this.read(this.local, key);
    if (local !== undefined) return local;
    const large = await this.read(this.large, key);
    if (large !== undefined) this.inLarge.add(key);
    return large;
  }

  save(key: string, text: string): Promise<void> {
    // No await before the localStorage write: see SaveService.save.
    if (this.local !== undefined && text.length <= this.largeChars) {
      const local = this.local;
      return local.set(key, text).then(
        () => this.forgetLarge(key),
        () => this.saveLarge(key, text),
      );
    }
    return this.saveLarge(key, text);
  }

  async clear(): Promise<void> {
    const stores = [this.local, this.large].filter((store) => store !== undefined);
    const results = await Promise.allSettled(stores.map((store) => store.clear()));
    this.inLarge.clear();
    const failed = results.find((result) => result.status === 'rejected');
    if (failed !== undefined) throw new Error('Could not clear the saved data on this device');
  }

  private async saveLarge(key: string, text: string): Promise<void> {
    if (this.large === undefined) throw new Error('This device has no room for the save');
    await this.large.set(key, text);
    this.inLarge.add(key);
    // The older, shorter copy in localStorage must not win the next read.
    await this.local?.remove(key).catch(() => undefined);
  }

  private async forgetLarge(key: string): Promise<void> {
    if (!this.inLarge.has(key)) return;
    this.inLarge.delete(key);
    await this.large?.remove(key).catch(() => undefined);
  }

  private async read(store: KeyValueStore | undefined, key: string): Promise<string | undefined> {
    if (store === undefined) return undefined;
    try {
      return await store.get(key);
    } catch {
      return undefined;
    }
  }
}
