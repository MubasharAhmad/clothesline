// Phase 7 pieces for the level generator (FEATURES 5.2): each preset field adds one piece to a
// candidate level before it is loaded. A field that a preset leaves out draws nothing from the
// random generator, so presets without Phase 7 pieces make exactly the levels they made before.
import {
  type Colour,
  hangerKinds,
  isCovered,
  type ItemKind,
  type Item,
  hamperSize,
  overlaps,
  rackSize,
  type Random,
  type Rect,
} from '@core/index';

type Range = [number, number];

/** The Phase 7 preset fields (all optional). */
export interface Phase7Preset {
  /** Sleeping cats, each lying on a pile item of the lowest layer (FEATURES 5.2). */
  cats?: Range | undefined;
  /** Knotted pairs of plain 1-peg items of different colours on the same layer (FEATURES 5.2). */
  knots?: Range | undefined;
  /** Items moved from the top of the pile onto the clothes rack (2 to 6) (FEATURES 5.2). */
  rack?: Range | undefined;
  /** Wind gusts swap two lines every few moves (FEATURES 5.2). */
  wind?: boolean | undefined;
  /** Share of lines that start frozen (FEATURES 5.2). */
  frozenShare?: number | undefined;
  /** Share of lines that are delicates lines; items of their colour become dresses and shirts (FEATURES 5.2). */
  delicatesShare?: number | undefined;
  /** Items moved from the top of the pile into the mystery hamper (FEATURES 5.2). */
  hamper?: Range | undefined;
}

/** A candidate level as plain data, before loadLevel checks it. */
export interface RawCandidate {
  colours: Colour[];
  lines: { colour: Colour; pegs: number; [key: string]: unknown }[];
  items: (Rect & { id: string; layer: number; [key: string]: unknown })[];
  [key: string]: unknown;
}

/** Cats on random bottom-layer items, keeping at least one item free to tap at the start. */
function addCats(rng: Random, raw: RawCandidate, count: Range): void {
  const pile = raw.items as unknown as Item[]; // the cover check reads only ids, layers and rectangles
  const bottom = raw.items.filter((item) => item.layer === 0);
  const cats: Rect[] = rng
    .shuffle(bottom)
    .slice(0, rng.int(count[0], count[1]))
    .map(({ x, y, w, h }) => ({ x, y, w, h }));
  const free = (): boolean =>
    pile.some((item) => !isCovered(item, pile) && !cats.some((cat) => overlaps(cat, item)));
  while (cats.length > 0 && !free()) cats.pop();
  if (cats.length > 0) raw.cats = cats;
}

/** Ties plain 1-peg items in pairs; items on one layer never lie over each other. */
function addKnots(rng: Random, raw: RawCandidate, count: Range): void {
  const free = rng.shuffle(
    raw.items.filter((item) => item.special === undefined && item.pegs === undefined),
  );
  const pairs = rng.int(count[0], count[1]);
  for (let k = 0; k < pairs; k++) {
    const a = free.shift();
    const at = free.findIndex((b) => b.layer === a?.layer && b.colour !== a.colour);
    const b = at === -1 ? undefined : free.splice(at, 1)[0];
    if (a === undefined || b === undefined) return;
    for (const [item, partner] of [
      [a, b],
      [b, a],
    ] as const) {
      delete item.faceDown;
      item.special = { piece: 'knotted', params: { partner: partner.id } };
    }
  }
}

/**
 * Moves plain items from the top of the pile onto the rack, the topmost at the bottom of the
 * rack (taken first): the colours the burial order wants late wait on the rack instead.
 */
function addRack(rng: Random, raw: RawCandidate, count: Range): void {
  const plain = raw.items
    .filter((item) => item.special === undefined)
    .sort((a, b) => b.layer - a.layer);
  const taken = plain.slice(0, Math.min(rng.int(count[0], count[1]), rackSize.max));
  if (taken.length < rackSize.min) return;
  taken.forEach((item, order) => {
    delete item.faceDown;
    item.special = { piece: 'rack', params: { order } };
  });
}

/** The hamper's side against an item's, so a dropped item is drawn about item size. */
const hamperScale = 1.3;
/** Steps per hamper side when looking for a free spot on the board. */
const spotSteps = 4;

/**
 * Moves plain items from the top of the pile into the mystery hamper, and puts the hamper on a
 * free spot of the board (or a new strip under the pile when there is none). Its drop order
 * comes from a seed drawn here, so the level file fixes it.
 */
function addHamper(rng: Random, raw: RawCandidate, count: Range): void {
  const plain = raw.items
    .filter((item) => item.special === undefined && item.pegs === undefined)
    .sort((a, b) => b.layer - a.layer);
  const taken = plain.slice(0, Math.min(rng.int(count[0], count[1]), hamperSize.max));
  if (taken.length < hamperSize.min) return;
  for (const item of taken) {
    delete item.faceDown;
    item.special = { piece: 'hamper' };
  }
  const board = raw.board as { width: number; height: number };
  const side = Math.round(Math.max(...taken.map((item) => Math.max(item.w, item.h))) * hamperScale);
  const pile = raw.items.filter((item) => !taken.includes(item));
  const step = side / spotSteps;
  let spot: Rect | undefined;
  for (let y = board.height - side; y >= 0 && spot === undefined; y -= step) {
    for (let x = (board.width - side) / 2, k = 0; k <= board.width / step; k++) {
      // Try the middle first, then alternately further left and right.
      const at = x + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * step;
      if (at < 0 || at + side > board.width) continue;
      const r = { x: Math.round(at), y: Math.round(y), w: side, h: side };
      if (!pile.some((item) => overlaps(item, r))) {
        spot = r;
        break;
      }
    }
  }
  if (spot === undefined) {
    spot = { x: Math.round((board.width - side) / 2), y: board.height, w: side, h: side };
    raw.board = { ...board, height: board.height + side };
  }
  raw.hamper = { ...spot, seed: rng.int(0, 999_999) };
}

/**
 * Makes some lines delicates lines, and turns enough plain 1-peg items of each such line's
 * colour into dresses and shirts to fill it; a line whose colour lacks them stays plain.
 */
function addDelicates(rng: Random, raw: RawCandidate, share: number): void {
  for (const line of raw.lines) {
    if (rng.next() >= share) continue;
    const plain = raw.items.filter(
      (item) =>
        item.colour === line.colour &&
        item.pegs === undefined &&
        item.special === undefined &&
        !hangerKinds.includes(item.kind as ItemKind),
    );
    if (plain.length < line.pegs) continue;
    for (const item of rng.shuffle(plain).slice(0, line.pegs)) item.kind = rng.pick(hangerKinds);
    line.delicates = true;
  }
}

/** Adds every Phase 7 piece the preset asks for. Changes the candidate. */
export function addPhase7Pieces(rng: Random, raw: RawCandidate, preset: Phase7Preset): void {
  if (preset.rack !== undefined) addRack(rng, raw, preset.rack);
  if (preset.wind === true) raw.wind = true;
  if (preset.delicatesShare !== undefined) addDelicates(rng, raw, preset.delicatesShare);
  const frozenShare = preset.frozenShare;
  if (frozenShare !== undefined) {
    for (const line of raw.lines) if (rng.next() < frozenShare) line.frozen = true;
  }
  if (preset.knots !== undefined) addKnots(rng, raw, preset.knots);
  if (preset.cats !== undefined) addCats(rng, raw, preset.cats);
  if (preset.hamper !== undefined) addHamper(rng, raw, preset.hamper);
}
