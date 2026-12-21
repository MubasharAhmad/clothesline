// The save service (FEATURES 25.5, PLAN 9.1): stores texts by key on this device. One interface,
// so the mobile build can swap in native storage and cloud save (Phase 21). The save model, its
// versions and its two copies live in src/meta/save/; the service only keeps texts.

export interface SaveService {
  /** The text stored under the key, or undefined when there is none. */
  load(key: string): Promise<string | undefined>;
  /**
   * Stores the text under the key. Rejects when the device refuses it (storage full or turned
   * off). Implementations start the write before their first await, so a write asked for while
   * the page is being closed still lands where the storage is synchronous (localStorage).
   */
  save(key: string, text: string): Promise<void>;
  /** Removes every text this game stored on the device. */
  clear(): Promise<void>;
}
