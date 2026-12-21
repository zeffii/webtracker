// Binaural: places a sound around the head, and above and below it, through the ears of a measured dummy head (the MIT KEMAR set:
// ../kemar.js). For the angle and elevation asked for, the four nearest measured positions are blended into one pair of impulse
// responses (one per ear), brought to the sample rate, and the sound is convolved with them. A move fades from the old pair to the new
// one over a block. Mono in (the sides are summed), a pair of ears out: best on headphones. Native wax-core has the same node
// (src/nodes/binaural.cpp), with the same arithmetic in the same order.
import { KEMAR_ELEVATIONS, KEMAR_RINGS, kemarTaps } from '../kemar.js';

const ANGLE = 0, ELEVATION = 1, DISTANCE = 2, MIX = 3;
const TAPS = 128, RATE = 44100, HALF = 16;

// Each elevation's ring of measured positions: { azimuth (0..360), at (where its taps start), swap (a left-side position: a right-side
// one mirrored, ears swapped) }.
let rings = null;
function ringsOf() {
  if (rings) return rings;
  rings = [];
  let position = 0;
  for (const list of KEMAR_RINGS) {
    const ring = [], first = position;
    for (const az of list) { ring.push({ azimuth: az, at: position * 2 * TAPS, swap: false }); position++; }
    for (let k = list.length - 1; k >= 0; k--) {
      const az = list[k];
      if (az !== 0 && az !== 180) ring.push({ azimuth: 360 - az, at: (first + k) * 2 * TAPS, swap: true });
    }
    rings.push(ring);
  }
  return rings;
}

const tapOf = (taps, at, right, swap, k) => taps[at + (right !== swap ? TAPS : 0) + k];

// The pair for an azimuth on one ring, at the measurements' rate: the two nearest positions blended.
function ringPair(e, azimuth, left, right) {
  const taps = kemarTaps(), ring = ringsOf()[e];
  let i = 0;
  while (i + 1 < ring.length && ring[i + 1].azimuth <= azimuth) i++;
  const a = ring[i], b = i + 1 < ring.length ? ring[i + 1] : ring[0];
  const span = (i + 1 < ring.length ? b.azimuth : b.azimuth + 360) - a.azimuth;
  const t = ring.length === 1 ? 0 : (azimuth - a.azimuth) / span;
  for (let k = 0; k < TAPS; k++) {
    left[k] = tapOf(taps, a.at, false, a.swap, k) * (1 - t) + tapOf(taps, b.at, false, b.swap, k) * t;
    right[k] = tapOf(taps, a.at, true, a.swap, k) * (1 - t) + tapOf(taps, b.at, true, b.swap, k) * t;
  }
}

