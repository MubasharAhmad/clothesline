// A compact copy of the basic rules for search tools (solver, player bots, generator).
// Cover links are worked out once, so a move is a few array updates instead of a deep copy of
// the whole GameState. It must follow the core exactly: tests play thousands of random games
// in both and compare them move by move, and every solution is replayed through the core.

import { isCovered, overlaps } from './board';
import { isMuddy, onHanger, partnerOf, secondColour } from './pieces/index';
import type { Colour, GameState, Item, Line } from './types';

/** The parts of a game that never change while it is played. */
export interface CompactLevel {
  /** Item ids; an item is known by its index from here on. */
  ids: string[];
  /** Colour index per item (into `colours`). */
  colour: number[];
  /** Second colour index per item (a two-tone shirt takes either line), or -1. */
  colour2: number[];
  pegs: number[];
  /** For each item, the items it covers (lower layer, overlapping). */
  covers: number[][];
  colours: Colour[];
  /** Colour index and pegs per line, in queue order (line ids are "line-<index>"). */
  lineColour: number[];
  linePegs: number[];
  /** 1 for a line with a bird on it (as it was when the compact game was built). */
  lineBird: Uint8Array;
  /** Line slots on screen. */
  slots: number;
  /** 1 for an item that had mud on it when the compact game was built (FEATURES 5.2). */
  muddy: Uint8Array;
  /** Other moves an item washes before it is clean. */
  washMoves: number;
  /** 1 for an item a sleeping cat lies on (as it was when the compact game was built). */
  catBlock: Uint8Array;
  /** Lines that must have dried before the cats leave. */
  catLines: number;
  /** True when a piece can leave the pile with nothing to tap (so the end check must look). */
  needsScan: boolean;
  /** Each item's knot partner, or -1 (FEATURES 5.2). */
  partner: Int16Array;
  /** True in a windy level; moves between gusts. */
  wind: boolean;
  windMoves: number;
  /** Frost on each line in queue order (items to hang elsewhere before it thaws), 0 for none. */
  lineFrost: Int16Array;
  /** True when some line is or was frozen. */
  frost: boolean;
  /** 1 for a delicates line (queue order), which takes only items that go on a hanger. */
  lineDelicate: Uint8Array;
  /** 1 for an item that goes on a hanger (a dress or a shirt). */
  hanger: Uint8Array;
  /** Items of the mystery hamper in drop order (dropped ones first); each dried line drops the next. */
  hamper: Int16Array;
}

/** Whether a compact game is still being played (plain numbers so states copy cheaply). */
export const CompactStatus = { Playing: 0, Won: 1, Lost: 2 } as const;

/** One of the CompactStatus values. */
export type CompactStatus = (typeof CompactStatus)[keyof typeof CompactStatus];

/** The parts of a game that change. Copy with `copyCompact` before changing. */
export interface CompactState {
  /** One bit per item that has left the pile. */
  removed: Uint16Array;
  removedCount: number;
  /** How many items still on the pile cover each item; 0 means it can be tapped. */
  coveredBy: Int16Array;
  /** Line index in each slot, or -1 for an empty slot. */
  slotLine: Int16Array;
  /** Pegs used on the line in each slot. */
  slotUsed: Int16Array;
  /** 1 while a bird sits on the line in a slot (it blocks one peg). */
  slotBird: Uint8Array;
  /** Frost left on the line in each slot (0 = not frozen). */
  slotFrost: Int16Array;
  /** Index of the next queued line (equal to the line count when the queue is empty). */
  nextLine: number;
  /** Items in the basket, oldest first. */
  basket: number[];
  basketSlots: number;
  basketPeak: number;
  status: CompactStatus;
  /** One bit per muddy item that has been washed clean. */
  cleaned: Uint16Array;
  /** The item in the wash tub, or -1; and the other moves it still needs (0 = clean). */
  tubItem: number;
  tubLeft: number;
  /** Lines dried so far. */
  dried: number;
  /** Moves left until the next gust, and gusts so far (windy levels). */
  windLeft: number;
  windGusts: number;
  /** Hamper items dropped so far (the first `hamperOut` of `level.hamper`). */
  hamperOut: number;
}

function lineIndex(line: Line): number {
  const index = Number(/^line-(\d+)$/.exec(line.id)?.[1]);
  if (!Number.isInteger(index)) throw new Error(`unexpected line id ${line.id}`);
  return index;
}

