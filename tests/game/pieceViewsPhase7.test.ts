import { loadConfig } from '@config/index';
import { Game, type GameEvent, type LevelData, loadLevel, Random } from '@core/index';
import {
  applyEvent,
  type BoardModel,
  diffModels,
  lineCatalog,
  modelFromState,
  rackCells,
  underCat,
} from '@game/model/boardModel';
import { boardGeometry, itemRect } from '@game/model/placement';
import { computeLayout, contains } from '@layout/index';
import { describe, expect, it } from 'vitest';
import { deviceMatrix } from '../../e2e/devices.ts';
import catJson from '../../levels/pieces/cat.json';
import rackJson from '../../levels/pieces/rack.json';
import { rules } from '../core/fixtures';

// The screen model and placement of the Phase 7 pieces.

const config = loadConfig();
const files = import.meta.glob<unknown>('../../levels/pieces/*.json', {
  eager: true,
  import: 'default',
});
const pieceLevels = Object.values(files).map((json) => loadLevel(json));

/** Plays random games (taps, undos, continues) and checks the model after every action. */
function follow(level: LevelData, games: number): void {
  for (let seed = 1; seed <= games; seed++) {
    const random = new Random(seed);
    const game = Game.start(level, seed, rules);
    const catalog = lineCatalog(game.state);
    let model: BoardModel = modelFromState(game.state);
    for (let step = 0; step < 60 && game.state.status !== 'lost'; step++) {
      let events: GameEvent[];
      if (game.canContinue()) events = game.continue();
      else if (random.next() < 0.1 && game.canUndo()) events = game.undo();
      else {
        const ids = [...game.tappableIds(), ...game.state.pile.map((item) => item.id)];
        if (game.state.status !== 'playing' || ids.length === 0) break;
        events = game.tap(random.pick(ids));
      }
      for (const event of events) {
        if (event.type === 'moveUndone' || event.type === 'continued')
          model = modelFromState(game.state);
        else applyEvent(model, event, catalog);
      }
      expect(
        diffModels(model, modelFromState(game.state)),
        `${level.id} seed ${String(seed)}`,
      ).toEqual([]);
    }
  }
}

describe('screen model on the piece levels', () => {
  it('follows random games of every piece level, event by event', () => {
    for (const level of pieceLevels) follow(level, 25);
  });
});

describe('sleeping cat in the screen model (PLAN 7.1)', () => {
  it('marks the items under a cat, and the cat leaves when the core says it woke', () => {
    const level = loadLevel(catJson);
    const game = Game.start(level, 1, rules);
    const model = modelFromState(game.state);
    const catalog = lineCatalog(game.state);
    const under = level.items.filter((item) => underCat(model, item)).map((item) => item.id);
    expect(under.sort()).toEqual(['b3', 'y1']);
    for (const id of ['r3', 'r1', 'r2', 'b1']) {
      for (const event of game.tap(id)) applyEvent(model, event, catalog);
    }
    expect(model.cats.every((cat) => cat === null)).toBe(true);
    expect(level.items.some((item) => underCat(model, item))).toBe(false);
  });
});

describe('wind meter placement (PLAN 7.4)', () => {
  for (const device of deviceMatrix) {
    it(`puts the meter under the next-lines preview, inside the line area, on ${device.name}`, () => {
      const [top, right, bottom, left] = device.insets;
      const layout = computeLayout(
        {
          width: device.width,
          height: device.height,
          insets: { top, right, bottom, left },
          leftHanded: false,
          largeText: false,
          screen: 'gameplay',
        },
        config.layout,
      );
      const board = { width: 1000, height: 1000 };
      const geom = boardGeometry(
        board,
        3,
        5,
        layout,
        config.layout,
        config.art.pieces,
        false,
        0,
        true,
      );
      const calm = boardGeometry(board, 3, 5, layout, config.layout, config.art.pieces);
      const lines = layout.regions.lines;
      const box = geom.windBox;
      if (lines === undefined || box === undefined) throw new Error('no meter');
      expect(contains(lines, box)).toBe(true);
      expect(geom.preview.y + geom.preview.h).toBeCloseTo(box.y, 6);
      expect(geom.preview.h + box.h).toBeCloseTo(calm.preview.h, 6);
      expect(calm.windBox).toBeUndefined();
    });
  }
});

describe('clothes rack placement (PLAN 7.3)', () => {
  const level = loadLevel(rackJson);
  for (const device of deviceMatrix) {
    for (const leftHanded of [false, true]) {
      it(`puts every rack item inside the rack region on ${device.name}${leftHanded ? ', left-handed' : ''}`, () => {
        const [top, right, bottom, left] = device.insets;
        const layout = computeLayout(
          {
            width: device.width,
            height: device.height,
            insets: { top, right, bottom, left },
            leftHanded,
            largeText: false,
            screen: 'gameplay',
            rack: true,
          },
          config.layout,
        );
        const game = Game.start(level, 1, rules);
        const model = modelFromState(game.state);
        expect(rackCells(model)).toBe(4);
        const geom = boardGeometry(
          level.board,
          3,
          5,
          layout,
          config.layout,
          config.art.pieces,
          false,
          4,
        );
        const rack = layout.regions.rack;
        if (rack === undefined) throw new Error('no rack region');
        const rects = model.rack.map((id) => itemRect(model, id, geom));
        for (const r of rects) {
          expect(r).toBeDefined();
          if (r !== undefined) expect(contains(rack, r)).toBe(true);
          expect(Math.min(r?.w ?? 0, r?.h ?? 0)).toBeGreaterThanOrEqual(32);
        }
        // Places don't overlap, and the bottom (or leftmost) one is the next to take.
        const [first, second] = rects;
        if (first !== undefined && second !== undefined) {
          const row = rack.w > rack.h;
          if (row) expect(first.x + first.w).toBeLessThanOrEqual(second.x);
          else expect(second.y + second.h).toBeLessThanOrEqual(first.y);
        }
      });
    }
  }

  it('slides the rest down a place once the bottom item is taken', () => {
    const game = Game.start(level, 1, rules);
    const model = modelFromState(game.state);
    const catalog = lineCatalog(game.state);
    const second = model.rack[1];
    for (const id of ['r2', 'b5', 'b4']) {
      for (const event of game.tap(id)) applyEvent(model, event, catalog);
    }
    expect(model.rack[0]).toBe(second);
    expect(second === undefined ? undefined : model.places.get(second)).toEqual({
      at: 'rack',
      index: 0,
    });
    expect(model.rack).toEqual(modelFromState(game.state).rack);
  });
});
