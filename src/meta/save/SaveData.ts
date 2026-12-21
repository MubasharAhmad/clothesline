import { newProgress, type Progress } from '../progress';
import type { Settings } from '../settings';

// The one save model (PLAN 9.2, FEATURES 23): everything the game keeps on the device. Each later
// phase adds its fields here, bumps `saveDataVersion` and adds a step to the migration chain
// (migrations.ts), so an update never wipes progress.

/** Current save format. Bump it with every change of shape, and add a migration. */
export const saveDataVersion = 2;

/** A level left in the middle, to offer on the next launch (PLAN 9.4). */
export interface ResumeLevel {
  /** Level file id. */
  levelId: string;
  /** Number in play order (1 = the first level). */
  number: number;
  /** The level's state and undo moves, from the core's serialize(). */
  game: string;
}

export interface SaveData {
  version: number;
  progress: Progress;
  /** Coins until the wallet (Phase 10) adds stars and its reason log. */
  currencies: { coins: number };
  /** Boosters and other items by key (Phase 10). */
  inventory: Record<string, number>;
  settings: Settings;
  /** Timer end times in ms since 1970 by key (lives, daily reward; Phases 10 and 13). */
  timers: Record<string, number>;
  flags: {
    /** Special pieces whose first-time intro was shown (FEATURES 5.2). */
    introsSeen: string[];
  };
  display: {
    /** Render scale the frame-time monitor lowered to (step 2.13), or null if it never did. */
    renderScale: number | null;
  };
  resume: ResumeLevel | null;
}

/** A new player's save. */
export function newSaveData(settings: Settings): SaveData {
  return {
    version: saveDataVersion,
    progress: newProgress(),
    currencies: { coins: 0 },
    inventory: {},
    settings: { ...settings },
    timers: {},
    flags: { introsSeen: [] },
    display: { renderScale: null },
    resume: null,
  };
}
