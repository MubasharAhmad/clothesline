// RESPONSIVE.md section 3.3: the smallest supported viewport is 320 × 480 in
// portrait and 480 × 320 in landscape. Anything smaller gets the
// "Please make the window a little bigger" panel.

export interface MinViewport {
  /** Width and height of the smallest portrait viewport; landscape is the same turned sideways. */
  width: number;
  height: number;
}

/** True when the viewport fits neither the portrait nor the landscape minimum. */
export function isTooSmall(width: number, height: number, min: MinViewport): boolean {
  const short = Math.min(min.width, min.height);
  const long = Math.max(min.width, min.height);
  const fitsPortrait = width >= short && height >= long;
  const fitsLandscape = width >= long && height >= short;
  return !fitsPortrait && !fitsLandscape;
}
