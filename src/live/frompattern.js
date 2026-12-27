// A pattern of the grid as code: the notes, velocities and parameters of a pattern's columns written in the pattern language, so
// they can be pasted into a code lane. What the code plays is what the pattern plays, tick for tick (test/smoke.mjs compiles it
// back and compares).
//
// How: each note column becomes a list of notes with a start and an end. A bar of them is written as the shortest string found
// (writeCycle), the bars go between < >, and columns that play the same rhythm together become one track of chords.
//
// Pure functions, no page: the web app and the native app (through native.js) show the result.
import { LIBRARY, chordNotes } from './compile.js';
import { Pattern } from './pattern.js';
import { prefersFlats } from '../seq/chords.js';

const blank = token => !token || /^\.+$/.test(token);
const SHARPS = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
const FLATS = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
const CELL_NOTES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];
const CHORD_TYPES = ['maj', 'm', '7', 'maj7', 'm7', '6', 'm6', 'sus2', 'sus4', '7sus4', 'dim', 'dim7', 'm7b5', 'aug', 'add9', 'm(add9)', '9', 'm9', 'maj9', '9sus4', '11', 'm11', 'maj11', '13', 'm13', 'maj13']
  .filter(type => /^\w+$/.test(type));   // (a step can hold no brackets)
const DEFAULT_NOTE = 60;   // what s("kick") plays
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// ---- reading the cells ----

// A note cell: a MIDI note, 'end' (a note off or cut), or null.
function noteOf(token, column) {
  if (blank(token)) return null;
  if (column.rel) { const v = parseInt(token, 16); return v === 0 ? 'end' : Math.max(0, Math.min(127, column.root + v - 0x80)); }   // (as cells.js relativeNote)
  if (token === '===' || token === '^^^') return 'end';
  return (Number(token[2]) + 1) * 12 + CELL_NOTES.indexOf(token.slice(0, 2));
}

// The notes of one note or trigger column: [{ at, end, note, vel }] with vel in 0 to 255 (a trigger's in 0 to 15 steps, scaled).
function columnNotes(rows, columns, ci) {
  const column = columns[ci], velocity = columns.findIndex(c => c.kind === 'vel' && c.nc === column.nc && (c.machine ?? '') === (column.machine ?? ''));
  const notes = [];
  let vel = 1, open = null;
  const close = at => { if (open) { open.end = at; notes.push(open); open = null; } };
  rows.forEach((row, at) => {
    if (column.kind === 'trig') {
      const hit = blank(row[ci]) ? 0 : parseInt(row[ci], 16);
      if (hit > 0) { close(at); open = { at, note: column.note, vel: shortest(hit / 15, v => Math.round(v * 15) === hit) }; }
      return;
    }
    if (velocity >= 0 && !blank(row[velocity])) { const v = parseInt(row[velocity], 16); vel = shortest(v / 255, x => Math.round(x * 255) === v); }
    const note = noteOf(row[ci], column);
    if (note === null) return;
    close(at);
    if (note !== 'end') open = { at, note, vel };
  });
  const rings = !!open;
  close(rows.length);
  return { notes, rings };
}

// A number with as few digits as still make the same cell.
function shortest(x, same) {
  for (let digits = 1; digits < 9; digits++) { const v = Number(x.toPrecision(digits)); if (same(v)) return v; }
  return x;
}

// What a parameter column's cells set: [{ at, value }].
function columnValues(rows, column, ci) {
  const { min, max, denom } = column, log = column.log && min > 0;
  const cellOf = v => Math.round((column.int ? v - min : log ? Math.log(v / min) / Math.log(max / min) * denom : (v - min) / (max - min) * denom));
  const out = [];
  rows.forEach((row, at) => {
    if (blank(row[ci])) return;
    const raw = parseInt(row[ci], 16), x = raw / denom;
    const value = column.int ? Math.min(max, min + raw) : log ? min * (max / min) ** x : min + x * (max - min);
    out.push({ at, value: column.int ? value : shortest(value, v => cellOf(v) === raw) });
  });
  return out;
}

// ---- writing strings ----

