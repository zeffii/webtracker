import { PAGE_TICKS } from '../audio/sequencer.js';
import { EMPTY, KINDS, encodeCell } from './cells.js';
import { longName, shortName } from './names.js';
import { buildAutomation } from './automation.js';
import { metaColumns } from './metacolumns.js';

// An instrument's pattern columns: note and velocity (repeated for each note column), then one column per exposed
// parameter (2hex, 4hex with bits: 16, or 1hex with bits: 4), then one CCXXYY column if the instrument
// has a command table. For the sampler the lists are fixed; for a graph instrument
// they follow whatever the graph exposes. Each column knows its first channel (ch).
export function buildColumns(instrument, def, registry, instruments = {}) {
  if (def.meta) {   // a meta machine: proxies of other instruments (a Cmd proxy is the other machine's own Cmd column)
    const cmdOf = id => buildColumns(id, instruments[id], registry, instruments).find(c => c.kind === 'cmd');
    return finishColumns(metaColumns(instrument, def, registry, instruments, cmdOf));
  }
  if (def.live) return finishColumns([{ kind: 'spacer', token: 'spacer', key: 'live', label: 'code', short: 'code', long: 'code lane: Enter edits the clip' }]);   // a code lane: one column that holds nothing (its clips are code)
  const target = (node, param) => {
    const slot = registry.slots.get(`${instrument}.${node}.${param}`);
    if (slot === undefined) throw new Error(`"${instrument}" does not expose ${node}.${param}`);
    const { min, max, int } = registry.meta[slot];
    return { slot, min, max, int };
  };
  // noteColumns pairs of note and velocity: each is one voice's worth of notes, so a chord is
  // several notes on one row. They are headed N1 V1 N2 V2 ... so that the columns are evenly wide
  // (a single pair keeps the plain Note and Vel). The first pair keeps the plain keys, so a pattern written before
  // the extra columns existed (or before the instrument was polyphonic) still loads.
  const pairs = def.noteColumns === 0 ? 0 : Math.max(1, Math.min(8, def.noteColumns ?? 1));   // none for the master lane
  const columns = [];
  for (let k = 0; k < pairs; k++) {
    columns.push({ kind: 'note', token: 'note', label: pairs > 1 ? `N${k + 1}` : 'Note', key: k ? `note:${k}` : 'note', nc: k, long: 'Note' });
    if (!def.noVel) columns.push({ kind: 'vel', token: '2hex', label: pairs > 1 ? `V${k + 1}` : 'Vel', key: k ? `vel:${k}` : 'vel', nc: k, long: 'Velocity' });   // a MOD channel has no velocity
  }
  // Trigger columns (the hi-hat's Cl and Op): one hex digit each, 1 to F the loudness of a hit. Every filled cell is a
  // note event on its own, so F F plays twice (a parameter column holding the same value would not).
  (def.triggers ?? []).forEach((t, i) => columns.push({ kind: 'trig', token: '1hex', label: t.label, key: `trig:${i}`, note: t.note ?? i, tc: i, long: t.long ?? t.label }));
  const context = new Set(def.exposed.map(e => e.node)).size > 1;   // the node's name too, when parameters of several nodes are exposed
  for (const e of def.exposed) {
    // bits: 16 is a 4hex column, 4 is a 1hex column (a toggle or an enum), otherwise 2hex.
    const token = e.bits === 16 ? '4hex' : e.bits === 4 ? '1hex' : '2hex';
    const base = `p:${e.node}.${e.param}`;
    const node = def.graph.nodes.find(n => n.id === e.node), t = target(e.node, e.param);
    columns.push({
      kind: 'param', token, label: e.label, base, key: `${base}:${token}`,
      denom: { '4hex': 65535, '1hex': 15, '2hex': 255 }[token], log: e.scale === 'log', ...t,
      long: e.long ?? `${longName(e.param)}${context ? ` · ${e.node}` : ''}`,
      node: e.node, param: e.param, type: node?.type, dflt: node?.params?.[e.param] ?? registry.values[t.slot],   // what it is without any data
    });
  }
  // Presets are recalled by command 00 (CC00XXYY, the preset's number in XXYY): each becomes the
  // slots and values to write, so the audio thread does no lookups, and the drawn curves and
  // spectra to send. Parameters that no longer exist are left out.
  const presets = (def.presets ?? []).map(p => {
    const slots = [], values = [];
    for (const [key, value] of Object.entries(p.values ?? {})) {
      const slot = registry.slots.get(`${instrument}.${key}`);
      if (slot !== undefined && Number.isFinite(value)) { slots.push(slot); values.push(value); }
    }
    const msgs = Object.entries(p.data ?? {}).flatMap(([node, d]) => Object.entries(d).map(([type, points]) => ({ node, msg: { type, points } })));
    return { id: p.id, name: p.name ?? '', node: p.node ?? null, slots, values, msgs };
  });
  if (def.commands?.length || presets.length) {
    columns.push({
      kind: 'cmd', token: 'cmd', label: 'Cmd', key: 'cmd', long: 'Command',
      groups: Object.fromEntries(Object.entries(def.commandGroups ?? {}).map(([bit, names]) => [bit, names.flatMap(n => {
        const slot = registry.slots.get(`${instrument}.sampler.${n}`);
        return slot === undefined ? [] : [{ slot, value: def.graph.nodes.find(k => k.id === 'sampler')?.params?.[n] ?? registry.values[slot] }];
      })])),
      commands: (def.commands ?? []).map(c => c.reset || c.setting ? { id: c.id, slot: -1, reset: c.reset ?? 0, setting: c.setting ?? '', min: 0, max: 0, name: c.setting ? `${c.setting} settings` : 'reset' } : ({
        id: c.id, log: c.scale === 'log', ...(Number.isFinite(c.fixed) ? { fixed: c.fixed } : {}), ...target(c.node, c.param),
        name: `${longName(c.param)}${context ? ` · ${c.node}` : ''}`, type: def.graph.nodes.find(n => n.id === c.node)?.type, param: c.param, node: c.node,
      })),
      presets,
    });
  }
  return finishColumns(columns);
}

