// Pure helpers behind the UI components (PLAN 8.1), kept free of Phaser so they can be unit tested.

/** A timer label's text: "m:ss" under an hour, "h:mm:ss" from an hour, never below zero. */
export function formatTimer(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const ss = String(seconds).padStart(2, '0');
  if (hours === 0) return `${String(minutes)}:${ss}`;
  return `${String(hours)}:${String(minutes).padStart(2, '0')}:${ss}`;
}

/**
 * The next focus index after a Tab (step 1) or Shift+Tab (step -1), skipping targets that can't
 * take focus and wrapping round. Returns -1 when nothing can take focus.
 */
export function nextFocus(canFocus: readonly boolean[], current: number, step: 1 | -1): number {
  const count = canFocus.length;
  if (count === 0) return -1;
  // From nothing, Tab starts at the first target and Shift+Tab at the last.
  let index = current < 0 || current >= count ? (step === 1 ? -1 : count) : current;
  for (let tried = 0; tried < count; tried += 1) {
    index = (index + step + count) % count;
    if (canFocus[index] === true) return index;
  }
  return -1;
}

/** The first visible row of a list, kept in range so the last page is full. */
export function clampFirstRow(first: number, rows: number, visible: number): number {
  return Math.max(0, Math.min(first, rows - visible));
}

/** The first visible row after scrolling just enough to show row `index`. */
export function revealRow(first: number, index: number, rows: number, visible: number): number {
  if (index < first) return clampFirstRow(index, rows, visible);
  if (index >= first + visible) return clampFirstRow(index - visible + 1, rows, visible);
  return clampFirstRow(first, rows, visible);
}
