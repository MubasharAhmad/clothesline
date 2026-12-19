import {
  autoMoveInto,
  basicItem,
  createGameState,
  heldItems,
  itemPieces,
  levelPieces,
  pieceOf,
  settleLines,
  takesColour,
  tapBlocked,
  tappableHeld,
  type PieceContext,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { item } from '../helpers';
import { level, rules } from '../fixtures';

describe('piece framework (PLAN 6.1)', () => {
  it('gives plain items the basic piece', () => {
    const plain = item('a', 'red');
    expect(pieceOf(plain)).toBe(basicItem);
    expect(basicItem.lineColours(plain)).toEqual(['red']);
    expect(basicItem.autoMoves(plain)).toBe(true);
    expect(takesColour(plain, 'red')).toBe(true);
    expect(takesColour(plain, 'blue')).toBe(false);
  });

  it('lists the basic item first and names every piece once', () => {
    expect(itemPieces[0]).toBe(basicItem);
    const names = [...itemPieces, ...levelPieces].map((piece) => piece.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('holds nothing and blocks nothing in a basic level', () => {
    const state = createGameState(level('basic'), 1, rules);
    expect(heldItems(state)).toEqual([]);
    expect(tappableHeld(state)).toEqual([]);
    expect(state.pile.some((it) => tapBlocked(it, state))).toBe(false);
  });

  it('dries a full line, slides in the next and moves basket items onto it', () => {
    const state = createGameState(level('queue'), 1, rules);
    const ctx: PieceContext = { state, events: [] };
    const slot = 0;
    const line = state.lines.active[slot];
    if (line === null || line === undefined) throw new Error('no line in slot 0');
    const next = state.lines.queue[0];
    if (next === undefined) throw new Error('no queued line');
    // Fill the line and put an item for the next line in the basket.
    for (let peg = 0; peg < line.pegs; peg++)
      line.filled.push(item(`f${String(peg)}`, line.colour));
    state.basket.items.push(item('waiting', next.colour));
    expect(settleLines(ctx, slot)).toBe(true);
    expect(ctx.events.map((event) => event.type)).toEqual([
      'lineDried',
      'lineArrived',
      'basketAutoMove',
    ]);
    expect(state.basket.items).toEqual([]);
    expect(state.lines.active[slot]?.filled.map((it) => it.id)).toEqual(['waiting']);
  });

  it('does nothing for a line that is not full, or an empty slot', () => {
    const state = createGameState(level('queue'), 1, rules);
    const ctx: PieceContext = { state, events: [] };
    expect(settleLines(ctx, 0)).toBe(false);
    state.lines.active[0] = null;
    expect(settleLines(ctx, 0)).toBe(false);
    autoMoveInto(ctx, 0);
    expect(ctx.events).toEqual([]);
  });
});
