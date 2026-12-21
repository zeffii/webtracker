import { NODE_TYPES } from './nodes/index.js';
import { PARAM_CAPACITY } from './params.js';
import { sleepState, holdSamples, fallAsleep, shouldWake, SILENT, FREE } from './sleep.js';

const MAX_VOICES = 16;

// Runs compiled graphs block by block. Independent of AudioWorklet so it can
// also be driven offline (see test/smoke.mjs).
export const SCOPE_N = 2048, SCOPE_HOP = 1024;

// A stereo delay line that adds what it hears into a pair of buffers, `gap` samples late (delay compensation between instruments).
export class LagLine {
  constructor(gap) { this.gap = gap; this.l = new Float32Array(gap); this.r = new Float32Array(gap); this.at = 0; }
  addInto(left, right, fromL, fromR, n) {
    const { l, r, gap } = this;
    let at = this.at;
    for (let i = 0; i < n; i++) {
      left[i] += l[at]; right[i] += r[at];
      l[at] = fromL[i]; r[at] = fromR[i];
      if (++at === gap) at = 0;
    }
    this.at = at;
  }
}

import { Carve, CARVE_N } from './carve.js';
const KILL_MS = 120;   // how long a kill (^^^) takes to fade the instrument out before the machine is reset

export class GraphRuntime {
  instruments = new Map();
  sleepIdle = true;        // machines that have gone quiet stop running until something could make them sound (see sleep.js)
  delayComp = false;       // line the instruments up: the quicker ones are delayed to match the slowest (see latency.js)
  maxDelay = null;         // the longest delay among the instruments, in samples (found when asked, forgotten when one loads)
  graphs = new Map();      // compiled graphs, to rebuild an instrument that went bad
  samples = new Map();     // the last sample message per instrument and node, replayed on a rebuild
  stamp = 0;               // counts note events, to find the oldest voice
  onFault = null;          // called with an instrument id when it is rebuilt
  onEmit = null;           // called with (instrument id, node id, message, transfer list): what a node sends the page (the tap node's takes)
  onScope = null;          // called with (instrument id, node id, left, right): the last SCOPE_N samples a watched node put out
  killed = new Set();      // instruments a kill (^^^) has faded out and reset: not run, and asleep until a note-on wakes them
  dying = new Set();       // instruments whose kill fade has just finished: reset at the start of the next block
  cut = new Set();         // instruments the Stream Manager has switched off: not run, and deaf to notes, until Play (see worklet.js)
  prof = null;             // while the Stream Manager is open: id -> { ms, peak }, what each instrument cost since the last report
  scopes = new Map();      // watched nodes: key -> { instrument, node, l, r, at, since }
  followMap = null;        // source instrument -> the listen nodes that hear its notes: [{ id, slots, sent }] (made when first needed)
  metaTargets = new Map(); // a meta machine -> the machines it plays: a sidechain on it hears them added together (see tap)
  mixes = new Map();       // the added-together sound of a meta machine's machines, one entry for each way a sidechain asks for it
  following = new Set();   // the instruments whose notes are being passed on right now (a loop of listeners stops where it closes)
  mutedListeners = new Set();   // the instruments whose lane is muted right now (a mute flip, the lane's M, another lane's solo): they hear no new notes either

  constructor({ sampleRate, params, maxBlock = 512, wasm = null }) {
    this.wasm = wasm;           // compiled WebAssembly.Module for the DSP kernels, or null for the JS reference
    this.sampleRate = sampleRate;
    this.params = params;       // Float32Array over the shared parameter block
    this.maxBlock = maxBlock;
    // the sequencer keeps tickSamples in step with the song's tempo, and counts in `stamps` every time a pattern writes a
    // parameter (even to the value it already has), which is how a node can tell a new event from an unchanged value
    this.clock = { tickSamples: (sampleRate * 60) / (120 * 4), stamps: new Uint32Array(PARAM_CAPACITY) };
  }

  // Starts or stops watching the output of one node (the scope beside it in the graph view).
  setScope(instrument, node, on) {
    const key = `${instrument}\u0000${node}`;
    if (!on) this.scopes.delete(key);
    else if (!this.scopes.has(key)) this.scopes.set(key, { instrument, node, l: new Float32Array(SCOPE_N), r: new Float32Array(SCOPE_N), at: 0, since: 0, type: null });
  }

  // Drops every instrument and switches to a new parameter block.
  reset(params) {
    this.cut.clear(); this.killed.clear(); this.dying.clear();
    this.maxDelay = null;
    this.params = params;
    this.instruments.clear();
    this.graphs.clear();
    this.samples.clear();
    this.order = null;
    this.followMap = null;
    this.metaTargets.clear(); this.mixes.clear();
  }

