// The pattern language of the code lanes: patterns of events in cycles (one cycle is one bar of the song), written as
// short strings ("kick*4", "<F#3:m7 D3:maj7>", "c2(3,8)") and shaped with chained functions (.slow(2), .every(4, fast(2))).
//
// A pattern is a function of time: asked for a span of cycles it answers the events ("haps") in it. A hap has the span it
// sounds for (whole), the part of it inside the asked span (part), a value, and where in the code it came from (locs), so the
// editor can light the step that is playing. Time is in plain numbers of cycles; positions are rounded where they are compared.
//
// Pure functions, no page: it runs in a worker (worker.js) and in the tests.

const EPS = 1e-9;
const floor = x => Math.floor(x + EPS);
const same = (a, b) => Math.abs(a - b) < EPS;

// ---- haps and patterns ----

export class Hap {
  constructor(whole, part, value, locs = []) { this.whole = whole; this.part = part; this.value = value; this.locs = locs; }
  // Whether the event starts inside the span it was found in (each event is counted once, where it begins).
  get onset() { return !!this.whole && same(this.whole[0], this.part[0]); }
  withValue(f) { return new Hap(this.whole, this.part, f(this.value), this.locs); }
  withSpan(f) { return new Hap(this.whole && f(this.whole), f(this.part), this.value, this.locs); }
}

// Limits, so a slip of the keyboard (kick*99999) is a message and not a program that hangs.
const MOST_CYCLES = 60000, MOST_STEPS = 1024;

// A cycle's length in the song's ticks, for what is written in ticks (.at). The clip being worked out sets it before its patterns are asked.
let ticksPerCycle = 32;
export function setTicksPerCycle(ticks) { ticksPerCycle = ticks; }

// Splits a span at the cycle boundaries, so each piece lies in one cycle.
function cycleSpans(b, e) {
  if (e - b > MOST_CYCLES) throw new Error('far too many steps: a * or .fast() is too high');
  const out = [];
  for (let c = floor(b); c < e - EPS; c++) out.push([Math.max(b, c), Math.min(e, c + 1)]);
  return out;
}

export class Pattern {
  constructor(query, { signal = false } = {}) { this.query = query; this.signal = signal; }

  // The events that start in [b, e), sorted by time.
  onsets(b, e) { return this.query(b, e).filter(h => h.onset).sort((x, y) => x.whole[0] - y.whole[0]); }

  // The value at one point in time (for a signal, or the event sounding then).
  valueAt(t) {
    const haps = this.query(t, t + 1e-6);
    return haps.length ? haps[0].value : undefined;
  }

