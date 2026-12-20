import { isMuddy, overlaps } from '@core/index';
import type {
  Colour,
  GameEvent,
  GameState,
  GameStatus,
  Item,
  ItemKind,
  Line,
  PegCount,
  Rect,
} from '@core/index';

// What the screen shows, as plain data (PLAN step 3.7). The core is always
// ahead of the screen: views play core events one by one into this model and
// animate each change, so after the last event the model matches the core
// state again. Pure (no Phaser), so it is unit tested against the core.

/** Where an item is drawn. */
export type ItemPlace =
  | { at: 'pile' }
  | { at: 'line'; slot: number }
  | { at: 'basket'; index: number }
  | { at: 'tub' }
  | { at: 'rack'; index: number }
  | { at: 'hamper'; index: number }
  | { at: 'inHamper' }
  | { at: 'gone' };

/** The parts of an item that never change during a level. */
export interface ItemInfo {
  id: string;
  kind: ItemKind;
  colour: Colour;
  /** Special piece name ("basic" for plain items), for the look. */
  piece: string;
  /** The piece's settings from the level file. */
  params: Readonly<Record<string, string | number | boolean>>;
  pegs: PegCount;
  layer: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LineModel {
  id: string;
  colour: Colour;
  pegs: number;
  /** A bird sits on the last peg (FEATURES 5.2). */
  bird: boolean;
  /** Items still to hang on other lines before this frozen line thaws; 0 when not frozen. */
  frost: number;
  /** A delicates line: hangers instead of pegs (FEATURES 5.2). */
  delicates: boolean;
  /** Item ids on the line, oldest first. */
  items: string[];
}

export interface BoardModel {
  items: Map<string, ItemInfo>;
  places: Map<string, ItemPlace>;
  faceDown: Set<string>;
  /** One entry per line slot on screen; null when the slot is empty. */
  lines: (LineModel | null)[];
  /** Line ids still to come, next first. */
  queue: string[];
  /** Item ids in the basket, oldest first. */
  basket: string[];
  basketSlots: number;
  status: GameStatus;
  /** True while the basket shows its "one slot left" warning. */
  warning: boolean;
  /** The item in the wash tub and the moves it still needs, or null (FEATURES 5.2). */
  tub: { id: string; movesLeft: number } | null;
  /** Items that still have mud on them. */
  muddy: Set<string>;
  /** Sleeping cats on the pile, in board units; null once a cat has woken and left (FEATURES 5.2). */
  cats: (Rect | null)[];
  /** Item ids on the clothes rack, bottom first (FEATURES 5.2). */
  rack: string[];
  /** Moves left until the next wind gust, or null in a level without wind (FEATURES 5.2). */
  wind: number | null;
  /** The mystery hamper: its place in board units, items still inside, and dropped item ids oldest first (FEATURES 5.2). */
  hamper: { spot: Rect; left: number; out: string[] } | null;
}

/** Every line of a level by id, so arriving lines can be drawn before the core state is read. */
export type LineCatalog = ReadonlyMap<
  string,
  { colour: Colour; pegs: number; bird: boolean; frost: number; delicates: boolean }
>;

function info(item: Item): ItemInfo {
  const { id, kind, colour, pegs, layer, x, y, w, h } = item;
  const piece = item.special?.piece ?? 'basic';
  return { id, kind, colour, piece, params: { ...item.special?.params }, pegs, layer, x, y, w, h };
}

function lineModel(line: Line): LineModel {
  return {
    id: line.id,
    colour: line.colour,
    pegs: line.pegs,
    bird: line.bird === true,
    frost: line.frost ?? 0,
    delicates: line.delicates === true,
    items: line.filled.map((i) => i.id),
  };
}

/** Every line in a state (on screen, queued and dried), by id. */
export function lineCatalog(state: GameState): LineCatalog {
  const all = [
    ...state.lines.active.filter((line): line is Line => line !== null),
    ...state.lines.queue,
    ...state.lines.dried,
  ];
  return new Map(
    all.map((line) => [
      line.id,
      {
        colour: line.colour,
        pegs: line.pegs,
        bird: line.bird === true,
        frost: line.frost ?? 0,
        delicates: line.delicates === true,
      },
    ]),
  );
}

/** True when the basket has exactly one free slot (FEATURES 4.5). */
function warningFor(used: number, slots: number): boolean {
  return slots - used === 1;
}

/** The model that matches a core state exactly. */
export function modelFromState(state: GameState): BoardModel {
  const items = new Map<string, ItemInfo>();
  const places = new Map<string, ItemPlace>();
  const faceDown = new Set<string>();
  for (const item of state.pile) {
    items.set(item.id, info(item));
    places.set(item.id, { at: 'pile' });
    if (item.faceDown) faceDown.add(item.id);
  }
  state.lines.active.forEach((line, slot) => {
    for (const item of line?.filled ?? []) {
      items.set(item.id, info(item));
      places.set(item.id, { at: 'line', slot });
    }
  });
  state.basket.items.forEach((item, index) => {
    items.set(item.id, info(item));
    places.set(item.id, { at: 'basket', index });
  });
  for (const line of state.lines.dried) {
    for (const item of line.filled) {
      items.set(item.id, info(item));
      places.set(item.id, { at: 'gone' });
    }
  }
  const washTub = state.pieces.washTub;
  if (washTub !== null) {
    items.set(washTub.item.id, info(washTub.item));
    places.set(washTub.item.id, { at: 'tub' });
  }
  state.pieces.rack.forEach((item, index) => {
    items.set(item.id, info(item));
    places.set(item.id, { at: 'rack', index });
  });
  const hamper = state.pieces.hamper;
  hamper?.out.forEach((item, index) => {
    items.set(item.id, info(item));
    places.set(item.id, { at: 'hamper', index });
  });
  for (const item of hamper?.left ?? []) {
    items.set(item.id, info(item));
    places.set(item.id, { at: 'inHamper' });
  }
  const muddy = new Set<string>();
  const all = [...state.pile, ...state.basket.items, ...(washTub === null ? [] : [washTub.item])];
  for (const item of all) if (isMuddy(item)) muddy.add(item.id);
  return {
    items,
    places,
    faceDown,
    lines: state.lines.active.map((line) => (line === null ? null : lineModel(line))),
    queue: state.lines.queue.map((line) => line.id),
    basket: state.basket.items.map((item) => item.id),
    basketSlots: state.basket.slots,
    status: state.status,
    warning: warningFor(state.basket.items.length, state.basket.slots),
    tub: washTub === null ? null : { id: washTub.item.id, movesLeft: washTub.movesLeft },
    muddy,
    cats: state.pieces.cats.map((cat) => ({ ...cat })),
    rack: state.pieces.rack.map((item) => item.id),
    wind: state.pieces.wind?.movesLeft ?? null,
    hamper:
      hamper === null
        ? null
        : { spot: { ...hamper.spot }, left: hamper.left.length, out: hamper.out.map((i) => i.id) },
  };
}

/** Takes an item out of the wash tub, off the rack or off the hamper in the model if it was there. */
function leaveTub(model: BoardModel, itemId: string): void {
  if (model.tub?.id === itemId) model.tub = null;
  if (model.hamper !== null) model.hamper.out = model.hamper.out.filter((id) => id !== itemId);
  if (!model.rack.includes(itemId)) return;
  model.rack = model.rack.filter((id) => id !== itemId);
  model.rack.forEach((id, index) => model.places.set(id, { at: 'rack', index }));
}

/** A wind gust: the lines in two slots trade places, and their clothes go with them. */
export function swapSlots(model: BoardModel, a: number, b: number): void {
  const line = model.lines[a] ?? null;
  model.lines[a] = model.lines[b] ?? null;
  model.lines[b] = line;
  for (const [id, place] of model.places) {
    if (place.at !== 'line' || (place.slot !== a && place.slot !== b)) continue;
    model.places.set(id, { at: 'line', slot: place.slot === a ? b : a });
  }
}

/** Places on the clothes rack: every item that started on it, wherever it is now. */
export function rackCells(model: BoardModel): number {
  return [...model.items.values()].filter((item) => item.piece === 'rack').length;
}

function reindexBasket(model: BoardModel): void {
  model.basket.forEach((id, index) => model.places.set(id, { at: 'basket', index }));
  model.warning = warningFor(model.basket.length, model.basketSlots);
}

function hang(model: BoardModel, itemId: string, slot: number): void {
  model.lines[slot]?.items.push(itemId);
  model.places.set(itemId, { at: 'line', slot });
}

/**
 * Plays one core event into the model. Undo and continue change many things at
 * once, so for those the caller replaces the model with `modelFromState`.
 */
export function applyEvent(model: BoardModel, event: GameEvent, catalog: LineCatalog): void {
  switch (event.type) {
    case 'itemMoved':
      leaveTub(model, event.itemId);
      hang(model, event.itemId, event.slot);
      break;
    case 'itemToBasket':
      leaveTub(model, event.itemId);
      model.basket.splice(event.basketSlot, 0, event.itemId);
      reindexBasket(model);
      break;
    case 'basketAutoMove':
      model.basket = model.basket.filter((id) => id !== event.itemId);
      reindexBasket(model);
      hang(model, event.itemId, event.slot);
      break;
    case 'lineDried':
      for (const id of model.lines[event.slot]?.items ?? []) model.places.set(id, { at: 'gone' });
      model.lines[event.slot] = null;
      break;
    case 'lineArrived': {
      const line = catalog.get(event.lineId);
      model.queue = model.queue.filter((id) => id !== event.lineId);
      if (line !== undefined) {
        model.lines[event.slot] = {
          id: event.lineId,
          colour: line.colour,
          pegs: line.pegs,
          bird: line.bird,
          frost: line.frost,
          delicates: line.delicates,
          items: [],
        };
      }
      break;
    }
    case 'itemRevealed':
      model.faceDown.delete(event.itemId);
      break;
    case 'levelWon':
      model.status = 'won';
      break;
    case 'levelLost':
      model.status = 'lost';
      break;
    case 'itemToTub':
      model.tub = { id: event.itemId, movesLeft: event.movesLeft };
      model.places.set(event.itemId, { at: 'tub' });
      break;
    case 'basketToTub':
      model.basket = model.basket.filter((id) => id !== event.itemId);
      reindexBasket(model);
      model.tub = { id: event.itemId, movesLeft: event.movesLeft };
      model.places.set(event.itemId, { at: 'tub' });
      break;
    case 'itemWashing':
      if (model.tub?.id === event.itemId) model.tub.movesLeft = event.movesLeft;
      break;
    case 'itemCleaned':
      model.muddy.delete(event.itemId);
      break;
    case 'birdFlew': {
      const line = model.lines[event.slot];
      if (line !== null && line !== undefined) line.bird = false;
      break;
    }
    case 'catWoke':
      model.cats[event.cat] = null;
      break;
    case 'frostEased':
    case 'lineThawed': {
      const line = model.lines[event.slot];
      if (line !== null && line !== undefined) {
        line.frost = event.type === 'frostEased' ? event.left : 0;
      }
      break;
    }
    case 'windTick':
      model.wind = event.movesLeft;
      break;
    case 'windGust':
      swapSlots(model, event.a, event.b);
      model.wind = event.movesLeft;
      break;
    case 'hamperDropped':
      if (model.hamper !== null) {
        model.places.set(event.itemId, { at: 'hamper', index: model.hamper.out.length });
        model.hamper.out.push(event.itemId);
        model.hamper.left = event.left;
      }
      break;
    case 'itemBlocked':
    case 'basketWarning':
    case 'moveUndone':
    case 'continued':
      break;
  }
}

/** Index of the first peg an item uses on its line, or -1 if it is not on a line. */
export function pegOf(model: BoardModel, itemId: string): number {
  const place = model.places.get(itemId);
  if (place?.at !== 'line') return -1;
  const line = model.lines[place.slot];
  if (line === null || line === undefined) return -1;
  let peg = 0;
  for (const id of line.items) {
    if (id === itemId) return peg;
    peg += model.items.get(id)?.pegs ?? 1;
  }
  return -1;
}

/** True when a sleeping cat lies on a pile item (it can't be tapped and is drawn darker). */
export function underCat(model: BoardModel, item: Rect): boolean {
  return model.cats.some((cat) => cat !== null && overlaps(cat, item));
}

/** Item ids still on the pile, as core items (for cover checks). */
export function pileItems(model: BoardModel): Item[] {
  const out: Item[] = [];
  for (const [id, place] of model.places) {
    const item = model.items.get(id);
    if (place.at !== 'pile' || item === undefined) continue;
    const { piece, params, ...rest } = item;
    out.push({
      ...rest,
      faceDown: model.faceDown.has(id),
      special: piece === 'basic' ? null : { piece, params: { ...params } },
    });
  }
  return out;
}

/** Differences between two models, as readable lines; empty when they show the same thing. */
export function diffModels(a: BoardModel, b: BoardModel): string[] {
  const out: string[] = [];
  const ids = new Set([...a.places.keys(), ...b.places.keys()]);
  for (const id of ids) {
    const pa = JSON.stringify(a.places.get(id));
    const pb = JSON.stringify(b.places.get(id));
    if (pa !== pb) out.push(`${id}: ${pa} vs ${pb}`);
    if (a.faceDown.has(id) !== b.faceDown.has(id)) out.push(`${id}: face-down differs`);
    if (a.muddy.has(id) !== b.muddy.has(id)) out.push(`${id}: mud differs`);
  }
  const fields = [
    'lines',
    'queue',
    'basket',
    'basketSlots',
    'status',
    'warning',
    'tub',
    'rack',
    'wind',
    'hamper',
  ] as const;
  for (const field of fields) {
    if (JSON.stringify(a[field]) !== JSON.stringify(b[field])) out.push(`${field} differs`);
  }
  const sleeping = (model: BoardModel): string => JSON.stringify(model.cats.filter(Boolean));
  if (sleeping(a) !== sleeping(b)) out.push('cats differ');
  return out;
}
