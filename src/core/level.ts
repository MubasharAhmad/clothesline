// Level file loading (FEATURES 7.1). loadLevel checks a parsed JSON level and returns
// LevelData, or throws a LevelError naming the field and the problem.
// levels/schema.json describes the same format for editors; a test keeps the two in step.

import { metricsShape } from './metrics';
import {
  checkLevelPieces,
  itemPieceNamed,
  pieceOf,
  pileTappable,
  specialPieceNames,
  tappableHeld,
} from './pieces/index';
import { createGameState } from './state';
import { bool, CheckError, fail, list, num, obj, oneOf, opt, record, scalar, str } from './check';
import {
  colours,
  type Colour,
  difficulties,
  faceDownModes,
  type Item,
  itemKinds,
  type LevelData,
  type LevelMetricsData,
  type SpecialData,
} from './types';

/** Level file format version this game reads. */
export const levelVersion = 1;

/** Special pieces the rules support (src/core/pieces); each Phase 6 and 7 step adds one. */
export const supportedPieces: readonly string[] = specialPieceNames;

export class LevelError extends Error {
  override name = 'LevelError';
}

const specialShape = { piece: str(1), params: opt(record(scalar)) };

export const lineShape = {
  colour: oneOf(colours),
  pegs: num({ min: 1, max: 8, integer: true }),
  bird: opt(bool),
  frozen: opt(bool),
  delicates: opt(bool),
};

export const itemShape = {
  id: str(1),
  kind: oneOf(itemKinds),
  colour: oneOf(colours),
  x: num({ min: 0 }),
  y: num({ min: 0 }),
  w: num({ above: 0 }),
  h: num({ above: 0 }),
  layer: num({ min: 0, integer: true }),
  faceDown: opt(bool),
  pegs: opt(oneOf([1, 2] as const)),
  special: opt(obj(specialShape)),
};

const rectShape = {
  x: num({ min: 0 }),
  y: num({ min: 0 }),
  w: num({ above: 0 }),
  h: num({ above: 0 }),
};

export const levelShape = {
  version: num({ integer: true }),
  id: str(1),
  difficulty: oneOf(difficulties),
  colours: list(oneOf(colours), 1),
  board: obj({ width: num({ above: 0 }), height: num({ above: 0 }) }),
  activeLines: num({ min: 2, max: 4, integer: true }),
  basketSlots: num({ min: 1, max: 10, integer: true }),
  lines: list(obj(lineShape), 1),
  items: list(obj(itemShape), 1),
  faceDownColours: opt(oneOf(faceDownModes)),
  metrics: opt(obj(metricsShape)),
  intro: opt(str(1)),
  cats: opt(list(obj(rectShape), 1)),
  wind: opt(bool),
  hamper: opt(obj({ ...rectShape, seed: num({ integer: true }) })),
  theme: opt(str(1)),
  background: opt(str(1)),
  soundtrack: opt(str(1)),
};

/** Most colours one level may use (FEATURES 5.1). */
export const maxLevelColours = 8;

const checkLevelShape = obj(levelShape);
type RawLevel = ReturnType<typeof checkLevelShape>;
type RawItem = RawLevel['items'][number];

function toItem(raw: RawItem): Item {
  let special: SpecialData | null = null;
  if (raw.special !== undefined) {
    special = { piece: raw.special.piece, params: raw.special.params ?? {} };
  }
  // A piece with fixed pegs (sock pair, big towel) takes them unless the file says otherwise;
  // checkRules then rejects a file that gives other pegs.
  const fixedPegs = special === null ? undefined : itemPieceNamed(special.piece)?.pegs;
  return {
    id: raw.id,
    kind: raw.kind,
    colour: raw.colour,
    x: raw.x,
    y: raw.y,
    w: raw.w,
    h: raw.h,
    layer: raw.layer,
    faceDown: raw.faceDown ?? false,
    pegs: raw.pegs ?? fixedPegs ?? 1,
    special,
  };
}