  // Allocates buffers and node state. Runs on a message, not per block.
  //
  // An instrument with voices > 1 runs that many copies of the part of its graph that feeds
  // the `voices` node (or of the whole graph, when there is none); the `voices` node adds
  // the copies together and everything after it runs once. Notes go to one copy each (see
  // note()), copies that are not sounding are not run, and parameters are shared by all.
  load(compiled) {
    this.graphs.set(compiled.instrument, compiled);
    const shared = new Map();   // one plain object for each node, shared by all its voice copies: how a node that runs once per voice can know what the other voices are doing
    this.order = null;
    this.followMap = null;
    this.maxDelay = null;
    const V = Math.max(1, Math.min(MAX_VOICES, Math.round(compiled.voices ?? 1) || 1));
    const fresh = () => Array.from({ length: compiled.bufferCount }, () => new Float32Array(this.maxBlock));
    const resolver = buffers => ref => (Array.isArray(ref) ? ref.map(b => buffers[b]) : buffers[ref]);   // stereo ports are [left, right]
    const make = (n, resolve) => {
      const create = () => NODE_TYPES[n.type].create({ sampleRate: this.sampleRate, maxBlock: this.maxBlock, connected: n.connected, wasm: this.wasm, data: n.data, init: n.init, target: n.target, stereo: n.stereo === true, clock: this.clock, shared: (shared.has(n.id) ? shared : shared.set(n.id, {})).get(n.id), notes: msg => this.deliver(compiled.instrument, msg), source: n.source, tap: (id, parts) => this.tap(id, parts), bus: () => (compiled.instrument === 'master' ? this.bus : null), parts: n.parts, emit: (msg, transfer) => this.onEmit?.(compiled.instrument, n.id, msg, transfer) });
      const node = { id: n.id, instance: create(), slots: Int32Array.from(n.slots), inputs: n.inputs.map(resolve), outputs: n.outputs.map(resolve) };
      if (n.dual) {   // a mono node on a stereo signal: one copy per channel over the same parameters
        const left = node.instance, right = create();
        const side = (refs, c) => refs.map(r => (Array.isArray(r) ? r[c] : r));
        const inL = side(node.inputs, 0), inR = side(node.inputs, 1), outL = side(node.outputs, 0), outR = side(node.outputs, 1);
        node.instance = {
          process: (_in, _out, len, params, slots) => { left.process(inL, outL, len, params, slots); right.process(inR, outR, len, params, slots); },
          message: msg => { left.message?.(msg); right.message?.(msg); },
          note: msg => { left.note?.(msg); right.note?.(msg); },
        };
      }
      if (n.paramPorts) {   // a wire into a parameter port sets the parameter, from 0 to 1 on its own scale, before the node runs
        const inner = node.instance, ports = n.paramPorts;
        node.instance = {
          ...inner,
          process: (ins, outs, len, params, slots) => {
            for (const p of ports) {
              const x = Math.min(1, Math.max(0, ins[p.input][len - 1]));
              const v = p.log ? p.min * Math.pow(p.max / p.min, x) : p.min + x * (p.max - p.min);
              params[p.slot] = Number.isFinite(v) ? (p.int ? Math.round(v) : v) : params[p.slot];
            }
            inner.process(ins, outs, len, params, slots);
          },
          message: msg => inner.message?.(msg),
          note: msg => inner.note?.(msg),
        };
      }
      const bypassAt = NODE_TYPES[n.type].params.findIndex(p => p.name === 'bypass');
      if (bypassAt >= 0 && NODE_TYPES[n.type].category === 'Effects') {   // hard bypass: the input goes straight to the output
        const inner = node.instance, slot = node.slots[bypassAt];
        const pair = r => (Array.isArray(r) ? r : [r]);
        node.instance = {
          ...inner,
          process: (ins, outs, len, params, slots) => {
            if (params[slot] < 0.5) { inner.process(ins, outs, len, params, slots); return; }
            const a = pair(ins[0]), b = pair(outs[0]);
            for (let c = 0; c < b.length; c++) b[c].set((a[c] ?? a[0]).subarray(0, len), 0);
          },
          message: msg => inner.message?.(msg),
          note: msg => inner.note?.(msg),
        };
      }
      return node;
    };
    const buffers0 = fresh(), resolve0 = resolver(buffers0);
    const inst = { nodes: [], sets: [], byId: new Map(), left: null, right: null, amp: compiled.amp, send: compiled.send, lead: compiled.lead, ampPrev: 1, latency: compiled.latency ?? 0, lag: null };
    const register = (node, at) => { const list = inst.byId.get(node.id) ?? []; list[at] = node; inst.byId.set(node.id, list); };
    this.instruments.set(compiled.instrument, inst);
    inst.sleep = compiled.instrument === 'master' ? null : sleepState(compiled, NODE_TYPES);   // the master has no voices to wake it: it always runs   // null: this machine never sleeps
    inst.peak = 0;                                   // the peak of its last block, for the sidechains that listen to it

    inst.columnVoice = compiled.nodes.some(n => NODE_TYPES[n.type]?.columnVoice === true);
    inst.pre = [];   // shared nodes that run before the voices (see below)
    if (V === 1) {
      inst.nodes = compiled.nodes.map(n => make(n, resolve0));
      inst.nodes.forEach(node => register(node, 0));
      inst.left = buffers0[compiled.master[0]];
      inst.right = buffers0[compiled.master[1]];
      return;
    }

    // Which nodes are per voice: those that feed a voices node, or all of them without one.
    // A node type marked `shared` (the ctrl node) is never copied per voice, even when it feeds something that is: one
    // copy runs first and every voice reads its output, so a sweep is the same for all of them.
    const isShared = n => NODE_TYPES[n.type]?.shared === true && n.inputs.length === 0;
    const sharedBufs = new Set(compiled.nodes.filter(isShared).flatMap(n => n.outputs.flat()));
    const producer = new Map();
    compiled.nodes.forEach((n, i) => n.outputs.flat().forEach(b => producer.set(b, i)));
    const boundary = compiled.nodes.map((n, i) => (n.type === 'voices' ? i : -1)).filter(i => i >= 0);
    const perVoice = new Set();
    const visit = i => {
      if (perVoice.has(i)) return;
      perVoice.add(i);
      for (const b of compiled.nodes[i].inputs.flat()) if (producer.has(b) && !sharedBufs.has(b)) visit(producer.get(b));
    };
    if (boundary.length) for (const i of boundary) for (const b of compiled.nodes[i].inputs.flat()) { if (producer.has(b) && !sharedBufs.has(b)) visit(producer.get(b)); }
    else compiled.nodes.forEach((_, i) => perVoice.add(i));
    compiled.nodes.forEach((n, i) => { if (isShared(n)) perVoice.delete(i); });
    for (const i of boundary) perVoice.delete(i);   // a voices node is shared, whatever feeds it

    const mixing = boundary.length === 0;
    const mixL = new Float32Array(this.maxBlock), mixR = new Float32Array(this.maxBlock);
    for (let v = 0; v < V; v++) {
      const buffers = v === 0 ? buffers0 : fresh(), resolve = ref => { const at = b => (sharedBufs.has(b) ? buffers0[b] : buffers[b]); return Array.isArray(ref) ? ref.map(at) : at(ref); };
      const set = {
        nodes: compiled.nodes.filter((_, i) => perVoice.has(i)).map(n => make(n, resolve)),
        taps: mixing ? [[buffers[compiled.master[0]], buffers[compiled.master[1]]]] : boundary.map(i => resolve(compiled.nodes[i].inputs[0])),
        active: false, released: false, silent: 0, note: -1, stamp: 0, releasedAt: 0,
      };
      set.nodes.forEach(node => register(node, v));
      inst.sets.push(set);
    }
    // the shared part, in graph order; a voices node adds the active copies' taps
    compiled.nodes.forEach((n, i) => {
      if (perVoice.has(i)) return;
      const node = make(n, resolve0);
      if (isShared(n)) { inst.pre.push(node); register(node, 0); return; }
      if (n.type === 'voices') {
        const at = boundary.indexOf(i), [outL, outR] = node.outputs[0];
        node.instance = {
          process: (_in, _out, len) => {
            outL.fill(0, 0, len); outR.fill(0, 0, len);
            for (const s of inst.sets) {
              if (!s.active) continue;
              const [l, r] = s.taps[at];
              for (let k = 0; k < len; k++) { outL[k] += l[k]; outR[k] += r[k]; }
            }
          },
        };
      }
      inst.nodes.push(node);
      register(node, 0);
    });
    inst.mixing = mixing;
    inst.left = mixing ? mixL : buffers0[compiled.master[0]];
    inst.right = mixing ? mixR : buffers0[compiled.master[1]];
  }

