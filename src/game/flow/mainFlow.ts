import type { Progress } from '@meta/progress';
import { isFirstLaunch } from '@meta/progress';

// The main flow (FEATURES 16.2, PLAN 8.10): which screen opens after loading. Pure, so tested.

export type FirstScreen = 'level' | 'demo' | 'home' | 'firstLevel' | 'resume';

export interface StartFlags {
  /** `?level=<id>` opens that level (tests and the preview). */
  level?: string;
  /** `?demo=<name>` opens a demo scene. */
  demo?: string;
  /** `?home` opens Home even on a first launch. */
  home?: true;
}

/**
 * A level or demo asked for in the address opens first; then a level left in the middle on the
 * last visit (PLAN 9.4); otherwise a first launch goes straight to level 1, and every later
 * launch opens Home.
 */
export function firstScreen(flags: StartFlags, progress: Progress, hasResume = false): FirstScreen {
  if (flags.level !== undefined) return 'level';
  if (flags.demo !== undefined) return 'demo';
  if (flags.home === true) return 'home';
  if (hasResume) return 'resume';
  return isFirstLaunch(progress) ? 'firstLevel' : 'home';
}
