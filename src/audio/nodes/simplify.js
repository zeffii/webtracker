// Simplify: keeps only the strongest few "atoms" of the sound and drops the rest. An atom (after Gabor) is one short
// burst of one sine under a smooth bell-shaped window: one dot on the sound's time-frequency picture. Each frame the
// atoms are taken one at a time, loudest first (matching pursuit): at the loudest bin the sine's exact pitch is read
// from the bins beside it (it may lie between two bins), the whole shape such a sine makes through the window (its
// bin and three either side) is taken out of what is left, and the next loudest is looked for in the rest. So a sine
// takes one atom, wherever its pitch falls, and a quiet partial next to a loud one still gets its turn. `out` is the atoms, `rest` everything they did not take: wired back together they are the sound again,
// one frame late.
//
//   atoms  how many atoms a frame keeps (1: one sine at a time, 64: most of a pitched sound)
//   floor  atoms quieter than this, under the loudest of the frame, are not taken (dB)
//   stick  how strongly an atom of the last frame is preferred again, so the picked partials hold instead of flickering
//   size   the frame: 1024 sharp in time and blurry in pitch, 4096 the other way round (the Gabor trade)
//
// Stereo, each side on its own. Latency is one frame: 1024, 2048 or 4096 samples.
import { Analyser, Resynth, sizeOf, mirror, MAX_SIZE } from './stft.js';

const ATOMS = 0, FLOOR = 1, STICK = 2, SIZE = 3;
const SPREAD = 3;   // bins either side of an atom's own that its shape reaches (the window's main lobe and first side lobes)

// The spectrum, at `x` bins from its pitch, of a sine of amplitude 2 through the frame's Hann window (0.5 - 0.5 cos):
// the window's three cosines, each a Dirichlet kernel. Written into w[0] (re) and w[1] (im).
function hannShape(x, n, w) {
  let r = 0, i = 0;
  for (const [d, g] of [[0, 0.5], [-1, -0.25], [1, -0.25]]) {
    const y = x + d, ph = -Math.PI * y * (n - 1) / n, s = Math.sin(Math.PI * y / n);
    const m = Math.abs(s) < 1e-12 ? n : Math.sin(Math.PI * y) / s;
    r += g * m * Math.cos(ph); i += g * m * Math.sin(ph);
  }
  w[0] = r; w[1] = i;
}

export default {
  type: 'simplify',
  inputs: ['in'],
  outputs: ['out', 'rest'],
  category: 'Effects',
  kinds: { in: 'stereo', out: 'stereo', rest: 'stereo' },
  shape: 'box',
  glyph: 'simplify',
  latency: p => sizeOf(p.size) - 1,   // one frame
  params: [
    { name: 'atoms', min: 1, max: 64, def: 8, int: true },
    { name: 'floor', min: -90, max: 0, def: -50 },        // dB under the frame's loudest atom
    { name: 'stick', min: 0, max: 1, def: 0.3 },
    { name: 'size', min: 0, max: 2, def: 1, int: true },   // frame length: 1024, 2048, 4096 samples
  ],
  create() {
    const re = new Float64Array(MAX_SIZE), im = new Float64Array(MAX_SIZE);
    const reR = new Float64Array(MAX_SIZE), imR = new Float64Array(MAX_SIZE);   // the rest (what the atoms leave)
    const power = new Float64Array(MAX_SIZE / 2 + 1);
    const w = new Float64Array(2), peak = new Float64Array(2);
    let n = 0, ch = null;

    const start = size => {
      n = size;
      ch = [0, 1].map(() => ({ a: new Analyser(n), out: new Resynth(n), rest: new Resynth(n), was: new Uint8Array(n / 2 + 1), now: new Uint8Array(n / 2 + 1) }));
    };

    // One frame of one channel: the spectrum is in re and im; the atoms go to re/im, the rest to reR/imR.
    const frame = (c, atoms, floor, stick) => {
      const half = n >> 1, s = ch[c], favour = 1 + 3 * stick;
      for (let k = 0; k <= half; k++) { reR[k] = re[k]; imR[k] = im[k]; re[k] = 0; im[k] = 0; power[k] = reR[k] * reR[k] + imR[k] * imR[k]; }
      s.now.fill(0);
      let top = -1;
      for (let a = 0; a < atoms; a++) {
        let best = 0, at = -1;   // the loudest bin left (a bin that was an atom last frame counts louder by `favour`)
        for (let k = 1; k < half; k++) { const v = s.was[k] ? power[k] * favour : power[k]; if (v > best) { best = v; at = k; } }
        if (at < 0) break;
        if (top < 0) top = power[at];
        if (power[at] <= top * floor) break;   // quieter than the floor under the loudest
        // the sine's pitch, between bins: from the heights either side (the Hann window's rule), at most half a bin off
        const lo = Math.sqrt(power[at - 1]), mid = Math.sqrt(power[at]), hi = Math.sqrt(power[at + 1]);
        let off = hi >= lo ? (2 * hi - mid) / (mid + hi) : -(2 * lo - mid) / (mid + lo);
        off = Math.max(-0.5, Math.min(0.5, Number.isFinite(off) ? off : 0));
        // the atom's amplitude: this bin's value over the shape's value here; then its whole shape, out of the rest and into out
        hannShape(-off, n, peak);
        const d = peak[0] * peak[0] + peak[1] * peak[1];
        const cr = (reR[at] * peak[0] + imR[at] * peak[1]) / d, ci = (imR[at] * peak[0] - reR[at] * peak[1]) / d;
        for (let k = Math.max(1, at - SPREAD); k <= Math.min(half - 1, at + SPREAD); k++) {
          hannShape(k - at - off, n, w);
          const vr = cr * w[0] - ci * w[1], vi = cr * w[1] + ci * w[0];
          re[k] += vr; im[k] += vi;
          reR[k] -= vr; imR[k] -= vi;
          power[k] = reR[k] * reR[k] + imR[k] * imR[k];
        }
        s.now[at] = 1;
      }
      s.was.set(s.now);
      mirror(re, im, n); mirror(reR, imR, n);
      s.out.add(re, im, s.a.t); s.rest.add(reR, imR, s.a.t);
    };

    return {
      process(inputs, outputs, count, params, slots) {
        const want = sizeOf(params[slots[SIZE]]);
        if (want !== n) start(want);
        const atoms = Math.max(1, Math.min(64, Math.round(params[slots[ATOMS]])));
        const floor = Math.pow(10, params[slots[FLOOR]] / 10);   // (on power)
        const stick = Math.max(0, Math.min(1, params[slots[STICK]]));
        for (let c = 0; c < 2; c++) {
          const s = ch[c], x = inputs[0][c], o = outputs[0][c], r = outputs[1][c];
          for (let i = 0; i < count; i++) {
            if (s.a.push(x[i])) { s.a.fill(re, im); frame(c, atoms, floor, stick); }
            o[i] = s.out.take(s.a.t); r[i] = s.rest.take(s.a.t);
          }
        }
      },
    };
  },
};
