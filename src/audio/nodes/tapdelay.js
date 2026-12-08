// Tap delay, stereo: a few repeats of the sound at times that follow the song (in ticks, straight, dotted or triplet) or in
// milliseconds, with the feedback going round through a high cut and a low cut (and a little drive), so each pass of the
// repeats comes back thinner and darker, as a tape or bucket-brigade echo does.
//
//   time      sync on: `ticks` ticks apart (times 1.5 dotted, times 2/3 triplet); off: `ms` milliseconds apart
//   taps      how many repeats one pass has (1 to 8); `shape` bunches them toward the start (> 0) or the end (< 0) of the pass
//   decay     the level of each tap against the one before; `fade` darkens each later tap a little more
//   pingpong  the taps by turns to the left and the right (0: all in the middle)
//   feedback  how much of the last tap goes round again, through `low cut`, `high cut` and `drive`
//   mix       dry and wet: at 0.5 both are full; above it the dry goes down, below it the wet
//
// One line holds the input (left and right added) and the feedback; the taps read it. All the arithmetic in doubles, the line in
// floats, the same in the native port (wax-core src/nodes/tapdelay.cpp).
const SYNC = 0, TICKS = 1, FEEL = 2, MS = 3, TAPS = 4, SHAPE = 5, DECAY = 6, FADE = 7, PINGPONG = 8, FEEDBACK = 9, LOWCUT = 10, HIGHCUT = 11, DRIVE = 12, MIX = 13;
export const TAPDELAY_MAX_TAPS = 8;
const MAX_SECONDS = 8;
export const FEELS = ['straight', 'dotted', 'triplet'];
const FEEL_TIMES = [1, 1.5, 2 / 3];

// Where tap k (1..taps) sits in a pass of `taps` steps of `step` samples: evenly at shape 0, bunched early or late otherwise.
export function tapPosition(k, taps, shape) { return taps * Math.pow(k / taps, Math.pow(2, -shape)); }

