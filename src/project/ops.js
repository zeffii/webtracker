import { MASTER, SHADER, GRAPH, newSamplerInstrument, shaderInstrument, graphInstrument, synthKinds } from '../instruments.js';
import { clampLoop } from '../seq/loop.js';
import { dropSource, renameSource } from '../graph/sidechain.js';
import { slicePlacement } from '../seq/edit.js';
import { KINDS } from '../seq/cells.js';
import { buildPages, createLane, flattenLane, writeMask } from '../seq/lane.js';

// Changes to the shape of a project: samples, instruments, lanes. Plain functions on the
// project object { song, instruments, samples, lanes } so the page and the tests share them.

// Everything a sample carries besides its audio.
export const SAMPLE_KEYS = ['loopStart', 'loopEnd', 'loopOn', 'loopXfade', 'susStart', 'susEnd', 'susOn', 'susXfade', 'pingpong', 'susPingpong', 'panOn', 'volume', 'globalVolume', 'pan', 'slices', 'ranges', 'roll', 'slot'];   // ranges: [start, end] frame pairs the range command plays, sorted by start then end   // roll: the piano roll annotation (pianoroll.js)   // slot: its place in native Wax's sample list (kept, so the numbers survive a save here)

export function uniqueId(taken, base) {
  let id = base, i = 2;
  while (taken.has(id)) id = `${base}${i++}`;
  return id;
}

// A file name made into an id: no extension, letters, digits, _ and - only.
// An all-digit id would make an object sort its keys numerically, which would break the order of
// instruments, so those get a leading underscore.
const notNumeric = id => (/^\d+$/.test(id) ? `_${id}` : id);
export const idFromName = name => notNumeric(name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 24) || 'sample');

// A typed name made into an id: letters, digits, _ and - only, trimmed, at most 24 characters.
export const cleanName = name => notNumeric(name.trim().replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24));

// The channels of a decoded audio buffer (or anything shaped like one): one for mono, the
// first two otherwise.
export function channelsOf(buffer) {
  const left = Float32Array.from(buffer.getChannelData(0));
  return buffer.numberOfChannels > 1 ? { data: left, right: Float32Array.from(buffer.getChannelData(1)) } : { data: left };
}

// Averages all channels of a decoded audio buffer into one (kept for callers that want mono).
export function toMono(buffer) {
  const mono = new Float32Array(buffer.length);
  const n = buffer.numberOfChannels;
  for (let c = 0; c < n; c++) {
    const channel = buffer.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / n;
  }
  return mono;
}

// A sampler node plays one sample (a sample id) or a list of them (the `sample` column of a pattern picks
// from the list, 00 being the first); this is the list.
export const slotsOf = v => (Array.isArray(v) ? v : v === undefined ? [] : [v]);

// Sets `stereo` on each sampler node by whether any of its samples has two channels.
export function syncSamplerStereo(def, samples) {
  for (const node of def.graph?.nodes ?? []) {
    if (node.type !== 'sampler') continue;
    if (slotsOf(def.samples?.[node.id]).some(id => samples[id]?.right)) node.stereo = true; else delete node.stereo;
  }
}

// The tap pool: sixteen sample slots, tap01 to tap16, that tap nodes record into while a song plays. They are always
// there (a sampler can be pointed at one before its first take), start as a single silent frame, are never saved
// with a project and cannot be deleted; deleting one empties it.
export const POOL_SIZE = 16;
export const poolId = n => `tap${String(n).padStart(2, '0')}`;
export const isPool = id => /^tap(0[1-9]|1[0-6])$/.test(id);
export const isTaken = s => !!s?.taken;   // a pool slot that holds a recording
export function emptyPoolSlot(rate = 44100) { return { rate, data: new Float32Array(1), pool: true }; }
export function ensurePool(samples, rate = 44100) {
  for (let i = 1; i <= POOL_SIZE; i++) if (!samples[poolId(i)]) samples[poolId(i)] = emptyPoolSlot(rate);
  return samples;
}

export function addSample(project, name, rate, data, right) {
  const id = uniqueId(new Set(Object.keys(project.samples)), idFromName(name));
  project.samples[id] = right ? { rate, data, right } : { rate, data };
  return id;
}

