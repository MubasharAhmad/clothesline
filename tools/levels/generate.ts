// Level generator (FEATURES 7.2, 7.3; PLAN 5.5): builds a candidate level from difficulty
// parameters and a seed, solves it, and keeps it only if it is winnable, readable on the
// smallest screens and inside the preset's difficulty window. All randomness is seeded.
import {
  bagSize,
  type Colour,
  colours as allColours,
  computeMetrics,
  type Difficulty,
  type GameRules,
  type ItemKind,
  itemKinds,
  type LevelData,
  type LevelMetrics,
  loadLevel,
  Random,
  solveLevel,
} from '@core/index';
import { bool, CheckError, list, num, obj, oneOf, opt, record } from '@core/check';
import { difficulties } from '@core/types';
import { minVisible, smallestItemPx } from './checkLevel.ts';
import { addPhase7Pieces, type Phase7Preset, type RawCandidate } from './generatePieces.ts';

type Range = [number, number];

/** One difficulty preset from tools/difficulty-presets.json. */
export interface DifficultyPreset extends Phase7Preset {
  /** Difficulty tag written into the level. */
  difficulty: Difficulty;
  colours: Range;
  linesPerColour: Range;
  pegs: Range;
  activeLines: Range;
  layers: Range;
  /** Share of colours that get one 2-peg item (sock pair or big towel). */
  twoPegShare: number;
  /** Share of items under the top layer that start face-down. */
  faceDownShare: number;
  /** 0: colours placed at random; 1: colours needed first are buried deepest (FEATURES 7.3). */
  burial: number;
  /** Share of colours whose lines are moved to the back of the queue. */
  lateQueue: number;
  basketSlots: number;
  /** Greedy bot loss rate window a level must land in. */
  greedyLoss: Range;
  /** Smallest basket peak a win may need, at least. */
  minPeak: number;
  /** Laundry bags of 3 to 5 items on top of the pile (FEATURES 5.2), optional. */
  bags?: Range | undefined;
  /** Share of 1-peg pile items that are muddy (FEATURES 5.2), optional. */
  muddyShare?: number | undefined;
  /** Share of 1-peg pile items that are two-tone shirts (FEATURES 5.2), optional. */
  twoToneShare?: number | undefined;
  /** Share of lines (2 pegs or more) that start with a bird on them (FEATURES 5.2), optional. */
  birdShare?: number | undefined;
}

export interface GeneratedLevel {
  level: LevelData;
  /** The JSON written to disk: the level with its metrics block. */
  json: Record<string, unknown>;
  metrics: LevelMetrics;
  /** Candidates built before this one passed. */
  attempts: number;
}

const board = { width: 1000, height: 1000 };
/** Item side in board units: about 37 CSS px at 320 x 480, above the 32 px floor. */
const itemSize = 210;
/** Grid cells per layer: even layers 4 x 4 on a 250 unit pitch, odd layers 3 x 3 between them. */
const grids = [
  { columns: 4, pitch: 250, offset: 20 },
  { columns: 3, pitch: 250, offset: 145 },
] as const;
const twoPegKinds: readonly ItemKind[] = ['sock', 'towel'];
/** The special piece a 2-peg item of each kind is (FEATURES 5.2). */
const twoPegPiece: Partial<Record<ItemKind, string>> = { sock: 'sockPair', towel: 'bigTowel' };
const onePegKinds = itemKinds.filter((kind) => !twoPegKinds.includes(kind));

function inRange(rng: Random, [min, max]: Range): number {
  return rng.int(min, max);
}

/** Pile positions, bottom layer first, for `count` items over `layers` layers. */
function positions(
  rng: Random,
  count: number,
  layers: number,
): { x: number; y: number; layer: number }[] {
  const capacity = (layer: number): number => (grids[layer % 2]?.columns ?? 3) ** 2;
  // An even share per layer, then the rest from the bottom up, so the heap narrows upwards.
  const perLayer = Array.from({ length: layers }, (_, layer) =>
    Math.min(capacity(layer), Math.floor(count / layers)),
  );
  let left = count - perLayer.reduce((sum, n) => sum + n, 0);
  for (let layer = 0; layer < layers && left > 0; layer++) {
    const extra = Math.min(capacity(layer) - (perLayer[layer] ?? 0), left);
    perLayer[layer] = (perLayer[layer] ?? 0) + extra;
    left -= extra;
  }
  if (left > 0) throw new Error(`can't fit ${String(count)} items in ${String(layers)} layers`);
  const result: { x: number; y: number; layer: number }[] = [];
  perLayer.forEach((n, layer) => {
    const grid = grids[layer % 2] ?? grids[0];
    const cells = rng.shuffle(Array.from({ length: grid.columns ** 2 }, (_, i) => i)).slice(0, n);
    for (const cell of cells) {
      const jitter = (): number => rng.int(-15, 15);
      result.push({
        x: Math.max(
          0,
          Math.min(
            board.width - itemSize,
            grid.offset + (cell % grid.columns) * grid.pitch + jitter(),
          ),
        ),
        y: Math.max(
          0,
          Math.min(
            board.height - itemSize,
            grid.offset + Math.floor(cell / grid.columns) * grid.pitch + jitter(),
          ),
        ),
        layer,
      });
    }
  });
  return result;
}

