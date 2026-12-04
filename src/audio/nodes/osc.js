// Oscillator. Silent until the first note. Monophonic: one voice per instrument, and
// the last note sets the pitch. A note restarts the phase at the phase parameter
// (reset = 1), so every hit starts the same way, which is what a bass drum needs; the
// sync input does the same on a rising edge (above 0.5). At the standard quality the waves are naive, so the
// saw, square and the shapes with corners alias at high pitch; the clean quality reads every wave but the sine from
// band-limited tables (bandlimit.js), which stay clean up the keyboard (the pulse is two band-limited saws, so its
// width can still move).
// Waves: 0 sine, 1 saw, 2 square, 3 triangle, 4 pulse (its width is `width`), 5 half sine (the top half of a sine, the
// bottom flat), 6 rectified sine (all the humps the same way up), 7 staircase (a saw in eight steps), 8 drawn (a single
// cycle drawn by hand in the panel, read with linear interpolation).
import { WAVE_POINTS, normalizeWave } from './waves.js';
import { bandLimitedTable, levelPosition, readBandLimited } from './bandlimit.js';
const FREQ = 0, TUNE = 1, WAVE = 2, TRACK = 3, RESET = 4, PHASE = 5, LEVEL = 6, WIDTH = 7, QUALITY = 8;
const SAW = 1, PULSE = 4, DRAWN = 8;
const STANDARD = 0;
const HALF_SINE_MEAN = 1 / Math.PI;   // the average of the half sine (before doubling), taken off so the wave sits on zero
const TWO_PI = 2 * Math.PI, LN2 = Math.LN2;

// The fixed waves as shapes of the phase (0 to 1), the same as the standard quality computes them.
const SHAPES = {
  1: ph => 2 * ph - 1,
  2: ph => (ph < 0.5 ? 1 : -1),
  3: ph => (ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4),
  5: ph => (ph < 0.5 ? Math.sin(TWO_PI * ph) : 0) * 2 - 2 * HALF_SINE_MEAN,
  6: ph => Math.abs(Math.sin(TWO_PI * ph)) * 2 - 1,
  7: ph => Math.floor(ph * 8) / 3.5 - 1,
};
// Their band-limited tables, made the first time a wave is played clean and then shared by every osc node.
const cleanTables = new Map();
const cleanTableFor = wave => {
  let table = cleanTables.get(wave);
  if (!table) { table = bandLimitedTable(SHAPES[wave]); cleanTables.set(wave, table); }
  return table;
};
// The drawn wave as the standard quality plays it: its points joined by straight lines.
const drawnShape = points => ph => {
  const x = ph * WAVE_POINTS, j = x | 0, f = x - j;
  return points[j] + (points[(j + 1) & (WAVE_POINTS - 1)] - points[j]) * f;
};

