// Player simulations (FEATURES 7.2): simple bots play a level many times, and how often they
// lose is a cheap difficulty estimate until real win rates arrive (FEATURES 24). Every run
// uses the seeded generator, so the same seed always gives the same numbers.

import {
  type CompactLevel,
  type CompactState,
  CompactStatus,
  compactLineFor,
  compactTap,
  compactTappable,
  copyCompact,
  toCompact,
} from './compact';
import { Random } from './random';
import { createGameState } from './state';
import type { GameRules, LevelData } from './types';

/**
 * random: taps any tappable item. greedy: hangs an item on a line when it can (one that dries
 * a line first), otherwise puts in the basket the item whose line comes soonest.
 */
export type BotName = 'random' | 'greedy';

export const botNames: readonly BotName[] = ['random', 'greedy'];

export interface SimResult {
  bot: BotName;
  runs: number;
  losses: number;
  /** losses / runs, rounded to 3 decimals so it reads well in level files. */
  lossRate: number;
  /** Average basket peak over the won runs (0 when none was won). */
  averageWinPeak: number;
}

function linesUntil(level: CompactLevel, s: CompactState, item: number): number {
  for (let line = s.nextLine; line < level.lineColour.length; line++) {
    if (level.lineColour[line] === level.colour[item]) return line - s.nextLine;
  }
  return level.lineColour.length;
}

/** The item a bot taps next. */
function choose(bot: BotName, level: CompactLevel, s: CompactState, rng: Random): number {
  const tappable = compactTappable(level, s);
  if (bot === 'random') return rng.pick(tappable);
  const toLine = tappable.filter((item) => compactLineFor(level, s, item) !== -1);
  if (toLine.length > 0) {
    const drying = toLine.filter((item) => {
      const next = copyCompact(s);
      compactTap(level, next, item);
      return next.nextLine > s.nextLine || next.status === CompactStatus.Won;
    });
    return rng.pick(drying.length > 0 ? drying : toLine);
  }
  const soonest = Math.min(...tappable.map((item) => linesUntil(level, s, item)));
  return rng.pick(tappable.filter((item) => linesUntil(level, s, item) === soonest));
}

/** Plays a level `runs` times with a bot and reports how often it lost. */
export function simulate(
  level: LevelData,
  rules: GameRules,
  bot: BotName,
  runs: number,
  seed: number,
): SimResult {
  const rng = new Random(seed);
  const start = toCompact(createGameState(level, seed, rules));
  let losses = 0;
  let peaks = 0;
  for (let run = 0; run < runs; run++) {
    const s = copyCompact(start.state);
    while (s.status === CompactStatus.Playing) {
      compactTap(start.level, s, choose(bot, start.level, s, rng));
    }
    if (s.status === CompactStatus.Won) peaks += s.basketPeak;
    else losses += 1;
  }
  const wins = runs - losses;
  return {
    bot,
    runs,
    losses,
    lossRate: runs === 0 ? 0 : Math.round((losses / runs) * 1000) / 1000,
    averageWinPeak: wins === 0 ? 0 : Math.round((peaks / wins) * 100) / 100,
  };
}
