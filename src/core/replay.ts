// Move logs: a level's seed, rules and every player action, enough to play the game again
// exactly. Used for bug reports and for checking that the rules stay deterministic.

import { type Check, CheckError, fail, list, num, obj, oneOf, str } from './check';
import type { GameEvent } from './events';
import { phase7Rules, rulesShape } from './formats';
import { Game } from './game';
import type { GameRules, LevelData } from './types';

/** Move log format version. Bump it when the log changes shape. */
export const moveLogVersion = 3;

/** Version 1 logs came before the wash tub; no muddy item was in them, so the count is unused. */
const v1WashMoves = 3;

/**
 * Brings an older log up to the current version, or returns it unchanged: version 2 added the
 * wash count, version 3 the Phase 7 rule numbers.
 */
function migrateLog(json: unknown): unknown {
  const start = json as { version?: unknown; rules?: unknown } | null;
  if (typeof start?.rules !== 'object' || start.rules === null) return json;
  let log = { ...start, rules: start.rules };
  if (log.version === 1)
    log = { ...log, version: 2, rules: { ...log.rules, washMoves: v1WashMoves } };
  if (log.version === 2) log = { ...log, version: 3, rules: { ...log.rules, ...phase7Rules } };
  return log;
}

export class ReplayError extends Error {
  override name = 'ReplayError';
}

/** One player action, in the order it happened. Time is logged so play time replays too. */
export type Action =
  | { type: 'tap'; itemId: string }
  | { type: 'undo' }
  | { type: 'continue' }
  | { type: 'time'; ms: number };

export interface MoveLog {
  version: number;
  levelId: string;
  seed: number;
  rules: GameRules;
  actions: Action[];
}

/** Plays a game and writes every action to a move log. */
export class Recorder {
  readonly game: Game;
  private readonly log: MoveLog;

  constructor(level: LevelData, seed: number, rules: GameRules) {
    this.game = Game.start(level, seed, rules);
    this.log = {
      version: moveLogVersion,
      levelId: level.id,
      seed,
      rules: { ...rules },
      actions: [],
    };
  }

  tap(itemId: string): GameEvent[] {
    return this.apply({ type: 'tap', itemId });
  }

  undo(): GameEvent[] {
    return this.apply({ type: 'undo' });
  }

  continue(): GameEvent[] {
    return this.apply({ type: 'continue' });
  }

  addTime(ms: number): void {
    this.apply({ type: 'time', ms });
  }

  /** A copy of the log so far. */
  moveLog(): MoveLog {
    return JSON.parse(JSON.stringify(this.log)) as MoveLog;
  }

  private apply(action: Action): GameEvent[] {
    this.log.actions.push(action);
    return applyAction(this.game, action);
  }
}

function applyAction(game: Game, action: Action): GameEvent[] {
  switch (action.type) {
    case 'tap':
      return game.tap(action.itemId);
    case 'undo':
      return game.undo();
    case 'continue':
      return game.continue();
    case 'time':
      game.addTime(action.ms);
      return [];
  }
}

const actionTypes = ['tap', 'undo', 'continue', 'time'] as const;

const actionCheck: Check<Action> = (value, path) => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(path, 'an object', value);
  }
  const type = oneOf(actionTypes)((value as { type?: unknown }).type, `${path}.type`);
  switch (type) {
    case 'tap':
      return obj({ type: oneOf(['tap'] as const), itemId: str(1) })(value, path);
    case 'time':
      return obj({ type: oneOf(['time'] as const), ms: num({ min: 0 }) })(value, path);
    case 'undo':
      return obj({ type: oneOf(['undo'] as const) })(value, path);
    case 'continue':
      return obj({ type: oneOf(['continue'] as const) })(value, path);
  }
};

const moveLogCheck: Check<MoveLog> = obj({
  version: num({ integer: true }),
  levelId: str(1),
  seed: num(),
  rules: obj(rulesShape),
  actions: list(actionCheck),
});

/** Checks a parsed move log. Throws ReplayError naming the field and the problem. */
export function parseMoveLog(json: unknown): MoveLog {
  try {
    const log = moveLogCheck(migrateLog(json), 'log');
    if (log.version !== moveLogVersion) {
      throw new CheckError(
        `log.version must be ${String(moveLogVersion)}, got ${String(log.version)}`,
      );
    }
    return log;
  } catch (error) {
    if (error instanceof CheckError) throw new ReplayError(error.message);
    throw error;
  }
}

/** Plays a move log on its level from the start and returns the game at the end. */
export function replay(level: LevelData, log: MoveLog): Game {
  if (log.levelId !== level.id) {
    throw new ReplayError(`log is for level "${log.levelId}", not "${level.id}"`);
  }
  const game = Game.start(level, log.seed, log.rules);
  for (const action of log.actions) applyAction(game, action);
  return game;
}
