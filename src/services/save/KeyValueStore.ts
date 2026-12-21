// A place that keeps texts by key: localStorage, IndexedDB or memory. The web save service picks
// one per text (PLAN 9.1); tests use the memory store.

export interface KeyValueStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** Removes every key this store holds for the game. */
  clear(): Promise<void>;
}

/** The parts of the DOM Storage API the store uses (localStorage, or a fake in tests). */
export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * A store on localStorage (or any Storage), every key behind a prefix so other pages on the same
 * site keep their data. Each method does its work before returning its promise, so a write made
 * while the page closes is not lost.
 */
export function storageStore(storage: StorageLike, prefix: string): KeyValueStore {
  return {
    get: (key) => {
      try {
        return Promise.resolve(storage.getItem(prefix + key) ?? undefined);
      } catch (error) {
        return Promise.reject(asError(error));
      }
    },
    set: (key, value) => {
      try {
        storage.setItem(prefix + key, value);
        return Promise.resolve();
      } catch (error) {
        return Promise.reject(asError(error));
      }
    },
    remove: (key) => {
      try {
        storage.removeItem(prefix + key);
        return Promise.resolve();
      } catch (error) {
        return Promise.reject(asError(error));
      }
    },
    clear: () => {
      try {
        const ours: string[] = [];
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (key?.startsWith(prefix) === true) ours.push(key);
        }
        for (const key of ours) storage.removeItem(key);
        return Promise.resolve();
      } catch (error) {
        return Promise.reject(asError(error));
      }
    },
  };
}

/** A store in memory: the test fake, and the last resort when the device keeps nothing. */
export function memoryStore(): KeyValueStore & { readonly data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: (key) => Promise.resolve(data.get(key)),
    set: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      data.delete(key);
      return Promise.resolve();
    },
    clear: () => {
      data.clear();
      return Promise.resolve();
    },
  };
}

export function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