export default {
  type: 'binaural',
  inputs: ['in'],
  outputs: ['out'],
  category: 'Effects',
  kinds: { in: 'stereo', out: 'stereo' },
  shape: 'box',
  glyph: 'headpan',
  params: [
    { name: 'angle', min: -180, max: 180, def: 40 },      // degrees: 0 in front, 90 on the right, 180 behind
    { name: 'elevation', min: -40, max: 90, def: 0 },     // degrees: 0 at the ears, 90 straight above (the measurements reach 40 below)
    { name: 'distance', min: 0.5, max: 20, def: 1.5 },    // m: farther is quieter
    { name: 'mix', min: 0, max: 1, def: 1 },
  ],
  create({ sampleRate }) {
    const ratio = sampleRate / RATE, length = Math.ceil(TAPS * ratio);
    let size = 256;
    while (size < length + 1) size *= 2;
    const ring = new Float64Array(size), mask = size - 1;
    let curL = new Float64Array(length), curR = new Float64Array(length), newL = new Float64Array(length), newR = new Float64Array(length);
    let norm = 1;
    {   // the loudness: one, for a sound straight ahead
      const l = new Float64Array(TAPS), r = new Float64Array(TAPS);
      ringPair(4, 0, l, r);
      let energy = 0;
      for (let k = 0; k < TAPS; k++) energy += l[k] * l[k];
      norm = 1 / Math.sqrt(energy);
    }
    let w = 0, init = false, lastAngle = 0, lastElevation = 0, lastGain = 1, lastMix = 1;
    const convolve = h => {
      let y = 0;
      for (let k = 0; k < length; k++) y += h[k] * ring[(w - k) & mask];
      return y;
    };
    // the pair for an angle (0 ahead, 90 to the right) and an elevation: the rings above and below blended, then brought to the sample
    // rate (a windowed sinc, low-passed when the rate is lower) and to the loudness of a sound straight ahead
    const pairAt = (angle, elevation, left, right) => {
      let azimuth = angle % 360;
      if (azimuth < 0) azimuth += 360;
      const rings = KEMAR_ELEVATIONS.length;
      const el = Math.min(Math.max(elevation, KEMAR_ELEVATIONS[0]), KEMAR_ELEVATIONS[rings - 1]);
      let e0 = 0;
      while (e0 + 1 < rings && KEMAR_ELEVATIONS[e0 + 1] <= el) e0++;
      const e1 = Math.min(e0 + 1, rings - 1);
      const te = e1 === e0 ? 0 : (el - KEMAR_ELEVATIONS[e0]) / (KEMAR_ELEVATIONS[e1] - KEMAR_ELEVATIONS[e0]);
      const l0 = new Float64Array(TAPS), r0 = new Float64Array(TAPS), l1 = new Float64Array(TAPS), r1 = new Float64Array(TAPS);
      const l = new Float64Array(TAPS), r = new Float64Array(TAPS);
      ringPair(e0, azimuth, l0, r0);
      ringPair(e1, azimuth, l1, r1);
      for (let k = 0; k < TAPS; k++) { l[k] = l0[k] * (1 - te) + l1[k] * te; r[k] = r0[k] * (1 - te) + r1[k] * te; }
      const cut = Math.min(1, ratio);
      for (let j = 0; j < length; j++) {
        let sl = 0, sr = 0;
        if (ratio === 1) { sl = l[j]; sr = r[j]; }
        else {
          const at = j / ratio, centre = Math.floor(at);
          for (let k = Math.max(0, centre - HALF + 1); k <= Math.min(TAPS - 1, centre + HALF); k++) {
            const x = at - k;
            if (Math.abs(x) >= HALF) continue;
            const px = Math.PI * x * cut;
            const sinc = px === 0 ? 1 : Math.sin(px) / px;
            const window = 0.42 + 0.5 * Math.cos(Math.PI * x / HALF) + 0.08 * Math.cos(2 * Math.PI * x / HALF);
            const weight = sinc * cut * window;
            sl += l[k] * weight;
            sr += r[k] * weight;
          }
          sl /= ratio;
          sr /= ratio;
        }
        left[j] = sl * norm;
        right[j] = sr * norm;
      }
    };
    const same = (a, b) => { for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false; return true; };
    return {
      process(inputs, outputs, n, params, slots) {
        const [inL, inR] = inputs[0], [outL, outR] = outputs[0];
        const angle = params[slots[ANGLE]], elevation = params[slots[ELEVATION]];
        const distance = params[slots[DISTANCE]], mix = params[slots[MIX]];
        const gain = Math.min(1, 1 / Math.max(0.5, distance));
        const moved = !init || angle !== lastAngle || elevation !== lastElevation;
        if (moved) { pairAt(angle, elevation, newL, newR); lastAngle = angle; lastElevation = elevation; }
        if (!init) { curL.set(newL); curR.set(newR); lastGain = gain; lastMix = mix; init = true; }
        const fade = moved && !same(curL, newL);
        const g0 = lastGain, m0 = lastMix;
        for (let i = 0; i < n; i++) {
          const l = inL[i], r = inR[i];
          ring[w] = (l + r) * 0.5;
          let yl = convolve(curL), yr = convolve(curR);
          const f = (i + 1) / n;
          if (fade) { yl += (convolve(newL) - yl) * f; yr += (convolve(newR) - yr) * f; }
          const g = g0 + (gain - g0) * f, m = m0 + (mix - m0) * f;
          outL[i] = l + (yl * g - l) * m;
          outR[i] = r + (yr * g - r) * m;
          w = (w + 1) & mask;
        }
        if (fade) { [curL, newL] = [newL, curL]; [curR, newR] = [newR, curR]; }
        lastGain = gain;
        lastMix = mix;
      },
    };
  },
};
