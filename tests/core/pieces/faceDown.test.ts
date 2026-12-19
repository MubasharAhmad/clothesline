import {
  Game,
  introNames,
  LevelError,
  loadLevel,
  pieceIntros,
  solveLevel,
  type GameEvent,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import faceDownJson from '../../../levels/pieces/face-down.json';
import { rules } from '../fixtures';

// Face-down items (FEATURES 4.3, 5.2, PLAN 6.2): hidden colour until uncovered.

function raw(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(faceDownJson)) as Record<string, unknown>;
}

const level = loadLevel(raw());

function revealed(events: GameEvent[]): string[] {
  return events.flatMap((event) => (event.type === 'itemRevealed' ? [event.itemId] : []));
}

describe('face-down piece', () => {
  it('starts covered face-down items hidden and uncovered ones face-up', () => {
    const game = Game.start(level, 1, rules);
    const hidden = game.state.pile.filter((item) => item.faceDown).map((item) => item.id);
    expect(hidden.sort()).toEqual(['b2', 'g1', 'g2', 'r1', 'y1']);
  });

  it('turns an item face-up once nothing covers it, with an event giving its colour', () => {
    const game = Game.start(level, 1, rules);
    const events = [...game.tap('y3'), ...game.tap('b3')];
    expect(revealed(events)).toContain('r1');
    const event = events.find((e) => e.type === 'itemRevealed' && e.itemId === 'r1');
    expect(event).toMatchObject({ colour: 'red' });
    expect(game.state.pile.find((item) => item.id === 'r1')?.faceDown).toBe(false);
  });

  it('keeps an item hidden while any cover is left', () => {
    const game = Game.start(level, 1, rules);
    game.tap('y3');
    expect(game.state.pile.find((item) => item.id === 'r1')?.faceDown).toBe(true);
  });

  it('reveals several items at once when their last cover leaves', () => {
    const game = Game.start(level, 1, rules);
    game.tap('y3');
    // b3 is the last cover on both r1 and b2.
    expect(revealed(game.tap('b3')).sort()).toEqual(['b2', 'r1']);
  });

  it('hides an item again when the move that showed it is undone', () => {
    const game = Game.start(level, 1, rules);
    game.tap('y3');
    game.tap('b3');
    expect(game.state.pile.find((item) => item.id === 'r1')?.faceDown).toBe(false);
    game.undo();
    expect(game.state.pile.find((item) => item.id === 'r1')?.faceDown).toBe(true);
  });

  it('is solvable, and the solver may tap items whose colour the player has not seen yet', () => {
    const result = solveLevel(level, rules);
    expect(result.status).toBe('solvable');
  });
});

describe('level intro field', () => {
  it('names a piece the level has', () => {
    expect(level.intro).toBe('faceDown');
    expect(introNames).toContain('faceDown');
    expect(pieceIntros.faceDown?.(level)).toBe(true);
  });

  it('rejects an unknown piece', () => {
    const file = raw();
    file.intro = 'dragon';
    expect(() => loadLevel(file)).toThrow(LevelError);
    expect(() => loadLevel(file)).toThrow(/level.intro must be one of "faceDown"/);
  });

  it('rejects an intro for a piece the level does not have', () => {
    const file = raw();
    for (const entry of file.items as Record<string, unknown>[]) delete entry.faceDown;
    expect(() => loadLevel(file)).toThrow('level.intro is "faceDown" but the level has none');
  });
});