// Puts new audio into an existing sample and keeps its name, level and pan, so every instrument that plays it picks the new audio up.
// The loop points, the sustain loop and the slice markers were frame positions in the old audio, so they go. Returns the users.
export function replaceSample(project, id, rate, data, right) {
  const old = project.samples[id];
  if (!old) throw new Error(`No sample called "${id}".`);
  const next = right ? { rate, data, right } : { rate, data };
  for (const key of ['volume', 'globalVolume', 'pan']) if (old[key] !== undefined) next[key] = old[key];
  if (old.pool) { next.pool = true; next.taken = true; }
  project.samples[id] = next;
  return usersOfSample(project, id);
}

// Every { instrument, node } that plays the sample.
export function usersOfSample(project, id) {
  return Object.entries(project.instruments).flatMap(([instrument, def]) =>
    Object.entries(def.samples ?? {}).filter(([, sampleId]) => slotsOf(sampleId).includes(id)).map(([node]) => ({ instrument, node })));
}

export function removeSample(project, id) {
  if (isPool(id)) { project.samples[id] = emptyPoolSlot(project.samples[id]?.rate); return usersOfSample(project, id); }   // a tap slot is emptied, never removed
  if (usersOfSample(project, id).length) throw new Error(`"${id}" is used by an instrument.`);
  delete project.samples[id];
}

// Loop points in frames. 0 and 0 mean no loop. `kind` is 'loop' (the normal loop) or 'sus' (the
// sustain loop). Returns the instruments that play the sample.
export function setLoop(project, id, loopStart, loopEnd, kind = 'loop') {
  const sample = project.samples[id];
  const [startKey, endKey, onKey, xfKey] = kind === 'sus'
    ? ['susStart', 'susEnd', 'susOn', 'susXfade'] : ['loopStart', 'loopEnd', 'loopOn', 'loopXfade'];
  if (![loopStart, loopEnd].every(Number.isInteger) || loopStart < 0 || loopEnd < 0) throw new Error('Loop points are whole numbers of frames.');
  if (loopStart === 0 && loopEnd === 0) {
    for (const key of [startKey, endKey, onKey, xfKey]) delete sample[key];
  } else {
    if (loopEnd > sample.data.length) throw new Error(`The loop end is past the end of the sample (${sample.data.length} frames).`);
    if (loopEnd - loopStart < 2) throw new Error('The loop must be at least two frames long.');
    sample[startKey] = loopStart;
    sample[endKey] = loopEnd;
    if (sample[onKey] === undefined) sample[onKey] = false;   // a new loop starts switched off; the Loop / SusLoop switch turns it on
  }
  return usersOfSample(project, id);
}

// The sample-level settings, each with its range. Defaults are not stored.
export const SAMPLE_PROPS = {
  volume: { min: 0, max: 1, def: 1 },          // default level of every note
  globalVolume: { min: 0, max: 1, def: 1 },    // on top of that, wherever the sample plays
  pan: { min: -1, max: 1, def: 0 },
  loopOn: { bool: true }, susOn: { bool: true },
  susPingpong: { bool: true }, panOn: { bool: true },   // IT samples: the sustain loop runs back and forth; the sample sets the panning
  pingpong: { bool: true },                   // the loop runs forwards then backwards (XM samples; the XM channel plays it)
  loopXfade: { min: 0, int: true }, susXfade: { min: 0, int: true },
  rate: { min: 1000, max: 384000, int: true },   // the Speed field: how many frames a second the sample is played at (its pitch and its length in seconds follow)
};

// Slice markers: frames of the sample, kept sorted. A slice's number is its place in the list, and its hex value
// (what the Off column of a pattern would hold to start there) is its place in the sample from 0000 to FFFF.
export const sliceHex = (frame, length) => Math.round(frame / Math.max(1, length - 1) * 65535).toString(16).toUpperCase().padStart(4, '0');

// The same place as an absolute frame number in hex: four digits while the sample fits in them, else "hh:hhhh", where hh counts
// the full 65536-frame blocks passed and hhhh is what is left in the block the frame is in.
export const frameHex = (frame, length) => {
  const f = Math.max(0, Math.round(frame)), lo = (f % 65536).toString(16).toUpperCase().padStart(4, '0');
  return length > 65536 ? `${Math.floor(f / 65536).toString(16).toUpperCase().padStart(2, '0')}:${lo}` : lo;
};
// What a marker shows for its place, by Config's "hexMode": relative, absolute or both.
export const placeHex = (frame, length, mode = 'both') => (mode === 'relative' ? sliceHex(frame, length) : mode === 'absolute' ? frameHex(frame, length) : `${sliceHex(frame, length)} ${frameHex(frame, length)}`);

