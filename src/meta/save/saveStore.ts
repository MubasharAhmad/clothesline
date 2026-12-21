import type { SaveService } from '@services/save/SaveService';
import { migrateSave, NewerSaveError } from './migrations';
import type { SaveData } from './SaveData';

// Two copies of the save (PLAN 9.3 and 9.6, decision D41). Every write goes to the copy that does
// not hold the save in use, inside an envelope with a count and a checksum; only once that write
// has finished does the new copy count as the current one ("write new, then swap"). Reading takes
// the newest copy that is whole and valid, so a write cut short, a bad edit or a broken migration
// falls back to the copy before it.

export const slotKeys = ['save-a', 'save-b'] as const;
/** Where the newest unreadable copy is kept when no copy can be read, for support (Phase 17). */
export const brokenKey = 'save-broken';
const envelopeFormat = 'clothesline-save';

type SlotKey = (typeof slotKeys)[number];

interface Envelope {
  format: string;
  /** Counts up with every write; the higher one is newer. */
  seq: number;
  savedAt: number;
  /** FNV-1a hash of `data`, to catch a copy cut short or changed. */
  sum: string;
  /** The SaveData as JSON. */
  data: string;
}

/** What went wrong with one copy, for the log and (Phase 17) an analytics event. */
export interface SaveProblem {
  slot: string;
  reason: string;
}

export type LoadResult =
  /** No save on this device: a new player. */
  | { kind: 'empty'; problems: SaveProblem[] }
  /** A save was read; `fromBackup` when the newest copy was bad and the one before it was used. */
  | { kind: 'loaded'; save: SaveData; fromBackup: boolean; problems: SaveProblem[] }
  /** Copies exist but none can be read: start fresh (the newest bad copy is kept aside). */
  | { kind: 'broken'; problems: SaveProblem[] }
  /** The save comes from a newer version of the game: play without writing over it. */
  | { kind: 'newer'; problems: SaveProblem[] };

interface Candidate {
  slot: SlotKey;
  seq: number;
  save: SaveData;
}

export class SaveStore {
  private readonly service: SaveService;
  private readonly now: () => number;
  /** The copy holding the save in use; the next write goes to the other one. */
  private current: SlotKey | undefined;
  private seq = 0;

  constructor(service: SaveService, now: () => number) {
    this.service = service;
    this.now = now;
  }

  async load(): Promise<LoadResult> {
    const problems: SaveProblem[] = [];
    const found: Candidate[] = [];
    const unreadable: { slot: SlotKey; seq: number; text: string }[] = [];
    let newer = false;
    let anyText = false;
    for (const slot of slotKeys) {
      let text: string | undefined;
      try {
        text = await this.service.load(slot);
      } catch (error) {
        problems.push({ slot, reason: `could not read: ${message(error)}` });
        continue;
      }
      if (text === undefined) continue;
      anyText = true;
      const envelope = parseEnvelope(text);
      if (typeof envelope === 'string') {
        problems.push({ slot, reason: envelope });
        unreadable.push({ slot, seq: -1, text });
        continue;
      }
      this.seq = Math.max(this.seq, envelope.seq);
      try {
        found.push({ slot, seq: envelope.seq, save: migrateSave(JSON.parse(envelope.data)) });
      } catch (error) {
        if (error instanceof NewerSaveError) newer = true;
        problems.push({ slot, reason: message(error) });
        unreadable.push({ slot, seq: envelope.seq, text });
      }
    }
    if (newer) return { kind: 'newer', problems };
    found.sort((a, b) => b.seq - a.seq);
    const best = found[0];
    if (best !== undefined) {
      this.current = best.slot;
      const fromBackup = unreadable.some((bad) => bad.seq > best.seq || bad.seq === -1);
      return { kind: 'loaded', save: best.save, fromBackup, problems };
    }
    if (!anyText) return { kind: 'empty', problems };
    // Keep the newest bad copy aside before the next write replaces it.
    unreadable.sort((a, b) => b.seq - a.seq);
    const worst = unreadable[0];
    if (worst !== undefined) await this.service.save(brokenKey, worst.text).catch(() => undefined);
    return { kind: 'broken', problems };
  }

  /** Writes the save to the other copy; that copy becomes the current one once written. */
  async write(save: SaveData): Promise<void> {
    const target: SlotKey = this.current === slotKeys[0] ? slotKeys[1] : slotKeys[0];
    const seq = this.seq + 1;
    const data = JSON.stringify(save);
    const envelope: Envelope = {
      format: envelopeFormat,
      seq,
      savedAt: this.now(),
      sum: fnv1a(data),
      data,
    };
    await this.service.save(target, JSON.stringify(envelope));
    this.seq = seq;
    this.current = target;
  }

  /** Removes the save (both copies and any kept bad copy). */
  async clear(): Promise<void> {
    await this.service.clear();
    this.current = undefined;
    this.seq = 0;
  }
}

/** The envelope, or the reason it is bad. */
function parseEnvelope(text: string): Envelope | string {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return 'not valid JSON (cut short?)';
  }
  if (typeof value !== 'object' || value === null) return 'not a save envelope';
  const e = value as Partial<Record<keyof Envelope, unknown>>;
  if (e.format !== envelopeFormat) return 'not a save envelope';
  if (typeof e.seq !== 'number' || !Number.isInteger(e.seq) || e.seq < 1) return 'bad write count';
  if (typeof e.data !== 'string' || typeof e.sum !== 'string') return 'no save data';
  if (fnv1a(e.data) !== e.sum) return 'checksum does not match (changed or cut short)';
  return {
    format: e.format,
    seq: e.seq,
    savedAt: typeof e.savedAt === 'number' ? e.savedAt : 0,
    sum: e.sum,
    data: e.data,
  };
}

/** 32-bit FNV-1a over UTF-16 code units, as 8 hex digits. Enough to spot damage, not tampering. */
export function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
