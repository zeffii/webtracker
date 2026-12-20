import { samplerPreset } from './presets.js';
import { kick2 } from './drumkick2.js';
import { TEMPLATES } from './genexpr/templates.js';

// The sampler's pattern format is fixed by these lists. Each exposed entry becomes
// a column that writes the named node parameter (2hex, or 4hex with bits: 16).
// The command table gives the CCXXYY column its meaning; the ids are free to change.
export const samplerExposed = [
  { node: 'sampler', param: 'sample', label: 'Smp' },             // which sample of the instrument's list: 00 the first
  { node: 'sampler', param: 'offset', label: 'Off', bits: 16 },   // where the note starts: 0000 start, FFFF end
  { node: 'sampler', param: 'retrig', label: 'Rtg', bits: 16 },   // ticks between repeats: 1000 is one tick, 0 off
  { node: 'filter', param: 'cutoff', label: 'Cut', scale: 'log' },
  { node: 'filter', param: 'resonance', label: 'Res' },
  { node: 'delay', param: 'mix', label: 'Mix' },
  { node: 'delay', param: 'time', label: 'Time', bits: 16 },
];

// The groups that the Ax reset commands and the settings slots (70 save, 71 load) work on; the bits add up. A reset puts
// the parameters back to what the instrument starts with.
export const samplerGroups = {
  1: ['shift', 'ramp', 'accel', 'step', 'slide', 'flip', 'prob', 'retrigMin', 'retrigMax', 'retrigPow', 'cutScale', 'cutStep', 'stretchSub', 'stretchTicks', 'stretchKeep'],   // on retrigger
  2: ['jOffset', 'jPitch', 'jPan', 'jTime', 'jLevel', 'jCutoff', 'jTimeSub'],   // humanization
  4: ['filterType', 'filterCutoff', 'filterRes', 'cutDown', 'cutUp'],            // the filter
  8: ['vibSpeed', 'vibDepth', 'vibWave', 'lfoSpeed', 'lfoDepth', 'lfoWave', 'vibPhase', 'lfoPhase'],   // vibrato and LFO
};

// The IT channels' pattern columns (Ins, Vol, and Off as the sampler's) and commands: 01 the effect word of an IT cell (010404 is D04, 011A80 is
// Z80), 02 the level, FF the Off column's block count (Off then holds the low four hex digits of a frame) and F0 back to a fraction.
export const IT_EXPOSED = [{ node: 'ch', param: 'ins', label: 'Ins', long: 'Instrument' }, { node: 'ch', param: 'vcol', label: 'Vol', long: 'Volume column' }, { node: 'ch', param: 'offset', label: 'Off', long: 'Sample offset', bits: 16 }];
// The sampler's pitch and volume commands on the IT channels, with the sampler's numbers: 1E subticks per tick, 20-23 slides, 24 glide,
// 40-42 vibrato, 50 vibrato phase now, 51 vibrato phase of each note; 18-1D and 90-93 the volume slides; and F1, one of the sample's
// ranges (as the sampler's)
export const IT_PITCH_COMMANDS = [[0x1E, 'subdivide'], [0x20, 'portDown'], [0x21, 'portUp'], [0x22, 'portFineDown'], [0x23, 'portFineUp'], [0x24, 'portTo'],
  [0x40, 'vibSpeed'], [0x41, 'vibDepth'], [0x42, 'vibWave'], [0x50, 'vibSync'], [0x51, 'vibPhase'], [0xF1, 'range'],
  [0x18, 'volLin'], [0x19, 'volLog'], [0x1A, 'volDown'], [0x1B, 'volUp'], [0x1C, 'volFineDown'], [0x1D, 'volFineUp'],
  [0x90, 'volDownMs'], [0x91, 'volUpMs'], [0x92, 'volFineDownMs'], [0x93, 'volFineUpMs'], [0x0A, 'reverse']];
export const IT_COMMANDS = [
  { id: 0x01, node: 'ch', param: 'fx' },
  { id: 0x02, node: 'ch', param: 'level' },
  { id: 0xFF, node: 'ch', param: 'blockCount' },
  { id: 0xF0, node: 'ch', param: 'blockCount', fixed: 65535 },
  ...IT_PITCH_COMMANDS.map(([id, param]) => ({ id, node: 'ch', param })),
];

