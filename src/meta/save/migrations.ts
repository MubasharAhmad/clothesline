import { CheckError } from '@core/check';
import { checkSaveData } from './checkSave';
import { type SaveData, saveDataVersion } from './SaveData';

// The migration chain (PLAN 9.2, decision D41): step n turns a version n save into version n + 1.
// A save of any older version walks the chain up to the current one, then is checked in full.
//
// Version 1 is the data Phase 8 kept for the session (progress, coins, intros seen, settings
// without the language). Nothing ever wrote it to a device, but the chain starts there so every
// later format change has a tested path to follow.

export class SaveFormatError extends Error {
  override name = 'SaveFormatError';
}

/** The save comes from a newer version of the game: keep it, and do not write over it. */
export class NewerSaveError extends Error {
  override name = 'NewerSaveError';
}

type Raw = Record<string, unknown>;

const steps: Readonly<Record<number, (save: Raw) => Raw>> = {
  // 1 → 2: coins move into currencies, intros into flags; inventory, timers, the render scale
  // choice, the language and the resume slot are new.
  1: (save) => {
    const { coins, introsSeen, settings, ...rest } = save;
    return {
      ...rest,
      version: 2,
      currencies: { coins },
      inventory: {},
      settings: { language: 'en', ...asObject(settings) },
      timers: {},
      flags: { introsSeen },
      display: { renderScale: null },
      resume: null,
    };
  },
};

/** Brings a parsed save of any known version to the current one and checks it. */
export function migrateSave(value: unknown): SaveData {
  let save = asObject(value);
  const version = save.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1)
    throw new SaveFormatError('The save has no version number');
  if (version > saveDataVersion)
    throw new NewerSaveError(`The save is version ${String(version)}, newer than this game`);
  for (let v = version; v < saveDataVersion; v++) {
    const step = steps[v];
    if (step === undefined) throw new SaveFormatError(`No migration from version ${String(v)}`);
    save = step(save);
  }
  try {
    return checkSaveData(save);
  } catch (error) {
    if (error instanceof CheckError) throw new SaveFormatError(error.message);
    throw error;
  }
}

function asObject(value: unknown): Raw {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new SaveFormatError('The save is not an object');
  return value as Raw;
}