  // Message for one node (every copy of it), for example the sample data for a sampler.
  message(instrument, nodeId, msg) {
    if (msg.type === 'sample' || msg.type === 'curve' || msg.type === 'spectrum' || msg.type === 'waves' || msg.type === 'wave' || msg.type === 'env' || msg.type === 'table' || msg.type === 'pair' || msg.type === 'taps' || msg.type === 'bank' || msg.type === 'gate' || msg.type === 'chords' || msg.type === 'code') this.samples.set(`${instrument}\u0000${nodeId}\u0000${msg.type}${msg.slot ?? ''}`, msg);   // replayed if the instrument is rebuilt
    const inst = this.instruments.get(instrument);
    if (inst?.sleep) inst.sleep.woken = true;
    for (const node of inst?.byId.get(nodeId) ?? []) node.instance.message?.(msg);
  }

  // The listen nodes that hear the notes of an instrument (see listen.js).
  listenersOf(id) {
    if (!this.followMap) {
      this.followMap = new Map();
      for (const [inst, graph] of this.graphs) {
        for (const n of graph.nodes) {
          const node = n.type === 'listen' && n.source ? this.instruments.get(inst)?.byId.get(n.id)?.[0] : null;
          if (!node) continue;
          if (!this.followMap.has(n.source)) this.followMap.set(n.source, []);
          this.followMap.get(n.source).push({ id: inst, slots: node.slots, sent: new Map() });
        }
      }
    }
    return this.followMap.get(id);
  }

