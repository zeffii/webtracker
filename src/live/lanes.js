// A code lane for the audio thread: its clips compiled (once per text, kept), their events laid along the song where the clips
// are placed, as flat arrays the sequencer reads without allocating (see Sequencer.playLive).
//
// A code lane is a lane whose machine is a code machine (`live: true` in its definition, no columns of its own). Its patterns
// are clips: { name, index, code, length, rows } where rows are empty (one per tick, so the arrangement treats them as patterns).
import { compileClip } from './compile.js';

export const isLiveMachine = def => def?.live === true;

// The new clip's code: a short example that plays something with the machines there are.
export function starterCode(machines) {
  const pick = machines[0] ?? 'machine';
  return `// one cycle is one bar of the song. Ctrl+Enter applies the changes, Esc goes back to the grid.\nconst beat = s("${pick}*4").gain(0.8);\n`;
}

// How a code lane finds a machine's parameters: "cutoff" (the first node of the machine that has one) or "filt1.cutoff".
// `slots` is the registry's map of "machine.node.param" to slot, `meta` its { min, max } per slot.
export function paramResolver(instruments, slots, meta) {
  return (machine, name) => {
    const def = instruments[machine];
    const pick = slot => ({ slot, min: meta[slot]?.min ?? -Infinity, max: meta[slot]?.max ?? Infinity });
    if (name.includes('.')) {
      const slot = slots.get(`${machine}.${name}`);
      if (slot === undefined) throw new Error(`"${machine}" has no parameter "${name}"`);
      return pick(slot);
    }
    for (const node of def?.graph?.nodes ?? []) {
      const slot = slots.get(`${machine}.${node.id}.${name}`);
      if (slot !== undefined) return pick(slot);
    }
    throw new Error(`no node of "${machine}" has a parameter "${name}"`);
  };
}

// Whether a parameter's bare name finds this node (it is the first of the machine's nodes that has one).
export const isPlainName = (instruments, slots, machine, node, param) => instruments[machine]?.graph?.nodes?.find(n => slots.has(`${machine}.${n.id}.${param}`))?.id === node;

// Compiled clips, by everything the result depends on.
const cache = new Map();
export function compiled(code, { ticks, barTicks, machines, resolve, epoch = 0 }) {
  const key = `${epoch}\u0000${ticks}\u0000${barTicks}\u0000${[...machines].join(',')}\u0000${code}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = compileClip(code, { ticks, barTicks, machines, resolve });
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    cache.set(key, hit);
  }
  return hit;
}

// The audio thread's view of a code lane: { targets, colKeys, at, type, target, note, vel, track, slot, value, start }.
// `type`: 0 note on, 1 note off, 2 parameter. `start[t]`: the first event at or after tick t (so a jump finds its place).
// A clip plays where it is placed, for the placement's length; a later placement covers an earlier one where they overlap
// (as patterns do). Notes still sounding where a placement ends are let go there.
export function livePayload(lane, { songLength, barTicks, instruments, resolve, epoch = 0 }) {
  const machines = new Set(Object.keys(instruments).filter(id => !isLiveMachine(instruments[id]) && id !== 'master'));
  const placements = [...lane.placements].sort((a, b) => a.start - b.start);
  const coveredFrom = (tick, k) => placements.some((p, j) => j > k && p.start <= tick && tick < p.start + p.length);
  const list = [];
  const targets = [], targetOf = new Map();
  const targetIndex = m => { if (!targetOf.has(m)) { targetOf.set(m, targets.length); targets.push(m); } return targetOf.get(m); };
  let tracks = 0;
  placements.forEach((pl, k) => {
    const clip = lane.patterns[pl.puid];
    if (!clip) return;
    const clipTicks = clip.rows?.length ?? clip.length ?? 0;
    const length = Math.min(pl.length, clipTicks), end = Math.min(songLength, pl.start + length);
    const options = { ticks: clipTicks, barTicks, machines, resolve, epoch };
    let result = compiled(clip.code ?? '', options);
    if (!result.error) clip.lastGood = clip.code ?? '';   // (kept while the app runs, not saved)
    else if (clip.lastGood !== undefined) result = compiled(clip.lastGood, options);   // a mistake: the last code that worked keeps playing
    const held = new Map();   // "machine note" -> still on, to let go at the end of the placement
    for (const e of result.events) {
      const at = pl.start + e.at;
      if (at >= end) break;
      if (e.type !== 'off' && coveredFrom(Math.floor(at), k)) continue;
      if (e.type === 'param') { list.push({ at, type: 2, target: 0, note: 0, vel: 0, track: e.track, slot: e.slot, value: e.value }); continue; }
      const key = `${e.machine} ${e.note}`;
      if (e.type === 'on') held.set(key, (held.get(key) ?? 0) + 1);
      else { if (!held.get(key)) continue; held.set(key, held.get(key) - 1); }
      list.push({ at, type: e.type === 'on' ? 0 : 1, target: targetIndex(e.machine), note: e.note, vel: e.vel ?? 0, track: e.track, slot: -1, value: 0 });
    }
    for (const [key, n] of held) {
      if (n <= 0) continue;
      const [machine, note] = key.split(' ');
      for (let i = 0; i < n; i++) list.push({ at: Math.max(pl.start, end - 1e-6), type: 1, target: targetIndex(machine), note: Number(note), vel: 0, track: 0, slot: -1, value: 0 });
    }
    tracks = Math.max(tracks, result.tracks.length);
  });
  const order = [2, 0, 1];   // by type (on, off, parameter): offs, then parameters, then notes at the same moment, so a note two chords share is let go before it starts again
  list.sort((a, b) => a.at - b.at || order[a.type] - order[b.type]);
  const n = list.length;
  const out = {
    targets, colKeys: Array.from({ length: Math.max(1, tracks) }, (_, t) => `${lane.id}:${t}`),
    at: new Float64Array(n), type: new Uint8Array(n), target: new Int16Array(n), note: new Uint8Array(n), vel: new Float32Array(n),
    track: new Int16Array(n), slot: new Int32Array(n), value: new Float64Array(n), start: new Int32Array(songLength + 1),
  };
  list.forEach((e, i) => { out.at[i] = e.at; out.type[i] = e.type; out.target[i] = e.target; out.note[i] = e.note; out.vel[i] = e.vel; out.track[i] = e.track; out.slot[i] = e.slot; out.value[i] = e.value; });
  let i = 0;
  for (let t = 0; t <= songLength; t++) { while (i < n && out.at[i] < t - 1e-9) i++; out.start[t] = i; }
  return out;
}
