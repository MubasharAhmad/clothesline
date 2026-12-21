import { indexedDbStore } from './indexedDbStore';
import { storageStore } from './KeyValueStore';
import type { SaveService } from './SaveService';
import { WebSaveService } from './WebSaveService';

// Builds the web save service from what this browser offers. Touching localStorage can throw
// (storage turned off), so each store is tried on its own.

const prefix = 'clothesline.';
const databaseName = 'clothesline';

export function createWebSaveService(largeChars: number): SaveService {
  let local: Storage | undefined;
  try {
    local = window.localStorage;
  } catch {
    local = undefined;
  }
  let large: IDBFactory | undefined;
  try {
    large = window.indexedDB;
  } catch {
    large = undefined;
  }
  return new WebSaveService(
    {
      ...(local === undefined ? {} : { local: storageStore(local, prefix) }),
      ...(large === undefined ? {} : { large: indexedDbStore(large, databaseName) }),
    },
    largeChars,
  );
}
