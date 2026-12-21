import { bool, type Check, CheckError, list, nullable, num, obj, record, str } from '@core/check';
import type { Progress } from '../progress';
import type { Settings } from '../settings';
import type { SaveData } from './SaveData';

// Checks a save in the current format field by field (PLAN 9.2, 9.6): anything missing, of the
// wrong type or unknown makes the copy bad, so the loader falls back to the other copy.

const count = num({ min: 0, integer: true });
const levelNumber = num({ min: 1, integer: true });

const stars: Check<Record<number, number>> = (value, path) => {
  const checked = record(num({ min: 0, max: 3, integer: true }))(value, path);
  for (const key of Object.keys(checked)) {
    const n = Number(key);
    if (!Number.isInteger(n) || n < 1) throw new CheckError(`${path}.${key} is not a level number`);
  }
  return checked;
};

const progressCheck: Check<Progress> = obj({
  level: levelNumber,
  played: count,
  won: count,
  winStreak: count,
  stars,
});

const settingsCheck: Check<Settings> = obj({
  sound: bool,
  music: bool,
  haptics: bool,
  patterns: bool,
  reducedMotion: bool,
  leftHanded: bool,
  largeText: bool,
  language: str(2),
});

const saveCheck: Check<SaveData> = obj({
  version: num({ integer: true }),
  progress: progressCheck,
  currencies: obj({ coins: count }),
  inventory: record(count),
  settings: settingsCheck,
  timers: record(num({ min: 0 })),
  flags: obj({ introsSeen: list(str(1)) }),
  display: obj({ renderScale: nullable(num({ above: 0, max: 4 })) }),
  resume: nullable(obj({ levelId: str(1), number: levelNumber, game: str(2) })),
});

/** Checks a save already in the current format; throws CheckError naming the first bad field. */
export function checkSaveData(value: unknown): SaveData {
  return saveCheck(value, 'save');
}
