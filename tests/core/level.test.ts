import {
  colours,
  difficulties,
  itemKinds,
  itemShape,
  levelShape,
  supportedPieces,
  LevelError,
  lineShape,
  loadLevel,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import schema from '../../levels/schema.json';
import { level, rawLevel } from './fixtures';

type Raw = Record<string, unknown>;
const items = (raw: Raw): Raw[] => raw.items as Raw[];
const lines = (raw: Raw): Raw[] => raw.lines as Raw[];

function at(list: Raw[], index: number): Raw {
  const entry = list[index];
  if (entry === undefined) throw new Error(`no entry ${String(index)}`);
  return entry;
}
const itemAt = (raw: Raw, index: number): Raw => at(items(raw), index);
const lineAt = (raw: Raw, index: number): Raw => at(lines(raw), index);

function expectError(change: (raw: Raw) => void, message: string | RegExp): void {
  const raw = rawLevel('basic');
  change(raw);
  expect(() => loadLevel(raw)).toThrow(LevelError);
  expect(() => loadLevel(raw)).toThrow(message);
}

describe('loadLevel: valid files', () => {
  it('loads the hand-made test levels', () => {
    const basic = level('basic');
    expect(basic.id).toBe('test-basic');
    expect(basic.items).toHaveLength(6);
    const queue = level('queue');
    expect(queue.lines).toHaveLength(4);
    expect(queue.items.filter((item) => item.faceDown).map((item) => item.id)).toEqual([
      'r2',
      'b2',
    ]);
  });

  it('fills in defaults for optional item fields', () => {
    const item = level('basic').items[0];
    expect(item).toMatchObject({ faceDown: false, pegs: 1, special: null });
  });

  it('keeps optional level fields only when present', () => {
    expect('theme' in level('basic')).toBe(false);
    const themed = level('basic', (raw) => {
      raw.theme = 'garden';
      raw.background = 'meadow';
      raw.soundtrack = 'calm';
    });
    expect(themed).toMatchObject({ theme: 'garden', background: 'meadow', soundtrack: 'calm' });
  });

  it('counts 2-peg items as 2 in the balance rule', () => {
    const loaded = level('basic', (raw) => {
      items(raw).splice(0, 1); // remove r1
      const r2 = items(raw).find((item) => item.id === 'r2');
      if (r2) r2.pegs = 2;
    });
    expect(loaded.items.find((item) => item.id === 'r2')?.pegs).toBe(2);
  });
});

describe('loadLevel: invalid files', () => {
  it('rejects something that is not a level object', () => {
    expect(() => loadLevel(null)).toThrow('level.version must be 1');
    expect(() => loadLevel('level')).toThrow(LevelError);
    expect(() => loadLevel({ ...rawLevel('basic'), version: 1, items: 'none' })).toThrow(
      'level.items must be a list',
    );
  });

  it('rejects another format version', () => {
    expectError(
      (raw) => (raw.version = 2),
      'level.version must be 1 (the level format this game reads), got 2',
    );
    expectError((raw) => delete raw.version, 'got nothing');
  });

  it('rejects missing and unknown fields', () => {
    expectError((raw) => delete raw.id, 'level.id must be a non-empty string, got nothing');
    expectError((raw) => (raw.timer = 30), 'level.timer is not a known field');
    expectError((raw) => (itemAt(raw, 0).size = 3), 'level.items[0].size is not a known field');
  });

  it('rejects bad values with the field path', () => {
    expectError(
      (raw) => (raw.difficulty = 'easy'),
      'level.difficulty must be one of "normal", "hard", "superHard"',
    );
    expectError((raw) => (itemAt(raw, 1).colour = 'grey'), 'level.items[1].colour must be one of');
    expectError((raw) => (itemAt(raw, 1).kind = 'glove'), 'level.items[1].kind must be one of');
    expectError(
      (raw) => (itemAt(raw, 0).w = 0),
      'level.items[0].w must be a number, more than 0, got 0',
    );
    expectError(
      (raw) => (itemAt(raw, 0).layer = 1.5),
      'level.items[0].layer must be a whole number',
    );
    expectError(
      (raw) => (itemAt(raw, 0).faceDown = 'yes'),
      'level.items[0].faceDown must be true or false',
    );
    expectError((raw) => (itemAt(raw, 0).pegs = 3), 'level.items[0].pegs must be one of 1, 2');
    expectError(
      (raw) => (lineAt(raw, 0).pegs = 0),
      'level.lines[0].pegs must be a whole number, at least 1',
    );
    expectError(
      (raw) => (raw.basketSlots = 0),
      'level.basketSlots must be a whole number, at least 1',
    );
    expectError((raw) => (raw.board = { width: 10 }), 'level.board.height must be a number');
    expectError((raw) => (raw.theme = ''), 'level.theme must be a non-empty string');
  });

  it('rejects 1 or more than 4 active lines, or more active lines than lines', () => {
    expectError(
      (raw) => (raw.activeLines = 1),
      'level.activeLines must be a whole number, at least 2, at most 4',
    );
    expectError((raw) => (raw.activeLines = 5), 'at most 4');
    expectError(
      (raw) => (raw.activeLines = 3),
      'level.activeLines is 3 but the level has only 2 lines',
    );
  });

  it('rejects a colour listed twice or too many colours', () => {
    expectError(
      (raw) => (raw.colours = ['red', 'blue', 'red']),
      'level.colours lists a colour twice',
    );
    expectError(
      (raw) => (raw.colours = colours.slice(0, 9)),
      'level.colours may list at most 8 colours, got 9',
    );
  });

  it('rejects lines and items whose colour is not listed', () => {
    expectError(
      (raw) => (raw.colours = ['red']),
      'level.lines[1].colour "blue" is not in level.colours',
    );
    expectError((raw) => {
      raw.colours = ['red', 'blue', 'green'];
      lines(raw).push({ colour: 'green', pegs: 1 });
      itemAt(raw, 0).colour = 'yellow';
    }, 'level.items[0].colour "yellow" is not in level.colours');
    expectError((raw) => {
      raw.colours = ['red', 'blue', 'yellow'];
      lines(raw).push({ colour: 'yellow', pegs: 1 });
      items(raw).push({
        id: 'y1',
        kind: 'cap',
        colour: 'yellow',
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        layer: 3,
      });
      itemAt(raw, 0).colour = 'green';
    }, 'level.items[0].colour "green" is not in level.colours');
  });

  it('rejects a listed colour with no line', () => {
    expectError(
      (raw) => (raw.colours = ['red', 'blue', 'pink']),
      'level.colours lists "pink" but no line has that colour',
    );
  });

  it('rejects duplicate item ids', () => {
    expectError(
      (raw) => (itemAt(raw, 1).id = 'r1'),
      'level.items[1].id "r1" is used by another item',
    );
  });

  it('rejects items outside the board', () => {
    expectError(
      (raw) => (itemAt(raw, 3).x = 8),
      'level.items[3] does not fit inside the board (10 x 10)',
    );
    expectError((raw) => (itemAt(raw, 3).y = 9), 'does not fit inside the board');
  });

  it('rejects special pieces that are not built yet', () => {
    expectError(
      (raw) =>
        (itemAt(raw, 0).special = {
          piece: 'sleepingCat',
          params: { size: 3, open: false, tag: 'a' },
        }),
      'level.items[0].special.piece "sleepingCat" is not supported yet',
    );
    expectError(
      (raw) => (itemAt(raw, 0).special = { piece: 'sleepingCat', params: { size: [3] } }),
      'level.items[0].special.params.size must be a number',
    );
  });

  it('rejects a 2-peg item when no line of its colour has 2 pegs', () => {
    expectError((raw) => {
      raw.lines = [
        { colour: 'red', pegs: 1 },
        { colour: 'red', pegs: 1 },
        { colour: 'red', pegs: 1 },
        { colour: 'blue', pegs: 3 },
      ];
      items(raw).splice(0, 1);
      const r2 = items(raw).find((item) => item.id === 'r2');
      if (r2) r2.pegs = 2;
    }, 'takes 2 pegs but no red line has 2 or more pegs');
  });

  it('rejects a level that breaks the balance rule', () => {
    expectError(
      (raw) => items(raw).splice(0, 1),
      'level is not balanced: red items need 2 pegs but red lines have 3',
    );
    expectError(
      (raw) => (lineAt(raw, 1).pegs = 4),
      'level is not balanced: blue items need 3 pegs but blue lines have 4',
    );
  });

  it('passes on errors that are not level errors', () => {
    const trap = Object.defineProperty({ version: 1 }, 'id', {
      enumerable: true,
      get() {
        throw new TypeError('boom');
      },
    });
    expect(() => loadLevel(trap)).toThrow(TypeError);
  });
});

describe('levels/schema.json', () => {
  it('lists the same fields and values as the loader', () => {
    expect(Object.keys(schema.properties).sort()).toEqual(Object.keys(levelShape).sort());
    expect(Object.keys(schema.$defs.item.properties).sort()).toEqual(Object.keys(itemShape).sort());
    expect(Object.keys(schema.$defs.line.properties).sort()).toEqual(Object.keys(lineShape).sort());
    expect(schema.$defs.colour.enum).toEqual([...colours]);
    expect(schema.$defs.item.properties.kind.enum).toEqual([...itemKinds]);
    expect(schema.properties.difficulty.enum).toEqual([...difficulties]);
    expect(schema.$defs.item.properties.special.properties.piece.enum).toEqual([
      ...supportedPieces,
    ]);
  });
});