/**
 * Builds the compact form of any game state: the start of a level or a game in progress.
 * Every item the level ever had is still in the state (pile, lines or basket), so the
 * level part can be rebuilt from it.
 */
export function toCompact(state: GameState): { level: CompactLevel; state: CompactState } {
  const lines = [
    ...state.lines.dried,
    ...state.lines.active.filter((line): line is Line => line !== null),
    ...state.lines.queue,
  ].sort((a, b) => lineIndex(a) - lineIndex(b));
  const tub = state.pieces.washTub;
  // Items still to be taken: the pile, the clothes rack (its items cover the ones above them) and
  // the mystery hamper (dropped items first, oldest first; each covers the ones dropped before it).
  const hamper = state.pieces.hamper;
  const hamperItems = hamper === null ? [] : [...hamper.out, ...hamper.left];
  const waiting: Item[] = [...state.pile, ...state.pieces.rack, ...hamperItems];
  const pileIds = new Set(state.pile.map((item) => item.id));
  const items: Item[] = [
    ...waiting,
    ...state.basket.items,
    ...lines.flatMap((line) => line.filled),
    ...(tub === null ? [] : [tub.item]),
  ];
  const index = new Map(items.map((item, i) => [item.id, i]));
  const colours: Colour[] = [];
  const colourIndex = (colour: Colour): number => {
    const found = colours.indexOf(colour);
    if (found !== -1) return found;
    colours.push(colour);
    return colours.length - 1;
  };
  const level: CompactLevel = {
    ids: items.map((item) => item.id),
    colour: items.map((item) => colourIndex(item.colour)),
    colour2: items.map((item) => {
      const second = secondColour(item);
      return second === undefined ? -1 : colourIndex(second);
    }),
    pegs: items.map((item) => item.pegs),
    covers: items.map(() => []),
    colours,
    lineColour: [],
    linePegs: [],
    lineBird: new Uint8Array(lines.length),
    slots: state.lines.active.length,
    muddy: Uint8Array.from(items, (item) => (isMuddy(item) ? 1 : 0)),
    washMoves: state.rules.washMoves,
    catBlock: Uint8Array.from(items, (item) =>
      pileIds.has(item.id) && state.pieces.cats.some((cat) => overlaps(cat, item)) ? 1 : 0,
    ),
    catLines: state.rules.catLines,
    needsScan:
      state.pieces.cats.length > 0 ||
      hamper !== null ||
      items.some((item) => partnerOf(item) !== undefined),
    partner: Int16Array.from(items, (item) => index.get(partnerOf(item) ?? '') ?? -1),
    wind: state.pieces.wind !== null,
    windMoves: state.rules.windMoves,
    lineFrost: new Int16Array(lines.length),
    frost: lines.some((line) => line.frost !== undefined),
    lineDelicate: Uint8Array.from(lines, (line) => (line.delicates === true ? 1 : 0)),
    hanger: Uint8Array.from(items, (item) => (onHanger(item) ? 1 : 0)),
    hamper: Int16Array.from(hamperItems, (item) => index.get(item.id) ?? -1),
  };
  lines.forEach((line, i) => {
    if (lineIndex(line) !== i) throw new Error(`line ids are not line-0 to line-${String(i)}`);
    level.lineColour.push(colourIndex(line.colour));
    level.linePegs.push(line.pegs);
    level.lineBird[i] = line.bird === true ? 1 : 0;
    level.lineFrost[i] = line.frost ?? 0;
  });
  // Cover links among items still on the pile; items that left can't cover anything again.
  const coveredBy = new Int16Array(items.length);
  for (const top of state.pile) {
    const t = index.get(top.id) ?? -1;
    for (const under of state.pile) {
      if (under.id !== top.id && isCovered(under, [top])) {
        const u = index.get(under.id) ?? -1;
        level.covers[t]?.push(u);
        coveredBy[u] = (coveredBy[u] ?? 0) + 1;
      }
    }
  }
  // On the rack, each item waits for the one below it.
  state.pieces.rack.forEach((item, i) => {
    const above = state.pieces.rack[i + 1];
    if (above === undefined) return;
    const u = index.get(above.id) ?? -1;
    level.covers[index.get(item.id) ?? -1]?.push(u);
    coveredBy[u] = (coveredBy[u] ?? 0) + 1;
  });
  // In the hamper, a dropped item covers every item dropped before it; one still inside is locked.
  const hamperOut = hamper?.out.length ?? 0;
  level.hamper.forEach((item, i) => {
    level.covers[item] = Array.from(level.hamper.subarray(0, i));
    coveredBy[item] = (coveredBy[item] ?? 0) + (i < hamperOut ? hamperOut - 1 - i : 1);
  });
  const removed = new Uint16Array(Math.ceil(items.length / 16));
  const onPile = new Set(waiting.map((item) => item.id));
  items.forEach((item, i) => {
    if (!onPile.has(item.id)) removed[i >> 4] = (removed[i >> 4] ?? 0) | (1 << (i & 15));
  });
  const slotLine = new Int16Array(level.slots);
  const slotUsed = new Int16Array(level.slots);
  const slotBird = new Uint8Array(level.slots);
  const slotFrost = new Int16Array(level.slots);
  state.lines.active.forEach((line, slot) => {
    slotLine[slot] = line === null ? -1 : lineIndex(line);
    slotBird[slot] = line?.bird === true ? 1 : 0;
    slotFrost[slot] = line?.frost ?? 0;
    slotUsed[slot] = line === null ? 0 : line.filled.reduce((sum, item) => sum + item.pegs, 0);
  });
  const next = state.lines.queue[0];
  const statusOf: Record<GameState['status'], CompactStatus> = {
    playing: CompactStatus.Playing,
    won: CompactStatus.Won,
    lost: CompactStatus.Lost,
  };
  return {
    level,
    state: {
      removed,
      removedCount: items.length - waiting.length,
      coveredBy,
      slotLine,
      slotUsed,
      slotBird,
      slotFrost,
      nextLine: next === undefined ? lines.length : lineIndex(next),
      basket: state.basket.items.map((item) => index.get(item.id) ?? -1),
      basketSlots: state.basket.slots,
      basketPeak: state.stats.basketPeak,
      status: statusOf[state.status],
      cleaned: new Uint16Array(removed.length),
      tubItem: tub === null ? -1 : (index.get(tub.item.id) ?? -1),
      tubLeft: tub === null ? 0 : tub.movesLeft,
      dried: state.lines.dried.length,
      windLeft: state.pieces.wind?.movesLeft ?? 0,
      windGusts: state.pieces.wind?.gusts ?? 0,
      hamperOut,
    },
  };
}