export const samplerCommands = [
  // Ax resets, additively: 1 the retrigger settings, 2 humanization, 4 the filter, 8 vibrato and LFO (A0 and AF all of them). 70 saves
  // and 71 loads those settings (xx: which, added up, yy: one of 16 slots, 00 to 0F), for the lane.
  ...Array.from({ length: 16 }, (_, k) => ({ id: 0xA0 + k, reset: k === 0 ? 15 : k })),
  { id: 0x70, setting: 'save' },
  { id: 0x71, setting: 'load' },
  { id: 0x01, node: 'filter', param: 'cutoff', scale: 'log' },
  { id: 0x02, node: 'filter', param: 'resonance' },
  { id: 0x03, node: 'delay', param: 'time' },
  { id: 0x04, node: 'delay', param: 'feedback' },
  { id: 0x05, node: 'delay', param: 'mix' },
  { id: 0x06, node: 'sampler', param: 'nnaFade' },
  { id: 0x1F, node: 'sampler', param: 'nnaAll' },   // 1F: 1 (the default) makes a new note fade out the one-shot its column was still playing (over the nnaFade time); 0 leaves one-shots to ring
  // Repeats (Off and Rtg are columns); each stays set until written again. 07 repeats: how many (a count;
  // 0 until the note ends). 08 shift: how far each repeat's start moves (8000 none, above goes forward, below
  // back). 09 ramp: each repeat's volume multiplier (C000 is x1, 8000 halves it). 0A reverse: 1 plays backwards,
  // the offset then counting from the end.
  { id: 0x07, node: 'sampler', param: 'repeats' },
  { id: 0x08, node: 'sampler', param: 'shift' },
  { id: 0x09, node: 'sampler', param: 'ramp' },
  { id: 0x0A, node: 'sampler', param: 'reverse' },
  // 10 slice: start at a slice marker of the sample (set on the Samples screen), 0000 the first, 0001 the second
  // and so on, sorted by position. It wins over the Off column while it points at a marker; FFFF puts Off back in charge.
  { id: 0x10, node: 'sampler', param: 'slice' },
  // F1 range: play range xxyy of the sample (drawn in the range strip on the Samples screen), from its start to its end, no loop; numbered
  // by start and then end. It wins over the slice and Off while it points at a range; FFFF turns it off.
  { id: 0xF1, node: 'sampler', param: 'range' },
  // Grains and texture (everything defaults to off). 0B grain: how long each sound lasts, 1000 is one tick; with it the
  // repeats overlap instead of cutting each other. 0C edge: how much of a grain is fade. 0D accel: each repeat's interval
  // is multiplied by this, 8000 is x1. 0E step: semitones each repeat is higher, 8000 none, 0800 one semitone. 0F slide: pitch
  // bend in semitones per tick while a sound plays. 11 flip: 1 plays every repeat the other way round. 12 prob: the chance a
  // repeat sounds, FFFF always. 13 to 17 jitter (random, up to the amount): offset, pitch, pan, timing, level.
  // Volume slides, as in UnwieldyTracker (XXYY: XX the time in subticks, six to a tick, 00 at once; YY the amount). 18 linear slide to level
  // YY/40 (40 is the sound's own level); 19 the same evenly in dB; 1A down by YY dB; 1B up by YY dB; 1C down and 1D up by YY/256 dB.
  // 90 to 93 are 1A to 1D with XX in tens of milliseconds. Written while a sound plays they slide it; before a note, every sound of the
  // note. 0000 turns them off.
  { id: 0x18, node: 'sampler', param: 'volLin' },
  { id: 0x19, node: 'sampler', param: 'volLog' },
  { id: 0x1A, node: 'sampler', param: 'volDown' },
  { id: 0x1B, node: 'sampler', param: 'volUp' },
  { id: 0x1C, node: 'sampler', param: 'volFineDown' },
  { id: 0x1D, node: 'sampler', param: 'volFineUp' },
  { id: 0x1E, node: 'sampler', param: 'subdivide' },   // subticks in a tick (default 6), for the time of the slides
  // FF absolute offset: the Off column then holds the low four hex digits of a frame number and the value of FF the number of full
  // 65536-frame blocks before it (the hh of hh:hhhh): Off 0300 with FF 0002 starts at frame 2:0300. It stays until F0 (any value)
  // puts Off back to a fraction of the sample.
  { id: 0xFF, node: 'sampler', param: 'blockCount' },
  { id: 0xF0, node: 'sampler', param: 'blockCount', fixed: 65535 },
  // Pitch, retrigger limits and timed cuts (the ideas of UnwieldyTracker's portamento, retrigger limit, cut and release commands).
  // 20 to 23 slide the pitch: XXYY, XX semitones (the fine ones XX/256) over YY subticks, like the volume slides. 24 portamento to the
  // note: a note that follows one still sounding in its column bends to the new pitch over XXY.Y subticks instead of restarting.
  // 25 and 26: the shortest (XX.YY) and longest (XXYY) subticks between repeats, 0000 no limit. 27: the nth interval is also multiplied
  // by n to the power (value - 8000) / 4000. 28 cut and 29 release every sound after XXX.Y ticks (0010 is one tick, 0018 one and a
  // half); 2A: each repeat multiplies those times by this, 8000 is x1.
  { id: 0x20, node: 'sampler', param: 'portDown' },
  { id: 0x21, node: 'sampler', param: 'portUp' },
  { id: 0x22, node: 'sampler', param: 'portFineDown' },
  { id: 0x23, node: 'sampler', param: 'portFineUp' },
  { id: 0x24, node: 'sampler', param: 'portTo' },
  { id: 0x25, node: 'sampler', param: 'retrigMin' },
  { id: 0x26, node: 'sampler', param: 'retrigMax' },
  { id: 0x27, node: 'sampler', param: 'retrigPow' },
  { id: 0x28, node: 'sampler', param: 'cutAfter' },
  { id: 0x29, node: 'sampler', param: 'releaseAfter' },
  { id: 0x2A, node: 'sampler', param: 'cutScale' },
  // Stretch, jumps, a filter on each sound, vibrato and cutoff LFO (the ideas of UnwieldyTracker's 10/14/15, 60 to 67, 30 to 53).
  // 2B, 2C, 2D stretch the whole sample over xxyy-8000 subticks, ticks, ticks kept when the repeat time changes. 60 to 67 jump in the wave of the
  // sounds playing: subticks or ticks, ahead or back, by the sample's own time or the playing speed. 30 filter type, 31 cutoff, 32 resonance,
  // 33 and 34 cutoff slides, 35 cutoff step per repeat, 38 humanize cutoff, 39 humanize timing. 40 to 45 vibrato and cutoff LFO speed, depth
  // and wave; 50 to 53 their phases (now, and per note).
  { id: 0x2B, node: 'sampler', param: 'stretchSub' },
  { id: 0x2C, node: 'sampler', param: 'stretchTicks' },
  { id: 0x2D, node: 'sampler', param: 'stretchKeep' },
  { id: 0x30, node: 'sampler', param: 'filterType' },
  { id: 0x31, node: 'sampler', param: 'filterCutoff' },
  { id: 0x32, node: 'sampler', param: 'filterRes' },
  { id: 0x33, node: 'sampler', param: 'cutDown' },
  { id: 0x34, node: 'sampler', param: 'cutUp' },
  { id: 0x35, node: 'sampler', param: 'cutStep' },
  { id: 0x38, node: 'sampler', param: 'jCutoff' },
  { id: 0x39, node: 'sampler', param: 'jTimeSub' },
  { id: 0x40, node: 'sampler', param: 'vibSpeed' },
  { id: 0x41, node: 'sampler', param: 'vibDepth' },
  { id: 0x42, node: 'sampler', param: 'vibWave' },
  { id: 0x43, node: 'sampler', param: 'lfoSpeed' },
  { id: 0x44, node: 'sampler', param: 'lfoDepth' },
  { id: 0x45, node: 'sampler', param: 'lfoWave' },
  { id: 0x50, node: 'sampler', param: 'vibSync' },
  { id: 0x51, node: 'sampler', param: 'vibPhase' },
  { id: 0x52, node: 'sampler', param: 'lfoSync' },
  { id: 0x53, node: 'sampler', param: 'lfoPhase' },
  { id: 0x60, node: 'sampler', param: 'jumpAhead' },
  { id: 0x61, node: 'sampler', param: 'jumpBack' },
  { id: 0x62, node: 'sampler', param: 'jumpAheadRel' },
  { id: 0x63, node: 'sampler', param: 'jumpBackRel' },
  { id: 0x64, node: 'sampler', param: 'jumpTicksAhead' },
  { id: 0x65, node: 'sampler', param: 'jumpTicksBack' },
  { id: 0x66, node: 'sampler', param: 'jumpTicksAheadRel' },
  { id: 0x67, node: 'sampler', param: 'jumpTicksBackRel' },
  { id: 0x90, node: 'sampler', param: 'volDownMs' },
  { id: 0x91, node: 'sampler', param: 'volUpMs' },
  { id: 0x92, node: 'sampler', param: 'volFineDownMs' },
  { id: 0x93, node: 'sampler', param: 'volFineUpMs' },
  { id: 0x0B, node: 'sampler', param: 'grain' },
  { id: 0x0C, node: 'sampler', param: 'edge' },
  { id: 0x0D, node: 'sampler', param: 'accel' },
  { id: 0x0E, node: 'sampler', param: 'step' },
  { id: 0x0F, node: 'sampler', param: 'slide' },
  { id: 0x11, node: 'sampler', param: 'flip' },
  { id: 0x12, node: 'sampler', param: 'prob' },
  { id: 0x13, node: 'sampler', param: 'jOffset' },
  { id: 0x14, node: 'sampler', param: 'jPitch' },
  { id: 0x15, node: 'sampler', param: 'jPan' },
  { id: 0x16, node: 'sampler', param: 'jTime' },
  { id: 0x17, node: 'sampler', param: 'jLevel' },
];

export const withParams = (graph, overrides) => ({
  ...graph,
  nodes: graph.nodes.map(n => (overrides[n.id] ? { ...n, params: { ...n.params, ...overrides[n.id] } } : n)),
});

// A bass drum built from nodes: a pitch envelope sweeps a sine oscillator down, and an
// amplitude envelope shapes it. The oscillator restarts its phase on every note, so every
// hit starts the same way. Played from note C-2.
export const kickGraph = {
  nodes: [
    { id: 'pitchEnv', type: 'env', params: { attack: 0.2, decay: 70, sustain: 0, release: 50, amount: 2.5 } },
    { id: 'osc', type: 'osc', params: { wave: 0, reset: 1, phase: 0.25 } },
    { id: 'ampEnv', type: 'env', params: { attack: 0.5, decay: 300, sustain: 0, release: 40 } },
    { id: 'vca', type: 'gain' },
    { id: 'out', type: 'out', params: { gain: 0.35 } },
  ],
  connections: [
    ['pitchEnv.out', 'osc.fm'],
    ['osc.out', 'vca.in'],
    ['ampEnv.out', 'vca.cv'],
    ['vca.out', 'out.in'],
  ],
};

export const instruments = {
  // Output gain is lowered so two lanes together stay under full scale.
  lead: {
    graph: withParams(samplerPreset, { out: { gain: 0.45 } }),
    layout: 2,
    exposed: samplerExposed,
    commands: samplerCommands,
  commandGroups: samplerGroups,
    samples: { sampler: 'pluck' },   // node id -> sample id
  },
  bass: {
    graph: withParams(samplerPreset, { filter: { cutoff: 500 }, delay: { mix: 0 }, out: { gain: 0.45 } }),
    layout: 2,
    exposed: samplerExposed,
    commands: samplerCommands,
  commandGroups: samplerGroups,
    samples: { sampler: 'pluck' },
  },
  kick: {
    graph: kickGraph,
    exposed: [
      { node: 'pitchEnv', param: 'amount', label: 'Pit' },
      { node: 'ampEnv', param: 'decay', label: 'Dec', scale: 'log' },
    ],
  },
};

// A new sampler instrument playing the given sample, with the same fixed pattern columns
// as the demo's sampler instruments.
export const newSamplerInstrument = sampleId => structuredClone({
  graph: withParams(samplerPreset, { out: { gain: 0.45 } }),
  layout: 2,
  exposed: samplerExposed,
  commands: samplerCommands,
  commandGroups: samplerGroups,
  samples: { sampler: sampleId },
});

