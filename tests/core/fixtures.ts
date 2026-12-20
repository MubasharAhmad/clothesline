// Shared test levels and helpers for core tests.
import { loadConfig } from '@config/index';
import { type GameRules, type LevelData, loadLevel } from '@core/index';
import basicJson from '../../levels/test/basic.json';
import queueJson from '../../levels/test/queue.json';

/** A deep copy of a raw level file, safe to change in a test. */
export function rawLevel(name: 'basic' | 'queue'): Record<string, unknown> {
  return JSON.parse(JSON.stringify(name === 'basic' ? basicJson : queueJson)) as Record<
    string,
    unknown
  >;
}

/** A checked test level, optionally changed first. */
export function level(
  name: 'basic' | 'queue',
  change?: (raw: Record<string, unknown>) => void,
): LevelData {
  const raw = rawLevel(name);
  change?.(raw);
  return loadLevel(raw);
}

/** Rule numbers from the real balance config. */
export const rules: GameRules = {
  continueExtraSlots: loadConfig().balance.continueExtraSlots,
  threeStarBasketMax: loadConfig().balance.threeStarBasketMax,
  washMoves: loadConfig().balance.washMoves,
  catLines: loadConfig().balance.catLines,
  windMoves: loadConfig().balance.windMoves,
  frostItems: loadConfig().balance.frostItems,
};