/** A copy that can be changed without touching the original. */
export function copyCompact(s: CompactState): CompactState {
  return {
    removed: s.removed.slice(),
    removedCount: s.removedCount,
    coveredBy: s.coveredBy.slice(),
    slotLine: s.slotLine.slice(),
    slotUsed: s.slotUsed.slice(),
    slotBird: s.slotBird.slice(),
    slotFrost: s.slotFrost.slice(),
    nextLine: s.nextLine,
    basket: s.basket.slice(),
    basketSlots: s.basketSlots,
    basketPeak: s.basketPeak,
    status: s.status,
    cleaned: s.cleaned.slice(),
    tubItem: s.tubItem,
    tubLeft: s.tubLeft,
    dried: s.dried,
    windLeft: s.windLeft,
    windGusts: s.windGusts,
    hamperOut: s.hamperOut,
  };
}

/** True when a line takes the item: its colour (or a two-tone shirt's second), and a hanger on a delicates line. */
function takes(level: CompactLevel, line: number, item: number): boolean {
  const colour = level.lineColour[line];
  if (level.lineDelicate[line] === 1 && level.hanger[item] !== 1) return false;
  return colour === level.colour[item] || colour === level.colour2[item];
}

/** True while an item still has mud on it. */
export function compactMuddy(level: CompactLevel, s: CompactState, item: number): boolean {
  return level.muddy[item] === 1 && ((s.cleaned[item >> 4] ?? 0) & (1 << (item & 15))) === 0;
}

/** True when the item is still on the pile. */
export function onPile(s: CompactState, item: number): boolean {
  return ((s.removed[item >> 4] ?? 0) & (1 << (item & 15))) === 0;
}

/** True while a sleeping cat lies on the item. */
function catBlocked(level: CompactLevel, s: CompactState, item: number): boolean {
  return level.catBlock[item] === 1 && s.dried < level.catLines;
}

