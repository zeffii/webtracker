// Bild: a generator built from building blocks. The node keeps a small patch of its own (`patch` on the node: its blocks, their wires,
// and the macros), edited in its popup; the compiler unpacks the patch into the instrument's graph (graph/bild.js), so the patch runs
// on the same blocks, voice by voice, as if they had been placed by hand. The node's own parameters are its macros, m1 to m8 (0..1):
// each drives one or more parameters inside the patch over a range, and like any parameter they can be pattern columns, be modulated
// and be kept by song presets.
import { freshPatch } from '../../graph/bild.js';

export const MACROS = 8;
const macroParams = Array.from({ length: MACROS }, (_, k) => ({ name: `m${k + 1}`, min: 0, max: 1, def: 0.5 }));

// What the compiler leaves in the bild node's place: the macros' values on outputs m1..m8 (one copy for all voices).
export const bildMacros = {
  type: 'bildmacros',
  inputs: [],
  outputs: macroParams.map(p => p.name),
  hidden: true,
  shared: true,
  kinds: Object.fromEntries(macroParams.map(p => [p.name, 'control'])),
  params: macroParams,
  create() {
    return {
      process(inputs, outputs, n, params, slots) {
        for (let k = 0; k < outputs.length; k++) outputs[k].fill(params[slots[k]], 0, n);
      },
    };
  },
};

// The patch's out, inside a bild patch only (the compiler takes it out: what is wired into it is the bild node's out). The popup shows
// it as the patch's speaker; there is one, and it cannot be removed.
export const bildOut = {
  type: 'bildout',
  hidden: true,
  master: true,
  inputs: ['in'],
  outputs: [],
  category: 'Output',
  shape: 'speaker',
  params: [],
  create() { return { process() {} }; },
};

export default {
  type: 'bild',
  inputs: [],
  outputs: ['out'],
  category: 'Sources',
  shape: 'rounded',
  glyph: 'bild',
  params: macroParams,
  fresh: () => ({ patch: freshPatch() }),   // a new one starts with a small patch (see graph/bild.js)
  // (never runs: the compiler puts the patch in its place)
  create() { return { process(inputs, outputs, n) { outputs[0].fill(0, 0, n); } }; },
};