  // ---- time ----
  fast(n) {
    n = num(n, 'fast');
    if (n <= 0) return silence;
    return new Pattern((b, e) => this.query(b * n, e * n).map(h => h.withSpan(([x, y]) => [x / n, y / n])), { signal: this.signal });
  }
  slow(n) { return this.fast(1 / num(n, 'slow')); }
  early(t) { t = num(t, 'early'); return new Pattern((b, e) => this.query(b + t, e + t).map(h => h.withSpan(([x, y]) => [x - t, y - t])), { signal: this.signal }); }
  late(t) { return this.early(-num(t, 'late')); }
  // Each cycle played backwards.
  rev() {
    return new Pattern((b, e) => cycleSpans(b, e).flatMap(([x, y]) => {
      const c = floor(x), mirror = ([s, t]) => [2 * c + 1 - t, 2 * c + 1 - s];
      const [mx, my] = mirror([x, y]);
      return this.query(mx, my).map(h => h.withSpan(mirror));
    }));
  }
  // f applied in the cycles where cycle % n is 0 (the first of every n).
  every(n, f) {
    n = num(n, 'every');
    const g = typeof f === 'function' ? f : () => f;
    const changed = g(this);
    return new Pattern((b, e) => cycleSpans(b, e).flatMap(([x, y]) => (mod(floor(x), n) === 0 ? changed : this).query(x, y)));
  }
  // f applied in the cycles of the bars given ("2-4 6" or [2, 3]), counted from 1.
  within(bars, f) { const set = barSet(bars); const changed = f(this); return new Pattern((b, e) => cycleSpans(b, e).flatMap(([x, y]) => (set(floor(x)) ? changed : this).query(x, y))); }
  // Only in the bars given: "4-12 16-24" (from bar 4 up to bar 12, then 16 up to 24, counting from 0 as the song's bars do).
  during(ranges) {
    const inside = rangeTest(ranges);
    return new Pattern((b, e) => cycleSpans(b, e).flatMap(([x, y]) => (inside(floor(x)) ? this.query(x, y) : [])));
  }
  // Events left out at random, `p` of them (0 to 1), the same ones each time the song plays.
  degradeBy(p = 0.5) {
    p = num(p, 'degradeBy');
    return new Pattern((b, e) => this.query(b, e).filter(h => !h.whole || randAt(h.whole[0] * 7.31 + 0.17) >= p));
  }
  sometimes(f) { return this.sometimesBy(0.5, f); }
  sometimesBy(p, f) {
    const other = f(this);
    return new Pattern((b, e) => [...this.query(b, e).filter(h => !h.whole || randAt(h.whole[0] * 3.7 + 0.5) >= p), ...other.query(b, e).filter(h => h.whole && randAt(h.whole[0] * 3.7 + 0.5) < p)]);
  }
  // The events of each cycle moved along by n steps of the cycle's own (n can be fractional).
  rotate(n) { return this.early(num(n, 'rotate')); }
  // Every `n`th division of a cycle, the odd ones late by `amount` of a division (8: the eighths of a bar).
  swing(amount = 0.1, n = 8) {
    amount = num(amount, 'swing'); n = num(n, 'swing');
    return new Pattern((b, e) => this.query(b - 1 / n, e).flatMap(h => {
      if (!h.whole) return [h];
      const k = h.whole[0] * n, odd = same(k, Math.round(k)) && mod(Math.round(k), 2) === 1;
      const moved = odd ? h.withSpan(([x, y]) => [x + amount / n, y + amount / n]) : h;
      return moved.part[0] >= b - EPS && moved.part[0] < e - EPS ? [moved] : [];
    }));
  }
  // Each event a little early or late at random, by up to `amount` of a 16th of the cycle.
  humanize(amount = 0.1) {
    amount = num(amount, 'humanize');
    const reach = amount / 16;
    return new Pattern((b, e) => this.query(b - reach, e + reach).flatMap(h => {
      if (!h.whole) return [h];
      const d = (randAt(h.whole[0] * 11.3 + 0.7) * 2 - 1) * reach;
      const moved = h.withSpan(([x, y]) => [x + d, y + d]);
      return moved.part[0] >= b - EPS && moved.part[0] < e - EPS ? [moved] : [];
    }));
  }
  // For a parameter: it follows this pattern all the time a note sounds, not only where the note starts.
  held() { return new Pattern((b, e) => this.query(b + 1e-7, e + 1e-7), { signal: true }); }
  // Played on the ticks named: "4 16 24", counted from 0 at the start of a loop of `loop` ticks (a bar, unless it is given). A loop plays one cycle
  // of this pattern: its first tick the first event, its second the second, and round again when there are more ticks than events. Each lasts
  // until the next one; the last until the next loop's first. The ticks are a pattern too, one cycle of it a loop: "<[4 16 24] [0 8]>".
  at(places, loop, ...more) {
    if (more.length) throw new Error('at takes its ticks in one string: .at("4 16 24")');
    const list = asPattern(places), given = loop === undefined ? null : num(loop, 'at');
    if (given !== null && given < 1) throw new Error('the loop of .at is at least 1 tick long');
    // the ticks of loop number k: [{ at (in cycles), locs }], in the order of time
    const placesOf = (k, length) => list.onsets(k, k + 1).map(h => {
      const tick = Number(String(h.value));
      if (!Number.isFinite(tick)) throw new Error(`.at needs ticks, not "${h.value}"`);
      if (tick < 0) throw new Error(`.at: ticks count from 0, not ${tick}`);
      if (tick >= length) throw new Error(`.at: tick ${tick} is past the end, the loop is ${length} ticks. Give a longer one: .at("...", ${(floor(tick / ticksPerCycle) + 1) * ticksPerCycle})`);
      return { at: (k * length + tick) / ticksPerCycle, locs: h.locs };
    }).sort((x, y) => x.at - y.at).filter((p, i, all) => !i || !same(p.at, all[i - 1].at));
    // what this pattern plays in cycle c, in turn: each entry the events that start together
    const turnsOf = c => {
      const turns = [];
      for (const h of this.query(c, c + 1).filter(x => x.whole).sort((x, y) => x.whole[0] - y.whole[0])) {
        const last = turns[turns.length - 1];
        if (last && same(last[0].whole[0], h.whole[0])) last.push(h); else turns.push([h]);
      }
      return turns;
    };
    return new Pattern((b, e) => {
      if (this.signal) throw new Error('.at places notes and steps, not a wave');
      const length = given ?? ticksPerCycle, cycles = length / ticksPerCycle;
      if ((e - b) / cycles > MOST_CYCLES) throw new Error('far too many steps: the loop of .at is too short');
      const out = [], places = new Map(), turns = new Map();
      const kept = (map, k, make) => { if (!map.has(k)) map.set(k, make(k)); return map.get(k); };
      const inLoop = k => (k < 0 ? [] : kept(places, k, n => placesOf(n, length)));
      for (let k = floor(b / cycles) - 1; k * cycles < e - EPS; k++) {   // (from the loop before: its last one may still sound)
        const here = inLoop(k);
        here.forEach((place, i) => {
          const end = here[i + 1]?.at ?? inLoop(k + 1)[0]?.at ?? (k + 1) * cycles;
          const from = Math.max(b, place.at), to = Math.min(e, end);
          if (to <= from + EPS) return;
          const events = kept(turns, k, turnsOf);
          if (!events.length) return;
          for (const h of events[i % events.length]) out.push(new Hap([place.at, end], [from, to], h.value, [...h.locs, ...place.locs]));
        });
      }
      return out;
    });
  }
  // The pattern sampled n times a cycle (for a signal: n even steps).
  segment(n) { n = num(n, 'segment'); return pure(true).fast(n).withStructureOf(this); }