// A comb-resonator percussion instrument: one note column, a few pattern columns for the sound.
const combPercKind = params => ({
  graph: { nodes: [{ id: 'perc', type: 'combperc', params }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['perc.out', 'out.in']] },
  noteColumns: 1,
  exposed: [
    { node: 'perc', param: 'decay', label: 'Dec', scale: 'log' },
    { node: 'perc', param: 'sweep', label: 'Swp' },
    { node: 'perc', param: 'spread', label: 'Spr' },
    { node: 'perc', param: 'damp', label: 'Dmp' },
  ],
  commands: [
    { id: 0x01, node: 'perc', param: 'decay', scale: 'log' },
    { id: 0x02, node: 'perc', param: 'damp' },
    { id: 0x03, node: 'perc', param: 'spread' },
    { id: 0x04, node: 'perc', param: 'tune' },
    { id: 0x05, node: 'perc', param: 'sweep' },
    { id: 0x06, node: 'perc', param: 'sdec', scale: 'log' },
    { id: 0x07, node: 'perc', param: 'drive' },
    { id: 0x08, node: 'perc', param: 'click', scale: 'log' },
    { id: 0x09, node: 'perc', param: 'bright' },
    { id: 0x0a, node: 'perc', param: 'hollow' },
    { id: 0x0b, node: 'out', param: 'gain' },
  ],
});

// Synth instruments: one synth node into out, with a few parameters exposed as pattern columns.
// How the machines are grouped in the machine tree (ui/machinetree.js): [kind, the short name shown]. A kind that is not named here
// still shows up, under "other". The sampler is the one that is not a synth kind.
export const MACHINE_TREE = [
  { name: 'samplers', items: [['it3chan', 'IT 3 channel'], ['sampler', 'Sampler'], ['modchan', 'MOD channel'], ['xmchan', 'XM channel'], ['itchan', 'IT channel']] },
  { name: 'synths', groups: [
    { name: 'analogue', items: [['subtractive', 'Subtractive'], ['fourpole', 'Fourpole'], ['oberheim', 'Oberheim-style'], ['squelch', 'Squelch'], ['duette', 'Duette'], ['cardinal', 'Cardinal'], ['snarl', 'Snarl'], ['lone', 'Lone'], ['khufu', 'Khufu']] },
    { name: 'digital', items: [['fm', 'FM synth'], ['dvii', 'DVIIloader'], ['wavetable', 'Wavetable'], ['pulsar', 'Pulsar'], ['compass', 'Compass'], ['additive', 'Additive'], ['padsynth', 'Pad'], ['spectral', 'Spectral'], ['granular', 'Granular']] },
    { name: 'physical', items: [['piano', 'Piano'], ['piano2', 'Piano 2'], ['string', 'Plucked string'], ['jawharp', 'Jaw harp']] },
  ] },
  { name: 'drums', groups: [
    { name: 'machines', items: [['kick', 'Kick'], ['drumsynth', 'Drum synth'], ['drumsynth2', 'Drum synth 2'], ['hat808', '808 hi-hat'], ['hat2', 'Hi-hat 2'], ['bongo', 'Bongo'], ['djembe', 'Djembe'], ['clap', 'Clap'], ['combperc', 'Comb perc'], ['combtom', 'Comb tom']] },
    { name: 'struck', items: [['woodblock', 'Woodblock'], ['clang', 'Clang'], ['membrane', 'Membrane']] },
  ] },
  { name: 'tools', items: [['chords', 'Chords'], ['meta', 'Meta machine'], ['live', 'Code lane'], ['code', 'Code'], ['osc', 'OSC out'], ['empty', 'Empty']] },
];

// A new piano instrument starts with the realistic hammer, the soundboard and the damper's tick on, a softer body (the three body
// resonances alone are what a guitar's box sounds like) and a stronger two-stage decay. The node's own defaults stay as they were,
// so songs that use the plain piano keep their sound.
const PIANO_START = { felt: 1, board: 1, knock: 0.4, strike: 0.4, body: 0.25, hard: 0.65, decay: 14, prompt: 0.6 };