// Replaces the sample's slice markers. Returns the instruments that play the sample.
export function setSlices(project, id, frames) {
  const sample = project.samples[id], n = sample.data.length;
  if (!frames.every(f => Number.isInteger(f) && f >= 0 && f < n)) throw new Error(`Slice markers are whole frames inside the sample (0 to ${n - 1}).`);
  const next = [...new Set(frames)].sort((a, b) => a - b);
  if (next.length) sample.slices = next; else delete sample.slices;
  return usersOfSample(project, id);
}

// A sample's ranges as they are kept: whole frames inside the sample, at least 2 frames long, no two the same, sorted by start and then by
// end. That order is what the range command's number counts in (0000 the first).
export function cleanRanges(list, frames) {
  const seen = new Set(), out = [];
  for (const r of list ?? []) {
    if (!Array.isArray(r)) continue;
    const a = Math.max(0, Math.min(frames - 2, Math.round(r[0]))), b = Math.max(a + 2, Math.min(frames, Math.round(r[1])));
    if (!Number.isFinite(a) || !Number.isFinite(b) || seen.has(`${a}:${b}`)) continue;
    seen.add(`${a}:${b}`); out.push([a, b]);
  }
  return out.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}

// Sets sample settings ({ volume, globalVolume, pan, loopOn, susOn, loopXfade, susXfade, rate }). Returns the
// instruments that play the sample.
export function setSampleProps(project, id, props) {
  const sample = project.samples[id];
  for (const [key, value] of Object.entries(props)) {
    const spec = SAMPLE_PROPS[key];
    if (!spec) throw new Error(`Unknown sample setting: ${key}`);
    if (spec.bool) {
      if (typeof value !== 'boolean') throw new Error(`${key} is on or off.`);
    } else {
      if (!Number.isFinite(value) || (spec.int && !Number.isInteger(value))) throw new Error(`${key} must be a ${spec.int ? 'whole ' : ''}number.`);
      if (value < spec.min || (spec.max !== undefined && value > spec.max)) throw new Error(`${key} must be ${spec.max === undefined ? `at least ${spec.min}` : `between ${spec.min} and ${spec.max}`}.`);
    }
  }
  for (const [key, value] of Object.entries(props)) {
    if (key !== 'rate' && value === SAMPLE_PROPS[key].def) delete sample[key]; else sample[key] = value;   // (the rate is always kept: it has no default)
  }
  return usersOfSample(project, id);
}

// What the sampler node is sent for a sample.
export function sampleMessage(s, slot = 0) {
  const msg = { type: 'sample', slot, data: s.data.slice(), rate: s.rate };
  if (s.right) msg.right = s.right.slice();
  // (the sample's own `slot`, its place in native Wax's sample list, is not the node's slot it goes into: that one is `slot` here)
  for (const key of SAMPLE_KEYS) if (key !== 'slot' && s[key] !== undefined) msg[key] = s[key];
  return msg;
}

// Adds a sampler instrument playing a sample. Returns its id.
export function addSamplerInstrument(project, name, sampleId) {
  if (!project.samples[sampleId]) throw new Error('Pick a sample first.');
  const id = uniqueId(new Set(Object.keys(project.instruments)), idFromName(name || sampleId));
  project.instruments[id] = newSamplerInstrument(sampleId);
  return id;
}

// Adds a synth instrument ('subtractive' or 'additive'). Returns its id.
export function addSynthInstrument(project, name, kind) {
  if (!synthKinds[kind]) throw new Error(`Unknown synth kind: ${kind}`);
  const id = uniqueId(new Set(Object.keys(project.instruments)), idFromName(name || kind));
  project.instruments[id] = structuredClone(synthKinds[kind].make());
  const first = Object.keys(project.samples)[0];
  if (synthKinds[kind].needsSample && first) project.instruments[id].samples = { synth: first };
  // (a channel machine, sampleNode, starts with no samples: they are chosen afterwards; an importer gives it the module's)
  return id;
}

