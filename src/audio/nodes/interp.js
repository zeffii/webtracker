// Reading a sample between its frames, shared by the sample players (the interp parameter).
// Nearest is the raw, stepped sound; linear is smooth but dulls the top end, most of all when a sample is
// resampled to the sound card's rate; cubic is a 4-point Hermite curve through the frames either side, which
// keeps that top end.
export const INTERP_NEAREST = 0, INTERP_LINEAR = 1, INTERP_CUBIC = 2;

// The value at fraction f (0..1) of the way from y1 to y2, with y0 the frame before and y3 the frame after.
export const cubicHermite = (y0, y1, y2, y3, f) => {
  const c1 = 0.5 * (y2 - y0), c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
  return ((c3 * f + c2) * f + c1) * f + y1;
};