export const synthKinds = {
  kick: {
    label: 'Kick synth',
    make: () => ({
      graph: withParams(structuredClone(kickGraph), { out: { gain: 0.42 } }),
      exposed: [
        { node: 'pitchEnv', param: 'amount', label: 'Pit' },
        { node: 'pitchEnv', param: 'decay', label: 'PDc', scale: 'log' },
        { node: 'ampEnv', param: 'decay', label: 'Dec', scale: 'log' },
        { node: 'osc', param: 'tune', label: 'Tun' },
      ],
      commands: [
        { id: 0x01, node: 'pitchEnv', param: 'amount' },
        { id: 0x02, node: 'pitchEnv', param: 'decay', scale: 'log' },
        { id: 0x03, node: 'ampEnv', param: 'decay', scale: 'log' },
        { id: 0x04, node: 'osc', param: 'tune' },
        { id: 0x05, node: 'out', param: 'gain' },
      ],
    }),
  },
  meta: {
    label: 'Meta machine (plays other instruments)',
    make: () => ({
      graph: { nodes: [{ id: 'out', type: 'out', x: 200, y: 80, params: { gain: 0.5 } }], connections: [] },
      noteColumns: 0,
      exposed: [],
      commands: [],
      meta: { columns: [] },   // see seq/metacolumns.js
    }),
  },
  live: {
    label: 'Code lane (plays the other machines from code you write)',
    make: () => ({
      graph: { nodes: [{ id: 'out', type: 'out', x: 200, y: 80, params: { gain: 0.5 } }], connections: [] },
      noteColumns: 0,
      exposed: [],
      commands: [],
      live: true,   // see src/live/: its patterns are clips of code
    }),
  },
  empty: {
    label: 'Empty graph (out and voices only)',
    make: () => ({
      graph: { nodes: [{ id: 'poly', type: 'voices', x: 200, y: 80 }, { id: 'out', type: 'out', x: 420, y: 80, params: { gain: 0.5 } }], connections: [] },
      noteColumns: 1,
      exposed: [],
      commands: [],
    }),
  },
  subtractive: {
    label: 'Subtractive synth',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'subsynth' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 3,
      exposed: [
        { node: 'synth', param: 'cutoff', label: 'Cut', scale: 'log' },
        { node: 'synth', param: 'res', label: 'Res' },
        { node: 'synth', param: 'fenv', label: 'Env' },
        { node: 'synth', param: 'detune', label: 'Det' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'cutoff', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'res' },
        { id: 0x03, node: 'synth', param: 'fenv' },
        { id: 0x04, node: 'synth', param: 'drive' },
        { id: 0x05, node: 'synth', param: 'glide' },
      ],
    }),
  },
  chords: {
    label: 'Chords (type chord names, play them with a note)',
    make: () => ({
      graph: { nodes: [{ id: 'chord', type: 'chord' }, { id: 'synth', type: 'subsynth' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.4 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 12 },
      noteColumns: 1,
      exposed: [
        { node: 'chord', param: 'chord', label: 'Chd' },
        { node: 'chord', param: 'octave', label: 'Oct', bits: 4 },
        { node: 'chord', param: 'strum', label: 'Str' },
        { node: 'synth', param: 'cutoff', label: 'Cut', scale: 'log' },
        { node: 'synth', param: 'res', label: 'Res' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'cutoff', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'res' },
        { id: 0x03, node: 'synth', param: 'fenv' },
        { id: 0x10, node: 'chord', param: 'chord' },
        { id: 0x11, node: 'chord', param: 'octave' },
        { id: 0x12, node: 'chord', param: 'inversion' },
        { id: 0x13, node: 'chord', param: 'strum' },
      ],
    }),
  },
  code: {
    label: 'Code (a synth you write in GenExpr)',
    make: () => ({
      graph: { nodes: [{ id: 'code', type: 'genexpr', data: { code: TEMPLATES[0].code } }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.6 } }], connections: [['code.out1', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 1,
      exposed: [
        { node: 'code', param: 'p1', label: 'P1' },
        { node: 'code', param: 'p2', label: 'P2' },
        { node: 'code', param: 'p3', label: 'P3' },
        { node: 'code', param: 'p4', label: 'P4' },
      ],
      commands: [
        { id: 0x01, node: 'code', param: 'p1' },
        { id: 0x02, node: 'code', param: 'p2' },
        { id: 0x03, node: 'code', param: 'p3' },
        { id: 0x04, node: 'code', param: 'p4' },
      ],
    }),
  },
  fourpole: {
    label: 'Fourpole (4 filters, 2 envelopes)',
    make: () => ({
      graph: {
        nodes: [{ id: 'synth', type: 'fourpole', params: { wave1: 3, wave2: 2, detune: 7, mix: 0, f1type: 1, f1cut: 350, f1res: 250, e2cut: 3, atk2: 1, dec2: 300, sus2: 0.1, rel2: 150, atk: 2, dec: 400, sus: 0.7, rel: 150 } }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }],
        connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6,
      },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'f1cut', label: 'Cut' },
        { node: 'synth', param: 'f1res', label: 'Res' },
        { node: 'synth', param: 'e2cut', label: 'Env' },
        { node: 'synth', param: 'detune', label: 'Det' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'f1cut' },
        { id: 0x02, node: 'synth', param: 'f1res' },
        { id: 0x03, node: 'synth', param: 'e2cut' },
        { id: 0x04, node: 'synth', param: 'route' },
        { id: 0x05, node: 'synth', param: 'glide' },
        { id: 0x06, node: 'synth', param: 'vibdepth' },
        { id: 0x07, node: 'synth', param: 'mix' },
      ],
    }),
  },
  oberheim: {
    label: 'Oberheim-style synth',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'oberheim' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 8 },
      noteColumns: 4,
      exposed: [
        { node: 'synth', param: 'cutoff', label: 'Cut', scale: 'log' },
        { node: 'synth', param: 'res', label: 'Res' },
        { node: 'synth', param: 'mode', label: 'Mod' },
        { node: 'synth', param: 'pw', label: 'PW' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'cutoff', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'res' },
        { id: 0x03, node: 'synth', param: 'mode' },
        { id: 0x04, node: 'synth', param: 'fenv' },
        { id: 0x05, node: 'synth', param: 'pwm' },
        { id: 0x06, node: 'synth', param: 'sweep' },
        { id: 0x07, node: 'synth', param: 'detune' },
        { id: 0x08, node: 'synth', param: 'glide' },
      ],
    }),
  },
  lone: {
    label: 'Lone (lead synth, mono or poly)',
    make: () => ({
      graph: {
        nodes: [{ id: 'synth', type: 'lone' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }],
        connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']],
        voices: 1,
      },
      noteColumns: 1,
      exposed: [
        { node: 'synth', param: 'cutoff', label: 'Cut', scale: 'log' },
        { node: 'synth', param: 'res', label: 'Res' },
        { node: 'synth', param: 'position', label: 'Pos' },
        { node: 'synth', param: 'fold', label: 'Fld' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'cutoff', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'res' },
        { id: 0x03, node: 'synth', param: 'fenv' },
        { id: 0x04, node: 'synth', param: 'position' },
        { id: 0x05, node: 'synth', param: 'pw' },
        { id: 0x06, node: 'synth', param: 'fold' },
        { id: 0x07, node: 'synth', param: 'glide' },
        { id: 0x08, node: 'synth', param: 'syncratio' },
        { id: 0x09, node: 'synth', param: 'sub' },
        { id: 0x0a, node: 'synth', param: 'drive' },
      ],
    }),
  },
  khufu: {
    label: 'Khufu (string machine)',
    make: () => ({
      graph: {
        nodes: [{ id: 'synth', type: 'khufu' }, { id: 'poly', type: 'voices' }, { id: 'ens', type: 'ensemble' }, { id: 'out', type: 'out', params: { gain: 0.5 } }],
        connections: [['synth.out', 'poly.in'], ['poly.out', 'ens.in'], ['ens.out', 'out.in']],
        voices: 8,
      },
      noteColumns: 4,
      exposed: [
        { node: 'synth', param: 'tone', label: 'Ton', scale: 'log' },
        { node: 'synth', param: 'high', label: 'Hi' },
        { node: 'synth', param: 'low', label: 'Lo' },
        { node: 'ens', param: 'depth', label: 'Ens' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'tone', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'low' },
        { id: 0x03, node: 'synth', param: 'mid' },
        { id: 0x04, node: 'synth', param: 'high' },
        { id: 0x05, node: 'synth', param: 'lowcut', scale: 'log' },
        { id: 0x06, node: 'ens', param: 'depth' },
        { id: 0x07, node: 'ens', param: 'shimmer' },
        { id: 0x08, node: 'ens', param: 'mix' },
      ],
    }),
  },
  compass: {
    label: 'Compass (vector synth)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'compass' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'x', label: 'X' },
        { node: 'synth', param: 'y', label: 'Y' },
        { node: 'synth', param: 'cutoff', label: 'Cut', scale: 'log' },
        { node: 'synth', param: 'rate', label: 'Rat', scale: 'log' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'x' },
        { id: 0x02, node: 'synth', param: 'y' },
        { id: 0x03, node: 'synth', param: 'path' },
        { id: 0x04, node: 'synth', param: 'pathms', scale: 'log' },
        { id: 0x05, node: 'synth', param: 'rate', scale: 'log' },
        { id: 0x06, node: 'synth', param: 'cutoff', scale: 'log' },
        { id: 0x07, node: 'synth', param: 'res' },
        { id: 0x08, node: 'synth', param: 'glide' },
      ],
    }),
  },
  pulsar: {
    label: 'Pulsar synth',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'pulsar' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'formant', label: 'For', scale: 'log' },
        { node: 'synth', param: 'track', label: 'Trk' },
        { node: 'synth', param: 'mask', label: 'Msk' },
        { node: 'synth', param: 'scatter', label: 'Sct' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'formant', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'track' },
        { id: 0x03, node: 'synth', param: 'wave' },
        { id: 0x04, node: 'synth', param: 'mask' },
        { id: 0x05, node: 'synth', param: 'jitter' },
        { id: 0x06, node: 'synth', param: 'scatter' },
        { id: 0x07, node: 'synth', param: 'glide' },
        { id: 0x08, node: 'synth', param: 'sweep' },
      ],
    }),
  },
  piano: {
    label: 'Piano (physical model)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'piano', params: PIANO_START }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 12 },
      noteColumns: 6,   // six note and velocity lanes, with the voices to let them ring
      exposed: [
        { node: 'synth', param: 'pedal', label: 'Ped' },
        { node: 'synth', param: 'hard', label: 'Hrd' },
        { node: 'synth', param: 'decay', label: 'Dec' },
        { node: 'synth', param: 'body', label: 'Bod' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'pedal' },
        { id: 0x02, node: 'synth', param: 'hard' },
        { id: 0x03, node: 'synth', param: 'decay' },
        { id: 0x04, node: 'synth', param: 'body' },
        { id: 0x05, node: 'synth', param: 'bright' },
        { id: 0x06, node: 'synth', param: 'pos' },
        { id: 0x07, node: 'synth', param: 'inharm' },
        { id: 0x08, node: 'synth', param: 'prompt' },
      ],
    }),
  },
  piano2: {
    label: 'Piano 2 (coupled strings, hammer and soundboard)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'piano2' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 12 },
      noteColumns: 6,
      exposed: [
        { node: 'synth', param: 'pedal', label: 'Ped' },
        { node: 'synth', param: 'hard', label: 'Hrd' },
        { node: 'synth', param: 'decay', label: 'Dec' },
        { node: 'synth', param: 'board', label: 'Brd' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'pedal' },
        { id: 0x02, node: 'synth', param: 'hard' },
        { id: 0x03, node: 'synth', param: 'decay' },
        { id: 0x04, node: 'synth', param: 'board' },
        { id: 0x05, node: 'synth', param: 'bright' },
        { id: 0x06, node: 'synth', param: 'pos' },
        { id: 0x07, node: 'synth', param: 'inharm' },
        { id: 0x08, node: 'synth', param: 'una' },
        { id: 0x09, node: 'synth', param: 'sing' },
      ],
    }),
  },
  squelch: {
    label: 'Squelch (303-style bassline)',
    make: () => ({
      graph: { nodes: [{ id: 'sq', type: 'squelch' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['sq.out', 'out.in']] },
      noteColumns: 1,
      // Acc and Sld count for the note on their row only; the other columns keep their value until written again
      exposed: [
        { node: 'sq', param: 'acc', label: 'Acc', bits: 4 },
        { node: 'sq', param: 'sld', label: 'Sld', bits: 4 },
        { node: 'sq', param: 'cutoff', label: 'Cut', scale: 'log' },
        { node: 'sq', param: 'res', label: 'Res' },
        { node: 'sq', param: 'envmod', label: 'Env' },
        { node: 'sq', param: 'decay', label: 'Dec', scale: 'log' },
        { node: 'sq', param: 'accent', label: 'Acl' },
        { node: 'sq', param: 'slide', label: 'SlT', scale: 'log' },
        { node: 'sq', param: 'wave', label: 'Wav', bits: 4 },
        { node: 'sq', param: 'drive', label: 'Drv' },
      ],
      commands: [
        { id: 0x01, node: 'sq', param: 'cutoff', scale: 'log' },
        { id: 0x02, node: 'sq', param: 'res' },
        { id: 0x03, node: 'sq', param: 'envmod' },
        { id: 0x04, node: 'sq', param: 'decay', scale: 'log' },
        { id: 0x05, node: 'sq', param: 'accent' },
        { id: 0x06, node: 'sq', param: 'slide', scale: 'log' },
        { id: 0x07, node: 'sq', param: 'wave' },
        { id: 0x08, node: 'sq', param: 'drive' },
        { id: 0x09, node: 'sq', param: 'tune' },
        { id: 0x0a, node: 'sq', param: 'rel', scale: 'log' },
        { id: 0x0b, node: 'sq', param: 'vel' },
        { id: 0x0c, node: 'sq', param: 'level' },
        { id: 0x0d, node: 'out', param: 'gain' },
      ],
    }),
  },
  duette: {
    label: 'Duette (two-oscillator lead, mono or poly)',
    make: () => ({
      graph: { nodes: [{ id: 'du', type: 'duette' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['du.out', 'poly.in'], ['poly.out', 'out.in']], voices: 3 },
      noteColumns: 3,
      exposed: [
        { node: 'du', param: 'sld', label: 'Sld', bits: 4 },
        { node: 'du', param: 'cutoff', label: 'Cut', scale: 'log' },
        { node: 'du', param: 'res', label: 'Res' },
        { node: 'du', param: 'egint', label: 'Int' },
        { node: 'du', param: 'decay', label: 'Dec', scale: 'log' },
        { node: 'du', param: 'vco1shape', label: 'Sh1' },
        { node: 'du', param: 'vco2shape', label: 'Sh2' },
        { node: 'du', param: 'drive', label: 'Drv' },
      ],
      commands: [
        { id: 0x01, node: 'du', param: 'cutoff', scale: 'log' },
        { id: 0x02, node: 'du', param: 'res' },
        { id: 0x03, node: 'du', param: 'egint' },
        { id: 0x04, node: 'du', param: 'decay', scale: 'log' },
        { id: 0x05, node: 'du', param: 'attack', scale: 'log' },
        { id: 0x06, node: 'du', param: 'vco1shape' },
        { id: 0x07, node: 'du', param: 'vco2shape' },
        { id: 0x08, node: 'du', param: 'drive' },
        { id: 0x09, node: 'du', param: 'vco2pitch' },
        { id: 0x0a, node: 'du', param: 'mix1' },
        { id: 0x0b, node: 'du', param: 'mix2' },
        { id: 0x0c, node: 'du', param: 'lforate' },
        { id: 0x0d, node: 'du', param: 'lfoint' },
        { id: 0x0e, node: 'du', param: 'port', scale: 'log' },
        { id: 0x0f, node: 'du', param: 'slide', scale: 'log' },
        { id: 0x10, node: 'du', param: 'tune' },
        { id: 0x11, node: 'du', param: 'level' },
        { id: 0x12, node: 'out', param: 'gain' },
      ],
    }),
  },
  combperc: {
    label: 'Comb resonator perc (metal hits)',
    make: () => combPercKind({ spread: 0.7, decay: 220, sweep: 0.4, sdec: 30, click: 1.5, drive: 0.25 }),
  },
  combtom: {
    label: 'Comb resonator tom (tuned, zapping)',
    make: () => combPercKind({ spread: 0.1, decay: 380, sweep: 2, sdec: 45, damp: 0.5, click: 3, bright: 0.45, drive: 0.15 }),
  },
  osc: {
    label: 'OSC out (Renoise, Max, ...)',
    make: () => ({
      graph: { nodes: [{ id: 'osc', type: 'oscout' }, { id: 'out', type: 'out', params: { gain: 0 } }], connections: [] },
      exposed: [
        { node: 'osc', param: 'instrument', label: 'Ins' },
        { node: 'osc', param: 'track', label: 'Trk' },
      ],
    }),
  },
  clap: {
    label: 'Clap (burst noise)',
    make: () => ({
      graph: { nodes: [{ id: 'clap', type: 'clap' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['clap.out', 'out.in']] },
      noteColumns: 0,   // no notes: the Cl column triggers a clap
      triggers: [{ label: 'Cl', note: 0 }],
      exposed: [
        { node: 'clap', param: 'tone', label: 'Ton', scale: 'log' },
        { node: 'clap', param: 'tailDecay', label: 'Tai', scale: 'log' },
        { node: 'clap', param: 'bursts', label: 'Bur' },
        { node: 'clap', param: 'spacing', label: 'Spc' },
      ],
      commands: [
        { id: 0x01, node: 'clap', param: 'tone', scale: 'log' },
        { id: 0x02, node: 'clap', param: 'q' },
        { id: 0x03, node: 'clap', param: 'bursts' },
        { id: 0x04, node: 'clap', param: 'spacing' },
        { id: 0x05, node: 'clap', param: 'burstDecay' },
        { id: 0x06, node: 'clap', param: 'tailDecay', scale: 'log' },
        { id: 0x07, node: 'clap', param: 'tailLevel' },
        { id: 0x08, node: 'clap', param: 'spread' },
        { id: 0x09, node: 'clap', param: 'drive' },
        { id: 0x0A, node: 'clap', param: 'level' },
      ],
    }),
  },
  hat808: {
    label: '808 hi-hat (closed + open)',
    make: () => ({
      graph: { nodes: [{ id: 'hat', type: 'hat808' }, { id: 'out', type: 'out', params: { gain: 0.4 } }], connections: [['hat.out', 'out.in']] },
      noteColumns: 0,   // no notes: the Cl and Op columns trigger the closed and open hat
      triggers: [{ label: 'Cl', note: 0 }, { label: 'Op', note: 1 }],
      exposed: [
        { node: 'hat', param: 'cdec', label: 'CDc', scale: 'log' },
        { node: 'hat', param: 'odec', label: 'ODc', scale: 'log' },
        { node: 'hat', param: 'tone', label: 'Ton' },
        { node: 'hat', param: 'tune', label: 'Tun' },
      ],
      commands: [
        { id: 0x01, node: 'hat', param: 'tune' },
        { id: 0x02, node: 'hat', param: 'tone' },
        { id: 0x03, node: 'hat', param: 'snap' },
        { id: 0x04, node: 'hat', param: 'level' },
        { id: 0x05, node: 'hat', param: 'cdec', scale: 'log' },
        { id: 0x06, node: 'hat', param: 'odec', scale: 'log' },
        { id: 0x07, node: 'hat', param: 'clvl' },
        { id: 0x08, node: 'hat', param: 'olvl' },
        { id: 0x09, node: 'hat', param: 'choke' },
      ],
    }),
  },
  djembe: {
    label: 'Djembe (goblet drum, drawn pitch)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'djembe' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 4 },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'stroke', label: 'Stk' },
        { node: 'synth', param: 'decay', label: 'Dec', scale: 'log' },
        { node: 'synth', param: 'draw', label: 'Drw' },
        { node: 'synth', param: 'chaos', label: 'Chs' },
      ],
      commands: ['stroke', 'decay', 'skin', 'bend', 'goblet', 'bodyhz', 'rattle', 'chaos', 'crack', 'human', 'draw', 'drawms', 'tune', 'vel', 'level']
        .map((param, k) => ({ id: k + 1, node: 'synth', param, ...(param === 'decay' || param === 'drawms' ? { scale: 'log' } : {}) })),
    }),
  },
  bongo: {
    label: 'Bongo (hand drum)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'bongo' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 4 },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'strike', label: 'Str' },
        { node: 'synth', param: 'ring', label: 'Rng', scale: 'log' },
        { node: 'synth', param: 'skin', label: 'Skn' },
        { node: 'synth', param: 'crack', label: 'Crk' },
      ],
      commands: ['strike', 'ring', 'skin', 'snap', 'crack', 'shell', 'rim', 'human', 'tune', 'vel', 'level']
        .map((param, k) => ({ id: k + 1, node: 'synth', param, ...(param === 'ring' ? { scale: 'log' } : {}) })),
    }),
  },
  hat2: {
    label: 'Hi-hat 2 (closed + open, flanger and crusher)',
    make: () => ({
      graph: { nodes: [{ id: 'hat', type: 'hat2' }, { id: 'out', type: 'out', params: { gain: 0.4 } }], connections: [['hat.out', 'out.in']] },
      noteColumns: 0,   // no notes: the Cl and Op columns trigger the closed and open hat
      triggers: [{ label: 'Cl', note: 0 }, { label: 'Op', note: 1 }],
      exposed: [
        { node: 'hat', param: 'tone', label: 'Ton' },
        { node: 'hat', param: 'noise', label: 'Noi' },
        { node: 'hat', param: 'flange', label: 'Fla' },
        { node: 'hat', param: 'crush', label: 'Cru' },
      ],
      commands: ['tune', 'spread', 'noise', 'body', 'tone', 'human', 'level', 'crate', 'orate', 'clvl', 'olvl', 'choke', 'flange', 'frate', 'fdepth', 'ffeed', 'crush', 'bits', 'down']
        .map((param, k) => ({ id: k + 1, node: 'hat', param, ...(param === 'crate' || param === 'orate' ? { scale: 'log' } : {}) })),
    }),
  },
  modchan: {
    label: 'MOD channel (ProTracker)',
    sampleNode: 'ch',   // gets the project's samples as its slots, in order: MOD sample 1 is the first
    make: () => ({
      graph: { nodes: [{ id: 'ch', type: 'modchan' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['ch.out', 'out.in']] },
      noteColumns: 1,
      noVel: true,   // volume is the sample's own, then the C and A effects
      exposed: [{ node: 'ch', param: 'smp', label: 'Smp' }],
      commands: [   // 01 writes the effect word of a MOD cell: 010C40 is effect C40
        { id: 0x01, node: 'ch', param: 'fx' },
        { id: 0x02, node: 'ch', param: 'level' },
        { id: 0x03, node: 'ch', param: 'pan' },
      ],
    }),
  },
  xmchan: {
    label: 'XM channel (FastTracker 2)',
    sampleNode: 'ch',   // gets the project's samples as its slots; an imported XM also gives the node its instruments (keymaps, envelopes)
    make: () => ({
      graph: { nodes: [{ id: 'ch', type: 'xmchan' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['ch.out', 'out.in']] },
      noteColumns: 1,
      noVel: true,   // volume is the sample's own, then the Vol column and the C and A effects
      exposed: [{ node: 'ch', param: 'ins', label: 'Ins', long: 'Instrument' }, { node: 'ch', param: 'vcol', label: 'Vol', long: 'Volume column' }],
      commands: [   // 01 writes the effect word of an XM cell: 010C40 is effect C40, 01143F is K3F
        { id: 0x01, node: 'ch', param: 'fx' },
        { id: 0x02, node: 'ch', param: 'level' },
      ],
    }),
  },
  itchan: {
    label: 'IT channel (Impulse Tracker)',
    sampleNode: 'ch',   // gets the project's samples as its slots; an imported IT also gives the node its instruments (NNA, envelopes, filter)
    make: () => ({
      graph: { nodes: [{ id: 'ch', type: 'itchan' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['ch.out', 'out.in']] },
      noteColumns: 1,
      noVel: true,
      exposed: IT_EXPOSED.map(e => ({ ...e })),
      commands: IT_COMMANDS.map(c => ({ ...c })),
    }),
  },
  it3chan: {
    label: 'IT 3 channel (IT with stereo samples and crossfaded loops)',
    sampleNode: 'ch',   // gets the project's samples as its slots; an imported IT also gives the node its instruments (NNA, envelopes, filter)
    make: () => ({
      graph: { nodes: [{ id: 'ch', type: 'itchan', data: { it3: true } }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['ch.out', 'out.in']] },
      noteColumns: 1,
      noVel: true,
      exposed: IT_EXPOSED.map(e => ({ ...e })),
      commands: IT_COMMANDS.map(c => ({ ...c })),
    }),
  },
  fm: {
    label: 'FM synth',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'fmsynth' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 10 },
      noteColumns: 5,   // five note and velocity lanes
      exposed: [
        { node: 'synth', param: 'algo', label: 'Alg' },
        { node: 'synth', param: 'index', label: 'Idx' },
        { node: 'synth', param: 'fb', label: 'Fb' },
        { node: 'synth', param: 'ratio2', label: 'Rt2' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'index' },
        { id: 0x02, node: 'synth', param: 'fb' },
        { id: 0x03, node: 'synth', param: 'algo' },
        { id: 0x04, node: 'synth', param: 'glide' },
        { id: 0x05, node: 'synth', param: 'level2' },
        { id: 0x06, node: 'synth', param: 'level3' },
        { id: 0x07, node: 'synth', param: 'level4' },
        { id: 0x08, node: 'synth', param: 'ratio2' },
        { id: 0x09, node: 'synth', param: 'ratio3' },
        { id: 0x0A, node: 'synth', param: 'ratio4' },
      ],
    }),
  },
  dvii: {
    label: 'DVIIloader (DX7 banks)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'dvii' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 12 },
      noteColumns: 4,
      exposed: [
        { node: 'synth', param: 'voice', label: 'Voi' },
        { node: 'synth', param: 'lfo', label: 'Lfo' },
        { node: 'synth', param: 'speed', label: 'Spd' },
        { node: 'synth', param: 'tune', label: 'Tun' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'voice' },
        { id: 0x02, node: 'synth', param: 'lfo' },
        { id: 0x03, node: 'synth', param: 'speed' },
        { id: 0x04, node: 'synth', param: 'tune' },
        { id: 0x05, node: 'synth', param: 'vel' },
        { id: 0x06, node: 'synth', param: 'level' },
      ],
    }),
  },
  wavetable: {
    label: 'Wavetable synth',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'wavetable' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 3,
      exposed: [
        { node: 'synth', param: 'position', label: 'Pos' },
        { node: 'synth', param: 'mix', label: 'Mix' },
        { node: 'synth', param: 'pamt', label: 'PAm' },
        { node: 'synth', param: 'source', label: 'Src' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'position' },
        { id: 0x02, node: 'synth', param: 'mix' },
        { id: 0x03, node: 'synth', param: 'source' },
        { id: 0x04, node: 'synth', param: 'pamt' },
        { id: 0x05, node: 'synth', param: 'pdec' },
        { id: 0x06, node: 'synth', param: 'lfoDepth' },
        { id: 0x07, node: 'synth', param: 'lfoRate' },
        { id: 0x08, node: 'synth', param: 'snap' },
        { id: 0x09, node: 'synth', param: 'glide' },
      ],
    }),
  },
  granular: {
    label: 'Granular synth',
    needsSample: true,   // plays the project's samples: the first one is listed when it is added
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'granular' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 4 },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'position', label: 'Pos' },
        { node: 'synth', param: 'size', label: 'Siz' },
        { node: 'synth', param: 'density', label: 'Den' },
        { node: 'synth', param: 'spray', label: 'Spr' },
        { node: 'synth', param: 'sample', label: 'Smp' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'position' },
        { id: 0x02, node: 'synth', param: 'size' },
        { id: 0x03, node: 'synth', param: 'density' },
        { id: 0x04, node: 'synth', param: 'spray' },
        { id: 0x05, node: 'synth', param: 'scan' },
        { id: 0x06, node: 'synth', param: 'pitchRand' },
        { id: 0x07, node: 'synth', param: 'reverse' },
        { id: 0x08, node: 'synth', param: 'spread' },
        { id: 0x09, node: 'synth', param: 'shape' },
        { id: 0x0A, node: 'synth', param: 'tune' },
      ],
    }),
  },
  drumsynth: {
    label: 'Drum synth (pitch sweep, noise, click)',
    make: () => ({
      graph: { nodes: [{ id: 'drum', type: 'drumsynth' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.6 } }], connections: [['drum.out', 'poly.in'], ['poly.out', 'out.in']], voices: 2 },
      noteColumns: 1,
      exposed: [
        { node: 'drum', param: 'startPitch', label: 'Sta', scale: 'log' },
        { node: 'drum', param: 'endPitch', label: 'End', scale: 'log' },
        { node: 'drum', param: 'decay', label: 'Dec', scale: 'log' },
        { node: 'drum', param: 'noise', label: 'Nse' },
        { node: 'drum', param: 'click', label: 'Clk' },
      ],
      commands: [
        { id: 0x01, node: 'drum', param: 'startPitch', scale: 'log' },
        { id: 0x02, node: 'drum', param: 'endPitch', scale: 'log' },
        { id: 0x03, node: 'drum', param: 'pdec', scale: 'log' },
        { id: 0x04, node: 'drum', param: 'decay', scale: 'log' },
        { id: 0x05, node: 'drum', param: 'noise' },
        { id: 0x06, node: 'drum', param: 'ndec', scale: 'log' },
        { id: 0x07, node: 'drum', param: 'click' },
        { id: 0x08, node: 'drum', param: 'clickLen', scale: 'log' },
        { id: 0x09, node: 'drum', param: 'pitchMul', scale: 'log' },
        { id: 0x0A, node: 'drum', param: 'drive' },
      ],
    }),
  },
  drumsynth2: {
    label: 'Drum synth 2 (drawn envelopes, noise, click, bass boost)',
    make: () => structuredClone(kick2),
  },
  cardinal: {
    label: 'Cardinal (virtual analogue lead)',
    make: () => ({
      graph: { nodes: [{ id: 'lead', type: 'cardinal' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.6 } }], connections: [['lead.out', 'poly.in'], ['poly.out', 'out.in']], voices: 4 },
      noteColumns: 1,
      exposed: [
        { node: 'lead', param: 'cutoff', label: 'Cut', scale: 'log' },
        { node: 'lead', param: 'res', label: 'Res' },
        { node: 'lead', param: 'e2cut', label: 'Env' },
        { node: 'lead', param: 'mix', label: 'Mix' },
        { node: 'lead', param: 'fm', label: 'FM' },
      ],
      commands: [
        { id: 0x01, node: 'lead', param: 'cutoff', scale: 'log' },
        { id: 0x02, node: 'lead', param: 'res' },
        { id: 0x03, node: 'lead', param: 'e2cut' },
        { id: 0x04, node: 'lead', param: 'mix' },
        { id: 0x05, node: 'lead', param: 'fm' },
        { id: 0x06, node: 'lead', param: 'o2semi' },
        { id: 0x07, node: 'lead', param: 'o2fine' },
        { id: 0x08, node: 'lead', param: 'mdec', scale: 'log' },
        { id: 0x09, node: 'lead', param: 'dec', scale: 'log' },
        { id: 0x0A, node: 'lead', param: 'detune' },
        { id: 0x0B, node: 'lead', param: 'l1amt' },
        { id: 0x0C, node: 'lead', param: 'l1rate', scale: 'log' },
      ],
    }),
  },
  woodblock: {
    label: 'Woodblock (struck wood, energy loss)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'woodblock' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.6 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 3 },
      noteColumns: 1,
      exposed: [
        { node: 'synth', param: 'tone', label: 'Ton' },
        { node: 'synth', param: 'hardness', label: 'Har' },
        { node: 'synth', param: 'damping', label: 'Dmp' },
        { node: 'synth', param: 'loss', label: 'Los' },
        { node: 'synth', param: 'bend', label: 'Bnd' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'tone' },
        { id: 0x02, node: 'synth', param: 'hardness' },
        { id: 0x03, node: 'synth', param: 'damping' },
        { id: 0x04, node: 'synth', param: 'loss' },
        { id: 0x05, node: 'synth', param: 'bend' },
        { id: 0x06, node: 'synth', param: 'inharm' },
      ],
    }),
  },
  spectral: {
    label: 'Spectral synth',
    needsSample: true,   // takes its timbre from the project's samples: the first one is listed when it is added
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'specsynth' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 3,
      exposed: [
        { node: 'synth', param: 'position', label: 'Pos' },
        { node: 'synth', param: 'contrast', label: 'Con' },
        { node: 'synth', param: 'blur', label: 'Blr' },
        { node: 'synth', param: 'sample', label: 'Smp' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'position' },
        { id: 0x02, node: 'synth', param: 'scan' },
        { id: 0x03, node: 'synth', param: 'blur' },
        { id: 0x04, node: 'synth', param: 'contrast' },
        { id: 0x05, node: 'synth', param: 'partials' },
        { id: 0x06, node: 'synth', param: 'tilt' },
        { id: 0x07, node: 'synth', param: 'evenodd' },
        { id: 0x08, node: 'synth', param: 'stretch' },
        { id: 0x09, node: 'synth', param: 'tune' },
      ],
    }),
  },
  string: {
    label: 'Plucked string',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'string' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 3,
      exposed: [
        { node: 'synth', param: 'decay', label: 'Dec', scale: 'log' },
        { node: 'synth', param: 'damp', label: 'Dmp' },
        { node: 'synth', param: 'bright', label: 'Brt' },
        { node: 'synth', param: 'pos', label: 'Pos' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'decay', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'damp' },
        { id: 0x03, node: 'synth', param: 'bright' },
        { id: 0x04, node: 'synth', param: 'pos' },
        { id: 0x05, node: 'synth', param: 'release' },
        { id: 0x06, node: 'synth', param: 'tune' },
      ],
    }),
  },
  snarl: {
    label: 'Snarl (two resonant filters, ring mod)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'snarl' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 1 },
      noteColumns: 1,
      exposed: [
        { node: 'synth', param: 'hpcut', label: 'HPf', scale: 'log' },
        { node: 'synth', param: 'hppeak', label: 'HPk' },
        { node: 'synth', param: 'lpcut', label: 'LPf', scale: 'log' },
        { node: 'synth', param: 'lppeak', label: 'LPk' },
        { node: 'synth', param: 'edge', label: 'Edg' },
        { node: 'synth', param: 'eg1lp', label: 'Env' },
        { node: 'synth', param: 'decay', label: 'Dec', scale: 'log' },
        { node: 'synth', param: 'mgrate', label: 'MGr', scale: 'log' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'lpcut', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'lppeak' },
        { id: 0x03, node: 'synth', param: 'hpcut', scale: 'log' },
        { id: 0x04, node: 'synth', param: 'hppeak' },
        { id: 0x05, node: 'synth', param: 'edge' },
        { id: 0x06, node: 'synth', param: 'eg1lp' },
        { id: 0x07, node: 'synth', param: 'eg1hp' },
        { id: 0x08, node: 'synth', param: 'eg1pitch' },
        { id: 0x09, node: 'synth', param: 'decay', scale: 'log' },
        { id: 0x0A, node: 'synth', param: 'mglp' },
        { id: 0x0B, node: 'synth', param: 'mgpitch' },
        { id: 0x0C, node: 'synth', param: 'mgrate', scale: 'log' },
        { id: 0x0D, node: 'synth', param: 'vco2pitch' },
        { id: 0x0E, node: 'synth', param: 'port' },
        { id: 0x0F, node: 'synth', param: 'tune' },
      ],
    }),
  },
  membrane: {
    label: 'Membrane (drum skin)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'membrane' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 4 },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'position', label: 'Pos' },
        { node: 'synth', param: 'damping', label: 'Dmp' },
        { node: 'synth', param: 'strike', label: 'Str' },
        { node: 'synth', param: 'glide', label: 'Gld' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'position' },
        { id: 0x02, node: 'synth', param: 'damping' },
        { id: 0x03, node: 'synth', param: 'strike' },
        { id: 0x04, node: 'synth', param: 'glide' },
        { id: 0x05, node: 'synth', param: 'highdamp' },
        { id: 0x06, node: 'synth', param: 'stiffness' },
        { id: 0x07, node: 'synth', param: 'shell' },
        { id: 0x08, node: 'synth', param: 'tune' },
      ],
    }),
  },
  clang: {
    label: 'Clang (struck plate or barrel)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'clang' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 4 },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'shape', label: 'Shp' },
        { node: 'synth', param: 'damping', label: 'Dmp' },
        { node: 'synth', param: 'thump', label: 'Thm' },
        { node: 'synth', param: 'strike', label: 'Str' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'shape' },
        { id: 0x02, node: 'synth', param: 'damping' },
        { id: 0x03, node: 'synth', param: 'thump' },
        { id: 0x04, node: 'synth', param: 'strike' },
        { id: 0x05, node: 'synth', param: 'highdamp' },
        { id: 0x06, node: 'synth', param: 'position' },
        { id: 0x07, node: 'synth', param: 'wash' },
        { id: 0x08, node: 'synth', param: 'tune' },
      ],
    }),
  },
  jawharp: {
    label: 'Jaw harp (plucked reed, mouth resonance)',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'jawharp' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 2 },
      noteColumns: 2,
      exposed: [
        { node: 'synth', param: 'vowel', label: 'Vow' },
        { node: 'synth', param: 'mouth', label: 'Mth' },
        { node: 'synth', param: 'focus', label: 'Foc' },
        { node: 'synth', param: 'drive', label: 'Drv' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'vowel' },
        { id: 0x02, node: 'synth', param: 'mouth' },
        { id: 0x03, node: 'synth', param: 'focus' },
        { id: 0x04, node: 'synth', param: 'drive' },
        { id: 0x05, node: 'synth', param: 'twang' },
        { id: 0x06, node: 'synth', param: 'decay', scale: 'log' },
        { id: 0x07, node: 'synth', param: 'track' },
        { id: 0x08, node: 'synth', param: 'tune' },
      ],
    }),
  },
  padsynth: {
    label: 'Pad synth',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'padsynth' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 3,
      exposed: [
        { node: 'synth', param: 'bandwidth', label: 'Bnd', scale: 'log' },
        { node: 'synth', param: 'tilt', label: 'Tlt' },
        { node: 'synth', param: 'width', label: 'Wid' },
        { node: 'synth', param: 'motion', label: 'Mot' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'bandwidth', scale: 'log' },
        { id: 0x02, node: 'synth', param: 'spread' },
        { id: 0x03, node: 'synth', param: 'tilt' },
        { id: 0x04, node: 'synth', param: 'evenodd' },
        { id: 0x05, node: 'synth', param: 'width' },
        { id: 0x06, node: 'synth', param: 'motion' },
        { id: 0x07, node: 'synth', param: 'glide' },
      ],
    }),
  },
  additive: {
    label: 'Additive synth',
    make: () => ({
      graph: { nodes: [{ id: 'synth', type: 'addsynth' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['synth.out', 'poly.in'], ['poly.out', 'out.in']], voices: 6 },
      noteColumns: 3,
      exposed: [
        { node: 'synth', param: 'tilt', label: 'Tlt' },
        { node: 'synth', param: 'evenodd', label: 'E/O' },
        { node: 'synth', param: 'stretch', label: 'Str' },
        { node: 'synth', param: 'hdecay', label: 'HDc' },
      ],
      commands: [
        { id: 0x01, node: 'synth', param: 'tilt' },
        { id: 0x02, node: 'synth', param: 'evenodd' },
        { node: 'synth', id: 0x03, param: 'stretch' },
        { id: 0x04, node: 'synth', param: 'hdecay' },
        { id: 0x05, node: 'synth', param: 'glide' },
      ],
    }),
  },
};