// The header text of each column (the label squeezed to the cell's width, and different from the others in the lane; a header that was
// given stays as it is) and where each column starts in the lane's channels.
function finishColumns(columns) {
  const taken = new Set();
  for (const c of columns) {
    if (c.short === undefined) {
      const width = KINDS[c.token].width;
      let short = shortName(c.label, width);
      if (taken.has(short)) short = c.label.slice(0, width).toLowerCase();
      c.short = short;
    }
    taken.add(c.short);
  }
  let ch = 0;
  for (const c of columns) { c.ch = ch; ch += KINDS[c.token].channels; }
  return columns;
}

export const channelCount = columns => columns.reduce((n, c) => n + KINDS[c.token].channels, 0);

// Pattern text: one row per line, cells separated by spaces, one cell per column.
// Missing cells at the end of a row are empty, so a pattern written before a column
// existed still loads.
export function parsePattern(text, columns) {
  const rows = text.trim().split('\n').map((line, i) => {
    const cells = line.trim().split(/\s+/);
    if (cells.length > columns.length) {
      throw new Error(`pattern row ${i}: ${cells.length} cells but only ${columns.length} columns`);
    }
    while (cells.length < columns.length) cells.push(KINDS[columns[cells.length].token].blank);
    cells.forEach((cell, c) => encodeCell(cell, columns[c].token));   // validates
    return cells;
  });
  return { length: rows.length, rows };
}

// Placements become one row of tokens per tick. Patterns are opaque overlays: a
// placement that starts later overwrites the ticks it covers, and the pattern
// underneath carries on after it ends. A pattern is either { text } or parsed
// { length, rows }.
export function flattenLane(lane, columns, length) {
  const blank = columns.map(c => KINDS[c.token].blank);
  const rows = Array.from({ length }, () => blank);
  const parsed = {};
  for (const [puid, p] of Object.entries(lane.patterns)) parsed[puid] = p.rows ? p : parsePattern(p.text, columns);
  for (const pl of [...lane.placements].sort((a, b) => a.start - b.start)) {
    const pat = parsed[pl.puid];
    if (!pat) throw new Error(`lane "${lane.id}": unknown pattern "${pl.puid}"`);
    const n = Math.min(pl.length, pat.length);
    for (let t = 0; t < n && pl.start + t < length; t++) rows[pl.start + t] = pat.rows[t];
  }
  return rows;
}