/** True when a pile item can be tapped: on the pile, uncovered and not blocked by a piece. */
function pileFree(level: CompactLevel, s: CompactState, item: number): boolean {
  return s.coveredBy[item] === 0 && onPile(s, item) && !catBlocked(level, s, item);
}

/** True when a pile item can be tapped: it is free, and so is its knot partner. */
function canTap(level: CompactLevel, s: CompactState, item: number): boolean {
  const partner = level.partner[item] ?? -1;
  return pileFree(level, s, item) && (partner === -1 || pileFree(level, s, partner));
}

/** Items that can be tapped now, in index order, then a clean item in the wash tub. */
export function compactTappable(level: CompactLevel, s: CompactState): number[] {
  const result: number[] = [];
  if (s.status !== CompactStatus.Playing) return result;
  for (let i = 0; i < level.ids.length; i++) {
    if (canTap(level, s, i)) result.push(i);
  }
  if (s.tubItem !== -1 && s.tubLeft === 0) result.push(s.tubItem);
  return result;
}

/** The slot an item would go to (fewest free pegs, then leftmost: D12), or -1. A muddy item never goes to a line. */
export function compactLineFor(level: CompactLevel, s: CompactState, item: number): number {
  if (compactMuddy(level, s, item)) return -1;
  let best = -1;
  let bestFree = Infinity;
  for (let slot = 0; slot < level.slots; slot++) {
    const line = s.slotLine[slot] ?? -1;
    if (line === -1 || (s.slotFrost[slot] ?? 0) > 0 || !takes(level, line, item)) continue;
    const free = (level.linePegs[line] ?? 0) - (s.slotUsed[slot] ?? 0) - (s.slotBird[slot] ?? 0);
    if (free >= (level.pegs[item] ?? 1) && free < bestFree) {
      best = slot;
      bestFree = free;
    }
  }
  return best;
}

function slotFull(level: CompactLevel, s: CompactState, slot: number): boolean {
  const line = s.slotLine[slot] ?? -1;
  return line !== -1 && (s.slotUsed[slot] ?? 0) >= (level.linePegs[line] ?? 0);
}

/** Moves basket items that fit onto the line in a slot (oldest first), as the core does. */
function autoMove(level: CompactLevel, s: CompactState, slot: number): void {
  const line = s.slotLine[slot] ?? -1;
  if (line === -1 || (s.slotFrost[slot] ?? 0) > 0) return;
  let used = s.slotUsed[slot] ?? 0;
  const capacity = (level.linePegs[line] ?? 0) - (s.slotBird[slot] ?? 0);
  const keep: number[] = [];
  for (const item of s.basket) {
    const pegs = level.pegs[item] ?? 1;
    if (takes(level, line, item) && capacity - used >= pegs && !compactMuddy(level, s, item))
      used += pegs;
    else keep.push(item);
  }
  s.basket = keep;
  s.slotUsed[slot] = used;
}

/**
 * Dries every full line from a slot on, as the core's settleLines does: a full line dries, birds
 * on the neighbouring slots fly off (basket items jump onto those lines), then the next queued
 * line slides in and basket items jump onto it; any slot full again dries in turn.
 */
function settleFrom(level: CompactLevel, s: CompactState, start: number): void {
  const work = [start];
  for (let slot = work.shift(); slot !== undefined; slot = work.shift()) {
    if (!slotFull(level, s, slot)) continue;
    s.dried += 1;
    dropFromHamper(level, s);
    for (const near of [slot - 1, slot + 1]) {
      if (near < 0 || near >= level.slots || (s.slotLine[near] ?? -1) === -1) continue;
      if (s.slotBird[near] !== 1) continue;
      s.slotBird[near] = 0;
      autoMove(level, s, near);
      work.push(near);
    }
    if (s.nextLine >= level.lineColour.length) {
      s.slotLine[slot] = -1;
      s.slotUsed[slot] = 0;
      s.slotBird[slot] = 0;
      s.slotFrost[slot] = 0;
      continue;
    }
    const line = s.nextLine;
    s.nextLine += 1;
    s.slotLine[slot] = line;
    s.slotUsed[slot] = 0;
    s.slotBird[slot] = level.lineBird[line] ?? 0;
    s.slotFrost[slot] = level.lineFrost[line] ?? 0;
    autoMove(level, s, slot);
    work.push(slot);
  }
}