  // Passes a note of an instrument on to the instruments that listen to it. The note off finds the note that was
  // really played (the transpose may have changed since); with `on` at 0 only the endings still go through.
  passOn(instrument, msg) {
    const list = this.listenersOf(instrument);
    if (!list || this.following.has(instrument)) return;
    this.following.add(instrument);
    try {
      for (const f of list) {
        if (this.following.has(f.id)) continue;   // it is already passing a note on: a loop closes here
        const on = this.params[f.slots[0]] >= 0.5, shift = Math.round(this.params[f.slots[1]]), scale = this.params[f.slots[2]];
        const at = n => Math.min(127, Math.max(0, n + shift));
        let out = msg;
        if (msg.type === 'noteOn') {
          if (!on || this.mutedListeners.has(f.id)) continue;   // (a muted lane's instrument does not play what it hears)
          out = { ...msg, note: at(msg.note), vel: Math.min(1, (msg.vel ?? 1) * scale), from: msg.from >= 0 ? at(msg.from) : msg.from };
          f.sent.set(msg.note, out.note);
        } else if (msg.type === 'noteOff') {
          const was = f.sent.get(msg.note);
          if (was === undefined && !on) continue;
          out = { ...msg, note: was ?? at(msg.note) };
          f.sent.delete(msg.note);
        } else if (msg.type === 'noteCut') f.sent.clear();
        else if (msg.type === 'allOff') f.sent.clear();
        this.note(f.id, out);
      }
    } finally { this.following.delete(instrument); }
  }

  // Note events go to every voice-aware node of the instrument. With several voices, a note on
  // takes a silent voice, else the one that was released longest ago, else the oldest; a note
  // off releases the newest voice playing that note; all-off releases them all; a cut stops them.
  note(instrument, msg) {
    this.passOn(instrument, msg);
    const inst = this.instruments.get(instrument);
    if (!inst || this.cut.has(instrument)) return;
    msg = this.tuned(instrument, inst, msg);
    if (!msg) return;
    if (inst.sleep) inst.sleep.woken = true;
    if (this.killed.has(instrument)) {   // a killed machine sleeps until a note-on: then it runs again, from its reset state
      if (msg.type !== 'noteOn') return;
      this.killed.delete(instrument);
    }
    if (inst.kill && msg.type === 'noteOn') inst.kill = undefined;   // a note arriving during the fade keeps the machine
    if (inst.arp === undefined) {   // an arp node takes the notes first and plays what it makes (see deliver)
      const id = this.graphs.get(instrument)?.nodes.find(n => NODE_TYPES[n.type]?.noteFilter)?.id;
      inst.arp = id !== undefined ? inst.byId.get(id)?.[0] ?? null : null;
    }
    if (inst.arp && (msg.type === 'noteOn' || msg.type === 'noteOff' || msg.type === 'allOff' || msg.type === 'noteCut')) { inst.arp.instance.input(msg, this.params, inst.arp.slots); return; }
    this.deliver(instrument, msg);
  }

  // The machine's master tune (graph.tune, semitones) moves every note on its way in. A note off finds the note that was really
  // started (the tune may have changed since). Notes pushed past 0..127 are dropped.
  tuned(instrument, inst, msg) {
    const shift = this.graphs.get(instrument)?.tune ?? 0;
    inst.tunedNotes ??= new Map();
    if (msg.type === 'noteOn') {
      if (shift === 0) { inst.tunedNotes.delete(msg.note); return msg; }
      const note = msg.note + shift;
      if (note < 0 || note > 127) return null;
      inst.tunedNotes.set(msg.note, note);
      const from = msg.from >= 0 ? Math.min(127, Math.max(0, msg.from + shift)) : msg.from;
      return { ...msg, note, from };
    }
    if (msg.type === 'noteOff') {
      const was = inst.tunedNotes.get(msg.note);
      if (was === undefined) return shift === 0 ? msg : { ...msg, note: Math.min(127, Math.max(0, msg.note + shift)) };
      inst.tunedNotes.delete(msg.note);
      return { ...msg, note: was };
    }
    if (msg.type === 'noteCut' || msg.type === 'allOff') inst.tunedNotes.clear();
    return msg;
  }

