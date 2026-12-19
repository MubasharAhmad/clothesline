import { loadConfig } from '@config/index';
import { createGameState, Game, type GameEvent, loadLevel, Random } from '@core/index';
import { computeLayout, contains } from '@layout/index';
import { deviceMatrix } from '../../e2e/devices.ts';
import { applyEvent, diffModels, lineCatalog, modelFromState } from '@game/model/boardModel';
import { bagTopRect, boardGeometry, itemRect } from '@game/model/placement';
import { boardRectToCss } from '@layout/index';
import { describe, expect, it } from 'vitest';
import bagJson from '../../levels/pieces/laundry-bag.json';
import { rules } from '../core/fixtures';

// Where special pieces are drawn (Phase 6): pure placement maths shared by the views.

const config = loadConfig();
const spec = computeLayout(
  {
    width: 390,
    height: 844,
    insets: { top: 47, right: 0, bottom: 34, left: 0 },
    leftHanded: false,
    largeText: false,
    screen: 'gameplay',
  },
  config.layout,
);

describe('laundry bag placement (PLAN 6.5)', () => {
  const level = loadLevel(bagJson);

  it('draws only the top item of a bag, peeking out of the bag', () => {
    const state = createGameState(level, 1, rules);
    const model = modelFromState(state);
    const geom = boardGeometry(
      level.board,
      level.activeLines,
      5,
      spec,
      config.layout,
      config.art.pieces,
    );
    const top = level.items.find((item) => item.id === 'g6');
    if (top === undefined) throw new Error('no g6');
    expect(itemRect(model, 'g6', geom)).toEqual(
      bagTopRect(boardRectToCss(geom.fit, top), config.art.pieces),
    );
    // b5 and r6 are inside bag2 under g6.
    expect(itemRect(model, 'r6', geom)).toBeUndefined();
    expect(itemRect(model, 'b5', geom)).toBeUndefined();
  });

  it('shows the next item once the top one leaves the pile', () => {
    const game = Game.start(level, 1, rules);
    const model = modelFromState(game.state);
    const catalog = lineCatalog(game.state);
    for (const event of game.tap('g6')) applyEvent(model, event, catalog);
    const geom = boardGeometry(
      level.board,
      level.activeLines,
      5,
      spec,
      config.layout,
      config.art.pieces,
    );
    expect(itemRect(model, 'r6', geom)).toBeDefined();
    expect(itemRect(model, 'b5', geom)).toBeUndefined();
  });

  it('keeps the peeking item inside the bag', () => {
    const bag = { x: 10, y: 20, w: 100, h: 100 };
    const r = bagTopRect(bag, config.art.pieces);
    expect(r.x).toBeGreaterThanOrEqual(bag.x);
    expect(r.y + r.h).toBeLessThanOrEqual(bag.y + bag.h + 1e-9);
    expect(r.x + r.w).toBeLessThanOrEqual(bag.x + bag.w);
  });
});

const pieceFiles = import.meta.glob<unknown>('../../levels/pieces/*.json', {
  eager: true,
  import: 'default',
});

describe('screen model on piece levels (Phase 6)', () => {
  for (const [path, json] of Object.entries(pieceFiles)) {
    it(`follows random games of ${path.replace(/.*\//, '')} event by event`, () => {
      const pieceLevel = loadLevel(json);
      for (let seed = 1; seed <= 40; seed += 1) {
        const random = new Random(seed);
        const game = Game.start(pieceLevel, seed, rules);
        const catalog = lineCatalog(game.state);
        let model = modelFromState(game.state);
        for (let step = 0; step < 60 && game.state.status === 'playing'; step += 1) {
          const roll = random.next();
          let events: GameEvent[];
          if (roll < 0.1 && game.canUndo()) events = game.undo();
          else if (roll < 0.2 && game.state.pile.length > 0)
            events = game.tap(random.pick(game.state.pile).id);
          else events = game.tap(random.pick(game.tappableIds()));
          if (events.some((event) => event.type === 'moveUndone'))
            model = modelFromState(game.state);
          else for (const event of events) applyEvent(model, event, catalog);
          expect(diffModels(model, modelFromState(game.state))).toEqual([]);
        }
      }
    });
  }
});

describe('wash tub placement (PLAN 6.6)', () => {
  for (const device of deviceMatrix) {
    for (const leftHanded of [false, true]) {
      it(`fits beside the basket slots on ${device.name}${leftHanded ? ', left-handed' : ''}`, () => {
        const [top, right, bottom, left] = device.insets;
        const layout = computeLayout(
          {
            width: device.width,
            height: device.height,
            insets: { top, right, bottom, left },
            leftHanded,
            largeText: false,
            screen: 'gameplay',
          },
          config.layout,
        );
        const geom = boardGeometry(
          { width: 1000, height: 1000 },
          3,
          5,
          layout,
          config.layout,
          config.art.pieces,
          true,
        );
        const tub = geom.tubSlot;
        const basket = layout.regions.basket;
        expect(tub).toBeDefined();
        if (tub === undefined || basket === undefined) return;
        expect(contains(basket, tub)).toBe(true);
        expect(tub.w).toBeGreaterThanOrEqual(config.layout.minItemHitSize);
        for (const slot of geom.basketSlots) {
          expect(slot.w).toBeGreaterThanOrEqual(config.layout.minItemHitSize);
          const apart = slot.x + slot.w <= tub.x + 0.5 || tub.x + tub.w <= slot.x + 0.5;
          expect(apart).toBe(true);
        }
        const plain = boardGeometry({ width: 1000, height: 1000 }, 3, 5, layout, config.layout);
        expect(plain.tubSlot).toBeUndefined();
      });
    }
  }
});
