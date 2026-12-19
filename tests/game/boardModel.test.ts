import { Game, type GameEvent, Random } from '@core/index';
import {
  applyEvent,
  type BoardModel,
  diffModels,
  lineCatalog,
  modelFromState,
  pegOf,
} from '@game/model/boardModel';
import { describe, expect, it } from 'vitest';
import { level, rules } from '../core/fixtures';

// Step 3.7: playing the core's events into the screen model, one by one,
// always ends where the core state is.

function play(model: BoardModel, events: GameEvent[], game: Game): BoardModel {
  const catalog = lineCatalog(game.state);
  for (const event of events) {
    if (event.type === 'moveUndone' || event.type === 'continued')
      return modelFromState(game.state);
    applyEvent(model, event, catalog);
  }
  return model;
}

describe('board model', () => {
  for (const name of ['basic', 'queue'] as const) {
    it(`follows 100 random games of the ${name} test level`, () => {
      for (let seed = 1; seed <= 100; seed += 1) {
        const random = new Random(seed);
        const game = Game.start(level(name), seed, rules);
        const catalog = lineCatalog(game.state);
        let model = modelFromState(game.state);
        expect(catalog.size).toBe(level(name).lines.length);
        for (let step = 0; step < 40; step += 1) {
          const roll = random.next();
          let events: GameEvent[];
          if (game.canContinue()) events = game.continue();
          else if (roll < 0.1 && game.canUndo()) events = game.undo();
          else {
            const pile = game.state.pile;
            if (game.state.status !== 'playing' || pile.length === 0) break;
            // Covered items too, so blocked taps are part of the mix.
            events = game.tap(random.pick(pile).id);
          }
          model = play(model, events, game);
          expect(diffModels(model, modelFromState(game.state))).toEqual([]);
        }
      }
    });
  }

  it('gives pegs in order on a line, counting two-peg items twice', () => {
    const game = Game.start(
      level('basic', (raw) => {
        const items = raw.items as { id: string; pegs?: number }[];
        const r1 = items.find((item) => item.id === 'r1');
        if (r1 !== undefined) r1.pegs = 2;
        (raw.lines as { pegs: number }[])[0] = { colour: 'red', pegs: 4 } as never;
      }),
      1,
      rules,
    );
    let model = modelFromState(game.state);
    model = play(model, game.tap('r3'), game);
    model = play(model, game.tap('b2'), game);
    model = play(model, game.tap('r1'), game);
    expect(pegOf(model, 'r3')).toBe(0);
    expect(pegOf(model, 'r1')).toBe(1);
    expect(pegOf(model, 'b2')).toBe(0);
    expect(pegOf(model, 'b1')).toBe(-1);
  });
});