  // The notes as the voices get them: a note on takes a silent voice, and so on (see note).
  deliver(instrument, msg) {
    const inst = this.instruments.get(instrument);
    if (!inst) return;
    if (inst.sets.length > 0) {   // nodes outside the voices (the note trigger, and an envelope that works on the mixed sound) hear every note once, not per voice
      for (const node of inst.pre) node.instance.note?.(msg);
      for (const node of inst.nodes) node.instance.note?.(msg);
    }
    if (inst.sets.length === 0) {
      for (const node of inst.nodes) node.instance.note?.(msg);
      return;
    }
    const send = set => { for (const node of set.nodes) node.instance.note?.(msg); };
    const release = set => { set.released = true; set.releasedAt = ++this.stamp; };
    if (msg.type === 'noteOn') {
      // a node type marked `columnVoice` keeps a note column on one voice: the next note of a column that is still sounding
      // (msg.from is the note it replaces, msg.col names the column) goes to the voice that played the last, which can then
      // glide or slide into it
      let pick = inst.columnVoice && msg.from >= 0 && msg.col !== undefined ? inst.sets.find(s => s.active && s.col === msg.col) : null;
      if (!pick) pick = inst.sets.find(s => !s.active);
      if (!pick) {
        for (const s of inst.sets) {
          if (s.released ? !pick?.released || s.releasedAt < pick.releasedAt : !pick?.released && (!pick || s.stamp < pick.stamp)) pick = s;
        }
      }
      Object.assign(pick, { active: true, released: false, silent: 0, note: msg.note, col: msg.col, stamp: ++this.stamp });
      send(pick);
    } else if (msg.type === 'noteOff') {
      let best = null;
      for (const s of inst.sets) if (s.active && !s.released && s.note === msg.note && (!best || s.stamp > best.stamp)) best = s;
      if (best) { release(best); send(best); }
    } else if (msg.type === 'allOff') {
      for (const s of inst.sets) if (s.active && !s.released) { release(s); send(s); }
    } else if (msg.type === 'noteCut') {
      for (const s of inst.sets) { send(s); s.active = false; }
    } else {
      for (const s of inst.sets) if (s.active) send(s);
    }
  }

  // Switches one instrument off (its voices stop, it is skipped, notes for it are dropped) or back on.
  setCut(id, on) {
    if (on) { this.note(id, { type: 'noteCut' }); this.cut.add(id); const inst = this.instruments.get(id); if (inst) { inst.left.fill(0); inst.right.fill(0); } }
    else this.cut.delete(id);
  }

  // What each instrument is doing now, for the Stream Manager: live voices, the voices it has, and the peak of its last block.
  streamStats() {
    const rows = {};
    for (const [id, inst] of this.instruments) {
      const p = this.prof?.get(id);
      rows[id] = { v: inst.sets.length ? inst.sets.filter(s => s.active).length : 0, vt: inst.sets.length, peak: p?.peak ?? 0, ms: p?.ms ?? 0, cut: this.cut.has(id), asleep: !!inst.sleep?.asleep };
    }
    return rows;
  }

  // Every voice of every instrument stops at once.
  panic() {
    for (const id of this.instruments.keys()) this.note(id, { type: 'noteCut' });
  }

  // The sound of an instrument that has already run in this block, for a sidechain node: its left and right buffers, or null
  // when it does not exist or has not run yet (so a loop of listeners, should one get in, hears silence instead of looping).
  // A meta machine has no sound of its own: what is heard is the machines it plays added together (or, with `parts`, the ones listed).
  tap(id, parts = null) {
    const played = this.metaTargets.get(id);
    if (played) return this.tapMix(id, parts ? played.filter(t => parts.includes(t)) : played);
    const inst = this.instruments.get(id);
    return inst && inst.block === this.blockNo ? inst : null;
  }

