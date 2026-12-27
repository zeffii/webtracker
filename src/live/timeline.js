// What a clip of code plays, laid out as a timeline: a row for each track (one per machine when a track plays several), a block for
// each note, as long as the note is held. The notes of a chord share the chord's own colour, in every track that plays that chord
// (an arpeggio too); everything else has its track's colour, the one its code has in the editor. Under a track's notes, a row for each
// parameter it moves, as a curve over the values it goes through.
//
// Pure functions, no page: the web app draws the result on a canvas (timelineview.js), the native app with its own drawing.

export const TRACK_HEX = ['#e8c547', '#8fd14f', '#3fc9b0', '#4aa8f0', '#f0a050', '#b8c4d0', '#f06a6a', '#6f94d2'];   // (index.html's .lv-t0 to .lv-t7)

// The nth chord's colour: each a golden step round the colour wheel from the last, so neighbours in a progression look different. The wheel
// goes from red (355) round to blue (265): purple and pink are left out.
export function chordHex(n) {
  const h = (355 + (0.778 + n * 0.618034) % 1 * 270) % 360, s = 0.62, l = 0.64, a = s * Math.min(l, 1 - l);
  const channel = k => { const x = (k + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(x - 3, 9 - x, 1)))).toString(16).padStart(2, '0'); };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

// steps, tracks, events: what compileClip gives. Returns { rows }, a row being
//   { label, track, muted, lo, hi, chords, blocks: [{ at, end, notes, vel, colour, chord, locs }] }
// with `at` and `end` in ticks from the clip's start, lo and hi the row's lowest and highest note, `chords` whether it plays whole chords,
// `locs` where in the code the block comes from ([[from, to]]); or, for a parameter that moves,
//   { label, track, lo, hi, colour, points: [[at, value]], blocks: [] }
// with lo and hi the least and most of its values (a value holds until the next point).
export function timeline({ steps = [], tracks = [], events = [] }) {
  const colourOf = new Map();   // a chord as it is written -> its colour
  const chordColour = name => { if (!colourOf.has(name)) colourOf.set(name, chordHex(colourOf.size)); return colourOf.get(name); };
  const rows = [];
  tracks.forEach((track, t) => {
    const played = steps.filter(s => s.track === t && s.notes?.length);
    const machines = [...new Set(played.map(s => s.machine))];
    if (!machines.length) { if (track.muted) rows.push({ label: track.name, track: t, muted: true, lo: 0, hi: 0, chords: false, blocks: [] }); return; }
    for (const machine of machines) {
      const blocks = played.filter(s => s.machine === machine)
        .map(s => ({ at: s.at, end: s.off, notes: s.notes, vel: s.vel, colour: s.chord ? chordColour(s.chord) : TRACK_HEX[t % TRACK_HEX.length], chord: s.chord ?? '', locs: s.locs ?? [] }));
      const notes = blocks.flatMap(b => b.notes);
      rows.push({
        label: machines.length > 1 ? `${track.name} ${machine}` : track.name, track: t, muted: false,
        lo: notes.reduce((a, b) => Math.min(a, b)), hi: notes.reduce((a, b) => Math.max(a, b)),
        chords: blocks.some(b => b.chord && b.notes.length > 1), blocks,
      });
    }
    rows.push(...curves(events.filter(e => e.type === 'param' && e.track === t), t));
  });
  return { rows };
}

// A track's parameter changes as rows, those that stay at one value left out.
function curves(changes, track) {
  const byName = new Map();
  for (const { name, at, value } of changes) {
    const points = byName.get(name) ?? [];
    if (points.at(-1)?.[0] === at) points.at(-1)[1] = value;   // (the last one set at a moment counts)
    else if (points.at(-1)?.[1] !== value) points.push([at, value]);
    byName.set(name, points);
  }
  return [...byName].filter(([, points]) => points.length > 1).map(([name, points]) => {
    const values = points.map(([, v]) => v);
    return { label: name, track, muted: false, chords: false, blocks: [], colour: TRACK_HEX[track % TRACK_HEX.length], points, lo: values.reduce((a, b) => Math.min(a, b)), hi: values.reduce((a, b) => Math.max(a, b)) };
  });
}

// A value in a few characters: 1400, 63.5, 0.25.
export const tidyValue = v => String(Math.abs(v) >= 100 ? Math.round(v) : Math.abs(v) < 0.001 ? 0 : Number(v.toPrecision(3)));

// A curve's corners as [at, height] (0 the least value, 1 the most) up to `ticks`: level until the next point, or straight to it where the
// points are a tick apart (a wave is read every tick).
export function curveLine({ points, lo, hi }, ticks) {
  const height = v => (hi > lo ? (v - lo) / (hi - lo) : 0.5), out = [];
  points.forEach(([at, v], i) => {
    if (i && at - points[i - 1][0] > 1.01) out.push([at, height(points[i - 1][1])]);
    out.push([at, height(v)]);
  });
  out.push([ticks, height(points.at(-1)[1])]);
  return out;
}

// What a curve's row says at a moment: "cutoff  1400   bar 2, beat 1".
export function describeCurve(row, at, { barTicks, beatTicks }) {
  const point = row.points.findLast(([t]) => t <= at);
  return point ? `${row.label}  ${tidyValue(point[1])}   bar ${Math.floor(at / barTicks)}, beat ${Math.floor(at % barTicks / beatTicks) + 1}` : row.label;
}

// How tall each row is, to fit `room` pixels: a row with one pitch is one line, one with several is three (and a line more for the chords' names),
// a parameter's curve one and a half.
export function rowHeights(rows, room, line = 16) {
  const lines = rows.map(r => (r.points ? 1.5 : r.lo === r.hi ? 1 : 3) + (r.chords ? 0.7 : 0));
  const unit = Math.min(line, room / Math.max(1, lines.reduce((a, b) => a + b, 0)));
  return lines.map(n => n * unit);
}

const NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];
const noteName = n => `${NAMES[n % 12]}${Math.floor(n / 12) - 1}`;

// What a block is, in a line: "pad  C3:m9  C-3 D#3 G-3   bar 0, beat 1   4 beats"
export function describe(row, block, { barTicks, beatTicks }) {
  const beat = block.at % barTicks / beatTicks + 1, long = (block.end - block.at) / beatTicks, tidy = x => String(Math.round(x * 100) / 100);
  const pitch = row.lo === row.hi ? '' : `  ${block.notes.map(noteName).join(' ')}`;
  return `${row.label}${block.chord ? `  ${block.chord}` : ''}${pitch}   bar ${Math.floor(block.at / barTicks)}, beat ${tidy(beat)}   ${tidy(long)} beat${tidy(long) === '1' ? '' : 's'} long`;
}