// One cycle of steps ([{ length, text }], filling it) as mini-notation: the shortest of writing it flat ("c2@3 ~") or in
// equal parts, each written the same way ("[c2 ~]*4").
function writeCycle(steps, memo = new Map()) {
  if (steps.length === 1) return steps[0].text;
  const key = steps.map(s => `${s.length} ${s.text}`).join('|');
  if (memo.has(key)) return memo.get(key);
  const unit = steps.reduce((g, s) => gcd(g, s.length), 0), total = steps.reduce((n, s) => n + s.length, 0);
  const flat = steps.map(s => widened(s.text, s.length / unit));
  let best = flat.every(t => t === flat[0]) && steps[0].length === unit ? `${flat[0]}*${flat.length}` : repeats(flat);
  const weigh = text => text.length + 0.5 * (text.match(/[[@]/g)?.length ?? 0);   // (plain steps read easier than brackets and widths)
  for (const parts of [4, 2, 3, 8, 6, 5, 7, 12, 16]) {
    const cut = total % parts ? null : cutEvery(steps, total / parts);
    if (!cut) continue;
    const texts = cut.map(part => grouped(writeCycle(part, memo)));
    const text = texts.every(t => t === texts[0]) ? `${/\*\d+$/.test(texts[0]) ? `[${texts[0]}]` : texts[0]}*${parts}` : repeats(texts);
    if (weigh(text) < weigh(best)) best = text;
  }
  memo.set(key, best);
  return best;
}
const widened = (text, width) => (width === 1 ? text : text === '~' && width === 2 ? '~ ~' : `${text}@${width}`);
// A cycle's text as one step of another.
const grouped = text => (/^(\[[^[\]]*\]|[^\s[\]*!@]+)(\*\d+)?$/.test(text) ? text : `[${text}]`);
// Steps in a row, the same one several times as "x!3".
function repeats(texts) {
  const out = [];
  for (let i = 0; i < texts.length;) {
    let n = 1;
    while (texts[i + n] === texts[i]) n++;
    if (n > 1 && !texts[i].includes('~ ~') && n * (texts[i].length + 1) - 1 > texts[i].length + 2) out.push(`${texts[i]}!${n}`);
    else for (let k = 0; k < n; k++) out.push(texts[i]);
    i += n;
  }
  return out.join(' ');
}
// The steps in parts of `size`, or null when one lies across a cut.
function cutEvery(steps, size) {
  const parts = [[]];
  let room = size;
  for (const step of steps) {
    if (room === 0) { parts.push([]); room = size; }
    if (step.length > room) return null;
    parts.at(-1).push(step);
    room -= step.length;
  }
  return parts;
}

// Steps filling whole bars as { text, slow }: a cycle for each bar where no step crosses a bar line, else for each two bars, three...
// up to the whole pattern in one (`slow`: how many bars a cycle stands for).
function writeSteps(steps, barTicks) {
  const bars = steps.reduce((n, s) => n + s.length, 0) / barTicks;
  for (let size = 1; ; size++) {
    const cycles = bars % size ? null : cutEvery(steps, size * barTicks);
    if (!cycles) continue;   // (a cycle of all the bars always works)
    const texts = cycles.map(c => writeCycle(c));
    let period = 1;
    while (texts.length % period || texts.some((t, i) => t !== texts[i % period])) period++;
    return { text: period === 1 ? texts[0] : `<${repeats(texts.slice(0, period).map(grouped))}>`, slow: size };
  }
}

// Notes (their `text`) with rests between them, as steps.
function noteSteps(notes, total) {
  const steps = [];
  let at = 0;
  for (const n of notes) {
    if (n.at > at) steps.push({ length: n.at - at, text: '~' });
    steps.push({ length: n.end - n.at, text: n.text });
    at = n.end;
  }
  if (at < total) steps.push({ length: total - at, text: '~' });
  return steps;
}
// Values that hold until the next one, as steps cut at the bar lines (`changes`: [{ at, value }] by time).
function valueSteps(changes, total, barTicks) {
  const steps = [];
  const add = (from, to, text) => {
    while (from < to) { const cut = Math.min(to, (Math.floor(from / barTicks) + 1) * barTicks); steps.push({ length: cut - from, text }); from = cut; }
  };
  const real = changes.filter((c, i) => i === 0 || c.value !== changes[i - 1].value);
  add(0, real[0]?.at ?? total, '~');
  real.forEach((c, i) => add(c.at, real[i + 1]?.at ?? total, String(c.value)));
  return steps;
}
// The same as an argument: a number when it never changes, else a string.
function valueArgument(changes, total, barTicks, { held = false } = {}) {
  if (changes.every(c => c.value === changes[0].value) && (!held || changes[0].at === 0)) return String(changes[0].value);
  const { text } = writeSteps(valueSteps(changes, total, barTicks), barTicks);   // (cut at every bar line, so a cycle is a bar)
  return held ? `mini("${text}").held()` : `"${text}"`;
}

// ---- tracks ----

const plainStep = name => /^[A-Za-z_][\w#.:'^-]*$/.test(name);   // a machine's name that can stand in a string of steps
const RESERVED = /^(const|let|var|function|return|if|else|for|of|in|new|do|while|switch|case|class|this|true|false|null|undefined|default|void|with|try|catch|delete|import|export|static|yield|await|enum|super|break|continue|throw|typeof|eval|arguments)$/;
function trackName(machine, taken) {
  let name = String(machine).replace(/[^\w$]+/g, '_').replace(/^_+|_+$/g, '') || 'track';
  if (/^\d/.test(name) || RESERVED.test(name) || name in LIBRARY) name = `t_${name}`;
  let out = name;
  for (let k = 2; taken.has(out); k++) out = `${name}${k}`;
  taken.add(out);
  return out;
}

// The chord's name where one of the known types gives exactly these notes ("C3:m9"), or null.
function chordName(notes, names) {
  const root = notes[0];
  if (notes.length < 3 || root < 12) return null;
  const at = `${names[root % 12][0].toUpperCase()}${names[root % 12].slice(1)}${Math.floor(root / 12) - 1}`;
  for (const type of CHORD_TYPES) {
    try { if (sameList([...chordNotes(`${at}:${type}`)].sort((a, b) => a - b), notes)) return `${at}:${type}`; } catch { /* not a type it reads */ }
  }
  return null;
}

// The columns' notes as tracks: columns with the same rhythm and velocities play as one, in chords.
function tracksOf(rows, columns, chosen) {
  const tracks = [];
  for (const ci of chosen) {
    const { notes, rings } = columnNotes(rows, columns, ci);
    if (!notes.length) continue;
    const machine = columns[ci].machine, rhythm = `${machine} ${notes.map(n => `${n.at}-${n.end}:${n.vel}`).join(' ')}`;
    const mate = columns[ci].kind === 'note' ? tracks.find(t => t.rhythm === rhythm) : null;
    if (mate) mate.notes.forEach((n, i) => n.pitches.push(notes[i].note));
    else tracks.push({ machine, rhythm: columns[ci].kind === 'note' ? rhythm : null, rings, notes: notes.map(n => ({ ...n, pitches: [n.note] })) });
  }
  for (const t of tracks) for (const n of t.notes) n.pitches = [...new Set(n.pitches)].sort((a, b) => a - b);
  return tracks;
}

// The start of a track's code: which notes, on which machine.
function writeNotes(track, names, total, barTicks) {
  const { machine, notes } = track, ordinary = plainStep(machine);
  const spelled = p => (p < 12 ? String(p) : `${names[p % 12]}${Math.floor(p / 12) - 1}`);
  const chords = notes.map(n => chordName(n.pitches, names));
  const sound = ordinary ? `.sound("${machine}")` : `.sound(pure(${JSON.stringify(machine)}))`;
  let call = 'note', after = sound;
  if (ordinary && notes.every(n => sameList(n.pitches, [DEFAULT_NOTE]))) { call = 's'; after = ''; notes.forEach(n => { n.text = machine; }); }
  else if (chords.every(Boolean)) { call = 'chord'; notes.forEach((n, i) => { n.text = chords[i]; }); }
  else notes.forEach(n => { n.text = n.pitches.length === 1 ? spelled(n.pitches[0]) : `[${n.pitches.map(spelled).join(',')}]`; });
  const { text, slow } = writeSteps(noteSteps(notes, total), barTicks);
  return `${call}("${text}")${slow > 1 ? `.slow(${slow})` : ''}${after}`;
}

// How a parameter is named in code: .cutoff(...) or .p("filt1.cutoff", ...).
function paramCall(column, argument) {
  const { node, param } = column;
  if (!column.plain || !/^[A-Za-z][\w]*$/.test(param) || param in Pattern.prototype || param === 'query' || param === 'signal') return `.p("${column.plain ? param : `${node}.${param}`}", ${argument})`;
  return `.${param}(${argument})`;
}

// A parameter for a track: read where its notes start, or (.held()) every tick where it changes while one sounds.
function paramOnTrack(column, values, track, total, barTicks) {
  const at = tick => { let v; for (const c of values) if (c.at <= tick) v = c; return v; };
  const moving = values.some((c, i) => c.value !== values[i - 1]?.value && track.notes.some(n => c.at > n.at && c.at < n.end));
  if (moving) return paramCall(column, valueArgument(values, total, barTicks, { held: true }));
  const read = track.notes.filter(n => at(n.at)).map(n => ({ at: n.at, value: at(n.at).value }));
  if (!read.length) return '';
  return paramCall(column, valueArgument(read[0].at === track.notes[0].at ? read : values, total, barTicks));
}

// The code for some columns of a pattern.
//   rows      the pattern's rows, each a list of cells
//   columns   the lane's columns: { kind, nc, machine (what it plays), rel, root, note, node, param, plain (its bare name finds this
//             node), min, max, int, log, denom, short }
//   chosen    the columns wanted (indexes); a velocity column stands for its notes. Null: all of them.
//   barTicks  a cycle of the code
// Returns { code, remarks } (remarks: what could not be said in code, in short sentences). `code` is '' when there is nothing to say.
export function codeFromPattern({ rows: cells, columns, chosen = null, barTicks }) {
  const all = columns.map((_, i) => i), remarks = [];
  // a clip goes by whole bars: a pattern that fits a bar several times is repeated, any other is followed by a rest
  const again = barTicks % cells.length === 0 ? barTicks / cells.length : 1, rows = Array.from({ length: again }, () => cells).flat();
  const total = Math.ceil(rows.length / barTicks) * barTicks;
  if (again > 1) remarks.push(`The pattern is ${cells.length} ticks long: it is repeated to fill a bar.`);
  if (total > rows.length) remarks.push(`The pattern is ${rows.length} ticks long: a rest fills the bar up to ${total}.`);
  const wanted = new Set(chosen ?? all);
  for (const ci of [...wanted]) if (columns[ci]?.kind === 'vel') wanted.add(columns.findIndex(c => c.kind === 'note' && c.nc === columns[ci].nc && (c.machine ?? '') === (columns[ci].machine ?? '')));
  const pick = kinds => all.filter(ci => wanted.has(ci) && kinds.includes(columns[ci].kind));
  const tracks = tracksOf(rows, columns, pick(['note', 'trig']));
  const params = pick(['param']).map(ci => ({ column: columns[ci], values: columnValues(rows, columns[ci], ci) })).filter(p => p.values.length);
  const names = prefersFlats(tracks.flatMap(t => t.notes.flatMap(n => n.pitches))) ? FLATS : SHARPS;
  const used = pick(['cmd']).some(ci => rows.some(r => !blank(r[ci])));
  if (used) remarks.push('Cmd values are left out: code sets parameters by name.');
  if (!tracks.length) {   // only parameters: the calls to add to a track
    if (params.length) remarks.unshift('Add this to the end of a track: it moves while the notes of that track sound.');
    return { code: params.map(p => paramCall(p.column, valueArgument(p.values, total, barTicks, { held: true }))).join('\n'), remarks };
  }
  if (tracks.some(t => t.rings)) remarks.push('The last note stops at the end of the pattern; in the grid it rings on until the next one.');
  const taken = new Set();
  const lines = tracks.map(track => {
    const parts = [writeNotes(track, names, total, barTicks)];
    const level = valueArgument(track.notes.map(n => ({ at: n.at, value: n.vel })), total, barTicks);
    if (level !== '1') parts.push(`.velocity(${level})`);
    return { track, parts };
  });
  for (const { column, values } of params) {   // each on the track that sounds the longest of its machine's
    const sounding = t => t.notes.reduce((n, x) => n + x.end - x.at, 0);
    const mine = lines.filter(l => l.track.machine === column.machine).sort((a, b) => sounding(b.track) - sounding(a.track))[0];
    const text = mine && paramOnTrack(column, values, mine.track, total, barTicks);
    if (text) mine.parts.push(text);
  }
  const code = lines.map(({ track, parts }) => {
    const head = `const ${trackName(track.machine, taken)} = ${parts[0]}`, rest = parts.slice(1), oneLine = head + rest.join('');
    return `${oneLine.length <= 76 ? oneLine : [head, ...rest.map(p => `  ${p}`)].join('\n')};`;
  }).join('\n');
  return { code, remarks };
}
