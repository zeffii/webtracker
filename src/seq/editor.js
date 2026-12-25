import * as ops from './edit.js';
import { MAX_SONG } from '../project/ops.js';
import { followPins, rebake, spans } from './automation.js';

// Every change to patterns and placements goes through the editor, which keeps a
// capped undo stack of labelled entries (it doubles as a recent-changes log) and one
// waypoint to restore all the way back to. Snapshots are whole copies of each lane's
// patterns and placements, which is small and keeps undo simple.
// Patterns start on a multiple of this many ticks (one row of the arrangement), so a start given
// anywhere inside a row means that row's start.
export const START_GRID = 16;
const snap = tick => Math.floor(tick / START_GRID) * START_GRID;

// The song grows by whole chunks of this many ticks when something is put past its end.
export const GROW = 64;

// `onLength(n)` is told when the song's length changes (an edit past the end grew it, or an undo took it back), after the lanes
// have been laid out again for it, so the audio thread and the views can follow.
export function createEditor(lanes, startLength, { limit = 20, onLength = () => {} } = {}) {
  let length = startLength;
  const undoStack = [], redoStack = [];
  let waypoint = null, lastKey = null;

  // a state is the song's length and, for each lane, its patterns, placements and markers
  const snapshot = () => ({ length, lanes: lanes.map(l => structuredClone({ patterns: l.patterns, placements: l.placements, mutes: l.mutes ?? [], offs: l.offs ?? [], curves: l.curves ?? [] })) });
  const restore = state => {
    const resized = state.length !== length;
    length = state.length;
    state.lanes.forEach((s, i) => {
      lanes[i].patterns = structuredClone(s.patterns);
      lanes[i].placements = structuredClone(s.placements);
      lanes[i].mutes = [...s.mutes];
      lanes[i].offs = [...(s.offs ?? [])];
      lanes[i].curves = structuredClone(s.curves ?? []);
      if (resized) ops.resize(lanes[i], length); else ops.refresh(lanes[i], length);
    });
    if (resized) onLength(length);
  };

  // The song's end moves out to the chunk that holds `tick` (the last tick of what is being put there). Part of the edit that asks for it,
  // so one undo takes both back. Returns whether the song grew.
  const growTo = tick => {
    if (tick < length) return false;
    const want = Math.min(MAX_SONG, Math.ceil((tick + 1) / GROW) * GROW);
    if (want <= length) return false;
    length = want;
    lanes.forEach(l => ops.resize(l, length));
    onLength(length);
    return true;
  };

  // Runs an edit; records an undo entry only if it changed something. Repeated edits
  // with the same key (typing into one cell) share one entry.
  const change = (label, key, fn) => {
    const before = snapshot(), was = lanes.map(spans);
    const result = fn();
    if (!result) {
      if (length !== before.length) restore(before);   // nothing was done, so the song does not stay longer
      return result;
    }
    // anchors pinned to a pattern edge go with it; the ones whose pattern is gone let go (the curve itself does not change)
    api.freed = 0;
    lanes.forEach((l, i) => {
      if (!l.curves?.some(c => c.pts.some(p => p.pin))) return;
      api.freed += followPins(l.curves, was[i], spans(l));
      rebake(l, length);
    });
    if (key === null || key !== lastKey) {
      undoStack.push({ label, state: before });
      if (undoStack.length > limit) undoStack.shift();
    }
    lastKey = key;
    redoStack.length = 0;
    return result;
  };

  const step = (from, to) => {
    const entry = from.pop();
    if (!entry) return null;
    to.push({ label: entry.label, state: snapshot() });
    restore(entry.state);
    lastKey = null;
    return entry.label;
  };

  const at = li => lanes[li];
  const api = {
    length: () => length,
    // The song reaches at least tick (a loop point, say, set past the end): an edit of its own.
    extendTo: tick => change('extend song', null, () => growTo(tick)),
    freed: 0,   // how many curve pins the last edit let go of
    // A change to one lane's curves: fn(lane) edits lane.curves and returns whether it changed anything. Returns whether the
    // set of running curves changed (then the audio thread needs the lane again), or null.
    curve: (li, label, key, fn) => {
      let shape = false;
      const done = change(label, key, () => { const r = fn(at(li)); if (r) shape = rebake(at(li), length) || 'same'; return r; });
      return done ? shape : null;
    },
    setCell: (li, tick, col, token) => change('edit cell', `${li}:${tick}:${col}`, () => ops.setCell(at(li), length, tick, col, token)),
    setPatternRows: (li, puid, rows) => change('replace pattern', null, () => ops.setPatternRows(at(li), length, puid, rows)),
    addPatternCopy: (li, rows, name) => change('new pattern', null, () => ops.addPatternCopy(at(li), length, rows, name)),
    setCells: (li, items, label = 'edit cells', key = null) => change(label, key, () => ops.setCells(at(li), length, items)),
    insertPattern: (li, tick, { overlay = false, rows = 16 } = {}) => change('insert pattern', null, () => { growTo(snap(tick) + rows - 1); return ops.insertPattern(at(li), length, snap(tick), rows, overlay); }),
    placePattern: (li, tick, puid) => change('place pattern', null, () => { growTo(snap(tick) + (at(li).patterns[puid]?.length ?? 16) - 1); return ops.placePattern(at(li), length, snap(tick), puid); }),
    // A new pattern of `rows` rows at the tick (snapped to a row of the arrangement) with cells written into it: items are
    // { tick, col, token } with the tick counted from the pattern's start. Returns the pattern's puid, or null when one already starts there.
    // name(index, names), when given, names the new pattern from its index and the names of the lane's other patterns.
    transcribe: (li, tick, rows, items, label = 'detect chords', name = null) => change(label, null, () => {
      const base = snap(tick), puid = ops.insertPattern(at(li), length, base, rows);
      if (puid === null) return null;
      if (name) { const pats = at(li).patterns, others = Object.entries(pats).filter(([k]) => k !== puid).map(([, p]) => p.name); pats[puid].name = name(pats[puid].index, others); }
      ops.setCells(at(li), length, items.map(i => ({ ...i, tick: i.tick + base })));
      return puid;
    }),
    clone: (li, tick) => change('clone pattern', null, () => ops.clonePlacement(at(li), length, tick)),
    slice: (li, tick) => change('slice pattern', null, () => ops.slicePlacement(at(li), length, tick)),
    resize: (li, tick, delta) => change(delta > 0 ? 'extend pattern' : 'shrink pattern', null, () => ops.resizePlacement(at(li), length, tick, delta)),
    // The pattern itself `rows` long, with its placements (see edit.js setPatternLength).
    patternLength: (li, puid, rows) => change('pattern length', null, () => ops.setPatternLength(at(li), length, puid, rows)),
    move: (li, tick, delta) => change('move pattern', null, () => ops.movePlacement(at(li), length, tick, delta)),
    // Silences or restores the whole lane. A performance switch, not an edit: it is not undone.
    // Solo on or off for a lane; the others are silenced while any lane is soloed.
    solo: li => { const l = at(li); if (l.instrument === 'master') return null; l.solo = !l.solo; ops.applySolo(lanes, length); return l.solo; },
    silence: li => { const l = at(li); l.silenced = !l.silenced; ops.refreshMask(l, length); return l.silenced; },
    color: (li, tick, delta = 1) => change('color pattern', null, () => ops.colorPattern(at(li), tick, delta)),
    // Pastes blocks of placements into lanes as one undoable edit. Each job is { li, from, to, placements }: the span of
    // time it takes over, and what goes there ({ start, length } with either a `puid` of that lane's own, or a `pattern` and
    // a `key` naming it, which is copied into the lane once however many placements use it).
    placeBlocks: (jobs, label = 'paste') => change(label, null, () => {
      let n = 0;
      for (const job of jobs) for (const p of job.placements) growTo(p.start + p.length - 1);   // (clearing a block does not grow the song)
      for (const job of jobs) {
        const lane = at(job.li), made = new Map();
        const placements = [];
        for (const p of job.placements) {
          let puid = p.puid;
          if (puid === undefined) {
            if (!made.has(p.key)) made.set(p.key, ops.adoptPattern(lane, p.pattern));
            puid = made.get(p.key);
            if (puid === null) continue;
          }
          placements.push({ puid, start: p.start, length: p.length });
        }
        n += ops.placeBlock(lane, length, { from: job.from, to: job.to, placements });
      }
      return n;
    }),
    // One new pattern per lane l0..l1 from everything between ticks from and to (see ops.mergeRange). Returns how many lanes changed.
    mergeRange: (l0, l1, from, to, opts) => change('merge to pattern', null, () => {
      let n = 0;
      for (let li = l0; li <= l1; li++) if (ops.mergeRange(at(li), length, from, to, opts)) n++;
      return n;
    }),
    toggleOff: (li, tick) => change('toggle note off', null, () => ops.toggleOff(at(li), length, tick)),
    toggleMute: (li, tick) => change('toggle mute', null, () => ops.toggleMute(at(li), length, tick)),
    shift: (li, tick, delta) => change(delta > 0 ? 'push patterns' : 'pull patterns', null, () => ops.shiftPlacements(at(li), length, tick, delta)),
    remove: (li, tick) => change('remove pattern', null, () => ops.removePlacement(at(li), length, tick)),

    undo: () => step(undoStack, redoStack),
    redo: () => step(redoStack, undoStack),
    setWaypoint() { waypoint = snapshot(); },
    // Restores the waypoint's state; the restore itself can be undone.
    restoreWaypoint() {
      if (!waypoint) return false;
      undoStack.push({ label: 'restore waypoint', state: snapshot() });
      if (undoStack.length > limit) undoStack.shift();
      restore(waypoint);
      redoStack.length = 0;
      lastKey = null;
      return true;
    },
    hasWaypoint: () => waypoint !== null,
    // Forgets all history. Snapshots hold rows laid out for the old columns, so this is
    // called when an instrument's columns change.
    clear() { undoStack.length = 0; redoStack.length = 0; waypoint = null; lastKey = null; },
    // Most recent first.
    log: () => undoStack.map(e => e.label).reverse(),
  };
  return api;
}