function checkRules(level: LevelData): void {
  const { colours: used, lines, items, board } = level;
  if (new Set(used).size !== used.length)
    throw new CheckError('level.colours lists a colour twice');
  if (used.length > maxLevelColours) {
    throw new CheckError(
      `level.colours may list at most ${String(maxLevelColours)} colours, got ${String(used.length)}`,
    );
  }
  if (level.activeLines > lines.length) {
    throw new CheckError(
      `level.activeLines is ${String(level.activeLines)} but the level has only ${String(lines.length)} lines`,
    );
  }
  const inLevel = (colour: Colour): boolean => used.includes(colour);
  lines.forEach((line, i) => {
    if (!inLevel(line.colour))
      throw new CheckError(
        `level.lines[${String(i)}].colour "${line.colour}" is not in level.colours`,
      );
  });
  const ids = new Set<string>();
  items.forEach((item, i) => {
    const path = `level.items[${String(i)}]`;
    if (ids.has(item.id)) throw new CheckError(`${path}.id "${item.id}" is used by another item`);
    ids.add(item.id);
    if (!inLevel(item.colour))
      throw new CheckError(`${path}.colour "${item.colour}" is not in level.colours`);
    if (item.x + item.w > board.width || item.y + item.h > board.height) {
      throw new CheckError(
        `${path} does not fit inside the board (${String(board.width)} x ${String(board.height)})`,
      );
    }
    if (item.special !== null) {
      const piece = itemPieceNamed(item.special.piece);
      if (piece === undefined) {
        throw new CheckError(`${path}.special.piece "${item.special.piece}" is not supported yet`);
      }
      if (piece.pegs !== undefined && item.pegs !== piece.pegs) {
        throw new CheckError(
          `${path}.pegs must be ${String(piece.pegs)} for a ${piece.name}, got ${String(item.pegs)}`,
        );
      }
      if (piece.kinds !== undefined && !piece.kinds.includes(item.kind)) {
        throw new CheckError(
          `${path}.kind must be ${piece.kinds.map((k) => `"${k}"`).join(' or ')} for a ${piece.name}, got "${item.kind}"`,
        );
      }
      piece.checkItem?.(item, level, path);
    }
    if (item.pegs === 2 && !lines.some((line) => line.colour === item.colour && line.pegs >= 2)) {
      throw new CheckError(`${path} takes 2 pegs but no ${item.colour} line has 2 or more pegs`);
    }
  });
  // Balance rule (FEATURES 7.1): every line can be filled exactly. Items that more than one
  // colour's line takes (two-tone shirts) may fill whichever colour needs them.
  const flexible = items.filter((it) => pieceOf(it).lineColours(it).length > 1);
  const deficit = new Map<Colour, number>();
  for (const colour of used) {
    const linePegs = lines.filter((l) => l.colour === colour).reduce((sum, l) => sum + l.pegs, 0);
    const itemPegs = items
      .filter((it) => it.colour === colour && !flexible.includes(it))
      .reduce((sum, it) => sum + it.pegs, 0);
    if (linePegs === 0)
      throw new CheckError(`level.colours lists "${colour}" but no line has that colour`);
    if (flexible.length === 0 && linePegs !== itemPegs) {
      throw new CheckError(
        `level is not balanced: ${colour} items need ${String(itemPegs)} pegs but ${colour} lines have ${String(linePegs)}`,
      );
    }
    deficit.set(colour, linePegs - itemPegs);
  }
  if (flexible.length > 0) checkFlexibleBalance(used, deficit, flexible);
}

/**
 * With two-tone items: each must fill one of its colours' lines so every colour's lines fill
 * exactly. Hall's condition: for every set of colours, the flexible pegs that can go to it are
 * at least what it lacks, and the totals match.
 */
