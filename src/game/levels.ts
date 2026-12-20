import { type LevelData, loadLevel } from '@core/index';

// The level files bundled with the game (PLAN step 3.2). Dev levels are the
// play order for now; test and piece levels open only by id (`?level=test-basic`).
// Worlds replace the dev list in Phase 14.

const devFiles = import.meta.glob<unknown>('../../levels/dev/*.json', {
  eager: true,
  import: 'default',
});
const testFiles = import.meta.glob<unknown>('../../levels/test/*.json', {
  eager: true,
  import: 'default',
});
/** One level per special piece (Phase 6 and 7), opened by id like test levels. */
const pieceFiles = import.meta.glob<unknown>('../../levels/pieces/*.json', {
  eager: true,
  import: 'default',
});

function byFileName(files: Record<string, unknown>): LevelData[] {
  return Object.keys(files)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((path) => loadLevel(files[path]));
}

const playOrder = byFileName(devFiles);
const all = new Map<string, LevelData>(
  [...playOrder, ...byFileName(testFiles), ...byFileName(pieceFiles)].map((level) => [
    level.id,
    level,
  ]),
);

/** Ids of the levels in play order. */
export function playOrderIds(): string[] {
  return playOrder.map((level) => level.id);
}

/** Ids of every bundled level: play order first, then test levels. */
export function levelIds(): string[] {
  return [...all.keys()];
}

/** A bundled level by id. */
export function getLevel(id: string): LevelData | undefined {
  return all.get(id);
}

/** The level to open when none is asked for, or the asked one is unknown. */
export function firstLevelId(): string {
  const first = playOrder[0] ?? all.values().next().value;
  if (first === undefined) throw new Error('No level files are bundled.');
  return first.id;
}

/** The level after this one in play order, starting again after the last. */
export function nextLevelId(id: string): string {
  const index = playOrder.findIndex((level) => level.id === id);
  if (index === -1) return firstLevelId();
  return playOrder[(index + 1) % playOrder.length]?.id ?? firstLevelId();
}

/** The number shown to the player: place in play order, or 0 for a test level. */
export function levelNumber(id: string): number {
  return playOrder.findIndex((level) => level.id === id) + 1;
}

/** The level for a play-order number; after the last bundled level the order starts again. */
export function levelIdForNumber(number: number): string {
  const count = playOrder.length;
  if (count === 0) return firstLevelId();
  const index = (((Math.max(1, Math.floor(number)) - 1) % count) + count) % count;
  return playOrder[index]?.id ?? firstLevelId();
}
