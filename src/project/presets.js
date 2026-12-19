// Song presets: a snapshot of the parameters of an instrument's nodes (and the curves and spectra drawn on them), kept on the
// instrument as
//   presets: [{ id, name, node?, values: { 'node.param': number }, data?: { node: { curve?, spectrum?, waves? } } }]
// A preset is for the whole instrument, or (with `node`) for that one node only: recalling it changes that node and leaves the rest.
// Both share one list. The id (0 to 65535, in practice small) is what a pattern's command 00 refers to, so it is stable: it is given
// once, the lowest free one, and removing a preset leaves the others where they are.

// Drawn data is an array of numbers, a text (a wavetable) or a small object (what a wavetable was cut from).
const copyData = v => (Array.isArray(v) ? [...v] : typeof v === 'object' && v !== null ? structuredClone(v) : v);

// The current sound: `read(nodeId, param)` gives the live value (or undefined for the stored one). With `onlyNode`, a preset of
// that node alone.
export function capturePreset(def, nodeTypes, read, name = '', onlyNode = null) {
  const values = {}, data = {};
  for (const node of def.graph.nodes) {
    const type = nodeTypes[node.type];
    if (!type || (onlyNode && node.id !== onlyNode)) continue;
    for (const spec of type.params) {
      const live = read?.(node.id, spec.name);
      values[`${node.id}.${spec.name}`] = Number.isFinite(live) ? live : node.params?.[spec.name] ?? spec.def;
    }
    for (const key of ['curve', 'spectrum', 'waves', 'wave', 'env', 'table', 'pair', 'taps', 'gate', 'chords', 'code', 'meta']) if (node.data?.[key]) data[node.id] = { ...data[node.id], [key]: copyData(node.data[key]) };
  }
  return { name, ...(onlyNode ? { node: onlyNode } : {}), values, ...(Object.keys(data).length ? { data } : {}) };
}

// Who a preset is for: a node id, or null for the whole instrument.
export const presetScope = p => p.node ?? null;
export const presetHex = id => id.toString(16).toUpperCase().padStart(4, '0');
// How a preset is named where its number shows (the status line, the machine help): "cardinal · 2005 dark", "instrument · 1001 verse".
export const presetTitle = p => `${p.node ?? 'instrument'} · ${presetHex(p.id)} ${p.name}`;

// Whether a node's panel shows its preset row: the big generators (sources with 20 or more parameters) by default, any other node
// when switched on; `presetRow` on the node (true or false) overrides the default, and on the node type a fixed exception.
export const PRESET_ROW_PARAMS = 20;
export function presetRowDefault(type) {
  if (type?.presetRow === true || type?.presetRow === false) return type.presetRow;
  return type?.category === 'Sources' && (type.params?.length ?? 0) >= PRESET_ROW_PARAMS;
}
export const presetRowShown = (node, type) => (typeof node.presetRow === 'boolean' ? node.presetRow : presetRowDefault(type));
export function setPresetRow(node, type, on) {
  if (on === presetRowDefault(type)) delete node.presetRow; else node.presetRow = on;
}

export const findPreset = (def, id) => (def.presets ?? []).find(p => p.id === id);

// Preset numbers say who a preset is for, so the pattern shows it too: 10xx is the whole instrument, 20xx a single node (which node,
// the status line and the preset popup say). The value of command 00 is the number: 001003 recalls instrument preset 03.
export const INSTRUMENT_RANGE = 0x1000, NODE_RANGE = 0x2000, RANGE_SIZE = 0x100;

// Adds a preset, giving it the lowest free number in its range. Returns the id.
export function addPreset(def, preset) {
  def.presets ??= [];
  const used = new Set(def.presets.map(p => p.id)), base = preset.node ? NODE_RANGE : INSTRUMENT_RANGE;
  let id = base;
  while (used.has(id)) id++;
  if (id >= base + RANGE_SIZE) throw new Error(`No free preset number left (${RANGE_SIZE} ${preset.node ? 'node' : 'instrument'} presets is the most).`);
  def.presets.push({ ...preset, id, name: preset.name || `preset ${presetHex(id)}` });
  def.presets.sort((a, b) => a.id - b.id);
  return id;
}