// The master lane: always the first lane, with the tempo, swing, ticks per beat and volume as pattern columns. Its
// instrument holds one `tempo` node whose parameters the sequencer reads (see Sequencer.tempo).
export const MASTER = 'master';
export const masterInstrument = song => ({
  graph: {
    nodes: [
      { id: 'm', type: 'tempo', x: 40, y: 40, hidden: true, params: { bpm: song.bpm, swing: Math.round((song.swing ?? 0.5) * 100), tpb: song.ticksPerBeat, volume: 1 } },
      { id: 'bus', type: 'bus-in', x: 40, y: 40 },   // the whole mix: wire it through effects into out
      { id: 'out', type: 'out', x: 400, y: 40, params: { gain: 1 } },   // unity: the bus passes through unchanged when effects are wired
    ],
    connections: [],
  },
  noteColumns: 0,
  exposed: [
    { node: 'm', param: 'bpm', label: 'BPM', bits: 16 },
    { node: 'm', param: 'swing', label: 'Swg' },
    { node: 'm', param: 'tpb', label: 'TPB' },
    { node: 'm', param: 'volume', label: 'Vol' },
    ...limiterColumns(),
    ...carveColumns(),
  ],
  commands: [],
});
// The limiter's columns: on or off, the ceiling, the gain into it, and the release.
const limiterColumns = () => [
  { node: 'm', param: 'limit', label: 'Lim', long: 'Limiter', bits: 4 },
  { node: 'm', param: 'ceiling', label: 'Ceil', long: 'Ceiling' },
  { node: 'm', param: 'boost', label: 'Gain', long: 'Limiter gain' },
  { node: 'm', param: 'release', label: 'Rel', long: 'Limiter release', scale: 'log' },
];
// The carve stage's columns: on or off, how strongly, how deep (dB), and how narrow the bands.
const carveColumns = () => [
  { node: 'm', param: 'carve', label: 'Crv', long: 'Carve', bits: 4 },
  { node: 'm', param: 'cvamt', label: 'CAmt', long: 'Carve amount' },
  { node: 'm', param: 'cvdepth', label: 'CDep', long: 'Carve depth' },
  { node: 'm', param: 'cvfocus', label: 'CFoc', long: 'Carve focus' },
];

