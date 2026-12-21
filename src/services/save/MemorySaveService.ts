import type { SaveService } from './SaveService';

// The save service's test fake (AGENTS.md rule 6), also used by the level preview page, which
// must not touch the player's save. Writes can be made to fail, to test full storage.

export class MemorySaveService implements SaveService {
  readonly data = new Map<string, string>();
  /** While true, every save rejects as a full device would. */
  failWrites = false;
  /** Every save asked for, in order (key and text), for tests. */
  readonly writes: { key: string; text: string }[] = [];

  load(key: string): Promise<string | undefined> {
    return Promise.resolve(this.data.get(key));
  }

  save(key: string, text: string): Promise<void> {
    this.writes.push({ key, text });
    if (this.failWrites) return Promise.reject(new Error('Storage is full'));
    this.data.set(key, text);
    return Promise.resolve();
  }

  clear(): Promise<void> {
    this.data.clear();
    return Promise.resolve();
  }
}