/** A line dried: the hamper drops its next item on top of the ones dropped before. */
function dropFromHamper(level: CompactLevel, s: CompactState): void {
  const item = level.hamper[s.hamperOut];
  if (item === undefined) return;
  s.hamperOut += 1;
  s.coveredBy[item] = (s.coveredBy[item] ?? 0) - 1;
  for (const under of level.covers[item] ?? []) {
    if (onPile(s, under)) s.coveredBy[under] = (s.coveredBy[under] ?? 0) + 1;
  }
}

function settleEnd(level: CompactLevel, s: CompactState): void {
  const pileEmpty = s.removedCount === level.ids.length;
  let linesDone = s.nextLine >= level.lineColour.length;
  for (let slot = 0; linesDone && slot < level.slots; slot++) {
    if ((s.slotLine[slot] ?? -1) !== -1 && (s.slotUsed[slot] ?? 0) > 0) linesDone = false;
  }
  if (pileEmpty && s.basket.length === 0 && s.tubItem === -1 && linesDone)
    s.status = CompactStatus.Won;
  else if (s.basket.length >= s.basketSlots) s.status = CompactStatus.Lost;
  else if (
    level.needsScan ? !anyTappable(level, s) : pileEmpty && !(s.tubItem !== -1 && s.tubLeft === 0)
  )
    s.status = CompactStatus.Lost;
}

/** True when some item can be tapped (the stuck check for levels whose pieces block taps). */
function anyTappable(level: CompactLevel, s: CompactState): boolean {
  if (s.tubItem !== -1 && s.tubLeft === 0) return true;
  for (let i = 0; i < level.ids.length; i++) if (canTap(level, s, i)) return true;
  return false;
}

/** After a move: the item washing counts it, and an empty tub takes the oldest muddy basket item. */
function settleTub(level: CompactLevel, s: CompactState, tubBefore: number): void {
  if (s.tubItem !== -1 && s.tubItem === tubBefore && s.tubLeft > 0) {
    s.tubLeft -= 1;
    if (s.tubLeft === 0) {
      s.cleaned[s.tubItem >> 4] = (s.cleaned[s.tubItem >> 4] ?? 0) | (1 << (s.tubItem & 15));
    }
  }
  if (s.tubItem === -1) {
    const index = s.basket.findIndex((item) => compactMuddy(level, s, item));
    if (index !== -1) {
      s.tubItem = s.basket[index] ?? -1;
      s.basket.splice(index, 1);
      s.tubLeft = level.washMoves;
    }
  }
}

/** Items hung on lines so far: every item that left the pile, minus the basket and the tub. */
function hungCount(s: CompactState): number {
  return s.removedCount - s.basket.length - (s.tubItem === -1 ? 0 : 1);
}

/**
 * Frozen lines that were on screen before the move count the items hung during it; those that
 * reach 0 thaw in slot order, take basket items and dry if full (the core's frost piece).
 */
function thaw(level: CompactLevel, s: CompactState, hung: number, before: Int16Array): void {
  if (hung <= 0) return;
  const thawed: number[] = [];
  for (let slot = 0; slot < level.slots; slot++) {
    const line = s.slotLine[slot] ?? -1;
    if (line === -1 || (s.slotFrost[slot] ?? 0) <= 0 || !before.includes(line)) continue;
    s.slotFrost[slot] = Math.max(0, (s.slotFrost[slot] ?? 0) - hung);
    if (s.slotFrost[slot] === 0) thawed.push(slot);
  }
  for (const slot of thawed) {
    autoMove(level, s, slot);
    settleFrom(level, s, slot);
  }
}

/** A move went by in a windy level: every few moves a gust swaps two slots, pairs in turn. */
function blow(level: CompactLevel, s: CompactState): void {
  s.windLeft -= 1;
  if (s.windLeft > 0) return;
  const a = s.windGusts % Math.max(1, level.slots - 1);
  for (const slots of [s.slotLine, s.slotUsed, s.slotBird, s.slotFrost]) {
    const keep = slots[a] ?? 0;
    slots[a] = slots[a + 1] ?? 0;
    slots[a + 1] = keep;
  }
  s.windGusts += 1;
  s.windLeft = level.windMoves;
}