// Adds an empty lane for an instrument that is already compiled. Returns the lane.
export function addLane(project, registry, instrumentId) {
  const taken = new Set(project.lanes.map(l => l.id));
  // a second lane for 'clap2' is 'clap3', not 'clap22': the number counts up instead of piling on
  const id = uniqueId(taken, taken.has(instrumentId) ? instrumentId.replace(/\d+$/, '') || instrumentId : instrumentId);
  const lane = createLane(id, instrumentId, project.instruments, registry, project.song.length);
  project.lanes.push(lane);
  return lane;
}

// The group machine of the Node Sequencer: made the first time a pattern is wanted to start and stop groups. True when it was new
// (its lane still has to be added).
export function ensureGraphMachine(project) {
  const first = !project.instruments[GRAPH];
  if (first) project.instruments[GRAPH] = graphInstrument();
  return first;
}
// ---- the shader machine: numbers of the live picture's shader that patterns can move ----
// Each is one of the 16 values of the machine's `glsl` node, exposed as a pattern column of that name (so the shader lane's columns
// are the exposed numbers, and nothing else). The machine is made the first time a number is exposed. Returns what the caller needs
// to load it: { name (made unique), param, first (the machine is new) }.
// Makes the shader machine if the project has none; true when it did (its lane still has to be added).
export function ensureShaderMachine(project) {
  const first = !project.instruments[SHADER];
  if (first) project.instruments[SHADER] = shaderInstrument();
  return first;
}
export function addShaderKnob(project, name, value) {
  const first = ensureShaderMachine(project), def = project.instruments[SHADER];
  const used = new Set(def.exposed.map(e => e.param)), labels = new Set(def.exposed.map(e => e.label));
  const param = Array.from({ length: 16 }, (_, i) => `k${i + 1}`).find(p => !used.has(p));
  if (!param) throw new Error('The shader machine has 16 inputs and all of them are in use.');
  const base = String(name || 'knob').replace(/[^\w ]/g, '').trim().slice(0, 12) || 'knob';
  let label = base;
  for (let n = 2; labels.has(label); n++) label = `${base.slice(0, 11)}${n}`;
  def.graph.nodes.find(n => n.id === 'g').params[param] = Math.max(0, Math.min(1, Number(value) || 0));
  def.exposed.push({ node: 'g', param, label, long: label });
  return { name: label, param, first };
}
export function removeShaderKnob(project, name) {
  const def = project.instruments[SHADER];
  const at = def?.exposed.findIndex(e => e.label === name) ?? -1;
  if (at < 0) throw new Error(`The shader machine has no input called "${name}".`);
  if (def.exposed[at].param === 'shader') throw new Error('The Shd column stays.');
  const [gone] = def.exposed.splice(at, 1);
  delete def.graph.nodes.find(n => n.id === 'g').params[gone.param];
  return gone;
}

// ---- managing lanes and instruments ----
// These change the project's shape; the page then reloads the whole project from projectData(), so
// engine state, columns and parameter slots all follow. Each throws an Error with a message fit
// for the status line when it cannot do what was asked.

const laneOf = (project, id) => {
  const lane = project.lanes.find(l => l.id === id);
  if (!lane) throw new Error(`No lane called "${id}".`);
  return lane;
};
const defOf = (project, id) => {
  if (!project.instruments[id]) throw new Error(`No instrument called "${id}".`);
  return project.instruments[id];
};
// The master lane and its instrument are part of every song: always first, never renamed, copied or removed.
const notMaster = (id, what) => { if (id === MASTER) throw new Error(`The master ${what} stays as it is.`); };
const newName = (name, taken, what, current) => {
  const next = cleanName(name ?? '');
  if (!next) throw new Error('A name needs letters or digits.');
  if (next !== current && taken.has(next)) throw new Error(`There is already ${what} called "${next}".`);
  return next;
};

// Sets the song's length in ticks, a whole number of 16-tick rows from 16 to 65536. Shortening
// drops the placements that start past the end and trims one that runs over it; the patterns
// themselves stay in each lane's list. Returns the new length.
export const MAX_SONG = 65536;
export function setSongLength(project, ticks) {
  const length = Math.round(Number(ticks) / 16) * 16;
  if (!Number.isFinite(length) || length < 16 || length > MAX_SONG) throw new Error(`A song is 16 to ${MAX_SONG} ticks long.`);
  for (const lane of project.lanes) {
    lane.mutes = (lane.mutes ?? []).filter(t => t < length);
    lane.offs = (lane.offs ?? []).filter(t => t < length);
    lane.placements = lane.placements
      .filter(p => p.start < length)
      .map(p => (p.start + p.length > length ? { ...p, length: length - p.start } : p));
  }
  project.song.length = length;
  clampLoop(project.song);
  return length;
}