// Overwrites every tick in place, so a lane that is playing never sees a tick
// cleared and refilled.
export function writePages(rows, columns, pages) {
  const channels = channelCount(columns);
  rows.forEach((cells, tick) => {
    const page = pages[(tick / PAGE_TICKS) | 0], base = (tick % PAGE_TICKS) * channels;
    cells.forEach((cell, c) => {
      encodeCell(cell, columns[c].token).forEach((v, i) => { page[base + columns[c].ch + i] = v; });
    });
  });
}

// Rows of tokens -> pages of floats on shared memory. A placement that crosses a
// page boundary needs no special case: the tick index picks the page.
export function buildPages(rows, columns) {
  const channels = channelCount(columns);
  const count = Math.max(1, Math.ceil(rows.length / PAGE_TICKS));
  const pages = Array.from({ length: count },
    () => new Float32Array(new SharedArrayBuffer(PAGE_TICKS * channels * 4)).fill(EMPTY));
  writePages(rows, columns, pages);
  return pages;
}

// Instruments must already be compiled so their parameter slots exist. The lanes
// A lane's mutes are the ticks where it flips between playing and muted: the first flip mutes it,
// the next unmutes it, and so on. A lane can also be silenced as a whole, which wins over the flips.
// The mask says, for each tick, whether the lane is muted: 0 plays, 1 muted by the flips, 2 silenced.
// Bit 4 marks a tick where the lane's notes are let go (a note-off marker, for the end of a pattern that has none of its own).
// It is shared memory, so the sequencer reads what an edit writes.
export function writeMask(lane, length) {
  lane.mask ??= new Uint8Array(new SharedArrayBuffer(Math.max(1, length)));
  lane.mask.fill(0);
  if (lane.silenced) lane.mask.fill(2);
  else if (lane.soloMuted) lane.mask.fill(3);   // 3: let go because another lane is soloed (not saved, not drawn as muted)
  else {
    const flips = [...(lane.mutes ?? [])].sort((a, b) => a - b);
    for (let i = 0; i < flips.length; i += 2) lane.mask.fill(1, Math.max(0, flips[i]), Math.min(length, flips[i + 1] ?? length));
  }
  for (const t of lane.offs ?? []) if (t >= 0 && t < length) lane.mask[t] |= 4;
}

// A lane never has two patterns starting on the same tick: when loaded data has them, the first one
// in the list stays (the one placementAt already preferred) and the others are dropped.
export function uniqueStarts(placements) {
  const seen = new Set();
  return placements.filter(p => (seen.has(p.start) ? false : (seen.add(p.start), true)));
}

// returned are working copies (parsed patterns, placements, flattened rows, pages)
// that the editor changes; the song description itself is left alone.
export function prepareSong(song, instruments, registry) {
  return song.lanes.map(src => {
    const columns = buildColumns(src.instrument, instruments[src.instrument], registry, instruments);
    const taken = new Set(Object.values(src.patterns).map(p => p.index).filter(i => i !== undefined));
    const lane = {
      id: src.id,
      instrument: src.instrument,
      columns,
      patterns: Object.fromEntries(Object.entries(src.patterns).map(([puid, p]) => {
        let index = p.index;   // shorthand 0..255, kept once assigned; lowest free one otherwise
        if (index === undefined) {
          index = 0;
          while (taken.has(index)) index++;
          taken.add(index);
        }
        if (instruments[src.instrument]?.live) return [puid, liveClip(p, index, puid)];   // a code lane: a clip of code
        return [puid, { name: p.name ?? puid, index, ...(p.color !== undefined ? { color: p.color } : {}), ...parsePattern(p.text, columns) }];
      })),
      placements: uniqueStarts(src.placements.map(p => ({ ...p }))),
      mutes: [...(src.mutes ?? [])].filter(t => t < song.length).sort((a, b) => a - b),
      offs: [...(src.offs ?? [])].filter(t => t < song.length).sort((a, b) => a - b),
      silenced: src.silenced === true,
      curves: structuredClone(src.curves ?? []),
      ...(instruments[src.instrument]?.live ? { liveLane: true } : {}),   // a code lane (src/live/)
    };
    lane.rows = flattenLane(lane, columns, song.length);
    lane.pages = buildPages(lane.rows, columns);
    writeMask(lane, song.length);
    buildAutomation(lane, registry, song.length);
    return lane;
  });
}

