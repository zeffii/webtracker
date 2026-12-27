// A clean stereo low-pass of 24 dB per octave whose cutoff can be swept fast: two two-pole stages (the trapezoidal state variable filter of
// svf.js), the first flat and the second carrying the resonance. Without resonance it is a Butterworth: nothing below the cutoff changes.
// It adds no saturation of its own.
const FLAT = 1.847759065022574, SHARP = 0.7653668647301796;   // the damping of a four-pole Butterworth's two stages

export class SteepLowPass {
  constructor(sampleRate) { this.sampleRate = sampleRate; this.s = new Float64Array(8); this.left = 0; this.right = 0; this.set(20000, 0); }

  // cutoff in Hz; resonance 0 (none) to 1 (a strong, narrow peak; the rest is turned down to make room for it)
  set(cutoff, resonance) {
    const g = Math.tan(Math.PI * Math.min(0.45, Math.max(10, cutoff) / this.sampleRate));
    const damp = SHARP * (1 - 0.85 * resonance);
    this.a1 = 1 / (1 + g * (g + FLAT)); this.a2 = g * this.a1; this.a3 = g * this.a2;
    this.b1 = 1 / (1 + g * (g + damp)); this.b2 = g * this.b1; this.b3 = g * this.b2;
    this.gain = 1 / (1 + resonance);
  }

  reset() { this.s.fill(0); }

  // one sample: the results are in left and right
  next(left, right) { this.left = this.channel(left, 0); this.right = this.channel(right, 4); }
  channel(input, o) {
    const s = this.s;
    let v3 = input * this.gain - s[o + 1], v1 = this.a1 * s[o] + this.a2 * v3;
    const middle = s[o + 1] + this.a2 * s[o] + this.a3 * v3;
    s[o] = 2 * v1 - s[o]; s[o + 1] = 2 * middle - s[o + 1];
    v3 = middle - s[o + 3]; v1 = this.b1 * s[o + 2] + this.b2 * v3;
    const out = s[o + 3] + this.b2 * s[o + 2] + this.b3 * v3;
    s[o + 2] = 2 * v1 - s[o + 2]; s[o + 3] = 2 * out - s[o + 3];
    return out;
  }
}