// Inserts `n` ticks of silence at the row holding `tick`: every lane's placements, mutes and note-off markers from
// there on move later by n, a placement that runs across the point is cut in two there (unless `cut` is false: then it stays whole, and only placements starting at or after the row move), the loop follows, and the song
// grows by n (up to the longest song). Returns the number of ticks inserted.
export function insertTicks(project, tick, n, { cut = true } = {}) {
  n = Math.round(Number(n));
  if (!Number.isFinite(n) || n < 1) throw new Error('Insert at least one tick.');
  const at = Math.floor(tick / 16) * 16, old = project.song.length;
  if (old + n > MAX_SONG) throw new Error(`The song would pass ${MAX_SONG} ticks.`);
  for (const lane of project.lanes) {
    if (cut) for (const pl of [...lane.placements]) if (pl.start < at && pl.start + pl.length > at) slicePlacement(lane, old, at);
  }
  project.song.length = old + n;
  const move = t => (t >= at ? t + n : t);
  for (const lane of project.lanes) {
    lane.placements = lane.placements.map(p => ({ ...p, start: move(p.start) }));
    lane.mutes = (lane.mutes ?? []).map(move);
    lane.offs = (lane.offs ?? []).map(move);
  }
  const loop = project.song.loop;
  if (loop) project.song.loop = { ...loop, start: move(loop.start), end: loop.end > at ? loop.end + n : loop.end };
  return n;
}

// Renames a sample (keeping its place in the list) and every instrument node that plays it.
export function renameSample(project, id, name) {
  if (!project.samples[id]) throw new Error(`No sample called "${id}".`);
  const next = newName(name, new Set(Object.keys(project.samples)), 'a sample', id);
  if (next === id) return id;
  project.samples = Object.fromEntries(Object.entries(project.samples).map(([k, v]) => [k === id ? next : k, v]));
  for (const def of Object.values(project.instruments)) {
    for (const [node, sid] of Object.entries(def.samples ?? {})) if (sid === id) def.samples[node] = next;
  }
  return next;
}

export function renameLane(project, id, name) {
  notMaster(id, 'lane');
  const lane = laneOf(project, id);
  lane.id = newName(name, new Set(project.lanes.map(l => l.id)), 'a lane', id);
  return lane.id;
}

// Moves a lane earlier (delta -1) or later (+1) in the song. Returns its new place.
export function moveLane(project, id, delta) {
  notMaster(id, 'lane');
  const from = project.lanes.indexOf(laneOf(project, id));
  const to = Math.max(project.lanes[0]?.id === MASTER ? 1 : 0, Math.min(project.lanes.length - 1, from + delta));   // never above the master lane
  project.lanes.splice(to, 0, ...project.lanes.splice(from, 1));
  return to;
}

export function removeLane(project, id) {
  notMaster(id, 'lane');
  const lane = laneOf(project, id);
  project.lanes.splice(project.lanes.indexOf(lane), 1);
}

// A copy of the lane with its patterns, placed right after it. Returns the copy.
export function duplicateLane(project, id, length = project.song.length) {
  notMaster(id, 'lane');
  const lane = laneOf(project, id);
  const copy = {
    id: uniqueId(new Set(project.lanes.map(l => l.id)), id),
    instrument: lane.instrument,
    columns: structuredClone(lane.columns),
    patterns: structuredClone(lane.patterns),
    placements: structuredClone(lane.placements),
    mutes: [...(lane.mutes ?? [])],
    offs: [...(lane.offs ?? [])],
    silenced: lane.silenced === true,
    curves: structuredClone(lane.curves ?? []),
  };
  copy.rows = flattenLane(copy, copy.columns, length);
  copy.pages = buildPages(copy.rows, copy.columns);
  writeMask(copy, length);
  project.lanes.splice(project.lanes.indexOf(lane) + 1, 0, copy);
  return copy;
}