function checkFlexibleBalance(
  used: readonly Colour[],
  deficit: ReadonlyMap<Colour, number>,
  flexible: readonly Item[],
): void {
  const lacking = [...deficit].filter(([, need]) => need < 0);
  if (lacking.length > 0) {
    const [colour, need] = lacking[0] ?? ['', 0];
    throw new CheckError(
      `level is not balanced: ${colour} items need ${String(-need)} more pegs than ${colour} lines have`,
    );
  }
  const total = [...deficit.values()].reduce((sum, need) => sum + need, 0);
  const supply = flexible.reduce((sum, it) => sum + it.pegs, 0);
  const bad = `level is not balanced: the two-tone items can't fill the lines exactly`;
  if (total !== supply) throw new CheckError(bad);
  for (let mask = 1; mask < 1 << used.length; mask++) {
    const set = used.filter((_, i) => (mask & (1 << i)) !== 0);
    const need = set.reduce((sum, colour) => sum + (deficit.get(colour) ?? 0), 0);
    const can = flexible
      .filter((it) =>
        pieceOf(it)
          .lineColours(it)
          .some((colour) => set.includes(colour)),
      )
      .reduce((sum, it) => sum + it.pegs, 0);
    if (can < need) throw new CheckError(bad);
  }
}

/** Rule numbers for the start check; the pieces' first state does not depend on them. */
const startRules = {
  continueExtraSlots: 0,
  threeStarBasketMax: 0,
  washMoves: 1,
  catLines: 1,
  windMoves: 1,
  frostItems: 1,
};

/** Something must be tappable at the start: pieces (cats, knots) can block every free item. */
function checkStart(level: LevelData): void {
  const state = createGameState(level, 1, startRules);
  const canTap =
    state.pile.some((item) => pileTappable(item, state)) || tappableHeld(state).length > 0;
  if (!canTap) throw new CheckError('nothing can be tapped at the start of the level');
}

/** The checked metrics block without the keys the file left out (they come back as undefined). */
function metricsFrom(value: unknown): LevelMetricsData {
  return JSON.parse(JSON.stringify(value)) as LevelMetricsData;
}

/** Checks a parsed level file and returns it typed, with defaults filled in. Throws LevelError. */
export function loadLevel(json: unknown): LevelData {
  try {
    const version = (json as { version?: unknown } | null)?.version;
    if (version !== levelVersion) {
      fail('level.version', `${String(levelVersion)} (the level format this game reads)`, version);
    }
    const raw = checkLevelShape(json, 'level');
    const level: LevelData = {
      version: raw.version,
      id: raw.id,
      difficulty: raw.difficulty,
      colours: raw.colours,
      board: raw.board,
      activeLines: raw.activeLines,
      basketSlots: raw.basketSlots,
      lines: raw.lines.map((line) => ({
        colour: line.colour,
        pegs: line.pegs,
        ...(line.bird === true ? { bird: true } : {}),
        ...(line.frozen === true ? { frozen: true } : {}),
        ...(line.delicates === true ? { delicates: true } : {}),
      })),
      items: raw.items.map(toItem),
      faceDownColours: raw.faceDownColours ?? 'fixed',
    };
    if (raw.metrics !== undefined) level.metrics = metricsFrom(raw.metrics);
    if (raw.intro !== undefined) level.intro = raw.intro;
    if (raw.cats !== undefined) level.cats = raw.cats.map(({ x, y, w, h }) => ({ x, y, w, h }));
    if (raw.wind === true) level.wind = true;
    if (raw.hamper !== undefined) {
      const { x, y, w, h, seed } = raw.hamper;
      level.hamper = { x, y, w, h, seed };
    }
    if (raw.theme !== undefined) level.theme = raw.theme;
    if (raw.background !== undefined) level.background = raw.background;
    if (raw.soundtrack !== undefined) level.soundtrack = raw.soundtrack;
    checkRules(level);
    checkLevelPieces(level);
    checkStart(level);
    return level;
  } catch (error) {
    if (error instanceof CheckError) throw new LevelError(error.message);
    throw error;
  }
}
