import { hiddenInBag, isCovered, type BoardSize, type Item } from '@core/index';
import {
  boardRectToCss,
  centred,
  fitBoard,
  inset,
  layoutLineArea,
  padHitArea,
  rect,
  type BoardFit,
  type LayoutSettings,
  type LayoutSpec,
  type Rect,
} from '@layout/index';
import { type BoardModel, pegOf, pileItems } from './boardModel';

// Where everything goes on screen for a layout (PLAN steps 3.3 to 3.6), in CSS
// px. Pure, so the views and the tests use the same maths.

/** Share of a peg gap a hung item may be wide, and of a line row it may be tall. */
const hungWidthShare = 0.9;
const hungHeightShare = 0.6;
/** Share of a basket slot's cell the slot frame uses, and of the frame an item uses. */
const slotShare = 0.9;
const slotItemInset = 0.12;

/** One line slot on screen, for the line that is in it now. */
export interface LineSlotGeometry {
  row: Rect;
  ropeY: number;
  startX: number;
  endX: number;
  /** Centre x of each peg, left to right. */
  pegs: number[];
  pegSpacing: number;
  /** Height (and one-peg width) of a hung item. */
  itemSize: number;
}

/** How a bag's top item sits on the bag: its size and drop, as shares of the bag (art config). */
export interface BagLook {
  bagTopScale: number;
  bagTopDrop: number;
  /** Share of the mystery hamper's smaller side a dropped item fills (art config). */
  hamperItem?: number;
}

/** Where the item peeking out of a bag is drawn, inside the bag's rectangle. */
export function bagTopRect(bag: Rect, look: BagLook): Rect {
  const w = bag.w * look.bagTopScale;
  const h = bag.h * look.bagTopScale;
  return rect(
    bag.x + (bag.w - w) / 2,
    bag.y + bag.h * look.bagTopDrop,
    w,
    Math.min(h, bag.h * (1 - look.bagTopDrop)),
  );
}

export interface BoardGeometry {
  fit: BoardFit;
  lines: Rect;
  basket: Rect;
  /** The next-lines preview box. */
  preview: Rect;
  basketSlots: Rect[];
  /** The wash tub's frame beside the basket slots, when the level has a muddy item (FEATURES 5.2). */
  tubSlot: Rect | undefined;
  slotCount: number;
  settings: LayoutSettings;
  leftHanded: boolean;
  bag: BagLook;
  /** The clothes rack's region, and how many places it has (PLAN 7.3); undefined without a rack. */
  rack: Rect | undefined;
  rackCells: number;
  /** The wind meter, under the next-lines preview in a windy level (PLAN 7.4). */
  windBox: Rect | undefined;
}

const empty = rect(0, 0, 0, 0);

/**
 * Basket slot frames, side by side and centred in the basket region. A frame
 * leaves a small gap to its neighbours, but never shrinks below `minSide`
 * because of that gap.
 */
export function basketSlotRects(area: Rect, slots: number, minSide: number): Rect[] {
  if (slots <= 0) return [];
  const cellW = area.w / slots;
  const room = Math.min(cellW, area.h);
  const side = Math.max(room * slotShare, Math.min(room, minSide));
  const out: Rect[] = [];
  for (let i = 0; i < slots; i += 1) {
    out.push(centred(rect(area.x + i * cellW, area.y, cellW, area.h), side, side));
  }
  return out;
}

/** Positions for the pile, lines and basket in a gameplay layout. */
export function boardGeometry(
  board: BoardSize,
  slotCount: number,
  basketSlots: number,
  spec: LayoutSpec,
  settings: LayoutSettings,
  bag: BagLook = { bagTopScale: 1, bagTopDrop: 0 },
  tub = false,
  rackCells = 0,
  wind = false,
): BoardGeometry {
  const pile = spec.regions.pile ?? empty;
  const lines = spec.regions.lines ?? empty;
  const basket = spec.regions.basket ?? empty;
  const strip = layoutLineArea(lines, slotCount, 1, settings, spec.leftHanded).preview;
  // In a windy level the wind meter takes the bottom of the preview strip.
  const meterH = wind ? strip.h * windMeterShare : 0;
  const preview = rect(strip.x, strip.y, strip.w, strip.h - meterH);
  // The tub takes one cell at the end of the basket strip (the left end when left-handed).
  const cellW = tub ? basket.w / (basketSlots + 1) : 0;
  const tubCell = spec.leftHanded
    ? rect(basket.x, basket.y, cellW, basket.h)
    : rect(basket.x + basket.w - cellW, basket.y, cellW, basket.h);
  const slotArea = tub
    ? rect(spec.leftHanded ? basket.x + cellW : basket.x, basket.y, basket.w - cellW, basket.h)
    : basket;
  const slots = basketSlotRects(slotArea, basketSlots, settings.minItemHitSize);
  const side = slots[0]?.w ?? Math.min(cellW, basket.h);
  return {
    fit: fitBoard(board, inset(pile, spec.margin)),
    lines,
    basket,
    preview,
    basketSlots: slots,
    tubSlot: tub ? centred(tubCell, side, side) : undefined,
    slotCount,
    settings,
    leftHanded: spec.leftHanded,
    bag,
    rack: rackCells > 0 ? spec.regions.rack : undefined,
    rackCells,
    windBox: wind ? rect(strip.x, strip.y + strip.h - meterH, strip.w, meterH) : undefined,
  };
}

/** Share of the next-lines strip the wind meter takes in a windy level. */
const windMeterShare = 0.36;