const range = (min: number, max?: number) => {
  const check = list(num(max === undefined ? { min } : { min, max }), 2);
  return (value: unknown, path: string): Range => {
    const [low, high] = check(value, path);
    if (low === undefined || high === undefined || low > high) {
      throw new CheckError(`${path} must be [low, high] with low <= high`);
    }
    return [low, high];
  };
};
const share = num({ min: 0, max: 1 });
const checkPresets = record(
  obj({
    difficulty: oneOf(difficulties),
    colours: range(1, 8),
    linesPerColour: range(1, 4),
    pegs: range(1, 8),
    activeLines: range(2, 4),
    layers: range(1, 6),
    twoPegShare: share,
    faceDownShare: share,
    burial: share,
    lateQueue: share,
    basketSlots: num({ min: 1, max: 10, integer: true }),
    greedyLoss: range(0),
    minPeak: num({ min: 0, integer: true }),
    bags: opt(range(0, 3)),
    muddyShare: opt(share),
    twoToneShare: opt(share),
    birdShare: opt(share),
    cats: opt(range(0, 4)),
    knots: opt(range(0, 4)),
    rack: opt(range(0, 6)),
    wind: opt(bool),
    frozenShare: opt(share),
    delicatesShare: opt(share),
    hamper: opt(range(0, 8)),
  }),
);

/** Checks tools/difficulty-presets.json; throws naming the field on a mistake. */
export function loadPresets(json: unknown): Record<string, DifficultyPreset> {
  return checkPresets(json, 'presets');
}

interface BaggedPiece {
  colour: Colour;
  bag: string;
  spot: { x: number; y: number; layer: number };
}

/**
 * Takes pieces for laundry bags out of `scored` (1-peg pieces from the top of the order) and
 * gives each bag a free cell on the grid above the top layer; items in a bag stack upwards.
 */
function takeBags(
  rng: Random,
  scored: { piece: { colour: Colour; pegs: 1 | 2 } }[],
  count: Range,
  layers: number,
): BaggedPiece[] {
  const grid = grids[layers % 2] ?? grids[0];
  const cells = rng.shuffle(Array.from({ length: grid.columns ** 2 }, (_, i) => i));
  const out: BaggedPiece[] = [];
  const bags = Math.min(inRange(rng, count), cells.length);
  for (let b = 0; b < bags; b++) {
    const size = rng.int(bagSize.min, bagSize.max);
    const singles = scored.filter((entry) => entry.piece.pegs === 1);
    // Keep most of the pile on the pile.
    if (singles.length - size < scored.length / 2) break;
    const cell = cells[b] ?? 0;
    const x = grid.offset + (cell % grid.columns) * grid.pitch;
    const y = grid.offset + Math.floor(cell / grid.columns) * grid.pitch;
    // Take from the top of the order down: the last taken is the top of the bag.
    const taken = singles.slice(-size).reverse();
    for (const [k, entry] of taken.entries()) {
      scored.splice(scored.indexOf(entry), 1);
      out.push({
        colour: entry.piece.colour,
        bag: `bag${String(b + 1)}`,
        spot: { x, y, layer: layers + k },
      });
    }
  }
  return out;
}