// A clone of the lane together with a deep copy of its machine: the copy gets its own instrument (graph, presets, samples) and a lane
// right after this one that plays it, so the sound as it is now is kept while the original goes on changing. The options say whether
// the patterns (with their placements, mutes and offs) and the automation curves come along; without them the lane starts empty.
export function cloneLaneWithMachine(project, id, { patterns = true, curves = true } = {}, length = project.song.length) {
  notMaster(id, 'lane');
  const lane = laneOf(project, id);
  const instrument = duplicateInstrument(project, lane.instrument);
  const copy = {
    id: uniqueId(new Set(project.lanes.map(l => l.id)), id),
    instrument,
    columns: structuredClone(lane.columns),   // the page rebuilds them for the new machine when the project is rebuilt
    patterns: patterns ? structuredClone(lane.patterns) : {},
    placements: patterns ? structuredClone(lane.placements) : [],
    mutes: patterns ? [...(lane.mutes ?? [])] : [],
    offs: patterns ? [...(lane.offs ?? [])] : [],
    silenced: false,
    curves: curves ? structuredClone(lane.curves ?? []) : [],
  };
  copy.rows = flattenLane(copy, copy.columns, length);
  copy.pages = buildPages(copy.rows, copy.columns);
  writeMask(copy, length);
  project.lanes.splice(project.lanes.indexOf(lane) + 1, 0, copy);
  return copy;
}

// Lanes keep playing the instrument under its new name.
export function renameInstrument(project, id, name) {
  notMaster(id, 'instrument');
  defOf(project, id);
  const next = newName(name, new Set(Object.keys(project.instruments)), 'an instrument', id);
  if (next === id) return id;
  project.instruments = Object.fromEntries(Object.entries(project.instruments).map(([k, v]) => [k === id ? next : k, v]));
  for (const lane of project.lanes) if (lane.instrument === id) lane.instrument = next;
  for (const def of Object.values(project.instruments)) for (const c of def.meta?.columns ?? []) if (c.instrument === id) c.instrument = next;   // a meta machine keeps playing it
  renameSource(project.instruments, id, next);   // sidechain nodes that listened to it follow
  return next;
}

// An instrument that a lane still plays cannot go: that would leave the lane with no sound to make.
export function removeInstrument(project, id) {
  notMaster(id, 'instrument');
  defOf(project, id);
  const users = project.lanes.filter(l => l.instrument === id).map(l => l.id);
  if (users.length) throw new Error(`"${id}" is played by ${users.length > 1 ? 'lanes' : 'lane'} ${users.join(', ')}; remove ${users.length > 1 ? 'those lanes' : 'that lane'} first.`);
  delete project.instruments[id];
  for (const def of Object.values(project.instruments)) if (def.meta) def.meta.columns = def.meta.columns.filter(c => c.instrument !== id);   // and the meta machines stop playing it
  dropSource(project.instruments, id);
}

// A copy of the instrument (graph, exposed parameters, samples), listed right after it.
export function duplicateInstrument(project, id, name) {
  notMaster(id, 'instrument');
  const def = defOf(project, id);
  const taken = new Set(Object.keys(project.instruments));
  const next = name ? newName(name, taken, 'an instrument', null) : uniqueId(taken, id);
  project.instruments = Object.fromEntries(Object.entries(project.instruments).flatMap(([k, v]) => (k === id ? [[k, v], [next, structuredClone(def)]] : [[k, v]])));
  return next;
}

// Moves an instrument earlier (-1) or later (+1) in the list. Returns its new place.
export function moveInstrument(project, id, delta) {
  notMaster(id, 'instrument');
  defOf(project, id);
  const entries = Object.entries(project.instruments), from = entries.findIndex(([k]) => k === id);
  const to = Math.max(entries[0]?.[0] === MASTER ? 1 : 0, Math.min(entries.length - 1, from + delta));
  entries.splice(to, 0, ...entries.splice(from, 1));
  project.instruments = Object.fromEntries(entries);
  return to;
}

