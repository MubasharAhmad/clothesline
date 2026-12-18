import {
  addToBasket,
  autoMoveToLine,
  basketFree,
  createBasket,
  isBasketFull,
  isBasketWarning,
} from '@core/basket';
import type { Line } from '@core/types';
import { describe, expect, it } from 'vitest';
import { item } from './helpers';

const line = (colour: Line['colour'], pegs = 3): Line => ({
  id: 'line-0',
  colour,
  pegs,
  filled: [],
});
const ids = (items: { id: string }[]): string[] => items.map((entry) => entry.id);

describe('basket slots', () => {
  it('fills slots in order and reports the slot used', () => {
    const basket = createBasket(5);
    expect(addToBasket(basket, item('a', 'red'))).toBe(0);
    expect(addToBasket(basket, item('b', 'red'))).toBe(1);
    expect(basketFree(basket)).toBe(3);
  });

  it('warns when one slot is left, for any basket size above 1', () => {
    const basket = createBasket(5);
    for (const id of ['a', 'b', 'c']) addToBasket(basket, item(id, 'red'));
    expect(isBasketWarning(basket)).toBe(false);
    addToBasket(basket, item('d', 'red'));
    expect(isBasketWarning(basket)).toBe(true);
    addToBasket(basket, item('e', 'red'));
    expect(isBasketWarning(basket)).toBe(false);

    const bigger = createBasket(7);
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) addToBasket(bigger, item(id, 'red'));
    expect(isBasketWarning(bigger)).toBe(true);
    expect(isBasketWarning(createBasket(1))).toBe(false);
  });

  it('is full when every slot is used, and refuses to overflow', () => {
    const basket = createBasket(2);
    addToBasket(basket, item('a', 'red'));
    expect(isBasketFull(basket)).toBe(false);
    addToBasket(basket, item('b', 'red'));
    expect(isBasketFull(basket)).toBe(true);
    expect(() => addToBasket(basket, item('c', 'red'))).toThrow(
      "the basket is full, so c can't go in",
    );
    expect(ids(basket.items)).toEqual(['a', 'b']);
  });
});

describe('autoMoveToLine', () => {
  it('moves matching items oldest first and keeps the rest in order', () => {
    const basket = createBasket(5);
    for (const [id, colour] of [
      ['g1', 'green'],
      ['r1', 'red'],
      ['g2', 'green'],
      ['b1', 'blue'],
    ] as const) {
      addToBasket(basket, item(id, colour));
    }
    const target = line('green');
    expect(ids(autoMoveToLine(basket, target))).toEqual(['g1', 'g2']);
    expect(ids(target.filled)).toEqual(['g1', 'g2']);
    expect(ids(basket.items)).toEqual(['r1', 'b1']);
  });

  it('stops when the line is full, leaving newer matches in the basket', () => {
    const basket = createBasket(5);
    for (const id of ['a', 'b', 'c']) addToBasket(basket, item(id, 'red'));
    const target = line('red', 2);
    expect(ids(autoMoveToLine(basket, target))).toEqual(['a', 'b']);
    expect(ids(basket.items)).toEqual(['c']);
  });

  it('skips a 2-peg item that no longer fits but still moves a later 1-peg item', () => {
    const basket = createBasket(5);
    addToBasket(basket, item('a', 'red'));
    addToBasket(basket, item('pair', 'red', { pegs: 2 }));
    addToBasket(basket, item('b', 'red'));
    const target = line('red', 2);
    expect(ids(autoMoveToLine(basket, target))).toEqual(['a', 'b']);
    expect(ids(basket.items)).toEqual(['pair']);
  });

  it('moves nothing when no item matches', () => {
    const basket = createBasket(5);
    addToBasket(basket, item('a', 'red'));
    expect(autoMoveToLine(basket, line('blue'))).toEqual([]);
    expect(ids(basket.items)).toEqual(['a']);
  });
});
