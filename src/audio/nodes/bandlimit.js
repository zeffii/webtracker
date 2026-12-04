// Band-limited single-cycle tables: a wave kept in many copies, each holding only its first so-many harmonics, so an
// oscillator can play it at any pitch without aliasing. Used by the osc node's clean quality.
//
// How a table is made: the shape is sampled finely (SOURCE points, so the harmonics that are kept come out exact), its
// spectrum taken, and for each copy every harmonic above that copy's limit is removed and the rest turned back into
// TABLE points. The copies are half an octave apart in brightness (HARMONICS), and TABLE is four times the most
// harmonics any copy holds, so a cubic reading between points stays clean.
//
// Where tables come from: in the browser the main thread builds them in the background as the engine starts (and a
// drawn wave's whenever it is drawn) and sends them over with installTable, so the audio thread never stops to make
// one; until a table has arrived, cachedTable answers null and the node plays its standard waves. Anywhere else (a
// render outside the browser) cachedTable makes a missing table on the spot.
//
// How it is played: at a pitch of `inc` cycles per sample, the highest harmonic allowed is TOP / inc. The two copies
// either side of that limit are both read and crossfaded, so a pitch sweep changes brightness smoothly instead of in
// steps. TOP is set low enough that the brighter of the two never reaches half the sample rate.
import { fftPlan } from '../fft.js';
import { cubicHermite } from './interp.js';

export const TABLE = 4096;
const SOURCE = 16384;
const MAX_HARMONICS = 1024;
const TOP = 0.35;   // the brighter copy's top harmonic is at most TOP * sqrt(2) ≈ 0.495 of the sample rate

// 1024, 724, 512, 362 ... 2, 1: half an octave apart, brightest first
export const HARMONICS = (() => {
  const list = [];
  for (let h = MAX_HARMONICS; h >= 1; h /= Math.SQRT2) list.push(Math.round(h));
  if (list[list.length - 1] !== 1) list.push(1);
  return list;
})();

// Builds the copies of a wave given as `shape(phase)` (phase 0 to 1, values about -1 to 1). The average (DC) is taken off.
// Each copy has TABLE + 3 points: the point before the cycle, the cycle, then its first two points again, so a cubic
// reading at any phase finds its four neighbours without wrapping.
export function bandLimitedTable(shape) {
  const source = fftPlan(SOURCE), out = fftPlan(TABLE);
  const re = new Float64Array(SOURCE), im = new Float64Array(SOURCE);
  for (let i = 0; i < SOURCE; i++) re[i] = shape(i / SOURCE);
  source.run(re, im);
  const scale = TABLE / SOURCE;
  const levels = HARMONICS.map(keep => {
    const cutRe = new Float64Array(TABLE), cutIm = new Float64Array(TABLE);
    for (let h = 1; h <= keep; h++) {   // each kept harmonic and its mirror image
      cutRe[h] = re[h] * scale; cutIm[h] = im[h] * scale;
      cutRe[TABLE - h] = re[SOURCE - h] * scale; cutIm[TABLE - h] = im[SOURCE - h] * scale;
    }
    out.run(cutRe, cutIm, true);
    const copy = new Float32Array(TABLE + 3);
    copy[0] = cutRe[TABLE - 1];
    for (let i = 0; i < TABLE; i++) copy[i + 1] = cutRe[i];
    copy[TABLE + 1] = cutRe[0]; copy[TABLE + 2] = cutRe[1];
    return copy;
  });
  return { levels };
}

const tables = new Map();   // key -> table
const DRAWN_KEEP = 32;      // drawn waves' tables kept at most (the oldest go first); the fixed waves' are always kept
let buildOnDemand = true;

// The realtime engine turns this off: its tables come from the main thread instead.
export function setBuildOnDemand(on) { buildOnDemand = on; }

export function installTable(key, levels) {
  tables.delete(key);
  tables.set(key, { levels });
  if (!key.startsWith('drawn:')) return;
  let drawn = 0;
  for (const k of tables.keys()) if (k.startsWith('drawn:')) drawn++;
  for (const k of tables.keys()) {
    if (drawn <= DRAWN_KEEP) break;
    if (k.startsWith('drawn:')) { tables.delete(k); drawn--; }
  }
}

// The table kept under `key`, made from `shape` if it is missing and tables may be made here; otherwise null.
export function cachedTable(key, shape) {
  let table = tables.get(key);
  if (!table && buildOnDemand) { table = bandLimitedTable(shape); installTable(key, table.levels); }
  return table ?? null;
}

// Where between the copies a pitch falls: a whole number picks a copy, the fraction is how far towards the next (darker) one.
export function levelPosition(inc) {
  const allowed = TOP / Math.max(1e-9, Math.abs(inc));
  const pos = 2 * Math.log2(MAX_HARMONICS / allowed);
  return Math.max(0, Math.min(HARMONICS.length - 1, pos));
}

const readCopy = (copy, phase) => {
  const x = phase * TABLE, k = x | 0;
  return cubicHermite(copy[k], copy[k + 1], copy[k + 2], copy[k + 3], x - k);
};

// The wave at `phase` (0 to 1) for a pitch at `position` (from levelPosition).
export function readBandLimited(table, phase, position) {
  const { levels } = table, lo = position | 0, f = position - lo;
  const bright = readCopy(levels[lo], phase);
  if (f === 0 || lo + 1 >= levels.length) return bright;
  return bright + (readCopy(levels[lo + 1], phase) - bright) * f;
}