// The project in the shape the page loads (and the engine rebuilds from): lanes back to source text.
export function projectData(project) {
  const lanes = project.lanes.map(l => ({
    id: l.id,
    instrument: l.instrument,
    patterns: Object.fromEntries(Object.entries(l.patterns).map(([puid, p]) => [puid, { name: p.name, index: p.index, ...(p.color !== undefined ? { color: p.color } : {}), text: p.rows.map(r => r.join(' ')).join('\n') }])),
    placements: l.placements.map(p => ({ ...p })),
    ...(l.mutes?.length ? { mutes: [...l.mutes] } : {}),
    ...(l.offs?.length ? { offs: [...l.offs] } : {}),
    ...(l.silenced ? { silenced: true } : {}),
    ...(l.curves?.length ? { curves: structuredClone(l.curves) } : {}),
  }));
  return { song: { ...project.song, lanes }, instruments: project.instruments, samples: project.samples };
}

// Adds an instrument read from an instrument file ({ name, instrument, samples }): a new id if the
// name is taken, and new sample ids where the file's would clash. Returns the instrument's id.
export function importInstrument(project, { name, instrument, samples }) {
  const def = structuredClone(instrument);
  const renamed = {};
  for (const [sid, s] of Object.entries(samples)) {
    renamed[sid] = uniqueId(new Set(Object.keys(project.samples)), sid);
    project.samples[renamed[sid]] = { ...s, data: s.data.slice(), ...(s.right ? { right: s.right.slice() } : {}) };
  }
  if (def.samples) def.samples = Object.fromEntries(Object.entries(def.samples).map(([node, sid]) => [node, renamed[sid]]));
  const id = uniqueId(new Set(Object.keys(project.instruments)), cleanName(name) || 'instrument');
  project.instruments[id] = def;
  return id;
}

// ---- the meta machine: columns that play other instruments (see seq/metacolumns.js) ----
const metaOf = (project, metaId) => {
  const meta = project.instruments[metaId]?.meta;
  if (!meta) throw new Error(`"${metaId}" is not a meta machine`);
  return meta.columns;
};

// Adds a proxy column (a spec from proxyChoices) at position `at` (the end when left out). Returns the spec with its id.
export function addMetaColumn(project, metaId, spec, at) {
  const list = metaOf(project, metaId);
  if (spec.role !== 'spacer' && (!project.instruments[spec.instrument] || spec.instrument === metaId)) throw new Error('Pick another instrument to play.');
  const taken = new Set(list.map(c => c.id));
  let n = list.length + 1;
  while (taken.has(`c${n}`)) n++;
  const col = { ...spec, id: `c${n}` };
  list.splice(at ?? list.length, 0, col);
  return col;
}

export function removeMetaColumn(project, metaId, id) {
  const list = metaOf(project, metaId), i = list.findIndex(c => c.id === id);
  if (i >= 0) list.splice(i, 1);
  return i >= 0;
}

// Moves a column to position `to` among the proxy columns.
export function moveMetaColumn(project, metaId, id, to) {
  const list = metaOf(project, metaId), i = list.findIndex(c => c.id === id);
  if (i < 0) return false;
  const [col] = list.splice(i, 1);
  list.splice(Math.max(0, Math.min(list.length, to)), 0, col);
  return true;
}

// Changes a column's header, root note or width.
export function setMetaColumn(project, metaId, id, changes) {
  const col = metaOf(project, metaId).find(c => c.id === id);
  if (!col) return false;
  if (changes.role && ['note', 'rnote'].includes(changes.role) && ['note', 'rnote'].includes(col.role)) col.role = changes.role;   // a note as it is, or relative to a root
  for (const k of ['header', 'root', 'bits']) if (k in changes) { if (changes[k] === undefined || changes[k] === '') delete col[k]; else col[k] = changes[k]; }
  return true;
}

// Does a column of a lane hold anything? (Removing it would lose that.) `key` is the column's key.
export function columnHasData(lane, key) {
  const at = lane.columns.findIndex(c => c.key === key);
  if (at < 0) return false;
  const blank = KINDS[lane.columns[at].token].blank;
  return Object.values(lane.patterns).some(p => p.rows.some(r => r[at] !== blank));
}

// A copy of a column, standing right after it.
export function duplicateMetaColumn(project, metaId, id) {
  const list = metaOf(project, metaId), i = list.findIndex(c => c.id === id);
  if (i < 0) return null;
  const taken = new Set(list.map(c => c.id));
  let n = list.length + 1;
  while (taken.has(`c${n}`)) n++;
  const copy = { ...structuredClone(list[i]), id: `c${n}` };
  delete copy.header;
  list.splice(i + 1, 0, copy);
  return copy;
}
