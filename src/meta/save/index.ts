// Public entry for the save model (PLAN Phase 9).
export { checkSaveData } from './checkSave';
export { migrateSave, NewerSaveError, SaveFormatError } from './migrations';
export { newSaveData, type ResumeLevel, type SaveData, saveDataVersion } from './SaveData';
export { Autosave, type AutosaveOptions, type AutosaveTimers } from './autosave';
export {
  brokenKey,
  fnv1a,
  type LoadResult,
  type SaveProblem,
  SaveStore,
  slotKeys,
} from './saveStore';