  tapMix(id, list) {
    const key = `${id}|${list.join(',')}`;
    let mix = this.mixes.get(key);
    if (!mix) this.mixes.set(key, mix = { left: new Float32Array(this.maxBlock), right: new Float32Array(this.maxBlock), block: -1 });
    if (mix.block !== this.blockNo) {   // once for each block, however many nodes ask
      mix.block = this.blockNo;
      mix.left.fill(0); mix.right.fill(0);
      for (const t of list) {
        const inst = this.instruments.get(t);
        if (!inst || inst.block !== this.blockNo) continue;
        for (let i = 0; i < this.blockSize; i++) { mix.left[i] += inst.left[i]; mix.right[i] += inst.right[i]; }
      }
    }
    return mix;
  }

  // Which machines each meta machine plays: { metaId: [machine ids] }. Replaces what was set before.
  setMetaSources(map) {
    this.metaTargets = new Map(Object.entries(map ?? {}).filter(([, list]) => list?.length));
    this.mixes.clear();
    this.order = null;
  }

  // The order the instruments run in: one that listens to another (through a sidechain node) comes after it. Otherwise the
  // order they were loaded in. A loop among them is cut where it closes.
  runOrder() {
    if (this.order) return this.order;
    const order = [], state = new Map();
    const visit = id => {
      if (state.has(id)) return;
      state.set(id, 1);
      for (const n of this.graphs.get(id)?.nodes ?? []) {
        if (n.type !== 'sidechain' || !n.source || !this.instruments.has(n.source)) continue;
        for (const t of this.metaTargets.get(n.source) ?? []) if (this.instruments.has(t)) visit(t);   // a meta machine's sound is its machines': they run first
        visit(n.source);
      }
      order.push(id);
    };
    for (const id of this.instruments.keys()) visit(id);
    const at = order.indexOf('master');   // the master graph (its effects on the summed bus) runs last
    if (at >= 0 && at < order.length - 1) order.push(order.splice(at, 1)[0]);
    return (this.order = order);
  }

  // Kill (the ^^^ cell): the instrument's output fades out over KILL_MS, then the machine is reset (voices, delay lines and reverb
  // tails all cleared; its parameters stay as they are) and it is not run at all until a note-on wakes it.
  kill(id) {
    if (!this.following.has(id)) {   // a listener is killed with the instrument it listens to
      this.following.add(id);
      try { for (const f of this.listenersOf(id) ?? []) if (this.params[f.slots[0]] >= 0.5) this.kill(f.id); } finally { this.following.delete(id); }
    }
    const inst = this.instruments.get(id);
    if (!inst || inst.kill || this.killed.has(id) || this.cut.has(id)) return;
    const total = Math.max(1, Math.round(KILL_MS * this.sampleRate / 1000));
    inst.kill = { left: total, total };
  }

  setDelayComp(on) { this.delayComp = on === true; this.maxDelay = null; }

  // Machine sleep on or off for every machine (Config); off wakes the sleeping ones.
  setSleep(on) {
    this.sleepIdle = on !== false;
    if (!this.sleepIdle) for (const inst of this.instruments.values()) if (inst.sleep) { inst.sleep.asleep = false; inst.sleep.quiet = 0; }
  }

  // Asleep this block? Wakes the machine when something could make it sound (see sleep.js). A sleeping machine's buffers hold silence.
  dozing(id, inst, n) {
    const z = inst.sleep;
    if (!z?.asleep) return false;
    if (!this.sleepIdle || inst.kill || shouldWake(z, this.params, this.clock.stamps, id => this.instruments.get(id)?.peak ?? 0)) { z.asleep = false; z.quiet = 0; z.woken = false; return false; }
    if (inst.keep === undefined) {   // the free-running modulators outside the voices: they keep time while it sleeps
      const types = new Map((this.graphs.get(id)?.nodes ?? []).map(k => [k.id, k.type]));
      inst.keep = [...inst.pre, ...inst.nodes].filter(node => FREE.has(types.get(node.id)));
    }
    for (const node of inst.keep) node.instance.process(node.inputs, node.outputs, n, this.params, node.slots);
    return true;
  }

  // After a machine has run: counts its silence, and puts it to sleep once that has lasted long enough with no voice sounding.
  settle(inst, n) {
    const z = inst.sleep;
    if (!z || !this.sleepIdle) return;
    z.woken = false;
    if (inst.peak >= SILENT || inst.kill || inst.sets.some(s => s.active)) { z.quiet = 0; return; }
    z.quiet += n;
    if (z.quiet < holdSamples(z, this.params, this.sampleRate)) return;
    fallAsleep(z, this.params, this.clock.stamps);
    inst.left.fill(0); inst.right.fill(0);
    inst.peak = 0;
  }

  // How many samples everything is held back by, with delay compensation on: the delay of the slowest instrument.
  alignment() {
    if (!this.delayComp) return 0;
    if (this.maxDelay === null) { let m = 0; for (const [id, inst] of this.instruments) if (id !== 'master') m = Math.max(m, inst.latency ?? 0); this.maxDelay = m; }
    return this.maxDelay;
  }