  // ---- values ----
  fmap(f) { return new Pattern((b, e) => this.query(b, e).map(h => h.withValue(f)), { signal: this.signal }); }
  // A signal's 0..1 to lo..hi.
  range(lo, hi) { return this.fmap(v => lo + v * (hi - lo)); }
  add(n) { return this.fmap(v => (typeof v === 'number' ? v + n : v)); }
  mul(n) { return this.fmap(v => (typeof v === 'number' ? v * n : v)); }

  // The events of `this`, each with the value `other` has at its start (a signal is read there).
  withStructureOf(other) {
    return new Pattern((b, e) => this.query(b, e).map(h => {
      const at = h.whole ? h.whole[0] : h.part[0];
      return new Hap(h.whole, h.part, other.valueAt(at + 1e-7), h.locs);
    }));
  }
  // The events of `this`, with a control set: from a number, or from another pattern or signal read at each event's start.
  set(key, value) {
    const other = asPattern(value);
    return new Pattern((b, e) => this.query(b, e).map(h => {
      const at = h.whole ? h.whole[0] : h.part[0];
      const hits = other.signal ? null : other.query(at, at + 1e-6);
      const v = other.signal ? other.valueAt(at) : hits.length ? hits[0].value : undefined;
      const locs = hits?.length ? [...h.locs, ...hits[0].locs] : h.locs;
      return v === undefined ? h : new Hap(h.whole, h.part, { ...h.value, [key]: v, ...(other.signal ? { [`~${key}`]: other } : {}) }, locs);
    }));
  }

