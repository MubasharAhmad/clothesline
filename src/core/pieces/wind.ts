// Wind gust (FEATURES 5.2, level 150): every `windMoves` moves (8 at launch) two lines on screen
// swap places, shown by a wind meter. Clothes stay on their lines; it is a visual challenge only
// (the lines' slots change, so which lines sit side by side changes too). The gusts take the
// slot pairs in turn, 0 and 1, then 1 and 2, and so on, back to 0 and 1 (D33), so no random
// numbers are involved and the solver plays them exactly. A level file sets `wind: true`.

import type { LevelPiece } from './types';

export const windPiece: LevelPiece = {
  name: 'wind',
  init(state, level) {
    state.pieces.wind = level.wind === true ? { movesLeft: state.rules.windMoves, gusts: 0 } : null;
  },
  onMove(ctx) {
    const wind = ctx.state.pieces.wind;
    if (wind === null) return;
    wind.movesLeft -= 1;
    ctx.events.push({ type: 'windTick', movesLeft: Math.max(0, wind.movesLeft) });
    if (wind.movesLeft > 0) return;
    const active = ctx.state.lines.active;
    const a = wind.gusts % Math.max(1, active.length - 1);
    const b = a + 1;
    const line = active[a] ?? null;
    active[a] = active[b] ?? null;
    active[b] = line;
    wind.gusts += 1;
    wind.movesLeft = ctx.state.rules.windMoves;
    ctx.events.push({ type: 'windGust', a, b, movesLeft: wind.movesLeft });
  },
};