/** Where a dropped item sits on the mystery hamper: centred on it, a share of its smaller side. */
export function hamperItemRect(hamper: Rect, share: number): Rect {
  const side = Math.min(hamper.w, hamper.h) * share;
  return centred(hamper, side, side);
}

/** Share of a rack place an item fills. */
const rackItemShare = 0.86;

/**
 * The place for the item `index` from the end of the clothes rack that is taken first: up from
 * the bottom of a column, or along from the left of a row (the rack lies as a row under the pile
 * in landscape-compact).
 */
export function rackItemRect(rack: Rect, cells: number, index: number): Rect {
  const count = Math.max(1, cells);
  if (rack.w > rack.h) {
    const cellW = rack.w / count;
    const side = Math.min(cellW, rack.h) * rackItemShare;
    return centred(rect(rack.x + index * cellW, rack.y, cellW, rack.h), side, side);
  }
  const cellH = rack.h / count;
  const side = Math.min(rack.w, cellH) * rackItemShare;
  const cell = rect(rack.x, rack.y + rack.h - (index + 1) * cellH, rack.w, cellH);
  return centred(cell, side, side);
}

/** The rope, pegs and item size of one line slot for a line with `pegs` pegs. */
export function lineSlot(geom: BoardGeometry, slot: number, pegs: number): LineSlotGeometry {
  const area = layoutLineArea(geom.lines, geom.slotCount, pegs, geom.settings, geom.leftHanded);
  const line = area.lines[slot];
  if (line === undefined) {
    return { row: empty, ropeY: 0, startX: 0, endX: 0, pegs: [], pegSpacing: 0, itemSize: 0 };
  }
  const itemSize = Math.min(area.pegSpacing * hungWidthShare, line.row.h * hungHeightShare);
  return {
    row: line.row,
    ropeY: line.y,
    startX: line.startX,
    endX: line.endX,
    pegs: line.pegs,
    pegSpacing: area.pegSpacing,
    itemSize,
  };
}

/** Where an item hangs: below the rope, centred on its peg (or between its two pegs). */
export function hungRect(line: LineSlotGeometry, firstPeg: number, pegs: number): Rect {
  const first = line.pegs[firstPeg] ?? line.startX;
  const last = line.pegs[firstPeg + pegs - 1] ?? first;
  const w = line.itemSize + (pegs - 1) * line.pegSpacing;
  return rect((first + last) / 2 - w / 2, line.ropeY, w, line.itemSize);
}

/** An item's rectangle inside a basket slot frame. */
export function basketItemRect(slot: Rect): Rect {
  return inset(slot, slot.w * slotItemInset);
}

/** Where an item is drawn now, or undefined when it has left the screen. */
export function itemRect(model: BoardModel, id: string, geom: BoardGeometry): Rect | undefined {
  const place = model.places.get(id);
  const item = model.items.get(id);
  if (place === undefined || item === undefined) return undefined;
  switch (place.at) {
    case 'pile': {
      const r = boardRectToCss(geom.fit, item);
      if (item.piece !== 'laundryBag') return r;
      // Items inside a bag are hidden until taken; the top one peeks out (D26).
      const pile = pileItems(model);
      const me = pile.find((entry) => entry.id === id);
      if (me !== undefined && hiddenInBag(me, pile)) return undefined;
      return bagTopRect(r, geom.bag);
    }
    case 'line': {
      const line = model.lines[place.slot];
      if (line === null || line === undefined) return undefined;
      return hungRect(lineSlot(geom, place.slot, line.pegs), pegOf(model, id), item.pegs);
    }
    case 'basket': {
      const slot = geom.basketSlots[place.index];
      return slot === undefined ? undefined : basketItemRect(slot);
    }
    case 'tub':
      return geom.tubSlot === undefined ? undefined : basketItemRect(geom.tubSlot);
    case 'rack':
      return geom.rack === undefined
        ? undefined
        : rackItemRect(geom.rack, geom.rackCells, place.index);
    case 'hamper':
      return model.hamper === null
        ? undefined
        : hamperItemRect(boardRectToCss(geom.fit, model.hamper.spot), geom.bag.hamperItem ?? 1);
    case 'inHamper':
      return undefined;
    case 'gone':
      return undefined;
  }
}

function within(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

function distanceSq(r: Rect, x: number, y: number): number {
  return (r.x + r.w / 2 - x) ** 2 + (r.y + r.h / 2 - y) ** 2;
}

/**
 * The pile item a tap at (x, y) means (RESPONSIVE.md 4.2): the topmost item
 * under the finger if it is free; otherwise the nearest free item whose padded
 * hit area holds the point; otherwise the covered or blocked item under the
 * finger (the core answers that with a "blocked" wobble). Free means uncovered,
 * unless `free` says otherwise (a sleeping cat blocks the items it lies on).
 */
export function pickItem(
  pile: readonly Item[],
  fit: BoardFit,
  x: number,
  y: number,
  minHitSize: number,
  free: (item: Item) => boolean = (item) => !isCovered(item, pile),
): string | undefined {
  const byLayer = [...pile].sort((a, b) => b.layer - a.layer);
  const top = byLayer.find((item) => within(boardRectToCss(fit, item), x, y));
  if (top !== undefined && free(top)) return top.id;
  const padded = byLayer
    .filter((item) => free(item))
    .map((item) => ({ item, area: padHitArea(boardRectToCss(fit, item), minHitSize) }))
    .filter((entry) => within(entry.area, x, y))
    .sort((a, b) => distanceSq(a.area, x, y) - distanceSq(b.area, x, y));
  return padded[0]?.item.id ?? top?.id;
}
