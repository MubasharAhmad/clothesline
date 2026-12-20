// The player's progress through the levels (PLAN 8.10): which level comes next, the win streak
// and the best stars per level. Kept for the session until the save system stores it (Phase 9).

export interface Progress {
  /** Number of the next level to play (1 = the first). */
  level: number;
  /** Levels started, ever; 0 means this is the first launch (FEATURES 16.2). */
  played: number;
  won: number;
  /** Wins in a row; a fail or giving up ends it (the continue popup warns about it). */
  winStreak: number;
  /** Best stars per level number. */
  stars: Record<number, number>;
}

export function newProgress(): Progress {
  return { level: 1, played: 0, won: 0, winStreak: 0, stars: {} };
}

/** True before the first level was ever started: the game opens level 1 directly. */
export function isFirstLaunch(progress: Progress): boolean {
  return progress.played === 0;
}

export function levelStarted(progress: Progress): Progress {
  return { ...progress, played: progress.played + 1 };
}

/** A win unlocks the next level and keeps the best stars. */
export function levelWon(progress: Progress, number: number, stars: number): Progress {
  return {
    ...progress,
    level: Math.max(progress.level, number + 1),
    won: progress.won + 1,
    winStreak: progress.winStreak + 1,
    stars: { ...progress.stars, [number]: Math.max(progress.stars[number] ?? 0, stars) },
  };
}

export function levelFailed(progress: Progress): Progress {
  return { ...progress, winStreak: 0 };
}
