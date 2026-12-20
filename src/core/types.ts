// Plain data types for the game rules. Everything here is JSON-safe so a game
// can be saved, sent or replayed at any moment (FEATURES 25.2).

/** Clothing colours at launch (FEATURES 5.1). A level uses a few of them. */
export const colours = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
  'white',
  'black',
] as const;

/** One clothing colour. */
export type Colour = (typeof colours)[number];

/** Basic clothing kinds (FEATURES 5.1). Cosmetic only: every kind follows the same rules. */
export const itemKinds = [
  'tshirt',
  'shirt',
  'trousers',
  'shorts',
  'skirt',
  'dress',
  'sock',
  'scarf',
  'cap',
  'hoodie',
  'towel',
  'pillowcase',
  'onesie',
  'apron',
  'jumper',
] as const;

/** What a clothing item looks like. */
export type ItemKind = (typeof itemKinds)[number];

/** Pegs an item takes on a line: 1 for most items, 2 for sock pairs and big towels (FEATURES 5.2). */
export type PegCount = 1 | 2;

/** Level difficulty tag (FEATURES 7.1). */
export const difficulties = ['normal', 'hard', 'superHard'] as const;

/** Level difficulty tag. */
export type Difficulty = (typeof difficulties)[number];

/** A rectangle in board units. x and y are the top-left corner; y grows downwards. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Size of the pile area in board units. The layout engine scales it to the screen. */
export interface BoardSize {
  width: number;
  height: number;
}

/** Settings for a special piece (Phase 6 onward). Basic items have none. */
export interface SpecialData {
  /** Piece name, for example "laundryBag". */
  piece: string;
  /** Piece settings, read only by that piece's rules. */
  params: Record<string, string | number | boolean>;
}

/** One clothing item. It keeps its pile position after it leaves the pile so views can animate from it. */
export interface Item extends Rect {
  /** Unique within its level. */
  id: string;
  kind: ItemKind;
  /** Real colour, even while face-down. Views hide it until `faceDown` is false. */
  colour: Colour;
  /** Higher layers lie on top of lower ones. */
  layer: number;
  /** Crumpled item whose colour is hidden until it is uncovered (FEATURES 4.3). */
  faceDown: boolean;
  pegs: PegCount;
  special: SpecialData | null;
}

/** A washing line. */
export interface Line {
  /** Unique within its level, for example "line-0". */
  id: string;
  colour: Colour;
  /** Peg count; the line dries when the hung items use all of them. */
  pegs: number;
  /** Items hung on this line, oldest first. */
  filled: Item[];
  /** A bird sits on its last peg until a neighbouring line dries (FEATURES 5.2). */
  bird?: boolean | undefined;
  /** A frozen line: items still to hang on other lines before it thaws (FEATURES 5.2). */
  frost?: number | undefined;
  /** A delicates line with hangers: it takes only dresses and shirts (FEATURES 5.2). */
  delicates?: boolean | undefined;
}

/** A line as a level file describes it, before the game gives it an id. */
export interface LineSpec {
  colour: Colour;
  pegs: number;
  /** A bird starts on this line (FEATURES 5.2). */
  bird?: boolean | undefined;
  /** The line starts frozen (FEATURES 5.2). */
  frozen?: boolean | undefined;
  /** A delicates line with hangers (FEATURES 5.2). */
  delicates?: boolean | undefined;
}

/**
 * How face-down colours are chosen (FEATURES 7.2). fixed: as written in the level file.
 * shuffled: at the start, the colours of the face-down items are shuffled among them with the
 * game seed (only between items with the same pegs, so lines still balance); the solver must
 * then prove every possible assignment solvable.
 */
export const faceDownModes = ['fixed', 'shuffled'] as const;

/** One of the face-down modes. */
export type FaceDownMode = (typeof faceDownModes)[number];

/** The metrics block of a level file; see LevelMetrics in metrics.ts for the fields. */
export interface LevelMetricsData {
  version: number;
  solver: {
    solvable: boolean;
    minBasketPeak: number | null;
    winningPaths: number;
    winningPathsCapped: boolean;
  };
  sims: { runs: number; seed: number; randomLossRate: number; greedyLossRate: number };
  faceDown?: { assignments: number; unsolvable: number };
  generator?: { preset: string; seed: number; tags?: string[] };
}

