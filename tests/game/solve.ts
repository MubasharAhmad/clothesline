// A small depth-first search for a winning tap order, for tests only. Phase 5
// builds the real solver; this one is enough for the hand-made test levels.
import {
  type GameRules,
  type GameState,
  type LevelData,
  Game,
  TapItemCommand,
  createGameState,
} from '@core/index';

function key(state: GameState): string {
  return JSON.stringify([
    state.pile.map((item) => item.id).sort(),
    state.lines.active.map((line) =>
      line === null ? null : [line.id, line.filled.map((i) => i.id)],
    ),
    state.basket.items.map((item) => item.id),
  ]);
}

/** Tap ids that win the level from the start, or undefined if none were found. */
export function findWin(
  level: LevelData,
  seed: number,
  rules: GameRules,
  limit = 200_000,
): string[] | undefined {
  const seen = new Set<string>();
  let visited = 0;
  const search = (state: GameState, path: string[]): string[] | undefined => {
    if (state.status === 'won') return path;
    if (state.status !== 'playing' || visited > limit) return undefined;
    const k = key(state);
    if (seen.has(k)) return undefined;
    seen.add(k);
    visited += 1;
    const game = new Game(state);
    // Try items that fit a line first: wins are found much sooner.
    const ids = game.tappableIds();
    for (const id of ids) {
      const result = new TapItemCommand(id).execute(state);
      if (!result.changed) continue;
      const found = search(result.state, [...path, id]);
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return search(createGameState(level, seed, rules), []);
}
