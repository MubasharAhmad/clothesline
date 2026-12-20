import {
  type MoveLog,
  moveLogVersion,
  parseMoveLog,
  Random,
  Recorder,
  replay,
  ReplayError,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { level, rules } from './fixtures';

/** Plays random moves (taps, undos, continues and time) and records them. */
function recordRandomGame(name: 'basic' | 'queue', seed: number): Recorder {
  const recorder = new Recorder(level(name), seed, rules);
  const random = new Random(seed * 7919);
  for (let i = 0; i < 60; i++) {
    const { game } = recorder;
    if (game.state.status === 'lost' && game.canContinue()) recorder.continue();
    if (game.state.status !== 'playing') break;
    recorder.addTime(random.int(1, 2000));
    if (game.canUndo() && random.next() < 0.15) {
      recorder.undo();
      continue;
    }
    const ids = game.tappableIds();
    if (ids.length === 0) break;
    recorder.tap(random.pick(ids));
  }
  return recorder;
}

describe('replay', () => {
  for (const name of ['basic', 'queue'] as const) {
    it(`reproduces the final state of recorded ${name} games`, () => {
      for (let seed = 1; seed <= 40; seed++) {
        const recorder = recordRandomGame(name, seed);
        const log = recorder.moveLog();
        expect(log.actions.length).toBeGreaterThan(0);
        // Through JSON, as a saved bug report would be.
        const parsed = parseMoveLog(JSON.parse(JSON.stringify(log)));
        const game = replay(level(name), parsed);
        expect(game.state).toEqual(recorder.game.state);
        expect(game.canUndo()).toBe(recorder.game.canUndo());
      }
    });
  }

  it('replays a scripted win, including undo and play time', () => {
    const recorder = new Recorder(level('basic'), 3, rules);
    recorder.tap('r3');
    recorder.addTime(500);
    recorder.tap('b3');
    recorder.undo();
    for (const id of ['b3', 'b2', 'b1', 'r1', 'r2']) recorder.tap(id);
    const game = replay(level('basic'), recorder.moveLog());
    expect(game.state.status).toBe('won');
    expect(game.state.stats).toEqual({
      moves: 6,
      basketPeak: 0,
      continuesUsed: 0,
      undosUsed: 1,
      elapsedMs: 500,
    });
    expect(game.state).toEqual(recorder.game.state);
  });

  it('replays a basket loss, a continue and the win after it', () => {
    const small = () => level('queue', (raw) => (raw.basketSlots = 3));
    const recorder = new Recorder(small(), 1, rules);
    for (const id of ['g1', 'g2', 'g3']) recorder.tap(id);
    expect(recorder.game.state.lossReason).toBe('basketFull');
    recorder.continue();
    for (const id of ['r1', 'b1', 'r2', 'r3', 'g3', 'b2', 'b3', 'r4', 'r5', 'r6']) {
      recorder.tap(id);
    }
    expect(recorder.game.state.status).toBe('won');
    const game = replay(small(), recorder.moveLog());
    expect(game.state).toEqual(recorder.game.state);
    expect(game.state.stats.continuesUsed).toBe(1);
  });

  it('gives back a copy of the log', () => {
    const recorder = new Recorder(level('basic'), 1, rules);
    recorder.tap('r3');
    const log = recorder.moveLog();
    log.actions.length = 0;
    expect(recorder.moveLog().actions).toEqual([{ type: 'tap', itemId: 'r3' }]);
  });

  it('refuses a log for another level', () => {
    const log = new Recorder(level('basic'), 1, rules).moveLog();
    expect(() => replay(level('queue'), log)).toThrow(
      new ReplayError('log is for level "test-basic", not "test-queue"'),
    );
  });

  describe('parseMoveLog rejects', () => {
    const good = (): MoveLog => new Recorder(level('basic'), 1, rules).moveLog();

    it('another version', () => {
      const log = { ...good(), version: moveLogVersion + 1 };
      expect(() => parseMoveLog(log)).toThrow('log.version must be 3, got 4');
    });

    it('nothing from version 1 once migrated: a version 1 log gets the wash count', () => {
      const old = good() as unknown as { version: number; rules: Record<string, unknown> };
      old.version = 1;
      delete old.rules.washMoves;
      expect(parseMoveLog(old).rules.washMoves).toBe(3);
    });

    it('nothing from version 2 once migrated: a version 2 log gets the Phase 7 rule numbers', () => {
      const old = good() as unknown as { version: number; rules: Record<string, unknown> };
      old.version = 2;
      delete old.rules.catLines;
      delete old.rules.windMoves;
      delete old.rules.frostItems;
      expect(parseMoveLog(old).rules).toMatchObject({ catLines: 2, windMoves: 8, frostItems: 3 });
    });

    it('an unknown action', () => {
      const log = { ...good(), actions: [{ type: 'shake' }] };
      expect(() => parseMoveLog(log)).toThrow(ReplayError);
      expect(() => parseMoveLog(log)).toThrow('log.actions[0].type');
    });

    it('an action that is not an object', () => {
      expect(() => parseMoveLog({ ...good(), actions: [3] })).toThrow('log.actions[0]');
    });

    it('a tap with no item', () => {
      expect(() => parseMoveLog({ ...good(), actions: [{ type: 'tap' }] })).toThrow(
        'log.actions[0].itemId',
      );
    });

    it('negative time and extra fields', () => {
      expect(() => parseMoveLog({ ...good(), actions: [{ type: 'time', ms: -1 }] })).toThrow(
        'log.actions[0].ms',
      );
      expect(() => parseMoveLog({ ...good(), actions: [{ type: 'undo', itemId: 'r1' }] })).toThrow(
        'is not a known field',
      );
      expect(() => parseMoveLog({ ...good(), actions: [{ type: 'continue', x: 1 }] })).toThrow(
        'is not a known field',
      );
    });
  });
});
