// Small builders for hand-written core test data.
import type { Colour, Item } from '@core/index';

/** A basic item; only id, colour and the rectangle usually matter. */
export function item(id: string, colour: Colour, rect: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'tshirt',
    colour,
    x: 0,
    y: 0,
    w: 2,
    h: 2,
    layer: 0,
    faceDown: false,
    pegs: 1,
    special: null,
    ...rect,
  };
}