  // ---- what a track plays ----
  sound(name) { return this.set('s', name); }
  s(name) { return this.sound(name); }
  gain(v) { return this.set('gain', v); }
  velocity(v) { return this.set('velocity', v); }
  vel(v) { return this.velocity(v); }
  // How much of its step a note is held: 0.5 is half of it, 2 runs on into the next. (gate: its first name; legato: Tidal's and Strudel's.)
  hold(v) { return this.set('hold', v); }
  gate(v) { return this.hold(v); }
  legato(v) { return this.hold(v); }
  // How long a note is held in the song's ticks, whatever its step's length (in place of hold, a part of the step). Wax's own: Strudel has no ticks. (ticks: its first name.)
  dur(v) { return this.set('dur', v); }
  ticks(v) { return this.dur(v); }
  transpose(n) { return this.set('transpose', n); }
  note(v) { return this.set('note', mapPattern(asPattern(v), toNote)); }
  // A node parameter of the machine: "cutoff" (the first node that has one) or "filt1.cutoff".
  p(name, value) { return this.set(`p:${name}`, value); }
  // The notes of each chord one after the other, `steps` to a cycle: "up", "down", "updown", "random".
  arp(steps = 8, mode = 'up') {
    steps = num(steps, 'arp');
    mode = String(mode);   // (a string in a clip's code is an object that knows its place)
    if (!['up', 'down', 'updown', 'random'].includes(mode)) throw new Error(`arp goes "up", "down", "updown" or "random", not "${mode}"`);
    return new Pattern((b, e) => pure(true).fast(steps).query(b, e).flatMap(step => {
      const at = step.whole[0];
      const chordHaps = this.query(at, at + 1e-6).filter(h => h.value && Array.isArray(h.value.notes));
      return chordHaps.map(h => {
        const notes = [...h.value.notes].sort((x, y) => x - y), n = notes.length, k = Math.round(at * steps);
        let i = 0;
        if (mode === 'down') i = n - 1 - mod(k, n);
        else if (mode === 'updown') { const len = Math.max(1, 2 * n - 2), q = mod(k, len); i = q < n ? q : len - q; }
        else if (mode === 'random') i = Math.floor(randAt(at * 5.3 + 0.21) * n);
        else i = mod(k, n);
        const { notes: _drop, ...rest } = h.value;
        return new Hap(step.whole, step.part, { ...rest, note: notes[i] }, [...h.locs]);
      });
    }));
  }
}

export const silence = new Pattern(() => []);

