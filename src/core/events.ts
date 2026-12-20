// Domain events the core emits after each action. Views listen and animate;
// the core never waits for them (FEATURES 25.2).

import type { Colour, GameStats, LossReason, Stars } from './types';

/** Something that happened in the game, in the order it happened. */
export type GameEvent =
  /** An item flew from the pile to a line. */
  | { type: 'itemMoved'; itemId: string; lineId: string; slot: number }
  /** An item flew from the pile into a basket slot. */
  | { type: 'itemToBasket'; itemId: string; basketSlot: number }
  /** A basket item jumped to a line that just arrived. */
  | { type: 'basketAutoMove'; itemId: string; lineId: string; slot: number }
  /** A full line dried and left its slot. */
  | { type: 'lineDried'; lineId: string; slot: number }
  /** The next queued line slid into a slot. */
  | { type: 'lineArrived'; lineId: string; slot: number }
  /** A face-down item was uncovered and showed its colour. */
  | { type: 'itemRevealed'; itemId: string; colour: Colour }
  /** A covered item was tapped; nothing changed (the view plays a wobble). */
  | { type: 'itemBlocked'; itemId: string }
  /** The basket has one free slot left. */
  | { type: 'basketWarning'; used: number; slots: number }
  /** Every item is hung and every line has dried (FEATURES 4.6). */
  | { type: 'levelWon'; stars: Stars; stats: GameStats }
  /** The basket filled up, or nothing can be tapped and the level is not won. */
  | { type: 'levelLost'; reason: LossReason }
  /** The last move was taken back; the state is as it was before it (views redraw from the state). */
  | { type: 'moveUndone'; itemId: string }
  /** After a basket loss: the losing move was taken back and the basket grew (FEATURES 6.2). */
  | { type: 'continued'; basketSlots: number }
  /** A muddy item went into the empty wash tub (from the pile) (FEATURES 5.2). */
  | { type: 'itemToTub'; itemId: string; movesLeft: number }
  /** The oldest muddy item in the basket moved into the wash tub once it emptied. */
  | { type: 'basketToTub'; itemId: string; movesLeft: number }
  /** A move went by while an item washed; `movesLeft` is how many more it needs. */
  | { type: 'itemWashing'; itemId: string; movesLeft: number }
  /** The item in the wash tub is clean and can be tapped out of the tub. */
  | { type: 'itemCleaned'; itemId: string }
  /** A neighbouring line dried, so the bird on this line flew away and freed its peg. */
  | { type: 'birdFlew'; lineId: string; slot: number }
  /** Enough lines dried, so a sleeping cat woke and left the pile; items under it can be tapped. */
  | { type: 'catWoke'; cat: number }
  /** A move went by in a windy level; `movesLeft` until the next gust. */
  | { type: 'windTick'; movesLeft: number }
  /** A gust swapped the lines in slots a and b (clothes stay on their lines). */
  | { type: 'windGust'; a: number; b: number; movesLeft: number }
  /** Items were hung on other lines, so a frozen line needs `left` more before it thaws. */
  | { type: 'frostEased'; lineId: string; slot: number; left: number }
  /** A frozen line thawed and takes items now. */
  | { type: 'lineThawed'; lineId: string; slot: number }
  /** A line dried, so the mystery hamper dropped an item on top of itself; `left` are still inside. */
  | { type: 'hamperDropped'; itemId: string; left: number };

/** The name of one kind of event. */
export type GameEventType = GameEvent['type'];