// Songs saved before build 893 numbered presets from 0 (00 0003 recalled preset 3). Those become 10xx, in the same order, and the
// 00 cells that recall them in the instrument's lanes are rewritten to match. Returns how many presets were renumbered.
export function upgradePresetRanges(data) {
  let moved = 0;
  for (const [instrumentId, def] of Object.entries(data.instruments ?? {})) {
    const old = (def.presets ?? []).filter(p => p.id < INSTRUMENT_RANGE).sort((a, b) => a.id - b.id);
    if (!old.length) continue;
    const used = new Set(def.presets.map(p => p.id)), map = new Map();
    let next = INSTRUMENT_RANGE;
    for (const p of old) {
      while (used.has(next)) next++;
      map.set(p.id, next); used.add(next);
      p.id = next; moved++;
    }
    def.presets.sort((a, b) => a.id - b.id);
    const hex4 = n => n.toString(16).toUpperCase().padStart(4, '0');
    for (const lane of data.lanes ?? []) {
      if (lane.instrument !== instrumentId) continue;
      for (const pat of Object.values(lane.patterns ?? {})) {
        pat.rows = (pat.rows ?? []).map(line => {
          const cells = line.trim().split(/\s+/), last = cells.length - 1, cell = cells[last];
          if (!/^00[0-9A-Fa-f]{4}$/.test(cell ?? '') || !map.has(parseInt(cell.slice(2), 16))) return line;
          cells[last] = `00${hex4(map.get(parseInt(cell.slice(2), 16)))}`;
          return cells.join(' ');
        });
      }
    }
  }
  return moved;
}

// Replaces what a preset holds with a new snapshot (taken for the same scope); its id, name and scope stay.
export function overwritePreset(def, id, snapshot) {
  const old = findPreset(def, id);
  if (!old) throw new Error(`No preset number ${id}.`);
  Object.assign(old, { values: snapshot.values });
  if (snapshot.data) old.data = snapshot.data; else delete old.data;
}

export function renamePreset(def, id, name) {
  const preset = findPreset(def, id);
  if (!preset) throw new Error(`No preset number ${id}.`);
  if (!name.trim()) throw new Error('A preset needs a name.');
  preset.name = name.trim().slice(0, 32);
}

export function removePreset(def, id) {
  if (!findPreset(def, id)) throw new Error(`No preset number ${id}.`);
  def.presets = def.presets.filter(p => p.id !== id);
  if (!def.presets.length) delete def.presets;
}

// Recalls a preset into the instrument's graph (so it is what gets saved) and says what to send to
// the running engine: parameters as [node, param, value], drawn data as [node, type, points].
// Parameters and nodes that are gone since the preset was taken are skipped.
export function applyPreset(def, nodeTypes, id) {
  const preset = findPreset(def, id);
  if (!preset) throw new Error(`No preset number ${id}.`);
  const params = [], data = [];
  for (const [key, value] of Object.entries(preset.values)) {
    const dot = key.indexOf('.'), nodeId = key.slice(0, dot), name = key.slice(dot + 1);
    const node = def.graph.nodes.find(n => n.id === nodeId);
    if (!node || !nodeTypes[node.type]?.params.some(p => p.name === name)) continue;
    node.params = { ...node.params, [name]: value };
    params.push([nodeId, name, value]);
  }
  for (const [nodeId, d] of Object.entries(preset.data ?? {})) {
    const node = def.graph.nodes.find(n => n.id === nodeId);
    if (!node) continue;
    for (const [type, points] of Object.entries(d)) {
      node.data = { ...node.data, [type]: copyData(points) };
      data.push([nodeId, type, copyData(points)]);
    }
  }
  return { params, data };
}
