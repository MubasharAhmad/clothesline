import { loadConfig } from '@config/index';
import { createGameState, Game, loadLevel } from '@core/index';
import { computeLayout } from '@layout/index';
import { applyEvent, lineCatalog, modelFromState } from '@game/model/boardModel';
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