  // The carve stage's settings from the master lane's slots (set by the sequencer), or null when it is off.
  carveSettings() {
    const c = this.carveSlots;
    if (!c || c.carve === undefined || this.params[c.carve] < 0.5) return null;
    return { amount: this.params[c.cvamt] ?? 0.5, depth: this.params[c.cvdepth] ?? 6, focus: this.params[c.cvfocus] ?? 0.6 };
  }

  // Samples the whole mix is late by because of the carve stage (a window), 0 when it is off.
  carveLatency() { return this.carveSettings() ? CARVE_N : 0; }

  process(left, right, n) {
    left.fill(0, 0, n);
    right.fill(0, 0, n);
    if (this.dying.size) { for (const id of this.dying) { this.rebuild(id); this.killed.add(id); } this.dying.clear(); }   // the fades that ended last block
    this.blockNo = (this.blockNo ?? 0) + 1;
    this.blockSize = n;
    this.bus = [left, right];   // what the master graph's Mix node hears: everything added so far
    const cv = this.carveSettings();
    if (cv) { this.carve ??= new Carve(this.sampleRate, this.maxBlock); if (!this.carving) this.carve.reset(); }
    this.carving = !!cv;
    let flushed = !cv;
    const flush = () => { flushed = true; this.carve.pull(left, right, n, cv.amount, cv.depth, cv.focus); };   // the lanes, carved and added, are the bus
    for (const id of this.runOrder()) {
      if (!flushed && id === 'master') flush();
      const inst = this.instruments.get(id);
      if (!inst) continue;
      if (this.cut.has(id) || this.killed.has(id)) { this.onLane?.(id, inst.left, inst.right, n); continue; }   // switched off in the Stream Manager: it runs nothing, and its buffers hold silence
      if (this.dozing(id, inst, n)) { inst.block = this.blockNo; this.onLane?.(id, inst.left, inst.right, n); continue; }   // asleep: nothing runs, its buffers hold silence (a sidechain on it hears that)
      const t0 = this.prof ? Date.now() : 0;
      for (const node of inst.pre) node.instance.process(node.inputs, node.outputs, n, this.params, node.slots);
      if (inst.sets.length) {
        if (inst.mixing) { inst.left.fill(0, 0, n); inst.right.fill(0, 0, n); }
        for (const set of inst.sets) {
          if (!set.active) continue;
          for (const node of set.nodes) node.instance.process(node.inputs, node.outputs, n, this.params, node.slots);
          let peak = 0;
          for (const [l, r] of set.taps) for (let i = 0; i < n; i++) { const a = Math.abs(l[i]), b = Math.abs(r[i]); if (a > peak) peak = a; if (b > peak) peak = b; }
          set.silent = peak < 1e-5 ? set.silent + 1 : 0;
          if (set.released && set.silent >= 3 && !set.nodes.some(nd => nd.instance.busy)) set.active = false;   // finished: it stops costing anything (a node can say it is still in its release, since a pulse train is silent between its pulses)
          if (inst.mixing) {
            const [l, r] = set.taps[0];
            for (let i = 0; i < n; i++) { inst.left[i] += l[i]; inst.right[i] += r[i]; }
          }
        }
      }
      for (const node of inst.nodes) {
        node.instance.process(node.inputs, node.outputs, n, this.params, node.slots);
      }
      if (inst.amp !== undefined) {   // the channel stage: the level eased across the block, one multiply per sample
        const to = this.params[inst.amp], from = inst.ampPrev;
        if (from !== 1 || to !== 1) for (let i = 0; i < n; i++) { const g = from + (to - from) * (i + 1) / n; inst.left[i] *= g; inst.right[i] *= g; }
        inst.ampPrev = to;
      }
      if (inst.kill) {   // a kill in progress: the output eases to nothing across the block
        const k = inst.kill, from = k.left / k.total, to = Math.max(0, k.left - n) / k.total;
        for (let i = 0; i < n; i++) { const g = from + (to - from) * (i + 1) / n; inst.left[i] *= g; inst.right[i] *= g; }
        k.left -= n;
        if (k.left <= 0) { inst.kill = undefined; this.dying.add(id); }
      }
      let sum = 0;
      for (let i = 0; i < n; i++) sum += inst.left[i] + inst.right[i];
      if (!Number.isFinite(sum)) {   // one instrument has gone bad: rebuild it, and keep the others sounding
        this.rebuild(id);
        this.onFault?.(id);
        continue;
      }
      inst.block = this.blockNo;
      let pk = 0;
      for (let i = 0; i < n; i++) { const a = Math.abs(inst.left[i]), b = Math.abs(inst.right[i]); if (a > pk) pk = a; if (b > pk) pk = b; }
      inst.peak = pk;
      if (this.prof) {
        const p = this.prof.get(id) ?? this.prof.set(id, { ms: 0, peak: 0 }).get(id);
        p.ms += Date.now() - t0; if (pk > p.peak) p.peak = pk;
      }
      this.onLane?.(id, inst.left, inst.right, n);   // the page's layered spectrum, when it is on
      if (this.scopes.size) for (const scope of this.scopes.values()) if (scope.instrument === id) this.watch(scope, inst, n);
      this.settle(inst, n);
      if (inst.sleep?.asleep) continue;   // it just fell asleep: this block was silent anyway
      if (inst.send !== undefined && this.params[inst.send] < 0.5) continue;   // out node's master switch off: heard only by sidechain nodes, not in the mix
      if (id === 'master' && this.graphs.get(id)?.wired) {   // effects on the bus: what the master graph makes replaces the bus
        left.set(inst.left.subarray(0, n), 0); right.set(inst.right.subarray(0, n), 0);
        continue;
      }
      if (id === 'master') continue;   // nothing wired into its Out: the bus goes on as it is
      const gap = this.alignment() - (inst.latency ?? 0);   // a quicker instrument waits for the slowest
      if (cv) {   // carve: the lane goes to the carve stage instead of the sum
        let sl = inst.left, sr = inst.right;
        if (gap > 0) {
          if (inst.lag?.gap !== gap) inst.lag = new LagLine(gap);
          const tl = (this.carveTemp ??= [new Float32Array(this.maxBlock), new Float32Array(this.maxBlock)])[0], tr = this.carveTemp[1];
          tl.fill(0, 0, n); tr.fill(0, 0, n);
          inst.lag.addInto(tl, tr, inst.left, inst.right, n); sl = tl; sr = tr;
        } else inst.lag = null;
        this.carve.push(id, sl, sr, n, inst.lead !== undefined && this.params[inst.lead] >= 0.5);
      } else if (gap > 0) {
        if (inst.lag?.gap !== gap) inst.lag = new LagLine(gap);
        inst.lag.addInto(left, right, inst.left, inst.right, n);
      } else {
        inst.lag = null;
        for (let i = 0; i < n; i++) {
          left[i] += inst.left[i];
          right[i] += inst.right[i];
        }
      }
    }
    if (!flushed) flush();   // no master lane to wait for
  }