/** Takes an item off the pile: the items under it lose one cover. */
function takeOff(level: CompactLevel, s: CompactState, item: number): void {
  s.removed[item >> 4] = (s.removed[item >> 4] ?? 0) | (1 << (item & 15));
  s.removedCount += 1;
  for (const under of level.covers[item] ?? []) s.coveredBy[under] = (s.coveredBy[under] ?? 0) - 1;
}

/** Hangs an item on the line in a slot (and settles the lines), or puts it in the basket (slot -1). */
function put(level: CompactLevel, s: CompactState, item: number, slot: number): void {
  if (slot !== -1) {
    s.slotUsed[slot] = (s.slotUsed[slot] ?? 0) + (level.pegs[item] ?? 1);
    settleFrom(level, s, slot);
  } else {
    s.basket.push(item);
    s.basketPeak = Math.max(s.basketPeak, s.basket.length);
  }
}

/**
 * Taps an item: to a line of its colour if one has room, else to the basket (FEATURES 4.4).
 * Changes the state; returns false (and changes nothing) when the tap has no effect.
 */
export function compactTap(level: CompactLevel, s: CompactState, item: number): boolean {
  if (s.status !== CompactStatus.Playing) return false;
  const fromTub = item === s.tubItem && s.tubLeft === 0;
  if (!fromTub && !canTap(level, s, item)) return false;
  const toTub = !fromTub && compactMuddy(level, s, item) && s.tubItem === -1;
  const slot = toTub ? -1 : compactLineFor(level, s, item);
  if (!toTub && slot === -1 && s.basket.length >= s.basketSlots) return false;
  const tubBefore = s.tubItem;
  const hungBefore = hungCount(s);
  const linesBefore = level.frost ? s.slotLine.slice() : undefined;
  if (fromTub) s.tubItem = -1;
  else takeOff(level, s, item);
  if (toTub) {
    s.tubItem = item;
    s.tubLeft = level.washMoves;
  } else {
    put(level, s, item, slot);
  }
  // A knot partner follows by its own route; with the basket full it stays (and the level is lost).
  const partner = fromTub ? -1 : (level.partner[item] ?? -1);
  if (partner !== -1 && onPile(s, partner)) {
    const next = compactLineFor(level, s, partner);
    if (next !== -1 || s.basket.length < s.basketSlots) {
      takeOff(level, s, partner);
      put(level, s, partner, next);
    }
  }
  settleTub(level, s, tubBefore);
  if (linesBefore !== undefined) thaw(level, s, hungCount(s) - hungBefore, linesBefore);
  if (level.wind) blow(level, s);
  settleEnd(level, s);
  return true;
}

/**
 * A string that is the same for two states exactly when every future move plays out the same:
 * which items left the pile, the lines in each slot, the queue and the basket's colours in order.
 */
export function compactKey(level: CompactLevel, s: CompactState): string {
  let key = String.fromCharCode(...s.removed, s.nextLine, s.basketSlots);
  if (level.needsScan) key += String.fromCharCode(Math.min(s.dried, level.catLines));
  if (level.hamper.length > 0) key += String.fromCharCode(s.hamperOut);
  if (level.wind) {
    key += String.fromCharCode(s.windLeft, s.windGusts % Math.max(1, level.slots - 1));
  }
  for (let slot = 0; slot < level.slots; slot++) {
    key += String.fromCharCode(
      (s.slotLine[slot] ?? -1) + 1,
      (s.slotUsed[slot] ?? 0) * 2 + (s.slotBird[slot] ?? 0),
    );
    if (level.frost) key += String.fromCharCode(s.slotFrost[slot] ?? 0);
  }
  for (const item of s.basket) {
    const mud = compactMuddy(level, s, item) ? 1 : 0;
    if ((level.colour2[item] ?? -1) !== -1)
      key += String.fromCharCode(50000 + (level.colour2[item] ?? 0));
    key += String.fromCharCode(
      100 + ((level.colour[item] ?? 0) * 3 + (level.pegs[item] ?? 1)) * 2 + mud,
    );
  }
  if (s.tubItem !== -1) {
    key += String.fromCharCode(
      60000,
      (level.colour[s.tubItem] ?? 0) * 3 + (level.pegs[s.tubItem] ?? 1),
      s.tubLeft,
    );
  }
  return key;
}