/** One candidate level (not yet checked) from a preset and a seed. */
export function buildCandidate(id: string, preset: DifficultyPreset, seed: number): LevelData {
  const rng = new Random(seed);
  const colourCount = inRange(rng, preset.colours);
  const used: Colour[] = rng.shuffle(allColours).slice(0, colourCount);
  const linesPerColour = used.map(() => inRange(rng, preset.linesPerColour));
  const pegs = inRange(rng, preset.pegs);
  // Queue: shuffled, then some colours' lines moved to the back (needed colours arrive late).
  const late = new Set(rng.shuffle(used).slice(0, Math.round(used.length * preset.lateQueue)));
  const shuffled = rng.shuffle(
    used.flatMap((colour, i) => Array.from({ length: linesPerColour[i] ?? 1 }, () => colour)),
  );
  const lines = [
    ...shuffled.filter((c) => !late.has(c)),
    ...shuffled.filter((c) => late.has(c)),
  ].map((colour) => ({ colour, pegs }));
  const activeLines = Math.min(inRange(rng, preset.activeLines), lines.length);
  // Pieces balanced against the lines (FEATURES 7.1).
  const pieces: { colour: Colour; pegs: 1 | 2 }[] = [];
  used.forEach((colour, i) => {
    let left = (linesPerColour[i] ?? 1) * pegs;
    if (pegs >= 2 && rng.next() < preset.twoPegShare) {
      pieces.push({ colour, pegs: 2 });
      left -= 2;
    }
    for (; left > 0; left--) pieces.push({ colour, pegs: 1 });
  });
  // Burial: score each piece by how late its colour's first line comes; late colours go on top.
  const firstLine = (colour: Colour): number =>
    lines.findIndex((line) => line.colour === colour) / lines.length;
  const scored = pieces
    .map((piece) => ({
      piece,
      score: preset.burial * firstLine(piece.colour) + (1 - preset.burial) * rng.next(),
    }))
    .sort((a, b) => a.score - b.score);
  const layers = inRange(rng, preset.layers);
  // Bags take 1-peg pieces from the top of the order (colours needed late) and sit above the pile.
  const bagged = preset.bags === undefined ? [] : takeBags(rng, scored, preset.bags, layers);
  const spots = positions(rng, scored.length, layers);
  const items = spots.map((spot, i) => {
    const piece = scored[i]?.piece ?? { colour: used[0] ?? 'red', pegs: 1 };
    const faceDown = spot.layer < layers - 1 && rng.next() < preset.faceDownShare;
    let kind = rng.pick(piece.pegs === 2 ? twoPegKinds : onePegKinds);
    const muddy =
      piece.pegs === 1 && preset.muddyShare !== undefined && rng.next() < preset.muddyShare;
    // A two-tone shirt still balances: it can fill its own colour, which lost it as a single.
    const twoToneSecond =
      piece.pegs === 1 &&
      !muddy &&
      used.length > 1 &&
      preset.twoToneShare !== undefined &&
      rng.next() < preset.twoToneShare
        ? rng.pick(used.filter((colour) => colour !== piece.colour))
        : undefined;
    if (twoToneSecond !== undefined) kind = 'shirt';
    const special =
      piece.pegs === 2
        ? twoPegPiece[kind]
        : muddy
          ? 'muddy'
          : twoToneSecond !== undefined
            ? 'twoTone'
            : undefined;
    return {
      id: `i${String(i + 1)}`,
      kind,
      colour: piece.colour,
      x: spot.x,
      y: spot.y,
      w: itemSize,
      h: itemSize,
      layer: spot.layer,
      ...(faceDown ? { faceDown: true } : {}),
      ...(piece.pegs === 2 ? { pegs: 2 } : {}),
      ...(special === undefined
        ? {}
        : {
            special:
              twoToneSecond === undefined
                ? { piece: special }
                : { piece: special, params: { second: twoToneSecond } },
          }),
    };
  });
  const birdShare = preset.birdShare;
  const withBirds =
    birdShare === undefined
      ? lines
      : lines.map((line) =>
          line.pegs >= 2 && rng.next() < birdShare ? { ...line, bird: true } : line,
        );
  const bagItems = bagged.map((entry, i) => ({
    id: `i${String(items.length + i + 1)}`,
    kind: rng.pick(onePegKinds),
    colour: entry.colour,
    ...entry.spot,
    w: itemSize,
    h: itemSize,
    special: { piece: 'laundryBag', params: { bag: entry.bag } },
  }));
  const raw: RawCandidate = {
    version: 1,
    id,
    difficulty: preset.difficulty,
    colours: used,
    board,
    activeLines,
    basketSlots: preset.basketSlots,
    lines: withBirds,
    items: [...items, ...bagItems],
  };
  addPhase7Pieces(rng, raw, preset);
  return loadLevel(raw);
}

/** The level as it is written to a file, with the metrics block last. */
export function levelJson(level: LevelData, metrics: LevelMetrics): Record<string, unknown> {
  const { faceDownColours, ...rest } = level;
  delete rest.metrics;
  const items = rest.items.map(({ special, faceDown, pegs, ...item }) => ({
    ...item,
    ...(faceDown ? { faceDown } : {}),
    ...(pegs === 2 ? { pegs } : {}),
    ...(special === null ? {} : { special }),
  }));
  return {
    ...rest,
    items,
    ...(faceDownColours === 'fixed' ? {} : { faceDownColours }),
    metrics,
  };
}

/**
 * Builds candidates from `seed` upwards until one passes: solvable, items readable, greedy
 * loss rate and basket peak inside the preset's window. Throws after `maxAttempts`.
 */
export function generateLevel(
  id: string,
  presetName: string,
  preset: DifficultyPreset,
  seed: number,
  rules: GameRules,
  maxAttempts = 400,
): GeneratedLevel {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidateSeed = seed * 1000 + attempt;
    const level = buildCandidate(id, preset, candidateSeed);
    if (smallestItemPx(level) < minVisible.px) continue;
    // A quick yes or no first: most rejected candidates are unsolvable.
    if (solveLevel(level, rules, { quick: true }).status !== 'solvable') continue;
    const metrics = computeMetrics(level, rules, { preset: presetName, seed: candidateSeed });
    const { solvable, minBasketPeak } = metrics.solver;
    const loss = metrics.sims.greedyLossRate;
    if (!solvable || (minBasketPeak ?? 0) < preset.minPeak) continue;
    if (loss < preset.greedyLoss[0] || loss > preset.greedyLoss[1]) continue;
    return {
      level: { ...level, metrics },
      json: levelJson(level, metrics),
      metrics,
      attempts: attempt + 1,
    };
  }
  throw new Error(
    `no ${presetName} level passed in ${String(maxAttempts)} attempts from seed ${String(seed)}`,
  );
}