// The group machine: the Node Sequencer's groups as pattern columns, G1 to G8. A 1 in a cell starts that group of nodes (from its beginning), a 0
// stops it. Its lane is made from the Node Sequencer view, and the sequencer reads the slots (see audio/nodeseq.js).
export const GRAPH = 'graph';
export const graphInstrument = () => ({
  graph: {
    nodes: [
      { id: 'g', type: 'nsgroups', x: 40, y: 40, params: {} },
      { id: 'out', type: 'out', x: 240, y: 40 },
    ],
    connections: [],
  },
  noteColumns: 0,
  exposed: Array.from({ length: 8 }, (_, i) => ({ node: 'g', param: `g${i + 1}`, label: `G${i + 1}`, long: `Group ${i + 1}`, bits: 4 })),
  commands: [],
});

// The shader machine: one `glsl` node holding sixteen values the live picture reads (see ui/visdata.js). It starts with no pattern
// columns; each number exposed from the Shader view adds one, named as the number is (see addShaderKnob in project/ops.js). Its lane is
// drawn hatched.
export const SHADER = 'shader';
export const shaderInstrument = () => ({
  graph: {
    nodes: [
      { id: 'g', type: 'glsl', x: 40, y: 40, params: {} },
      { id: 'out', type: 'out', x: 240, y: 40 },
    ],
    connections: [],
  },
  noteColumns: 0,
  exposed: [shaderColumn()],
  commands: [],
});
// The Shd column: which shader (0 to F, as a hex digit) the picture shows from that row on.
function shaderColumn() { return { node: 'g', param: 'shader', label: 'Shd', long: 'Shader', bits: 4 }; }
export const ensureShaderColumn = instruments => {   // a project saved before the column existed gets it
  const def = instruments[SHADER];
  if (def && !def.exposed.some(e => e.param === 'shader')) def.exposed.unshift(shaderColumn());
};