/** A checked level, as returned by `loadLevel` (FEATURES 7.1). */
export interface LevelData {
  /** Level file format version. */
  version: number;
  id: string;
  difficulty: Difficulty;
  /** Colours this level uses. */
  colours: Colour[];
  board: BoardSize;
  /** How many lines are on screen at once (2 to 4). */
  activeLines: number;
  basketSlots: number;
  /** All lines in queue order. The first `activeLines` start on screen. */
  lines: LineSpec[];
  /** The pile at the start. */
  items: Item[];
  /** "fixed" unless the file says otherwise. */
  faceDownColours: FaceDownMode;
  /** Solver, bot and generator numbers written by the level tools (metrics.ts). */
  metrics?: LevelMetricsData;
  /** The special piece this level introduces with a short animation the first time (FEATURES 5.2). */
  intro?: string;
  /** Sleeping cats lying on the pile, in board units (FEATURES 5.2). */
  cats?: Rect[];
  /** Wind gusts swap two lines on screen every few moves (FEATURES 5.2). */
  wind?: boolean;
  /** The mystery hamper's place on the pile, in board units, and the seed of its drop order (FEATURES 5.2). */
  hamper?: Rect & { seed: number };
  theme?: string;
  background?: string;
  soundtrack?: string;
}

/** Lines on screen, waiting in the queue, and already dried. */
export interface LineState {
  /** One entry per line slot on screen. null when the slot emptied and the queue had no line left. */
  active: (Line | null)[];
  /** Lines still to come, next first. */
  queue: Line[];
  /** Dried lines, oldest first. */
  dried: Line[];
}

/** The basket under the lines (FEATURES 4.5). */
export interface BasketState {
  slots: number;
  /** Items waiting in the basket, oldest first. */
  items: Item[];
}

/** Numbers tracked while a level is played (FEATURES 6.3, 24.1). */
export interface GameStats {
  /** Taps that moved an item, minus undone moves. */
  moves: number;
  /** Most items the basket held at once, kept even if the move is undone. */
  basketPeak: number;
  continuesUsed: number;
  undosUsed: number;
  /** Play time reported by the game layer; the core has no clock. */
  elapsedMs: number;
}

/** Rule numbers from balance config (FEATURES 6.2, 6.3), kept in the state so saves and replays use the same ones. */
export interface GameRules {
  /** Basket slots a continue adds. */
  continueExtraSlots: number;
  /** Most items the basket may ever hold for 3 stars. */
  threeStarBasketMax: number;
  /** Other moves a muddy item waits in the wash tub before it is clean (FEATURES 5.2). */
  washMoves: number;
  /** Lines that must dry before a sleeping cat wakes and leaves the pile (FEATURES 5.2). */
  catLines: number;
  /** Moves between two wind gusts, each swapping two lines on screen (FEATURES 5.2). */
  windMoves: number;
  /** Items hung on other lines before a frozen line thaws (FEATURES 5.2). */
  frostItems: number;
}

/** Stars for a won level (FEATURES 6.3). */
export type Stars = 1 | 2 | 3;

/** Whether the level is still being played. */
export type GameStatus = 'playing' | 'won' | 'lost';

/** Why a level was lost: the basket filled up, or no item can be tapped and the level is not won. */
export type LossReason = 'basketFull' | 'stuck';

/** The wash tub beside the basket (FEATURES 5.2): one muddy item washing, or empty. */
export interface WashTubState {
  item: Item;
  /** Other moves left until the item is clean; 0 means clean and ready to tap. */
  movesLeft: number;
}

/** State that special pieces keep outside the pile, lines and basket. */
export interface PieceStates {
  washTub: WashTubState | null;
  /** Sleeping cats on the pile, in board units; empty once they have woken and left (FEATURES 5.2). */
  cats: Rect[];
  /** Items on the clothes rack, bottom first; only the bottom one can be taken (FEATURES 5.2). */
  rack: Item[];
  /** The wind: moves left until the next gust, and gusts so far (FEATURES 5.2); null without wind. */
  wind: { movesLeft: number; gusts: number } | null;
  /** The mystery hamper (FEATURES 5.2), or null: items still inside in drop order, items dropped on top (oldest first), and its place in board units. */
  hamper: { left: Item[]; out: Item[]; spot: Rect } | null;
}

/** Everything needed to show, continue or save a level in play. */
export interface GameState {
  levelId: string;
  /** Seed the level started with. */
  seed: number;
  /** Current state of the seeded random generator (see random.ts). */
  rngState: number;
  board: BoardSize;
  rules: GameRules;
  /** Items still on the pile. */
  pile: Item[];
  lines: LineState;
  basket: BasketState;
  /** Special piece state (Phase 6 onward). */
  pieces: PieceStates;
  stats: GameStats;
  status: GameStatus;
  /** Set only while status is "lost". */
  lossReason: LossReason | null;
}
