// The osc node's waves as shapes of the phase (0 to 1), and the names their band-limited tables are kept under.
// Shared by the osc node (audio thread) and the table builder on the main thread (bandtables.js), so both make the
// very same tables.
import { WAVE_POINTS } from './waves.js';

const TWO_PI = 2 * Math.PI;
export const HALF_SINE_MEAN = 1 / Math.PI;   // the average of the half sine (before doubling), taken off so the wave sits on zero

// Wave number -> shape, for the fixed waves that have corners (the sine needs no table; the pulse is read from the saw's).
export const OSC_SHAPES = {
  1: ph => 2 * ph - 1,
  2: ph => (ph < 0.5 ? 1 : -1),
  3: ph => (ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4),
  5: ph => (ph < 0.5 ? Math.sin(TWO_PI * ph) : 0) * 2 - 2 * HALF_SINE_MEAN,
  6: ph => Math.abs(Math.sin(TWO_PI * ph)) * 2 - 1,
  7: ph => Math.floor(ph * 8) / 3.5 - 1,
};

// The drawn wave as the standard quality plays it: its points joined by straight lines.
export const drawnShape = points => ph => {
  const x = ph * WAVE_POINTS, j = x | 0, f = x - j;
  return points[j] + (points[(j + 1) & (WAVE_POINTS - 1)] - points[j]) * f;
};

export const fixedTableKey = wave => `osc:${wave}`;
export const drawnTableKey = points => `drawn:${Array.prototype.join.call(points, ',')}`;
