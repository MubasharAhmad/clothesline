import { asError, type KeyValueStore } from './KeyValueStore';

// A store on IndexedDB, for texts too large for localStorage (PLAN 9.1). One database with one
// object store; the connection opens on first use. Checked in the browser tests, since unit
// tests run without IndexedDB.

const storeName = 'texts';

export function indexedDbStore(factory: IDBFactory, databaseName: string): KeyValueStore {
  let opening: Promise<IDBDatabase> | undefined;

  function open(): Promise<IDBDatabase> {
    opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(databaseName, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(storeName);
      };
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(asError(request.error));
      };
    }).catch((error: unknown) => {
      // A later call may try again (for example after private browsing allowed it).
      opening = undefined;
      throw asError(error);
    });
    return opening;
  }

  async function run<T>(
    mode: IDBTransactionMode,
    work: (store: IDBObjectStore) => IDBRequest,
  ): Promise<T> {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      const request = work(transaction.objectStore(storeName));
      // Resolve when the transaction commits, so a write is on disk before the caller goes on.
      transaction.oncomplete = () => {
        resolve(request.result as T);
      };
      transaction.onerror = () => {
        reject(asError(transaction.error ?? request.error));
      };
      transaction.onabort = () => {
        reject(asError(transaction.error ?? new Error('IndexedDB write was aborted')));
      };
    });
  }

  return {
    get: async (key) => {
      const value = await run<unknown>('readonly', (store) => store.get(key));
      return typeof value === 'string' ? value : undefined;
    },
    set: async (key, value) => {
      await run('readwrite', (store) => store.put(value, key));
    },
    remove: async (key) => {
      await run('readwrite', (store) => store.delete(key));
    },
    clear: async () => {
      await run('readwrite', (store) => store.clear());
    },
  };
}