// Makes sure a project ({ song, instruments }) has the master instrument and its lane, first in the lists, and that the
// instrument starts at the song's tempo and swing.
export function ensureMaster({ song, instruments }) {
  const fresh = masterInstrument(song), keep = instruments[MASTER];
  const rest = Object.entries(instruments).filter(([k]) => k !== MASTER);
  const master = keep ?? fresh;
  if (keep) Object.assign(keep.graph.nodes.find(n => n.id === 'm').params, fresh.graph.nodes[0].params);
  const tempo = keep?.graph.nodes.find(n => n.id === 'm');
  if (tempo) tempo.hidden = true;
  if (keep && !keep.graph.nodes.some(n => n.type === 'bus-in')) {   // an older project gets the bus-in node too, unconnected
    const id = keep.graph.nodes.some(n => n.id === 'bus') ? 'bus-in' : 'bus';
    keep.graph.nodes.push({ id, type: 'bus-in', x: 40, y: 140 });
  }
  const outNode = keep?.graph.nodes.find(n => n.id === 'out');
  if (outNode && outNode.params?.gain === undefined) outNode.params = { ...outNode.params, gain: 1 };
  for (const k of Object.keys(instruments)) delete instruments[k];
  Object.assign(instruments, { [MASTER]: master }, Object.fromEntries(rest));
  const at = song.lanes.findIndex(l => l.id === MASTER);
  const lane = at >= 0 ? song.lanes.splice(at, 1)[0] : { id: MASTER, instrument: MASTER, patterns: {}, placements: [] };
  song.lanes.unshift(lane);
  ensureShaderColumn(instruments);
  if (!master.exposed.some(e => e.param === 'limit')) master.exposed.push(...limiterColumns());   // a project saved before the limiter gets its columns
  if (!master.exposed.some(e => e.param === 'carve')) master.exposed.push(...carveColumns());
}
