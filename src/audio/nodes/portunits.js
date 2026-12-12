// A value in a parameter port's own units (Hz, ms, dB ...) as the 0 to 1 that the port expects, for the nodes that speak in
// the units of the port they feed (range, lfo). `target` is { min, max, log, int } of that port.

// The value at x (0 to 1) of the way from lo to hi: evenly across octaves on a log port (a frequency) when both ends are above zero.
export function between(target, lo, hi, x) {
  return target.log && lo > 0 && hi > 0 ? lo * Math.pow(hi / lo, x) : lo + x * (hi - lo);
}

// The 0 to 1 that puts the port at `value`, held to the port's ends.
export function toPortUnit(target, value) {
  const v = target.int ? Math.round(value) : value;
  const r = target.log ? (v > 0 ? Math.log(v / target.min) / Math.log(target.max / target.min) : 0) : (v - target.min) / (target.max - target.min);
  return Number.isFinite(r) ? Math.min(1, Math.max(0, r)) : 0;
}