export default {
  type: 'osc',
  inputs: ['fm', 'sync', 'pm'],   // fm is in octaves, per sample; pm bends the phase, in radians (a modulation oscillator times its index)
  outputs: ['out'],
  category: 'Sources',
  generator: true,   // makes sound from notes, so the instrument screen can play it from the keyboard
  shape: 'rounded',
  glyph: 'osc',
  kinds: { fm: 'control', sync: 'control', pm: 'control' },   // ports are audio unless listed
  editor: 'oscwave',   // the patcher panel offers the drawing of the `drawn` wave
  params: [
    { name: 'freq', min: 1, max: 20000, def: 440 },   // Hz, used when track is 0
    { name: 'tune', min: -48, max: 48, def: 0 },      // semitones
    { name: 'wave', min: 0, max: 8, def: 0, int: true },         // 0 sine, 1 saw, 2 square, 3 triangle, 4 pulse, 5 half sine, 6 rectified sine, 7 staircase, 8 drawn
    { name: 'track', min: 0, max: 1, def: 1, int: true },        // 1: pitch follows the note
    { name: 'reset', min: 0, max: 1, def: 1, int: true },        // 1: a note restarts the phase
    { name: 'phase', min: 0, max: 1, def: 0 },        // where a restart begins, in cycles
    { name: 'level', min: 0, max: 1, def: 1 },
    { name: 'width', min: 0.02, max: 0.98, def: 0.5 },   // how much of the cycle the pulse is high
    { name: 'quality', min: 0, max: 1, def: 0, int: true },   // 0 standard (naive waves), 1 clean (band-limited tables)
  ],
  create({ sampleRate, connected, data }) {
    let table = normalizeWave(data?.wave);
    let drawnClean = null;   // the drawn wave's band-limited table, made when it is first played clean
    const fmOn = connected[0], syncOn = connected[1], pmOn = connected[2];
    let phase = 0, note = 60, started = false, pendingReset = false, prevSync = 0;
    // The clean quality: the same loop, reading band-limited tables. The pitch picks the copies once a block, or every
    // sample while the fm input moves it.
    const processClean = (out, n, inputs, base, wave, level, width, restart) => {
      const fm = inputs[0], sync = inputs[1], pm = inputs[2];
      if (wave === DRAWN && !drawnClean) drawnClean = bandLimitedTable(drawnShape(table));
      const source = wave === DRAWN ? drawnClean : cleanTableFor(wave === PULSE ? SAW : wave);
      let position = levelPosition(base);
      for (let i = 0; i < n; i++) {
        if (syncOn) {
          const s = sync[i];
          if (s > 0.5 && prevSync <= 0.5) phase = restart;
          prevSync = s;
        }
        const inc = fmOn ? base * Math.exp(fm[i] * LN2) : base;
        if (fmOn) position = levelPosition(inc);
        let ph = phase;
        if (pmOn) { ph += pm[i] / TWO_PI; ph -= Math.floor(ph); }
        let v;
        if (wave === PULSE) {   // a saw minus the same saw delayed by the width is a pulse of that width
          let behind = ph - width;
          if (behind < 0) behind += 1;
          v = readBandLimited(source, behind, position) - readBandLimited(source, ph, position) - (1 - 2 * width);
        } else v = readBandLimited(source, ph, position);
        out[i] = v * level;
        phase += inc;
        if (phase >= 1) phase -= Math.floor(phase);
      }
    };
    return {
      message(msg) { if (msg.type === 'wave') { table = normalizeWave(msg.points); drawnClean = null; } },
      note(msg) {
        if (msg.type === 'noteOn') { note = msg.note; started = true; pendingReset = true; }
        else if (msg.type === 'noteCut') started = false;
      },
      process(inputs, outputs, n, params, slots) {
        const out = outputs[0];
        if (!started) { out.fill(0, 0, n); return; }
        const fm = inputs[0], sync = inputs[1], pm = inputs[2];
        const tune = params[slots[TUNE]], restart = params[slots[PHASE]];
        const base = (params[slots[TRACK]] >= 0.5
          ? 440 * Math.pow(2, (note + tune - 69) / 12)
          : params[slots[FREQ]] * Math.pow(2, tune / 12)) / sampleRate;
        const wave = Math.round(params[slots[WAVE]]), level = params[slots[LEVEL]], width = params[slots[WIDTH]];
        if (pendingReset && params[slots[RESET]] >= 0.5) phase = restart;
        pendingReset = false;
        const quality = Number.isFinite(params[slots[QUALITY]]) ? Math.round(params[slots[QUALITY]]) : STANDARD;
        if (quality !== STANDARD && wave !== 0) { processClean(out, n, inputs, base, wave, level, width, restart); return; }
        for (let i = 0; i < n; i++) {
          if (syncOn) {
            const s = sync[i];
            if (s > 0.5 && prevSync <= 0.5) phase = restart;
            prevSync = s;
          }
          let v, ph = phase;
          if (pmOn) { ph += pm[i] / TWO_PI; ph -= Math.floor(ph); }
          if (wave === 0) v = Math.sin(TWO_PI * ph);
          else if (wave === 1) v = 2 * ph - 1;
          else if (wave === 2) v = ph < 0.5 ? 1 : -1;
          else if (wave === 3) v = ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4;
          else if (wave === 4) v = ph < width ? 1 : -1;
          else if (wave === 5) v = (ph < 0.5 ? Math.sin(TWO_PI * ph) : 0) * 2 - 2 * HALF_SINE_MEAN;
          else if (wave === 6) v = Math.abs(Math.sin(TWO_PI * ph)) * 2 - 1;
          else if (wave === 7) v = Math.floor(ph * 8) / 3.5 - 1;
          else { const x = ph * WAVE_POINTS, j = x | 0, f = x - j; v = table[j] + (table[(j + 1) & (WAVE_POINTS - 1)] - table[j]) * f; }
          out[i] = v * level;
          phase += fmOn ? base * Math.exp(fm[i] * LN2) : base;
          if (phase >= 1) phase -= Math.floor(phase);
        }
      },
    };
  },
};