// A code lane's clip as the editor keeps it: its code, and one row per tick holding only the lane's spacer (so the arrangement and the
// grid can treat it as a pattern).
export function liveClip(p, index, puid) {
  const length = Math.max(1, Math.round(Number(p.length ?? p.rows?.length) || 64));
  return { name: p.name ?? puid, index, ...(p.color !== undefined ? { color: p.color } : {}), code: String(p.code ?? ''), length, rows: Array.from({ length }, () => ['|']) };
}

// A cell moved to a column of another width for the same parameter keeps its meaning:
// a whole-number parameter keeps its number, any other keeps its place in the range.
function convertCell(token, from, to) {
  if (token === KINDS[from.token].blank || from.token === 'note' || to.token === 'note') return KINDS[to.token].blank;   // (a note and a relative note are not the same cell)
  const n = parseInt(token, 16), digits = KINDS[to.token].width;
  const value = to.int ? Math.min(n, 16 ** digits - 1) : Math.round(n / from.denom * to.denom);
  return value.toString(16).toUpperCase().padStart(digits, '0');
}

// After an instrument's graph or exposed parameters change, rebuilds the columns of its
// lanes. Cells follow their column by key, and by parameter when only the width changed
// (they are converted); a column that is new starts empty and one that is gone loses its
// cells. Returns the lanes that changed, with new pages.
export function rebuildInstrumentLanes(lanes, song, instruments, registry, instrumentId) {
  const changed = [];
  for (const lane of lanes) {
    const metaOf = instruments[lane.instrument]?.meta?.columns?.some(c => c.instrument === instrumentId);   // a meta machine that plays it
    if (lane.instrument !== instrumentId && !metaOf) continue;
    const columns = buildColumns(lane.instrument, instruments[lane.instrument], registry, instruments);
    const from = columns.map(c => {
      let i = lane.columns.findIndex(o => o.key === c.key);
      if (i >= 0) return { i };
      i = c.base ? lane.columns.findIndex(o => o.base === c.base) : -1;
      return i >= 0 ? { i, convert: lane.columns[i] } : null;
    });
    for (const pat of Object.values(lane.patterns)) {
      pat.rows = pat.rows.map(row => columns.map((c, k) => {
        const f = from[k];
        if (!f) return KINDS[c.token].blank;
        return f.convert ? convertCell(row[f.i], f.convert, c) : row[f.i];
      }));
    }
    lane.columns = columns;
    lane.rows = flattenLane(lane, columns, song.length);
    lane.pages = buildPages(lane.rows, columns);
    buildAutomation(lane, registry, song.length);
    changed.push(lane);
  }
  return changed;
}

// A new empty lane for an instrument (which must already be compiled).
export function createLane(id, instrumentId, instruments, registry, length) {
  const columns = buildColumns(instrumentId, instruments[instrumentId], registry, instruments);
  const lane = { id, instrument: instrumentId, columns, patterns: {}, placements: [], mutes: [], offs: [], curves: [], ...(instruments[instrumentId]?.live ? { liveLane: true } : {}) };
  lane.rows = flattenLane(lane, columns, length);
  lane.pages = buildPages(lane.rows, columns);
  writeMask(lane, length);
  lane.auto = [];
  buildAutomation(lane, registry, length);   // so the lane lists the parameters a curve can move (right-click, Add automation curve) from the start, not only after the project is reloaded
  return lane;
}
