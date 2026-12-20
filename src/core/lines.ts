// Washing lines and the line queue (FEATURES 4.2). Functions that change the
// lines say so; they change the LineState they are given.

import { blockedPegs, lineAccepts, takesColour } from './pieces/index';
import type { Colour, Item, Line, LineSpec, LineState } from './types';

/** Builds the line state of a level: the first `activeCount` lines on screen, the rest queued. */
export function createLines(specs: readonly LineSpec[], activeCount: number): LineState {
  const all: Line[] = specs.map((spec, index) => ({
    id: `line-${String(index)}`,
    colour: spec.colour,
    pegs: spec.pegs,
    filled: [],
    ...(spec.bird === true ? { bird: true } : {}),
  }));
  const active: (Line | null)[] = all.slice(0, activeCount);
  while (active.length < activeCount) active.push(null);
  return { active, queue: all.slice(activeCount), dried: [] };
}

/** Pegs already used on a line (2-peg items count as 2). */
export function usedPegs(line: Line): number {
  return line.filled.reduce((sum, item) => sum + item.pegs, 0);
}

/** Pegs still free on a line (pegs a piece sits on, such as a bird, are not free). */
export function freePegs(line: Line): number {
  return line.pegs - usedPegs(line) - blockedPegs(line);
}

/** True when clothes use every peg of a line, so it dries. */
export function isFull(line: Line): boolean {
  return usedPegs(line) >= line.pegs;
}

/** True when the line's colour takes the item (its piece decides), it fits on the free pegs and no piece keeps it off. */
export function canHang(line: Line, item: Item): boolean {
  return takesColour(item, line.colour) && freePegs(line) >= item.pegs && lineAccepts(line, item);
}

/**
 * Slot of the active line an item should go to, or -1 if none can take it.
 * With two lines of one colour, the one closer to full wins so lines dry sooner; then the leftmost (D12).
 */
export function findLineFor(lines: LineState, item: Item): number {
  let best = -1;
  let bestFree = Infinity;
  lines.active.forEach((line, slot) => {
    if (line !== null && canHang(line, item) && freePegs(line) < bestFree) {
      best = slot;
      bestFree = freePegs(line);
    }
  });
  return best;
}

/** The line in a slot; throws if the slot is empty, since callers only use slots they found. */
export function lineAt(lines: LineState, slot: number): Line {
  const line = lines.active[slot];
  if (line === undefined || line === null)
    throw new RangeError(`no active line in slot ${String(slot)}`);
  return line;
}

/** Hangs an item on the line in a slot. Changes the lines; throws if the item doesn't fit. */
export function hangItem(lines: LineState, slot: number, item: Item): Line {
  const line = lineAt(lines, slot);
  if (!canHang(line, item)) {
    throw new RangeError(`item ${item.id} can't hang on ${line.id}`);
  }
  line.filled.push(item);
  return line;
}

/** Colours of the next lines in the queue, next first, for the "next lines" preview. */
export function nextLinesPreview(lines: LineState, count: number): Colour[] {
  return lines.queue.slice(0, count).map((line) => line.colour);
}

/**
 * Dries the full line in a slot and slides the next queued line into that slot.
 * When the queue is empty the slot stays empty. Changes the lines.
 */
export function dryLine(lines: LineState, slot: number): { dried: Line; arrived: Line | null } {
  const dried = lineAt(lines, slot);
  if (!isFull(dried)) throw new RangeError(`${dried.id} is not full, so it can't dry`);
  lines.dried.push(dried);
  const arrived = lines.queue.shift() ?? null;
  lines.active[slot] = arrived;
  return { dried, arrived };
}

/** True when no line on screen holds clothes and none is waiting in the queue. */
export function allLinesDone(lines: LineState): boolean {
  return (
    lines.queue.length === 0 &&
    lines.active.every((line) => line === null || line.filled.length === 0)
  );
}
