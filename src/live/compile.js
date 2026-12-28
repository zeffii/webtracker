// A code clip into events: the code runs once (with the pattern language in scope), each top-level `const` that holds a
// pattern with a machine to play becomes a track, and the tracks are asked for their events over the clip's length.
// The events are what the audio thread plays (sequencer.js, live lanes); the steps are what the editor lights while it plays.
//
// Pure functions, no page: the page runs it in a worker (worker.js), the tests and the render tools directly.
import * as P from './pattern.js';
import { chordMidi } from '../script/chords.js';

// ---- the language's own functions (what a script can call) ----
const curried = name => (n, p) => (p === undefined ? q => P.asPattern(q)[name](n) : P.asPattern(p)[name](n));
const control = (key, map = v => v) => pat => P.asPattern(pat).fmap(v => ({ [key]: map(v) }));

// "F#3:m7", "D3:maj7", "Am7" (octave 3) into the chord's MIDI notes.
export function chordNotes(token) {
  const s = String(token).trim();
  const m = /^([A-Ga-g][#b]?)(-?\d)?(?::(.*))?$/.exec(s);
  if (m && (m[2] !== undefined || m[3] !== undefined)) return chordMidi(`${m[1]}${m[3] ?? ''}`, { octave: m[2] === undefined ? 3 : Number(m[2]) });
  return chordMidi(s, { octave: 3 });
}

// A chord of one's own: const dark = notes("c3 d#3 g#3 d4"). It is played by its name, chord("<dark C3:m9>"), or as itself, chord(dark).
export class OwnChord {
  constructor(notes, name) { this.notes = notes; this.name = name; }   // name: the notes as written, until evaluate() knows the const it is in
}

// The notes of a chord of one's own: a list of them, or text with spaces or commas between. A chord's name stands for all its notes ("f1 C3:m9").
function ownChord(...given) {
  const words = given.flat().flatMap(part => String(part).replace(/[[\],]/g, ' ').trim().split(/\s+/)).filter(Boolean);
  if (!words.length) throw new Error('notes needs the notes of the chord: notes("c3 d#3 g3")');
  const all = words.flatMap(word => (word.includes(':') ? chordNotes(word) : [P.toNote(word)]));
  return new OwnChord([...new Set(all)].sort((a, b) => a - b), words.join(' '));
}

// The chord() of a clip. `own` finds a chord the clip made itself by its name; it is asked when the pattern plays, when all of them are known.
const chordPattern = own => pat => P.asPattern(pat).fmap(v => {
  const made = v instanceof OwnChord ? v : own.get(String(v));
  if (made) return { notes: made.notes, chord: made.name };   // (its name goes along, for the timeline)
  let notes;
  try { notes = chordNotes(v); } catch (err) {
    throw new Error(`${err.message}. A chord is a name such as C3:m9, or one of your own: const ${/^[A-Za-z_]\w*$/.test(String(v)) ? v : 'dark'} = notes("c3 d#3 g3")`);
  }
  return { notes, chord: String(v) };
});

export const LIBRARY = {
  s: control('s', String), sound: control('s', String),
  note: control('note', P.toNote), n: control('note', P.toNote),
  chord: chordPattern(new Map()), notes: ownChord,
  seq: P.seq, fastcat: P.fastcat, cat: P.cat, slowcat: P.slowcat, stack: P.stack, timecat: P.timecat, silence: P.silence, pure: P.pure, mini: P.mini,
  sine: P.sine, cosine: P.cosine, saw: P.saw, isaw: P.isaw, tri: P.tri, square: P.square, rand: P.rand, ramp: P.ramp,
  fast: curried('fast'), slow: curried('slow'), early: curried('early'), late: curried('late'), degradeBy: curried('degradeBy'),
  transpose: curried('transpose'), gain: curried('gain'), swing: curried('swing'), humanize: curried('humanize'), segment: curried('segment'),
  rev: p => (p === undefined ? q => P.asPattern(q).rev() : P.asPattern(p).rev()),
};

// ---- the code ----

// The code with every "double-quoted" string (and `backtick` string without ${}) wrapped so the pattern language knows where
// it is in the code: __s(at, "text") is a String object that carries `loc` (the index of its first character).
// Comments and 'single-quoted' strings are left as they are.
export function tagStrings(code) {
  let out = '', i = 0;
  while (i < code.length) {
    const c = code[i], d = code[i + 1];
    if (c === '/' && d === '/') { const j = code.indexOf('\n', i); const k = j < 0 ? code.length : j; out += code.slice(i, k); i = k; continue; }
    if (c === '/' && d === '*') { const j = code.indexOf('*/', i + 2); const k = j < 0 ? code.length : j + 2; out += code.slice(i, k); i = k; continue; }
    if (c === '"' || c === '`' || c === "'") {
      let j = i + 1;
      while (j < code.length && code[j] !== c && code[j] !== '\n') j += code[j] === '\\' ? 2 : 1;
      const literal = code.slice(i, j + 1);
      if (c === "'" || (c === '`' && literal.includes('${')) || literal.includes('\\')) out += literal;
      else out += `__s(${i + 1},${literal})`;
      i = j + 1;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

const tagged = (at, text) => { const s = new String(text); s.loc = at; return s; };   // eslint-disable-line no-new-wrappers

// The names a piece of code declares at its top level (const, let, var at the start of a line).
export function declaredNames(code) {
  const names = [];
  for (const m of blankComments(code).matchAll(/^[ \t]*(?:const|let|var)[ \t]+([A-Za-z_$][\w$]*)[ \t]*=/gm)) if (!names.includes(m[1])) names.push(m[1]);
  return names;
}

// The code with its comments as spaces, every other character in its place: a const that is commented out is none.
function blankComments(code) {
  return code.replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, part => (part[0] === '/' ? part.replace(/[^\n]/g, ' ') : part));
}

// The 1-based line of an error thrown from code made by new Function, or null.
function errorLine(err) {
  const m = /<anonymous>:(\d+):\d+/.exec(String(err?.stack ?? ''));
  return m ? Math.max(1, Number(m[1]) - 3) : null;   // (the function header takes two lines, "use strict" one)
}

// Where each track's statement sits in the code (its first and last line, 1-based), for colouring it in the editor.
function statementLines(code, name) {
  const lines = blankComments(code).split('\n'), written = code.split('\n');
  const first = lines.findIndex(l => new RegExp(`^[ \\t]*(?:const|let|var)[ \\t]+${name.replace(/\$/g, '\\$')}[ \\t]*=`).test(l));
  if (first < 0) return null;
  let last = first;
  for (let k = first + 1; k < lines.length; k++) {
    if (/^[ \t]*(?:const|let|var)[ \t]/.test(lines[k]) || !written[k].trim()) break;   // (a line commented out inside the statement does not end it)
    last = k;
  }
  return [first + 1, last + 1];
}

// Runs a clip's code: { tracks: [{ name, muted, lines, pattern }], error: null | { message, line } }.
// A track is a const holding a pattern; its name starting with _ mutes it.
export function evaluate(code) {
  const names = declaredNames(code);
  const ownChords = new Map();   // name -> OwnChord, filled once the code has run
  const lib = { ...LIBRARY, chord: chordPattern(ownChords), __s: tagged };
  if (names.includes('notes')) delete lib.notes;   // (clips older than notes() may have a const of that name)
  let scope;
  try {
    const run = new Function(...Object.keys(lib), `"use strict";\n${tagStrings(code)}\n;return { ${names.join(', ')} };`);   // eslint-disable-line no-new-func
    scope = run(...Object.values(lib));
  } catch (err) {
    return { tracks: [], error: { message: String(err?.message ?? err), line: errorLine(err) } };
  }
  const tracks = [];
  for (const name of names) {
    const value = scope[name];
    if (value instanceof OwnChord) { value.name = name; ownChords.set(name, value); }
    if (!(value instanceof P.Pattern)) continue;
    tracks.push({ name, muted: name.startsWith('_'), lines: statementLines(code, name), pattern: value });
  }
  return { tracks, error: null };
}

// ---- events ----

// What a clip plays over `ticks` ticks from its start (one cycle is `barTicks` ticks): notes, their ends, parameter changes.
// `resolve(machine, name)` gives { slot, min, max } for a parameter ("cutoff" or "filt1.cutoff") of a machine, or throws;
// `machines` is the set of machine ids there are. Returns { events, steps, problems } with events sorted by time:
//   { at, type: 'on' | 'off' | 'param', machine, note, vel, track, slot, value, name } (`name`: the parameter's, as the code has it)
// and steps (for the editor): { track, at, end, locs } with `at` and `end` in ticks, and for a step that plays also
// { machine, notes, off, vel, chord } (`off`: when it is let go; `chord`: its name as written).
export function clipEvents(tracks, { ticks, barTicks, machines, resolve, limit = 50000 }) {
  const events = [], steps = [], problems = [];
  const cycles = ticks / barTicks;
  P.setTicksPerCycle(barTicks);
  tracks.forEach((track, t) => {
    if (track.muted) return;
    let haps;
    try { haps = track.pattern.onsets(0, cycles); } catch (err) { problems.push({ track: track.name, line: track.lines?.[0] ?? null, message: String(err?.message ?? err) }); return; }
    const signals = new Map();   // the parameters this track moves with a signal: read again every tick while an event of it sounds
    for (const h of haps) {
      const v = h.value && typeof h.value === 'object' ? h.value : { s: String(h.value) };
      const at = h.whole[0] * barTicks, end = h.whole[1] * barTicks;
      if (at >= ticks) continue;
      const step = { track: t, at, end, locs: h.locs };
      steps.push(step);
      const machine = v.s;
      if (!machine) { problem(track, 'plays no machine: add .sound("name of a machine")'); continue; }
      if (!machines.has(machine)) { problem(track, `"${machine}" is not a machine in this song`); continue; }
      for (const [key, value] of Object.entries(v)) {
        if (!key.startsWith('p:')) continue;
        const name = key.slice(2);
        let target;
        try { target = resolve(machine, name); } catch (err) { problem(track, err.message); continue; }
        const sig = v[`~${key}`];
        if (sig) signals.set(`${machine}\u0000${name}`, { target, sig, name, spans: [...(signals.get(`${machine}\u0000${name}`)?.spans ?? []), [at, end]] });
        events.push({ at, type: 'param', machine, slot: target.slot, value: clamp(Number(value), target.min, target.max), track: t, name });
      }
      const notes = Array.isArray(v.notes) ? v.notes : [v.note ?? 60];
      const vel = Math.max(0, Math.min(1, (v.velocity ?? 1) * (v.gain ?? 1)));
      const length = Math.max(0.05, v.dur !== undefined ? Number(v.dur) || 0 : (end - at) * (v.hold ?? 1));
      Object.assign(step, { machine, notes: [], off: Math.min(ticks, at + length), vel, ...(v.chord ? { chord: v.chord } : {}) });
      for (const n0 of notes) {
        const note = Math.round(Number(n0) + Number(v.transpose ?? 0));
        if (!Number.isFinite(note) || note < 0 || note > 127) { problem(track, `note ${n0} is out of range`); continue; }
        step.notes.push(note);
        events.push({ at, type: 'on', machine, note, vel, track: t });
        events.push({ at: Math.min(ticks, at + length), type: 'off', machine, note, track: t });
      }
      if (events.length > limit) { problem(track, `more than ${limit} events in one clip: make it shorter or simpler`); break; }
    }
    for (const { target, sig, name, spans } of signals.values()) {   // a signal moves its parameter every tick while the track's events sound
      for (const [a, b] of spans) for (let k = Math.ceil(a + 1e-6); k < Math.min(b, ticks); k++) {
        const x = sig.valueAt(k / barTicks);
        if (x !== undefined) events.push({ at: k, type: 'param', slot: target.slot, value: clamp(Number(x), target.min, target.max), track: t, name });
      }
    }
  });
  // (offs first at the same moment, so a note repeated at once is let go before it starts again; params before notes)
  const order = { off: 0, param: 1, on: 2 };
  events.sort((a, b) => a.at - b.at || order[a.type] - order[b.type]);
  return { events, steps, problems };

  function problem(track, message) { if (!problems.some(p => p.track === track.name && p.message === message)) problems.push({ track: track.name, line: track.lines?.[0] ?? null, message }); }
}
const clamp = (x, lo, hi) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo);

// A clip from code to events in one go: { events, steps, error, problems, tracks: [{ name, lines, muted }] }.
export function compileClip(code, options) {
  const { tracks, error } = evaluate(code);
  if (error) return { events: [], steps: [], error, problems: [], tracks: [] };
  const { events, steps, problems } = clipEvents(tracks, options);
  return { events, steps, error: null, problems, tracks: tracks.map(({ name, lines, muted }) => ({ name, lines, muted })) };
}
