// Saving and resuming a level in play. A save holds the state and the moves that can
// still be undone, so a resumed game plays on exactly as the saved one would.

import {
  bool,
  type Check,
  CheckError,
  list,
  nullable,
  num,
  obj,
  oneOf,
  opt,
  record,
  scalar,
  str,
} from './check';
import { TapItemCommand } from './commands';
import { phase7Rules, rulesShape } from './formats';
import { Game } from './game';
import { colours, itemKinds, type GameState, type Item } from './types';

/** Save format version. Bump it when GameState changes shape, and add a migration. */
export const saveVersion = 3;

/**
 * Version 1 saves came before the wash tub (Phase 6). No version 1 game had a muddy item, so the
 * tub is empty and the wash count is never used; it gets the launch value.
 */
const v1WashMoves = 3;

export class SaveError extends Error {
  override name = 'SaveError';
}

/** A save as JSON data. */
export interface SavedGame {
  version: number;
  state: GameState;
  /** Moves that can still be undone, oldest first, each with the state from before it. */
  undo: { itemId: string; before: GameState }[];
}

const whole = num({ integer: true });
const count = num({ min: 0, integer: true });

const itemCheck: Check<Item> = obj({
  id: str(1),
  kind: oneOf(itemKinds),
  colour: oneOf(colours),
  x: num({ min: 0 }),
  y: num({ min: 0 }),
  w: num({ above: 0 }),
  h: num({ above: 0 }),
  layer: count,
  faceDown: bool,
  pegs: oneOf([1, 2] as const),
  special: nullable(obj({ piece: str(1), params: record(scalar) })),
});

const lineCheck = obj({
  id: str(1),
  colour: oneOf(colours),
  pegs: num({ min: 1, integer: true }),
  filled: list(itemCheck),
  bird: opt(bool),
  frost: opt(count),
  delicates: opt(bool),
});

const stateCheck: Check<GameState> = obj({
  levelId: str(1),
  seed: num(),
  rngState: whole,
  board: obj({ width: num({ above: 0 }), height: num({ above: 0 }) }),
  rules: obj(rulesShape),
  pile: list(itemCheck),
  lines: obj({ active: list(nullable(lineCheck)), queue: list(lineCheck), dried: list(lineCheck) }),
  basket: obj({ slots: num({ min: 1, integer: true }), items: list(itemCheck) }),
  pieces: obj({
    washTub: nullable(obj({ item: itemCheck, movesLeft: count })),
    cats: list(
      obj({ x: num({ min: 0 }), y: num({ min: 0 }), w: num({ above: 0 }), h: num({ above: 0 }) }),
    ),
    rack: list(itemCheck),
    wind: nullable(obj({ movesLeft: count, gusts: count })),
    hamper: nullable(
      obj({
        left: list(itemCheck),
        out: list(itemCheck),
        spot: obj({
          x: num({ min: 0 }),
          y: num({ min: 0 }),
          w: num({ above: 0 }),
          h: num({ above: 0 }),
        }),
      }),
    ),
  }),
  stats: obj({
    moves: count,
    basketPeak: count,
    continuesUsed: count,
    undosUsed: count,
    elapsedMs: num({ min: 0 }),
  }),
  status: oneOf(['playing', 'won', 'lost'] as const),
  lossReason: nullable(oneOf(['basketFull', 'stuck'] as const)),
});

/** Every item id appears once across the pile, basket and lines. */
function checkUniqueItems(state: GameState, path: string): GameState {
  const lines = [...state.lines.active, ...state.lines.queue, ...state.lines.dried];
  const all = [
    ...state.pile,
    ...state.basket.items,
    ...lines.flatMap((line) => line?.filled ?? []),
    ...(state.pieces.washTub === null ? [] : [state.pieces.washTub.item]),
    ...state.pieces.rack,
    ...(state.pieces.hamper === null
      ? []
      : [...state.pieces.hamper.left, ...state.pieces.hamper.out]),
  ];
  const seen = new Set<string>();
  for (const item of all) {
    if (seen.has(item.id)) throw new CheckError(`${path} has item "${item.id}" in two places`);
    seen.add(item.id);
  }
  return state;
}

const savedCheck = obj({
  version: num({ integer: true }),
  state: (value, path) => checkUniqueItems(stateCheck(value, path), path),
  undo: list(
    obj({
      itemId: str(1),
      before: (value, path) => checkUniqueItems(stateCheck(value, path), path),
    }),
  ),
});

type StateUpgrade = (state: { rules?: object; pieces?: object }) => object;

/** Each step brings a save from one version to the next: version 2 added the wash tub, version 3 the Phase 7 pieces. */
const upgrades: Record<number, StateUpgrade> = {
  1: (s) => ({ ...s, rules: { ...s.rules, washMoves: v1WashMoves }, pieces: { washTub: null } }),
  2: (s) => ({
    ...s,
    rules: { ...s.rules, ...phase7Rules },
    pieces: { ...s.pieces, cats: [], rack: [], wind: null, hamper: null },
  }),
};

/** Brings an older save up to the current version, or returns it unchanged. */
function migrate(json: unknown): unknown {
  let saved = json as { version?: unknown; state?: unknown; undo?: unknown } | null;
  for (;;) {
    const version = saved?.version;
    const upgrade = typeof version === 'number' ? upgrades[version] : undefined;
    if (saved === null || upgrade === undefined) return saved;
    const step = (state: unknown): unknown =>
      typeof state === 'object' && state !== null ? upgrade(state) : state;
    saved = {
      ...saved,
      version: (version as number) + 1,
      state: step(saved.state),
      undo: Array.isArray(saved.undo)
        ? saved.undo.map((entry: unknown) =>
            typeof entry === 'object' && entry !== null
              ? { ...entry, before: step((entry as { before?: unknown }).before) }
              : entry,
          )
        : saved.undo,
    };
  }
}

/** Turns a game into save text. */
export function serialize(game: Game): string {
  const saved: SavedGame = {
    version: saveVersion,
    state: game.state,
    undo: game.undoHistory.map((command) => ({
      itemId: command.itemId,
      // Every command in the history has run, so it has a state from before.
      before: command.stateBefore ?? game.state,
    })),
  };
  return JSON.stringify(saved);
}

/** Rebuilds a game from save text. Throws SaveError if the text is not a valid save. */
export function deserialize(text: string): Game {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new SaveError('save is not valid JSON');
  }
  try {
    json = migrate(json);
    const version = (json as { version?: unknown } | null)?.version;
    if (version !== saveVersion) {
      throw new CheckError(
        `save.version must be ${String(saveVersion)}, got ${JSON.stringify(version ?? null)}`,
      );
    }
    const saved = savedCheck(json, 'save');
    const history = saved.undo.map((entry) => new TapItemCommand(entry.itemId, entry.before));
    return new Game(saved.state, history);
  } catch (error) {
    if (error instanceof CheckError) throw new SaveError(error.message);
    throw error;
  }
}