const mod = (n, m) => ((n % m) + m) % m;
function num(v, fn) {
  const n = typeof v === 'number' ? v : Number(String(v));
  if (!Number.isFinite(n)) throw new Error(`${fn} needs a number, not ${JSON.stringify(String(v))}`);
  return n;
}
// A hash of a position to 0..1: the same "random" every time the song plays.
export function randAt(x) {
  let h = Math.floor(x * 1e6) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// One value, once a cycle.
export function pure(value, locs = []) {
  return new Pattern((b, e) => cycleSpans(b, e).map(([x, y]) => new Hap([floor(x), floor(x) + 1], [x, y], value, locs)));
}

// A number, a string of mini-notation, a pattern or a list into a pattern.
export function asPattern(v) {
  if (v instanceof Pattern) return v;
  if (Array.isArray(v)) return fastcat(...v.map(asPattern));
  if (typeof v === 'number' || typeof v === 'boolean') return pure(v);
  if (typeof v === 'string' || v instanceof String) return mini(v);
  if (v && typeof v === 'object') return pure(v);
  throw new Error(`${JSON.stringify(v)} is not something a pattern can be made of`);
}
const mapPattern = (p, f) => p.fmap(f);

// Patterns one after another inside a cycle, each taking an equal share (or its weight's share).
export function fastcat(...pats) { return timecat(pats.map(p => [1, asPattern(p)])); }
export const seq = fastcat;
export function timecat(pairs) {
  const total = pairs.reduce((s, [w]) => s + w, 0);
  if (!pairs.length || total <= 0) return silence;
  let at = 0;
  const parts = pairs.map(([w, p]) => { const b = at / total, e = (at + w) / total; at += w; return [b, e, p]; });
  return new Pattern((b, e) => cycleSpans(b, e).flatMap(([x, y]) => {
    const c = floor(x);
    return parts.flatMap(([pb, pe, p]) => {
      const lo = Math.max(x, c + pb), hi = Math.min(y, c + pe);
      if (hi <= lo + EPS) return [];
      const width = pe - pb, toInner = t => c + (t - c - pb) / width, toOuter = t => c + pb + (t - c) * width;
      // inside: the part runs a whole cycle (of its own, numbered as the outer one)
      return p.query(toInner(lo), toInner(hi)).map(h => h.withSpan(([s, t]) => [toOuter(s), toOuter(t)]));
    });
  }));
}
// One pattern a cycle, in turn: <a b c>.
export function slowcat(...pats) {
  const list = pats.map(asPattern);
  if (!list.length) return silence;
  return new Pattern((b, e) => cycleSpans(b, e).flatMap(([x, y]) => {
    const c = floor(x), i = mod(c, list.length);
    const shift = c - Math.floor(c / list.length);   // each one sees its own count of cycles (0, 1, 2 ... of its turns)
    return list[i].query(x - shift, y - shift).map(h => h.withSpan(([s, t]) => [s + shift, t + shift]));
  }));
}
export const cat = slowcat;
export function stack(...pats) { const list = pats.map(asPattern); return new Pattern((b, e) => list.flatMap(p => p.query(b, e))); }
// k hits spread as evenly as can be over n steps (Bjorklund), turned by r.
export function euclidBits(k, n, r = 0) {
  if (n <= 0) return [];
  k = Math.max(0, Math.min(n, k));
  const bits = Array.from({ length: n }, (_, i) => Math.floor((i + 1) * k / n) - Math.floor(i * k / n) > 0);   // even spread, the same set as Bjorklund up to rotation
  const first = bits.indexOf(true);   // start on a hit, as Bjorklund's patterns do
  const base = first > 0 ? [...bits.slice(first), ...bits.slice(0, first)] : bits;
  return base.map((_, i) => base[mod(i + r, n)]);
}
function euclid(p, k, n, r = 0) {
  const bits = euclidBits(k, n, r);
  return fastcat(...bits.map(b => (b ? p : silence)));
}

// ---- signals (0 to 1, smooth in time; .range(lo, hi) to scale them) ----
const signal = f => new Pattern((b, e) => [new Hap(null, [b, e], f((b + e) / 2))], { signal: true });
export const sine = signal(t => 0.5 + 0.5 * Math.sin(2 * Math.PI * t));
export const cosine = signal(t => 0.5 + 0.5 * Math.cos(2 * Math.PI * t));
export const saw = signal(t => mod(t, 1));
export const isaw = signal(t => 1 - mod(t, 1));
export const tri = signal(t => { const x = mod(t, 1); return x < 0.5 ? 2 * x : 2 - 2 * x; });
export const square = signal(t => (mod(t, 1) < 0.5 ? 0 : 1));
export const rand = signal(t => randAt(t * 997.1));
// A signal from a to b over `cycles` cycles, then staying at b (a sweep).
export function ramp(a, b, cycles = 1) { return signal(t => a + (b - a) * Math.min(1, Math.max(0, t / cycles))); }

// ---- bars ----
// "4-12 16-24 30": the bars (from 0) a track plays in: 4 up to 12, 16 up to 24, and bar 30.
export function rangeTest(text) {
  if (typeof text === 'number') return c => c === text;
  if (Array.isArray(text)) return c => text.includes(c);
  const parts = String(text).trim().split(/[\s,]+/).filter(Boolean).map(p => {
    const m = /^(\d+)(?:-(\d+))?$/.exec(p);
    if (!m) throw new Error(`"${p}" is not a bar or a range of bars (such as 4-12)`);
    return m[2] === undefined ? [Number(m[1]), Number(m[1]) + 1] : [Number(m[1]), Number(m[2])];
  });
  return c => parts.some(([a, b]) => c >= a && c < b);
}
const barSet = rangeTest;

// ---- notes ----
const PITCH = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
// "c2", "F#1", "eb3", "C-4" or a number (a MIDI note) into a MIDI note. A name with no octave is in octave 3.
export function toNote(v) {
  if (typeof v === 'number') return v;
  const s = String(v).trim();
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = /^([a-gA-G])([#sb]*)-?(-?\d+)?$/.exec(s);
  if (!m) throw new Error(`"${s}" is not a note (such as c2, F#1, eb3 or 48)`);
  const accidental = [...m[2]].reduce((n, c) => n + (c === 'b' ? -1 : 1), 0);
  return (Number(m[3] ?? 3) + 1) * 12 + PITCH[m[1].toLowerCase()] + accidental;
}

// ---- mini-notation ----
// "a b [c d] <e f>*2 g(3,8) h? ~ i@2 j!2": steps in a cycle, [] a group in one step, <> one per cycle, , layers, ~ a rest,
// *n faster, /n slower, (k,n,r) Euclidean, ? half of the time (?0.3: 30%), @w a step w steps wide, !n the step n times.
// Each step remembers where it is in the text (loc), counted from `base` (where the string starts in the code).
export function mini(source) {
  const text = String(source), base = source?.loc ?? null;
  let i = 0;
  const fail = msg => { throw new Error(`in "${text}" at ${i + 1}: ${msg}`); };
  const ws = () => { while (i < text.length && /\s/.test(text[i])) i++; };
  const number = () => {
    const m = /^-?\d*\.?\d+/.exec(text.slice(i));
    if (!m) fail('a number was expected');
    i += m[0].length;
    return Number(m[0]);
  };
  const locOf = (a, b) => (base === null ? [] : [[base + a, base + b]]);

  // a list of steps up to `end` (']' '>' or the end), with ',' between layers
  function layers(end) {
    const out = [steps(end)];
    while (text[i] === ',') { i++; out.push(steps(end)); }
    return out;
  }
  function steps(end) {
    const list = [];   // [weight, pattern]
    for (;;) {
      ws();
      if (i >= text.length || text[i] === end || text[i] === ',' || text[i] === '|') break;
      const [w, p, times] = step();
      for (let k = 0; k < times; k++) list.push([w, p]);
    }
    return list;
  }
  function step() {
    let p, w = 1, times = 1;
    const start = i;
    if (text[i] === '[') { i++; const ls = layers(']'); if (text[i] !== ']') fail('a ] is missing'); i++; p = stack(...ls.map(timecat)); }
    else if (text[i] === '<') { i++; const ls = layers('>'); if (text[i] !== '>') fail('a > is missing'); i++; p = stack(...ls.map(l => slowcat(...l.map(([, q]) => q)))); }
    else if (text[i] === '~' || (text[i] === '-' && !/[\d]/.test(text[i + 1] ?? ''))) { i++; p = silence; }
    else {
      const m = /^[A-Za-z0-9#.:_'^-]+/.exec(text.slice(i));
      if (!m) fail(`"${text[i]}" is not part of a step`);
      i += m[0].length;
      const word = m[0];
      p = pure(/^-?\d*\.?\d+$/.test(word) ? Number(word) : word, locOf(start, i));
    }
    for (;;) {   // what follows the step
      const c = text[i];
      if (c === '*') { i++; p = p.fast(number()); }
      else if (c === '/') { i++; p = p.slow(number()); }
      else if (c === '@') { i++; w = number(); }
      else if (c === '!') { i++; times = /[\d]/.test(text[i] ?? '') ? number() : 2; if (times > MOST_STEPS) fail(`!${times} is too many (${MOST_STEPS} at most)`); }
      else if (c === '?') { i++; p = p.degradeBy(/[\d.]/.test(text[i] ?? '') ? number() : 0.5); }
      else if (c === '(') {
        i++; ws(); const k = number(); ws(); if (text[i] !== ',') fail('(k,n) needs a comma'); i++; ws(); const n = number(); ws();
        let r = 0;
        if (text[i] === ',') { i++; ws(); r = number(); ws(); }
        if (text[i] !== ')') fail('a ) is missing'); i++;
        if (n > MOST_STEPS) fail(`${n} steps are too many (${MOST_STEPS} at most)`);
        p = euclid(p, k, n, r);
      } else break;
    }
    return [w, p, times];
  }
  const ls = layers(null);
  ws();
  if (i < text.length) fail(`"${text[i]}" was not expected here`);
  return stack(...ls.map(timecat));
}

// Any other method on a pattern sets a parameter of the machine by its name: .cutoff(1100) is .p("cutoff", 1100).
// (Found through the prototype chain only when no method of that name exists.)
Object.setPrototypeOf(Pattern.prototype, new Proxy(Object.prototype, {
  get(target, prop, receiver) {
    if (typeof prop !== 'string' || prop in target || prop === 'then' || prop === 'toJSON' || prop.startsWith('_')) return Reflect.get(target, prop, receiver);
    return function param(value) { return this.p(prop, value); };
  },
}));