  // Keeps the last SCOPE_N samples of a node's first output in a ring (the voices' copies added together when it is a
  // per-voice node) and hands them over, oldest first, every SCOPE_HOP samples. A mono output is shown on both sides.
  watch(s, inst, n) {
    const list = inst.byId.get(s.node);
    if (!list) return;
    s.type ??= this.graphs.get(s.instrument)?.nodes.find(k => k.id === s.node)?.type;
    const tl = (this.scopeTemp ??= [new Float32Array(this.maxBlock), new Float32Array(this.maxBlock)])[0], tr = this.scopeTemp[1];
    const pair = node => { const o = node.outputs; return Array.isArray(o[0]) ? o[0] : s.type === 'out' ? [o[0], o[1]] : [o[0], o[0]]; };
    let l, r;
    if (list.length === 1) [l, r] = pair(list[0]);
    else {
      tl.fill(0, 0, n); tr.fill(0, 0, n);
      list.forEach((node, v) => {
        if (!node || !inst.sets[v]?.active) return;
        const [a, b] = pair(node);
        for (let i = 0; i < n; i++) { tl[i] += a[i]; tr[i] += b[i]; }
      });
      l = tl; r = tr;
    }
    for (let i = 0; i < n; i++) { s.l[s.at] = l[i]; s.r[s.at] = r[i]; s.at = (s.at + 1) % SCOPE_N; }
    s.since += n;
    if (s.since < SCOPE_HOP) return;
    s.since = 0;
    const outL = new Float32Array(SCOPE_N), outR = new Float32Array(SCOPE_N), tail = SCOPE_N - s.at;
    outL.set(s.l.subarray(s.at), 0); outL.set(s.l.subarray(0, s.at), tail);
    outR.set(s.r.subarray(s.at), 0); outR.set(s.r.subarray(0, s.at), tail);
    this.onScope?.(s.instrument, s.node, outL, outR);
  }

  // Fresh node state for an instrument, with its samples put back.
  rebuild(id) {
    this.load(this.graphs.get(id));
    for (const [key, msg] of this.samples) {
      const [instrument, nodeId] = key.split('\u0000');
      if (instrument === id) this.message(id, nodeId, msg);
    }
  }
}