export default {
  type: 'tapdelay',
  inputs: ['in'],
  outputs: ['out'],
  category: 'Effects',
  kinds: { in: 'stereo', out: 'stereo' },
  shape: 'box',
  glyph: 'multitap',
  params: [
    { name: 'sync', min: 0, max: 1, def: 1, int: true },               // the time in ticks of the song (1) or in milliseconds (0)
    { name: 'ticks', min: 0.25, max: 64, def: 6 },          // ticks between taps, when synced
    { name: 'feel', min: 0, max: 2, def: 0, int: true },   // straight, dotted, triplet
    { name: 'ms', min: 1, max: 2000, def: 250 },                        // milliseconds between taps, when not synced
    { name: 'taps', min: 1, max: TAPDELAY_MAX_TAPS, def: 3, int: true },
    { name: 'shape', min: -1, max: 1, def: 0 },
    { name: 'decay', min: 0, max: 1, def: 0.7 },
    { name: 'fade', min: 0, max: 1, def: 0.3 },
    { name: 'pingpong', min: 0, max: 1, def: 0.6 },
    { name: 'feedback', min: 0, max: 0.98, def: 0.35 },
    { name: 'lowcut', min: 20, max: 2000, def: 120, scale: 'log' },    // Hz, in the feedback
    { name: 'highcut', min: 500, max: 20000, def: 6000, scale: 'log' }, // Hz, in the feedback (and the fade of the taps)
    { name: 'drive', min: 0, max: 1, def: 0 },
    { name: 'mix', min: 0, max: 1, def: 0.35 },
  ],
  create({ sampleRate, clock }) {
    const size = Math.ceil(sampleRate * MAX_SECONDS) + 4;
    const buf = new Float32Array(size);
    let w = 0, d = -1;   // the write place; the step between taps in samples, slewed (a change bends the pitch, as tape does)
    const slew = 1 - Math.exp(-1 / (sampleRate * 0.08));
    const pos = new Float64Array(TAPDELAY_MAX_TAPS), gl = new Float64Array(TAPDELAY_MAX_TAPS), gr = new Float64Array(TAPDELAY_MAX_TAPS);
    const fadeA = new Float64Array(TAPDELAY_MAX_TAPS), fadeL = new Float64Array(TAPDELAY_MAX_TAPS);   // each tap's own low pass
    let hp = 0, hpIn = 0, lp1 = 0, lp2 = 0;   // the feedback's filters
    const onePole = f => 1 - Math.exp(-2 * Math.PI * Math.min(f, sampleRate * 0.45) / sampleRate);
    return {
      process(inputs, outputs, n, params, slots) {
        const [inL, inR] = inputs[0], [outL, outR] = outputs[0];
        const taps = Math.min(TAPDELAY_MAX_TAPS, Math.max(1, Math.round(params[slots[TAPS]])));
        const shape = params[slots[SHAPE]];
        const tick = clock?.tickSamples ?? sampleRate * 0.125;
        const feel = FEEL_TIMES[Math.min(2, Math.max(0, Math.round(params[slots[FEEL]])))];
        const step = params[slots[SYNC]] >= 0.5 ? params[slots[TICKS]] * feel * tick : params[slots[MS]] * 0.001 * sampleRate;
        const target = Math.min(Math.max(step, 1), (size - 4) / taps);
        if (d < 0) d = target;
        const decay = params[slots[DECAY]], fade = params[slots[FADE]], ping = params[slots[PINGPONG]];
        const fb = params[slots[FEEDBACK]], drive = params[slots[DRIVE]], mix = params[slots[MIX]];
        const highcut = params[slots[HIGHCUT]], aHp = onePole(params[slots[LOWCUT]]), aLp = onePole(highcut);
        for (let k = 0; k < taps; k++) {   // per tap: where it sits, its level and pan, how dark it is (once a block)
          pos[k] = tapPosition(k + 1, taps, shape);
          const level = Math.pow(decay, k), p = (k % 2 === 0 ? -1 : 1) * ping, a = (p + 1) * Math.PI / 4;
          gl[k] = level * Math.SQRT2 * Math.cos(a);
          gr[k] = level * Math.SQRT2 * Math.sin(a);
          fadeA[k] = onePole(highcut * Math.pow(1 - 0.85 * fade, k) + 200);
        }
        const g = 1 + 6 * drive, dryGain = Math.min(1, 2 * (1 - mix)), wetGain = Math.min(1, 2 * mix);
        for (let i = 0; i < n; i++) {
          d += (target - d) * slew;
          let wl = 0, wr = 0, last = 0;
          for (let k = 0; k < taps; k++) {
            let r = w - d * pos[k];
            if (r < 0) r += size;
            const j = r | 0, f = r - j, j1 = j + 1 === size ? 0 : j + 1;
            const raw = buf[j] + (buf[j1] - buf[j]) * f;
            fadeL[k] += (raw - fadeL[k]) * fadeA[k];
            const v = fadeL[k];
            wl += v * gl[k];
            wr += v * gr[k];
            last = raw;
          }
          // the feedback: the last tap, through the low cut (one pole), the high cut (two poles) and the drive
          hp = (1 - aHp) * (hp + last - hpIn); hpIn = last;
          lp1 += (hp - lp1) * aLp; lp2 += (lp1 - lp2) * aLp;
          const back = drive > 0 ? Math.tanh(lp2 * g) / g : lp2;
          const l = inL[i], r = inR[i];
          outL[i] = l * dryGain + wl * wetGain;
          outR[i] = r * dryGain + wr * wetGain;
          const v = (l + r) * 0.5 + back * fb;
          buf[w] = Math.abs(v) < 1e-20 ? 0 : v;   // no slow denormals in a long tail
          if (++w === size) w = 0;
        }
        if (Math.abs(hp) < 1e-20) hp = 0; if (Math.abs(lp1) < 1e-20) lp1 = 0; if (Math.abs(lp2) < 1e-20) lp2 = 0;
        for (let k = 0; k < taps; k++) if (Math.abs(fadeL[k]) < 1e-20) fadeL[k] = 0;
      },
    };
  },
};
