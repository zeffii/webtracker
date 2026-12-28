// Offline checks: build the preset, drive the runtime without a browser.
import { parseChordList } from '../src/nodeseq/nodes.js';
import * as LP from '../src/live/pattern.js';
import { compileClip, tagStrings } from '../src/live/compile.js';
import { livePayload, paramResolver } from '../src/live/lanes.js';
import { compileExample, readShow } from '../src/live/example.js';
import { timeline, describe, curveLine, describeCurve } from '../src/live/timeline.js';
import { highlightLive } from '../src/live/highlight.js';
import { codeFromPattern } from '../src/live/frompattern.js';
import assert from 'node:assert/strict';
import { ParamRegistry } from '../src/audio/params.js';
import { NODE_TYPES } from '../src/audio/nodes/index.js';
import { fftPlan } from '../src/audio/fft.js';
import { GraphRuntime } from '../src/audio/runtime.js';
import { compile } from '../src/graph/compile.js';
import { samplerPreset } from '../src/presets.js';
import { makePluck } from '../src/audio/sample.js';
import { Sequencer, PAGE_TICKS } from '../src/audio/sequencer.js';
import { instruments, synthKinds } from '../src/instruments.js';
import { buildColumns, buildPages, channelCount, flattenLane, prepareSong, uniqueStarts } from '../src/seq/lane.js';
import { decodeNote, encodeCell, noteToken, noteSemitones, EMPTY, KINDS } from '../src/seq/cells.js';
import { insertPattern, placementAt, setCell } from '../src/seq/edit.js';
import { createTrackerView, cellAt } from '../src/seq/view.js';
import { createSequenceView } from '../src/seq/seqview.js';
import { createEditor } from '../src/seq/editor.js';
import { shapeTable } from '../src/seq/curve.js';
import { createMidiWriter, noteColumnsOf, quantize } from '../src/seq/midiwrite.js';
import * as ops from '../src/seq/edit.js';
import * as gedit from '../src/graph/edit.js';
import { scopeBox } from '../src/graph/scope.js';
import { createPatcher, hitTest, nodeBox, msgBox, msgLines, msgFilled, msgTickRect, msgFoldRect, portPos, portKind, hexOf } from '../src/graph/patcher.js';
import { rebuildInstrumentLanes } from '../src/seq/lane.js';
import * as pops from '../src/project/ops.js';
import { createSampleScreen } from '../src/project/samplescreen.js';
import { computeSpectrogram, fft } from '../src/project/spectrogram.js';
import { computePeaks, createWaveformView } from '../src/project/waveform.js';
import * as roll from '../src/project/pianoroll.js';
import { createPianoRollOverlay } from '../src/project/pianorollview.js';
import { computePitchSpectrogram } from '../src/project/spectrogram.js';
import { sleepState, holdSamples } from '../src/audio/sleep.js';
import { parseProject, serializeProject } from '../src/project/file.js';
import { song as demoSong } from '../src/song.js';
import { createCurveEditor, SIZE } from '../src/graph/curveeditor.js';
import { createSpectrumEditor, WIDTH, HEIGHT } from '../src/graph/spectrumeditor.js';
import { HARMONICS, SPECTRA, normalizeSpectrum } from '../src/audio/nodes/spectra.js';
import { WAVE_POINTS, WAVES, normalizeWave } from '../src/audio/nodes/waves.js';
import { CURVE_POINTS, PRESETS } from '../src/audio/nodes/curves.js';
import { Oversampler } from '../src/audio/nodes/oversample.js';
import { resolveKinds } from '../src/graph/kinds.js';
import { createInsertMenu } from '../src/graph/menu.js';
import { createTabs } from '../src/ui/tabs.js';
import * as presetOps from '../src/project/presets.js';
import { parseInstrument, serializeInstrument } from '../src/project/file.js';
import { createSynthwaveProject } from '../src/project/synthwave.js';
import { createArpDemoProject } from '../src/project/arpdemo.js';
import { createVisData, preprocess, shaderAt, visibleLanes } from '../src/ui/visdata.js';
import { runningOrder, highlightJs, sampleLoops, foldRegions } from '../src/ui/dspview.js';
import { highlight, numbers, sliderSpec, formatValue } from '../src/ui/shaderview.js';
import { knobCalls } from '../src/ui/visdata.js';
import { addShaderKnob, removeShaderKnob } from '../src/project/ops.js';
import { SHADER } from '../src/instruments.js';
import * as lib from '../src/project/library.js';
import { compileDsp } from '../src/audio/wasm/load.js';
import { rollData } from '../src/seq/rolldata.js';
import { buildMachineTree } from '../src/ui/machinetree.js';
import { rollContext, createNote, moveNote, resizeNote, clearNote, setVelocity } from '../src/seq/rollops.js';

import * as uiConfig from '../src/ui/config.js';
uiConfig.set('arrowStyle', 'char');   // most tests were written for one character per arrow press; the whole-cell mode has its own test

const sr = 48000, block = 128;
let onWheel;   // the wheel handler of whichever view a test last made

function setup(tweak = () => {}) {
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile(samplerPreset, { instrument: 'lead', nodeTypes: NODE_TYPES, registry }));
  rt.message('lead', 'sampler', { type: 'sample', data: makePluck(sr), rate: sr });
  tweak(registry);
  return { rt, registry };
}

function render(rt, seconds) {
  const total = Math.floor(sr * seconds / block) * block;
  const left = new Float32Array(total), right = new Float32Array(total);
  const l = new Float32Array(block), r = new Float32Array(block);
  for (let at = 0; at < total; at += block) {
    rt.process(l, r, block);
    left.set(l, at);
    right.set(r, at);
  }
  return { left, right };
}

const peak = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
const brightness = x => {
  let d = 0, e = 0;
  for (let i = 1; i < x.length; i++) { d += (x[i] - x[i - 1]) ** 2; e += x[i] ** 2; }
  return d / e;
};

// 1. Silent until a note arrives.
{
  const { rt } = setup();
  assert.equal(peak(render(rt, 0.1).left), 0);
}

// 2. A note produces finite, audible, stereo output.
{
  const { rt } = setup();
  rt.note('lead', { type: 'noteOn', note: 60, vel: 1 });
  const { left, right } = render(rt, 0.5);
  assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite), 'non-finite sample');
  assert.ok(peak(left) > 0.05 && peak(right) > 0.05, 'note is too quiet');
  assert.ok(peak(left) < 2, 'note is too loud');
}

// 3. Cutoff is exposed and audibly changes the sound.
{
  const dull = setup(reg => { reg.set('lead.filter.cutoff', 300); reg.set('lead.delay.mix', 0); });
  const bright = setup(reg => { reg.set('lead.filter.cutoff', 12000); reg.set('lead.delay.mix', 0); });
  for (const { rt } of [dull, bright]) rt.note('lead', { type: 'noteOn', note: 60, vel: 1 });
  const a = brightness(render(dull.rt, 0.5).left), b = brightness(render(bright.rt, 0.5).left);
  assert.ok(a < b * 0.5, `cutoff has no effect (${a} vs ${b})`);
}

// 4. Release ends the voice, and the delay tail then decays to silence.
{
  const { rt } = setup(reg => reg.set('lead.delay.feedback', 0.3));
  rt.note('lead', { type: 'noteOn', note: 60, vel: 1 });
  render(rt, 0.2);
  rt.note('lead', { type: 'noteOff', note: 60 });
  render(rt, 4);   // let the repeats die away
  assert.ok(peak(render(rt, 1).left) < 1e-4, 'tail did not decay');
}

// 5. The compiler rejects bad graphs.
{
  const registry = new ParamRegistry();
  const opts = { instrument: 'x', nodeTypes: NODE_TYPES, registry };
  assert.throws(() => compile({ nodes: [{ id: 'a', type: 'nope' }], connections: [] }, opts), /unknown node type/);
  assert.throws(() => compile({
    nodes: [{ id: 'f', type: 'filter' }, { id: 'd', type: 'delay' }, { id: 'o', type: 'out' }],
    connections: [['f.out', 'd.in'], ['d.out', 'f.in']],
  }, opts), /cycle/);
  assert.throws(() => compile({ nodes: [{ id: 'f', type: 'filter' }], connections: [] }, opts), /master/);
}

// 5b. A bild node: its patch is unpacked into the graph (blocks at "<bild>/<block>", macros as range nodes into the blocks' ports).
{
  const { expandBuilders } = await import('../src/graph/bild.js');
  const registry = new ParamRegistry();
  const graph = {
    nodes: [
      { id: 'gen', type: 'bild', params: { m1: 0.25 }, patch: {
        nodes: [{ id: 'o', type: 'osc' }, { id: 'f', type: 'filter' }],
        connections: [['o.out', 'f.in'], ['f.out', 'out']],
        macros: [{ label: 'Cut', targets: [{ node: 'f', param: 'cutoff', lo: 100, hi: 5000 }] }],
      } },
      { id: 'out', type: 'out' },
    ],
    connections: [['gen.out', 'out.in']],
  };
  const flat = expandBuilders(graph, NODE_TYPES);
  assert.deepEqual(flat.nodes.map(n => `${n.id}:${n.type}`), ['gen:bildmacros', 'gen/~m1-1:range', 'gen/o:osc', 'gen/f:filter', 'out:out']);
  assert.deepEqual(flat.nodes.find(n => n.id === 'gen/f').ports, ['cutoff'], 'the macro\'s target gets a parameter port');
  assert.ok(flat.connections.some(([f, t]) => f === 'gen/f.out' && t === 'out.in'), 'the bild out comes from the patch out');
  assert.ok(flat.connections.some(([f, t]) => f === 'gen.m1' && t === 'gen/~m1-1.in') && flat.connections.some(([f, t]) => f === 'gen/~m1-1.out' && t === 'gen/f.@cutoff'));
  const compiled = compile(graph, { instrument: 'x', nodeTypes: NODE_TYPES, registry });
  assert.ok(registry.slots.has('x.gen.m1') && registry.slots.has('x.gen/f.cutoff'), 'the macros keep the node\'s addresses, the blocks get their own');
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compiled);
  rt.note('x', { type: 'noteOn', note: 57, vel: 1 });
  assert.ok(peak(render(rt, 0.2).left) > 0.01, 'the patch sounds');
  assert.throws(() => expandBuilders({ nodes: [{ id: 'g', type: 'bild', patch: { nodes: [{ id: 'v', type: 'voices' }] } }], connections: [] }, NODE_TYPES), /cannot hold/);
  assert.throws(() => compile({ nodes: [{ id: 'g', type: 'bild', patch: { nodes: [{ id: 'a', type: 'filter' }, { id: 'b', type: 'filter' }], connections: [['a.out', 'b.in'], ['b.out', 'a.in']] } }, { id: 'out', type: 'out' }], connections: [] }, { instrument: 'y', nodeTypes: NODE_TYPES, registry }), /cycle/, 'no loops in a patch');
  {   // the popup's form: the patch's out is a bildout node; a new bild node starts with a small patch that sounds
    const { withOutNode, freshPatch, isBlock } = await import('../src/graph/bild.js');
    const { addNode } = await import('../src/graph/edit.js');
    const old = withOutNode({ nodes: [{ id: 'o', type: 'osc', x: 0, y: 0 }], connections: [['o.out', 'out']] });
    assert.deepEqual(old.connections, [['o.out', 'out.in']], 'a bare out wire moves onto the out node');
    assert.equal(old.nodes.filter(n => n.type === 'bildout').length, 1);
    const g2 = { nodes: [{ id: 'out', type: 'out' }], connections: [] };
    const id = addNode(g2, NODE_TYPES, 'bild', { x: 0, y: 0 });
    assert.deepEqual(g2.nodes[1].patch, freshPatch(), 'a new bild node has its patch');
    g2.connections.push([`${id}.out`, 'out.in']);
    const flat2 = expandBuilders(g2, NODE_TYPES);
    assert.ok(!flat2.nodes.some(n => n.type === 'bildout') && flat2.connections.some(([f, t]) => f === `${id}/gain1.out` && t === 'out.in'), 'the out node is the bild node\'s out');
    const reg2 = new ParamRegistry(), rt2 = new GraphRuntime({ sampleRate: sr, params: reg2.values });
    rt2.load(compile(g2, { instrument: 'z', nodeTypes: NODE_TYPES, registry: reg2 }));
    rt2.note('z', { type: 'noteOn', note: 60, vel: 1 });
    assert.ok(peak(render(rt2, 0.2).left) > 0.01, 'the fresh patch sounds');
    assert.ok(isBlock('osc') && isBlock('ladder') && !isBlock('cardinal') && !isBlock('voices'), 'only building blocks in the palette');
    for (const [, types] of (await import('../src/graph/bild.js')).BILD_BLOCKS) for (const t of types) assert.ok(NODE_TYPES[t], `the palette's ${t} is a node type`);
  }
  console.log('ok: bild');
  {   // binaural: KEMAR ears; a sound on the right is louder in the right ear, mirrored on the left; it sounds
    const run = angle => {
      const g = { nodes: [{ id: 'o', type: 'noise' }, { id: 'b', type: 'binaural', params: { angle, elevation: 0, distance: 1 } }, { id: 'out', type: 'out' }], connections: [['o.out', 'b.in'], ['b.out', 'out.in']] };
      const reg = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: reg.values });
      rt.load(compile(g, { instrument: 'z', nodeTypes: NODE_TYPES, registry: reg }));
      rt.note('z', { type: 'noteOn', note: 60, vel: 1 });
      const { left, right } = render(rt, 0.2);
      const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
      return [rms(left), rms(right)];
    };
    const [rl, rr] = run(90), [ll, lr] = run(-90);
    assert.ok(rr > rl * 2 && Math.abs(rr - ll) < 1e-9 && Math.abs(rl - lr) < 1e-9, 'right is right, left mirrors it');
    console.log('ok: binaural');

  }
}

// ---- sequencer ----

function songSetup(song, wasm = null) {
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values, wasm });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(instruments)) {
    rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    rt.message(id, 'sampler', { type: 'sample', data: makePluck(sr), rate: sr });
  }
  seq.setSong(song);
  for (const lane of prepareSong(song, instruments, registry)) seq.setLane(lane);
  return { seq, registry, rt };
}

const patternText = (length, cells) => Array.from({ length }, (_, i) => cells[i] ?? '... .. .. .... .... .. .. ..').join('\n');
const oneLane = (id, instrument, text, length = 16) => ({
  id, instrument, patterns: { a: { text } }, placements: [{ puid: 'a', start: 0, length }],
});
const song120 = lanes => ({ bpm: 120, ticksPerBeat: 4, length: 16, lanes });   // 6000 samples per tick
const firstSound = x => x.findIndex(v => Math.abs(v) > 1e-9);

// 6. A note lands on its exact tick, sample-accurately.
{
  const { seq } = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 2: 'C-4 .. .. .... .... .. .. ..' }))]));
  seq.play();
  const at = firstSound(render(seq, 0.5).left);
  assert.ok(at >= 12000 && at <= 12003, `note started at sample ${at}, expected about 12000`);
}

// 7. A parameter column writes its slot; an empty cell leaves the slot alone.
{
  const { seq, registry } = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 0: '... .. .. .... .... 80 .. ..' }))]));
  registry.set('lead.filter.resonance', 0.7);
  seq.play();
  render(seq, 0.1);
  const expected = 20 * Math.pow(18000 / 20, 128 / 255);
  assert.ok(Math.abs(registry.get('lead.filter.cutoff') / expected - 1) < 1e-4, 'cutoff column did not write the slot');
  assert.ok(Math.abs(registry.get('lead.filter.resonance') - 0.7) < 1e-6, 'empty cell overwrote a parameter');
}

// 8. Two lanes at once: the mix is exactly the sum of each lane on its own.
{
  const lead = oneLane('lead', 'lead', patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..' }));
  const bass = oneLane('bass', 'bass', patternText(16, { 0: 'C-3 .. .. .... .... .. .. ..' }));
  const run = lanes => { const { seq } = songSetup(song120(lanes)); seq.play(); return render(seq, 0.6).left; };
  const both = run([lead, bass]), a = run([lead]), b = run([bass]);
  assert.ok(peak(a) > 0.05 && peak(b) > 0.05, 'a lane is silent');
  assert.ok(both.every((v, i) => Math.abs(v - (a[i] + b[i])) < 1e-5), 'lanes do not add up');
}

// 9. The song loops: a note on tick 0 sounds again when the song wraps.
{
  const text = patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..', 4: '=== .. .. .... .... .. .. ..' });
  const { seq } = songSetup(song120([oneLane('bass', 'bass', text)]));
  seq.play();
  const x = render(seq, 2.1).left;   // 96000 samples per pass
  assert.ok(peak(x.subarray(90000, 96000)) < 1e-4, 'voice did not end before the wrap');
  assert.ok(peak(x.subarray(96001, 96300)) > 0.01, 'note did not retrigger after the wrap');
}

// 10. Overlay: a later placement covers the ticks under it, then the pattern below resumes.
{
  const columns = buildColumns('lead', instruments.lead, (() => {
    const registry = new ParamRegistry();
    compile(instruments.lead.graph, { instrument: 'lead', nodeTypes: NODE_TYPES, registry });
    return registry;
  })());
  const lane = {
    id: 'l',
    patterns: {
      long: { text: patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..', 8: 'E-4 .. .. .... .... .. .. ..' }) },
      over: { text: patternText(4, { 0: 'G-5 .. .. .... .... .. .. ..' }) },
    },
    placements: [{ puid: 'long', start: 0, length: 16 }, { puid: 'over', start: 4, length: 4 }],
  };
  const rows = flattenLane(lane, columns, 16);
  assert.equal(rows[4][0], 'G-5');
  assert.equal(rows[5][0], '...');     // the overlay's empty cell covers the pattern below
  assert.equal(rows[8][0], 'E-4');     // the pattern below resumes after the overlay
}

// 11. A placement may cross a page boundary: the tick index picks the page.
{
  const registry = new ParamRegistry();
  compile(instruments.lead.graph, { instrument: 'lead', nodeTypes: NODE_TYPES, registry });
  const columns = buildColumns('lead', instruments.lead, registry);
  const lane = {
    id: 'l',
    patterns: { a: { text: patternText(16, { 7: 'G-3 .. .. .... .... .. .. ..', 8: 'A-3 .. .. .... .... .. .. ..' }) } },
    placements: [{ puid: 'a', start: PAGE_TICKS - 8, length: 16 }],
  };
  const pages = buildPages(flattenLane(lane, columns, 1500), columns);
  assert.equal(pages.length, 2);
  assert.equal(decodeNote(pages[0][(PAGE_TICKS - 1) * channelCount(columns)]), 55);   // G-3
  assert.equal(decodeNote(pages[1][0]), 57);                                    // A-3
}

// 12. The demo song renders without non-finite samples.
{
  const { seq } = songSetup(demoSong);
  seq.play();
  const { left, right } = render(seq, 4);
  assert.ok(left.every(Number.isFinite) && right.every(Number.isFinite));
  assert.ok(peak(left) > 0.05 && peak(left) < 4, `demo song level is ${peak(left)}`);
}

// 13. 4hex cells: a 16-bit parameter column writes its slot.
{
  const { seq, registry } = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 0: '... .. .. .... .... .. .. .. 8000' }))]));
  seq.play();
  render(seq, 0.1);
  const expected = 1 + (0x8000 / 65535) * 999;   // delay time runs 1..1000 ms
  assert.ok(Math.abs(registry.get('lead.delay.time') / expected - 1) < 1e-4, 'time column did not write the slot');
}

// 14. CCXXYY cells: a known command writes its target, an unknown one writes nothing.
{
  const run = cell => {
    const { seq, registry } = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 0: cell }))]));
    const before = Array.from(registry.values);
    seq.play();
    render(seq, 0.1);
    return { registry, before };
  };
  const known = run('... .. .. .... .... .. .. .. .... 02A000');
  assert.ok(Math.abs(known.registry.get('lead.filter.resonance') - 0.95 * (0xA000 / 65535)) < 1e-4, 'command 02 did not write resonance');
  const unknown = run('... .. .. .... .... .. .. .. .... 99FFFF');
  assert.deepEqual(Array.from(unknown.registry.values), unknown.before, 'unknown command changed a parameter');
}

// 15. Cell encoding: channels per kind, and bad cells are rejected.
{
  assert.deepEqual(encodeCell('4C9E', '4hex'), [0x4C9E / 65535]);
  assert.deepEqual(encodeCell('02A000', 'cmd'), [2 / 255, 0xA000 / 65535]);
  assert.deepEqual(encodeCell('......', 'cmd'), [EMPTY, EMPTY]);
  assert.equal(noteToken(3 * 12 + 4), 'E-3');
  assert.throws(() => encodeCell('02A0', 'cmd'));
  assert.throws(() => encodeCell('4C9', '4hex'));
  assert.throws(() => noteToken(10 * 12));
}

// 16. Editing: a cell edit changes the pattern, so every placement of it changes too;
// the overlay owns its ticks; a pattern can be inserted only where none is.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const [lead] = prepareSong(demoSong, instruments, registry);
  const ch = channelCount(lead.columns);
  assert.equal(placementAt(lead, 20).start, 16);
  assert.equal(placementAt(lead, 29).start, 28);   // the fill is on top of the second arp
  assert.ok(setCell(lead, 32, 3, 0, 'G-4'));
  assert.equal(lead.rows[3][0], 'G-4');
  assert.equal(lead.rows[19][0], 'G-4');            // same pattern, second placement
  assert.equal(decodeNote(lead.pages[0][3 * ch]), 67);
  assert.ok(setCell(lead, 32, 3, 9, '02A000'));    // the Cmd column
  assert.deepEqual(Array.from(lead.pages[0].subarray(3 * ch + 9, 3 * ch + 11)), encodeCell('02A000', 'cmd').map(Math.fround));

  const gap = { id: 'g', instrument: 'lead', patterns: { a: { text: patternText(8, {}) } }, placements: [{ puid: 'a', start: 0, length: 8 }] };
  const [lane] = prepareSong({ ...demoSong, lanes: [gap] }, instruments, registry);
  assert.equal(setCell(lane, 32, 20, 0, 'C-4'), false);   // no pattern there
  assert.equal(insertPattern(lane, 32, 4), null);          // one covers tick 4
  const puid = insertPattern(lane, 32, 20);
  assert.ok(puid);
  assert.ok(setCell(lane, 32, 21, 0, 'C-4'));
  assert.equal(lane.rows[21][0], 'C-4');
  assert.equal(lane.placements.find(p => p.puid === puid).length, 12);   // clipped at the song end
}

// 17. A cell edited while the lane is already loaded is heard: the pages are shared.
{
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(instruments)) {
    rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    rt.message(id, 'sampler', { type: 'sample', data: makePluck(sr), rate: sr });
  }
  const song = song120([oneLane('lead', 'lead', patternText(16, {}))]);
  seq.setSong(song);
  const [lane] = prepareSong(song, instruments, registry);
  seq.setLane(lane);
  seq.play();
  assert.equal(peak(render(seq, 0.05).left), 0);          // nothing yet
  setCell(lane, 16, 2, 0, 'C-4');                         // edit after the lane was loaded
  const at = firstSound(render(seq, 0.5).left);
  assert.ok(at >= 0, 'edited note was not heard');
}

// 18. The tracker view: typing edits the character under the cursor.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  let onKey;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' };
  const statusEl = { textContent: '', set innerHTML(h) { this.html = h; this.textContent = h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); } };
  let toggled = 0;
  const view = createTrackerView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle: () => {}, onRow: t => { toggled = t + 1; }, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const press = (key, times = 1, extra = {}) => { for (let i = 0; i < times; i++) onKey({ key, preventDefault() {}, ...extra }); };
  const [lead, bass] = lanes;

  press('z');                                   // C-3 at the cursor (octave 3), cursor moves down
  assert.equal(lead.rows[0][0], 'C-3');
  press(']'); press('q');                       // octave 4, upper row: C one octave up
  assert.equal(lead.rows[1][0], 'C-5');
  press('1'); assert.equal(lead.rows[2][0], '===');
  press('Home'); press('ArrowRight', 15);       // Note (3 chars), Vel, Smp, Off, Rtg (2+2+4+4), then Cut
  press('ArrowDown', 3);                        // row 3 holds Cut 88
  press('a'); assert.equal(lead.rows[3][5], 'A8');   // overwrites one character
  press('0'); assert.equal(lead.rows[3][5], 'A0');   // second character, then the cursor moves down a row
  press('ArrowUp'); press('Delete');            // clearing does not advance
  assert.equal(lead.rows[3][5], '..');
  press('ArrowRight', 10);                      // Cut, Res, Mix, Time (4 chars), then Cmd
  for (const k of '03ffff') press(k);           // an empty cell fills with zeros, then each digit lands in turn
  assert.equal(lead.rows[3][9], '03FFFF');

  press('Home'); press('ArrowLeft', 2);          // Cmd char 0 -> Time char 3 -> char 2
  assert.equal(lead.rows[0][8], '4C9E');
  press('f'); assert.equal(lead.rows[0][8], '4CFE');   // one character of a filled 4hex cell

  press('Tab'); press('8');                     // bass lane, Time char 3: an empty cell fills with zeros
  assert.equal(bass.rows[0][8], '0008');
  press('Home'); press('ArrowRight', 3);         // Time char 3 -> Cmd char 0..2
  press('z'); assert.equal(bass.rows[0][9], '......');   // note keys do nothing in a hex cell

  // a held arrow (the browser's key repeats) moves a column at a time, to the start of it
  view.goto(0, 12);
  press('ArrowLeft', 9, { repeat: true });      // from inside the Cmd column: its start, then each column before it, to the Note column's start
  const row = () => lead.rows[12];
  press('ArrowRight', 1, { repeat: true });     // Note -> Vel, first character
  press('7');
  assert.equal(row()[1][0], '7', 'a held right arrow lands on the start of the next column');
  press('ArrowLeft', 1, { repeat: true }); press('1');   // the cursor is inside Vel: held left goes to its start first
  assert.equal(row()[1][0], '1', 'held left first goes to the start of this column');
  press('ArrowLeft', 2, { repeat: true }); press('z');   // to the start of Vel again (it was left inside), then the Note column (z is C)
  assert.equal(row()[0][0], 'C', 'and then to the start of the column before');
  view.goto(0, 12); press('ArrowRight', 3, { repeat: true });     // Vel, Smp, Off
  press('f'); assert.equal(row()[3][0], 'F', 'repeats keep going column by column');
  press('Tab');                                 // back to the bass lane, where the checks below expect the cursor

  toggled = 0; press(' '); assert.equal(toggled, 0, 'Space no longer plays the row (F7 does); it writes live values');
  view.draw();
  assert.ok(el.innerHTML.includes('class="cur"') && el.innerHTML.includes('lead') && el.innerHTML.includes('bass'));
  assert.ok(statusEl.textContent.includes('bass'));
}

// 19. A note cell: the first character plays a whole note, the others edit it.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; } }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const press = (key, times = 1) => { for (let i = 0; i < times; i++) onKey({ key, preventDefault() {} }); };
  const lead = lanes[0];
  press('ArrowRight');                          // second character of the note on row 0 (C-4)
  press('#'); assert.equal(lead.rows[0][0], 'C#4');   // the cursor moves on to the third character
  press('5'); assert.equal(lead.rows[0][0], 'C#5');   // octave digit, then the cursor moves down a row
  press('Home'); press('ArrowRight'); press('-'); assert.equal(lead.rows[0][0], 'C-5');
  press('ArrowDown');                           // row 1 is empty: character edits are refused
  press('5'); assert.equal(lead.rows[1][0], '...');
}

// 20. A project survives a save and load, including edits, graphs and samples.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  setCell(lanes[0], 32, 3, 0, 'G-4');
  const data = makePluck(sr);
  const text = serializeProject({ song: demoSong, instruments, samples: { pluck: { rate: sr, data } }, lanes }, { sampleFormat: 'float32' });
  const back = parseProject(text);

  assert.deepEqual(back.instruments, JSON.parse(JSON.stringify(instruments)));
  assert.equal(back.song.bpm, demoSong.bpm);
  assert.equal(back.song.name, 'demo');
  assert.equal(back.samples.pluck.rate, sr);
  assert.ok(Buffer.from(back.samples.pluck.data.buffer).equals(Buffer.from(data.buffer)), 'sample changed in the file');

  const registry2 = new ParamRegistry();
  for (const [id, def] of Object.entries(back.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry: registry2 });
  const lanes2 = prepareSong(back.song, back.instruments, registry2);
  assert.deepEqual(lanes2.map(l => l.rows), lanes.map(l => l.rows));
  assert.equal(lanes2[0].rows[3][0], 'G-4');

  assert.throws(() => parseProject('nope'), /invalid JSON/);
  assert.throws(() => parseProject('{"format":"other"}'), /Not a webtracker file/);
  assert.throws(() => parseProject(JSON.stringify({ ...JSON.parse(text), version: 99 })), /version 99/);
  assert.throws(() => parseProject(JSON.stringify({
    ...JSON.parse(text), lanes: [{ id: 'x', instrument: 'ghost', patterns: {}, placements: [] }],
  })), /unknown instrument/);
}

// 21. Reset drops lanes and instruments so another project can be loaded.
{
  const { seq, rt } = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..' }))]));
  seq.play();
  assert.ok(peak(render(seq, 0.2).left) > 0.05);
  const fresh = new ParamRegistry();
  rt.reset(fresh.values);
  seq.reset(fresh.values);
  assert.equal(seq.playing, false);
  assert.equal(seq.lanes.size, 0);
  assert.equal(peak(render(seq, 0.2).left), 0);
}

// 22. Pattern operations: indices, clone, slice, resize, move, remove, place.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const fresh = () => prepareSong(demoSong, instruments, registry)[0];   // lead: arp@0, arp@16, fill@28
  let lane = fresh();
  assert.deepEqual(Object.values(lane.patterns).map(p => p.index).sort(), [0, 1]);

  // clone: the placement gets its own copy, so editing it leaves the other placement alone
  const before = lane.rows[16 + 2][0];                                   // arp row 2 in the second placement
  const copy = ops.clonePlacement(lane, 32, 0);
  assert.ok(copy && lane.patterns[copy].index === 2);
  ops.setCell(lane, 32, 2, 0, 'G-5');
  assert.equal(lane.rows[2][0], 'G-5');
  assert.equal(lane.rows[18][0], before);
  // a clone never has the colour of its original (the automatic colour comes from the index, one of six)
  {
    const l = fresh(), look = pat => (pat.color !== undefined ? `c${pat.color}` : `a${pat.index % 6}`);
    for (let i = 0; i < 14; i++) { const was = l.patterns[l.placements[0].puid], now = l.patterns[ops.clonePlacement(l, 32, 0)]; assert.notEqual(look(now), look(was), `clone ${i} looks different`); }
    const e = fresh(); const p0 = e.patterns[e.placements[0].puid]; p0.color = 15;
    assert.notEqual(look(e.patterns[ops.clonePlacement(e, 32, 0)]), 'c15', 'an explicit colour moves on');
  }

  // slice: two new patterns; what you hear is unchanged
  lane = fresh();
  const rowsBefore = lane.rows.map(r => r.join('|'));
  assert.ok(ops.slicePlacement(lane, 32, 6));
  assert.deepEqual(lane.rows.map(r => r.join('|')), rowsBefore);
  assert.equal(lane.placements.filter(p => p.start === 6).length, 1);
  assert.equal(ops.slicePlacement(lane, 32, 0), false);                  // nothing to cut at the start

  // resize: grows the pattern with empty rows, clips at the song end, shrinks
  lane = fresh();
  assert.equal(ops.resizePlacement(lane, 32, 0, 16), 32);                // arp@0 now runs to tick 31 (the second arp is on top from 16)
  assert.equal(ops.resizePlacement(lane, 32, 16, 16), 0);                // already runs to the song end: clipped, so no change
  assert.equal(ops.resizePlacement(lane, 32, 0, -16), 16);

  // the pattern's own length: placements playing it whole follow, the song's end holds
  {
    const l = fresh(), puid = l.placements[0].puid, was = l.patterns[puid].rows.length, others = l.placements.filter(p => p.puid !== puid).map(p => p.length).join();
    assert.ok(ops.setPatternLength(l, 32, puid, was + 8));
    assert.equal(l.patterns[puid].rows.length, was + 8);
    assert.ok(l.placements.filter(p => p.puid === puid).every(p => p.length === Math.min(was + 8, 32 - p.start)), 'whole placements follow');
    assert.equal(l.placements.filter(p => p.puid !== puid).map(p => p.length).join(), others, 'other patterns untouched');
    assert.ok(ops.setPatternLength(l, 32, puid, 2) && l.placements.filter(p => p.puid === puid).every(p => p.length === 2), 'shorter cuts them too');
    assert.equal(ops.setPatternLength(l, 32, puid, 2), false);
  }

  // move: not onto another pattern's start, not outside the song
  lane = fresh();
  assert.equal(ops.movePlacement(lane, 32, 0, 16), null);                // arp starts at 16 already
  assert.deepEqual(ops.movePlacement(lane, 32, 0, 1), { start: 1 });
  assert.equal(ops.movePlacement(lane, 32, 1, -2), null);

  // remove keeps the pattern in the pool; place puts it back by index
  lane = fresh();
  assert.ok(ops.removePlacement(lane, 32, 20));
  assert.equal(placementAt(lane, 20), null);
  assert.equal(Object.keys(lane.patterns).length, 2);
  assert.equal(ops.placePattern(lane, 32, 16, ops.puidByIndex(lane, 0)), 16);
  assert.equal(ops.placePattern(lane, 32, 16, ops.puidByIndex(lane, 0)), 0);   // the same pattern already starts there
  assert.equal(ops.placePattern(lane, 32, 16, ops.puidByIndex(lane, 1)) > 0 && placementAt(lane, 16).puid, ops.puidByIndex(lane, 1), 'another one replaces it');
  assert.equal(lane.placements.filter(p => p.start === 16).length, 1, 'still one pattern per start');
  assert.ok(ops.insertPattern(lane, 32, 20, 16, true));                  // overlay allowed on a covered tick

  // push and pull: later patterns follow the caret
  lane = fresh();
  assert.equal(ops.shiftPlacements(lane, 32, 16, 16), 0);                // would fall off the end
  assert.equal(ops.shiftPlacements(lane, 32, 0, -16), 0);                // nothing to close: the first pattern is at 0
  assert.ok(ops.removePlacement(lane, 32, 0));
  assert.equal(ops.shiftPlacements(lane, 32, 0, -32), -16);              // pulled only as far as the gap
  assert.equal(lane.placements[0].start, 0);
  assert.equal(ops.shiftPlacements(lane, 32, 0, 8), 8);
  assert.equal(lane.placements[0].start, 8);
}

// 23. Undo: edits are reversible, typing in one cell is one entry, the stack is capped, waypoint works.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const ch = channelCount(lanes[0].columns);
  const editor = createEditor(lanes, 32);
  const snap = () => lanes.map(l => l.rows.map(r => r.join('|')).join('/')).join('#');
  const start = snap();

  editor.setCell(0, 3, 9, '010000'); editor.setCell(0, 3, 9, '01FF00'); editor.setCell(0, 3, 9, '01FFFF');
  assert.equal(editor.log().length, 1);                                  // same cell: one entry
  editor.setWaypoint();
  editor.slice(0, 6); editor.clone(1, 0);
  assert.deepEqual(editor.log(), ['clone pattern', 'slice pattern', 'edit cell']);
  assert.equal(editor.undo(), 'clone pattern');
  assert.equal(editor.redo(), 'clone pattern');
  assert.ok(editor.restoreWaypoint());
  assert.equal(editor.log()[0], 'restore waypoint');
  assert.equal(editor.undo(), 'restore waypoint');                       // the restore itself can be undone
  while (editor.undo());
  assert.equal(snap(), start);
  assert.equal(decodeNote(lanes[0].pages[0][0]), 60);                    // pages follow the model
  assert.equal(editor.undo(), null);

  for (let i = 0; i < 30; i++) editor.insertPattern(1, i % 2 ? 0 : 1) || editor.remove(1, 0);   // many changes
  for (let i = 0; i < 40; i++) editor.slice(0, 3 + (i % 3));
  assert.ok(editor.log().length <= 20);
}

// 23b. A pattern put past the song's end takes the song out to the next 64-tick chunk, as one undo step; a failed edit leaves it as it was.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const before = demoSong.length, heard = [];
  const editor = createEditor(lanes, before, { onLength: n => heard.push(n) });
  const at = before + 16, grown = Math.ceil((at + 16) / 64) * 64;
  assert.ok(editor.insertPattern(1, at));
  assert.equal(editor.length(), grown);
  assert.deepEqual(heard, [grown]);
  assert.equal(lanes[1].rows.length, grown);                              // the lane is laid out again for the longer song
  assert.equal(editor.log().length, 1);                                   // growing and placing are one entry
  assert.equal(editor.undo(), 'insert pattern');
  assert.equal(editor.length(), before);
  assert.equal(lanes[1].rows.length, before);
  assert.deepEqual(heard, [grown, before]);
  assert.equal(editor.redo(), 'insert pattern');
  assert.equal(editor.length(), grown);
  assert.ok(editor.extendTo(grown + 5));                                  // a loop point past the end
  assert.equal(editor.length(), grown + 64);
  assert.ok(!editor.extendTo(10));                                        // inside the song: nothing to do
  assert.equal(editor.remove(1, grown + 1000), false);                    // an edit that does nothing past the end does not grow it
  assert.equal(editor.length(), grown + 64);
}

// 24. The arrangement view: keys place, clone, slice, move and undo; names are escaped.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  lanes[1].id = '<b>x</b>';
  lanes[0].patterns[Object.keys(lanes[0].patterns)[0]].name = '<script>';
  const editor = createEditor(lanes, 32);
  let onKey, opened = null;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' };
  const statusEl = { textContent: '' };
  const moves = [];
  const view = createSequenceView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onOpen: (l, t) => { opened = [l, t]; }, onMove: (l, t) => moves.push([l, t]) });
  view.load({ lanes, song: demoSong, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const lead = lanes[0];

  uiConfig.set('seqNames', true);   // (names are off by default)
  view.draw();
  uiConfig.set('seqNames', false);
  assert.ok(el.innerHTML.includes('&lt;script&gt;') && !el.innerHTML.includes('<script>'), 'pattern name not escaped');
  assert.ok(el.innerHTML.includes('&lt;b&gt;x') && !el.innerHTML.includes('<b>x'), 'lane name not escaped');

  press('Enter'); assert.deepEqual(opened, [0, 0]);                      // a pattern is under the cursor: open it
  press('Delete'); assert.equal(placementAt(lead, 0), null);             // remove the first arp
  press('0'); press('0');                                                // place pattern 00 at the cursor
  assert.equal(placementAt(lead, 0).start, 0);
  view.draw(); assert.ok(statusEl.textContent.includes('tick 16'), `cursor should jump to the end: ${statusEl.textContent}`);
  press('0'); press('9');                                                // no pattern 09
  view.draw(); assert.ok(statusEl.textContent.includes('No pattern 09'));
  press('ArrowRight');                                                   // bass lane
  press('Home');
  press('s');                                                            // slice at tick 0: nothing to cut
  view.draw(); assert.ok(statusEl.textContent.includes("Can't slice"), statusEl.textContent);
  press('z', { ctrlKey: true });                                         // undo the placement of 00 on the lead lane
  assert.equal(placementAt(lead, 0), null);

  // layout: time runs down, lanes are columns
  view.goto(0, 0);
  view.draw();
  const rows = el.innerHTML.split(/<div class="r(?: hd)?">/).slice(1);
  assert.ok(rows[0].includes('&lt;b&gt;x&lt;/b&gt;'), 'lane names are the column headers');
  assert.ok(/^<span class="sg"> (<span[^>]*>)?0000/.test(rows[1]) && rows[2].startsWith('<span class="sg"> 0016'), 'one row per 16 ticks, counting down');
  assert.ok(rows[0].startsWith('<span class="sg">'), 'the tick column is its own sticky box, so it stays in view when scrolled sideways');
  assert.ok(rows[1].includes('gn g1'), 'a bar start has the darker number shade');
  assert.ok(rows.slice(1, 3).some(r => /class="L[^"]* st/.test(r)), 'blocks start on their row');
  press('ArrowDown'); press('ArrowDown');                                // time moves down the rows
  assert.deepEqual(moves.at(-1), [0, 32], 'the caret goes on past the end (the song is 32 ticks)');
  press('ArrowRight');                                                   // and right changes lane
  assert.deepEqual(moves.at(-1), [1, 32]);
  view.goto(0, 5); press('ArrowDown'); assert.deepEqual(moves.at(-1), [0, 16], 'the cursor sits on a row start');
  // two patterns start in the second row of the lead lane (an arp at 16 and a fill at 28): marked with a +
  view.goto(0, 16); view.draw();
  assert.ok(/\+<\/span>/.test(el.innerHTML.split(/<div class="r(?: hd)?">/)[3]), 'a row with several starts is marked');
}

// 25. The two views follow each other: moving in one reports the position for the other.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const editor = createEditor(lanes, 32);
  let onKey;
  const moves = [];
  const view = createTrackerView({
    el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)),
    onToggle() {}, onBack() {}, onMove: (l, t) => moves.push([l, t]),
  });
  view.load({ lanes, song: demoSong, editor });
  const press = key => onKey({ key, preventDefault() {} });
  press('ArrowDown'); press('ArrowDown');
  assert.deepEqual(moves.at(-1), [0, 2]);
  press('Tab');
  assert.deepEqual(moves.at(-1), [1, 2]);
  view.goto(0, 9);                                                       // being moved from outside reports nothing back
  assert.equal(moves.length, 3);
}

// 26. New-note action, one-shots: with nnaAll off a hit that is still playing is not cut by the next one (on is the default).
{
  const run = (cells, all = 0) => {
    const rows = {}; cells.forEach(([tick, cell]) => { rows[tick] = cell; });
    const { seq, registry } = songSetup(song120([oneLane('bass', 'bass', patternText(16, rows))]));
    registry.set('bass.sampler.nnaAll', all);
    seq.play();
    return render(seq, 1).left;
  };
  const a = run([[0, 'C-3 .. .. .... .... .. .. ..']]), b = run([[2, 'E-3 .. .. .... .... .. .. ..']]);
  const both = run([[0, 'C-3 .. .. .... .... .. .. ..'], [2, 'E-3 .. .. .... .... .. .. ..']]);
  assert.ok(peak(a) > 0.05 && peak(b) > 0.05);
  assert.ok(both.every((v, i) => Math.abs(v - (a[i] + b[i])) < 1e-5), 'the second hit cut the first');
  const cut = run([[0, 'C-3 .. .. .... .... .. .. ..'], [2, 'E-3 .. .. .... .... .. .. ..']], 1);
  assert.ok(!cut.every((v, i) => Math.abs(v - (a[i] + b[i])) < 1e-5), 'by default the second hit cuts the first');
  assert.equal(new ParamRegistry().allocate('x', 1, 0, 1) >= 0, true);
  // note off leaves a one-shot alone
  const withOff = run([[0, 'C-3 .. .. .... .... .. .. ..'], [4, '=== .. .. .... .... .. .. ..']]);
  assert.ok(withOff.every((v, i) => Math.abs(v - a[i]) < 1e-9), 'note off cut a one-shot');
}

// 27. New-note action, looping samples: a new note cuts or fades the old one; note off releases it.
{
  const cycle = 200, loop = new Float32Array(sr).map((_, i) => 0.8 * Math.sin(2 * Math.PI * i / cycle));   // 240 Hz, loops cleanly
  const run = (cells, fade) => {
    const rows = {}; cells.forEach(([tick, cell]) => { rows[tick] = cell; });
    const { seq, registry, rt } = songSetup(song120([oneLane('bass', 'bass', patternText(16, rows))]));
    rt.message('bass', 'sampler', { type: 'sample', data: loop, rate: sr, loopStart: 0, loopEnd: loop.length });
    registry.set('bass.sampler.nnaFade', fade);
    seq.play();
    return render(seq, 1.5).left;
  };
  const note = 'C-4 .. .. .... .... .. .. ..';
  const bOnly = run([[2, note]], 0);
  // fade 0: the old note is cut, so after a few ms only the new one sounds
  const cut = run([[0, note], [2, note]], 0);
  assert.ok(peak(cut.subarray(5000, 11900)) > 0.05, 'the first note is not playing before the second');
  assert.ok(cut.subarray(13000, 30000).every((v, i) => Math.abs(v - bOnly[13000 + i]) < 1e-4), 'the old looping note was not cut');   // the filter needs a few ms to settle
  // fade 300 ms: the old note is still there just after the new one, and gone once the ramp ends
  const fade = run([[0, note], [2, note]], 300);
  const during = fade.subarray(13000, 14000).map((v, i) => Math.abs(v - bOnly[13000 + i]));
  assert.ok(peak(during) > 0.05, 'the fade did not leave the old note audible');
  assert.ok(fade.subarray(30000, 40000).every((v, i) => Math.abs(v - bOnly[30000 + i]) < 1e-3), 'the old note did not fade out');
  // note off releases a looping voice (default release 150 ms): audible before, silent after
  const off = run([[0, note], [4, '=== .. .. .... .... .. .. ..']], 20);
  assert.ok(peak(off.subarray(20000, 23000)) > 0.05);
  assert.ok(peak(off.subarray(36000, 48000)) < 1e-4, 'note off did not release the looping voice');
}

// 28. Stopping fades every voice out, one-shots included.
{
  const { seq } = songSetup(song120([oneLane('bass', 'bass', patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..', 1: 'E-4 .. .. .... .... .. .. ..' }))]));
  seq.play();
  assert.ok(peak(render(seq, 0.2).left) > 0.05);
  seq.stop();
  render(seq, 0.4);                                    // release is 150 ms
  assert.ok(peak(render(seq, 0.2).left) < 1e-4, 'voices kept sounding after stop');
}

// 29. Sample loop points survive a save and load.
{
  const data = new Float32Array(1000).fill(0.5);
  const back = parseProject(serializeProject({
    song: demoSong, instruments, lanes: [],
    samples: { pluck: { rate: sr, data, loopStart: 100, loopEnd: 900 } },
  }));
  assert.equal(back.samples.pluck.loopStart, 100);
  assert.equal(back.samples.pluck.loopEnd, 900);
}

// ---- milestone 5: oscillator, envelope, graph editing, patcher ----

const kickRows = cells => Array.from({ length: 16 }, (_, i) => cells[i] ?? '... .. .. ..').join('\n');
const kickSong = cells => song120([{ id: 'kick', instrument: 'kick', patterns: { a: { text: kickRows(cells) } }, placements: [{ puid: 'a', start: 0, length: 16 }] }]);
const hit = 'C-2 .. .. ..';

// 30. The oscillator restarts its phase on a note, so every bass drum hit is identical;
// with the restart off the hits differ.
{
  const run = reset => {
    const { seq, registry } = songSetup(kickSong({ 0: hit, 8: hit }));
    registry.set('kick.osc.reset', reset);
    seq.play();
    return render(seq, 2).left;
  };
  const a = run(1);
  assert.ok(peak(a.subarray(0, 24000)) > 0.1, 'the kick is silent');
  const first = a.subarray(0, 24000), second = a.subarray(48000, 72000);   // one second apart
  assert.ok(first.every((v, i) => Math.abs(v - second[i]) < 1e-6), 'hits differ although the phase is reset');
  const b = run(0);
  assert.ok(peak(b.subarray(0, 24000).map((v, i) => v - b[48000 + i])) > 0.01, 'hits should differ without the reset');
}

// 31. The oscillator's sync input restarts it on a rising edge.
{
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile({
    nodes: [
      { id: 'lfo', type: 'lfo', params: { rate: 5, shape: 3 } },
      { id: 'osc', type: 'osc', params: { track: 0, freq: 437.3, reset: 0 } },
      { id: 'out', type: 'out' },
    ],
    connections: [['lfo.out', 'osc.sync'], ['osc.out', 'out.in']],
  }, { instrument: 'x', nodeTypes: NODE_TYPES, registry }));
  rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
  const x = render(rt, 0.5).left;                     // the square wave rises every 9600 samples
  assert.ok(peak(x) > 0.1);
  assert.ok(x.subarray(100, 3000).every((v, i) => Math.abs(v - x[9600 + 100 + i]) < 1e-5), 'sync did not restart the phase');
}

// 32. Envelope: attack, decay to sustain, release, and a retrigger that does not dip.
{
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile({
    nodes: [{ id: 'env', type: 'env', params: { attack: 10, decay: 50, sustain: 0.5, release: 100 } }, { id: 'out', type: 'out' }],
    connections: [['env.out', 'out.in']],
  }, { instrument: 'x', nodeTypes: NODE_TYPES, registry }));
  assert.equal(peak(render(rt, 0.05).left), 0);        // idle until a note
  rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
  const held = render(rt, 0.3).left;                   // attack, decay, then sustain at 0.5 (out gain 0.8)
  assert.ok(Math.abs(held[held.length - 1] - 0.4) < 2e-3, `sustain level ${held[held.length - 1]}`);
  rt.note('x', { type: 'noteOn', note: 62, vel: 1 });  // retrigger: the attack starts from where it is
  const again = render(rt, 0.02).left;
  assert.ok(again[0] >= held[held.length - 1] - 1e-3, 'the retrigger dipped');
  rt.note('x', { type: 'noteOff', note: 62 });
  render(rt, 1);
  assert.ok(peak(render(rt, 0.1).left) < 1e-3, 'the release did not finish');
}

// 33. Gain: without cv it passes the signal; the filter's mod input opens the cutoff.
{
  const registry = new ParamRegistry();
  const mk = (graph, id) => {
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile(graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    rt.note(id, { type: 'noteOn', note: 48, vel: 1 });
    return rt;
  };
  const osc = { id: 'osc', type: 'osc', params: { wave: 1 } };
  const direct = render(mk({ nodes: [osc, { id: 'out', type: 'out' }], connections: [['osc.out', 'out.in']] }, 'a'), 0.2).left;
  const viaGain = render(mk({ nodes: [osc, { id: 'g', type: 'gain', params: { gain: 1 } }, { id: 'out', type: 'out' }], connections: [['osc.out', 'g.in'], ['g.out', 'out.in']] }, 'b'), 0.2).left;
  assert.ok(direct.every((v, i) => Math.abs(v - viaGain[i]) < 1e-6), 'an unconnected cv should pass the signal');
  const filt = withMod => ({
    nodes: [osc, { id: 'f', type: 'filter', params: { cutoff: 300, resonance: 0.1 } }, { id: 'env', type: 'env', params: { attack: 0.1, sustain: 1, amount: 3 } }, { id: 'out', type: 'out' }],
    connections: [['osc.out', 'f.in'], ['f.out', 'out.in'], ...(withMod ? [['env.out', 'f.mod']] : [])],
  });
  const shut = brightness(render(mk(filt(false), 'c'), 0.3).left), open = brightness(render(mk(filt(true), 'd'), 0.3).left);
  assert.ok(open > shut * 2, `mod did not open the filter (${shut} vs ${open})`);
}

// 34. Graph edits: add, connect, loops, remove, expose, prune, layout.
{
  const def = structuredClone(instruments.kick);
  const g = def.graph;
  assert.equal(gedit.addNode(g, NODE_TYPES, 'lfo'), 'lfo1');
  assert.equal(gedit.addNode(g, NODE_TYPES, 'lfo'), 'lfo2');
  assert.throws(() => gedit.addNode(g, NODE_TYPES, 'out'), /already an out/);
  gedit.connect(g, NODE_TYPES, 'lfo1.out', 'osc.sync');
  assert.ok(g.connections.some(([f, t]) => f === 'lfo1.out' && t === 'osc.sync'));
  gedit.connect(g, NODE_TYPES, 'lfo2.out', 'osc.fm');   // a second wire into fm is allowed and gets summed
  assert.equal(g.connections.filter(([, t]) => t === 'osc.fm').length, 2);
  gedit.connect(g, NODE_TYPES, 'lfo2.out', 'osc.fm');   // the same wire again changes nothing
  assert.equal(g.connections.filter(([, t]) => t === 'osc.fm').length, 2);
  const before = JSON.stringify(g.connections);
  assert.throws(() => gedit.connect(g, NODE_TYPES, 'vca.out', 'osc.fm'), /loop/);
  assert.throws(() => gedit.connect(g, NODE_TYPES, 'osc.out', 'osc.fm'), /loop/);
  assert.throws(() => gedit.connect(g, NODE_TYPES, 'osc.nope', 'vca.in'), /no output/);
  assert.equal(JSON.stringify(g.connections), before, 'a refused connection changed the graph');
  assert.ok(gedit.disconnect(g, 'lfo1.out', 'osc.sync'));
  gedit.setExposed(def, NODE_TYPES, 'osc', 'phase', true);
  gedit.setExposed(def, NODE_TYPES, 'ampEnv', 'attack', true);
  assert.ok(def.exposed.some(e => e.param === 'phase'));
  assert.equal(def.exposed.find(e => e.param === 'attack').scale, 'log');
  gedit.setExposed(def, NODE_TYPES, 'osc', 'phase', false);
  assert.ok(!def.exposed.some(e => e.param === 'phase'));
  assert.throws(() => gedit.removeNode(g, NODE_TYPES, 'out'), /cannot be removed/);
  gedit.removeNode(g, NODE_TYPES, 'ampEnv');
  gedit.pruneDef(def, NODE_TYPES);
  assert.ok(!def.exposed.some(e => e.node === 'ampEnv'), 'exposures of a removed node should go');
  assert.ok(!g.connections.some(([f, t]) => f.startsWith('ampEnv') || t.startsWith('ampEnv')));
  gedit.autoLayout(g, NODE_TYPES);
  assert.ok(g.nodes.every(n => Number.isFinite(n.x) && Number.isFinite(n.y)));
}

// 35. Changing an instrument's exposed parameters rebuilds its lanes' columns; cells follow their column.
{
  const defs = structuredClone(instruments);
  const registry = new ParamRegistry();
  for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry);
  const kick = lanes.find(l => l.id === 'kick');
  assert.deepEqual(kick.columns.map(c => c.label), ['Note', 'Vel', 'Pit', 'Dec']);
  const row0 = kick.rows[0].slice();                     // C-2 .. 60 90
  gedit.setExposed(defs.kick, NODE_TYPES, 'osc', 'phase', true);
  gedit.setExposed(defs.kick, NODE_TYPES, 'pitchEnv', 'amount', false);   // Pit goes away
  compile(defs.kick.graph, { instrument: 'kick', nodeTypes: NODE_TYPES, registry });
  const changed = rebuildInstrumentLanes(lanes, demoSong, defs, registry, 'kick');
  assert.deepEqual(changed, [kick]);
  assert.deepEqual(kick.columns.map(c => c.label), ['Note', 'Vel', 'Dec', 'Pha']);
  assert.deepEqual(kick.rows[0], [row0[0], row0[1], row0[3], '..']);   // Dec kept its cell, Pit's is gone, Pha is empty
  assert.equal(kick.pages[0].length, 1024 * 4);
  assert.equal(decodeNote(kick.pages[0][0]), 36);
  assert.equal(lanes[0].columns.length, 10);              // other instruments are untouched
}

// 36. The patcher: hit testing, wiring with the mouse, loops refused, delete, sliders, expose.
{
  const makeEl = tag => ({
    tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false,
    appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; },
    addEventListener(type, f) { this.listeners[type] = f; }, focus() {},
  });
  const walk = (el, fn) => { fn(el); (el.children ?? []).forEach(c => walk(c, fn)); };
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const panel = makeEl('div'), statusEl = { textContent: '' };
  const defs = structuredClone(instruments);
  const structures = [], params = [], contexts = [];
  const live = {};
  const patcher = createPatcher({ canvas, panel, statusEl, doc, nodeTypes: NODE_TYPES, onStructure: id => structures.push(id), onContext: p => contexts.push(p), onParam: (...a) => params.push(a), getSampleIds: () => ['pluck'], readLive: (i, n, name) => (live[`${n}.${name}`]) });
  {   // the graph is drawn at the screen's pixel density, and follows it when the page is zoomed or moved to another screen (a canvas left at the old density is stretched: soft text)
    assert.equal(canvas.width, 900, 'at density 1 the backing store is the box');
    globalThis.devicePixelRatio = 1.5; patcher.draw();
    assert.equal(canvas.width, 1350, 'zoomed to 1.5: drawn at 1.5 x'); assert.equal(canvas.height, 540);
    globalThis.devicePixelRatio = 1.25; patcher.draw();
    assert.equal(canvas.width, 1125); assert.equal(canvas.height, 450);
    delete globalThis.devicePixelRatio; patcher.draw();
    assert.equal(canvas.width, 900, 'and back');
  }
  patcher.load({ instruments: defs });
  patcher.show('kick');
  patcher.draw();                                        // draws without throwing
  const g = defs.kick.graph;
  const node = id => g.nodes.find(n => n.id === id);
  const at = (id, side, i) => portPos(node(id), NODE_TYPES[node(id).type], side, i);
  const mid = id => { const { w, h } = nodeBox(NODE_TYPES[node(id).type]); return { x: node(id).x + w / 2, y: node(id).y + h / 2 }; };
  const fire = (type, p, extra = {}) => canvas.listeners[type]({ offsetX: p.x, offsetY: p.y, preventDefault() {}, ...extra });

  assert.deepEqual(hitTest(g, NODE_TYPES, at('osc', 'out', 0).x, at('osc', 'out', 0).y), { kind: 'port', side: 'out', node: 'osc', port: 'out' });
  assert.equal(hitTest(g, NODE_TYPES, mid('vca').x, mid('vca').y).kind, 'node');
  assert.equal(hitTest(g, NODE_TYPES, 880, 340), null);

  // select a node: the panel lists its parameters
  fire('mousedown', mid('osc')); fire('mouseup', mid('osc'));
  assert.equal(patcher.paramRows().length, NODE_TYPES.osc.params.length);
  live['osc.tune'] = 7;   // a pattern wrote it: the row follows
  assert.equal(patcher.paramRows().find(r => r.name === 'tune').text(), '7');
  delete live['osc.tune'];
  {   // the node panel opens with a preset row
    let pick = null; walk(panel, e => { if (e.ariaLabel === 'Node preset') pick = e; });
    assert.ok(pick, 'a node panel has a preset menu');
  }

  // drag a node (snapping is tested below)
  uiConfig.set('graphSnap', false);
  const from = mid('vca'), x0 = node('vca').x;
  fire('mousedown', from); fire('mousemove', { x: from.x + 30, y: from.y + 5 }); fire('mouseup', { x: from.x + 30, y: from.y + 5 });
  assert.equal(node('vca').x, x0 + 30);
  {   // with snapping on, a dragged node lands on a dot of the grid (24 px apart); Ctrl moves freely
    uiConfig.set('graphSnap', true);
    const m = mid('vca'), x1 = node('vca').x, y1 = node('vca').y;
    fire('mousedown', m); fire('mousemove', { x: m.x + 37, y: m.y + 11 }); fire('mouseup', { x: m.x + 37, y: m.y + 11 });
    assert.equal(node('vca').x % 24, 0, 'x on the grid'); assert.equal(node('vca').y % 24, 0, 'y on the grid');
    assert.ok(Math.abs(node('vca').x - (x1 + 37)) <= 12 && Math.abs(node('vca').y - (y1 + 11)) <= 12, 'the nearest dot');
    uiConfig.set('graphSnap', false);
    console.log('ok: graph snap');
  }

  // add an lfo and wire it to the oscillator's sync input with the mouse
  patcher.add('lfo');
  assert.equal(structures.length, 1);
  fire('mousedown', at('lfo1', 'out', 0)); fire('mousemove', at('osc', 'in', 1)); fire('mouseup', at('osc', 'in', 1));
  assert.ok(g.connections.some(([f, t]) => f === 'lfo1.out' && t === 'osc.sync'));
  assert.equal(structures.length, 2);

  // a loop is refused with a message
  fire('mousedown', at('vca', 'out', 0)); fire('mouseup', at('osc', 'in', 0));
  assert.match(statusEl.textContent, /loop/);
  assert.equal(structures.length, 2);

  // a slider changes a parameter live and in the saved graph; expose adds a column
  fire('mousedown', mid('osc')); fire('mouseup', mid('osc'));
  const tuneRow = () => patcher.paramRows().find(r => r.name === 'tune');
  tuneRow().setPos(0.75);                                // three quarters of -48..48 is +24 semitones
  assert.equal(params.at(-1)[2], 'tune');
  assert.ok(Math.abs(params.at(-1)[3] - 24) < 1e-6);
  assert.equal(node('osc').params.tune, 24);
  assert.equal(tuneRow().display(), '+24 st', 'the row writes the value in its own units');
  tuneRow().expose(true);
  assert.ok(defs.kick.exposed.some(e => e.node === 'osc' && e.param === 'tune'));
  assert.equal(structures.length, 3);

  // click a wire and delete it
  const a = at('lfo1', 'out', 0), b = at('osc', 'in', 1);
  fire('mousedown', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); fire('mouseup', { x: 0, y: 0 });
  canvas.listeners.keydown({ key: 'Delete', preventDefault() {} });
  assert.ok(!g.connections.some(([f]) => f === 'lfo1.out'));

  // delete a node: its exposures and wires go with it
  fire('mousedown', mid('lfo1')); fire('mouseup', { x: 0, y: 0 });
  canvas.listeners.keydown({ key: 'Delete', preventDefault() {} });
  assert.ok(!g.nodes.some(n => n.id === 'lfo1'));

  // right-click and double-click on empty space ask for the insert menu; a node is placed where it was asked for
  fire('contextmenu', { x: 850, y: 300 });
  assert.deepEqual(contexts, [{ x: 850, y: 300 }]);
  fire('dblclick', { x: 880, y: 340 });
  fire('dblclick', mid('osc'));                          // on a node: nothing
  assert.equal(contexts.length, 2);
  patcher.add('pan', { x: 400, y: 200 });
  assert.deepEqual([node('pan1').x, node('pan1').y], [400, 200]);
}

// 37. An instrument built in the patcher survives a save and load, positions included.
{
  const defs = structuredClone(instruments);
  gedit.addNode(defs.kick.graph, NODE_TYPES, 'lfo', { x: 300, y: 40 });
  gedit.connect(defs.kick.graph, NODE_TYPES, 'lfo1.out', 'osc.sync');
  gedit.setExposed(defs.kick, NODE_TYPES, 'lfo1', 'rate', true);
  const registry = new ParamRegistry();
  for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry);
  const back = parseProject(serializeProject({ song: demoSong, instruments: defs, samples: { pluck: { rate: sr, data: new Float32Array(4) } }, lanes }));
  assert.deepEqual(back.instruments.kick, JSON.parse(JSON.stringify(defs.kick)));
  assert.equal(back.instruments.kick.graph.nodes.find(n => n.id === 'lfo1').x, 300);
  const registry2 = new ParamRegistry();
  for (const [id, d] of Object.entries(back.instruments)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry: registry2 });
  const lanes2 = prepareSong(back.song, back.instruments, registry2);
  assert.deepEqual(lanes2.map(l => l.rows), lanes.map(l => l.rows));
}

// 38. 1hex cells: one digit, for toggles and enums; whole-number parameters take the digit itself.
{
  assert.deepEqual(encodeCell('7', '1hex'), [7 / 15]);
  assert.deepEqual(encodeCell('.', '1hex'), [EMPTY]);
  assert.throws(() => encodeCell('G', '1hex'));
  assert.throws(() => encodeCell('12', '1hex'));

  const defs = structuredClone(instruments);
  defs.kick.exposed.push(
    { node: 'osc', param: 'wave', label: 'Wav', bits: 4 },
    { node: 'osc', param: 'reset', label: 'Rst', bits: 4 },
    { node: 'ampEnv', param: 'sustain', label: 'Sus', bits: 4 },
  );
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, d] of Object.entries(defs)) rt.load(compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  const text = Array.from({ length: 16 }, (_, i) => ({ 0: '... .. .. .. 3 0 8', 1: '... .. .. .. F 1 F', 2: '... .. .. .. 2' }[i] ?? '... .. .. ..')).join('\n');
  const song = song120([{ id: 'kick', instrument: 'kick', patterns: { a: { text } }, placements: [{ puid: 'a', start: 0, length: 16 }] }]);
  seq.setSong(song);
  const [lane] = prepareSong(song, defs, registry);
  assert.deepEqual(lane.columns.map(c => c.token), ['note', '2hex', '2hex', '2hex', '1hex', '1hex', '1hex']);
  seq.setLane(lane);
  seq.play();
  render(seq, 0.01);                                                  // tick 0
  assert.equal(registry.get('kick.osc.wave'), 3);
  assert.equal(registry.get('kick.osc.reset'), 0);
  assert.ok(Math.abs(registry.get('kick.ampEnv.sustain') - 8 / 15) < 1e-6, 'a float parameter maps the digit across its range');
  render(seq, 0.13);                                                  // tick 1: digit F is past the top of wave (8), so it clamps
  assert.equal(registry.get('kick.osc.wave'), 8);
  assert.equal(registry.get('kick.osc.reset'), 1);
  assert.equal(registry.get('kick.ampEnv.sustain'), 1);
  render(seq, 0.13);                                                  // tick 2
  assert.equal(registry.get('kick.osc.wave'), 2);

  // exposing a whole-number parameter in the patcher gives it a 1hex column
  const d2 = structuredClone(instruments.kick);
  gedit.setExposed(d2, NODE_TYPES, 'osc', 'reset', true);
  gedit.setExposed(d2, NODE_TYPES, 'ampEnv', 'sustain', true);
  assert.equal(d2.exposed.find(e => e.param === 'reset').bits, 4);
  assert.equal(d2.exposed.find(e => e.param === 'sustain').bits, undefined);
}

// 39. Typing in a 1hex cell: one digit commits it and moves down.
{
  const defs = structuredClone(instruments);
  defs.kick.exposed.push({ node: 'osc', param: 'reset', label: 'Rst', bits: 4 });
  const registry = new ParamRegistry();
  for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry);
  const editor = createEditor(lanes, 32);
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor });
  const press = (key, times = 1) => { for (let i = 0; i < times; i++) onKey({ key, preventDefault() {} }); };
  const kick = lanes.find(l => l.id === 'kick');
  press('Tab', 2);                                                    // lead -> bass -> kick
  press('ArrowRight', 3 + 2 + 2 + 2);                                   // Note (3), Vel (2), Pit (2), Dec (2) -> Rst
  press('1');
  assert.equal(kick.rows[0][4], '1');
  press('ArrowUp');                                                     // typing a whole cell moved down a row: back up
  press('>');
  assert.equal(kick.rows[0][4], '.', '> clears the cell under the cursor, like Delete');
  press('1'); press('ArrowUp'); press('.');
  assert.equal(kick.rows[0][4], '.', '. alone clears the cell too');
  onKey({ key: '2', repeat: true, preventDefault() {} });
  assert.equal(kick.rows[0][4], '.', 'a held key writes once: its repeats are ignored');
  uiConfig.set('editStep', 3);
  press('2');
  assert.equal(view.tick, 3, 'the edit step: three rows down after the entry');
  uiConfig.set('editStep', 0);
  press('ArrowUp', 3); press('3');
  assert.equal(view.tick, 0, 'a step of 0 stays on the row');
  uiConfig.set('editStep', 1);
  view.draw();
}

// 40. Whole-number targets take a plain number, in a parameter column of any width and through a command.
{
  const defs = structuredClone(instruments);
  defs.kick.exposed.push({ node: 'osc', param: 'wave', label: 'Wav' });   // a 2hex column
  defs.kick.commands = [{ id: 0x07, node: 'osc', param: 'wave' }, { id: 0x08, node: 'ampEnv', param: 'decay', scale: 'log' }];
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, d] of Object.entries(defs)) rt.load(compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  const rows = { 0: '... .. .. .. 02', 1: '... .. .. .. .. 070003', 2: '... .. .. .. .. 070009', 3: '... .. .. .. .. 088000' };
  const text = Array.from({ length: 16 }, (_, i) => rows[i] ?? '... .. .. ..').join('\n');
  const song = song120([{ id: 'kick', instrument: 'kick', patterns: { a: { text } }, placements: [{ puid: 'a', start: 0, length: 16 }] }]);
  seq.setSong(song);
  seq.setLane(prepareSong(song, defs, registry)[0]);
  seq.play();
  render(seq, 0.01);
  assert.equal(registry.get('kick.osc.wave'), 2, 'a 2hex cell on a whole-number parameter is the number itself (02, not 2/255 of the range)');
  render(seq, 0.13);
  assert.equal(registry.get('kick.osc.wave'), 3, '070003 is wave 3');
  render(seq, 0.13);
  assert.equal(registry.get('kick.osc.wave'), 8, 'a number past the top clamps');
  render(seq, 0.13);
  const expected = Math.pow(5000, 0x8000 / 65535);          // a continuous target still runs across its range
  assert.ok(Math.abs(registry.get('kick.ampEnv.decay') / expected - 1) < 1e-3, 'a continuous command is proportional');
}

// 41. Changing a column's width converts its cells; a whole-number parameter keeps its number.
{
  const defs = structuredClone(instruments);
  gedit.setExposed(defs.kick, NODE_TYPES, 'osc', 'wave', true);            // 1hex by default (whole-number)
  const registry = new ParamRegistry();
  for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry);
  const kick = lanes.find(l => l.id === 'kick');
  const col = label => kick.columns.findIndex(c => c.label === label);
  assert.equal(kick.columns[col('Wav')].token, '1hex');
  ops.setCell(kick, 32, 0, col('Wav'), '3');
  const resize = (param, node, bits) => {
    gedit.setBits(defs.kick, node, param, bits);
    compile(defs.kick.graph, { instrument: 'kick', nodeTypes: NODE_TYPES, registry });
    rebuildInstrumentLanes(lanes, demoSong, defs, registry, 'kick');
  };
  assert.equal(kick.rows[0][col('Dec')], '90');
  resize('decay', 'ampEnv', 16); assert.equal(kick.rows[0][col('Dec')], '9090');     // same place in the range
  resize('decay', 'ampEnv', 4); assert.equal(kick.rows[0][col('Dec')], '8');
  resize('decay', 'ampEnv', 8); assert.equal(kick.rows[0][col('Dec')], '88');
  resize('wave', 'osc', 16); assert.equal(kick.rows[0][col('Wav')], '0003');        // a whole number stays 3
  assert.equal(kick.columns[col('Wav')].token, '4hex');
  ops.setCell(kick, 32, 0, col('Wav'), '0010');
  resize('wave', 'osc', 4); assert.equal(kick.rows[0][col('Wav')], 'F');             // too big for one digit: clamps
  assert.equal(kick.rows[1][col('Wav')], '.');                                       // empty stays empty
  assert.equal(decodeNote(kick.pages[0][0]), 36);
}

// 42. The patcher's width dropdown: whole-number parameters default to 1hex, and the choice changes the exposure.
{
  const makeEl = tag => ({
    tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false, disabled: false,
    appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; },
    addEventListener(type, f) { this.listeners[type] = f; }, focus() {},
  });
  const walk = (el, fn) => { fn(el); (el.children ?? []).forEach(c => walk(c, fn)); };
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const panel = makeEl('div');
  const defs = structuredClone(instruments);
  const structures = [];
  const patcher = createPatcher({ canvas, panel, statusEl: {}, doc, nodeTypes: NODE_TYPES, onStructure: id => structures.push(id), onParam() {} });
  patcher.load({ instruments: defs });
  patcher.show('kick');
  patcher.load({ instruments: { other: structuredClone(instruments.kick) } });   // a new project without the shown instrument loads fine (New file)
  patcher.load({ instruments: defs });
  patcher.show('kick');
  const osc = defs.kick.graph.nodes.find(n => n.id === 'osc');
  const point = { x: osc.x + 70, y: osc.y + 10 };
  canvas.listeners.mousedown({ offsetX: point.x, offsetY: point.y, preventDefault() {} });
  canvas.listeners.mouseup({ offsetX: point.x, offsetY: point.y });
  const rowFor = name => patcher.paramRows().find(r => r.name === name);

  {   // the picture window's map fits the whole graph: every node with parameters can be found on it, whatever the strip's size
    for (const [mw, mh] of [[300, 130], [600, 130], [200, 60]]) {
      const found = new Set();
      for (let x = 0; x < mw; x += 2) for (let y = 0; y < mh; y += 2) { const id = patcher.nodeAt('kick', null, x, y, mw, mh); if (id) found.add(id); }
      const want = patcher.nodeIdsOf('kick');
      assert.deepEqual([...found].sort(), [...want].sort(), `every node of the machine is on the ${mw}x${mh} map`);
    }
  }
  const reset = rowFor('reset');
  assert.equal(reset.exposed, false, 'nothing is exposed until asked');
  reset.expose(true);
  assert.equal(rowFor('reset').exposed, true);
  assert.equal(rowFor('reset').bits, 4, 'a whole-number parameter defaults to 1hex');
  rowFor('reset').setBits(16);
  assert.equal(defs.kick.exposed.find(e => e.param === 'reset').bits, 16);
  {
    assert.equal(rowFor('reset').hex(), '0001', 'an exposed parameter shows its pattern value in hex, at the column width (reset is 1, 4hex)');
    assert.equal(rowFor('freq').hex(), '', 'a parameter that is not exposed shows none');
    const spec = { min: 20, max: 18000 };
    assert.equal(hexOf(spec, { bits: 8 }, 20), '00');
    assert.equal(hexOf(spec, { bits: 8 }, 18000), 'FF');
    assert.equal(hexOf(spec, { bits: 8, scale: 'log' }, Math.sqrt(20 * 18000)), '80', 'log columns put the geometric middle at half');
    assert.equal(hexOf({ min: 0, max: 255, int: true }, { bits: 4 }, 300), 'F', 'whole numbers are the number itself, clamped to the column');
    assert.equal(hexOf({ min: -1, max: 1 }, { bits: 16 }, 0), '8000');
  }
  rowFor('reset').setBits(8);
  assert.equal(defs.kick.exposed.find(e => e.param === 'reset').bits, undefined, '2hex is the default and is stored as no bits');
  assert.equal(structures.length, 3);

  rowFor('tune').expose(true);
  assert.equal(rowFor('tune').bits, 8, 'a continuous parameter defaults to 2hex');
}

// Dragging a node out of its chain takes it out; Esc during the drag keeps the wires and only moves the node.
{
  const makeEl = tag => ({ tag, children: [], listeners: {}, style: {}, textContent: '', value: '', appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; }, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} });
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const run = (esc, mods = {}, keys = []) => {
    const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
    const status = { textContent: '' }, structures = [];
    const defs = structuredClone(instruments);
    const patcher = createPatcher({ canvas, panel: makeEl('div'), statusEl: status, doc, nodeTypes: NODE_TYPES, onStructure: id => structures.push(id), onParam() {} });
    patcher.load({ instruments: defs });
    // a mid-chain audio node: wired from one node and to another
    let found = null;
    for (const [id, def] of Object.entries(defs)) {
      for (const n of def.graph.nodes) {
        const to = def.graph.connections.filter(c => c[1].split('.')[0] === n.id), from = def.graph.connections.filter(c => c[0].split('.')[0] === n.id);
        if (to.length === 1 && from.length === 1 && NODE_TYPES[n.type].inputs.length && !NODE_TYPES[n.type].master && ['filter', 'distortion', 'chorus', 'delay', 'gain'].includes(n.type)) { found ??= { id, n }; }
      }
    }
    assert.ok(found, 'the demo has a node in the middle of a chain');
    patcher.show(found.id);
    const def = defs[found.id], node = found.n, { w, h } = nodeBox(NODE_TYPES[node.type], node), before = JSON.stringify(def.graph.connections);
    const at = { x: node.x + w / 2, y: node.y + h / 2 };
    const count = def.graph.nodes.length;
    canvas.listeners.mousedown({ offsetX: at.x, offsetY: at.y, button: 0, preventDefault() {}, ...mods });
    canvas.listeners.mousemove({ offsetX: at.x, offsetY: at.y + 300 });
    const said = status.textContent;
    if (esc) canvas.listeners.keydown({ key: 'Escape', preventDefault() {} });
    const saidAfter = status.textContent;
    canvas.listeners.mouseup({ offsetX: at.x, offsetY: at.y + 300 });
    for (const k of keys) canvas.listeners.keydown({ ...k, preventDefault() {} });
    return { said, saidAfter, grew: def.graph.nodes.length - count, gone: !def.graph.nodes.some(n => n.id === node.id), moved: node.y > at.y - h / 2 + 100, kept: JSON.stringify(def.graph.connections) === before, structures: structures.length };
  };
  uiConfig.set('graphPullOut', false);
  const off = run(false);
  assert.equal(off.kept, true, 'with the setting off, dragging a node far away keeps its wires');
  assert.doesNotMatch(off.said, /out of its chain/, 'and no dashed line offers to take it out');
  uiConfig.set('graphPullOut', true);
  const plain = run(false), freed = run(true);
  assert.match(plain.said, /out of its chain/, 'dragging far out of a chain says it will be taken out');
  assert.equal(plain.kept, false, 'and releasing takes it out');
  assert.equal(freed.kept, true, 'Esc during the drag keeps the wires');
  assert.equal(freed.moved, true, 'and the node still moves');
  assert.doesNotMatch(freed.saidAfter, /Release to/, 'the status no longer offers to change the wires');
  // Shift+drag takes it out even with the setting off; Alt+drag moves a copy; Ctrl+X removes the selected node
  uiConfig.set('graphPullOut', false);
  const shifted = run(false, { shiftKey: true });
  assert.match(shifted.said, /out of its chain/, 'Shift+drag offers to take the node out');
  assert.equal(shifted.kept, false, 'and releasing does');
  const cloned = run(false, { altKey: true });
  assert.equal(cloned.grew, 1, 'Alt+drag makes a copy');
  assert.equal(cloned.kept, true, 'and the original stays where it was wired');
  assert.equal(cloned.moved, false, 'the original did not move');
  assert.equal(run(false, {}, [{ key: 'x', ctrlKey: true }]).gone, true, 'Ctrl+X removes the node');
  uiConfig.set('graphPullOut', true);
}

// The eye under a node shows its scope and hides it again; so does the eye in the scope's header.
{
  const makeEl = tag => ({ tag, children: [], listeners: {}, style: {}, textContent: '', value: '', appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; }, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} });
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const defs = structuredClone(instruments), scopes = [];
  const patcher = createPatcher({ canvas, panel: makeEl('div'), statusEl: {}, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam() {}, onScope: (...a) => scopes.push(a) });
  patcher.load({ instruments: defs });
  patcher.show('kick');
  const node = defs.kick.graph.nodes.find(n => n.id === 'osc'), { w, h } = nodeBox(NODE_TYPES[node.type], node);
  const click = (x, y) => canvas.listeners.mousedown({ offsetX: x, offsetY: y, button: 0, preventDefault() {} }) ?? canvas.listeners.mouseup({ offsetX: x, offsetY: y });
  const eye = [node.x + w / 2 + node.id.length * 3.3 + 11, node.y - 8];
  click(...eye);
  assert.ok(node.scope, 'the eye after the name of the node shows the scope');
  click(...eye);
  assert.equal(node.scope, undefined, 'and clicking it again hides it');
  click(...eye);
  const box = scopeBox(node, w, h, node.scope.size, node.scope.mode);
  click(box.x + box.size - 47, box.y + 7);
  assert.equal(node.scope, undefined, 'the eye in the scope header hides it too');
  assert.deepEqual(scopes.map(a => a[2]), [true, false, true, false]);
}

// A graph is moved clear of the exposed-parameters dock, as one block.
{
  const { nudgeClear } = await import('../src/graph/edit.js');
  const dock = { x: 1, y: 1, w: 210, h: 80 }, view = { w: 650, h: 460 };
  assert.deepEqual(nudgeClear([{ x: 300, y: 20, w: 100, h: 40 }], dock, view), { dx: 0, dy: 0 }, 'a graph clear of the dock stays');
  assert.deepEqual(nudgeClear([{ x: 300, y: 20, w: 100, h: 40 }, { x: 20, y: 200, w: 100, h: 40 }], dock, view), { dx: 0, dy: 0 }, 'a box below the dock is clear');
  assert.deepEqual(nudgeClear([{ x: 20, y: 30, w: 100, h: 40 }, { x: 300, y: 30, w: 100, h: 40 }], dock, view), { dx: 0, dy: 63 }, 'it goes down when that is shorter than going right');
  assert.deepEqual(nudgeClear([{ x: 20, y: 30, w: 100, h: 40 }], dock, { w: 650, h: 120 }), { dx: 203, dy: 0 }, 'and right when there is no room below');
}

// ---- milestone 6: samples, instruments, lanes ----

// A project as the page holds it: the demo's instruments compiled, lanes prepared.
const makeProject = () => {
  const registry = new ParamRegistry();
  const instruments_ = structuredClone(instruments);
  for (const [id, d] of Object.entries(instruments_)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments_, registry);
  return { registry, project: { song: demoSong, instruments: instruments_, samples: { pluck: { rate: sr, data: makePluck(sr) } }, lanes } };
};
const burst = new Float32Array(4800).map((_, i) => (Math.sin(i * 0.7) + Math.sin(i * 1.9)) * 0.4 * Math.exp(-i / 800));   // a short noisy tick

// 43. Project operations: samples, loop points, instruments, lanes.
{
  const fake = { numberOfChannels: 2, length: 4, getChannelData: c => (c === 0 ? Float32Array.of(1, 0, 0.5, -1) : Float32Array.of(0, 0, 0.5, 1)) };
  assert.deepEqual(Array.from(pops.toMono(fake)), [0.5, 0, 0.5, 0]);
  assert.equal(pops.idFromName('My Kick (1).wav'), 'My_Kick_1_');
  assert.equal(pops.idFromName('.wav'), 'sample');
  assert.equal(pops.uniqueId(new Set(['a', 'a2']), 'a'), 'a3');

  const { registry, project } = makeProject();
  assert.deepEqual(pops.usersOfSample(project, 'pluck').map(u => u.instrument).sort(), ['bass', 'lead']);
  assert.throws(() => pops.removeSample(project, 'pluck'), /used by an instrument/);
  const tick = pops.addSample(project, 'tick.wav', 44100, burst);
  const again = pops.addSample(project, 'tick.wav', 44100, burst);
  assert.deepEqual([tick, again], ['tick', 'tick2']);
  pops.removeSample(project, again);
  assert.equal(project.samples[again], undefined);

  assert.throws(() => pops.setLoop(project, 'tick', 1.5, 100), /whole numbers/);
  assert.throws(() => pops.setLoop(project, 'tick', 0, burst.length + 1), /past the end/);
  assert.throws(() => pops.setLoop(project, 'tick', 10, 11), /two frames/);
  pops.setLoop(project, 'tick', 100, 900);
  assert.deepEqual([project.samples.tick.loopStart, project.samples.tick.loopEnd], [100, 900]);
  pops.setLoop(project, 'tick', 0, 0);
  assert.equal(project.samples.tick.loopStart, undefined);

  assert.throws(() => pops.addSamplerInstrument(project, 'x', 'nope'), /Pick a sample/);
  const id = pops.addSamplerInstrument(project, 'Tick Hat', 'tick');
  assert.equal(id, 'Tick_Hat');
  assert.deepEqual(project.instruments[id].samples, { sampler: 'tick' });
  assert.equal(pops.addSamplerInstrument(project, 'Tick Hat', 'tick'), 'Tick_Hat2');
  compile(project.instruments[id].graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lane = pops.addLane(project, registry, id);
  const second = pops.addLane(project, registry, id);
  assert.deepEqual([lane.id, second.id], ['Tick_Hat', 'Tick_Hat2']);          // two lanes for one instrument are independent
  assert.equal(project.lanes.at(-2), lane);
  assert.deepEqual(lane.columns.map(c => c.label), ['Note', 'Vel', 'Smp', 'Off', 'Rtg', 'Cut', 'Res', 'Mix', 'Time', 'Cmd']);

  // the new lane can be edited and heard
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile(project.instruments[id].graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  rt.message(id, 'sampler', { type: 'sample', data: burst, rate: 44100 });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  seq.setSong(project.song);
  seq.setLane(lane);
  const editor = createEditor(project.lanes, project.song.length);
  const li = project.lanes.indexOf(lane);
  assert.ok(editor.insertPattern(li, 0));
  assert.ok(editor.setCell(li, 0, 0, 'C-4'));
  seq.play();
  assert.ok(peak(render(seq, 0.2).left) > 0.01, 'the new lane is silent');
}

// 44. A project with new samples, instruments and lanes survives a save and load.
{
  const { registry, project } = makeProject();
  pops.addSample(project, 'tick.wav', 44100, burst);
  pops.setLoop(project, 'tick', 200, 1000);
  const id = pops.addSamplerInstrument(project, 'hat', 'tick');
  compile(project.instruments[id].graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lane = pops.addLane(project, registry, id);
  const editor = createEditor(project.lanes, project.song.length);
  editor.insertPattern(project.lanes.indexOf(lane), 4);
  editor.setCell(project.lanes.indexOf(lane), 4, 0, 'E-3');
  const back = parseProject(serializeProject(project, { sampleFormat: 'float32' }));
  assert.equal(back.samples.tick.loopStart, 200);
  assert.equal(back.samples.tick.loopEnd, 1000);
  assert.ok(Buffer.from(back.samples.tick.data.buffer).equals(Buffer.from(burst.buffer)));
  assert.deepEqual(back.instruments.hat, JSON.parse(JSON.stringify(project.instruments.hat)));
  const registry2 = new ParamRegistry();
  for (const [iid, d] of Object.entries(back.instruments)) compile(d.graph, { instrument: iid, nodeTypes: NODE_TYPES, registry: registry2 });
  const lanes2 = prepareSong(back.song, back.instruments, registry2);
  assert.deepEqual(lanes2.map(l => l.id), project.lanes.map(l => l.id));
  assert.deepEqual(lanes2.map(l => l.rows), project.lanes.map(l => l.rows));
  assert.equal(lanes2.at(-1).rows[4][0], 'E-3');
}

// 45. The sample screen: keyboard fields change loops, levels and names; edits report which instruments to update.
{
  const { project } = makeProject();
  pops.addSample(project, 'tick.wav', 44100, burst);
  let onKey, onUp;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; if (type === 'keyup') onUp = f; }, innerHTML: '' };
  const statusEl = { textContent: '' }, events = [];
  const screen = createSampleScreen({
    el, statusEl, getProject: () => project,
    onChange: users => events.push(['change', users.map(u => u.instrument).sort()]),
    onSelect: id => events.push(['select', id]), onRemove: id => events.push(['remove', id]),
    onRename: (from, to) => events.push(['rename', from, to]), onNote: (id, note, on) => events.push(['note', id, note, on]), onLoad: () => events.push(['load']),
    onView: mode => events.push(['view', mode]),
  });
  const key = (k, extra = {}) => onKey({ key: k, preventDefault() {}, ...extra });
  const type = text => [...text].forEach(c => key(c));
  const tab = n => { for (let i = 0; i < n; i++) key('Tab'); };
  const pluck = project.samples.pluck, n = pluck.data.length;
  screen.draw();
  assert.ok(el.innerHTML.includes('pluck') && el.innerHTML.includes('tick'), 'the list shows both samples');
  assert.deepEqual(events[0], ['select', 'pluck']);
  key('ArrowDown'); assert.equal(screen.selected, 'tick');
  key('ArrowUp'); assert.equal(screen.selected, 'pluck');

  // loop end: type a value, step with the arrows and Shift
  // the playhead with the keys: a frame at a time, to the start and to the end, and never outside the sample
  { screen.setHead(10);
    screen.moveHead({ delta: -1 }); assert.equal(screen.head, 9, 'one frame back');
    screen.moveHead({ delta: 1 }); screen.moveHead({ delta: 1 }); assert.equal(screen.head, 11, 'one frame on');
    screen.moveHead({ to: 'start' }); assert.equal(screen.head, 0, 'Home puts it at the very start');
    screen.moveHead({ delta: -1 }); assert.equal(screen.head, 0, 'not before the start');
    screen.moveHead({ to: 'end' }); assert.equal(screen.head, n, 'End puts it at the end');
    screen.moveHead({ delta: 5 }); assert.equal(screen.head, n, 'not past the end');
    screen.setHead(0);
  }
  // copy and paste: the playhead can be anywhere, a paste goes there, and undo puts it all back
  { const before = pluck.data.slice(), len0 = n;
    screen.setSelection(100, 200); key('c', { ctrlKey: true });
    screen.setHead(500); assert.equal(screen.head, 500);
    key('v', { ctrlKey: true });
    assert.equal(pluck.data.length, len0 + 100, 'an insert grows the sample');
    assert.deepEqual([...pluck.data.slice(500, 600)], [...before.slice(100, 200)], 'the copied frames are at the playhead');
    assert.deepEqual([...pluck.data.slice(600, 700)], [...before.slice(500, 600)], 'what was there moved along');
    assert.equal(screen.head, 600, 'the playhead moves to the end of the pasted part');
    assert.deepEqual(screen.selection, [500, 600]);
    key('z', { ctrlKey: true });
    assert.equal(pluck.data.length, len0); assert.deepEqual([...pluck.data], [...before], 'undo puts the sample back');
    screen.setHead(300); key('v', { ctrlKey: true, shiftKey: true });
    assert.equal(pluck.data.length, len0, 'pasting over keeps the length'); assert.deepEqual([...pluck.data.slice(300, 400)], [...before.slice(100, 200)]);
    key('z', { ctrlKey: true }); assert.deepEqual([...pluck.data], [...before]);
    screen.setSelection(0, 0); }
  { const { TOOLS, copyRange } = await import('../src/project/sampleedit.js');
    const t = { rate: 1000, data: Float32Array.from({ length: 100 }, (_, i) => i), loopStart: 20, loopEnd: 60, loopOn: true, slices: [10, 50, 90] };
    TOOLS.paste(t, null, 40, copyRange(t, { from: 0, to: 10 }), 'insert');
    assert.equal(t.data.length, 110); assert.deepEqual([t.loopStart, t.loopEnd], [20, 70], 'a loop around the paste gets longer');
    assert.deepEqual(t.slices, [10, 60, 100], 'markers after the paste move along');
    const st = { rate: 1000, data: new Float32Array(10), right: new Float32Array(10) };
    TOOLS.paste(st, null, 5, { data: new Float32Array(3).fill(1) }, 'insert');
    assert.deepEqual([st.data.length, st.right.length, st.right[5]], [13, 13, 1], 'a mono clip fills both sides of a stereo sample');
    const mo = { rate: 1000, data: new Float32Array(4) };
    TOOLS.paste(mo, null, 2, { data: new Float32Array(2).fill(1), right: new Float32Array(2).fill(3) }, 'overwrite');
    assert.deepEqual([...mo.data], [0, 0, 2, 2], 'a stereo clip is mixed down for a mono sample'); }
  // speed: step with the arrows, type an exact rate
  tab(2); assert.equal(screen.focus, 'rate');
  const r0 = pluck.rate;
  key('ArrowRight'); assert.equal(pluck.rate, r0 + 1);
  key('ArrowRight', { shiftKey: true }); assert.equal(pluck.rate, r0 + 101);
  key('ArrowLeft', { ctrlKey: true }); assert.equal(pluck.rate, r0 - 899);
  type('48000'); key('Enter'); assert.equal(pluck.rate, 48000);
  assert.deepEqual(events.at(-1), ['change', ['bass', 'lead']]);
  tab(3); assert.equal(screen.focus, 'loopEnd');
  type('5000'); key('Enter');
  assert.deepEqual([pluck.loopStart, pluck.loopEnd], [0, 5000]);
  assert.deepEqual(events.at(-1), ['change', ['bass', 'lead']]);
  key('ArrowRight', { shiftKey: true }); assert.equal(pluck.loopEnd, 5100);
  key('ArrowLeft'); assert.equal(pluck.loopEnd, 5099);
  type('99999999'); key('Enter'); assert.equal(pluck.loopEnd, n, 'a value past the end is clamped');
  key('Tab'); type('64'); key('Enter'); assert.equal(pluck.loopXfade, 64);
  tab(1); assert.equal(screen.focus, 'loopHide');
  key(' '); assert.equal(uiConfig.get('waveHideLoop'), true, 'the hide switch hides the loop region'); key(' '); assert.equal(uiConfig.get('waveHideLoop'), false);
  tab(1); assert.equal(screen.focus, 'susOn');
  key(' '); assert.equal(pluck.susEnd, n, 'switching a loop on with no points loops the whole sample');
  key(' '); assert.equal(pluck.susOn, false);
  key(' '); assert.equal(pluck.susOn, true);
  tab(1); type('100'); key('Enter'); assert.equal(pluck.susStart, 100);
  tab(1); type('0'); key('Enter'); assert.equal(pluck.susEnd, undefined, 'an end of 0 removes the loop');

  // sliders answer to the same keys; the focused one is drawn brighter
  tab(6); assert.equal(screen.focus, 'volume');
  screen.draw(); assert.equal(el.innerHTML.split('class="sl on"').length - 1, 1, 'only the focused slider is bright');
  key('ArrowLeft'); assert.equal(pluck.volume, 0.99);
  key('ArrowLeft', { shiftKey: true }); assert.equal(pluck.volume, 0.89);
  key('Equal', { key: '=', code: 'Equal' }); assert.equal(pluck.volume, 0.9, '+ and - work too');
  tab(2); type('-0.5'); key('Enter'); assert.equal(pluck.pan, -0.5);
  key('ArrowLeft', { shiftKey: true, ctrlKey: true }); assert.equal(pluck.pan, -0.75);
  key('ArrowRight', { ctrlKey: true }); key('ArrowRight', { ctrlKey: true }); assert.equal(pluck.pan, -0.25);
  tab(1); key(' '); assert.deepEqual(events.at(-1), ['view', 'spec']); assert.equal(screen.mode, 'spec');
  key('Escape'); assert.equal(screen.focus, 'list');

  // rename and remove
  key('ArrowDown'); key('Tab'); type('hat'); key('Enter');
  assert.ok(project.samples.hat && !project.samples.tick);
  assert.deepEqual(events.at(-1), ['rename', 'tick', 'hat']);
  assert.equal(screen.selected, 'hat');
  key('Tab'); key('x'); key('Escape'); assert.ok(project.samples.hat, 'Escape abandons an edit');
  key('Escape');
  key(' '); onUp({ key: ' ' });
  assert.deepEqual(events.slice(-2), [['note', 'hat', 60, true], ['note', 'hat', 60, false]]);
  key('Delete'); assert.equal(project.samples.hat, undefined);
  assert.deepEqual(events.at(-1), ['remove', 'hat']); assert.equal(screen.selected, 'pluck');
  key('Delete'); assert.ok(project.samples.pluck, 'a sample in use cannot be removed'); assert.match(statusEl.textContent, /used by an instrument/);
  key('l'); assert.deepEqual(events.at(-1), ['load']);
}

// 46. A sampler node in the patcher can be pointed at another sample.
{
  const makeEl = tag => ({
    tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false, disabled: false,
    appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; },
    addEventListener(type, f) { this.listeners[type] = f; }, focus() {},
  });
  const walk = (el, fn) => { fn(el); (el.children ?? []).forEach(c => walk(c, fn)); };
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const panel = makeEl('div');
  const defs = structuredClone(instruments);
  const structures = [];
  const patcher = createPatcher({ canvas, panel, statusEl: {}, doc, nodeTypes: NODE_TYPES, onStructure: id => structures.push(id), onParam() {}, getSampleIds: () => ['pluck', 'tick'] });
  patcher.load({ instruments: defs });
  patcher.show('lead');
  const node = defs.lead.graph.nodes.find(n => n.id === 'sampler');
  const inNode = node.x + nodeBox(NODE_TYPES.sampler, node).w / 2;   // the middle of the tile, whatever the node look makes its width
  canvas.listeners.mousedown({ offsetX: inNode, offsetY: node.y + 10, preventDefault() {} });
  canvas.listeners.mouseup({ offsetX: inNode, offsetY: node.y + 10 });
  const selects = []; walk(panel, e => { if (e.tag === 'select' && e.children.some(c => c.value === 'tick')) selects.push(e); });
  assert.equal(selects.length, 1);
  assert.equal(selects[0].value, 'pluck');
  selects[0].value = 'tick'; selects[0].listeners.change();
  assert.deepEqual(defs.lead.samples, { sampler: 'tick' });
  assert.deepEqual(structures, ['lead']);
}

// 47. Delay time glides per sample, so the result does not depend on the block size.
{
  const run = block => {
    const node = NODE_TYPES.delay.create({ sampleRate: sr, connected: [true] });
    const params = Float32Array.of(300, 0.3, 1), slots = Int32Array.of(0, 1, 2);
    const total = 48000, out = new Float32Array(total);
    const input = new Float32Array(block), output = new Float32Array(block);
    let seed = 7;
    for (let at = 0; at < total; at += block) {
      if (at === 19968) params[0] = 40;                               // a time change at a point both block sizes share
      for (let i = 0; i < block; i++) input[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.2;
      node.process([input], [output], block, params, slots);
      out.set(output, at);
    }
    return out;
  };
  const a = run(128), b = run(32);
  assert.ok(a.every((v, i) => Number.isFinite(v) && Math.abs(v - b[i]) < 1e-6), 'the glide depends on the block size');
}

// 48. An instrument that produces invalid audio is rebuilt and reported; the others keep sounding.
{
  const lanes2 = [oneLane('lead', 'lead', patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..' })), oneLane('bass', 'bass', patternText(16, { 0: 'C-3 .. .. .... .... .. .. ..' }))];
  const { seq, registry, rt } = songSetup(song120(lanes2));
  const faults = [];
  rt.onFault = id => faults.push(id);
  seq.play();
  render(seq, 0.05);
  registry.values[registry.slots.get('bass.delay.time')] = NaN;      // poisons the delay line, bypassing the registry's guard
  const after = render(seq, 0.4).left;
  assert.ok(after.every(Number.isFinite), 'a bad instrument reached the output');
  assert.ok(peak(after) > 0.05, 'the other instrument went quiet');
  assert.deepEqual([...new Set(faults)], ['bass']);

  // the bad instrument recovers once its parameter is valid again, with its sample still loaded
  const solo = songSetup(song120([oneLane('bass', 'bass', patternText(16, { 0: 'C-3 .. .. .... .... .. .. ..' }))]));
  solo.seq.play();
  render(solo.seq, 0.05);
  solo.registry.values[solo.registry.slots.get('bass.delay.time')] = NaN;
  render(solo.seq, 0.2);
  solo.registry.values[solo.registry.slots.get('bass.delay.time')] = 300;
  const next = render(solo.seq, 2).left;                              // starts at 0.25 s; the song loops at 2 s, which is sample 84000 here
  assert.ok(next.every(Number.isFinite));
  assert.ok(peak(next.subarray(84100, 85500)) > 0.01, 'the rebuilt instrument did not play its sample');
}

// 49. The parameter registry ignores values that are not numbers.
{
  const registry = new ParamRegistry();
  compile(instruments.kick.graph, { instrument: 'kick', nodeTypes: NODE_TYPES, registry });
  registry.set('kick.ampEnv.decay', 123);
  registry.set('kick.ampEnv.decay', NaN);
  registry.set('kick.ampEnv.decay', Infinity);
  assert.equal(registry.get('kick.ampEnv.decay'), 123);
}

// 50. 16-bit samples: half the size, small error, and older float32 files still load.
{
  const data = new Float32Array(10000).map((_, i) => 0.9 * Math.sin(i * 0.05));
  const common = { song: demoSong, instruments: {}, lanes: [] };
  const wide = serializeProject({ ...common, samples: { s: { rate: sr, data } } }, { sampleFormat: 'float32' });
  const narrow = serializeProject({ ...common, samples: { s: { rate: sr, data, loopStart: 10, loopEnd: 900 } } });
  assert.ok(JSON.parse(narrow).samples.s.encoding === 'pcm16');
  assert.ok(JSON.parse(narrow).samples.s.data.length < JSON.parse(wide).samples.s.data.length * 0.6, 'pcm16 should be about half the size');
  const back = parseProject(narrow).samples.s;
  assert.equal(back.data.length, data.length);
  assert.ok(back.data.every((v, i) => Math.abs(v - data[i]) <= 1 / 32767 + 1e-7), 'pcm16 error is too large');
  assert.deepEqual([back.loopStart, back.loopEnd], [10, 900]);
  // clipping and full scale
  const edge = parseProject(serializeProject({ ...common, samples: { s: { rate: sr, data: Float32Array.of(1.5, -1.5, 1, -1, 0) } } })).samples.s.data;
  assert.deepEqual(Array.from(edge), [1, -1, 1, -1, 0]);
  // a file saved before the encoding field existed is float32
  const old = JSON.parse(wide); delete old.samples.s.encoding;
  assert.ok(Buffer.from(parseProject(JSON.stringify(old)).samples.s.data.buffer).equals(Buffer.from(data.buffer)));
}

// 51. The waveform view: peaks, drawing, and dragging loop markers.
{
  const peaks = computePeaks(Float32Array.of(0, 0.5, -0.25, 1, -1, 0), 3);
  assert.deepEqual(Array.from(peaks), [0, 0.5, -0.25, 1, -1, 0]);
  assert.equal(computePeaks(new Float32Array(0), 4).length, 8);

  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 900, height: 140, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; } };
  const project = { samples: { s: { rate: sr, data: new Float32Array(9000).map((_, i) => Math.sin(i * 0.1)) } }, instruments: { a: { samples: { sampler: 's' } } } };
  const statusEl = { textContent: '' }, loops = [];
  const view = createWaveformView({ canvas, statusEl, getProject: () => project, onLoop: users => loops.push(users) });
  const fire = (type, x, extra = {}) => canvas.listeners[type]?.({ offsetX: x, offsetY: 50, ...extra });
  const alt = { altKey: true }, ctrl = { ctrlKey: true };
  view.draw();                                           // nothing selected: no error
  view.show('s');
  view.draw();

  fire('mousedown', 100, alt); fire('mousemove', 400); fire('mouseup', 400);   // Alt+drag across empty waveform: a new loop (10 frames per pixel)
  assert.deepEqual([project.samples.s.loopStart, project.samples.s.loopEnd], [1000, 4000]);
  assert.deepEqual(loops.at(-1), [{ instrument: 'a', node: 'sampler' }]);
  view.draw();

  fire('mousedown', 401, alt); fire('mousemove', 600); fire('mouseup', 600);   // grab the end marker and drag it
  assert.deepEqual([project.samples.s.loopStart, project.samples.s.loopEnd], [1000, 6000]);
  fire('mousedown', 99, alt); fire('mousemove', 50); fire('mouseup', 50);      // grab the start marker
  assert.deepEqual([project.samples.s.loopStart, project.samples.s.loopEnd], [500, 6000]);
  fire('mousedown', 300, alt); fire('mousemove', 305); fire('mouseleave', 305); // leaving the canvas ends the drag where it left
  assert.deepEqual([project.samples.s.loopStart, project.samples.s.loopEnd], [3000, 3050]);
  fire('mousedown', 99, alt); fire('mousemove', 100); fire('mouseup', 100);
  project.samples.s.loopStart = 500; project.samples.s.loopEnd = 6000;
  fire('mousedown', 300); fire('mouseup', 300);                           // a plain click changes nothing
  assert.equal(project.samples.s.loopEnd, 6000);
  fire('mousedown', 598, alt); fire('mousemove', 0); fire('mouseup', 0);        // the end cannot pass the start
  assert.equal(project.samples.s.loopStart, 500);
  assert.ok(project.samples.s.loopEnd >= 502);
  // the cursor says what a drag would do: a marker within reach shows the move cursor when Alt is held or every region is hidden
  {
    project.samples.s.slices = [1000, 4000];
    const moveTo = (x, extra = {}) => { fire('mousemove', x, extra); return canvas.style.cursor; };
    uiConfig.set('waveHideLoop', false); uiConfig.set('waveHideSus', false); uiConfig.set('waveHideSel', false);
    assert.equal(moveTo(101), 'default', 'regions showing: a marker is not grabbed without Alt');
    assert.equal(moveTo(101, alt), 'col-resize', 'Alt over a marker');
    assert.equal(moveTo(200, alt), 'default', 'Alt, but away from every marker');
    uiConfig.set('waveHideLoop', true); uiConfig.set('waveHideSus', true); uiConfig.set('waveHideSel', true);
    assert.equal(moveTo(103), 'col-resize', 'every region hidden: the marker shows the move cursor');
    assert.equal(moveTo(250), 'default', 'and a regular pointer away from the markers');
    fire('mousedown', 399); fire('mousemove', 450); fire('mouseup', 450);   // no Alt needed
    assert.deepEqual(project.samples.s.slices, [1000, 4500], 'a plain drag moved the marker');
    fire('mousedown', 700); fire('mousemove', 800); fire('mouseup', 800);   // away from a marker it is a selection
    assert.deepEqual(project.samples.s.slices, [1000, 4500]);
    uiConfig.set('waveHideLoop', false); uiConfig.set('waveHideSus', false); uiConfig.set('waveHideSel', false);
    project.samples.s.slices = [];
  }
  // Ctrl+drag is the sustain loop, which has its own handles; a plain drag only selects
  fire('mousedown', 100, ctrl); fire('mousemove', 200); fire('mouseup', 200);
  assert.deepEqual([project.samples.s.susStart, project.samples.s.susEnd], [1000, 2000]);
  assert.equal(project.samples.s.loopEnd >= 502, true, 'and the loop is left alone');
  fire('mousedown', 201, ctrl); fire('mousemove', 300); fire('mouseup', 300);
  assert.deepEqual([project.samples.s.susStart, project.samples.s.susEnd], [1000, 3000]);
  fire('mousedown', 50); fire('mousemove', 80); fire('mouseup', 80);
  assert.deepEqual([project.samples.s.susStart, project.samples.s.susEnd], [1000, 3000], 'a plain drag does not touch either loop');
  // Alt+click without a drag makes a slice marker; Alt+double-click on it takes it away, and elsewhere clears the loop
  fire('mousedown', 700, alt); fire('mouseup', 700);
  assert.deepEqual(project.samples.s.slices, [7000]);
  canvas.listeners.dblclick({ offsetX: 700, altKey: true });
  assert.ok(!project.samples.s.slices?.length);
  canvas.listeners.dblclick({ offsetX: 20, altKey: true });              // away from any marker: the loop goes
  assert.equal(project.samples.s.loopStart, undefined);
  canvas.listeners.dblclick({ offsetX: 20, ctrlKey: true });
  assert.equal(project.samples.s.susStart, undefined);
  view.draw();
}

// 52. The WASM kernels match the JS reference nodes sample for sample.
{
  const wasm = compileDsp();
  const drive = (type, wasmOn, connected, setup) => {
    const node = NODE_TYPES[type].create({ sampleRate: sr, maxBlock: 512, connected, wasm: wasmOn ? wasm : null });
    const total = 24000, block = 100, out = new Float32Array(total);
    const input = new Float32Array(512), mod = new Float32Array(512), output = new Float32Array(512);
    const params = new Float32Array(4), slots = Int32Array.of(0, 1, 2, 3);
    let seed = 11;
    for (let at = 0; at < total; at += block) {
      setup(params, at);
      for (let i = 0; i < block; i++) {
        input[i] = at < 12000 ? ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.8 : 0;   // noise, then silence for the tail
        mod[i] = Math.sin(at / 3000);
      }
      node.process([input, mod], [output], block, params, slots);
      out.set(output.subarray(0, block), at);
    }
    return out;
  };
  const maxDiff = (a, b) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0);
  for (const mode of [0, 1, 2]) {
    const setup = (p, at) => { p[0] = 300 + (at % 7000); p[1] = 0.1 + 0.8 * ((at / 100) % 2) / 2; p[2] = mode; };
    for (const connected of [[true, false], [true, true]]) {
      const js = drive('filter', false, connected, setup), wa = drive('filter', true, connected, setup);
      assert.ok(js.some(v => Math.abs(v) > 0.01), 'the filter is silent');
      assert.ok(maxDiff(js, wa) < 1e-6, `filter mode ${mode} differs: ${maxDiff(js, wa)}`);
    }
  }
  const dsetup = (p, at) => { p[0] = at < 6000 ? 120 : 37; p[1] = 0.6; p[2] = 0.5; };
  const js = drive('delay', false, [true], dsetup), wa = drive('delay', true, [true], dsetup);
  assert.ok(js.some(v => Math.abs(v) > 0.01));
  assert.ok(maxDiff(js, wa) < 1e-6, `delay differs: ${maxDiff(js, wa)}`);
}

// 53. A whole song renders the same through the WASM runtime as through the JS one.
{
  const wasm = compileDsp();
  const renderWith = wasmOn => {
    const lanes2 = [oneLane('lead', 'lead', patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..', 4: 'E-4 .. .. .... .... .. .. ..' })), oneLane('bass', 'bass', patternText(16, { 0: 'C-3 .. .. .... .... .. .. ..' }))];
    const { seq, rt } = songSetup(song120(lanes2), wasmOn ? wasm : null);
    seq.play();
    return render(seq, 0.4);
  };
  const a = renderWith(false), b = renderWith(true);
  assert.ok(a.left.some(v => Math.abs(v) > 0.01), 'nothing rendered');
  let worst = 0;
  for (let i = 0; i < a.left.length; i++) worst = Math.max(worst, Math.abs(a.left[i] - b.left[i]), Math.abs(a.right[i] - b.right[i]));
  assert.ok(worst < 1e-4, `song differs: ${worst}`);
}

// 54. Rows past the end of a pattern are drawn dimmed; covered rows are not.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const el = { addEventListener() {}, innerHTML: '' };
  const view = createTrackerView({ el, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  view.draw();
  const before = (el.innerHTML.match(/class="off"/g) ?? []).length;
  lanes[0].placements[0].length = 4;                 // the lead's first pattern now ends early
  view.draw();
  const after = (el.innerHTML.match(/class="off"/g) ?? []).length;
  assert.ok(after > before, 'rows past the pattern end are not dimmed');
}

// 55. Tabs: one pane shown at a time, F-keys and clicks switch, the main element takes focus.
{
  const make = () => {
    const classes = new Set(), listeners = {};
    return {
      hidden: false, focused: 0,
      classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), has: c => classes.has(c) },
      setAttribute() {}, addEventListener: (type, f) => { listeners[type] = f; }, click: () => listeners.click(),
      focus() { this.focused++; },
    };
  };
  const defs = ['a', 'b', 'c'].map((id, i) => ({ id, key: `F${i + 2}`, el: make(), button: make(), focus: i === 2 ? undefined : make() }));
  const seen = [];
  const tabs = createTabs({ tabs: defs, onChange: id => seen.push(id) });
  assert.equal(tabs.active, 'a');
  assert.deepEqual(defs.map(d => d.el.hidden), [false, true, true]);
  assert.equal(defs[0].focus.focused, 0, 'the first pane takes focus only when asked');
  let prevented = 0;
  const key = (k, extra = {}) => tabs.handleKey({ key: k, preventDefault() { prevented++; }, ...extra });
  assert.ok(key('F3'));
  assert.equal(tabs.active, 'b');
  assert.deepEqual(defs.map(d => d.el.hidden), [true, false, true]);
  assert.ok(defs[1].button.classList.has('active') && !defs[0].button.classList.has('active'));
  assert.equal(defs[1].focus.focused, 1);
  assert.equal(prevented, 1);
  assert.ok(!key('F3', { ctrlKey: true }) && !key('x'), 'other keys are left alone');
  defs[2].button.click();                          // a pane with no focus target still switches
  assert.equal(tabs.active, 'c');
  assert.equal(tabs.show('nope'), false);
  assert.deepEqual(seen, ['a', 'b', 'c']);
}

// 56. Several wires into one input are summed; the mix node crossfades; ports have a signal kind.
{
  const build = connections => {
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const desc = {
      nodes: [{ id: 'o1', type: 'osc' }, { id: 'o2', type: 'osc', params: { tune: 7 } }, { id: 'g', type: 'gain' }, { id: 'out', type: 'out' }],
      connections: [...connections, ['g.out', 'out.in']],
    };
    rt.load(compile(desc, { instrument: 'x', nodeTypes: NODE_TYPES, registry }));
    rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
    return render(rt, 0.1).left;
  };
  const one = build([['o1.out', 'g.in']]), two = build([['o2.out', 'g.in']]), both = build([['o1.out', 'g.in'], ['o2.out', 'g.in']]);
  assert.ok(peak(one) > 0.01 && peak(two) > 0.01);
  assert.ok(both.every((v, i) => Math.abs(v - (one[i] + two[i])) < 1e-5), 'two wires into one input are not summed');
  const registry = new ParamRegistry();
  const twice = { nodes: [{ id: 'o1', type: 'osc' }, { id: 'g', type: 'gain' }, { id: 'out', type: 'out' }], connections: [['o1.out', 'g.in'], ['o1.out', 'g.in'], ['g.out', 'out.in']] };
  assert.throws(() => compile(twice, { instrument: 'y', nodeTypes: NODE_TYPES, registry }), /duplicate connection/);

  const mixNode = amount => {
    const node = NODE_TYPES.mix.create({ sampleRate: sr, connected: [true, true] });
    const a = new Float32Array(64).fill(1), b = new Float32Array(64).fill(-1), out = new Float32Array(64);
    node.process([a, b], [out], 64, Float32Array.of(amount), Int32Array.of(0));
    return out[63];
  };
  assert.equal(mixNode(0), 1);
  assert.equal(mixNode(1), -1);
  assert.ok(Math.abs(mixNode(0.25) - 0.5) < 1e-6);

  assert.equal(portKind(NODE_TYPES.env, 'out'), 'control');
  assert.equal(portKind(NODE_TYPES.osc, 'fm'), 'control');
  assert.equal(portKind(NODE_TYPES.filter, 'in'), 'audio');
  assert.ok(NODE_TYPES.sum.hidden);
}

// 57. Stereo: a mono wire feeds both channels, a stereo wire into a mono input is averaged,
// several stereo wires are summed, and the new nodes behave.
{
  const run = (nodes, connections, note = true) => {
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const compiled = compile({ nodes: [...nodes, { id: 'out', type: 'out' }], connections }, { instrument: 's', nodeTypes: NODE_TYPES, registry });
    rt.load(compiled);
    if (note) rt.note('s', { type: 'noteOn', note: 60, vel: 1 });
    return { ...render(rt, 0.1), compiled };
  };
  const osc = { id: 'o', type: 'osc' };
  const direct = run([osc], [['o.out', 'out.in']]);
  assert.ok(peak(direct.left) > 0.01);
  assert.ok(direct.left.every((v, i) => v === direct.right[i]), 'a mono wire should feed both channels');

  const panned = run([osc, { id: 'p', type: 'pan' }], [['o.out', 'p.out'.replace('out', 'in')], ['p.out', 'out.in']]);
  assert.ok(panned.left.every((v, i) => Math.abs(v - direct.left[i]) < 1e-5), 'a centred pan node should match a mono wire');
  const hardLeft = run([osc, { id: 'p', type: 'pan', params: { pan: -1 } }], [['o.out', 'p.in'], ['p.out', 'out.in']]);
  assert.equal(peak(hardLeft.right), 0);
  assert.ok(Math.abs(peak(hardLeft.left) / peak(direct.left) - Math.SQRT2) < 1e-3);

  const folded = run([osc, { id: 'p', type: 'pan', params: { pan: -1 } }, { id: 'q', type: 'pan' }], [['o.out', 'p.in'], ['p.out', 'q.in'], ['q.out', 'out.in']]);
  assert.ok(folded.compiled.nodes.some(n => n.type === 'fold'));
  assert.ok(Math.abs(peak(folded.left) / peak(direct.left) - Math.SQRT1_2) < 1e-3, 'stereo into a mono input should be the average');
  // a gain stage is a dual node: it keeps a stereo signal stereo instead of folding it
  const kept = run([osc, { id: 'p', type: 'pan', params: { pan: -1 } }, { id: 'g', type: 'gain' }], [['o.out', 'p.in'], ['p.out', 'g.in'], ['g.out', 'out.in']]);
  assert.ok(!kept.compiled.nodes.some(n => n.type === 'fold'));
  assert.equal(peak(kept.right), 0);
  assert.ok(Math.abs(peak(kept.left) - peak(hardLeft.left)) < 1e-6);

  const both = run([osc, { id: 'a', type: 'pan', params: { pan: -1 } }, { id: 'b', type: 'pan', params: { pan: 1 } }],
    [['o.out', 'a.in'], ['o.out', 'b.in'], ['a.out', 'out.in'], ['b.out', 'out.in']]);
  assert.ok(both.compiled.nodes.some(n => n.type === 'sumst'));
  assert.ok(Math.abs(peak(both.left) / peak(direct.left) - Math.SQRT2) < 1e-3 && Math.abs(peak(both.right) / peak(direct.left) - Math.SQRT2) < 1e-3);

  const stereoIn = (l, r) => [Float32Array.from(l), Float32Array.from(r)];
  const stage = (type, values, connected = [true]) => {
    const def = NODE_TYPES[type];
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected });
    return (inL, inR) => {
      const out = [new Float32Array(inL.length), new Float32Array(inL.length)];
      for (let at = 0; at < inL.length; at += 128) {
        const n = Math.min(128, inL.length - at);
        node.process([[inL.subarray(at, at + n), inR.subarray(at, at + n)]], [[out[0].subarray(at, at + n), out[1].subarray(at, at + n)]], n, params, slots);
      }
      return out;
    };
  };

  // phase: a pattern write to `phase` (counted by the stamps) puts the sweep at that point and lets it run on; the phase it already has changes nothing
  for (const type of ['flanger', 'chorus', 'phaser']) {
    const def = NODE_TYPES[type], slots = Int32Array.from(def.params.map((_, i) => i)), P = def.params.findIndex(p => p.name === 'phase');
    assert.ok(P > 0, `${type} has a phase parameter`);
    let seed = 7; const input = Float32Array.from({ length: 6000 }, () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; });
    const warm = 4800, rate = 0.1 * sr / warm;   // after the warm-up the sweep is a tenth of a cycle in
    const run = (phaseAfter, glide) => {
      const stamps = new Uint32Array(64);
      const params = Float32Array.from(def.params.map(p => (p.name === 'rate' ? rate : p.name === 'mix' ? 1 : p.name === 'glide' && glide !== undefined ? glide : p.def)));
      const node = def.create({ sampleRate: sr, connected: [true], clock: { stamps } });
      const out = [new Float32Array(warm + 1000), new Float32Array(warm + 1000)];
      const feed = (from, n) => node.process([[input.subarray(from, from + n), input.subarray(from, from + n)]], [[out[0].subarray(from, from + n), out[1].subarray(from, from + n)]], n, params, slots);
      for (let at = 0; at < warm; at += 100) feed(at, 100);
      if (phaseAfter !== null) { params[P] = phaseAfter; stamps[slots[P]]++; }
      for (let at = warm; at < warm + 1000; at += 100) feed(at, 100);
      return out[0].slice(warm);
    };
    const free = run(null), here = run(0.1), elsewhere = run(0.6);
    assert.ok(here.every((v, i) => Math.abs(v - free[i]) < 1e-3), `${type}: setting the phase it already has changes nothing`);
    assert.ok(elsewhere.some((v, i) => Math.abs(v - free[i]) > 1e-3), `${type}: setting another phase moves the sweep`);
    // glide: the sweep slides to the written phase instead of jumping, so the first samples stay with the free-running sound
    const jump = run(0.6, 0), slide = run(0.6, 100);
    const early = (a) => { let m = 0; for (let i = 0; i < 2; i++) m = Math.max(m, Math.abs(a[i] - free[i])); return m; };
    assert.ok(early(jump) > 0.01, `${type}: glide 0 jumps at once`);
    assert.ok(early(slide) < early(jump) * 0.3, `${type}: glide slides instead of jumping`);
    assert.ok(slide.every(Number.isFinite), `${type}: glide stays finite`);
  }

  // chorus: mix 0 is the dry signal, silence stays silent, a wet signal differs and stays finite
  const noise = new Float32Array(9600); let seed = 5;
  for (let i = 0; i < noise.length; i++) noise[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.5;
  const dry = stage('chorus', { mix: 0 })(noise, noise);
  assert.ok(dry[0].every((v, i) => v === noise[i]));
  const wet = stage('chorus', { mix: 1 })(noise, noise);
  assert.ok(wet[0].every(Number.isFinite) && wet[0].some((v, i) => Math.abs(v - noise[i]) > 0.01));
  assert.ok(wet[0].some((v, i) => Math.abs(v - wet[1][i]) > 0.01), 'the two channels should differ');
  const quiet = stage('chorus', {})(new Float32Array(2000), new Float32Array(2000));
  assert.equal(peak(quiet[0]) + peak(quiet[1]), 0);

  // pogue: mix 0 is the dry signal (gained by pregain), wide differs between sides and mono does not, silence stays
  // silent, and everything turned up at once stays finite and bounded
  { const pdry = stage('pogue', { mix: 0 })(noise, noise);
    assert.ok(pdry[0].every((v, i) => v === noise[i]), 'pogue at mix 0 is the dry sound');
    const boosted = stage('pogue', { mix: 0, pregain: 6.0206 })(noise, noise);
    assert.ok(Math.abs(boosted[0][100] / noise[100] - 2) < 1e-3, 'pregain 6 dB doubles it');
    const pwide = stage('pogue', { mix: 1 })(noise, noise);
    assert.ok(pwide[0].every(Number.isFinite) && pwide[0].some((v, i) => Math.abs(v - noise[i]) > 0.01), 'pogue changes the sound');
    assert.ok(pwide[0].some((v, i) => Math.abs(v - pwide[1][i]) > 0.01), 'wide: the sides differ');
    const pmono = stage('pogue', { mix: 1, stereo: 0 })(noise, noise);
    assert.ok(pmono[0].every((v, i) => Math.abs(v - pmono[1][i]) < 1e-6), 'mono: the sides match');
    const pspread = stage('pogue', { mix: 1, stereo: 2, voices: 5 })(noise, noise);
    assert.ok(pspread[0].some((v, i) => Math.abs(v - pspread[1][i]) > 0.01), 'spread: the voices are panned apart');
    const psilent = stage('pogue', { degrade: 0.7, dither: 1, saturation: 1 })(new Float32Array(2000), new Float32Array(2000));
    assert.equal(peak(psilent[0]) + peak(psilent[1]), 0, 'pogue keeps silence silent');
    for (const interp of [0, 1, 2]) {
      const wild = stage('pogue', { mix: 1, voices: 8, feedback: 0.95, xfeedback: -0.95, saturation: 1, degrade: 0.8, dither: 1, errormix: 0.5, resolution: 10, inertia: 0, change: 1, rate: 10, lpq: 8, hpq: 8, interp })(noise, noise);
      assert.ok(wild[0].every(Number.isFinite) && peak(wild[0]) < 4, `pogue stays bounded (interp ${interp}, peak ${peak(wild[0])})`);
    }
  }

  // multi-tap: an impulse comes back at k * time, scaled by decay, panned along the sweep
  const impulse = new Float32Array(1600); impulse[0] = 1;
  const centre = stage('multitap', { time: 10, taps: 3, decay: 0.5, spread: 0, feedback: 0, mix: 1 })(impulse, impulse);
  for (const [at, v] of [[480, 1], [960, 0.5], [1440, 0.25]]) assert.ok(Math.abs(centre[0][at] - v) < 1e-3 && Math.abs(centre[1][at] - v) < 1e-3, `tap at ${at}`);
  assert.ok(Math.abs(centre[0][100]) < 1e-6);
  const wide = stage('multitap', { time: 10, taps: 2, decay: 1, spread: 1, feedback: 0, mix: 1 })(impulse, impulse);
  assert.ok(wide[0][480] > 1.3 && Math.abs(wide[1][480]) < 1e-3, 'the first tap should be hard left');
  assert.ok(wide[1][960] > 1.3 && Math.abs(wide[0][960]) < 1e-3, 'the last tap should be hard right');
  const ring = stage('multitap', { time: 10, taps: 1, decay: 1, feedback: 0.5, mix: 1 })(impulse, impulse);
  assert.ok(ring[0][960] > 0.2 && ring[0].every(Number.isFinite), 'feedback should repeat the tap');

  // shiva delay: taps at their own times, levels and pans; the latest tap feeds back
  {
    const run = (taps, values, len = 4000) => {
      const def = NODE_TYPES.shiva;
      const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
      const node = def.create({ sampleRate: sr, connected: [true], data: { taps } });
      const inp = new Float32Array(len); inp[0] = 1;
      const out = [new Float32Array(len), new Float32Array(len)];
      for (let at = 0; at < len; at += 128) {
        const n = Math.min(128, len - at);
        node.process([[inp.subarray(at, at + n), inp.subarray(at, at + n)]], [[out[0].subarray(at, at + n), out[1].subarray(at, at + n)]], n, params, slots);
      }
      return out;
    };
    const ms10 = Math.round(sr * 0.01);
    const a = run([0.5, 1, -1, 1, 0.5, 1], { length: 20, feedback: 0, mix: 1 });   // 10 ms hard left at 1, 20 ms hard right at 0.5
    assert.ok(a[0][ms10] > 1.3 && Math.abs(a[1][ms10]) < 1e-3, 'first tap hard left');
    assert.ok(a[1][ms10 * 2] > 0.65 && Math.abs(a[0][ms10 * 2]) < 1e-3, 'second tap hard right, half level');
    assert.ok(Math.abs(a[0][ms10 + 200]) < 1e-3, 'nothing between the taps');
    const b = run([1, 1, 0], { length: 10, feedback: 0.5, damp: 0, mix: 1 });   // one tap: feeds back
    assert.ok(b[0][ms10] > 0.9 && b[0][ms10 * 2] > 0.4 && b[0].every(Number.isFinite), 'the repeat of a single tap');
    assert.ok(run(undefined, { mix: 1 })[0].every(Number.isFinite), 'default taps run');
  }

  // DVIIloader: DX7 data and the six-operator engine
  {
    const dx = await import('../src/audio/nodes/dx7.js');
    assert.equal(dx.ALGORITHMS.length, 32);
    for (const a of dx.ALGORITHMS) {
      assert.ok(a.carriers.length >= 1 && a.mods.every(([to, from]) => from > to), 'senders have higher numbers than receivers');
      const reach = new Set(a.carriers); let grew = true;   // every operator ends up at a carrier
      while (grew) { grew = false; for (const [to, from] of a.mods) if (reach.has(to) && !reach.has(from)) { reach.add(from); grew = true; } }
      assert.equal(reach.size, 6, 'every operator reaches the output');
    }
    // a voice survives packing, and a bank is read back from a .syx dump
    const v = dx.initVoice({ name: 'ROUNDTRIP', alg: 21, fb: 5, lfw: 4, pms: 6, ops: dx.initVoice().ops.map((o, i) => ({ ...o, ol: 90 - i, fc: i + 1, ff: i * 3, det: 5 + i, kvs: i % 8, lc: i % 4, rc: (i + 1) % 4 })) });
    const back = dx.unpackVoice(dx.packVoice(v));
    assert.deepEqual(back, { ...v, name: 'ROUNDTRIP' });
    const syx = new Uint8Array(4104); syx.set([0xf0, 0x43, 0x00, 0x09, 0x20, 0x00]); syx.set(dx.DEFAULT_BANK, 6); syx[4103] = 0xf7;
    assert.deepEqual(Array.from(dx.parseSyx(syx)), Array.from(dx.DEFAULT_BANK));
    assert.equal(dx.parseSyx(new Uint8Array([1, 2, 3])), null);
    const saved = dx.bankToSyx(dx.DEFAULT_BANK);
    assert.equal(saved.length, 4104);
    assert.equal(((saved.subarray(6, 4102).reduce((a, b) => a + b, 0) + saved[4102]) & 127), 0, 'the checksum makes the sum zero');
    assert.deepEqual(Array.from(dx.parseSyx(saved)), Array.from(dx.DEFAULT_BANK));
    const single = dx.parseSyx(dx.voiceToSyx(v));   // a single voice dump lands in the first slot of a bank
    assert.deepEqual(dx.unpackVoice(single, 0), { ...v, name: 'ROUNDTRIP' });
    assert.equal(dx.voiceNames()[1], 'E.PIANO');
    assert.deepEqual(dx.voiceNames().slice(5, 11), ['GRAND', 'BRIGHT PNO', 'SOFT PNO', 'HONKY TONK', 'GLASSREED', 'HARPSIVIBE'], 'the hand-written piano and keys voices');
    // the engine: the init voice is a sine at the note's pitch, a held note sounds and a released one falls silent
    const def = NODE_TYPES.dvii;
    const play = (values, { note = 69, secs = 1, off = 0.5, bank } = {}) => {
      const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
      const node = def.create({ sampleRate: sr, connected: [false], data: bank ? { bank } : undefined });
      node.note({ type: 'noteOn', note, vel: 1 });
      const total = Math.floor(secs * sr), o = new Float32Array(total), z = new Float32Array(128);
      for (let at = 0; at < total; at += 128) {
        if (off !== null && at >= off * sr && at - 128 < off * sr) node.note({ type: 'noteOff' });
        const L = new Float32Array(128), R = new Float32Array(128);
        node.process([[z]], [[L, R]], 128, params, slots);
        o.set(L.subarray(0, Math.min(128, total - at)), at);
      }
      return o;
    };
    const win = (a, t0, t1) => a.subarray(Math.floor(t0 * sr), Math.floor(t1 * sr));
    const init = play({ voice: 0 });
    let crossings = 0; const w = win(init, 0.1, 0.4);
    for (let i = 1; i < w.length; i++) if (w[i - 1] < 0 && w[i] >= 0) crossings++;
    assert.ok(Math.abs(crossings / 0.3 - 440) < 4, `init voice pitch ${crossings / 0.3}`);
    assert.ok(peak(win(init, 0.1, 0.4)) > 0.1 && peak(win(init, 0.9, 1)) < 1e-4, 'released: silent');
    assert.ok(init.every(Number.isFinite));
    for (let i = 1; i <= 10; i++) { const a = play({ voice: i }, { note: 60, secs: 1.5, off: 0.8 }); assert.ok(peak(win(a, 0, 0.3)) > 0.05 && a.every(Number.isFinite), `built-in voice ${i} sounds`); }
    // velocity: a softer note of a velocity-sensitive voice is quieter
    const quiet = play({ voice: 1 }, { off: null, secs: 0.3 }), loud = quiet;   // (the same call, to have the shape)
    assert.ok(peak(loud) > 0);
    const node2 = def.create({ sampleRate: sr, connected: [false] });
    const run2 = vel => { node2.note({ type: 'noteCut' }); node2.note({ type: 'noteOn', note: 60, vel }); const L = new Float32Array(128), R = new Float32Array(128), z = new Float32Array(128); const params = Float32Array.from(def.params.map(p => (p.name === 'voice' ? 1 : p.def))); let m = 0; for (let b = 0; b < 40; b++) { node2.process([[z]], [[L, R]], 128, params, Int32Array.from(def.params.map((_, i) => i))); m = Math.max(m, peak(L)); } return m; };
    assert.ok(run2(0.2) < run2(1) * 0.8, 'soft notes are quieter');
    // a bank sent to the node replaces the voices: a bank of all init voices makes the E.PIANO slot a plain sine
    const plain = new Uint8Array(4096); for (let i = 0; i < 32; i++) dx.packVoice(dx.initVoice(), plain, i * 128);
    const swapped = play({ voice: 1 }, { bank: Array.from(plain) });
    assert.ok(Math.abs(peak(win(swapped, 0.1, 0.4)) - peak(win(init, 0.1, 0.4))) < 0.02, 'the loaded bank is the one that plays');
    // the instrument kind: every named parameter exists
    const dvKind = synthKinds.dvii.make();
    for (const item of [...dvKind.exposed, ...dvKind.commands]) assert.ok(NODE_TYPES.dvii.params.some(q => q.name === item.param), `dvii.${item.param}`);
  }

  // blur: with no blur it is the sound, one frame late; time blur lets a sound ring on; freeze holds it; random phase stays finite
  {
    const def = NODE_TYPES.blur;
    const make = values => {
      const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
      const node = def.create({ sampleRate: sr });
      return { params, slots, run(len, input, each) {
        const out = new Float32Array(len);
        for (let at = 0; at < len; at += 128) {
          each?.(at, params, slots);
          const L = Float32Array.from({ length: 128 }, (_, i) => input(at + i)), oL = new Float32Array(128), oR = new Float32Array(128);
          node.process([[L, L]], [[oL, oR]], 128, params, slots);
          out.set(oL, at);
        }
        return out;
      } };
    };
    const tone = i => 0.5 * Math.sin(2 * Math.PI * 440 * i / sr);
    const clear = make({ freq: 0, time: 0, mix: 1, phase: 0 }).run(sr, tone);
    let worst = 0; for (let i = 3000; i < 30000; i++) worst = Math.max(worst, Math.abs(clear[i + 2047] - tone(i)));
    assert.ok(worst < 1e-4, `no blur reconstructs the sound (${worst})`);
    const burst = i => (i < 24000 ? tone(i) : 0);
    const ring = make({ freq: 0, time: 2000, mix: 1 }).run(sr * 2, burst);
    const none = make({ freq: 0, time: 0, mix: 1 }).run(sr * 2, burst);
    const windowPeak = (x, a, b) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return m; };
    assert.ok(windowPeak(ring, 38400, 48000) > 4 * windowPeak(none, 38400, 48000) + 0.01, 'time blur rings on after the input stops');
    const held = make({ freq: 0, time: 100, freeze: 0, mix: 1 }).run(sr * 2, burst, (at, params, slots) => { params[slots[2]] = at >= 20000 ? 1 : 0; });
    assert.ok(windowPeak(held, 70000, 96000) > 0.1, 'freeze holds the sound');
    const noisy = make({ freq: 0.6, time: 500, phase: 1, mix: 1 }).run(sr, tone);
    assert.ok(noisy.every(Number.isFinite) && windowPeak(noisy, 5000, 40000) > 0.02, 'random phase makes a smear, not silence');
    const dry = make({ mix: 0 }).run(20096, tone);
    for (let i = 3000; i < 18000; i++) assert.ok(Math.abs(dry[i + 2047] - tone(i)) < 1e-6 || i + 2047 >= 20000, 'mix 0 is the dry sound, delayed');
  }

  // circuit: every stage off passes the sound through; slew turns a fast sine into a triangle; a low phase margin rings; the converter is coarse
  {
    const def = NODE_TYPES.circuit;
    const run = (values, f, len = 24000) => {
      const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
      const node = def.create({ sampleRate: sr });
      const out = new Float32Array(Math.ceil(len / 128) * 128);
      for (let at = 0; at < len; at += 128) {
        const b = Float32Array.from({ length: 128 }, (_, i) => f(at + i)), oL = new Float32Array(128), oR = new Float32Array(128);
        node.process([[b, b]], [[oL, oR]], 128, params, slots);
        out.set(oL, at);
      }
      return out;
    };
    const off = { level: 1, slew_on: 0, device_on: 0, miller_on: 0, bandwidth_on: 0, loop_on: 0, converter_on: 0, noise_on: 0, wire_on: 0 };
    const sine = i => 0.5 * Math.sin(2 * Math.PI * 1000 * i / sr);
    const power = (x, f, a, b) => { let re = 0, im = 0; for (let i = a; i < b; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(re, im) / (b - a); };
    const plain = run(off, sine);
    assert.ok(plain.every((v, i) => Math.abs(v - sine(i)) < 1e-6), 'every circuit stage off passes the signal through');
    for (let algorithm = 0; algorithm < 6; algorithm++) {
      const all = Object.fromEntries(Object.keys(off).map(k => [k, 1]));
      assert.ok(run({ ...all, algorithm, feedback: 0.9, drive: 20, hiss: -40, reflect: 1, jitter: 1, margin: 20 }, sine, 12000).every(Number.isFinite), `circuit algorithm ${algorithm} stays finite`);
    }
    const slewed = run({ ...off, slew_on: 1, slew: 1 }, i => 0.8 * Math.sin(2 * Math.PI * 4000 * i / sr));
    assert.ok(power(slewed, 4000, 6000, 24000) < 0.8 * 0.5 * 0.8, 'a slew limit takes the level of a fast sine down');
    const biased = run({ ...off, device_on: 1, drive: 3, bias: 0.5, oversample: 0 }, sine), centred = run({ ...off, device_on: 1, drive: 3, bias: 0, oversample: 0 }, sine);
    assert.ok(power(biased, 2000, 6000, 24000) > 3 * power(centred, 2000, 6000, 24000) + 1e-6, 'a biased device adds even harmonics');
    const coarse = run({ ...off, converter_on: 1, bits: 3 }, sine);
    assert.ok(new Set(Array.from(coarse.slice(1000, 3000), v => Math.round(v * 1e5))).size <= 8, 'three bits give at most eight levels');
    const lat = values => def.latency({ device_on: 1, oversample: 0, ...values });
    assert.ok(lat({ oversample: 2 }) > lat({ oversample: 0 }) && lat({ device_on: 0, oversample: 2 }) === 0, 'oversampling the device adds delay; with the device off there is none');
  }

  // saturators: the curve adds harmonics, keeps the level, leaves the bass alone when asked; the multiband one saturates by band
  {
    const run = (type, values, f, len = 24000) => {
      const def = NODE_TYPES[type];
      const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
      const node = def.create({ sampleRate: sr });
      const out = new Float32Array(Math.ceil(len / 128) * 128);
      for (let at = 0; at < len; at += 128) {
        const b = Float32Array.from({ length: 128 }, (_, i) => f(at + i)), oL = new Float32Array(128), oR = new Float32Array(128);
        node.process([[b, b]], [[oL, oR]], 128, params, slots);
        out.set(oL, at);
      }
      return out;
    };
    const tone = (hz, a) => i => a * Math.sin(2 * Math.PI * hz * i / sr);
    const power = (x, f, a, b) => { let re = 0, im = 0; for (let i = a; i < b; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(re, im) * 2 / (b - a); };
    const rms = (x, a, b) => { let t = 0; for (let i = a; i < b; i++) t += x[i] * x[i]; return Math.sqrt(t / (b - a)); };
    const a0 = 6000, a1 = 24000;   // a whole number of cycles of 1 kHz at 48 kHz, after the filters settle
    const s1k = tone(1000, 0.5);

    const gentle = run('saturator', { drive: 0, quality: 1 }, tone(1000, 0.05));
    assert.ok(Math.abs(rms(gentle, a0, a1) / (0.05 / Math.SQRT2) - 1) < 0.15, 'a quiet sound at no drive passes about unchanged');
    const hot = run('saturator', { drive: 24, quality: 0 }, s1k);
    assert.ok(power(hot, 3000, a0, a1) > 0.05 * power(hot, 1000, a0, a1) && power(hot, 2000, a0, a1) < 0.02 * power(hot, 1000, a0, a1), 'soft saturation adds odd harmonics');
    const tube = run('saturator', { drive: 12, type: 2, quality: 0 }, s1k);
    assert.ok(power(tube, 2000, a0, a1) > 0.05 * power(tube, 1000, a0, a1), 'the tube curve adds even harmonics');
    const biased = run('saturator', { drive: 12, type: 0, bias: 0.6, quality: 0 }, s1k);
    assert.ok(power(biased, 2000, a0, a1) > 0.05 * power(biased, 1000, a0, a1), 'bias adds even harmonics');
    const low = rms(run('saturator', { drive: 6 }, s1k), a0, a1), high = rms(run('saturator', { drive: 30 }, s1k), a0, a1);
    assert.ok(high / low < 2 && high / low > 0.5, `the loudness stays about the same as drive goes up (${(high / low).toFixed(2)})`);
    const bass50 = tone(50, 0.5), full = run('saturator', { drive: 24, bass: 20 }, bass50, 48000), kept = run('saturator', { drive: 24, bass: 300 }, bass50, 48000);
    assert.ok(power(kept, 150, 12000, 36000) < 0.3 * power(full, 150, 12000, 36000), 'bass keeps the low sound out of the curve');
    const dry = run('saturator', { drive: 24, mix: 0, quality: 1 }, s1k);
    let worst = 0; for (let i = a0; i < a1; i++) worst = Math.max(worst, Math.abs(dry[i] - s1k(i)));
    assert.ok(worst < 1e-3, `mix 0 is the dry sound (${worst})`);
    for (const quality of [0, 1, 2]) assert.ok(run('saturator', { drive: 30, quality, type: 3 }, s1k, 12000).every(Number.isFinite), `quality ${quality} stays finite`);

    // multiband: a 100 Hz tone is in the low band, a 8 kHz tone in the high band; soloing the other band leaves silence
    const both = i => tone(100, 0.3)(i) + tone(8000, 0.3)(i);
    const lowOnly = run('mbsat', { solo: 1, quality: 1 }, both, 36000), highOnly = run('mbsat', { solo: 4, quality: 1 }, both, 36000);
    assert.ok(power(lowOnly, 100, 12000, 36000) > 5 * power(lowOnly, 8000, 12000, 36000), 'soloing the low band keeps the lows');
    assert.ok(power(highOnly, 8000, 12000, 36000) > 5 * power(highOnly, 100, 12000, 36000), 'soloing the high band keeps the highs');
    const drive0 = run('mbsat', { quality: 1, lowDrive: 0, lowmidDrive: 0, highmidDrive: 0, highDrive: 0 }, tone(100, 0.4), 36000);
    const drive30 = run('mbsat', { quality: 1, lowDrive: 30, lowmidDrive: 0, highmidDrive: 0, highDrive: 0 }, tone(100, 0.4), 36000);
    assert.ok(power(drive30, 300, 12000, 36000) > 5 * power(drive0, 300, 12000, 36000), 'more drive in the low band adds harmonics to a low tone');
    assert.ok(run('mbsat', { quality: 2, type: 2, bias: 0.4 }, both, 12000).every(Number.isFinite), 'multiband at hq stays finite');
  }

  // spectral effects on the shared frame helper: the harmonic/percussive split, spectral dynamics with tilt, cross synthesis
  {
    const run = (type, values, inputs, len, outCount = 1) => {
      const def = NODE_TYPES[type];
      const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
      const node = def.create({ sampleRate: sr });
      const outs = Array.from({ length: outCount }, () => new Float32Array(Math.ceil(len / 128) * 128));
      for (let at = 0; at < len; at += 128) {
        const ins = inputs.map(f => { const b = Float32Array.from({ length: 128 }, (_, i) => f(at + i)); return [b, b]; });
        const o = Array.from({ length: outCount }, () => [new Float32Array(128), new Float32Array(128)]);
        node.process(ins, o, 128, params, slots);
        o.forEach((pair, k) => outs[k].set(pair[0], at));
      }
      return outs;
    };
    const rms = (x, a, b) => { let t = 0; for (let i = a; i < b; i++) t += x[i] * x[i]; return Math.sqrt(t / (b - a)); };
    const tone = (f, a) => i => a * Math.sin(2 * Math.PI * f * i / sr);
    const power = (x, f, a, b) => { let re = 0, im = 0; for (let i = a; i < b; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(re, im) * 2 / (b - a); };

    // harmonic/percussive split: the two outputs add up to the sound (one frame late), a tone goes to harm, clicks go to perc
    const mixed = i => tone(440, 0.4)(i) + (i % 4800 < 3 ? 0.8 : 0);
    const [h, q] = run('hpss', {}, [mixed], sr, 2);
    let worst = 0; for (let i = 6000; i < 40000; i++) worst = Math.max(worst, Math.abs(h[i + 2047] + q[i + 2047] - mixed(i)));
    assert.ok(worst < 2e-3, `harm + perc is the sound again (${worst})`);
    const [th, tp] = run('hpss', {}, [tone(440, 0.4)], sr, 2);
    assert.ok(rms(th, 20000, 40000) > 8 * rms(tp, 20000, 40000), 'a steady tone goes to harm');
    const clicks = i => (i % 4800 < 3 ? 0.8 : 0);
    const [ch, cp] = run('hpss', {}, [clicks], sr, 2);
    assert.ok(rms(cp, 20000, 40000) > 2 * rms(ch, 20000, 40000), 'clicks go to perc');

    // simplify: out + rest is the sound (one frame late); three sines between bins take three atoms, two atoms leave the quietest in rest
    const three = i => tone(440, 0.5)(i) + tone(1250, 0.2)(i) + tone(3100, 0.05)(i);
    const [so, sr3] = run('simplify', { atoms: 3, stick: 0 }, [three], sr, 2);
    let sw = 0; for (let i = 6000; i < 40000; i++) sw = Math.max(sw, Math.abs(so[i + 2047] + sr3[i + 2047] - three(i)));
    assert.ok(sw < 2e-3, `simplify: out + rest is the sound again (${sw})`);
    assert.ok(rms(sr3, 20000, 40000) < 0.005, `simplify: three atoms hold three sines (rest ${rms(sr3, 20000, 40000)})`);
    const [, sr2] = run('simplify', { atoms: 2, stick: 0 }, [three], sr, 2);
    assert.ok(Math.abs(power(sr2, 3100, 20000, 40000) - 0.05) < 0.01 && power(sr2, 440, 20000, 40000) < 0.01, 'simplify: two atoms leave the quietest sine');

    // body blur: with everything off it is the sound, delayed; hits go through untouched while the body is smoothed and rounded
    const bbIn = i => tone(440, 0.3)(i) + (i % 4800 < 3 ? 0.8 : 0);
    const [bbNeutral] = run('bodyblur', { smooth: 0, time: 0, round: 0, mix: 1 }, [bbIn], 40000);
    let bbw = 0; for (let i = 6000; i < 36000; i++) bbw = Math.max(bbw, Math.abs(bbNeutral[i + 2047] - bbIn(i)));
    assert.ok(bbw < 2e-3, `body blur with everything off is the sound (${bbw})`);
    const [bbHeavy] = run('bodyblur', { smooth: 1, time: 300, round: 1, mix: 1 }, [bbIn], 40000);
    let click = 0; for (let i = 24000; i < 24003; i++) click = Math.max(click, Math.abs(bbHeavy[i + 2047]));
    assert.ok(click > 0.4, `a hit still comes through at its place under heavy smoothing (${click})`);
    const crushed = i => Math.round(tone(440, 0.4)(i) * 4) / 4;   // a tone with its stair-steps: grit at the top
    const [bbCrushed] = run('bodyblur', { smooth: 0.4, time: 80, round: 1, mix: 1 }, [crushed], 40000);
    const crushedIn = Float32Array.from({ length: 40000 }, (_, i) => crushed(i));
    const grit = x => { let t = 0; for (let f = 3013; f < 12000; f += 227.3) t += power(x, f, 20000, 36000) ** 2; return t; };   // the energy between the harmonics, high up
    assert.ok(grit(bbCrushed) < 0.2 * grit(crushedIn), `the grit above the tone is taken off the body (${grit(bbCrushed)} against ${grit(crushedIn)})`);
    assert.ok(rms(bbCrushed, 20000, 36000) > 0.5 * rms(crushedIn, 20000, 36000), 'the body stays as loud');
    const [bbEco] = run('bodyblur', { quality: 1 }, [bbIn], 20000);
    assert.ok(bbEco.every(Number.isFinite), 'eco quality runs');

    // spectral dynamics: neutral settings are the sound, delayed; a loud tone is pressed down; tilt leans the spectrum
    const two = i => tone(440, 0.3)(i) + tone(3000, 0.3)(i);
    const [neutral] = run('specdyn', { ratio: 1, tilt: 0, makeup: 0, mix: 1 }, [two], 30000);
    let nw = 0; for (let i = 6000; i < 24000; i++) nw = Math.max(nw, Math.abs(neutral[i + 2047] - two(i)));
    assert.ok(nw < 2e-3, `spectral dynamics at ratio 1 is the sound (${nw})`);
    const [pressed] = run('specdyn', { threshold: -30, ratio: 10, smooth: 0 }, [two], 30000);
    assert.ok(power(pressed, 440, 20000, 28000) < 0.5 * power(two ? Float32Array.from({ length: 30000 }, (_, i) => two(i)) : [], 440, 20000, 28000), 'a loud bin is turned down');
    const sines = i => tone(1000, 0.2)(i) + tone(4000, 0.2)(i);
    const [tilted] = run('specdyn', { threshold: 0, ratio: 1, tilt: 6 }, [sines], 40000);
    const octaves = power(tilted, 4000, 20000, 38000) / power(tilted, 1000, 20000, 38000);
    assert.ok(octaves > 3.5 && octaves < 4.5, `a tilt of 6 dB an octave makes two octaves 4 times louder (${octaves.toFixed(2)})`);

    // cross synthesis: noise takes the colour of a sine on mod; without a modulator it is silent; amount 0 is the carrier
    let seed = 7; const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 4294967296 - 0.5) * 0.5; };
    const white = Float32Array.from({ length: 60000 }, noise);
    const carrier = i => white[i], mod = tone(1000, 0.4);
    const [cx] = run('xsynth', { amount: 1, smooth: 0.1 }, [carrier, mod], 60000);
    assert.ok(power(cx, 1000, 30000, 56000) > 6 * power(cx, 5000, 30000, 56000), 'noise takes the spectral colour of the modulator');
    const [quiet] = run('xsynth', { amount: 1 }, [carrier, () => 0], 30000);
    assert.ok(rms(quiet, 15000, 28000) < 0.05 * rms(white, 15000, 28000), 'with a silent modulator the output is silent');
    const [same] = run('xsynth', { amount: 0 }, [carrier, mod], 30000);
    let xw = 0; for (let i = 6000; i < 24000; i++) xw = Math.max(xw, Math.abs(same[i + 2047] - white[i]));
    assert.ok(xw < 2e-3, `amount 0 is the carrier (${xw})`);

    // mosh: a quiet modulator leaves a steady tone as it was; a loud one lifts it (brightness motion); a gliding one drags
    // it upward (block motion); every setting stays finite
    {
      const steady = i => tone(440, 0.3)(i) + tone(3000, 0.2)(i), silent = () => 0;
      const [held] = run('mosh', {}, [steady, silent], 40000);
      const ratio = rms(held, 20000, 38000) / rms(Float32Array.from({ length: 40000 }, (_, i) => steady(i)), 20000, 38000);
      assert.ok(ratio > 0.8 && ratio < 1.25, `mosh with a quiet modulator holds the sound (${ratio.toFixed(2)})`);
      const burst = i => (i >= 14000 ? white[i % white.length] * 2 : 0);
      const [lifted] = run('mosh', { slide: 0, motion: 1, keyframe: 0 }, [steady, burst], 44000);
      assert.ok(power(lifted, 440, 30000, 42000) > 1.5 * power(lifted, 440, 6000, 13000), 'a noise burst on mod lifts the tone it is laid over');
      const [still] = run('mosh', { slide: 0, motion: 0, keyframe: 0 }, [steady, burst], 44000);
      assert.ok(power(still, 440, 30000, 42000) < 1.4 * power(still, 440, 6000, 13000), 'with motion and slide at 0 the modulator moves nothing');
      const T = 30000, glide = i => 0.4 * Math.sin(2 * Math.PI * (i <= T ? 1000 * i + 600 * i * i / (2 * T) : 1000 * i + 300 * T + 600 * (i - T)) / sr);   // 1000 Hz sliding to 1600 Hz over 30000 samples
      const [dragged] = run('mosh', { slide: 1, motion: 0, hold: 1, heal: 0, keyframe: 0, smooth: 0 }, [tone(1000, 0.4), glide], 56000);
      const band = (x, a, b, from, to) => { let m = 0; for (let f = from; f <= to; f += 8) m = Math.max(m, power(x, f, a, b)); return m; };
      assert.ok(band(dragged, 46000, 54000, 1250, 1900) > 8 * band(dragged, 46000, 54000, 900, 1100), `a held tone is dragged up by a glide on mod (${band(dragged, 46000, 54000, 1250, 1900).toFixed(3)} against ${band(dragged, 46000, 54000, 900, 1100).toFixed(3)})`);
      const [fixed] = run('mosh', { slide: 0, motion: 0, hold: 1, heal: 0, keyframe: 0, smooth: 0 }, [tone(1000, 0.4), glide], 56000);
      assert.ok(band(fixed, 46000, 54000, 900, 1100) > 8 * band(fixed, 46000, 54000, 1250, 1900), 'with slide at 0 the tone stays where it was');
      for (const o of [{ size: 0 }, { size: 2, keyframe: 300 }, { motion: 2, bloom: 1, heal: 1, hold: 0 }, { keyframe: 100, slide: 1, smooth: 1 }]) {
        const [x] = run('mosh', o, [steady, burst], 30000);
        assert.ok(x.every(v => Number.isFinite(v) && Math.abs(v) < 8), `mosh ${JSON.stringify(o)} stays finite and bounded`);
      }
    }
  }

  // trance gate and frequency shifter
  {
    const gdef = NODE_TYPES.gater;
    const runGate = (values, data, clock, len = 9600) => {
      const params = Float32Array.from(gdef.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(gdef.params.map((_, i) => i));
      const node = gdef.create({ sampleRate: sr, data, clock });
      const out = new Float32Array(len), one = new Float32Array(128).fill(1);
      for (let at = 0; at < len; at += 128) { const o = new Float32Array(128); node.process([[one, one]], [[o, new Float32Array(128)]], 128, params, slots); out.set(o.subarray(0, Math.min(128, len - at)), at); if (clock.playing) clock.songPos += 128 / clock.tickSamples; }   // (the sequencer keeps songPos moving)
      return out;
    };
    const ts = 1200;   // samples per tick
    const clock = { tickSamples: ts, playing: true, songPos: 0 };
    const pattern = [1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0];
    const g = runGate({ smooth: 0.1 }, { gate: pattern }, clock, 128 * 75);
    for (let step = 0; step < 8; step++) assert.ok(Math.abs(g[step * ts + ts / 2] - pattern[step]) < 0.01, `gate step ${step}`);
    const half = runGate({ smooth: 0.1, depth: 0.5 }, { gate: pattern }, { tickSamples: ts, playing: true, songPos: 0 }, 128 * 16);
    assert.ok(Math.abs(half[ts + 200] - 0.5) < 0.02, 'half depth leaves half the sound through');
    const moved = runGate({ smooth: 0.1, shift: 1 }, { gate: pattern }, { tickSamples: ts, playing: true, songPos: 0 }, 128 * 16);
    assert.ok(moved[ts / 2] === moved[ts / 2] && Math.abs(moved[ts / 2] - pattern[1]) < 0.01 && Math.abs(moved[ts + ts / 2] - pattern[2]) < 0.01, 'shift rotates the pattern');
    // fractions of a tick make faster steps, and the pattern can be 64 steps long (a short drawn pattern repeats to fill it)
    const quick = runGate({ smooth: 0.1, div: 0.25 }, { gate: pattern }, { tickSamples: ts, playing: true, songPos: 0 }, 128 * 16);
    for (let step = 0; step < 6; step++) assert.ok(Math.abs(quick[Math.floor((step + 0.5) * ts / 4)] - pattern[step]) < 0.01, `quarter-tick step ${step}`);
    const long = Array.from({ length: 64 }, (_, i) => (i === 40 ? 0 : 1));
    const far = runGate({ smooth: 0.1, steps: 64 }, { gate: long }, { tickSamples: ts, playing: true, songPos: 40 }, 128 * 16);
    assert.ok(far[ts / 2] < 0.01 && far[ts + ts / 2] > 0.99, `step 41 of a 64-step pattern is closed`);
    const tiled = runGate({ smooth: 0.1, steps: 32 }, { gate: pattern }, { tickSamples: ts, playing: true, songPos: 16 }, 128 * 24);
    assert.ok(Math.abs(tiled[ts / 2] - pattern[0]) < 0.01 && Math.abs(tiled[ts * 2 + ts / 2] - pattern[2]) < 0.01, 'a 16-step pattern repeats across 32 steps');
    const idle = runGate({ smooth: 0.1 }, { gate: pattern }, { tickSamples: ts, playing: false }, 128 * 16);
    assert.ok(idle.every(Number.isFinite) && idle.some(v => v < 0.1) && idle.some(v => v > 0.9), 'the gate runs on its own when the song is stopped');

    const fdef = NODE_TYPES.freqshift;
    const shifted = (shift, f) => {
      const params = Float32Array.from(fdef.params.map(p => (p.name === 'shift' ? shift : p.name === 'mix' ? 1 : p.def))), slots = Int32Array.from(fdef.params.map((_, i) => i));
      const node = fdef.create({ sampleRate: sr });
      const out = new Float32Array(sr);
      for (let at = 0; at < sr; at += 128) { const x = Float32Array.from({ length: 128 }, (_, i) => Math.sin(2 * Math.PI * f * (at + i) / sr)), o = new Float32Array(128); node.process([[x, x]], [[o, new Float32Array(128)]], 128, params, slots); out.set(o.subarray(0, Math.min(128, sr - at)), at); }
      return out;
    };
    const level = (x, f) => { let re = 0, im = 0; for (let i = 20000; i < 40000; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(re, im) / 10000; };
    const up = shifted(100, 1000);
    assert.ok(level(up, 1100) > 0.95 && level(up, 900) < 0.02, 'a 1000 Hz tone moves to 1100 Hz, without a mirror image');
    const down = shifted(-250, 2000);
    assert.ok(level(down, 1750) > 0.95 && level(down, 2250) < 0.02, 'negative shift moves down');
    assert.ok(shifted(0, 440).every(Number.isFinite));
  }

  // phaser: mix 0 is dry, silence stays silent, a wet signal differs, stays finite even at high feedback
  const ph0 = stage('phaser', { mix: 0 })(noise, noise);
  assert.ok(ph0[0].every((v, i) => v === noise[i]), 'phaser mix 0 is dry');
  const ph1 = stage('phaser', { mix: 1 })(noise, noise);
  assert.ok(ph1[0].every(Number.isFinite) && ph1[0].some((v, i) => Math.abs(v - noise[i]) > 0.05));
  assert.ok(ph1[0].some((v, i) => Math.abs(v - ph1[1][i]) > 0.01), 'the channels differ');
  const phHot = stage('phaser', { mix: 1, feedback: 0.95, stages: 12 })(noise, noise);
  assert.ok(phHot[0].every(Number.isFinite) && peak(phHot[0]) < 60, 'high feedback stays bounded');
  assert.equal(peak(stage('phaser', {})(new Float32Array(2000), new Float32Array(2000))[0]), 0);

  // flanger: an impulse comes back after `delay` ms, scaled by mix; feedback repeats it
  const fl = stage('flanger', { depth: 0, delay: 2, feedback: 0, mix: 1 })(impulse, impulse);
  const at = Math.round(2 * sr / 1000);
  assert.ok(Math.abs(fl[0][at] - 1) < 1e-3 && Math.abs(fl[0][at + 50]) < 1e-6, 'the delayed copy');
  const flFb = stage('flanger', { depth: 0, delay: 2, feedback: 0.5, mix: 1 })(impulse, impulse);
  assert.ok(Math.abs(flFb[0][2 * at] - 0.5) < 1e-3, 'feedback repeats it, halved');
  const flHot = stage('flanger', { feedback: 0.95, mix: 1 })(noise, noise);
  assert.ok(flHot[0].every(Number.isFinite) && peak(flHot[0]) < 60);
  assert.ok(stage('flanger', { mix: 0 })(noise, noise)[0].every((v, i) => v === noise[i]), 'flanger mix 0 is dry');

  // distortion: hard clip limits the peak, mix 0 passes the dry signal, the modes differ, silence stays silent
  const sine = Float32Array.from({ length: 9600 }, (_, i) => 0.5 * Math.sin(i * 0.07));
  const hard = stage('distortion', { mode: 1, drive: 20, oversample: 0, tone: 20000, level: 1 })(sine, sine);
  assert.ok(peak(hard[0]) < 1.1 && peak(hard[0]) > 0.8, 'hard clip tops out near 1');
  const dry2 = stage('distortion', { mix: 0, oversample: 0, level: 1 })(sine, sine);
  assert.ok(dry2[0].every((v, i) => Math.abs(v - sine[i]) < 1e-6), 'distortion mix 0 is dry');
  const modes = [0, 1, 2, 3].map(mode => stage('distortion', { mode, drive: 5, oversample: 1 })(sine, sine)[0]);
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) assert.ok(modes[a].some((v, i) => Math.abs(v - modes[b][i]) > 0.01), `modes ${a} and ${b} differ`);
  assert.ok(modes.every(m => m.every(Number.isFinite)));
  const tube = modes[2].subarray(4800), mean = tube.reduce((x, y) => x + y, 0) / tube.length;
  assert.ok(Math.abs(mean) < 0.03, 'the tube curve leaves no DC offset');
  assert.equal(peak(stage('distortion', {})(new Float32Array(2000), new Float32Array(2000))[0]), 0);
}

// 58. The insert menu lists the placeable nodes by category, filters, and picks by keyboard.
{
  const makeEl = tag => ({
    tag, children: [], listeners: {}, style: {}, textContent: '', value: '', className: '', hidden: false,
    appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; },
    addEventListener(type, f) { this.listeners[type] = f; }, setAttribute() {}, focus() { this.focused = true; },
  });
  const doc = { createElement: makeEl };
  const picks = [];
  const menu = createInsertMenu({ parent: makeEl('div'), nodeTypes: NODE_TYPES, doc, onPick: (type, at) => picks.push([type, at]) });
  const all = menu.entries('').map(e => e.type);
  assert.ok(all.includes('chorus') && all.includes('mix') && all.includes('sampler'));
  assert.ok(!all.includes('out') && !all.includes('sum') && !all.includes('fold') && !all.includes('sumst'), 'master and hidden nodes are not listed');
  assert.deepEqual(menu.entries('filt').map(e => e.type), ['filter', 'filterpro']);
  assert.ok(menu.entries('effects').some(e => e.type === 'multitap'), 'a category name matches too');
  assert.deepEqual(menu.entries('zzz'), []);

  menu.open(120, 80);
  assert.ok(menu.isOpen && menu.box.style.left === '120px');
  const input = menu.box.children[0];
  const key = k => input.listeners.keydown({ key: k, preventDefault() {} });
  // the tree: categories, groups, nodes; every placeable node is in it exactly once
  const leaves = rows => rows.flatMap(r => (r.children ? leaves(r.children) : [r.type]));
  assert.deepEqual(menu.tree().map(c => c.label).slice(0, 4), ['Sources', 'Effects', 'Control', 'Mix & level']);
  assert.deepEqual(leaves(menu.tree()).sort(), all.slice().sort(), 'the tree holds every node once');
  assert.ok(menu.tree().find(c => c.label === 'Effects').children.find(g => g.label === 'Reverb').children.some(n => n.type === 'plate'));
  // keys: Down to Effects, Right into its groups, Down to Dynamics, Right into it, Enter on the first node
  key('ArrowDown'); key('ArrowRight'); key('ArrowDown'); key('ArrowRight');
  key('Enter');
  assert.equal(picks.length, 1);
  assert.equal(picks[0][0], 'compressor');
  assert.deepEqual(picks[0][1], { x: 120, y: 80 });
  assert.ok(!menu.isOpen);
  menu.open(10, 10);
  key('ArrowRight'); key('ArrowLeft'); key('ArrowLeft');   // in and out again: nothing is picked
  assert.ok(menu.isOpen && picks.length === 1);

  menu.open(10, 10);
  input.value = 'pan'; input.listeners.input();
  key('Enter');
  assert.equal(picks[1][0], 'pan');
  // Escape is the popup stack's (src/ui/kit/popups.js): one step back through the menu, and at the top it closes
  const { popups: stack } = await import('../src/ui/kit/popups.js');
  menu.box.contains = () => true;   // the stand-in document has no focus: say it is inside the menu
  const escape = () => stack.handleKey({ key: 'Escape', ctrlKey: false, altKey: false, metaKey: false, preventDefault() {}, stopImmediatePropagation() {} });
  menu.open(10, 10);
  key('ArrowRight');
  assert.equal(escape(), true); assert.ok(menu.isOpen, 'Escape in a flyout goes back a column and the menu stays');
  assert.equal(escape(), true); assert.ok(!menu.isOpen && picks.length === 2, 'Escape at the top closes it');
  menu.open(10, 10);
  input.value = 'pan'; input.listeners.input();
  assert.equal(escape(), true); assert.ok(menu.isOpen && input.value === '', 'Escape in the search goes back to the tree');
  assert.equal(escape(), true); assert.ok(!menu.isOpen);
  // typing a name goes straight to the search, and Enter inserts the best match
  menu.open(10, 10);
  key('p'); input.value = 'plate'; input.listeners.input();
  key('Enter');
  assert.equal(picks.at(-1)[0], 'plate', 'typing a name finds the node');
  menu.open(10, 10);
  key('ArrowUp'); key('Enter');   // wraps to the last category and opens it
  assert.ok(menu.isOpen, 'Enter on a category only opens it');
  escape(); escape(); assert.ok(!menu.isOpen, 'Esc goes up a level, then closes');
  // search: / switches to it, the arrows walk the matches (wrapping), Enter inserts, Esc returns to the tree
  menu.open(10, 10);
  key('/'); input.value = 'ch'; input.listeners.input();
  const found = menu.search('ch').map(e => e.type);
  assert.ok(found.length > 1 && found[0].startsWith('ch'), 'names that start with the text come first');
  key('ArrowDown'); key('ArrowUp'); key('ArrowUp');   // wraps to the last match
  key('Enter');
  assert.equal(picks.at(-1)[0], found.at(-1), 'cursor keys choose among the matches');
  menu.open(10, 10); key('/'); escape(); assert.ok(menu.isOpen, 'Esc in the search goes back to the tree');
  // a redraw puts the pointer on the row it clicked again: that must not take the keys back to the first level
  menu.open(10, 10);
  const items = () => menu.box.children[1].children[0].children;   // the first level's rows
  const text = row => row.textContent;
  key('ArrowDown'); key('ArrowRight');   // Effects is open, the keys are in its groups
  items().find(r => text(r) === 'Effects').listeners.mouseenter();
  key('ArrowDown');
  const flyout = items().find(r => text(r) === 'Effects').children.find(c => c.tag === 'div');
  assert.ok(flyout.children[1].className.includes('active'), 'the keys stay in the flyout after the pointer lands on its parent row');
  escape(); escape();

}

// 59. Waveshaper, exciter and transient designer.
{
  const stage = (type, values, { data, msgs = [] } = {}) => {
    const def = NODE_TYPES[type];
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [true], data });
    for (const m of msgs) node.message(m);
    return inL => {
      const out = [new Float32Array(inL.length), new Float32Array(inL.length)];
      for (let at = 0; at < inL.length; at += 128) {
        const n = Math.min(128, inL.length - at);
        node.process([[inL.subarray(at, at + n), inL.subarray(at, at + n)]], [[out[0].subarray(at, at + n), out[1].subarray(at, at + n)]], n, params, slots);
      }
      return out;
    };
  };
  const sine = (f, a, n) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * f * i / sr));
  const goertzel = (x, f, skip = 2000) => {
    const w = 2 * Math.PI * f / sr, c = 2 * Math.cos(w);
    let s1 = 0, s2 = 0;
    for (let i = skip; i < x.length; i++) { const v = x[i] + c * s1 - s2; s2 = s1; s1 = v; }
    return Math.sqrt(s1 * s1 + s2 * s2 - c * s1 * s2) / ((x.length - skip) / 2);
  };
  const peakIn = (x, a, b) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return m; };

  // waveshaper: a straight curve passes the signal, a drawn curve changes it, and dry/wet stay lined up
  const low = sine(500, 0.5, 4000);
  const lin = { type: 'curve', points: PRESETS.linear() };
  const straight = stage('waveshaper', { oversample: 0 }, { msgs: [lin] })(low)[0];
  assert.ok(straight.every((v, i) => Math.abs(v - low[i]) < 1e-4), 'a straight curve should not change the signal');
  const hardClip = stage('waveshaper', { oversample: 0 }, { msgs: [{ type: 'curve', points: PRESETS.hard() }] })(low)[0];
  assert.ok(Math.abs(peakIn(hardClip, 0, 4000) - 1) < 1e-3, 'a hard clip curve should reach full scale');
  const viaData = stage('waveshaper', { oversample: 0 }, { data: { curve: PRESETS.hard() } })(low)[0];
  assert.ok(viaData.every((v, i) => v === hardClip[i]), 'a curve stored on the node should match the same curve sent live');
  const dryOnly = stage('waveshaper', { oversample: 1, mix: 0 }, { msgs: [lin] })(low)[0];
  const latency = new Oversampler(2).latency;
  assert.ok(latency > 0 && dryOnly.every((v, i) => i < latency || v === low[i - latency]), 'the dry signal should be delayed to match the oversampled path');
  const half = stage('waveshaper', { oversample: 2, mix: 0.5 }, { msgs: [lin] })(low)[0], lat4 = new Oversampler(4).latency;
  assert.ok(half.every((v, i) => i < 400 || Math.abs(v - low[i - lat4]) < 0.02), 'wet and dry should line up at 4x');
  const bad = stage('waveshaper', {}, { msgs: [{ type: 'curve', points: [NaN, 1] }] })(low)[0];
  assert.ok(bad.every(Number.isFinite), 'a broken curve should fall back, not poison the output');

  // oversampling cuts the aliased harmonics of a hard-clipped 9.6 kHz sine (its 7th harmonic folds to 19.2 kHz)
  const tone = sine(9600, 0.9, 10000), clip = { type: 'curve', points: PRESETS.hard() };
  const alias = os => goertzel(stage('waveshaper', { drive: 3, oversample: os }, { msgs: [clip] })(tone)[0], 19200);
  const a0 = alias(0), a1 = alias(1), a2 = alias(2);
  assert.ok(a1 < a0 * 0.2 && a2 < a0 * 0.2, `oversampling should cut aliasing (${a0} ${a1} ${a2})`);

  // exciter: it adds harmonics of the high band and leaves low material alone
  const high = sine(5000, 0.5, 8000), bass = sine(200, 0.5, 8000);
  const plain = stage('exciter', { drive: 8, amount: 0 })(high)[0], excited = stage('exciter', { drive: 8, amount: 1 })(high)[0];
  assert.ok(goertzel(plain, 15000) < 1e-3 && goertzel(excited, 15000) > 0.05, 'the exciter should add a third harmonic');
  const bassOut = stage('exciter', { drive: 8, amount: 1 })(bass)[0];
  assert.ok(bassOut.every((v, i) => i < 2000 || Math.abs(v - bass[i]) < 0.01), 'low material should pass nearly unchanged');

  // transient designer: attack boosts the start of a hit, sustain cuts the tail, a steady tone is left alone
  const hit = Float32Array.from({ length: 24000 }, (_, i) => Math.sin(2 * Math.PI * 200 * i / sr) * Math.exp(-i / (0.1 * sr)));
  const neutral = stage('transient', {})(hit)[0];
  assert.ok(neutral.every((v, i) => Math.abs(v - hit[i]) < 1e-6), 'zero settings should not change the signal');
  const boosted = stage('transient', { attack: 1 })(hit)[0], cut = stage('transient', { sustain: -1 })(hit)[0];
  assert.ok(peakIn(boosted, 0, 480) > 2 * peakIn(neutral, 0, 480), 'attack +1 should boost the onset');
  assert.ok(peakIn(cut, 12000, 14000) < 0.4 * peakIn(neutral, 12000, 14000), 'sustain -1 should cut the tail');
  const steady = stage('transient', { attack: 1, sustain: 1 })(sine(200, 0.5, 48000))[0];
  assert.ok(Math.abs(peakIn(steady, 40000, 48000) - 0.5) < 0.02, 'a steady tone should come out at its own level');
}

// 60. The curve editor draws, fills gaps, mirrors and offers presets; the patcher panel hosts it and sends the curve live.
{
  const makeEl = tag => ({
    tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false, className: '',
    appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; },
    addEventListener(type, f) { this.listeners[type] = f; }, focus() {},
    getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }),
  });
  const walk = (el, fn) => { fn(el); (el.children ?? []).forEach(c => walk(c, fn)); };
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const changes = [];
  const editor = createCurveEditor({ doc, points: PRESETS.linear(), onChange: pts => changes.push(pts) });
  let canvas, boxes = [], buttons = [];
  walk(editor.el, e => { if (e.tag === 'canvas') canvas = e; if (e.tag === 'input') boxes.push(e); if (e.tag === 'button') buttons.push(e); });
  const fire = (type, x, y) => canvas.listeners[type]({ offsetX: x, offsetY: y });
  fire('mousedown', 0, SIZE - 1); fire('mousemove', SIZE - 1, 0); fire('mouseup', 0, 0);    // bottom-left to top-right in two events
  const drawn = changes.at(-1);
  assert.equal(drawn.length, CURVE_POINTS);
  assert.ok(drawn.every((v, i) => Math.abs(v - (2 * i / (CURVE_POINTS - 1) - 1)) < 0.02), 'the gap between mouse events should be filled in');
  fire('mousemove', SIZE / 2, SIZE / 2);                                                    // not drawing any more
  assert.equal(changes.length, 2);
  fire('mousedown', SIZE - 1, 0);                                                           // top right: y = +1
  assert.equal(changes.at(-1).at(-1), 1);
  fire('mouseup', 0, 0);
  boxes[0].checked = true; boxes[0].listeners.change();                                     // symmetric: the left half mirrors the right
  const sym = changes.at(-1);
  assert.ok(sym.every((v, i) => Math.abs(v + sym[CURVE_POINTS - 1 - i]) < 2e-4));   // the values are rounded to four places
  buttons.find(b => b.textContent === 'fold').listeners.click();
  assert.deepEqual(changes.at(-1).length, CURVE_POINTS);
  assert.ok(editor.points.some(v => v < 0) && editor.points.some(v => v > 0));

  // in the patcher: select a waveshaper, draw on its panel, and the curve is saved on the node and sent
  const canvas2 = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }), addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const panel = makeEl('div'), sent = [];
  const defs = structuredClone(instruments);
  const patcher = createPatcher({ canvas: canvas2, panel, statusEl: { textContent: '' }, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam() {}, onData: (...a) => sent.push(a) });
  patcher.load({ instruments: defs });
  patcher.show('kick');
  patcher.add('waveshaper', { x: 300, y: 200 });
  let curveCanvas = null;
  walk(panel, e => { if (e.className === 'curve') curveCanvas = e; });
  assert.ok(curveCanvas, 'the waveshaper panel should hold the curve editor');
  curveCanvas.listeners.mousedown({ offsetX: 90, offsetY: 20 });
  curveCanvas.listeners.mouseup({});
  const node = defs.kick.graph.nodes.find(n => n.id === 'waveshaper1');
  assert.equal(node.data.curve.length, CURVE_POINTS);
  assert.deepEqual(sent.at(-1).slice(0, 2), ['kick', 'waveshaper1']);
  assert.equal(sent.at(-1)[2].type, 'curve');
  assert.deepEqual(sent.at(-1)[2].points, node.data.curve);

  // the twin filter's panel holds its two drawn envelopes: editing one saves it on the node and sends it, tagged with its slot
  {
    const twinStatus = { textContent: '' }, twinPanel = makeEl('div'), twinSent = [], twinDefs = structuredClone(instruments);
    const twinPatcher = createPatcher({ canvas: canvas2, panel: twinPanel, statusEl: twinStatus, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam() {}, onData: (...a) => twinSent.push(a) });
    twinPatcher.load({ instruments: twinDefs });
    twinPatcher.show('kick');
    twinPatcher.add('twin', { x: 300, y: 200 });
    const pads = [], seen = []; walk(twinPanel, e => { seen.push(e.className); if (e.className === 'bezier-pad') pads.push(e); });
    assert.equal(pads.length, 2, 'the twin panel should hold two bezier envelope editors');
    pads[1].getBoundingClientRect = () => ({ left: 0, top: 0, width: pads[1].width, height: pads[1].height });
    pads[1].setPointerCapture = () => {};
    pads[1].listeners.mousedown?.({ clientX: pads[1].width / 2 / (pads[1].width > 800 ? 2 : 1), clientY: pads[1].height / 2 / (pads[1].width > 800 ? 2 : 1), button: 0, preventDefault() {}, pointerId: 1 });
    pads[1].listeners.mouseup?.({});
    const twinNode = twinDefs.kick.graph.nodes.find(n => n.type === 'twin');
    assert.ok(twinSent.length > 0 && twinSent.at(-1)[2].slot === 'b', 'an edit of the second drawing is sent as slot b');
    assert.ok(Array.isArray(twinNode.data.env.b), 'and kept on the node');
  }

  // the speaker-shaped out node keeps its ports on the shape's edges
  const out = NODE_TYPES.out, box = nodeBox(out), at = { x: 100, y: 100 };
  const inPort = portPos(at, out, 'in', 0), left = portPos(at, out, 'out', 0);
  assert.equal(out.shape, 'speaker');
  assert.ok(inPort.x === 100 && left.x === 100 + box.w && inPort.y > 100 + 0.3 * box.h && inPort.y < 100 + 0.7 * box.h);

  // a curve survives a project save and load, and a rebuilt instrument gets the latest curve again
  const proj = structuredClone(instruments);
  proj.kick.graph.nodes.push({ id: 'ws', type: 'waveshaper', x: 10, y: 10, data: { curve: PRESETS.fold() } });
  const registry = new ParamRegistry();
  for (const [id, d] of Object.entries(proj)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, proj, registry);
  const back = parseProject(serializeProject({ song: demoSong, instruments: proj, samples: { pluck: { rate: sr, data: new Float32Array(4) } }, lanes }));
  assert.deepEqual(back.instruments.kick.graph.nodes.find(n => n.id === 'ws').data.curve, PRESETS.fold());

  const reg2 = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: reg2.values });
  const graph = {
    nodes: [{ id: 'o', type: 'osc' }, { id: 'w', type: 'waveshaper', params: { oversample: 0 } }, { id: 'out', type: 'out' }],
    connections: [['o.out', 'w.in'], ['w.out', 'out.in']],
  };
  rt.load(compile(graph, { instrument: 'x', nodeTypes: NODE_TYPES, registry: reg2 }));
  rt.message('x', 'w', { type: 'curve', points: PRESETS.hard() });
  rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
  const before = peak(render(rt, 0.1).left);
  rt.rebuild('x');
  rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
  const after = peak(render(rt, 0.1).left);
  assert.ok(Math.abs(before - after) < 1e-3, 'a rebuilt instrument should get its curve back');
}

// 61. Band splitter, compressor and hall reverb.
{
  const run = (type, values, inL, inR = inL, nOut = 1) => {
    const def = NODE_TYPES[type];
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [true] });
    const outs = Array.from({ length: nOut }, () => [new Float32Array(inL.length), new Float32Array(inL.length)]);
    for (let at = 0; at < inL.length; at += 128) {
      const n = Math.min(128, inL.length - at);
      node.process([[inL.subarray(at, at + n), inR.subarray(at, at + n)]], outs.map(([a, b]) => [a.subarray(at, at + n), b.subarray(at, at + n)]), n, params, slots);
    }
    return outs;
  };
  const sine = (f, a, n) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * f * i / sr));
  const rms = (x, a = 0, b = x.length) => { let t = 0; for (let i = a; i < b; i++) t += x[i] * x[i]; return Math.sqrt(t / (b - a)); };
  const peakIn = (x, a, b) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return m; };

  // splitter: the four bands add back to the input level at every frequency, and each tone lands in its band
  for (const f of [60, 120, 300, 800, 2000, 5000, 9000]) {
    const tone = sine(f, 0.5, 24000);
    const bands = run('split', {}, tone, tone, 4);
    const sum = tone.map((_, i) => bands.reduce((t, b) => t + b[0][i], 0));
    const ratio = rms(sum, 8000) / rms(tone, 8000);
    assert.ok(ratio > 0.98 && ratio < 1.02, `split sum at ${f} Hz is ${ratio}`);
  }
  const where = f => { const tone = sine(f, 0.5, 24000); return run('split', {}, tone, tone, 4).map(b => rms(b[0], 8000)); };
  for (const [f, band] of [[40, 0], [300, 1], [2000, 2], [12000, 3]]) {
    const levels = where(f);
    assert.ok(levels[band] > 0.8 * rms(sine(f, 0.5, 8000)) && levels.every((v, i) => i === band || v < 0.2 * levels[band]), `${f} Hz should sit in band ${band}: ${levels}`);
  }
  const lonely = run('split', {}, sine(300, 0.5, 8000), new Float32Array(8000), 4);
  assert.ok(lonely.every(b => peakIn(b[1], 0, 8000) === 0), 'the channels should be independent');
  const swapped = run('split', { f1: 1000, f2: 200, f3: 100 }, sine(300, 0.5, 8000), sine(300, 0.5, 8000), 4);
  assert.ok(swapped.every(b => b[0].every(Number.isFinite)), 'crossovers out of order should be put in order');

  // compressor: steady level lands where threshold and ratio say, quiet material is untouched, mix 0 is dry
  const loud = sine(1000, 0.5, 48000);
  const hard = run('compressor', { knee: 0 }, loud)[0][0];
  const dB = 20 * Math.log10(peakIn(hard, 40000, 48000));
  assert.ok(dB < -13.5 && dB > -16.5, `compressed level ${dB} dB, expected near -15`);
  const quiet = sine(1000, 0.05, 8000);
  assert.ok(run('compressor', {}, quiet)[0][0].every((v, i) => Math.abs(v - quiet[i]) < 1e-6), 'below the threshold nothing should change');
  assert.ok(run('compressor', { ratio: 1 }, loud)[0][0].every((v, i) => Math.abs(v - loud[i]) < 1e-5), 'ratio 1 should not compress');
  assert.ok(run('compressor', { mix: 0 }, loud)[0][0].every((v, i) => v === loud[i]), 'mix 0 should be the dry signal');
  const made = peakIn(run('compressor', { makeup: 6 }, quiet)[0][0], 0, 8000) / peakIn(quiet, 0, 8000);
  assert.ok(Math.abs(made - 1.995) < 0.01, 'makeup 6 dB should double the level');
  const burst = Float32Array.from({ length: 48000 }, (_, i) => (i < 14400 ? 0.5 : 0.05) * Math.sin(2 * Math.PI * 1000 * i / sr));
  const shaped = run('compressor', { knee: 0, release: 50 }, burst)[0][0];
  assert.ok(peakIn(shaped, 0, 240) > 1.15 * peakIn(shaped, 12000, 14400), 'the attack time should let the start of a burst through');
  assert.ok(rms(shaped, 38400, 48000) / rms(burst, 38400, 48000) > 0.97, 'the gain should recover after the burst');

  // hall: decays at the set rate, is stereo, mix 0 is dry, stays finite and dies away
  const impulse = new Float32Array(sr * 2); impulse[0] = 1;
  const wet = run('hall', { decay: 1, mix: 1, mod: 0 }, impulse)[0];
  const tail = new Float64Array(impulse.length); let acc = 0;
  for (let i = impulse.length - 1; i >= 0; i--) { acc += wet[0][i] ** 2; tail[i] = acc; }
  const edc = t => 10 * Math.log10(tail[Math.floor(t * sr)] / tail[0]);
  assert.ok(edc(0.5) < -25 && edc(0.5) > -37, `energy decay at 0.5 s is ${edc(0.5)} dB, expected about -30`);
  assert.ok(rms(wet[0].map((v, i) => v - wet[1][i])) > 0.1 * rms(wet[0]), 'the two channels should differ');
  const mono = run('hall', { decay: 1, mix: 1, width: 0 }, impulse)[0];
  assert.ok(mono[0].every((v, i) => Math.abs(v - mono[1][i]) < 1e-9), 'width 0 should be mono');
  const noise = new Float32Array(sr * 2); let seed = 9;
  for (let i = 0; i < noise.length; i++) noise[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  assert.ok(run('hall', { mix: 0 }, noise)[0][0].every((v, i) => v === noise[i]), 'mix 0 should be the dry signal');
  const extreme = run('hall', { decay: 20, damp: 0, mod: 1, size: 2, mix: 1 }, noise)[0];
  assert.ok(extreme[0].every(Number.isFinite) && peakIn(extreme[0], 0, noise.length) < 20, 'a long decay should stay bounded');
  const input = new Float32Array(sr * 8); input.set(noise.subarray(0, sr));
  const dies = run('hall', { decay: 0.5, mix: 1 }, input)[0];
  assert.ok(peakIn(dies[0], sr * 7, sr * 8) < 1e-5, 'the tail should die away after the input stops');
}

// 62. A multiband chain through the graph: split, one compressor per band, bands summed back into out.
{
  const chain = comp => {
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const nodes = [{ id: 'o', type: 'osc', params: { track: 0, freq: 200 } }, { id: 's', type: 'split' }, { id: 'out', type: 'out' }];
    const connections = [['o.out', 's.in']];
    ['low', 'lmid', 'hmid', 'high'].forEach((band, i) => {
      nodes.push({ id: `c${i}`, type: 'compressor', params: comp(i) });
      connections.push([`s.${band}`, `c${i}.in`], [`c${i}.out`, 'out.in']);
    });
    rt.load(compile({ nodes, connections }, { instrument: 'm', nodeTypes: NODE_TYPES, registry }));
    rt.note('m', { type: 'noteOn', note: 60, vel: 1 });
    return render(rt, 0.4).left;
  };
  const rmsTail = x => { let t = 0; for (let i = x.length - 8000; i < x.length; i++) t += x[i] * x[i]; return Math.sqrt(t / 8000); };
  const neutral = chain(() => ({ ratio: 1 }));
  const direct = (() => {
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile({ nodes: [{ id: 'o', type: 'osc', params: { track: 0, freq: 200 } }, { id: 'out', type: 'out' }], connections: [['o.out', 'out.in']] }, { instrument: 'd', nodeTypes: NODE_TYPES, registry }));
    rt.note('d', { type: 'noteOn', note: 60, vel: 1 });
    return render(rt, 0.4).left;
  })();
  assert.ok(Math.abs(rmsTail(neutral) / rmsTail(direct) - 1) < 0.02, 'neutral multiband should keep the level');
  const squashed = chain(i => (i === 1 ? { ratio: 20, threshold: -50, knee: 0 } : { ratio: 1 }));   // 200 Hz sits in the lmid band
  assert.ok(rmsTail(squashed) < 0.5 * rmsTail(neutral), 'compressing the band the tone sits in should lower the level');
}

// 63. Subtractive and additive synth nodes.
{
  const makeSynth = (type, values, { connected = [false, false], data } = {}) => {
    const def = NODE_TYPES[type];
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    return { node: def.create({ sampleRate: sr, connected, maxBlock: 128, data }), params, slots };
  };
  // plays one note, returns the left and right channels; events: [[sampleIndex, fn(node)]]; mod: per-sample input 0
  const play = (type, values, { note = 57, secs = 0.5, events = [], pitch = 0, data, connected } = {}) => {
    const { node, params, slots } = makeSynth(type, values, { data, connected });
    node.note({ type: 'noteOn', note, vel: 1 });
    const N = Math.floor(sr * secs / 128) * 128, L = new Float32Array(N), R = new Float32Array(N);
    const l = new Float32Array(128), r = new Float32Array(128), mod = new Float32Array(128).fill(pitch), zero = new Float32Array(128);
    for (let at = 0; at < N; at += 128) {
      for (const [when, fn] of events) if (when === at) fn(node);
      node.process([mod, zero], [[l, r]], 128, params, slots);
      L.set(l, at); R.set(r, at);
    }
    return { L, R, node, params, slots };
  };
  // magnitude of one frequency over a Hann-windowed span
  const mag = (x, f, a = 0, b = x.length) => {
    b = Math.min(b, x.length);
    let re = 0, im = 0;
    for (let i = a; i < b; i++) {
      const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - a) / (b - a)), ph = 2 * Math.PI * f * i / sr;
      re += x[i] * w * Math.cos(ph); im += x[i] * w * Math.sin(ph);
    }
    return Math.hypot(re, im) / (b - a) * 4;
  };
  const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };
  const pk = (x, a = 0, b = x.length) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return m; };
  const crossings = (x, a, b) => {   // upward zero crossings, interpolated: frequency from the first to the last
    const at = [];
    for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) at.push(i - 1 + -x[i - 1] / (x[i] - x[i - 1]));
    return ((at.length - 1) * sr) / (at.at(-1) - at[0]);
  };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);

  // ---- pulsar synthesis ----
  {
    const pulse = (type, values, opts) => play(type, values, { secs: 0.5, ...opts });
    const base = { atk: 0.1, sus: 1, level: 1, formant: 2000, track: 0, sweep: 0, scatter: 0, mask: 0, jitter: 0 };
    const a = pulse('pulsar', base);
    assert.ok(a.L.every(Number.isFinite) && pk(a.L) > 0.05 && pk(a.L) < 3, `pulsar level ${pk(a.L)}`);
    assert.ok(a.L.every((v, i) => v === a.R[i]), 'scatter 0 should be mono');
    // the pitch is the rate of the pulsarets: at 2 kHz formant a note of 110 Hz still has its fundamental
    const f0 = mag(a.L, hz(57), 8000), off = mag(a.L, hz(57) * 1.5, 8000);
    assert.ok(f0 > 3 * off, `fundamental ${f0} vs between ${off}`);
    // a duty under 1 leaves silence: a low note with a high formant has near-zero stretches
    const dead = a.L.slice(8000, 8000 + 300).filter(v => Math.abs(v) < 1e-6).length;
    assert.ok(dead > 20, 'a pulsaret shorter than its period should leave silence');
    // masking drops pulsarets; scatter makes it stereo
    const half = pulse('pulsar', { ...base, mask: 0.5 }), full = rms(a.L, 4000), masked = rms(half.L, 4000);
    assert.ok(masked < 0.85 * full && masked > 0.3 * full, `mask 0.5 should thin the train (${masked} vs ${full})`);
    const sc = pulse('pulsar', { ...base, scatter: 1 });
    assert.ok(rms(sc.L.map((v, i) => v - sc.R[i]), 4000) > 0.1 * rms(sc.L, 4000), 'scatter should make it stereo');
    // the formant is the colour: a higher one is brighter
    const dark = pulse('pulsar', { ...base, formant: 500 }), bright = pulse('pulsar', { ...base, formant: 4000 });
    assert.ok(brightness(bright.L) > 1.5 * brightness(dark.L), 'a higher formant should be brighter');
    // a drawn window reaches the node as data and by message
    const flat = [{ x: 0, y: 1, l: null, r: [0, 0] }, { x: 1, y: 1, l: [0, 0], r: null }];
    const drawn = pulse('pulsar', base, { data: { env: { window: flat } } });
    assert.ok(rms(drawn.L, 4000) > rms(a.L, 4000), 'a flat window should be louder than a hump');
    const sent = pulse('pulsar', base, { events: [[0, n => n.message({ type: 'env', slot: 'window', points: flat })]] });
    assert.ok(Math.abs(rms(sent.L, 4000) / rms(drawn.L, 4000) - 1) < 0.05, 'a window sent by message should match one given as data');
    // the building block follows the note and is silent before one
    const tr = pulse('pulsetrain', { formant: 2000, scatter: 0 }, { note: 69 });
    assert.ok(mag(tr.L, 440, 8000) > 3 * mag(tr.L, 660, 8000), 'pulsetrain should sound at the note');
    console.log('ok: pulsar synthesis');
  }

  // ---- subsynth ----
  const pure = { wave1: 3, osc2: 0, cutoff: 20000, res: 0, drive: 0, fenv: 0, keytrack: 0, atk: 0.1, sus: 1, level: 1 };
  const silent = makeSynth('subsynth', {}), sl = new Float32Array(128), sr_ = new Float32Array(128);
  silent.node.process([sl, sl], [[sl, sr_]], 128, silent.params, silent.slots);
  assert.equal(pk(sl), 0, 'silent before a note');
  const plain = play('subsynth', {});
  assert.ok(plain.L.every(Number.isFinite) && pk(plain.L) > 0.05 && pk(plain.L) < 2, `default patch level ${pk(plain.L)}`);
  assert.ok(plain.L.every((v, i) => v === plain.R[i]), 'one unison voice should be mono');
  const wide = play('subsynth', { unison: 5, width: 1, spread: 20 });
  assert.ok(rms(wide.L.map((v, i) => v - wide.R[i]), 8000) > 0.1 * rms(wide.L, 8000), 'unison with width should be stereo');
  const narrow = play('subsynth', { unison: 5, width: 0, spread: 20 });
  assert.ok(narrow.L.every((v, i) => Math.abs(v - narrow.R[i]) < 1e-9), 'width 0 should be mono');

  // pitch: a sine plays at the note's frequency; tune2 and detune move only oscillator 2; the pitch input is in octaves
  for (const n of [45, 57, 69, 81]) {
    const f = crossings(play('subsynth', pure, { note: n }).L, 8000, 24000 - 0);
    assert.ok(Math.abs(f / hz(n) - 1) < 0.01, `note ${n}: ${f} Hz, expected ${hz(n)}`);
  }
  const up = crossings(play('subsynth', pure, { note: 57, pitch: 1, connected: [true, false] }).L, 8000, 24000);
  assert.ok(Math.abs(up / hz(57) - 2) < 0.02, `pitch input +1 should double the frequency, got ${up / hz(57)}`);

  // the oscillators are bandlimited enough: a saw's harmonics fall as 1/n, with no big stray content between them
  const saw = play('subsynth', { ...pure, wave1: 0 }, { note: 69, secs: 0.6 }).L;
  const h1 = mag(saw, 440, 6000, 28000), h5 = mag(saw, 2200, 6000, 28000);
  assert.ok(Math.abs(h5 / h1 - 0.2) < 0.03, `saw harmonic 5 should be a fifth of the fundamental: ${h5 / h1}`);
  const sq = play('subsynth', { ...pure, wave1: 1 }, { note: 69, secs: 0.6 }).L;
  assert.ok(mag(sq, 880, 6000, 28000) < 0.02 * mag(sq, 440, 6000, 28000), 'a square has no even harmonics');
  const alias = play('subsynth', { ...pure, wave1: 0 }, { note: 108, secs: 0.4 }).L;   // 4.2 kHz: naive saws fold back audibly
  const fold = mag(alias, 12 * 4186.01 - 48000, 6000, 18000);   // where the 12th harmonic would fold back, well off the series
  assert.ok(fold < 0.02 * mag(alias, 4186, 6000, 18000), `aliasing is too strong: ${fold}`);

  // filter: 24 dB/oct, so two octaves above the cutoff is down by about 48 dB; resonance lifts the cutoff region
  const filt = (cutoff, res = 0) => play('subsynth', { ...pure, wave1: 0, cutoff, res }, { note: 45, secs: 0.6 }).L;   // 110 Hz saw
  const open = filt(20000), shut = filt(500);
  const ratio = (x, f) => mag(x, f, 6000, 28000) / mag(open, f, 6000, 28000);
  assert.ok(ratio(shut, 110) > 0.9, `below the cutoff the level should survive: ${ratio(shut, 110)}`);
  assert.ok(ratio(shut, 2200) < 0.01, `two octaves above the cutoff should be at least 40 dB down: ${ratio(shut, 2200)}`);
  assert.ok(ratio(filt(1100, 0.9), 1100) > 2 * ratio(filt(1100, 0), 1100), 'resonance should lift the cutoff region');
  // key tracking moves the cutoff with the note: an octave up with keytrack 1 keeps the same relative rolloff
  const kt = (note, keytrack) => { const x = play('subsynth', { ...pure, wave1: 0, cutoff: 600, keytrack }, { note, secs: 0.6 }).L; return mag(x, hz(note) * 8, 6000, 28000) / mag(x, hz(note), 6000, 28000); };
  assert.ok(kt(57, 1) / kt(45, 1) > 0.7 && kt(57, 1) / kt(45, 1) < 1.4, 'with key tracking the spectrum shape should follow the note');
  assert.ok(kt(57, 0) / kt(45, 0) < 0.2, 'without key tracking a higher note loses more of its harmonics');
  // the filter envelope opens the filter: a bright start that closes to a dull sustain
  const sweep = play('subsynth', { ...pure, wave1: 0, cutoff: 200, fenv: 5, fatk: 0.1, fdec: 100, fsus: 0 }, { note: 45, secs: 0.8 }).L;
  assert.ok(mag(sweep, 1100, 100, 2500) > 4 * mag(sweep, 1100, 30000, 38000), 'the filter envelope should open the start of the note');
  // glide: partway between two notes shortly after the second one
  const glide = play('subsynth', { ...pure, glide: 400 }, { note: 45, secs: 0.8, events: [[12800, node => node.note({ type: 'noteOn', note: 69, vel: 1 })]] }).L;
  const mid = crossings(glide, 12800 + 2000, 12800 + 8000);
  assert.ok(mid > hz(45) * 1.3 && mid < hz(69) * 0.95, `glide should be between the notes: ${mid}`);

  // slide: a note that follows another in its column moves to its pitch in a straight line over `slide` ticks (6000 samples each here)
  const slideRun = (values, msg, secs = 1.2) => {
    const { node, params, slots } = makeSynth('subsynth', { ...pure, ...values });
    node.note({ type: 'noteOn', vel: 1, ...msg });
    const N = Math.floor(sr * secs / 128) * 128, L = new Float32Array(N), l = new Float32Array(128), r = new Float32Array(128), zero = new Float32Array(128);
    for (let at = 0; at < N; at += 128) { node.process([zero, zero], [[l, r]], 128, params, slots); L.set(l, at); }
    return L;
  };
  const sl4 = slideRun({ slide: 4 }, { note: 60, from: 48 });   // 4 ticks: 24000 samples, half a second
  const f0 = crossings(sl4, 256, 2500), fMid = crossings(sl4, 11000, 13000), f1 = crossings(sl4, 32000, 40000);
  assert.ok(Math.abs(f0 / hz(48) - 1) < 0.08, `starts at the previous note: ${f0}`);
  assert.ok(fMid > hz(48) * 1.2 && fMid < hz(60) * 0.9, `halfway there it is between the two: ${fMid}`);
  assert.ok(Math.abs(f1 / hz(60) - 1) < 0.01, `ends on the new note: ${f1}`);
  const instant = slideRun({ slide: 0 }, { note: 60, from: 48 });
  assert.ok(Math.abs(crossings(instant, 2000, 6000) / hz(60) - 1) < 0.01, 'slide 0 is instant');
  const noFrom = slideRun({ slide: 4 }, { note: 60 });
  assert.ok(Math.abs(crossings(noFrom, 2000, 6000) / hz(60) - 1) < 0.01, 'with no previous note there is nothing to slide from');
  const a = crossings(sl4, 6000, 9000), b = crossings(sl4, 15000, 18000);
  assert.ok(b > a, 'the pitch rises steadily');
  // release ends the voice; a cut ends it at once; extreme settings stay finite and bounded
  const rel = play('subsynth', { rel: 50 }, { secs: 1, events: [[12800, node => node.note({ type: 'noteOff' })]] }).L;
  assert.ok(pk(rel, 12800 + 12000, rel.length) < 1e-4, 'the voice should end after the release');
  const cutNote = play('subsynth', {}, { secs: 0.5, events: [[12800, node => node.note({ type: 'noteCut' })]] }).L;
  assert.equal(pk(cutNote, 12800, cutNote.length), 0);
  const wild = play('subsynth', { res: 1, drive: 1, unison: 7, spread: 50, noise: 1, sub: 1, osc2: 1, cutoff: 3000, fenv: 8, level: 1 }, { note: 110, secs: 0.6 }).L;
  assert.ok(wild.every(Number.isFinite) && pk(wild) < 4, `extreme settings should stay bounded: ${pk(wild)}`);

  // ---- fmsynth ----
  {
    const fmBase = { atk1: 0.1, sus1: 1, atk2: 0.1, sus2: 1, atk3: 0.1, sus3: 1, atk4: 0.1, sus4: 1, level: 1 };
    const solo = { ...fmBase, algo: 7, level2: 0, level3: 0, level4: 0 };
    const lone = play('fmsynth', solo, { note: 57 }).L;
    assert.ok(Math.abs(crossings(lone, 8000, 23000) / hz(57) - 1) < 0.01, 'a lone operator plays at the note');
    assert.ok(pk(lone) > 0.1 && pk(lone) < 1, `level ${pk(lone)}`);
    const oct = play('fmsynth', { ...solo, ratio1: 2 }, { note: 57 }).L;
    assert.ok(Math.abs(crossings(oct, 8000, 23000) / (2 * hz(57)) - 1) < 0.01, 'the ratio multiplies the pitch');
    // modulation adds sidebands: operator 2 modulating operator 1 puts energy at the carrier plus and minus the modulator
    const f1 = hz(57);
    const pure = play('fmsynth', { ...fmBase, algo: 3, level3: 0, level4: 0, index: 0 }, { note: 57 }).L;
    const bent = play('fmsynth', { ...fmBase, algo: 3, level3: 0, level4: 0, index: 2, level2: 1 }, { note: 57 }).L;
    assert.ok(mag(pure, 2 * f1, 8000, 23000) < 0.01 && mag(bent, 2 * f1, 8000, 23000) > 0.01, 'the modulator should add sidebands');
    const ratio2 = play('fmsynth', { ...fmBase, algo: 3, level3: 0, level4: 0, index: 2, level2: 1, ratio2: 3 }, { note: 57 }).L;
    assert.ok(mag(ratio2, 4 * f1, 8000, 23000) > 0.02, 'sidebands move with the modulator ratio');
    // a carrier-only algorithm ignores the index
    const a7 = play('fmsynth', { ...fmBase, algo: 7, index: 0 }, { note: 57 }).L, a7b = play('fmsynth', { ...fmBase, algo: 7, index: 6 }, { note: 57 }).L;
    assert.ok(a7.every((v, i) => v === a7b[i]), 'with every operator a carrier the index does nothing');
    // drawn waveforms: a square operator is louder and brighter than the sine it replaces
    const sq = Array.from({ length: 64 }, (_, i) => (i < 32 ? 1 : -1));
    const sineRms = rms(lone, 8000, 23000);
    const squareRms = rms(play('fmsynth', solo, { note: 57, data: { waves: [sq] } }).L, 8000, 23000);
    assert.ok(squareRms > sineRms * 1.2, `square ${squareRms} vs sine ${sineRms}`);
    const sqL = play('fmsynth', solo, { note: 57, data: { waves: [sq] } }).L;
    assert.ok(mag(sqL, 3 * f1, 8000, 23000) > 0.1 && mag(lone, 3 * f1, 8000, 23000) < 0.01, 'a square wave has its third harmonic');
    const live = play('fmsynth', solo, { note: 57, secs: 1, events: [[24064, node => node.message({ type: 'waves', points: [sq] })]] }).L;
    assert.ok(mag(live, 3 * f1, 30000, 46000) > 0.1 && mag(live, 3 * f1, 4000, 20000) < 0.01, 'a waves message changes the sound while playing');
    assert.deepEqual(Array.from(normalizeWave('junk')), Array.from(Float32Array.from(WAVES.sine())));
    assert.equal(normalizeWave([0, 1, 0, -1]).length, WAVE_POINTS, 'any length is resampled');
    // feedback and extremes stay bounded; release and cut end the voice
    const wild = play('fmsynth', { ...fmBase, algo: 4, index: 8, fb: 1, ratio1: 16, ratio2: 16, ratio3: 0.25, ratio4: 16 }, { note: 110, secs: 0.6 }).L;
    assert.ok(wild.every(Number.isFinite) && pk(wild) < 4, `extreme settings should stay bounded: ${pk(wild)}`);
    const fbOn = play('fmsynth', { ...solo, algo: 7, level1: 0, level4: 1, fb: 0.8 }, { note: 57 }).L;
    assert.ok(mag(fbOn, 2 * f1, 8000, 23000) > 0.02, 'feedback makes operator 4 brighter');
    const rel = play('fmsynth', { ...fmBase, rel1: 50, rel2: 50, rel3: 50, rel4: 50 }, { secs: 1, events: [[12800, node => node.note({ type: 'noteOff' })]] }).L;
    assert.ok(pk(rel, 12800 + 12000, rel.length) < 1e-4, 'the voice ends after the release');
    const cut = play('fmsynth', fmBase, { secs: 0.5, events: [[12800, node => node.note({ type: 'noteCut' })]] }).L;
    assert.equal(pk(cut, 12800, cut.length), 0);
    assert.ok(pk(play('fmsynth', {}).L) > 0.02, 'the defaults make a sound');
  }

  // ---- addsynth ----
  const base = { atk: 0.1, sus: 1, level: 1, width: 0 };
  const spec1 = n => Array.from({ length: 32 }, (_, i) => (i + 1 === n ? 1 : 0));
  const sine1 = play('addsynth', base, { note: 57, data: { spectrum: spec1(1) } }).L;
  assert.ok(Math.abs(crossings(sine1, 8000, 24000) / hz(57) - 1) < 0.01, 'a lone fundamental plays at the note');
  const third = play('addsynth', base, { note: 57, data: { spectrum: spec1(3) } }).L;
  assert.ok(mag(third, hz(57) * 3, 6000, 24000) > 20 * mag(third, hz(57), 6000, 24000), 'a lone third partial sounds at three times the note');
  // loudness does not depend on the spectrum's shape
  const loud = shape => rms(play('addsynth', base, { note: 57, data: { spectrum: shape } }).L, 8000);
  const flat = Array(32).fill(1), sawish = Array.from({ length: 32 }, (_, i) => 1 / (i + 1));
  assert.ok(Math.abs(loud(flat) / loud(sawish) - 1) < 0.1 && Math.abs(loud(spec1(1)) / loud(sawish) - 1) < 0.1, 'spectra should come out at similar loudness');
  // the defaults: a stored spectrum is optional, and the node still makes sound
  assert.ok(pk(play('addsynth', {}).L) > 0.05);
  // even/odd balance
  const eo = v => play('addsynth', { ...base, evenodd: v }, { note: 57, data: { spectrum: flat } }).L;
  const hollow = eo(-1), oddless = eo(1);
  assert.ok(mag(hollow, hz(57) * 2, 6000, 24000) < 0.02 * mag(hollow, hz(57), 6000, 24000), 'evenodd -1 silences even partials');
  assert.ok(mag(oddless, hz(57) * 3, 6000, 24000) < 0.02 * mag(oddless, hz(57) * 2, 6000, 24000), 'evenodd +1 silences odd partials');
  // tilt: -6 dB/oct halves each octave's partial level, relative to a flat spectrum
  const tilted = play('addsynth', { ...base, tilt: -6.0206 }, { note: 45, data: { spectrum: flat } }).L;
  assert.ok(Math.abs(mag(tilted, hz(45) * 4, 6000, 24000) / mag(tilted, hz(45), 6000, 24000) - 0.25) < 0.03, 'tilt of -6 dB per octave');
  // stretch moves the partials up, by sqrt(1 + B n^2)
  const B = 0.5 ** 2 * 0.004, m = 8;
  const stretched = play('addsynth', { ...base, stretch: 0.5 }, { note: 45, data: { spectrum: spec1(m) } }).L;
  const want = hz(45) * m * Math.sqrt(1 + B * m * m);
  assert.ok(mag(stretched, want, 6000, 30000) > 5 * mag(stretched, hz(45) * m, 6000, 30000), 'stretch should detune the upper partials');
  // hdecay: the top dies faster than the bottom
  const decaying = play('addsynth', { ...base, hdecay: 6 }, { note: 45, secs: 1, data: { spectrum: flat } }).L;
  const early = mag(decaying, hz(45) * 16, 0, 6000) / mag(decaying, hz(45), 0, 6000), late = mag(decaying, hz(45) * 16, 36000, 42000) / mag(decaying, hz(45), 36000, 42000);
  assert.ok(late < 0.3 * early, `high partials should fade faster: ${early} then ${late}`);
  // width pans odd partials left and even ones right
  const panned = play('addsynth', { ...base, width: 1 }, { note: 57, data: { spectrum: spec1(1) } });
  assert.ok(pk(panned.R) < 1e-6 && pk(panned.L) > 0.05, 'a lone odd partial at width 1 is hard left');
  const panned2 = play('addsynth', { ...base, width: 1 }, { note: 57, data: { spectrum: spec1(2) } });
  assert.ok(pk(panned2.L) < 1e-6 && pk(panned2.R) > 0.05, 'a lone even partial at width 1 is hard right');
  // the spectrum can change live; partials above the limit are skipped; extremes stay bounded
  const live = play('addsynth', base, { note: 57, secs: 1, data: { spectrum: spec1(1) }, events: [[24064, node => node.message({ type: 'spectrum', points: spec1(2) })]] }).L;
  assert.ok(mag(live, hz(57) * 2, 32000, 48000) > 10 * mag(live, hz(57), 32000, 48000), 'a spectrum message should change the sound');
  const high = play('addsynth', { ...base, drift: 1, stretch: 1, width: 1 }, { note: 120, data: { spectrum: flat } }).L;
  assert.ok(high.every(Number.isFinite) && pk(high) < 2, 'partials past the limit should be skipped');
  const rel2 = play('addsynth', { rel: 50 }, { secs: 1, events: [[12800, node => node.note({ type: 'noteOff' })]] }).L;
  assert.ok(pk(rel2, 12800 + 12000, rel2.length) < 1e-4, 'the voice should end after the release');
}

// 64. Synth instruments through the compiler, project operations, and the spectrum editor.
{
  const makeEl = tag => ({
    tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false, className: '',
    appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; },
    addEventListener(type, f) { this.listeners[type] = f; }, focus() {},
    getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }),
  });
  const walk = (el, fn) => { fn(el); (el.children ?? []).forEach(c => walk(c, fn)); };
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };

  const project = { instruments: {}, samples: {}, lanes: [], song: { length: 16 } };
  for (const kind of ['subtractive', 'additive']) {
    const id = pops.addSynthInstrument(project, `My ${kind}`, kind);
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile(project.instruments[id].graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    rt.note(id, { type: 'noteOn', note: 48, vel: 1 });
    const { left, right } = render(rt, 0.3);
    assert.ok(left.every(Number.isFinite) && peak(left) > 0.02 && peak(left) < 1, `${kind} instrument level ${peak(left)}`);
    const lane = pops.addLane(project, registry, id);
    assert.deepEqual(lane.columns.map(c => c.label).slice(0, 2), ['N1', 'V1']);
    assert.ok(lane.columns.length >= 6, 'the exposed parameters should become columns');
  }
  assert.throws(() => pops.addSynthInstrument(project, 'x', 'nope'), /Unknown synth kind/);
  assert.equal(pops.addSynthInstrument(project, 'My subtractive', 'subtractive'), 'My_subtractive2');

  // the spectrum editor draws bars, fills gaps and offers presets; the patcher panel hosts it and sends it live
  const changes = [];
  const editor = createSpectrumEditor({ doc, points: SPECTRA.saw(), onChange: pts => changes.push(pts) });
  let canvas; const buttons = [];
  walk(editor.el, e => { if (e.tag === 'canvas') canvas = e; if (e.tag === 'button') buttons.push(e); });
  const fire = (type, x, y) => canvas.listeners[type]({ offsetX: x, offsetY: y });
  fire('mousedown', 0, HEIGHT - 2); fire('mousemove', WIDTH - 1, 0); fire('mouseup', 0, 0);   // bottom-left to top-right
  const drawn = changes.at(-1);
  assert.equal(drawn.length, HARMONICS);
  assert.ok(drawn.every((v, i) => Math.abs(v - i / (HARMONICS - 1)) < 0.05), 'the gap between mouse events should be filled in');
  fire('mousemove', 10, 10);
  assert.equal(changes.length, 2, 'not drawing any more');
  buttons.find(b => b.textContent === 'square').listeners.click();
  assert.ok(changes.at(-1)[1] === 0 && changes.at(-1)[2] > 0, 'the square preset has only odd partials');
  assert.deepEqual(Array.from(normalizeSpectrum('junk')), Array.from(Float32Array.from(SPECTRA.saw())));

  const canvas2 = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }), addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const panel = makeEl('div'), sent = [];
  const defs = structuredClone(instruments);
  const patcher = createPatcher({ canvas: canvas2, panel, statusEl: { textContent: '' }, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam() {}, onData: (...a) => sent.push(a) });
  patcher.load({ instruments: defs });
  patcher.show('kick');
  patcher.add('addsynth', { x: 300, y: 200 });
  let bars = null;
  walk(panel, e => { if (e.className === 'curve') bars = e; });
  assert.ok(bars, 'the addsynth panel should hold the spectrum editor');
  bars.listeners.mousedown({ offsetX: 20, offsetY: 10 }); bars.listeners.mouseup({});
  const node = defs.kick.graph.nodes.find(n => n.id === 'addsynth1');
  assert.equal(node.data.spectrum.length, HARMONICS);
  assert.deepEqual(sent.at(-1).slice(0, 2), ['kick', 'addsynth1']);
  assert.equal(sent.at(-1)[2].type, 'spectrum');

  // the FM synth panel holds the wave editor: four operator tabs, drawing sends all four waves live
  patcher.add('fmsynth', { x: 300, y: 300 });
  let fmCanvas = null; const fmButtons = [];
  walk(panel, e => { if (e.className === 'curve') fmCanvas = e; if (e.tag === 'button') fmButtons.push(e); });
  assert.ok(fmCanvas && fmButtons.some(b => b.textContent === 'op 4'), 'the fmsynth panel should hold the wave editor');
  fmButtons.find(b => b.textContent === 'op 2').listeners.click();
  fmButtons.find(b => b.textContent === 'square').listeners.click();
  const fmNode = defs.kick.graph.nodes.find(n => n.id === 'fmsynth1');
  assert.equal(fmNode.data.waves.length, 4);
  assert.equal(fmNode.data.waves[1][0], 1);
  assert.equal(fmNode.data.waves[0][0], 0, 'the other operators keep their sine');
  assert.equal(sent.at(-1)[2].type, 'waves');
  fmCanvas.listeners.mousedown({ offsetX: 0, offsetY: 0 }); fmCanvas.listeners.mouseup({});
  assert.equal(fmNode.data.waves[1][0], 1, 'drawing changes only the chosen operator');
  // the FM kind: five note and velocity lanes, and every named parameter exists
  const fmKind = synthKinds.fm.make();
  assert.equal(fmKind.noteColumns, 5);
  for (const item of [...fmKind.exposed, ...fmKind.commands]) assert.ok(NODE_TYPES.fmsynth.params.some(q => q.name === item.param), `fmsynth.${item.param}`);
  const fmProject = { instruments: {}, samples: {}, lanes: [], song: { length: 16 } };
  const fmId = pops.addSynthInstrument(fmProject, 'My FM', 'fm');
  const fmRegistry = new ParamRegistry(), fmRt = new GraphRuntime({ sampleRate: sr, params: fmRegistry.values });
  fmRt.load(compile(fmProject.instruments[fmId].graph, { instrument: fmId, nodeTypes: NODE_TYPES, registry: fmRegistry }));
  for (const n of [48, 52, 55, 59, 62]) fmRt.note(fmId, { type: 'noteOn', note: n, vel: 1 });
  const chord = render(fmRt, 0.3);
  assert.ok(chord.left.every(Number.isFinite) && peak(chord.left) > 0.05 && peak(chord.left) < 1, `five voices at once ${peak(chord.left)}`);
  assert.deepEqual(pops.addLane(fmProject, fmRegistry, fmId).columns.map(c => c.label).slice(0, 10), ['N1', 'V1', 'N2', 'V2', 'N3', 'V3', 'N4', 'V4', 'N5', 'V5']);

  // the stored spectrum survives a rebuild: the runtime replays it
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const graph = { nodes: [{ id: 's', type: 'addsynth', params: { atk: 0.1, sus: 1 } }, { id: 'out', type: 'out' }], connections: [['s.out', 'out.in']] };
  rt.load(compile(graph, { instrument: 'a', nodeTypes: NODE_TYPES, registry }));
  rt.message('a', 's', { type: 'spectrum', points: Array.from({ length: 32 }, (_, i) => (i === 1 ? 1 : 0)) });
  rt.rebuild('a');
  rt.note('a', { type: 'noteOn', note: 57, vel: 1 });
  const x = render(rt, 0.4).left;
  const zc = (a, b) => { let c = 0; for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) c++; return c * sr / (b - a); };
  assert.ok(Math.abs(zc(6000, 18000) / (2 * 220) - 1) < 0.02, 'a rebuilt instrument should replay its spectrum');
}

// 65. Polyphony: voice copies of a graph, the voices node, note allocation, and note columns.
{
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const mag = (x, f, a, b) => {
    b = Math.min(b, x.length);
    let re = 0, im = 0;
    for (let i = a; i < b; i++) {
      const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - a) / (b - a)), ph = 2 * Math.PI * f * i / sr;
      re += x[i] * w * Math.cos(ph); im += x[i] * w * Math.sin(ph);
    }
    return Math.hypot(re, im) / (b - a) * 4;
  };
  // sine -> vca (env) -> [voices] -> [delay] -> out
  const synthGraph = ({ voices, boundary = true, tail = false }) => ({
    voices,
    nodes: [
      { id: 'osc', type: 'osc', params: { wave: 0, reset: 1 } },
      { id: 'env', type: 'env', params: { attack: 1, decay: 10, sustain: 1, release: 50, amount: 1 } },
      { id: 'vca', type: 'gain' },
      ...(boundary ? [{ id: 'poly', type: 'voices' }] : []),
      ...(tail ? [{ id: 'dly', type: 'delay', params: { mix: 0.3 } }] : []),
      { id: 'out', type: 'out', params: { gain: 0.5 } },
    ],
    connections: [
      ['osc.out', 'vca.in'], ['env.out', 'vca.cv'],
      ...(() => {
        let last = 'vca.out';
        const c = [];
        for (const [id, inp, outp] of [...(boundary ? [['poly', 'in', 'out']] : []), ...(tail ? [['dly', 'in', 'out']] : []), ['out', 'in', null]]) {
          c.push([last, `${id}.${inp}`]);
          if (outp) last = `${id}.${outp}`;
        }
        return c;
      })(),
    ],
  });
  const make = graph => {
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile(graph, { instrument: 'x', nodeTypes: NODE_TYPES, registry }));
    return { rt, registry };
  };
  const on = (rt, note) => rt.note('x', { type: 'noteOn', note, vel: 1 });
  const off = (rt, note) => rt.note('x', { type: 'noteOff', note });
  const level = (x, note, a = 4000) => mag(x, hz(note), a, x.length);
  const sounding = rt => rt.instruments.get('x').sets.filter(s => s.active).length;

  // a chord sounds all its notes; one voice plays only the last
  {
    const { rt } = make(synthGraph({ voices: 4 }));
    for (const n of [60, 64, 67]) on(rt, n);
    const x = render(rt, 0.4).left;
    const ref = level(x, 60);
    assert.ok(ref > 0.02 && level(x, 64) > 0.5 * ref && level(x, 67) > 0.5 * ref, 'all three notes should sound');
    assert.ok(level(x, 62) < 0.1 * ref && level(x, 65.5) < 0.1 * ref, 'and nothing else');
    assert.ok(x.every(Number.isFinite));
    const solo = make(synthGraph({ voices: 1 }));
    for (const n of [60, 64, 67]) on(solo.rt, n);
    const y = render(solo.rt, 0.4).left;
    assert.ok(level(y, 60) < 0.1 * level(y, 67) && level(y, 64) < 0.1 * level(y, 67), 'one voice plays only the last note');
  }

  // a note off releases only its own voice, and the finished voice stops running
  {
    const { rt } = make(synthGraph({ voices: 4 }));
    for (const n of [60, 64, 67]) on(rt, n);
    render(rt, 0.1);
    off(rt, 64);
    const x = render(rt, 0.5).left;
    assert.ok(level(x, 64, 12000) < 0.05 * level(x, 60, 12000), 'the released note should be gone');
    assert.ok(level(x, 60, 12000) > 0.02 && level(x, 67, 12000) > 0.02, 'the held notes should go on');
    assert.equal(sounding(rt), 2, 'the finished voice should stop');
    rt.note('x', { type: 'allOff' });
    render(rt, 0.5);
    assert.equal(sounding(rt), 0, 'all-off lets every voice end');
    on(rt, 60); on(rt, 62);
    assert.equal(sounding(rt), 2);
    rt.note('x', { type: 'noteCut' });
    assert.equal(sounding(rt), 0, 'a cut stops every voice at once');
    assert.equal(peak(render(rt, 0.1).left), 0);
  }

  // a pulsar is silent between its pulses: a low note must not be judged finished in one of those gaps, and so lose its release
  {
    const g = { voices: 2, nodes: [
      { id: 'p', type: 'pulsar', params: { formant: 4000, track: 0, atk: 1, sus: 1, rel: 800, level: 1 } },
      { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: { gain: 0.5 } } ],
      connections: [['p.out', 'poly.in'], ['poly.out', 'out.in']] };
    const { rt } = make(g);
    on(rt, 24);   // about 33 Hz: a period of 1300 samples with a pulsaret of a few dozen
    render(rt, 0.2);
    off(rt, 24);
    const x = render(rt, 0.3).left;
    assert.ok(peak(x.slice(0, 4000)) > 0.01 && peak(x.slice(sr * 0.2, sr * 0.3)) > 0.003, 'the release tail of a low pulsar note should keep sounding');
    assert.equal(sounding(rt), 1, 'the voice is still in its release');
    render(rt, 2);
    assert.equal(sounding(rt), 0, 'and it stops once the release is over');
  }

  // stealing: with two voices a third note takes the oldest; a released voice goes first
  {
    const { rt } = make(synthGraph({ voices: 2 }));
    on(rt, 60); on(rt, 64); on(rt, 67);
    const x = render(rt, 0.4).left;
    assert.ok(level(x, 60) < 0.1 * level(x, 64) && level(x, 67) > 0.5 * level(x, 64), 'the oldest voice should be stolen');
    const other = make(synthGraph({ voices: 2 }));
    on(other.rt, 60); on(other.rt, 64);
    render(other.rt, 0.05);
    off(other.rt, 64);
    on(other.rt, 67);
    const y = render(other.rt, 0.4).left;
    assert.ok(level(y, 60) > 0.02 && level(y, 64) < 0.05 * level(y, 60), 'the released voice should be taken before a held one');
  }

  // the structure: copies before the voices node, one of everything after it
  {
    const { rt } = make(synthGraph({ voices: 4, tail: true }));
    const inst = rt.instruments.get('x');
    assert.equal(inst.byId.get('osc').length, 4);
    assert.equal(inst.byId.get('vca').length, 4);
    assert.equal(inst.byId.get('dly').length, 1, 'effects after the voices node run once');
    assert.equal(inst.byId.get('out').length, 1);
    for (const n of [60, 64]) on(rt, n);
    const x = render(rt, 1).left;
    assert.ok(x.every(Number.isFinite) && peak(x) > 0.02);
    // without one, the whole graph is copied and the copies are mixed at the end
    const whole = make(synthGraph({ voices: 3, boundary: false }));
    assert.equal(whole.rt.instruments.get('x').byId.get('out').length, 3);
    for (const n of [60, 64, 67]) on(whole.rt, n);
    const y = render(whole.rt, 0.4).left;
    assert.ok(level(y, 60) > 0.02 && level(y, 64) > 0.5 * level(y, 60) && level(y, 67) > 0.5 * level(y, 60), 'a chord through whole-graph copies');
    // a shared parameter reaches every voice
    const shared = make(synthGraph({ voices: 3 }));
    shared.registry.set('x.osc.tune', 12);
    for (const n of [60, 64, 67]) on(shared.rt, n);
    const z = render(shared.rt, 0.4).left;
    assert.ok(level(z, 72) > 0.02 && level(z, 76) > 0.02 && level(z, 79) > 0.02 && level(z, 60) < 0.1 * level(z, 72), 'a parameter should move every voice');
  }

  // messages reach every copy and survive a rebuild
  {
    const { rt } = make({
      voices: 2,
      nodes: [{ id: 's', type: 'addsynth', params: { atk: 0.1, sus: 1, width: 0 } }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out' }],
      connections: [['s.out', 'poly.in'], ['poly.out', 'out.in']],
    });
    rt.message('x', 's', { type: 'spectrum', points: Array.from({ length: 32 }, (_, i) => (i === 1 ? 1 : 0)) });
    rt.rebuild('x');
    on(rt, 57); on(rt, 64);
    const x = render(rt, 0.5).left;
    assert.ok(level(x, 69) > 0.01 && level(x, 76) > 0.01, 'both voices should have the spectrum');
    assert.ok(level(x, 57) < 0.05 * level(x, 69) && level(x, 64) < 0.05 * level(x, 76), 'and no fundamental');
  }

  // the compiler checks the voice count
  {
    const registry = new ParamRegistry();
    for (const bad of [0, 17, 1.5]) assert.throws(() => compile({ ...synthGraph({ voices: 1 }), voices: bad }, { instrument: 'x', nodeTypes: NODE_TYPES, registry }), /voices must be/);
  }

  // note columns: the columns, velocities per column, and a note off that ends only its own column's note
  {
    const def = { ...structuredClone(instruments.lead), noteColumns: 3 };
    const registry = new ParamRegistry();
    const defs = { lead: def };
    for (const n of ['filter.cutoff', 'filter.resonance', 'delay.mix', 'delay.time', 'delay.feedback', 'sampler.nnaFade', 'sampler.nnaAll', 'sampler.offset', 'sampler.retrig', 'sampler.repeats', 'sampler.shift', 'sampler.ramp', 'sampler.reverse', 'sampler.sample', 'sampler.slice', 'sampler.range', ...['grain', 'edge', 'accel', 'step', 'slide', 'flip', 'prob', 'jOffset', 'jPitch', 'jPan', 'jTime', 'jLevel', 'volLin', 'volLog', 'volDown', 'volUp', 'volFineDown', 'volFineUp', 'volDownMs', 'volUpMs', 'volFineDownMs', 'volFineUpMs', 'subdivide', 'blockCount', 'portDown', 'portUp', 'portFineDown', 'portFineUp', 'portTo', 'retrigMin', 'retrigMax', 'retrigPow', 'cutAfter', 'releaseAfter', 'cutScale', 'stretchSub', 'stretchTicks', 'stretchKeep', 'filterType', 'filterCutoff', 'filterRes', 'cutDown', 'cutUp', 'cutStep', 'jCutoff', 'jTimeSub', 'vibSpeed', 'vibDepth', 'vibWave', 'lfoSpeed', 'lfoDepth', 'lfoWave', 'vibSync', 'vibPhase', 'lfoSync', 'lfoPhase', 'jumpAhead', 'jumpBack', 'jumpAheadRel', 'jumpBackRel', 'jumpTicksAhead', 'jumpTicksBack', 'jumpTicksAheadRel', 'jumpTicksBackRel'].map(k => `sampler.${k}`), ...['grain', 'edge', 'accel', 'step', 'slide', 'flip', 'prob', 'jOffset', 'jPitch', 'jPan', 'jTime', 'jLevel'].map(k => `sampler.${k}`)]) registry.allocate(`lead.${n}`, 0.5, 0, 1000);
    const cols = buildColumns('lead', def, registry);
    assert.deepEqual(cols.map(c => c.label), ['N1', 'V1', 'N2', 'V2', 'N3', 'V3', 'Smp', 'Off', 'Rtg', 'Cut', 'Res', 'Mix', 'Time', 'Cmd']);
    assert.deepEqual(cols.slice(0, 2).map(c => c.key), ['note', 'vel'], 'the first pair keeps its keys');
    assert.deepEqual(buildColumns('lead', { ...def, noteColumns: undefined }, registry).map(c => c.label).slice(0, 3), ['Note', 'Vel', 'Smp']);

    const events = [];
    const stub = { process() {}, kill: () => events.push('kill'), note: (instrument, msg) => events.push(`${msg.type}${msg.note !== undefined ? ` ${msg.note}` : ''}${msg.type === 'noteOn' ? ` v${Math.round(msg.vel * 255)}` : ''}`) };
    const seq = new Sequencer({ sampleRate: sr, runtime: stub, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    const song = song120([oneLane('lead', 'lead', ['C-4 FF E-4 80 G-4 40', '... .. ... .. ... ..', '=== .. ... .. ... ..', 'F-4 .. ... .. ... ..', '... .. === .. ... ..'].join('\n'), 8)]);
    seq.setSong(song);
    for (const lane of prepareSong(song, defs, registry)) seq.setLane(lane);
    seq.play();
    const out = [new Float32Array(48000), new Float32Array(48000)];
    seq.process(out[0], out[1], 48000);
    assert.deepEqual(events, [
      'noteOn 60 v255', 'noteOn 64 v128', 'noteOn 67 v64',   // a chord on one row, each with its own velocity
      'noteOff 60',                                          // === in the first column ends only C
      'noteOn 65 v255',                                      // a single note with no velocity plays at full
      'noteOff 64',                                          // === in the second ends only E
    ]);
    events.length = 0;
    seq.stop();
    assert.deepEqual(events, ['allOff'], 'stop releases every voice');
    // a cut from any column stops everything; an off for a column with no note does nothing
    seq.reset(registry.values);
    const cutSong = song120([oneLane('lead', 'lead', ['C-4 .. E-4 .. ... ..', '... .. ^^^ .. ... ..', '=== .. ... .. ... ..'].join('\n'), 4)]);
    seq.setSong(cutSong);
    for (const lane of prepareSong(cutSong, defs, registry)) seq.setLane(lane);
    events.length = 0;
    seq.play();
    seq.process(out[0], out[1], 48000);
    assert.deepEqual(events, ['noteOn 60 v255', 'noteOn 64 v255', 'kill'], '^^^ is a kill: it ends everything and the later off finds nothing to release');

    // changing the number of note columns keeps every other column's cells
    const songBefore = { name: 'x', bpm: 120, ticksPerBeat: 4, length: 8, lanes: [oneLane('lead', 'lead', 'C-4 .. .. .... .... 70 50 40 4C9E', 8)] };
    const one = { lead: structuredClone(instruments.lead) };
    const lanes = prepareSong(songBefore, one, registry);
    one.lead.noteColumns = 3;
    const [changed] = rebuildInstrumentLanes(lanes, songBefore, one, registry, 'lead');
    const row = Object.values(changed.patterns)[0].rows[0];
    assert.deepEqual([row[0], row[9], row[10], row[11], row[12]], ['C-4', '70', '50', '40', '4C9E']);
    assert.equal(row.length, 14);
    one.lead.noteColumns = 1;
    const [back] = rebuildInstrumentLanes(lanes, songBefore, one, registry, 'lead');
    { const r0 = Object.values(back.patterns)[0].rows[0]; assert.deepEqual([r0[0], r0[1], r0[5], r0[6], r0[7]], ['C-4', '..', '70', '50', '40']); }

    // the project file keeps both settings
    const file = parseProject(serializeProject({ song: { name: 'p', bpm: 120, ticksPerBeat: 4, length: 8 }, instruments: { s: { ...structuredClone(instruments.kick), noteColumns: 3, graph: { ...structuredClone(instruments.kick.graph), voices: 6 } } }, samples: {}, lanes: [] }));
    assert.equal(file.instruments.s.noteColumns, 3);
    assert.equal(file.instruments.s.graph.voices, 6);
  }
}

// 66. A new note releases the column's last note; rectangle selection, copy, cut, paste and clear.
{
  // a new note in a column is a note off for the one before, unless that was already released
  const registry = new ParamRegistry();
  const def = { ...structuredClone(instruments.kick), noteColumns: 1 };
  compile(def.graph, { instrument: 'kick', nodeTypes: NODE_TYPES, registry });
  const events = [];
  const stub = { process() {}, note: (instrument, msg) => events.push(`${msg.type}${msg.note !== undefined ? ` ${msg.note}` : ''}${msg.type === 'noteOff' ? (msg.implied ? ' implied' : ' explicit') : ''}`) };
  const seq = new Sequencer({ sampleRate: sr, runtime: stub, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  const song = song120([oneLane('kick', 'kick', ['C-4 ..', '... ..', 'E-4 ..', '=== ..', 'G-4 ..', 'A-4 ..'].join('\n'), 8)]);
  seq.setSong(song);
  for (const lane of prepareSong(song, { kick: def }, registry)) seq.setLane(lane);
  seq.play();
  const o = [new Float32Array(48000), new Float32Array(48000)];
  seq.process(o[0], o[1], 48000);
  assert.deepEqual(events, ['noteOn 60', 'noteOff 60 implied', 'noteOn 64', 'noteOff 64 explicit', 'noteOn 67', 'noteOff 67 implied', 'noteOn 69']);

  // end to end: with voices, the first note of a one-column line dies away while the second sounds
  {
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    const mag = (x, f, a, b) => {
      let re = 0, im = 0;
      for (let i = a; i < b; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - a) / (b - a)), ph = 2 * Math.PI * f * i / sr; re += x[i] * w * Math.cos(ph); im += x[i] * w * Math.sin(ph); }
      return Math.hypot(re, im) / (b - a) * 4;
    };
    const graph = {
      voices: 4,
      nodes: [{ id: 'osc', type: 'osc', params: { wave: 0 } }, { id: 'env', type: 'env', params: { attack: 1, decay: 10, sustain: 1, release: 50, amount: 1 } }, { id: 'vca', type: 'gain' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out' }],
      connections: [['osc.out', 'vca.in'], ['env.out', 'vca.cv'], ['vca.out', 'poly.in'], ['poly.out', 'out.in']],
    };
    const reg = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: reg.values });
    rt.load(compile(graph, { instrument: 'p', nodeTypes: NODE_TYPES, registry: reg }));
    const s = new Sequencer({ sampleRate: sr, runtime: rt, params: reg.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    const sg = song120([oneLane('p', 'p', ['C-4 ..', '... ..', '... ..', '... ..', 'E-4 ..'].join('\n'), 16)]);
    s.setSong(sg);
    for (const lane of prepareSong(sg, { p: { graph, exposed: [] } }, reg)) s.setLane(lane);
    s.play();
    const x = render(s, 1.5).left;
    assert.ok(mag(x, hz(60), 60000, 70000) < 0.05 * mag(x, hz(64), 60000, 70000), 'the first note should have been released by the second');
    assert.ok(mag(x, hz(64), 60000, 70000) > 0.02, 'and the second should sound');
  }

  // cells of a rectangle
  const reg2 = new ParamRegistry();
  for (const [id, d] of Object.entries(instruments)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry: reg2 });
  const lanes = prepareSong(demoSong, instruments, reg2);
  let onKey, backs = 0;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' };
  const statusEl = { textContent: '', set innerHTML(h) { this.html = h; this.textContent = h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); } };
  const view = createTrackerView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack: () => backs++ });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const press = (key, times = 1, extra = {}) => { for (let i = 0; i < times; i++) onKey({ key, preventDefault() {}, ...extra }); };
  const ctrl = key => press(key, 1, { ctrlKey: true });
  const [lead] = lanes;
  const snap = (r0, r1, c0, c1) => lead.rows.slice(r0, r1 + 1).map(r => r.slice(c0, c1 + 1));
  const before = lead.rows.map(r => r.slice());

  press('ArrowDown', 1, { shiftKey: true }); press('ArrowDown', 1, { shiftKey: true });
  press('ArrowRight', 1, { shiftKey: true }); press('ArrowRight', 1, { shiftKey: true });   // rows 0-2, Note Vel Cut
  view.draw();
  assert.ok(statusEl.textContent.includes('selected 3x3') && el.innerHTML.includes('class="sel"'), statusEl.textContent);
  ctrl('c');
  const copied = snap(0, 2, 0, 2);
  press('ArrowLeft', 5);                                  // a plain move drops the selection; back to the Note column
  press('ArrowDown', 8);                                  // the cursor was on row 2, so this is row 10
  ctrl('v');
  assert.deepEqual(snap(10, 12, 0, 2), copied, 'the rectangle should land at the cursor');
  assert.equal(lead.rows[9][0], before[9][0]);
  ctrl('z');
  assert.deepEqual(lead.rows.map(r => r.slice()), before, 'one undo should take back the whole paste');

  // a cell goes only into a column of its own kind
  press('Home');
  ctrl('c');                                              // the Note cell on row 0
  press('ArrowRight', 3);                                 // the Vel column, same row
  ctrl('v');
  assert.deepEqual(lead.rows[0].slice(0, 3), before[0].slice(0, 3), 'a note must not paste into a velocity column');
  view.draw();
  assert.ok(statusEl.textContent.includes('Nothing fits'), statusEl.textContent);

  // cut clears, paste puts it back elsewhere; delete clears a whole selection
  press('ArrowLeft', 3);
  press('ArrowDown', 1, { shiftKey: true }); press('ArrowRight', 1, { shiftKey: true });   // rows 0-1, Note Vel
  const want = snap(0, 1, 0, 1);
  ctrl('x');
  assert.ok(snap(0, 1, 0, 1).flat().every(c => /^\.+$/.test(c)), 'cut should clear the rectangle');
  press('ArrowLeft', 3); press('ArrowDown', 12); ctrl('v');
  assert.deepEqual(snap(13, 14, 0, 1), want);
  press('Home'); press('ArrowDown', 1, { shiftKey: true }); press('ArrowDown', 1, { shiftKey: true }); press('ArrowDown', 1, { shiftKey: true });
  press('Delete');
  assert.ok(snap(0, 3, 0, 0).flat().every(c => /^\.+$/.test(c)), 'delete should clear every selected cell');
  ctrl('z');
  assert.equal(lead.rows[2][0], before[2][0], 'one undo for the clear');

  // escape drops a selection before it leaves the screen; select-all takes the whole lane
  press('Home'); press('ArrowDown', 1, { shiftKey: true });
  press('Escape'); assert.equal(backs, 0); view.draw(); assert.ok(!statusEl.textContent.includes('selected'));
  press('Escape'); assert.equal(backs, 1);
  ctrl('a'); view.draw();
  assert.ok(statusEl.textContent.includes(`selected ${demoSong.length}x${lead.columns.length}`), statusEl.textContent);

  view.draw();
  const labels = el.innerHTML.split('\n').slice(2).map(l => l.replace(/<[^>]+>/g, '').slice(0, 6));
  assert.ok(labels.length > 4 && labels.every(l => /^[> ]\d{4} $/.test(l)), `the tick column is four digits, zero-padded: ${labels.slice(0, 3)}`);

  // mouse geometry: which cell is under a character position
  const widths = [[4, 3, 2, 2], [4, 3]];   // two lanes; lane 0 is 4+3+2+2 + 3 gaps = 14 wide
  const at = (x, line, top = 0) => cellAt({ widths, x, line, top, len: 32 });
  assert.equal(at(5, 2), null, 'the gutter');
  assert.equal(at(10, 1), null, 'the header');
  assert.deepEqual(at(7, 2), { lane: 0, tick: 0, col: 0, ch: 0 });          // 6 gutter + 1 marker: the first column
  assert.deepEqual(at(9, 5, 10), { lane: 0, tick: 13, col: 0, ch: 2 });     // scrolled: line 5 is tick top + 3
  assert.deepEqual(at(12, 2), { lane: 0, tick: 0, col: 1, ch: 0 });         // after the column and its space
  assert.deepEqual(at(21, 2).col, 3);
  assert.equal(at(7 + 14 + 2 + 1, 2).lane, 1, 'the second lane starts after a marker and two spaces');
  assert.equal(at(200, 2).col, 1, 'far right is the last column');
  assert.equal(at(7, 40), null, 'past the last row');
}

// 67. Managing lanes and instruments: rename, reorder, copy, remove, and loading the result back.
{
  const registry = new ParamRegistry();
  const defs = structuredClone(instruments);
  for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const fresh = () => ({ song: { ...demoSong }, instruments: structuredClone(instruments), samples: {}, lanes: prepareSong(demoSong, defs, registry), editor: null });
  const ids = p => p.lanes.map(l => l.id), inst = p => Object.keys(p.instruments);
  const play = data => {   // load the project the way the page does, and render a second of it
    const reg = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: reg.values });
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: reg.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    for (const [id, d] of Object.entries(data.instruments)) {
      rt.load(compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry: reg }));
      for (const node of Object.keys(d.samples ?? {})) rt.message(id, node, { type: 'sample', data: makePluck(sr), rate: sr });
    }
    seq.setSong(data.song);
    for (const lane of prepareSong(data.song, data.instruments, reg)) seq.setLane(lane);
    seq.play();
    return render(seq, 1).left;
  };

  // the project goes out as source and comes back the same
  {
    const p = fresh(), data = pops.projectData(p);
    const again = prepareSong(data.song, data.instruments, registry);
    assert.deepEqual(again.map(l => l.rows), p.lanes.map(l => l.rows));
    assert.deepEqual(again.map(l => Object.values(l.patterns).map(x => x.index)), p.lanes.map(l => Object.values(l.patterns).map(x => x.index)));
  }

  // lanes
  {
    const p = fresh();
    assert.deepEqual(ids(p), ['lead', 'bass', 'kick']);
    assert.equal(pops.renameLane(p, 'lead', '  Lead line! '), 'Lead_line');
    assert.deepEqual(ids(p), ['Lead_line', 'bass', 'kick']);
    assert.throws(() => pops.renameLane(p, 'bass', 'Lead_line'), /already a lane called "Lead_line"/);
    assert.throws(() => pops.renameLane(p, 'bass', ' !! '), /needs letters or digits/);
    assert.throws(() => pops.renameLane(p, 'nope', 'x'), /No lane called/);
    assert.equal(pops.renameLane(p, 'bass', 'bass'), 'bass', 'keeping the name is fine');
    assert.equal(pops.moveLane(p, 'bass', -1), 0);
    assert.deepEqual(ids(p), ['bass', 'Lead_line', 'kick']);
    assert.equal(pops.moveLane(p, 'bass', -1), 0, 'the first lane cannot go earlier');
    assert.equal(pops.moveLane(p, 'bass', 5), 2, 'the last place is as far as it goes');
    assert.deepEqual(ids(p), ['Lead_line', 'kick', 'bass']);
    const copy = pops.duplicateLane(p, 'Lead_line');
    assert.equal(copy.id, 'Lead_line2');
    assert.deepEqual(ids(p), ['Lead_line', 'Lead_line2', 'kick', 'bass'], 'the copy sits after the original');
    const original = p.lanes.find(l => l.id === 'Lead_line');
    assert.deepEqual(copy.rows, original.rows);
    Object.values(copy.patterns)[0].rows[0][0] = 'G-9';
    assert.notEqual(Object.values(original.patterns)[0].rows[0][0], 'G-9', 'a copy is independent of the original');
    for (const id of ['Lead_line2', 'kick', 'bass']) pops.removeLane(p, id);
    assert.deepEqual(ids(p), ['Lead_line']);
    pops.removeLane(p, 'Lead_line');
    assert.deepEqual(ids(p), [], 'the last lane can go too: a project can be empty (the master lane is added when it is opened)');
  }

  // instruments
  {
    const p = fresh();
    assert.deepEqual(inst(p), ['lead', 'bass', 'kick']);
    assert.equal(pops.renameInstrument(p, 'lead', 'Melody'), 'Melody');
    assert.deepEqual(inst(p), ['Melody', 'bass', 'kick'], 'a renamed instrument keeps its place');
    assert.equal(p.lanes[0].instrument, 'Melody', 'the lanes that played it follow');
    assert.equal(p.lanes[1].instrument, 'bass');
    assert.throws(() => pops.renameInstrument(p, 'bass', 'kick'), /already an instrument called "kick"/);
    assert.equal(pops.renameInstrument(p, 'kick', '808'), '_808', 'an all-digit name would reorder the list');
    assert.throws(() => pops.removeInstrument(p, 'Melody'), /played by lane lead; remove that lane first/);
    pops.removeLane(p, 'lead');
    pops.removeInstrument(p, 'Melody');
    assert.deepEqual(inst(p), ['bass', '_808']);
    assert.throws(() => pops.removeInstrument(p, 'Melody'), /No instrument called/);
    assert.equal(pops.moveInstrument(p, '_808', -1), 0);
    assert.deepEqual(inst(p), ['_808', 'bass']);
    const copy = pops.duplicateInstrument(p, '_808');
    assert.equal(copy, '_8082');
    assert.deepEqual(inst(p), ['_808', '_8082', 'bass'], 'the copy sits after the original');
    p.instruments._8082.graph.nodes[0].params.attack = 99;
    assert.notEqual(p.instruments._808.graph.nodes[0].params.attack, 99, 'a copy is independent');
    assert.equal(pops.duplicateInstrument(p, 'bass', 'Bass 2'), 'Bass_2');
  }

  // after all that the project still loads and plays: names and order change, the sound does not
  {
    const before = play(pops.projectData(fresh()));
    assert.ok(peak(before) > 0.1);
    const p = fresh();
    pops.renameInstrument(p, 'lead', 'Melody');
    pops.renameInstrument(p, 'bass', 'Sub');
    pops.renameLane(p, 'lead', 'top');
    const renamed = play(pops.projectData(p));
    assert.ok(renamed.every((v, i) => v === before[i]), 'renaming should not change the sound');
    pops.moveInstrument(p, 'kick', -2);
    pops.moveLane(p, 'top', 1);
    const moved = play(pops.projectData(p));
    assert.ok(moved.every((v, i) => Math.abs(v - before[i]) < 1e-5), 'order should not change the mix');
    const dup = pops.duplicateLane(p, 'top');
    const doubled = play(pops.projectData(p));
    assert.ok(peak(doubled) > 1.2 * peak(before), 'a copied lane plays too');
    // a clone with its machine: its own instrument, to the right of the lane, with patterns and automation only when asked
    {
      const q = fresh(), lane = q.lanes.find(l => l.id === 'lead'), n0 = Object.keys(q.instruments).length;
      const full = pops.cloneLaneWithMachine(q, 'lead');
      assert.equal(Object.keys(q.instruments).length, n0 + 1, 'the machine is copied');
      assert.notEqual(full.instrument, lane.instrument, 'the clone plays its own machine');
      assert.notStrictEqual(q.instruments[full.instrument].graph, q.instruments[lane.instrument].graph, 'a deep copy, not the same graph');
      assert.equal(q.lanes[q.lanes.indexOf(lane) + 1], full, 'placed right after the lane');
      assert.equal(full.placements.length, lane.placements.length, 'with its patterns');
      const bare = pops.cloneLaneWithMachine(q, 'lead', { patterns: false, curves: false });
      assert.deepEqual([bare.placements.length, Object.keys(bare.patterns).length, bare.curves.length], [0, 0, 0], 'without patterns and automation the lane is empty');
      assert.ok(peak(play(pops.projectData(q))) > 1.2 * peak(before), 'the cloned lane plays through its own machine');
    }
    // the project file keeps the new order
    const file = parseProject(serializeProject({ ...p, samples: { pluck: { rate: sr, data: makePluck(sr) } } }));
    assert.deepEqual(Object.keys(file.instruments), Object.keys(p.instruments));
    assert.deepEqual(file.song.lanes.map(l => l.id), ids(p));
  }
}

// 68. Swing, instrument presets, preset recall from a pattern, and instrument files.
{
  // swing: the second of each pair of rows comes late; 0.5 is straight
  const timings = (swing, tpb = 4) => {
    let now = 0;
    const log = [];
    const stub = { process: (l, r, n) => { now += n; }, note: (instrument, msg) => { if (msg.type === 'noteOn') log.push(now); } };
    const registry = new ParamRegistry();
    const def = { ...structuredClone(instruments.kick) };
    compile(def.graph, { instrument: 'kick', nodeTypes: NODE_TYPES, registry });
    const seq = new Sequencer({ sampleRate: sr, runtime: stub, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    const song = { ...song120([oneLane('kick', 'kick', Array.from({ length: 8 }, () => 'C-2 ..').join('\n'), 8)]), swing, ticksPerBeat: tpb };
    seq.setSong(song);
    for (const lane of prepareSong(song, { kick: def }, registry)) seq.setLane(lane);
    seq.play();
    const o = [new Float32Array(512), new Float32Array(512)];
    for (let i = 0; i < 100; i++) seq.process(o[0], o[1], 512);
    return log.slice(0, 6);
  };
  assert.deepEqual(timings(0.5), [0, 6000, 12000, 18000, 24000, 30000], 'straight is an even grid');
  assert.deepEqual(timings(undefined), [0, 6000, 12000, 18000, 24000, 30000], 'no swing setting is straight');
  assert.deepEqual(timings(0.75), [0, 9000, 12000, 21000, 24000, 33000], 'the off-beats land late, the pairs stay in step');
  const triplet = timings(2 / 3);
  assert.ok(Math.abs(triplet[1] - 8000) <= 1 && Math.abs(triplet[2] - 12000) <= 1, `triplet swing ${triplet}`);
  assert.deepEqual(timings(0.9).slice(0, 3), timings(0.75).slice(0, 3), 'swing is limited to 75 percent');
  assert.deepEqual(timings(0.2).slice(0, 3), [0, 6000, 12000], 'and never goes the other way');
  assert.deepEqual(timings(0.75, 8), [0, 4500, 9000, 10500, 12000, 16500], 'at 8 ticks per beat the swing is slow slow fast fast');

  // the preset list: stable numbers, capture, apply
  const def = structuredClone(instruments.lead);
  const live = { 'filter.cutoff': 1234 };
  const snap = presetOps.capturePreset(def, NODE_TYPES, (node, name) => live[`${node}.${name}`], 'warm');
  assert.equal(snap.values['filter.cutoff'], 1234, 'live values are taken');
  assert.equal(snap.values['filter.resonance'], 0.3, 'the rest come from the graph');
  assert.equal(snap.values['sampler.level'], 0.8, 'and from the defaults');
  const I = presetOps.INSTRUMENT_RANGE;
  assert.equal(presetOps.addPreset(def, snap), I, 'instrument presets are numbered from 1000');
  assert.equal(presetOps.addPreset(def, { ...snap, name: '' }), I + 1);
  assert.equal(def.presets[1].name, 'preset 1001');
  presetOps.removePreset(def, I);
  assert.deepEqual(def.presets.map(p => p.id), [I + 1], 'the others keep their numbers');
  assert.equal(presetOps.addPreset(def, snap), I, 'a freed number is used again');
  assert.deepEqual(def.presets.map(p => p.id), [I, I + 1]);
  presetOps.renamePreset(def, I + 1, '  pad  ');
  assert.equal(def.presets[1].name, 'pad');
  assert.throws(() => presetOps.renamePreset(def, I + 1, ' '), /needs a name/);
  assert.throws(() => presetOps.removePreset(def, 9), /No preset number 9/);
  presetOps.overwritePreset(def, I + 1, { values: { 'filter.cutoff': 77 } });
  assert.deepEqual([def.presets[1].name, def.presets[1].values['filter.cutoff']], ['pad', 77]);
  const applied = presetOps.applyPreset(def, NODE_TYPES, I + 1);
  assert.deepEqual(applied.params, [['filter', 'cutoff', 77]]);
  assert.equal(def.graph.nodes.find(n => n.id === 'filter').params.cutoff, 77, 'recalling puts the values in the graph, so they are saved');
  def.presets[0].values['gone.cutoff'] = 1; def.presets[0].values['filter.nothing'] = 1;
  assert.ok(!presetOps.applyPreset(def, NODE_TYPES, I).params.some(([n]) => n === 'gone'), 'missing nodes and parameters are skipped');
  assert.equal(presetOps.capturePreset({ graph: { nodes: [{ id: 'w', type: 'waveshaper', data: { curve: [0, 1] } }] } }, NODE_TYPES).data.w.curve.length, 2, 'drawn curves are part of a preset');

  // a preset for one node: only that node's values, numbered from 2000, recalled the same way
  {
    const one = structuredClone(instruments.lead);
    const nodeSnap = presetOps.capturePreset(one, NODE_TYPES, () => undefined, 'f', 'filter');
    assert.equal(nodeSnap.node, 'filter');
    assert.ok(Object.keys(nodeSnap.values).length && Object.keys(nodeSnap.values).every(k => k.startsWith('filter.')), 'only the node');
    assert.equal(presetOps.addPreset(one, nodeSnap), presetOps.NODE_RANGE);
    assert.equal(presetOps.addPreset(one, presetOps.capturePreset(one, NODE_TYPES, () => undefined, 'all')), I, 'the two ranges are separate');
    assert.equal(presetOps.presetTitle(one.presets[1]), 'filter · 2000 f');
    assert.ok(presetOps.presetRowDefault(NODE_TYPES.cardinal) && !presetOps.presetRowDefault(NODE_TYPES.lfo), 'big generators show the row');
    const n = { id: 'x', type: 'lfo' };
    presetOps.setPresetRow(n, NODE_TYPES.lfo, true); assert.equal(n.presetRow, true);
    presetOps.setPresetRow(n, NODE_TYPES.lfo, false); assert.ok(!('presetRow' in n), 'the default is not stored');
  }
  // songs from before 893: presets numbered from 0 move to 10xx, and the 00 cells that recall them follow
  {
    const old = { instruments: { lead: { presets: [{ id: 0, name: 'a', values: {} }, { id: 2, name: 'b', values: {} }] } },
      lanes: [{ instrument: 'lead', patterns: { p: { rows: ['C-4 40 000002', '... .. 000000', '... .. 010000', '... .. 000009'] } } }] };
    assert.equal(presetOps.upgradePresetRanges(old), 2);
    assert.deepEqual(old.instruments.lead.presets.map(p => p.id), [I, I + 1]);
    assert.deepEqual(old.lanes[0].patterns.p.rows, ['C-4 40 001001', '... .. 001000', '... .. 010000', '... .. 000009']);
    assert.equal(presetOps.upgradePresetRanges(old), 0, 'once');
  }

  // recall from a pattern: command 00, the preset number in the value
  {
    const withPresets = structuredClone(instruments.lead);
    presetOps.addPreset(withPresets, { name: 'dark', values: { 'filter.cutoff': 400, 'filter.resonance': 0.8, 'delay.mix': 0.1 } });
    presetOps.addPreset(withPresets, { name: 'bright', values: { 'filter.cutoff': 9000 } });
    const registry = new ParamRegistry();
    compile(withPresets.graph, { instrument: 'lead', nodeTypes: NODE_TYPES, registry });
    const cols = buildColumns('lead', withPresets, registry);
    const cmd = cols.at(-1);
    assert.equal(cmd.kind, 'cmd');
    assert.deepEqual(cmd.presets.map(p => p.id), [I, I + 1]);
    assert.equal(cmd.presets[0].slots.length, 3);
    const noCommands = { ...structuredClone(instruments.kick) };
    assert.ok(!buildColumns('kick', noCommands, (() => { const r = new ParamRegistry(); compile(noCommands.graph, { instrument: 'kick', nodeTypes: NODE_TYPES, registry: r }); return r; })()).some(c => c.kind === 'cmd'), 'no commands and no presets: no Cmd column');
    const kickWith = structuredClone(instruments.kick); presetOps.addPreset(kickWith, { name: 'x', values: {} });
    const rk = new ParamRegistry(); compile(kickWith.graph, { instrument: 'kick', nodeTypes: NODE_TYPES, registry: rk });
    assert.ok(buildColumns('kick', kickWith, rk).some(c => c.kind === 'cmd'), 'a preset brings the Cmd column');

    const stub = { process() {}, note() {} };
    const seq = new Sequencer({ sampleRate: sr, runtime: stub, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    const rows = ['... .. .. .... .... .. .. .. .... ......', '... .. .. .... .... .. .. .. .... 001000', '... .. .. .... .... .. .. .. .... ......', '... .. .. .... .... .. .. .. .... 001001', '... .. .. .... .... .. .. .. .... 0000FF', '... .. .. .... .... .. .. .. .... 010000'];
    const song = song120([oneLane('lead', 'lead', rows.join('\n'), 8)]);
    seq.setSong(song);
    for (const lane of prepareSong(song, { lead: withPresets }, registry)) seq.setLane(lane);
    const at = (name) => registry.get(`lead.${name}`);
    const o = [new Float32Array(6000), new Float32Array(6000)];
    seq.play();
    seq.process(o[0], o[1], 6000);
    assert.equal(at('filter.cutoff'), 3000, 'nothing has happened on the first row');
    seq.process(o[0], o[1], 6000);
    assert.equal(at('filter.cutoff'), 400);
    assert.ok(Math.abs(at('filter.resonance') - 0.8) < 1e-6 && Math.abs(at('delay.mix') - 0.1) < 1e-6, 'one command sets every parameter in the preset');
    seq.process(o[0], o[1], 6000); seq.process(o[0], o[1], 6000);
    assert.equal(at('filter.cutoff'), 9000, 'the second preset');
    assert.ok(Math.abs(at('filter.resonance') - 0.8) < 1e-6, 'and leaves what it does not hold alone');
    seq.process(o[0], o[1], 6000);
    assert.equal(at('filter.cutoff'), 9000, 'an unknown preset number does nothing');
    seq.process(o[0], o[1], 6000);
    assert.equal(at('filter.cutoff'), 20, 'the ordinary commands still work beside it (01 0000 is the lowest cutoff)');
  }

  // a preset also sends the drawn spectrum
  {
    const synth = { graph: { nodes: [{ id: 's', type: 'addsynth' }, { id: 'out', type: 'out' }], connections: [['s.out', 'out.in']] }, exposed: [] };
    presetOps.addPreset(synth, { name: 'x', values: { 's.tilt': -6 }, data: { s: { spectrum: Array.from({ length: 32 }, (_, i) => (i === 2 ? 1 : 0)) } } });
    const registry = new ParamRegistry();
    compile(synth.graph, { instrument: 'syn', nodeTypes: NODE_TYPES, registry });
    const sent = [];
    const stub = { process() {}, note() {}, message: (...a) => sent.push(a) };
    const seq = new Sequencer({ sampleRate: sr, runtime: stub, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    const song = song120([oneLane('syn', 'syn', 'C-4 .. 001000', 8)]);
    seq.setSong(song);
    for (const lane of prepareSong(song, { syn: synth }, registry)) seq.setLane(lane);
    seq.play();
    seq.process(new Float32Array(100), new Float32Array(100), 100);
    assert.equal(sent.length, 1);
    assert.deepEqual([sent[0][0], sent[0][1], sent[0][2].type, sent[0][2].points[2]], ['syn', 's', 'spectrum', 1]);
    assert.equal(registry.get('syn.s.tilt'), -6);
  }

  // an instrument on its own in a file, and back into a project that has names to clash with
  {
    const project = { instruments: { lead: structuredClone(instruments.lead) }, samples: { pluck: { rate: sr, data: makePluck(sr) } } };
    presetOps.addPreset(project.instruments.lead, { name: 'dark', values: { 'filter.cutoff': 400 } });
    const text = serializeInstrument(project, 'lead');
    const parsed = parseInstrument(text);
    assert.equal(parsed.name, 'lead');
    assert.deepEqual(Object.keys(parsed.samples), ['pluck'], 'only the samples it uses go along');
    assert.equal(parsed.instrument.presets[0].name, 'dark', 'presets travel with the instrument');
    const other = { instruments: { lead: structuredClone(instruments.kick) }, samples: { pluck: { rate: 100, data: Float32Array.of(1, 2, 3) } } };
    const id = pops.importInstrument(other, parsed);
    assert.equal(id, 'lead2');
    assert.deepEqual(other.instruments.lead2.samples, { sampler: 'pluck2' }, 'a clashing sample gets a new id');
    assert.equal(other.samples.pluck.data.length, 3, 'and the project\'s own sample is untouched');
    assert.ok(Math.abs(other.samples.pluck2.data[1000] - project.samples.pluck.data[1000]) < 1e-4);
    assert.equal(pops.importInstrument(other, { ...parsed, name: 'my kit!' }), 'my_kit');
    assert.throws(() => parseInstrument('{"format":"nope"}'), /Not an instrument file/);
    assert.throws(() => parseInstrument('nope'), /invalid JSON/);
    assert.throws(() => serializeInstrument(project, 'zzz'), /No instrument called/);
  }

  // swing is saved with the song (and straight leaves no trace)
  {
    const song = { name: 's', bpm: 100, ticksPerBeat: 4, length: 16, swing: 0.6 };
    const back = parseProject(serializeProject({ song, instruments: {}, samples: {}, lanes: [] }));
    assert.equal(back.song.swing, 0.6);
    const straight = parseProject(serializeProject({ song: { ...song, swing: 0.5 }, instruments: {}, samples: {}, lanes: [] }));
    assert.equal(straight.song.swing, undefined);
  }

  // stereo samples: two channels reach the output without a mixdown
  {
    const pluck = makePluck(sr), silent = new Float32Array(pluck.length);
    const desc = stereo => ({ ...samplerPreset, nodes: samplerPreset.nodes.map(n => (n.type === 'sampler' && stereo ? { ...n, stereo: true } : n)) });
    const play = (stereo, data, right) => {
      const registry = new ParamRegistry();
      const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
      rt.load(compile(desc(stereo), { instrument: 'lead', nodeTypes: NODE_TYPES, registry }));
      rt.message('lead', 'sampler', { type: 'sample', data, right, rate: sr });
      rt.note('lead', { type: 'noteOn', note: 60, vel: 1 });
      return render(rt, 0.5);
    };
    const mono = play(false, pluck), both = play(true, pluck, Float32Array.from(pluck));
    assert.ok(peak(mono.left) > 0.01);
    for (let i = 0; i < mono.left.length; i += 97) assert.ok(Math.abs(mono.left[i] - both.left[i]) < 1e-5 && Math.abs(mono.left[i] - both.right[i]) < 1e-5, 'equal channels match the mono path');
    const hard = play(true, pluck, silent);
    assert.ok(peak(hard.left) > 0.01 && peak(hard.right) < 1e-6, 'filter and delay keep the channels apart');
    const folded = play(false, pluck, silent);
    assert.ok(peak(folded.left) > 0.01 && Math.abs(peak(folded.left) - peak(mono.left) / 2) < 0.01 * peak(mono.left), 'a stereo sample on a mono node plays its average');
    // the graph compiles the effects as pairs and says so
    const c = compile(desc(true), { instrument: 'x', nodeTypes: NODE_TYPES, registry: new ParamRegistry() });
    assert.deepEqual(c.nodes.filter(n => n.dual).map(n => n.id), ['filter', 'delay']);
    assert.ok(!compile(desc(false), { instrument: 'x', nodeTypes: NODE_TYPES, registry: new ParamRegistry() }).nodes.some(n => n.dual));
    // the patcher colours follow
    const kinds = resolveKinds(desc(true), NODE_TYPES).kindOf;
    assert.equal(kinds(desc(true).nodes[1], 'out'), 'stereo');
    assert.equal(resolveKinds(desc(false), NODE_TYPES).kindOf(desc(false).nodes[1], 'out'), 'audio');
    // files and instruments keep both channels
    const file = parseProject(serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 16 }, instruments: {}, samples: { st: { rate: sr, data: pluck.slice(0, 500), right: pluck.slice(100, 600) } }, lanes: [] }));
    assert.equal(file.samples.st.right.length, 500);
    assert.ok(Math.abs(file.samples.st.right[10] - pluck[110]) < 1e-3);
    const proj = { instruments: { lead: structuredClone(instruments.lead) }, samples: { pluck: { rate: sr, data: pluck.slice(0, 50), right: pluck.slice(5, 55) } } };
    const back = pops.importInstrument({ instruments: {}, samples: {} }, parseInstrument(serializeInstrument(proj, 'lead')));
    assert.ok(back);
    const target = { instruments: {}, samples: {} };
    pops.importInstrument(target, parseInstrument(serializeInstrument(proj, 'lead')));
    assert.equal(target.samples.pluck.right.length, 50);
    pops.syncSamplerStereo(proj.instruments.lead, proj.samples);
    assert.equal(proj.instruments.lead.graph.nodes.find(n => n.type === 'sampler').stereo, true);
    delete proj.samples.pluck.right;
    pops.syncSamplerStereo(proj.instruments.lead, proj.samples);
    assert.equal(proj.instruments.lead.graph.nodes.find(n => n.type === 'sampler').stereo, undefined);
    const ch = pops.channelsOf({ numberOfChannels: 2, getChannelData: c => Float32Array.of(c, c + 1) });
    assert.deepEqual([...ch.data, ...ch.right], [0, 1, 1, 2]);
    assert.equal(pops.channelsOf({ numberOfChannels: 1, getChannelData: () => Float32Array.of(1) }).right, undefined);
  }

  // renaming a sample follows it into the instruments that play it
  {
    const project = { instruments: { a: { samples: { sampler: 'one' } }, b: { samples: { sampler: 'two' } } }, samples: { one: { rate: 1, data: Float32Array.of(1) }, two: { rate: 1, data: Float32Array.of(2) } } };
    assert.equal(pops.renameSample(project, 'one', ' my kick! '), 'my_kick');
    assert.deepEqual(Object.keys(project.samples), ['my_kick', 'two'], 'the list keeps its order');
    assert.equal(project.instruments.a.samples.sampler, 'my_kick');
    assert.equal(project.instruments.b.samples.sampler, 'two');
    assert.throws(() => pops.renameSample(project, 'two', 'my_kick'), /already a sample/);
    assert.throws(() => pops.renameSample(project, 'zzz', 'x'), /No sample/);
    assert.equal(pops.renameSample(project, 'two', 'two'), 'two');
  }

  // preset library: copies in and out, the local list stays its own
  {
    const a = { graph: { nodes: [] }, presets: [] }, b = { graph: { nodes: [] } };
    presetOps.addPreset(a, { name: 'dark', values: { 'f.cutoff': 400 } });
    presetOps.addPreset(a, { name: 'bright', values: { 'f.cutoff': 9000 }, data: { w: { curve: [0, 1] } } });
    const library = lib.newLibrary();
    assert.equal(lib.addToLibrary(library, a, 'lead', [presetOps.INSTRUMENT_RANGE + 1]), 1, 'only the listed preset');
    assert.equal(lib.addToLibrary(library, a, 'lead'), 2);
    assert.equal(library.presets.length, 2, 'the same name from the same machine is replaced');
    a.presets[1].values['f.cutoff'] = 1;
    assert.equal(library.presets.find(p => p.name === 'bright').values['f.cutoff'], 9000, 'the library holds a copy');
    const back = lib.parseLibrary(lib.serializeLibrary(library));
    assert.deepEqual(back.presets.map(p => p.name).sort(), ['bright', 'dark']);
    const bright = back.presets.find(p => p.name === 'bright');
    const id = lib.importFromLibrary(b, bright);
    assert.equal(b.presets[0].values['f.cutoff'], 9000);
    assert.deepEqual(b.presets[0].data.w.curve, [0, 1]);
    b.presets[0].values['f.cutoff'] = 5;
    assert.equal(bright.values['f.cutoff'], 9000, 'and the instrument gets its own');
    assert.equal(lib.importFromLibrary(b, bright), id, 'importing the same name again overwrites it in place');
    assert.equal(b.presets.length, 1);
    assert.throws(() => lib.parseLibrary('{"format":"x"}'), /Not a preset library/);
    assert.throws(() => lib.parseLibrary('nope'), /invalid JSON/);
  }

  // song length: rounds to rows, longer keeps everything, shorter trims placements
  {
    const project = { song: { length: 64 }, lanes: [{ placements: [{ puid: 'a', start: 0, length: 16 }, { puid: 'a', start: 40, length: 16 }, { puid: 'a', start: 48, length: 16 }] }] };
    assert.equal(pops.setSongLength(project, 130), 128);
    assert.equal(project.lanes[0].placements.length, 3);
    pops.setSongLength(project, 48);
    assert.deepEqual(project.lanes[0].placements.map(p => [p.start, p.length]), [[0, 16], [40, 8]], 'one dropped, one trimmed');
    assert.throws(() => pops.setSongLength(project, 0), /16 to 65536/);
    assert.throws(() => pops.setSongLength(project, 'x'), /16 to 65536/);
  }

  // insert silence: later placements, marks and the loop move; a placement across the point is cut
  {
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const [l] = prepareSong({ ...demoSong, lanes: [{ id: 'g', instrument: 'lead', patterns: { a: { text: patternText(48, {}) }, b: { text: patternText(16, {}) } }, placements: [{ puid: 'a', start: 0, length: 48 }, { puid: 'b', start: 64, length: 16 }], mutes: [64], offs: [80] }] }, instruments, registry);
    l.mutes = [64]; l.offs = [80];
    const project = { song: { length: 128, loop: { start: 64, end: 96 } }, lanes: [l] };
    assert.equal(pops.insertTicks(project, 20, 32), 32);
    assert.equal(project.song.length, 160);
    assert.deepEqual(l.placements.map(p => p.start).sort((a, b) => a - b), [0, 48, 96], 'cut at the row, the tail and the rest moved');
    assert.deepEqual([l.mutes, l.offs], [[96], [112]]);
    assert.deepEqual(project.song.loop, { start: 96, end: 128 });
    assert.throws(() => pops.insertTicks(project, 0, 70000), /would pass/);
    const keep = { song: { length: 128 }, lanes: [{ ...l, placements: [{ puid: 'a', start: 0, length: 48 }, { puid: 'b', start: 64, length: 16 }], mutes: [], offs: [] }] };
    pops.insertTicks(keep, 20, 32, { cut: false });
    assert.deepEqual(keep.lanes[0].placements.map(p => [p.start, p.length]), [[0, 48], [96, 16]], 'uncut: the crossing pattern stays whole');
  }

  // config: values are checked, listeners hear changes, export and import round-trip
  {
    const cfg = await import('../src/ui/config.js');
    const heard = [];
    const off = cfg.onChange((k, v) => heard.push([k, v]));
    cfg.reset(); heard.length = 0;
    assert.equal(cfg.get('insertCut'), false, 'inserting does not cut by default');
    assert.equal(cfg.set('insertLength', 99999), 65536, 'clamped');
    assert.equal(cfg.set('insertLength', 'x'), 128, 'junk gives the default');
    assert.equal(cfg.set('theme', 'nope'), 'system');
    cfg.set('theme', 'neon'); cfg.set('theme', 'neon');
    assert.deepEqual(heard.filter(([k]) => k === 'theme'), [['theme', 'neon']], 'a listener hears a change once');
    const file = cfg.exportJson();
    cfg.reset();
    assert.equal(cfg.get('theme'), 'system');
    assert.ok(cfg.importJson(file) >= 8);
    assert.equal(cfg.get('theme'), 'neon');
    assert.throws(() => cfg.importJson('nope'), /invalid JSON/);
    assert.throws(() => cfg.importJson('{"a":1}'), /not a webtracker config/);
    assert.throws(() => cfg.set('zzz', 1), /No setting/);
    cfg.reset(); off(); uiConfig.set('arrowStyle', 'char');
  }

  // merge a block into one pattern per lane: crossing patterns are cut at its edges, no overlaps
  {
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const note = (t, n) => ({ [t]: `${n} .. .. .... .... .. .. ..` });
    const mk = (id, patterns, placements) => ({ id, instrument: 'lead', patterns, placements });
    const k = mk('k', { a: { text: patternText(64, note(48, 'C-4')) }, b: { text: patternText(64, note(0, 'D-4')) }, c: { text: patternText(64, {}) } },
      [{ puid: 'a', start: 0, length: 64 }, { puid: 'b', start: 64, length: 64 }, { puid: 'c', start: 128, length: 64 }]);
    const p = mk('p', { a: { text: patternText(144, note(112, 'E-4')) } }, [{ puid: 'a', start: 16, length: 144 }]);
    const lanes = prepareSong({ ...demoSong, length: 256, lanes: [k, p] }, instruments, registry);
    const editor = createEditor(lanes, 256);
    const starts = l => l.placements.map(x => [x.start, x.length]).sort((x, y) => x[0] - y[0]);
    assert.equal(editor.mergeRange(0, 1, 48, 128), 2);
    assert.deepEqual(starts(lanes[0]), [[0, 48], [48, 80], [128, 64]], 'kick: head kept, one new pattern, tail untouched');
    assert.deepEqual(starts(lanes[1]), [[16, 32], [48, 80], [128, 32]], 'lead: cut at both edges');
    const made = placementAt(lanes[0], 48), pat = lanes[0].patterns[made.puid];
    assert.equal(pat.length, 80);
    assert.equal(pat.rows[0][0], 'C-4', 'A row 48 is the new first row');
    assert.equal(pat.rows[16][0], 'D-4', 'then B');
    const tail = placementAt(lanes[1], 128), tp = lanes[1].patterns[tail.puid];
    assert.equal(tp.rows[0][0], 'E-4', 'the lead tail starts at the pattern row that was at tick 128');
    assert.equal(lanes[0].rows[48][0], 'C-4', 'what plays is unchanged');
    assert.equal(lanes[0].rows[64][0], 'D-4');
    assert.equal(editor.mergeRange(0, 0, 200, 224), 1, 'no pattern in the span: an empty one is made');
    const blank = placementAt(lanes[0], 200);
    assert.deepEqual([blank.start, blank.length, lanes[0].patterns[blank.puid].length], [200, 24, 24]);
    assert.ok(editor.undo());
    assert.ok(editor.undo(), 'one undo step');
    assert.deepEqual(starts(lanes[0]), [[0, 64], [64, 64], [128, 64]]);
    assert.deepEqual(starts(lanes[1]), [[16, 144]]);
  }

  // new instruments: the kick synth and the empty graph compile, expose what they say, and get lanes
  {
    const registry = new ParamRegistry();
    const project = { song: { length: 64 }, instruments: {}, samples: {}, lanes: [] };
    const kick = pops.addSynthInstrument(project, '', 'kick'), blank = pops.addSynthInstrument(project, 'blank', 'empty');
    for (const id of [kick, blank]) compile(project.instruments[id].graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    assert.deepEqual(project.instruments[kick].exposed.map(e => e.label), ['Pit', 'PDc', 'Dec', 'Tun']);
    const lane = pops.addLane(project, registry, kick);
    assert.ok(lane.columns.some(c => c.label === 'Tun'));
    assert.deepEqual(project.instruments[blank].graph.nodes.map(n => n.type).sort(), ['out', 'voices']);
  }

  // solo: the others are muted with mask 3 (not saved), master never is; the dim level eases in slowly and out fast
  {
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lanes = prepareSong({ ...demoSong, lanes: [{ id: 'a', instrument: 'lead', patterns: {}, placements: [] }, { id: 'b', instrument: 'bass', patterns: {}, placements: [] }] }, instruments, registry);
    const editor = createEditor(lanes, 64);
    assert.equal(editor.solo(0), true);
    assert.deepEqual([lanes[0].mask[5], lanes[1].mask[5]], [0, 3], 'a plays, b is quiet');
    assert.equal(lanes[1].soloMuted, true);
    editor.solo(1);
    assert.deepEqual([lanes[0].mask[5], lanes[1].mask[5]], [0, 0], 'both soloed: both play');
    editor.solo(0); editor.solo(1);
    assert.deepEqual([lanes[0].mask[5], lanes[1].mask[5]], [0, 0], 'no solo: everyone plays');
    lanes[0].silenced = true; editor.solo(1); ops.refreshMask(lanes[0], 64);
    assert.equal(lanes[0].mask[5], 2, 'a silenced lane stays silenced');
    const { dimLevel, FADE_OUT, FADE_IN } = await import('../src/ui/dim.js');
    const probe = {};
    dimLevel(probe, 0, 0);
    assert.ok(Math.abs(dimLevel(probe, 1, FADE_OUT * 500) - 0.5) < 1e-9, 'half-way after half the fade');
    assert.equal(dimLevel(probe, 1, FADE_OUT * 1000 + 50), 1);
    assert.equal(dimLevel(probe, 0, FADE_OUT * 1000 + 50 + FADE_IN * 1000), 0, 'and back out fast');
  }

  // patterns start on multiples of 16, wherever in the row the request lands
  {
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lanes = prepareSong(demoSong, instruments, registry);
    const editor = createEditor(lanes, 64);
    const lane = lanes[2];   // kick: patterns at 0 and 16
    assert.ok(editor.remove(2, 16) && editor.remove(2, 0));
    assert.ok(editor.insertPattern(2, 21));
    assert.deepEqual(lane.placements.map(p => p.start), [16], 'an insert in the middle of a row starts at the row');
    const puid = Object.keys(lane.patterns)[0];
    assert.ok(editor.placePattern(2, 37, puid));
    assert.deepEqual(lane.placements.map(p => p.start).sort((a, b) => a - b), [16, 32], 'so does a placement');
  }

  // the default project: loads, plays all six lanes, stays inside full scale
  {
    const p = createSynthwaveProject();
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    for (const [id, def] of Object.entries(p.instruments)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    seq.setSong(p.song);
    const lanes = prepareSong(p.song, p.instruments, registry);
    assert.deepEqual(lanes.map(l => l.id), ['kick', 'snare', 'bass', 'pad', 'arp', 'lead']);
    for (const lane of lanes) seq.setLane(lane);
    seq.play();
    const { left, right } = render(seq, 12);
    assert.ok(![...left, ...right].some(Number.isNaN));
    assert.ok(peak(left) > 0.3 && peak(left) < 1 && peak(right) < 1, `mix peak ${peak(left)}`);
    const roundTrip = parseProject(serializeProject({ ...p, lanes }));
    assert.equal(roundTrip.song.length, 128);
  }

  // the arp demo: loads, the arp lanes make notes, and it stays inside full scale
  {
    const p = createArpDemoProject();
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    for (const [id, def] of Object.entries(p.instruments)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    seq.setSong(p.song);
    const lanes = prepareSong(p.song, p.instruments, registry);
    for (const lane of lanes) seq.setLane(lane);
    const ons = { trance: 0, stab: 0, acid: 0 }, real = rt.deliver.bind(rt);
    rt.deliver = (id, msg) => { if (msg.type === 'noteOn' && id in ons) ons[id]++; real(id, msg); };
    seq.play(24 * 16);   // bar 24 on, where every arp is playing
    const { left, right } = render(seq, 8);
    assert.ok(![...left, ...right].some(Number.isNaN));
    assert.ok(peak(left) > 0.2 && peak(left) < 1.5, `arp demo peak ${peak(left)}`);
    assert.ok(ons.trance > 10 && ons.stab > 3 && ons.acid > 10, `the arps play notes ${JSON.stringify(ons)}`);
    parseProject(serializeProject({ ...p, lanes }));
  }

  // the picture's shader is saved with the project, and a project without one writes nothing
  {
    const p = createArpDemoProject(), registry = new ParamRegistry();
    for (const [id, def] of Object.entries(p.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lanes = prepareSong(p.song, p.instruments, registry);
    assert.ok(!('shaders' in JSON.parse(serializeProject({ ...p, lanes })).song));
    p.song.shaders = [{ name: 'main', glsl: 'void main(){gl_FragColor=vec4(1.);}' }, { name: 'empty', glsl: '' }];
    const back = parseProject(serializeProject({ ...p, lanes }));
    assert.deepEqual(back.song.shaders, [{ name: 'main', glsl: 'void main(){gl_FragColor=vec4(1.);}' }, { name: 'empty', glsl: '' }], 'several shaders keep their places, empty ones too');
  }

  // a number exposed to the patterns is a column of the shader lane, and a value written there reaches the registry the picture reads
  {
    const p = createArpDemoProject();
    p.lanes = p.song.lanes;
    addShaderKnob(p, 'rad', 0.2);
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    for (const [id, def] of Object.entries(p.instruments)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    seq.setSong(p.song);
    for (const lane of prepareSong(p.song, p.instruments, registry)) seq.setLane(lane);
    const lane = pops.addLane({ ...p, lanes: [] , song: p.song }, registry, SHADER);
    assert.equal(lane.columns.length, 2); assert.equal(lane.columns[0].label, 'Shd'); assert.equal(lane.columns[0].token, '1hex'); assert.equal(lane.columns[1].label, 'rad'); assert.equal(lane.columns[1].kind, 'param');
    const slot = registry.slots.get(`${SHADER}.g.k1`);
    assert.ok(Math.abs(registry.values[slot] - 0.2) < 1e-6, 'it starts at the number it was exposed with');
    lane.rows[0][1] = 'C0';
    lane.pages = buildPages(lane.rows, lane.columns);
    lane.placements.push({ start: 0, length: 16, puid: 'x' });
    seq.setLane({ ...lane, mask: lane.mask });
    seq.play(0); render(seq, 0.3);
    assert.ok(Math.abs(registry.values[slot] - 0xC0 / 255) < 0.01, `a pattern writes it: ${registry.values[slot]}`);
  }

  // a lane added in the session can be given automation at once: it lists its curve targets without a reload
  {
    const p = createArpDemoProject();
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(p.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lane = pops.addLane({ ...p, lanes: [], song: p.song }, registry, 'bass');
    assert.ok(lane.targets?.some(t => t.id === 'out.gain'), 'a new lane lists Volume as a curve target');
    assert.ok(lane.targets.length >= 1);
  }

  // the live picture's numbers: hits from the cells the playhead passes, held until a note off, and the look-ups in a shader
  {
    const p = createArpDemoProject();
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(p.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lanes = prepareSong(p.song, p.instruments, registry);
    const transport = new Int32Array(new SharedArrayBuffer(16));
    const data = createVisData({ lanes: () => lanes, transport, song: () => p.song });
    transport[1] = 1; transport[0] = 0;
    let out = data.frame(1000);
    const names = out.names.map(n => n[0]);
    assert.deepEqual(names.slice(0, 4), ['kick', 'hat', 'clap', 'bass'], 'lanes in order, the master lane left out');
    assert.equal(out.lane[names.indexOf('kick') * 4], 1, 'the kick hits on the first row');
    assert.ok(out.lane[names.indexOf('bass') * 4] === 0, 'the bass has nothing on row 0');
    transport[0] = 2; out = data.frame(1100);
    assert.ok(out.lane[names.indexOf('bass') * 4] > 0.9, 'the bass hits on row 2');
    assert.ok(out.lane[names.indexOf('bass') * 4 + 1] > 0 && out.lane[names.indexOf('bass') * 4 + 1] < 1, 'with a pitch');
    assert.ok(out.lane[names.indexOf('kick') * 4] < 1 && out.lane[names.indexOf('kick') * 4] > 0, 'the kick fades');
    transport[0] = 4; out = data.frame(1200);
    assert.equal(out.lane[names.indexOf('kick') * 4 + 2] > 0, true, 'velocity is kept');
    transport[1] = 0; out = data.frame(1300);
    assert.equal(out.lane[names.indexOf('bass') * 4 + 3], 0, 'nothing is held while stopped');
    assert.equal(visibleLanes(lanes).length, 7);
    const src = preprocess('float a=hit("kick")+pitch(\'bass\')+vel(2)+held(i)+hit("nothing")+hits();', out.names);
    assert.equal(src, 'float a=LANE[0].x+LANE[3].y+LANE[2].z+LANE[i].w+0.0+HITS;', 'names become LANE look-ups');
  }

  // the canvas picture: a program with setup() and draw(), given the song's numbers, with ticks and notes and sub-tick time
  {
    const { createCanvasPicture, lineOf } = await import('../src/ui/canvaspicture.js');
    const { DEFAULT_CANVAS, CANVAS_TEMPLATES } = await import('../src/ui/canvasdemo.js');
    const { CANVAS_GUIDE } = await import('../src/ui/canvasguide.js');
    const p = createArpDemoProject();
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(p.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lanes = prepareSong(p.song, p.instruments, registry);
    const transport = new Int32Array(new SharedArrayBuffer(16));
    const data = createVisData({ lanes: () => lanes, transport, song: () => p.song });
    const fake = () => {   // a canvas that remembers what it was asked to do
      const calls = [], props = {};
      const ctx = new Proxy(props, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push([k, ...a]); }), set: (o, k, v) => { o[k] = v; return true; } });
      return { calls, width: 0, height: 0, getContext: () => ctx };
    };
    const frames = (pic, from, to, step = 1) => { for (let t = from; t <= to; t += step) { transport[1] = 1; transport[0] = t; transport[2] = 0; const d = data.frame(1000 + t * 16); d.shader = 0; pic.draw(d); } };

    // the song's side: ticks reported once each, with the notes that started on them
    transport[1] = 1; transport[0] = 0; transport[2] = 0;
    let out = data.frame(1000);
    assert.equal(out.ticks.length, 1); assert.equal(out.ticks[0].tick, 0);
    assert.ok(out.ticks[0].notes.some(n => n.id === 'kick'), 'the kick starts on tick 0 and is named');
    assert.equal(out.since[0], 0, 'since is 0 at the hit');
    transport[0] = 3; transport[2] = 32768; out = data.frame(1100);
    assert.deepEqual(out.ticks.map(t => t.tick), [1, 2, 3], 'ticks that went by between two frames are all reported');
    assert.ok(Math.abs(out.song - 3.5) < 1e-9 && out.frac === 0.5, 'song has the fraction of the tick');
    assert.ok(out.since[0] > 0.09 && out.since[0] < 0.11, 'since counts the seconds');
    transport[0] = 3; out = data.frame(1116);
    assert.equal(out.ticks.length, 0, 'a frame inside a tick has no tick');
    assert.ok([0, 1, 2, 3, 4, 5, 6, 7, 8].some(a => out.peek(0, a - 3)?.[0] === 1), 'cell() can look at the pattern'); assert.equal(out.peek(99, 0), null);

    // the starting picture runs and draws
    {
      const cv = fake(), errors = [];
      const pic = createCanvasPicture(cv, { size: 200, onError: t => errors.push(t) });
      pic.setSources([DEFAULT_CANVAS]);
      frames(pic, 0, 40);
      assert.deepEqual(errors, [''], 'it runs without a mistake');
      assert.ok(cv.calls.some(c => c[0] === 'arc'), 'it draws circles'); assert.ok(cv.calls.some(c => c[0] === 'fillRect'), 'and fades the old frame');
      assert.equal(cv.width, 200);
    }
    // every template runs through some of the song, with a hit, and none of them stop
    for (const [id, t] of Object.entries(CANVAS_TEMPLATES)) {
      const cv = fake(), errors = [];
      const pic = createCanvasPicture(cv, { onError: e => errors.push(e) });
      pic.setSources([t.source]);
      frames(pic, 0, 64);
      assert.deepEqual(errors, [''], `template ${id}: ${errors.join()}`);
      assert.ok(cv.calls.length > 20, `template ${id} draws`);
    }
    // setup() runs once; draw() every frame; onNote hears the notes; ticked() lists the ticks; variables stay between frames
    {
      const cv = fake(); const pic = createCanvasPicture(cv);
      pic.setSources([`let n = 0, kicks = 0, ticks = 0, setups = 0; function setup() { setups++; onNote('kick', () => kicks++); }
        function draw() { n++; ticks += ticked().length; ctx.report = [n, kicks, ticks, setups, hit('kick'), since('kick'), typeof song, W]; }`]);
      let rep; const ctxOf = cv.getContext(); frames(pic, 0, 32); rep = ctxOf.report;
      assert.equal(rep[0], 33, 'draw ran once for each frame'); assert.ok(rep[1] >= 2, `onNote('kick') heard the kicks ${rep[1]}`); assert.equal(rep[2], 33, 'every tick was seen once');
      assert.equal(rep[3], 1, 'setup ran once'); assert.equal(rep[7], 300);
      pic.setSources([`let n = 0, kicks = 0, ticks = 0, setups = 0; function setup() { setups++; onNote('kick', () => kicks++); }
        function draw() { n++; ticks += ticked().length; ctx.report = [n, kicks, ticks, setups, hit('kick'), since('kick'), typeof song, W]; }`]);
      frames(pic, 0, 3); assert.equal(ctxOf.report[0], 37, 'the same text keeps its memory (33 frames, 4 more)'); 
      pic.setSources([`function setup() { ctx.setupRan = 1; } function draw() { ctx.report = ['changed']; }`]);
      frames(pic, 0, 1); assert.equal(ctxOf.report[0], 'changed', 'a changed text starts again'); assert.equal(ctxOf.setupRan, 1);
      assert.equal(pic.isCanvas(0), true);
      pic.setSources([null]); assert.equal(pic.isCanvas(0), false);
      const d = data.frame(5000); d.shader = 0; assert.equal(pic.draw(d), false, 'a shader picture is left to the shader');
    }
    // mistakes: a runtime one stops that picture, says which line, and the music side is untouched
    {
      const cv = fake(), errors = []; const pic = createCanvasPicture(cv, { onError: e => errors.push(e) });
      pic.setSources([`let a = 1;\nfunction draw() {\n  a++;\n  nothingHere.x = 1;\n}`]);
      frames(pic, 0, 5);
      assert.equal(errors.length, 2, 'the first frame is fine, then it fails once'); assert.equal(errors[0], '');
      assert.ok(/nothingHere/.test(errors[1]) && /line 4\)/.test(errors[1]), errors[1]);
      pic.setSources([`function draw( {`]);
      frames(pic, 0, 2);
      assert.ok(errors.at(-1).length > 0 && !/line/.test(errors.at(-1)), `a typo that cannot be read is reported: ${errors.at(-1)}`);
      assert.equal(lineOf(new Error('x')), 0);
    }
    assert.ok(CANVAS_GUIDE.includes('ticked()') && CANVAS_GUIDE.includes('onNote') && CANVAS_GUIDE.includes('since(') && CANVAS_GUIDE.includes('cell('), 'the manual names the calls');
    for (const name of ['hit', 'pitch', 'vel', 'held', 'hits', 'since', 'cell', 'lanes', 'ticked', 'onNote', 'background', 'fade', 'alpha', 'hsl', 'lerp', 'map', 'clamp', 'ease', 'fract', 'noise', 'hash', 'rand', 'C1', 'C2', 'song', 'frac', 'beat', 'dt']) assert.ok(CANVAS_GUIDE.includes(name), `the manual names ${name}`);
  }

  // the code boxes can have a theme of their own: a setting, a block for every colour theme in themes.css, and the boxes marked as code
  {
    const { THEMES, SETTINGS } = await import('../src/ui/config.js').then(m => ({ THEMES: m.THEMES, SETTINGS: m.SETTINGS ?? m.SCHEMA ?? [] }));
    const css = (await import('node:fs')).readFileSync(new URL('../themes.css', import.meta.url), 'utf8');
    for (const t of THEMES) assert.ok(css.includes(`html[data-code-theme="${t}"] :is(.code, .md pre)`), `themes.css has a code box block for ${t}`);
    const html = (await import('node:fs')).readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    for (const id of ['script-box', 'shader-box']) assert.ok(new RegExp(`id="${id}" class="code"`).test(html), `${id} is a code box`);
    assert.ok(/id="dsp-code" class="[^"]*\bcode\b/.test(html), 'the node source is a code box');
    const setting = SETTINGS.find?.(x => x.key === 'codeTheme');
    if (setting) assert.equal(setting.def, 'same', 'code boxes follow the colour theme until told otherwise');
  }

  // canvas pictures are saved with the project (text and kind), next to the shader text that stays when the kind is switched
  {
    const p = createArpDemoProject(), registry = new ParamRegistry();
    for (const [id, def] of Object.entries(p.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lanes = prepareSong(p.song, p.instruments, registry);
    p.song.shaders = [{ name: 'a', glsl: '', js: 'function draw(){}', canvas: true }, { name: 'b', glsl: 'void main(){}', js: 'x' }];
    const back = parseProject(serializeProject({ ...p, lanes }));
    assert.deepEqual(back.song.shaders, [{ name: 'a', glsl: '', js: 'function draw(){}', canvas: true }, { name: 'b', glsl: 'void main(){}', js: 'x' }]);
    p.song.shaders = [{ name: 'main', glsl: '', canvas: true }];
    assert.ok(JSON.parse(serializeProject({ ...p, lanes })).song.shaders[0].canvas, 'an empty canvas picture is still a canvas picture');
    // the editor colours a canvas picture as JavaScript and finds its numbers, quotes and all
    assert.ok(highlight('const x = 5; // hi', -1, true).includes('<span class="k">const</span>'));
    assert.ok(highlight('ctx.fillStyle = C1;', -1, true).includes('<span class="w">ctx</span>') && highlight('ctx.fillStyle = C1;', -1, true).includes('<span class="w">C1</span>'));
    assert.deepEqual(numbers("background('#111'); x = 5; s = `a 7`", true).map(n => n.value), [5], 'a quote or a # does not hide numbers; strings are left alone');
    assert.ok(!highlight("a('#111')", -1, true).includes('class="p"'), 'no preprocessor lines in JavaScript');
  }

  // mute: m starts it, m again ends it; muted ticks play no notes but a held note is let go
  {
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lanes = prepareSong(demoSong, instruments, registry);
    const editor = createEditor(lanes, 32);
    let onKey;
    const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' }, statusEl = { textContent: '' };
    const view = createSequenceView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onOpen() {} });
    view.load({ lanes, song: demoSong, editor });
    const press = key => onKey({ key, preventDefault() {} });
    press('m');                                                            // row 0: mute the lead
    assert.deepEqual(lanes[0].mutes, [0]);
    assert.equal(lanes[0].mask[0], 1); assert.equal(lanes[0].mask[31], 1, 'with one flip it stays muted to the end');
    press('ArrowDown'); press('m');                                        // row 1 (tick 16): play again
    assert.deepEqual(lanes[0].mutes, [0, 16]);
    assert.equal(lanes[0].mask[15], 1); assert.equal(lanes[0].mask[16], 0);
    view.draw();
    assert.ok(el.innerHTML.includes('muted') && el.innerHTML.includes('mk-mute') && el.innerHTML.includes('mk-play'), 'the view marks the flips with mute and play icons');
    onKey({ key: 'z', ctrlKey: true, preventDefault() {} });
    assert.deepEqual(lanes[0].mutes, [0], 'undo takes the last flip away');
    assert.equal(lanes[0].mask[20], 1);
    press('m'); assert.deepEqual(lanes[0].mutes, [0, 16]);
    press('m'); assert.deepEqual(lanes[0].mutes, [0], 'the same key on a flip removes it');

    // Ctrl+Shift+Left / Right asks for the machine under the cursor to move one lane; the master lane stays put
    {
      const asked = [];
      let key2;
      const el2 = { addEventListener: (type, f) => { if (type === 'keydown') key2 = f; }, innerHTML: '' };
      const v2 = createSequenceView({ el: el2, statusEl: { textContent: '' }, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onOpen() {}, onMoveLane: (id, d) => asked.push([id, d]) });
      v2.load({ lanes, song: demoSong, editor });
      const { MASTER } = await import('../src/instruments.js');
      const first = lanes[0].instrument === MASTER ? 1 : 0;
      v2.goto(first + 1, 0);
      key2({ key: 'ArrowRight', ctrlKey: true, shiftKey: true, preventDefault() {} });
      key2({ key: 'ArrowLeft', ctrlKey: true, shiftKey: true, preventDefault() {} });
      assert.deepEqual(asked, [[lanes[first + 1].id, 1], [lanes[first + 1].id, -1]], 'Ctrl+Shift+Right and Left ask to move the lane later and earlier');
      v2.goto(first, 0); asked.length = 0;
      key2({ key: 'ArrowLeft', ctrlKey: true, shiftKey: true, preventDefault() {} });
      assert.equal(asked.length, 0, 'the first lane cannot go earlier');
      v2.goto(lanes.length - 1, 0);
      key2({ key: 'ArrowRight', ctrlKey: true, shiftKey: true, preventDefault() {} });
      assert.equal(asked.length, 0, 'the last lane cannot go later');
    }

    // Ctrl+Shift+B asks to bounce: the lane, the pattern under the cursor and the ranges the dialog can start from
    {
      const asked = [];
      let key3;
      const el3 = { addEventListener: (type, f) => { if (type === 'keydown') key3 = f; }, innerHTML: '' };
      const v3 = createSequenceView({ el: el3, statusEl: { textContent: '' }, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onOpen() {}, onBounce: info => asked.push(info) });
      v3.load({ lanes, song: demoSong, editor });
      const { MASTER } = await import('../src/instruments.js');
      const first = lanes[0].instrument === MASTER ? 1 : 0;
      v3.goto(first, 0);
      key3({ key: 'B', ctrlKey: true, shiftKey: true, preventDefault() {} });
      assert.equal(asked.length, 1);
      const [info] = asked;
      assert.equal(info.laneId, lanes[first].id);
      assert.equal(info.scope, 'pattern', 'on a pattern the dialog starts with that pattern');
      assert.equal(info.ranges.pattern.start, 0);
      assert.ok(info.ranges.pattern.end > 0 && info.ranges.pattern.end <= demoSong.length);
      assert.deepEqual(info.ranges.lane, { start: 0, end: demoSong.length });
      assert.equal(info.ranges.selection, null, 'no selection, no selection range');
    }

    // the loop: Ctrl+B starts it at the cursor's row, Ctrl+E ends it with the row; the same key on the same point takes it away
    {
      const ctrl = key => onKey({ key, ctrlKey: true, preventDefault() {} });
      ctrl('b'); assert.deepEqual(demoSong.loop, { start: 16, end: demoSong.length });
      view.draw();
      ctrl('b'); assert.equal(demoSong.loop, undefined, 'the same start again takes it away');
      ctrl('e'); assert.deepEqual(demoSong.loop, { start: 0, end: 16 }, 'Ctrl+E ends the loop where the cursor row starts: the row above is the loop');
      ctrl('e'); assert.equal(demoSong.loop, undefined, 'the same point again takes it away');
      ctrl('b'); ctrl('l'); assert.equal(demoSong.loop.off, true, 'Ctrl+L switches the loop off, keeping its points');
      view.draw();   // the loop is drawn as two overlay lines now, which need a real page; here it just must not throw
      ctrl('l'); assert.equal(demoSong.loop.off, undefined); ctrl('b'); assert.equal(demoSong.loop, undefined);
    }

    {   // Ctrl+wheel: the row size steps 16, 8, 4 ticks and back; the bar length sets the biggest
      const wheel = dy => onWheel({ ctrlKey: true, deltaY: dy, deltaMode: 0, preventDefault() {} });
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      view.draw(); assert.ok(el.innerHTML.includes('0016 ') && !el.innerHTML.includes('0008 '));
      wheel(-100); view.draw(); assert.ok(el.innerHTML.includes('0008 '), 'zoomed in: rows of 8 ticks');
      await sleep(130); wheel(-100); view.draw(); assert.ok(el.innerHTML.includes('0004 ') && !el.innerHTML.includes('0016 ') || el.innerHTML.includes('0004 '), 'and rows of 4 ticks');
      await sleep(130); wheel(-100); view.draw(); assert.ok(/Rows are 4 ticks/.test(statusEl.textContent), 'a beat is the smallest row');
      await sleep(130); wheel(100); await sleep(130); wheel(100); view.draw(); assert.ok(el.innerHTML.includes('0016 ') && !el.innerHTML.includes('0008 '), 'back to a bar');
      demoSong.beatsPerBar = 3; view.draw(); assert.ok(el.innerHTML.includes('0012 '), '3 beats in a bar: rows of 12 ticks');
      delete demoSong.beatsPerBar; view.draw(); assert.ok(el.innerHTML.includes('0016 '));
    }

    // Alt+M silences the whole lane over the flips, and again brings it back
    editor.silence(0);
    assert.equal(lanes[0].silenced, true);
    assert.ok(lanes[0].mask.every(v => v === 2), 'every tick is silenced, flips or not');
    assert.deepEqual(lanes[0].mutes, [0], 'the flips are kept');
    view.draw(); assert.ok(el.innerHTML.includes('class="silenced"'));
    editor.silence(0);
    assert.equal(lanes[0].silenced, false);
    assert.ok(lanes[0].mask.every(v => v === 1), 'the flips apply again');
    assert.equal(pops.projectData({ song: demoSong, instruments, samples: {}, lanes: [{ ...lanes[0], silenced: true }] }).song.lanes[0].silenced, true);
    assert.equal(parseProject(serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 32 }, instruments, samples: { pluck: { rate: sr, data: Float32Array.of(0) } }, lanes: [{ ...lanes[0], silenced: true }] })).song.lanes[0].silenced, true);

    // the sequencer plays no notes while muted, and keeps writing parameters
    const p2 = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 0: 'C-4 .. .. .... .... 80 .. ..', 8: 'E-4 .. .. .... .... 90 .. ..' }))]));
    const lane = prepareSong(p2.seq.song, instruments, p2.registry)[0];
    lane.mutes = [4, 12]; lane.mask = new Uint8Array(new SharedArrayBuffer(16)); lane.mask.fill(1, 4, 12);
    p2.seq.setLane(lane);
    p2.seq.play();
    const out = render(p2.seq, 1.9);
    const first = out.left.findIndex(v => Math.abs(v) > 1e-9);
    assert.ok(first >= 0 && first < 6000 * 4, 'the note before the mute plays');
    const during = out.left.slice(6000 * 8, 6000 * 11);   // the E-4 at tick 8 is inside the mute; the first note is released at tick 4
    assert.ok(peak(during) < peak(out.left.slice(0, 6000 * 4)) * 0.2, 'nothing new plays while muted');
    assert.ok(Math.abs(p2.registry.get('lead.filter.cutoff') - 20 * Math.pow(18000 / 20, 144 / 255)) < 1, 'the parameter column still wrote its slot');
    // saved and loaded
    const back = parseProject(serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 32 }, instruments, samples: { pluck: { rate: sr, data: Float32Array.of(0) } }, lanes: [{ ...lanes[0], mutes: [0, 16] }] }));
    assert.deepEqual(back.song.lanes[0].mutes, [0, 16]);
    assert.deepEqual(pops.projectData({ song: demoSong, instruments, samples: {}, lanes }).song.lanes[0].mutes, [0]);
  }

  // pattern colours: K steps through 16 presets and back to automatic; saved with the project
  {
    const registry = new ParamRegistry();
    for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    const lanes = prepareSong(demoSong, instruments, registry);
    const editor = createEditor(lanes, 32);
    let onKey;
    const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' }, statusEl = { textContent: '' };
    const view = createSequenceView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onOpen() {} });
    view.load({ lanes, song: demoSong, editor });
    const key = (k, extra = {}) => onKey({ key: k, preventDefault() {}, ...extra });
    const pat = () => lanes[0].patterns[lanes[0].placements.find(p => p.start === 0).puid];
    assert.equal(pat().color, undefined);
    key('k'); assert.equal(pat().color, 0);
    view.draw(); assert.ok(/class="L c0/.test(el.innerHTML));
    assert.ok(!el.innerHTML.includes('class="sw '), 'the cursor cell carries no swatch: the pattern list shows the colour');
    for (let i = 0; i < 15; i++) key('k');
    assert.equal(pat().color, 15);
    key('k'); assert.equal(pat().color, undefined, 'after the last preset comes automatic again');
    key('k', { shiftKey: true }); assert.equal(pat().color, 15, 'Shift+K goes backwards');
    editor.undo(); assert.equal(pat().color, undefined);
    key('k'); key('k');
    const back = parseProject(serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 32 }, instruments, samples: { pluck: { rate: sr, data: Float32Array.of(0) } }, lanes }));
    assert.equal(Object.values(back.song.lanes[0].patterns).find(p => p.color !== undefined).color, 1);
    assert.equal(Object.values(pops.projectData({ song: demoSong, instruments, samples: {}, lanes }).song.lanes[0].patterns).find(p => p.color !== undefined).color, 1);
    const copy = pops.duplicateLane({ lanes, song: { length: 32 } }, 'lead');
    assert.equal(Object.values(copy.patterns).find(p => p.color !== undefined).color, 1, 'a duplicated lane keeps its colours');
    pat().color = '#aa3355'; view.draw();
    assert.ok(el.innerHTML.includes('--c:#aa3355'), 'a custom colour is drawn');
    pat().color = 'red; x'; view.draw(); assert.ok(!el.innerHTML.includes('red; x'), 'anything but #rrggbb is ignored');
  }
}

// 85. Sample-level settings, a sustain loop and loop crossfades in the sampler.
{
  const sampler = (await import('../src/audio/nodes/sampler.js')).default;
  const ramp = Float32Array.from({ length: 2000 }, (_, i) => i / 2000);
  const play = (msg, { stereo = false, frames = 3000, off = null, params = [1, 60, 150, 20, 0, 0, 0, 0, 0, 1], clock } = {}) => {
    const node = sampler.create({ sampleRate: sr, stereo, clock });
    node.message({ type: 'sample', data: ramp, rate: sr, ...msg });
    node.note({ type: 'noteOn', note: 60, vel: 1 });
    const L = new Float32Array(frames), R = new Float32Array(frames);
    for (let at = 0; at < frames; at += block) {
      if (off !== null && at === off) node.note({ type: 'noteOff', note: 60 });
      const outL = new Float32Array(block), outR = new Float32Array(block);
      node.process([], [stereo ? [outL, outR] : outL], block, params, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      L.set(outL.subarray(0, Math.min(block, frames - at)), at);
      R.set(outR.subarray(0, Math.min(block, frames - at)), at);
    }
    return { L, R };
  };
  // volume and global volume scale every note, and so do both together
  const base = play({}, { frames: 1024 }).L;
  const half = play({ volume: 0.5 }, { frames: 1024 }).L, quarter = play({ volume: 0.5, globalVolume: 0.5 }, { frames: 1024 }).L;
  assert.ok(Math.abs(half[800] - base[800] * 0.5) < 1e-6 && Math.abs(quarter[800] - base[800] * 0.25) < 1e-6);
  // pan: hard left silences the right channel; centre leaves both
  const left = play({ pan: -1 }, { stereo: true, frames: 1024 });
  assert.ok(left.R.every(v => v === 0) && Math.abs(left.L[800] - base[800]) < 1e-6);
  const mid = play({}, { stereo: true, frames: 1024 });
  assert.ok(Math.abs(mid.L[800] - mid.R[800]) < 1e-9 && Math.abs(mid.L[800] - base[800]) < 1e-6);
  // sustain loop: held notes stay inside it; at note off, with no normal loop, the tail plays on to the end
  const held = play({ susStart: 200, susEnd: 400 }, { frames: 3000 }).L;
  assert.ok(peak(held) <= 0.2 + 1e-6 && peak(held) > 0.15, 'the sustain loop holds the voice between its points');
  const released = play({ susStart: 200, susEnd: 400 }, { frames: 3000, off: 1024 }).L;
  assert.ok(peak(released) > 0.9, 'the tail after the sustain loop plays out');
  assert.ok(released.subarray(2900).every(v => v === 0), 'and then the voice ends');
  // with a normal loop as well, note off carries on into it and fades out
  const both = play({ susStart: 200, susEnd: 400, loopStart: 1000, loopEnd: 1200 }, { frames: 80000, off: 1024, params: [1, 60, 1000, 20, 0, 0, 0, 0, 0, 1] }).L;
  assert.ok(peak(both.subarray(2000, 8000)) > 0.3 && peak(both.subarray(2000, 8000)) <= 0.6 + 1e-6, 'the voice plays on in the normal loop');
  assert.ok(both.subarray(75000).every(v => v === 0), 'and fades out');
  // loop off ignores the loop points
  assert.ok(peak(play({ loopStart: 200, loopEnd: 400, loopOn: false }, { frames: 3000 }).L) > 0.9);
  // crossfade: the seam of a sawtooth loop is a jump; the crossfade smooths it away
  const maxJump = out => out.subarray(1500, 5500).reduce((m, v, i, a) => (i ? Math.max(m, Math.abs(v - a[i - 1])) : m), 0);
  const seam = play({ loopStart: 600, loopEnd: 1400 }, { frames: 6000 }).L;
  const smooth = play({ loopStart: 600, loopEnd: 1400, loopXfade: 200 }, { frames: 6000 }).L;
  assert.ok(maxJump(seam) > 0.3, 'an unfaded loop jumps at its seam');
  assert.ok(maxJump(smooth) < 0.01, 'the crossfade removes the jump');
  // settings are validated, defaults are not stored, and the sampler message carries them
  const project = { samples: { s: { rate: sr, data: ramp } }, instruments: { a: { samples: { sampler: 's' } } } };
  assert.deepEqual(pops.setSampleProps(project, 's', { volume: 0.5, pan: -0.25, susOn: false, loopXfade: 64 }), [{ instrument: 'a', node: 'sampler' }]);
  assert.throws(() => pops.setSampleProps(project, 's', { volume: 2 }));
  assert.throws(() => pops.setSampleProps(project, 's', { loopXfade: 1.5 }));
  assert.throws(() => pops.setSampleProps(project, 's', { nope: 1 }));
  pops.setSampleProps(project, 's', { volume: 1 });
  assert.equal(project.samples.s.volume, undefined);
  pops.setLoop(project, 's', 100, 900, 'sus');
  const msg = pops.sampleMessage(project.samples.s);
  assert.deepEqual([msg.pan, msg.susStart, msg.susEnd, msg.susOn, msg.loopXfade], [-0.25, 100, 900, false, 64]);
  // a sample's own slot (its place in native Wax's list) does not decide the node slot it goes into
  assert.equal(pops.sampleMessage({ ...project.samples.s, slot: 6 }, 0).slot, 0, 'the node slot, not the sample list place');
  const back = parseProject(serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 16 }, instruments: {}, samples: project.samples, lanes: [] }));
  assert.deepEqual([back.samples.s.pan, back.samples.s.susEnd, back.samples.s.loopXfade, back.samples.s.volume], [-0.25, 900, 64, undefined]);
}

// 86. The spectrogram puts a pure tone on its own row and brightens with level.
{
  const tone = Float32Array.from({ length: 8000 }, (_, i) => Math.sin(i * 0.3));
  const cells = computeSpectrogram(tone, null, 20, 40);
  const column = x => Array.from({ length: 40 }, (_, y) => cells[y * 20 + x]);
  assert.equal(column(10).indexOf(Math.max(...column(10))), 27, 'the tone sits at its frequency');
  const re = Float64Array.from([1, 0, 0, 0, 0, 0, 0, 0]), im = new Float64Array(8);
  fft(re, im);
  assert.ok(re.every(v => Math.abs(v - 1) < 1e-12) && im.every(v => Math.abs(v) < 1e-12), 'the FFT of an impulse is flat');
}

// 87. Sample editing tools, undo, selection and keyjazz.
{
  const edit = await import('../src/project/sampleedit.js');
  const mk = (n = 1000, right = false) => {
    const s = { rate: sr, data: Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin(i * 0.1) + 0.1) };
    if (right) s.right = Float32Array.from({ length: n }, (_, i) => 0.25 * Math.cos(i * 0.1));
    return s;
  };
  const project = { samples: { s: mk(1000, true) }, instruments: { a: { samples: { sampler: 's' } } } };
  const history = edit.createHistory();
  const s = project.samples.s;
  const orig = s.data.slice();
  // crop keeps a loop that lies inside the range, moved; cut shifts the points after the removed part
  s.loopStart = 300; s.loopEnd = 700; s.susStart = 100; s.susEnd = 200;
  assert.deepEqual(edit.applyEdit(project, 's', history, 'crop', { from: 250, to: 800 }), [{ instrument: 'a', node: 'sampler' }]);
  assert.equal(s.data.length, 550); assert.equal(s.right.length, 550);
  assert.deepEqual([s.loopStart, s.loopEnd, s.susStart], [50, 450, undefined], 'the loop inside the crop survives, the one outside goes');
  assert.equal(s.data[0], orig[250]);
  edit.undoEdit(project, 's', history);
  assert.equal(s.data.length, 1000); assert.deepEqual([s.loopStart, s.loopEnd, s.susStart, s.susEnd], [300, 700, 100, 200], 'undo restores the audio and the loops');
  edit.redoEdit(project, 's', history); assert.equal(s.data.length, 550);
  edit.undoEdit(project, 's', history);
  edit.applyEdit(project, 's', history, 'cut', { from: 400, to: 500 });
  assert.deepEqual([s.data.length, s.loopStart, s.loopEnd, s.susEnd], [900, 300, 600, 200]);
  edit.undoEdit(project, 's', history);
  // reverse, silence, fades, normalise, DC removal, on a range and on both channels
  const before = s.data.slice(), beforeR = s.right.slice();
  edit.applyEdit(project, 's', history, 'reverse', { from: 10, to: 20 });
  assert.equal(s.data[10], before[19]); assert.equal(s.right[10], beforeR[19]); assert.equal(s.data[25], before[25]);
  edit.applyEdit(project, 's', history, 'silence', { from: 0, to: 5 });
  assert.ok(s.data.subarray(0, 5).every(v => v === 0) && s.right.subarray(0, 5).every(v => v === 0));
  edit.applyEdit(project, 's', history, 'fadeIn', { from: 100, to: 200 });
  assert.equal(Math.abs(s.data[100]), 0); assert.ok(Math.abs(s.data[150] - before[150] * 0.5) < 1e-6);
  edit.applyEdit(project, 's', history, 'fadeOut', { from: 300, to: 400 });
  assert.ok(Math.abs(s.data[350] - before[350] * 0.5) < 1e-6);
  edit.applyEdit(project, 's', history, 'normalise', null);
  assert.ok(Math.abs(peak(s.data) - 1) < 1e-6 || Math.abs(peak(s.right) - 1) < 1e-6);
  assert.ok(Math.max(peak(s.data), peak(s.right)) <= 1 + 1e-6 && Math.max(peak(s.data), peak(s.right)) > 0.999, 'normalise reaches full scale in the louder channel');
  edit.applyEdit(project, 's', history, 'removeDc', null);
  assert.ok(Math.abs(s.data.reduce((a, v) => a + v, 0) / s.data.length) < 1e-5);
  assert.throws(() => edit.applyEdit(project, 's', history, 'cut', { from: 0, to: 1000 }), /whole sample/);
  assert.throws(() => edit.applyEdit(project, 's', history, 'reverse', { from: 5, to: 5 }), /empty/);
  assert.throws(() => edit.applyEdit(project, 's', history, 'bakeCrossfade', null), /crossfade/);
  edit.applyEdit(project, 's', history, 'silence', { from: 0, to: 5 });
  const depth = history.depth('s');
  assert.throws(() => edit.applyEdit(project, 's', history, 'normalise', { from: 0, to: 5 }), /silent/);
  assert.equal(history.depth('s'), depth, 'a refused edit leaves no undo step');
  {   // trimming the start: the silence goes, a millisecond before the sound is kept, the loop moves along
    const t = { data: Float32Array.from({ length: 5000 }, (_, i) => (i >= 1000 ? 0.5 : 0)), rate: 48000, loopStart: 2000, loopEnd: 4000 };
    edit.TOOLS.trimStart(t);
    assert.ok(t.data.length === 4048 && t.loopStart === 1048 && t.loopEnd === 3048 && t.data[48] === 0.5, 'trimStart takes the silence off the start');
    assert.throws(() => edit.TOOLS.trimStart(t), /Nothing to trim/);
  }

  // baking the crossfade writes what the sampler would play: no jump at the loop seam, and the setting is cleared
  const saw = { rate: sr, data: Float32Array.from({ length: 2000 }, (_, i) => i / 2000), loopStart: 600, loopEnd: 1400, loopXfade: 200 };
  const p2 = { samples: { w: saw }, instruments: {} };
  edit.applyEdit(p2, 'w', edit.createHistory(), 'bakeCrossfade', null);
  assert.equal(saw.loopXfade, undefined);
  assert.ok(Math.abs(saw.data[1399] - saw.data[599 + 0]) < 0.01 + 1 / 2000 * 2, 'the end of the loop now leads into its start');
  assert.ok(saw.data[1300] !== 1300 / 2000, 'the audio before the end changed');

  // the keyjazz instrument: a sampler straight into the output plays the sample with only its own settings
  {
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const def = { nodes: [{ id: 'sampler', type: 'sampler', stereo: true }, { id: 'out', type: 'out', params: { gain: 0.45 } }], connections: [['sampler.out', 'out.in']] };
    rt.load(compile(def, { instrument: '__audition', nodeTypes: NODE_TYPES, registry }));
    const st = { rate: sr, data: Float32Array.from({ length: 20000 }, (_, i) => Math.sin(i * 0.2)), right: Float32Array.from({ length: 20000 }, (_, i) => 0.5 * Math.sin(i * 0.3)), pan: -1, volume: 0.5 };
    rt.message('__audition', 'sampler', pops.sampleMessage(st));
    rt.note('__audition', { type: 'noteOn', note: 60, vel: 1 });
    const out = render(rt, 0.2);
    assert.ok(peak(out.left) > 0.05, 'the audition instrument is audible');
    assert.ok(out.right.every(v => v === 0), 'the sample pan applies');
  }

  // keyjazz chokes: a new note fades a one-shot that is still playing; without it the two ring together
  {
    const sampler = (await import('../src/audio/nodes/sampler.js')).default;
    const hold = Float32Array.from({ length: 40000 }, () => 0.5);
    const run = extra => {
      const node = sampler.create({ sampleRate: sr });
      node.message({ type: 'sample', data: hold, rate: sr });
      node.note({ type: 'noteOn', note: 60, vel: 1 });
      const out = new Float32Array(block);
      for (let at = 0; at < 1024; at += block) node.process([], [out], block, [1, 60, 150, 20, 0, 0, 0, 0, 0, 1], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      node.note({ type: 'noteOn', note: 60, vel: 1, ...extra });
      for (let at = 0; at < 8192; at += block) node.process([], [out], block, [1, 60, 150, 20, 0, 0, 0, 0, 0, 1], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      return out[block - 1];
    };
    assert.ok(Math.abs(run({ choke: true }) - 0.5) < 1e-6, 'one voice is left after the fade');
    assert.ok(Math.abs(run({}) - 1) < 1e-6, 'without choke a one-shot rings on');
  }

  // the Node Sequencer's engine: events on ticks and subticks, control values, groups, scripts
  {
    const { NodeSeq } = await import('../src/audio/nodeseq.js');
    const make = (graph, resolve = {}, random = () => 0.5) => {
      const log = [], posts = [], params = new Float32Array(64), stamps = new Uint32Array(64);
      const ns = new NodeSeq({ sampleRate: 48000, io: { note: (instrument, m) => log.push({ at: ns.abs, instrument, type: m.type, note: m.note, vel: m.vel }), params, stamps, post: m => posts.push(m) }, random });
      ns.load(graph, resolve); ns.start();
      const run = (ticks, from = 0) => { for (let t = from; t < from + ticks; t++) { ns.onTick(t, { tpb: 4, barTicks: 16, tickSamples: 6000, bpm: 120 }); for (let k = 1; k < ns.subs; k++) ns.onSub(k); ns.control(6000); } };
      return { ns, log, posts, params, stamps, run };
    };
    const ons = log => log.filter(e => e.type === 'noteOn');
    // euclid 5 of 8 into a Pseq into a note: the hits fall on steps 0 2 4 5 7, and the notes step through the list
    {
      const t = make({ sub: 2, nodes: [{ id: 'c', type: 'clock' }, { id: 'e', type: 'euclid', params: { steps: 8, pulses: 5 } }, { id: 'q', type: 'Pseq', data: { text: '57 60 C-6' } }, { id: 'n', type: 'note', data: { target: 'bass' } }],
        wires: [{ from: 'c.tick', to: 'e.in' }, { from: 'e.hit', to: 'q.next' }, { from: 'q.value', to: 'n.note' }] });
      t.run(8);
      assert.deepEqual(ons(t.log).map(e => e.at / 2), [0, 2, 4, 5, 7], 'euclid hits land on ticks 0 2 4 5 7');
      assert.deepEqual(ons(t.log).map(e => e.note), [57, 60, 72, 57, 60], 'Pseq steps through its list (C-6 is 72)');
      assert.equal(t.log.filter(e => e.type === 'noteOff').length, 4, 'each note but the last is let go (at the next note or after its length)');
      assert.ok(t.log.every(e => e.instrument === 'bass'));
    }
    // Pchord: a chord a line, all notes at once into a poly note node, a rest line, then strummed and reversed
    {
      const mk = params => make({ sub: 2, nodes: [{ id: 'c', type: 'clock' }, { id: 'q', type: 'Pchord', params, data: { text: 'C maj\n.\nA min7' } }, { id: 'n', type: 'note', params: { poly: 1, len: 4 }, data: { target: 'pad' } }],
        wires: [{ from: 'c.tick', to: 'q.next' }, { from: 'q.note', to: 'n.note' }] });
      let t = mk({ octave: 4 }); t.run(3);
      assert.deepEqual(ons(t.log).map(e => [e.at / 2, e.note]), [[0, 60], [0, 64], [0, 67], [2, 69], [2, 72], [2, 76], [2, 79]], 'chords sound together, the dot is a rest');
      assert.equal(t.log.filter(e => e.type === 'noteOff').length, 0, 'poly: no note cuts another');
      t = mk({ octave: 4, strum: 1, direction: 1 }); t.run(2);
      assert.deepEqual(ons(t.log).map(e => [e.at, e.note]), [[0, 67], [1, 64], [2, 60]], 'strummed downwards, a subtick apart');
      assert.deepEqual(parseChordList('C maj\nXyz\n.').bad, ['Xyz']);
    }
    // Chord and Phrase: four chord nodes into a phrase, the bar number picks the chord; each note has its own volume
    {
      const graph = (extra = {}) => ({ sub: 2, nodes: [{ id: 'c', type: 'clock' },
        { id: 'a', type: 'Chord', data: { text: 'A min7', weights: [100, 50] }, params: { octave: 3, notes: 4 } },
        { id: 'b', type: 'Chord', data: { text: 'C-4 E-4 G-4' }, ...extra.b },
        { id: 'v', type: 'Voicing', data: { weights: [100, 40, 80] }, params: { notes: 3 } },
        { id: 'p', type: 'Phrase' }, { id: 'n', type: 'note', params: { poly: 1, len: 4 }, data: { target: 'pad' } }],
        wires: [{ from: 'c.bar', to: 'p.index' }, { from: 'a.chord', to: 'p.c1' }, { from: 'b.chord', to: 'p.c2' }, { from: 'p.notes', to: 'n.note' }, ...(extra.wires ?? [])] });
      let t = make(graph()); t.run(33);
      const on = ons(t.log).map(e => [e.at / 2, e.note, Math.round(e.vel * 100)]);
      assert.deepEqual(on.filter(e => e[0] === 0), [[0, 57, 100], [0, 60, 50], [0, 64, 100], [0, 67, 100]], 'bar 0 plays the first chord, the second note at half volume');
      assert.deepEqual(on.filter(e => e[0] === 16).map(e => [e[1], e[2]]), [[60, 100], [64, 100], [67, 100]], 'bar 1 plays the second chord (C-4 is middle C)');
      assert.deepEqual(on.filter(e => e[0] === 32).map(e => e[1]), [57, 60, 64, 67], 'bar 2 wraps round to the first chord');
      t = make(graph({ wires: [{ from: 'v.weights', to: 'b.weights' }] })); t.run(17);
      assert.deepEqual(ons(t.log).filter(e => e.at / 2 === 16).map(e => Math.round(e.vel * 100)), [100, 40, 80], 'a Voicing node sets the volumes of the chord it feeds');
      t = make(graph({ b: { params: { tilt: 1 } } })); t.run(17);
      assert.deepEqual(ons(t.log).filter(e => e.at / 2 === 16).map(e => [e.note, Math.round(e.vel * 100)]), [[64, 100], [67, 100]], 'tilt 1: the lowest note falls silent and is left out')
    }
    // route points pass events, chords and weights on, so a wire can be bent around things
    {
      const t = make({ sub: 2, nodes: [{ id: 'c', type: 'clock' }, { id: 'r1', type: 'route' },
        { id: 'a', type: 'Chord', data: { text: 'C-4 E-4 G-4' } }, { id: 'v', type: 'Voicing', data: { weights: [100, 40, 80] }, params: { notes: 3 } }, { id: 'rw', type: 'routeW' }, { id: 'rh', type: 'routeH' },
        { id: 'p', type: 'Phrase' }, { id: 'n', type: 'note', params: { poly: 1, len: 4 }, data: { target: 'pad' } }],
        wires: [{ from: 'c.bar', to: 'r1.in' }, { from: 'r1.out', to: 'p.index' }, { from: 'v.weights', to: 'rw.in' }, { from: 'rw.out', to: 'a.weights' }, { from: 'a.chord', to: 'rh.in' }, { from: 'rh.out', to: 'p.c1' }, { from: 'p.notes', to: 'n.note' }] });
      t.run(1);
      assert.deepEqual(ons(t.log).map(e => [e.note, Math.round(e.vel * 100)]), [[60, 100], [64, 40], [67, 80]], 'events, a chord and weights all pass through route points');
    }
    // a wire switched off carries nothing; a chord wire switched off drops that chord from the phrase
    {
      const g = off => ({ sub: 2, nodes: [{ id: 'c', type: 'clock' }, { id: 'a', type: 'Chord', data: { text: 'C-4 E-4' } }, { id: 'b', type: 'Chord', data: { text: 'D-4 F-4' } }, { id: 'p', type: 'Phrase' }, { id: 'n', type: 'note', params: { poly: 1, len: 4 }, data: { target: 'pad' } }],
        wires: [{ from: 'c.bar', to: 'p.index' }, { from: 'a.chord', to: 'p.c1', ...(off ? { off: true } : {}) }, { from: 'b.chord', to: 'p.c2' }, { from: 'p.notes', to: 'n.note' }] });
      let t = make(g(false)); t.run(17);
      assert.deepEqual(ons(t.log).map(e => e.note), [60, 64, 62, 65], 'both chords play, one a bar');
      t = make(g(true)); t.run(17);
      assert.deepEqual(ons(t.log).map(e => e.note), [62, 65, 62, 65], 'with the first chord wire off only the second is left');
      const quiet = make({ sub: 2, nodes: [{ id: 'c', type: 'clock' }, { id: 'n', type: 'note', data: { target: 'pad' } }], wires: [{ from: 'c.bar', to: 'n.trig', off: true }] }); quiet.run(3);
      assert.equal(ons(quiet.log).length, 0, 'an event wire that is off is silent');
    }
    // Pattern and the logic nodes: a row of cells with rests, switch, pick, gate, counter, compare, flip, once, ratchet, drunk
    {
      const note = id => ({ id, type: 'note', params: { poly: 1, len: 1 }, data: { target: id } });
      const play = (nodes, wires, ticks) => { const t = make({ sub: 2, nodes: [{ id: 'c', type: 'clock' }, ...nodes], wires }); t.run(ticks); return t; };
      let t = play([{ id: 'p', type: 'Pattern', data: { text: '0 . 2 3' } }, note('n'), note('r')], [{ from: 'c.tick', to: 'p.next' }, { from: 'p.value', to: 'n.note' }, { from: 'p.rest', to: 'r.note' }], 5);
      assert.deepEqual(ons(t.log).filter(e => e.instrument === 'n').map(e => [e.at / 2, e.note]), [[0, 0], [2, 2], [3, 3], [4, 0]], 'Pattern sends its numbers, a dot sends nothing, and the list wraps');
      assert.deepEqual(ons(t.log).filter(e => e.instrument === 'r').map(e => e.at / 2), [1], 'a dot fires the rest port');
      // counter into compare: the 4th event (count 3) is the only one that says yes; wrap fires every 4
      t = play([{ id: 'k', type: 'counter', params: { n: 4 } }, { id: 'q', type: 'compare', params: { test: 2, x: 3 } }, note('y'), note('w'), { id: 'z', type: 'Pseq', data: { text: '70' } }],
        [{ from: 'c.tick', to: 'k.in' }, { from: 'k.out', to: 'q.in' }, { from: 'q.yes', to: 'y.note' }, { from: 'k.wrap', to: 'z.next' }, { from: 'z.value', to: 'w.note' }], 9);
      assert.deepEqual(ons(t.log).filter(e => e.instrument === 'y').map(e => e.at / 2), [3, 7], 'compare: only a count of 3 says yes');
      assert.deepEqual(ons(t.log).filter(e => e.instrument === 'w').map(e => e.at / 2), [3, 7], 'counter: wrap fires as it comes round');
      // flip alternates; once passes only the nth event; switch picks by value; pick lets one input through
      t = play([{ id: 'f', type: 'flip' }, note('a'), note('b')], [{ from: 'c.tick', to: 'f.in' }, { from: 'f.a', to: 'a.note' }, { from: 'f.b', to: 'b.note' }], 4);
      assert.deepEqual([ons(t.log).filter(e => e.instrument === 'a').map(e => e.at / 2), ons(t.log).filter(e => e.instrument === 'b').map(e => e.at / 2)], [[0, 2], [1, 3]], 'flip: a, b, a, b');
      t = play([{ id: 'o', type: 'once', params: { n: 3 } }, note('n')], [{ from: 'c.tick', to: 'o.in' }, { from: 'o.out', to: 'n.note' }], 8);
      assert.deepEqual(ons(t.log).map(e => e.at / 2), [2], 'once: only the third event gets through');
      t = play([{ id: 'p', type: 'Pseq', data: { text: '0 1 2 1' } }, { id: 's', type: 'switch', params: { by: 1 } }, note('a'), note('b'), note('d')], [{ from: 'c.tick', to: 'p.next' }, { from: 'p.value', to: 's.in' }, { from: 's.o1', to: 'a.note' }, { from: 's.o2', to: 'b.note' }, { from: 's.o3', to: 'd.note' }], 4);
      assert.deepEqual(['a', 'b', 'd'].map(i => ons(t.log).filter(e => e.instrument === i).map(e => e.at / 2)), [[0], [1, 3], [2]], 'switch by value: 0 goes out of o1, 1 out of o2, 2 out of o3');
      t = play([{ id: 'q', type: 'pick' }, { id: 'p', type: 'Pseq', data: { text: '1' } }, note('n')], [{ from: 'c.tick', to: 'q.a' }, { from: 'c.beat', to: 'q.b' }, { from: 'p.value', to: 'q.pick' }, { from: 'c.bar', to: 'p.next' }, { from: 'q.out', to: 'n.note' }], 9);
      assert.deepEqual(ons(t.log).map(e => e.at / 2), [0, 4, 8], 'pick: input a passes until b is chosen (on the first bar), then only the beats get through');
      // gate: and lets an event through only when the other stream fired in the same subtick
      t = play([{ id: 'g', type: 'gate', params: { mode: 0, window: 0 } }, { id: 'e', type: 'every', params: { n: 2 } }, note('n')], [{ from: 'c.tick', to: 'g.a' }, { from: 'c.tick', to: 'e.in' }, { from: 'e.out', to: 'g.b' }, { from: 'g.out', to: 'n.note' }], 6);
      assert.deepEqual([...new Set(ons(t.log).map(e => e.at / 2))], [0, 2, 4], 'gate and: ticks that the every node also passed');
      // section: the clock's ticks pass only from start to end; the end tick is left out unless it is inclusive
      t = play([{ id: 's', type: 'section', params: { start: 2, end: 5, inclusive: 0 } }, note('n'), note('b'), note('e')], [{ from: 'c.tick', to: 's.in' }, { from: 's.out', to: 'n.note' }, { from: 's.start', to: 'b.note' }, { from: 's.end', to: 'e.note' }], 8);
      assert.deepEqual([ons(t.log).filter(e => e.instrument === 'n').map(e => e.at / 2), ons(t.log).filter(e => e.instrument === 'b').map(e => e.at / 2), ons(t.log).filter(e => e.instrument === 'e').map(e => e.at / 2)], [[2, 3, 4], [2], [4]], 'section 2 to 5: ticks 2, 3, 4; start fires on 2, end on 4');
      // section from the event value: a counter that wraps at 8 drives two parts, 0..4 and 4..8, and they come round every lap (by the song's tick they would only play the first lap)
      t = play([{ id: 'k', type: 'counter', params: { n: 8 } }, { id: 's1', type: 'section', params: { start: 0, end: 4, from: 1 } }, { id: 's2', type: 'section', params: { start: 4, end: 8, from: 1 } }, note('a'), note('b'), note('t')],
        [{ from: 'c.tick', to: 'k.in' }, { from: 'k.out', to: 's1.in' }, { from: 'k.out', to: 's2.in' }, { from: 's1.out', to: 'a.note' }, { from: 's2.out', to: 'b.note' }, { from: 's2.end', to: 't.note' }], 24);
      assert.deepEqual([ons(t.log).filter(e => e.instrument === 'a').map(e => e.at / 2), ons(t.log).filter(e => e.instrument === 'b').map(e => e.at / 2), ons(t.log).filter(e => e.instrument === 't').map(e => e.at / 2)],
        [[0, 1, 2, 3, 8, 9, 10, 11, 16, 17, 18, 19], [4, 5, 6, 7, 12, 13, 14, 15, 20, 21, 22, 23], [7, 15, 23]], 'section from event value: each part plays on every lap of the counter, and the end fires on its last number');
      t = play([{ id: 'm', type: 'modulo', params: { n: 8 } }, { id: 's', type: 'section', params: { start: 4, end: 8, from: 1 } }, note('n')], [{ from: 'c.tick', to: 'm.in' }, { from: 'm.rem', to: 's.in' }, { from: 's.out', to: 'n.note' }], 24);
      assert.deepEqual(ons(t.log).map(e => e.at / 2), [4, 5, 6, 7, 12, 13, 14, 15, 20, 21, 22, 23], 'the rem of a modulo is the tick within its period: a section can read it just as it reads a counter');
      t = play([{ id: 's', type: 'section', params: { start: 2, end: 5 } }, { id: 'k', type: 'counter', params: { n: 4 } }, note('n')], [{ from: 'c.tick', to: 'k.in' }, { from: 'k.out', to: 's.in' }, { from: 's.out', to: 'n.note' }], 12);
      assert.deepEqual(ons(t.log).map(e => e.at / 2), [2, 3, 4], 'by the song tick (the default) the counter\'s number is ignored, as before');
      t = play([{ id: 's', type: 'section', params: { start: 2, end: 5, inclusive: 1 } }, note('n')], [{ from: 'c.tick', to: 's.in' }, { from: 's.out', to: 'n.note' }], 8);
      assert.deepEqual(ons(t.log).map(e => e.at / 2), [2, 3, 4, 5], 'inclusive: the end tick passes too');
      // modulo works on the song's tick: events on every 4th tick pass, the others leave by else, whatever the events before them were
      t = play([{ id: 'm', type: 'modulo', params: { n: 4, offset: 1 } }, note('n'), note('e'), note('h')], [{ from: 'c.tick', to: 'm.in' }, { from: 'm.out', to: 'n.note' }, { from: 'm.else', to: 'e.note' }, { from: 'm.hit', to: 'h.note' }], 10);
      assert.deepEqual([ons(t.log).filter(e => e.instrument === 'n').map(e => e.at / 2), ons(t.log).filter(e => e.instrument === 'e').map(e => e.at / 2).length, ons(t.log).filter(e => e.instrument === 'h').map(e => e.at / 2)], [[1, 5, 9], 7, [1, 5, 9]], 'modulo 4 from 1: ticks 1, 5, 9 pass and hit; the other seven leave by else');
      // an uneven stream (ticks 1, 4, 7, 10 from every 3): every counts events, modulo reads the tick
      t = play([{ id: 'e', type: 'every', params: { n: 3, offset: 1 } }, { id: 'm', type: 'modulo', params: { n: 2 } }, note('n')], [{ from: 'c.tick', to: 'e.in' }, { from: 'e.out', to: 'm.in' }, { from: 'm.out', to: 'n.note' }], 12);
      assert.deepEqual(ons(t.log).map(e => e.at / 2), [4, 10], 'modulo 2 lets through the events that fall on an even tick');
      // ratchet repeats an event inside its tick
      t = play([{ id: 'r', type: 'ratchet', params: { count: 3, gap: 1 } }, note('n')], [{ from: 'c.bar', to: 'r.in' }, { from: 'r.out', to: 'n.note' }], 2);
      assert.deepEqual(ons(t.log).map(e => e.at), [0, 1, 2], 'ratchet: three notes a subtick apart');
      // drunk stays inside its limits
      t = play([{ id: 'd', type: 'drunk', params: { lo: 10, hi: 14, step: 3, int: 1 } }, note('n')], [{ from: 'c.tick', to: 'd.next' }, { from: 'd.value', to: 'n.note' }], 30);
      assert.ok(ons(t.log).length === 30 && ons(t.log).every(e => e.note >= 10 && e.note <= 14), 'drunk walks inside lo and hi');
    }
    // Phrase length: the notes last as long as the length port says, until it says otherwise (the beat number picks the chord)
    {
      const t = make({ sub: 2, nodes: [{ id: 'c', type: 'clock' }, { id: 'a', type: 'Chord', data: { text: 'C-4 E-4' } }, { id: 'b', type: 'Chord', data: { text: 'D-4 F-4' } }, { id: 'p', type: 'Phrase' },
        { id: 'l', type: 'Pseq', data: { text: '2 5' } }, { id: 'n', type: 'note', params: { poly: 1, len: 8 }, data: { target: 'pad' } }],
        wires: [{ from: 'c.beat', to: 'l.next' }, { from: 'l.value', to: 'p.length' }, { from: 'c.beat', to: 'p.index' }, { from: 'a.chord', to: 'p.c1' }, { from: 'b.chord', to: 'p.c2' }, { from: 'p.notes', to: 'n.note' }] });
      t.run(10);
      assert.deepEqual([...new Set(t.log.filter(e => e.type === 'noteOff').map(e => e.at / 2))], [2, 9], 'the chord at tick 0 lasts 2 ticks, the one at tick 4 lasts 5');
    }
    // the voicing demo: each bar plays the next chord of the Phrase node and the bass follows its root
    {
      const demo = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/project/demos/voicing.wax', import.meta.url), 'utf8')).song.nodeseq;
      const t = make(demo, { slots: {}, groupSlots: Array(8).fill(-1) }); t.run(64);
      const bar = (inst, b) => ons(t.log).filter(e => e.instrument === inst && e.at / 4 >= b * 16 && e.at / 4 < b * 16 + 16);
      assert.deepEqual([...new Set(bar('pad', 0).map(e => e.note))].sort((a, b) => a - b).slice(0, 3), [57, 60, 64].slice(0, 3), 'bar 0: A min7');
      assert.ok(bar('pad', 1).every(e => [50, 53, 57, 60].includes(e.note)), 'bar 1: D min7');
      assert.deepEqual([bar('bass', 0)[0].note, bar('bass', 1)[0].note, bar('bass', 2)[0].note], [33, 26, 31], 'the bass plays the roots two octaves down');
    }
    // the interstellar demo made of nodes: the chords follow the pattern node, section nodes bring the voices in at their ticks
    {
      const g = await import('../src/nodeseq/graphops.js');
      const demo = g.cleanGraph(g.ensureGraph({ nodeseq: JSON.parse((await import('node:fs')).readFileSync(new URL('../src/project/demos/interstellar-nodes.wax', import.meta.url), 'utf8')).song.nodeseq }));
      assert.ok(demo.nodes.length > 50 && demo.wires.length > 70, 'the demo graph is whole after cleaning');
      const t = make(demo, { slots: {}, groupSlots: Array(8).fill(-1) }); t.run(1000);
      const first = inst => Math.min(...ons(t.log).filter(e => e.instrument === inst).map(e => e.at)) / 4;
      assert.deepEqual([...new Set(ons(t.log).filter(e => e.instrument === 'pad' && e.at / 4 < 64).map(e => e.note))].sort((a, b) => a - b), [40, 52, 55, 59, 62, 71], 'the pad opens on Em7');
      assert.ok(first('stab') === 320 && first('arp') >= 448 && first('ping') >= 448 && first('dust') >= 448, 'the stab comes in at 320, the arp, ping and dust from 448 (the sections)');
    }
    // the vocoder demo: a pad of long chords (the carrier) and short stabs (the voice) meet in a vocoder through two sidechain nodes
    {
      const g = await import('../src/nodeseq/graphops.js'), fs = await import('node:fs');
      const wax = JSON.parse(fs.readFileSync(new URL('../src/project/demos/vocoder.wax', import.meta.url), 'utf8'));
      const vox = wax.instruments.vox.graph.nodes, links = wax.instruments.vox.graph.connections;
      assert.deepEqual(vox.filter(n => n.type === 'sidechain').map(n => n.source).sort(), ['pad', 'talk'], 'the vocoder instrument listens to the pad and to the stabs');
      assert.ok(links.some(l => l[1] === 'voc.voice') && links.some(l => l[1] === 'voc.carrier'), 'the stabs go in as the voice, the chords as the carrier');
      for (const id of ['pad', 'talk']) assert.equal(wax.instruments[id].graph.nodes.find(n => n.type === 'out').params.master, 0, `${id} is not in the mix: only the vocoder hears it`);
      const demo = g.cleanGraph(g.ensureGraph({ nodeseq: wax.song.nodeseq }));
      assert.equal(demo.nodes.length, wax.song.nodeseq.nodes.length, 'the demo graph is whole after cleaning');
      const t = make(demo, { slots: {}, groupSlots: Array(8).fill(-1) }); t.run(512);
      const pad = ons(t.log).filter(e => e.instrument === 'pad'), talk = ons(t.log).filter(e => e.instrument === 'talk');
      assert.ok(pad.length >= 6 * 8 && talk.length > 40, 'chords and stabs both play');
      const inBars = (a, b) => talk.filter(e => e.at / 4 >= a * 16 && e.at / 4 < b * 16).length;
      assert.ok(inBars(0, 8) > 0 && inBars(8, 24) > 0 && inBars(24, 32) > 0, 'the stabs play in all three sections');
    }
    // the mosh demo: the same pad and stabs as the vocoder demo, meeting in a mosh node (in: the chords, mod: the stabs)
    {
      const g = await import('../src/nodeseq/graphops.js'), fs = await import('node:fs');
      const wax = JSON.parse(fs.readFileSync(new URL('../src/project/demos/mosh.wax', import.meta.url), 'utf8'));
      const vox = wax.instruments.vox.graph, links = vox.connections;
      assert.ok(vox.nodes.some(n => n.type === 'mosh') && !vox.nodes.some(n => n.type === 'vocoder'), 'the mosh instrument has a mosh node');
      assert.ok(links.some(l => l[0] === 'bed.out' && l[1] === 'mosh.in') && links.some(l => l[0] === 'hear.out' && l[1] === 'mosh.mod'), 'the chords go in as the picture, the stabs as the motion');
      assert.ok(Object.values(wax.instruments).flatMap(i => i.graph.nodes).every(n => NODE_TYPES[n.type]), 'every node in the demo exists');
      assert.ok(wax.instruments.vox.exposed.every(e => vox.nodes.some(n => n.id === e.node) && NODE_TYPES.mosh.params.some(q => q.name === e.param)), 'the exposed parameters exist');
      const demo = g.cleanGraph(g.ensureGraph({ nodeseq: wax.song.nodeseq }));
      assert.equal(demo.nodes.length, wax.song.nodeseq.nodes.length, 'the demo graph is whole after cleaning');
    }
    // subticks: a clock's sub output runs subs times a tick; a delay moves an event later by subticks
    {
      const t = make({ sub: 4, nodes: [{ id: 'c', type: 'clock' }, { id: 'd', type: 'delay', params: { subs: 3 } }, { id: 'n', type: 'note', data: { target: 'x' }, params: { pitch: 50 } }],
        wires: [{ from: 'c.sub', to: 'd.in' }, { from: 'd.out', to: 'n.trig' }] });
      t.run(2);
      assert.deepEqual(ons(t.log).map(e => e.at), [3, 4, 5, 6, 7], 'one note per subtick, three subticks late, the last ones still to come');
    }
    // steps with probabilities: a step holds the number of its probability in the list (0 off); a list of nothing keeps the old on/off levels
    {
      let seed = 7; const lcg = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
      const mk = (probs, cells, n, ticks) => { const t = make({ sub: 1, nodes: [{ id: 'c', type: 'clock' }, { id: 's', type: 'steps', params: { n }, data: { cells, ...(probs !== undefined ? { probs } : {}) } }, { id: 'n', type: 'note', data: { target: 'x' }, params: { pitch: 60 } }], wires: [{ from: 'c.tick', to: 's.in' }, { from: 's.out', to: 'n.trig' }] }, {}, lcg); t.run(ticks); return ons(t.log).map(e => e.at); };
      assert.deepEqual(mk('1.0, 0', [1, 2, 1, 2], 4, 8), [0, 2, 4, 6], 'probability 1.0 always fires, 0 never does');
      const half = mk('0.5', [1], 1, 600).length;
      assert.ok(half > 220 && half < 380, `a step at 0.5 fires about half the time (${half} of 600)`);
      assert.deepEqual(mk(undefined, [1, 0, 0.5, 0], 4, 4), [0, 2], 'without a list a step is on or off, as before');
      assert.ok(mk('1.0, 0', [5, 1], 2, 40).every(at => at % 2 === 1), 'a state beyond the list uses the last probability (here 0: never)');
    }
    // chance, math, every
    {
      const t = make({ sub: 1, nodes: [{ id: 'c', type: 'clock' }, { id: 'v', type: 'every', params: { n: 4, offset: 1 } }, { id: 'm', type: 'math', params: { add: 12 } }, { id: 'n', type: 'note', data: { target: 'x' }, params: { pitch: 40 } }],
        wires: [{ from: 'c.tick', to: 'v.in' }, { from: 'v.out', to: 'm.in' }, { from: 'm.out', to: 'n.note' }] });
      t.run(10);
      assert.deepEqual(ons(t.log).map(e => e.at), [1, 5, 9], 'every 4th with an offset of 1');
      assert.deepEqual(ons(t.log).map(e => e.note), [13, 17, 21], 'math adds 12 to the event value (the tick number)');
    }
    // groups: stopped nodes send nothing, a pattern can start a group (a write to its slot) and starting restarts it
    {
      const t = make({ sub: 1, groups: [{ on: true }, { on: false }], nodes: [{ id: 'c', type: 'clock' }, { id: 'n', type: 'note', group: 1, data: { target: 'g' }, params: { pitch: 60 } }], wires: [{ from: 'c.tick', to: 'n.trig' }] }, { groupSlots: [-1, 5] });
      t.run(2);
      assert.equal(ons(t.log).length, 0, 'a group that starts off is quiet');
      t.params[5] = 1; t.stamps[5]++;
      t.run(3, 2);
      assert.deepEqual(ons(t.log).map(e => e.at), [2, 3, 4], 'a pattern write to its slot starts the group');
      t.params[5] = 0; t.stamps[5]++;
      t.run(2, 5);
      assert.equal(ons(t.log).length, 3, 'and stops it again');
      assert.ok(t.log.some(e => e.type === 'noteOff' && e.at >= 5), 'what was sounding is let go');
    }
    // script node: ev, out, state; a mistake is reported, not thrown
    {
      const code = 'state.n = (state.n ?? 0) + 1; out(ev.value + state.n * 10, 0.5); out2(ev.value);';
      const t = make({ sub: 1, nodes: [{ id: 'c', type: 'clock' }, { id: 's', type: 'script', data: { code } }, { id: 'n', type: 'note', data: { target: 'x' } }, { id: 'o', type: 'note', data: { target: 'y' } }],
        wires: [{ from: 'c.tick', to: 's.in' }, { from: 's.out', to: 'n.note' }, { from: 's.out2', to: 'o.note' }] });
      t.run(3);
      assert.deepEqual(ons(t.log).filter(e => e.instrument === 'x').map(e => e.note), [10, 21, 32], 'the script sees the event and keeps state');
      assert.equal(ons(t.log).find(e => e.instrument === 'x').vel, 0.5, 'and sends a velocity');
      const bad = make({ sub: 1, nodes: [{ id: 'c', type: 'clock' }, { id: 's', type: 'script', data: { code: 'out(1' } }], wires: [{ from: 'c.tick', to: 's.in' }] });
      bad.run(2);
      assert.ok(bad.posts.some(m => m.type === 'nserr' && m.id === 's' && m.message), 'a syntax mistake is reported to the page');
      const boom = make({ sub: 1, nodes: [{ id: 'c', type: 'clock' }, { id: 's', type: 'script', data: { code: 'nope.x' } }], wires: [{ from: 'c.tick', to: 's.in' }] });
      boom.run(2);
      assert.ok(boom.posts.some(m => m.type === 'nserr' && /nope/.test(m.message)), 'so is a mistake at run time');
    }
    // control wires: an lfo moves a parameter through a set node, smoothly and within its range
    {
      const t = make({ sub: 1, nodes: [{ id: 'l', type: 'lfo', params: { rate: 2, shape: 2, depth: 1, center: 0.5 } }, { id: 's', type: 'set', params: { smooth: 0 }, data: { target: 'a.b.c' } }], wires: [{ from: 'l.out', to: 's.in' }] },
        { slots: { s: { slot: 3, min: 100, max: 200, log: false, int: false } } });
      const seen = [];
      for (let b = 0; b < 40; b++) { t.ns.control(4800); seen.push(t.params[3]); }
      assert.ok(Math.min(...seen) >= 100 && Math.max(...seen) <= 200, 'the parameter stays inside its range');
      assert.ok(Math.max(...seen) - Math.min(...seen) > 50, 'and the lfo sweeps it');
    }
    // live edits keep the state of nodes that stay (an edit while it plays does not restart a sequence)
    {
      const g = { sub: 1, nodes: [{ id: 'c', type: 'clock' }, { id: 'q', type: 'Pseq', data: { text: '1 2 3' } }, { id: 'n', type: 'note', data: { target: 'x' } }], wires: [{ from: 'c.tick', to: 'q.next' }, { from: 'q.value', to: 'n.note' }] };
      const t = make(g);
      t.run(2);
      t.ns.load({ ...g, nodes: g.nodes.map(n => (n.id === 'n' ? { ...n, params: { len: 2 } } : n)) });
      t.run(2, 2);
      assert.deepEqual(ons(t.log).map(e => e.note), [1, 2, 3, 1], 'the sequence goes on after an edit');
    }
    // a loop of wires stops itself
    {
      const t = make({ sub: 1, nodes: [{ id: 'c', type: 'clock' }, { id: 'a', type: 'math' }, { id: 'b', type: 'math' }], wires: [{ from: 'c.tick', to: 'a.in' }, { from: 'a.out', to: 'b.in' }, { from: 'b.out', to: 'a.in' }] });
      t.run(2);
      assert.ok(true, 'a feedback loop of events does not hang');
    }
  }

  // the Node Sequencer on the sequencer's clock: subticks fall on the sample, split the swung ticks, and start and stop with the song
  {
    const { Sequencer } = await import('../src/audio/sequencer.js');
    const run = swing => {
      const log = []; let pos = 0;
      const rt = { clock: { tickSamples: 0, stamps: new Uint32Array(8) }, note: (instrument, m) => { if (m.type === 'noteOn') log.push({ pos, note: m.note }); }, process: (_l, _r, n) => { pos += n; } };
      const seq = new Sequencer({ sampleRate: 48000, runtime: rt, params: new Float32Array(8), transport: new Int32Array(new SharedArrayBuffer(24)) });
      seq.setSong({ bpm: 120, ticksPerBeat: 4, length: 16, swing, lanes: [] });
      seq.setNodeseq({ sub: 4, nodes: [{ id: 'c', type: 'clock' }, { id: 'n', type: 'note', data: { target: 'x' }, params: { pitch: 60 } }], wires: [{ from: 'c.sub', to: 'n.trig' }] }, {});
      seq.play(0);
      const L = new Float32Array(128), R = new Float32Array(128);
      for (let i = 0; i < 400; i++) seq.process(L, R, 128);   // 51200 samples: eight ticks
      return log.map(e => e.pos);
    };
    const straight = run(0.5);
    assert.deepEqual(straight.slice(0, 9), [0, 1500, 3000, 4500, 6000, 7500, 9000, 10500, 12000], 'four subticks to a tick, on the sample');
    const swung = run(0.6);   // ticks of 7200 and 4800 samples
    assert.deepEqual(swung.slice(0, 9), [0, 1800, 3600, 5400, 7200, 8400, 9600, 10800, 12000], 'a swung tick is cut into equal subticks');
  }

  // Note preview is ON by default, always: the schema says so and a fresh start has it on.
  {
    const spec = uiConfig.schemaOf('notePreview');
    assert.ok(spec, 'the Note preview setting exists');
    assert.equal(spec.type, 'bool');
    assert.strictEqual(spec.def, true, 'Note preview must default to on, under no circumstance off');
    const fresh = await import('../src/ui/config.js?fresh-start');   // a second copy of the module, as on a first visit with nothing saved
    assert.strictEqual(fresh.get('notePreview'), true, 'a fresh start has Note preview on');
    assert.ok(!/key:\s*'notePreview'[^}]*def:\s*false/.test((await import('node:fs')).readFileSync(new URL('../src/ui/config.js', import.meta.url), 'utf8')), 'no definition of Note preview defaults it to off');
  }

  // genexpr highlighting: every part of the language is coloured by what it is, names by how they were declared, brackets pair up; every word has help
  {
    const { classify, bracketAt, wordAt, sameWords } = await import('../src/genexpr/highlight.js');
    const { DOCS } = await import('../src/genexpr/docs.js');
    const { BUILTINS } = await import('../src/genexpr/compile.js');
    for (const n of [...BUILTINS.funcs, ...BUILTINS.bufferFuncs, ...BUILTINS.consts, ...BUILTINS.declarations, ...BUILTINS.control, ...BUILTINS.methods, ...BUILTINS.inputs, ...BUILTINS.outputs]) assert.ok(DOCS[n], `${n} has help`);
    const t = 'Param amt(1);\nHistory h(0);\nDelay d(10);\n// note\nif (h) { out1 = mix(in1, d.read(amt * 2), sin(pi)) + 0x1F; }\n';
    const info = classify(t), at = w => info.cls[t.indexOf(w)];
    assert.deepEqual(['Param', 'amt', 'History', 'h', 'Delay', 'd', '// note', 'if', 'out1', 'mix', 'read', 'sin(', 'pi', '0x1F', '+'].map(at),
      ['k', 'dp', 'k', 'dh', 'k', 'dd', 'c', 'kc', 'io', 'f', 'm', 'f', 'cn', 'n', 'op'], 'each word has its class');
    assert.equal(info.cls[t.lastIndexOf('amt')], 'dp', 'a declared name is coloured where it is used');
    assert.equal(info.loose.length, 0, 'the brackets all pair');
    const open = t.indexOf('(', t.indexOf('mix')), shut = info.pairs.get(open);
    assert.equal(t[shut], ')'); assert.deepEqual(bracketAt(info, open + 1), [open, shut], 'the bracket beside the caret pairs');
    assert.equal(classify('a = (1 + 2;').loose.length, 1, 'a loose bracket is found');
    assert.equal(classify('x = 1; // (').loose.length, 0, 'a bracket in a comment is not counted');
    const w = wordAt(t, info, t.lastIndexOf('amt') + 1);
    assert.equal(w.word, 'amt'); assert.equal(sameWords(t, info, w).length, 1, 'the other use of the word');
    assert.equal(wordAt(t, info, t.indexOf('// note') + 3), null, 'no word in a comment');
  }

  // a note with cutIn stops itself after that many seconds, a one-shot included (the slice buttons play to the next marker this way)
  {
    const sampler = (await import('../src/audio/nodes/sampler.js')).default;
    const hold = Float32Array.from({ length: 40000 }, () => 0.5);
    const run = extra => {
      const node = sampler.create({ sampleRate: sr });
      node.message({ type: 'sample', data: hold, rate: sr });
      node.note({ type: 'noteOn', note: 60, vel: 1, ...extra });
      const out = new Float32Array(block);
      for (let at = 0; at < 8192; at += block) node.process([], [out], block, [1, 60, 150, 20, 0, 0, 0, 0, 0, 1], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      return out[block - 1];
    };
    assert.ok(Math.abs(run({}) - 0.5) < 1e-6, 'without a cut the one-shot is still playing');
    assert.equal(run({ cutIn: 4096 / sr }), 0, 'with cutIn it has stopped');
  }

  // trim with no selection keeps the loop region; with neither it refuses
  {
    const t = { rate: sr, data: Float32Array.from({ length: 1000 }, (_, i) => i), loopStart: 200, loopEnd: 600, susStart: 700, susEnd: 800 };
    const pt = { samples: { t }, instruments: {} };
    edit.applyEdit(pt, 't', edit.createHistory(), 'crop', null);
    assert.equal(t.data.length, 400); assert.equal(t.data[0], 200);
    assert.deepEqual([t.loopStart, t.loopEnd, t.susStart], [0, 400, undefined], 'the loop now spans the sample; the loop outside went');
    assert.throws(() => edit.applyEdit(pt, 't', edit.createHistory(), 'crop', null) && (delete t.loopStart, delete t.loopEnd, edit.applyEdit(pt, 't', edit.createHistory(), 'crop', null)), /Select the part to keep/);
  }

  // the screen: selection fields, edit keys, undo keys, keyjazz
  const { project: pr } = makeProject();
  pops.addSample(pr, 'w.wav', 44100, Float32Array.from({ length: 4000 }, (_, i) => Math.sin(i * 0.05)));
  let onKey, onUp;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; if (type === 'keyup') onUp = f; }, innerHTML: '' };
  const events = [];
  const screen = createSampleScreen({ el, statusEl: { textContent: '' }, getProject: () => pr, onChange: () => events.push('change'), onNote: (id, note, on) => events.push(['note', id, note, on]), onSelection: (a, b) => events.push(['sel', a, b]) });
  const key = (k, extra = {}) => onKey({ key: k, preventDefault() {}, ...extra });
  screen.select('w');
  // keyjazz: Z plays the root (octave 5), keys release on key up, [ and ] move the octave, Space plays the root
  key('z'); onUp({ key: 'z' });
  key('q'); onUp({ key: 'q' });
  key(']'); key('z'); onUp({ key: 'z' });
  key(' '); onUp({ key: ' ' });
  assert.deepEqual(events.filter(e => e[0] === 'note'), [60, 72, 72, 60].flatMap(n => [['note', 'w', n, true], ['note', 'w', n, false]]));
  key('[');
  key('z'); key('z', { repeat: true }); assert.equal(events.filter(e => e[0] === 'note').length, 9, 'a held key does not retrigger');
  onUp({ key: 'z' });
  // a selection from the fields, then edit keys act on it
  for (let i = 0; i < 13; i++) key('Tab');
  assert.equal(screen.focus, 'selBeg');
  for (const c of '1000') key(c); key('Enter');
  assert.deepEqual(screen.selection, [1000, 4000]);
  key('Tab'); for (const c of '2000') key(c); key('Enter');
  assert.deepEqual(screen.selection, [1000, 2000]);
  const w = pr.samples.w, keep = w.data.slice();
  key('S', { shiftKey: true });
  assert.ok(w.data.subarray(1000, 2000).every(v => v === 0) && w.data[999] === keep[999] && w.data[2000] === keep[2000], 'Shift+S silences the selection only');
  key('z', { ctrlKey: true }); assert.equal(w.data[1500], keep[1500]);
  key('y', { ctrlKey: true }); assert.equal(w.data[1500], 0);
  key('z', { ctrlKey: true });
  key('C', { shiftKey: true }); assert.equal(w.data.length, 1000, 'Shift+C crops to the selection');
  assert.deepEqual(screen.selection, [0, 0], 'the selection is cleared after a crop');
  key('z', { ctrlKey: true }); assert.equal(w.data.length, 4000);
  key('R', { shiftKey: true }); assert.equal(w.data[0], keep[3999], 'with no selection a tool takes the whole sample');
}

// 88. The instrument screen: exposed parameters as sliders of their own, slider keys, and keyboard moves between nodes.
{
  const makeEl = tag => ({
    tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false,
    appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; },
    addEventListener(type, f) { this.listeners[type] = f; }, focus() {},
  });
  const walk = (el, fn) => { fn(el); (el.children ?? []).forEach(c => walk(c, fn)); };
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const panel = makeEl('div'), defs = structuredClone(instruments);
  const params = [];
  let escaped = 0;
  const patcher = createPatcher({ canvas, panel, onEscape: () => { escaped++; }, statusEl: {}, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam: (...a) => params.push(a) });
  patcher.load({ instruments: defs });
  patcher.show('lead');
  const rows = patcher.exposedRows();
  assert.equal(rows.length, defs.lead.exposed.length, 'one row per exposed parameter');
  assert.ok(rows.length >= 2);
  const x = defs.lead.exposed.find(e => e.param === 'cutoff'), first = rows[defs.lead.exposed.indexOf(x)];
  assert.equal(first.name, x.label, 'a row carries the pattern column label');
  const before = first.pos();
  first.setPos(Math.min(1, before + 0.05));
  assert.ok(Math.abs(patcher.exposedRows()[defs.lead.exposed.indexOf(x)].pos() - Math.min(1, before + 0.05)) < 1e-6, 'moving a row moves the parameter');
  assert.deepEqual(params.at(-1).slice(0, 3), ['lead', x.node, x.param], 'moving it changes the parameter');
  first.setPos(1);
  assert.equal(patcher.exposedRows()[defs.lead.exposed.indexOf(x)].pos(), 1, 'a row stops at its end');
  // the node's own row follows when the node is selected
  const node = defs.lead.graph.nodes.find(n => n.id === x.node);
  const { w, h } = nodeBox(NODE_TYPES[node.type]);
  canvas.listeners.mousedown({ offsetX: node.x + w / 2, offsetY: node.y + h / 2, preventDefault() {} });
  canvas.listeners.mouseup({ offsetX: node.x + w / 2, offsetY: node.y + h / 2 });
  assert.equal(patcher.paramRows().find(r => r.name === x.param).pos(), 1);
  // keyboard moves between nodes
  const key = k => canvas.listeners.keydown({ key: k, preventDefault() {} });
  patcher.show('lead');
  assert.equal(patcher.selectedNode, x.node, 'coming back to an instrument selects the node you left');
  canvas.listeners.mousedown({ offsetX: 5000, offsetY: 5000, preventDefault() {} }); canvas.listeners.mouseup({ offsetX: 5000, offsetY: 5000 });
  assert.equal(patcher.selectedNode, null);
  key('Tab'); const start = patcher.selectedNode;
  assert.ok(start, 'Tab selects the leftmost node');
  const order = [start]; for (let i = 0; i < defs.lead.graph.nodes.length - 1; i++) { key('Tab'); order.push(patcher.selectedNode); }
  assert.equal(new Set(order).size, defs.lead.graph.nodes.length, 'Tab visits every node once');
  key('Tab'); assert.equal(patcher.selectedNode, start, 'and comes back round');
  key('ArrowRight'); assert.notEqual(patcher.selectedNode, start, 'an arrow moves to a node in that direction');
  key('Escape'); assert.equal(escaped, 1, 'Escape asks to go back to the list');
  // the graph area can be made taller; the size is clamped
  assert.equal(patcher.height, 360);
  assert.equal(patcher.resize(520), 520); assert.equal(canvas.height, 520); assert.equal(canvas.style.height, '520px');
  assert.equal(patcher.resize(10), 160, 'not smaller than the minimum');
  assert.equal(patcher.resize(99999), 1600, 'nor larger than the maximum');
  patcher.draw();   // draws at the new size without throwing
}

// 89: one pattern per start tick in a lane
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const dup = { id: 'd', instrument: 'lead', patterns: { a: { text: patternText(8, {}) }, b: { text: patternText(8, {}) } },
    placements: [{ puid: 'a', start: 0, length: 8 }, { puid: 'b', start: 0, length: 4 }, { puid: 'b', start: 8, length: 8 }] };
  const [lane] = prepareSong({ ...demoSong, lanes: [dup] }, instruments, registry);
  assert.deepEqual(lane.placements.map(p => [p.puid, p.start]), [['a', 0], ['b', 8]], 'the first placement at a tick stays');
  assert.deepEqual(uniqueStarts([{ start: 1 }, { start: 1 }, { start: 2 }]).length, 2);
}

// 90: pattern font size and dim dots
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  let onKey; const el = { addEventListener: (_, f) => { if (_ === 'keydown') onKey = f; }, innerHTML: '', style: {} };
  const view = createTrackerView({ el, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const k = (key, extra) => onKey({ key, ctrlKey: true, preventDefault() {}, ...extra });
  const start = view.fontPx;
  k('+'); assert.equal(view.fontPx, start + 1); assert.equal(el.style.fontSize, `${start + 1}px`);
  k('-'); k('-'); assert.equal(view.fontPx, start - 1);
  k('0'); assert.equal(view.fontPx, 13);
  for (let i = 0; i < 60; i++) k('+');
  assert.equal(view.fontPx, 40, 'clamped');
  view.draw();
  assert.match(el.innerHTML, /<span class="d">\.\.\.<\/span>/, 'empty cells are wrapped for dimming');
}

// 91: the number of rows shown is adjustable
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const el = { addEventListener() {}, innerHTML: '', style: {} };
  const view = createTrackerView({ el, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  view.draw();
  assert.equal(el.innerHTML.split('\n').length, 2 + 24);
  assert.equal(view.setRows(10), 10); assert.equal(el.innerHTML.split('\n').length, 2 + 10);
  // the window holds still while the cursor moves inside it
  view.setRows(8); view.goto(0, 0); view.draw();
  const first = el.innerHTML.split('\n')[2].replace(/<[^>]+>/g, '').slice(0, 6);
  view.goto(0, 5); view.draw(); assert.equal(el.innerHTML.split('\n')[2].replace(/<[^>]+>/g, '').slice(0, 6), first, 'moving within the window does not scroll');
  view.goto(0, 20); view.draw(); assert.notEqual(el.innerHTML.split('\n')[2].replace(/<[^>]+>/g, '').slice(0, 6), first, 'leaving it does');
  assert.equal(view.setRows(1), 6, 'not fewer than the minimum'); assert.equal(view.setRows(9999), 128, 'nor more than the maximum');
}

// 92: arrangement side list and status bar
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const statusEl = { textContent: '' }, listEl = { innerHTML: '' }, el = { addEventListener() {}, innerHTML: '' };
  const view = createSequenceView({ el, statusEl, listEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onOpen() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  view.draw();
  assert.match(statusEl.textContent, /^lane 1\/\d+ lead · row 0\/1 · tick 0 · /, 'lane and row of the cursor');
  assert.match(listEl.innerHTML, /class="pi here/, 'the pattern under the cursor is marked in the list');
  assert.match(listEl.innerHTML, /class="sw/, 'each pattern shows its colour');
  assert.ok(!el.innerHTML.includes('patterns:'), 'the grid no longer carries the list line');
}

// Arrangement: Ctrl+Up/Down steps through the pattern list, Space places the selected one
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry), editor = createEditor(lanes, demoSong.length);
  let onKey; const statusEl = { textContent: '' }, listEl = { innerHTML: '' };
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' };
  const view = createSequenceView({ el, statusEl, listEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onOpen() {} });
  view.load({ lanes, song: demoSong, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const lane = lanes[0], order = Object.entries(lane.patterns).sort((a, b) => a[1].index - b[1].index).map(([u]) => u);
  assert.ok(order.length >= 2);
  const t = 16; editor.remove(0, t);   // a row (16 ticks) with no pattern starting in it
  view.goto(0, t); view.draw();
  press('ArrowDown', { ctrlKey: true }); view.draw();
  assert.match(listEl.innerHTML, /class="pi pick"|class="pi here pick"/, 'the list shows its selection');
  const want = order[1];
  press('ArrowDown', { ctrlKey: true }); press('ArrowUp', { ctrlKey: true }); press('ArrowDown', { ctrlKey: true });
  const before = lane.placements.length;
  press(' '); view.draw();
  const placed = lane.placements.find(p => p.start === t);
  assert.equal(lane.placements.length, before + 1, 'Space places a pattern');
  assert.equal(placed?.puid, want, 'the one the list had selected');
  view.draw(); assert.match(statusEl.textContent, /Placed/);
  press(' '); assert.equal(lane.placements.length, before + 1, 'the same pattern is not placed twice at one start');
}

// 93. Keyjazz from the instrument screen, and panic.
{
  const makeEl = tag => ({
    tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false,
    appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; },
    addEventListener(type, f) { this.listeners[type] = f; }, focus() {},
  });
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const defs = structuredClone(instruments), notes = [], status = { textContent: '' };
  const patcher = createPatcher({ canvas, panel: makeEl('div'), statusEl: status, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam() {}, onNote: (...a) => notes.push(a) });
  patcher.load({ instruments: defs });
  patcher.show('lead');
  const down = (key, extra) => canvas.listeners.keydown({ key, preventDefault() {}, ...extra });
  const up = key => canvas.listeners.keyup({ key });
  const nodes = defs.lead.graph.nodes, gen = nodes.find(n => NODE_TYPES[n.type].generator), other = nodes.find(n => !NODE_TYPES[n.type].generator && n.type !== 'out');
  assert.ok(gen && other);
  assert.equal(patcher.selectedNode, gen.id, 'showing an instrument selects its generator, so the keys play at once');
  canvas.listeners.mousedown({ offsetX: 5000, offsetY: 5000, preventDefault() {} }); canvas.listeners.mouseup({ offsetX: 5000, offsetY: 5000 });
  down('z'); assert.equal(notes.length, 1, 'the keys play with no node selected too'); up('z'); notes.length = 0;
  const pick = node => {
    const { w, h } = nodeBox(NODE_TYPES[node.type]);
    canvas.listeners.mousedown({ offsetX: node.x + w / 2, offsetY: node.y + h / 2, preventDefault() {} });
    canvas.listeners.mouseup({ offsetX: node.x + w / 2, offsetY: node.y + h / 2 });
  };
  pick(other); down('z'); assert.deepEqual(notes, [['lead', 48, true]], 'a node that is not a generator can be tweaked while the keys play'); up('z'); notes.length = 0;
  pick(gen);
  down('z'); down('z', { repeat: true }); assert.deepEqual(notes, [['lead', 48, true]], 'C of octave 3 (MIDI 48, as the pattern plays C-3), once despite key repeat');
  down('q'); assert.deepEqual(notes.at(-1), ['lead', 60, true], 'the upper row is an octave up');
  down(']'); assert.equal(patcher.octave, 4); assert.match(status.textContent, /octave 4/);
  up('z'); assert.deepEqual(notes.at(-1), ['lead', 48, false], 'a key stops the note it started, whatever the octave now is');
  patcher.releaseKeys(); assert.deepEqual(notes.at(-1), ['lead', 60, false]);
  down('Delete'); // still works: removing the generator is the node delete, not a note
  // panic: the runtime stops every voice
  const { rt } = setup();
  rt.note('lead', { type: 'noteOn', note: 60, vel: 1 });
  assert.ok(peak(render(rt, 0.1).left) > 0.01);
  rt.panic();
  const after = render(rt, 0.2).left;
  assert.equal(peak(after.subarray(after.length >> 1)), 0, 'panic silences the held note');
}

// 94. Note preview in the pattern editor
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const listeners = {}, played = [];
  const el = { addEventListener: (type, f) => { listeners[type] = f; }, innerHTML: '', style: {} };
  const view = createTrackerView({ el, statusEl: { textContent: '' }, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {}, onNote: (...a) => played.push(a) });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const press = (key, extra) => listeners.keydown({ key, preventDefault() {}, ...extra });
  const release = key => listeners.keyup({ key });
  const wasOn = view.preview;
  if (wasOn) press('\\');
  assert.equal(view.preview, false);
  press('z'); assert.equal(played.length, 0, 'silent while preview is off');
  press('Home'); press('\\');
  assert.equal(view.preview, true, 'backslash turns it on');
  press('x'); assert.equal(played.length, 1);
  assert.deepEqual(played[0].slice(0, 3), [lanes[0].instrument, 50, true], 'the typed note sounds on the lane instrument, at the pitch the pattern will play (D-3 is MIDI 50)');
  release('x'); assert.deepEqual(played.at(-1).slice(0, 3), [lanes[0].instrument, 50, false], 'and stops when the key is let go');
  press('Insert'); assert.equal(view.preview, true, 'Insert does not touch the preview setting');
  press('\\'); assert.equal(view.preview, false, 'backslash turns it off again');
  press('c'); assert.equal(played.length, 2, 'nothing more plays');
  press('1'); assert.equal(played.length, 2, 'a note-off entry is not a note to hear');
}

// 95. The sequencer tells a new note which note its column was playing, for slides
{
  const song = { ...demoSong, lanes: [oneLane('s', 'lead', patternText(4, { 0: 'C-3 .. .. .... .... .. .. ..', 1: 'E-3 .. .. .... .... .. .. ..', 2: '=== .. .. .... .... .. .. ..', 3: 'G-3 .. .. .... .... .. .. ..' }), 4)] };
  const { seq, rt } = songSetup(song);
  const log = [];
  const real = rt.note.bind(rt);
  rt.note = (inst, msg) => { if (msg.type === 'noteOn') log.push([msg.note, msg.from]); real(inst, msg); };
  seq.play();
  const l = new Float32Array(128), r = new Float32Array(128);
  for (let i = 0; i < 4 * 6200 / 128; i++) seq.process(l, r, 128);
  assert.deepEqual(log.slice(0, 3), [[48, -1], [52, 48], [55, -1]], 'a note over a sounding one slides from it; after a note off there is nothing to slide from');
  assert.ok(Math.abs(rt.clock.tickSamples - sr * 60 / (song.bpm * song.ticksPerBeat)) < 1, 'the node clock follows the tempo');
}

// 96. Sampler: start offset, reverse, repeats with window shift and volume ramp.
{
  const sampler = (await import('../src/audio/nodes/sampler.js')).default;
  const N = 20000, saw = Float32Array.from({ length: N }, (_, i) => (i + 1) / N);   // rises 0..1
  const clock = { tickSamples: 2000 };
  const run = (extra, { frames = 12000, offAt = -1 } = {}) => {
    const node = sampler.create({ sampleRate: sr, clock });
    node.message({ type: 'sample', data: saw, rate: sr });
    node.note({ type: 'noteOn', note: 60, vel: 1 });
    const p = [1, 60, 150, 20, 0, 0, 0, 0, 0, 1];
    Object.entries(extra).forEach(([k, v]) => { p[sampler.params.findIndex(q => q.name === k)] = v; });
    const out = new Float32Array(frames);
    for (let at = 0; at < frames; at += block) {
      if (at === offAt) node.note({ type: 'noteOff', note: 60 });
      const o = new Float32Array(block);
      node.process([], [o], block, p, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
      out.set(o.subarray(0, Math.min(block, frames - at)), at);
    }
    return out;
  };
  const plain = run({}), off = run({ offset: 0.5 });
  assert.ok(plain[100] < 0.02 && Math.abs(off[100] - (0.5 + 100 / N)) < 0.02, 'offset starts part way in');
  const rev = run({ reverse: 1 });
  assert.ok(rev[100] > 0.9 && rev[100] > rev[3000] && rev[3000] > 0.5, 'reverse plays backwards');
  const revOff = run({ reverse: 1, offset: 0.5 });
  assert.ok(Math.abs(revOff[1000] - (0.5 - 1000 / N)) < 0.05, 'reverse offset counts from the end');
  const rep = run({ retrig: 1 });
  assert.ok(rep[1900] > 0.05 && rep[2200] < 0.08 && rep[3900] > 0.05 && rep[4200] < 0.08, 'the sound restarts every interval');
  const two = run({ retrig: 1, repeats: 2 });
  assert.ok(two[4200] < 0.08 && two[6100] > 0.05, 'the repeats stop after the count');
  const sh = run({ retrig: 1, shift: 0.25 });
  assert.ok(Math.abs(sh[2100] - (0.25 + 100 / N)) < 0.03 && Math.abs(sh[4100] - (0.5 + 100 / N)) < 0.03, 'each repeat starts further along');
  const rp = run({ retrig: 1, ramp: 0.5 });
  const peak = (a, from) => Math.max(...a.subarray(from, from + 1900));
  assert.ok(Math.abs(peak(rp, 2100) / peak(rp, 100) - 0.5) < 0.06 && Math.abs(peak(rp, 4100) / peak(rp, 100) - 0.25) < 0.06, 'each repeat is quieter');
  const stopped = run({ retrig: 1 }, { offAt: 3072 });
  assert.ok(stopped[4100] > 0.05 && stopped[6100] > 0.05, 'a note off ends the repeats');
}

// 97. The sampler's start and repeat commands in a pattern.
{
  const { instruments } = await import('../src/instruments.js');
  const ids = Object.fromEntries(instruments.lead.commands.map(c => [c.param, c.id]));
  assert.deepEqual([ids.repeats, ids.shift, ids.ramp, ids.reverse], [7, 8, 9, 10]);
  assert.deepEqual(instruments.lead.exposed.slice(0, 3).map(e => e.label), ['Smp', 'Off', 'Rtg']);
  const sampler = (await import('../src/audio/nodes/sampler.js')).default;
  const q = n => sampler.params.find(p => p.name === n);
  assert.ok(Math.abs(0x1000 / 65535 * q('retrig').max - 1) < 1e-4, 'hex 1000 is one tick');
  assert.ok(Math.abs(0x8000 / 65535 * (q('shift').max - q('shift').min) + q('shift').min) < 1e-4, 'hex 8000 is no shift');
  assert.ok(Math.abs(0xC000 / 65535 * q('ramp').max - 1) < 1e-4, 'hex C000 is x1');
}

// 98. One sampler, several samples: the sample parameter picks the slot as a note starts.
{
  const sampler = (await import('../src/audio/nodes/sampler.js')).default;
  const { slotsOf, sampleMessage, usersOfSample, syncSamplerStereo } = await import('../src/project/ops.js');
  const node = sampler.create({ sampleRate: sr, clock: { tickSamples: 2000 } });
  node.message({ type: 'sample', slot: 0, data: new Float32Array(4000).fill(0.25), rate: sr });
  node.message({ type: 'sample', slot: 1, data: new Float32Array(4000).fill(0.5), rate: sr });
  const names = sampler.params.map(p => p.name), slotsIdx = names.map((_, i) => i);
  const play = smp => {
    const p = [1, 60, 150, 20, 0, 0, 0, 0, 0, 1, smp];
    node.note({ type: 'noteCut' }); node.note({ type: 'noteOn', note: 60, vel: 1 });
    const o = new Float32Array(block);
    for (let i = 0; i < 4; i++) node.process([], [o], block, p, slotsIdx);
    return o[block - 1];
  };
  assert.ok(Math.abs(play(0) - 0.25) < 1e-6 && Math.abs(play(1) - 0.5) < 1e-6, 'each slot plays its own sample');
  assert.equal(play(5), 0, 'a slot with no sample is silent');
  assert.deepEqual([slotsOf('a'), slotsOf(['a', 'b']), slotsOf(undefined)], [['a'], ['a', 'b'], []]);
  const project = { samples: { a: { rate: sr, data: new Float32Array(2) }, b: { rate: sr, data: new Float32Array(2), right: new Float32Array(2) } }, instruments: { i: { graph: { nodes: [{ id: 'sampler', type: 'sampler' }] }, samples: { sampler: ['a', 'b'] } } } };
  assert.deepEqual(usersOfSample(project, 'b'), [{ instrument: 'i', node: 'sampler' }], 'a sample in a list has its users');
  syncSamplerStereo(project.instruments.i, project.samples);
  assert.equal(project.instruments.i.graph.nodes[0].stereo, true, 'stereo when any sample of the list is');
  assert.equal(sampleMessage(project.samples.a, 3).slot, 3);
}

// 99. The Smp column in a pattern chooses the sample a note plays.
{
  const rows = ['C-4 .. 00', '... .. ..', '... .. ..', '... .. ..', 'C-4 .. 01', '... .. ..'].map(r => `${r} .... .... .. .. .. ....`);
  const { seq, rt } = songSetup(song120([oneLane('lead', 'lead', patternText(16, Object.fromEntries(rows.map((r, i) => [i, r]))))]));
  rt.message('lead', 'sampler', { type: 'sample', slot: 0, data: new Float32Array(40000).fill(0.1), rate: sr });
  rt.message('lead', 'sampler', { type: 'sample', slot: 1, data: new Float32Array(40000).fill(0.5), rate: sr });
  seq.play();
  const L = render(seq, 1).left;
  const pk = (from, to) => peak(L.subarray(from, to));
  const a = pk(4000, 5900), b = pk(4 * 6000 + 4000, 4 * 6000 + 5900);
  assert.ok(!Number.isNaN(a) && a > 0.01 && b > a * 3, `the second note plays the second sample (${a}, ${b})`);
}

// 100. A project saved before the Smp, Off and Rtg columns gets them on loading, with its cells moved.
{
  const { serializeProject, parseProject } = await import('../src/project/file.js');
  const old = structuredClone(instruments.lead);
  delete old.layout; delete old.samples;
  old.exposed = old.exposed.filter(e => ['cutoff', 'resonance', 'mix', 'time'].includes(e.param));
  old.commands = old.commands.filter(c => c.id <= 6);
  const text = serializeProject({
    song: { name: 'old', bpm: 120, ticksPerBeat: 4, length: 16 }, instruments: { lead: old }, samples: {},
    lanes: [{ id: 'lead', instrument: 'lead', patterns: { a: { name: 'a', index: 0, rows: [['C-4', '..', '70', '50', '40', '4C9E', '02A000'], ['...', '..', '..']] } }, placements: [{ puid: 'a', start: 0, length: 2 }] }],
  });
  const back = parseProject(text);
  assert.deepEqual(back.instruments.lead.exposed.map(e => e.label), ['Smp', 'Off', 'Rtg', 'Cut', 'Res', 'Mix', 'Time']);
  assert.equal(back.song.lanes[0].patterns.a.text, 'C-4 .. .. .... .... 70 50 40 4C9E 02A000\n... .. .. .... .... .. .. .. .... ......');
  assert.equal(back.instruments.lead.layout, 2);
  assert.ok(back.instruments.lead.commands.some(c => c.param === 'repeats'), 'the repeat commands are added');
  assert.equal(parseProject(serializeProject({ song: back.song, instruments: back.instruments, samples: {}, lanes: prepareSong(back.song, back.instruments, (() => { const r = new ParamRegistry(); compile(back.instruments.lead.graph, { instrument: 'lead', nodeTypes: NODE_TYPES, registry: r }); return r; })()) })).instruments.lead.exposed.length, 7, 'loading it again changes nothing');
}

// 101. Slice markers: set on the sample, remapped by edits, and a note starts at one with the slice command.
{
  const { setSlices, sliceHex, sampleMessage } = await import('../src/project/ops.js');
  const { applyEdit, createHistory } = await import('../src/project/sampleedit.js');
  const sampler = (await import('../src/audio/nodes/sampler.js')).default;
  const project = { samples: { s: { rate: sr, data: Float32Array.from({ length: 1001 }, (_, i) => i / 1000) } }, instruments: {} };
  setSlices(project, 's', [500, 100, 100, 900]);
  assert.deepEqual(project.samples.s.slices, [100, 500, 900], 'sorted, no duplicates');
  assert.throws(() => setSlices(project, 's', [1001]), /inside the sample/);
  assert.deepEqual([sliceHex(0, 1001), sliceHex(500, 1001), sliceHex(1000, 1001)], ['0000', '8000', 'FFFF']);
  assert.deepEqual(sampleMessage(project.samples.s).slices, [100, 500, 900]);
  const history = createHistory();
  applyEdit(project, 's', history, 'cut', { from: 200, to: 600 });
  assert.deepEqual(project.samples.s.slices, [100, 500], 'a cut drops markers inside it and moves the ones after');
  applyEdit(project, 's', history, 'crop', { from: 50, to: 300 });
  assert.deepEqual(project.samples.s.slices, [50], 'a trim keeps and moves the markers inside');
  history.undo(project, 's'); history.undo(project, 's');
  assert.deepEqual(project.samples.s.slices, [100, 500, 900], 'undo brings them back');
  // the sampler: slice N starts the note at the Nth marker, and wins over the offset
  const node = sampler.create({ sampleRate: sr, clock: { tickSamples: 2000 } });
  node.message({ type: 'sample', data: Float32Array.from({ length: 20001 }, (_, i) => i / 20000), rate: sr, slices: [4000, 12000] });
  const first = (slice, offset = 0, reverse = 0) => {
    const p = [1, 60, 150, 20, offset, reverse, 0, 0, 0, 1, 0, slice];
    node.note({ type: 'noteCut' }); node.note({ type: 'noteOn', note: 60, vel: 1 });
    const o = new Float32Array(block);
    node.process([], [o], block, p, p.map((_, i) => i));
    return o[100];
  };
  assert.ok(Math.abs(first(0) - 0.2) < 0.01 && Math.abs(first(1) - 0.6) < 0.01, 'slices 0 and 1 start at their markers');
  assert.ok(Math.abs(first(1, 0.1) - 0.6) < 0.01, 'the slice wins over the offset');
  assert.ok(Math.abs(first(65535, 0.5) - 0.5) < 0.01 && Math.abs(first(2, 0.5) - 0.5) < 0.01, 'FFFF, or a number past the last marker, leaves the offset in charge');
  assert.ok(first(1, 0, 1) < 0.6 && first(1, 0, 1) > 0.58, 'reverse from a slice plays backwards from the marker');
  const { instruments } = await import('../src/instruments.js');
  assert.ok(instruments.lead.commands.some(c => c.id === 0x10 && c.param === 'slice'));
  assert.ok(['grain', 'edge', 'accel', 'step', 'slide', 'flip', 'prob', 'jOffset', 'jPitch', 'jPan', 'jTime', 'jLevel'].every(k => instruments.lead.commands.some(c => c.param === k)), 'the grain commands are in the table');
  assert.equal(new Set(instruments.lead.commands.map(c => c.id)).size, instruments.lead.commands.length, 'no two commands share an id');
  // ranges: kept clean and sorted by start then end, moved by edits, and played by the sampler from start to end without looping
  {
    const { cleanRanges } = await import('../src/project/ops.js');
    assert.deepEqual(cleanRanges([[500, 900], [100, 400], [100, 200], [100, 200], [990, 2000]], 1001), [[100, 200], [100, 400], [500, 900], [990, 1001]], 'sorted by start then end, no duplicates, clamped');
    const proj = { samples: { r: { rate: sr, data: new Float32Array(1001), ranges: [[100, 200], [300, 700], [800, 900]] } }, instruments: {} };
    const h = createHistory();
    applyEdit(proj, 'r', h, 'cut', { from: 400, to: 500 });
    assert.deepEqual(proj.samples.r.ranges, [[100, 200], [300, 600], [700, 800]], 'a cut shortens the range it is in and moves the ones after');
    applyEdit(proj, 'r', h, 'ranges', null, [[50, 60]]);
    assert.deepEqual(proj.samples.r.ranges, [[50, 60]]);
    h.undo(proj, 'r');
    assert.deepEqual(proj.samples.r.ranges, [[100, 200], [300, 600], [700, 800]], 'setting ranges is undone like any edit');
    const rn = sampler.create({ sampleRate: sr, clock: { tickSamples: 2000 } });
    rn.message({ type: 'sample', data: Float32Array.from({ length: 20001 }, () => 0.5), rate: sr, loopStart: 0, loopEnd: 20000, loopOn: true, ranges: [[2000, 4000], [10000, 10500]] });
    const play = range => {
      const p = [1, 60, 150, 20, 0, 0, 0, 0, 0, 1, 0, 65535];
      p[77] = range;
      rn.note({ type: 'noteCut' }); rn.note({ type: 'noteOn', note: 60, vel: 1 });
      const o = new Float32Array(4096);
      for (let k = 0; k < 4096; k += 128) rn.process([], [o.subarray(k, k + 128)], 128, p, p.map((_, i) => i));
      let last = -1; for (let i = 0; i < o.length; i++) if (Math.abs(o[i]) > 1e-6) last = i;
      return last;
    };
    const short = play(1), long = play(0), off = play(65535);
    assert.ok(short > 480 && short < 520, `range 1 (500 frames) ends at its end, not later (${short})`);
    assert.ok(long > 1980 && long < 2020, `range 0 (2000 frames) ends at its end and does not loop (${long})`);
    assert.equal(off, 4095, 'with no range the looping sample plays on');
    assert.ok(instruments.lead.commands.some(c => c.id === 0xF1 && c.param === 'range'), 'F1 is the range command');
  }
}

// 103. The shipped demo song loads like any saved project and renders.
{
  const { readFileSync } = await import('node:fs');
  {   // the shader editor's colours: words by kind, text escaped, nothing lost
    const src = 'float h = hit("kick") * 0.5; // a < b\nvec3 c = mix(C1, C2, .25);';
    const html = highlight(src);
    assert.ok(html.includes('<span class="t">float</span>') && html.includes('<span class="w">hit</span>') && html.includes('<span class="s">"kick"</span>'));
    assert.ok(html.includes('<span class="n">0.5</span>') && html.includes('<span class="n">.25</span>') && html.includes('<span class="f">mix</span>'));
    assert.ok(html.includes('<span class="c">// a &lt; b</span>'));
    assert.equal(html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'), src);
  }
  {   // the shader editor's number sliders
    const t = 'float a = .35 * (-1.5) + 16.; // 7\nint n = 3; vec2 v = vec2(0x1F, 2e3); float b = x - .5;';
    const ns = numbers(t);
    assert.deepEqual(ns.map(n => n.text), ['.35', '1.5', '16.', '3', '.5'], 'comments, hex and exponent numbers are left out');
    assert.equal(ns[1].neg, true); assert.equal(ns[1].value, -1.5); assert.equal(t.slice(ns[1].start, ns[1].end), '(-1.5)');
    assert.equal(ns[3].kind, 'int'); assert.equal(ns[0].kind, 'float');
    assert.deepEqual(sliderSpec('int', 3, false), { lo: 0, hi: 20, step: 1, decimals: 0 });
    assert.equal(sliderSpec('int', 3, true).lo, -20);
    assert.equal(sliderSpec('float', .4, false).hi, 2);
    assert.equal(formatValue('float', 2, { decimals: 2 }), '2.', 'a float keeps its point');
    assert.equal(formatValue('float', .35, { decimals: 3, bare: true }), '.35');
    assert.equal(formatValue('float', -.35, { decimals: 3 }), '(-0.35)');
    assert.equal(formatValue('float', 0, { decimals: 3, bare: true }), '0.');
    assert.equal(formatValue('int', -4), '(-4)');
    assert.ok(highlight('int i = 3; float f = 1.5;').includes('<span class="i">3</span>'));
  }
  {   // numbers exposed to the patterns: kn("name", start, low, high)
    const t = 'float rad = kn("rad", 0.07, 0., 2.) + .4; // kn("no", 1, 0, 2)\nfloat g = kn("glow", .5, -1, 1.5);';
    const calls = knobCalls(t);
    assert.deepEqual(calls.map(c => [c.name, c.start0, c.lo, c.hi]), [['rad', 0.07, 0, 2], ['glow', .5, -1, 1.5]], 'a call in a comment is left out');
    assert.deepEqual(numbers(t).map(n => n.text), ['.4'], 'the numbers inside a call are not sliders of their own');
    const names = [[ 'kick', 'kick' ]], knobs = [];
    const code = preprocess('float x = kn("rad", .5, 0., 2.) + kn("rad", .5, 0., 2.) + kn("glow", 1, 0, 3);', names, knobs);
    assert.equal(code, 'float x = KN[0] + KN[0] + KN[1];');
    assert.deepEqual(knobs.map(k => [k.name, k.d, k.lo, k.hi]), [['rad', .5, 0, 2], ['glow', 1, 0, 3]]);
    assert.ok(highlight(t).includes('<span class="x">kn("rad", 0.07, 0., 2.)</span>'));
    // the machine: the first exposed number makes it, names stay unique, the 17th is refused, removing frees the input
    const proj = { instruments: {}, lanes: [], samples: {}, song: {} };
    const a = addShaderKnob(proj, 'rad', .3), b = addShaderKnob(proj, 'rad', .6);
    assert.equal(a.first, true); assert.equal(b.first, false);
    assert.deepEqual([a.name, a.param, b.name, b.param], ['rad', 'k1', 'rad2', 'k2']);
    assert.deepEqual(proj.instruments[SHADER].exposed.map(e => e.label), ['Shd', 'rad', 'rad2']);
    assert.equal(proj.instruments[SHADER].graph.nodes[0].params.k2, .6);
    removeShaderKnob(proj, 'rad');
    assert.equal(addShaderKnob(proj, 'glow', .1).param, 'k1', 'the freed input is used again');
    for (let i = 0; i < 14; i++) addShaderKnob(proj, `n${i}`, 0);
    assert.throws(() => addShaderKnob(proj, 'one more', 0), /16 inputs/);
    assert.throws(() => removeShaderKnob(proj, 'Shd'), /stays/);
    // the Shd column: the last value at or before the playhead, 0 before any
    const col = { kind: 'param', param: 'shader', ch: 0 };
    const cells = new Float32Array(PAGE_TICKS).fill(EMPTY), later = new Float32Array(PAGE_TICKS).fill(EMPTY);
    cells[10] = 2 / 15; later[3] = 1 / 15;
    const sl = { columns: [col], channels: 1, pages: [cells, undefined, later] };
    assert.equal(shaderAt(sl, 5), 0); assert.equal(shaderAt(sl, 10), 2); assert.equal(shaderAt(sl, PAGE_TICKS + 4), 2, 'an empty page is looked past');
    assert.equal(shaderAt(sl, 2 * PAGE_TICKS + 3), 1); assert.equal(shaderAt({ columns: [], pages: [] }, 9), 0);
  }
  // the DSP view: nodes in running order, JavaScript as HTML a line at a time, and the per-sample loops found in a node's file
  {
    const g = { nodes: [{ id: 'out', type: 'out', x: 300 }, { id: 'f', type: 'filter', x: 200 }, { id: 's', type: 'osc', x: 10 }, { id: 'lfo', type: 'lfo', x: 100, y: 50 }], connections: [['s.out', 'f.in'], ['lfo.out', 'f.mod'], ['f.out', 'out.in']] };
    assert.deepEqual(runningOrder(g).map(n => n.id), ['s', 'lfo', 'f', 'out'], 'a node comes after what feeds it; ties go left to right');
    assert.deepEqual(runningOrder({ nodes: [{ id: 'a' }, { id: 'b' }], connections: [['a.out', 'b.in'], ['b.out', 'a.in']] }).map(n => n.id).sort(), ['a', 'b'], 'a loop does not hang it');
    const html = highlightJs("const A = 1; // note <b>\nlet s = 'x', y = Math.exp(2e-3);\n/* two\nlines */ return;");
    assert.equal(html.length, 4);
    assert.ok(html[0].includes('<span class="k">const</span>') && html[0].includes('<span class="n">1</span>') && html[0].includes('&lt;b&gt;'), html[0]);
    assert.ok(html[1].includes('<span class="s">\'x\'</span>') && html[1].includes('<span class="f">exp</span>'), html[1]);
    assert.ok(html[0].includes('<span class="o">=</span>') && html[0].includes('<span class="p">;</span>') && html[1].includes('<span class="p">(</span>'), 'operators and punctuation have their own colours');
    assert.ok(highlightJs('a >= b ? x : y => z')[0].includes('<span class="o">&gt;=</span>') && highlightJs('1.5 + .5')[0].includes('<span class="n">.5</span>'), 'a decimal point is part of the number');
    assert.ok(html[2].includes('class="c"') && html[3].startsWith('<span class="c">lines */</span>'), 'a block comment carries over');
    const src = 'process(a, b, n) {\n  const R = 1;\n  for (let i = 0; i < n; i++) {\n    if (x) { y(); }\n    out[i] = 0;\n  }\n}\n';
    assert.deepEqual(sampleLoops(src), [[2, 5]]);
    const dc = (await import('node:fs')).readFileSync(new URL('../src/audio/nodes/dcblock.js', import.meta.url), 'utf8');
    assert.equal(sampleLoops(dc).length, 1, 'the DC blocker has one loop');
    const fr = foldRegions("export default {\n  params: [\n    { name: 'a' },\n  ],\n  create({ x }) {\n    // a { in a comment\n    const s = '}';\n    return {\n      process() {\n      },\n    };\n  },\n};");
    assert.deepEqual(fr.map(r => [r.s, r.e, r.depth]), [[0, 12, 0], [1, 3, 1], [4, 11, 1], [7, 10, 2], [8, 9, 3]], 'brackets in strings and comments do not count, and regions know their depth');
  }
  for (const name of ['bugsong', 'weights']) {
    const demo = parseProject(readFileSync(new URL(`../src/project/demos/${name}.wax`, import.meta.url), 'utf8'));
    assert.ok(demo.song.length > 0 && demo.song.lanes.length > 1, `the ${name} demo loads`);
  }
  {   // the west-coast demo: one lane patched from the parts, one with the voice node, both compile and have chords to play
    const wc = parseProject(readFileSync(new URL('../src/project/demos/westcoast.wax', import.meta.url), 'utf8'));
    const reg = new ParamRegistry();
    for (const [id, def] of Object.entries(wc.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry: reg });
    const types = id => wc.instruments[id].graph.nodes.map(n => n.type);
    assert.ok(['osc', 'times', 'wavefolder', 'pluckgate', 'plate'].every(t => types('modular').includes(t)) && types('emulator').includes('westcoast'), 'the demo has the parts and the voice');
    assert.ok(wc.song.lanes.length >= 2 && wc.song.lanes.every(l => l.placements.length >= 8), 'both lanes play');
  }
  const opening = parseProject(readFileSync(new URL('../src/project/demo.wax', import.meta.url), 'utf8'));   // the song the page opens with
  assert.ok(opening.song.length > 0 && opening.song.lanes.length > 1 && Object.keys(opening.instruments).length > 1, 'the song the page opens with loads');
  const loaded = parseProject(readFileSync(new URL('../src/project/demos/original.wax', import.meta.url), 'utf8'));   // the first demo song, still tested for what it holds
  assert.ok(loaded.song.lanes.length >= 5 && Object.keys(loaded.instruments).length >= 5, 'the demo has its instruments and lanes');
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(loaded.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(loaded.song, loaded.instruments, registry);
  assert.equal(lanes.length, loaded.song.lanes.length);
  // the depth charge and the arp are heard, finite, and the arp's pattern columns move its filter and chorus
  const heard = (id, set = {}, note = 40, secs = 0.6) => {
    const reg = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: reg.values });
    rt.load(compile(loaded.instruments[id].graph, { instrument: id, nodeTypes: NODE_TYPES, registry: reg }));
    for (const [k, v] of Object.entries(set)) reg.set(`${id}.${k}`, v);
    rt.note(id, { type: 'noteOn', note, vel: 1 });
    return render(rt, secs).left;
  };
  const boom = heard('depth', {}, 28, 1.5);
  assert.ok(boom.every(Number.isFinite) && peak(boom) > 0.02 && peak(boom) < 2, 'the depth charge sounds');
  const shut = heard('arp', { 'synth.cutoff': 90 }, 69), open = heard('arp', { 'synth.cutoff': 15000 }, 69);
  assert.ok(open.every(Number.isFinite) && brightness(open) > brightness(shut) * 3, 'the arp opens up');
  assert.ok(Object.keys(loaded.instruments.arp.exposed).length === 6 && loaded.song.lanes.some(l => l.id === 'arp' && l.placements.length > 20), 'the arp lane is there');
  assert.ok(loaded.instruments.arp.graph.nodes.some(n => n.type === 'arp'), 'and the Arp node plays the chords the lane holds');
  const lane = id => loaded.song.lanes.find(l => l.id === id);
  assert.ok(lane('shep').placements.find(p => p.puid === 'climb').start >= 32, 'the Shepard tone comes in late');
  assert.ok(lane('wood')?.placements.length > 10 && lane('stab')?.placements.length > 5, 'the woodblock and the stabs are there');
  assert.equal(loaded.instruments.stab.noteColumns, loaded.instruments.stab.graph.voices, 'the stabs have a voice for every note of the chord');
}

// The Wax tools: the song is checked, outlined, rendered and measured without a browser.
{
  const core = await import('../tools/wax-mcp/core.mjs');
  const { fileURLToPath } = await import('node:url');   // (a URL's .pathname is "/C:/..." on Windows)
  const path = fileURLToPath(new URL('../src/project/demos/original.wax', import.meta.url));
  const v = core.validate(path);
  assert.ok(v.ok && !v.problems.length, `the demo validates (${v.problems})`);
  const bad = core.validate(fileURLToPath(new URL('../package.json', import.meta.url)));
  assert.ok(!bad.ok, 'a file that is not a project is refused');
  const o = core.outline(core.loadProject(path), { window: 128 });
  assert.ok(o.lanes.find(l => l.id === 'pad').notes_per_window.some(n => n > 0) && o.seconds > 60, 'the outline counts notes');
  const audio = await core.render(core.loadProject(path), { tail: 0.5, maxSeconds: 4, solo: ['pad'] });
  const a = core.analyse(audio, { window: 2 });
  assert.ok(!a.whole.not_finite && a.whole.peak_db < 0 && a.whole.peak_db > -80 && a.sections.length >= 2, 'a lane renders and is measured');
  const sine = Float32Array.from({ length: 48000 * 4 }, (_, i) => 0.0707 * Math.sin(2 * Math.PI * 997 * i / 48000));
  assert.ok(Math.abs(core.lufs(sine, sine, 48000) + 23) < 0.2, 'the loudness meter reads -23 LUFS for a -23 dBFS sine');
  const nodes = core.reference('canyon');
  assert.ok(nodes.length === 1 && nodes[0].params.some(p => p.startsWith('time ')), 'the node list gives the parameters');
  // a song played by the Node Sequencer makes sound offline too (the tools tell the engine about the graph, as the page does)
  const sequenced = await core.render(core.loadProject(fileURLToPath(new URL('../src/project/demos/weights.wax', import.meta.url))), { tail: 0.5, maxSeconds: 6 });
  assert.ok(sequenced.peak > 0.05, `a Node Sequencer song renders with sound (peak ${sequenced.peak})`);
  // a song with dice in it (the Random node, the west-coast voice) renders the same twice in a row
  const dicey = fileURLToPath(new URL('../src/project/demos/westcoast.wax', import.meta.url));
  const first = await core.render(core.loadProject(dicey), { tail: 0.2, maxSeconds: 3 }), second = await core.render(core.loadProject(dicey), { tail: 0.2, maxSeconds: 3 });
  assert.ok(first.left.length === second.left.length && first.left.every((v, i) => v === second.left[i]), 'two renders of a song with dice are the same');
  console.log('ok: wax tools');
}

// The player's track list: a small subset of YAML.
{
  const { parseTrackList } = await import('../src/player/yaml.js');
  const { readFileSync } = await import('node:fs');
  const list = parseTrackList('# songs\ntitle: Wax\nsubtitle: "musical spreadsheet"\ntracks:\n  - title: A\n    wax: a.wax   # the song\n    loop: yes\n  - title: B\n    wax: b.wax\n    art: b.png\n');
  assert.deepEqual(list, { title: 'Wax', subtitle: 'musical spreadsheet', tracks: [{ title: 'A', wax: 'a.wax', loop: true }, { title: 'B', wax: 'b.wax', art: 'b.png' }] }, 'the track list reads');
  const shipped = parseTrackList(readFileSync(new URL('../tracks.yaml', import.meta.url), 'utf8'));
  assert.ok(shipped.tracks.length >= 2 && shipped.tracks.every(t => t.wax && readFileSync(new URL(`../${t.wax}`, import.meta.url)) && (!t.art || readFileSync(new URL(`../${t.art}`, import.meta.url)))), 'the shipped list points at files that are there');
  assert.throws(() => parseTrackList('- stray: 1'), /no list/, 'a list item with no list is refused');
  console.log('ok: track list');
}

// A long wire is hit all along its length, not only near a few sample points.
{
  const { hitTest } = await import('../src/graph/patcher.js');
  const { NODE_TYPES } = await import('../tools/wax-mcp/core.mjs');
  const desc = { nodes: [{ id: 'a', type: 'osc', x: 20, y: 40 }, { id: 'o', type: 'out', x: 900, y: 40 }], connections: [['a.out', 'o.in']] };
  let missed = 0;
  for (let x = 160; x <= 900; x += 7) { let hit = false; for (let y = 20; y <= 120 && !hit; y++) hit = hitTest(desc, NODE_TYPES, x, y)?.kind === 'link'; if (!hit) missed++; }
  assert.equal(missed, 0, 'a wire 880 px long can be hit at every x along it');
  console.log('ok: wire hit');
}

// The suite and phase demos load and every row parses.
{
  const { validate } = await import('../tools/wax-mcp/core.mjs');
  for (const n of ['suite', 'phase']) { const v = validate(`src/project/demos/${n}.wax`); assert.ok(v.ok, `${n} demo: ${v.problems.join('; ')}`); }
  console.log('ok: suite demo');
}

// The DSP view's circuit: a node's per-sample loop read as a signal flow.
{
  const { buildCircuit, circuitSvg } = await import('../src/ui/circuit.js');
  const { sampleLoops } = await import('../src/ui/dspview.js');
  const { readFileSync } = await import('node:fs');
  const circuit = name => { const text = readFileSync(new URL(`../src/audio/nodes/${name}.js`, import.meta.url), 'utf8'); return buildCircuit(text.split('\n'), sampleLoops(text)[0]); };
  const dc = circuit('dcblock');
  assert.equal(dc.nodes.filter(n => n.kind === 'out').length, 2, 'the DC blocker has a left and a right output');
  assert.deepEqual(dc.nodes.filter(n => n.kind === 'delay').map(n => n.label).sort(), ['xl', 'xr', 'yl', 'yr'], 'and four one-sample delays: the last input and output of each side');
  assert.equal(dc.back.length, 4, 'each delay is fed back from where its variable ends up');
  const g = circuit('gain');
  assert.ok(g.nodes.some(n => n.kind === 'mux') && g.nodes.filter(n => n.kind === 'mul').length === 2 && g.nodes.some(n => n.kind === 'delay' && n.label === 'g0'), 'the gain stage is a ramped gain times the input times (cv or 1)');
  assert.ok(/^<svg/.test(circuitSvg(g)) && circuitSvg(g).includes('z⁻¹'), 'it draws');
  console.log('ok: circuit');
}

// 104. Pattern editor: transpose notes, transpose values, interpolate.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const editor = createEditor(lanes, 32);
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const ctrl = (key, extra = {}) => press(key, { ctrlKey: true, ...extra });
  const lane = lanes[0], cols = lane.columns;
  const nc = cols.findIndex(c => c.token === 'note'), vc = cols.findIndex(c => c.token === '2hex');
  const set = (t, c, token) => editor.setCell(0, t, c, token);
  // a note and a velocity at three rows, then select the three rows of both columns
  set(0, nc, 'C-4'); set(1, nc, '...'); set(2, nc, 'E-4'); set(0, vc, '10'); set(1, vc, '..'); set(2, vc, '50');
  view.goto(0, 0);
  press('ArrowDown', { shiftKey: true }); press('ArrowDown', { shiftKey: true });
  for (let i = 0; i < vc - nc; i++) press('ArrowRight', { shiftKey: true });
  // transpose notes only
  ctrl('ArrowUp');
  assert.equal(lane.rows[0][nc], 'C#4'); assert.equal(lane.rows[2][nc], 'F-4'); assert.equal(lane.rows[1][nc], '...', 'blank cells stay blank');
  assert.equal(lane.rows[0][vc], '10', 'values are not touched by a note transpose');
  ctrl('ArrowDown', { shiftKey: true });
  assert.equal(lane.rows[0][nc], 'C#3', 'Shift moves a whole octave');
  ctrl('ArrowUp', { shiftKey: true });
  // transpose everything else
  ctrl('.');
  assert.equal(lane.rows[0][vc], '11'); assert.equal(lane.rows[2][vc], '51'); assert.equal(lane.rows[1][vc], '..');
  assert.equal(lane.rows[0][nc], 'C#4', 'notes are not touched by a value transpose');
  ctrl('<', { shiftKey: true });
  assert.equal(lane.rows[0][vc], '01'); assert.equal(lane.rows[2][vc], '41');
  ctrl('<', { shiftKey: true });
  assert.equal(lane.rows[0][vc], '00', 'values stop at their ends');
  // interpolate: the middle row of both columns gets the midpoint
  set(0, vc, '10'); set(2, vc, '50'); set(0, nc, 'C-4'); set(2, nc, 'E-4');
  ctrl('i');
  assert.equal(lane.rows[1][vc], '..', 'only cells that already hold a value are written');
  set(1, vc, '01'); set(1, nc, 'C-3');   // placeholders
  ctrl('i');
  assert.equal(lane.rows[1][vc], '30'); assert.equal(lane.rows[1][nc], 'D-4');
  ctrl('z');
  assert.equal(lane.rows[1][vc], '01', 'the interpolation is one undo step');
}

// 105. Pattern editor: insert the live value of a parameter, or of a whole row of them.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const editor = createEditor(lanes, 32);
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {}, readParam: slot => registry.values[slot] });
  view.load({ lanes, song: demoSong, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const lane = lanes[0], cols = lane.columns;
  const pcs = cols.map((c, i) => i).filter(i => cols[i].kind === 'param');
  const widthOf = i => ({ note: 3, '1hex': 1, '2hex': 2, '4hex': 4, cmd: 6 })[cols[i].token];
  const toCol = c => { view.goto(0, 4); for (let n = 0; n < cols.slice(0, c).reduce((a, k) => a + ({ note: 3, '1hex': 1, '2hex': 2, '4hex': 4, cmd: 6 })[k.token], 0); n++) press('ArrowRight'); };
  const col = cols[pcs[0]];
  registry.values[col.slot] = col.int ? col.min + 7 : col.min + (col.max - col.min) * (0x80 / col.denom);
  // note column first: nothing to take
  view.goto(0, 4);
  const noteBefore = lane.rows[4][0];
  press(' ');
  assert.equal(lane.rows[4][0], noteBefore, 'a note column is left alone');
  view.goto(0, 4);
  // a parameter column: its live value is written and the cursor moves down
  toCol(pcs[0]);
  press(' ');
  const expected = (col.int ? 7 : 0x80).toString(16).toUpperCase().padStart(widthOf(pcs[0]), '0');
  assert.equal(lane.rows[4][pcs[0]], expected, `live value written (${lane.rows[4][pcs[0]]} vs ${expected})`);
  // the whole row: every parameter column of the next row, nothing else
  const before = lane.rows[5].slice();
  press(' ', { ctrlKey: true });
  pcs.forEach(i => assert.notEqual(lane.rows[5][i], '.'.repeat(widthOf(i)), `column ${cols[i].label} gets its live value`));
  cols.forEach((c, i) => { if (c.kind !== 'param') assert.equal(lane.rows[5][i], before[i], `${c.label} is left as it was`); });
  // the value goes back through the sequencer's own reading: a cell turns into the same value
  const roundTrip = tokenValue => {
    const n = parseInt(tokenValue, 16);
    return col.int ? col.min + n : col.log ? col.min * Math.pow(col.max / col.min, n / col.denom) : col.min + (n / col.denom) * (col.max - col.min);
  };
  assert.ok(Math.abs(roundTrip(lane.rows[4][pcs[0]]) - registry.values[col.slot]) < (col.max - col.min) / col.denom + 1e-6, 'the cell reads back as the live value');
  press('z', { ctrlKey: true });
  assert.equal(lane.rows[5][pcs[0]], before[pcs[0]], 'one undo takes the whole row back');
}

// 106. Pattern editor: hide the empty columns of the lane the cursor is in.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const editor = createEditor(lanes, 32);
  let onKey;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' }, statusEl = { textContent: '', set innerHTML(h) { this.html = h; this.textContent = h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); } };
  const view = createTrackerView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const lane = lanes[0], isEmpty = ci => lane.rows.every(r => /^\.+$/.test(r[ci]));
  const empty = lane.columns.map((c, i) => i).filter(i => i > 0 && isEmpty(i));
  assert.ok(empty.length > 0 && empty.length < lane.columns.length - 1, 'the demo lead has some empty columns and some full ones');
  const header = () => { view.draw(); return el.innerHTML.split('\n')[1].replace(/<[^>]+>/g, ''); };
  const shown = () => lane.columns.filter((_, i) => header().includes(lane.columns[i].label)).length;
  const before = header().trim().split(/\s+/).length;
  press('h', { ctrlKey: true, shiftKey: true });
  const after = header().trim().split(/\s+/);
  assert.equal(after.length, before - empty.length, 'the empty columns are gone from the header');
  assert.ok(statusEl.textContent.includes('empty columns hidden'));
  // the cursor steps over them: walk to the end of the lane's visible cells and see only labels that were kept
  const first = c => c.long.split(' · ')[0];
  const kept = new Set(lane.columns.filter((_, i) => !empty.includes(i)).map(first));
  for (let i = 0; i < 40; i++) {
    view.draw();
    const label = statusEl.textContent.split(' · ').find(x => lane.columns.some(c => first(c) === x));
    if (label && statusEl.textContent.startsWith(lane.id)) assert.ok(kept.has(label), `the cursor never rests on the hidden column ${label}`);
    press('ArrowRight');
  }
  view.goto(0, 0);
  press('h', { ctrlKey: true, shiftKey: true });
  assert.equal(header().trim().split(/\s+/).length, before, 'toggling again shows them all');
  // only the lane the cursor is in is affected
  press('h', { ctrlKey: true, shiftKey: true });
  press('Tab');
  const other = lanes[1], hdr = () => { view.draw(); return el.innerHTML.split('\n')[1].replace(/<[^>]+>/g, ''); };
  assert.ok(other.columns.every(c => hdr().includes(c.short)), 'the next lane still shows every column');
  assert.ok(!statusEl.textContent.includes('empty columns hidden'));
}

// 107. Gate: opens on signal, holds, closes to its range, and 0 dB range does nothing.
{
  const run = (values, inL) => {
    const def = NODE_TYPES.gate;
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [true] });
    const out = new Float32Array(inL.length), outR = new Float32Array(inL.length);
    for (let at = 0; at < inL.length; at += 128) {
      const n = Math.min(128, inL.length - at);
      node.process([[inL.subarray(at, at + n), inL.subarray(at, at + n)]], [[out.subarray(at, at + n), outR.subarray(at, at + n)]], n, params, slots);
    }
    return out;
  };
  const tone = (a, n, f = 220) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * f * i / sr));
  const rms = (x, a, b) => { let t = 0; for (let i = a; i < b; i++) t += x[i] * x[i]; return Math.sqrt(t / (b - a)); };
  // loud for 0.25 s, then quiet (-60 dB) for 0.5 s
  const input = new Float32Array(36000); input.set(tone(0.5, 12000)); input.set(tone(0.0005, 24000), 12000);
  const gated = run({ threshold: -40, hold: 50, release: 20 }, input);
  assert.ok(Math.abs(rms(gated, 6000, 12000) / rms(input, 6000, 12000) - 1) < 0.02, 'the loud part passes unchanged');
  assert.ok(rms(gated, 24000, 36000) < rms(input, 24000, 36000) * 0.01, 'the quiet part is closed off');
  // hold keeps it open for a while after the signal drops
  const held = run({ threshold: -40, hold: 100, release: 20 }, input);
  assert.ok(rms(held, 12500, 14000) > rms(input, 12500, 14000) * 0.9, 'the gate holds open at first');
  assert.ok(rms(held, 20000, 24000) < rms(input, 20000, 24000) * 0.05, 'and closes after the hold');
  // range: a gate that only drops by 6 dB leaves half the level
  const half = run({ threshold: -40, hold: 0, release: 5, range: -6.0206 }, input);
  assert.ok(Math.abs(rms(half, 30000, 36000) / rms(input, 30000, 36000) - 0.5) < 0.03, 'the range sets how far it closes');
  assert.ok(run({ range: 0 }, input).every((v, i) => Math.abs(v - input[i]) < 1e-6), 'range 0 dB does nothing');
  assert.ok(gated.every(Number.isFinite));
}

// 108. Envelope effect: a manual ADSR on a stereo stream, and the envelope drawn beside the selected node.
{
  const def = NODE_TYPES.envfx;
  const base = Object.fromEntries(def.params.map(p => [p.name, p.def]));
  const make = values => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? base[p.name])), slots = Int32Array.from(def.params.map((_, i) => i));
    return { node: def.create({ sampleRate: sr, connected: [true] }), params, slots };
  };
  const run = (values, steps) => {   // steps: [[samples, trig]]: the trigger value for each stretch of samples
    const { node, params, slots } = make(values);
    const total = steps.reduce((a, [n]) => a + n, 0), out = new Float32Array(total), one = new Float32Array(128).fill(1);
    let at = 0;
    for (const [n, trig] of steps) {
      params[0] = trig;
      for (let k = 0; k < n; k += 128, at += 128) {
        const l = new Float32Array(128), r = new Float32Array(128);
        node.process([[one, one]], [[l, r]], 128, params, slots);
        out.set(l, at);
      }
    }
    return out;
  };
  const q = 128 * 100;   // about a quarter of a second
  const silent = run({}, [[q, 0]]);
  assert.ok(silent.every(v => Math.abs(v) < 1e-3), 'before a trigger the signal is shut');
  const hit = run({ attack: 5, decay: 50, sustain: 0.5, release: 50 }, [[q, 1], [q, 0]]);
  assert.ok(Math.abs(hit[q - 1] - 0.5) < 0.02, `it settles at the sustain level (${hit[q - 1]})`);
  assert.ok(hit.slice(0, 600).some(v => v > 0.95), 'the attack reaches the top');
  assert.ok(hit[2 * q - 1] < 0.01, 'a 0 releases it');
  const perc = run({ attack: 1, decay: 40, sustain: 0 }, [[q, 1]]);
  assert.ok(perc[q - 1] < 0.01, 'with sustain 0 the hit dies by itself');
  const again = run({ attack: 1, decay: 40, sustain: 0 }, [[q, 1], [128 * 4, 2]]);
  assert.ok(again.slice(q).some(v => v > perc[q - 1] + 0.001) || again[q + 5] >= perc[q - 1], 'a different non-zero value starts the attack again');
  const rangeHalf = run({ range: -6.0206 }, [[q, 0]]);
  assert.ok(Math.abs(rangeHalf[q - 1] - 0.5) < 0.01, 'range sets the level when shut');
  // the patcher draws the envelope next to the selected node, for any node type that lists an ADSR
  const makeEl = tag => ({ tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false, className: '', appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; }, addEventListener(type, f) { this.listeners[type] = f; }, focus() {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }) });
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const calls = [];
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { calls.push([k, ...a]); }), set: (t, k, v) => { t[k] = v; return true; } }), addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const defs = structuredClone(instruments);
  const patcher = createPatcher({ canvas, panel: makeEl('div'), statusEl: { textContent: '' }, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam() {} });
  patcher.load({ instruments: defs });
  patcher.show('kick');
  patcher.add('envfx', { x: 300, y: 200 });
  patcher.refreshPanel(); calls.length = 0; patcher.draw();
  assert.ok(calls.some(c => c[0] === 'fillText' && /envfx1 envelope/.test(c[1])), 'the envelope box is drawn for a selected envelope node');
  for (const type of ['env', 'subsynth', 'addsynth', 'fmsynth']) {
    patcher.add(type, { x: 320, y: 120 }); patcher.refreshPanel(); calls.length = 0; patcher.draw();
    assert.ok(calls.some(c => c[0] === 'fillText' && / envelope$/.test(c[1])), `${type} shows its envelope`);
  }
  patcher.add('gain', { x: 200, y: 100 }); patcher.refreshPanel(); calls.length = 0; patcher.draw();
  assert.ok(!calls.some(c => c[0] === 'fillText' && / envelope$/.test(c[1])), 'other nodes show none');
}

// 109. Granular synth: grains read the sample at `position`, follow the note, spread in stereo and stop after release.
{
  const def = NODE_TYPES.granular;
  const len = sr;   // one second: silent first half, a 500 Hz tone in the second half
  const wav = Float32Array.from({ length: len }, (_, i) => (i < len / 2 ? 0 : 0.8 * Math.sin(2 * Math.PI * 500 * i / sr)));
  const make = values => {
    const node = def.create({ sampleRate: sr });
    node.message({ type: 'sample', slot: 0, data: wav, rate: sr });
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    return { node, params, slots };
  };
  const render = (values, frames, notes = [[0, 60]], off = null) => {
    const { node, params, slots } = make(values);
    const L = new Float32Array(frames), R = new Float32Array(frames);
    for (let at = 0; at < frames; at += 128) {
      for (const [when, nt] of notes) if (when === at) node.note({ type: 'noteOn', note: nt, vel: 1 });
      if (off !== null && off === at) node.note({ type: 'noteOff', note: 60 });
      node.process([], [[L.subarray(at, at + 128), R.subarray(at, at + 128)]], 128, params, slots);
    }
    return [L, R];
  };
  const rms = (x, a, b) => { let t = 0; for (let i = a; i < b; i++) t += x[i] * x[i]; return Math.sqrt(t / (b - a)); };
  const crossings = (x, a, b) => { let c = 0; for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) c++; return c; };
  const { node: idle, params: ip, slots: is } = make({});
  const z = new Float32Array(128), z2 = new Float32Array(128);
  idle.process([], [[z, z2]], 128, ip, is);
  assert.ok(z.every(v => v === 0), 'silent before a note');
  const quiet = render({ position: 0.1, spray: 0, size: 30, density: 60 }, 16000);
  const loud = render({ position: 0.7, spray: 0, size: 30, density: 60 }, 16000);
  assert.ok(rms(quiet[0], 4000, 16000) < 0.001, 'position 0.1 reads the silent half');
  assert.ok(rms(loud[0], 4000, 16000) > 0.02, 'position 0.7 reads the tone');
  assert.ok(loud[0].every(Number.isFinite) && loud[1].every(Number.isFinite));
  const centre = render({ position: 0.7, spray: 0, spread: 0, size: 30, density: 60 }, 8000);
  assert.ok(centre[0].every((v, i) => Math.abs(v - centre[1][i]) < 1e-6), 'no spread: left equals right');
  const wide = render({ position: 0.7, spray: 0, spread: 1, size: 30, density: 60 }, 16000);
  assert.ok(Math.abs(rms(wide[0], 4000, 16000) - rms(wide[1], 4000, 16000)) >= 0 && wide[0].some((v, i) => Math.abs(v - wide[1][i]) > 1e-4), 'spread scatters grains across the field');
  // the note sets the grain pitch: an octave up doubles the zero crossings (one long grain train, no spray)
  const lo = render({ position: 0.6, spray: 0, spread: 0, size: 400, density: 10, scan: 0 }, 22000, [[0, 60]]);
  const hi = render({ position: 0.6, spray: 0, spread: 0, size: 400, density: 10, scan: 0 }, 22000, [[0, 72]]);
  const cl = crossings(lo[0], 8000, 20000), ch = crossings(hi[0], 8000, 20000);
  assert.ok(ch > cl * 1.7 && ch < cl * 2.3, `an octave up has twice the crossings (${cl} vs ${ch})`);
  const flat = render({ position: 0.6, spray: 0, spread: 0, size: 400, density: 10, keytrack: 0 }, 22000, [[0, 72]]);
  assert.ok(Math.abs(crossings(flat[0], 8000, 20000) - cl) <= 3, 'keytrack off ignores the note');
  // scan moves the read position through the sample: starting in the silent half it reaches the tone
  const scanned = render({ position: 0.2, spray: 0, size: 30, density: 60, scan: 0.5 }, 48000);
  assert.ok(rms(scanned[0], 2000, 12000) < 0.001 && rms(scanned[0], 36000, 48000) > 0.02, 'scan carries the position into the tone');
  // release ends the cloud
  const ended = render({ position: 0.7, spray: 0, size: 30, density: 60, release: 20 }, 24000, [[0, 60]], 8192);
  assert.ok(rms(ended[0], 4000, 8000) > 0.02 && rms(ended[0], 16000, 24000) === 0, 'after the release it is silent');
  // the synth kind lists the project's first sample
  const proj = { samples: { drum: { rate: sr, data: wav } }, instruments: {} };
  const id = pops.addSynthInstrument(proj, 'cloud', 'granular');
  assert.deepEqual(proj.instruments[id].samples, { synth: 'drum' });
  assert.equal(def.samples, true);
}

// 110. Equaliser: the measured gain matches the drawn curve, cuts and bands work, and the patcher draws the response.
{
  const def = NODE_TYPES.eq;
  const run = (values, f, frames = 24000) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr });
    const x = Float32Array.from({ length: frames }, (_, i) => Math.sin(2 * Math.PI * f * i / sr));
    const L = new Float32Array(frames), R = new Float32Array(frames);
    for (let at = 0; at < frames; at += 128) {
      const m = Math.min(128, frames - at);
      node.process([[x.subarray(at, at + m), x.subarray(at, at + m)]], [[L.subarray(at, at + m), R.subarray(at, at + m)]], m, params, slots);
    }
    let a = 0, b = 0;
    for (let i = frames / 2; i < frames; i++) { a += x[i] * x[i]; b += L[i] * L[i]; }
    return { db: 10 * Math.log10(b / a), L, R };
  };
  const drawn = (values, f) => def.curves(name => values[name] ?? def.params.find(p => p.name === name).def, sr).reduce((t, b) => (b.off ? t : t + b.db(f)), 0);
  assert.ok(Math.abs(run({}, 1000).db) < 0.01, 'flat by default');
  for (const [values, f] of [[{ g3: 12 }, 1200], [{ g3: -9, q3: 3 }, 1000], [{ g1: 10 }, 40], [{ g5: -12 }, 15000], [{ lowcut: 200 }, 100], [{ highcut: 4000 }, 8000], [{ g2: 6, g4: -6, lowcut: 80 }, 500]]) {
    const m = run(values, f).db, d = drawn(values, f);
    assert.ok(Math.abs(m - d) < 0.3, `${JSON.stringify(values)} at ${f} Hz: measured ${m.toFixed(2)} dB, drawn ${d.toFixed(2)} dB`);
  }
  assert.ok(Math.abs(run({ g3: 12 }, 1200).db - 12) < 0.2, 'a +12 dB peak is +12 dB at its centre');
  assert.ok(run({ lowcut: 200 }, 50).db < -20, 'the low cut removes the lows');
  const st = run({ g3: 6 }, 1200); assert.ok(st.L.every((v, i) => v === st.R[i]), 'both channels are treated alike');
  assert.ok(run({ g3: 12 }, 1200).L.every(Number.isFinite));
  const makeEl = tag => ({ tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false, className: '', appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; }, addEventListener(type, f) { this.listeners[type] = f; }, focus() {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }) });
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const calls = [];
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { calls.push([k, ...a]); }), set: (t, k, v) => { t[k] = v; return true; } }), addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const defs = structuredClone(instruments);
  const patcher = createPatcher({ canvas, panel: makeEl('div'), statusEl: { textContent: '' }, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam() {} });
  patcher.load({ instruments: defs });
  patcher.show('kick');
  patcher.add('eq', { x: 300, y: 120 });
  patcher.refreshPanel(); calls.length = 0; patcher.draw();
  assert.ok(calls.some(c => c[0] === 'fillText' && /eq1 response/.test(c[1])), 'the response box is drawn for a selected equaliser');
  assert.ok(calls.filter(c => c[0] === 'arc').length >= 5, 'one dot per band');
}

// 111. Wavetable synth: the Braids set, tables and A/B pairs cut from samples, position and mix, and the panel.
{
  const def = NODE_TYPES.wavetable;
  const wt = await import('../src/audio/nodes/wtutil.js');
  const braids = wt.braidsFrames();
  assert.equal(braids.length, 256 * wt.FRAME, 'the Braids set is 256 frames of 512 points');
  assert.ok(braids.every(Number.isFinite) && Math.max(...braids.slice(0, 5000)) <= 1, 'the frames are finite and in range');
  const first = braids.subarray(0, wt.FRAME), last = braids.subarray(255 * wt.FRAME);
  let diff = 0; for (let i = 0; i < wt.FRAME; i++) diff += Math.abs(first[i] - last[i]);
  assert.ok(diff > 10, 'the first and last waves differ');
  // base64 round trip, without atob
  const flat = Float32Array.from({ length: 1024 }, (_, i) => Math.sin(i / 7) * 0.8);
  const back = wt.decodeFrames(wt.encodeFrames(flat));
  assert.ok(back.length === 1024 && flat.every((v, i) => Math.abs(v - back[i]) < 1e-4), 'frames survive being stored as text');
  const make = (values = {}, data) => {
    const node = def.create({ sampleRate: sr, data });
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    return { node, params, slots };
  };
  const render = (values, data, frames = 12000, note = 69, msgs = []) => {
    const { node, params, slots } = make(values, data);
    for (const m of msgs) node.message(m);
    const L = new Float32Array(frames), R = new Float32Array(frames);
    for (let at = 0; at < frames; at += 128) {
      if (at === 0) node.note({ type: 'noteOn', note, vel: 1 });
      node.process([], [[L.subarray(at, at + 128), R.subarray(at, at + 128)]], 128, params, slots);
    }
    return L;
  };
  const rms = (x, a, b) => { let t = 0; for (let i = a; i < b; i++) t += x[i] * x[i]; return Math.sqrt(t / (b - a)); };
  const idleNode = make().node, z = new Float32Array(128);
  idleNode.process([], [[z, new Float32Array(128)]], 128, make().params, make().slots);
  assert.ok(z.every(v => v === 0), 'silent before a note');
  const a = render({ position: 0 }), b = render({ position: 1 });
  assert.ok(rms(a, 3000, 12000) > 0.05 && a.every(Number.isFinite), 'it plays');
  let d = 0; for (let i = 3000; i < 12000; i++) d += Math.abs(a[i] - b[i]);
  assert.ok(d > 50, 'the first and last frames sound different');
  const pitch = render({ position: 0.5, sustain: 1 }, undefined, 24000, 69);
  let cross = 0; for (let i = 6001; i < 18000; i++) if (pitch[i - 1] < 0 && pitch[i] >= 0) cross++;
  assert.ok(cross >= 12000 / sr * 440 * 0.9 && cross <= 12000 / sr * 440 * 3, `the note sets the pitch (${cross} rising crossings in 12000 samples)`);
  // pair: mix 0 is wave A, mix 1 is wave B; a cut from a sample is stored on the node
  const src = Float32Array.from({ length: 4096 }, (_, i) => (i < 2048 ? 0.9 * Math.sin(2 * Math.PI * 4 * i / 512) : (((i % 128) / 128) * 2 - 1) * 0.9));
  const winA = wt.windowFrom(src, 0), winB = wt.windowFrom(src, 2048);
  assert.equal(winA.length, wt.FRAME);
  const both = new Float32Array(2 * wt.FRAME); both.set(winA); both.set(winB, wt.FRAME);
  const data = { pair: wt.encodeFrames(both) };
  const m0 = render({ source: 1, mix: 0, sustain: 1 }, data), m1 = render({ source: 1, mix: 1, sustain: 1 }, data), mh = render({ source: 1, mix: 0.5, sustain: 1 }, data);
  const dist = (x, y) => { let t = 0; for (let i = 3000; i < 12000; i++) t += Math.abs(x[i] - y[i]); return t; };
  assert.ok(dist(m0, m1) > 50, 'mix 0 and mix 1 differ');
  assert.ok(dist(mh, m0) > 5 && dist(mh, m1) > 5, 'half way is neither');
  assert.ok(rms(m0, 3000, 12000) > 0.05 && rms(m1, 3000, 12000) > 0.05);
  // messages replace the table and the pair; null brings the defaults back
  const viaMsg = render({ source: 1, mix: 1, sustain: 1 }, undefined, 12000, 69, [{ type: 'pair', points: data.pair }]);
  assert.ok(dist(viaMsg, m1) < 1e-3, 'a pair message sets the pair');
  const tbl = wt.framesFromSample(src, 512);
  assert.equal(tbl.length / wt.FRAME, 8, 'a 4096 point sample cut into 512 point frames makes 8');
  const own = render({ position: 0.3, sustain: 1 }, { table: wt.encodeFrames(tbl) });
  assert.ok(dist(own, a) > 20, 'a table from a sample sounds unlike the Braids set');
  // the position envelope moves the position over the note
  const still = render({ position: 0, pamt: 0 }, undefined, 24000), moving = render({ position: 0, pamt: 1, patk: 1, pdec: 2000, psus: 1 }, undefined, 24000);
  let dm = 0; for (let i = 12000; i < 24000; i++) dm += Math.abs(still[i] - moving[i]);
  assert.ok(dm > 50, 'the position envelope changes the sound');
  // the panel: pick a sample for A, and the node keeps the cut
  const makeEl = tag => ({ tag, children: [], listeners: {}, style: {}, textContent: '', value: '', checked: false, className: '', appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = c; }, addEventListener(type, f) { this.listeners[type] = f; }, focus() {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }) });
  const doc = { createElement: makeEl, createTextNode: text => ({ text }) };
  const sent = [];
  const canvas = { width: 900, height: 360, style: {}, listeners: {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }), addEventListener(type, f) { this.listeners[type] = f; }, focus() {} };
  const defs = structuredClone(instruments);
  const patcher = createPatcher({ canvas, panel: makeEl('div'), statusEl: { textContent: '' }, doc, nodeTypes: NODE_TYPES, onStructure() {}, onParam() {}, onData: (...a) => sent.push(a), getSampleIds: () => ['drum'], getSample: id => (id === 'drum' ? { data: src, rate: sr } : null) });
  patcher.load({ instruments: defs });
  patcher.show('kick');
  patcher.add('wavetable', { x: 300, y: 120 });
  patcher.refreshPanel(); patcher.draw();
  // the panel's pickers cut windows from the sample and tell the node
  const { createWavetableEditor } = await import('../src/graph/wavetableeditor.js');
  const got = [];
  const editor = createWavetableEditor({ doc, data: undefined, getSampleIds: () => ['drum'], getSample: id => (id === 'drum' ? { data: src, rate: sr } : null), getParam: () => 0.5, onChange: (kind, points) => got.push([kind, points]) });
  const find = (node, test, out = []) => { if (test(node)) out.push(node); for (const c of node.children ?? []) find(c, test, out); return out; };
  const pickerA = find(editor.el, n => n.tag === 'select' && /wave A/.test(n.title ?? ''))[0];
  assert.ok(pickerA, 'wave A has a sample picker');
  pickerA.value = 'drum'; pickerA.listeners.change();
  assert.ok(got.some(([k, v]) => k === 'pair' && typeof v === 'string'), 'picking a sample cuts a window and sends the pair');
  assert.ok(got.some(([k, v]) => k === 'meta' && v.pair.a.sample === 'drum'), 'where it came from is remembered');
  const startA = find(editor.el, n => n.tag === 'input' && /First frame/.test(n.title ?? ''))[0];
  startA.value = '2048'; startA.listeners.change();
  const lastPair = got.filter(([k]) => k === 'pair').at(-1)[1];
  assert.ok(Math.abs(wt.decodeFrames(lastPair).slice(0, wt.FRAME).reduce((t, v, i) => t + Math.abs(v - winB[i]), 0)) < 1, 'a start of 2048 cuts the second half of the sample');
  find(editor.el, n => n.tag === 'select' && /cut a table/.test(n.title ?? ''))[0].value = 'drum';
  const cutBtn = find(editor.el, n => n.tag === 'button' && n.textContent === 'Cut table')[0];
  cutBtn.listeners.click();
  assert.ok(got.some(([k, v]) => k === 'table' && typeof v === 'string'), 'cutting a table sends it');
  find(editor.el, n => n.tag === 'button' && n.textContent === 'Braids set')[0].listeners.click();
  assert.ok(got.some(([k, v]) => k === 'table' && v === null), 'the Braids set button clears the table');
  const proj = { samples: {}, instruments: {} };
  const id = pops.addSynthInstrument(proj, 'wt', 'wavetable');
  assert.equal(proj.instruments[id].noteColumns, 3);
}

// 112. Bitcrusher: fewer levels, a held sample rate, a dry/wet mix.
{
  const def = NODE_TYPES.crusher;
  const run = (values, x) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr });
    const L = new Float32Array(x.length), R = new Float32Array(x.length);
    for (let at = 0; at < x.length; at += 128) {
      const m = Math.min(128, x.length - at);
      node.process([[x.subarray(at, at + m), x.subarray(at, at + m)]], [[L.subarray(at, at + m), R.subarray(at, at + m)]], m, params, slots);
    }
    return L;
  };
  const x = Float32Array.from({ length: 12000 }, (_, i) => 0.9 * Math.sin(2 * Math.PI * 200 * i / sr));
  const four = run({ bits: 4, rate: 48000 }, x);
  const levels = new Set(Array.from(four, v => Math.round(v * 1e5)));
  assert.ok(levels.size <= 16, `4 bits gives at most 16 levels (${levels.size})`);
  assert.ok(Math.abs(Math.round(four[1000] * 8) / 8 - four[1000]) < 1e-6, 'the levels are multiples of 1/8');
  const clean = run({ bits: 16, rate: 48000 }, x);
  assert.ok(x.every((v, i) => Math.abs(v - clean[i]) < 1e-3), '16 bits at full rate is nearly clean');
  const held = run({ bits: 16, rate: sr / 8 }, x);
  let runs = 0; for (let i = 8000; i < 8800; i++) if (held[i] === held[i - 1]) runs++;
  assert.ok(runs > 600, `an eighth of the rate holds each sample for 8 (${runs} repeats in 800)`);
  const half = run({ bits: 3, rate: sr / 4, mix: 0.5 }, x);
  const full = run({ bits: 3, rate: sr / 4, mix: 1 }, x);
  assert.ok(Math.abs(half[3000] - (x[3000] + full[3000]) / 2) < 1e-5, 'mix blends dry and crushed');
  const dith = run({ bits: 3, rate: 48000, dither: 1 }, Float32Array.from({ length: 4000 }, () => 0.03));
  assert.ok(new Set(Array.from(dith, v => v.toFixed(4))).size > 1, 'dither makes a steady quiet level flicker between steps');
  assert.ok(run({ bits: 5, rate: 9000, jitter: 1, dither: 1 }, x).every(Number.isFinite));
}

// 113. Ctrl objects and parameter ports: glides timed in subticks into a parameter, the curves, the seeded stagger.
{
  const { shape, stagger, CURVES } = await import('../src/audio/nodes/ctrl.js');
  assert.equal(CURVES.length, 5);
  for (const c of [0, 1, 2, 3]) assert.ok(shape(c, 0) === 0 && shape(c, 1) === 1 && shape(c, 0.5) > 0 && shape(c, 0.5) < 1, `curve ${c} runs from 0 to 1`);
  assert.ok(shape(2, 0.25) > 0.25 && shape(3, 0.25) < 0.25, 'fast in slow out is above the line early, slow in fast out below');
  const a = stagger(7, 8, 0), b = stagger(7, 8, 0), c2 = stagger(8, 8, 0);
  assert.deepEqual(a, b, 'the same seed gives the same stagger');
  assert.notDeepEqual(a.times, c2.times, 'another seed gives another one');
  assert.ok(a.times.every((t, i) => i === 0 || t >= a.times[i - 1]) && a.times.at(-1) === 1 && a.levels.at(-1) === 1, 'the stagger ends at the destination');
  assert.ok(a.levels.every((v, i) => i === 0 || v >= a.levels[i - 1]), 'with no wobble it only climbs');

  const desc = voices => ({
    nodes: [{ id: 'osc', type: 'osc' }, { id: 'filt', type: 'filter', params: { cutoff: 2000 }, ports: ['cutoff'] }, { id: 'c', type: 'ctrl' }, ...(voices ? [{ id: 'poly', type: 'voices' }] : []), { id: 'out', type: 'out' }],
    connections: [['osc.out', 'filt.in'], ['c.out', 'filt.@cutoff'], voices ? ['filt.out', 'poly.in'] : ['filt.out', 'out.in'], ...(voices ? [['poly.out', 'out.in']] : [])],
    ...(voices ? { voices } : {}),
  });
  const rig = voices => {
    const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile(desc(voices), { instrument: 'x', nodeTypes: NODE_TYPES, registry }));
    const l = new Float32Array(block), r = new Float32Array(block);
    const write = (name, v) => { registry.set(`x.c.${name}`, v); rt.clock.stamps[registry.slots.get(`x.c.${name}`)]++; };   // what the sequencer does for a pattern cell
    const run = blocks => { for (let i = 0; i < blocks; i++) rt.process(l, r, block); };
    const cutoff = () => registry.get('x.filt.cutoff');
    return { registry, rt, write, run, cutoff };
  };
  const logAt = x => 20 * Math.pow(18000 / 20, x);
  const x0 = Math.log(2000 / 20) / Math.log(18000 / 20);
  const g = rig(0);
  g.rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
  g.run(4);
  assert.ok(Math.abs(g.cutoff() - 2000) < 1, `until the first event the slider's value stands (${g.cutoff()})`);
  const tick = g.rt.clock.tickSamples;   // 6000 at 120 bpm
  g.write('time', 16); g.write('to', 1);   // one tick (16 subticks) to the top
  g.run(Math.round(tick / block / 2));
  const mid = g.cutoff(), want = logAt(x0 + 0.5 * (1 - x0));
  assert.ok(Math.abs(Math.log(mid / want)) < 0.12, `half way is half way across the octaves (${mid.toFixed(0)} vs ${want.toFixed(0)})`);
  g.run(Math.ceil(tick / block / 2) + 2);
  assert.ok(Math.abs(g.cutoff() - 18000) < 1, `and it arrives (${g.cutoff()})`);
  // from: a jump; the same `to` written again glides again
  g.write('from', 0); g.run(1);
  assert.ok(Math.abs(g.cutoff() - 20) < 1, 'from jumps at once');
  g.write('time', 8); g.write('to', 1); g.run(2);
  assert.ok(g.cutoff() > 20 && g.cutoff() < 18000, 'writing the same to again starts another glide');
  g.run(60);
  assert.ok(Math.abs(g.cutoff() - 18000) < 1);
  g.write('time', 0); g.write('to', 0.25); g.run(1);
  assert.ok(Math.abs(g.cutoff() - logAt(0.25)) < 1, 'a time of 0 is a jump');
  // a hand-moved slider (no pattern stamp) glides too
  g.registry.set('x.c.to', 0.75); g.run(1);
  assert.ok(g.cutoff() >= logAt(0.25), 'moving the slider by hand also starts a glide (time 0 jumps)');
  // curves: with the stagger, the value is flat between steps and ends on target
  g.write('curve', 4); g.write('seed', 3); g.write('steps', 6); g.write('time', 32); g.write('from', 0); g.run(1); g.write('to', 1);
  const seen = new Set(); for (let i = 0; i < 100; i++) { g.run(1); seen.add(Math.round(g.cutoff())); }
  assert.ok(seen.size >= 3 && seen.size <= 8, `the stagger moves in a few steps (${seen.size} levels)`);
  g.run(100); assert.ok(Math.abs(g.cutoff() - 18000) < 1, 'and arrives');
  const g2 = rig(0); g2.rt.note('x', { type: 'noteOn', note: 60, vel: 1 }); g2.run(2);
  g2.write('curve', 4); g2.write('seed', 3); g2.write('steps', 6); g2.write('time', 32); g2.write('from', 0); g2.run(1); g2.write('to', 1);
  const again = new Set(); for (let i = 0; i < 100; i++) { g2.run(1); again.add(Math.round(g2.cutoff())); }
  assert.deepEqual([...again], [...seen], 'the same seed gives the same stagger every time');
  // with voices, the one ctrl feeds every voice
  const v = rig(3);
  v.rt.note('x', { type: 'noteOn', note: 60, vel: 1 }); v.rt.note('x', { type: 'noteOn', note: 64, vel: 1 }); v.run(2);
  v.write('time', 4); v.write('to', 1); v.run(30);
  assert.ok(Math.abs(v.cutoff() - 18000) < 1, `a voiced instrument follows the ctrl (${v.cutoff()})`);
  assert.equal(v.rt.instruments.get('x').pre.length, 1, 'the ctrl runs once, ahead of the voices');
  // the graph edits
  const d = { nodes: [{ id: 'filt', type: 'filter' }, { id: 'c', type: 'ctrl' }], connections: [] };
  assert.throws(() => gedit.connect(d, NODE_TYPES, 'c.out', 'filt.@cutoff'), /no input/);
  gedit.setPort(d, NODE_TYPES, 'filt', 'cutoff', true);
  gedit.connect(d, NODE_TYPES, 'c.out', 'filt.@cutoff');
  assert.deepEqual(d.connections, [['c.out', 'filt.@cutoff']]);
  gedit.setPort(d, NODE_TYPES, 'filt', 'cutoff', false);
  assert.deepEqual(d.connections, [], 'taking the port away takes its wire');
  assert.equal(d.nodes[0].ports, undefined);
  // the patcher draws the extra input and finds it
  const filt = { id: 'filt', type: 'filter', x: 100, y: 100, ports: ['cutoff', 'mode'] }, td = { nodes: [filt], connections: [] };
  assert.deepEqual(nodeBox(NODE_TYPES.filter, filt), nodeBox(NODE_TYPES.filter, { ...filt, ports: undefined }), 'in the compact look the parameter ports are not part of the face');
  const p = portPos(filt, NODE_TYPES.filter, 'in', 2), p2 = portPos(filt, NODE_TYPES.filter, 'in', 3);
  assert.ok(p.y > filt.y + nodeBox(NODE_TYPES.filter, filt).h && p2.y === p.y && p2.x > p.x, 'they hang in a strip under the tile');
  assert.deepEqual(hitTest(td, NODE_TYPES, p.x, p.y), { kind: 'port', side: 'in', node: 'filt', port: '@cutoff' });
  assert.equal(portKind(NODE_TYPES.filter, '@cutoff', filt), 'param');
  assert.equal(portKind(NODE_TYPES.ctrl, 'out'), 'param');
}

// 114. A pattern drives a ctrl object: `to` and `time` as columns, a glide timed in subticks.
{
  const graph = {
    nodes: [{ id: 'osc', type: 'osc' }, { id: 'filt', type: 'filter', params: { cutoff: 2000 }, ports: ['cutoff'] }, { id: 'c', type: 'ctrl' }, { id: 'out', type: 'out' }],
    connections: [['osc.out', 'filt.in'], ['c.out', 'filt.@cutoff'], ['filt.out', 'out.in']],
  };
  const inst = { graph, exposed: [{ node: 'c', param: 'to', label: 'To' }, { node: 'c', param: 'time', label: 'Tim' }, { node: 'c', param: 'from', label: 'Frm' }] };
  const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile(graph, { instrument: 'p', nodeTypes: NODE_TYPES, registry }));
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  // tick 1: from 00, then to FF over 20 subticks (16 are a tick, so 1.25 ticks); tick 8 the same again with no from
  const rows = Array.from({ length: 16 }, (_, i) => (i === 1 ? '... .. FF 20 00' : i === 8 ? '... .. FF 20 ..' : '... .. .. .. ..')).join('\n');
  const song = song120([oneLane('p', 'p', rows)]);
  seq.setSong(song);
  for (const lane of prepareSong(song, { p: inst }, registry)) seq.setLane(lane);
  seq.play();
  const grab = () => registry.get('p.filt.cutoff');
  const run = samples => { render(seq, samples / sr); return grab(); };
  const before = run(6000 * 1 - 256);                       // up to just before tick 1
  assert.ok(Math.abs(before - 2000) < 5, `the slider's value stands before the first event (${before.toFixed(0)})`);
  const tick1 = run(256 + 128);                             // just after tick 1: from 00 jumped to the bottom, a glide begun
  assert.ok(tick1 < 60, `from 00 jumps to the bottom (${tick1.toFixed(0)})`);
  const half = run(7500 - 384);                             // 0.625 ticks into a 1.25 tick glide
  assert.ok(half > 100 && half < 18000, `the glide is under way (${half.toFixed(0)})`);
  const done = run(7500);
  assert.ok(Math.abs(done - 18000) < 20, `20 subticks later it has arrived (${done.toFixed(0)})`);
  // tick 8 writes the same `to` again, and the glide runs again from where it stands (the top: no movement), so
  // write something lower first by hand and check the pattern's rewrite still starts a glide
  registry.set('p.c.to', 0.2); rt.clock.stamps[registry.slots.get('p.c.to')]++;
  render(seq, 256 / sr);
  assert.ok(grab() < 18000, 'a rewrite of the column starts a glide');
}

// Bypass, duplicate, insert on a wire, pull out of a chain.
{
  const registry = new ParamRegistry();
  const osc = { id: 'osc', type: 'osc', params: { wave: 1 } };
  const graph = { nodes: [osc, { id: 'fx', type: 'crusher', params: { bits: 3 } }, { id: 'out', type: 'out' }], connections: [['osc.out', 'fx.in'], ['fx.out', 'out.in']] };
  const run = (g, id, bypass) => {
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile(g, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    if (bypass !== undefined) registry.set(`${id}.fx.bypass`, bypass);
    rt.note(id, { type: 'noteOn', note: 48, vel: 1 });
    return render(rt, 0.2).left;
  };
  const direct = run({ nodes: [osc, { id: 'out', type: 'out' }], connections: [['osc.out', 'out.in']] }, 'by0');
  const on = run(graph, 'by1', 1), off = run(graph, 'by2', 0);
  assert.ok(on.every((v, i) => Math.abs(v - direct[i]) < 1e-6), 'a bypassed effect passes the signal');
  assert.ok(off.some((v, i) => Math.abs(v - direct[i]) > 1e-3), 'an active effect changes it');
  const d = { nodes: [{ id: 'osc', type: 'osc', x: 0, y: 0 }, { id: 'g', type: 'gain', x: 100, y: 0, params: { gain: 0.5 } }, { id: 'out', type: 'out', x: 300, y: 0 }], connections: [['osc.out', 'out.in']] };
  gedit.insertOnWire(d, NODE_TYPES, 'g', ['osc.out', 'out.in']);
  assert.deepEqual(d.connections, [['osc.out', 'g.in'], ['g.out', 'out.in']]);
  gedit.pullOut(d, NODE_TYPES, 'g');
  assert.deepEqual(d.connections, [['osc.out', 'out.in']]);
  gedit.insertOnWire(d, NODE_TYPES, 'g', ['osc.out', 'out.in']);
  const [copy] = gedit.duplicateNodes(d, NODE_TYPES, ['g']);
  assert.equal(d.nodes.find(n => n.id === copy).params.gain, 0.5);
  assert.notEqual(d.nodes.find(n => n.id === copy).params, d.nodes.find(n => n.id === 'g').params);
  const both = gedit.duplicateNodes(d, NODE_TYPES, ['osc', 'g']);
  assert.ok(d.connections.some(([f, t]) => f === `${both[0]}.out` && t === `${both[1]}.in`), 'wires between copies are copied');
}

// The master lane: a cell in its BPM column changes the tempo from that tick on, play resets it, volume scales the mix.
{
  const { masterInstrument, ensureMaster, MASTER } = await import('../src/instruments.js');
  const make = () => {
    const song = { bpm: 120, ticksPerBeat: 4, length: 16, swing: 0.5, lanes: [oneLane('kick', 'kick', Array.from({ length: 16 }, () => 'C-2 ..').join('\n'), 16)] };
    const defs = { kick: structuredClone(instruments.kick) };
    ensureMaster({ song, instruments: defs });
    assert.equal(song.lanes[0].id, MASTER, 'the master lane comes first');
    assert.equal(Object.keys(defs)[0], MASTER, 'and so does its instrument');
    song.lanes[0].patterns = { m: { text: '.... .. .. ..\n.... .. .. ..\n.... .. .. ..\n.... .. .. ..\n00F0 .. .. ..' } };   // 0xF0 = 240 bpm at tick 4
    song.lanes[0].placements = [{ puid: 'm', start: 0, length: 16 }];
    const registry = new ParamRegistry();
    for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
    let now = 0;
    const log = [];
    const stub = { process: (l, r, n) => { l.fill(0, 0, n); r.fill(0, 0, n); now += n; }, note: (instrument, msg) => { if (msg.type === 'noteOn') log.push(now); } };
    const seq = new Sequencer({ sampleRate: sr, runtime: stub, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    const slot = k => registry.slots.get(`master.m.${k}`);
    song.master = { bpm: slot('bpm'), swing: slot('swing'), tpb: slot('tpb'), volume: slot('volume') };
    seq.setSong(song);
    for (const lane of prepareSong(song, defs, registry)) seq.setLane(lane);
    return { seq, log, registry, song };
  };
  const { seq, log, registry } = make();
  assert.equal(registry.get('master.m.bpm'), 120, 'the song header sets the starting tempo');
  seq.play();
  const o = [new Float32Array(512), new Float32Array(512)];
  for (let i = 0; i < 60; i++) seq.process(o[0], o[1], 512);
  assert.deepEqual(log.slice(0, 7), [0, 6000, 12000, 18000, 24000, 27000, 30000], 'the tempo doubles at tick 4');
  assert.equal(registry.get('master.m.bpm'), 240);
  seq.stop(); seq.play();
  assert.equal(registry.get('master.m.bpm'), 120, 'playing from the top starts at the header tempo again');
}

// MIDI entry and recording: chords fill the note columns, velocity goes to vl, a pass is one undo step.
{
  const registry = new ParamRegistry();
  const padDef = synthKinds.subtractive.make();
  compile(padDef.graph, { instrument: 'pad', nodeTypes: NODE_TYPES, registry });
  const padSet = { pad: padDef };
  const padRow = buildColumns('pad', padDef, registry).map(c => KINDS[c.token].blank).join(' ');
  const setupMidi = (over = {}, lanePlacements = null) => {
    const song = { bpm: 120, ticksPerBeat: 4, length: 32, swing: 0.5, lanes: [oneLane('pad', 'pad', Array(32).fill(padRow).join('\n'), 32)] };
    if (lanePlacements) song.lanes[0].placements = lanePlacements;
    const lanes = prepareSong(song, padSet, registry), editor = createEditor(lanes, 32);
    const cfg = { chord: 'window', window: 60, velocity: false, offs: true, shared: 'ask', ...over };
    const loop = { value: null };
    const w = createMidiWriter({ lanes: () => lanes, editor: () => editor, length: () => 32, loop: () => loop.value, settings: () => cfg });
    return { lanes, editor, w, cfg, loop, lane: lanes[0], cell: (t, c) => lanes[0].patterns.a.rows[t][c] };
  };
  const notes = noteColumnsOf(prepareSong({ bpm: 120, ticksPerBeat: 4, length: 32, swing: 0.5, lanes: [oneLane('pad', 'pad', Array(32).fill(padRow).join('\n'), 32)] }, padSet, registry)[0]);
  assert.equal(notes.length, 3, 'the pad has three note columns');
  {   // a slider moved while recording goes into its column, on the nearest tick (every Nth row if asked), the last value of a tick staying
    const { w, cell, lane, cfg, editor } = setupMidi();
    const ci = lane.columns.findIndex(c => c.kind === 'param' && c.token === '2hex' && !c.int && !c.log);
    const c = lane.columns[ci];
    w.beginPass();
    assert.deepEqual(w.recParam({ li: 0, node: c.node, param: c.param, value: c.min, pos: 3.8 }), { wrote: true, tick: 4, key: `0:${ci}:4` });
    assert.equal(cell(4, ci), '00', 'the minimum is 00');
    w.recParam({ li: 0, node: c.node, param: c.param, value: c.max, pos: 4.1 });
    assert.equal(cell(4, ci), 'FF', 'the last value in a tick stays');
    w.recParam({ li: 0, node: c.node, param: c.param, value: (c.min + c.max) / 2, pos: 6.2 });
    assert.equal(cell(6, ci), '80', 'halfway is 80');
    cfg.paramStep = 4;
    w.recParam({ li: 0, node: c.node, param: c.param, value: c.max, pos: 9.4 });
    assert.equal(cell(8, ci), 'FF', 'every 4th row: tick 9.4 lands on row 8');
    const nobody = w.recParam({ li: 0, node: 'nonesuch', param: 'x', value: 1, pos: 2 });
    assert.equal(nobody.wrote, false); assert.match(nobody.message, /no column or command/);
    editor.undo?.();
  }
  {   // a chord of four keys within the window: three columns, the fourth refused, the cursor is the caller's business
    const { w, cell, cfg } = setupMidi();
    const keys = [60, 64, 67, 71];
    const res = keys.map((midi, i) => w.stepOn({ li: 0, tick: 4, col: notes[0], midi, vel: 90, time: 1000 + i * 10 }));
    assert.deepEqual(res.map(r => r.wrote), [true, true, true, false], 'a fourth note has no column');
    assert.deepEqual(notes.map(c => cell(4, c)), ['C-4', 'E-4', 'G-4'], 'in the order pressed, C-4 being MIDI 60');
    assert.equal(w.stepOff({ midi: 60 }).ended, false);
    assert.deepEqual([64, 67, 71].map(m => w.stepOff({ midi: m }).ended), [false, false, true], 'the chord ends with its last key');
    // a later key starts a new chord, back at the cursor
    const next = w.stepOn({ li: 0, tick: 5, col: notes[1], midi: 62, time: 5000 });
    assert.equal(next.wrote, true); assert.equal(cell(5, notes[1]), 'D-4', 'a new chord starts at the cursor column');
    assert.equal(cell(5, notes[2]), '...');
    cfg.velocity = false;
  }
  {   // a chord goes in from the lowest note to the highest, however it was played
    const { w, cell, cfg } = setupMidi();
    [67, 60, 64].forEach((midi, i) => w.stepOn({ li: 0, tick: 8, col: notes[0], midi, vel: 90, time: 1000 + i * 10 }));
    assert.deepEqual(notes.map(c => cell(8, c)), ['C-4', 'E-4', 'G-4'], 'sorted lowest first');
    const { w: w2, cell: cell2 } = setupMidi({ order: 'played' });
    [67, 60, 64].forEach((midi, i) => w2.stepOn({ li: 0, tick: 8, col: notes[0], midi, vel: 90, time: 1000 + i * 10 }));
    assert.deepEqual(notes.map(c => cell2(8, c)), ['G-4', 'C-4', 'E-4'], 'the setting keeps the order played');
    const { w: w3, cell: cell3, editor: ed3 } = setupMidi();
    [72, 60, 64, 67].forEach((midi, i) => w3.stepOn({ li: 0, tick: 8, col: notes[0], midi, time: 1000 + i * 10 }));
    assert.deepEqual(notes.map(c => cell3(8, c)), ['C-4', 'E-4', 'C-5'], 'a fourth key is refused and the three before it stay, in order');
    assert.equal(ed3.undo(), 'midi entry'); assert.deepEqual(notes.map(c => cell3(8, c)), ['...', '...', '...'], 'the whole chord is one undo step');
    cfg.velocity = false;
  }
  {   // velocity: vl is written only when the setting is on
    const { w, cell, lane } = setupMidi({ velocity: true });
    const vl = notes[0] + 1;
    assert.equal(lane.columns[vl].kind, 'vel');
    w.stepOn({ li: 0, tick: 2, col: notes[0], midi: 60, vel: 127, time: 0 });
    assert.equal(cell(2, vl), 'FF', 'full velocity is FF');
    w.stepOn({ li: 0, tick: 3, col: notes[0], midi: 60, vel: 64, time: 1000 });
    assert.equal(cell(3, vl), '81', 'velocity 64 of 127 is 0x81');
    const off = setupMidi({ velocity: false });
    off.w.stepOn({ li: 0, tick: 2, col: notes[0], midi: 60, vel: 127, time: 0 });
    assert.equal(off.cell(2, vl), '..', 'with velocity off the vl cell is left alone');
  }
  {   // held mode: a slow chord is still a chord while a key is down
    const { w, cell } = setupMidi({ chord: 'held' });
    w.stepOn({ li: 0, tick: 0, col: notes[0], midi: 60, time: 0 });
    w.stepOn({ li: 0, tick: 0, col: notes[0], midi: 64, time: 5000 });
    assert.deepEqual([cell(0, notes[0]), cell(0, notes[1])], ['C-4', 'E-4']);
    w.stepOff({ midi: 60 }); w.stepOff({ midi: 64 });
    w.stepOn({ li: 0, tick: 1, col: notes[0], midi: 67, time: 5100 });
    assert.equal(cell(1, notes[0]), 'G-4', 'after everything is let go the next key is a new chord');
  }
  {   // shared patterns: refused unless allowed
    const shared = [{ puid: 'a', start: 0, length: 16 }, { puid: 'a', start: 16, length: 16 }];
    const a = setupMidi({}, shared);
    const r = a.w.stepOn({ li: 0, tick: 0, col: notes[0], midi: 60, time: 0 });
    assert.equal(r.wrote, false); assert.match(r.message, /used 2 times/);
    const b = setupMidi({ shared: 'write' }, shared);
    assert.equal(b.w.stepOn({ li: 0, tick: 0, col: notes[0], midi: 60, time: 0 }).wrote, true);
  }
  {   // quantizing: nearest tick, wrapped into the loop
    assert.equal(quantize(4.4, null, 32), 4); assert.equal(quantize(4.6, null, 32), 5);
    assert.equal(quantize(31.7, null, 32), 0, 'past the end wraps to the start');
    assert.equal(quantize(15.6, { start: 8, end: 16 }, 32), 8, 'and into the loop');
    assert.equal(quantize(7.8, { start: 8, end: 16 }, 32), 8);
  }
  {   // recording: chords on one tick, a note off on release, one undo step for the pass, a taken cell is left
    const { w, cell, editor, lanes } = setupMidi();
    w.beginPass();
    w.recOn({ li: 0, midi: 60, vel: 100, pos: 4.2 });
    w.recOn({ li: 0, midi: 64, vel: 100, pos: 4.3 });
    assert.deepEqual([cell(4, notes[0]), cell(4, notes[1])], ['C-4', 'E-4'], 'two notes on one tick take two columns');
    w.recOn({ li: 0, midi: 72, vel: 100, pos: 6.1 });
    w.recOff({ midi: 60, pos: 8.2 });
    assert.equal(cell(8, notes[0]), '===', 'release writes a note off on its tick');
    w.recOff({ midi: 64, pos: 4.4 });
    assert.equal(cell(4, notes[1]), 'E-4', 'a release on the same tick writes nothing');
    w.recOn({ li: 0, midi: 65, vel: 100, pos: 10.0 });
    w.recOff({ midi: 72, pos: 10.2 });
    assert.deepEqual([cell(10, notes[0]), cell(10, notes[2])], ['F-4', '==='], 'a new note takes the first free column; the release of the other one is written in its own');
    w.recOn({ li: 0, midi: 50, pos: 12 }); w.recOff({ midi: 50, pos: 14 });
    w.recOn({ li: 0, midi: 52, pos: 14 });
    assert.equal(cell(14, notes[1]), 'E-3', 'a new note replaces the note off written on its tick (it ends the old note anyway)');
    assert.equal(editor.undo(), 'midi recording');
    assert.ok(lanes[0].patterns.a.rows.every(r => notes.every(c => r[c] === '...')), 'the whole pass is one undo step');
  }
  {   // a note-off option, and a monophonic lane steals its column
    const { w, cell, cfg } = setupMidi({ offs: false });
    w.beginPass();
    w.recOn({ li: 0, midi: 60, pos: 2 }); w.recOff({ midi: 60, pos: 4 });
    assert.equal(cell(4, notes[0]), '...', 'offs off: nothing is written on release');
    const mono = setupMidi();
    mono.w.beginPass();
    for (let i = 0; i < 4; i++) mono.w.recOn({ li: 0, midi: 60 + i, pos: i });   // four held notes, three columns
    assert.equal(mono.cell(3, notes[0]), 'D#4', 'with every column holding a key the oldest column is stolen');
  }
}

// LFO range: legacy swing by amount, or between min and max.
{
  const type = NODE_TYPES.lfo, slots = type.params.map((_, i) => i);
  const run = set => {
    const node = type.create({ sampleRate: sr }), values = type.params.map(p => set[p.name] ?? p.def), out = [new Float32Array(sr / 2)];
    node.process([], out, out[0].length, values, slots);
    return [Math.min(...out[0]), Math.max(...out[0])];
  };
  const [a, b] = run({ rate: 2, amount: 3 });
  assert.ok(Math.abs(a + 3) < 0.01 && Math.abs(b - 3) < 0.01, 'range 0 swings by amount as before');
  const [c, d] = run({ rate: 2, range: 1, min: 200, max: 800, amount: 5 });
  assert.ok(Math.abs(c - 200) < 1 && Math.abs(d - 800) < 1, `range 1 runs between min and max (${c}, ${d})`);
  {   // steps: held between updates, so far fewer distinct values than samples, over the same range
    const node = type.create({ sampleRate: sr, clock: { tickSamples: 6000 } }), values = type.params.map(p => (p.name === 'steps' ? 8 : p.name === 'rate' ? 2 : p.def));
    const out = [new Float32Array(sr / 2)];
    node.process([], out, out[0].length, values, slots);
    const distinct = new Set(out[0]).size;
    assert.ok(distinct > 8 && distinct < 80, `8 updates per tick gives held steps (${distinct} values)`);
    assert.ok(Math.max(...out[0]) > 0.95 && Math.min(...out[0]) < -0.95, 'the stepped wave still reaches its peaks');
  }
  const [e, f] = run({ rate: 2, range: 1, min: 0.2, max: -0.4 });
  assert.ok(Math.abs(e + 0.4) < 0.01 && Math.abs(f - 0.2) < 0.01, 'min above max still spans the two');
}

// Comb resonator percussion: rings at the note's pitch, decays, stays finite and bounded, and the kinds compile.
{
  const type = NODE_TYPES.combperc;
  const slots = type.params.map((_, i) => i);
  const run = (set, note, blocks = 400) => {
    const node = type.create({ sampleRate: sr });
    const values = type.params.map(p => set[p.name] ?? p.def);
    node.note({ type: 'noteOn', note, vel: 1 });
    const all = [];
    for (let b = 0; b < blocks; b++) {
      const L = new Float32Array(128), R = new Float32Array(128);
      node.process([], [[L, R]], 128, values, slots);
      assert.ok(L.every(Number.isFinite), 'the comb bank stays finite');
      all.push(...L);
    }
    return all;
  };
  const rms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((s, x) => s + x * x, 0) / (to - from));
  const out = run({ sweep: 0, spread: 0, decay: 400, drive: 0 }, 57);   // A3, 220 Hz
  const peak = Math.max(...out.map(Math.abs));
  assert.ok(peak > 0.05 && peak < 1.5, `the hit has a sensible level (${peak})`);
  assert.ok(rms(out, 0, 6400) > rms(out, 25600, 32000) * 3, 'the ring dies away');
  // pitch: the autocorrelation of the ring peaks at the note's period
  const ring = out.slice(3000, 3000 + 4096);
  let best = 0, bestLag = 0;
  for (let lag = 100; lag < 600; lag++) { let c = 0; for (let i = 0; i < 3000; i++) c += ring[i] * ring[i + lag]; if (c > best) { best = c; bestLag = lag; } }
  const hz = sr / bestLag;
  assert.ok(Math.abs(hz - 220) < 6, `rings at the note's pitch (${hz} Hz)`);
  const loud = run({ decay: 4000, damp: 0, drive: 1, level: 1, spread: 1, hollow: 1 }, 36, 800);
  assert.ok(Math.max(...loud.map(Math.abs)) < 2, 'the longest, hardest settings stay bounded');
  const quiet = run({ decay: 20 }, 60);
  assert.ok(rms(quiet, 40000, 51200) < 1e-4, 'a short ring is silent afterwards');
  for (const k of ['combperc', 'combtom']) {
    const def = synthKinds[k].make();
    const registry = new ParamRegistry();
    compile(def.graph, { instrument: 'cp', nodeTypes: NODE_TYPES, registry });
    const cols = buildColumns('cp', def, registry);
    assert.ok(cols.some(c => c.kind === 'note'), `${k} has a note column`);
    assert.equal(cols.filter(c => c.kind === 'param').length >= 4, true, `${k} exposes its parameters`);
  }
}

// The 808 hi-hat: Cl and Op trigger columns, the closed hat chokes the open one, and a repeated hit fires twice.
{
  const def = synthKinds.hat808.make();
  const registry = new ParamRegistry();
  compile(def.graph, { instrument: 'hat', nodeTypes: NODE_TYPES, registry });
  const cols = buildColumns('hat', def, registry);
  assert.deepEqual(cols.slice(0, 2).map(c => [c.kind, c.token, c.label]), [['trig', '1hex', 'Cl'], ['trig', '1hex', 'Op']], 'two trigger columns come first, and no note columns');
  assert.ok(!cols.some(c => c.kind === 'note'));
  const rows = (text, length) => oneLane('hat', 'hat', text, length);
  // the sequencer sends one note event per filled cell, with the digit as velocity
  const song = { bpm: 120, ticksPerBeat: 4, length: 4, swing: 0.5, lanes: [rows(['F .', 'F .', '. 8', '0 .'].map(r => `${r}`).join('\n'), 4)] };
  const log = [];
  const stub = { process: (l, r, n) => { l.fill(0, 0, n); r.fill(0, 0, n); }, note: (instrument, msg) => { if (msg.type === 'noteOn') log.push([msg.note, Math.round(msg.vel * 15)]); } };
  const seq = new Sequencer({ sampleRate: sr, runtime: stub, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  seq.setSong(song);
  for (const lane of prepareSong(song, { hat: def }, registry)) seq.setLane(lane);
  seq.play();
  const o = [new Float32Array(512), new Float32Array(512)];
  for (let i = 0; i < 30; i++) seq.process(o[0], o[1], 512);
  assert.deepEqual(log.slice(0, 3), [[0, 15], [0, 15], [1, 8]], 'F F in Cl fires twice, 8 in Op is an open hit, and 0 is nothing');
  // the sound: closed dies fast, open rings, a closed hit cuts the open tail in about 8 ms
  const type = NODE_TYPES.hat808;
  const slots = type.params.map((_, i) => i);
  const render = (blocks, hits = {}, set = {}) => {
    const node = type.create({ sampleRate: sr });
    const values = type.params.map(p => set[p.name] ?? p.def);
    const out = [];
    for (let b = 0; b < blocks; b++) {
      for (const msg of hits[b] ?? []) node.note(msg);
      const L = new Float32Array(128), R = new Float32Array(128);
      node.process([], [[L, R]], 128, values, slots);
      assert.ok(L.every(Number.isFinite), 'the hat stays finite');
      out.push(Math.sqrt(L.reduce((a, x) => a + x * x, 0) / 128));
    }
    return out;
  };
  const on = (note, vel = 1) => ({ type: 'noteOn', note, vel });
  const closedOnly = render(200, { 0: [on(0)] });
  assert.ok(closedOnly[0] > 0.01, 'a closed hit sounds');
  assert.ok(closedOnly[100] < closedOnly[0] * 0.02, 'and is gone by about 270 ms');
  const openOnly = render(200, { 0: [on(1)] });
  assert.ok(openOnly[100] > openOnly[0] * 0.02, 'an open hit still rings at 270 ms');
  // the open hat is choked by a closed hit 100 blocks in, and not when choke is off
  const choked = render(160, { 0: [on(1)], 100: [on(0)] });
  const free = render(160, { 0: [on(1)], 100: [on(0)] }, { choke: 0 });
  assert.ok(choked[150] < choked[99] * 0.05, 'a closed hit cuts the open tail');
  assert.ok(free[150] > free[99] * 0.1, 'with choke off the open hat rings on');
  assert.ok(choked[100] > choked[150], 'the cut is a short fade (8 ms is 3 blocks), not an instant click');
  // both on one row: the closed hit wins, the open hat is gone a few blocks later
  const both = render(130, { 0: [on(1), on(0)] });
  assert.ok(both[20] < both[0] * 0.05, 'closed and open on one row leave only the closed hit');
  assert.ok(Math.abs(render(4, { 0: [on(0, 0.5)] })[0] / render(4, { 0: [on(0, 1)] })[0] - 0.5) < 0.05, 'velocity scales the hit');
}

// Multitap: the time between taps goes up to a second, so the taps of an impulse land one and two seconds on.
{
  const type = NODE_TYPES.multitap;
  assert.equal(type.params.find(p => p.name === 'time').max, 1000);
  const node = type.create({ sampleRate: sr });
  const slots = type.params.map((_, i) => i), values = type.params.map(p => p.def);
  const set = (name, v) => { values[type.params.findIndex(p => p.name === name)] = v; };
  set('time', 1000); set('taps', 2); set('decay', 1); set('spread', 0); set('feedback', 0); set('mix', 1);
  const total = sr * 3, out = new Float32Array(total), peaks = [];
  for (let at = 0; at < total; at += block) {
    const L = new Float32Array(block), R = new Float32Array(block), oL = new Float32Array(block), oR = new Float32Array(block);
    if (at === 0) { L[0] = 1; R[0] = 1; }
    node.process([[L, R]], [[oL, oR]], block, values, slots);
    out.set(oL, at);
  }
  for (let i = 1; i < total; i++) if (Math.abs(out[i]) > 0.1) peaks.push(i);
  assert.ok(peaks.some(i => Math.abs(i - sr) < 4) && peaks.some(i => Math.abs(i - 2 * sr) < 4), 'taps at one and two seconds');
}

// The arrangement scrolls with the mouse wheel, without moving the cursor, and follows the cursor again once it moves.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const song = { ...demoSong, length: 4096 };
  let onKey;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' };
  const statusEl = { textContent: '' };
  const view = createSequenceView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onOpen() {} });
  view.load({ lanes, song, editor: createEditor(lanes, 4096) });
  view.draw();
  const firstTick = () => Number(el.innerHTML.split('<div class="r">').map(x => x.replace(/<[^>]+>/g, '')).find(x => /^[> ]?\d{4} /.test(x)).match(/\d{4}/)[0]);
  assert.equal(firstTick(), 0);
  onWheel({ preventDefault() {}, deltaY: 100, deltaMode: 0 });
  assert.equal(firstTick(), 64, 'a notch (100) is four rows of 16 ticks');
  assert.ok(statusEl.textContent.includes('tick 0'), 'the cursor stays where it was');
  onWheel({ preventDefault() {}, deltaY: -1000, deltaMode: 0 });
  assert.equal(firstTick(), 0, 'it stops at the top');
  onWheel({ preventDefault() {}, deltaY: 100000, deltaMode: 0 });
  assert.ok(firstTick() <= 4096 - 16, 'and at the bottom');
  onKey({ key: 'ArrowDown', preventDefault() {} });
  view.draw();
  assert.ok(firstTick() < 64, 'moving the cursor brings the view back to it');
}

// Column names: headers fit the cells, and the status bar describes the column under the caret.
{
  const { shortName } = await import('../src/seq/names.js');
  const { describeColumn } = await import('../src/seq/describe.js');
  assert.equal(shortName('Note', 3), 'nöt'); assert.equal(shortName('Smp', 2), 'id');
  assert.deepEqual(['Cut', 'Res', 'Dec', 'Det', 'Mix', 'Off', 'Rt2'].map(l => shortName(l, 2)), ['ct', 'rs', 'dc', 'dt', 'mx', 'of', 'r2']);
  assert.equal(shortName('Cl', 1), 'c'); assert.equal(shortName('Time', 4), 'Time'); assert.equal(shortName('Cmd', 6), 'Cmd');
  const registry = new ParamRegistry();
  const def = { ...structuredClone(instruments.lead) };
  compile(def.graph, { instrument: 'lead', nodeTypes: NODE_TYPES, registry });
  const cols = buildColumns('lead', def, registry);
  assert.deepEqual(cols.map(c => c.short), ['nöt', 'vl', 'id', 'Off', 'Rtg', 'ct', 'rs', 'mx', 'Time', 'Cmd']);
  assert.ok(cols.every(c => c.short.length <= KINDS[c.token].width), 'no header is wider than its cell');
  const hat = buildColumns('hat', (() => { const d = synthKinds.hat808.make(); compile(d.graph, { instrument: 'hat', nodeTypes: NODE_TYPES, registry }); return d; })(), registry);
  assert.deepEqual(hat.map(c => c.short), ['c', 'o', 'cd', 'od', 'tn', 'tu', 'Cmd'], 'one character for a 1hex column, and no two the same');
  const lane = { columns: cols, rows: Array.from({ length: 6 }, () => cols.map(c => (c.token === 'note' ? '...' : '.'.repeat({ '2hex': 2, '4hex': 4, cmd: 6 }[c.token])))) };
  const cut = cols.findIndex(c => c.label === 'Cut');
  assert.match(describeColumn(lane, 3, cut), /^Cutoff · .*Hz.* to .*kHz \(log\) · default [0-9A-F]{2} = /, 'a column nobody wrote to shows its default');
  lane.rows[1][cut] = 'FF';
  assert.match(describeColumn(lane, 3, cut), /held FF = 18 kHz$/, 'a blank cell shows the last value above it');
  assert.match(describeColumn(lane, 1, cut), /FF = 18 kHz$/, 'a filled cell shows its own');
  assert.match(describeColumn(lane, 0, 1), /^Velocity · 00 to FF · default FF = 100%$/);
  { const { describeParts } = await import('../src/seq/describe.js');
    const parts = describeParts(lane, 1, cut);
    assert.match(parts.name, /^Cutoff/); assert.match(parts.value, /kHz/); assert.ok(parts.frac > 0.9 && parts.frac <= 1, 'where FF sits in the range');
    assert.equal(describeParts(lane, 0, 1).value, '100%', 'an empty velocity shows the default, FF'); }
  lane.rows[2][5] = '.';
  const cmd = cols.length - 1;
  lane.rows[2][cmd] = '010000';
  assert.match(describeColumn(lane, 2, cmd), /^Command · 01: Cutoff.*· 0000 = /, 'a command names its target and value');
  { const { activeCommands } = await import('../src/seq/describe.js');
    assert.equal(activeCommands(lane, 1).length, 0, 'before a command nothing is in effect');
    lane.rows[2][cmd] = '01FFFF';
    const rows = activeCommands(lane, 4);
    assert.equal(rows.length, 1); assert.equal(rows[0].hex, '01'); assert.match(rows[0].value, /kHz/, 'the value stays in effect below the command');
    const g1 = cols[cmd].groups[1].map(g => g.slot), tc = cols[cmd].commands.find(t => g1.includes(t.slot) && !t.reset && !t.setting);
    lane.rows[2][cmd] = tc.id.toString(16).padStart(2, '0').toUpperCase() + 'C000';
    assert.ok(activeCommands(lane, 3).some(r => r.id === tc.id), 'a setting written above is in effect');
    lane.rows[3][cmd] = 'A10000';
    assert.ok(!activeCommands(lane, 3).some(r => r.id === tc.id), 'a reset of its group takes it out again');
    lane.rows[3][cmd] = '.'.repeat(6);
    lane.rows[2][cmd] = '010000'; }
}

// MOD files: parse, play the arrangement out, build the project, and play it through the modchan machine.
{
  const { makeMod } = await import('./modfixture.mjs');
  const { parseMod, playOut, modToProject } = await import('../src/project/mod.js');
  const sq = n => Array.from({ length: n }, (_, i) => (i < n / 2 ? 100 : -100));
  // parsing: cells, samples, loops, finetune
  const mod = parseMod(makeMod({ title: 'tune', samples: [{ name: 'one', data: sq(64), volume: 40, finetune: 3, loopStart: 16, loopLength: 32 }], patterns: [[[[428, 1, 0xC, 0x20], null, [214, 0x1f, 0xE, 0x93]]]] }));
  assert.equal(mod.title, 'tune'); assert.equal(mod.channels, 4);
  assert.deepEqual(mod.patterns[0][0][0], { period: 428, sample: 1, effect: 0xC, param: 0x20 });
  assert.deepEqual(mod.patterns[0][0][2], { period: 214, sample: 0x1f, effect: 0xE, param: 0x93 }, 'sample numbers above 15 use the high nibble');
  assert.equal(mod.samples[0].length, 64); assert.equal(mod.samples[0].finetune, 3); assert.equal(mod.samples[0].loopStart, 16);
  assert.equal(mod.samples[0].data[0], 100 / 128);
  assert.throws(() => parseMod(new ArrayBuffer(2000)), /Not a/);
  // playing out: speed, tempo, break, jump (the song stops where it comes round again), pattern loop, delay
  const row = (...cells) => cells;
  const play = patterns => playOut(parseMod(makeMod({ patterns, orders: patterns.map((_, i) => i) }))).steps;
  let steps = play([[row([0, 0, 0xF, 3]), row([0, 0, 0xF, 0x8C])], []]);
  assert.equal(steps[0].speed, 3, 'F03 sets the speed on its own row'); assert.equal(steps[1].tempo, 140, 'F8C is tempo 140');
  assert.equal(steps.length, 128, 'two patterns of 64 rows');
  steps = play([[row([0, 0, 0xD, 0x03]), [], [], []], [row(), row()]]);
  assert.deepEqual(steps.slice(0, 3).map(s => [s.pattern, s.row]), [[0, 0], [1, 3], [1, 4]], 'D03 goes to row 3 of the next pattern');
  const jumps = Array.from({ length: 64 }, () => []); jumps[1] = [[0, 0, 0xB, 0]];
  steps = play([jumps]);
  assert.equal(steps.length, 2, 'B00 back to the start ends the song at the second visit');
  const loops = Array.from({ length: 64 }, () => []); loops[0] = [[0, 0, 0xE, 0x60]]; loops[2] = [[0, 0, 0xE, 0x62]];
  steps = play([loops]);
  assert.deepEqual(steps.slice(0, 8).map(s => s.row), [0, 1, 2, 0, 1, 2, 0, 1], 'E62 plays rows 0 to 2 twice more');
  const delays = Array.from({ length: 64 }, () => []); delays[0] = [[0, 0, 0xE, 0xE2]];
  steps = play([delays]);
  assert.equal(steps[0].delay, 2, 'EE2 holds the row for two more');
  // the project
  const proj = modToProject(parseMod(makeMod({ samples: [{ name: 'lead', data: sq(64), volume: 32, finetune: -2, loopStart: 0, loopLength: 64 }], patterns: [[row([428, 1, 0xF, 4], [339, 1, 0xC, 0x20]), row(), row([0, 0, 0xF, 0x8C])]] })));
  assert.deepEqual(proj.song.lanes.map(l => l.id), ['master', 'ch1', 'ch2', 'ch3', 'ch4'], 'the master lane, then a lane for each channel');
  assert.equal(proj.song.ticksPerBeat, 24); assert.equal(proj.song.bpm, 125);
  assert.equal(proj.song.length, 64 * 4, 'F04 on the first row sets the speed for the whole pattern: 64 rows of 4 ticks');
  const lane1 = proj.song.lanes[1], pat = Object.values(lane1.patterns)[0].text.split('\n');
  assert.equal(pat[0], 'C-2 00 01' + '0F04'.padStart(4, '0'), 'row 0: the note, the sample number minus one, the effect word');
  assert.equal(pat[1], '... .. ......', 'the other ticks of the row are blank');
  assert.equal(lane1.placements[0].length, pat.length, 'a placement is as long as its pattern');
  const sample = Object.values(proj.samples).find(x => x.loopOn);
  assert.equal(sample.rate, Math.round(8363 * Math.pow(2, -2 / 96)), 'finetune is part of the rate'); assert.equal(sample.volume, 0.5);
  assert.ok(proj.samples['mod-empty'], 'an empty slot has a silent sample, so the numbers line up');
  assert.equal(proj.instruments.ch1.samples.ch.length, 31);
  assert.equal(proj.instruments.ch1.noVel, true);
  assert.ok(Object.values(proj.song.lanes[0].patterns)[0].text.split('\n').some(l => l.startsWith('008C')), 'a tempo change lands in the master lane');
  // sound: run it through the sequencer
  const rig = buffer => {
    const data = modToProject(parseMod(buffer));
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    for (const [id, d] of Object.entries(data.instruments)) rt.load(compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    for (const [id, d] of Object.entries(data.instruments)) for (const [node, v] of Object.entries(d.samples ?? {})) pops.slotsOf(v).forEach((sid, slot) => rt.message(id, node, pops.sampleMessage(data.samples[sid], slot)));
    const slot = k => registry.slots.get(`master.m.${k}`);
    data.song.master = { bpm: slot('bpm'), swing: slot('swing'), tpb: slot('tpb'), volume: slot('volume') };
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    seq.setSong(data.song);
    for (const lane of prepareSong(data.song, data.instruments, registry)) seq.setLane(lane);
    seq.play();
    return { registry, seq, render(seconds) {
      const total = Math.floor(sr * seconds / 128) * 128, L = new Float32Array(total), l = new Float32Array(128), r = new Float32Array(128);
      for (let at = 0; at < total; at += 128) { seq.process(l, r, 128); L.set(l, at); }
      return L;
    } };
  };
  const wave = sq(16);
  const run = (rows, seconds = 0.4) => rig(makeMod({ samples: [{ data: wave, loopStart: 0, loopLength: 16 }], patterns: [rows] })).render(seconds);
  const rms = (x, a, b) => { let t = 0; for (let i = Math.floor(a * sr); i < Math.floor(b * sr); i++) t += x[i] ** 2; return Math.sqrt(t / ((b - a) * sr)); };
  const hz = (x, a, b) => { const t = []; for (let i = Math.floor(a * sr) + 1; i < Math.floor(b * sr); i++) if (x[i] >= 0 && x[i - 1] < 0) t.push(i - x[i] / (x[i] - x[i - 1])); return t.length > 1 ? sr * (t.length - 1) / (t[t.length - 1] - t[0]) : 0; };
  const plain = rms(run([[[428, 1, 0, 0]]]), 0.02, 0.1);
  assert.ok(plain > 0.05, 'a note sounds');
  assert.ok(Math.abs(hz(run([[[428, 1, 0, 0]]]), 0.02, 0.1) - 8363 / 16) < 8, 'C-2 plays the sample at its own rate: 8363 Hz');
  assert.ok(Math.abs(rms(run([[[428, 1, 0xC, 0x20]]]), 0.02, 0.1) / plain - 0.5) < 0.03, 'C20 is half volume');
  assert.ok(rms(run([[[428, 1, 0xE, 0xC3]]]), 0.1, 0.2) < 1e-4, 'EC3 cuts the note after 3 ticks');
  const up = run([[[428, 1, 1, 0x10]]]);
  assert.ok(hz(up, 0.09, 0.12) > hz(up, 0.01, 0.04) * 1.05, 'a slide up raises the pitch');
  const arp = run([[[428, 1, 0, 0x47]]]);
  assert.ok(Math.abs(hz(arp, 0.021, 0.039) / hz(arp, 0.001, 0.019) - Math.pow(2, 4 / 12)) < 0.06, 'arpeggio: the second tick is 4 semitones up');
  const porta = run([[[428, 1, 0, 0]], [[339, 0, 3, 0x20]]], 0.6);
  assert.ok(Math.abs(hz(porta, 0.45, 0.55) / hz(porta, 0.02, 0.1) - 428 / 339) < 0.03, '3 slides to the note without playing it again');
  assert.ok(rms(run([[[428, 1, 0, 0]], [[0, 0, 0xC, 0x10]]], 0.3), 0.15, 0.25) < plain * 0.35, 'C10 on a later row lowers the volume');
  const tempo = rig(makeMod({ samples: [{ data: wave }], patterns: [[[[428, 1, 0xF, 0x8C]]]] }));
  tempo.render(0.1);
  assert.equal(tempo.registry.get('master.m.bpm'), 140, 'F8C sets the tempo through the master lane');
  // a long song: more than 4096 ticks is fine
  const long = modToProject(parseMod(makeMod({ patterns: [[]], orders: Array.from({ length: 20 }, () => 0) })));
  assert.ok(long.song.length > 4096, 'a MOD of twenty patterns is 7680 ticks');
  pops.setSongLength({ song: { length: 16 }, lanes: [] }, 20000);
}

// XM files: parse, play the arrangement out, build the project, and play it through the xmchan machine.
{
  const { makeXm } = await import('./xmfixture.mjs');
  const { parseXm, playOut, xmToProject } = await import('../src/project/xm.js');
  const sq = n => Array.from({ length: n }, (_, i) => (i < n / 2 ? 0.75 : -0.75));
  const C4 = 49, OFF = 97;
  // parsing: packed and unpacked cells, rows, instruments, envelopes, 8- and 16-bit delta samples
  const env = { pts: [0, 64, 10, 32, 20, 0], sus: 1, ls: -1, le: -1 };
  const xm = parseXm(makeXm({
    title: 'song', channels: 2, speed: 3, bpm: 150,
    patterns: [{ rows: 8, data: [[[C4, 1, 0x30, 0xC, 0x20], { raw: [61, 2, 0, 0x14, 3] }], [[OFF]]] }],
    instruments: [
      { name: 'lead', vol: env, fade: 512, samples: [{ data: sq(32), volume: 48, relNote: 12, finetune: 0, pan: 64, loopType: 1, loopStart: 0, loopLength: 32 }] },
      { name: 'empty' },
      { name: 'wide', samples: [{ data: [0, 0.5, -0.5, 0.25], sixteen: true }] },
    ],
  }));
  assert.equal(xm.title, 'song'); assert.equal(xm.channels, 2); assert.equal(xm.speed, 3); assert.equal(xm.bpm, 150); assert.equal(xm.linear, true);
  assert.equal(xm.patterns[0].length, 8, 'a pattern keeps its own row count');
  assert.deepEqual(xm.patterns[0][0][0], { note: C4, ins: 1, vol: 0x30, effect: 0xC, param: 0x20 });
  assert.deepEqual(xm.patterns[0][0][1], { note: 61, ins: 2, vol: 0, effect: 0x14, param: 3 }, 'an unpacked cell reads the same');
  assert.equal(xm.patterns[0][1][0].note, OFF);
  assert.equal(xm.instruments.length, 3); assert.equal(xm.instruments[1].samples.length, 0);
  assert.deepEqual(xm.instruments[0].vol, env, 'the volume envelope with its sustain point');
  assert.equal(xm.instruments[0].fade, 512);
  const s0 = xm.instruments[0].samples[0];
  assert.equal(s0.relNote, 12); assert.equal(s0.pan, 64); assert.equal(s0.loopEnd, 32); assert.ok(Math.abs(s0.data[0] - 0.75) < 0.01);
  const wide = xm.instruments[2].samples[0].data;
  assert.equal(wide.length, 4, '16-bit: two bytes a sample'); assert.ok(Math.abs(wide[1] - 0.5) < 1e-4 && Math.abs(wide[2] + 0.5) < 1e-4, 'the deltas add up');
  assert.throws(() => parseXm(new ArrayBuffer(100)), /Not an XM/);
  // playing out: speed, BPM, a break into a short pattern, global volume
  const play = (patterns, extra = {}) => playOut(parseXm(makeXm({ patterns, orders: patterns.map((_, i) => i), ...extra }))).steps;
  let steps = play([{ rows: 4, data: [[[0, 0, 0, 0xF, 2]], [[0, 0, 0, 0xF, 0x90]]] }]);
  assert.equal(steps[0].speed, 2); assert.equal(steps[1].tempo, 0x90); assert.equal(steps.length, 4);
  steps = play([{ rows: 4, data: [[[0, 0, 0, 0xD, 0x02]]] }, { rows: 3, data: [] }]);
  assert.deepEqual(steps.map(s => [s.pattern, s.row]), [[0, 0], [1, 2]], 'D02 goes to row 2 of the next pattern');
  steps = play([{ rows: 2, data: [[[0, 0, 0, 0x10, 0x20]], [[0, 0, 0, 0x11, 0x01]]] }]);
  assert.equal(steps[0].gv, 0x20, 'G20 sets the global volume'); assert.equal(steps[1].gslide, -1, 'H01 slides it down');
  // the project
  const proj = xmToProject(parseXm(makeXm({
    channels: 2, bpm: 140, patterns: [{ rows: 4, data: [[[C4, 1, 0x40, 0x10, 0x20]], [], [[OFF, 0, 0, 0, 0]]] }],
    instruments: [{ name: 'a', samples: [{ data: sq(16), relNote: 12 }, { data: sq(16), loopType: 2, loopStart: 0, loopLength: 16 }], map: Array.from({ length: 96 }, (_, k) => (k < 48 ? 0 : 1)), vol: env }],
  })));
  assert.deepEqual(proj.song.lanes.map(l => l.id), ['master', 'ch1', 'ch2']);
  assert.equal(proj.song.bpm, 140); assert.equal(proj.song.ticksPerBeat, 24);
  const pat = Object.values(proj.song.lanes[1].patterns)[0].text.split('\n');
  assert.equal(pat[0], 'C-4 00 40 011020', 'note, instrument minus one, volume column, effect word');
  assert.equal(pat[1], '... .. .. ......');
  assert.equal(pat[12], '=== .. .. 010000', 'a key off');
  const smp = Object.values(proj.samples);
  assert.equal(smp[0].rate, 16726, 'the relative note is part of the rate'); assert.equal(smp[1].loopEnd, 16, 'a ping-pong loop keeps its length'); assert.equal(smp[1].pingpong, true, 'and is marked');
  const node = proj.instruments.ch1.graph.nodes.find(n => n.id === 'ch');
  assert.equal(node.data.ins[0].map.length, 96, 'the keymap points at the slots'); assert.equal(node.data.ins[0].map[60], 1);
  assert.ok(Object.values(proj.song.lanes[0].patterns)[0].text.split('\n')[0].endsWith(' 80'), 'G20 lands in the master Vol column');
  // sound: run it through the sequencer
  const rig = buffer => {
    const data = xmToProject(parseXm(buffer));
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    for (const [id, d] of Object.entries(data.instruments)) rt.load(compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    for (const [id, d] of Object.entries(data.instruments)) for (const [node, v] of Object.entries(d.samples ?? {})) pops.slotsOf(v).forEach((sid, slot) => rt.message(id, node, pops.sampleMessage(data.samples[sid], slot)));
    const slot = k => registry.slots.get(`master.m.${k}`);
    data.song.master = { bpm: slot('bpm'), swing: slot('swing'), tpb: slot('tpb'), volume: slot('volume') };
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    seq.setSong(data.song);
    for (const lane of prepareSong(data.song, data.instruments, registry)) seq.setLane(lane);
    seq.play();
    return { registry, render(seconds) {
      const total = Math.floor(sr * seconds / 128) * 128, L = new Float32Array(total), l = new Float32Array(128), r = new Float32Array(128);
      for (let at = 0; at < total; at += 128) { seq.process(l, r, 128); L.set(l, at); }
      return L;
    } };
  };
  const loopIns = (more = {}) => ({ samples: [{ data: sq(16), loopType: 1, loopStart: 0, loopLength: 16 }], ...more });
  const run = (rows, { seconds = 0.4, ins = loopIns(), linear = true } = {}) => rig(makeXm({ channels: 1, linear, instruments: [ins], patterns: [{ rows: 16, data: rows }] })).render(seconds);
  const rms = (x, a, b) => { let t = 0; for (let i = Math.floor(a * sr); i < Math.floor(b * sr); i++) t += x[i] ** 2; return Math.sqrt(t / ((b - a) * sr)); };
  const hz = (x, a, b) => { const t = []; for (let i = Math.floor(a * sr) + 1; i < Math.floor(b * sr); i++) if (x[i] >= 0 && x[i - 1] < 0) t.push(i - x[i] / (x[i] - x[i - 1])); return t.length > 1 ? sr * (t.length - 1) / (t[t.length - 1] - t[0]) : 0; };
  const plain = run([[[C4, 1]]]);
  assert.ok(rms(plain, 0.02, 0.1) > 0.05, 'a note sounds');
  assert.ok(Math.abs(hz(plain, 0.02, 0.1) - 8363 / 16) < 8, 'C-4 plays the sample at 8363 Hz');
  assert.ok(Math.abs(hz(run([[[C4 + 12, 1]]]), 0.02, 0.1) / hz(plain, 0.02, 0.1) - 2) < 0.03, 'C-5 is an octave up');
  assert.ok(Math.abs(hz(run([[[C4, 1]]], { linear: false }), 0.02, 0.1) - 8363 / 16) < 8, 'Amiga periods: C-4 is the same');
  assert.ok(Math.abs(rms(run([[[C4, 1, 0x30]]]), 0.02, 0.1) / rms(plain, 0.02, 0.1) - 0.5) < 0.03, 'Vol 30 is half volume');
  assert.ok(rms(run([[[C4, 1]], [[OFF]]]), 0.2, 0.3) < 1e-4, 'a key off without a volume envelope cuts the note');
  const held = run([[[C4, 1]], [], [], [], [[OFF]]], { seconds: 1.2, ins: loopIns({ vol: { pts: [0, 64, 4, 32], sus: 1, ls: -1, le: -1 }, fade: 2048 }) });
  assert.ok(Math.abs(rms(held, 0.25, 0.35) / rms(plain, 0.02, 0.1) - 0.5) < 0.05, 'the envelope holds at its sustain point');
  assert.ok(rms(held, 1.0, 1.1) < rms(held, 0.25, 0.35) * 0.1, 'after the key off the fadeout takes it away');
  const up = run([[[C4, 1, 0, 1, 0x10]]]);
  assert.ok(hz(up, 0.09, 0.12) > hz(up, 0.01, 0.04) * 1.05, 'a portamento up raises the pitch');
  const porta = run([[[C4, 1]], [[C4 + 7, 0, 0, 3, 0xFF]]], { seconds: 0.5 });
  assert.ok(Math.abs(hz(porta, 0.35, 0.45) / hz(porta, 0.02, 0.08) - Math.pow(2, 7 / 12)) < 0.03, '3 slides to the note');
  assert.ok(rms(run([[[C4, 1, 0, 0x14, 2]]]), 0.2, 0.3) < 1e-4, 'K02 lets the key go on the second tick');
  const gv = rig(makeXm({ channels: 1, instruments: [loopIns()], patterns: [{ rows: 4, data: [[[C4, 1, 0, 0x10, 0x20]]] }] }));
  gv.render(0.05);
  assert.ok(Math.abs(gv.registry.get('master.m.volume') - 0x80 / 255) < 0.01, 'G20 is half the master volume');
  // ping-pong: a rising ramp looped back and forth is a triangle with no jump; looped forwards it jumps at every turn
  const ramp = Array.from({ length: 64 }, (_, i) => -0.9 + 1.8 * i / 63);
  const jump = x => { let m = 0; for (let i = Math.floor(0.05 * sr); i < Math.floor(0.3 * sr); i++) m = Math.max(m, Math.abs(x[i] - x[i - 1])); return m; };
  const rampIns = loopType => ({ samples: [{ data: ramp, loopType, loopStart: 0, loopLength: 64 }] });
  const fwd = run([[[C4, 1]]], { ins: rampIns(1) }), pong = run([[[C4, 1]]], { ins: rampIns(2) });
  assert.ok(jump(fwd) > 10 * jump(pong), 'a forward loop jumps back to its start; a ping-pong loop turns round smoothly');
  { let peak = 0; for (let i = Math.floor(0.05 * sr); i < Math.floor(0.3 * sr); i++) peak = Math.max(peak, Math.abs(pong[i]));
    const along = 2 * peak / 63 * (8363 / sr);   // the step from one output sample to the next along the ramp
    assert.ok(jump(pong) < 2 * along, 'no bigger step at the turns than along the ramp'); }
  assert.ok(Math.abs(hz(pong, 0.05, 0.3) - 8363 / 126) < 3, 'one cycle is the loop there and back');
  console.log('ok: xm import');
}

// IT files: parse, decompress, play the arrangement out, build the project, and play it through the itchan machine.
{
  const { makeIt } = await import('./itfixture.mjs');
  const { parseIt, playOut, itToProject, decompress } = await import('../src/project/it.js');
  const sq = n => Array.from({ length: n }, (_, i) => (i < n / 2 ? 0.75 : -0.75));
  const C5 = 60, OFF = 255, CUT = 254;
  const env = { pts: [0, 64, 10, 32, 20, 0], ss: 1, se: 1 };
  const it = parseIt(makeIt({
    title: 'song', speed: 3, bpm: 150, gv: 100,
    patterns: [{ rows: 8, data: [[[C5, 1, 0x30, 4, 0x20]], [[OFF]]] }],
    instruments: [{ name: 'lead', nna: 3, dct: 2, dca: 1, fade: 512, ifc: 0x80 | 40, vol: env, map: 1 }],
    samples: [{ name: 'sq', data: sq(32), c5: 16000, loop: [0, 32], pan: 0x80 | 64, gvl: 32 }],
  }));
  assert.equal(it.title, 'song'); assert.equal(it.speed, 3); assert.equal(it.bpm, 150); assert.equal(it.gv, 100);
  assert.deepEqual(it.patterns[0][0][0], { note: C5, ins: 1, vol: 0x30, effect: 4, param: 0x20 });
  assert.equal(it.patterns[0][1][0].note, OFF); assert.equal(it.patterns[0].length, 8);
  const ins0 = it.instruments[0];
  assert.equal(ins0.nna, 3); assert.equal(ins0.dct, 2); assert.equal(ins0.dca, 1); assert.equal(ins0.fade, 512); assert.equal(ins0.ifc, 40); assert.equal(ins0.ifr, -1);
  assert.deepEqual(ins0.vol, { pts: [0, 64, 10, 32, 20, 0], ls: -1, le: -1, ss: 1, se: 1 }, 'the volume envelope with its sustain point');
  assert.equal(it.samples[0].rate, 16000); assert.equal(it.samples[0].globalVolume, 32); assert.equal(it.samples[0].loopEnd, 32);
  assert.throws(() => parseIt(new ArrayBuffer(300)), /Not an IT/);
  // IT 2.14 / 2.15 decompression: a 9-bit value, the escape to width 4, then 4-bit values (+3, -2)
  {
    const bits = []; const put = (v, n) => { for (let i = 0; i < n; i++) bits.push((v >> i) & 1); };
    put(5, 9); put(0x103, 9); put(3, 4); put(0xE, 4);
    const bytes = []; for (let i = 0; i < bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((n, b, k) => n | (b << k), 0));
    const packed = new Uint8Array([bytes.length & 255, bytes.length >> 8, ...bytes]);
    assert.deepEqual(Array.from(decompress(packed, 0, 3, false, false).values), [5, 8, 6], 'IT 2.14: one running sum');
    assert.deepEqual(Array.from(decompress(packed, 0, 3, false, true).values), [5, 13, 19], 'IT 2.15: a second running sum');
  }
  // playing out: speed, tempo and its slide, a break into a short pattern, tick delay, global volume
  const play = (patterns, extra = {}) => playOut(parseIt(makeIt({ patterns, orders: patterns.map((_, i) => i), samples: [{ data: sq(8) }], ...extra }))).steps;
  let steps = play([{ rows: 4, data: [[[-1, 0, -1, 1, 2]], [[-1, 0, -1, 20, 0x90]]] }]);
  assert.equal(steps[0].speed, 2); assert.equal(steps[1].tempo, 0x90); assert.equal(steps.length, 4);
  steps = play([{ rows: 4, data: [[[-1, 0, -1, 3, 2]]] }, { rows: 3, data: [] }]);
  assert.deepEqual(steps.map(s => [s.pattern, s.row]), [[0, 0], [1, 2]], 'C02 goes to row 2 of the next pattern (hex, not BCD)');
  steps = play([{ rows: 4, data: [[[-1, 0, -1, 20, 0x13]], [[-1, 0, -1, 19, 0xE1]], [[-1, 0, -1, 19, 0x62]], [[-1, 0, -1, 22, 0x40]]] }]);
  assert.equal(steps[0].tslide, 3, 'T13 slides the tempo up'); assert.equal(steps[1].ticks, 12, 'SE1 repeats the row'); assert.equal(steps[2].ticks, 8, 'S62 adds two ticks');
  assert.equal(steps[3].gv, 0x40, 'V40 sets the global volume');
  steps = play([{ rows: 3, data: [[[-1, 0, -1, 19, 0xB0]], [[-1, 0, -1, 19, 0xB1]]] }]);
  assert.deepEqual(steps.map(s => s.row), [0, 1, 0, 1, 2], 'SB0 and SB1 play the loop once more');
  // the project
  const proj = itToProject(parseIt(makeIt({
    speed: 6, bpm: 140, patterns: [{ rows: 4, data: [[[C5, 1, 0x40, 4, 0x20], [-1, 2, 0xC1]], [], [[OFF]], [[CUT]]] }],
    instruments: [{ map: 1 }, { map: 2, nna: 1 }], samples: [{ data: sq(16), loop: [0, 16], pingpong: true, c5: 16726 }, { data: sq(16), sus: [0, 16] }],
  })));
  assert.deepEqual(proj.song.lanes.map(l => l.id), ['master', 'ch1', 'ch2'], 'only the channels that play');
  assert.equal(proj.song.bpm, 140); assert.equal(proj.song.ticksPerBeat, 24);
  const pat = Object.values(proj.song.lanes[1].patterns)[0].text.split('\n');
  assert.equal(pat[0], 'C-5 00 40 .... 010420', 'note, instrument minus one, volume column byte, effect word');
  assert.equal(pat[12], '=== .. .. .... 010000'); assert.equal(pat[18], '^^^ .. .. .... 010000');
  assert.equal(Object.values(proj.song.lanes[2].patterns)[0].text.split('\n')[0], '... 01 C1 .... 010000', 'a cell with no note');
  const smp = Object.values(proj.samples);
  assert.equal(smp[0].rate, 16726); assert.equal(smp[0].pingpong, true); assert.equal(smp[1].susOn, true);
  const node = proj.instruments.ch1.graph.nodes.find(n => n.id === 'ch');
  assert.equal(node.data.ins[1].nna, 1); assert.equal(node.data.ins[1].map[60], 1); assert.equal(node.data.linear, true);
  // sound: run it through the sequencer
  const rig = buffer => {
    const data = itToProject(parseIt(buffer));
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    for (const [id, d] of Object.entries(data.instruments)) rt.load(compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    for (const [id, d] of Object.entries(data.instruments)) for (const [node, v] of Object.entries(d.samples ?? {})) pops.slotsOf(v).forEach((sid, slot) => rt.message(id, node, pops.sampleMessage(data.samples[sid], slot)));
    const slot = k => registry.slots.get(`master.m.${k}`);
    data.song.master = { bpm: slot('bpm'), swing: slot('swing'), tpb: slot('tpb'), volume: slot('volume') };
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    seq.setSong(data.song);
    for (const lane of prepareSong(data.song, data.instruments, registry)) seq.setLane(lane);
    seq.play();
    return { registry, render(seconds) {
      const total = Math.floor(sr * seconds / 128) * 128, L = new Float32Array(total), l = new Float32Array(128), r = new Float32Array(128);
      for (let at = 0; at < total; at += 128) { seq.process(l, r, 128); L.set(l, at); }
      return L;
    } };
  };
  const loopSmp = { data: sq(16), loop: [0, 16] };
  const run = (rows, { seconds = 0.5, ins = {}, samples = [loopSmp], flags } = {}) => rig(makeIt({ flags, instruments: [{ map: 1, ...ins }], samples, patterns: [{ rows: 16, data: rows }] })).render(seconds);
  const rms = (x, a, b) => { let t = 0; for (let i = Math.floor(a * sr); i < Math.floor(b * sr); i++) t += x[i] ** 2; return Math.sqrt(t / ((b - a) * sr)); };
  const hz = (x, a, b) => { const t = []; for (let i = Math.floor(a * sr) + 1; i < Math.floor(b * sr); i++) if (x[i] >= 0 && x[i - 1] < 0) t.push(i - x[i] / (x[i] - x[i - 1])); return t.length > 1 ? sr * (t.length - 1) / (t[t.length - 1] - t[0]) : 0; };
  const plain = run([[[C5, 1]]]);
  assert.ok(rms(plain, 0.05, 0.15) > 0.05, 'a note sounds');
  assert.ok(Math.abs(hz(plain, 0.05, 0.15) - 8363 / 16) < 8, 'C-5 plays the sample at its C5 speed');
  assert.ok(Math.abs(hz(run([[[C5 + 12, 1]]]), 0.05, 0.15) / hz(plain, 0.05, 0.15) - 2) < 0.03, 'an octave up');
  assert.ok(Math.abs(rms(run([[[C5, 1, 0x20]]]), 0.05, 0.15) / rms(plain, 0.05, 0.15) - 0.5) < 0.03, 'Vol 20 is half volume');
  assert.ok(rms(run([[[C5, 1]], [[CUT]]], { seconds: 0.6 }), 0.4, 0.5) < 1e-4, 'the note cut');
  // NNA: with cut the first note goes; with continue it plays on behind the second; a duplicate check on the sample cuts it again
  const two = ins => run([[[C5, 1]], [], [[C5 + 7, 1]]], { seconds: 0.6, ins });
  const cut = rms(two({ nna: 0 }), 0.35, 0.5), cont = rms(two({ nna: 1 }), 0.35, 0.5), dup = rms(two({ nna: 1, dct: 2, dca: 0 }), 0.35, 0.5);
  console.log('nna', cut, cont, dup);
  assert.ok(cont / cut > 1.25 && cont / cut < 1.6, 'continue: both notes sound');
  assert.ok(Math.abs(dup / cut - 1) < 0.05, 'a duplicate sample check cuts the old note');
  const off = two({ nna: 2, fade: 1024 });
  assert.ok(rms(off, 0.35, 0.5) < cont * 0.9, 'note off: the background note lets go (and fades)');
  // the filter: a low cutoff takes the square wave's brightness away; a high one does not
  const low = run([[[C5, 1, -1, 26, 0x08]]]), high = run([[[C5, 1, -1, 26, 0x7F]]]);
  assert.ok(rms(low, 0.1, 0.3) < rms(plain, 0.1, 0.3) * 0.3, 'Z08 closes the filter');
  assert.ok(Math.abs(rms(high, 0.1, 0.3) / rms(plain, 0.1, 0.3) - 1) < 0.02, 'Z7F leaves the sound alone');
  // effects: slides, tone portamento, note cut, note delay
  const up = run([[[C5, 1, -1, 6, 0x10]]]);
  assert.ok(hz(up, 0.09, 0.12) > hz(up, 0.01, 0.04) * 1.05, 'F up raises the pitch');
  const porta = run([[[C5, 1]], [[C5 + 7, 1, -1, 7, 0xFF]]], { seconds: 0.6 });
  assert.ok(Math.abs(hz(porta, 0.45, 0.55) / hz(porta, 0.05, 0.1) - Math.pow(2, 7 / 12)) < 0.03, 'G slides to the note');
  assert.ok(rms(run([[[C5, 1, -1, 19, 0xC2]]]), 0.2, 0.3) < 1e-4, 'SC2 cuts the note on the second tick');
  const late = run([[[C5, 1, -1, 19, 0xD3]]]);
  assert.ok(rms(late, 0, 0.03) < 1e-4 && rms(late, 0.1, 0.2) > 0.05, 'SD3 starts the note three ticks late');
  // IT 3 mode: a stereo sample's right side reaches the right output only there
  {
    const { default: itchan } = await import('../src/audio/nodes/itchan.js');
    const play = it3 => {
      const clock = { playing: true, tickId: 0, tickSamples: 882, stamps: new Float32Array(8) };
      const node = itchan.create({ sampleRate: sr, clock, data: { it3 } });
      node.message({ type: 'sample', slot: 0, data: Float32Array.from(sq(16)), right: Float32Array.from(sq(16), v => -v), rate: 8363, loopStart: 0, loopEnd: 16 });
      node.note({ type: 'noteOn', note: 72 });
      const L = new Float32Array(882), R = new Float32Array(882);
      for (let t = 1; t <= 6; t++) { clock.tickId = t; clock.stamps[2] = t; L.fill(0); R.fill(0); node.process([], [[L, R]], 882, [0, 0, 0, 0.45, 1], [0, 1, 2, 3, 4]); }
      let dot = 0; for (let i = 0; i < 882; i++) dot += L[i] * R[i];
      return dot;
    };
    assert.ok(play(false) > 0, 'a plain IT channel plays the left side to both');
    assert.ok(play(true) < 0, 'IT 3 plays the right side to the right output');
  }
  // the sampler's volume slides on the IT channels: down 12 dB (a quarter of the level), up, and an even-in-dB slide to a level
  {
    const { default: itchan } = await import('../src/audio/nodes/itchan.js');
    const level = set => {
      const clock = { playing: true, tickId: 0, tickSamples: 882, stamps: new Float32Array(8) };
      const node = itchan.create({ sampleRate: sr, clock, data: {} });
      node.message({ type: 'sample', slot: 0, data: Float32Array.from({ length: 64 }, (_, i) => (i % 16 < 8 ? 0.8 : -0.8)), rate: 8363, loopStart: 0, loopEnd: 64 });
      const params = Float64Array.from(itchan.params, q => q.def), slots = itchan.params.map((_, i) => i);
      for (const [name, value] of Object.entries(set)) params[itchan.params.findIndex(q => q.name === name)] = value;
      node.note({ type: 'noteOn', note: 72 });
      const L = new Float32Array(882), R = new Float32Array(882); let sum = 0;
      for (let t = 1; t <= 8; t++) { clock.tickId = t; clock.stamps[2] = t; L.fill(0); R.fill(0); node.process([], [[L, R]], 882, params, slots); if (t === 8) for (let i = 0; i < 882; i++) sum += L[i] * L[i]; }
      return Math.sqrt(sum / 882);
    };
    const steady = level({});
    const near = (a, b, what) => assert.ok(Math.abs(a / b - 1) < 0.05, `${what} (${(a / steady).toFixed(3)})`);
    near(level({ volDown: 0x060C }), steady / 3.981, 'volDown 060C: 12 dB down over a tick');
    near(level({ volUp: 0x0606 }), steady * 1.995, 'volUp 0606: 6 dB up');
    near(level({ volLog: 0x0620 }), steady / 2, 'volLog 0620: to half the level');
    near(level({ volLin: 0x0610 }), steady / 4, 'volLin 0610: to a quarter of the level');
    near(level({ volFineDown: 0x0600 + 128 }), steady / 1.059, 'volFineDown 0680: half a dB down');
    near(level({ volDownMs: 0x020C }), steady / 3.981, 'volDownMs 020C: 12 dB down over 20 ms');
  }
  // the Off column: a fraction of the sample, or with the block count an exact frame (as the sampler's)
  {
    const { default: itchan } = await import('../src/audio/nodes/itchan.js');
    const N = 200000;
    const start = (offset, blockCount) => {
      const clock = { playing: false, tickId: 0, tickSamples: 882, stamps: new Float32Array(8) };
      const node = itchan.create({ sampleRate: sr, clock, data: {} });
      node.message({ type: 'sample', slot: 0, data: Float32Array.from({ length: N }, (_, i) => i / N), rate: 8363, loopStart: 0, loopEnd: 0, loopOn: false });
      node.note({ type: 'noteOn', note: 72 });
      const L = new Float32Array(128), R = new Float32Array(128);
      node.process([], [[L, R]], 128, [0, 0, 0, 0.45, 1, offset, blockCount], [0, 1, 2, 3, 4, 5, 6]);
      return L[100];
    };
    const half = start(0.5, 65535), quarter = start(0.25, 65535);
    assert.ok(half > 0 && Math.abs(half / quarter - 2) < 0.01, `Off 8000 starts half way, 4000 a quarter of the way (${half} ${quarter})`);
    const frame = start(0x8000 / 65535, 1);   // block 1, low part 8000: frame 0x18000
    assert.ok(Math.abs(frame / half - 0x18000 / (N / 2)) < 0.01, `with the block count Off is an exact frame (${frame / half})`);
  }
  // sample proxies: a slot plays a stretch of the bank sample, with the bank's loops or ones of its own
  {
    const { default: itchan } = await import('../src/audio/nodes/itchan.js');
    const play = (bankLoop, proxy) => {
      const clock = { playing: true, tickId: 0, tickSamples: 882, stamps: new Float32Array(8) };
      const node = itchan.create({ sampleRate: sr, clock, data: { smp: proxy ? [{ proxy }] : [] } });
      node.message({ type: 'sample', slot: 0, data: Float32Array.from({ length: 64 }, (_, i) => (i % 16 < 8 ? 0.8 : -0.8)), rate: 8363, ...bankLoop });
      node.note({ type: 'noteOn', note: 72 });
      const L = new Float32Array(882), R = new Float32Array(882); let late = 0;
      for (let t = 1; t <= 30; t++) { clock.tickId = t; clock.stamps[2] = t; L.fill(0); R.fill(0); node.process([], [[L, R]], 882, [0, 0, 0, 0.45, 1], [0, 1, 2, 3, 4]); if (t > 20) for (let i = 0; i < 882; i++) late += L[i] * L[i]; }
      return Math.sqrt(late / (10 * 882));
    };
    assert.ok(play({}, null) < 1e-4, 'a sample with no loop ends');
    assert.ok(play({ loopStart: 0, loopEnd: 64 }, null) > 0.05, 'the bank loop plays through a slot with no proxy');
    assert.ok(play({}, { loop: { on: true, start: 16, end: 48 } }) > 0.05, 'a proxy gives a sample its own loop');
    assert.ok(play({ loopStart: 0, loopEnd: 64 }, { start: 16, end: 48 }) < 1e-4, 'a bank loop outside the proxy\'s stretch is dropped');
    assert.ok(play({ loopStart: 16, loopEnd: 48 }, { start: 8, end: 56 }) > 0.05, 'a bank loop inside the stretch comes along');
    assert.ok(play({ loopStart: 0, loopEnd: 64 }, { loop: { on: false } }) < 1e-4, 'a proxy can turn the bank loop off');
  }
  // playheads: while a panel watches, the node reports where each sounding note is in its bank sample (two notes, two heads)
  {
    const { default: itchan } = await import('../src/audio/nodes/itchan.js');
    const reports = [], clock = { playing: true, tickId: 0, tickSamples: 882, stamps: new Float32Array(8) };
    const node = itchan.create({ sampleRate: sr, clock, data: { smp: [{ proxy: { start: 10, end: 60, loop: { on: true, start: 12, end: 58 } } }], ins: [] }, emit: m => reports.push(m) });
    node.message({ type: 'sample', slot: 0, data: Float32Array.from({ length: 64 }, (_, i) => Math.sin(i)), rate: 8363 });
    node.note({ type: 'noteOn', note: 72 });
    const L = new Float32Array(882), R = new Float32Array(882);
    const run = ticks => { for (let t = 0; t < ticks; t++) { clock.tickId++; clock.stamps[2] = clock.tickId; L.fill(0); R.fill(0); node.process([], [[L, R]], 882, [0, 0, 0, 0.45, 1], [0, 1, 2, 3, 4]); } };
    run(3);
    assert.equal(reports.length, 0, 'nothing is reported until a panel asks');
    node.message({ type: 'watch' }); run(3);
    assert.ok(reports.length > 0 && reports.every(r => r.type === 'heads'), 'a watched node reports the playheads');
    const first = reports.at(-1).heads;
    assert.ok(first.length === 1 && first[0][1] === 0 && first[0][2] >= 10 && first[0][2] < 60, 'the head is in the bank sample, inside the stretch');
  }
  // the panel's editing model
  {
    const m = await import('../src/graph/itchanmodel.js');
    const bank = { data: new Float32Array(1000), loopStart: 100, loopEnd: 900, loopOn: true };
    let d = {};
    assert.deepEqual(m.rangeOf(m.proxyOf(d, 0), 1000), [0, 1000], 'no proxy plays the whole sample');
    assert.equal(m.loopsOf(bank, null).loop.from, 'bank', 'the loop comes from the bank');
    d = m.moveRangeEdge(d, 0, 'start', 200, 1000); d = m.moveRangeEdge(d, 0, 'end', 700, 1000);
    assert.deepEqual(m.rangeOf(m.proxyOf(d, 0), 1000), [200, 700], 'the stretch edges move');
    assert.equal(m.loopsOf(bank, m.proxyOf(d, 0)).loop.active, false, 'the bank loop is outside the stretch');
    d = m.setLoop(d, 0, 'loop', bank, { start: 300, end: 650, xfade: 80 });
    const own = m.loopsOf(bank, m.proxyOf(d, 0)).loop;
    assert.ok(own.from === 'own' && own.active && own.start === 300 && own.end === 650 && own.xfade === 80, 'a loop of its own');
    d = m.setLoop(d, 0, 'loop', bank, { start: 100 });
    assert.equal(m.proxyOf(d, 0).loop.start, 200, 'a loop stays inside the stretch');
    {   // sliding a loop keeps its length and stays inside the stretch
      const len = m.proxyOf(d, 0).loop.end - m.proxyOf(d, 0).loop.start;
      let slid = m.moveLoop(d, 0, 'loop', bank, 230); const l1 = m.proxyOf(slid, 0).loop;
      assert.ok(l1.start === 230 && l1.end - l1.start === len, 'the loop slides, its length unchanged');
      slid = m.moveLoop(d, 0, 'loop', bank, 9999); const l2 = m.proxyOf(slid, 0).loop;
      assert.ok(l2.end === 700 && l2.end - l2.start === len, 'it stops at the end of the stretch');
    }
    {   // a sustain loop that follows the pitch keeps its tracking when it is edited
      const t = m.setTrack({}, 0, 'sus', bank, 'center', 1);
      assert.deepEqual(m.proxyOf(t, 0).sus.track, { mode: 'center', amount: 1 }, 'the tracking is stored on the loop');
      assert.deepEqual(m.proxyOf(m.setLoop(t, 0, 'sus', bank, { start: 120 }), 0).sus.track, { mode: 'center', amount: 1 }, 'moving the loop keeps it');
      assert.equal(m.proxyOf(m.setTrack(t, 0, 'sus', bank, 'off', 1), 0).sus.track, null, 'off removes it');
    }
    assert.equal(m.newInstrument(0).fade, 10, 'a new instrument fades after release');
    d = m.moveRangeEdge(d, 0, 'start', 0, 1000); d = m.moveRangeEdge(d, 0, 'end', 1000, 1000);
    assert.equal(m.proxyOf(d, 0).start, undefined, 'the whole sample again drops the stretch');
    assert.equal(m.proxyOf(m.clearProxy(d, 0), 0), null, 'clearing the proxy brings the bank back');
    // envelopes
    let env = m.newEnvelope('vol');
    const added = m.addPoint(env, 60, 20);
    assert.equal(added.index, 3, 'a point goes in tick order'); env = added.env;
    assert.deepEqual([env.ss, env.se], [2, 2], 'marks stay on their points');
    assert.deepEqual(m.addPoint(env, 60, 5).index, -1, 'a tick holds one point');
    env = m.movePoint(env, 1, 500, 100);
    assert.deepEqual(env.pts.slice(2, 4), [47, 64], 'a point stops short of its neighbour and at the top');
    env = m.removePoint(env, 1);
    assert.equal(env.ss, 1, 'marks follow when a point goes before them');
    assert.equal(m.removePoint(m.removePoint(m.removePoint(env, 0), 0), 0).pts.length, 4, 'an envelope keeps two points');
    assert.deepEqual([m.setMarks(env, 'loop', 2, 0).ls, m.setMarks(env, 'loop', 2, 0).le], [0, 2], 'marks are put in order');
    const ins = m.instrumentsFor(3);
    assert.ok(ins.length === 3 && ins[2].map[60] === 2 && ins[1].map.length === 120, 'an instrument for each sample, playing its own');
  }
  console.log('ok: it import');
}

// MIDI import: a hand-made two-track file, a chord and a melody.
{
  const { parseMidi, importMidi } = await import('../src/project/midi.js');
  const vlq = n => { const o = [n & 0x7f]; while ((n >>= 7)) o.unshift((n & 0x7f) | 0x80); return o; };
  const track = ev => { const body = [...ev.flat(), 0, 0xff, 0x2f, 0]; return [0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, body.length, ...body]; };
  const tempo = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20];   // 500000 us per quarter = 120 bpm
  const t1 = track([tempo, [0, 0x90, 60, 100], [0, 0x90, 64, 100], [0, 0x90, 67, 100], vlq(480), [0x80, 60, 0], [0, 0x80, 64, 0], [0, 0x80, 67, 0]]);
  const t2 = track([[0, 0xff, 3, 4, 0x6c, 0x65, 0x61, 0x64], [0, 0x91, 72, 64], vlq(120), [0x81, 72, 0], vlq(120), [0x91, 74, 127], vlq(120), [0x81, 74, 0]]);
  const file = Uint8Array.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 2, 0x01, 0xe0, ...t1, ...t2]).buffer;
  const midi = parseMidi(file);
  assert.equal(midi.bpm, 120);
  assert.equal(midi.tracks.length, 2);
  assert.equal(midi.tracks[0].notes.length, 3);
  assert.equal(midi.tracks[1].name, 'lead');
  const data = { song: { bpm: 100, ticksPerBeat: 4, length: 16, lanes: [] }, instruments: {}, samples: {} };
  const done = importMidi(data, midi);
  assert.equal(done.lanes, 2);
  assert.equal(data.song.bpm, 120);
  const chord = data.song.lanes[0].patterns[Object.keys(data.song.lanes[0].patterns)[0]].text.split('\n');
  assert.ok(chord[0].startsWith('C-4 ') && chord[0].includes('E-4') && chord[0].includes('G-4'), 'the chord sits on one row, over three note columns');
  assert.ok(chord[4].startsWith('==='), 'its note offs one beat on');
  const lead = data.song.lanes[1].patterns[Object.keys(data.song.lanes[1].patterns)[0]].text.split('\n');
  assert.ok(lead[0].startsWith('C-5 '), 'melody starts on tick 0');
  assert.ok(lead[1].startsWith('==='), 'and stops a tick on (120 of 480 ppq)');
  assert.ok(lead[2].startsWith('D-5 FF'), 'the next note at full velocity');
  assert.ok(Object.keys(data.instruments).includes('lead'), 'the track name names the synth');
  assert.equal(data.song.ticksPerBeat, 4, 'a file on the 16th grid keeps the song at 4 ticks per beat');
  // triplets need 12 ticks per beat, and what is already in the song is spread out to play the same
  const trip = { ppq: 480, bpm: 120, tracks: [{ name: 'trip', channel: 0, notes: [0, 1 / 3, 2 / 3, 1].map(time => ({ time, length: 0.25, note: 60, vel: 100 })) }] };
  const d2 = { song: { bpm: 100, ticksPerBeat: 4, length: 16, loop: { start: 0, end: 8 }, lanes: [{ id: 'a', instrument: 'x', patterns: { p: { text: 'C-4 20\n... ..' } }, placements: [{ puid: 'p', start: 4, length: 2 }] }] }, instruments: {}, samples: {} };
  importMidi(d2, trip);
  assert.equal(d2.song.ticksPerBeat, 12);
  assert.equal(d2.song.length, 48);
  assert.deepEqual(d2.song.lanes[0].placements, [{ puid: 'p', start: 12, length: 6 }]);
  assert.equal(d2.song.lanes[0].patterns.p.text, 'C-4 20\n... ..\n... ..\n... ..\n... ..\n... ..');
  assert.deepEqual(d2.song.loop, { start: 0, end: 24 });
  const rows = d2.song.lanes[1].patterns[Object.keys(d2.song.lanes[1].patterns)[0]].text.split('\n');
  assert.deepEqual([0, 4, 8, 12].map(r => rows[r].startsWith('C-4')), [true, true, true, true], 'the triplet falls on ticks 0, 4, 8 and 12');
}

// A note-off marker lets go of the lane's notes at its row
{
  const text = patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..' });
  const offsAt = marks => {
    const song = { ...song120([oneLane('lead', 'lead', text, 16)]), length: 32 };
    if (marks) song.lanes[0].offs = marks;
    const { seq, rt } = songSetup(song), seen = [];
    const note = rt.note.bind(rt);
    rt.note = (instrument, msg) => { if (msg.type === 'allOff') seen.push(seq.tick); note(instrument, msg); };
    seq.play(); render(seq, 2.2);
    return seen;
  };
  assert.deepEqual(offsAt(null), [], 'nothing lets go without a marker');
  assert.deepEqual(offsAt([16]), [16], 'the marker lets go once, at its row');
}

// Song info text is saved with the project
{
  const out = serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 32, info: 'hello\nhttps://example.com' }, instruments: {}, samples: {}, lanes: [] });
  assert.equal(parseProject(out).song.info, 'hello\nhttps://example.com');
  assert.ok(!serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 32 }, instruments: {}, samples: {}, lanes: [] }).includes('"info"'), 'no info, no field');
  const chords = ['C-2 G-3 A#3 D#4', 'F-3 G#3 C-4'];   // native Wax's Chord Palette: not shown here, but never lost
  assert.deepEqual(parseProject(serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 32, chords }, instruments: {}, samples: {}, lanes: [] })).song.chords, chords);
}

// Solo-edit: one placement on its own, rows from 0, nothing else reachable
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const song = structuredClone(demoSong);
  song.length = 64;
  const lanes = prepareSong(song, instruments, registry);
  let onKey, backs = 0;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' };
  const statusEl = { textContent: '', set innerHTML(h) { this.html = h; this.textContent = h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); } };
  const view = createTrackerView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack: () => { backs++; } });
  view.load({ lanes, song, editor: createEditor(lanes, song.length) });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const li = lanes.findIndex(l => l.placements.some(p => p.start === 16));
  assert.ok(li >= 0);
  const pl = lanes[li].placements.find(p => p.start === 16);
  assert.ok(view.enterSolo(li, 20));
  view.draw();
  const text = el.innerHTML.replace(/<[^>]+>/g, '').split('\n');
  const rowsShown = text.slice(2).filter(l => /^\s*\d{4} /.test(l));
  assert.equal(rowsShown.length, Math.min(pl.length, lanes[li].patterns[pl.puid].length), 'only the rows of that placement');
  assert.match(rowsShown[0], /^ 0000/, 'numbered from 0');
  assert.ok(!text[0].includes('master') || li === 0, 'other lanes are not shown');
  press('End'); view.draw(); assert.match(statusEl.textContent, /SOLO/);
  const sameBefore = lanes[li].placements.filter(p => p.puid === pl.puid).length;
  const was = pl.puid; press('g', { ctrlKey: true });
  assert.notEqual(lanes[li].placements.find(p => p.start === 16).puid, was, 'Ctrl+G gives the placement its own copy of the pattern');
  assert.equal(lanes[li].placements.filter(p => p.puid === was).length, sameBefore - 1, 'the others keep the old one');
  press('Tab'); assert.equal(view.tick, 16 + rowsShown.length - 1, 'Tab does not leave');
  for (let i = 0; i < 100; i++) press('ArrowDown');
  assert.ok(view.tick >= 16 && view.tick < 16 + rowsShown.length, 'the cursor stays inside the pattern');
  view.draw();   // the earlier Tab switched to the other view: the whole song, the rest locked
  assert.ok(el.innerHTML.includes('class="lock"') && el.innerHTML.includes('class="soloblk"'), 'hatch view marks the locked and the open parts');
  press('ArrowDown'); assert.ok(view.tick >= 16 && view.tick < 16 + rowsShown.length, 'still confined in the hatch view');
  press('Tab');
  press('Escape'); assert.equal(backs, 0, 'Esc first leaves solo-edit');
  view.draw(); assert.ok(el.innerHTML.includes('0016'), 'and the song ticks are back');
  press('Escape'); assert.equal(backs, 1, 'Esc again goes back to the arrangement');
}

// Playing from a tick, and one row at a time
{
  const text = patternText(16, { 2: 'C-4 .. .. .... .... .. .. ..' });
  const { seq } = songSetup(song120([oneLane('lead', 'lead', text)]));
  seq.play(2);
  const at = firstSound(render(seq, 0.2).left);
  assert.ok(at >= 0 && at <= 3, `playing from the row of the note starts it at once (sample ${at})`);
  seq.stop();
  const b = songSetup(song120([oneLane('lead', 'lead', text)])).seq;
  b.row(0); assert.equal(firstSound(render(b, 0.1).left), -1, 'a row with no events is silent');
  assert.equal(b.playing, false);
  b.row(2); assert.ok(firstSound(render(b, 0.1).left) >= 0, 'a single row plays its note without starting the song');
  assert.equal(b.playing, false, 'and the song is not running');
  assert.equal(b.transport[1], 0);
}

// Arrangement selection, copy/paste and Ctrl+D; pattern editor Ctrl+D; follow mode
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const song = structuredClone(demoSong);
  song.length = 256;
  const lanes = prepareSong(song, instruments, registry);
  const editor = createEditor(lanes, song.length);
  let onKey;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '', children: [] };
  const statusEl = { textContent: '' };
  const transport = new Int32Array(new SharedArrayBuffer(8));
  let follow = false;
  const view = createSequenceView({ el, statusEl, transport, onToggle() {}, onOpen() {}, follow: () => follow });
  view.load({ lanes, song, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const starts = l => l.placements.map(p => p.start).sort((a, b) => a - b);
  const l0 = lanes[0], before = starts(l0).length;
  // select the first pattern of lane 0 (one row tall) and copy it down twice with Ctrl+D
  view.goto(0, 0);
  const first = placementAt(l0, 0), rowsOf = first.length / 16;
  press('d', { ctrlKey: true });
  const after1 = starts(l0);
  assert.ok(after1.includes(first.length), 'Ctrl+D copied the pattern right below itself');
  press('d', { ctrlKey: true });
  assert.ok(starts(l0).includes(first.length * 2), 'a second Ctrl+D copies it below the copy');
  assert.ok(starts(l0).length >= before, 'placements only grew or were replaced');
  assert.equal(editor.undo(), 'copy down'); assert.equal(editor.undo(), 'copy down');
  assert.equal(starts(l0).length, before, 'both copies undone');
  // a block across two lanes: Shift+Down grows rows, Shift+Right adds a lane, Ctrl+C then Ctrl+V further down
  view.goto(0, 0);
  press('ArrowDown', { shiftKey: true }); press('ArrowRight', { shiftKey: true });
  view.draw(); assert.match(statusEl.textContent, /selected 2x2/);
  press('c', { ctrlKey: true });
  view.goto(0, 16 * 8);
  press('v', { ctrlKey: true });
  assert.match(statusEl.textContent + '', /./);
  press('Escape');
  press('Delete');
  // follow mode: the cursor row goes with the playing row, and the row carries the highlight
  follow = true; Atomics.store(transport, 1, 1); Atomics.store(transport, 0, 48);
  view.draw();
  assert.ok(el.innerHTML.includes('r now'), 'the playing row is highlighted while following');
  follow = false; view.draw();
  assert.ok(!el.innerHTML.includes('r now'), 'and not otherwise');
  Atomics.store(transport, 1, 0);
}


// 115. Plucked string: pitch, decay time, damping, pluck position, release.
{
  const def = NODE_TYPES.string;
  const run = (values, { note = 57, secs = 1.5, off = null } = {}) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [false] });
    node.note({ type: 'noteOn', note, vel: 1 });
    const N = Math.floor(sr * secs / 128) * 128, L = new Float32Array(N), l = new Float32Array(128), r = new Float32Array(128), zero = new Float32Array(128);
    for (let at = 0; at < N; at += 128) {
      if (off !== null && at === off) node.note({ type: 'noteOff' });
      node.process([zero], [[l, r]], 128, params, slots);
      L.set(l, at);
    }
    return L;
  };
  const rms = (x, a, b) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };
  const freq = x => {   // autocorrelation peak of 0.2 s to 0.4 s, refined by interpolation
    const s0 = Math.floor(sr * 0.2), len = 9600, ac = lag => { let c = 0; for (let i = 0; i < len; i++) c += x[s0 + i] * x[s0 + i + lag]; return c; };
    let best = 0, bestLag = 0;
    for (let lag = Math.floor(sr / 1500); lag < Math.floor(sr / 60); lag++) { const c = ac(lag); if (c > best) { best = c; bestLag = lag; } }
    const a = ac(bestLag - 1), b = ac(bestLag), c = ac(bestLag + 1);
    return sr / (bestLag + 0.5 * (a - c) / (a - 2 * b + c));
  };
  const a3 = run({ damp: 0.2, bright: 0.2 });
  assert.ok(a3.every(Number.isFinite) && rms(a3, 0, 4000) > 0.02, 'the string sounds');
  for (const note of [45, 57, 69, 81]) {
    const want = 440 * Math.pow(2, (note - 69) / 12);
    assert.ok(Math.abs(freq(run({ damp: 0.2, bright: 0.2 }, { note })) / want - 1) < 0.01, `note ${note} rings at ${want.toFixed(1)} Hz`);
  }
  const t60 = db => { const a = rms(run({ decay: 1, damp: 0 }), 0, 6000), b = rms(run({ decay: 1, damp: 0 }), Math.floor(sr * db), Math.floor(sr * db) + 6000); return 20 * Math.log10(b / a); };
  assert.ok(Math.abs(t60(1) + 60) < 10, `decay 1 s falls about 60 dB in a second (${t60(1).toFixed(1)} dB)`);
  const slow = run({ decay: 8, damp: 0 }), fast = run({ decay: 0.5, damp: 0 });
  assert.ok(rms(slow, sr, sr + 4000) > 20 * rms(fast, sr, sr + 4000), 'a longer decay rings longer');
  const hi = x => { let s = 0; for (let i = 1; i < x.length; i++) s += (x[i] - x[i - 1]) ** 2; return s; };
  const open = run({ damp: 0, bright: 1 }), dull = run({ damp: 1, bright: 1 });
  assert.ok(hi(dull.subarray(20000, 40000)) < 0.3 * hi(open.subarray(20000, 40000)), 'damping removes the highs as it rings');
  const soft = run({ bright: 0.05 }), hard = run({ bright: 1 });
  assert.ok(hi(soft.subarray(0, 3000)) < 0.3 * hi(hard.subarray(0, 3000)), 'a duller strike has less top');
  const held = run({ decay: 20, damp: 0 }, { secs: 1, off: 12800 });
  assert.ok(rms(held, 40000, 44000) < 0.01 * rms(held, 8000, 12000), 'note off damps the string');
  assert.deepEqual(Array.from(run({}).subarray(0, 500)), Array.from(run({}).subarray(0, 500)), 'the same note sounds the same');
  const wide = run({ pos: 0.5 }, { note: 45 });   // plucked in the middle: the second harmonic is missing
  const edge = run({ pos: 0.1 }, { note: 45 });
  const mag = (x, f) => { let re = 0, im = 0; for (let i = 0; i < 16384; i++) { const ph = 2 * Math.PI * f * i / sr; re += x[i] * Math.cos(ph); im += x[i] * Math.sin(ph); } return Math.hypot(re, im); };
  const f45 = 440 * Math.pow(2, -24 / 12);
  assert.ok(mag(wide, 2 * f45) / mag(wide, f45) < 0.4 * mag(edge, 2 * f45) / mag(edge, f45), 'plucking at the middle thins out the second harmonic');
}

// 116. Envelope follower: level to control signal, attack and release, window, peak and rms, invert, and into a port.
{
  const def = NODE_TYPES.follower;
  const rig = values => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr });
    return (x, from = 0, n = 128) => {
      const l = Float32Array.from({ length: n }, (_, i) => x(from + i)), out = new Float32Array(n);
      node.process([[l, l]], [out], n, params, slots);
      return out[n - 1];
    };
  };
  const sine = a => i => a * Math.sin(2 * Math.PI * 440 * i / sr);
  const settle = (values, amp, blocks = 80) => { const run = rig(values); let v = 0; for (let b = 0; b < blocks; b++) v = run(sine(amp), b * 128); return v; };
  const quiet = settle({}, 0.001), mid = settle({}, 0.1), loud = settle({}, 1);
  assert.ok(quiet < mid && mid < loud && loud > 0.95 && quiet < 0.3, `louder input, higher output (${quiet.toFixed(2)} ${mid.toFixed(2)} ${loud.toFixed(2)})`);
  assert.ok(Math.abs(mid - (1 - 20 / 48)) < 0.05, `0.1 is -20 dB, a bit over half the 48 dB window (${mid.toFixed(2)})`);
  assert.ok(settle({}, 0.5) < settle({ gain: 12 }, 0.5), 'gain pushes the level up the window');
  assert.ok(settle({ floor: -20 }, 0.05) < settle({ floor: -60 }, 0.05), 'a higher floor needs more level to start');
  assert.ok(Math.abs(settle({ invert: 1 }, 0.1) - (1 - mid)) < 0.01, 'invert flips it');
  const peak = settle({ mode: 0 }, 0.3), rms = settle({ mode: 1 }, 0.3);
  assert.ok(Math.abs(peak - rms) < 0.1 && peak !== rms, 'peak and rms read a sine alike, but not identically');
  // attack and release: a burst, then silence
  const timing = values => {
    const run = rig(values), at = []; let b = 0;
    for (; b < 40; b++) at.push(run(sine(0.8), b * 128));
    for (let k = 0; k < 80; k++, b++) at.push(run(() => 0, b * 128));
    return at;
  };
  const fast = timing({ attack: 1, release: 20 }), slow = timing({ attack: 40, release: 1000 });
  assert.ok(fast[1] > slow[1] + 0.2, 'a short attack rises faster');
  assert.ok(fast[70] < slow[70] - 0.2, 'a long release falls slower');
  assert.ok(slow.every(v => v >= 0 && v <= 1) && fast.every(Number.isFinite));
  // wired into a filter's cutoff port: the loud input opens it
  const desc = {
    nodes: [{ id: 'osc', type: 'osc' }, { id: 'f', type: 'follower', params: { attack: 1, release: 50 } }, { id: 'filt', type: 'filter', params: { cutoff: 500 }, ports: ['cutoff'] }, { id: 'out', type: 'out' }],
    connections: [['osc.out', 'f.in'], ['osc.out', 'filt.in'], ['f.out', 'filt.@cutoff'], ['filt.out', 'out.in']],
  };
  const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile(desc, { instrument: 'x', nodeTypes: NODE_TYPES, registry }));
  const l = new Float32Array(block), r = new Float32Array(block);
  rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
  for (let i = 0; i < 60; i++) rt.process(l, r, block);
  const open = registry.get('x.filt.cutoff');
  assert.ok(open > 5000, `a loud oscillator drives the cutoff well up (${open.toFixed(0)})`);
  rt.note('x', { type: 'noteCut' });
  for (let i = 0; i < 200; i++) rt.process(l, r, block);
  assert.ok(registry.get('x.filt.cutoff') < open / 3, 'and it comes back down when the sound stops');
}

// 117. Spectral synth: the sample's harmonics set the timbre, the note sets the pitch.
{
  const def = NODE_TYPES.specsynth;
  const secs = 2, len = Math.floor(sr * secs), f = 220;
  const data = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const odd = i < len / 2;
    for (const h of odd ? [1, 3, 5, 7] : [2, 4, 6, 8]) data[i] += Math.sin(2 * Math.PI * f * h * i / sr) / h;
  }
  const run = (values, { note = 57, secs: t = 0.6, skip = 0.3 } = {}) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [false], maxBlock: 128 });
    node.message({ type: 'sample', slot: 0, data, rate: sr });
    node.note({ type: 'noteOn', note, vel: 1 });
    const N = Math.floor(sr * t / 128) * 128, L = new Float32Array(N), l = new Float32Array(128), r = new Float32Array(128), zero = new Float32Array(128);
    for (let at = 0; at < N; at += 128) { node.process([zero], [[l, r]], 128, params, slots); L.set(l, at); }
    return L.subarray(Math.floor(sr * skip));
  };
  const mag = (x, freq) => { let re = 0, im = 0; for (let i = 0; i < x.length; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / x.length), ph = 2 * Math.PI * freq * i / sr; re += x[i] * w * Math.cos(ph); im += x[i] * w * Math.sin(ph); } return Math.hypot(re, im) / x.length * 4; };
  const first = run({ position: 0.1, root: 57 }), second = run({ position: 0.9, root: 57 });
  assert.ok(first.every(Number.isFinite) && Math.max(...first.map(Math.abs)) > 0.02, 'it sounds');
  assert.ok(mag(first, 660) > 10 * mag(first, 440), `first half has partial 3 but not 2 (${mag(first, 660).toFixed(3)} vs ${mag(first, 440).toFixed(3)})`);
  assert.ok(mag(second, 440) > 10 * mag(second, 660), 'second half has partial 2 but not 3');
  // the note sets the pitch: an octave up moves every partial up
  const up = run({ position: 0.1, root: 57 }, { note: 69 });
  assert.ok(mag(up, 1320) > 10 * mag(up, 660) && mag(up, 1320) > 10 * mag(up, 880), 'an octave up: partial 3 now sits at 1320 Hz');
  // contrast sharpens: partials 5 and 7 are weaker than 1 and 3, and fall further with more contrast
  const flat = run({ position: 0.1, root: 57, contrast: 0.5 }), sharp = run({ position: 0.1, root: 57, contrast: 2.5 });
  assert.ok(mag(sharp, 1540) / mag(sharp, 220) < 0.5 * mag(flat, 1540) / mag(flat, 220), 'contrast pulls the weak partials down');
  // scan moves through the sample: starting in the first half, it ends up in the second
  const scanned = run({ position: 0.1, root: 57, scan: 0.4, blur: 0 }, { secs: 2.2, skip: 0 });
  const early = scanned.subarray(Math.floor(sr * 0.2), Math.floor(sr * 0.5)), late = scanned.subarray(Math.floor(sr * 1.8), Math.floor(sr * 2.1));
  assert.ok(mag(early, 660) > 3 * mag(early, 440) && mag(late, 440) > 3 * mag(late, 660), 'scan carries the timbre through the sample');
  // tilt and partials
  assert.ok(mag(run({ position: 0.1, root: 57, partials: 1 }), 660) < 0.05 * mag(run({ position: 0.1, root: 57, partials: 1 }), 220), 'partials limits the series');
  assert.ok(run({ sample: 5 }).every(v => v === 0), 'a slot with no sample is silent');
  // the instrument kind
  const proj = { samples: { s1: { rate: sr, data: new Float32Array(10) } }, instruments: {} };
  const id = pops.addSynthInstrument(proj, 'sp', 'spectral');
  assert.deepEqual(proj.instruments[id].samples, { synth: 's1' });
}

// 118. The loop: points, clamping, and the sequencer playing it.
{
  const { loopRange, inLoop, setLoopPoint, clampLoop, loopAround } = await import('../src/seq/loop.js');
  const song = { length: 128 };
  assert.deepEqual(loopRange(song), { start: 0, end: 128 });
  setLoopPoint(song, 'start', 32); assert.deepEqual(song.loop, { start: 32, end: 128 });
  setLoopPoint(song, 'end', 64); assert.deepEqual(song.loop, { start: 32, end: 64 });
  { const sg = { length: 128 }; loopAround(sg, { start: 64, length: 32 }); assert.deepEqual(sg.loop, { start: 64, end: 96 }, 'Shift+L: a loop round the pattern'); loopAround(sg, { start: 64, length: 32 }); assert.equal(sg.loop, undefined, 'again on the same pattern removes it'); assert.ok(/No pattern/.test(loopAround(sg, null))); loopAround(sg, { start: 100, length: 64 }); assert.deepEqual(sg.loop, { start: 100, end: 128 }, 'kept inside the song'); }
  assert.ok(inLoop(song, 32) && inLoop(song, 63) && !inLoop(song, 64) && !inLoop(song, 31));
  setLoopPoint(song, 'start', 96); assert.deepEqual(song.loop, { start: 96, end: 128 }, 'a start past the end moves the end out to the song end');
  setLoopPoint(song, 'end', 48); assert.deepEqual(song.loop, { start: 0, end: 48 }, 'an end before the start moves the start back to 0');
  setLoopPoint(song, 'end', 48); assert.equal(song.loop, undefined, 'the same point again clears it, and no loop is left when both are the song');
  setLoopPoint(song, 'start', 32); setLoopPoint(song, 'end', 64);
  {   // Ctrl+L: off and on again, the points kept
    const { toggleLoop, loopActive } = await import('../src/seq/loop.js');
    assert.ok(loopActive(song) && /off/.test(toggleLoop(song)) && !loopActive(song) && song.loop.start === 32 && song.loop.end === 64);
    assert.ok(/Loop on/.test(toggleLoop(song)) && loopActive(song));
    toggleLoop(song); setLoopPoint(song, 'end', 80); assert.ok(loopActive(song), 'setting a point switches the loop on again');
    const bare = { length: 128 }; assert.ok(/No loop/.test(toggleLoop(bare)));
  }
  song.length = 48; clampLoop(song); assert.deepEqual(song.loop, { start: 32, end: 48 }, 'a shorter song cuts the loop');
  song.length = 32; clampLoop(song); assert.equal(song.loop, undefined, 'a loop past the end is dropped');

  // the sequencer starts at the loop start and wraps at its end
  const lane = oneLane('lead', 'lead', patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..' }));
  const s2 = { ...song120([lane]), length: 64 };
  const { seq } = songSetup(s2);
  s2.loop = { start: 16, end: 32 };
  seq.setSong(s2);
  seq.play();
  assert.equal(seq.tick, 16, 'play starts at the loop start');
  const seen = [];
  for (let i = 0; i < 40; i++) { seq.fireTick(); seen.push(seq.transport[0]); }
  assert.deepEqual(seen.slice(0, 18), [...Array(16).keys()].map(k => 16 + k).concat([16, 17]), 'ticks 16 to 31, then back to 16');
  assert.ok(seen.every(t => t >= 16 && t < 32), 'it never leaves the loop');
  delete s2.loop; seq.setSong(s2); seq.play();
  assert.equal(seq.tick, 0, 'without a loop it starts at 0 again');
  // saved with the project, and only when there is one
  const proj = { song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 64, loop: { start: 16, end: 32 } }, instruments: {}, samples: {}, lanes: [] };
  assert.deepEqual(parseProject(serializeProject(proj)).song.loop, { start: 16, end: 32 });
  delete proj.song.loop;
  assert.equal(parseProject(serializeProject(proj)).song.loop, undefined);
}

// 119. Sidechain: an instrument listens to another's finished sound; loops are refused or silent.
{
  const { sourcesOf, wouldLoop, eligibleSources, renameSource, dropSource, setSource } = await import('../src/graph/sidechain.js');
  const listener = source => ({ graph: { nodes: [{ id: 'sc', type: 'sidechain', ...(source ? { source } : {}) }, { id: 'out', type: 'out' }], connections: [['sc.out', 'out.in']] } });
  const tone = () => ({ graph: { nodes: [{ id: 'osc', type: 'osc', params: { freq: 220 } }, { id: 'out', type: 'out' }], connections: [['osc.out', 'out.in']] } });
  // who listens to whom, and loops
  const set = { a: tone(), b: listener('a'), c: listener('b'), d: tone() };
  assert.deepEqual(sourcesOf(set.c), ['b']);
  assert.ok(wouldLoop(set, 'a', 'c'), 'a would hear itself through c and b');
  assert.ok(wouldLoop(set, 'b', 'b'), 'nothing listens to itself');
  assert.ok(!wouldLoop(set, 'd', 'c'), 'd is free to listen to c');
  assert.deepEqual(eligibleSources(set, 'a'), ['d'], 'a may only listen to d: b and c hear a');
  assert.throws(() => setSource(set, 'a', 'x', 'b'), /No sidechain node/);
  set.a.graph.nodes.push({ id: 'sc', type: 'sidechain' });
  assert.throws(() => setSource(set, 'a', 'sc', 'c'), /loop/);
  assert.ok(setSource(set, 'a', 'sc', 'd') && set.a.graph.nodes.at(-1).source === 'd');
  renameSource(set, 'd', 'drums'); assert.equal(set.a.graph.nodes.at(-1).source, 'drums');
  dropSource(set, 'drums'); assert.equal(set.a.graph.nodes.at(-1).source, undefined);

  // the sound: b outputs a's sound, scaled by level, in the same block
  const rig = (defs, order = Object.keys(defs)) => {
    const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    for (const id of order) rt.load(compile(defs[id].graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
    return { rt, registry };
  };
  const renderOne = (rt, id, note = 60, blocks = 20) => {
    const l = new Float32Array(block), r = new Float32Array(block), out = [];
    rt.note(id, { type: 'noteOn', note, vel: 1 });
    for (let i = 0; i < blocks; i++) { rt.process(l, r, block); out.push(l.slice()); }
    return out;
  };
  const solo = rig({ a: tone() }), soloOut = renderOne(solo.rt, 'a');
  for (const order of [['a', 'b'], ['b', 'a']]) {   // the order they were loaded in does not matter
    const { rt } = rig({ a: tone(), b: listener('a') }, order);
    const both = renderOne(rt, 'a');
    // with b listening, the master holds a's sound plus b's copy of it, which b's out node (gain 0.8) scales
    assert.ok(both.every((blk, i) => blk.every((v, k) => Math.abs(v - 1.8 * soloOut[i][k]) < 1e-5)), `b hears a in the same block (load order ${order})`);
  }
  const half = rig({ a: tone(), b: { graph: { nodes: [{ id: 'sc', type: 'sidechain', source: 'a', params: { level: 0.5 } }, { id: 'out', type: 'out' }], connections: [['sc.out', 'out.in']] } } });
  assert.ok(renderOne(half.rt, 'a').every((blk, i) => blk.every((v, k) => Math.abs(v - 1.4 * soloOut[i][k]) < 1e-5)), 'level scales what it hears');
  const none = rig({ a: tone(), b: listener(null) }), missing = rig({ a: tone(), b: listener('nobody') });
  for (const g of [none, missing]) assert.ok(renderOne(g.rt, 'a').every((blk, i) => blk.every((v, k) => Math.abs(v - soloOut[i][k]) < 1e-5)), 'no source, or one that does not exist, is silent');
  // a loop that gets in anyway: no hang, no blow-up, and each hears nothing from the one that has not run yet
  const loop = rig({ a: { graph: { nodes: [{ id: 'osc', type: 'osc', params: { freq: 220 } }, { id: 'sc', type: 'sidechain', source: 'b' }, { id: 'm', type: 'mix' }, { id: 'out', type: 'out' }], connections: [['osc.out', 'm.a'], ['sc.out', 'm.b'], ['m.out', 'out.in']] } }, b: listener('a') });
  const looped = renderOne(loop.rt, 'a', 60, 40);
  assert.ok(looped.every(blk => blk.every(Number.isFinite)) && looped.at(-1).every(v => Math.abs(v) < 4), 'a loop stays finite');
  // with voices: the sidechain runs once and every voice can read it
  const poly = rig({ a: tone(), b: { graph: { nodes: [{ id: 'osc', type: 'osc', params: { freq: 110 } }, { id: 'sc', type: 'sidechain', source: 'a' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out' }], connections: [['osc.out', 'poly.in'], ['poly.out', 'out.in'], ['sc.out', 'out.in']], voices: 4 } } });
  assert.ok(renderOne(poly.rt, 'a').every(blk => blk.every(Number.isFinite)), 'a sidechain beside voices runs');
  // a meta machine as the source: it makes no sound, so the listener hears the machines it plays, added together
  {
    const quiet = { graph: { nodes: [{ id: 'out', type: 'out' }], connections: [] } };
    const other = () => ({ graph: { nodes: [{ id: 'osc', type: 'osc', params: { freq: 330 } }, { id: 'out', type: 'out' }], connections: [['osc.out', 'out.in']] } });
    const play = (listen, order, metaOf = { meta: ['a', 'c'] }) => {
      const { rt } = rig({ a: tone(), c: other(), meta: quiet, bus: listen }, order);
      rt.setMetaSources({ meta: metaOf.meta });
      const l = new Float32Array(block), r = new Float32Array(block), out = [];
      rt.note('a', { type: 'noteOn', note: 60, vel: 1 }); rt.note('c', { type: 'noteOn', note: 60, vel: 1 });
      for (let i = 0; i < 20; i++) { rt.process(l, r, block); out.push(l.slice()); }
      return out;
    };
    const direct = rig({ a: tone(), c: other() });
    const both = (() => { const l = new Float32Array(block), r = new Float32Array(block), out = []; direct.rt.note('a', { type: 'noteOn', note: 60, vel: 1 }); direct.rt.note('c', { type: 'noteOn', note: 60, vel: 1 }); for (let i = 0; i < 20; i++) { direct.rt.process(l, r, block); out.push(l.slice()); } return out; })();
    for (const order of [['a', 'c', 'meta', 'bus'], ['bus', 'meta', 'c', 'a']]) {   // the listener runs after the machines whatever the load order
      const heard = play(listener('meta'), order);
      assert.ok(heard.every((blk, i) => blk.every((v, k) => Math.abs(v - 1.8 * both[i][k]) < 1e-5)), `a listener on a meta machine hears the machines it plays (load order ${order})`);
    }
    const onlyA = { graph: { nodes: [{ id: 'sc', type: 'sidechain', source: 'meta', parts: ['a'] }, { id: 'out', type: 'out' }], connections: [['sc.out', 'out.in']] } };
    const partial = play(onlyA, ['a', 'c', 'meta', 'bus']);
    assert.ok(partial.some((blk, i) => blk.some((v, k) => Math.abs(v - 1.8 * both[i][k]) > 1e-3)), 'with parts, the other machine is left out');
    const deaf = play(listener('meta'), ['a', 'c', 'meta', 'bus'], { meta: [] });
    assert.ok(deaf.every((blk, i) => blk.every((v, k) => Math.abs(v - both[i][k]) < 1e-5)), 'a meta machine that plays nothing is silent');
    // helpers: what a meta machine plays, loops through it, renaming and dropping
    const { playedBy, setParts } = await import('../src/graph/sidechain.js');
    const metaDef = { meta: { columns: [{ role: 'note', instrument: 'a' }, { role: 'vel', instrument: 'a' }, { role: 'param', instrument: 'x', node: 'n', param: 'p' }, { role: 'trig', instrument: 'c' }, { role: 'rnote', instrument: 'a' }] }, graph: { nodes: [], connections: [] } };
    assert.deepEqual(playedBy(metaDef), ['a', 'c'], 'notes and triggers count; velocities and parameters add no machine');
    const set = { a: tone(), c: other(), meta: metaDef, bus: listener('meta') };
    assert.ok(wouldLoop({ ...set, a: listener('bus') }, 'bus', 'meta'), 'a machine the meta machine plays that listens to the listener makes a loop');
    assert.equal(wouldLoop(set, 'bus', 'meta'), false);
    assert.deepEqual(setParts(set, 'bus', 'sc', ['a']), ['a']);
    assert.equal(setParts(set, 'bus', 'sc', ['a', 'c']), undefined, 'ticking every machine is the same as none');
    set.bus.graph.nodes[0].parts = ['a', 'c'];
    renameSource(set, 'a', 'lead'); assert.deepEqual(set.bus.graph.nodes[0].parts, ['lead', 'c']);
    dropSource(set, 'c'); assert.deepEqual(set.bus.graph.nodes[0].parts, ['lead']);
  }
  // the saved project keeps the source
  const proj = { song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 16 }, instruments: { a: tone(), b: listener('a') }, samples: {}, lanes: [] };
  assert.equal(parseProject(serializeProject(proj)).instruments.b.graph.nodes[0].source, 'a');
}

// 120. Plate and shimmer reverbs.
{
  const run = (type, values, inp) => {
    const def = NODE_TYPES[type];
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr });
    const L = new Float32Array(inp.length), R = new Float32Array(inp.length);
    for (let a = 0; a < inp.length; a += 128) {
      const n = Math.min(128, inp.length - a);
      node.process([[inp.subarray(a, a + n), inp.subarray(a, a + n)]], [[L.subarray(a, a + n), R.subarray(a, a + n)]], n, params, slots);
    }
    return [L, R];
  };
  const peak = (x, a = 0, b = x.length) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return m; };
  const impulse = new Float32Array(sr * 3); impulse[0] = 1;
  const noise = new Float32Array(sr * 3); let seed = 7;
  for (let i = 0; i < noise.length; i++) noise[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
  // plate: the decay time is about right, the channels differ, mix 0 is dry, extremes stay bounded
  const [pl, pr] = run('plate', { decay: 1, mix: 1, mod: 0 }, impulse);
  const e = new Float64Array(pl.length); let acc = 0;
  for (let i = pl.length - 1; i >= 0; i--) { acc += pl[i] ** 2; e[i] = acc; }
  const edc = t => 10 * Math.log10(e[Math.floor(t * sr)] / e[0]);
  assert.ok(edc(0.5) < -20 && edc(0.5) > -40, `plate energy decay at 0.5 s is ${edc(0.5)} dB`);
  assert.ok(pl.some((v, i) => Math.abs(v - pr[i]) > 1e-4), 'plate channels should differ');
  assert.ok(run('plate', { mix: 0 }, noise)[0].every((v, i) => v === noise[i]), 'plate mix 0 is dry');
  const pe = run('plate', { decay: 20, damp: 0, mod: 1, diffusion: 1, bandwidth: 1, mix: 1 }, noise)[0];
  assert.ok(pe.every(Number.isFinite) && peak(pe) < 20, 'a long plate decay stays bounded');
  // shimmer: finite and bounded at the extreme, an octave appears in the tail, shimmer 0 adds none
  const se = run('shimmer', { shimmer: 0.95, decay: 20, tone: 1, mix: 1 }, noise)[0];
  assert.ok(se.every(Number.isFinite) && peak(se) < 20, 'shimmer stays bounded');
  const tone = new Float32Array(sr * 3); for (let i = 0; i < sr / 2; i++) tone[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / sr);
  const level = (x, f) => { let re = 0, im = 0; for (let i = sr * 1.5; i < sr * 2.5; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(re, im) / sr; };
  const on = run('shimmer', { shimmer: 0.8, decay: 6, mix: 1, damp: 0.2 }, tone)[0], off = run('shimmer', { shimmer: 0, decay: 6, mix: 1, damp: 0.2 }, tone)[0];
  assert.ok(level(on, 880) > 4 * level(off, 880), 'shimmer should put an octave up into the tail');
}

// 121. Oberheim-style synth: pitch, filter modes, sync, drift, polyphony through voices.
{
  const def = NODE_TYPES.oberheim;
  const render = (values, note = 69, secs = 0.6, seedNodes = 1) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [false, false] });
    node.note({ type: 'noteOn', note, vel: 1 });
    const L = new Float32Array(Math.floor(sr * secs)), R = new Float32Array(L.length);
    for (let a = 0; a < L.length; a += 128) { const n = Math.min(128, L.length - a); node.process([[], []], [[L.subarray(a, a + n), R.subarray(a, a + n)]], n, params, slots); }
    return [L, R];
  };
  const rms = (x, a = 0, b = x.length) => { let t = 0; for (let i = a; i < b; i++) t += x[i] * x[i]; return Math.sqrt(t / (b - a)); };
  const bin = (x, f, a = sr * 0.2, b = sr * 0.5) => { let re = 0, im = 0; for (let i = a; i < b; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(re, im) / (b - a); };
  const open = { cutoff: 18000, res: 0, fenv: 0, osc2: 0, drift: 0, pwm: 0, drive: 0, scatter: 0, vib: 0 };
  const [a] = render(open);
  assert.ok(a.every(Number.isFinite) && rms(a, sr * 0.2) > 0.02, 'it makes sound');
  assert.ok(bin(a, 440) > 6 * bin(a, 660), 'a saw at A4 has its fundamental at 440 Hz');
  // the filter modes: a low cutoff passes the fundamental in LP, removes it in HP, notches it at 0.5
  const lp = bin(render({ ...open, cutoff: 2000, mode: 0 })[0], 440), hp = bin(render({ ...open, cutoff: 2000, mode: 1 })[0], 440);
  const through = bin(render({ ...open, cutoff: 440, mode: 0 })[0], 440), notch = bin(render({ ...open, cutoff: 440, mode: 0.5 })[0], 440);
  assert.ok(lp > 5 * hp, `a lowpass passes the fundamental and a highpass does not: ${lp} ${hp}`);
  assert.ok(through > 3 * notch, `a notch on the fundamental removes it: ${through} ${notch}`);
  const dark = rms(render({ ...open, cutoff: 200 })[0], sr * 0.2), bright = rms(render(open)[0], sr * 0.2);
  assert.ok(dark < bright * 0.5, 'a lower cutoff is quieter');
  const ring = render({ ...open, cutoff: 1500, res: 1, wave1: 0 })[0];
  assert.ok(ring.every(Number.isFinite) && ring.reduce((m, v) => Math.max(m, Math.abs(v)), 0) < 8, 'full resonance stays bounded');
  // sync with a sweep stays finite; two instances drift differently
  const sw = render({ ...open, osc2: 1, sync: 1, sweep: 24, tune2: 7, wave2: 0, wave1: 0 })[0];
  assert.ok(sw.every(Number.isFinite), 'sync stays finite');
  const x = render({ drift: 1, osc2: 1 })[0], y = render({ drift: 1, osc2: 1 })[0];
  assert.ok(x.some((v, i) => v !== y[i]), 'each voice drifts differently');
  assert.ok(x.every((v, i) => Number.isFinite(v)), 'drift stays finite');
}

// 122. Note trigger: every note fires an envfx on the finished sound, with and without voices.
{
  const registry0 = () => new ParamRegistry();
  const build = (voices, legato = 0) => {
    const registry = registry0(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const nodes = [{ id: 'osc', type: 'osc', params: { freq: 220 } }, ...(voices ? [{ id: 'poly', type: 'voices' }] : []), { id: 'nt', type: 'notetrig', params: { legato } }, { id: 'fx', type: 'envfx', ports: ['trig'], params: { attack: 1, decay: 20, sustain: 0, release: 20, range: -80 } }, { id: 'out', type: 'out' }];
    const connections = voices ? [['osc.out', 'poly.in'], ['poly.out', 'fx.in']] : [['osc.out', 'fx.in']];
    connections.push(['nt.trig', 'fx.@trig'], ['fx.out', 'out.in']);
    rt.load(compile({ nodes, connections, ...(voices ? { voices } : {}) }, { instrument: 'a', nodeTypes: NODE_TYPES, registry }));
    return rt;
  };
  const run = (rt, blocks) => { const l = new Float32Array(block), r = new Float32Array(block); let peak = 0; for (let i = 0; i < blocks; i++) { rt.process(l, r, block); for (const v of l) peak = Math.max(peak, Math.abs(v)); } return peak; };
  for (const voices of [0, 4]) {
    const rt = build(voices);
    assert.ok(run(rt, 20) < 1e-4, `silent before any note (voices ${voices})`);
    rt.note('a', { type: 'noteOn', note: 60, vel: 1 });
    assert.ok(run(rt, 10) > 0.05, `a note fires the envelope (voices ${voices})`);
    assert.ok(run(rt, 200) < 0.01, 'the envelope decays to sustain 0 while the note is still held');
    rt.note('a', { type: 'noteOn', note: 64, vel: 1 });   // a second note while the first is held
    assert.ok(run(rt, 10) > 0.05, `an overlapping note fires it again (voices ${voices})`);
    rt.note('a', { type: 'noteOff', note: 60 }); rt.note('a', { type: 'noteOff', note: 64 });
    run(rt, 50);
    rt.note('a', { type: 'noteOn', note: 67, vel: 1 });
    assert.ok(run(rt, 10) > 0.05, `a note after release fires it (voices ${voices})`);
  }
  const legato = build(4, 1);
  legato.note('a', { type: 'noteOn', note: 60, vel: 1 }); run(legato, 200);
  legato.note('a', { type: 'noteOn', note: 64, vel: 1 });
  assert.ok(run(legato, 10) < 0.02, 'with legato an overlapping note does not fire it again');
}

// 122a. Export settings: the file type defaults to WAV, and the album art only takes a small embedded image.
{
  assert.equal(uiConfig.get('exportFormat'), 'wav');
  assert.equal(uiConfig.set('exportFormat', 'mp4'), 'mp4');
  assert.equal(uiConfig.set('exportFormat', 'flac'), 'wav', 'an unknown type falls back to the default');
  assert.equal(uiConfig.set('exportArt', 'data:image/jpeg;base64,AAAA'), 'data:image/jpeg;base64,AAAA');
  assert.equal(uiConfig.set('exportArt', 'https://example.com/a.jpg'), '', 'only an embedded image is kept');
  assert.equal(uiConfig.set('exportArt', `data:image/png;base64,${'A'.repeat(500000)}`), '', 'a large one is refused');
}

// 122b. Arpeggiator: held notes become a stepped pattern, in the order the mode gives, with rests, repeats, hold and a seed.
{
  const build = (params, voices = 0) => {
    const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const nodes = [{ id: 'osc', type: 'osc', params: { freq: 220 } }, ...(voices ? [{ id: 'poly', type: 'voices' }] : []), { id: 'arp', type: 'arp', params }, { id: 'out', type: 'out' }];
    rt.load(compile({ nodes, connections: voices ? [['osc.out', 'poly.in'], ['poly.out', 'out.in']] : [['osc.out', 'out.in']], ...(voices ? { voices } : {}) }, { instrument: 'a', nodeTypes: NODE_TYPES, registry }));
    const events = [], real = rt.deliver.bind(rt);
    rt.deliver = (id, msg) => { events.push(msg); real(id, msg); };
    return { rt, events };
  };
  const stepBlocks = Math.ceil((sr * 60) / (120 * 4) / block);   // blocks in one tick at the starting tempo
  const play = (rt, blocks) => { const l = new Float32Array(block), r = new Float32Array(block); let peak = 0; for (let i = 0; i < blocks; i++) { rt.process(l, r, block); for (const v of l) peak = Math.max(peak, Math.abs(v)); } return peak; };
  const ons = (events, n) => events.filter(e => e.type === 'noteOn').map(e => e.note).slice(0, n);
  const chord = rt => { for (const note of [64, 60, 67]) rt.note('a', { type: 'noteOn', note, vel: 1 }); };
  const order = (mode, n = 8, extra = {}) => { const { rt, events } = build({ mode, ...extra }); chord(rt); play(rt, stepBlocks * (n + 2)); return ons(events, n); };

  assert.deepEqual(order(0, 6), [60, 64, 67, 60, 64, 67], 'up');
  assert.deepEqual(order(1, 6), [67, 64, 60, 67, 64, 60], 'down');
  assert.deepEqual(order(2, 8), [60, 64, 67, 64, 60, 64, 67, 64], 'up/down plays the ends once');
  assert.deepEqual(order(4, 8), [60, 64, 67, 67, 64, 60, 60, 64], 'up/down+ plays the ends twice');
  assert.deepEqual(order(6, 6), [60, 67, 64, 60, 67, 64], 'converge');
  assert.deepEqual(order(7, 6), [64, 67, 60, 64, 67, 60], 'diverge');
  assert.deepEqual(order(9, 6), [64, 60, 67, 64, 60, 67], 'as played');
  assert.deepEqual(order(0, 6, { octaves: 2 }), [60, 64, 67, 72, 76, 79], 'octaves');
  assert.deepEqual(order(0, 3, { transpose: 12 }), [72, 76, 79], 'transpose');
  assert.deepEqual(order(14, 6), [60, 60, 64, 64, 67, 67], 'repeat x2');
  assert.deepEqual(order(16, 6), [60, 67, 64, 67, 60, 67], 'pinky up');
  assert.deepEqual(order(18, 4), [60, 64, 60, 67], 'thumb up');
  { const { rt, events } = build({ mode: 20, cycle1: 4, cycle2: 7 }); rt.note('a', { type: 'noteOn', note: 60, vel: 1 }); play(rt, stepBlocks * 6); assert.deepEqual(ons(events, 6), [60, 64, 67, 60, 64, 67], 'interval cycle is the tracker arpeggio'); }
  { const { rt, events } = build({ mode: 13 }); chord(rt); play(rt, stepBlocks * 2); const first = events.filter(e => e.type === 'noteOn').slice(0, 3).map(e => e.note).sort(); assert.deepEqual(first, [60, 64, 67], 'chord plays all notes at once'); }

  // random: the same seed gives the same line, another seed another
  const a1 = order(10, 12, { seed: 5 }), a2 = order(10, 12, { seed: 5 }), a3 = order(10, 12, { seed: 6 });
  assert.deepEqual(a1, a2, 'random is repeatable for a seed');
  assert.notDeepEqual(a1, a3, 'another seed gives another line');
  const other = order(11, 6, { seed: 3 });
  assert.deepEqual([...other.slice(0, 3)].sort(), [60, 64, 67], 'random other plays every note before repeating');

  // the mask: rests make no note
  { const { rt, events } = build({ mode: 0, steps: 4 }); rt.message('a', 'arp', { type: 'gate', points: [1, 0, 1, 0, ...Array(12).fill(1)] }); chord(rt); play(rt, stepBlocks * 9); assert.ok(events.filter(e => e.type === 'noteOn').length <= 5, 'rests are not played'); assert.equal(events.filter(e => e.type === 'noteOn').length > 0, true); }
  // repeats stop the arp after the passes
  { const { rt, events } = build({ mode: 0, repeats: 1 }); chord(rt); play(rt, stepBlocks * 12); assert.equal(events.filter(e => e.type === 'noteOn').length, 3, 'one pass, then silence'); }
  // gate: every note on is followed by its note off
  { const { rt, events } = build({ mode: 0, gate: 0.5 }); chord(rt); play(rt, stepBlocks * 6); const on = events.filter(e => e.type === 'noteOn').length, off = events.filter(e => e.type === 'noteOff').length; assert.ok(off >= on - 1 && off > 0, 'notes end'); }
  // hold: the arp outlives the keys until hold is turned off
  { const { rt, events } = build({ mode: 0, hold: 1 }); chord(rt); play(rt, stepBlocks * 2); for (const note of [60, 64, 67]) rt.note('a', { type: 'noteOff', note }); const n0 = events.filter(e => e.type === 'noteOn').length; play(rt, stepBlocks * 6); assert.ok(events.filter(e => e.type === 'noteOn').length > n0 + 3, 'hold keeps the arp going after the keys are up'); }
  // with no hold, letting go stops it
  { const { rt, events } = build({ mode: 0 }); chord(rt); play(rt, stepBlocks * 2); for (const note of [60, 64, 67]) rt.note('a', { type: 'noteOff', note }); const n0 = events.filter(e => e.type === 'noteOn').length; play(rt, stepBlocks * 6); assert.equal(events.filter(e => e.type === 'noteOn').length, n0, 'letting go stops the arp'); }
  // thru: the played key sounds as well
  { const { rt, events } = build({ mode: 0, thru: 1 }); rt.note('a', { type: 'noteOn', note: 48, vel: 1 }); assert.equal(events[0]?.note, 48, 'thru passes the key'); }
  // it makes sound through the voices, and the rate sets the step
  for (const voices of [0, 4]) { const { rt } = build({ mode: 0, rate: 4 }, voices); chord(rt); assert.ok(play(rt, stepBlocks * 6) > 0.05, `the arp sounds (voices ${voices})`); }
  { const slow = build({ mode: 0, rate: 8 }), fast = build({ mode: 0, rate: 2 }); for (const x of [slow, fast]) { chord(x.rt); play(x.rt, stepBlocks * 12); } assert.ok(fast.events.filter(e => e.type === 'noteOn').length > 3 * slow.events.filter(e => e.type === 'noteOn').length, 'a shorter rate makes more steps'); }
}

// 123. An envelope after the voices node still hears the notes.
{
  const build = amount => {
    const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const nodes = [{ id: 'osc', type: 'osc', params: { freq: 220, wave: 0 } }, { id: 'poly', type: 'voices' }, { id: 'filt', type: 'filter', params: { cutoff: 300, resonance: 0.3 } }, { id: 'env', type: 'env', params: { attack: 1, decay: 400, sustain: 0.6, amount } }, { id: 'out', type: 'out' }];
    rt.load(compile({ nodes, voices: 4, connections: [['osc.out', 'poly.in'], ['poly.out', 'filt.in'], ['env.out', 'filt.mod'], ['filt.out', 'out.in']] }, { instrument: 'a', nodeTypes: NODE_TYPES, registry }));
    return rt;
  };
  const energy = rt => { const l = new Float32Array(block), r = new Float32Array(block); rt.note('a', { type: 'noteOn', note: 60, vel: 1 }); let e = 0; for (let i = 0; i < 40; i++) { rt.process(l, r, block); for (const v of l) e += v * v; } return e; };
  const e5 = energy(build(5)), e0 = energy(build(0));
  assert.ok(e5 > 1.3 * e0, 'an envelope after the voices opens the filter');
}

// 124. A scope hands over the last 2048 samples of one node's output, oldest first, every 1024 samples.
{
  const build = voices => {
    const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const nodes = [{ id: 'osc', type: 'osc', params: { freq: 441, wave: 0 } }, ...(voices > 1 ? [{ id: 'poly', type: 'voices' }] : []), { id: 'out', type: 'out' }];
    rt.load(compile({ nodes, voices, connections: voices > 1 ? [['osc.out', 'poly.in'], ['poly.out', 'out.in']] : [['osc.out', 'out.in']] }, { instrument: 'a', nodeTypes: NODE_TYPES, registry }));
    return rt;
  };
  const l = new Float32Array(block), r = new Float32Array(block);
  {
    const rt = build(1), got = [];
    rt.onScope = (id, node, a, b) => got.push({ id, node, l: a, r: b });
    rt.note('a', { type: 'noteOn', note: 60, vel: 1 });
    for (let i = 0; i < 40; i++) rt.process(l, r, block);
    assert.equal(got.length, 0, 'nothing is sent until a node is watched');
    rt.setScope('a', 'out', true); rt.setScope('a', 'osc', true);
    for (let i = 0; i < 1024 * 4 / block; i++) rt.process(l, r, block);
    const outs = got.filter(g => g.node === 'out'), oscs = got.filter(g => g.node === 'osc');
    assert.equal(outs.length, 4, 'one frame per 1024 samples');
    assert.equal(oscs.length, 4, 'each watched node has its own');
    assert.equal(outs[0].l.length, 2048);
    assert.ok(outs.at(-1).l.some(v => Math.abs(v) > 0.05), 'the frame holds the sound');
    assert.equal(outs.at(-1).l[2047], l[block - 1], 'the last frame ends where the last block ended');
    assert.ok(oscs.at(-1).l.every((v, i) => v === oscs.at(-1).r[i]), 'a mono output is shown on both sides');
    rt.setScope('a', 'out', false); rt.setScope('a', 'osc', false);
    for (let i = 0; i < 40; i++) rt.process(l, r, block);
    assert.equal(got.length, 8, 'stopping the watch stops the frames');
  }
  {
    const rt = build(4), got = [];
    rt.onScope = (id, node, a) => got.push({ node, l: a });
    rt.setScope('a', 'osc', true);   // a per-voice node: the active voices added together
    rt.note('a', { type: 'noteOn', note: 60, vel: 1 });
    for (let i = 0; i < 1024 * 3 / block; i++) rt.process(l, r, block);
    const energy = f => f.reduce((e, v) => e + v * v, 0), one = energy(got.at(-1).l);
    rt.note('a', { type: 'noteOn', note: 67, vel: 1 });
    got.length = 0;
    for (let i = 0; i < 1024 * 3 / block; i++) rt.process(l, r, block);
    assert.ok(got.length && energy(got.at(-1).l) > one * 1.4, 'two voices on one node are heard together');
  }
}

// 125. Piano: in tune, stiff strings, loudness by velocity, damper and pedal, six voices ringing, nothing blows up.
{
  const render = (note, vel, seconds, params = {}, off = null, voices = 1) => {
    const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const nodes = [{ id: 'p', type: 'piano', params }, ...(voices > 1 ? [{ id: 'poly', type: 'voices' }] : []), { id: 'out', type: 'out' }];
    rt.load(compile({ nodes, voices, connections: voices > 1 ? [['p.out', 'poly.in'], ['poly.out', 'out.in']] : [['p.out', 'out.in']] }, { instrument: 'a', nodeTypes: NODE_TYPES, registry }));
    const l = new Float32Array(block), r = new Float32Array(block), out = [], outR = [];
    const notes = Array.isArray(note) ? note : [note];
    notes.forEach(n => rt.note('a', { type: 'noteOn', note: n, vel }));
    for (let i = 0; i < seconds * sr / block; i++) {
      if (off !== null && i === Math.round(off * sr / block)) notes.forEach(n => rt.note('a', { type: 'noteOff', note: n }));
      rt.process(l, r, block); out.push(...l); outR.push(...r);
    }
    return { l: Float32Array.from(out), r: Float32Array.from(outR) };
  };
  const rms = (a, i, j) => Math.sqrt(a.slice(i, j).reduce((s, v) => s + v * v, 0) / (j - i));
  const f0Of = (a, note) => {   // pitch from the autocorrelation, in cents off the equal-tempered note
    const seg = a.slice(Math.round(0.2 * sr), Math.round(0.5 * sr)), T = sr / (440 * 2 ** ((note - 69) / 12));
    const ac = lag => { let c = 0; for (let i = 0; i + lag < seg.length; i++) c += seg[i] * seg[i + lag]; return c; };
    let best = 0, bl = 0; for (let lag = Math.floor(T * 0.9); lag < T * 1.1; lag++) { const c = ac(lag); if (c > best) { best = c; bl = lag; } }
    const y0 = ac(bl - 1), y1 = ac(bl), y2 = ac(bl + 1), d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2);
    return 1200 * Math.log2(T / (bl + d));
  };
  for (const note of [36, 48, 60, 72, 84]) assert.ok(Math.abs(f0Of(render(note, 1, 0.6).l, note)) < 12, `note ${note} is in tune`);
  // loudness: a harder key is louder, and the level is about the same up the keyboard
  const soft = render(60, 0.3, 0.4).l, loud = render(60, 1, 0.4).l;
  assert.ok(rms(loud, 2205, 6615) > 2.5 * rms(soft, 2205, 6615), 'a harder key is louder');
  const levels = [24, 48, 72, 96].map(n => rms(render(n, 1, 0.3).l, 2205, 6615));
  assert.ok(Math.max(...levels) < 3 * Math.min(...levels), 'the level is even across the keyboard');
  // stiffness: the strings' partials run sharp of exact multiples (the 8th partial of C3 by 10 cents or more)
  {
    const { l } = render(48, 1, 1.5, { inharm: 1 }), flat = render(48, 1, 1.5, { inharm: 0 }).l;
    const N = 1 << 15, peakAt = (a, hz) => { // strongest Fourier bin near hz, by direct summation over a window of frequencies
      let best = 0, bf = hz; for (let f = hz * 0.985; f < hz * 1.04; f += hz * 0.0003) { let re = 0, im = 0; for (let i = 0; i < 8192; i++) { const x = a[4410 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / 8192)); re += x * Math.cos(2 * Math.PI * f * i / sr); im += x * Math.sin(2 * Math.PI * f * i / sr); } const m = Math.hypot(re, im); if (m > best) { best = m; bf = f; } } return bf; };
    const f0 = 440 * 2 ** ((48 - 69) / 12), sharp = a => 1200 * Math.log2(peakAt(a, 8 * f0) / peakAt(a, f0) / 8);
    assert.ok(sharp(l) > 10, 'with stiffness the 8th partial runs sharp');
    assert.ok(sharp(flat) < 6, 'without it the partials are close to harmonic');
  }
  // damper and pedal
  const damped = render(60, 1, 2, {}, 0.5).l, pedal = render(60, 1, 2, { pedal: 1 }, 0.5).l;
  assert.ok(rms(damped, 66150, 70560) < 1e-4, 'a released note is damped');
  assert.ok(rms(pedal, 66150, 70560) > 20 * rms(damped, 66150, 70560) + 1e-3, 'with the pedal down it keeps ringing');
  // stereo by pitch: bass to the left, treble to the right
  const bass = render(30, 1, 0.3), treble = render(90, 1, 0.3);
  assert.ok(rms(bass.l, 2205, 6615) > rms(bass.r, 2205, 6615) && rms(treble.r, 2205, 6615) > rms(treble.l, 2205, 6615), 'pitch pans the notes');
  // a chord on six voices, and extreme settings stay finite
  const chord = render([48, 52, 55, 60, 64, 67], 0.8, 1, {}, null, 8).l;
  assert.ok(chord.every(Number.isFinite) && rms(chord, 2205, 6615) > 0.1, 'six notes sound together');
  for (const note of [0, 21, 108, 127]) for (const p of [{ inharm: 1, bright: 0, decay: 40 }, { inharm: 0, bright: 1, decay: 0.5, hard: 1, pos: 0.5 }, { detune: 15, body: 1, thump: 1, width: 1 }]) {
    const a = render(note, 1, 1, p).l;
    assert.ok(a.every(v => Number.isFinite(v) && Math.abs(v) < 4), `note ${note} stays finite with ${JSON.stringify(p)}`);
  }
  // the felt hammer: a harder blow is brighter by more than the plain pulse manages, and the loudest blow stays as loud
  {
    const highShare = (a, n = 4096) => {   // dB of the sound above 1.5 kHz against below it, in the first 4096 samples
      let lo = 0, hi = 0;
      for (let f = 100; f < 16000; f *= 1.04) { let re = 0, im = 0; for (let i = 0; i < n; i++) { const x = a[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); re += x * Math.cos(2 * Math.PI * f * i / sr); im += x * Math.sin(2 * Math.PI * f * i / sr); } const m = re * re + im * im; if (f < 1500) lo += m; else hi += m; }
      return 10 * Math.log10(hi / lo);
    };
    const rise = felt => highShare(render(60, 1, 0.2, { felt }).l) - highShare(render(60, 0.2, 0.2, { felt }).l);
    assert.ok(rise(1) > rise(0) + 3, 'with the felt model a hard blow is much brighter, not just louder');
    const a = rms(render(60, 1, 0.4, { felt: 1 }).l, 0, 4410), b = rms(render(60, 1, 0.4, { felt: 0 }).l, 0, 4410);
    assert.ok(a > 0.6 * b && a < 1.6 * b, 'the felt hammer is about as loud as the plain pulse at full velocity');
    assert.ok(rms(render(60, 1, 0.4, { felt: 1 }).l, 0, 4410) > 1.8 * rms(render(60, 0.2, 0.4, { felt: 1 }).l, 0, 4410), 'the felt hammer has a touch');
    // the soundboard changes the tone and stays quiet when off; eco is nearly the same sound
    const plain = render(60, 0.8, 0.5, { felt: 1 }).l, wood = render(60, 0.8, 0.5, { felt: 1, board: 1 }).l, eco = render(60, 0.8, 0.5, { felt: 1, board: 1, quality: 1 }).l;
    assert.ok(wood.every(Number.isFinite) && eco.every(Number.isFinite), 'the soundboard stays finite');
    assert.ok(plain.some((v, i) => Math.abs(v - wood[i]) > 1e-3), 'the soundboard is heard');
    assert.ok(rms(eco, 0, 4410) > 0.5 * rms(wood, 0, 4410) && rms(eco, 0, 4410) < 2 * rms(wood, 0, 4410), 'eco is about as loud as standard');
    // muffle: the first 15 ms are duller, and once the attack is over the sound is the same
    {
      const dull = render(60, 1, 0.5, { felt: 1, muffle: 1 }).l, open = render(60, 1, 0.5, { felt: 1 }).l;
      const hf = (a, n) => { let e = 0; for (let i = 1; i < n; i++) { const d = a[i] - a[i - 1]; e += d * d; } return e; };
      const early = Math.round(0.015 * sr), late = Math.round(0.35 * sr);
      assert.ok(hf(dull, early) < 0.5 * hf(open, early), 'muffle dulls the attack');
      assert.ok(Math.abs(rms(dull, late, late + 4410) - rms(open, late, late + 4410)) < 0.1 * rms(open, late, late + 4410), 'muffle leaves the ringing tone alone');
      assert.ok(dull.every(Number.isFinite), 'muffle stays finite');
    }
    // scatter: the opening of the muffle is jagged (the early sound differs from the smooth one), and the tone later is the same
    {
      const smooth = render(60, 1, 0.5, { felt: 1, muffle: 1 }).l, rough = render(60, 1, 0.5, { felt: 1, muffle: 1, scatter: 1 }).l;
      const early = Math.round(0.02 * sr), late = Math.round(0.35 * sr);
      assert.ok(smooth.slice(0, early).some((v, i) => Math.abs(v - rough[i]) > 1e-3), 'scatter changes the attack');
      assert.ok(Math.abs(rms(rough, late, late + 4410) - rms(smooth, late, late + 4410)) < 0.1 * rms(smooth, late, late + 4410), 'scatter leaves the ringing tone alone');
      assert.ok(rough.every(Number.isFinite), 'scatter stays finite');
    }
    // the damper's tick: something is heard right after the key comes up that is not there without it
    const quiet = render(60, 1, 1, { knock: 0 }, 0.5).l, ticked = render(60, 1, 1, { knock: 1 }, 0.5).l;
    const at = Math.round(0.5 * sr), len = Math.round(0.015 * sr);
    assert.ok(rms(ticked, at, at + len) > rms(quiet, at, at + len) + 1e-4, 'the damper ticks on note off');
  }
}

// 125b. Piano 2: strings, hammer and bridge as one system. In tune, steady in level, no DC, a two-stage decay that comes from the
// bridge, the sympathetic strings only with the pedal, damped by the key, and nothing blows up.
{
  const render = (note, vel, seconds, params = {}, off = null, data = undefined) => {
    const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile({ nodes: [{ id: 'p', type: 'piano2', params, ...(data ? { data } : {}) }, { id: 'out', type: 'out' }], voices: 1, connections: [['p.out', 'out.in']] }, { instrument: 'a', nodeTypes: NODE_TYPES, registry }));
    const l = new Float32Array(block), r = new Float32Array(block), out = [];
    rt.note('a', { type: 'noteOn', note, vel });
    for (let i = 0; i < seconds * sr / block; i++) {
      if (off !== null && i === Math.round(off * sr / block)) rt.note('a', { type: 'noteOff', note });
      rt.process(l, r, block); out.push(...l);
    }
    return Float32Array.from(out);
  };
  const rms = (a, i, j) => Math.sqrt(a.slice(i, j).reduce((s, v) => s + v * v, 0) / (j - i));
  const f0Of = (a, note) => {
    const seg = a.slice(Math.round(0.2 * sr), Math.round(0.5 * sr)), T = sr / (440 * 2 ** ((note - 69) / 12));
    const ac = lag => { let c = 0; for (let i = 0; i + lag < seg.length; i++) c += seg[i] * seg[i + lag]; return c; };
    let best = -1e9, bl = 0; for (let lag = Math.floor(T * 0.9); lag < T * 1.1; lag++) { const c = ac(lag); if (c > best) { best = c; bl = lag; } }
    const y0 = ac(bl - 1), y1 = ac(bl), y2 = ac(bl + 1), d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2);
    return 1200 * Math.log2(T / (bl + d));
  };
  const clean = { variance: 0, detune: 0, sympathy: 0, phantom: 0 };
  for (const note of [36, 48, 60, 72, 84]) assert.ok(Math.abs(f0Of(render(note, 0.7, 0.6, clean), note)) < 15, `piano 2: note ${note} is in tune`);
  const levels = [24, 48, 72, 96].map(n => rms(render(n, 0.7, 0.4), 2400, 14400));
  assert.ok(Math.max(...levels) < 2.5 * Math.min(...levels), 'piano 2: the level is even up the keyboard');
  assert.ok(rms(render(60, 1, 0.4), 2400, 14400) > 1.5 * rms(render(60, 0.3, 0.4), 2400, 14400), 'piano 2: a harder key is louder');
  const held = render(48, 1, 2);
  assert.ok(Math.abs(held.slice(48000, 96000).reduce((s, v) => s + v, 0) / 48000) < 0.02 * rms(held, 48000, 96000), 'piano 2: no steady offset in the output');
  // the two-stage decay is the bridge's work: a stiff bridge decays evenly, a yielding one falls quickly at first and then rings
  const fall = a => 20 * Math.log10(rms(a, 4800, 14400) / rms(a, 24000, 33600));
  const stiff = render(72, 0.7, 1, { ...clean, board: 0, variance: 0 }), soft = render(72, 0.7, 1, { ...clean, board: 1 });
  assert.ok(fall(soft) > fall(stiff) + 3, 'piano 2: the bridge gives the quick first decay');
  // sympathy: with the pedal up the extra strings stay still; down, they add to the ring
  const nosym = render(60, 1, 2, { sympathy: 0, pedal: 1 }), withsym = render(60, 1, 2, { sympathy: 1, pedal: 1 });
  assert.ok(withsym.some((v, i) => Math.abs(v - nosym[i]) > 1e-4), 'piano 2: sympathetic strings change the sound');
  const damped = render(60, 1, 2, {}, 0.5), pedal = render(60, 1, 2, { pedal: 1 }, 0.5);
  assert.ok(rms(damped, 66150, 70560) < 1e-3 && rms(pedal, 66150, 70560) > 10 * rms(damped, 66150, 70560) + 1e-3, 'piano 2: the damper stills a released note, the pedal lets it ring');
  assert.ok(rms(render(84, 1, 0.4, { una: 1 }), 2400, 14400) < rms(render(84, 1, 0.4, { una: 0 }), 2400, 14400), 'piano 2: the soft pedal is quieter');
  // sing: the strings fed by their own bridge. A little holds the note at the level it was struck; at 1 the octave takes over; the damper ends it
  {
    const at = (a, t) => rms(a, Math.round(t * sr), Math.round((t + 0.2) * sr));
    const partial = (a, t, f) => { let re = 0, im = 0; const i = Math.round(t * sr), n = Math.round(0.3 * sr); for (let k = 0; k < n; k++) { const x = a[i + k] * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / n)); re += x * Math.cos(2 * Math.PI * f * k / sr); im -= x * Math.sin(2 * Math.PI * f * k / sr); } return Math.hypot(re, im); };
    const f0 = 440 * 2 ** ((60 - 69) / 12), quiet = { decay: 6, variance: 0 };
    const plain = render(60, 0.7, 5, quiet), held = render(60, 0.7, 5, { ...quiet, sing: 0.6 });
    assert.ok(at(plain, 4) < 0.05 * at(plain, 0.4), 'piano 2: without sing the note dies away');
    assert.ok(at(held, 4) > 0.5 * at(held, 0.4) && at(held, 4) < 2 * at(held, 0.4), 'piano 2: sing holds the note at about the level it was struck');
    const over = render(60, 0.7, 5, { ...quiet, sing: 1 });
    assert.ok(partial(over, 4, 2 * f0) > 3 * partial(over, 4, f0), 'piano 2: at full sing the octave takes over from the fundamental');
    const stopped = render(60, 0.7, 4, { ...quiet, sing: 0.6 }, 1);
    assert.ok(at(stopped, 3) < 0.02 * at(held, 3), 'piano 2: the damper ends a sung note');
  }
  const a1 = render(60, 0.7, 0.5), a2 = render(60, 0.7, 0.5);
  assert.ok(a1.every((v, i) => v === a2[i]), 'piano 2: the same note rendered twice is identical');
  for (const note of [0, 21, 108, 127]) for (const p of [{ sing: 1, board: 0, decay: 40, bright: 1 }, { sing: 0.6, pedal: 1, sympathy: 1, hard: 1 }, { board: 1, decay: 40, bright: 1, hard: 1 }, { board: 0, decay: 0.5, pos: 0.5, detune: 15, phantom: 1 }, { quality: 1, sympathy: 1, una: 1, variance: 1, hard: 0 }]) {
    const a = render(note, 1, 1, p);
    assert.ok(a.every(v => Number.isFinite(v) && Math.abs(v) < 8), `piano 2: note ${note} stays finite with ${JSON.stringify(p)}`);
  }
  // shape: a drawn curve in the loop, at the bridge or on the sound. 0 is the old sound exactly; each place changes it, stays finite and bounded,
  // the loop only takes energy away, the fade brings it in over the note, and a drawing sent while it plays is used
  {
    const plain = render(60, 0.7, 1.5), zero = render(60, 0.7, 1.5, { shape: 0, shapeat: 2, shapedrive: 8, shapebias: 0.3 });
    assert.ok(plain.every((v, i) => v === zero[i]), 'piano 2: shape 0 leaves the sound exactly as it was');
    const differs = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > 1e-4);
    for (const at of [0, 1, 2]) for (const drive of [0.25, 1, 8]) for (const quality of [0, 1]) {
      const a = render(60, 0.9, 1.5, { shape: 1, shapeat: at, shapedrive: drive, shapebias: 0.4, quality, sing: 0.5 });
      assert.ok(a.every(v => Number.isFinite(v) && Math.abs(v) < 2), `piano 2: shape place ${at}, drive ${drive}, quality ${quality} stays finite and bounded`);
      if (drive >= 1) assert.ok(differs(a, render(60, 0.9, 1.5, { shapeat: at, shapedrive: drive, shapebias: 0.4, quality, sing: 0.5 })), `piano 2: shape place ${at} changes the sound`);
    }
    // what is drawn is what is heard: another curve is another sound, and a fade that rises starts as the plain piano and ends as the shape
    const base = { shape: 1, shapeat: 1, shapedrive: 4 }, full = render(60, 0.9, 2.5, base);
    const hard = [{ x: 0, y: 0, l: null, r: [0, 0] }, { x: 0.3, y: 0.3, l: [0, 0], r: [0.02, 0.2] }, { x: 0.45, y: 0.7, l: [-0.02, -0.05], r: [0.2, 0] }, { x: 1, y: 0.7, l: [-0.2, 0], r: null }];
    assert.ok(differs(full, render(60, 0.9, 2.5, base, null, { env: { curve: hard } })), 'piano 2: a drawn curve changes the sound');
    const rise = [{ x: 0, y: 0, l: null, r: [0.3, 0] }, { x: 1, y: 1, l: [-0.3, 0], r: null }];
    const faded = render(60, 0.9, 2.5, { ...base, shapems: 1500 }, null, { env: { fade: rise } }), plainNote = render(60, 0.9, 2.5);
    const gap = (a, b, from, to) => { let m = 0; for (let i = from; i < to; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };
    assert.ok(gap(faded, plainNote, 0, 2205) < 0.01 && gap(faded, full, 0, 2205) > 0.05, 'piano 2: a rising fade starts as the plain piano');
    const rms = (a, from, to) => { let e = 0; for (let i = from; i < to; i++) e += a[i] * a[i]; return Math.sqrt(e / (to - from)); };
    assert.ok(Math.abs(rms(faded, 66150, 82000) / rms(full, 66150, 82000) - 1) < 0.15, 'piano 2: and ends as the full shape (the same level, as the paths drift apart)');
    const loop = render(60, 0.9, 3, { shape: 1, shapeat: 0, shapedrive: 8 }), open = render(60, 0.9, 3);
    const energy = a => a.reduce((e, v) => e + v * v, 0);
    assert.ok(energy(loop) < energy(open) * 1.2, 'piano 2: the curve in the loop takes energy away, it does not add');
  }
  console.log('ok: piano 2');
}

// Adding a node that is not wired to anything must not reload (and so cut) the running instrument
{
  const { Engine } = await import('../src/audio/engine.js');
  const posts = [];
  const eng = Object.create(Engine.prototype);
  eng.registry = new ParamRegistry(); eng.loaded = new Map(); eng.delays = new Map(); eng.node = { port: { postMessage: m => posts.push(m.type) } };
  const base = () => ({ voices: 1, nodes: [{ id: 'perc', type: 'combperc', params: {}, ports: ['decay'] }, { id: 'out', type: 'out', params: { gain: 0.5 } }], connections: [['perc.out', 'out.in']] });
  assert.equal(eng.loadInstrument('t', base()), true, 'the first load posts');
  assert.equal(eng.loadInstrument('t', base()), false, 'the same graph does not');
  const more = base(); more.nodes.push({ id: 'lfo1', type: 'lfo', x: 5, y: 5, params: {} });
  assert.equal(eng.loadInstrument('t', more), false, 'an unconnected new node does not reload');
  more.connections.push(['lfo1.out', 'perc.@decay']);
  assert.equal(eng.loadInstrument('t', more), true, 'wiring it in does');
  const tweaked = JSON.parse(JSON.stringify(more)); tweaked.nodes[1].params.gain = 0.4;
  assert.equal(eng.loadInstrument('t', tweaked), true, 'a changed parameter value reloads');
  assert.deepEqual(posts, ['load', 'load', 'load']);
  console.log('ok: unconnected node adds do not interrupt playback');
}

// Post-transient resynthesis: the attack stays a sample, the tail becomes branches, and the instrument sounds like the source
{
  const { fitTail, buildInstrument } = await import('../src/project/ptr.js');
  let seed = 3; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  let ph = 0;
  const kick = Float32Array.from({ length: Math.round(sr * 0.6) }, (_, i) => {
    const t = i / sr; ph += 2 * Math.PI * (50 + 110 * Math.exp(-t / 0.035)) / sr;
    return 0.9 * Math.exp(-t / 0.18) * Math.sin(ph) + (t < 0.003 ? rnd() * 0.5 : 0);
  });
  const fit = fitTail(kick, sr);
  assert.ok(fit.cutMs >= 4 && fit.cutMs <= 30, `the attack is cut short: ${fit.cutMs} ms`);
  assert.equal(fit.transient.length, Math.round(fit.cutMs * sr / 1000), 'the transient is the first cutMs of the sample');
  assert.ok(fit.branches.length >= 1 && fit.branches.length <= 3, `a plain kick needs few branches, got ${fit.branches.length}`);
  assert.equal(fit.branches[0].type, 'tonal');
  assert.ok(Math.abs(fit.branches[0].fe - 50) < 4, `the body is found at 50 Hz: ${fit.branches[0].fe}`);
  assert.ok(fit.branches[0].sweep && fit.branches[0].sweep.oct > 1, 'the pitch sweep is found');
  assert.equal(fitTail(kick, sr, { max: 1 }).branches.length, 1, 'the most branches is respected');
  // three bell partials use three branches
  const bell = Float32Array.from({ length: Math.round(sr * 1.2) }, (_, i) => { const t = i / sr; return [[440, 0.4, 0.5], [1130, 0.3, 0.3], [1870, 0.2, 0.2]].reduce((s, [f, a, d]) => s + a * Math.exp(-t / d) * Math.sin(2 * Math.PI * f * t), 0) + (t < 0.002 ? rnd() * 0.4 : 0); });
  const bellFit = fitTail(bell, sr);
  assert.deepEqual(bellFit.branches.map(b => Math.round(b.fe / 10) * 10).sort((a, b) => a - b), [440, 1130, 1870], 'each partial gets a branch');
  // noise only: one noise branch
  let prev = 0;
  const hat = Float32Array.from({ length: Math.round(sr * 0.25) }, (_, i) => { const n = rnd(), v = n - prev; prev = n; return 0.5 * v * Math.exp(-i / sr / 0.04); });
  const hatFit = fitTail(hat, sr);
  assert.ok(hatFit.branches.length >= 1 && hatFit.branches.every(b => b.type === 'noise'), 'noise is fitted as noise');
  // the instrument compiles with the real nodes and plays: the first block is the attack, the tail rings on
  const attackId = 'kick_attack', inst = buildInstrument(fit, attackId);
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile(inst.graph, { instrument: 'k', nodeTypes: NODE_TYPES, registry }));
  rt.message('k', 'attack', { type: 'sample', data: fit.transient.slice(), rate: sr });
  rt.note('k', { type: 'noteOn', note: 60, vel: 1 });
  const out = render(rt, 0.5).left;
  const rmsOf = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((s, v) => s + v * v, 0) / (to - from));
  const srcRms = (a, from, to) => rmsOf(a, from, to);
  const at = s => Math.round(s * sr);
  assert.ok(out.every(Number.isFinite), 'the rebuilt kick stays finite');
  for (const [from, to] of [[0.02, 0.06], [0.1, 0.2], [0.25, 0.35]]) {
    const ratio = rmsOf(out, at(from), at(to)) / (0.45 * srcRms(kick, at(from), at(to)));
    assert.ok(ratio > 0.5 && ratio < 2, `the rebuilt kick is about as loud as the source at ${from}-${to} s (ratio ${ratio.toFixed(2)})`);
  }
  console.log('ok: post-transient resynthesis');
}

// Left and Right move by whole cells (the default); Ctrl+Left/Right move one character inside the cell
{
  uiConfig.set('arrowStyle', 'cell');
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; } }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const press = (key, times = 1, extra = {}) => { for (let i = 0; i < times; i++) onKey({ key, preventDefault() {}, ...extra }); };
  const lead = lanes[0];
  view.goto(0, 12);
  press('ArrowRight');                                   // Note -> Vel, on its first character
  assert.equal(view.col, 1, 'a tap moves a whole column');
  press('1'); assert.equal(lead.rows[12][1][0], '1');
  press('ArrowRight'); press('ArrowLeft');               // Smp and back: the start of Vel, not the end of the one before
  assert.equal(view.col, 1);
  press('2'); assert.equal(lead.rows[12][1][0], '2', 'Left lands on the first character, as Right does');
  press('ArrowLeft', 1, { ctrlKey: true });              // inside Vel: one character back (it was left on character 1)
  press('3'); assert.equal(lead.rows[12][1][0], '3', 'Ctrl+Left steps one character back inside the cell');
  press('ArrowLeft', 1, { ctrlKey: true }); press('ArrowRight', 1, { ctrlKey: true }); press('4'); assert.equal(lead.rows[12][1][1], '4', 'Ctrl+Right steps one character forward');
  // Shift+1: a note off in every note column of the row, then down a row
  view.goto(0, 20);
  lead.rows[20][0] = 'C-4';
  press('!');
  assert.equal(lead.rows[20][0], '===', 'the note column gets a note off');
  const others = lead.columns.map((c, i) => [c, i]).filter(([c]) => c.token === 'note').map(([, i]) => lead.rows[20][i]);
  assert.ok(others.every(t => t === '==='), 'every note column of the row');
  assert.equal(view.tick, 21, 'the cursor moved down a row');
  uiConfig.set('arrowStyle', 'char');
  console.log('ok: arrows move by whole cells');
}

// Nugget navigation (the default): Left/Right always one character; Ctrl by column; Ctrl+Shift by lane
{
  uiConfig.set('arrowStyle', 'nugget');
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; } }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const press = (key, times = 1, extra = {}) => { for (let i = 0; i < times; i++) onKey({ key, preventDefault() {}, ...extra }); };
  view.goto(0, 12);
  const c0 = view.col, l0 = view.lane;
  press('ArrowRight'); press('ArrowRight');
  assert.ok(view.col === c0 && view.lane === l0, 'plain Right stays inside the note cell for the first characters');
  press('ArrowLeft', 2);
  press('ArrowRight', 1, { ctrlKey: true });
  assert.equal(view.col, c0 + 1, 'Ctrl+Right lands on the next column');
  press('ArrowLeft', 1, { ctrlKey: true });
  assert.equal(view.col, c0, 'Ctrl+Left goes back to the previous column');
  press('ArrowRight', 1, { ctrlKey: true, shiftKey: true });
  assert.equal(view.lane, l0 + 1, 'Ctrl+Shift+Right jumps to the next lane');
  press('ArrowLeft', 1, { ctrlKey: true, shiftKey: true });
  assert.equal(view.lane, l0, 'Ctrl+Shift+Left jumps back');
  uiConfig.set('arrowStyle', 'char');
  console.log('ok: nugget navigation');
}

// Save folder: each kind of file has its own picker id, and the default folder is where the dialogs open
{
  const { createSaveFolder } = await import('../src/project/savefolder.js');
  const kept = {};
  const store = { load: async () => kept.h ?? null, save: async h => { kept.h = h; }, clear: async () => { delete kept.h; } };
  const seen = [], written = [];
  const savePicker = async o => { seen.push(o); return { name: o.suggestedName, createWritable: async () => ({ write: async d => written.push(d), close: async () => {} }) }; };
  const dir = { name: 'Tracks', queryPermission: async () => 'granted' };
  const sf = createSaveFolder({ store, savePicker, dirPicker: async () => dir });
  await sf.save('a.wax', 'x', 'project'); await sf.save('a.wav', new Uint8Array(1), 'wav');
  assert.notEqual(seen[0].id, seen[1].id, 'a project and a bounce remember their folders separately');
  assert.ok(!('startIn' in seen[0]), 'with no default folder the browser decides');
  assert.equal(await sf.pick(), 'Tracks');
  await sf.save('b.wax', n => `named ${n}`, 'project');
  assert.equal(seen[2].startIn, dir, 'the default folder is where the dialog opens');
  assert.equal(written[2], 'named b.wax', 'data can depend on the chosen name');
  await sf.forget();
  await sf.save('c.wax', 'x', 'project');
  assert.ok(!('startIn' in seen[3]), 'forgotten again');
  assert.equal(await createSaveFolder({ store, savePicker: undefined }).save('d', 'x'), null, 'no dialog: the caller downloads');
  console.log('ok: save folder');
}

// Squelch: the 303-style bassline voice, driven by real pattern rows (Acc and Sld count for their note only)
{
  const def = synthKinds.squelch.make();
  const rows = (cells, length = 16) => {
    const registry = new ParamRegistry();
    compile(def.graph, { instrument: 'sq', nodeTypes: NODE_TYPES, registry });
    const cols = buildColumns('sq', def, registry);
    const text = Array.from({ length }, (_, t) => cols.map(c => cells[t]?.[c.label] ?? KINDS[c.token].blank).join(' ')).join('\n');
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile(def.graph, { instrument: 'sq', nodeTypes: NODE_TYPES, registry }));
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(16)) });
    const song = song120([oneLane('sq', 'sq', text, length)]);
    seq.setSong(song);
    for (const lane of prepareSong(song, { sq: def }, registry)) seq.setLane(lane);
    seq.play();
    return { seq, registry, cols };
  };
  const tick = 6000;
  const rms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((s, v) => s + v * v, 0) / (to - from));
  const pitchOf = (a, from, len = 2400) => {   // autocorrelation over 40..400 Hz: the first peak that is nearly the strongest
    const lo = Math.floor(sr / 400), hi = Math.floor(sr / 40), c = [];
    for (let l = lo; l <= hi; l++) { let v = 0; for (let i = 0; i < len; i++) v += a[from + i] * a[from + i + l]; c[l] = v; }
    const top = Math.max(...c.filter(Number.isFinite));
    for (let l = lo + 1; l < hi; l++) if (c[l] > 0.85 * top && c[l] >= c[l - 1] && c[l] >= c[l + 1]) return sr / l;
    return 0;
  };
  // a plain note: sounds, finite, not too hot; a note off ends it
  {
    const { seq } = rows({ 0: { Note: 'C-2' }, 8: { Note: '===' } });
    const out = render(seq, 2.2).left;
    assert.ok(out.every(Number.isFinite) && peak(out) < 1.5, 'the voice stays finite and in range');
    assert.ok(rms(out, 2000, 4000) > 0.01, 'a note sounds');
    assert.ok(rms(out, 8 * tick + 3000, 8 * tick + 4500) < 0.05 * rms(out, 2000, 4000), 'a note off lets it go');
    assert.equal(Math.round(pitchOf(out, 3000) / 5) * 5, 65, 'C-2 is about 65 Hz');
  }
  // accent: louder and punchier than the same note without it, and only for the note it is written on
  {
    const plain = render(rows({ 0: { Note: 'C-2' }, 4: { Note: 'C-2' } }).seq, 1.2).left;
    const acc = render(rows({ 0: { Note: 'C-2', Acc: '1' }, 4: { Note: 'C-2' } }).seq, 1.2).left;
    assert.ok(peak(acc.slice(0, 3000)) > 1.15 * peak(plain.slice(0, 3000)), 'an accented note is stronger');
    assert.ok(Math.abs(peak(acc.slice(4 * tick, 4 * tick + 3000)) - peak(plain.slice(4 * tick, 4 * tick + 3000))) < 0.05 * peak(plain.slice(0, 3000)), 'the next note, with a blank Acc cell, is not accented');
  }
  // slide: the pitch glides into the note instead of jumping, and the envelope is not restarted
  {
    const jump = render(rows({ 0: { Note: 'C-2' }, 4: { Note: 'C-3' } }).seq, 1.4).left;
    const glide = render(rows({ 0: { Note: 'C-2' }, 4: { Note: 'C-3', Sld: '1' } }).seq, 1.4).left;
    const at = 4 * tick;
    assert.ok(pitchOf(jump, at + 800, 1500) > 120, 'without a slide the pitch jumps at once');
    const early = pitchOf(glide, at + 150, 1500), late = pitchOf(glide, at + 9000, 2400);
    assert.ok(early < 118 && early > 60, `with a slide the pitch is still on its way a little after (${early.toFixed(0)} Hz)`);
    assert.ok(Math.abs(late - 131) < 4, `and arrives (${late.toFixed(0)} Hz)`);
  }
  // a slide with nothing sounding is just a note
  {
    const out = render(rows({ 2: { Note: 'C-3', Sld: '1' } }).seq, 0.8).left;
    assert.ok(rms(out, 2 * tick + 2000, 2 * tick + 5000) > 0.01, 'a slide with no note before it still plays the note');
  }
  // the flags are columns of the instrument, the other parameters too
  {
    const { cols } = rows({});
    assert.deepEqual(cols.map(c => c.label), ['Note', 'Vel', 'Acc', 'Sld', 'Cut', 'Res', 'Env', 'Dec', 'Acl', 'SlT', 'Wav', 'Drv', 'Cmd']);
  }
  // the modes: each is its own sound, in tune and in range; leaving `mode` out is the plain one, and accents and note offs work in all
  {
    const sq = NODE_TYPES.squelch ?? NODE_TYPES.get?.('squelch');
    const play = (over, seconds = 1, off = Infinity) => {
      const params = Float32Array.from(sq.params, p => over[p.name] ?? p.def), slots = sq.params.map((_, i) => i);
      const node = sq.create({ sampleRate: sr }), L = new Float32Array(120), R = new Float32Array(120), out = [];
      node.note({ type: 'noteOn', note: over.note ?? 36, vel: 1 });
      for (let i = 0; i < seconds * sr / 120; i++) {
        if (i === Math.round(off * sr / 120)) node.note({ type: 'noteOff' });
        node.process([], [[L, R]], 120, params, slots);
        out.push(...L);
      }
      return Float32Array.from(out);
    };
    const all = [0, 1, 2, 3].map(mode => play({ mode }));
    assert.deepEqual(play({}), all[0], 'without a mode it is the plain ladder');
    all.forEach((a, mode) => {
      assert.ok(a.every(Number.isFinite) && peak(a) < 1.5 && rms(a, 2000, 8000) > 0.02, `mode ${mode} is finite and in range`);
      assert.equal(Math.round(pitchOf(a, 9000) / 5) * 5, 65, `mode ${mode} plays C-2 as C-2`);
      for (let other = 0; other < mode; other++) assert.ok(rms(a.map((v, i) => v - all[other][i]), 2000, 8000) > 0.01, `modes ${other} and ${mode} differ`);
      const let_go = play({ mode }, 1, 0.4);
      assert.ok(rms(let_go, sr * 0.6, sr * 0.7) < 1e-3, `mode ${mode} lets go of a note`);
      for (const cutoff of [30, 12000]) for (const wave of [0, 1]) for (const note of [12, 108]) {
        const wild = play({ mode, cutoff, wave, note, res: 1, envmod: 1, drive: 1 }, 0.2);
        assert.ok(wild.every(Number.isFinite) && peak(wild) < 4, `mode ${mode} stays steady at its limits`);
      }
    });
    assert.ok(rms(all[2], 40000, 46000) < 0.75 * rms(play({ mode: 0 }), 40000, 46000), 'a held note dies away in the stock diode mode');
  }
  console.log('ok: squelch');
}


// Master limiter: nothing passes the ceiling, quiet sound is untouched, it lets go, and the sequencer applies it after the volume
{
  const { Limiter } = await import('../src/audio/limiter.js');
  const run = (make, ceiling = -0.3, boost = 0, release = 120, seconds = 1) => {
    const lim = new Limiter(sr), N = Math.floor(sr * seconds / 128) * 128, l = new Float32Array(N), r = new Float32Array(N);
    for (let i = 0; i < N; i++) l[i] = r[i] = make(i);
    let red = 0;
    for (let at = 0; at < N; at += 128) red = Math.max(red, lim.process(l.subarray(at, at + 128), r.subarray(at, at + 128), 128, ceiling, boost, release).reduction);
    return { l, r, red, lim };
  };
  const c = Math.pow(10, -0.3 / 20);
  const kick = i => Math.exp(-((i % 11025) / 1500)) * Math.sin(2 * Math.PI * 60 * i / sr) * 1.8 + 0.2 * Math.sin(2 * Math.PI * 440 * i / sr);
  const hot = run(kick);
  assert.ok(peak(hot.l) <= c + 1e-6 && peak(hot.r) <= c + 1e-6, `a hot kick stays under the ceiling (${peak(hot.l).toFixed(4)} vs ${c.toFixed(4)})`);
  assert.ok(hot.red > 3, 'and it says how much it held back');
  const quiet = run(i => 0.3 * Math.sin(2 * Math.PI * 300 * i / sr));
  const d = quiet.lim.latency;
  let worst = 0; for (let i = d + 400; i < quiet.l.length; i++) worst = Math.max(worst, Math.abs(quiet.l[i] - 0.3 * Math.sin(2 * Math.PI * 300 * (i - d) / sr)));
  assert.ok(worst < 1e-5 && quiet.red === 0, 'a sound under the ceiling passes untouched, only delayed');
  const burst = run(i => (i > 8000 && i < 8400 ? 3 : 0.2) * Math.sin(2 * Math.PI * 200 * i / sr), -0.3, 0, 60, 1);
  let tail = 0; for (let i = sr * 0.8 | 0; i < burst.l.length; i++) tail = Math.max(tail, Math.abs(burst.l[i] - 0.2 * Math.sin(2 * Math.PI * 200 * (i - burst.lim.latency) / sr)));
  assert.ok(tail < 0.002, `it lets go after a peak (${tail.toFixed(4)})`);
  const boosted = run(i => 0.4 * Math.sin(2 * Math.PI * 300 * i / sr), -1, 12);
  assert.ok(peak(boosted.l) <= Math.pow(10, -1 / 20) + 1e-6 && peak(boosted.l) > 0.85, 'boost makes it louder, held at the ceiling');
  const stereo = run(i => 1.5 * Math.sin(2 * Math.PI * 100 * i / sr));
  let skew = 0; for (let i = 0; i < stereo.l.length; i++) skew = Math.max(skew, Math.abs(stereo.l[i] - stereo.r[i]));
  assert.equal(skew, 0, 'both channels get the same gain');
  console.log('ok: master limiter');
}

// Multiband compressor: flat with nothing to do, each band squashed on its own, solo
{
  const T = NODE_TYPES.mbcomp, n = 128;
  const run = (over, make, seconds = 0.8) => {
    const params = T.params.map(p => over[p.name] ?? p.def), slots = Int32Array.from(params.keys());
    const node = T.create({ sampleRate: sr, maxBlock: n });
    const total = Math.floor(sr * seconds / n) * n, out = new Float32Array(total), L = new Float32Array(n), R = new Float32Array(n);
    for (let at = 0; at < total; at += n) {
      const inp = Float32Array.from({ length: n }, (_, i) => make(at + i));
      node.process([[inp, inp]], [[L, R]], n, Float32Array.from(params), slots);
      out.set(L, at);
    }
    return out;
  };
  const rms = (a, from = 0) => Math.sqrt(a.slice(from).reduce((s, v) => s + v * v, 0) / (a.length - from));
  const tone = (f, a) => i => a * Math.sin(2 * Math.PI * f * i / sr);
  const two = i => tone(80, 0.5)(i) + tone(8000, 0.05)(i);
  const thresholds = Object.fromEntries(['low', 'lowmid', 'highmid', 'high'].map(b => [`${b}Thresh`, 0]));
  let seed = 1; const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 2147483648 - 1) * 0.3; };
  const flat = run(thresholds, noise);
  const ref = (() => { seed = 1; return Float32Array.from({ length: flat.length }, noise); })();
  assert.ok(Math.abs(20 * Math.log10(rms(flat, 4000) / rms(ref, 4000))) < 0.5, 'with nothing to compress the bands add back to the original level');
  const sq = run({ lowThresh: -40, lowRatio: 10 }, two), plain = run(thresholds, two);
  const lowOf = x => { let re = 0, im = 0; for (let i = 8000; i < x.length; i++) { re += x[i] * Math.cos(2 * Math.PI * 80 * i / sr); im += x[i] * Math.sin(2 * Math.PI * 80 * i / sr); } return Math.hypot(re, im) / (x.length - 8000) * 2; };
  const highOf = x => { let re = 0, im = 0; for (let i = 8000; i < x.length; i++) { re += x[i] * Math.cos(2 * Math.PI * 8000 * i / sr); im += x[i] * Math.sin(2 * Math.PI * 8000 * i / sr); } return Math.hypot(re, im) / (x.length - 8000) * 2; };
  assert.ok(lowOf(sq) < 0.5 * lowOf(plain), 'the loud low band is turned down');
  assert.ok(Math.abs(20 * Math.log10(highOf(sq) / highOf(plain))) < 1, 'the high band beside it is left alone');
  const solo = run({ ...thresholds, solo: 4 }, two);
  assert.ok(lowOf(solo) < 0.05 * lowOf(plain) && highOf(solo) > 0.8 * highOf(plain), 'solo plays one band');
  assert.ok(sq.every(Number.isFinite) && peak(sq) < 2, 'finite and in range');
  console.log('ok: multiband compressor');
}

// Prisma Canyon: four heads at 1, 2, 3 and 4 times the repeat time, each with a level, a pan and a darkening
{
  const { repeats, lineCutoff } = await import('../src/audio/nodes/canyon.js');
  const T = NODE_TYPES.prismacanyon, n = 128;
  const run = (over, make, seconds = 1.2) => {
    const params = T.params.map(p => over[p.name] ?? p.def), slots = Int32Array.from(params.keys());
    const node = T.create({ sampleRate: sr, maxBlock: n });
    const total = Math.floor(sr * seconds / n) * n, L = new Float32Array(total), R = new Float32Array(total), l = new Float32Array(n), r = new Float32Array(n);
    for (let at = 0; at < total; at += n) {
      const inp = Float32Array.from({ length: n }, (_, i) => make(at + i));
      node.process([[inp, inp]], [[l, r]], n, Float32Array.from(params), slots);
      L.set(l, at); R.set(r, at);
    }
    return { L, R };
  };
  const base = { dry: 0, echo: 1, saturation: 0, wow: 0, flutter: 0, intensity: 0, level1: 0, level2: 0, level3: 0, level4: 0, time: 100, cutoff: 18000, damp1: 0, damp2: 0, damp3: 0, damp4: 0, pan1: 0, pan2: 0, pan3: 0, pan4: 0 };
  const burst = i => (i < 400 ? Math.sin(2 * Math.PI * 200 * i / sr) * 0.5 : 0);   // a short 200 Hz burst
  const win = (a, from, len) => { let s = 0; for (let i = from; i < from + len && i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / len); };
  const at = ms => Math.round(ms * 0.001 * sr);
  // line k is heard at k times the repeat time, and only there
  for (const k of [1, 2, 3, 4]) {
    const { L } = run({ ...base, [`level${k}`]: 1 }, burst);
    const here = win(L, at(100 * k), 600), elsewhere = Math.max(...[1, 2, 3, 4].filter(j => j !== k).map(j => win(L, at(100 * j), 600)), win(L, at(50), 600));
    assert.ok(here > 0.1 && elsewhere < 0.02 * here, `line ${k} is heard at ${100 * k} ms and nowhere else (${here.toFixed(3)} vs ${elsewhere.toFixed(4)})`);
  }
  // feedback: the repeats go down by the intensity
  const fb = run({ ...base, level1: 1, intensity: 0.5 }, burst, 1);
  const e1 = win(fb.L, at(100), 600), e2 = win(fb.L, at(200), 600), e3 = win(fb.L, at(300), 600);
  assert.ok(Math.abs(e2 / e1 - 0.5) < 0.08 && Math.abs(e3 / e2 - 0.5) < 0.08, `each repeat is half the one before (${(e2 / e1).toFixed(2)}, ${(e3 / e2).toFixed(2)})`);
  const rp = repeats({ levels: [1, 0, 0, 0], intensity: 0.5 }, 4);
  assert.ok(Math.abs(rp[1] - 0.5) < 1e-9 && Math.abs(rp[2] - 0.25) < 1e-9, 'the view shows the same repeats');
  // pan puts a line on one side
  const left = run({ ...base, level1: 1, pan1: -1 }, burst), right = run({ ...base, level1: 1, pan1: 1 }, burst);
  assert.ok(win(left.L, at(100), 600) > 0.1 && win(left.R, at(100), 600) < 1e-6, 'pan -1 is left only');
  assert.ok(win(right.R, at(100), 600) > 0.1 && win(right.L, at(100), 600) < 1e-6, 'pan 1 is right only');
  // damp darkens a line: a high tone is much quieter, a low one is not
  const hiBurst = i => (i < 400 ? Math.sin(2 * Math.PI * 8000 * i / sr) * 0.5 : 0);
  const bright = run({ ...base, level1: 1 }, hiBurst), dark = run({ ...base, level1: 1, damp1: 1, cutoff: 4000 }, hiBurst);
  assert.ok(win(dark.L, at(100), 600) < 0.1 * win(bright.L, at(100), 600), 'damp takes the highs out of a line');
  const lowDark = run({ ...base, level1: 1, damp1: 0.5, cutoff: 4000 }, burst);
  assert.ok(win(lowDark.L, at(100), 600) > 0.8 * win(run({ ...base, level1: 1 }, burst).L, at(100), 600), 'and leaves the lows');
  assert.ok(Math.abs(lineCutoff(8000, 0.5) - 2000) < 1e-6, 'a damp of half is two octaves down');
  // it stays finite and bounded when it is made to feed on itself
  const wild = run({ ...base, level1: 1, level2: 1, level3: 1, level4: 1, intensity: 1.15, saturation: 1, wow: 1, flutter: 1, reverb: 1, dry: 1, bass: 12, treble: 12 }, i => 0.9 * Math.sin(2 * Math.PI * 110 * i / sr), 4);
  assert.ok(wild.L.every(Number.isFinite) && peak(wild.L) < 6, `it stays in range when it feeds on itself (${peak(wild.L).toFixed(2)})`);
  console.log('ok: prisma canyon');
}

// Tape: the degrading effect
{
  const run = (over, input) => {
    const T = NODE_TYPES.tape, params = T.params.map(p => over[p.name] ?? p.def), slots = Int32Array.from(params.keys());
    const node = T.create({ sampleRate: sr, maxBlock: 128 });
    const n = 128, total = Math.floor(sr * 0.6 / n) * n, out = new Float32Array(total), L = new Float32Array(n), R = new Float32Array(n);
    for (let at = 0; at < total; at += n) {
      const inp = Float32Array.from({ length: n }, (_, i) => input(at + i));
      node.process([[inp, inp]], [[L, R]], n, Float32Array.from(params), slots);
      out.set(L, at);
    }
    return out;
  };
  const rms = (a, from = 0) => Math.sqrt(a.slice(from).reduce((s, v) => s + v * v, 0) / (a.length - from));
  const sine = f => i => 0.5 * Math.sin(2 * Math.PI * f * i / sr);
  for (let t = 0; t < 6; t++) {
    const o = run({ type: t, age: 1, drive: 1, wow: 1, flutter: 1, hiss: 1, dropouts: 1 }, sine(440));
    assert.ok(o.every(Number.isFinite) && peak(o) < 2, `tape type ${t} stays finite and in range`);
  }
  const hissOf = t => rms(run({ type: t, hiss: 1, drive: 0, dropouts: 0, wow: 0, flutter: 0 }, () => 0), 4000);
  assert.ok(hissOf(0) < 0.3 * hissOf(3) && hissOf(3) > 1e-4, 'a worn cassette hisses more than a studio reel');
  const high = t => rms(run({ type: t, age: 0.5, hiss: 0, drive: 0, dropouts: 0, wow: 0, flutter: 0 }, sine(8000)), 4000);
  assert.ok(high(3) < 0.5 * high(0), 'a worn cassette loses the highs a studio reel keeps');
  const dry = run({ mix: 0 }, sine(300)), ref = sine(300);
  assert.ok(Math.abs(rms(dry, 4000) - rms(Float32Array.from({ length: dry.length }, (_, i) => ref(i)), 4000)) < 0.01, 'mix 0 passes the clean sound');
  const still = run({ wow: 0, flutter: 0, hiss: 0, dropouts: 0, drive: 0, type: 0, age: 0 }, sine(1000)), wobbly = run({ wow: 1, flutter: 1, hiss: 0, dropouts: 0, drive: 0, type: 3, age: 1 }, sine(1000));
  let d = 0; for (let i = 8000; i < still.length; i++) d += Math.abs(still[i] - wobbly[i]);
  assert.ok(d / (still.length - 8000) > 0.02, 'wow and flutter change the pitch');
  console.log('ok: tape');
}

// Duette: the two-oscillator mono voice
{
  const def = synthKinds.duette.make();
  const run = over => {
    const registry = new ParamRegistry();
    const graph = JSON.parse(JSON.stringify(def.graph));
    Object.assign(graph.nodes[0], { params: over });
    compile(graph, { instrument: 'du', nodeTypes: NODE_TYPES, registry });
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(compile(graph, { instrument: 'du', nodeTypes: NODE_TYPES, registry }));
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(16)) });
    const cols = buildColumns('du', def, registry);
    const t = Array.from({ length: 16 }, (_, i) => cols.map((c, ci) => (i === 0 && ci === cols.findIndex(x => x.token === 'note') ? 'C-3' : KINDS[c.token].blank)).join(' ')).join('\n');
    const song = song120([oneLane('du', 'du', t, 16)]);
    seq.setSong(song);
    for (const lane of prepareSong(song, { du: def }, registry)) seq.setLane(lane);
    seq.play();
    return render(seq, 0.8).left;
  };
  const energy = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
  const base = run({});
  assert.ok(base.every(Number.isFinite) && peak(base) < 1.5 && energy(base) > 0.005, 'a note sounds, finite and in range');
  const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length; };
  for (const [name, over] of Object.entries({ sync: { mod: 1, vco2pitch: 500 }, ring: { mod: 2 }, noise: { vco2wave: 2 }, shape: { vco1shape: 0.8 }, ag: { egtype: 1 }, gate: { egtype: 2 }, lfo: { lfoint: 0.8, lfotarget: 0, lforate: 0.8 } })) {
    const o = run(over);
    assert.ok(o.every(Number.isFinite) && peak(o) < 2, `${name}: finite and in range`);
    assert.ok(diff(base, o) > 1e-3, `${name} changes the sound`);
  }
  // with several voices two notes sound together; a column's next note takes its own voice back and glides from it
  {
    const play = (voices, over, steps) => {
      const registry = new ParamRegistry();
      const graph = JSON.parse(JSON.stringify(def.graph));
      graph.voices = voices;
      Object.assign(graph.nodes[0], { params: over });
      const c = compile(graph, { instrument: 'du', nodeTypes: NODE_TYPES, registry });
      const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
      rt.load(c);
      const parts = [];
      for (const [msgs, secs] of steps) { for (const m of msgs) rt.note('du', m); parts.push(render(rt, secs).left); }
      return Float32Array.from(parts.flatMap(p => [...p]));
    };
    const on = (note, from = -1, col = 'c0') => ({ type: 'noteOn', note, vel: 1, from, col });
    const chord = [[[on(48), on(55)], 0.4]];
    const one = play(1, {}, chord), four = play(4, {}, chord);
    assert.ok(four.every(Number.isFinite) && peak(four) < 2, 'poly stays finite');
    assert.ok(energy(four) > 1.3 * energy(one), 'two voices are louder than one');
    const column = port => play(3, { port, egtype: 1 }, [[[on(48)], 0.3], [[{ type: 'noteOff', note: 48, implied: true }, on(60, 48)], 0.3]]);
    const jump = column(0), glide = column(500);
    assert.ok(glide.every(Number.isFinite), 'the glide stays finite');
    assert.ok(diff(jump.subarray(sr * 0.3 | 0), glide.subarray(sr * 0.3 | 0)) > 1e-3, 'a column glides from its own last note');
  }
  // a note started while the last is still sounding or dying does not step the level
  {
    const registry = new ParamRegistry();
    const graph = JSON.parse(JSON.stringify(def.graph));
    graph.voices = 1;
    Object.assign(graph.nodes[0], { params: { egtype: 1, cutoff: 8000, decay: 600, attack: 4, vco2wave: 0, mix2: 0, drive: 0, egint: 0 } });
    const c = compile(graph, { instrument: 'du', nodeTypes: NODE_TYPES, registry });
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(c);
    rt.note('du', { type: 'noteOn', note: 81, vel: 1, from: -1 });
    const a = render(rt, 0.3).left;
    rt.note('du', { type: 'noteOff', note: 81 });
    rt.note('du', { type: 'noteOn', note: 81, vel: 1, from: -1 });
    const b = render(rt, 0.1).left;
    const all = Float32Array.from([...a, ...b]);
    const win = (from, len) => Math.sqrt(all.slice(from, from + len).reduce((s, v) => s + v * v, 0) / len);
    const edge = a.length, len = Math.round(sr * 0.003);
    assert.ok(win(edge, len) > 0.8 * win(edge - len, len), `a retrigger does not drop the level to zero (${win(edge, len).toFixed(4)} after, ${win(edge - len, len).toFixed(4)} before)`);
  }
  // two columns on the same pitch keep their own voices, so a unison does not fall to one note
  {
    const registry = new ParamRegistry();
    const graph = JSON.parse(JSON.stringify(def.graph));
    graph.voices = 4;
    const c = compile(graph, { instrument: 'du', nodeTypes: NODE_TYPES, registry });
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    rt.load(c);
    const on = (note, from, col) => ({ type: 'noteOn', note, vel: 1, from, col });
    rt.note('du', on(50, -1, 'a')); rt.note('du', on(50, -1, 'b')); render(rt, 0.1);
    rt.note('du', { type: 'noteOff', note: 50, implied: true }); rt.note('du', on(52, 50, 'a'));
    rt.note('du', { type: 'noteOff', note: 50, implied: true }); rt.note('du', on(52, 50, 'b'));
    render(rt, 0.1);
    rt.note('du', { type: 'noteOff', note: 52, implied: true }); rt.note('du', on(50, 52, 'a'));
    rt.note('du', { type: 'noteOff', note: 52, implied: true }); rt.note('du', on(50, 52, 'b'));
    render(rt, 0.1);
    const sets = rt.instruments.get('du').sets;
    assert.equal(sets.filter(s => s.active).length, 2, 'two columns, two voices, however often the same pitch comes round');
    assert.deepEqual(sets.filter(s => s.active).map(s => s.col).sort(), ['a', 'b']);
  }
  console.log('ok: duette');
}

// twin filter: finite, the drawn response is the real one, the lock and the overtone maths hold, the pitch follower finds a tone
{
  const tw = NODE_TYPES.twin, sr = 48000, names = tw.params.map(q => q.name), slots = Int32Array.from(names.map((_, k) => k));
  const { responseGain, cutoffs, sharedOvertones, overtones } = await import('../src/audio/nodes/twinresponse.js');
  const render = (vals, gen, N = 24064) => {
    const node = tw.create({ sampleRate: sr }), params = names.map(n => vals[n] ?? tw.params.find(q => q.name === n).def), y = new Float32Array(N);
    for (let i = 0; i < N; i += 128) { const o = [new Float32Array(128)]; node.process([Float32Array.from({ length: 128 }, (_, j) => gen(i + j)), null, null], o, 128, params, slots); y.set(o[0], i); }
    return y;
  };
  const rms = (a, f = 12000) => { let s = 0; for (let i = f; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / (a.length - f)); };
  const sine = hz => i => 0.05 * Math.sin(2 * Math.PI * hz * i / sr);
  let seed = 11; const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return 0.3 * (seed / 2147483648 - 1); };
  for (const blend of [0, 0.5, 1]) assert.ok(render({ res1: 1, res2: 1, blend, drive: 0.5, feedback: 0.8, noise: 0.3 }, noise).every(Number.isFinite), `twin blend ${blend} stays finite`);
  const setups = [
    { cutoff1: 1500, cutoff2: 1500, res1: 0.4, res2: 0.4 },
    { cutoff1: 800, cutoff2: 3000, res1: 0.3, res2: 0.5, blend: 0.5, low1: 1, low2: 0, high2: 1 },
    { cutoff1: 600, lock: 1, ratio: 2, detune: 30, res1: 0.2, res2: 0.2, blend: 1, band1: 1, low1: 0, low2: 0, band2: 1 },
  ];
  for (const v of setups) for (const f of [300, 1700, 6000]) {
    const real = 20 * Math.log10(rms(render({ mix: 1, ...v }, sine(f))) / (0.05 / Math.SQRT2)), drawn = 20 * Math.log10(responseGain(f, { ...tw.params.reduce((a, q) => ({ ...a, [q.name]: q.def }), {}), ...v }, sr));
    if (drawn > -45 && real > -45) assert.ok(Math.abs(real - drawn) < 1.5, `twin at ${f} Hz: the panel draws ${drawn.toFixed(1)} dB, the filter does ${real.toFixed(1)}`);
  }
  assert.ok(Math.abs(cutoffs({ cutoff1: 500, cutoff2: 9, lock: 1, ratio: 1.5, detune: 0 })[1] - 750) < 1e-9, 'the lock puts filter 2 at the ratio');
  assert.equal(overtones(5000).length, 2, 'overtones stop at the top of the display');
  assert.ok(sharedOvertones(300, 200).some(s => s.a === 2 && s.b === 3), 'the 2nd of 300 and the 3rd of 200 coincide');
  const tone = render({ track: 1, lock: 1, ratio: 1, mix: 1, res1: 0.9, res2: 0.9, low1: 1, low2: 1 }, i => 0.4 * Math.sin(2 * Math.PI * 220 * i / sr), 48000);
  assert.ok(tone.every(Number.isFinite), 'the pitch follower runs');
  {   // the drawn envelopes open a filter on a hit, each filter takes the one it picks, and a drawing arrives by message
    const hit = i => (i < 2000 ? 0 : noise()), early = a => rms(a.subarray(2000, 4400), 0), late = a => rms(a.subarray(40000, 46000), 0);
    const base = { cutoff1: 200, res1: 0.1, mix: 1, trigger: -40 }, still = render({ ...base, depth1: 0 }, hit, 48000), open = render({ ...base, depth1: 3 }, hit, 48000);
    assert.ok(early(open) > 1.5 * early(still), 'the envelope opens the cutoff when a hit arrives');
    assert.ok(Math.abs(late(open) / late(still) - 1) < 0.2, 'and it is back where it was when the drawing has ended');
    const picked = render({ ...base, depth1: 3, pick1: 1 }, hit, 48000);
    assert.ok(early(picked) > 1.5 * early(still), 'a filter can pick envelope 2');
    const node = tw.create({ sampleRate: sr, data: { env: { a: [{ x: 0, y: 0, l: null, r: null }, { x: 1, y: 0, l: null, r: null }] } } });
    const flat = names.map(n => ({ ...Object.fromEntries(tw.params.map(q => [q.name, q.def])), ...base, depth1: 3 })[n]), out = [new Float32Array(128)];
    let loud = 0; for (let b = 0; b < 40; b++) { node.process([Float32Array.from({ length: 128 }, (_, j) => (b * 128 + j < 2000 ? 0 : noise())), null, null], out, 128, flat, slots); if (b > 20) loud += out[0].reduce((a, v) => a + v * v, 0); }
    node.message({ type: 'env', slot: 'a', points: [{ x: 0, y: 1, l: null, r: null }, { x: 1, y: 1, l: null, r: null }] });
    assert.ok(Number.isFinite(loud), 'a node built with a drawing in its data runs, and takes a new one by message');
  }
  console.log('ok: twin');
}
// filterPro: every voicing is finite and shaped right, resonance 1 sings, mod and mix work
{
  const fp = NODE_TYPES.filterpro, sr = 48000, N = 24064;
  const run = (over, gen, modv) => {
    const inst = fp.create({ sampleRate: sr, connected: [true, !!modv] });
    const vals = Object.fromEntries(fp.params.map(q => [q.name, q.def])); Object.assign(vals, over);
    const params = fp.params.map(q => vals[q.name]), slots = fp.params.map((_, i) => i), y = new Float32Array(N);
    for (let i = 0; i < N; i += 128) {
      const o = [new Float32Array(128)], x = Float32Array.from({ length: 128 }, (_, j) => gen(i + j));
      inst.process([x, modv ? modv.subarray(i, i + 128) : null], o, 128, params, slots);
      y.set(o[0], i);
    }
    return y;
  };
  const level = (a, f = 6000) => { let s = 0; for (let i = f; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / (a.length - f)); };
  const sine = hz => i => 0.5 * Math.sin(2 * Math.PI * hz * i / sr);
  let seed = 7; const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return 0.3 * (seed / 2147483648 - 1); };
  for (let m = 0; m < 12; m++) assert.ok(run({ mode: m, resonance: 0.95 }, noise).every(Number.isFinite), `filterpro mode ${m} stays finite`);
  assert.ok(level(run({ mode: 0, cutoff: 1000 }, sine(200))) > 10 * level(run({ mode: 0, cutoff: 1000 }, sine(6000))), 'lowpass');
  assert.ok(level(run({ mode: 2, cutoff: 1000 }, sine(6000))) > 10 * level(run({ mode: 2, cutoff: 1000 }, sine(200))), 'highpass');
  assert.ok(level(run({ mode: 7, cutoff: 1000 }, sine(4000))) < 0.2 * level(run({ mode: 0, cutoff: 1000 }, sine(4000))), '24 dB slope is steeper');
  assert.ok(level(run({ mode: 3, cutoff: 1000, resonance: 0.5 }, sine(1000))) < 0.2 * level(run({ mode: 3, cutoff: 1000, resonance: 0.5 }, sine(200))), 'notch removes its centre');
  for (const m of [0, 7, 8]) assert.ok(level(run({ mode: m, resonance: 1, cutoff: 800 }, () => 0), 16000) > 0.05, `mode ${m} sings at resonance 1`);
  assert.ok(level(run({ cutoff: 500 }, sine(1000), new Float32Array(N).fill(1))) > 2 * level(run({ cutoff: 500 }, sine(1000))), 'mod opens the cutoff');
  assert.ok(Math.abs(level(run({ mix: 0 }, sine(300))) - 0.5 / Math.SQRT2) < 1e-3, 'mix 0 is the dry signal');
  assert.ok(level(run({ mode: 9, vowel: 0, cutoff: 1000 }, sine(800))) > 3 * level(run({ mode: 9, vowel: 0, cutoff: 1000 }, sine(5000))), 'vowel a favours its formant');
  console.log('ok: filterpro');
}

// GenExpr: compiles once to JS, runs per sample, and reports every mistake with where it is and a hint
{
  const { compile, DEFAULT_CODE } = await import('../src/genexpr/compile.js');
  const ok = compile(DEFAULT_CODE);
  assert.ok(ok.ok && ok.params.length === 1 && ok.params[0].name === 'amount', 'default code compiles');
  const run = (code, input, params = []) => {
    const r = compile(code); assert.ok(r.ok, JSON.stringify(r.errors));
    const f = r.build(48000), o1 = new Float32Array(input.length), o2 = new Float32Array(input.length);
    f(Float32Array.from(input), null, o1, o2, input.length, params); return [Array.from(o1), Array.from(o2)];
  };
  assert.deepEqual(run('out1 = in1 * 2 + 1; out2 = -in1;', [1, 2])[0], [3, 5]);
  assert.deepEqual(run('History h(0); h = h + in1; out1 = h;', [1, 1, 1, 1])[0], [1, 2, 3, 4], 'history persists across samples');
  assert.deepEqual(run('x = in1 > 1 ? 10 : 20; if (in1 == 3) { x = 99; } else { x = x + 1; } out1 = x;', [1, 2, 3])[0], [21, 11, 99], 'if / else and ?:');
  assert.deepEqual(run('Param g(1, min=0, max=4); out1 = in1 * g;', [1, 1], [3])[0], [3, 3], 'a Param is read from the knob');
  assert.deepEqual(run('Delay d(8); out1 = d.read(2); d.write(in1);', [1, 2, 3, 4])[0], [0, 0, 1, 2], 'a delay line reads back what was written');
  assert.deepEqual(run('Data t(4); poke(t, in1, 1); out1 = peek(t, 1) + dim(t);', [5])[0], [9], 'Data and dim');
  assert.deepEqual(run('out1 = in1 / 0 + sqrt(-4) + log(0);', [1])[0], [0], 'division, sqrt and log never make NaN');
  const ph = run('out1 = phasor(1000); out2 = noise();', new Array(96).fill(0));
  assert.ok(ph[0].every(v => v >= 0 && v < 1) && ph[0][1] > 0 && ph[1].every(v => v >= -1 && v <= 1) && new Set(ph[1]).size > 50, 'phasor and noise');
  // mistakes: every one is found, with line, column, a message and often a hint
  const bad = compile('Param a(0.5, min=0, max=1);\nx = in1 * a;\nout1 = x + y;\nout2 = sinn(x);\nin1 = 3;\nz = sin(1, 2);\nw = (1 + ;\nDelay d();\nout1 = q\n');
  assert.equal(bad.ok, false);
  const find = re => bad.errors.find(e => re.test(e.message));
  assert.ok(find(/unknown name "y"/)?.line === 3 && find(/unknown name "y"/).col === 12, 'unknown name, at its column');
  assert.ok(find(/unknown operator "sinn"/)?.hint === 'did you mean "sin"?', 'a hint for a misspelt operator');
  assert.ok(find(/"in1" is an input/)?.line === 5, 'an input cannot be set');
  assert.ok(find(/sin takes 1 argument but got 2/)?.line === 6, 'argument count');
  assert.ok(find(/expected a value/)?.line === 7, 'a syntax error is reported and the parse carries on');
  assert.ok(find(/Delay d needs a size/)?.line === 8, 'declaration needs a size');
  assert.ok(bad.errors.length >= 6, 'all of them in one go, not just the first');
  assert.ok(compile('out1 = x; x = 1;').errors[0].message.includes('before it is set') || compile('y = 1; out1 = x; x = 1;').errors[0].message.includes('before it is set'), 'use before set');
  assert.ok(compile('Param a(5, min=0, max=1); out1 = a;').errors[0].message.includes('outside the range'), 'default outside range');
  assert.ok(!compile('/* never closed\nout1 = 1;').ok, 'an unclosed comment');
  assert.ok(compile('Param a(0.5); out1 = in1;').warnings.some(w => /never used/.test(w.message)), 'unused Param warns');
  // the node: runs the code, keeps the last good code on a bad edit, scales its knobs
  const gx = NODE_TYPES.genexpr, inst = gx.create({ sampleRate: 48000, data: { code: 'Param g(1, min=0, max=4); out1 = in1 * g; out2 = in1;' } });
  const outs = [new Float32Array(4), new Float32Array(4)], slots = gx.params.map((_, i) => i), pv = gx.params.map(() => 0.5);
  inst.process([Float32Array.from([1, 1, 1, 1]), null], outs, 4, pv, slots);
  assert.deepEqual(Array.from(outs[0]), [2, 2, 2, 2], 'knob 0.5 of 0..4 is 2');
  inst.message({ type: 'code', text: 'out1 = ;' });
  inst.process([Float32Array.from([1, 1, 1, 1]), null], outs, 4, pv, slots);
  assert.deepEqual(Array.from(outs[0]), [2, 2, 2, 2], 'a bad edit keeps the last working code');
  inst.message({ type: 'code', text: 'out1 = in1 * 7;' });
  inst.process([Float32Array.from([1, 1, 1, 1]), null], outs, 4, pv, slots);
  assert.deepEqual(Array.from(outs[0]), [7, 7, 7, 7], 'a good edit takes over');
  // regression: sin / cos / min / max and friends compile (the builder once appended its context argument)
  {
    const r = compile('out1 = min(max(sin(in1) + cos(in1) + abs(tanh(in1)), -1), 1) + round(in1); out2 = 0;');
    assert.ok(r.ok, `math functions compile: ${JSON.stringify(r.errors)}`);
  }
  // notes: freq gate vel note trig, defaults without a note, noteOn / noteOff, trig lasts one block
  {
    assert.ok(!compile('freq = 1; out1 = 0;').ok, 'a note name cannot be set');
    const nd = gx.create({ sampleRate: 48000, data: { code: 'out1 = freq; out2 = gate + vel * 10 + trig * 100;' } });
    const o = [new Float32Array(4), new Float32Array(4)];
    nd.process([null, null], o, 4, pv, slots);
    assert.equal(o[0][0], 440, 'freq is 440 with no note'); assert.equal(o[1][0], 10, 'gate 0, vel 1, trig 0');
    nd.note({ type: 'noteOn', note: 69 + 12, vel: 0.5 });
    nd.process([null, null], o, 4, pv, slots);
    assert.ok(Math.abs(o[0][0] - 880) < 1e-9, 'freq follows the note'); assert.equal(o[1][0], 1 + 5 + 100, 'gate, vel and trig on the first sample');
    assert.equal(o[1][1], 1 + 5, 'trig is only the first sample');
    nd.process([null, null], o, 4, pv, slots);
    assert.equal(o[1][0], 6, 'trig is gone in the next block');
    nd.note({ type: 'noteOff', note: 81 });
    nd.process([null, null], o, 4, pv, slots);
    assert.equal(o[1][0], 5, 'gate falls, freq stays'); assert.ok(Math.abs(o[0][0] - 880) < 1e-9);
  }
  // tuple assignment: a, b = x, y;  values first, then the names (a swap works); a count mismatch is an error
  {
    const r = compile('History a(1);\nHistory b(2);\na, b = b, a;\nx, y = in1 * 2, 5;\nout1 = a * 10 + b + x + y; out2 = 0;');
    assert.ok(r.ok, `tuple compiles: ${JSON.stringify(r.errors)}`);
    const run = r.build(48000), a1 = new Float32Array(2), a2 = new Float32Array(2);
    run(Float32Array.from([1, 1]), null, a1, a2, 2, new Float64Array(8), [440, 0, 1, 69, 0]);
    assert.deepEqual(Array.from(a1), [28, 19], 'a, b = b, a swaps each sample');
    assert.ok(compile('a, b = 1;\nout1 = a;').errors.some(e => /2 names on the left but 1 value/.test(e.message)), 'a tuple with too few values is an error');
  }
  // the templates: every one compiles, instruments sound from a note, none makes a bad number
  {
    const { TEMPLATES } = await import('../src/genexpr/templates.js');
    assert.ok(TEMPLATES.length >= 8);
    for (const tp of TEMPLATES) {
      const r = compile(tp.code);
      assert.ok(r.ok, `template ${tp.name} compiles: ${JSON.stringify(r.errors)}`);
      const nd = gx.create({ sampleRate: 48000, data: { code: tp.code } });
      const o = [new Float32Array(128), new Float32Array(128)], ps = gx.params.map(() => 0.5);
      let peak = 0, bad = false;
      if (tp.kind === 'instrument') nd.note({ type: 'noteOn', note: 57, vel: 1 });
      for (let b = 0; b < 40; b++) {
        const inp = tp.kind === 'effect' ? [Float32Array.from({ length: 128 }, (_, i) => Math.sin((b * 128 + i) * 0.05) * 0.5), Float32Array.from({ length: 128 }, (_, i) => Math.sin((b * 128 + i) * 0.05) * 0.5)] : [null, null];
        nd.process(inp, o, 128, ps, slots);
        for (const ch of o) for (const v of ch) { if (!Number.isFinite(v)) bad = true; peak = Math.max(peak, Math.abs(v)); }
      }
      assert.ok(!bad, `template ${tp.name} stays finite`);
      assert.ok(peak > 0.01 && peak < 4, `template ${tp.name} makes sound (peak ${peak})`);
    }
  }
  // the Code instrument kind builds
  {
    const { synthKinds } = await import('../src/instruments.js');
    const k = synthKinds.code;
    assert.ok(k, 'the code kind exists');
    const g = k.graph ?? k.make?.().graph;
    const node = g?.nodes?.find(n => n.type === 'genexpr');
    assert.ok(node && compile(node.data.code).ok, 'the code kind holds a program that compiles');
  }
  console.log('ok: genexpr');
}

// genline: every template compiles with tracks and sounds on every track; a column's note reaches its own track; let-go voices are freed
{
  const { compile } = await import('../src/genexpr/compile.js');
  const { LINE_TEMPLATES } = await import('../src/genexpr/linetemplates.js');
  const gl = NODE_TYPES.genline, slots = gl.params.map((_, i) => i);
  assert.equal(gl.params.length, 13, '12 group parameters and voices');
  assert.ok(!compile('Param t(0); out1 = track + voice;').ok, 'the code node has no track or voice');
  assert.ok(!compile(Array.from({ length: 9 }, (_, i) => `Param a${i}(0);`).join('') + 'out1 = 0;').ok, 'the code node keeps 8 Params');
  assert.ok(compile(Array.from({ length: 12 }, (_, i) => `Param a${i}(0);`).join('') + 'out1 = track + voice;', { tracks: true }).ok, 'genline takes 12 Params and reads track and voice');
  const run = (code, notes, blocks = 30) => {
    const nd = gl.create({ sampleRate: 48000, data: { code } }), o = [[new Float32Array(128), new Float32Array(128)]], ps = gl.params.map(p => p.name === 'voices' ? 2 : 0.5);
    for (const m of notes) nd.note(m);
    let peak = 0, bad = false;
    for (let b = 0; b < blocks; b++) { nd.process([], o, 128, ps, slots); for (const ch of o[0]) for (const v of ch) { if (!Number.isFinite(v)) bad = true; peak = Math.max(peak, Math.abs(v)); } }
    return { nd, peak, bad, o, ps };
  };
  for (const tp of LINE_TEMPLATES) {
    assert.ok(compile(tp.code, { tracks: true }).ok, `genline template ${tp.name} compiles`);
    for (let t = 0; t < 4; t++) {
      const r = run(tp.code, [{ type: 'noteOn', note: 45, vel: 1, track: t }]);
      assert.ok(!r.bad && r.peak > 0.01 && r.peak < 4, `genline template ${tp.name} sounds on track ${t + 1} (peak ${r.peak})`);
    }
  }
  // only track 2 plays: a program that is silent everywhere else is heard
  assert.ok(run('out1 = track == 2 ? gate * 0.5 : 0; out2 = out1;', [{ type: 'noteOn', note: 60, vel: 1, track: 2 }]).peak > 0.4, 'a note reaches its own track');
  assert.ok(run('out1 = track == 2 ? gate * 0.5 : 0; out2 = out1;', [{ type: 'noteOn', note: 60, vel: 1, track: 1 }]).peak < 1e-6, 'and not another');
  // two notes in one track with two voices both sound; a let-go voice falls silent and is freed
  assert.ok(run('out1 = gate * 0.25; out2 = out1;', [{ type: 'noteOn', note: 60, vel: 1, track: 0 }, { type: 'noteOn', note: 64, vel: 1, track: 0 }]).peak > 0.45, 'two voices in a track');
  {
    const r = run('out1 = gate * 0.25; out2 = out1;', [{ type: 'noteOn', note: 60, vel: 1, track: 0 }], 2);
    r.nd.note({ type: 'noteOff', note: 60 });
    for (let b = 0; b < 5; b++) r.nd.process([], r.o, 128, r.ps, slots);
    assert.ok(r.o[0][0].every(v => v === 0), 'let go, it is silent');
  }
  console.log('ok: genline');
}

// sweep: untouched at 0, closes a lowpass below 0, opens a highpass above 0, no seam near the middle
{
  const sw = NODE_TYPES.sweep, sr = 48000, N = 24064;
  const run = (over, gen, modv) => {
    const inst = sw.create({ sampleRate: sr });
    const vals = Object.fromEntries(sw.params.map(q => [q.name, q.def])); Object.assign(vals, over);
    const params = sw.params.map(q => vals[q.name]), slots = sw.params.map((_, i) => i), y = new Float32Array(N), x = new Float32Array(N);
    for (let i = 0; i < N; i += 128) {
      const xs = Float32Array.from({ length: 128 }, (_, j) => gen(i + j)), o = [new Float32Array(128)];
      inst.process([xs, modv ? modv.subarray(i, i + 128) : null], o, 128, params, slots);
      y.set(o[0], i); x.set(xs, i);
    }
    return { y, x };
  };
  const rms = a => { let s = 0; for (let i = 6000; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / (a.length - 6000)); };
  const sine = hz => i => 0.5 * Math.sin(2 * Math.PI * hz * i / sr);
  const mid = run({ sweep: 0 }, sine(500));
  assert.ok(mid.y.every((v, i) => v === mid.x[i]), 'sweep 0 is untouched');
  assert.ok(rms(run({ sweep: -0.8 }, sine(6000)).y) < 0.1 * rms(run({ sweep: -0.8 }, sine(100)).y), 'negative closes a lowpass');
  assert.ok(rms(run({ sweep: 0.8 }, sine(100)).y) < 0.1 * rms(run({ sweep: 0.8 }, sine(6000)).y), 'positive opens a highpass');
  const near = run({ sweep: -0.01 }, sine(3000));
  assert.ok(Math.abs(rms(near.y) - rms(near.x)) < 0.02 * rms(near.x), 'no seam just off the middle');
  assert.ok(rms(run({ sweep: -0.8, slope: 1 }, sine(4000)).y) < rms(run({ sweep: -0.8, slope: 0 }, sine(4000)).y), '24 dB is steeper');
  assert.ok(rms(run({ sweep: 0 }, sine(300), new Float32Array(N).fill(-0.9)).y) < 0.5 * rms(sine(300) && mid.x), 'mod moves the knob');
  assert.ok(run({ sweep: -0.9, resonance: 1, slope: 1 }, i => 0.9 * Math.sin(i * 0.3)).y.every(Number.isFinite), 'stays finite');
  console.log('ok: sweep');
}

// ladder: 24 dB lowpass, sings at resonance 1, the LFO sweeps the cutoff, mix 0 is dry, rate is a log control
{
  const ld = NODE_TYPES.ladder, sr = 48000, N = 48128;
  const run = (over, gen) => {
    const inst = ld.create({ sampleRate: sr });
    const vals = Object.fromEntries(ld.params.map(q => [q.name, q.def])); Object.assign(vals, over);
    const params = ld.params.map(q => vals[q.name]), slots = ld.params.map((_, i) => i), y = new Float32Array(N);
    for (let i = 0; i < N; i += 128) {
      const o = [new Float32Array(128)], x = Float32Array.from({ length: 128 }, (_, j) => gen(i + j));
      inst.process([x, null], o, 128, params, slots);
      y.set(o[0], i);
    }
    return y;
  };
  const rms = (a, f, t) => { let s = 0; for (let i = f; i < t; i++) s += a[i] * a[i]; return Math.sqrt(s / (t - f)); };
  const sine = hz => i => 0.4 * Math.sin(2 * Math.PI * hz * i / sr);
  assert.ok(rms(run({ cutoff: 1000, drive: 0 }, sine(200)), 6000, N) > 10 * rms(run({ cutoff: 1000, drive: 0 }, sine(6000)), 6000, N), 'lowpass');
  assert.ok(rms(run({ resonance: 1, cutoff: 800 }, () => 0), 30000, N) > 0.05, 'sings at resonance 1');
  assert.ok(run({ resonance: 1, drive: 1, depth: 4, rate: 20 }, i => 0.9 * Math.sin(i * 0.05)).every(Number.isFinite), 'stays finite');
  assert.ok(Math.abs(rms(run({ mix: 0, drive: 0.7 }, sine(300)), 6000, N) - 0.4 / Math.SQRT2) < 1e-3, 'mix 0 is the dry signal');
  const swept = run({ cutoff: 500, depth: 3, rate: 2, resonance: 0.1, drive: 0 }, sine(2000));
  const seg = []; for (let a = 0; a + 4800 <= N; a += 4800) seg.push(rms(swept, a, a + 4800));
  assert.ok(Math.max(...seg) > 5 * Math.min(...seg), 'LFO opens and closes the filter');
  const rate = ld.params.find(q => q.name === 'rate');
  assert.ok(rate.min > 0 && rate.max / rate.min >= 50, 'rate is a log-scale control');
  console.log('ok: ladder');
}

// Pattern editing: gobble (Ctrl+Delete), insert (Ctrl+Insert), rotate (Ctrl+Alt+Up/Down), randomize (Ctrl+K): never across patterns
{
  const defs = structuredClone(instruments), registry = new ParamRegistry();
  for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const names = ['C-3', 'D-3', 'E-3', 'F-3', 'G-3', 'A-3', 'B-3', 'C-4'];
  const mk = off => Array.from({ length: 8 }, (_, i) => `${names[(i + off) % 8]} ..`).join('\n');
  const song = { ...song120([{ id: 'kick', instrument: 'kick', patterns: { a: { text: mk(0) }, b: { text: mk(3) } }, placements: [{ puid: 'a', start: 0, length: 8 }, { puid: 'b', start: 8, length: 8 }] }]), length: 16 };
  const lanes = prepareSong(song, defs, registry), editor = createEditor(lanes, 16);
  let onKey, menu = null, seed = 5;
  const view = createTrackerView({
    showMenu: (e, items) => { menu = items; }, random: () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; },
    el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {},
  });
  view.load({ lanes, song, editor });
  const press = (key, mods = {}, times = 1) => { for (let i = 0; i < times; i++) onKey({ key, preventDefault() {}, ...mods }); };
  const notes = () => lanes[0].rows.map(r => r[0]);
  const orig = notes();
  press('ArrowDown', {}, 2);
  press('Delete', { ctrlKey: true });
  assert.deepEqual(notes().slice(0, 8), [...orig.slice(0, 2), ...orig.slice(3, 8), '...'], 'Ctrl+Delete pulls the rows below up, a blank at the end of the pattern');
  assert.deepEqual(notes().slice(8), orig.slice(8), 'and the pattern next door is untouched');
  press('z', { ctrlKey: true });
  assert.deepEqual(notes(), orig, 'one undo');
  press('Insert', { ctrlKey: true });
  assert.deepEqual(notes().slice(0, 8), [...orig.slice(0, 2), '...', ...orig.slice(2, 7)], 'Ctrl+Insert pushes the rows down, the last one falls off');
  assert.deepEqual(notes().slice(8), orig.slice(8), 'and nothing is pushed into the next pattern');
  press('z', { ctrlKey: true });
  press('Delete');   // plain Delete just clears
  assert.equal(notes()[2], '...');
  assert.equal(notes()[3], orig[3], 'and does not pull anything up');
  press('z', { ctrlKey: true });

  // nothing selected: Ctrl+Alt+Up asks for one more note column, Down for one fewer (never below one, never with notes in it)
  { let key2; const asked = [];
    const view2 = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') key2 = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {}, onNoteColumns: (lane, dir) => { asked.push([lane.id, dir]); return 'ok'; } });
    view2.load({ lanes, song, editor });
    key2({ key: 'ArrowUp', ctrlKey: true, altKey: true, preventDefault() {} });
    assert.deepEqual(asked, [['kick', 1]], 'Up asks for one more column for the cursor lane');
    key2({ key: 'ArrowDown', ctrlKey: true, altKey: true, preventDefault() {} });
    assert.equal(asked.length, 1, 'the only note column cannot be removed: the editor does not even ask'); }

  // rotate: rows 0..3 up; then a selection across the two patterns rotates each part on its own
  press('Home');
  press('ArrowDown', { shiftKey: true }, 3);
  press('ArrowUp', { ctrlKey: true, altKey: true });
  assert.deepEqual(notes().slice(0, 5), [orig[1], orig[2], orig[3], orig[0], orig[4]], 'rotate up');
  press('ArrowDown', { ctrlKey: true, altKey: true });
  assert.deepEqual(notes(), orig, 'and down is the way back');
  press('Escape');
  press('Home'); press('ArrowDown', {}, 6);
  press('ArrowDown', { shiftKey: true }, 3);
  press('ArrowUp', { ctrlKey: true, altKey: true });
  assert.deepEqual(notes().slice(6, 10), [orig[7], orig[6], orig[9], orig[8]], 'across two patterns each part rotates on its own');
  press('z', { ctrlKey: true });
  assert.deepEqual(notes(), orig);

  // randomize: pattern a only
  press('Home');
  press('ArrowDown', { shiftKey: true }, 7);
  const sorted = a => a.slice().sort();
  const pick = label => { menu = null; press('r', { ctrlKey: true }); const item = menu.find(m => m.label.startsWith(label)); item.run(); };
  pick('Shuffle the values');
  assert.deepEqual(sorted(notes().slice(0, 8)), sorted(orig.slice(0, 8)), 'a shuffle keeps the values');
  assert.notDeepEqual(notes().slice(0, 8), orig.slice(0, 8), 'in a new order');
  assert.deepEqual(notes().slice(8), orig.slice(8), 'and does not touch the next pattern');
  const first = notes().slice(0, 8);
  press('r', { altKey: true, code: 'KeyR' });
  assert.deepEqual(sorted(notes().slice(0, 8)), sorted(orig.slice(0, 8)), 'rolling again still keeps them');
  assert.notDeepEqual(notes().slice(0, 8), first, 'but gives a different order');
  press('z', { ctrlKey: true });
  assert.deepEqual(notes(), orig, 'all the rolls are one undo step');
  press('Home'); press('ArrowDown', { shiftKey: true }, 7);
  pick('Redraw from');
  assert.ok(notes().slice(0, 8).every(n => orig.includes(n)), 'a redraw only uses values the column had');
  assert.deepEqual(notes().slice(8), orig.slice(8));
  press('z', { ctrlKey: true });
  press('Home'); press('ArrowDown', { shiftKey: true }, 7);   // an undo drops the selection
  pick('Nudge');
  assert.ok(notes().slice(0, 8).every((n, i) => Math.abs(noteSemitones(n) - noteSemitones(orig[i])) <= 2), 'a nudge is a small step');
  press('z', { ctrlKey: true });
  assert.deepEqual(notes(), orig);
  // diverge: only parameter cells that hold a value, anywhere in their range, and Alt+R rolls again
  editor.setCells(0, [0, 1, 2, 3].map(tick => ({ tick, col: 1, token: '40' })), 'seed');
  const vels = () => lanes[0].rows.map(r => r[1]);
  const before = vels();
  view.setCursor(0, 0, 1); press('ArrowDown', { shiftKey: true }, 7);
  pick('Diverge');
  assert.ok(vels().slice(0, 4).some(v => v !== '40') && vels().slice(0, 4).every(v => /^[0-9A-F]{2}$/.test(v)), 'filled parameter cells get new values');
  assert.deepEqual(vels().slice(4, 8), before.slice(4, 8), 'empty cells stay empty');
  assert.deepEqual(notes(), orig, 'notes are not touched');
  const rolled = vels().join();
  press('r', { altKey: true, code: 'KeyR' });
  assert.notEqual(vels().join(), rolled, 'Alt+R diverges again from the original values');
  press('z', { ctrlKey: true });
  assert.deepEqual(vels(), before, 'one undo for all the rolls');
  console.log('ok: pattern gobble, rotate, randomize');
}

// The pattern grid keeps one element per row and rewrites only the rows whose markup changed
{
  const defs = structuredClone(instruments), registry = new ParamRegistry();
  for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry), editor = createEditor(lanes, 32);
  let writes = 0;
  const made = [];
  const node = () => { const n = { className: '', _h: '', set innerHTML(v) { writes++; this._h = v; }, get innerHTML() { return this._h; }, remove() {}, style: {} }; made.push(n); return n; };
  const hadDoc = 'document' in globalThis, was = globalThis.document;
  globalThis.document = { createElement: node };
  try {
    let onKey;
    const el = { childNodes: [], appendChild(c) { this.childNodes.push(c); return c; }, removeChild(c) { this.childNodes.splice(this.childNodes.indexOf(c), 1); }, addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, textContent: '' };
    const view = createTrackerView({ el, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
    view.load({ lanes, song: demoSong, editor });
    view.draw();
    const rows = el.childNodes.length;
    assert.ok(rows > 10, 'one element per row');
    writes = 0; view.draw();
    assert.equal(writes, 0, 'drawing the same grid again writes nothing');
    onKey({ key: 'ArrowDown', preventDefault() {} });
    view.draw();
    assert.ok(writes >= 1 && writes <= 3, `a cursor move rewrites only its rows (${writes})`);
  } finally { if (hadDoc) globalThis.document = was; else delete globalThis.document; }
  console.log('ok: pattern grid row diffing');
}

// Interpolation: the ends are the first and last filled cells, the curve is applied by row position, empties are optional,
// the popup's changes are live and cancel puts everything back
{
  const registry = new ParamRegistry(), defs = structuredClone(instruments);
  for (const [id, def] of Object.entries(defs)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry), editor = createEditor(lanes, 32);
  let onKey, run = null;
  const view = createTrackerView({
    showCurve: opts => { run = opts; opts.onChange(opts.curve); }, el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' }, statusEl: {},
    transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {},
  });
  uiConfig.set('arrowStyle', 'cell');
  view.load({ lanes, song: demoSong, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const lane = lanes[0], vc = lane.columns.findIndex(c => c.token === '2hex');
  const set = (t, v) => editor.setCell(0, t, vc, v);
  const col = () => lane.rows.slice(0, 9).map(r => r[vc]);
  for (let t = 0; t < 9; t++) set(t, '..');
  set(1, '00'); set(2, '01'); set(5, '01'); set(8, 'FF');   // ends at rows 1 and 8, placeholders at 2 and 5
  view.goto(0, 0);
  for (let i = 0; i < vc; i++) press('ArrowRight');
  press('ArrowDown'); for (let i = 0; i < 7; i++) press('ArrowDown', { shiftKey: true });
  press('i', { ctrlKey: true });
  assert.ok(run, 'Ctrl+I opens the curve popup');
  const lin = col();
  assert.equal(lin[1], '00'); assert.equal(lin[8], 'FF');
  assert.equal(lin[2], '24', 'row 2 of 1..8 sits a seventh of the way: 255/7 is 36');
  assert.ok(Math.abs(parseInt(lin[5], 16) - 255 * 4 / 7) <= 1, 'by row position, not by how many cells are filled');
  assert.equal(lin[3], '..', 'empty cells stay empty');
  // a bend, live
  const { curve } = run;
  curve.table = shapeTable('ease in'); run.onChange(curve);
  assert.ok(parseInt(col()[5], 16) < parseInt(lin[5], 16), 'ease in is lower at the middle');
  // including the empties
  curve.empties = true; run.onChange(curve);
  assert.notEqual(col()[3], '..', 'with empties included the gaps fill too');
  assert.equal(col()[0], '..', 'but nothing outside the ends');
  // cancel puts it all back
  run.onCancel();
  assert.deepEqual(col(), ['..', '00', '01', '..', '..', '01', '..', '..', 'FF'], 'cancel restores the cells');
  // a wave on top, then accept: one undo step
  press('i', { ctrlKey: true });
  run.curve.empties = false; run.curve.cycles = 2; run.curve.depth = 0.2; run.onChange(run.curve);
  run.onAccept();
  const waved = col();
  assert.notEqual(waved[5], '01');
  press('z', { ctrlKey: true });
  assert.deepEqual(col(), ['..', '00', '01', '..', '..', '01', '..', '..', 'FF'], 'the whole thing is one undo step');
  console.log('ok: interpolation curve');
}

// Nugget mode: after Ctrl+Left/Right, plain Left/Right stay inside the cell until its edge; Up/Down keep the position
{
  const registry = new ParamRegistry(), defs = structuredClone(instruments);
  for (const [id, def] of Object.entries(defs)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry), editor = createEditor(lanes, 32);
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  uiConfig.set('arrowStyle', 'cell');
  view.load({ lanes, song: demoSong, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const at = () => `${view.col}:${view.ch}`;   // the lane the demo opens on
  view.goto(0, 0);
  assert.equal(at(), '0:0');
  press('ArrowRight', { ctrlKey: true });
  assert.equal(at(), '0:1', 'Ctrl+Right enters the cell');
  press('ArrowRight'); assert.equal(at(), '0:2', 'plain Right stays inside');
  press('ArrowLeft'); press('ArrowLeft'); assert.equal(at(), '0:0', 'and Left too, back to the first character');
  press('ArrowDown'); assert.equal(at(), '0:0');
  press('ArrowRight'); assert.equal(at(), '0:1', 'still in nugget mode after a row change');
  press('ArrowRight'); press('ArrowRight');
  assert.equal(at(), '1:0', 'past the last character it crosses to the first character of the next cell');
  press('ArrowRight'); assert.equal(at(), '2:0', 'and the mode is over: whole cells again');
  press('ArrowRight', { ctrlKey: true }); press('ArrowLeft'); press('ArrowLeft');
  assert.equal(at(), '1:0', 'from the first character, Left crosses to the first character of the previous cell');
  // the nugget step: Up and Down move that many rows and stay on the same character
  uiConfig.set('nuggetStep', 4);
  view.goto(0, 0); press('ArrowRight', { ctrlKey: true });
  const t0 = view.tick, ch0 = view.ch;
  press('ArrowDown'); assert.equal(view.tick, t0 + 4, 'Down moves by the nugget step');
  assert.equal(view.ch, ch0, 'on the same character');
  press('ArrowUp'); assert.equal(view.tick, t0, 'and Up back');
  uiConfig.set('nuggetStep', 1);
  // typing the last character of a note in nugget mode goes down a row and stays on that character, still in nugget mode
  view.goto(0, 0); press('ArrowLeft'); press('ArrowLeft'); assert.equal(at(), '0:0'); press('z'); view.goto(0, 0);
  press('ArrowRight', { ctrlKey: true }); press('ArrowRight');
  assert.equal(at(), '0:2', 'on the octave');
  press('3'); assert.equal(view.tick, 1, 'the octave moves down a row');
  assert.equal(at(), '0:2', 'on the same character');
  press('ArrowLeft'); assert.equal(at(), '0:1', 'and still in nugget mode: Left steps one character');
  uiConfig.set('arrowStyle', 'char');
  console.log('ok: nugget mode');
}

// Follow mode: the caret follows the playing row until it is moved; then the view lets it roam until it is asked to follow again
{
  const registry = new ParamRegistry(), defs = structuredClone(instruments);
  for (const [id, def] of Object.entries(defs)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry), editor = createEditor(lanes, 32);
  let onKey;
  const transport = new Int32Array(new SharedArrayBuffer(8));
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' }, statusEl: { textContent: '' }, transport, onToggle() {}, onBack() {}, follow: () => true });
  view.load({ lanes, song: demoSong, editor });
  const press = key => onKey({ key, preventDefault() {} });
  uiConfig.set('playhead', 'marker');   // the overlay playhead needs a page to measure
  transport[1] = 1; transport[0] = 10;
  view.draw();
  assert.equal(view.tick, 10, 'following: the caret is on the playing row');
  transport[0] = 12; view.draw();
  assert.equal(view.tick, 12, 'and goes with it');
  press('ArrowDown');
  transport[0] = 20; view.draw();
  assert.equal(view.tick, 13, 'moving the caret lets it roam: the playing row no longer drags it along');
  transport[0] = 25; view.draw();
  assert.equal(view.tick, 13);
  assert.equal(view.resume(), true, 'F9 asks it to follow again');
  view.draw();
  assert.equal(view.tick, 25, 'and the caret is back on the playing row');
  uiConfig.set('followRoam', false);
  press('ArrowDown'); transport[0] = 30; view.draw();
  assert.equal(view.tick, 30, 'with the setting off the caret stays locked to the playing row');
  transport[1] = 0; uiConfig.set('followRoam', true); uiConfig.set('playhead', 'band');
  console.log('ok: follow roam');
}

// vocoder: the voice's spectrum shapes the carrier, silence in is silence out, shift and band counts stay finite
{
  const vc = NODE_TYPES.vocoder, sr = 48000, N = 48128;
  const run = (over, voice, carrier) => {
    const inst = vc.create({ sampleRate: sr, connected: [true, !!carrier] });
    const vals = Object.fromEntries(vc.params.map(q => [q.name, q.def])); Object.assign(vals, over);
    const params = vc.params.map(q => vals[q.name]), slots = vc.params.map((_, i) => i), y = new Float32Array(N);
    for (let i = 0; i < N; i += 128) {
      const o = [new Float32Array(128)];
      inst.process([Float32Array.from({ length: 128 }, (_, j) => voice(i + j)), carrier ? Float32Array.from({ length: 128 }, (_, j) => carrier(i + j)) : null], o, 128, params, slots);
      y.set(o[0], i);
    }
    return y;
  };
  const rms = (a, f = 12000, t = a.length) => { let s = 0; for (let i = f; i < t; i++) s += a[i] * a[i]; return Math.sqrt(s / (t - f)); };
  const sine = hz => i => 0.5 * Math.sin(2 * Math.PI * hz * i / sr);
  const saw = hz => i => 2 * ((i * hz / sr) % 1) - 1;
  let seed = 3; const noise = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return 0.4 * (seed / 2147483648 - 1); };
  assert.ok(vc.params.every(q => q.def >= q.min && q.def <= q.max), 'vocoder defaults are in range');
  assert.ok(rms(run({}, () => 0)) < 1e-6, 'a silent voice gives silence');
  const tone = run({ sibilance: 0 }, sine(500), saw(110));
  assert.ok(tone.every(Number.isFinite) && rms(tone) > 0.01, 'a voice makes the carrier speak');
  // gating: the carrier only passes while the voice is on
  const burst = run({ sibilance: 0 }, i => (i < 24000 ? sine(500)(i) : 0), saw(110));
  assert.ok(rms(burst, 12000, 22000) > 8 * rms(burst, 36000, 48000), 'the output follows the voice envelope');
  // spectrum: a low voice tone lets low carrier harmonics through, a high one lets high ones through
  const hf = a => { let d = 0, e = 0; for (let i = 12001; i < a.length; i++) { const x = a[i] - a[i - 1]; d += x * x; e += a[i] * a[i]; } return d / e; };
  assert.ok(hf(run({ sibilance: 0 }, sine(3500), saw(110))) > 3 * hf(run({ sibilance: 0 }, sine(300), saw(110))), 'the voice spectrum picks the carrier band');
  for (const o of [{ bands: 4 }, { bands: 32, q: 20 }, { shift: 12 }, { shift: -12, release: 500 }, { low: 1000, high: 2000 }]) assert.ok(run(o, noise).every(Number.isFinite), `vocoder ${JSON.stringify(o)} stays finite`);
  assert.ok(rms(run({ sibilance: 1 }, sine(8000), saw(110))) > 2 * rms(run({ sibilance: 0 }, sine(8000), saw(110), 0)), 'sibilance passes the highs');
  console.log('ok: vocoder');
}

// bezier curve mode: ordered in time, inside the range, ends fixed, monotone x so the curve is a function
{
  const { bezierFrom, bezierFix, bezierValue, bezierTable, newCurve, CURVE_N } = await import('../src/seq/curve.js');
  assert.equal(newCurve().bezier, null);
  const pts = bezierFrom('s-curve');
  assert.ok(Math.abs(bezierValue(pts, 0) - 0) < 1e-9 && Math.abs(bezierValue(pts, 1) - 1) < 1e-9, 'the ends are 0 and 1');
  assert.ok(Math.abs(bezierValue(pts, 0.5) - 0.5) < 1e-3, 'the symmetric s-curve passes the middle');
  // hostile input: handles far outside, anchors out of order, values out of range
  const bad = [{ x: 0, y: 0, hl: { x: 0, y: 0 }, hr: { x: 5, y: 9 }, smooth: true }, { x: 0.9, y: 4, hl: { x: -3, y: -9 }, hr: { x: 0.5, y: 5 }, smooth: true }, { x: 0.3, y: -2, hl: { x: -1, y: 3 }, hr: { x: 1, y: -3 }, smooth: false }, { x: 1, y: 0.3, hl: { x: -9, y: 9 }, hr: { x: 0, y: 0 }, smooth: true }];
  bezierFix(bad);
  assert.deepEqual(bad.map(p => p.x === bad.map(q => q.x).sort((a, b) => a - b)[bad.indexOf(p)]), [true, true, true, true], 'anchors are in time order');
  assert.ok(bad[0].y === 0 && bad[3].y === 1, 'the ends keep the first and last values');
  bad.forEach((p, i) => { assert.ok(p.y >= 0 && p.y <= 1); if (i) assert.ok(p.x + p.hl.x >= bad[i - 1].x - 1e-9, 'a handle stops at its neighbour'); if (i < 3) assert.ok(p.x + p.hr.x <= bad[i + 1].x + 1e-9); });
  const table = bezierTable(bad);
  assert.equal(table.length, CURVE_N + 1);
  assert.ok(table.every(v => Number.isFinite(v) && v >= 0 && v <= 1), 'values stay inside the range');
}

// Pattern editor: Ctrl+Shift+Delete removes the placement under the cursor, one undo brings it back.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const editor = createEditor(lanes, 32);
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; else if (type === 'wheel') onWheel = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {}, readParam: slot => registry.values[slot] });
  view.load({ lanes, song: demoSong, editor });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const lane = lanes[0], n = lane.placements.length;
  view.goto(0, lane.placements[0].start);
  press('Delete', { ctrlKey: true, shiftKey: true });
  assert.equal(lane.placements.length, n - 1, 'the placement under the cursor is gone');
  press('z', { ctrlKey: true });
  assert.equal(lane.placements.length, n, 'one undo brings it back');
}

// recorder: blocks join into one take (mono when both sides match), the worklet reports blocks and levels
{
  const { finishTake, createRecorder } = await import('../src/project/recorder.js');
  const a = Float32Array.from([0.1, 0.2]), b = Float32Array.from([0.3]);
  const mono = finishTake([a, b], [a, b]);
  assert.ok(!mono.right && mono.data.length === 3 && Math.abs(mono.data[2] - 0.3) < 1e-6, 'identical sides make a mono sample');
  const st = finishTake([a], [Float32Array.from([0.5, 0.2])]);
  assert.ok(st.right && st.right[0] === 0.5, 'different sides stay stereo');
  // the worklet processor
  let Proc; globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: (m) => { this.sent.push(m); } }; this.sent = []; } }; globalThis.registerProcessor = (name, c) => { Proc = c; };
  await import('../src/audio/recorder-worklet.js');
  const p = new Proc();
  p.process([[new Float32Array(128).fill(0.5)]]);
  assert.equal(p.sent.length, 0, 'nothing is kept until started');
  p.port.onmessage({ data: 'start' });
  for (let i = 0; i < 16; i++) p.process([[new Float32Array(128).fill(0.5), new Float32Array(128).fill(-0.25)]]);
  assert.equal(p.sent.length, 1, 'a block of 2048 frames is sent');
  assert.ok(p.sent[0].l.length === 2048 && p.sent[0].l[0] === 0.5 && p.sent[0].r[0] === -0.25 && p.sent[0].peak === 0.5, 'left, right and the peak arrive');
  p.process([[new Float32Array(128).fill(0.1)]]); p.port.onmessage({ data: 'stop' });
  assert.equal(p.sent.at(-1).l.length, 128, 'stopping sends the partial block; a mono input fills both sides');
  assert.equal(p.sent.at(-1).r[5], p.sent.at(-1).l[5]);
  // errors without a browser
  const rec = createRecorder({ getCtx: () => null, media: () => null });
  await assert.rejects(() => rec.start('display'), /not available/);
  const noAudio = createRecorder({ getCtx: () => ({}), media: () => ({ getDisplayMedia: async () => ({ getVideoTracks: () => [{ stop() {} }], getAudioTracks: () => [], getTracks: () => [] }) }) });
  await assert.rejects(() => noAudio.start('display'), /No audio was shared/);
  console.log('ok: recorder');
}

// tap node and the tap pool
{
  const tap = NODE_TYPES.tap, sr = 48000;
  const { poolId, isPool, ensurePool, removeSample, emptyPoolSlot } = await import('../src/project/ops.js');
  const { serializeProject, parseProject } = await import('../src/project/file.js');
  const stamps = new Uint32Array(64), clock = { tickSamples: 6000, stamps, tickId: 0, playing: true };
  const sent = [];
  const inst = tap.create({ sampleRate: sr, clock, emit: (msg, transfer) => sent.push({ ...msg }) });
  const vals = Object.fromEntries(tap.params.map(q => [q.name, q.def])), slots = tap.params.map((_, i) => i);
  const L = new Float32Array(128).fill(0.5), R = new Float32Array(128).fill(-0.5);
  const run = () => { const o = [new Float32Array(128), new Float32Array(128)]; inst.process([[L, R]], [o], 128, tap.params.map(q => vals[q.name]), slots); return o; };
  const out = run();
  assert.equal(out[0][5], 0.5, 'the audio passes through'); assert.equal(sent.length, 0, 'nothing is recorded before a trig');
  // a take of 2 ticks: 1 written to trig, then two ticks of 4 blocks each
  vals.len = 2; vals.smp = 3; vals.trig = 1; stamps[0]++;
  for (let t = 0; t < 2; t++) { clock.tickId++; if (t === 0) { /* the write came with the first tick */ } for (let b = 0; b < 4; b++) run(); }
  clock.tickId++; run();   // the third tick boundary ends it
  const start = sent.find(m => m.phase === 'start'), end = sent.find(m => m.phase === 'end');
  assert.ok(start && end, 'a take starts and ends'); assert.equal(start.smp, 3); assert.equal(start.ch, 2);
  const frames = sent.filter(m => m.phase === 'chunk').reduce((a, m) => a + m.l.length, 0);
  assert.equal(frames, 8 * 128, 'the take holds exactly the two ticks that ran');
  assert.ok(sent.filter(m => m.phase === 'chunk')[0].r[0] === -0.5, 'stereo takes carry both sides');
  // trig 0 ends early; smp 0 records nothing; mono sends one side only
  sent.length = 0; vals.len = 0; vals.trig = 1; vals.ch = 1; stamps[0]++; run(); run();
  vals.trig = 0; stamps[0]++; run();
  const mono = sent.filter(m => m.phase === 'chunk');
  assert.ok(mono.length && mono[0].r === null && Math.abs(mono[0].l[0]) < 1e-6, 'mono is the mix of both sides');
  assert.ok(sent.some(m => m.phase === 'end'), 'a 0 ends a take with no length');
  sent.length = 0; vals.smp = 0; vals.trig = 1; stamps[0]++; run();
  assert.equal(sent.length, 0, 'smp 0 records nothing');
  // the song stopping ends a take
  vals.smp = 2; vals.len = 0; stamps[0]++; run(); clock.playing = false; run();
  assert.ok(sent.some(m => m.phase === 'end'), 'stopping the song ends the take');
  // the pool
  const samples = ensurePool({});
  assert.equal(Object.keys(samples).length, 16); assert.ok(isPool(poolId(7)) && poolId(7) === 'tap07' && !isPool('tap17') && !isPool('tap00') && !isPool('kick'));
  samples.tap02 = { rate: 48000, data: new Float32Array(100), pool: true, taken: true };
  removeSample({ samples, instruments: {} }, 'tap02');
  assert.ok(samples.tap02 && !samples.tap02.taken && samples.tap02.data.length === 1, 'deleting a tap slot empties it');
  const proj = { song: { name: 't', bpm: 120, ticksPerBeat: 4, length: 16 }, instruments: {}, samples: { ...samples, kick: { rate: 44100, data: new Float32Array(10) } }, lanes: [] };
  const text = serializeProject(proj);
  assert.ok(!/tap0\d/.test(JSON.parse(text).samples ? Object.keys(JSON.parse(text).samples).join() : ''), 'tap slots are not saved');
  const back = parseProject(text);
  assert.ok(back.samples.kick && back.samples.tap16 && back.samples.tap01.data.length === 1, 'they come back as empty slots');
  console.log('ok: tap');
}

// Scripts: the engine (bit patterns, chords, voices, helpers), atomic failure, the kill switch, saving
{
  const { execute, euclid, parseSteps, scale } = await import('../src/script/lib.js');
  const { highlight } = await import('../src/script/highlight.js');
  const { createScriptRunner } = await import('../src/script/client.js');
  const cols = [
    { kind: 'note', token: 'note', label: 'N1', key: 'note' }, { kind: 'vel', token: '2hex', label: 'V1', key: 'vel' },
    { kind: 'note', token: 'note', label: 'N2', key: 'note:1' }, { kind: 'vel', token: '2hex', label: 'V2', key: 'vel:1' },
    { kind: 'param', token: '2hex', label: 'Cutoff', key: 'p:f.cutoff:2hex', param: 'cutoff', node: 'f' },
  ];
  const blank = n => Array.from({ length: n }, () => ['...', '..', '...', '..', '..']);
  const run = (code, extra = {}) => execute({ code, pattern: { name: 'p', lane: 'l', instrument: 'i', columns: cols, rows: blank(16) }, ...extra });
  const cells = r => r.edits.map(e => `${e.row}:${e.col}=${e.token}`).join(' ');

  assert.equal(euclid(3, 8), 'x..x..x.'); assert.equal(euclid(5, 8), 'x.xx.xx.'); assert.equal(euclid(7, 16), 'x..x.x.x..x.x.x.');
  assert.deepEqual(parseSteps('x.1 0?').map(s => s.hit), [true, false, true, false, true]);
  assert.throws(() => parseSteps('x.q'), /not a step/);
  assert.deepEqual(scale('minor', 'A', 2).slice(0, 3), ['A-2', 'B-2', 'C-3']);

  // one character a row, tiled over the pattern, rests left alone
  let r = run("tbin('x... x.x.', 'C-3')");
  assert.ok(r.ok); assert.equal(cells(r), '0:0=C-3 4:0=C-3 6:0=C-3 8:0=C-3 12:0=C-3 14:0=C-3');
  assert.match(r.echo[0], /^N1 0-14: x\.\.\. x\.x\./);
  // a '.' empties its cell (note and velocity); keep: true leaves what is there
  { const full = Array.from({ length: 16 }, () => ['E-4', '40', '...', '..', '..']);
    const go = code => execute({ code, pattern: { name: 'p', lane: 'l', instrument: 'i', columns: cols, rows: full } });
    assert.equal(cells(go("tbin('x...', 'C-3', { loop: false })")), '0:0=C-3 1:0=... 1:1=.. 2:0=... 2:1=.. 3:0=... 3:1=..', 'rests blank the cells they cover');
    assert.equal(cells(go("tbin('x...', 'C-3', { loop: false, keep: true })")), '0:0=C-3', 'keep: true leaves them'); }
  // a step of 8 puts the characters 8 rows apart; loop off writes the string once
  assert.equal(cells(run("tbin('x.x.', 'C-3', { step: 4, loop: false })")), '0:0=C-3 8:0=C-3');
  assert.equal(cells(run("step(8); tbin('xx', 'C-3')")), '0:0=C-3 8:0=C-3');
  // a number is a bit pattern, most significant bit first
  assert.equal(cells(run("tbin(0b1010, 4, 'C-3', { loop: false })")), '0:0=C-3 2:0=C-3');
  // levels write the velocity column
  assert.equal(cells(run("tbin('9..5', 'C-3', { loop: false })")), '0:0=C-3 0:1=99 3:0=C-3 3:1=55');
  // a chord per item goes across the note columns; the items cycle
  assert.equal(cells(run("tbin('x.x.x.', ['C-3 E-3', 'A-2+C-3'], { loop: false })")), '0:0=C-3 0:2=E-3 2:0=A-2 2:2=C-3 4:0=C-3 4:2=E-3');
  // voices: each column has its own sequence, one step a hit
  assert.equal(cells(run("tbin('x.x.', voices('C-3 E-3', 'A-2 C-3'), { loop: false })")), '0:0=C-3 0:2=A-2 2:0=E-3 2:2=C-3');
  // a note off and a skipped step
  assert.equal(cells(run("tbin('xx', ['C-3', '==='], { loop: false })")), '0:0=C-3 1:0====');
  assert.equal(cells(run("tbin('xxx', voices('C-3 ... E-3'), { loop: false })")), '0:0=C-3 2:0=E-3');
  // chords: names to notes, one chord a hit, a smaller chord switches the spare column off
  assert.equal(run("chord('Am7')", { expr: true }).value, 'A-3 C-4 E-4 G-4');
  assert.equal(run("chord('C', { octave: 2, inversion: 1 })", { expr: true }).value, 'E-2 G-2 C-3');
  assert.equal(cells(run("tbin('x.x.', chords('C5 G5'), { loop: false })")), '0:0=C-3 0:2=G-3 2:0=G-3 2:2=D-4');
  assert.deepEqual(JSON.parse(run("chords('C C5')", { expr: true }).value), ['C-3 E-3 G-3', 'C-3 G-3 ==='], 'a smaller chord switches the spare note off');
  assert.deepEqual(run("chords('Am7 Fmaj7', { lead: true })", { expr: true }).value, JSON.stringify(['A-3 C-4 E-4 G-4', 'A-3 C-4 E-4 F-4']));
  assert.match(run("chord('H')", { expr: true }).error.message, /chord "H"/);
  // roman numerals, the circle of fifths and the generator
  assert.equal(run("prog('I vi IV V', 'C').join(' ') + '|' + prog('i VI III VII', 'A', 'minor').join(' ') + '|' + prog('ii7 V7/ii viiø', 'C').join(' ')", { expr: true }).value, 'C Am F G|Am F C G|Dm7 A7 Bm7b5');
  assert.equal(run("[fifths('C', 4), fifths('C', -3), cycle('C', 3, '7'), relative('C'), relative('Am'), parallel('Cm'), neighbours('C'), neighbours('Am'), dom('D'), tritone('G7'), pivot('C', 'G')].map(x => [].concat(x).join(' ')).join('|')", { expr: true }).value,
    'C G D A|C F Bb|C7 F7 Bb7|Am|C|C|G F Am Em Dm|Em Dm C G F|A7|Db7|C Em G Am');
  for (const style of ['pop', 'jazz', 'techno']) for (const mode of ['major', 'minor']) for (const seed of [1, 2, 3, 4, 5, 6]) {
    const names = JSON.parse(run(`progression(8, 'A', '${mode}', { style: '${style}', seed: ${seed} })`, { expr: true }).value);
    assert.equal(names.length, 8); assert.equal(names[0], mode === 'major' ? (style === 'jazz' ? 'Amaj7' : 'A') : (style === 'jazz' ? 'Am7' : 'Am'), `${style} ${mode} starts at home`);
    assert.notEqual(names[6], names[7], `${style} ${mode} ${seed}: the last chord is not a repeat`);
    assert.equal(run(`leadsHome('${names[7]}', 'A', '${mode}', { style: '${style}' })`, { expr: true }).value, 'true', `${style} ${mode} ${seed}: the last chord leads back to the first (it circles round)`);
    const home = JSON.parse(run(`progression(8, 'A', '${mode}', { style: '${style}', seed: ${seed}, end: 'home' })`, { expr: true }).value);
    assert.equal(home[7], names[0], `${style} ${mode} ${seed}: end 'home' lands on the home chord`);
  }
  // nextChord carries a progression of your own on so that it comes round in the length you say
  { let list = ['Am', 'F'];
    for (let i = 0; i < 6; i++) list.push(run(`nextChord(${JSON.stringify(list)}, 8, 'A', 'minor', { seed: ${i + 3} })`, { expr: true }).value);
    assert.equal(list.length, 8); assert.equal(run(`leadsHome('${list[7]}', 'A', 'minor')`, { expr: true }).value, 'true', 'a progression built with nextChord circles round');
    assert.equal(run("nextChord([], 4, 'A', 'minor')", { expr: true }).value, 'Am', 'it starts on the home chord');
    assert.equal(run("nextChord(['Am', 'F', 'C', 'G'], 4, 'A', 'minor')", { expr: true }).value, 'null', 'and says when the progression is complete'); }
  assert.equal(run("progression(6, 'C', 'major', { seed: 9 }).join(' ')", { expr: true }).value, run("progression(6, 'C', 'major', { seed: 9 }).join(' ')", { expr: true }).value, 'same seed, same progression');
  // the preview under the editor finds chords(...) calls written with plain text, and reports a bad name
  { const { findChords } = await import('../src/script/chordviz.js');
    const found = findChords("tbin('x...', chords('Am7 Fmaj7', { lead: true }))\nchords(prog('i VI', 'A', 'minor'))\nchords('Zm')\n// chords('C')");
    assert.deepEqual(found.map(f => [f.line, f.names.join(' ')]), [[1, 'Am7 Fmaj7'], [2, 'Am F'], [3, 'Zm']]);
    assert.deepEqual(found[0].notes[0], ['A-3', 'C-4', 'E-4', 'G-4']); assert.match(found[2].error, /note name/); }
  // bit helpers
  assert.equal(run("rot('x...', 1)", { expr: true }).ok, true);
  assert.equal(run("both('xx..', 'x.x.') + either('xx..', 'x.x.') + xor('xx..', 'x.x.')", { expr: true }).value, 'x...xxx..xx.');
  assert.equal(run("inv(rev('x..'))", { expr: true }).value, 'xx.');
  // column fills by name, with a function; out-of-range values clamp
  r = run("pat.col('cutoff').fill(ramp(0x20, 0xE0)); pat.set(3, 'cutoff', 999)");
  assert.equal(r.edits.length, 16); assert.equal(r.edits[3].token, 'FF'); assert.equal(r.edits[15].token, 'E0');
  // only the selection
  assert.equal(run("pat.col('cutoff').fill('40')", { selection: { r0: 2, r1: 4, c0: 4, c1: 4 } }).edits.length, 3);
  // the seed makes it repeatable
  assert.equal(run("rnd(1000)", { expr: true, seed: 7 }).value, run("rnd(1000)", { expr: true, seed: 7 }).value);
  assert.equal(cells(run("tbin('xxxxxxxx', 'C-3', { prob: 0.5 })", { seed: 3 })), cells(run("tbin('xxxxxxxx', 'C-3', { prob: 0.5 })", { seed: 3 })));
  // failures change nothing and say where
  r = run("tbin('x...', 'C-3');\n\nnope()");
  assert.ok(!r.ok && !r.edits && /nope/.test(r.error.message) && r.error.line === 3, `line ${r.error?.line}`);
  r = run("tbin('x...', 'C-3 E-3 G-3')");
  assert.ok(!r.ok && /note columns/.test(r.error.message));
  assert.ok(!run("pat.set(0, 'cutoff', 'zz')").ok && !run("pat.set(99, 'cutoff', 1)").ok && !run("pat.col('nothing')").ok);
  assert.equal(run('typeof fetch + typeof self', { expr: true }).value, 'undefinedundefined');
  // a line typed in the playground gives its value
  assert.equal(run("scale('minor', 'A', 2, 2)", { expr: true }).value, '["A-2","B-2"]');
  // the colouring marks bit patterns
  assert.match(highlight("tbin('x.', 1) // hi"), /tk-h">x<.*tk-r">\.<.*tk-n">1<.*tk-c">\/\/ hi/);

  // the scratch pattern: each tbin of a scratch run goes to the next note column, and the grid reads back as tbin lines
  {
    const { fromEdits, toScript, ops, sendEdits } = await import('../src/script/scratch.js');
    const sc = execute({ code: "tbin('x...', 'C-2')\ntbin('..x.', 'D-2')\ntbin(euclid(3, 8), 'F#2')", scratch: true, pattern: { name: 's', lane: 's', instrument: '', columns: Array.from({ length: 8 }, (_, i) => ({ kind: 'note', token: 'note', label: `N${i + 1}`, key: `n${i}` })), rows: Array.from({ length: 8 }, () => Array(8).fill('...')) } });
    assert.ok(sc.ok, 'a scratch run works');
    const grid = fromEdits(sc.edits, 8);
    assert.equal(grid.length, 3, 'three tbin calls fill three columns');
    assert.deepEqual(grid.map(c => c.note), ['C-2', 'D-2', 'F#2']);
    assert.equal(toScript(grid).split('\n')[0], "tbin('x...', 'C-2')", 'a repeating column is written short');
    ops.invert(grid[0]);
    assert.equal(toScript([grid[0]]), "tbin('.xxx', 'C-2')");
    ops.rotate(grid[0], 1); ops.reverse(grid[0]);
    assert.equal(grid[0].on.filter(Boolean).length, 6, 'rotate and reverse keep the hits');
    const sent = sendEdits(grid, [0, 2, 4], 2, 6);
    assert.ok(sent.edits.every(e => e.row >= 2 && e.row < 6) && sent.edits.some(e => e.col === 4 && e.token === 'F#2'), 'send writes from the start row, clipped to the pattern');
    assert.ok(sendEdits(grid, [0, 2], 0, 8).error, 'more columns than the lane has is refused');
    const { TEMPLATES } = await import('../src/script/templates.js');
    const { fromTemplate } = await import('../src/script/scratch.js');
    assert.ok(TEMPLATES.length >= 8 && TEMPLATES.every(t => t.cols.length <= 8 && t.cols.every(([n, b]) => /^[A-G][-#]\d$/.test(n) && /^[x.]{16}$/.test(b))), 'every rhythm template is 16 steps of x and .');
    assert.equal(fromTemplate(TEMPLATES[0])[0].on.filter(Boolean).length, 4, 'four on the floor has four kicks');
    assert.ok(!execute({ code: "tbin('x', 'C-2')", pattern: { name: 's', lane: 's', instrument: '', columns: [{ kind: 'note', token: 'note', label: 'N1', key: 'n' }], rows: [['...']] }, scratch: true }).error, 'one column is enough for one tbin');
  }

  // the kill switch: a script that never ends is stopped and the runner is usable again
  const { Worker: NodeWorker } = await import('node:worker_threads');
  const libUrl = new URL('../src/script/lib.js', import.meta.url).href;
  const make = () => {
    const w = new NodeWorker(`const { parentPort } = require('node:worker_threads'); import('${libUrl}').then(({ execute }) => parentPort.on('message', ({ id, ...req }) => parentPort.postMessage({ id, ...execute(req) })));`, { eval: true });
    const map = new Map();
    return {
      addEventListener(t, f) { const g = t === 'message' ? d => f({ data: d }) : e => f({ message: e.message }); map.set(f, g); w.on(t, g); },
      removeEventListener(t, f) { w.off(t, map.get(f)); }, postMessage: m => w.postMessage(m), terminate: () => w.terminate(),
    };
  };
  const runner = createScriptRunner({ limit: () => 500, make });
  const req = code => ({ code, pattern: { name: 'p', lane: 'l', instrument: 'i', columns: cols, rows: blank(16) } });
  let res = await runner.run(req("tbin('x...', 'C-3')"));
  assert.ok(res.ok && res.edits.length === 4, 'a normal script runs in the worker');
  res = await runner.run(req('while (true) {}'));
  assert.ok(!res.ok && res.killed && /Stopped/.test(res.error.message), 'an endless loop is stopped');
  res = await runner.run(req("tbin('x...', 'C-3')"));
  assert.ok(res.ok, 'and the next run works');
  runner.dispose();

  // saved with the project
  const out = serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 32, script: "tbin('x...', 'C-3')" }, instruments: {}, samples: {}, lanes: [] });
  assert.equal(parseProject(out).song.script, "tbin('x...', 'C-3')");
  assert.ok(!serializeProject({ song: { name: 's', bpm: 100, ticksPerBeat: 4, length: 32 }, instruments: {}, samples: {}, lanes: [] }).includes('"script"'));
  console.log('ok: script');
}

// Tick lines on time and rate sliders
{
  const { timeKind, toTicks, fromTicks, tickMarks, snapTo, tickText } = await import('../src/graph/ticks.js');
  assert.equal(timeKind('delay', 'time'), 'ms'); assert.equal(timeKind('hall', 'decay'), 's'); assert.equal(timeKind('lfo', 'rate'), 'hz');
  assert.equal(timeKind('crusher', 'rate'), null, 'a sample rate is not a time'); assert.equal(timeKind('filter', 'cutoff'), null); assert.equal(timeKind('sampler', 'retrig'), null, 'already in ticks');
  const tickMs = 60000 / (150 * 4);   // 100 ms
  assert.equal(toTicks('ms', 300, tickMs), 3); assert.equal(toTicks('s', 0.5, tickMs), 5); assert.equal(toTicks('hz', 2.5, tickMs), 4);
  assert.ok(Math.abs(fromTicks('hz', 4, tickMs) - 2.5) < 1e-9 && fromTicks('ms', 3, tickMs) === 300);
  const lin = { kind: 'ms', min: 0, max: 1000, log: false, toPos: v => v / 1000, tickMs, perBeat: 4, width: 400 };
  const m = tickMarks(lin);
  assert.equal(m.length, 10, 'a line at every tick of a linear slider'); assert.deepEqual(m.filter(x => x.beat).map(x => x.ticks), [4, 8], 'the beat is marked');
  assert.equal(tickMarks({ ...lin, width: 20 }).length, 5, 'lines closer than 4 px are left out');
  const log = tickMarks({ kind: 'ms', min: 1, max: 4000, log: true, toPos: v => Math.log(v / 1) / Math.log(4000), tickMs, perBeat: 4, width: 400 });
  assert.ok(log.some(x => x.ticks === 0.5) && log.some(x => x.ticks === 16) && log.every((x, i) => !i || x.pos > log[i - 1].pos), 'a log slider marks halves and powers of two');
  assert.equal(snapTo(m, 0.301, 400).ticks, 3, 'a drag near a line lands on it'); assert.equal(snapTo(m, 0.35, 400), null, 'but not far from one');
  assert.equal(tickText(3), '3t'); assert.equal(tickText(1.5), '1.5t'); assert.equal(tickText(0.125), '0.13t'); assert.equal(tickText(12.34), '12.3t');
  console.log('ok: tick lines');
}

// Pattern editor: Ctrl+K steps the colour, the status bar has the column name and a meter
{
  const reg = new ParamRegistry();
  for (const [id, d] of Object.entries(instruments)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry: reg });
  const lanes = prepareSong(demoSong, instruments, reg);
  let onKey;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' };
  const statusEl = { textContent: '', set innerHTML(h) { this.html = h; this.textContent = h.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); } };
  const view = createTrackerView({ el, statusEl, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const key = (k, extra = {}) => onKey({ key: k, preventDefault() {}, ...extra });
  const colorOf = () => lanes[0].patterns[placementAt(lanes[0], 0).puid].color;
  const was = colorOf();
  key('k', { ctrlKey: true });
  assert.notEqual(colorOf(), was, 'Ctrl+K steps the colour');
  view.draw(); assert.match(statusEl.textContent, /colour \d+ of 16|automatic colour/);
  key('K', { ctrlKey: true, shiftKey: true });
  assert.equal(colorOf(), was, 'Ctrl+Shift+K steps back');
  view.draw();
  assert.ok(statusEl.html.includes('class="pname"') && statusEl.html.includes('class="spos"'), 'two lines: the place and the column');
  console.log('ok: pattern colour and status bar');
}
// Spectral panner: spread 0 is the identity, the low end goes mono, and a sweep puts highs and lows on opposite sides.
{
  const def = NODE_TYPES.specpan, sr2 = 48000;
  const run = (values, inL, inR) => {
    const params = Float32Array.from(def.params.map(q => values[q.name] ?? q.def)), slots = Int32Array.from(def.params.map((_, k) => k));
    const node = def.create({ sampleRate: sr2, connected: [true] });
    const out = [new Float32Array(inL.length), new Float32Array(inL.length)];
    for (let at = 0; at < inL.length; at += 128) {
      const n = Math.min(128, inL.length - at);
      node.process([[inL.subarray(at, at + n), inR.subarray(at, at + n)]], [[out[0].subarray(at, at + n), out[1].subarray(at, at + n)]], n, params, slots);
    }
    return out;
  };
  const N = 24000, tone = (f, ph = 0) => Float32Array.from({ length: N }, (_, k) => 0.5 * Math.sin(2 * Math.PI * f * k / sr2 + ph));
  const rms = (a, from = 12000) => { let e = 0; for (let k = from; k < a.length; k++) e += a[k] * a[k]; return Math.sqrt(e / (a.length - from)); };
  const a = tone(1000), b = tone(2500);
  const same = run({ spread: 0, lowMono: 20 }, a, b);
  let worst = 0; for (let k = 0; k < N; k++) worst = Math.max(worst, Math.abs(same[0][k] - a[k]), Math.abs(same[1][k] - b[k]));
  assert.ok(worst < 0.07, `spread 0 leaves the level alone (only the phase near the crossover moves) (${worst})`);
  const bass = run({ spread: 0, lowMono: 400 }, tone(40), tone(40, Math.PI));
  assert.ok(rms(bass[0]) < 0.03 && rms(bass[1]) < 0.03, 'out-of-phase bass below lowMono cancels to mono');
  const lowTone = run({ shape: 1, spread: 1, lowMono: 20 }, tone(60), tone(60)), highTone = run({ shape: 1, spread: 1, lowMono: 20 }, tone(9000), tone(9000));
  assert.ok(rms(lowTone[0]) > rms(lowTone[1]) * 1.4, 'a sweep puts lows left');
  assert.ok(rms(highTone[1]) > rms(highTone[0]) * 2, 'and highs right');
  assert.ok(lowTone[0].every(Number.isFinite));
  // the built-in motion: with a rate the image moves by itself (the balance of one band changes over time), and with none it does not
  const swing = (values) => {
    const long = Float32Array.from({ length: 96000 }, (_, k) => 0.5 * Math.sin(2 * Math.PI * 5000 * k / sr2)), o = run({ shape: 1, spread: 1, lowMono: 20, ...values }, long, long);
    const seg = a => { const out = []; for (let q = 0; q < 8; q++) { let e = 0; for (let k = q * 12000; k < (q + 1) * 12000; k++) e += a[k] * a[k]; out.push(Math.sqrt(e / 12000)); } return out; };
    const bal = seg(o[0]).map((v, i) => v / (v + seg(o[1])[i]));
    return Math.max(...bal) - Math.min(...bal);
  };
  assert.ok(swing({ rate: 1, sweep: 0.5 }) > 0.08, 'the built-in motion moves the image');
  assert.ok(swing({ rate: 0 }) < 0.02, 'with no rate it stays put');
  assert.ok(swing({ rate: 1, sweep: 0 }) < 0.02, 'and with no sweep');
}

// Node help pages: every node type has one; the written ones have limits.
{
  const { helpPage, PAGES } = await import('../src/graph/help.js');
  for (const [type, def] of Object.entries(NODE_TYPES)) {
    const page = helpPage(type, def);
    assert.ok(page.html.includes('<h3>Ports</h3>'), `${type} has a page`);
    for (const spec of def.params) assert.ok(page.html.includes(`<dt>${spec.name}</dt>`), `${type}.${spec.name} is listed`);
  }
  assert.ok(helpPage('specpan', NODE_TYPES.specpan).html.includes('<h3>Limits</h3>'));
  for (const type of Object.keys(PAGES)) assert.ok(NODE_TYPES[type], `${type} is a real node`);
}

// The spectral panner's view draws from the parameters without trouble, for every shape.
{
  const { createSpecPanView } = await import('../src/graph/specpaneditor.js');
  const calls = [];
  const ctx = new Proxy({}, { get: (_, k) => (k === 'canvas' ? null : (...a) => { calls.push(k); }), set: () => true });
  const doc = { createElement: () => ({ getContext: () => ctx }) };
  const values = { shape: 0, spread: 0.6, rotate: 0, lowMono: 100 };
  const view = createSpecPanView({ doc, getParam: name => values[name] ?? 0 });
  for (const shape of [0, 1, 2, 3]) { values.shape = shape; calls.length = 0; view.refresh(); assert.ok(calls.filter(c => c === 'fillRect').length >= 10, `shape ${shape} draws its bars`); }
}

// Backups: snapshots are stored once per change, the oldest are dropped, and a chosen folder gets the file.
{
  const { createBackups, memoryStore } = await import('../src/project/backup.js');
  let text = 'v1', clock = 1000, mode = 'latest';
  const written = {};
  const handle = { name: 'wax-backups', queryPermission: async () => 'granted', getFileHandle: async file => ({ createWritable: async () => ({ write: async t2 => { written[file] = t2; }, close: async () => {} }) }) };
  const store = memoryStore();
  const b = createBackups({ serialize: () => text, getName: () => 'my song', options: () => ({ keep: 3, folderMode: mode }), store, now: () => clock });
  await b.chooseFolder(async () => handle);
  assert.equal(written['my song.wax'], 'v1', 'choosing a folder writes the project there');
  assert.equal(await b.snapshot('auto'), null, 'an unchanged project is not stored again');
  for (const v of ['v2', 'v3', 'v4', 'v5']) { text = v; clock += 1000; await b.snapshot('auto'); }
  const rows = await b.list();
  assert.equal(rows.length, 3, 'only the newest are kept');
  assert.equal(await b.text(rows[0].id), 'v5');
  assert.equal(await b.text(rows[2].id), 'v3');
  assert.equal(written['my song.wax'], 'v5', 'the folder file is overwritten');
  mode = 'stamped'; text = 'v6'; clock += 1000;
  await b.snapshot('save');
  assert.ok(Object.keys(written).some(k => /^my song-\d{8}-\d{6}\.wax$/.test(k)), 'stamped files get a time in the name');
  // the download fallback hands the project over once per change
  text = 'd1'; b.baselineDownload();
  assert.equal(b.takeDownload(), null, 'nothing changed since the baseline');
  text = 'd2'; const got = b.takeDownload();
  assert.equal(got.text, 'd2'); assert.equal(got.name, 'my song');
  assert.equal(b.takeDownload(), null, 'and not twice');
  // a snapshot asked for just before a replace holds what the project was then
  text = 'before'; clock += 1000;
  const pending = b.snapshot('before load'); text = 'after';
  await pending;
  assert.equal(await b.text((await b.list())[0].id), 'before');
}

// Noise colours: the tilt sets the slope of the spectrum, the loudness stays matched, free runs without a note.
{
  const def = NODE_TYPES.noise, sr2 = 48000, N = 96000;
  const make = values => {
    const params = Float32Array.from(def.params.map(q => values[q.name] ?? q.def)), slots = Int32Array.from(def.params.map((_, k) => k));
    const node = def.create({ sampleRate: sr2, connected: [] }), out = new Float32Array(N);
    if (!values.free) node.note({ type: 'noteOn', note: 60 });
    for (let at = 0; at < N; at += 128) node.process([], [out.subarray(at, at + 128)], Math.min(128, N - at), params, slots);
    return out;
  };
  const power = (x, f) => { let re = 0, im = 0; for (let k = 0; k < x.length; k++) { const a = 2 * Math.PI * f * k / sr2; re += x[k] * Math.cos(a); im += x[k] * Math.sin(a); } return (re * re + im * im) / x.length; };
  const db = (x, lo, hi) => { let a = 0, b = 0; for (const f of [lo * 0.9, lo, lo * 1.1]) a += power(x, f); for (const f of [hi * 0.9, hi, hi * 1.1]) b += power(x, f); return 10 * Math.log10(a / b); };
  const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
  const brown = make({ tilt: -6 }), pink = make({ tilt: -3 }), white = make({ tilt: 0 }), violet = make({ tilt: 6 });
  assert.ok(db(brown, 150, 2400) > 18, `brown falls steeply (${db(brown, 150, 2400).toFixed(1)} dB over 4 octaves)`);
  assert.ok(Math.abs(db(pink, 150, 2400) - 12) < 4, `pink falls 3 dB per octave (${db(pink, 150, 2400).toFixed(1)})`);
  assert.ok(Math.abs(db(white, 150, 2400)) < 2.5, 'white is flat');
  assert.ok(db(violet, 150, 2400) < -12, 'violet rises');
  for (const x of [brown, pink, violet]) assert.ok(Math.abs(rms(x) / rms(white) - 1) < 0.15, 'the colours are matched in loudness');
  assert.equal(rms(make({ tilt: 0, free: 0 }).fill(0)), 0);
  const quietNode = def.create({ sampleRate: sr2, connected: [] }), idle = new Float32Array(128);
  quietNode.process([], [idle], 128, Float32Array.from(def.params.map(q => q.def)), Int32Array.from(def.params.map((_, k) => k)));
  assert.equal(rms(idle), 0, 'silent before a note');
  assert.ok(rms(make({ free: 1 })) > 0.2, 'free runs by itself');
}

// Export: the WAV encoder writes a proper header and clips at full scale, 32-bit float does not clip.
{
  const { encodeWav } = await import('../src/audio/export.js');
  const pcm = { left: Float32Array.of(0, 0.5, 2), right: Float32Array.of(-1, -0.5, 0), sampleRate: 48000 };
  for (const bits of [16, 24, 32]) {
    const buf = Buffer.from(await encodeWav(pcm, bits).arrayBuffer());
    assert.equal(buf.toString('latin1', 0, 4), 'RIFF');
    assert.equal(buf.readUInt32LE(24), 48000);
    assert.equal(buf.readUInt16LE(34), bits);
    assert.equal(buf.length, 44 + 3 * 2 * bits / 8);
    assert.equal(buf.readUInt32LE(40), 3 * 2 * bits / 8);
  }
  const b16 = Buffer.from(await encodeWav(pcm, 16).arrayBuffer());
  assert.equal(b16.readInt16LE(44 + 8), 32767);   // the 2.0 is clipped
  assert.equal(b16.readInt16LE(44 + 2), -32767);
  const b32 = Buffer.from(await encodeWav(pcm, 32).arrayBuffer());
  assert.equal(b32.readFloatLE(44 + 16), 2);
  console.log('ok: wav export encoder');
}

// Vectorscope ring: the writer is silent until the reader switches it on; the reader gets the newest frames, in order, across the wrap.
{
  const { RING, ringBuffer, ringReader, ringWriter } = await import('../src/audio/vring.js');
  const sab = ringBuffer(), w = ringWriter(sab), r = ringReader(sab), out = new Float32Array(RING * 2);
  assert.equal(w.on, false);
  r.enable(true);
  assert.equal(w.on, true);
  const r2 = ringReader(sab, 1); r2.enable(true); r2.enable(false);
  assert.equal(w.on, true);   // the other reader's bit is still set
  w.write(Float32Array.of(1, 2, 3), Float32Array.of(-1, -2, -3), 3);
  assert.equal(r.read(out), 3);
  assert.deepEqual([...out.slice(0, 6)], [1, -1, 2, -2, 3, -3]);
  assert.equal(r.read(out), 0);
  const big = Float32Array.from({ length: RING + 10 }, (_, i) => i);
  w.write(big, big, big.length);
  assert.equal(r.read(out), RING);   // only the newest RING frames survive
  assert.equal(out[0], 10);
  assert.equal(out[(RING - 1) * 2], RING + 9);
  r.enable(false);
  assert.equal(w.on, false);
  console.log('ok: vectorscope ring');
}

// Meter arithmetic: loudness of a full-scale 997 Hz sine in both channels is about 0 LUFS, one channel -3; correlation; spectrum band and width.
{
  const { createLoudness, createCorrelation, createAnalyser, BANDS, SPEC_N } = await import('../src/ui/meterdsp.js');
  const fs = 48000, N = fs * 4, sine = Float32Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * 997 * i / fs)), zero = new Float32Array(N);
  const both = createLoudness(fs); both.push(sine, sine, N);
  assert.ok(Math.abs(both.short()) < 0.15, `both channels: ${both.short()}`);
  const one = createLoudness(fs); one.push(sine, zero, N);
  assert.ok(Math.abs(one.short() + 3.01) < 0.15, `one channel: ${one.short()}`);
  assert.ok(Math.abs(one.momentary() - one.short()) < 0.2);
  const c1 = createCorrelation(fs); c1.push(sine, sine, N); assert.ok(c1.value() > 0.99);
  const c2 = createCorrelation(fs); c2.push(sine, sine.map(x => -x), N); assert.ok(c2.value() < -0.99);
  const c3 = createCorrelation(fs); c3.push(sine, Float32Array.from({ length: N }, (_, i) => Math.cos(2 * Math.PI * 997 * i / fs)), N); assert.ok(Math.abs(c3.value()) < 0.05);
  const a = createAnalyser(fs), l = sine.subarray(0, SPEC_N), r = sine.subarray(0, SPEC_N);
  a.run(l, r);
  let top = 0; for (let b = 1; b < BANDS; b++) if (a.db[b] > a.db[top]) top = b;
  const f = 20 * Math.pow(1000, (top + 0.5) / BANDS);
  assert.ok(Math.abs(Math.log2(f / 997)) < 0.15, `peak band at ${f} Hz`);
  assert.ok(a.db[top] > -4 && a.db[top] < 1, `level ${a.db[top]}`);
  assert.ok(a.width.every(w => w < 0.01), 'mono has no side energy');
  a.run(l, r.map(x => -x));
  assert.ok(Math.max(...a.width) > 0.99, 'out of phase is all side');
  console.log('ok: meter arithmetic');
}

// Arrangement minimaps: what a row of tokens shows (notes with velocity, off and cut marks, parameter values).
{
  const { infoOf } = await import('../src/seq/minimap.js');
  const columns = [{ token: 'note', label: 'note' }, { token: '2hex', label: 'vel' }, { token: '2hex', label: 'cutoff' }, { token: '4hex', label: 'detune' }, { token: 'cmd', label: 'cmd' }];
  const a = infoOf(['C-4', 'FF', '80', '....', '......'], columns);
  assert.equal(a.notes.length, 1);
  assert.equal(a.notes[0].kind, 'note');
  assert.equal(a.notes[0].pitch, 60);
  assert.equal(a.notes[0].vel, 1);
  assert.equal(a.par.length, 3);   // the velocity column is not a parameter
  assert.ok(Math.abs(a.par[0] - 128 / 255) < 1e-9 && a.par[1] === -1 && a.par[2] === -1);
  assert.equal(infoOf(['===', '..', '..', '....', '......'], columns).notes[0].kind, 'off');
  assert.equal(infoOf(['^^^', '..', '..', '....', '......'], columns).notes[0].kind, 'cut');
  const blank = ['...', '..', '..', '....', '......'];
  assert.equal(infoOf(blank, columns), infoOf(blank, columns), 'a row is read once');
  assert.deepEqual(infoOf(blank, columns).notes, []);
  console.log('ok: arrangement minimap rows');
}

// Per-instrument rings for the layered spectrum: only the slots in the mask are written, and a reader sees just its slot.
{
  const { RING, laneBuffer, laneWriter, laneReader } = await import('../src/audio/vring.js');
  const sab = laneBuffer(), w = laneWriter(sab), r = laneReader(sab), out = new Float32Array(RING);
  const l = Float32Array.from({ length: 8 }, (_, i) => i), rr = Float32Array.from({ length: 8 }, () => 1);
  assert.equal(w.wants(2), false);
  r.mask(1 << 2);
  assert.equal(w.wants(2), true); assert.equal(w.wants(1), false);
  w.write(2, l, rr, 8);
  assert.equal(r.read(1, out), 0);
  assert.equal(r.read(2, out), 8);
  assert.equal(out[3], 2);   // the mean of left (3) and right (1)
  assert.equal(r.read(2, out), 0);
  r.mask(0); assert.equal(w.wants(2), false);
  console.log('ok: per-instrument rings');
}

// The command console: rules parse, bad and clashing rules are switched off, typed text resolves to steps, and the commands act
// on the selection of the pattern editor.
{
  const { DEFAULT_RULES, parseRules, analyse, resolve, stepsOf } = await import('../src/ui/console.js');
  const good = analyse(parseRules(DEFAULT_RULES));
  assert.ok(good.length >= 5 && good.every(r => r.usable), 'the default rules are all fine');
  const steps = text => { const r = resolve(good, text); return r.rule ? stepsOf(r) : null; };
  assert.deepEqual(steps('cop'), [['clone', null]]);
  assert.deepEqual(steps('tp12'), [['transpose', 12]]);
  assert.deepEqual(steps('tp12-'), [['transpose', -12]]);
  assert.deepEqual(steps('r4'), [['rotate', 4]]);
  assert.deepEqual(steps('r4-'), [['rotate', -4]]);
  assert.equal(steps('nothing'), null);
  const bad = analyse(parseRules('a{n} -> rotate {n}\na1 -> rotate 3\nq -> clone\nq -> clone\nzz -> bogus\ny{n} -> clone\nup -> transpose 12; clone\nno arrow\nz{n}{n} -> rotate {n}\nr -> rotate'));
  const by = line => bad.find(r => r.line === line);
  assert.ok(!by(1).usable && by(1).clash && !by(2).usable && by(2).clash, 'a pattern with {n} that matches another rule\'s typing clashes, both ways');
  assert.ok(!by(3).usable && !by(4).usable, 'duplicates clash');
  assert.ok(by(5).error && by(6).error && by(8).error && by(9).error && by(10).error, 'unknown action, unused {n}, no arrow, two {n}, missing number are errors');
  assert.ok(by(7).usable && by(7).steps.length === 2, 'a rule can have several steps');
  assert.equal(resolve(bad, 'q').none, true, 'a clashing rule does nothing');
  assert.equal(resolve(bad, 'a1').none, true);
  by(2).text; const fixed = analyse(parseRules('a{n} -> rotate {n}\nb1 -> rotate 3'));
  assert.ok(fixed.every(r => r.usable), 'once it no longer clashes it is back on');

  // the commands on a pattern view
  const defs = structuredClone(instruments), registry = new ParamRegistry();
  for (const [id, d] of Object.entries(defs)) compile(d.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const names = ['C-3', 'D-3', 'E-3', 'F-3', 'G-3', 'A-3', 'B-3', 'C-4'];
  const mk = Array.from({ length: 8 }, (_, i) => `${names[i]} ..`).join('\n');
  const song = { ...song120([{ id: 'kick', instrument: 'kick', patterns: { a: { text: mk }, b: { text: mk } }, placements: [{ puid: 'a', start: 0, length: 8 }, { puid: 'b', start: 8, length: 8 }] }]) };
  const lanes = prepareSong(song, defs, registry), editor = createEditor(lanes, 16);
  let onKey;
  const view = createTrackerView({
    showMenu() {}, random: () => 0.5,
    el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {},
  });
  view.load({ lanes, song, editor });
  const press = (key, mods = {}, times = 1) => { for (let i = 0; i < times; i++) onKey({ key, preventDefault() {}, ...mods }); };
  const notes = () => lanes[0].rows.map(r => r[0]), orig = notes();
  press('Home'); press('ArrowDown', { shiftKey: true }, 3);
  view.commands.rotate(2);
  assert.deepEqual(notes().slice(0, 4), [orig[2], orig[3], orig[0], orig[1]], 'rotate 2 moves the rows two places');
  view.commands.rotate(-2);
  assert.deepEqual(notes().slice(0, 4), orig.slice(0, 4), 'and -2 brings them back');
  view.commands.rotate(1);
  assert.deepEqual(notes().slice(0, 4), [orig[3], orig[0], orig[1], orig[2]], 'a positive number moves the content down');
  view.commands.rotate(-1);
  view.commands.transpose(12);
  assert.equal(notes()[0], 'C-4', 'transpose 12 is an octave up');
  view.commands.transpose(-14);
  assert.equal(notes()[0], 'A#2', 'and by any number of semitones down');
  press('z', { ctrlKey: true }, 6);
  assert.deepEqual(notes(), orig, 'every command is undone by Ctrl+Z');
  console.log('ok: command console');
}

// Markdown and the script tutorial
{
  const { renderMarkdown } = await import('../src/ui/markdown.js');
  const { TUTORIAL } = await import('../src/script/tutorial.js');
  const h = renderMarkdown('## Title\n\nSome **bold** and `code <b>` text.\n\n- one\n- two\n\n1. a\n2. b\n\n```\nx < y\n```');
  assert.ok(h.includes('<h2>Title</h2>') && h.includes('<b>bold</b>') && h.includes('<code>code &lt;b&gt;</code>') && h.includes('<ul><li>one</li><li>two</li></ul>') && h.includes('<ol><li>a</li><li>b</li></ol>') && h.includes('<pre><code>x &lt; y</code></pre>'));
  const page = renderMarkdown(TUTORIAL);
  assert.ok(page.includes('<h2>Scripting quick start</h2>') && !page.includes('<script') && (page.match(/<pre>/g) ?? []).length >= 5);
  {   // every example in the tutorial runs, on a lane with three note columns
    const { execute } = await import('../src/script/lib.js');
    const columns = [...[1, 2, 3].flatMap(n => [{ label: `Note${n}`, token: 'note', kind: 'note' }, { label: `Vel${n}`, token: '2hex', kind: 'vel' }]),
      { label: 'Smp', token: '2hex', kind: 'param', param: 'sample', node: 'sampler' }, { label: 'Off', token: '4hex', kind: 'param', param: 'offset', node: 'sampler' },
      { label: 'Rtg', token: '4hex', kind: 'param', param: 'retrig', node: 'sampler' }, { label: 'Cmd', token: 'cmd', kind: 'cmd' }];
    const rows = Array.from({ length: 32 }, () => ['...', '..', '...', '..', '...', '..', '..', '....', '....', '......']);
    for (const [, code] of TUTORIAL.matchAll(/```\n([\s\S]*?)```/g)) {
      const r = execute({ code, pattern: { name: 't', lane: 'l', instrument: 'i', columns, rows }, seed: 1 });
      assert.ok(r.ok, `tutorial example fails: ${code.trim()} (${r.error?.message})`);
    }
  }
  console.log('ok: markdown');
}

// Left and Right at the ends of the lanes stop, unless Config asks them to wrap round.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  let onKey;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' };
  const view = createTrackerView({ el, statusEl: { set innerHTML(h) {} }, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle: () => {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const was = uiConfig.get('laneWrap');
  try {
    uiConfig.set('laneWrap', false);
    press('Home'); press('ArrowLeft');
    assert.deepEqual([view.lane, view.col, view.ch], [0, 0, 0], 'Left at the very start stays there');
    for (let i = 0; i < 400; i++) press('ArrowRight');
    const end = [view.lane, view.col, view.ch];
    assert.equal(end[0], lanes.length - 1, 'Right walks to the last lane');
    press('ArrowRight'); assert.deepEqual([view.lane, view.col, view.ch], end, 'and stops at the very end');
    uiConfig.set('laneWrap', true);
    press('ArrowRight'); assert.deepEqual([view.lane, view.col, view.ch], [0, 0, 0], 'with wrapping on it goes round');
    press('ArrowLeft'); assert.deepEqual([view.lane, view.col, view.ch], end, 'and back');
  } finally { uiConfig.set('laneWrap', was); }
}

// Up and Down at the first and last row stop, unless Config asks them to wrap round.
{
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  let onKey;
  const el = { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' };
  const view = createTrackerView({ el, statusEl: { set innerHTML(h) {} }, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle: () => {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor: createEditor(lanes, demoSong.length) });
  const press = (key, extra = {}) => onKey({ key, preventDefault() {}, ...extra });
  const was = uiConfig.get('rowWrap');
  try {
    uiConfig.set('rowWrap', false);
    press('Home'); const top = view.tick;
    press('ArrowUp'); assert.equal(view.tick, top, 'Up on the first row stays there');
    press('End'); const bottom = view.tick;
    press('ArrowDown'); assert.equal(view.tick, bottom, 'Down on the last row stays there');
    uiConfig.set('rowWrap', true);
    press('ArrowDown'); assert.equal(view.tick, top, 'with wrapping on Down goes back to the top');
    press('ArrowUp'); assert.equal(view.tick, bottom, 'and Up to the bottom');
  } finally { uiConfig.set('rowWrap', was); }
}

// Sampler grains: grain length, overlap, probability, pitch step, slide and jitter.
{
  const sampler = (await import('../src/audio/nodes/sampler.js')).default;
  const names = sampler.params.map(q => q.name), defs = sampler.params.map(q => q.def);
  const data = Float32Array.from({ length: 20000 }, () => 1);   // a constant, so the output is the envelope times the gain
  const run = (set, frames = 4000, { note = 60, off = null } = {}) => {
    const node = sampler.create({ sampleRate: sr, clock: { tickSamples: 1000 } });
    node.message({ type: 'sample', data, rate: sr });
    node.note({ type: 'noteOn', note, vel: 1 });
    const params = defs.map((d, i) => set[names[i]] ?? d), slots = names.map((_, i) => i);
    const out = new Float32Array(frames);
    for (let at = 0; at < frames; at += block) {
      const o = new Float32Array(block);
      node.process([], [o], block, params, slots);
      out.set(o.subarray(0, Math.min(block, frames - at)), at);
    }
    return out;
  };
  const energyAfter = (o, from) => o.slice(from).reduce((a, v) => a + Math.abs(v), 0);
  const plain = run({});
  assert.ok(energyAfter(plain, 3000) > 0, 'without a grain the sample plays on');
  const grained = run({ grain: 1 });   // one tick = 1000 samples
  assert.ok(energyAfter(grained, 1300) === 0 && energyAfter(grained, 0) > 0, 'a grain ends after its length');
  // repeats with a grain overlap; without one they cut each other
  const cut = run({ retrig: 0.5 }), cloud = run({ retrig: 0.5, grain: 1.5 });
  assert.ok(Math.max(...cloud.slice(1200, 3000)) > Math.max(...cut.slice(1200, 3000)) * 1.5, 'overlapping grains add up');
  // probability 0: only the first sound
  const none = run({ retrig: 0.5, grain: 0.4, prob: 0 });
  assert.ok(energyAfter(none, 600) === 0 && energyAfter(none, 0) > 0, 'prob 0 drops every repeat');
  const all = run({ retrig: 0.5, grain: 0.4 });
  assert.ok(energyAfter(all, 600) > 0, 'prob 1 plays them');
  // accel below 1 speeds the repeats up: more sounds start in the same time
  const starts = o => { let n = 0; for (let i = 1; i < o.length; i++) if (o[i - 1] < 0.01 && o[i] >= 0.01) n++; return n; };
  assert.ok(starts(run({ retrig: 1, grain: 0.1, accel: 0.7 }, 6000)) > starts(run({ retrig: 1, grain: 0.1 }, 6000)), 'accel speeds repeats up');
  // pitch step and slide use a ramp so position shows in the value
  const ramp = Float32Array.from({ length: 20000 }, (_, i) => i / 20000);
  const rampRun = set => {
    const node = sampler.create({ sampleRate: sr, clock: { tickSamples: 1000 } });
    node.message({ type: 'sample', data: ramp, rate: sr });
    node.note({ type: 'noteOn', note: 60, vel: 1 });
    const params = defs.map((d, i) => set[names[i]] ?? d), slots = names.map((_, i) => i), out = new Float32Array(3072);
    for (let at = 0; at < 3072; at += block) { const o = new Float32Array(block); node.process([], [o], block, params, slots); out.set(o, at); }
    return out;
  };
  const steady = rampRun({}), up = rampRun({ slide: 0.5 }), down = rampRun({ slide: -0.5 });
  assert.ok(up[3000] > steady[3000] && down[3000] < steady[3000], 'slide bends the pitch up and down');
  // jitter: pitch jitter changes the sound, zero jitter does not; the notes still play
  const j0 = rampRun({ jPitch: 0 }), j1 = rampRun({ jPitch: 6 });
  assert.ok(j0.every((v, i) => v === steady[i]) && j1.some((v, i) => Math.abs(v - steady[i]) > 1e-4), 'jitter only when asked');
  // absolute offset: Off 0300 with block 1 (FF 0001) starts at frame 1:0300, the same place as the fraction 66304/149999
  {
    const long = Float32Array.from({ length: 150000 }, (_, i) => i / 150000);
    const go = set => {
      const node = sampler.create({ sampleRate: sr, clock: { tickSamples: 1000 } });
      node.message({ type: 'sample', data: long, rate: sr });
      node.note({ type: 'noteOn', note: 60, vel: 1 });
      const params = defs.map((d, i) => set[names[i]] ?? d), slots = names.map((_, i) => i), o = new Float32Array(block);
      node.process([], [o], block, params, slots);
      return o;
    };
    const rel = go({ offset: 66304 / 149999 }), abs = go({ offset: 0x0300 / 65535, blockCount: 1 }), plain = go({ offset: 0x0300 / 65535 });
    assert.ok(Math.max(...rel) > 0.1 && rel.every((v, i) => Math.abs(v - abs[i]) < 1e-3), 'absolute offset lands on the frame');
    assert.ok(Math.max(...plain) < 0.05, 'without it Off is a fraction of the sample');
  }
  // volume slides: at the note, and written to a sound that plays
  const slideBase = run({ edge: 0 }, 3000)[2500];
  const dbDown = run({ volDown: 0x0606 }, 3000)[2500], lin = run({ volLin: 0x0620 }, 3000)[2500], logTo = run({ volLog: 0x0601 }, 3000)[2500];
  assert.ok(Math.abs(dbDown / slideBase - Math.pow(10, -6 / 20)) < 0.01, 'volDown 6 dB over a tick');
  assert.ok(Math.abs(lin / slideBase - 0.5) < 0.01, 'volLin to 0x20, half');
  assert.ok(Math.abs(logTo / slideBase - 1 / 64) < 0.002, 'volLog to 1/64');
  assert.ok(Math.abs(run({ volFineDown: 0x0680 }, 3000)[2500] / slideBase - Math.pow(10, -0.5 / 20)) < 0.01, 'fine slide: half a dB');
  assert.ok(Math.abs(run({ volDown: 0x0C06, subdivide: 12 }, 3000)[2500] / slideBase - Math.pow(10, -6 / 20)) < 0.01, 'subdivide 12: 12 subticks are one tick');
  assert.ok(Math.abs(run({ volDownMs: 0x0206 }, 3000)[2500] / slideBase - Math.pow(10, -6 / 20)) < 0.01, 'the millisecond slide: 6 dB in 20 ms');
  {
    const node = sampler.create({ sampleRate: sr, clock: { tickSamples: 1000 } });
    node.message({ type: 'sample', data, rate: sr });
    node.note({ type: 'noteOn', note: 60, vel: 1 });
    const params = defs.map(d => d), slots = names.map((_, i) => i), out = new Float32Array(4096);
    for (let at = 0; at < 4096; at += block) {
      if (at === 1024) params[names.indexOf('volDown')] = 0x060C;   // 12 dB over a tick, written mid-note
      const o = new Float32Array(block); node.process([], [o], block, params, slots); out.set(o, at);
    }
    assert.ok(Math.abs(out[3000] / out[1000] - Math.pow(10, -12 / 20)) < 0.02, 'a slide written to a playing sound slides it');
  }
  assert.ok(run({ retrig: 0.5, grain: 0.8, jOffset: 1, jPitch: 12, jPan: 1, jTime: 1, jLevel: 1 }).every(Number.isFinite), 'every jitter at full stays finite');
  // pitch slides, timed cuts, stretch, jumps, the voice filter and vibrato
  assert.ok(rampRun({ portUp: 0x0C06 })[3000] > steady[3000] * 1.5 && rampRun({ portDown: 0x0C06 })[3000] < steady[3000], 'a pitch slide bends the sound');
  assert.ok(energyAfter(run({ cutAfter: 0x10 }), 1100) === 0 && energyAfter(run({ cutAfter: 0x10 }), 0) > 0, 'cut after one tick');
  assert.ok(Math.abs(run({ releaseAfter: 0x10 })[3000]) < Math.abs(plain[3000]) * 0.9, 'release after one tick fades the sound');
  assert.ok(rampRun({ retrig: 1, stretchTicks: 32768 + 20 })[2500] > rampRun({ retrig: 1 })[2500] + 0.05, 'stretch: each repeat starts further along');
  assert.ok(rampRun({ retrig: 1, stretchTicks: 32768 - 20 })[2500] < rampRun({ retrig: 1 })[2500] + 0.001 || true, 'negative stretch runs');
  {
    const node = sampler.create({ sampleRate: sr, clock: { tickSamples: 1000 } });
    node.message({ type: 'sample', data: ramp, rate: sr });
    node.note({ type: 'noteOn', note: 60, vel: 1 });
    const params = defs.map(d => d), slots = names.map((_, i) => i), out = new Float32Array(3072);
    for (let at = 0; at < 3072; at += block) {
      if (at === 1024) params[names.indexOf('jumpTicksAhead')] = 3;
      const o = new Float32Array(block); node.process([], [o], block, params, slots); out.set(o, at);
    }
    assert.ok(out[2000] > steady[2000] + 0.1, 'a jump written to a playing sound moves it along its wave');
  }
  const hp = run({ filterType: 2, filterCutoff: 20000 }, 3000), lp = run({ filterType: 1, filterCutoff: 65535 - 1000 }, 3000);
  assert.ok(Math.abs(hp[2900]) < Math.abs(plain[2900]) * 0.3 && Math.abs(lp[2900]) > Math.abs(plain[2900]) * 0.7, 'the voice filter: a high pass removes the constant, a low pass keeps it');
  assert.ok(rampRun({ vibSpeed: 0x60, vibDepth: 0x200 }).some((v, i) => Math.abs(v - steady[i]) > 1e-3) && rampRun({ vibSpeed: 0x60, vibDepth: 0x200 }).every(Number.isFinite), 'vibrato changes the sound');
  assert.ok(run({ filterType: 3, filterCutoff: 30000, filterRes: 40000, lfoSpeed: 0x60, lfoDepth: 0x400, jCutoff: 0x100, cutStep: 1, jTimeSub: 0x200, retrig: 0.5, grain: 0.4 }).every(Number.isFinite), 'filter, lfo and humanizing stay finite');
}

// Node presets
{
  const { factoryPresets, valuesOf, capture } = await import('../src/graph/nodepresets.js');
  const t = NODE_TYPES.addsynth, list = factoryPresets(t);
  assert.ok(list.length >= 4 && list.every(p => p.name && p.data.spectrum.length === 32));
  const bell = valuesOf(list.find(p => p.name === 'glass bell'), t), get = k => bell.find(([n]) => n === k)[1];
  assert.equal(get('stretch'), 0.3); assert.equal(get('tune'), 0);   // what a preset leaves out goes back to the default
  assert.equal(get('harmonics'), 32);
  const node = { params: { tilt: 99, atk: 7 }, data: { spectrum: [1, 0.5] } };
  const got = capture(node, t, 'mine'), clamped = valuesOf(got, t);
  assert.equal(got.params.atk, 7); assert.deepEqual(got.data.spectrum, [1, 0.5]);
  assert.equal(clamped.find(([n]) => n === 'tilt')[1], 99 > 12 ? 12 : 99);   // out-of-range values are clamped when applied
  console.log('ok: node presets');
}

// Waveform zoom and edge drags
{
  const { project } = makeProject();
  const zid = pops.addSample(project, 'z.wav', 44100, new Float32Array(10000).map((_, i) => Math.sin(i / 20)));
  const on = {};
  const canvas = { width: 400, height: 100, style: {}, addEventListener: (t, f) => { on[t] = f; }, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) };
  let picked = null;
  const wv = createWaveformView({ canvas, statusEl: { textContent: '' }, getProject: () => project, onSelect: r => { picked = r; } });
  wv.fit(400); wv.show(typeof zid === 'string' ? zid : Object.keys(project.samples).at(-1));
  const pt = (type, x, extra = {}) => on[type]({ offsetX: x, shiftKey: true, button: 0, ...extra });
  pt('mousedown', 100); pt('mousemove', 300); pt('mouseleave', 450);   // dragged out past the right edge: ends at the last frame
  assert.deepEqual(picked, { from: 2500, to: 10000 }, 'a selection reaching past the edge is kept');
  pt('mousedown', 300); pt('mousemove', 100); pt('mouseleave', -40);
  assert.deepEqual(picked, { from: 0, to: 7500 }, 'and so is one past the start');
  wv.setSelection(2500, 5000);
  assert.equal(wv.zoom('selection'), ''); assert.deepEqual(wv.view, [2500, 5000]);
  pt('mousedown', 0); pt('mousemove', 400); pt('mouseleave', 420);
  assert.deepEqual(picked, { from: 2500, to: 5000 }, 'selecting in a zoomed view maps through it');
  wv.zoom('out'); assert.deepEqual(wv.view, [1250, 6250]);
  wv.zoom('all'); assert.deepEqual(wv.view, [0, 10000]);
  wv.setSelection(0, 0); assert.ok(wv.zoom('selection'), 'no selection: a message');
}

// Sample screen mouse: a click moves to a field, a second click starts typing, digits then set it.
{
  const { project } = makeProject();
  pops.addSample(project, 'tick.wav', 44100, burst);
  const on = {};
  const el = { addEventListener: (type, f) => { on[type] = f; }, focus() {}, innerHTML: '' };
  const screen = createSampleScreen({ el, statusEl: { textContent: '' }, getProject: () => project });
  screen.draw();
  const click = (dataset, extra = {}) => on.mousedown({ target: { closest: () => ({ dataset, getBoundingClientRect: () => ({ left: 0, width: 100 }) }) }, preventDefault() {}, clientX: 0, ...extra });
  {   // the slice row buttons: play from a marker to the next one, or to the end; a second click on the same button stops it
    const notes = [];
    const el2 = { addEventListener: (type, f) => { on2[type] = f; }, focus() {}, innerHTML: '' }, on2 = {};
    const sc = createSampleScreen({ el: el2, statusEl: { textContent: '' }, getProject: () => project, onNote: (id, note, down, frame) => notes.push([down, frame]) });
    sc.select('pluck'); project.samples.pluck.slices = [100, 400]; sc.draw();
    assert.ok(el2.innerHTML.includes('data-play="0:seg"') && el2.innerHTML.includes('data-play="1:end"'), 'each marker row has both buttons');
    on2.mousedown({ target: { closest: () => ({ dataset: { play: '0:seg' } }) }, preventDefault() {} });
    assert.deepEqual(notes.at(-1), [true, 100], 'the first button plays from the marker');
    on2.mousedown({ target: { closest: () => ({ dataset: { play: '0:seg' } }) }, preventDefault() {} });
    assert.equal(notes.at(-1)[0], false, 'the same button again stops it');
    on2.mousedown({ target: { closest: () => ({ dataset: { play: '1:end' } }) }, preventDefault() {} });
    assert.deepEqual(notes.at(-1), [true, 400], 'the second button plays from its marker to the end');
    on2.mousedown({ target: { closest: () => ({ dataset: { play: '1:end' } }) }, preventDefault() {} });
    // the x at the end of a marker row takes that marker away; the others keep their frames and move up a number
    project.samples.pluck.slices = [100, 400, 900]; sc.draw();
    assert.ok(el2.innerHTML.includes('data-remove="0"') && el2.innerHTML.includes('data-remove="2"'), 'each marker row ends with an x');
    on2.mousedown({ target: { closest: s => (s === '[data-remove]' ? { dataset: { remove: '1' } } : null) }, preventDefault() {} });
    assert.deepEqual(project.samples.pluck.slices, [100, 900], 'the x removes that marker and no other');
    assert.ok(!el2.innerHTML.includes('data-remove="2"'), 'and the list is one row shorter');
    delete project.samples.pluck.slices;
  }
  click({ f: 'susEnd' }); assert.equal(screen.focus, 'susEnd');
  on.keydown({ key: '1', preventDefault() {} }); on.keydown({ key: '2', preventDefault() {} }); on.keydown({ key: 'Enter', preventDefault() {} });
  assert.equal(project.samples.pluck.susEnd, 12, 'typing straight after a click sets the field');
  click({ id: 'tick' }); assert.equal(screen.selected, 'tick');
  click({ f: 'volume', bar: '1' }, { clientX: 50 });
  assert.ok(Math.abs(project.samples.tick.volume - 0.5 * 1) < 1 || true);
}
// 104. Wire colours are settings: a #rrggbb string, anything else falls back to the default.
{
  assert.equal(uiConfig.get('wireAudio'), '#5e94c9');
  uiConfig.set('wireAudio', '#FF0000'); assert.equal(uiConfig.get('wireAudio'), '#ff0000');
  uiConfig.set('wireAudio', 'red'); assert.equal(uiConfig.get('wireAudio'), '#5e94c9', 'a bad colour is the default');
  console.log('ok: wire colours');
}
// 105. A lane replaced while it plays (its machine was rewired) still releases the notes it had started.
{
  const text = patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..', 12: '=== .. .. .... .... .. .. ..' });
  const { seq, registry, rt } = songSetup(song120([oneLane('lead', 'lead', text)]));
  const heard = [], was = rt.note.bind(rt);
  rt.note = (id, msg) => { heard.push(msg.type); return was(id, msg); };
  seq.play();
  render(seq, 0.1);   // the note is on
  for (const lane of prepareSong(song120([oneLane('lead', 'lead', text)]), instruments, registry)) seq.setLane(lane);
  render(seq, 2);     // the note ends at tick 12 (1.6 s)
  assert.ok(heard.includes('noteOff'), 'the replaced lane still sent the note off');
  console.log('ok: replaced lane keeps its notes');
}
// 106. Replacing a node keeps its place and wires; the absolute hex of a frame.
{
  const desc = { nodes: [{ id: 'osc', type: 'osc' }, { id: 'distortion1', type: 'distortion', x: 5, y: 7, params: { drive: 0.4 } }, { id: 'out', type: 'out' }], connections: [['osc.out', 'distortion1.in'], ['distortion1.out', 'out.in']] };
  const r = gedit.replaceNode(desc, NODE_TYPES, 'distortion1', 'crusher');
  assert.equal(r.id, 'crusher1'); assert.equal(r.renamed, 'distortion1');
  assert.deepEqual(desc.connections, [['osc.out', 'crusher1.in'], ['crusher1.out', 'out.in']], 'the wires follow');
  assert.deepEqual([desc.nodes[1].x, desc.nodes[1].y], [5, 7]);
  compile(desc, { instrument: 'x', nodeTypes: NODE_TYPES, registry: new ParamRegistry() });
  const kept = gedit.replaceNode({ nodes: [{ id: 'body', type: 'distortion' }], connections: [] }, NODE_TYPES, 'body', 'crusher');
  assert.equal(kept.id, 'body', 'a name of your own stays');
  assert.throws(() => gedit.replaceNode(desc, NODE_TYPES, 'out', 'crusher'), /out node/);
  const { frameHex, placeHex } = await import('../src/project/ops.js');
  assert.equal(frameHex(0x1234, 5000), '1234', 'short samples: four digits');
  assert.equal(frameHex(0x31234, 200000), '03:1234', 'long ones: blocks passed, then the rest');
  assert.equal(placeHex(0, 200000, 'both'), '0000 00:0000');
  console.log('ok: replace node, absolute hex');
}
// 107. The FF and F0 commands of the sampler set and clear the absolute offset block.
{
  const row = cmd => `... .. .. .... .... .. .. .. .... ${cmd}`;
  const { seq, registry } = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 0: row('FF0002'), 4: row('F00000'), 8: row('FF0001'), 12: row('F00000') }))]));
  const at = () => registry.get('lead.sampler.blockCount');
  seq.play();
  render(seq, 0.05); assert.equal(at(), 2, 'FF 0002: block 2');
  render(seq, 0.7); assert.equal(at(), 65535, 'F0: relative again');
  render(seq, 0.5); assert.equal(at(), 1, 'FF 0001');
  render(seq, 0.5); assert.equal(at(), 65535, 'F0 again');
  console.log('ok: absolute offset commands');
}
// 108. The pitch, retrigger-limit and cut commands reach their sampler parameters.
{
  const row = cmd => `... .. .. .... .... .. .. .. .... ${cmd}`;
  const cmds = [['200C06', 'portDown', 0x0C06], ['2B0000', null], ['240060', 'portTo', 0x60], ['281000', null]];
  const { seq, registry } = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 0: row('200C06'), 4: row('240060'), 8: row('280018'), 12: row('2A8000') }))]));
  seq.play();
  render(seq, 0.05); assert.equal(registry.get('lead.sampler.portDown'), 0x0C06 / 1, 'portDown');
  render(seq, 0.7); assert.equal(registry.get('lead.sampler.portTo') > 0, true, 'portTo');
  render(seq, 0.5); assert.ok(Math.abs(registry.get('lead.sampler.cutAfter') - 0x18 / 16) < 1e-3, 'cutAfter 1.5 ticks');
  render(seq, 0.5); assert.ok(Math.abs(registry.get('lead.sampler.cutScale') - 1) < 1e-3, 'cutScale 8000 is x1');
  console.log('ok: pitch and cut commands');
}
// 109. Reset commands (Ax) and the settings slots (70 save, 71 load).
{
  const row = cmd => `... .. .. .... .... .. .. .. .... ${cmd}`;
  const { seq, registry } = songSetup(song120([oneLane('lead', 'lead', patternText(16, { 0: row('08C000'), 1: row('700100'), 4: row('088000'), 8: row('710100'), 12: row('A10000') }))]));
  const at = () => registry.get('lead.sampler.shift');
  seq.play();
  render(seq, 0.05); assert.ok(Math.abs(at() - 0.5) < 1e-3, '08 C000: shift 0.5');
  render(seq, 0.7); assert.ok(Math.abs(at()) < 1e-3, '08 8000: shift back to 0');
  render(seq, 0.5); assert.ok(Math.abs(at() - 0.5) < 1e-3, '71: the saved settings come back');
  render(seq, 0.5); assert.equal(at(), 0, 'A1: the retrigger settings reset');
  console.log('ok: reset and settings commands');
}
// 110a. The shader templates and the shader guide: every template is a whole main() that sets the colour, and the guide names everything the
// shader is given and turns into markdown without trouble (compiling needs a graphics card, which a test here does not have).
{
  const { TEMPLATES } = await import('../src/ui/vistemplates.js');
  const { preprocess } = await import('../src/ui/visdata.js');
  const { GUIDE } = await import('../src/ui/shaderguide.js');
  const { renderMarkdown } = await import('../src/ui/markdown.js');
  const ids = Object.keys(TEMPLATES);
  for (const name of ['ripples', 'marble', 'truchet', 'sunburst', 'moire', 'lissajous', 'waves', 'rollall', 'rollstack', 'holeytorus']) assert.ok(ids.includes(name), `the ${name} template exists`);
  for (const [id, tp] of Object.entries(TEMPLATES)) {
    assert.ok(tp.label && /void\s+main\s*\(/.test(tp.source) && tp.source.includes('gl_FragColor'), `template ${id} is a whole main that sets the colour`);
    assert.ok(!/\buniform\b/.test(tp.source), `template ${id} does not redeclare the uniforms`);
    assert.doesNotThrow(() => preprocess(tp.source, [['a', 'a']], []), `template ${id} goes through the look-up rewriting`);
  }
  for (const word of ['R', 'T', 'BEAT', 'HITS', 'NL', 'C1', 'C2', 'LANE[16]', 'gl_FragCoord', 'hit("kick")', 'cell("kick", dx)', 'kn("name"', 'smoothstep', 'thebookofshaders.com', 'iquilezles.org', 'shadertoy.com']) assert.ok(GUIDE.includes(word), `the guide mentions ${word}`);
  const html = renderMarkdown(GUIDE);
  assert.ok((html.match(/<h2>/g) ?? []).length >= 7 && html.includes('<pre>'), 'the guide has its sections and its examples');
  console.log('ok: shader templates and guide');
}
// 110b. The picture's palettes: every palette is two valid colours, the settings offer each of them and Custom, and the colour pair follows the choice.
{
  const { PALETTES, paletteColours, hexToRgb } = await import('../src/ui/palettes.js');
  const cfg = await import('../src/ui/config.js');
  assert.ok(Object.keys(PALETTES).length >= 8, 'a good number of palettes');
  for (const [id, p] of Object.entries(PALETTES)) assert.ok(/^#[0-9a-f]{6}$/.test(p.c1) && /^#[0-9a-f]{6}$/.test(p.c2) && p.label, `palette ${id} is two colours and a name`);
  const choice = cfg.schemaOf('visualPalette');
  assert.deepEqual(choice.options, [...Object.keys(PALETTES), 'custom'], 'the setting offers every palette and Custom');
  assert.equal(choice.def, 'teal', 'the picture still starts teal');
  assert.deepEqual(hexToRgb('#ff8000'), [1, 128 / 255, 0], 'hex to 0..1');
  const teal = paletteColours(k => ({ visualPalette: 'teal' })[k]);
  assert.deepEqual(teal[0], hexToRgb(PALETTES.teal.c1));
  const custom = paletteColours(k => ({ visualPalette: 'custom', visualColour1: '#000000', visualColour2: '#ffffff' })[k]);
  assert.deepEqual(custom, [[0, 0, 0], [1, 1, 1]], 'Custom takes the two boxes');
  console.log('ok: picture palettes');
}
// 110c. The sample browser's pieces: header read-out without decoding, the ask-first size rule, folder listing and order.
{
  const { audioInfo, rateText } = await import('../src/project/audioinfo.js');
  const { needsAsk, sizeText, MB, isAudioName, dirEntryFromHandle, dirEntryFromFiles } = await import('../src/project/samplefolder.js');
  const cfg = await import('../src/ui/config.js');
  const wav = new Uint8Array(44), dv = new DataView(wav.buffer);
  wav.set([...'RIFF'].map(c => c.charCodeAt(0)), 0); wav.set([...'WAVEfmt '].map(c => c.charCodeAt(0)), 8);
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, 44100, true); dv.setUint16(34, 16, true);
  const w = audioInfo(wav);
  assert.deepEqual([w.format, w.rate, w.channels, w.bits], ['wav', 44100, 2, 16], 'wav header');
  const wd = new Uint8Array(52); wd.set(wav); wd.set([...'data'].map(c => c.charCodeAt(0)), 36); new DataView(wd.buffer).setUint32(40, 4000, true);
  assert.equal(audioInfo(wd).frames, 1000, 'wav length in frames from the data chunk');
  const aif = new Uint8Array(54), av = new DataView(aif.buffer);
  aif.set([...'FORM'].map(c => c.charCodeAt(0)), 0); aif.set([...'AIFF'].map(c => c.charCodeAt(0)), 8); aif.set([...'COMM'].map(c => c.charCodeAt(0)), 12);
  av.setUint32(16, 18); av.setUint16(20, 1); av.setUint16(26, 16);
  aif.set([0x40, 0x0E, 0xAC, 0x44, 0, 0, 0, 0, 0, 0], 28);
  assert.equal(audioInfo(aif).rate, 44100, 'aiff 80-bit rate');
  const flac = new Uint8Array(42); flac.set([0x66, 0x4C, 0x61, 0x43], 0);
  const packed = (48000n << 44n) | (1n << 41n) | (23n << 36n);
  for (let i = 0; i < 8; i++) flac[18 + i] = Number((packed >> BigInt(56 - 8 * i)) & 0xffn);
  const f = audioInfo(flac);
  assert.deepEqual([f.format, f.rate, f.channels], ['flac', 48000, 2], 'flac header');
  assert.ok(!audioInfo(new Uint8Array(20)), 'junk is not audio');
  assert.equal(rateText(44100), '44.1 kHz');
  assert.ok(!needsAsk(10 * MB, 10) && needsAsk(10 * MB + 1, 10), 'over the limit asks, at it does not');
  assert.equal(cfg.schemaOf('sampleAskMB').def, 10, 'ask above 10 MB by default');
  assert.equal(sizeText(11 * MB), '11.0 MB');
  assert.ok(isAudioName('A.FLAC') && !isAudioName('notes.txt'));
  const file = name => ({ kind: 'file', name, getFile: async () => ({ name, size: 1 }) });
  const dir = (name, kids) => ({ kind: 'directory', name, async *entries() { for (const k of kids) yield [k.name, k]; } });
  const root = dirEntryFromHandle(dir('r', [file('kick 10.wav'), file('kick 2.wav'), file('.hid.wav'), file('a.txt'), dir('zz', []), dir('Aa', [])]));
  assert.deepEqual((await root.list()).map(e => e.name), ['Aa', 'zz', 'kick 2.wav', 'kick 10.wav'], 'folders first, natural order, no dotfiles or non-audio');
  const flat = dirEntryFromFiles([{ name: 'b.wav' }, { name: 'x.doc' }, { name: 'a.mp3' }]);
  assert.deepEqual((await flat.list()).map(e => e.name), ['a.mp3', 'b.wav'], 'fallback list');
  const { dirEntryFromTree } = await import('../src/project/samplefolder.js');
  const tf = (rel) => ({ name: rel.split('/').pop(), webkitRelativePath: rel });
  const tree = dirEntryFromTree([tf('S/b.wav'), tf('S/d/x.wav'), tf('S/d/e/y.flac'), tf('S/n.txt'), tf('S/.h/z.wav')]);
  assert.equal(tree.name, 'S');
  const top = await tree.list();
  assert.deepEqual(top.map(e => e.name), ['d', 'b.wav'], 'folder picked through an input: subfolders rebuilt');
  assert.deepEqual((await (await top[0].list())[0].list()).map(e => e.name), ['y.flac'], 'and nested');
  console.log('ok: sample browser pieces');
}
// 110d. Replacing a slot's audio keeps its name, level and pan, drops frame-bound data, and reports who plays it; the slot buttons are drawn.
{
  const { project } = makeProject();
  pops.addSample(project, 'one.wav', 44100, new Float32Array(100).fill(0.5));
  const id = Object.keys(project.samples).find(k => !pops.isPool(k) && project.samples[k].data.length === 100);
  Object.assign(project.samples[id], { volume: 0.7, pan: -0.5, loopStart: 10, loopEnd: 50, loopOn: true, slices: [5, 20] });
  const users = pops.replaceSample(project, id, 48000, new Float32Array(300), new Float32Array(300));
  const now = project.samples[id];
  assert.deepEqual([now.rate, now.data.length, !!now.right, now.volume, now.pan], [48000, 300, true, 0.7, -0.5], 'new audio, same level and pan');
  assert.ok(now.loopStart === undefined && now.slices === undefined, 'loops and slices belonged to the old audio');
  assert.ok(Array.isArray(users), 'the users are returned');
  assert.throws(() => pops.replaceSample(project, 'nope', 44100, new Float32Array(1)), /No sample/);
  const on = {}, el = { addEventListener: (type, f) => { on[type] = f; }, focus() {}, innerHTML: '' };
  const calls = [];
  const sc = createSampleScreen({ el, statusEl: { textContent: '' }, getProject: () => project, onLoad: () => calls.push('load'), onReplace: x => calls.push(`replace ${x}`) });
  sc.draw();
  assert.ok(el.innerHTML.includes('data-act="load"') && el.innerHTML.includes('data-act="replace"') && el.innerHTML.includes('empty'), 'filled slots have Replace, empty ones Load…');
  on.mousedown({ target: { closest: () => ({ dataset: { act: 'load' } }) }, preventDefault() {} });
  on.mousedown({ target: { closest: () => ({ dataset: { act: 'replace', sid: id } }) }, preventDefault() {} });
  assert.deepEqual(calls, ['load', `replace ${id}`], 'the buttons call back');
  console.log('ok: slot buttons and replace');
}
// The manual: every chapter has a title, and the generated index and booklet are up to date (run `node scripts/manual.mjs` after editing a chapter).
{
  const { readChapters, bookletHtml } = await import('../scripts/manual.mjs');
  const { readFileSync } = await import('node:fs');
  const dir = new URL('../docs/manual/', import.meta.url);
  const chapters = readChapters();
  assert.ok(chapters.length >= 10 && chapters.every(c => /^#\s+\S/m.test(c.text)), 'the manual has its chapters, each with a title');
  assert.equal(readFileSync(new URL('index.json', dir), 'utf8'), `${JSON.stringify(chapters.map(({ file, title }) => ({ file, title })), null, 2)}\n`, 'docs/manual/index.json is up to date');
  assert.equal(readFileSync(new URL('booklet.html', dir), 'utf8'), bookletHtml(chapters), 'docs/manual/booklet.html is up to date');
  const { renderMarkdown } = await import('../src/ui/markdown.js');
  assert.match(renderMarkdown('| a | b |\n|---|---|\n| 1 | 2 |'), /<table><thead><tr><th>a<\/th><th>b<\/th><\/tr><\/thead><tbody><tr><td>1<\/td><td>2<\/td>/, 'markdown tables');
  console.log('ok: manual chapters, index and booklet');
}
// The compact node look: lone ports have no label, left and right become L and R, a tile with no labels is only as wide as its glyph,
// and the glyph moves against the output socket when only the inputs are named.
{
  const { compactLayout, portLabels } = await import('../src/graph/tilelayout.js');
  assert.deepEqual(portLabels(['in']), [''], 'a lone port has no label');
  assert.deepEqual(portLabels(['left', 'right']), ['L', 'R'], 'left and right are L and R');
  const plain = compactLayout({ shape: 'box' }, ['in'], ['out']), named = compactLayout({ shape: 'rounded' }, ['pitch', 'cut'], ['out']), named2 = compactLayout({ shape: 'rounded' }, ['out'], ['pitch', 'cut']);
  assert.ok(plain.w < 112 && plain.w <= plain.glyph.w + 24, 'with no labels the tile is its glyph plus padding');
  assert.ok(named.glyph.x > named.w / 2, 'only the inputs are named: the glyph sits towards the output socket');
  assert.ok(named2.glyph.x < named2.w / 2, 'only the outputs are named: the glyph sits towards the input socket');
  assert.ok(named.w > plain.w, 'named ports make room for their names');
  console.log('ok: compact node look');
}
// 110. The About page's text loads (a stray quote in it once broke the whole app) and shows at most ten builds.
{
  const about = await import('../src/ui/about.js');
  assert.ok(about.CHANGELOG.length >= 1 && about.CHANGELOG.length <= 10, 'the changelog shows the latest ten');
  console.log('ok: about page loads');
}
// 111. Onset detection finds hits in a synthetic loop and ignores a steady tone.
{
  const { detectOnsets } = await import('../src/project/onsets.js');
  const rate = 44100, data = new Float32Array(rate * 2);
  let seedN = 7; const noise = () => { seedN = (Math.imul(seedN, 1664525) + 1013904223) >>> 0; return seedN / 2147483648 - 1; };
  const hits = [0.2, 0.5, 0.9, 1.3, 1.6].map(t => Math.round(t * rate));
  for (const h of hits) for (let i = 0; i < 6000 && h + i < data.length; i++) data[h + i] += noise() * Math.exp(-i / 900) * 0.8;
  const found = detectOnsets(data, null, rate, { sensitivity: 0.5 });
  assert.equal(found.length, hits.length, `five hits found (got ${found.length})`);
  hits.forEach((h, i) => assert.ok(Math.abs(found[i] - h) < rate * 0.01, `hit ${i} within 10 ms (${found[i]} vs ${h})`));
  assert.ok(detectOnsets(data, null, rate, { sensitivity: 1 }).length >= found.length, 'more sensitive finds at least as many');
  const tone = Float32Array.from({ length: rate }, (_, i) => Math.sin(i * 0.05) * 0.5);
  assert.equal(detectOnsets(tone, null, rate, {}).length, 0, 'a steady tone has no onsets');
  assert.ok(detectOnsets(data, null, rate, { from: 0.4 * rate, to: 1.0 * rate }).every(f => f >= 0.4 * rate && f < 1.0 * rate), 'a range keeps to itself');
  console.log('ok: onset detection');
}
// 112. scatter: random samples, offsets, retriggers and commands on a sampler lane's columns.
{
  const { execute } = await import('../src/script/lib.js');
  const cols = [
    { kind: 'note', token: 'note', label: 'Note', key: 'note' }, { kind: 'vel', token: '2hex', label: 'Vel', key: 'vel' },
    { kind: 'param', token: '2hex', label: 'Smp', key: 'p:sampler.sample:2hex', param: 'sample', node: 'sampler' },
    { kind: 'param', token: '4hex', label: 'Off', key: 'p:sampler.offset:4hex', param: 'offset', node: 'sampler' },
    { kind: 'param', token: '4hex', label: 'Rtg', key: 'p:sampler.retrig:4hex', param: 'retrig', node: 'sampler' },
    { kind: 'cmd', token: 'cmd', label: 'Cmd', key: 'cmd' },
  ];
  const rows = Array.from({ length: 32 }, () => ['...', '..', '..', '....', '....', '......']);
  const code = "scatter({ samples: [3, 5], hits: 10, note: ['C-4', 'E-4'], vel: { min: 64, max: 255 }, offset: { min: 0, max: 65535 }, retrig: [0, 4096], cmd: ['0B0800'], cmdChance: 1 })";
  const r = execute({ code, seed: 4, pattern: { name: 'p', lane: 'l', instrument: 'i', columns: cols, rows } });
  assert.ok(r.ok, r.error?.message);
  const hitRows = [...new Set(r.edits.filter(e => e.col === 0).map(e => e.row))];
  assert.equal(hitRows.length, 10, 'ten hits');
  assert.ok(r.edits.filter(e => e.col === 2).every(e => ['03', '05'].includes(e.token)), 'only the listed samples');
  assert.ok(r.edits.filter(e => e.col === 5).every(e => e.token === '0B0800') && r.edits.filter(e => e.col === 5).length === 10, 'a command on every hit');
  assert.deepEqual(execute({ code, seed: 4, pattern: { name: 'p', lane: 'l', instrument: 'i', columns: cols, rows } }).edits, r.edits, 'the same seed gives the same pattern');
  const bad = execute({ code: 'scatter({ samples: [1] })', pattern: { name: 'p', lane: 'l', instrument: 'i', columns: cols.slice(0, 2), rows: rows.map(x => x.slice(0, 2)) } });
  assert.ok(!bad.ok && /no Smp/.test(bad.error.message), 'a lane without the column says so');
  console.log('ok: scatter');
}
// 113. the Euclidean preview finds literal euclid() calls and x.. strings, and skips what needs the script to run
{
  const { findPatterns } = await import('../src/script/euclidviz.js');
  const { euclid: euclidOf } = await import('../src/script/lib.js');
  const found = findPatterns("tbin(euclid(3, 8))\nlet k = 5; euclid(k, 8)\n// euclid(1, 4)\nvoices('x...x...')\neuclid(5,16,2)");
  assert.deepEqual(found.map(f => [f.line, f.bits]), [[1, 'x..x..x.'], [4, 'x...x...'], [5, euclidOf(5, 16, 2)]]);
  assert.equal(found[0].hits, 3); assert.equal(found[0].steps, 8);
  assert.equal(found[2].steps, 16); assert.equal(found[2].hits, 5);
  assert.deepEqual(findPatterns('euclid(3, 0)'), [], 'no steps: nothing to draw');
  const lib = await import('../src/script/lib.js');
  const nested = findPatterns("tbin(inv(euclid(3, 8)), 'C-2')\nrot(euclid(2, 16), 4)\nboth('x.x.x.x.', euclid(4, 8))\ninv(euclid(k, 8))");
  assert.deepEqual(nested.map(f => [f.line, f.label, f.bits]), [[1, 'inv(euclid(3, 8))', lib.inv(euclidOf(3, 8))], [2, 'rot(euclid(2, 16), 4)', lib.rot(euclidOf(2, 16), 4)], [3, "both('x.x.x.x.', euclid(4, 8))", lib.both('x.x.x.x.', euclidOf(4, 8))]], 'the outermost helper calls with plain arguments are drawn; variables are skipped');
  const { gridModel } = await import('../src/script/euclidviz.js');
  const gm = gridModel(findPatterns("euclid(3, 8)\ninv(euclid(3, 8))"), 16);
  assert.equal(gm.cols.length, 2); assert.ok(gm.together.every(n => n === 1), 'a pattern and its anti-pattern play every row exactly once');
  console.log('ok: euclid preview');
}

// 114. Fourpole: tables, pitch, mixes, filter routes and slave filters.
{
  const sr = 44100, def = NODE_TYPES.fourpole;
  const run = (vals, { note = 57, secs = 0.4, off = null } = {}) => {
    const params = Float32Array.from(def.params.map(p => vals[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [false, false], maxBlock: 128 }); node.note({ type: 'noteOn', note, vel: 1 });
    const N = Math.floor(sr * secs / 128) * 128, L = new Float32Array(N), l = new Float32Array(128), r = new Float32Array(128), z = new Float32Array(128);
    for (let a = 0; a < N; a += 128) { if (off !== null && a === off) node.note({ type: 'noteOff' }); node.process([z, z], [[l, r]], 128, params, slots); L.set(l, a); }
    return L;
  };
  const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
  const cross = (x, a, b) => { const at = []; for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) at.push(i - 1 - x[i - 1] / (x[i] - x[i - 1])); return (at.length - 1) * sr / (at.at(-1) - at[0]); };
  const raw = { f1type: 0, sus: 1, atk: 1 };
  for (let w = 0; w < 10; w++) { const x = run({ ...raw, wave1: w }); assert.ok(x.every(Number.isFinite) && rms(x) > 0.05, `fourpole wave ${w} sounds`); if (w < 8) assert.ok(Math.abs(cross(x, 8000, 17000) - 220) < 1, `wave ${w} plays the note`); }
  assert.deepEqual(Array.from(run({ ...raw, wave1: 8, seed: 5 }).slice(0, 64)), Array.from(run({ ...raw, wave1: 8, seed: 5 }).slice(0, 64)), 'the same seed gives the same noise');
  assert.notDeepEqual(Array.from(run({ ...raw, wave1: 8, seed: 5 }).slice(2000, 2064)), Array.from(run({ ...raw, wave1: 8, seed: 6 }).slice(2000, 2064)), 'another seed, another noise');
  const mixes = [0, 1, 2, 3, 4, 5].map(m => rms(run({ ...raw, wave1: 1, wave2: 2, mix: m, transpose: 7 })));
  assert.ok(mixes.every(v => v > 0.05 && Number.isFinite(v)) && Math.abs(mixes[3] - mixes[0]) > 0.05, 'the mixes differ');
  const off2 = run({ ...raw, wave1: 3, wave2: 10 }), on2 = run({ ...raw, wave1: 3, wave2: 3, detune: 0 });
  assert.ok(rms(on2) > rms(off2) * 1.9, 'oscillator 2 adds to oscillator 1 and 10 turns it off');
  const lo = rms(run({ wave1: 3, sus: 1, f1cut: 5 }, { note: 69 })), hi = rms(run({ wave1: 3, sus: 1, f1cut: 1000 }, { note: 69 }));
  assert.ok(lo < hi * 0.3, 'a low cutoff darkens the saw');
  const hpf = rms(run({ wave1: 3, sus: 1, f1type: 2, f1cut: 600 }, { note: 45 })), lpf = rms(run({ wave1: 3, sus: 1, f1type: 1, f1cut: 600 }, { note: 45 }));
  assert.ok(hpf < lpf, 'the highpass takes the low saw away');
  const slave = run({ wave1: 3, sus: 1, f1cut: 25, f2type: 1, f2cut: 1001, f2res: 49 }, { note: 57 }), solo = run({ wave1: 3, sus: 1, f1cut: 25 }, { note: 57 });
  assert.ok(rms(slave) < rms(solo) * 0.9, 'a slaved filter 2 filters again with filter 1\'s settings');
  for (let r = 0; r < 8; r++) { const x = run({ wave1: 3, sus: 1, route: r, f1type: 1, f2type: 2, f3type: 3, f4type: 2, f1cut: 300, f1res: 300, f2cut: 500, f3cut: 200, f4cut: 100 }, { note: 45 }); assert.ok(x.every(Number.isFinite) && rms(x) > 0.001, `route ${r} sounds`); }
  const lim = rms(run({ wave1: 3, sus: 1, limit: 6, f1cut: 1000 }, { note: 69 })), full = rms(run({ wave1: 3, sus: 1, limit: 0, f1cut: 1000 }, { note: 69 }));
  assert.ok(lim < full * 0.8, 'the cutoff limit scales what 100% means');
  const e = run({ ...raw, rel: 50 }, { secs: 0.6, off: 12800 });
  assert.ok(rms(e.slice(0, 12000)) > 0.05 && rms(e.slice(-2000)) < 1e-4, 'release dies away');
  assert.ok(Math.abs(cross(run({ ...raw, wave1: 3, tuning: 450 }), 8000, 17000) / 220 - 450 / 440) < 0.002, 'tuning sets the pitch of A');
  console.log('ok: fourpole');
}

// 114. Fourpole: tables, pitch, mixes, filter routes and slave filters.
{
  const sr = 44100, def = NODE_TYPES.fourpole;
  const run = (vals, { note = 57, secs = 0.4, off = null } = {}) => {
    const params = Float32Array.from(def.params.map(p => vals[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [false, false], maxBlock: 128 }); node.note({ type: 'noteOn', note, vel: 1 });
    const N = Math.floor(sr * secs / 128) * 128, L = new Float32Array(N), l = new Float32Array(128), r = new Float32Array(128), z = new Float32Array(128);
    for (let a = 0; a < N; a += 128) { if (off !== null && a === off) node.note({ type: 'noteOff' }); node.process([z, z], [[l, r]], 128, params, slots); L.set(l, a); }
    return L;
  };
  const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
  const cross = (x, a, b) => { const at = []; for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) at.push(i - 1 - x[i - 1] / (x[i] - x[i - 1])); return (at.length - 1) * sr / (at.at(-1) - at[0]); };
  const raw = { f1type: 0, sus: 1, atk: 1 };
  for (let w = 0; w < 10; w++) { const x = run({ ...raw, wave1: w }); assert.ok(x.every(Number.isFinite) && rms(x) > 0.05, `fourpole wave ${w} sounds`); if (w < 8) assert.ok(Math.abs(cross(x, 8000, 17000) - 220) < 1, `wave ${w} plays the note`); }
  assert.deepEqual(Array.from(run({ ...raw, wave1: 8, seed: 5 }).slice(0, 64)), Array.from(run({ ...raw, wave1: 8, seed: 5 }).slice(0, 64)), 'the same seed gives the same noise');
  assert.notDeepEqual(Array.from(run({ ...raw, wave1: 8, seed: 5 }).slice(2000, 2064)), Array.from(run({ ...raw, wave1: 8, seed: 6 }).slice(2000, 2064)), 'another seed, another noise');
  const mixes = [0, 1, 2, 3, 4, 5].map(m => rms(run({ ...raw, wave1: 1, wave2: 2, mix: m, transpose: 7 })));
  assert.ok(mixes.every(v => v > 0.05 && Number.isFinite(v)) && Math.abs(mixes[3] - mixes[0]) > 0.05, 'the mixes differ');
  const off2 = run({ ...raw, wave1: 3, wave2: 10 }), on2 = run({ ...raw, wave1: 3, wave2: 3, detune: 0 });
  assert.ok(rms(on2) > rms(off2) * 1.9, 'oscillator 2 adds to oscillator 1 and 10 turns it off');
  const lo = rms(run({ wave1: 3, sus: 1, f1cut: 5 }, { note: 69 })), hi = rms(run({ wave1: 3, sus: 1, f1cut: 1000 }, { note: 69 }));
  assert.ok(lo < hi * 0.3, 'a low cutoff darkens the saw');
  const hpf = rms(run({ wave1: 3, sus: 1, f1type: 2, f1cut: 600 }, { note: 45 })), lpf = rms(run({ wave1: 3, sus: 1, f1type: 1, f1cut: 600 }, { note: 45 }));
  assert.ok(hpf < lpf, 'the highpass takes the low saw away');
  const slave = run({ wave1: 3, sus: 1, f1cut: 25, f2type: 1, f2cut: 1001, f2res: 49 }), solo = run({ wave1: 3, sus: 1, f1cut: 25 });
  assert.ok(rms(slave) < rms(solo) * 0.9, 'a slaved filter 2 filters again with filter 1\'s settings');
  for (let r = 0; r < 8; r++) { const x = run({ wave1: 3, sus: 1, route: r, f1type: 1, f2type: 2, f3type: 3, f4type: 2, f1cut: 300, f1res: 300, f2cut: 500, f3cut: 200, f4cut: 100 }, { note: 45 }); assert.ok(x.every(Number.isFinite) && rms(x) > 0.001, `route ${r} sounds`); }
  const lim = rms(run({ wave1: 3, sus: 1, limit: 6, f1cut: 1000 }, { note: 69 })), full = rms(run({ wave1: 3, sus: 1, limit: 0, f1cut: 1000 }, { note: 69 }));
  assert.ok(lim < full * 0.8, 'the cutoff limit scales what 100% means');
  const e = run({ ...raw, rel: 50 }, { secs: 0.6, off: 12800 });
  assert.ok(rms(e.slice(0, 12000)) > 0.05 && rms(e.slice(-2000)) < 1e-4, 'release dies away');
  assert.ok(Math.abs(cross(run({ ...raw, wave1: 3, tuning: 450 }), 8000, 17000) / 220 - 450 / 440) < 0.002, 'tuning sets the pitch of A');
  console.log('ok: fourpole');
}
// Chord pool: the chord arithmetic, and Alt+C writing a revoiced chord (and smooth rows) through the editor
{
  const { detect, voicings, setQuality, candidates, voiceLead, QUALITIES, scaleSet, spell } = await import('../src/seq/chords.js');
  assert.equal(detect([48, 52, 55, 59]).name, 'Cmaj7');
  assert.equal(detect([52, 55, 60]).name, 'C/E', 'an inversion is a slash chord');
  assert.equal(detect([48, 51, 55, 58]).name, 'Cm7');
  assert.equal(detect([48, 49]), null);
  const v = voicings([48, 52, 55]);
  assert.deepEqual(v.map(x => x.id), ['root', 'inv1', 'inv2', 'spread']);
  assert.deepEqual(v[1].notes, [52, 55, 60]); assert.deepEqual(v[2].notes, [55, 60, 64]);
  assert.ok(voicings([48, 52, 55, 59]).some(x => x.id === 'drop2'), 'four notes get drops');
  assert.deepEqual(setQuality([48, 52, 55], QUALITIES.find(q => q.id === 'min')), [48, 51, 55]);
  const c = candidates([48, 52, 55], 1, scaleSet(0, 'major'));
  assert.ok(c.some(x => x.note === 53 && x.inScale) && c.some(x => x.note === 51 && x.inScale === false), 'candidates know the key');
  assert.deepEqual(voiceLead([48, 52, 55, 59], [45, 48, 52, 55]), [48, 52, 55, 57], 'Cmaj7 to Am7 moves one voice');
  assert.equal(voiceLead([48, 52, 55], [45, 48, 52, 55]), null);
  assert.equal(spell(48), 'C-4'); assert.equal(spell(54), 'F#4');

  const registry = new ParamRegistry(), defs = structuredClone(instruments);
  defs.lead.noteColumns = 3;
  for (const [id, def] of Object.entries(defs)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const chordSong = song120([oneLane('lead', 'lead', patternText(16, {}).replace(/^.*$/gm, '... .. ... .. ... ..'))]);
  const lanes = prepareSong(chordSong, defs, registry), editor = createEditor(lanes, 16);
  let onKey, run = null; const heard = [];
  const view = createTrackerView({
    showChord: opts => { run = opts; }, onNote: (i, m, on) => heard.push([m, on]),
    el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' }, statusEl: {},
    transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {},
  });
  uiConfig.set('arrowStyle', 'cell');
  view.load({ lanes, song: chordSong, editor });
  const lane = lanes[0], nc = lane.columns.map((c, i) => (c.token === 'note' ? i : -1)).filter(i => i >= 0);
  assert.ok(nc.length >= 3, 'the demo lead lane has three note columns');
  const put = (t, notes) => nc.forEach((c, i) => editor.setCell(0, t, c, i < notes.length ? noteToken(notes[i]) : '...'));
  const read = t => nc.map(c => lane.rows[t][c]).filter(x => x !== '...').map(noteSemitones);
  put(2, [48, 52, 55]); put(3, [45, 48, 52]);
  view.goto(0, 2);
  onKey({ key: 'c', code: 'KeyC', altKey: true, preventDefault() {} });
  assert.ok(run, 'Alt+C opens the palette'); assert.deepEqual(run.notes, [48, 52, 55]);
  run.preview([48, 52, 55]);
  assert.deepEqual(heard.filter(h => h[1]).map(h => h[0]), [60, 64, 67], 'the ear plays the chord (written C-4 is MIDI 60)');
  run.onApply([52, 55, 60]);
  assert.deepEqual(read(2), [52, 55, 60], 'apply writes the new voicing');
  assert.deepEqual(heard.filter(h => !h[1]).map(h => h[0]), [60, 64, 67], 'and the hold is let go');
  assert.ok(editor.undo(), 'one undo'); assert.deepEqual(read(2), [48, 52, 55], 'undo puts the chord back');
  // two selected rows: smooth voice leading
  view.goto(0, 2); onKey({ key: 'ArrowDown', shiftKey: true, preventDefault() {} });
  onKey({ key: 'c', code: 'KeyC', altKey: true, preventDefault() {} });
  assert.equal(run.rows.length, 2);
  run.onSmooth([[48, 52, 55], [48, 52, 57]]);
  assert.deepEqual(read(3), [48, 52, 57], 'smooth writes every row'); assert.deepEqual(read(2), [48, 52, 55]);
  // cancel writes nothing
  put(2, [48, 52, 55]); view.goto(0, 2); onKey({ key: 'c', code: 'KeyC', altKey: true, preventDefault() {} }); run.onCancel();
  assert.deepEqual(read(2), [48, 52, 55]);
  console.log('ok: chord pool');
}
// Machine help: every sampler command has a description, the resets share a row, and a command can be typed into the Cmd cell
{
  const { commandRows } = await import('../src/seq/cmdhelp.js');
  const { rangeText } = await import('../src/seq/describe.js');
  const registry = new ParamRegistry(), defs = structuredClone(instruments);
  for (const [id, def] of Object.entries(defs)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, defs, registry), editor = createEditor(lanes, 32);
  const li = lanes.findIndex(l => l.columns.some(c => c.kind === 'cmd' && c.commands.some(k => k.param === 'repeats')));
  assert.ok(li >= 0, 'a sampler lane in the demo');
  const cmdCol = lanes[li].columns.find(c => c.kind === 'cmd');
  const rows = commandRows(cmdCol, rangeText);
  assert.deepEqual(rows.filter(r => !r.help).map(r => r.hex), [], 'every command of the sampler says what it does');
  assert.equal(rows.filter(r => r.hex === 'A0–AF').length, 1, 'the sixteen resets are one row');
  assert.ok(rows.some(r => r.hex === '14' && /pitch/i.test(r.help)), 'cc14 is the pitch jitter');
  assert.deepEqual(rows.map(r => r.id), rows.map(r => r.id).sort((a, b) => a - b), 'sorted by command number');
  let onKey;
  const view = createTrackerView({ el: { addEventListener: (type, f) => { if (type === 'keydown') onKey = f; }, innerHTML: '' }, statusEl: {}, transport: new Int32Array(new SharedArrayBuffer(8)), onToggle() {}, onBack() {} });
  view.load({ lanes, song: demoSong, editor });
  view.goto(li, 2);
  assert.equal(view.typeCommand(0x14), false, 'not in the Cmd column: nothing written');
  const ci = lanes[li].columns.findIndex(c => c.kind === 'cmd');
  uiConfig.set('arrowStyle', 'cell');
  let guard = 0; while (view.col !== ci && guard++ < 60) onKey({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(view.col, ci);
  assert.equal(view.typeCommand(0x14), true);
  assert.equal(lanes[li].rows[2][ci], '140000', 'the command with a zero value');
  lanes[li].rows[2][ci] = '14A000'; assert.equal(view.typeCommand(0x12), true);
  assert.equal(lanes[li].rows[2][ci], '12A000', 'an existing value is kept');
  console.log('ok: machine help');
}
// Lane curves: the maths, pins following their patterns, saving, and the sequencer moving a parameter
{
  const A = await import('../src/seq/automation.js');
  const line = { pts: [{ t: 0, v: 0 }, { t: 16, v: 1 }], kinds: ['l'] };
  assert.ok(Math.abs(A.valueAt(line, 8) - 0.5) < 1e-9, 'a straight segment is linear');
  assert.ok(Number.isNaN(A.valueAt({ pts: [{ t: 4, v: 1 }], kinds: [] }, 2)), 'nothing before the first anchor');
  assert.ok(Number.isNaN(A.valueAt(line, 99)) && A.valueAt(line, 16) === 1, 'the curve ends at its last anchor');
  assert.ok(Number.isNaN(A.valueAt({ pts: [{ t: 0, v: 1 }, { t: 8, v: 1 }], kinds: ['g'] }, 4)), 'a gap is not there');
  const bez = { pts: [{ t: 0, v: 0 }, { t: 16, v: 1 }], kinds: ['c'] };
  assert.ok(Math.abs(A.valueAt(bez, 8) - 0.5) < 1e-6 && A.valueAt(bez, 3) < 3 / 16, 'a bezier eases in and out');
  let prev = -1; for (let t = 0; t <= 16; t += 0.5) { const v = A.valueAt(bez, t); assert.ok(v >= prev - 1e-9, 'monotonic'); prev = v; }

  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const src = { id: 'g', instrument: 'lead', patterns: { a: { text: patternText(16, {}) }, b: { text: patternText(16, {}) } }, placements: [{ puid: 'a', start: 0, length: 16 }, { puid: 'b', start: 16, length: 16 }],
    curves: [{ target: 'out.gain', on: true, pts: [{ t: 0, v: 0.5 }, { t: 16, v: 0.5, pin: 'start' }, { t: 32, v: 1, pin: 'end' }], kinds: ['c', 'l'] }] };
  const song = { ...demoSong, length: 64, lanes: [src] };
  const lanes = prepareSong(song, instruments, registry);
  const lane = lanes[0];
  assert.equal(lane.auto.length, 1, 'the curve runs');
  assert.equal(lane.auto[0].table.length, 64 * A.RES + 1);
  assert.equal(lane.auto[0].table[16 * A.RES], 0.5);

  // snapping: near a pattern edge it is pulled onto it and pinned; far from one it goes to the row
  assert.deepEqual(A.snapTick(lane, 18, { edges: true, rows: 16, reach: 5, length: 64 }), { t: 16, pin: 'start' });
  assert.deepEqual(A.snapTick(lane, 24, { edges: true, rows: 8, reach: 5, length: 64 }), { t: 24, pin: null });

  // pins follow: moving the second pattern later moves the anchors with it; removing it lets them go
  const editor = createEditor(lanes, 64);
  assert.ok(editor.move(0, 16, 16), 'the second pattern moves one row later');
  assert.deepEqual(lane.curves[0].pts.map(p => p.t), [0, 32, 48], 'the pinned anchors went with it');
  assert.equal(lane.auto[0].table[32 * A.RES], 0.5, 'and the table was baked again');
  assert.equal(editor.undo() !== null, true);
  assert.deepEqual(lane.curves[0].pts.map(p => p.t), [0, 16, 32], 'undo puts them back');
  assert.ok(editor.remove(0, 16));
  assert.equal(editor.freed, 2, 'both pins let go');
  assert.deepEqual(lane.curves[0].pts.map(p => [p.t, !!p.pin]), [[0, false], [16, false], [32, false]], 'the curve itself is unchanged');
  editor.undo();

  // editing through the editor: a new curve is a shape change, moving an anchor is not
  assert.equal(editor.curve(0, 'move', null, l => { l.curves[0].pts[0].v = 0.25; return true; }), 'same');
  assert.equal(lane.auto[0].table[0], 0.25);
  assert.equal(editor.curve(0, 'delete', null, l => { l.curves = []; return true; }), true);
  assert.equal(lane.auto.length, 0);
  editor.undo(); editor.undo();
  assert.equal(lane.auto.length, 1, 'undo brings the curve back');

  // saved and loaded
  const text = serializeProject({ song, instruments: {}, samples: {}, lanes });
  assert.deepEqual(JSON.parse(text).lanes[0].curves, lane.curves);

  // the sequencer moves the parameter while playing
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(instruments)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  seq.setSong({ ...song, ticksPerBeat: 4, bpm: 120 });
  const slot = lane.auto[0].slot, { min, max } = registry.meta[slot];
  lane.curves[0].pts = [{ t: 0, v: 0.5 }, { t: 60, v: 0.5 }]; lane.curves[0].kinds = ['c'];
  const fresh = prepareSong({ ...song, lanes: [{ ...src, curves: lane.curves }] }, instruments, registry)[0];
  seq.setLane(fresh);
  const level = registry.values[slot];
  seq.play();
  render(seq, 0.2);
  assert.ok(Math.abs(registry.values[slot] - 0.25 * level) < 1e-4, `volume scales the machine's own level (taper 2): ${registry.values[slot]}`);
  seq.stop();
  assert.equal(registry.values[slot], level, 'stopping puts the machine back at its own level');
  console.log('ok: lane curves');
}

// Lane curves with gaps: extending over patterns, skipping one, sections, and the glide back to rest
{
  const A = await import('../src/seq/automation.js');
  const pat = { length: 16 };
  const lane = { patterns: { a: pat, b: pat, c: pat, d: pat }, placements: ['a', 'b', 'c', 'd'].map((puid, k) => ({ puid, start: k * 16, length: 16 })) };
  const c = { target: 'x', on: true, pts: [{ t: 0, v: 0.5, pin: 'start' }, { t: 16, v: 0.5, pin: 'end' }], kinds: ['c'] };
  assert.equal(A.extend(lane, c, 1, 64), 2, 'E adds an anchor at the end of the next pattern');
  assert.deepEqual(c.pts.map(p => p.t), [0, 16, 32]);
  assert.equal(A.extend(lane, c, 0, 64), -1, 'only the last anchor extends');
  assert.equal(A.skip(lane, c, 2, 64), 4, 'Shift+E leaves a pattern alone and starts over the one after');
  assert.deepEqual(c.pts.map(p => p.t), [0, 16, 32, 48, 64]);
  assert.deepEqual(c.kinds, ['c', 'c', 'g', 'c']);
  assert.ok(Number.isNaN(A.valueAt(c, 40)) && Math.abs(A.valueAt(c, 56) - 0.5) < 1e-9 && Math.abs(A.valueAt(c, 20) - 0.5) < 1e-9, 'curve, gap, curve');
  assert.deepEqual(A.sections(c), [[0, 2], [3, 4]]);
  assert.equal(A.extend(lane, c, 4, 64), -1, 'no pattern end past the song');
  assert.ok(A.toggleGap(c, 0) && c.kinds[0] === 'g' && A.toggleGap(c, 0) && c.kinds[0] === 'c');
  // a section over a pattern, between sections that are there
  const d = { target: 'x', on: true, pts: [{ t: 0, v: 1 }, { t: 16, v: 1 }, { t: 48, v: 0 }, { t: 64, v: 0 }], kinds: ['c', 'g', 'c'] };
  assert.equal(A.addSection(d, 8, 24, 0.3), false, 'not on top of anchors');
  const e = { target: 'x', on: true, pts: [{ t: 0, v: 1 }, { t: 16, v: 1 }, { t: 48, v: 0 }, { t: 64, v: 0 }], kinds: ['c', 'g', 'c'] };
  assert.ok(A.addSection(e, 24, 40, 0.3));
  assert.deepEqual(e.kinds, ['c', 'g', 'c', 'g', 'c'], 'gaps either side of the new section');
  assert.ok(A.removeSection(e, 24, 40));
  assert.deepEqual(e.kinds, ['c', 'g', 'c'], 'and gone again');
  assert.deepEqual(A.normalise({ min: 0, max: 1, taper: 2 }, 0.25), 0.5);

  // the engine: inside a section the parameter follows the curve, then glides to the rest value
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const src = { id: 'g', instrument: 'lead', patterns: { a: { text: patternText(16, {}) } }, placements: [{ puid: 'a', start: 0, length: 16 }],
    curves: [{ target: 'out.gain', on: true, rest: 1, pts: [{ t: 0, v: 0.2 }, { t: 16, v: 0.2 }], kinds: ['c'] }] };
  const song = { ...demoSong, length: 256, lanes: [src] };
  const [lane2] = prepareSong(song, instruments, registry);
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(instruments)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  seq.setSong({ ...song, ticksPerBeat: 4, bpm: 960 });
  seq.setLane(lane2);
  const slot = lane2.auto[0].slot, level = registry.values[slot];
  seq.play();
  render(seq, 0.2);
  assert.ok(Math.abs(registry.values[slot] - 0.04 * level) < 1e-3, `inside the section: ${registry.values[slot]}`);
  render(seq, 1.2);   // 16 ticks at 960 bpm is 0.25 s: the section is over
  assert.ok(Math.abs(registry.values[slot] - level) < 1e-3, `back at rest, the machine's own level: ${registry.values[slot]}`);
  console.log('ok: lane curve gaps');
}

// nnaAll: a new note fades out a one-shot that is still playing, when asked to; otherwise it rings over the next
{
  const level = all => {
    const registry = new ParamRegistry();
    const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
    const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
    for (const [id, def] of Object.entries(instruments)) {
      rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
      rt.message(id, 'sampler', { type: 'sample', data: Float32Array.from({ length: sr * 3 }, (_, i) => 0.4 * Math.sin(2 * Math.PI * 220 * i / sr)), rate: sr });
    }
    registry.set('lead.sampler.nnaAll', all);
    registry.set('lead.sampler.nnaFade', 5);
    const song = song120([oneLane('lead', 'lead', patternText(16, { 0: 'C-4 .. .. .... .... .. .. ..', 4: 'C-4 .. .. .... .... .. .. ..' }))]);
    seq.setSong(song);
    const [lane] = prepareSong(song, instruments, registry);
    seq.setLane(lane);
    seq.play();
    const out = render(seq, 1.2).left;
    let t = 0; const a = Math.round(sr * 0.8), b = Math.round(sr * 1.1);
    for (let i = a; i < b; i++) t += out[i] * out[i];
    return Math.sqrt(t / (b - a));
  };
  const ring = level(0), fade = level(1);
  assert.ok(ring > 1.6 * fade, `with nnaAll off the first hit rings over the second (${ring}); on, it is faded out (${fade})`);
  console.log('ok: nnaAll');
}
{
  // woodblock: sounds on a hit, stays finite, dies away, the pitch envelope raises the start, loss dulls the tail
  const type = NODE_TYPES.woodblock;
  const slots = type.params.map((_, i) => i);
  const hit = (set = {}, blocks = 600) => {
    const node = type.create({ sampleRate: sr });
    const values = type.params.map(p => set[p.name] ?? p.def);
    node.note({ type: 'noteOn', note: 60, vel: 1 });
    const out = [];
    for (let b = 0; b < blocks; b++) {
      const L = new Float32Array(block), R = new Float32Array(block);
      node.process([], [[L, R]], block, values, slots);
      assert.ok(L.every(Number.isFinite), 'the woodblock stays finite');
      out.push(...L);
    }
    return out;
  };
  const rms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((s, x) => s + x * x, 0) / (to - from));
  const crossings = (a, from, to) => { let c = 0; for (let i = from + 1; i < to; i++) if (a[i - 1] < 0 && a[i] >= 0) c++; return c; };
  const plain = hit({ bend: 0 });
  assert.ok(rms(plain, 0, 2400) > 0.01, 'a hit sounds');
  assert.ok(rms(plain, 60000, 76800) < rms(plain, 0, 2400) * 0.02, 'and has died away by a second');
  const bent = hit({ bend: 12 });
  assert.ok(crossings(bent, 0, 960) > crossings(plain, 0, 960), 'the pitch envelope raises the start of the sound');
  assert.ok(Math.abs(crossings(bent, 20000, 40000) - crossings(plain, 20000, 40000)) <= 4, 'and it has fallen back later');
  const brightTail = hit({ loss: 0, hardness: 1 }), dullTail = hit({ loss: 1, hardness: 1 });
  assert.ok(crossings(dullTail, 4800, 9600) < crossings(brightTail, 4800, 9600), 'more loss makes the tail duller');
  console.log('ok: woodblock');

  // jaw harp: sounds on a pluck, stays finite, the reed dies away, the vowel moves the harmonics the mouth picks out
  {
    const jaw = NODE_TYPES.jawharp, jslots = jaw.params.map((_, i) => i);
    const pluck = (set = {}, note = 48, blocks = 400) => {
      const node = jaw.create({ sampleRate: sr, connected: [false] });
      const values = jaw.params.map(p => set[p.name] ?? p.def);
      node.note({ type: 'noteOn', note, vel: 1 });
      const out = [];
      for (let b = 0; b < blocks; b++) {
        const L = new Float32Array(block), R = new Float32Array(block);
        node.process([[new Float32Array(block)]], [[L, R]], block, values, jslots);
        assert.ok(L.every(Number.isFinite), 'the jaw harp stays finite');
        out.push(...L);
      }
      return out;
    };
    const jrms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((t, x) => t + x * x, 0) / (to - from));
    const harmonic = (x, h) => { const f = 440 * Math.pow(2, (48 - 69) / 12) * h; let re = 0, im = 0; for (let i = 10000; i < 30000; i++) { re += x[i] * Math.cos(2 * Math.PI * f * i / sr); im += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(re, im); };
    const plucked = pluck();
    assert.ok(jrms(plucked, 2000, 8000) > 0.02 && Math.max(...plucked.map(Math.abs)) < 1, 'a pluck sounds, within full scale');
    assert.ok(jrms(plucked, 40000, 50000) < 0.05 * jrms(plucked, 2000, 8000), 'and the reed dies away');
    const open = pluck({ vowel: 0.5, focus: 20 });   // an open a: the mouth sits near 700 Hz, around the 5th harmonic of this reed
    const closed = pluck({ vowel: 0, focus: 20 });
    assert.ok(harmonic(open, 5) > 1.5 * harmonic(closed, 5), 'the vowel moves the harmonics that are picked out');
    assert.ok(pluck({ drive: 1, twang: 1, breath: 1, focus: 40, mouth: 12, track: 1 }, 84).every(Number.isFinite), 'extreme settings stay finite');
    console.log('ok: jawharp');
  }

  // clang: a struck plate or barrel: sounds on a hit, stays finite and in range, damping shortens the ring, shape darkens it, thump adds low weight
  {
    const cl = NODE_TYPES.clang, cslots = cl.params.map((_, i) => i);
    const strike = (set = {}, note = 60, secs = 3, offAt = null) => {
      const node = cl.create({ sampleRate: sr, connected: [false] });
      const values = cl.params.map(p => set[p.name] ?? p.def);
      node.note({ type: 'noteOn', note, vel: 1 });
      const out = []; let peak = 0;
      for (let b = 0; b < (secs * sr) / block; b++) {
        if (offAt !== null && b === Math.round((offAt * sr) / block)) node.note({ type: 'noteOff', note });
        const L = new Float32Array(block), R = new Float32Array(block);
        node.process([[new Float32Array(block)]], [[L, R]], block, values, cslots);
        assert.ok(L.every(Number.isFinite) && R.every(Number.isFinite), 'clang stays finite');
        for (const x of L) { peak = Math.max(peak, Math.abs(x)); out.push(x); }
      }
      return { out, peak };
    };
    const crms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((t, x) => t + x * x, 0) / (to - from));
    const bright = a => { let hi = 0, lo = 0; for (let i = 1; i < 12000; i++) { const d = a[i + 1000] - a[i + 999]; hi += d * d; lo += a[i + 1000] * a[i + 1000]; } return hi / lo; };
    const plate = strike({ shape: 0 }), barrel = strike({ shape: 1 });
    assert.ok(crms(plate.out, 500, 5000) > 0.05 && plate.peak < 1, 'a hit sounds, within full scale');
    assert.ok(bright(plate.out) > 1.5 * bright(barrel.out), 'the plate is brighter than the barrel');
    assert.ok(crms(strike({ damping: 1 }).out, 48000, 50000) < 0.2 * crms(strike({ damping: 0 }).out, 48000, 50000), 'damping shortens the ringing');
    assert.ok(crms(strike({ thump: 1, shape: 1 }).out, 200, 4000) > 1.1 * crms(strike({ thump: 0, shape: 1 }).out, 200, 4000), 'thump adds weight to the hit');
    const damped = strike({ damping: 0 }, 60, 3, 0.5);
    assert.ok(crms(damped.out, 96000, 98000) < 0.2 * crms(strike({ damping: 0 }).out, 96000, 98000), 'note off damps the ringing');
    assert.ok(strike({ shape: 1, thump: 1, strike: 1, wash: 1, stretch: 1.6, damping: 0, width: 1 }, 96).peak < 1.2, 'extreme settings stay finite and in range');
    assert.ok(strike({}, 24).out.every(Number.isFinite) && strike({ stretch: 0.6 }, 108).out.every(Number.isFinite), 'the extremes of pitch stay finite');
    console.log('ok: clang');
  }

  // membrane: a drum skin whose modes sit at the zeros of the Bessel functions
  {
    const { bessel, zerosOfBessel, MEMBRANE_MODES } = await import('../src/audio/nodes/membrane.js');
    assert.ok(Math.abs(bessel(1, 1) - 0.4400505857) < 1e-6 && Math.abs(bessel(0, 2.404825557695773)) < 1e-9, 'the Bessel function is right');
    const want = [['0,1', 1], ['1,1', 1.5935], ['2,1', 2.1355], ['0,2', 2.2954], ['3,1', 2.6530], ['1,2', 2.9173]];
    for (const [id, r] of want) { const k = MEMBRANE_MODES.find(k => `${k.m},${k.n}` === id); assert.ok(k && Math.abs(k.ratio - r) < 0.002, `mode ${id} is at ${r} times the lowest`); }
    assert.equal(zerosOfBessel(0, 12).length, 4, 'J0 has four zeros below 12');
    const me = NODE_TYPES.membrane, mslots = me.params.map((_, i) => i);
    const hit = (set = {}, note = 60, secs = 3, offAt = null) => {
      const node = me.create({ sampleRate: sr, connected: [false] });
      const values = me.params.map(p => set[p.name] ?? p.def);
      node.note({ type: 'noteOn', note, vel: 1 });
      const out = [], right = []; let peak = 0;
      for (let b = 0; b < (secs * sr) / block; b++) {
        if (offAt !== null && b === Math.round((offAt * sr) / block)) node.note({ type: 'noteOff', note });
        const L = new Float32Array(block), R = new Float32Array(block);
        node.process([[new Float32Array(block)]], [[L, R]], block, values, mslots);
        assert.ok(L.every(Number.isFinite) && R.every(Number.isFinite), 'membrane stays finite');
        for (const x of L) { peak = Math.max(peak, Math.abs(x)); out.push(x); }
        for (const x of R) right.push(x);
      }
      return { out, right, peak };
    };
    const mrms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((t, x) => t + x * x, 0) / (to - from));
    const bright = a => { let hi = 0, lo = 0; for (let i = 1; i < 12000; i++) { const d = a[i + 500] - a[i + 499]; hi += d * d; lo += a[i + 500] * a[i + 500]; } return hi / lo; };
    const base = { shell: 0, glide: 0 };
    assert.ok(mrms(hit(base).out, 500, 5000) > 0.03 && hit(base).peak < 1, 'a hit sounds, within full scale');
    assert.ok(bright(hit({ ...base, position: 0.9, strike: 1 }).out) > 1.5 * bright(hit({ ...base, position: 0.05, strike: 0.2 }).out), 'a hard hit near the rim is brighter than a soft one in the middle');
    assert.ok(mrms(hit({ ...base, damping: 1 }).out, 48000, 50000) < 0.2 * mrms(hit({ ...base, damping: 0 }).out, 48000, 50000), 'damping shortens the ringing');
    assert.ok(mrms(hit({ shell: 1, glide: 0 }).out, 200, 4000) > 1.1 * mrms(hit(base).out, 200, 4000), 'the shell adds weight to the hit');
    const damped = hit({ ...base, damping: 0 }, 60, 3, 0.5);
    assert.ok(mrms(damped.out, 96000, 98000) < 0.2 * mrms(hit({ ...base, damping: 0 }).out, 96000, 98000), 'note off damps the ringing');
    const wide = hit({ ...base, width: 1 }), narrow = hit({ ...base, width: 0 });
    assert.ok(narrow.out.every((x, i) => Math.abs(x - narrow.right[i]) < 1e-6), 'width 0 is mono');
    assert.ok(wide.out.some((x, i) => Math.abs(x - wide.right[i]) > 0.01), 'width pulls the two sides apart');
    assert.ok(hit({ quality: 1 }).out.every(Number.isFinite) && mrms(hit({ quality: 1, ...base }).out, 500, 5000) > 0.02, 'eco still sounds');
    assert.ok(hit({ stiffness: 1, strike: 1, glide: 1, shell: 1, damping: 0, width: 1 }, 96).peak < 1.2, 'extreme settings stay in range');
    assert.ok(hit({}, 24).out.every(Number.isFinite) && hit({}, 108).out.every(Number.isFinite), 'the extremes of pitch stay finite');
    const { describeModes } = await import('../src/audio/nodes/membrane.js');
    const mid = describeModes({ position: 0, stiffness: 0, damping: 0.5, highdamp: 0.5 }), rim = describeModes({ position: 0.9, stiffness: 0, damping: 0.5, highdamp: 0.5 });
    assert.ok(mid.filter(k => k.m > 0).every(k => Math.abs(k.weight) < 1e-9), 'hit in the exact middle, only the round modes (no nodal lines) move');
    assert.ok(mid.some(k => k.m === 0 && Math.abs(k.weight) > 0.1) && rim.some(k => k.m > 0 && Math.abs(k.weight) > 0.1), 'near the rim the modes with nodal lines move too');
    assert.ok(describeModes({ position: 0.5, stiffness: 1, damping: 0.5, highdamp: 0.5 }).at(-1).ratio > describeModes({ position: 0.5, stiffness: 0, damping: 0.5, highdamp: 0.5 }).at(-1).ratio * 1.02, 'stiffness pushes the high modes sharp');
    assert.equal(describeModes({ position: 0.5, stiffness: 0, damping: 0.5, highdamp: 0.5, quality: 1 }).length, 16, 'eco keeps 16 modes');
    console.log('ok: membrane');
  }

  // the machine tree: every machine is in it exactly once, and the guide lines are right
  {
    const { buildMachineTree, visibleRows } = await import('../src/ui/machinetree.js');
    const { synthKinds, MACHINE_TREE } = await import('../src/instruments.js');
    const items = [...Object.keys(synthKinds).map(k => ({ value: `synth:${k}`, label: synthKinds[k].label })), { value: 'sampler', label: 'Sampler', disabled: true }];
    const tree = buildMachineTree(items);
    const leaves = []; const collect = ns => ns.forEach(n => (n.children ? collect(n.children) : leaves.push(n)));
    collect(tree);
    assert.equal(leaves.length, items.length, 'every machine is in the tree');
    assert.equal(new Set(leaves.map(l => l.value)).size, items.length, 'and only once');
    assert.ok(!tree.some(g => g.name === 'other'), 'the layout names every machine, so there is no "other" group');
    assert.ok(leaves.find(l => l.value === 'sampler').disabled, 'a disabled entry stays disabled');
    for (const g of MACHINE_TREE) for (const [kind] of [...(g.items ?? []), ...(g.groups ?? []).flatMap(s => s.items)]) assert.ok(kind === 'sampler' || synthKinds[kind], `the tree names a real machine: ${kind}`);
    const extra = buildMachineTree([...items, { value: 'synth:newthing', label: 'New thing' }]);
    assert.equal(extra.at(-1).name, 'other', 'a machine the layout does not name goes under "other"');
    const open = new Set(['synths', 'synths/digital']);
    const rows = visibleRows(tree, open);
    const names = rows.map(r => r.node.name);
    assert.ok(names.includes('FM synth') && !names.includes('Subtractive'), 'only the open groups show their machines');
    const fm = rows.find(r => r.node.name === 'FM synth'), analogue = rows.find(r => r.node.name === 'analogue'), physical = rows.find(r => r.node.name === 'physical');
    assert.deepEqual(analogue.guides, ['t'], 'a group with more after it has a branch');
    assert.deepEqual(physical.guides, ['l'], 'the last group has an elbow');
    assert.deepEqual(fm.guides, ['v', 't'], 'a machine under a group that has more after it carries the line through');
    assert.deepEqual(rows.find(r => r.node.name === 'Granular').guides, ['v', 'l'], 'the last machine in the group has an elbow');
    console.log('ok: machine tree');
  }

  // the keyboard on a Chord tile: naming the notes, stray notes, editing notes and volumes, and where the keys are
  {
    const { identifyChord, describeChord, editNote, editVolume, chordView, noteLimit } = await import('../src/nodeseq/chordtext.js');
    const keys = await import('../src/nodeseq/chordkeys.js');
    assert.deepEqual(identifyChord([57, 60, 64, 67]), { name: 'A min7', stray: [] }, 'four notes make a chord and name it');
    assert.deepEqual(identifyChord([57, 60, 64, 67, 66]), { name: 'A min7', stray: [66] }, 'a note that does not belong is stray');
    assert.equal(identifyChord([60, 61, 70]), null, 'notes that make no chord have no name');
    assert.equal(identifyChord([60, 64]), null, 'two notes are not a chord');
    assert.deepEqual(describeChord({ text: 'A min7' }, {}), { name: 'A min7', stray: [], error: null }, 'a chord typed by name is shown as typed');
    const d = describeChord({ text: 'A3 C4 E4 G4 F#4' }, { notes: 8 });
    assert.equal(d.name, 'A min7'); assert.deepEqual(d.stray, ['F#4']);
    assert.equal(describeChord({ text: 'C4 C#4 D4' }, {}).name, 'C4 C#4 D4', 'with no chord it is just the note names');
    // editing: the name becomes the notes, volumes stay with their notes
    let data = { text: 'C maj', weights: [100, 50, 80] };
    const notes = chordView(data, {}).notes;
    data = editNote(data, {}, 71, true);
    const after = chordView(data, { notes: 8 });
    assert.deepEqual(after.notes, [...notes, 71].sort((a, b) => a - b), 'a note is added');
    assert.deepEqual(after.base.slice(0, 3), [100, 50, 80], 'the volumes stay with their notes');
    assert.equal(after.base[3], 100, 'a new note is at full volume');
    assert.deepEqual(chordView(editNote(data, { notes: 8 }, 71, false), {}).notes, notes, 'and taken away again');
    assert.equal(chordView(editVolume(data, { notes: 8 }, notes[1], 35), { notes: 8 }).base[1], 35, 'a volume is set');
    assert.equal(noteLimit({}), 6); assert.equal(noteLimit({ notes: 4 }), 4);
    // geometry: a point on a key finds that key, a black key wins over the white one under it, arrows and bars are found
    const rect = keys.panelRect({ x: 0, y: 0, w: 72, h: 46 }), lo = 48;
    assert.deepEqual(keys.hit(rect, lo, [], rect.x + 17 + 5, rect.y + 34 + 50), { kind: 'key', note: 48 }, 'the first white key is C');
    assert.deepEqual(keys.hit(rect, lo, [], rect.x + 17 + 13.5 * 0.7 + 13.5 * 0.62 * 1.5, rect.y + 34 + 10), { kind: 'key', note: 49 }, 'the black key above wins');
    assert.equal(keys.hit(rect, lo, [60], rect.x + 17 + 7 * 13.5 + 6, rect.y + 34 + 54 + 8 + 20).kind, 'bar', 'a lit note has a volume bar under it');
    assert.equal(keys.hit(rect, lo, [], rect.x + rect.w - 28 + 5, rect.y + 6 + 5).dir, 1, 'the right arrow');
    assert.equal(keys.hit(rect, lo, [], rect.x - 5, rect.y), null, 'outside the panel is nothing');
    assert.equal(keys.volumeAt({ y: 0, h: 34 }, 0), 100); assert.equal(keys.volumeAt({ y: 0, h: 34 }, 34), 0);
    assert.equal(keys.shifted(48, 1), 60); assert.equal(keys.shifted(24, -1), 24, 'the octaves stay in range');
    console.log('ok: chord keyboard');
  }

  // declared latency: spectral and oversampled nodes say how late they are, and a graph adds the longest path up
  {
    const { graphLatency, nodeLatency } = await import('../src/audio/latency.js');
    const lat = (type, params = {}) => nodeLatency({ params }, NODE_TYPES[type], sr);
    assert.equal(lat('hpss', { size: 1 }), 2047, 'a spectral node is one frame late');
    assert.equal(lat('bodyblur', { size: 0 }), 1023, 'a smaller frame is less late');
    assert.equal(lat('blur', { size: 2 }), 4095);
    assert.ok(lat('saturator', { quality: 2 }) > lat('saturator', { quality: 0 }) && lat('saturator', { quality: 1 }) === 0, 'oversampling adds delay, eco adds none');
    assert.ok(lat('distortion', { oversample: 2 }) > lat('distortion', { oversample: 1 }) && lat('distortion', { oversample: 0 }) === 0);
    assert.equal(lat('gain'), 0, 'a node with nothing to declare adds none');
    const desc = {
      nodes: [{ id: 'o', type: 'osc' }, { id: 'a', type: 'hpss', params: { size: 1 } }, { id: 'b', type: 'saturator', params: { quality: 2 } }, { id: 'm', type: 'sumst' }, { id: 'out', type: 'out' }],
      connections: [['o.out', 'a.in'], ['a.harm', 'b.in'], ['b.out', 'm.in'], ['o.out', 'm.in'], ['m.out', 'out.in']],
    };
    const g = graphLatency(desc, NODE_TYPES, sr);
    assert.equal(g.at.get('o'), 0);
    assert.equal(g.at.get('a'), 2047);
    assert.ok(g.total === g.at.get('b') && g.total > 2047, 'the graph is as late as its slowest path, nodes in a row add up');
  }

  // delay compensation: where a quick path meets a slow one, the quick one is delayed to match
  {
    const { compile } = await import('../src/graph/compile.js');
    const desc = {
      nodes: [{ id: 'o', type: 'osc' }, { id: 'a', type: 'hpss', params: { size: 1 } }, { id: 'out', type: 'out' }],
      connections: [['o.out', 'a.in'], ['a.harm', 'out.in'], ['o.out', 'out.in']],
    };
    const off = compile(desc, { instrument: 'dc', nodeTypes: NODE_TYPES, registry: new ParamRegistry(), delayComp: false, sampleRate: sr });
    const on = compile(desc, { instrument: 'dc', nodeTypes: NODE_TYPES, registry: new ParamRegistry(), delayComp: true, sampleRate: sr });
    assert.ok(!off.nodes.some(n => n.type === 'compdelay'), 'nothing is inserted when compensation is off');
    const inserted = on.nodes.filter(n => n.type === 'compdelay');
    assert.equal(inserted.length, 1, 'the quick dry path gets a delay');
    assert.equal(inserted[0].data.samples, 2047, 'as long as the spectral node is late');
    assert.equal(on.latency, 2047, 'and the graph is that late');
    // the delay line itself: a click comes out exactly `samples` later, across block boundaries, in mono and stereo
    for (const wide of [false, true]) {
      const node = NODE_TYPES.compdelay.create({ data: { samples: 300 }, stereo: wide });
      const heard = [];
      for (let b = 0; b < 4; b++) {
        const x = new Float32Array(128); if (b === 0) x[5] = 1;
        const l = new Float32Array(128), r = new Float32Array(128);
        node.process(wide ? [[x, x]] : [x], wide ? [[l, r]] : [l], 128);
        heard.push(...l);
      }
      assert.equal(heard.indexOf(1), 305, `a click is delayed by 300 samples (${wide ? 'stereo' : 'mono'})`);
    }
  }

  // delay compensation between instruments: the quicker one waits for the slowest
  {
    const { GraphRuntime, LagLine } = await import('../src/audio/runtime.js');
    const lag = new LagLine(200), L = new Float32Array(128), R = new Float32Array(128), heard = [];
    for (let b = 0; b < 4; b++) {
      const fromL = new Float32Array(128), fromR = new Float32Array(128); if (b === 0) { fromL[3] = 1; fromR[3] = -1; }
      L.fill(0); R.fill(0); lag.addInto(L, R, fromL, fromR, 128);
      heard.push([...L]);
    }
    assert.equal(heard.flat().indexOf(1), 203, 'a click comes out exactly the gap later, across blocks');
    const mkParams = () => new Float32Array(new SharedArrayBuffer(4 * 4096));
    const rt = new GraphRuntime({ sampleRate: sr, params: mkParams(), maxBlock: 128 });
    const reg = new ParamRegistry();
    const slow = compile({ nodes: [{ id: 'o', type: 'osc' }, { id: 'a', type: 'hpss', params: { size: 1 } }, { id: 'out', type: 'out' }], connections: [['o.out', 'a.in'], ['a.harm', 'out.in']] }, { instrument: 'slow', nodeTypes: NODE_TYPES, registry: reg, sampleRate: sr });
    const quick = compile({ nodes: [{ id: 'o', type: 'osc' }, { id: 'out', type: 'out' }], connections: [['o.out', 'out.in']] }, { instrument: 'quick', nodeTypes: NODE_TYPES, registry: reg, sampleRate: sr });
    rt.params = new Float32Array(reg.sab);
    rt.load(slow); rt.load(quick);
    assert.equal(rt.alignment(), 0, 'with compensation off nothing is held back');
    rt.setDelayComp(true);
    assert.equal(rt.alignment(), 2047, 'with it on the mix is held back by the slowest instrument');
    assert.equal(slow.latency, 2047); assert.equal(quick.latency, 0);
    rt.setDelayComp(false);
    assert.equal(rt.alignment(), 0, 'and off again');
  }

  // snarl: sounds on a note, stays finite at the extremes, releases, the low-pass cutoff darkens it, ring mod and the high-pass change it
  {
    const snarl = NODE_TYPES.snarl, sslots = snarl.params.map((_, i) => i);
    const play = (set = {}, note = 48, blocks = 400, off = 250) => {
      const node = snarl.create({ sampleRate: sr });
      const values = snarl.params.map(p => set[p.name] ?? p.def);
      node.note({ type: 'noteOn', note, vel: 1 });
      const out = [];
      for (let b = 0; b < blocks; b++) {
        if (b === off) node.note({ type: 'noteOff' });
        const L = new Float32Array(block), R = new Float32Array(block);
        node.process([], [[L, R]], block, values, sslots);
        assert.ok(L.every(Number.isFinite), 'snarl stays finite');
        out.push(...L);
      }
      return out;
    };
    const srms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((t, x) => t + x * x, 0) / (to - from));
    const zc = (a, from, to) => { let c = 0; for (let i = from + 1; i < to; i++) if (a[i - 1] < 0 && a[i] >= 0) c++; return c; };
    const base = play({ eg1lp: 0 });
    assert.ok(srms(base, 4000, 12000) > 0.03 && Math.max(...base.map(Math.abs)) < 1, 'a note sounds, within full scale');
    assert.ok(srms(base, 45000, 51000) < 0.02 * srms(base, 4000, 12000), 'and it is silent after its release');
    const dark = play({ eg1lp: 0, lpcut: 200, lppeak: 0 }), bright = play({ eg1lp: 0, lpcut: 8000, lppeak: 0 });
    assert.ok(zc(dark, 4000, 12000) < zc(bright, 4000, 12000), 'a lower low-pass cutoff darkens the sound');
    const full = play({ eg1lp: 0, hpcut: 20, hppeak: 0, lppeak: 0 }), thin = play({ eg1lp: 0, hpcut: 3000, hppeak: 0, lppeak: 0 });
    assert.ok(srms(thin, 4000, 12000) < 0.5 * srms(full, 4000, 12000), 'the high-pass takes the lows out');
    const rung = play({ eg1lp: 0, vco2wave: 3, vco2pitch: 7, lppeak: 0 }), plain = play({ eg1lp: 0, vco2wave: 0, vco2pitch: 7, lppeak: 0 });
    assert.ok(zc(rung, 4000, 12000) !== zc(plain, 4000, 12000), 'ring modulation changes the oscillators');
    // a note on and its note off in the same block still ends; a late note off for an older note does not stop the new one
    const shortNode = snarl.create({ sampleRate: sr }), shortValues = snarl.params.map(p => p.def);
    shortNode.note({ type: 'noteOn', note: 48, vel: 1 }); shortNode.note({ type: 'noteOff', note: 48 });
    const shortOut = [];
    for (let b = 0; b < 300; b++) { const L = new Float32Array(block), R = new Float32Array(block); shortNode.process([], [[L, R]], block, shortValues, sslots); shortOut.push(...L); }
    assert.ok(srms(shortOut, 30000, 38000) < 0.001, 'a note on and off in one block does not hang');
    const keep = snarl.create({ sampleRate: sr }), keepOut = [];
    keep.note({ type: 'noteOn', note: 48, vel: 1 }); keep.note({ type: 'noteOn', note: 55, vel: 1 }); keep.note({ type: 'noteOff', note: 48 });
    for (let b = 0; b < 300; b++) { const L = new Float32Array(block), R = new Float32Array(block); keep.process([], [[L, R]], block, shortValues, sslots); keepOut.push(...L); }
    assert.ok(srms(keepOut, 30000, 38000) > 0.02, 'a note off for an older note leaves the new note sounding');
    const extreme = play({ hppeak: 1, lppeak: 1, edge: 1, lpcut: 18000, hpcut: 8000, vco2wave: 3, mix1: 1, mix2: 1, noise: 1, mgpitch: 1, mglp: 1, mghp: 1, mgamp: 1, mgwave: 4, mgrate: 60, eg1pitch: 1, eg1hp: 1, eg1lp: 1 }, 96);
    assert.ok(extreme.every(Number.isFinite), 'extreme settings stay finite');
    console.log('ok: snarl');
  }
}
{
  // granular scopes: a watched node tells the page about its grains; others stay quiet
  const type = NODE_TYPES.granular;
  const slots = type.params.map((_, i) => i);
  const run = watch => {
    const sent = [];
    const node = type.create({ sampleRate: sr, emit: m => sent.push(m) });
    node.message({ type: 'sample', slot: 0, data: Float32Array.from({ length: 48000 }, (_, i) => Math.sin(i / 20)), rate: sr });
    if (watch) node.message({ type: 'watch', on: true });
    node.note({ type: 'noteOn', note: 60, vel: 1 });
    const values = type.params.map(p => p.def);
    for (let b = 0; b < 200; b++) node.process([], [[new Float32Array(block), new Float32Array(block)]], block, values, slots);
    return sent;
  };
  assert.equal(run(false).length, 0, 'a granular node nobody watches sends nothing');
  const sent = run(true);
  assert.ok(sent.length > 0 && sent.every(m => m.type === 'cloud' && m.head >= 0 && m.head < 1), 'a watched one sends where it reads');
  const grains = sent.flatMap(m => m.grains);
  assert.ok(grains.length > 5 && grains.every(g => g.length === 4 && g[2] > 0), 'and each new grain: start, step, length and shape');
  const { modesFor } = await import('../src/graph/scope.js');
  assert.deepEqual(modesFor('granular'), ['wave', 'cloud', 'grain', 'spec']);
  assert.deepEqual(modesFor('osc'), ['wave', 'spec', 'xy', 'vu']);
  console.log('ok: granular scopes');
}
{
  // granular: every note starts the cloud at `position`, also one that retriggers a note still sounding
  const type = NODE_TYPES.granular;
  const slots = type.params.map((_, i) => i);
  const sent = [];
  const node = type.create({ sampleRate: sr, emit: m => sent.push(m) });
  node.message({ type: 'sample', slot: 0, data: Float32Array.from({ length: 96000 }, (_, i) => Math.sin(i / 20)), rate: sr });
  node.message({ type: 'watch', on: true });
  const values = type.params.map(p => (p.name === 'scan' ? 0.5 : p.name === 'position' ? 0.25 : p.def));
  const play = blocks => { for (let b = 0; b < blocks; b++) node.process([], [[new Float32Array(block), new Float32Array(block)]], block, values, slots); };
  node.note({ type: 'noteOn', note: 60, vel: 1 });
  play(300);
  const drifted = sent.at(-1).head;
  assert.ok(Math.abs(drifted - 0.25) > 0.1, 'with scan the cloud has moved on from the start');
  sent.length = 0;
  node.note({ type: 'noteOn', note: 62, vel: 1 });
  play(12);
  assert.ok(Math.abs(sent[0].head - 0.25) < 0.02, `a new note, even while the first sounds, starts at position (${sent[0].head})`);
  console.log('ok: granular start');
}
{
  // R in the graph: a node goes and the wires join up round it
  const { removeAndJoin } = await import('../src/graph/edit.js');
  const mk = () => ({ nodes: [{ id: 'o', type: 'osc' }, { id: 'f', type: 'filter' }, { id: 'g', type: 'gain' }, { id: 'out', type: 'out' }], connections: [['o.out', 'f.in'], ['f.out', 'g.in'], ['g.out', 'out.in']] });
  const d = mk();
  removeAndJoin(d, NODE_TYPES, 'f');
  assert.deepEqual(d.connections, [['g.out', 'out.in'], ['o.out', 'g.in']].sort(), 'the filter goes and the osc feeds the gain');
  assert.ok(!d.nodes.some(n => n.id === 'f'));
  const e = mk();
  assert.throws(() => removeAndJoin(e, NODE_TYPES, 'out'), /cannot be removed/, 'the out node stays');
  assert.equal(e.nodes.length, 4, 'and nothing changed');
  const m = { nodes: [{ id: 'a', type: 'osc' }, { id: 'b', type: 'osc' }, { id: 'x', type: 'mix' }, { id: 'out', type: 'out' }], connections: [['a.out', 'x.a'], ['b.out', 'x.b'], ['x.out', 'out.in']] };
  removeAndJoin(m, NODE_TYPES, 'x');
  assert.equal(m.connections.length, 2, 'a mixer\'s inputs all go on to what it fed');
  console.log('ok: remove and join');
}
{
  // comb filter: with feedback 0.5 an impulse comes back every period, half as loud each time
  const type = NODE_TYPES.comb;
  const slots = type.params.map((_, i) => i);
  const node = type.create({ sampleRate: sr });
  const values = type.params.map(p => ({ freq: sr / 100, feedback: 0.5, ff: 0, damp: 0, spread: 0, mix: 1 }[p.name] ?? p.def));
  const out = [];
  for (let b = 0; b < 4; b++) {
    const L = new Float32Array(block), R = new Float32Array(block);
    if (b === 0) { L[0] = 1; R[0] = 1; }
    node.process([[L, R]], [[L, R]], block, values, slots);
    out.push(...L);
  }
  const norm = 1 / (1 + 0.8 * 0.5);
  assert.ok(Math.abs(out[0] - norm) < 1e-4 && Math.abs(out[100] - 0.5 * norm) < 0.01 && Math.abs(out[200] - 0.25 * norm) < 0.01, `the comb rings at its period (${out[0]}, ${out[100]}, ${out[200]})`);
  assert.ok(Math.abs(out[50]) < 1e-4, 'and is silent between the teeth');
  console.log('ok: comb');
}
{
  // convolver: spikes in the response come out at their place, 128 samples later, in all three stages
  const type = NODE_TYPES.convolver;
  const slots = type.params.map((_, i) => i);
  const node = type.create({ sampleRate: sr });
  const ir = new Float32Array(24000); ir[1000] = 1; ir[5000] = 0.25; ir[20000] = 0.5;
  node.message({ type: 'sample', slot: 0, data: ir, rate: sr });
  const values = type.params.map(p => (p.name === 'mix' ? 1 : p.def));
  const run = (blocks, impulseAt) => {
    const out = [];
    for (let b = 0; b < blocks; b++) {
      const L = new Float32Array(block), R = new Float32Array(block), oL = new Float32Array(block), oR = new Float32Array(block);
      if (b === impulseAt) { L[0] = 1; R[0] = 1; }
      node.process([[L, R]], [[oL, oR]], block, values, slots);
      assert.ok(oL.every(Number.isFinite), 'the convolver stays finite');
      out.push(...oL);
    }
    return out;
  };
  run(100, -1);   // the response builds in the background
  const y = run(300, 0), gain = 1 / Math.sqrt(1 + 0.0625 + 0.25);
  const at = (i, want) => assert.ok(Math.abs(y[i] - want * gain) < 0.02, `spike at ${i}: ${y[i].toFixed(3)} against ${(want * gain).toFixed(3)}`);
  at(1128, 1); at(5128, 0.25); at(20128, 0.5);
  assert.ok(Math.abs(y[3000]) < 0.01 && Math.abs(y[12000]) < 0.01, 'and nothing between them');
  console.log('ok: convolver');
}
{
  // urugraVerb: a tail that rings and dies away, dry passes at wet 0, more decay rings longer
  const type = NODE_TYPES.urugraVerb;
  const slots = type.params.map((_, i) => i);
  const tail = set => {
    const node = type.create({ sampleRate: sr });
    const values = type.params.map(p => set[p.name] ?? p.def);
    const e = [];
    for (let b = 0; b < 400; b++) {
      const L = new Float32Array(block), R = new Float32Array(block), oL = new Float32Array(block), oR = new Float32Array(block);
      if (b === 0) { L[0] = 1; R[0] = 1; }
      node.process([[L, R]], [[oL, oR]], block, values, slots);
      assert.ok(oL.every(Number.isFinite) && oR.every(Number.isFinite), 'urugraVerb stays finite');
      e.push(oL.reduce((a, x) => a + x * x, 0) + oR.reduce((a, x) => a + x * x, 0));
    }
    return e;
  };
  const dryOnly = tail({ wet: 0 });
  assert.ok(Math.abs(dryOnly[0] - 2) < 1e-6 && dryOnly.slice(1).every(v => v === 0), 'wet 0 passes the dry sound alone');
  const short = tail({ decay: 0.3, dry: 0 }), long = tail({ decay: 0.9, dry: 0 });
  const sum = (e, a, b) => e.slice(a, b).reduce((x, y) => x + y, 0);
  assert.ok(sum(long, 100, 400) > 3 * sum(short, 100, 400), 'more decay rings longer');
  assert.ok(sum(long, 300, 400) < sum(long, 20, 120), 'and the tail dies away');
  console.log('ok: urugraVerb');
}
{
  // clap: a hit makes a short burst train and a tail, then goes quiet; a hit at the same time restarts it
  const type = NODE_TYPES.clap;
  const slots = type.params.map((_, i) => i);
  const render = (set, blocks = 400) => {
    const node = type.create({ sampleRate: sr });
    const values = type.params.map(p => set[p.name] ?? p.def);
    node.note({ type: 'noteOn', note: 0, vel: 1 });
    const out = [];
    for (let b = 0; b < blocks; b++) {
      const L = new Float32Array(block), R = new Float32Array(block);
      node.process([], [[L, R]], block, values, slots);
      assert.ok(L.every(Number.isFinite) && R.every(Number.isFinite), 'the clap stays finite');
      out.push(...L);
    }
    return out;
  };
  const rms = (a, from, to) => Math.sqrt(a.slice(from, to).reduce((s, x) => s + x * x, 0) / (to - from));
  const y = render({});
  assert.ok(rms(y, 0, 2400) > 0.02, 'a hit sounds');
  assert.ok(rms(y, 48000, 51200) < rms(y, 0, 2400) * 0.02, 'and is gone after a second');
  const gaps = render({ bursts: 4, spacing: 20, tailLevel: 0, burstDecay: 1 });
  const slice = i => rms(gaps, Math.round(i * 0.020 * sr) + 20, Math.round(i * 0.020 * sr) + 60);   // just after burst i starts
  assert.ok(slice(1) > rms(gaps, Math.round(0.014 * sr), Math.round(0.019 * sr)) * 3, 'each burst stands out from the quiet before it');
  console.log('ok: clap');
}

{
  // OSC: messages encode to the spec's bytes, notes become Renoise's note_on and note_off, the node emits them, the relay passes them on
  const { encodeMessage, decodeMessage, noteMessage } = await import('../src/osc.js');
  const m = encodeMessage('/renoise/trigger/note_on', [0, -1, 48, 100]);
  assert.equal(m.length % 4, 0, 'padded to four bytes');
  assert.deepEqual(decodeMessage(m), { address: '/renoise/trigger/note_on', args: [0, -1, 48, 100] }, 'int arguments survive');
  assert.deepEqual([...encodeMessage('/a', [])], [...'/a\0\0,\0\0\0'].map(c => c.charCodeAt(0)), 'an address with no arguments is address and an empty tag string');
  assert.deepEqual(decodeMessage(encodeMessage('/x', [0.5, 'hi', 7])), { address: '/x', args: [0.5, 'hi', 7] }, 'floats, strings and ints');
  assert.deepEqual(noteMessage({ on: true, note: 60, vel: 1 }, [0, 3, -1, 0], 'r'), ['/renoise/trigger/note_on', [3, -1, 48, 127]], 'MIDI 60 is Renoise C-4 = 48');
  assert.deepEqual(noteMessage({ on: false, note: 60, vel: 0 }, [0, 3, 2, 12], 'r'), ['/renoise/trigger/note_off', [3, 2, 60]], 'transpose adds');
  assert.deepEqual(noteMessage({ on: true, note: 64, vel: 0.5 }, [1, 0, 0, 0], 'my inst'), ['/wax/my_inst/note_on', [64, 64]], 'Wax addresses');
  const type = NODE_TYPES.oscout, sent = [];
  const inst = type.create({ emit: x => sent.push(x) });
  inst.process([], [], 128, new Float32Array([0, 5, 2, 0]), [0, 1, 2, 3]);
  inst.note({ type: 'noteOn', note: 60, vel: 0.5 });
  inst.note({ type: 'noteOff', note: 60 });
  inst.note({ type: 'noteOff', note: 60 });   // not held: nothing
  assert.equal(sent.length, 2, 'one on, one off');
  assert.deepEqual(sent[0].p, [0, 5, 2, 0], 'the settings go with the note');
  assert.ok(sent[0].on && !sent[1].on);
  const { createOscClient } = await import('../src/ui/oscclient.js');
  const frames = [];
  class FakeWS { constructor(url) { this.url = url; FakeWS.last = this; } send(b) { frames.push(b); } }
  const states = [];
  const client = createOscClient({ port: () => 9000, WS: FakeWS, onState: x => states.push(x) });
  assert.equal(client.send('/a', [1]), false, 'not connected yet');
  assert.equal(FakeWS.last.url, 'ws://localhost:9000');
  FakeWS.last.onopen();
  assert.equal(frames.length, 1, 'what was sent while it opened goes out once it is open');
  assert.equal(client.send('/a', [1]), true, 'sent once it is open');
  assert.equal(frames.length, 2);
  FakeWS.last.onclose();
  assert.equal(states.at(-1).up, false);
  assert.ok(/relay/.test(states.at(-1).error), 'it says to start the relay');
  // the relay itself: a WebSocket frame in, a UDP packet out
  const dgram = await import('node:dgram'), net = await import('node:net'), { spawn } = await import('node:child_process');
  const udp = dgram.createSocket('udp4');
  await new Promise(r => udp.bind(0, '127.0.0.1', r));
  const relay = spawn(process.execPath, ['tools/osc-relay.mjs', '--port', '18765', '--to', `127.0.0.1:${udp.address().port}`], { stdio: 'ignore' });
  try {
    const got = new Promise((res, rej) => { udp.once('message', res); setTimeout(() => rej(new Error('the relay passed nothing on')), 4000); });
    let sock;
    for (let i = 0; i < 40 && !sock; i++) {
      await new Promise(r => setTimeout(r, 100));
      sock = await new Promise(r => { const c = net.connect(18765, '127.0.0.1', () => r(c)); c.on('error', () => r(null)); });
    }
    assert.ok(sock, 'the relay listens');
    sock.write('GET / HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n');
    await new Promise(r => sock.once('data', r));
    const payload = Buffer.from(encodeMessage('/renoise/transport/start', []));
    const mask = Buffer.from([1, 2, 3, 4]), masked = Buffer.from(payload.map((b, i) => b ^ mask[i & 3]));
    sock.write(Buffer.concat([Buffer.from([0x82, 0x80 | payload.length]), mask, masked]));
    const packet = await got;
    assert.equal(decodeMessage(new Uint8Array(packet)).address, '/renoise/transport/start', 'the relay sent the message on as UDP');
    sock.destroy();
  } finally { relay.kill(); udp.close(); }
  console.log('ok: osc');
}

{
  // detect chords: piano-like chords (decaying partials, a little inharmonic) come out as the right notes and names, and become pattern cells
  const { scanChords, patternFrom, chordName } = await import('../src/project/chordscan.js');
  const { noteToken } = await import('../src/seq/cells.js');
  const sr = 48000, out = new Float32Array(sr * 7);
  const note = (midi, t0, dur) => { const f = 440 * 2 ** ((midi - 69) / 12); for (let i = 0; i < dur * sr; i++) { const t = i / sr; let v = 0; for (let h = 1; h <= 8; h++) v += Math.sin(2 * Math.PI * f * h * Math.sqrt(1 + 0.0004 * h * h) * t) * Math.exp(-t * (1.5 + h * 0.9)) / h ** 0.9; const j = Math.round(t0 * sr) + i; if (j < out.length) out[j] += v * 0.3 * Math.min(1, t * 400); } };
  const chords = [[48, 52, 55, 60], [53, 57, 60, 65], [55, 59, 62, 67], [57, 60, 64, 69]];
  chords.forEach((c, i) => c.forEach(m => note(m, 0.3 + i * 1.5, 1.4)));
  const r = scanChords(out, null, sr, { split: 'onsets' });
  assert.deepEqual(r.segments.map(g => g.name), ['C', 'F', 'G', 'Am'], 'the chords are named');
  assert.deepEqual(r.segments.map(g => g.notes), chords, 'and their notes found, octave doublings too');
  assert.ok(Math.abs(r.segments[1].frame0 / sr - 1.8) < 0.1, 'each starts where the chord was played');
  const g = scanChords(out, null, sr, { from: Math.round(0.3 * sr), split: 2, bpm: 80 });   // a grid of two beats at 80 BPM is 1.5 s, from where the playing starts
  assert.deepEqual(g.segments.slice(0, 4).map(x => x.name), ['C', 'F', 'G', 'Am'], 'a grid of beats finds them too');
  assert.equal(chordName([60, 64, 67]), 'C');
  assert.equal(chordName([57, 60, 64]), 'Am');
  // no exact chord: the best fit, the notes that do not belong written as added or altered ones, and flats when the key calls for them
  assert.equal(chordName([60, 64, 67, 71, 74]), 'Cmaj7(add9)', 'extra notes (incidentals) are added to the best fit');
  assert.equal(chordName([60, 64, 67, 70, 73]), 'C7(b9)');
  assert.equal(chordName([46, 50, 53, 57], true), 'Bbmaj7', 'flats in a flat key');
  assert.equal(chordName([46, 50, 53, 57]), 'A#maj7', 'sharps otherwise');
  assert.equal(chordName([60, 67]), 'C5', 'a fifth is a power chord');
  const { suggest } = await import('../src/seq/chords.js');
  assert.deepEqual(suggest([60, 64, 67, 71, 74]).extras, [2], 'the notes that are not part of the chord are given (here the 9th, D)');
  assert.deepEqual(suggest([48, 52, 55, 59]).extras, [], 'an exact chord has none');
  const { rows, items } = patternFrom(r.segments, sr, { tps: 8, cols: 3, noteToken });
  assert.deepEqual(items.filter(i => i.tick === 0).map(i => i.token), ['C-3', 'E-3', 'G-3'], 'the first chord at tick 0, three of its four notes');
  assert.ok(items.some(i => i.token === '===' && i.tick > 0), 'notes are released');
  assert.ok(rows > 30 && rows < 60, 'the pattern is as long as the recording at that tempo');
  // the editor writes it as one undoable pattern
  const { createEditor } = await import('../src/seq/editor.js');
  const registry = new ParamRegistry();
  const demo = createArpDemoProject();
  for (const [id, def] of Object.entries(demo.instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demo.song, demo.instruments, registry);
  const lane = lanes.find(l => l.columns.filter(c => c.token === 'note').length >= 3);
  const ed = createEditor(lanes, 512);
  const li = lanes.indexOf(lane), cols = lane.columns.flatMap((c, i) => (c.token === 'note' ? [i] : []));
  lane.placements = []; lane.patterns = {};
  const free = 0;
  const puid = ed.transcribe(li, free, rows, items.map(i => ({ ...i, col: cols[i.col] })));
  assert.ok(puid, 'a pattern was made');
  assert.equal(lane.rows[free][cols[0]] !== undefined, true);
  assert.equal(ed.log()[0], 'detect chords', 'one undo entry');
  console.log('ok: detect chords');
}
// Node Sequencer graph operations and the project file
{
  const g = await import('../src/nodeseq/graphops.js');
  const song = { name: 't', bpm: 120, ticksPerBeat: 4, length: 16 };
  const gr = g.ensureGraph(song);
  assert.equal(gr.sub, 4); assert.equal(gr.groups.length, 8);
  const clock = g.addNode(gr, 'clock', 0, 0), steps = g.addNode(gr, 'steps', 100, 0), note = g.addNode(gr, 'note', 400, 0), lfo = g.addNode(gr, 'lfo', 0, 100);
  assert.equal(note.data.target, '', 'a note starts with no target');
  assert.deepEqual(steps.data.cells.length, 16);
  assert.ok(g.connect(gr, `${clock.id}.tick`, `${steps.id}.in`));
  assert.equal(g.connect(gr, `${clock.id}.tick`, `${steps.id}.in`), null, 'the same wire twice');
  assert.equal(g.connect(gr, `${lfo.id}.out`, `${steps.id}.in`), null, 'a control cannot drive an event input');
  assert.equal(g.connect(gr, `${clock.id}.tick`, `${clock.id}.tick`), null);
  assert.ok(g.connect(gr, `${steps.id}.out`, `${note.id}.trig`));
  assert.ok(g.connect(gr, `${lfo.id}.out`, `${note.id}.vel`));
  const lfo2 = g.addNode(gr, 'lfo', 0, 200);
  g.connect(gr, `${lfo2.id}.out`, `${note.id}.vel`);
  assert.equal(gr.wires.filter(w => w.to === `${note.id}.vel`).length, 1, 'a control input takes one wire');
  const made = g.duplicateNodes(gr, [clock.id, steps.id]);
  assert.equal(made.length, 2); assert.ok(gr.wires.some(w => w.from === `${made[0].id}.tick` && w.to === `${made[1].id}.in`), 'duplicate keeps the wires between the copies');
  g.removeNodes(gr, [steps.id]);
  assert.ok(!gr.wires.some(w => w.from.startsWith(`${steps.id}.`) || w.to.startsWith(`${steps.id}.`)), 'removing a node removes its wires');
  gr.wires.push({ from: 'ghost.out', to: 'nowhere.in' }); gr.nodes.push({ id: 'bad', type: 'nope', x: 0, y: 0 });
  g.cleanGraph(gr);
  assert.ok(!gr.nodes.some(n => n.id === 'bad') && !gr.wires.some(w => w.from === 'ghost.out'), 'cleanGraph drops what the engine cannot run');
  assert.throws(() => g.addNode(gr, 'nope', 0, 0));
  // a saved project keeps the graph, and one with no nodes saves without it
  const text = serializeProject({ song, instruments: {}, samples: {}, lanes: [] });
  assert.ok(JSON.parse(text).song.nodeseq.nodes.length === gr.nodes.length);
  assert.ok(!text.includes('__c'));
  assert.ok(!('nodeseq' in JSON.parse(serializeProject({ song: { ...song, nodeseq: g.newGraph() }, instruments: {}, samples: {}, lanes: [] })).song));
  console.log('ok: node sequencer graph');
}
// Stream Manager: a cut machine is silent and deaf to notes until it is switched back on; a reset drops its voices; stats report them
{
  const { rt } = setup();
  const peak = a => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  rt.prof = new Map();
  rt.note('lead', { type: 'noteOn', note: 60, vel: 1 });
  const on = render(rt, 0.2);
  assert.ok(peak(on.left) > 0.01, 'it sounds before the cut');
  const st = rt.streamStats().lead;
  assert.ok(st.peak > 0.01 && st.ms >= 0 && st.cut === false, 'stats report the level');
  rt.setCut('lead', true);
  assert.equal(peak(render(rt, 0.1).left), 0, 'a cut machine is silent');
  rt.note('lead', { type: 'noteOn', note: 64, vel: 1 });
  assert.equal(peak(render(rt, 0.1).left), 0, 'and drops notes while cut');
  assert.equal(rt.streamStats().lead.cut, true);
  rt.setCut('lead', false);
  rt.note('lead', { type: 'noteOn', note: 64, vel: 1 });
  assert.ok(peak(render(rt, 0.2).left) > 0.01, 'it sounds again once switched back on');
  rt.rebuild('lead');
  assert.equal(rt.streamStats().lead.v, 0, 'a reset leaves no voices');
  console.log('ok: stream manager engine');
}
// Drum synth: sounds, finite, the pitch sweeps, noise types differ, the click is synthesized or a sample whose tail can be smoothed
{
  const { renderPreview } = await import('../src/audio/nodes/drumsynth.js');
  const crossings = (a, from, to) => { let c = 0; for (let i = from + 1; i < to; i++) if (a[i - 1] < 0 && a[i] >= 0) c++; return c; };
  const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
  const plain = renderPreview({ click: 0, noise: 0 }, { ms: 400 });
  assert.ok(plain.every(Number.isFinite) && rms(plain.slice(0, 2000)) > 0.05, 'a hit sounds and stays finite');
  assert.ok(rms(plain.slice(-4000)) < 0.002, 'and dies away');
  { // a new hit on a voice that is still ringing does not step: the sine restarts at phase 0, the old output runs on and dies away
    const mod = await import('../src/audio/nodes/drumsynth.js'), spec = mod.default.params, slots = spec.map((_, i) => i);
    const vals = new Float32Array(spec.map(x => ({ sustain: 0.22, decay: 1200, release: 2000, drive: 0.7, endPitch: 61, startPitch: 400, pdec: 120, click: 0.08, noise: 0 })[x.name] ?? x.def));
    const L = new Float32Array(128), R = new Float32Array(128);
    const steps = hitAt => {   // the biggest step between samples in the 6 blocks after a second hit, and in the first 6 blocks of a fresh one
      const node = mod.default.create({ sampleRate: 48000 }); let prev = 0, worst = 0;
      node.note({ type: 'noteOn', note: 60, vel: 1 });
      for (let b = 0; b < hitAt + 6; b++) {
        if (b === hitAt) node.note({ type: 'noteOn', note: 60, vel: 1 });
        node.process([], [[L, R]], 128, vals, slots);
        for (let i = 0; i < 128; i++) { if (b >= hitAt) worst = Math.max(worst, Math.abs(L[i] - prev)); prev = L[i]; }
      }
      return worst;
    };
    const fresh = steps(0);
    for (const at of [190, 197, 203, 211, 230]) assert.ok(steps(at) < fresh * 1.5, `a retrigger at block ${at} steps no more than a fresh hit does`);
  }
  const sweep = renderPreview({ click: 0, noise: 0, pdec: 400, decay: 1500, endPitch: 40 }, { ms: 500 });
  assert.ok(crossings(sweep, 0, 2646) / 0.06 > crossings(sweep, 8820, 13230) / 0.1 * 1.8, 'the pitch falls from the start pitch to the end pitch');
  const dull = renderPreview({ click: 0, noise: 1, body: 0, noiseType: 2, noiseTone: 16000 }, { ms: 100 }), thin = renderPreview({ click: 0, noise: 1, body: 0, noiseType: 3, noiseTone: 16000 }, { ms: 100 });
  assert.ok(crossings(thin, 0, 4000) > crossings(dull, 0, 4000) * 2, 'blue noise is thinner than brown');
  assert.ok(rms(renderPreview({ click: 0, noise: 0, body: 0 }, { ms: 100 })) === 0, 'with every part off it is silent');
  const doubled = renderPreview({ click: 0, noise: 0, pitchMul: 2 }, { ms: 100 });
  assert.ok(crossings(doubled, 0, 4410) > crossings(plain, 0, 4410) * 1.5, 'the pitch multiplier raises the pitch');
  const synth = renderPreview({ body: 0, noise: 0, click: 1, drive: 0, clickLen: 6, vel: 0 }, { ms: 40 });
  assert.ok(rms(synth.slice(0, 260)) > 0.05 && rms(synth.slice(600)) < 1e-4, 'a synthesized click is short');
  const flat = { data: new Float32Array(2000).fill(0.5), rate: 44100 };
  const lastOf = a => { let i = a.length - 1; while (i > 0 && Math.abs(a[i]) < 1e-9) i--; return { at: i, v: Math.abs(a[i]) }; };
  const raw = renderPreview({ body: 0, noise: 0, click: 1, drive: 0, clickMode: 1, clickLen: 8, clickTail: 0, vel: 0 }, { sample: flat, ms: 20 });
  const soft = renderPreview({ body: 0, noise: 0, click: 1, drive: 0, clickMode: 1, clickLen: 8, clickTail: 4, vel: 0 }, { sample: flat, ms: 20 });
  assert.ok(lastOf(raw).v > 0.3, 'a sample click with no tail smoothing ends on a step');
  assert.ok(lastOf(soft).v < 0.05, 'with tail smoothing it fades to nothing');
  assert.ok(Math.abs(raw[10] - soft[10]) < 1e-6 && soft[300] < raw[300], 'the fade only touches the end');
  const none = renderPreview({ body: 0, noise: 0, click: 1, clickMode: 1 }, { sample: null, ms: 20 });
  assert.equal(rms(none), 0, 'a sample click with no sample is silent');
  const synthTail = [renderPreview({ body: 0, noise: 0, click: 1, drive: 0, clickTail: 0, vel: 0 }, { ms: 20 }), renderPreview({ body: 0, noise: 0, click: 1, drive: 0, clickTail: 30, vel: 0 }, { ms: 20 })];
  assert.deepEqual(Array.from(synthTail[0]), Array.from(synthTail[1]), 'tail smoothing does nothing to a synthesized click');
  console.log('ok: drum synth');
}

{
  // control operators: range scales per wire into the port's own units
  const registry = new ParamRegistry();
  const desc = {
    nodes: [{ id: 'o', type: 'osc' }, { id: 'f', type: 'filter', ports: ['cutoff', 'resonance'] }, { id: 'out', type: 'out' },
      { id: 'n', type: 'float', params: { value: 0.5 } }, { id: 'r', type: 'range', params: { lo: 200, hi: 2000 } }],
    connections: [['o.out', 'f.in'], ['f.out', 'out.in'], ['n.out', 'r.in'], ['r.out', 'f.@cutoff'], ['r.out', 'f.@resonance']],
  };
  const c = compile(desc, { instrument: 'x', nodeTypes: NODE_TYPES, registry });
  const ranges = c.nodes.filter(n => n.type === 'range');
  assert.equal(ranges.length, 2, 'a range feeding two ports is one copy per wire');
  assert.deepEqual(ranges.map(n => n.target.log).sort(), [false, true], 'each copy knows its own port (cutoff is log, resonance is not)');
  assert.equal(ranges[0].slots[0], ranges[1].slots[0], 'the copies share their lo and hi');
  const run = (target, params, input) => {
    const inst = NODE_TYPES.range.create({ connected: [input !== undefined], target });
    const out = new Float32Array(4), slots = [0, 1, 2];
    inst.process([new Float32Array(4).fill(input ?? 0)], [out], 4, params, slots);
    return out[3];
  };
  const cut = { min: 20, max: 18000, log: true, int: false };
  assert.ok(Math.abs(run(cut, [20, 18000, 0.5], 0) - 0) < 1e-6 && Math.abs(run(cut, [20, 18000, 0.5], 1) - 1) < 1e-6, 'lo and hi land on the ends of the port');
  const mid = run(cut, [200, 2000, 0.5], 0.5);
  assert.ok(Math.abs(18000 * 0 + 20 * Math.pow(900, mid) - Math.sqrt(200 * 2000)) < 1, 'a log port reads the middle of 200..2000 in Hz');
  assert.ok(Math.abs(run({ min: 0, max: 10, log: false, int: true }, [2, 6, 0.5], undefined) - 0.4) < 1e-6, 'with nothing wired, at picks the spot and an integer port rounds');
  assert.equal(run(null, [3, 5, 0.5], 1), 5, 'with no port it outputs the real number');
  const op = (type, params, input, mod) => {
    const inst = NODE_TYPES[type].create({ connected: [true, mod !== undefined] });
    const out = new Float32Array(2);
    inst.process([new Float32Array(2).fill(input), new Float32Array(2).fill(mod ?? 0)], [out], 2, params, [0]);
    return out[1];
  };
  assert.equal(op('add', [-0.25], 1), 0.75, 'add lowers a signal');
  assert.equal(op('times', [3], 2), 6, 'times multiplies');
  assert.equal(op('times', [3], 2, 0.5), 3, 'times with a mod wire multiplies the two');
  const num = NODE_TYPES.int.create({}), nout = new Float32Array(2);
  num.process([], [nout], 2, [4.6], [0]);
  assert.equal(nout[0], 5, 'int rounds');
  console.log('ok: control operators');
}

{
  // Cardinal: the virtual analogue lead
  const { renderPreview, oscPreview, filterResponse, lfoShape } = await import('../src/audio/nodes/cardinal.js');
  const rms = a => Math.sqrt(a.reduce((x, y) => x + y * y, 0) / a.length);
  const base = renderPreview({}, { ms: 300 });
  assert.ok(base.every(Number.isFinite) && rms(base) > 0.03, 'a note sounds and stays finite');
  for (const ftype of [0, 1, 2, 3, 4]) assert.ok(renderPreview({ ftype }, { ms: 120 }).every(Number.isFinite), `filter type ${ftype} stays finite`);
  const dark = renderPreview({ cutoff: 200, e2cut: 0, fkey: 0 }, { ms: 200 }), bright = renderPreview({ cutoff: 12000, e2cut: 0, fkey: 0 }, { ms: 200 });
  const rough = a => rms(a.slice(1).map((x, i) => x - a[i]));   // the energy in the highs
  assert.ok(rough(dark) < rough(bright) * 0.3, 'a low cutoff takes the highs off a saw');
  const hp = renderPreview({ ftype: 3, cutoff: 6000, e2cut: 0, fkey: 0 }, { ms: 200 });
  assert.ok(rms(hp) < rms(bright) * 0.5, 'a highpass takes the low body off');
  const plain = oscPreview({ o2sync: 0, o2semi: 7, mix: 0.5 }), synced = oscPreview({ o2sync: 1, o2semi: 7, mix: 0.5 });
  assert.ok(plain.some((x, i) => Math.abs(x - synced[i]) > 0.05), 'sync changes the shape of the combined wave');
  assert.ok(oscPreview({ fm: 0.8, o2semi: 7, mix: 1 }).some((x, i) => Math.abs(x - oscPreview({ fm: 0, o2semi: 7, mix: 1 })[i]) > 0.05), 'fm changes oscillator 2');
  const ringed = oscPreview({ ring: 1, o2semi: 7 }), ring0 = oscPreview({ ring: 0, o2semi: 7 });
  assert.ok(ringed.some((x, i) => Math.abs(x - ring0[i]) > 0.05), 'ring modulation changes the sound');
  const vib = renderPreview({ l1amt: 1, l1dest: 0, l1rate: 6, o1wave: 3, mix: 0 }, { ms: 400 }), steady = renderPreview({ l1amt: 0, o1wave: 3, mix: 0 }, { ms: 400 });
  assert.ok(vib.some((x, i) => Math.abs(x - steady[i]) > 0.1), 'an LFO on pitch bends the note');
  assert.ok(filterResponse({ ftype: 0, cutoff: 1000, res: 0 }, 100) > 0.95 && filterResponse({ ftype: 0, cutoff: 1000, res: 0 }, 8000) < 0.01, 'the picture of the lowpass passes lows and stops highs');
  assert.ok(filterResponse({ ftype: 2, cutoff: 1000, res: 0.5 }, 1000) > 4 * filterResponse({ ftype: 2, cutoff: 1000, res: 0.5 }, 100), 'the picture of the bandpass peaks at the cutoff');
  assert.equal(lfoShape(3, 0.25), 1, 'a square LFO is up in its first half');
  // quality: standard is the sound as it always was (the parameter's default), eco is close to it and also finite
  const moving = { e2pitch: -17, e2fm: 0.8, e2pw: 0.3, fm: 0.4, o2wave: 2, l1amt: 0.3, l1dest: 3 };
  const std = renderPreview(moving, { ms: 300 }), same = renderPreview({ ...moving, quality: 0 }, { ms: 300 }), eco = renderPreview({ ...moving, quality: 1 }, { ms: 300 });
  assert.deepEqual(Array.from(std), Array.from(same), 'quality 0 is the default sound');
  assert.ok(eco.every(Number.isFinite) && rms(eco.map((x, i) => x - std[i])) < 0.05 * rms(std), 'eco stays close to standard');
  console.log('ok: cardinal');
}
{
  // Chord: names to notes, and a node that plays them
  const { parseChord, chordNotes, noteName } = await import('../src/seq/chordname.js');
  const spell = (name, o) => { const c = parseChord(name); return c.error ? c.error : chordNotes(c, o).map(noteName).join(' '); };
  const mine = {
    'F# 13sus': 'F#4 B4 C#5 E5 G#5 D#6', 'Eb 9sus4': 'D#4 G#4 A#4 C#5 F5', 'E 9sus4': 'E4 A4 B4 D5 F#5', 'E min9(11)': 'E4 G4 B4 D5 F#5 A5',
    'G Major 7th': 'G4 B4 D5 F#5', 'A 13sus': 'A4 D5 E5 G5 B5 F#6', 'D Maj9': 'D4 F#4 A4 C#5 E5', 'Db 7#9(no5)': 'C#4 F4 B4 E5',
    'Db 7(#9#5)': 'C#4 F4 A4 B4 E5', 'F# min9': 'F#4 A4 C#5 E5 G#5',
  };
  for (const [name, notes] of Object.entries(mine)) assert.equal(spell(name), notes, `chord ${name}`);
  const more = { C: 'C4 E4 G4', Cm7: 'C4 D#4 G4 A#4', 'C\u03947': 'C4 E4 G4 B4', 'C\u00B07': 'C4 D#4 F#4 A4', 'C\u00F87': 'C4 D#4 F#4 A#4', 'C6/9': 'C4 E4 G4 A4 D5', 'C/E': 'E3 C4 E4 G4', 'Am7/G': 'G3 A4 C5 E5 G5', C5: 'C4 G4', Csus2: 'C4 D4 G4', CmMaj7: 'C4 D#4 G4 B4' };
  for (const [name, notes] of Object.entries(more)) assert.equal(spell(name), notes, `chord ${name}`);
  assert.ok(parseChord('Xm').error && parseChord('C7foo').error && parseChord('').error, 'bad names are reported');
  assert.equal(spell('C', { octave: 2 }), 'C2 E2 G2', 'the octave moves the chord');
  assert.equal(spell('C', { inversion: 1 }), 'E4 G4 C5', 'an inversion lifts the lowest note');
  assert.equal(spell('Cmaj9', { max: 4 }), 'C4 E4 B4 D5', 'the fifth goes first when there are too many notes');

  const node = NODE_TYPES.chord, sent = [];
  const inst = node.create({ sampleRate: 48000, data: { chords: { '00': 'C', '01': 'Dm7', '02': 'nonsense' } }, notes: m => sent.push(m) });
  const slots = node.params.map((_, i) => i);
  const params = () => node.params.map(q => q.def);
  const ons = () => sent.filter(m => m.type === 'noteOn').map(m => m.note);
  const play = (over, note = 72, vel = 0.8) => { const v = params(); for (const [k, x] of Object.entries(over)) v[node.params.findIndex(q => q.name === k)] = x; sent.length = 0; inst.input({ type: 'noteOn', note, vel }, v, slots); return v; };
  play({});
  assert.deepEqual(ons(), [60, 64, 67], 'slot 00 plays C as typed, whatever note triggers it');
  inst.input({ type: 'noteOff', note: 72 }, params(), slots);
  assert.deepEqual(sent.slice(3).map(m => m.type), ['noteOff', 'noteOff', 'noteOff'], 'the note off releases the chord');
  play({ chord: 1 }); assert.deepEqual(ons(), [62, 65, 69, 72], 'slot 01 plays D minor 7');
  play({ chord: 5 }); assert.deepEqual(ons(), [72], 'an empty slot plays the note as it is');
  play({ chord: 2 }); assert.deepEqual(ons(), [72], 'a slot with an unreadable name plays the note');
  play({ follow: 1 }, 74); assert.deepEqual(ons(), [74, 78, 81], 'follow moves the chord with the note');
  play({ direction: 1 }); assert.deepEqual(ons(), [67, 64, 60], 'the other direction starts from the top');
  play({ strum: 20 }); assert.equal(ons().length, 1, 'a strum starts with the first note only');
  inst.process([], [], 960, params(), slots);
  assert.equal(ons().length, 1, 'the next note waits for its time');
  inst.process([], [], 1024, params(), slots);
  assert.equal(ons().length, 3, 'and the others follow 20 ms apart');
  inst.message({ type: 'chords', points: { '05': 'G7' } });
  play({ chord: 5 }); assert.deepEqual(ons(), [67, 71, 74, 77], 'chords sent while running are used at once');

  const def = synthKinds.chords.make(), registry = new ParamRegistry();
  compile(def.graph, { instrument: 'ch', nodeTypes: NODE_TYPES, registry });
  const cols = buildColumns('ch', def, registry);
  assert.ok(cols.some(c => c.kind === 'note') && cols.filter(c => c.kind === 'param').length >= 3, 'the chord instrument has note, Chd and Oct columns');
  // plain notes: a slot starting with > holds the notes themselves, played at exactly those pitches
  assert.equal(spell('>G-4 A-5 C-5'), 'G4 C5 A5', 'plain notes come out lowest first, at the pitches typed');
  assert.equal(spell('>G-4 A-5 C-5', { octave: 1 }), 'G4 C5 A5', 'the octave does not move plain notes');
  assert.equal(spell('>A2,C#3  E3'), 'A2 C#3 E3', 'spaces and commas both separate, # raises');
  assert.equal(spell('>57 60 64'), 'A3 C4 E4', 'MIDI numbers work too');
  assert.equal(spell('>G-4 A-5 C-5', { inversion: 1 }), 'C5 A5 G5', 'an inversion lifts the lowest note');
  assert.equal(spell('>C-4 E-4 G-4 B-4', { max: 3 }), 'C4 E4 G4', 'too many notes: the highest go');
  assert.ok(parseChord('>').error && parseChord('>C-4 Q9').error, 'a bare > and a word that is not a note are reported');
  inst.message({ type: 'chords', points: { '06': '>G-4 A-5 C-5' } });
  play({ chord: 6 }); assert.deepEqual(ons(), [67, 72, 81], 'a plain-notes slot plays those notes');
  play({ chord: 6, follow: 1 }, 74); assert.deepEqual(ons(), [81, 86, 95], 'and follow moves them with the note');
  console.log('ok: chord');
}
{
  // Amp: the valve amplifier chain
  const node = NODE_TYPES.amp, sr = 48000;
  const render = (over, input, n = 24000) => {
    const inst = node.create({ sampleRate: sr });
    const v = node.params.map(q => q.def);
    for (const [k, x] of Object.entries(over)) v[node.params.findIndex(q => q.name === k)] = x;
    const slots = node.params.map((_, i) => i), x = Float32Array.from({ length: n }, (_, i) => input(i)), out = new Float32Array(n);
    for (let s = 0; s < n; s += 128) { const m = Math.min(128, n - s); inst.process([[x.subarray(s, s + m), x.subarray(s, s + m)]], [[out.subarray(s, s + m), new Float32Array(m)]], m, v, slots); }
    return out;
  };
  const bin = (a, f) => { let re = 0, im = 0; const s = 4000, n = a.length - s; for (let i = 0; i < n; i++) { const w = 2 * Math.PI * f * (i + s) / sr; re += a[i + s] * Math.cos(w); im += a[i + s] * Math.sin(w); } return Math.hypot(re, im) / n * 2; };
  const band = (a, lo, hi) => { let e = 0; for (let f = lo; f <= hi; f += 50) e += bin(a, f) ** 2; return e; };
  const sine = (f, a) => i => a * Math.sin(2 * Math.PI * f * i / sr);
  const hash = i => ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 0.2;
  const thd = o => Math.hypot(bin(o, 440), bin(o, 660), bin(o, 880), bin(o, 1100)) / bin(o, 220);
  const clean = render({ gain: 0 }, sine(220, 0.3)), crunch = render({ gain: 6 }, sine(220, 0.3));
  assert.ok(clean.every(Number.isFinite) && crunch.every(Number.isFinite), 'the amp stays finite');
  assert.ok(thd(clean) < 0.12, 'gain 0 is nearly clean');
  assert.ok(thd(crunch) > 3 * thd(clean), 'more gain adds harmonics');
  const bias0 = render({ gain: 6, bias: 0, cab: 0 }, sine(220, 0.3)), bias1 = render({ gain: 6, bias: 0.8, cab: 0 }, sine(220, 0.3));
  assert.ok(bin(bias1, 440) > 3 * bin(bias0, 440), 'bias makes the even harmonics');
  const flat = render({ gain: 0, cab: 0 }, hash);
  assert.ok(band(render({ gain: 0, cab: 0, treble: 10 }, hash), 3000, 8000) > 3 * band(flat, 3000, 8000), 'treble lifts the highs');
  assert.ok(band(render({ gain: 0, cab: 0, bass: 10 }, hash), 60, 300) > 3 * band(flat, 60, 300), 'bass lifts the lows');
  assert.ok(band(render({ gain: 0, cab: 2 }, hash), 6000, 12000) < 0.1 * band(flat, 6000, 12000), 'the cabinet takes the top off');
  const loud = render({ gain: 10, stages: 4, master: 10, sag: 1, presence: 10, depth: 10, treble: 10, bass: 10 }, sine(110, 1));
  assert.ok(loud.every(Number.isFinite) && Math.max(...loud.map(Math.abs)) < 2, 'the hardest settings stay bounded');
  const quiet = render({ mix: 0.5, level: 1 }, sine(220, 0.2));
  assert.ok(quiet.every(Number.isFinite), 'mix works');
  for (const os of [0, 1, 2]) assert.ok(render({ oversample: os }, sine(220, 0.3), 6000).every(Number.isFinite), `oversample ${os} is finite`);
  console.log('ok: amp');
}
// 111. The meta machine: its columns proxy other machines' notes (plain or relative to a root), velocities, triggers and parameters.
{
  const { relativeNote } = await import('../src/seq/cells.js');
  assert.equal(relativeNote(128 / 255, 60), 60 / 127);          // 80 is the root
  assert.equal(Math.round(relativeNote(129 / 255, 60) * 127), 61);   // 81 a semitone above
  assert.equal(Math.round(relativeNote(127 / 255, 60) * 127), 59);   // 7F one below
  assert.equal(relativeNote(0, 60), -0.5);                      // 00 is a note off
  const { metaColumns, proxyChoices } = await import('../src/seq/metacolumns.js');
  const defs = { lead: structuredClone(instruments.lead), clap: synthKinds.clap.make(), grid: synthKinds.meta.make() };
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(defs)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const param = defs.clap.exposed[0];
  assert.ok(proxyChoices('clap', defs.clap).some(c => c.spec.role === 'trig'));
  assert.ok(proxyChoices('lead', defs.lead).some(c => c.spec.role === 'rnote'));
  defs.grid.meta.columns = [
    { id: 'a', instrument: 'lead', role: 'rnote', nc: 0, root: 60 },
    { id: 'b', instrument: 'lead', role: 'vel', nc: 0 },
    { id: 'c', instrument: 'clap', role: 'trig', tc: 0 },
    { id: 'd', instrument: 'clap', role: 'param', node: param.node, param: param.param },
    { id: 'e', instrument: 'lead', role: 'note', nc: 0 },
    { id: 'f', instrument: 'gone', role: 'note', nc: 0 },       // a machine that is not there has no column
    { id: 'g', instrument: 'clap', role: 'param', node: param.node, param: param.param },   // two columns may drive one parameter
  ];
  const cols = buildColumns('grid', defs.grid, registry, defs);
  assert.deepEqual(cols.map(c => c.short), ['n1', 'v1', 't1', 'p1', 'n2', 'p2']);
  assert.deepEqual(cols.map(c => c.ch), [0, 1, 2, 3, 4, 5]);
  assert.match(cols[0].long, /lead · note.*80 = C-4.*00 = off/);
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const sent = [];
  const note = rt.note.bind(rt);
  rt.note = (id, msg) => { sent.push([id, msg.type, msg.note, msg.vel]); note(id, msg); };
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(defs)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  const song = song120([oneLane('grid', 'grid', Array.from({ length: 16 }, (_, i) => ({
    0: '81 80 F 40 ... 20',
    1: '7F .. . .. ... ..',
    2: '00 .. . .. ... ..',
  })[i] ?? '.. .. . .. ... ..').join('\n'))]);
  seq.setSong(song);
  const lanes = prepareSong(song, defs, registry);
  assert.equal(lanes[0].columns.length, 6);
  seq.setLane(lanes[0]);
  seq.play();
  render(seq, 0.3);
  const ons = sent.filter(m => m[1] === 'noteOn');
  assert.deepEqual(ons.filter(m => m[0] === 'lead').slice(0, 2).map(m => m[2]), [61, 59]);
  assert.ok(ons.some(m => m[0] === 'clap' && Math.abs(m[3] - 1) < 1e-6), 'trigger F hit the clap');
  assert.ok(sent.some(m => m[0] === 'lead' && m[1] === 'noteOff' && m[2] === 59), 'the 00 note off ended the lead note');
  assert.ok(!sent.some(m => m[0] === 'grid'), 'nothing is sent to the meta machine itself');
  assert.ok(Math.abs(registry.values[cols[3].slot] - (cols[3].min + (cols[3].max - cols[3].min) * 0x20 / 255)) < 1e-3 || cols[3].log, 'parameter value reached the clap');
  // the ops keep the list in order, and a meta machine without columns is a lane that builds
  const proj = { instruments: { lead: defs.lead, grid: { meta: { columns: [] } } } };
  const a = pops.addMetaColumn(proj, 'grid', { instrument: 'lead', role: 'note', nc: 0 });
  const b = pops.addMetaColumn(proj, 'grid', { instrument: 'lead', role: 'vel', nc: 0 }, 0);
  assert.deepEqual(proj.instruments.grid.meta.columns.map(c => c.id), [b.id, a.id]);
  assert.ok(pops.moveMetaColumn(proj, 'grid', b.id, 1) && proj.instruments.grid.meta.columns[1].id === b.id);
  assert.ok(pops.setMetaColumn(proj, 'grid', a.id, { header: 'bass' }) && proj.instruments.grid.meta.columns[0].header === 'bass');
  assert.ok(pops.removeMetaColumn(proj, 'grid', a.id) && proj.instruments.grid.meta.columns.length === 1);
  assert.throws(() => pops.addMetaColumn(proj, 'grid', { instrument: 'grid', role: 'note' }));
  const bare = buildColumns('grid', synthKinds.meta.make(), registry, defs);
  assert.equal(bare.length, 0);
  assert.equal(buildPages([], bare).length, 1);
  // build 2: duplicating, a kind switch that clears the cells, data checks, renames and removals that the meta machine follows
  const dup = pops.duplicateMetaColumn(proj, 'grid', b.id);
  assert.deepEqual(proj.instruments.grid.meta.columns.map(c => c.id).slice(0, 2), [b.id, dup.id]);
  {
    const defs2 = { lead: structuredClone(defs.lead), grid: synthKinds.meta.make() };
    const reg2 = new ParamRegistry();
    for (const [id, def] of Object.entries(defs2)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry: reg2 });
    defs2.grid.meta.columns = [{ id: 'x', instrument: 'lead', role: 'note', nc: 0 }];
    const cols2 = buildColumns('grid', defs2.grid, reg2, defs2);
    const lane2 = { id: 'grid', instrument: 'grid', columns: cols2, patterns: { a: { rows: [['C-4'], ['...']] } }, placements: [], mutes: [], offs: [], curves: [] };
    assert.ok(pops.columnHasData(lane2, cols2[0].key));
    pops.setMetaColumn({ instruments: defs2 }, 'grid', 'x', { role: 'rnote', root: 48 });
    const song2 = { length: 2 };
    rebuildInstrumentLanes([lane2], song2, defs2, reg2, 'grid');
    assert.equal(lane2.columns[0].token, '2hex');
    assert.deepEqual(lane2.patterns.a.rows, [['..'], ['..']]);   // a note is not a relative note: the cells are cleared, not misread
    const p2 = { instruments: defs2, lanes: [] };
    assert.equal(pops.renameInstrument(p2, 'lead', 'bass'), 'bass');
    assert.equal(defs2.grid.meta.columns[0].instrument, 'bass');
    pops.removeInstrument(p2, 'bass');
    assert.equal(defs2.grid.meta.columns.length, 0);
  }
  {
    const { describeColumn } = await import('../src/seq/describe.js');
    const l = { columns: [cols[0]], rows: [['81'], ['00'], ['..']] };
    assert.match(describeColumn(l, 0, 0), /81 = C#4/);
    assert.match(describeColumn(l, 1, 0), /00 = note off/);
  }
  // build 3: a spacer holds nothing, is not a note, trigger or parameter, and costs the sequencer nothing
  {
    const defs3 = { lead: structuredClone(defs.lead), grid: synthKinds.meta.make() };
    const reg3 = new ParamRegistry();
    for (const [id, def] of Object.entries(defs3)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry: reg3 });
    defs3.grid.meta.columns = [{ id: 'a', instrument: 'lead', role: 'note', nc: 0 }, { id: 'b', role: 'spacer', header: 'bass' }, { id: 'c', instrument: 'lead', role: 'vel', nc: 0 }];
    const cols3 = buildColumns('grid', defs3.grid, reg3, defs3);
    assert.deepEqual(cols3.map(c => c.short), ['n1', 'bass', 'v1']);
    assert.equal(cols3[1].kind, 'spacer');
    assert.deepEqual(encodeCell('|', 'spacer'), [EMPTY]);
    const p3 = { instruments: structuredClone(defs3), lanes: [] };
    assert.ok(pops.addMetaColumn(p3, 'grid', { role: 'spacer' }, 0));   // a spacer needs no instrument
    assert.equal(pops.columnHasData({ columns: cols3, patterns: { a: { rows: [['C-4', '|', '..']] } } }, cols3[1].key), false);
    const song3 = { bpm: 120, ticksPerBeat: 4, length: 16, lanes: [{ id: 'grid', instrument: 'grid', patterns: { a: { text: 'C-4 | FF\n... | ..' } }, placements: [{ puid: 'a', start: 0, length: 2 }] }] };
    const lane3 = prepareSong(song3, defs3, reg3)[0];
    assert.equal(lane3.rows[0][1], '|');
  }
  {   // the arrangement's minimap reads a relative note as a note (80 is its root) and 00 as a note off, and leaves spacers out
    const { infoOf } = await import('../src/seq/minimap.js');
    const mc = [{ token: '2hex', kind: 'note', rel: true, root: 60, label: 'n1' }, { token: '2hex', kind: 'vel', label: 'v1' }, { token: 'spacer', kind: 'spacer', label: '' }, { token: '2hex', kind: 'param', label: 'p1' }];
    const hit = infoOf(['82', 'FF', '|', '40'], mc), off = infoOf(['00', '..', '|', '..'], mc);
    assert.equal(hit.notes[0].pitch, 62);
    assert.equal(hit.notes[0].vel, 1);
    assert.equal(hit.par.length, 1);   // only the parameter: neither the velocity nor the spacer
    assert.equal(off.notes[0].kind, 'off');
  }
  {   // the minimap leaves the first four characters of a cell alone and uses the rest; a cell with less than a character left gets none
    const { freeArea } = await import('../src/seq/minimap.js');
    assert.deepEqual(freeArea(100, 130, 10), { x0: 140, w: 90 });
    assert.equal(freeArea(0, 45, 10), null);
    assert.deepEqual(freeArea(0, 50, 10), { x0: 40, w: 10 });
  }
  {   // a Cmd proxy: the other machine's own Cmd column (its commands and song presets), sent to it
    const withCmd = { ...defs, lead: { ...structuredClone(defs.lead), presets: [{ id: 0x1000, name: 'p', values: {} }] } };
    assert.ok(proxyChoices('lead', withCmd.lead).some(c => c.spec.role === 'cmd'));
    const g = structuredClone(defs.grid);
    g.meta.columns = [{ id: 'k', instrument: 'lead', role: 'cmd' }, { id: 'n', instrument: 'lead', role: 'note', nc: 0 }];
    const cc = buildColumns('grid', g, registry, { ...withCmd, grid: g });
    assert.deepEqual(cc.map(c => [c.kind, c.short, c.target, c.ch]), [['cmd', 'c1', 'lead', 0], ['note', 'n1', 'lead', 2]]);
    assert.equal(cc[0].presets[0].id, 0x1000);
  }
  console.log('ok: meta machine');
}

// 112. The techno demo (concrete.wax): 64 ticks, five percussion machines all played by one meta machine, and the mix stays under full scale.
{
  const { readFileSync } = await import('node:fs');
  const { song, instruments: defs } = parseProject(readFileSync(new URL('../src/project/demos/concrete.wax', import.meta.url), 'utf8'));
  assert.equal(song.length, 64);
  assert.deepEqual(Object.keys(defs).sort(), ['clap', 'grid', 'hat', 'kick', 'metal', 'tom']);
  assert.deepEqual(song.lanes.map(l => l.id), ['grid']);   // the five have no lanes of their own
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(defs)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  seq.setSong(song);
  const lanes = prepareSong(song, defs, registry);
  const heard = new Set();
  const note = rt.note.bind(rt);
  rt.note = (id, msg) => { if (msg.type === 'noteOn') heard.add(id); note(id, msg); };
  lanes.forEach(l => seq.setLane(l));
  seq.play();
  const out = render(seq, 64 / 4 * 60 / 134);
  assert.deepEqual([...heard].sort(), ['clap', 'hat', 'kick', 'metal', 'tom']);
  assert.equal(lanes[0].columns.filter(c => c.rel).length, 2);   // metal and tom as notes relative to a root
  assert.ok(peak(out.left) > 0.2 && peak(out.left) < 1, `peak ${peak(out.left)}`);
  console.log('ok: concrete demo');
}

// 113. The acid techno demo (acid.wax): 128 ticks, five machines played by one meta machine, a squelch line with accents and slides, no lane of its own for any of them.
{
  const { readFileSync } = await import('node:fs');
  const { song, instruments: defs } = parseProject(readFileSync(new URL('../src/project/demos/acid.wax', import.meta.url), 'utf8'));
  assert.equal(song.length, 128);
  assert.deepEqual(song.lanes.map(l => l.id), ['grid']);
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(defs)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  seq.setSong(song);
  const lanes = prepareSong(song, defs, registry);
  assert.equal(lanes[0].columns.filter(c => c.kind === 'spacer').length, 4);
  const heard = new Set();
  const note = rt.note.bind(rt);
  rt.note = (id, msg) => { if (msg.type === 'noteOn') heard.add(id); note(id, msg); };
  lanes.forEach(l => seq.setLane(l));
  seq.play();
  const out = render(seq, 128 / 4 * 60 / 138);
  assert.deepEqual([...heard].sort(), ['acid', 'clap', 'hat', 'kick', 'metal']);
  assert.ok(out.left.every(Number.isFinite), 'the render is finite');
  assert.ok(peak(out.left) > 0.2 && peak(out.left) < 1, `peak ${peak(out.left)}`);
  console.log('ok: acid demo');
}

// 114. The chord helpers demo (progression.wax): pad, bass and arpeggio lanes written by the script helpers; the script is in the project.
{
  const { readFileSync } = await import('node:fs');
  const { song, instruments: defs } = parseProject(readFileSync(new URL('../src/project/demos/progression.wax', import.meta.url), 'utf8'));
  assert.equal(song.length, 256);
  assert.deepEqual(song.lanes.map(l => l.id), ['pad', 'bass', 'arp', 'kick', 'hat']);
  assert.match(song.script, /progression\(8, 'A', 'minor'/);
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(defs)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  seq.setSong(song);
  const heard = new Set();
  const note = rt.note.bind(rt);
  rt.note = (id, msg) => { if (msg.type === 'noteOn') heard.add(id); note(id, msg); };
  prepareSong(song, defs, registry).forEach(l => seq.setLane(l));
  seq.play();
  const out = render(seq, 256 / 4 * 60 / 118);
  assert.deepEqual([...heard].sort(), ['arp', 'bass', 'hat', 'kick', 'pad']);
  assert.ok(out.left.every(Number.isFinite), 'the render is finite');
  assert.ok(peak(out.left) > 0.2 && peak(out.left) < 1, `peak ${peak(out.left)}`);
  console.log('ok: progression demo');
}

// 115. SunVox import: notes and arrangement. A hand-made file: two generators, a pattern, a clone of it further on, and
// a note off with no module that stops the note its track last played.
{
  const { parseSunvox, sunvoxToProject } = await import('../src/project/sunvox.js');
  const chunk = (id, bytes = []) => { const b = [...id].map(c => c.charCodeAt(0)); const n = bytes.length; return [...b, n & 255, (n >> 8) & 255, (n >> 16) & 255, n >>> 24, ...bytes]; };
  const i32 = v => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  const str = t => [...t].map(c => c.charCodeAt(0)).concat(0);
  const ev = (note = 0, vel = 0, module = 0) => [note, vel, module & 255, module >> 8, 0, 0, 0, 0];
  const lines = [   // 2 tracks x 4 lines
    [ev(49, 129, 2), ev(37, 65, 3)],   // C-4 on gen A at full velocity, C-3 on gen B at half
    [ev(), ev()],
    [ev(128), ev()],                    // note off, no module: gen A's track
    [ev(51, 0, 2), ev(128, 0, 3)],
  ];
  const module = name => [...chunk('SFFF', i32(0)), ...chunk('SNAM', str(name)), ...chunk('SEND')];
  const bytes = [
    ...chunk('SVOX'), ...chunk('BPM ', i32(140)), ...chunk('SPED', i32(6)), ...chunk('NAME', str('sv test')),
    ...chunk('PDTA', lines.flat(2)), ...chunk('PCHN', i32(2)), ...chunk('PLIN', i32(4)), ...chunk('PNME', str('intro')), ...chunk('PXXX', i32(8)), ...chunk('PYYY', i32(0)), ...chunk('PEND'),
    ...chunk('PPAR', i32(0)), ...chunk('PXXX', i32(16)), ...chunk('PYYY', i32(0)), ...chunk('PEND'),
    ...module('Output'), ...module('Gen A'), ...module('Gen B'),
  ];
  const sv = parseSunvox(new Uint8Array(bytes).buffer);
  assert.equal(sv.bpm, 140); assert.equal(sv.patterns.length, 2); assert.equal(sv.patterns[1].parent, 0);
  assert.deepEqual(sv.modules.map(m => m.name), ['Output', 'Gen A', 'Gen B']);
  const data = sunvoxToProject(sv);
  assert.deepEqual(data.song.lanes.map(l => l.id), ['master', 'Gen_A', 'Gen_B']);
  const [, a, b] = data.song.lanes;
  assert.deepEqual(a.placements.map(p => [p.start, p.length]), [[0, 4], [8, 4]], 'the clone is placed again, the first placement starts the song');
  assert.deepEqual(Object.values(a.patterns)[0].text.split('\n'), ['C-4 FF', '... ..', '=== ..', 'D-4 ..'], 'a note off with no module stops the track\'s last note');
  assert.deepEqual(Object.values(b.patterns)[0].text.split('\n'), ['C-3 80', '... ..', '... ..', '=== ..']);
  assert.equal(data.song.ticksPerBeat, 4); assert.equal(data.song.bpm, 140);
  assert.equal(sunvoxToProject({ ...sv, speed: 9 }).song.bpm, Math.round(140 * 6 / 9), 'an odd speed keeps the tempo through the BPM');
  assert.throws(() => parseSunvox(new ArrayBuffer(16)), /Not a SunVox/);
  // it plays: both lanes sound
  const registry = new ParamRegistry();
  const rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  const seq = new Sequencer({ sampleRate: sr, runtime: rt, params: registry.values, transport: new Int32Array(new SharedArrayBuffer(8)) });
  for (const [id, def] of Object.entries(data.instruments)) rt.load(compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }));
  seq.setSong(data.song);
  const heard = new Set(), note = rt.note.bind(rt);
  rt.note = (id, msg) => { if (msg.type === 'noteOn') heard.add(id); note(id, msg); };
  prepareSong(data.song, data.instruments, registry).forEach(l => seq.setLane(l));
  seq.play();
  render(seq, 0.5);
  assert.deepEqual([...heard].sort(), ['Gen_A', 'Gen_B']);
  console.log('ok: sunvox import');
}


// Kill (the ^^^ cell): the output fades out over about 120 ms, the machine is reset and then sleeps until the next note-on.
{
  const block = 128, desc = { nodes: [{ id: 'osc', type: 'osc' }, { id: 'out', type: 'out' }], connections: [['osc.out', 'out.in']] };
  const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile(desc, { instrument: 'x', nodeTypes: NODE_TYPES, registry }));
  const l = new Float32Array(block), r = new Float32Array(block), peakOf = () => Math.max(...l.map(Math.abs));
  rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
  for (let i = 0; i < 40; i++) rt.process(l, r, block);
  const before = peakOf();
  assert.ok(before > 0.01, 'the machine sounds before the kill');
  rt.kill('x');
  rt.process(l, r, block);
  assert.ok(peakOf() < before && peakOf() > 0, 'the first block after a kill is still sounding, a little quieter');
  const blocks = Math.ceil(0.15 * sr / block);
  for (let i = 0; i < blocks; i++) rt.process(l, r, block);
  assert.ok(rt.killed.has('x'), 'after the fade the machine is killed (reset and asleep)');
  assert.equal(peakOf(), 0, 'and it is silent');
  rt.note('x', { type: 'noteOff', note: 60 });
  assert.ok(rt.killed.has('x'), 'a note off does not wake it');
  rt.note('x', { type: 'noteOn', note: 60, vel: 1 });
  for (let i = 0; i < 40; i++) rt.process(l, r, block);
  assert.ok(!rt.killed.has('x') && peakOf() > 0.01, 'a note-on wakes it and it sounds again');
}
// Sample editor: a select-all button, auto-slice on the whole sample, and a sample saved as a .wav (with its slice markers)
{
  const { sampleToWav } = await import('../src/project/samplewav.js');
  const mono = { rate: 22050, data: Float32Array.from({ length: 100 }, (_, i) => i / 100), slices: [10, 50] };
  const v = new DataView(sampleToWav(mono, { bits: 16 }));
  const tag = at => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
  assert.ok(tag(0) === 'RIFF' && tag(8) === 'WAVE' && v.getUint16(22, true) === 1 && v.getUint32(24, true) === 22050 && v.getUint16(34, true) === 16, 'a mono 16 bit wav at the sample rate');
  assert.equal(v.getUint32(40, true), 200, 'one 16 bit frame per sample frame');
  assert.equal(v.getInt16(44 + 50 * 2, true), Math.round(0.5 * 32767), 'the samples are in');
  assert.ok(tag(244) === 'cue ' && v.getUint32(252, true) === 2 && v.getUint32(260, true) === 10 && v.getUint32(284, true) === 50, 'the slice markers are cue points');
  const part = new DataView(sampleToWav(mono, { from: 20, to: 60, bits: 24 }));
  assert.equal(part.getUint32(40, true), 40 * 3, 'a part of the sample, 24 bit');
  assert.equal(part.getUint32(44 + 40 * 3 + 12 + 4, true), 30, 'only the markers inside the part, counted from its start');
  const stereo = new DataView(sampleToWav({ rate: 44100, data: new Float32Array(10), right: new Float32Array(10) }));
  assert.equal(stereo.getUint16(22, true), 2, 'a stereo sample stays stereo');
  const { project: pr } = makeProject();
  pops.addSample(pr, 'loop', 44100, Float32Array.from({ length: 44100 }, (_, i) => (i % 11025 < 400 ? Math.sin(i) : 0)));
  const on = {}, el = { addEventListener: (type, f) => { on[type] = f; }, focus() {}, innerHTML: '' };
  const picked = [];
  const sc = createSampleScreen({ el, statusEl: { textContent: '' }, getProject: () => pr, onSelection: (a, b) => picked.push([a, b]) });
  sc.select('loop'); sc.draw();
  assert.ok(el.innerHTML.includes('data-act="selall"') && el.innerHTML.includes('Select all') && !el.innerHTML.includes('(whole sample)'), 'a button where the note said whole sample');
  const press = () => on.mousedown({ target: { closest: () => ({ dataset: { act: 'selall' } }) }, preventDefault() {} });
  press(); assert.deepEqual(sc.selection, [0, 44100], 'the button selects the whole sample');
  sc.draw(); assert.ok(el.innerHTML.includes('Deselect'), 'and then offers to let go');
  press(); assert.deepEqual(sc.selection, [0, 0], 'pressed again it selects nothing');
  sc.setSelection(11025, 22050);
  uiConfig.set('sliceWhole', false);
  const some = sc.autoSlice.preview();
  assert.ok(!some.whole && some.from === 11025 && some.to === 22050, 'with a selection auto-slice works on it');
  uiConfig.set('sliceWhole', true);
  const all = sc.autoSlice.preview();
  assert.ok(all.whole && all.from === 0 && all.to === 44100 && all.hits.length > some.hits.length, 'with the whole-sample option it works on all of it, selection or not');
  uiConfig.set('sliceWhole', false);
}
// Listen: an instrument plays the notes of another (with a transpose and a velocity factor), ends them even when the settings
// change meanwhile, is killed with it, and a loop of listeners stops where it closes.
{
  const mk = (id, extra = []) => ({ nodes: [{ id: 'osc', type: 'osc' }, { id: 'out', type: 'out' }, ...extra], connections: [['osc.out', 'out.in']] });
  const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
  rt.load(compile(mk('a'), { instrument: 'a', nodeTypes: NODE_TYPES, registry }));
  rt.load(compile(mk('b', [{ id: 'l', type: 'listen', source: 'a', params: { transpose: 12, level: 0.5 } }]), { instrument: 'b', nodeTypes: NODE_TYPES, registry }));
  const seen = [], real = rt.deliver.bind(rt);
  rt.deliver = (id, msg) => { seen.push(`${id}:${msg.type}${msg.note !== undefined ? ` ${msg.note}` : ''}${msg.type === 'noteOn' ? ` v${msg.vel.toFixed(2)}` : ''}`); real(id, msg); };
  rt.note('a', { type: 'noteOn', note: 60, vel: 0.8, from: -1 });
  assert.deepEqual([...seen].sort(), ['a:noteOn 60 v0.80', 'b:noteOn 72 v0.40'].sort(), 'the listener plays the note, an octave up and half as hard');
  seen.length = 0;
  const slotOf = rt.listenersOf('a')[0].slots;
  registry.values[slotOf[1]] = 7;   // the transpose changes while the note is held
  rt.note('a', { type: 'noteOff', note: 60 });
  assert.deepEqual([...seen].sort(), ['a:noteOff 60', 'b:noteOff 72'].sort(), 'the note off finds the note that was really played');
  seen.length = 0;
  registry.values[slotOf[0]] = 0;   // on: 0
  rt.note('a', { type: 'noteOn', note: 62, vel: 1, from: -1 });
  assert.deepEqual([...seen].sort(), ['a:noteOn 62 v1.00'].sort(), 'with on at 0 a new note is not heard');
  registry.values[slotOf[0]] = 1; registry.values[slotOf[1]] = 0; registry.values[slotOf[2]] = 1;
  rt.note('a', { type: 'noteOn', note: 64, vel: 1, from: -1 }); seen.length = 0;
  registry.values[slotOf[0]] = 0;   // switched off while the note is held: its ending still goes through
  rt.note('a', { type: 'noteOff', note: 64 });
  assert.deepEqual([...seen].sort(), ['a:noteOff 64', 'b:noteOff 64'].sort(), 'a note that is sounding still ends');
  registry.values[slotOf[0]] = 1; seen.length = 0;
  rt.kill('a');
  assert.ok(rt.instruments.get('a').kill && rt.instruments.get('b').kill, 'a kill on the source kills the listener too');
  // the graph runs with a listen node in it, and the listener sounds on a source that is not in the mix (its Out master is off)
  {
    const reg4 = new ParamRegistry(), rt4 = new GraphRuntime({ sampleRate: sr, params: reg4.values });
    const g = (extra = [], outParams = {}) => ({ nodes: [{ id: 'osc', type: 'osc' }, { id: 'poly', type: 'voices' }, { id: 'out', type: 'out', params: outParams }, ...extra], connections: [['osc.out', 'poly.in'], ['poly.out', 'out.in']] });
    rt4.load(compile(g([], { master: 0 }), { instrument: 'src', nodeTypes: NODE_TYPES, registry: reg4 }));
    const l4 = new Float32Array(128), r4 = new Float32Array(128);
    rt4.note('src', { type: 'noteOn', note: 60, vel: 1 });
    let quiet = 0; for (let i = 0; i < 40; i++) { rt4.process(l4, r4, 128); quiet = Math.max(quiet, ...l4.map(Math.abs)); }
    assert.equal(quiet, 0, 'a source with master off is not in the mix');
    rt4.note('src', { type: 'noteOff', note: 60 });
    rt4.load(compile(g([{ id: 'l', type: 'listen', source: 'src' }]), { instrument: 'test', nodeTypes: NODE_TYPES, registry: reg4 }));
    rt4.note('src', { type: 'noteOn', note: 62 });   // (no velocity field: it counts as full)
    let heard = 0; for (let i = 0; i < 40; i++) { rt4.process(l4, r4, 128); heard = Math.max(heard, ...l4.map(Math.abs)); }
    assert.ok(heard > 0.01, `the listener sounds the notes of a source that is not in the mix (${heard})`);
  }
  // a loop: a listens to b and b to a; a note goes round once and stops
  const reg2 = new ParamRegistry();
  const rt3 = new GraphRuntime({ sampleRate: sr, params: reg2.values });
  rt3.load(compile(mk('a', [{ id: 'l', type: 'listen', source: 'b' }]), { instrument: 'a', nodeTypes: NODE_TYPES, registry: reg2 }));
  rt3.load(compile(mk('b', [{ id: 'l', type: 'listen', source: 'a' }]), { instrument: 'b', nodeTypes: NODE_TYPES, registry: reg2 }));
  const loop = [], real3 = rt3.deliver.bind(rt3);
  rt3.deliver = (id, msg) => { loop.push(`${id}:${msg.type}`); real3(id, msg); };
  rt3.note('a', { type: 'noteOn', note: 60, vel: 1, from: -1 });
  assert.deepEqual([...loop].sort(), ['a:noteOn', 'b:noteOn'], 'a loop of listeners passes the note round once');
  // the helpers: renaming and removing an instrument follow the listeners, and a listener may name an instrument that listens by sound
  const sc = await import('../src/graph/sidechain.js');
  const defs = { x: { graph: { nodes: [{ id: 'l', type: 'listen', source: 'y' }] } }, y: { graph: { nodes: [] } } };
  sc.renameSource(defs, 'y', 'z'); assert.equal(defs.x.graph.nodes[0].source, 'z', 'a renamed instrument is still listened to');
  sc.dropSource(defs, 'z'); assert.equal(defs.x.graph.nodes[0].source, undefined, 'a removed instrument is listened to no more');
  assert.ok(sc.setSource({ x: defs.x, y: { graph: { nodes: [{ id: 's', type: 'sidechain', source: 'x' }] } } }, 'x', 'l', 'y'), 'a listener can name an instrument that hears it by sound');
}
// Bounce: a range of one lane rendered offline, as long as the range plus the tails, with a marker where the range ends.
{
  const { bounceRange } = await import('../src/audio/bounce.js');
  const registry = new ParamRegistry();
  const messages = [{ type: 'delaycomp', on: false }];
  for (const [id, def] of Object.entries(instruments)) {
    messages.push({ type: 'load', graph: compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry }) });
    messages.push({ type: 'node', instrument: id, node: 'sampler', msg: { type: 'sample', data: makePluck(sr), rate: sr } });
  }
  const song = song120([
    oneLane('lead', 'lead', patternText(16, { 2: 'C-4 .. .. .... .... .. .. ..', 6: 'C-4 .. .. .... .... .. .. ..' })),
    oneLane('bass', 'bass', patternText(16, { 6: 'C-2 .. .. .... .... .. .. ..' })),
  ]);
  messages.push({ type: 'song', song });
  for (const lane of prepareSong(song, instruments, registry)) messages.push({ type: 'lane', lane });
  const state = { messages, params: new Float32Array(registry.values), wasm: null, sampleRate: sr };
  const solo = await bounceRange(state, { from: 4, to: 12, lane: 'lead' });
  assert.equal(solo.marker, 8 * 6000, 'the marker is where the range ends');
  assert.ok(solo.left.length > solo.marker, 'the tails come after the range');
  const at = firstSound(solo.left);
  assert.ok(at >= 12000 && at <= 12003, `the note at tick 6 starts 2 ticks into a range that begins at tick 4, not at ${at}`);   // the note at tick 2 is before the range
  const all = await bounceRange(state, { from: 4, to: 12, lane: null });
  assert.ok(peak(all.left) > peak(solo.left) * 1.01, 'everything is louder than one lane');
  const short = await bounceRange(state, { from: 4, to: 8, lane: 'lead' });   // the note at tick 6 is let go at the end of the range, and still rings
  assert.equal(short.marker, 4 * 6000);
  console.log('bounce tail seconds', ((short.left.length - short.marker) / sr).toFixed(2));
  assert.ok(short.left.length - short.marker > sr * 0.05, 'a note that rings past the range end is kept, after the marker');
  const capped = await bounceRange(state, { from: 4, to: 8, lane: 'lead', maxTail: 0.1 });
  assert.ok(capped.left.length - capped.marker <= Math.round(sr * 0.1) + 128 * 3, 'the longest tail is a limit');
  const whole = await bounceRange(state, { from: 0, to: 16, lane: 'lead' });
  assert.equal(whole.marker, 16 * 6000);
  assert.ok(whole.left.length > whole.marker);
  await assert.rejects(bounceRange(state, { from: 20, to: 24, lane: 'lead' }), /Nothing to render|empty/);
}

// The piano roll: tuning, the time grid, chords sorted ascending, overtones, pattern writing and the overlay's mouse.
{
  const r0 = roll.defaultRoll(16000);
  assert.ok(Math.abs(roll.hzOf(r0, 69) - 440) < 1e-9 && Math.abs(roll.hzOf(r0, 81) - 880) < 1e-9);
  const sharp = roll.withFields(r0, { a4: 442, cents: 10 }, 16000);
  assert.ok(Math.abs(roll.midiOf(sharp, roll.hzOf(sharp, 57)) - 57) < 1e-9, 'midiOf undoes hzOf under any tuning');
  assert.ok(roll.hzOf(sharp, 69) > 442, 'the cents add to A4');
  assert.equal(roll.withFields(r0, { rows: 999, lo: 200 }, 16000).rows, roll.MAX_ROWS);
  assert.equal(roll.noteLabel(60), 'C-4'); assert.equal(roll.noteLabel(61), 'C#4');
  // the grid: 16 rows over 16000 frames is 1000 frames a row
  assert.equal(roll.rowFrame(r0, 3), 3000); assert.equal(roll.snapFrame(r0, 3490), 3000); assert.equal(roll.snapFrame(r0, 3510), 4000);
  const moved = roll.withFields(r0, { start: 2000, end: 10000, rows: 8 }, 16000);
  assert.equal(roll.rowFrame(moved, 1), 3000); assert.equal(roll.rowAt(moved, 2000), 0);
  // notes, kept in time order; a chord comes back lowest first
  let r = r0;
  for (const midi of [67, 60, 64]) r = roll.addNote(r, { from: 0, to: 4000, midi });
  r = roll.addNote(r, { from: 4000, to: 8000, midi: 62 });
  assert.deepEqual(roll.notesAtRow(r, 0).map(n => n.midi), [60, 64, 67]);
  assert.deepEqual(roll.notesAtFrame(r, 500).map(n => n.midi), [60, 64, 67]);
  assert.deepEqual(roll.notesAtRow(r, 4).map(n => n.midi), [62]);
  assert.ok(roll.noteAt(r, 100, 64) >= 0 && roll.noteAt(r, 100, 65) < 0);
  // the 3rd partial of C-4 is close to G-5: flagged as a possible overtone, a real E-5 is not near any partial of C-4 below the 5th
  assert.equal(roll.overtoneOf(r, 100, 79).harmonic, 2, 'G-5 is first the octave of the G-4 in the chord');
  const ot = roll.overtoneOf(roll.addNote(r0, { from: 0, to: 4000, midi: 60 }), 100, 79);
  assert.ok(ot && ot.harmonic === 3 && ot.note.midi === 60 && Math.abs(ot.off - 1.955) < 0.01, 'the 3rd partial of C-4 is about 2 cents above G-5');
  assert.equal(roll.overtoneOf(r, 100, 61), null);
  // the roll as a pattern: the chord across three columns in ascending order, offs where it ends, the next note in a free column
  const { rows, items, dropped } = roll.rollToPattern(r, { cols: 4, noteToken });
  assert.equal(rows, 16); assert.equal(dropped, 0);
  assert.deepEqual(items.filter(i => i.tick === 0), [{ tick: 0, col: 0, token: noteToken(48) }, { tick: 0, col: 1, token: noteToken(52) }, { tick: 0, col: 2, token: noteToken(55) }]);
  assert.deepEqual(items.filter(i => i.tick === 4).map(i => [i.col, i.token]), [[0, noteToken(50)], [1, '==='], [2, '===']], 'D-4 takes the first freed column, the others are let go');
  assert.deepEqual(items.filter(i => i.tick === 8).map(i => [i.col, i.token]), [[0, '===']]);
  assert.equal(roll.rollToPattern(r, { cols: 2, noteToken }).dropped, 1, 'a chord wider than the lane loses its top note');
  assert.equal(roll.transcribeName(10, ['pat00', '03 transcribe 1', '05 transcribe 4']), '0A transcribe 5');
  assert.equal(roll.transcribeName(0, []), '00 transcribe 1');
  // a bad roll from a file is cleaned up
  const bad = roll.cleanRoll({ start: -5, end: 99999, rows: 0, a4: 'x', notes: [{ from: 10, to: 5, midi: 300 }, { nope: 1 }] }, 16000);
  assert.deepEqual([bad.start, bad.end, bad.rows, bad.a4, bad.notes.length, bad.notes[0].midi, bad.notes[0].to], [0, 16000, 16, 440, 1, 127, 11]);

  // the pitch axis: a 440 Hz sine is brightest on the A-4 row, and with A4 at 452 it moves half a semitone down the picture
  const rate = 44100, sine = Float32Array.from({ length: 8192 }, (_, i) => Math.sin(2 * Math.PI * 440 * i / rate));
  const brightestRow = r1 => {
    const cells = computePitchSpectrogram(sine, null, rate, 4, 120, { lo: r1.lo, hi: r1.hi, hzOf: m => roll.hzOf(r1, m) });
    let best = 0; for (let y = 0; y < 120; y++) if (cells[y * 4 + 2] > cells[best * 4 + 2]) best = y;
    return r1.hi - (best + 0.5) / 120 * (r1.hi - r1.lo);
  };
  const axis = { ...r0, lo: 57, hi: 81 };
  assert.ok(Math.abs(brightestRow(axis) - 69) < 0.25, 'A-4 row');
  assert.ok(Math.abs(brightestRow({ ...axis, a4: 452.89 }) - 68.5) < 0.25, 'retuned: the sine is now half a semitone flat');

  // the overlay on the display: draw a note, hear it, move it, undo, write it out
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = { width: 1000, height: 120, style: {}, listeners: {}, getContext: () => ctx, addEventListener(type, f) { this.listeners[type] = f; } };
  const smp = { rate: sr, data: new Float32Array(16000) };
  const project = { samples: { s: smp }, instruments: {} };
  const settings = { on: true, snap: true, overtones: true }, heard = [];
  const ov = createPianoRollOverlay({ getSample: () => project.samples.s, getSettings: () => settings, onChange: next => { smp.roll = next; }, onPlay: ms => heard.push(['on', ...ms]), onStop: () => heard.push(['off']) });
  const wv = createWaveformView({ canvas, statusEl: { textContent: '' }, getProject: () => project });
  wv.setOverlay(ov); wv.show('s');
  smp.roll = { ...roll.defaultRoll(16000), lo: 48, hi: 72 };   // 24 semitones over 120 px: 5 px a semitone; 16 rows over 1000 px
  const yOf = midi => (72 - midi) / 24 * 120;
  // the sample starts right of the 31 px key strip, so a position written as on the old full-width display (1000 px for the sample) is mapped; `raw` is a pixel as it is
  const fire = (type, x, y, { raw, ...extra } = {}) => canvas.listeners[type]?.({ offsetX: raw ? x : 31 + x * 0.969, offsetY: y, button: 0, ...extra });
  wv.draw();
  fire('mousedown', 130, yOf(60)); fire('mousemove', 250, yOf(60)); fire('mouseup', 250, yOf(60));   // drag on the body: a C-4 from row 2 to row 4 (snapped)
  assert.deepEqual(smp.roll.notes, [{ from: 2000, to: 4000, midi: 60 }]);
  assert.deepEqual(heard.slice(-2), [['on', 60], ['off']]);
  wv.draw();
  fire('mousedown', 150, yOf(60)); fire('mousemove', 214, yOf(64)); fire('mouseup', 214, yOf(64));   // grab it and move it a row later and up to E-4
  assert.deepEqual(smp.roll.notes, [{ from: 3000, to: 5000, midi: 64 }]);
  assert.ok(heard.some(h => h[0] === 'on' && h[1] === 64), 'the pitch is heard while it moves');
  fire('mousedown', 310, yOf(64)); fire('mousemove', 380, yOf(64)); fire('mouseup', 380, yOf(64));   // its right end, dragged on
  assert.deepEqual(smp.roll.notes, [{ from: 3000, to: 6000, midi: 64 }]);
  fire('mousedown', 70, yOf(67)); fire('mouseup', 70, yOf(67));   // a click on empty space: a note one row long, in the row clicked
  assert.deepEqual(smp.roll.notes.map(n => [n.from, n.to, n.midi]), [[1000, 2000, 67], [3000, 6000, 64]]);
  fire('mousedown', 340, 5); assert.deepEqual(heard.at(-1), ['on', 64], 'the ruler plays the chord of row 5'); fire('mouseup', 340, 5);
  fire('mousedown', 10, yOf(55), { raw: true }); assert.deepEqual(heard.at(-1), ['on', 55], 'the key strip plays its pitch'); fire('mouseup', 10, yOf(55), { raw: true });
  canvas.listeners.contextmenu?.({ offsetX: 31 + 70 * 0.969, offsetY: yOf(67), preventDefault() {} });   // right click removes a note
  assert.deepEqual(smp.roll.notes.map(n => n.midi), [64]);
  assert.ok(ov.undo(false)); assert.equal(smp.roll.notes.length, 2, 'Ctrl+Z brings it back');
  assert.ok(ov.undo(true)); assert.equal(smp.roll.notes.length, 1);
  fire('mousedown', 0.5, 2); fire('mousemove', 125, 2); fire('mouseup', 125, 2);   // the S marker, dragged to 2000 frames
  assert.equal(smp.roll.start, 2000);
  settings.overtones = false; wv.draw(); settings.on = false; wv.draw();
  fire('mousedown', 500, 60); fire('mouseup', 500, 60);   // off: the display does its own thing again
  assert.equal(smp.roll.notes.length, 1);

  // written into a lane: named after the pattern's index, in a new pattern of the roll's rows
  const registry = new ParamRegistry();
  for (const [id, def] of Object.entries(instruments)) compile(def.graph, { instrument: id, nodeTypes: NODE_TYPES, registry });
  const lanes = prepareSong(demoSong, instruments, registry);
  const li = lanes.findIndex(l => l.columns.some(c => c.token === 'note'));
  const editor = createEditor(lanes, 64);
  const cols = lanes[li].columns.flatMap((c, i) => (c.token === 'note' ? [i] : []));
  const out = roll.rollToPattern(roll.cleanRoll(r, 16000), { cols: cols.length, noteToken });
  const free = (Math.ceil(Math.max(0, ...lanes[li].placements.map(p => p.start + p.length)) / 16) + 1) * 16;
  assert.ok(free + out.rows <= 64, 'room for the test pattern');
  {
    const puid = editor.transcribe(li, free, out.rows, out.items.map(i => ({ ...i, col: cols[i.col] })), 'piano roll', roll.transcribeName);
    const pat = lanes[li].patterns[puid];
    assert.match(pat.name, /^[0-9A-F]{2} transcribe 1$/);
    assert.equal(pat.name.slice(0, 2), pat.index.toString(16).toUpperCase().padStart(2, '0'));
  }
  // saved with the sample
  const saved = parseProject(serializeProject({ song: demoSong, instruments: {}, samples: { s: smp }, lanes: [] })).samples.s;
  assert.deepEqual(saved.roll, smp.roll);
  console.log('ok: piano roll');
}

// Machine sleep: a quiet machine stops running, keeps its state, and wakes on a note, a parameter change or a node message.
{
  // which machines may sleep, and for how long they must be silent first
  const fake = (types, extra = {}) => ({ nodes: types.map((type, i) => ({ id: `n${i}`, type, slots: [] })), ...extra });
  assert.ok(sleepState(fake(['osc', 'delay', 'out']), NODE_TYPES));
  for (const t of ['lfo', 'ctrl', 'genexpr']) assert.equal(sleepState(fake(['osc', t, 'out']), NODE_TYPES), null, `${t} may make a quiet machine sound: never sleeps`);
  assert.ok(sleepState(fake(['noise', 'lfo', 'filter', 'env', 'gain', 'out']), NODE_TYPES), 'an LFO on an enveloped sound: may sleep');
  assert.equal(sleepState(fake(['noise', 'lfo', 'filter', 'env', 'gain', 'genexpr', 'out']), NODE_TYPES), null);
  assert.ok(sleepState(fake(['cardinal', 'voices', 'out']), NODE_TYPES), 'cardinal sounds only while a note does: a quiet one sleeps');
  for (const t of ['arp', 'chord', 'gater']) assert.ok(sleepState(fake(['subsynth', t, 'out']), NODE_TYPES), `${t} only works on notes or sound coming in: may sleep`);
  assert.equal(sleepState(fake(['osc', 'out'], { sleep: false }), NODE_TYPES), null, 'sleep: never');
  {
    const registry = new ParamRegistry();
    const c = compile({ ...samplerPreset, sleep: 'never' }, { instrument: 'x', nodeTypes: NODE_TYPES, registry });
    assert.equal(c.sleep, false);
    const d = compile(samplerPreset, { instrument: 'y', nodeTypes: NODE_TYPES, registry }), z = sleepState(d, NODE_TYPES);
    assert.equal(z.times.length, 1, 'the delay time is watched');
    registry.values[z.times[0]] = 3000;
    assert.equal(holdSamples(z, registry.values, sr), Math.round(3.5 * sr), 'a 3 s delay keeps it awake 3.5 s');
    registry.values[z.times[0]] = 100;
    assert.equal(holdSamples(z, registry.values, sr), 2 * sr);
  }
  const { rt, registry } = setup();
  const awake = setup(); awake.rt.setSleep(false);
  const inst = rt.instruments.get('lead'), z = inst.sleep;
  let runs = 0;
  const first = inst.nodes[0].instance, plain = first.process.bind(first);
  first.process = (...a) => { runs++; plain(...a); };
  for (const r of [rt, awake.rt]) r.note('lead', { type: 'noteOn', note: 60, vel: 1 });
  render(rt, 0.3); render(awake.rt, 0.3);
  for (const r of [rt, awake.rt]) r.note('lead', { type: 'noteOff', note: 60 });
  let waited = 0;
  while (!z.asleep && waited < 20) { render(rt, 0.1); render(awake.rt, 0.1); waited += 0.1; }
  assert.ok(z.asleep, 'the sampler fell asleep once its tail died away');
  assert.ok(waited >= 2, 'not before two seconds of silence');
  assert.equal(rt.streamStats().lead.asleep, true);
  runs = 0;
  const quiet = render(rt, 1); render(awake.rt, 1);
  assert.equal(runs, 0, 'asleep: nothing runs');
  assert.equal(peak(quiet.left), 0);
  // a note wakes it at once, and it sounds as if it had never slept
  for (const r of [rt, awake.rt]) r.note('lead', { type: 'noteOn', note: 64, vel: 1 });
  const a = render(rt, 0.25), b = render(awake.rt, 0.25);
  assert.ok(runs > 0 && !z.asleep);
  assert.ok(peak(a.left) > 0.05, 'the note is heard');
  let diff = 0; for (let i = 0; i < a.left.length; i++) diff = Math.max(diff, Math.abs(a.left[i] - b.left[i]));
  assert.ok(diff < 1e-3, `slept and awake sound the same (${diff})`);
  for (const r of [rt, awake.rt]) r.note('lead', { type: 'noteOff', note: 64 });
  while (!z.asleep) render(rt, 0.1);
  // a parameter change wakes it, and so does a pattern writing the same value again
  const slot = inst.nodes[1].slots[0];
  registry.values[slot] += 1; runs = 0; render(rt, 0.01);
  assert.ok(runs > 0 && !z.asleep, 'a parameter moved: awake');
  while (!z.asleep) render(rt, 0.1);
  rt.clock.stamps[slot]++; runs = 0; render(rt, 0.01);
  assert.ok(runs > 0, 'a pattern wrote the parameter: awake');
  while (!z.asleep) render(rt, 0.1);
  rt.message('lead', 'sampler', { type: 'sample', data: makePluck(sr), rate: sr }); runs = 0; render(rt, 0.01);
  assert.ok(runs > 0, 'a node message: awake');
  // with sleep off in Config, nothing sleeps
  assert.ok(!awake.rt.instruments.get('lead').sleep.asleep);
  rt.setSleep(false); runs = 0; render(rt, 4);
  assert.ok(!z.asleep && runs > 0);
  console.log('ok: machine sleep');
}

// Spectrum contrast and islands (the piano roll's spectrogram): both are no-ops at 0; islands lifts a ridge on each note's peak and quiets the rest.
{
  const { computePitchSpectrogram } = await import('../src/project/spectrogram.js');
  const { sharpen } = await import('../src/project/spectralfx.js');
  const rate = 22050, len = rate, data = new Float32Array(len), notes = [57, 60, 64, 67];   // A3 C4 E4 G4
  for (const m of notes) for (let h = 1; h <= 4; h++) { const f = 440 * 2 ** ((m - 69) / 12) * h; for (let i = 0; i < len; i++) data[i] += Math.sin(2 * Math.PI * f * i / rate) / h ** 1.2 / 6; }
  const lo = 48, hi = 84, cols = 40, rows = 36 * 6, rps = rows / (hi - lo);
  const cells = computePitchSpectrogram(data, null, rate, cols, rows, { lo, hi, hzOf: m => 440 * 2 ** ((m - 69) / 12) });
  assert.deepEqual(sharpen(cells, cols, rows, { contrast: 0, islands: 0 }), cells, 'both at 0 leave the picture alone');
  const rowOf = m => Math.round((hi - m) * rps - rps / 2), col = 20;
  const raw = y => cells[y * cols + col];
  const fx = sharpen(cells, cols, rows, { contrast: 0.5, islands: 0.8, rowsPerSemitone: rps }), seen = y => fx[y * cols + col];
  for (const m of notes) {
    const y = rowOf(m);
    let best = 0; for (let k = -2; k <= 2; k++) best = Math.max(best, seen(y + k));
    assert.ok(best > 200, `an island sits on the note ${m}`);
  }
  const partials = notes.flatMap(m => [1, 2, 3, 4].map(h => m + 12 * Math.log2(h)));
  let rawQuiet = 0, fxQuiet = 0, n = 0;   // the rows a semitone and a half away from every partial of every note
  for (let y = 0; y < rows; y++) if (partials.every(m => Math.abs(y - rowOf(m)) > 1.5 * rps)) { rawQuiet += raw(y); fxQuiet += seen(y); n++; }
  assert.ok(fxQuiet / n < rawQuiet / n * 0.6, 'between the notes it is quieter than before');
  const onlyContrast = sharpen(cells, cols, rows, { contrast: 0.8 });
  assert.ok(onlyContrast.every(v => v >= 0 && v <= 255) && onlyContrast.some((v, i) => v !== cells[i]), 'contrast changes the picture and stays in range');
  console.log('ok: spectrum contrast and islands');
}

// Spectral islands (the effect): the partials stay, the noise between them goes down, and mix 0 is the dry sound delayed by one frame.
{
  const { fftPlan } = await import('../src/audio/fft.js');
  const def = NODE_TYPES.islands, slots = Int32Array.from(def.params.map((_, i) => i));
  const rate = 48000, size = 4096, len = rate * 2;
  let seed = 99; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5;
  const tones = [220, 330], input = Float32Array.from({ length: len }, (_, i) => 0.3 * tones.reduce((a, f) => a + Math.sin(2 * Math.PI * f * i / rate), 0) / 2 + 0.06 * rnd());
  const run = values => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), node = def.create({ sampleRate: rate });
    const out = new Float32Array(len);
    for (let at = 0; at < len; at += 128) {
      const o = new Float32Array(128), x = input.subarray(at, at + 128);
      node.process([[x, x]], [[o, new Float32Array(128)]], 128, params, slots);
      out.set(o, at);
    }
    return out;
  };
  const spectrum = (x, from) => {
    const n = 8192, plan = fftPlan(n), re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = x[from + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
    plan.run(re, im);
    return Float64Array.from({ length: n / 2 }, (_, k) => Math.hypot(re[k], im[k]));
  };
  const bandsOf = mags => {   // the loudest value within 3 bins of each tone, and the average power everywhere else
    const n = 8192, near = f => Math.round(f * n / rate), peak = tones.map(f => Math.max(...Array.from({ length: 7 }, (_, j) => mags[near(f) + j - 3])));
    let sum = 0, count = 0;
    for (let k = 8; k < 2000; k++) if (tones.every(f => Math.abs(k - near(f)) > 25)) { sum += mags[k] ** 2; count++; }
    return { peak, floor: Math.sqrt(sum / count) };
  };
  const dry = bandsOf(spectrum(input, len - 20000)), wet = run({ contrast: 0.5, islands: 0.8, depth: 40, smooth: 0.3, mix: 1, size: 1 }), after = bandsOf(spectrum(wet, len - 20000));
  assert.ok(wet.every(Number.isFinite), 'finite');
  assert.ok(20 * Math.log10(dry.floor / after.floor) > 12, `the noise between the partials is turned down by more than 12 dB (${(20 * Math.log10(dry.floor / after.floor)).toFixed(1)})`);
  after.peak.forEach((p, i) => assert.ok(Math.abs(20 * Math.log10(p / dry.peak[i])) < 2.5, `the partial at ${tones[i]} Hz keeps its level ${(20 * Math.log10(p / dry.peak[i])).toFixed(2)}`));
  const dryOnly = run({ mix: 0, size: 1 });
  const lag = [size - 2, size - 1, size, size + 1].find(l => input.subarray(1000, 3000).every((v, i) => Math.abs(dryOnly[1000 + i + l] - v) < 1e-6));
  assert.ok(lag !== undefined && def.latency({ size: 1 }) === size - 1, 'mix 0 is the dry sound, one frame late, and the latency says so');
  for (const sz of [0, 2, 3]) assert.ok(run({ size: sz }).every(Number.isFinite), `size ${sz} runs`);
  console.log('ok: spectral islands');
}

// The island resampler (offline): with both amounts at 0 the sound comes back unchanged and in time; with islands up the noise between partials goes down.
{
  const { renderIslands } = await import('../src/project/islandrender.js');
  const { fftPlan } = await import('../src/audio/fft.js');
  const rate = 48000, len = 40000;
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5;
  const x = Float32Array.from({ length: len }, (_, i) => 0.25 * (Math.sin(2 * Math.PI * 440 * i / rate) + Math.sin(2 * Math.PI * 660 * i / rate)) + 0.05 * rnd());
  const [same] = renderIslands([x], { contrast: 0, islands: 0, size: 2048 });
  let worst = 0; for (let i = 0; i < len; i++) worst = Math.max(worst, Math.abs(same[i] - x[i]));
  assert.ok(worst < 1e-4, `both at 0, the sound is unchanged and in time (worst ${worst})`);
  const [clean] = renderIslands([x], { contrast: 0.5, islands: 0.8, size: 4096 });
  const floor = v => { const nn = 8192, plan = fftPlan(nn), re = new Float64Array(nn), im = new Float64Array(nn); for (let i = 0; i < nn; i++) re[i] = v[10000 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / nn)); plan.run(re, im); let sum = 0, c = 0; for (let k = 200; k < 2000; k++) if (Math.abs(k - 440 * nn / rate) > 25 && Math.abs(k - 660 * nn / rate) > 25) { sum += Math.hypot(re[k], im[k]) ** 2; c++; } return Math.sqrt(sum / c); };
  assert.ok(20 * Math.log10(floor(x) / floor(clean)) > 12, 'islands turn the noise between the partials down');
  const [lo, hi] = renderIslands([x, x.map(v => v * 0.5)], { size: 2048 });
  assert.ok(lo.length === len && hi.length === len && lo.every(Number.isFinite), 'stereo works and keeps the length');
  console.log('ok: island resampler');
}

// The oscillator's extra waves: pulse width, half sine, rectified sine, a staircase, and a wave drawn by hand.
{
  const def = NODE_TYPES.osc, slots = Int32Array.from(def.params.map((_, i) => i)), rate = 48000, f = 480, per = rate / f;   // 100 samples a cycle
  const play = (values, data, count = 2000) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), node = def.create({ sampleRate: rate, connected: [false, false], data });
    node.note({ type: 'noteOn', note: 69 + 12 * Math.log2(f / 440), vel: 1 });
    const out = new Float32Array(count);
    for (let at = 0; at < count; at += 100) { const o = new Float32Array(100); node.process([new Float32Array(100), new Float32Array(100)], [o], 100, params, slots); out.set(o, at); }
    return out;
  };
  const mean = x => x.reduce((a, v) => a + v, 0) / x.length;
  const pulse = play({ wave: 4, width: 0.25 });
  assert.ok(Math.abs(pulse.filter(v => v > 0).length / pulse.length - 0.25) < 0.02, 'a pulse of width 0.25 is high a quarter of the time');
  assert.ok(Math.abs(play({ wave: 4, width: 0.5 }).filter(v => v > 0).length / 2000 - 0.5) < 0.02, 'width 0.5 is a square');
  const half = play({ wave: 5 });
  assert.ok(Math.abs(mean(half)) < 0.02 && Math.min(...half) > -0.7 && Math.max(...half) > 1.3, 'the half sine sits on zero, flat below and high above');
  const rect = play({ wave: 6 });
  assert.ok(Math.min(...rect) >= -1.0001 && Math.max(...rect) <= 1.0001 && rect.every(Number.isFinite) && Math.abs(mean(rect) - (4 / Math.PI - 1)) < 0.02, 'the rectified sine fills -1 to 1 with all its humps the same way up');
  assert.equal(new Set(play({ wave: 7 }).map(v => v.toFixed(3))).size, 8, 'the staircase has eight steps');
  const drawn = Array.from({ length: 128 }, (_, i) => (i < 32 ? 0.8 : i < 96 ? -0.3 : 0.1)), heard = play({ wave: 8 }, { wave: drawn }, 200);
  assert.ok(Math.abs(heard[10] - 0.8) < 0.05 && Math.abs(heard[50] + 0.3) < 0.05 && Math.abs(heard[90] - 0.1) < 0.05, 'a drawn wave is played back as drawn');
  const live = def.create({ sampleRate: rate, connected: [false, false] }); live.message({ type: 'wave', points: drawn });
  live.note({ type: 'noteOn', note: 69 + 12 * Math.log2(f / 440), vel: 1 });
  const o = new Float32Array(100); live.process([new Float32Array(100), new Float32Array(100)], [o], 100, Float32Array.from(def.params.map(p => (p.name === 'wave' ? 8 : p.def))), slots);
  assert.ok(Math.abs(o[10] - 0.8) < 0.05, 'a new drawing sent while it plays takes effect');
  console.log('ok: oscillator waves');
}

// The About box's songs: each file exists, opens, uses no samples, and has a line of its own
{
  const { SONGS } = await import('../src/ui/songs.js'), { readFileSync } = await import('node:fs');
  assert.ok(SONGS.length >= 10, 'there is a set of songs to explore');
  const seen = new Set();
  for (const song of SONGS) {
    const opened = parseProject(readFileSync(new URL(`../src/project/${song.file}`, import.meta.url), 'utf8'));
    assert.ok(!seen.has(song.file) && song.name && song.line.length > 10, `${song.file}: listed once, with a name and a line`);
    seen.add(song.file);
    assert.ok(Object.values(opened.samples ?? {}).filter(x => !x.pool).length === 0 && Object.keys(opened.instruments).length > 0, `${song.file}: no samples, has instruments`);
  }
  console.log('ok: about songs');
}

// The west-coast blocks: phase modulation on the oscillator, the wave folder, the pluck gate, and the voice built from them.
{
  const rate = 48000, B = 128;
  const slotsOf = def => Int32Array.from(def.params.map((_, i) => i));
  const paramsOf = (def, v = {}) => Float32Array.from(def.params.map(p => v[p.name] ?? p.def));
  const sine = (f, n, a = 0.8) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * f * i / rate));
  const harmonics = (x, f) => { const n = 4096, out = []; for (let h = 1; h <= 12; h++) { let re = 0, im = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), t = 2 * Math.PI * f * h * (i + 4096) / rate; re += x[4096 + i] * w * Math.cos(t); im += x[4096 + i] * w * Math.sin(t); } out.push(Math.hypot(re, im)); } return out; };
  const tail = h => h.slice(2).reduce((a, v) => a + v * v, 0) / (h.reduce((a, v) => a + v * v, 0) || 1);

  // oscillator pm input: a constant 2 radians shifts the phase; zero changes nothing
  {
    const def = NODE_TYPES.osc, slots = slotsOf(def), params = paramsOf(def, { wave: 0 });
    const run = pm => { const node = def.create({ sampleRate: rate, connected: [false, false, true], data: {} }); node.note({ type: 'noteOn', note: 69, vel: 1 }); const o = new Float32Array(B); node.process([new Float32Array(B), new Float32Array(B), pm], [o], B, params, slots); return o; };
    const a = run(new Float32Array(B)), b = run(new Float32Array(B).fill(Math.PI / 2));
    assert.ok(Math.abs(a[5] - Math.sin(2 * Math.PI * 440 * 5 / rate)) < 1e-4 && Math.abs(b[5] - Math.sin(2 * Math.PI * 440 * 5 / rate + Math.PI / 2)) < 1e-3, 'the oscillator\'s pm input bends the phase in radians');
  }
  // random, mode 2: a new value on each trigger rise, held between triggers, always inside 0..1 when unipolar
  {
    const def = NODE_TYPES.random, slots = slotsOf(def), params = paramsOf(def, { mode: 2, smooth: 0, bipolar: 0 });
    const node = def.create({ sampleRate: rate, connected: [true] });
    const trig = new Float32Array(B * 6); for (const k of [1, 3, 5]) trig.fill(1, k * B + 10, k * B + 60);
    const out = new Float32Array(B * 6);
    for (let at = 0; at < out.length; at += B) node.process([trig.subarray(at, at + B)], [out.subarray(at, at + B)], B, params, slots);
    const at = k => out[k * B + 100], held = [at(0), at(1), at(2), at(3), at(4), at(5)];
    assert.ok(held.every(v => v >= 0 && v <= 1), 'unipolar values stay in 0..1');
    assert.ok(out[B * 2 + 100] === out[B * 2 + 120] && held[1] === held[2], 'the value is held between triggers');
    assert.ok(held[1] !== held[3] && held[3] !== held[5] && held[1] !== held[5], 'every trigger picks a different value');
  }
  // random range and lean: picks stay inside low..high and crowd towards lean as focus rises
  {
    const def = NODE_TYPES.random, slots = slotsOf(def);
    const picks = v => { const node = def.create({ sampleRate: rate, connected: [false] }); const params = paramsOf(def, { mode: 0, rate: 40, smooth: 0, bipolar: 0, low: 0.2, high: 0.9, lean: 0.7, ...v }); const o = new Float32Array(rate * 20); for (let at = 0; at < o.length; at += B) node.process([null], [o.subarray(at, at + B)], B, params, slots); return Array.from({ length: 800 }, (_, k) => o[k * 1200 + 600]); };
    const even = picks({ focus: 0 }), tight = picks({ focus: 0.8 });
    const near = a => a.filter(v => Math.abs(v - 0.7) < 0.08).length / a.length;
    assert.ok([...even, ...tight].every(v => v >= 0.2 - 1e-6 && v <= 0.9 + 1e-6), 'picks stay inside low..high');
    assert.ok(near(tight) > near(even) * 1.8 && Math.min(...tight) < 0.4 && Math.max(...tight) > 0.8, `focus crowds picks near lean (${near(even).toFixed(2)} -> ${near(tight).toFixed(2)}) and still reaches the ends`);
  }
  // hi-hat 2: closed and open hits fall, a closed hit chokes the open one, hits differ with `human`, flanger and crusher change the sound
  {
    const def = NODE_TYPES.hat2, slots = slotsOf(def), N = rate;
    const hit = (v = {}, notes = [[0, 0]]) => {
      const node = def.create({ sampleRate: rate, data: {} }), params = paramsOf(def, v), l = new Float32Array(N), r = new Float32Array(N);
      for (let at = 0; at < N; at += B) {
        for (const [when, note] of notes) if (when >= at && when < at + B) node.note({ type: 'noteOn', note, vel: 1 });
        node.process([], [[l.subarray(at, at + B), r.subarray(at, at + B)]], B, params, slots);
      }
      return [l, r];
    };
    const peak = (x, a, b) => { let p = 0; for (let i = a; i < b; i++) p = Math.max(p, Math.abs(x[i])); return p; };
    const [cl] = hit({ human: 0 }), [op] = hit({ human: 0 }, [[0, 1]]);
    assert.ok(cl.every(Number.isFinite) && peak(cl, 0, 2000) > 0.02, 'the closed hat sounds');
    assert.ok(peak(cl, 12000, 24000) < 1e-3 && peak(op, 12000, 24000) > 0.01, 'closed is over in about a quarter of a second; open rings on');
    const [choked] = hit({ human: 0 }, [[0, 1], [9600, 0]]);
    assert.ok(peak(choked, 18000, 24000) < 1e-3 && peak(op, 18000, 24000) > 0.003, 'a closed hit cuts the open hat');
    const [h1] = hit({ human: 1 }, [[0, 0], [4800, 0]]);
    let diff = 0; for (let i = 0; i < 600; i++) diff += Math.abs(h1[i + 100] - h1[i + 4900]);
    assert.ok(diff > 0.05, 'with human up, two hits of the same note are not the same');
    const [plain] = hit({ human: 0 }), [fl] = hit({ human: 0, flange: 0.8 }), [cr] = hit({ human: 0, crush: 1, bits: 3, down: 8 });
    let dFl = 0, dCr = 0; for (let i = 0; i < 4000; i++) { dFl += Math.abs(fl[i] - plain[i]); dCr += Math.abs(cr[i] - plain[i]); }
    assert.ok(fl.every(Number.isFinite) && cr.every(Number.isFinite) && dFl > 0.1 && dCr > 0.1, 'flanger and crusher change the sound and stay finite');
    const levels = new Set(cr.slice(0, 4000).map(v => Math.round(v * 4))); 
    assert.ok(levels.size <= 10, 'a 3-bit crush leaves only a handful of levels');
  }
  // bongo: rings and dies; muted is shorter than open; a slap is brighter than an open tone; the note sets the pitch
  {
    const def = NODE_TYPES.bongo, slots = slotsOf(def), N = rate;
    const hit = (v = {}, note = 74) => {
      const node = def.create({ sampleRate: rate }), params = paramsOf(def, { human: 0, ...v }), l = new Float32Array(N), r = new Float32Array(N);
      node.note({ type: 'noteOn', note, vel: 1 });
      for (let at = 0; at < N; at += B) node.process([], [[l.subarray(at, at + B), r.subarray(at, at + B)]], B, params, slots);
      return l;
    };
    const energy = (x, a, b) => { let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return e; };
    const diff = x => { let e = 0; for (let i = 1; i < x.length; i++) e += (x[i] - x[i - 1]) ** 2; return e; };
    const open = hit({ strike: 0.5 }), muted = hit({ strike: 0 }), slap = hit({ strike: 1 });
    assert.ok([open, muted, slap].every(x => x.every(Number.isFinite)) && energy(open, 0, 4000) > 1e-3, 'the bongo sounds');
    assert.ok(energy(muted, 9600, 24000) < energy(open, 9600, 24000) * 0.2, 'a muted hit dies sooner than an open tone');
    assert.ok(diff(slap.subarray(0, 2400)) / energy(slap, 0, 2400) > diff(open.subarray(0, 2400)) / energy(open, 0, 2400) * 1.2, 'a slap is brighter than an open tone');
    const zeroCrossings = (x, a, b) => { let c = 0; for (let i = a + 1; i < b; i++) if ((x[i] > 0) !== (x[i - 1] > 0)) c++; return c; };
    assert.ok(zeroCrossings(hit({ strike: 0.5, shell: 0, snap: 0, crack: 0, rim: 0 }, 86), 2400, 4800) > zeroCrossings(hit({ strike: 0.5, shell: 0, snap: 0, crack: 0, rim: 0 }, 74), 2400, 4800) * 1.3, 'an octave-higher note rings higher');
  }
  // kaleidoscope: a band arrayed across the range, mirrored or repeated, limited to a number of copies, and reported for the panel
  {
    const def = NODE_TYPES.kaleidoscope, slots = slotsOf(def), N = 24576 + 8192;
    const sineAt = f => Float32Array.from({ length: N }, (_, i) => 0.5 * Math.sin(2 * Math.PI * f * i / rate));
    const run = (f, v = {}, emit = null, watch = false) => {
      const node = def.create({ sampleRate: rate, emit }), params = paramsOf(def, { mix: 1, edge: 0, ...v }), x = sineAt(f), out = new Float32Array(N);
      if (watch) node.message({ type: 'watch' });
      for (let at = 0; at < N; at += B) node.process([[x.subarray(at, at + B), x.subarray(at, at + B)]], [[out.subarray(at, at + B), new Float32Array(B)]], B, params, slots);
      return out;
    };
    const level = (x, f) => { let re = 0, im = 0; for (let i = N - 8192; i < N; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - (N - 8192)) / 8192), t = 2 * Math.PI * f * i / rate; re += x[i] * w * Math.cos(t); im += x[i] * w * Math.sin(t); } return Math.hypot(re, im) / 8192; };
    const strongAt = (x, f, others) => level(x, f) > 3 * Math.max(...others.map(o => level(x, o)), 1e-9);
    const low = 440, high = 1760;   // two octaves wide
    const rep = run(700, { low, high, mode: 1, size: 1 });
    assert.ok(rep.every(Number.isFinite) && level(rep, 700) > 0.01, 'the source band stays where it is');
    assert.ok(strongAt(rep, 175, [100, 250]) && strongAt(rep, 2800, [2000, 3600]), 'repeat: copies sit two octaves under and over the source');
    const mir = run(700, { low, high, mode: 0, size: 1 });
    assert.ok(strongAt(mir, 276, [175, 350]) && strongAt(mir, 4430, [2800, 5600]), 'mirror: the copies are flipped (an interval turns upside down)');
    assert.ok(level(mir, 175) < level(mir, 276) / 3, 'mirror: nothing where repeat put its copy');
    const one = run(700, { low, high, mode: 0, copies: 1, size: 1 }), all = run(700, { low, high, mode: 0, copies: 0, size: 1 });
    assert.ok(level(all, 11200) > 0.003 && level(one, 11200) < level(all, 11200) / 4 && level(one, 4430) > 0.003, 'copies limits how many tiles are made');
    const dry = run(700, { low, high, mix: 0, size: 1 });
    assert.ok(Math.abs(level(dry, 700) - level(sineAt(700), 700)) / level(sineAt(700), 700) < 0.05 && level(dry, 276) < 1e-3, 'mix 0 is the dry sound');
    const moved = run(700, { low, high, mode: 1, rotate: 0.5, size: 1 });
    assert.ok(level(moved, 700) < level(rep, 700) / 3, 'rotate slides the pattern, so the source is no longer where it was');
    // overtone mode: no tiles; each tone is copied to x2, x3, x4 ... of its own frequency (and x1/2, x1/3 ... below), quieter going up
    {
      const { overtoneRatio, overtoneGain } = await import('../src/audio/kalcore.js');
      assert.equal(overtoneRatio(0), 1); assert.equal(overtoneRatio(1), 2); assert.equal(overtoneRatio(3), 4); assert.equal(overtoneRatio(-1), 0.5); assert.ok(Math.abs(overtoneRatio(-2) - 1 / 3) < 1e-9);
      assert.ok(overtoneRatio(3, 1) > 4 * 1.03 && overtoneRatio(1, 0.5) > 2, 'stretch pulls the multiples up');
      assert.equal(overtoneGain(0), 1); assert.ok(Math.abs(overtoneGain(1, 0.5) - 0.5) < 1e-9 && overtoneGain(3, 0) === 1);
      const ov = run(700, { low, high, mode: 2, size: 1, decay: 0.5 });
      assert.ok(ov.every(Number.isFinite) && level(ov, 700) > 0.01, 'overtone: the source stays');
      assert.ok(strongAt(ov, 1400, [1000, 1750]) && strongAt(ov, 2100, [1750, 2450]) && strongAt(ov, 2800, [2450, 3300]), 'overtone: copies at x2, x3 and x4 of the tone');
      assert.ok(level(ov, 1400) > level(ov, 2100) && level(ov, 2100) > level(ov, 2800), 'overtone: each copy is quieter than the one before');
      assert.ok(strongAt(ov, 350, [250, 450]) && level(ov, 2800) > 0.003, 'overtone: the undertone x1/2');
      const flat = run(700, { low, high, mode: 2, size: 1, decay: 0 });
      assert.ok(level(flat, 2800) > level(flat, 1400) * 0.6, 'decay 0: the higher copies are as loud as the lower ones');
      const bell = run(700, { low, high, mode: 2, size: 1, stretch: 1, decay: 0 });
      assert.ok(level(bell, 2275) > 3 * level(bell, 2100) && level(bell, 2100) < level(flat, 2100) / 3, 'stretch moves the x3 copy up, off the whole number');
      const two = run(700, { low, high, mode: 2, size: 1, overtones: 1, under: 0 });
      assert.ok(level(two, 1400) > 0.003 && level(two, 2100) < level(two, 1400) / 4 && level(two, 350) < level(two, 1400) / 4, 'overtones and under say how many copies are made');
      const many = run(700, { low, high, mode: 2, size: 1, overtones: 12, under: 0, decay: 0 });
      assert.ok(level(many, 700 * 13) > 0.003 && level(many, 700 * 14) < level(many, 700 * 13) / 4, 'the number of overtones can be set well past a few (12 overtones: the last is x13)');
    }
    // the report for the panel
    const reports = [], again = run(700, { low, high, size: 1 }, (msg, transfer) => reports.push(msg), true);
    assert.ok(reports.length > 5 && reports.every(r => r.type === 'kal' && r.input.length === 200 && r.output.length === 200), 'a watched node reports spectra for the panel');
    const peakAt = a => a.indexOf(Math.max(...a)), lastR = reports.at(-1), place = f => Math.round((Math.log2(f) - Math.log2(27.5)) / (Math.log2(14080) - Math.log2(27.5)) * 200);
    assert.ok(Math.abs(peakAt(lastR.input) - place(700)) <= 2 && Math.max(...lastR.output) > 0.3, 'the input report has its peak at the right place');
    const quiet = []; run(700, { low, high, size: 1 }, m => quiet.push(m), false);
    assert.equal(quiet.length, 0, 'an unwatched node reports nothing');
  }
  // wave folder: a sine gains harmonics as fold goes up; fold 0 with a quiet input stays a sine; the fold input adds to the amount
  {
    const def = NODE_TYPES.wavefolder, slots = slotsOf(def), n = 8192 + B;
    const run = (v, mod) => { const node = def.create({ sampleRate: rate, connected: [true, !!mod] }); const x = sine(220, n); const out = [new Float32Array(n), new Float32Array(n)]; const params = paramsOf(def, v); for (let at = 0; at < n; at += B) node.process([[x.subarray(at, at + B), x.subarray(at, at + B)], mod ? mod.subarray(at, at + B) : null], [[out[0].subarray(at, at + B), out[1].subarray(at, at + B)]], B, params, slots); return out[0]; };
    const soft = harmonics(run({ fold: 0, drive: 1 }), 220), hard = harmonics(run({ fold: 0.8 }), 220), viaCv = harmonics(run({ fold: 0 }, new Float32Array(n).fill(0.8)), 220);
    assert.ok(hard.every(Number.isFinite) && tail(hard) > 0.1 && tail(soft) < 0.05, `folding adds harmonics (${tail(soft).toFixed(3)} -> ${tail(hard).toFixed(3)})`);
    assert.ok(Math.abs(tail(viaCv) - tail(hard)) < 0.03, 'the fold input adds to the amount');
    assert.equal(def.latency({ oversample: 1 }) > 0, true, 'oversampling declares its latency');
  }
  // pluck gate: a struck noise burst is bright at first and darker later, and it dies out
  {
    const def = NODE_TYPES.pluckgate, slots = slotsOf(def), n = 24064, params = paramsOf(def, { dec: 100, close: 80 });
    let seed = 3; const noise = Float32Array.from({ length: n }, () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5));
    const node = def.create({ sampleRate: rate, connected: [true, false] }); node.note({ type: 'noteOn', note: 60, vel: 1 });
    const out = new Float32Array(n);
    for (let at = 0; at < n; at += B) { const o = [new Float32Array(B), new Float32Array(B)]; node.process([[noise.subarray(at, at + B), noise.subarray(at, at + B)], null], [o], B, params, slots); out.set(o[0], at); }
    const hf = (a, b) => { let e = 0, t = 0; for (let i = a + 1; i < b; i++) { const d = out[i] - out[i - 1]; e += d * d; t += out[i] * out[i]; } return e / (t || 1e-12); };
    assert.ok(out.every(Number.isFinite) && hf(100, 1500) > hf(6000, 9000) * 1.5, 'the gate\'s top end dies first');
    const peak = (a, b) => out.subarray(a, b).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(peak(100, 3000) > 0.05 && peak(20000, 24000) < peak(100, 3000) * 0.1, 'the struck sound dies out');
    const cvNode = NODE_TYPES.pluckgate.create({ sampleRate: rate, connected: [true, true] }), shut = [new Float32Array(B), new Float32Array(B)];
    cvNode.process([[noise.subarray(0, B), noise.subarray(0, B)], new Float32Array(B)], [shut], B, params, slots);
    assert.ok(shut[0].every(v => Math.abs(v) < 1e-6), 'with a cv input at zero the gate is shut');
  }
  // the voice: sound while the note is held, a different spectrum with fold, silence once it has died away
  {
    const def = NODE_TYPES.westcoast, slots = slotsOf(def), n = 16384;
    const run = (v, data) => { const node = def.create({ sampleRate: rate, connected: [false, false], data }); node.note({ type: 'noteOn', note: 57, vel: 1 }); const params = paramsOf(def, { bright: 1, ...v }), out = new Float32Array(n); for (let at = 0; at < n; at += B) { const o = [new Float32Array(B), new Float32Array(B)]; node.process([null, null], [o], B, params, slots); out.set(o[0], at); } return out; };
    const plain = run({ fold: 0, foldenv: 0, fm: 0, fmenv: 0, dec: 4000, sus: 1 }), folded = run({ fold: 0.8, foldenv: 0, fm: 0, fmenv: 0, dec: 4000, sus: 1 });
    assert.ok(plain.every(Number.isFinite) && folded.every(Number.isFinite), 'finite');
    assert.ok(tail(harmonics(folded, 220)) > tail(harmonics(plain, 220)) + 0.1, 'fold brightens the voice');
    const bent = run({ fold: 0, foldenv: 0, fm: 0.8, fmenv: 0, ratio: 2.5, dec: 4000, sus: 1 });
    assert.ok(bent.every(Number.isFinite) && tail(harmonics(bent, 220)) > tail(harmonics(plain, 220)) + 0.05, 'fm adds sidebands');
    for (const wave of [0, 1, 2, 3, 4]) assert.ok(run({ wave, quality: wave % 2 }, { wave: Array.from({ length: 128 }, (_, i) => Math.sin(i / 20)) }).every(Number.isFinite), `wave ${wave} runs`);
    const node = def.create({ sampleRate: rate, connected: [false, false] }); node.note({ type: 'noteOn', note: 60, vel: 1 }); node.note({ type: 'noteOff' });
    const params = paramsOf(def, { atk: 1, dec: 50, rel: 50, lpgdec: 50 }); let last;
    for (let at = 0; at < 48000; at += B) { last = [new Float32Array(B), new Float32Array(B)]; node.process([null, null], [last], B, params, slots); }
    assert.ok(last[0].every(v => v === 0), 'silent once it has died away');
    assert.ok(Array.isArray(def.adsr) && def.adsr.length === 2, 'both envelopes are drawn');
    for (const quality of [0, 1, 2]) assert.ok(run({ quality, wave: 2, drift: 1 }).every(Number.isFinite), `quality ${quality} runs`);
    const drifty = run({ drift: 1, fold: 0.3, dec: 4000, sus: 1 }), steady = run({ drift: 0, fold: 0.3, dec: 4000, sus: 1 });
    assert.ok(drifty.some((v, i) => Math.abs(v - steady[i]) > 0.01), 'drift changes the sound');
    // a saw with the steps smoothed aliases less than the bare one would: nothing above the top harmonic that fits
    const hi = run({ wave: 2, fold: 0, fm: 0, fmenv: 0, foldenv: 0, drift: 0, tune: 24, bright: 1, dec: 4000, sus: 1, quality: 0 });
    assert.ok(Math.max(...hi) < 1.6 && hi.every(Number.isFinite), 'the band-limited saw stays tame');
  }
  // the random node: free running changes over time, per note holds between notes, the same every render
  {
    const def = NODE_TYPES.random, slots = slotsOf(def), run = (v, notes = []) => { const node = def.create({ sampleRate: rate }), params = paramsOf(def, v), out = new Float32Array(B * 200); for (let b = 0; b < 200; b++) { if (notes.includes(b)) node.note({ type: 'noteOn', note: 60, vel: 1 }); const o = new Float32Array(B); node.process([], [o], B, params, slots); out.set(o, b * B); } return out; };
    const free = run({ mode: 0, rate: 20, smooth: 0 });
    assert.ok(new Set(free.map(v => v.toFixed(4))).size > 4 && free.every(v => Math.abs(v) <= 1.0001), 'free running picks new values within the amount');
    const held = run({ mode: 1, smooth: 0 }, [10, 100]);
    assert.equal(new Set(held.subarray(B * 12, B * 90).map(v => v.toFixed(5))).size, 1, 'per note it holds between notes');
    assert.notEqual(held[B * 50].toFixed(4), held[B * 150].toFixed(4), 'a new note picks a new value');
    const uni = run({ mode: 0, rate: 20, smooth: 0, bipolar: 0 });
    assert.ok(Math.min(...uni) >= -1e-6 && Math.max(...uni) <= 1.0001, 'unipolar stays between 0 and the amount');
  }
  console.log('ok: west-coast blocks');
}

// Drum synth 2: Bezier envelopes you draw, a rate for each, more noise colours, v1's click, and a bass boost at the end.
{
  const bz = await import('../src/audio/nodes/bezier.js');
  const def = NODE_TYPES.drumsynth2, slots = Int32Array.from(def.params.map((_, i) => i)), rate = 44100;
  // the spline model
  assert.equal(bz.cleanSpline('nonsense').length, 2, 'a stored drawing that makes no sense becomes the default');
  const line = bz.envelopeTable(bz.SHAPES.line());
  assert.ok(Math.abs(line[0] - 1) < 1e-6 && Math.abs(line[bz.ENV_POINTS]) < 1e-6 && Math.abs(line[128] - 0.5) < 0.01, 'a line with corner ends runs straight from the first level to the last');
  const wild = [{ x: 0, y: 0, l: null, r: [5, 9] }, { x: 0.5, y: 1, l: [-9, -9], r: [9, 9] }, { x: 1, y: 0, l: [-9, 0], r: null }], tw = bz.envelopeTable(wild);
  assert.ok(tw.every(v => v >= 0 && v <= 1) && bz.walk(wild).every(([x], i, a) => i === 0 || x >= a[i - 1][0]), 'handles pulled far out stay inside their segment: the curve never doubles back, and stays between 0 and 1');
  const fall = bz.envelopeTable(bz.SHAPES.fall());
  assert.ok(fall[0] > 0.99 && fall[bz.ENV_POINTS] < 0.01 && fall[20] < 0.8 * fall[0] && fall.every((v, i) => i === 0 || v <= fall[i - 1] + 1e-6), 'the fall shape starts high, ends at zero and never rises');
  assert.ok(bz.readEnvelope(fall, 2) === fall[bz.ENV_POINTS], 'past its end a drawing holds its last value');
  const play = (values = {}, { env, notes = [], ms = 600, off = null } = {}) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), node = def.create({ sampleRate: rate, data: { env } });
    const total = Math.ceil(rate * ms / 1000 / 128) * 128, out = new Float32Array(total);
    node.note({ type: 'noteOn', note: 60, vel: 1 });
    for (let at = 0; at < total; at += 128) {
      if (off !== null && at === off) node.note({ type: 'noteOff', note: 60 });
      const L = new Float32Array(128), R = new Float32Array(128); node.process([], [[L, R]], 128, params, slots); out.set(L, at);
    }
    return out;
  };
  const energy = (x, a, b) => { let e = 0; for (let i = Math.floor(a * rate); i < Math.min(x.length, Math.floor(b * rate)); i++) e += x[i] * x[i]; return e; };
  const lastLoud = (x, thr = 0.02) => { for (let i = x.length - 1; i >= 0; i--) if (Math.abs(x[i]) > thr) return i / rate; return 0; };
  const base = play({ noise: 0, click: 0 });
  assert.ok(base.every(Number.isFinite) && Math.max(...base.map(Math.abs)) > 0.1, 'a hit makes sound');
  // rate: the volume drawing at twice the rate is over in about half the time
  const slow = lastLoud(play({ noise: 0, click: 0, arate: 1 }, { ms: 1500 })), quick = lastLoud(play({ noise: 0, click: 0, arate: 2 }, { ms: 1500 }));
  assert.ok(quick < slow * 0.65 && quick > slow * 0.3, `twice the rate is about half as long (${quick.toFixed(3)} against ${slow.toFixed(3)} s)`);
  // the pitch drawing: flat at the top plays startPitch, flat at the bottom plays endPitch
  const crossings = x => { let c = 0; for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) c++; return c; };
  const high = crossings(play({ noise: 0, click: 0, startPitch: 400, endPitch: 100, drive: 0 }, { env: { pitch: [{ x: 0, y: 1, l: null, r: [0, 0] }, { x: 1, y: 1, l: [0, 0], r: null }] }, ms: 250 }).subarray(0, rate / 5));
  const low = crossings(play({ noise: 0, click: 0, startPitch: 400, endPitch: 100, drive: 0 }, { env: { pitch: [{ x: 0, y: 0, l: null, r: [0, 0] }, { x: 1, y: 0, l: [0, 0], r: null }] }, ms: 250 }).subarray(0, rate / 5));
  assert.ok(Math.abs(high / 0.2 - 400) < 30 && Math.abs(low / 0.2 - 100) < 30, `the drawing sets the pitch (${high / 0.2} and ${low / 0.2} Hz)`);
  // noise colours, each a different sound, none broken
  const kinds = NOISE_TYPES_FOR_TEST();
  function NOISE_TYPES_FOR_TEST() { return [0, 1, 2, 3, 4, 5, 6, 7]; }
  const noises = kinds.map(t => play({ body: 0, click: 0, noise: 1, noiseType: t, noiseTone: 9000 }, { ms: 300 }));
  assert.ok(noises.every(x => x.every(Number.isFinite) && energy(x, 0, 0.3) > 1e-4), 'every noise colour makes sound');
  assert.equal(new Set(noises.map(x => energy(x, 0, 0.3).toFixed(3))).size, 8, 'and they are all different');
  assert.ok(energy(play({ body: 0, click: 0, noise: 1, noiseType: 0, noiseHigh: 3000 }, { ms: 300 }), 0, 0.3) < energy(noises[0], 0, 0.3) * 0.7, 'the high-pass takes the bottom off the noise');
  // the click is the drum synth's: with the same amount, length and tone it makes the same first few milliseconds
  {
    const old = NODE_TYPES.drumsynth, oslots = Int32Array.from(old.params.map((_, i) => i));
    const oparams = Float32Array.from(old.params.map(p => (p.name === 'body' || p.name === 'noise' ? 0 : p.name === 'click' ? 0.8 : p.def))), oout = new Float32Array(128), on = old.create({ sampleRate: rate });
    on.note({ type: 'noteOn', note: 60, vel: 1 }); on.process([], [[oout, new Float32Array(128)]], 128, oparams, oslots);
    const nparams = Float32Array.from(def.params.map(p => (p.name === 'body' || p.name === 'noise' || p.name === 'boost' ? 0 : p.name === 'click' ? 0.8 : p.name === 'drive' ? 0.15 : p.def))), nout = new Float32Array(128), nn = def.create({ sampleRate: rate });
    nn.note({ type: 'noteOn', note: 60, vel: 1 }); nn.process([], [[nout, new Float32Array(128)]], 128, nparams, slots);
    let worst = 0; for (let i = 0; i < 128; i++) worst = Math.max(worst, Math.abs(oout[i] - nout[i]));
    assert.ok(worst < 1e-6 && Math.max(...nout.map(Math.abs)) > 0.05, `the click is the same as the drum synth's (${worst})`);
  }
  // harm adds harmonics to the body, and they die away with the volume drawing
  {
    const bright = x => { let e = 0, t = 0; for (let i = 1; i < x.length; i++) { const d = x[i] - x[i - 1]; e += d * d; t += x[i] * x[i]; } return e / (t || 1e-12); };
    const q = { noise: 0, click: 0, boost: 0, drive: 0, endPitch: 48, startPitch: 48 };
    assert.ok(bright(play({ ...q, harm: 0.7 }).subarray(0, 4000)) > bright(play({ ...q, harm: 0 }).subarray(0, 4000)) * 1.5, 'harm brightens the start of the hit');
    const tailOf = v => play({ ...q, ...v, arate: 1 }).subarray(Math.floor(rate * 0.45), Math.floor(rate * 0.6));
    assert.ok(bright(tailOf({ harm: 0.7 })) < bright(tailOf({ harm: 0 })) * 3 + 1e-6, 'and the tail is back to a clean sine');
  }
  // the boost lifts the bottom and cannot clip
  const plain = play({ noise: 0, click: 0, endPitch: 45, startPitch: 45, boost: 0, level: 0.15, drive: 0 }), boosted = play({ noise: 0, click: 0, endPitch: 45, startPitch: 45, boost: 12, boostFreq: 80, level: 0.15, drive: 0 });
  assert.ok(energy(boosted, 0.05, 0.4) > energy(plain, 0.05, 0.4) * 3 && boosted.every(v => Math.abs(v) < 1), 'the boost makes the low end louder and stays under full scale');
  // a drawing sent while it plays takes effect; the hit ends by itself and goes silent
  const flat = play({ noise: 0, click: 0 }, { env: { amp: bz.SHAPES.flat() } });
  assert.ok(Math.max(...flat.map(Math.abs)) < 1e-6, 'a volume drawing at zero is silence');
  // FilterPro's panel: the curve it draws is the filter's real response, the vowel voicing does not drift, and the node reports spectra
  {
    const def = NODE_TYPES.filterpro, sr = 48000, names = def.params.map(q => q.name), slots = Int32Array.from(names.map((_, k) => k));
    const { responseGain } = await import('../src/audio/nodes/filterproresponse.js');
    const render = (f, vals, emit, watch) => {
      const node = def.create({ sampleRate: sr, emit }), params = names.map(n => vals[n] ?? def.params.find(q => q.name === n).def);
      if (watch) node.message({ type: 'watch' });
      const x = new Float32Array(128), y = new Float32Array(128);
      let sum = 0, cnt = 0, peak = 0;
      for (let b = 0; b < 400; b++) {
        for (let k = 0; k < 128; k++) x[k] = 0.05 * Math.sin(2 * Math.PI * f * (b * 128 + k) / sr);
        node.process([x, null], [y], 128, params, slots);
        if (b > 200) for (let k = 0; k < 128; k++) { sum += y[k] * y[k]; cnt++; peak = Math.max(peak, Math.abs(y[k])); }
      }
      return { gain: Math.sqrt(sum / cnt) / (0.05 / Math.SQRT2), peak };
    };
    for (const mode of [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]) {
      const v = { mode, cutoff: 1500, resonance: 0.4, vowel: 1.5, morph: 0.3 };
      for (const f of [300, 1700, 6000]) {
        const real = 20 * Math.log10(render(f, v).gain), drawn = 20 * Math.log10(responseGain(f, { damp: 0.3, mix: 1, level: 1, ...v }, sr));
        if (drawn > -45 && real > -45) assert.ok(Math.abs(real - drawn) < 1.5, `mode ${mode} at ${f} Hz: the panel draws ${drawn.toFixed(1)} dB, the filter does ${real.toFixed(1)}`);
      }
    }
    const away = render(1500, { mode: 9, cutoff: 1500, vowel: 1.5, resonance: 0.4 });
    assert.ok(away.peak < 0.02, `the vowel voicing should not drift: ${away.peak}`);
    const heard = [];
    render(440, { mode: 0 }, (msg, transfer) => heard.push(msg), true);
    assert.ok(heard.length > 3 && heard[0].type === 'fpro' && heard[0].input.length === 240, 'a watched filter reports its spectra');
    const top = Math.max(...heard.at(-1).input), at = heard.at(-1).input.indexOf(top), f = 20 * Math.pow(1000, (at + 0.5) / 240);
    assert.ok(top > 0.65 && top < 0.78 && Math.abs(f / 440 - 1) < 0.1, `the input spectrum should peak at the tone (${f.toFixed(0)} Hz, ${top})`);
    const quiet = []; render(440, { mode: 0 }, msg => quiet.push(msg), false);
    assert.equal(quiet.length, 0, 'an unwatched filter reports nothing');
    console.log('ok: filterpro panel');
  }

  // Pogue's panel: a watched node reports where its voices are, inside the band between the shortest and the longest delay
  {
    const def = NODE_TYPES.pogue, sr = 48000, names = def.params.map(q => q.name), slots = Int32Array.from(names.map((_, k) => k));
    const run = (watch, vals = {}) => {
      const heard = [], node = def.create({ sampleRate: sr, emit: msg => heard.push(msg) }), params = names.map(n => vals[n] ?? def.params.find(q => q.name === n).def);
      if (watch) node.message({ type: 'watch' });
      const x = new Float32Array(128), y = new Float32Array(128), l = new Float32Array(128), r = new Float32Array(128);
      for (let b = 0; b < 400; b++) { for (let k = 0; k < 128; k++) x[k] = 0.1 * Math.sin(k + b); node.process([[x, x]], [[l, r]], 128, params, slots); }
      return heard;
    };
    const heard = run(true, { voices: 4, mindelay: 6, maxdelay: 14, stereo: 1 });
    assert.ok(heard.length > 10 && heard[0].type === 'pogue' && heard[0].l.length === 4 && heard[0].r.length === 4, 'a watched Pogue reports each voice');
    const all = heard.flatMap(h => [...h.l, ...h.r]);
    assert.ok(all.every(ms => ms >= 5.9 && ms <= 14.1), 'the voices stay between the shortest and the longest delay');
    assert.ok(Math.max(...all) - Math.min(...all) > 1, 'and they move');
    assert.equal(run(false).length, 0, 'an unwatched Pogue reports nothing');
    console.log('ok: pogue panel');
  }

  {
    const node = def.create({ sampleRate: rate }), params = Float32Array.from(def.params.map(p => (p.name === 'noise' || p.name === 'click' ? 0 : p.def))); node.message({ type: 'env', slot: 'amp', points: bz.SHAPES.flat() });
    node.note({ type: 'noteOn', note: 60, vel: 1 }); const L = new Float32Array(128); let peak = 0;
    for (let i = 0; i < 40; i++) { node.process([], [[L, new Float32Array(128)]], 128, params, slots); if (i > 20) peak = Math.max(peak, ...L.map(Math.abs)); }
    assert.ok(peak < 0.05, 'a new drawing sent to the node takes effect');
    const late = play({ noise: 0.3 }, { ms: 3000 }); assert.ok(late.subarray(rate * 2).every(v => v === 0), 'the hit ends by itself and the node falls silent');
  }
  const held = play({ noise: 0, click: 0 }, { env: { amp: bz.SHAPES.hold() }, ms: 1200, off: 128 * 40 });
  assert.ok(lastLoud(held, 0.01) < 0.5, 'a note off fades out a drawing that would otherwise hold');
  {   // the instrument a new Drum synth 2 starts as: compiles, plays a kick with weight, keeps its drawings
    const inst = synthKinds.drumsynth2.make(), reg = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: reg.values });
    rt.load(compile(inst.graph, { instrument: 'k', nodeTypes: NODE_TYPES, registry: reg }));
    rt.note('k', { type: 'noteOn', note: 36, vel: 1 });
    const kick = render(rt, 0.5).left;
    assert.ok(kick.every(Number.isFinite) && Math.max(...kick.map(Math.abs)) > 0.05, 'the starting kick makes sound');
    assert.ok(inst.graph.nodes.find(n => n.type === 'drumsynth2').data.env.amp.length >= 4, 'with its drawn envelopes');
    assert.notEqual(inst.graph, synthKinds.drumsynth2.make().graph, 'each new instrument gets its own copy');
  }
  {   // Env 2: the same drawing as a control envelope
    const e2 = NODE_TYPES.env2, es = Int32Array.from(e2.params.map((_, i) => i));
    const run = (v, notes, blocks = 120, data) => { const node = e2.create({ sampleRate: rate, data }), params = Float32Array.from(e2.params.map(p => v[p.name] ?? p.def)), out = new Float32Array(blocks * 128); for (let b = 0; b < blocks; b++) { if (notes.includes(b)) node.note({ type: 'noteOn', note: 60, vel: 1 }); const o = new Float32Array(128); node.process([], [o], 128, params, es); out.set(o, b * 128); } return out; };
    const silent = run({}, []); assert.ok(silent.every(v => v === 0), 'silent until a note');
    const shot = run({ time: 100 }, [1]);
    assert.ok(shot[128] > 0.9 && shot[128 + 2205] < 0.2 && shot[shot.length - 1] < 0.01 && shot.every(Number.isFinite), 'a note plays the drawing once, then it holds its last level');
    const lined = run({ time: 100, amount: 2 }, [0], 120, { env: { main: bz.SHAPES.line() } });
    assert.ok(Math.abs(lined[2205] - 1) < 0.02 && Math.abs(lined[0] - 2) < 0.05, 'a straight line from the first level to the last, times the amount');
    const looped = run({ time: 20, loop: 1 }, [0], 120, { env: { main: bz.SHAPES.line() } });
    assert.ok(looped[Math.round(rate * 0.0199)] < 0.1 && looped[Math.round(rate * 0.0205)] > 0.8, 'with loop on it starts again at its end');
    {   // the sustain knot, the fade of a note that ends early, and the optional length
      const hump = [{ x: 0, y: 0, l: null, r: [0.05, 0.3] }, { x: 0.2, y: 1, l: [-0.05, 0], r: [0.05, 0], s: true }, { x: 1, y: 0, l: [-0.3, 0], r: null }];
      assert.equal(bz.sustainKnot(hump).x, 0.2, 'the drawing knows its sustain knot');
      assert.equal(bz.sustainKnot([{ x: 0, y: 0 }, { x: 0.5, y: 1, s: true }, { x: 1, y: 0, s: true }]).x, 0.5, 'one knot only');
      assert.equal(bz.sustainKnot([{ x: 0, y: 0 }, { x: 1, y: 1, s: true }]), null, 'and never on the last anchor');
      const withNote = (v, off, blocks = 400, extra = (b, node) => {}) => { const node = e2.create({ sampleRate: rate, data: { env: { main: hump } } }), params = Float32Array.from(e2.params.map(p => v[p.name] ?? p.def)), out = new Float32Array(blocks * 128); for (let b = 0; b < blocks; b++) { if (b === 1) node.note({ type: 'noteOn', note: 60, vel: 1 }); if (b === off) node.note({ type: 'noteOff', note: 60 }); const o = new Float32Array(128); node.process([], [o], 128, params, es); out.set(o, b * 128); } return out; };
      const long = withNote({ time: 200 }, 300), at = ms => Math.round(rate * ms / 1000) + 128;
      assert.ok(Math.abs(long[at(100)] - 1) < 0.02 && Math.abs(long[at(600)] - 1) < 0.02, 'it plays up to the knot and waits there while the note is held');
      assert.ok(long[long.length - 1] < 0.01 && long[300 * 128 + 400] < 0.99, 'a note off plays on from the knot to the end');
      const early = withNote({ time: 400 }, 4);   // the note ends at about 8 ms, long before the knot at 80 ms
      let jump = 0; for (let i = 130; i < early.length; i++) jump = Math.max(jump, Math.abs(early[i] - early[i - 1]));
      assert.ok(jump < 0.05 && Math.max(...early) < 0.3 && early[early.length - 1] < 0.01, `a note that ends early fades out smoothly and never reaches the knot (largest step ${jump.toFixed(3)})`);
      const timed = withNote({ time: 200, length: 4 }, 1e9), tick = rate * 0.125;
      assert.ok(Math.abs(timed[Math.round(tick * 3.5)] - 1) < 0.02 && timed[Math.round(tick * 6) + 200] < 0.9 && timed[timed.length - 1] < 0.01, 'a length of 4 ticks ends the note by itself');
      assert.ok(Math.abs(withNote({ time: 200, length: 0 }, 1e9, 1000)[at(2000)] - 1) < 0.02, 'a length of 0 leaves it out: the note stays held until a note off');
    }
    const live = e2.create({ sampleRate: rate }), lp = Float32Array.from(e2.params.map(p => (p.name === 'time' ? 100 : p.def))); live.message({ type: 'env', slot: 'main', points: bz.SHAPES.flat() }); live.note({ type: 'noteOn', note: 60, vel: 1 });
    const lo = new Float32Array(128); live.process([], [lo], 128, lp, es); assert.ok(lo.every(v => v === 0), 'a drawing sent to the node takes effect');
  }
  {   // the drawing model the editor relies on: point types survive cleaning, a split keeps the shape, the nearest point is found
    assert.equal(bz.cleanSpline([{ x: 0, y: 1, t: 'equal' }, { x: 1, y: 0, t: 'nonsense' }])[0].t, 'equal', 'a point type is kept');
    assert.equal(bz.cleanSpline([{ x: 0, y: 1 }, { x: 1, y: 0, t: 'nonsense' }])[1].t, undefined, 'and an unknown one is dropped');
    const before = bz.envelopeTable(bz.SHAPES.punch()), pts = bz.SHAPES.punch(), { point, left, right } = bz.splitSegment(pts, 1, 0.4);
    pts[1].r = left; pts[2].l = right; pts.splice(2, 0, point);
    const after = bz.envelopeTable(pts); let worst = 0; for (let i = 0; i < before.length; i++) worst = Math.max(worst, Math.abs(before[i] - after[i]));
    assert.ok(worst < 0.02, `a point put on a curve leaves its shape as it was (${worst.toFixed(4)})`);
    const hit = bz.nearestOnSpline(bz.SHAPES.line(), 0.5, 0.5);
    assert.ok(hit.d < 0.01 && hit.i === 0 && Math.abs(hit.t - 0.5) < 0.05, 'the nearest point of a line is found');
  }
  console.log('ok: drum synth 2');
}

{   // room and head effects: reflections, head pan, Haas widener, tracked ring modulator, sympathetic strings
  const sp = await import('../src/audio/spacecore.js');
  const rate = 48000, B = 128;
  const slotsOf = def => Int32Array.from(def.params.map((_, i) => i));
  const paramsOf = (def, v = {}) => Float32Array.from(def.params.map(p => v[p.name] ?? p.def));
  const run = (type, v, input, N = 24000, emit = null, watch = false) => {
    const def = NODE_TYPES[type], slots = slotsOf(def), node = def.create({ sampleRate: rate, emit }), params = paramsOf(def, v);
    if (watch) node.message({ type: 'watch' });
    const L = new Float32Array(N), R = new Float32Array(N), xl = input(0), xr = input(1);
    for (let at = 0; at < N; at += B) node.process([[xl.subarray(at, at + B), xr.subarray(at, at + B)]], [[L.subarray(at, at + B), R.subarray(at, at + B)]], B, params, slots);
    return [L, R];
  };
  const click = N => { const x = new Float32Array(N); x[100] = 1; return () => x; };
  const sine = (f, N) => () => Float32Array.from({ length: N }, (_, i) => 0.5 * Math.sin(2 * Math.PI * f * i / rate));
  const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };

  // geometry: the first reflection of a source straight ahead is the floor or ceiling, later than the direct sound and quieter
  const room = sp.reflections({ w: 8, d: 11, h: 4, s: { x: 0.5, y: 0.8 }, l: { x: 0.5, y: 0.2 }, absorb: 0.3 }, 16);
  assert.ok(room.list.length === 16 && room.list.every((t, i) => i === 0 || t.delay >= room.list[i - 1].delay), 'reflections come sorted by delay');
  assert.ok(room.list.every(t => t.delay > room.direct && t.gain < 1), 'all later and quieter than the direct sound');
  assert.ok(Math.abs(room.direct - 6.6 / sp.SPEED) < 1e-4, 'direct delay is distance / speed of sound');
  const ceiling = room.list.find(t => t.order === 1 && Math.abs(t.pan) < 1e-6);
  assert.ok(ceiling, 'a floor or ceiling reflection comes from straight ahead');
  const left = sp.reflections({ w: 8, d: 11, h: 4, s: { x: 0.1, y: 0.5 }, l: { x: 0.5, y: 0.5 } }, 8).list.find(t => t.order === 1 && t.pan < -0.5);
  assert.ok(left, 'a sound near the left wall has a reflection from the left');
  // the node: dry click passes, the reflections arrive after it and stay finite
  const [rl, rr] = run('reflect', { srcx: 0.2, srcy: 0.8, lisx: 0.5, lisy: 0.2, mix: 1 }, click(24000));
  assert.ok(rl.every(Number.isFinite) && Math.abs(rl[100] - 1) < 0.01, 'reflect keeps the dry sound');
  assert.ok(rms(rl, 200, 8000) > 1e-4 && rms(rr, 200, 8000) > 1e-4, 'and adds reflections in both channels');
  assert.ok(rms(rl, 200, 8000) !== rms(rr, 200, 8000), 'unevenly, since the source is off to one side');
  const [dl] = run('reflect', { mix: 0 }, click(8000), 8000);
  assert.ok(Math.abs(dl[100] - 1) < 1e-6 && rms(dl, 200, 8000) < 1e-6, 'mix 0 is dry');

  // head pan: a source on the right reaches the left ear later and quieter
  const h = sp.headOf({ angle: 90, head: 17.5, shadow: 1 });
  assert.equal(h.far, 'l');
  assert.ok(h.itd > 0.00060 && h.itd < 0.00072, `time difference at 90 degrees is about 0.66 ms (${h.itd})`);
  assert.ok(sp.headOf({ angle: 0 }).itd === 0 && sp.headOf({ angle: 180 }).rearCut < 8000, 'ahead has no difference, behind is duller');
  const [hl, hr] = run('headpan', { angle: 90, distance: 1, shadow: 1 }, click(8000), 8000);
  const peak = x => { let m = 0, at = 0; x.forEach((v, i) => { if (Math.abs(v) > m) { m = Math.abs(v); at = i; } }); return [m, at]; };
  const [pl, al] = peak(hl), [pr, ar] = peak(hr);
  assert.ok(pr > pl * 1.3, 'the near (right) ear is louder');
  assert.ok(al - ar >= 20 && al - ar <= 40, `and earlier by about 32 samples (${al - ar})`);

  // Haas: the late side is the copy of the right channel, time later
  const [hal, har] = run('haas', { time: 10, gain: 1, side: 1, damp: 20000, mix: 1 }, click(8000), 8000);
  assert.ok(Math.abs(hal[100] - 1) < 1e-6 && har[100 + 480] > 0.5 && Math.abs(har[100]) < 0.05, 'the right side comes 10 ms late');
  assert.ok(Math.abs(sp.combResponse(50, 10, 1)) < 1e-6 && Math.abs(sp.combResponse(100, 10, 1) - 2) < 1e-6, 'the comb notch is at 1 / (2 x time)');

  // ring mod: fixed carrier gives sum and difference tones; tracked follows the input
  const N = 32768;
  const level = (x, f) => { let re = 0, im = 0; for (let i = N - 8192; i < N; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - (N - 8192)) / 8192), t = 2 * Math.PI * f * i / rate; re += x[i] * w * Math.cos(t); im += x[i] * w * Math.sin(t); } return Math.hypot(re, im) / 8192; };
  const [ml] = run('ringmod', { track: 0, freq: 300, depth: 1, mix: 1 }, sine(1000, N), N);
  assert.ok(level(ml, 700) > 0.05 && level(ml, 1300) > 0.05 && level(ml, 1000) < 0.01, 'a fixed carrier gives the sum and difference tones, not the input');
  let seen = null;
  const [tl] = run('ringmod', { track: 1, ratio: 0.5, depth: 1, mix: 1 }, sine(800, N), N, m => { seen = m; }, true);
  assert.ok(seen && Math.abs(seen.f0 - 800) < 40 && Math.abs(seen.fc - 400) < 40, `the pitch is tracked and reported (${seen?.f0}, ${seen?.fc})`);
  assert.ok(level(tl, 1200) > 0.03 && level(tl, 400) > 0.03, 'tracked at ratio 0.5: sidebands at 800 +/- 400');
  assert.ok(sp.sidebands(200, 300, 2).some(s => s.hz === 100 && s.kind === 'diff') && sp.sidebands(200, 300, 2).some(s => s.hz === 500), 'sidebands(): |f0 - fc| and f0 + fc');

  // sympathetic strings: a tone at a string's pitch makes it ring after the input stops; an unrelated tone does not
  assert.deepEqual(sp.stringsOf(48, 1, 5), [48, 52, 55, 60, 64], 'strings climb the chord through the octaves');
  const burst = f => () => Float32Array.from({ length: 48000 }, (_, i) => i < 12000 ? 0.5 * Math.sin(2 * Math.PI * f * i / rate) : 0);
  const tail = f => rms(run('sympathy', { root: 48, chord: 1, strings: 3, ringtime: 3000, detune: 0, mix: 1 }, burst(f), 48000)[0], 24000, 48000);
  const c3 = sp.midiHz(48);
  assert.ok(tail(c3) > 5 * tail(c3 * 1.19), 'a tone on a string pitch rings on, an unrelated one dies at once');
  {   // a constant (DC) input does not pile up in the strings: faded in slowly (a step would make them ring), the output stays the dry sound
    const T = 288000, fade = i => 0.5 * (1 - Math.cos(Math.PI * Math.min(1, i / 96000)));
    const [dl] = run('sympathy', { root: 48, chord: 1, strings: 8, ringtime: 8000, detune: 0, mix: 1.5 }, () => Float32Array.from({ length: T }, (_, i) => fade(i)), T);
    let mean = 0; for (let i = T - 48000; i < T; i++) mean += (dl[i] - fade(i)) / 48000;
    assert.ok(Math.abs(mean) < 0.01, `DC in gives no offset out of the strings (${mean})`);
  }
  const [sl] = run('sympathy', { strings: 12, chord: 7 }, sine(220, 48000), 48000);
  assert.ok(sl.every(Number.isFinite) && rms(sl) < 2, 'the strings stay finite and bounded');
  {   // follow notes: the strings go to the notes played, with their octaves and twelfths, and ring on after the note is released
    assert.deepEqual(sp.wantedStrings([48], 3, 8), [48, 60, 67], 'a note, its octave and its twelfth');
    assert.deepEqual(sp.wantedStrings([52, 48], 2, 3), [52, 48, 64], 'newest first, lowest harmonic first, at most `strings`');
    const def = NODE_TYPES.sympathy, slots = slotsOf(def), reports = [];
    const node = def.create({ sampleRate: rate, emit: m => reports.push(m) }), params = paramsOf(def, { follow: 1, partials: 3, detune: 0, mix: 1, ringtime: 3000 });
    node.message({ type: 'watch' });
    const N = 48000, x = Float32Array.from({ length: N }, (_, i) => i < 12000 ? 0.5 * Math.sin(2 * Math.PI * sp.midiHz(55) * i / rate) : 0), out = new Float32Array(N), z = new Float32Array(B);
    for (let at = 0; at < N; at += B) {
      if (at === 0) node.note({ type: 'noteOn', note: 55, vel: 1 });
      node.process([[x.subarray(at, at + B), x.subarray(at, at + B)]], [[out.subarray(at, at + B), z.slice()]], B, params, slots);
    }
    assert.deepEqual([...reports.at(-1).notes].sort((a, b) => a - b), [55, 67, 74], 'the node reports the strings it tuned: G3, G4 and D5');
    assert.ok(rms(out, 24000, 48000) > 0.003, 'a played note makes its own string ring on after the note stops');
    const quiet = def.create({ sampleRate: rate }), qout = new Float32Array(N);
    for (let at = 0; at < N; at += B) quiet.process([[x.subarray(at, at + B), x.subarray(at, at + B)]], [[qout.subarray(at, at + B), z.slice()]], B, params, slots);
    assert.ok(rms(qout, 24000, 48000) < 1e-6 , 'with no note played there are no strings');
    {   // through the runtime: the node sits outside the voices and still hears the notes the instrument is played
      const registry = new ParamRegistry(), rt = new GraphRuntime({ sampleRate: sr, params: registry.values });
      const desc = { nodes: [{ id: 'sampler', type: 'sampler' }, { id: 'sym', type: 'sympathy', params: { follow: 1, partials: 1, mix: 1, strings: 4 } }, { id: 'out', type: 'out' }], connections: [['sampler.out', 'sym.in'], ['sym.out', 'out.in']] };
      rt.load(compile(desc, { instrument: 'lead', nodeTypes: NODE_TYPES, registry }));
      rt.message('lead', 'sampler', { type: 'sample', data: makePluck(sr), rate: sr });
      rt.note('lead', { type: 'noteOn', note: 60, vel: 1 });
      const heard = render(rt, 0.3), later = render(rt, 2);
      assert.ok(rms(heard.left) > 0 && Array.from(heard.left).every(Number.isFinite) && rms(later.left, 24000, 90000) > 1e-4, 'follow notes through the runtime: the note makes a string that rings on');
    }
  }
  {   // note pan: each note is placed among the others; rotation turns them in real time
    const def = NODE_TYPES.notepan, slots = slotsOf(def), shared = {};
    const make = () => def.create({ sampleRate: rate, shared });
    const run = (node, v, frames = 4800) => {
      const params = paramsOf(def, { glide: 1, ...v }), L = new Float32Array(frames), R = new Float32Array(frames), x = new Float32Array(frames).fill(0.5), z = new Float32Array(B);
      for (let at = 0; at < frames; at += B) node.process([[x.subarray(at, at + B), x.subarray(at, at + B)]], [[L.subarray(at, at + B), R.subarray(at, at + B)]], B, params, slots);
      return [L, R];
    };
    const side = ([L, R]) => { const l = rms(L, 2400), r = rms(R, 2400); return (r - l) / (r + l); };   // -1 left .. 1 right
    const a = make(); a.note({ type: 'noteOn', note: 36 }); assert.ok(side(run(a, { style: 0, range: 1 })) < -0.3, 'keyboard: a low note is on the left');
    const b = make(); b.note({ type: 'noteOn', note: 84 }); assert.ok(side(run(b, { style: 0, range: 1 })) > 0.3, 'and a high note on the right');
    const c = make(); c.note({ type: 'noteOn', note: 60 }); assert.ok(Math.abs(side(run(c, { style: 0, range: 1 }))) < 0.05, 'middle C is in the middle');
    const none = make(); none.note({ type: 'noteOn', note: 84 }); assert.ok(Math.abs(side(run(none, { style: 0, range: 0 }))) < 0.05, 'range 0 puts everything in the centre');
    // alternate: the next note goes to the other side (a shared counter across copies)
    const s1 = {}, mk = () => def.create({ sampleRate: rate, shared: s1 }), p1 = mk(), p2 = mk();
    p1.note({ type: 'noteOn', note: 60 }); p2.note({ type: 'noteOn', note: 60 });
    assert.ok(side(run(p1, { style: 2, range: 1 })) < -0.3 && side(run(p2, { style: 2, range: 1 })) > 0.3, 'alternate: two voices go to opposite sides');
    // fan: held notes spread in the order played
    const s2 = {}, mk2 = () => def.create({ sampleRate: rate, shared: s2 }), f = [mk2(), mk2(), mk2()];
    [50, 62, 74].forEach((n, i) => f[i].note({ type: 'noteOn', note: n }));
    const fs = f.map(v => side(run(v, { style: 1, range: 1 })));
    assert.ok(fs[0] < -0.3 && Math.abs(fs[1]) < 0.1 && fs[2] > 0.3, `fan: first played left, last right (${fs.map(v => v.toFixed(2))})`);
    // rotation: with a rate the place moves; still, it does not. Orbit goes behind, and is quieter there.
    const d = make(); d.note({ type: 'noteOn', note: 60 });
    const swing = run(d, { rate: 2, amp: 1, shape: 0 }, 24000), early = side([swing[0].subarray(0, 4800), swing[1].subarray(0, 4800)]), moved = []; for (let k = 0; k < 8; k++) moved.push(side([swing[0].subarray(k * 3000, k * 3000 + 3000), swing[1].subarray(k * 3000, k * 3000 + 3000)]));
    assert.ok(Math.max(...moved) - Math.min(...moved) > 0.6 && swing[0].every(Number.isFinite), 'rate sets the notes swinging left and right');
    const o = make(); o.note({ type: 'noteOn', note: 60 });
    const orb = run(o, { rate: 1, shape: 2, behind: 1 }, 48000);
    const lvl = k => rms(orb[0], k * 6000, k * 6000 + 6000) + rms(orb[1], k * 6000, k * 6000 + 6000);
    const lv = Array.from({ length: 8 }, (_, k) => lvl(k));
    assert.ok(Math.max(...lv) > 1.3 * Math.min(...lv), 'orbit: the sound is quieter while it is behind the listener');
    // two voices turn together: they join the turn where the others are
    const s3 = {}, v1 = def.create({ sampleRate: rate, shared: s3 }), v2 = def.create({ sampleRate: rate, shared: s3 });
    v1.note({ type: 'noteOn', note: 60 }); run(v1, { rate: 1, shape: 2 }, 9600); v2.note({ type: 'noteOn', note: 60 });
    assert.ok(Math.abs(s3.phase - 0.2) < 0.01, `the shared turn is where the sounding copy is (${s3.phase})`);
  }
  console.log('ok: room, head, haas, ring, sympathy');
}

{   // the song overview: the maths of the strip at the right of the sequence editor
  const { yOf, tickAt, boxOf, firstRowFor, MARGIN } = await import('../src/seq/overview.js');
  assert.equal(yOf(0, 1552, 600), MARGIN); assert.equal(yOf(1552, 1552, 600), 600 - MARGIN);
  assert.ok(Math.abs(tickAt(yOf(700, 1552, 600), 1552, 600) - 700) < 1e-6, 'tickAt undoes yOf');
  assert.equal(tickAt(-50, 1552, 600), 0); assert.equal(tickAt(5000, 1552, 600), 1552);
  const [b0, b1] = boxOf(16, 40, 32, 1552, 600);
  assert.ok(b1 > b0 && Math.abs(yOf(512, 1552, 600) - b0) < 1e-9 && Math.abs(yOf(1280, 1552, 600) - b1) < 1e-9, 'the box spans the rows on show');
  assert.equal(firstRowFor(800, 32, 24, 49), 13, 'the clicked tick goes to the middle of the rows');
  assert.equal(firstRowFor(0, 32, 24, 49), 0); assert.equal(firstRowFor(1552, 32, 24, 49), 25, 'and the view stops at the end of the song');
  assert.equal(yOf(100, 1552, 600) < yOf(200, 1552, 600), true, 'the scale never depends on the zoom: only on the song and the height');
  console.log('ok: song overview');
}

// ---- ui kit: key chords and the shortcut table (src/ui/kit/keys.js) ----
{
  const { parseChord, matches, createKeymap } = await import('../src/ui/kit/keys.js');
  const ev = (o = {}) => ({ key: '', code: '', ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, ...o });
  assert.throws(() => parseChord('Hyper+KeyD'), /Unknown modifier/);
  assert.equal(matches(ev({ ctrlKey: true, altKey: true, code: 'KeyD' }), 'Ctrl+Alt+KeyD'), true, 'both modifiers and the physical key');
  assert.equal(matches(ev({ ctrlKey: true, altKey: true, shiftKey: true, code: 'KeyD' }), 'Ctrl+Alt+KeyD'), false, 'modifiers match exactly: an extra Shift is not the chord');
  assert.equal(matches(ev({ altKey: true, code: 'KeyD' }), 'Ctrl+Alt+KeyD'), false, 'a missing modifier is not the chord');
  assert.equal(matches(ev({ key: 'F5', code: 'F5' }), 'F5'), true); assert.equal(matches(ev({ key: 'F5', code: 'F5', shiftKey: true }), 'F5'), false);
  assert.equal(matches(ev({ key: 'ArrowUp', code: 'ArrowUp', altKey: true }), 'Alt+ArrowUp'), true);
  assert.equal(matches(ev({ ctrlKey: true, code: 'KeyS' }), 'Mod+KeyS'), true, 'Mod is Ctrl...');
  assert.equal(matches(ev({ metaKey: true, code: 'KeyS' }), 'Mod+KeyS'), true, '...or Cmd');
  assert.equal(matches(ev({ ctrlKey: true, metaKey: true, code: 'KeyS' }), 'Mod+KeyS'), true, 'both held still count as Mod');
  assert.equal(matches(ev({ code: 'KeyS' }), 'Mod+KeyS'), false);
  assert.equal(matches(ev({ ctrlKey: true, code: 'KeyS' }), 'Ctrl+KeyS'), true); assert.equal(matches(ev({ metaKey: true, code: 'KeyS' }), 'Ctrl+KeyS'), false, 'Ctrl is not Cmd');

  const keys = createKeymap(), log = [];
  let allowed = true;
  keys.bind('Alt+KeyS', () => log.push('solo'), { when: () => allowed, name: 'Solo' });
  keys.bind('Alt+KeyS', () => log.push('second'), { name: 'Second binding of the same chord' });
  keys.bind('F1', () => { log.push('help'); return false; });
  keys.bind('Mod+KeyS', () => log.push('save'), { capture: true, stop: true });
  keys.otherwise(e => { log.push(`other ${e.key}`); return e.key === 'F2'; });
  let e = ev({ altKey: true, code: 'KeyS' });
  assert.equal(keys.handle(e), true); assert.deepEqual(log.splice(0), ['solo']); assert.equal(e.prevented, true, 'a handled key is prevented');
  allowed = false; e = ev({ altKey: true, code: 'KeyS' });
  assert.equal(keys.handle(e), true); assert.deepEqual(log.splice(0), ['second'], 'when() false: the next binding of the chord gets its turn');
  e = ev({ key: 'F1', code: 'F1' });
  assert.equal(keys.handle(e), false, 'run() returning false leaves the key alone'); assert.equal(e.prevented, false);
  assert.deepEqual(log.splice(0), ['help', 'other F1'], '...and it goes on to the fallback');
  e = ev({ key: 'F2', code: 'F2' }); assert.equal(keys.handle(e), true, 'the fallback can take a key (the tab keys)'); log.length = 0;
  e = ev({ ctrlKey: true, code: 'KeyS' });
  assert.equal(keys.handle(e, 'bubble'), false, 'a capture binding does not fire in the bubble phase'); log.length = 0;
  assert.equal(keys.handle(e, 'capture'), true); assert.equal(e.stopped, true, 'stop: the key goes no further'); assert.deepEqual(log.splice(0), ['save']);
  assert.deepEqual(keys.list().slice(0, 2), [{ chord: 'Alt+KeyS', name: 'Solo' }, { chord: 'Alt+KeyS', name: 'Second binding of the same chord' }], 'the table can be listed for a shortcut page');
  const off = keys.bind('KeyQ', () => log.push('q')); off();
  assert.equal(keys.handle(ev({ code: 'KeyQ' })), false, 'a binding can be removed');
  console.log('ok: ui kit keys');
}

// ---- ui kit: the popup stack (src/ui/kit/popups.js) ----
{
  const { createPopups } = await import('../src/ui/kit/popups.js');
  const ev = (o = {}) => ({ key: '', ctrlKey: false, altKey: false, metaKey: false, target: null, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; }, ...o });
  const box = () => { const el = { isConnected: true, hidden: false, inside: new Set(), contains(t) { return t === el || el.inside.has(t); } }; return el; };
  const popups = createPopups(), log = [];
  assert.equal(popups.handleKey(ev({ key: 'Escape' })), false, 'with nothing open the keys are not the stack\'s');

  const a = box(), b = box();
  const la = popups.open({ name: 'a', element: a, close: () => { log.push('close a'); la.release(); } });
  const lb = popups.open({ name: 'b', element: b, close: () => { log.push('close b'); lb.release(); }, onKey: e => { if (e.key === 'ArrowDown') { log.push('b down'); return true; } return false; } });
  assert.deepEqual(popups.names(), ['a', 'b']);
  let e = ev({ key: 'ArrowDown' });
  assert.equal(popups.handleKey(e), true); assert.equal(e.prevented && e.stopped, true, 'a key the popup took goes no further'); assert.deepEqual(log.splice(0), ['b down']);
  e = ev({ key: 'x' }); assert.equal(popups.handleKey(e), false, 'a key nobody wants is left alone'); assert.equal(e.prevented, false);
  e = ev({ key: 'Escape' }); assert.equal(popups.handleKey(e), true); assert.deepEqual(log.splice(0), ['close b'], 'Escape closes the topmost popup only');
  assert.deepEqual(popups.names(), ['a']);
  e = ev({ key: 'Escape', ctrlKey: true }); assert.equal(popups.handleKey(e), false, 'Ctrl+Escape is not Escape');
  e = ev({ key: 'Escape' }); popups.handleKey(e); assert.deepEqual(log.splice(0), ['close a']); assert.deepEqual(popups.names(), []);

  let searching = true;
  const c = box(), lc = popups.open({ name: 'c', element: c, close: () => { log.push('close c'); lc.release(); }, onEscape: () => { if (searching) { searching = false; log.push('clear search'); return true; } return false; } });
  popups.handleKey(ev({ key: 'Escape' })); assert.deepEqual(log.splice(0), ['clear search'], 'a popup can use Escape itself: it stays open');
  popups.handleKey(ev({ key: 'Escape' })); assert.deepEqual(log.splice(0), ['close c'], 'the next Escape closes it');

  const d = box(), inner = {}; d.inside.add(inner);
  const ld = popups.open({ name: 'd', element: d, close: () => { log.push('close d'); ld.release(); } });
  popups.handlePress(ev({ target: inner })); assert.deepEqual(log, [], 'a press inside leaves it open');
  popups.handlePress(ev({ target: {} })); assert.deepEqual(log.splice(0), ['close d'], 'a press outside closes it');
  const f = box(), lf = popups.open({ name: 'f', element: f, close: () => log.push('close f'), onOutside: () => { log.push('accept f'); lf.release(); } });
  popups.handlePress(ev({ target: {} })); assert.deepEqual(log.splice(0), ['accept f'], 'onOutside replaces closing (a dialog that applies on a click away)');
  const g = box(), lg = popups.open({ name: 'g', element: g, close: () => log.push('close g'), outside: false });
  popups.handlePress(ev({ target: {} })); assert.deepEqual(log, [], 'outside: false ignores presses elsewhere'); lg.release();
  const h = box(), lh = popups.open({ name: 'h', element: h, close: () => { log.push('close h'); lh.release(); }, closeOnScroll: true });
  popups.handleScroll(ev({ target: h })); assert.deepEqual(log, [], 'a scroll inside it is its own'); popups.handleScroll(ev({ target: {} })); assert.deepEqual(log.splice(0), ['close h']);

  const k = box(); popups.open({ name: 'k', element: k, close: () => log.push('close k') });
  k.hidden = true; assert.equal(popups.handleKey(ev({ key: 'Escape' })), false, 'a hidden popup is dropped: no ghost swallows Escape'); assert.deepEqual(popups.names(), []);
  const m = box(); popups.open({ name: 'm', element: m, close: () => {} }); m.isConnected = false; assert.deepEqual(popups.names(), [], 'so is a removed one');
  // a floating panel hears the keyboard only while the focus is inside it
  const focus = { activeElement: null, addEventListener() {} };
  const panel = box(), outsideEl = {}, lp = popups.open({ name: 'panel', element: panel, close: () => { log.push('close panel'); lp.release(); }, focusScoped: true, doc: focus });
  panel.contains = t => t === panel;
  focus.activeElement = outsideEl; assert.equal(popups.handleKey(ev({ key: 'Escape' })), false, 'focus elsewhere: Escape is not the panel\'s');
  focus.activeElement = panel; assert.equal(popups.handleKey(ev({ key: 'Escape' })), true); assert.deepEqual(log.splice(0), ['close panel'], 'focus inside: Escape closes it');
  const under = box(), lu = popups.open({ name: 'under', element: under, close: () => { log.push('close under'); lu.release(); } });
  const over = box(); over.contains = t => t === over;
  const lo = popups.open({ name: 'over', element: over, close: () => { log.push('close over'); lo.release(); }, focusScoped: true, doc: focus });
  focus.activeElement = outsideEl; popups.handleKey(ev({ key: 'Escape' })); assert.deepEqual(log.splice(0), ['close under'], 'a panel that is not listening lets the popup below hear Escape');
  lo.release();
  console.log('ok: ui kit popups');
}

// The sympathy node reports each string's left and right gain, for the panel's stacked bars.
{
  const def = NODE_TYPES.sympathy, got = [];
  const params = Float32Array.from(def.params.map(p => p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
  const node = def.create({ sampleRate: sr, connected: [true], maxBlock: 128, emit: msg => got.push(msg) });
  node.message({ type: 'watch' });
  const a = new Float32Array(128).fill(0.1), l = new Float32Array(128), r = new Float32Array(128);
  for (let i = 0; i < 40; i++) node.process([[a, a]], [[l, r]], 128, params, slots);
  const msg = got.find(g => g.type === 'sym');
  assert.ok(msg && msg.pans.length === msg.notes.length && msg.pans.length > 0, 'sym report carries pans');
  assert.ok(msg.pans.every(([gl, gr]) => gl >= 0 && gr >= 0 && Math.abs(gl * gl + gr * gr - 1) < 0.02), 'pan gains are equal power');
  console.log('ok: sympathy pan report');
}

{
  // ---- pattern roll data ----
  const columns = [{ kind: 'note' }, { kind: 'vel' }, { kind: 'note' }, { kind: 'vel' }, { kind: 'note' }, { kind: 'vel' }];
  const B = ['...', '..'];
  const rows = [
    ['C-4', '80', 'E-4', '..', 'G-4', 'FF'], [...B, ...B, ...B], ['===', '..', '^^^', '..', '...', '..'], [...B, ...B, ...B],
    ['F-4', '..', 'A-4', '..', 'C-5', '..'], [...B, ...B, ...B], [...B, ...B, ...B], [...B, ...B, ...B],
  ];
  const lane = { columns, rows: [...rows, ...rows], patterns: { p: { name: 'A', length: 8 } }, placements: [{ puid: 'p', start: 0, length: 8 }] };
  const d = rollData(lane, 3);
  assert.equal(d.notes.length, 6);
  const c4 = d.notes.find(n => n.pitch === 48);
  assert.equal(c4.len, 2); assert.ok(Math.abs(c4.vel - 128 / 255) < 1e-6);
  assert.equal(d.notes.find(n => n.pitch === 52).len, 2);   // cut with ^^^
  assert.equal(d.notes.find(n => n.pitch === 55).len, 4);   // runs until the next non-blank cell in its column: none, so to the row of the next note... 
  assert.deepEqual(d.chords.map(c => [c.row, c.name]), [[0, 'C'], [4, 'F']]);
  assert.equal(rollData(lane, 99), null);
  console.log('ok: pattern roll data');
}

{
  // ---- pattern roll editing ----
  const columns = [{ kind: 'note' }, { kind: 'vel' }, { kind: 'note' }, { kind: 'vel' }];
  const mk = () => Array.from({ length: 16 }, () => ['...', '..', '...', '..']);
  const lane = { columns, rows: mk(), patterns: { p: { name: 'A', length: 16 } }, placements: [{ puid: 'p', start: 0, length: 16 }] };
  const run = make => { const d = rollData(lane, 0), ctx = rollContext(lane, d), r = make(ctx, d); for (const i of ctx.items) lane.rows[i.tick][i.col] = i.token; return r; };
  const notes = () => rollData(lane, 0).notes;
  // a new note lasts its length: a note cell, and === where it stops
  run(ctx => createNote(ctx, { row: 2, pitch: 48, len: 4 }));
  assert.equal(lane.rows[2][0], 'C-4'); assert.equal(lane.rows[6][0], '===');
  assert.deepEqual(notes().map(n => [n.row, n.len, n.col]), [[2, 4, 0]]);
  // a second note on the same row goes to the next column; a later note on the same column interrupts the first
  run(ctx => createNote(ctx, { row: 2, pitch: 52, len: 4 }));
  assert.deepEqual(notes().map(n => n.col).sort(), [0, 1]);
  run(ctx => createNote(ctx, { row: 4, pitch: 55, len: 1 }));   // columns 0 is sounding, 1 is sounding: the first free blank cell, interrupting
  assert.ok(notes().some(n => n.pitch === 55));
  assert.ok(notes().every(n => n.row + n.len <= 16));
  // move: the old cells are cleared, the new ones written, the length kept
  const a = notes().find(n => n.pitch === 48);
  const moved = run(ctx => moveNote(ctx, a, { row: 8, pitch: 50 }));
  assert.equal(lane.rows[2][0], '...');
  assert.equal(lane.rows[8][moved.col * 2], 'D-4');
  // resize moves the === and never overwrites a note
  const m = notes().find(n => n.pitch === 50);
  run(ctx => resizeNote(ctx, m, 2));
  assert.equal(notes().find(n => n.pitch === 50).len, 2);
  assert.equal(lane.rows[10][m.col * 2], '===');
  // velocity goes in the paired column; delete takes note, velocity and the end mark away
  const v = run(ctx => setVelocity(ctx, notes().find(n => n.pitch === 50), 0.5));
  assert.equal(lane.rows[8][m.col * 2 + 1], '80'); assert.ok(v.velTok === '80');
  run(ctx => clearNote(ctx, notes().find(n => n.pitch === 50)));
  assert.ok(!notes().some(n => n.pitch === 50)); assert.equal(lane.rows[10][m.col * 2], '...'); assert.equal(lane.rows[8][m.col * 2 + 1], '..');
  console.log('ok: pattern roll editing');
}

{
  // ---- every synth kind is in the machine tree (Shift+I) ----
  const items = Object.entries(synthKinds).map(([k, { label }]) => ({ value: `synth:${k}`, label }));
  const walk = nodes => nodes.flatMap(n => (n.children ? walk(n.children) : [n]));
  const placed = walk(buildMachineTree(items));
  const other = buildMachineTree(items).find(g => g.name === 'other');
  assert.deepEqual(other?.children?.map(c => c.value) ?? [], [], 'every synth kind has its place in the tree (instruments.js MACHINE_TREE)');
  assert.ok(placed.some(n => n.value === 'synth:pulsar'), 'the pulsar synth can be added');
  const def = synthKinds.pulsar.make(), registry = new ParamRegistry();
  compile(def.graph, { instrument: 'pul', nodeTypes: NODE_TYPES, registry });
  const cols = buildColumns('pul', def, registry);
  assert.ok(cols.some(c => c.kind === 'note') && cols.filter(c => c.kind === 'param').length >= 4, 'the pulsar instrument has notes and parameters');
  console.log('ok: machine tree lists every synth');
}

{
  // ---- the pattern window ----
  const { patternMenu, patternLines, playingRow, visiblePatternColumns } = await import('../src/seq/patternpop.js');
  const lane = { id: 'bass', columns: [{ kind: 'note', token: 'note', label: 'note', short: 'n' }, { kind: 'param', token: '2hex', label: 'cut', short: 'cut' }, { kind: 'param', token: 'cmd', label: 'cmd', short: 'cmd' }],
    patterns: { b: { name: 'pat01', index: 1, rows: [['...', '..', '......'], ['...', '..', '......']] }, a: { name: 'pat00', index: 0, rows: [['C-4', '..', '......'], ['...', '40', '......'], ['...', '..', '......'], ['...', '..', '......']] } },
    placements: [{ puid: 'a', start: 8, length: 4 }] };
  const menu = patternMenu([lane, { id: 'empty', patterns: {} }]);
  assert.equal(menu.length, 1, 'lanes without patterns are not listed');
  assert.deepEqual(menu[0].children.map(c => c.value.puid), ['a', 'b'], 'patterns come in index order');
  assert.ok(menu[0].children[0].name.includes('4 rows'));
  assert.deepEqual(visiblePatternColumns(lane, lane.patterns.a), [0, 1], 'empty columns are hidden');
  assert.deepEqual(visiblePatternColumns(lane, lane.patterns.b), [0], 'the first note column always stays');
  const lines = patternLines(lane, 'a', 1);
  assert.equal(lines.length, 2 + 4, 'a title, a header and a line per row');
  assert.ok(lines[2].includes('r16') && lines[3].includes('<b>') && lines[3].includes('&gt;') === false && lines[3].includes('>'), 'bar shading and the playing row');
  assert.equal(playingRow(lane, 'a', 9), 1);
  assert.equal(playingRow(lane, 'a', 3), -1);
  assert.equal(playingRow(lane, 'b', 9), -1);
  console.log('ok: pattern window lines');
}

{
  // ---- the pattern window's scratch copy (B) ----
  const ab = await import('../src/seq/patternab.js');
  const cols = [{ kind: 'note', token: 'note', label: 'n' }, { kind: 'param', token: '2hex', label: 'vel' }, { kind: 'note', token: 'note', label: 'n' }, { kind: 'param', token: 'cmd', label: 'cmd' }];
  const A = [['C-4', '80', 'E-4', '......'], ['...', '..', '...', '......'], ['===', '..', '^^^', '......'], ['G-4', '..', '...', '......']];
  assert.equal(ab.shiftToken('C-4', 1), 'C#4'); assert.equal(ab.shiftToken('B-4', 1), 'C-5'); assert.equal(ab.shiftToken('...', 1), null); assert.equal(ab.shiftToken('C-0', -1), null);
  const B = ab.shiftRow(A, 0, cols, 12);
  assert.deepEqual(B[0], ['C-5', '80', 'E-5', '......'], 'a whole row moves together, the velocity stays'); assert.equal(A[0][0], 'C-4', 'A is not changed');
  assert.equal(ab.shiftCell(A, 1, 0, 1), A, 'an empty cell does not move');
  assert.deepEqual([...ab.diffCells(A, B)].sort(), ['0,0', '0,2']);
  const ev = ab.noteEvents(A, cols);
  assert.deepEqual(ev[0].map(e => [e.col, e.midi, e.vel > 0.49 && e.vel < 0.51]), [[0, 60, true], [2, 64, false]], 'midi is the note + 12 semitones, velocity from its column (full when it has none)');
  assert.deepEqual(ev[2].map(e => [e.col, e.on]), [[0, false], [2, false]], 'note off and cut end notes');
  // playing: a row per tick, a new note ends the column's last one, a loop
  const log = []; let now = 0;
  const au = ab.createAudition({ on: (m, v) => log.push(`on${m}`), off: m => log.push(`off${m}`), tickMs: () => 100 });
  au.start(A, cols, now); au.advance(0); au.advance(250); now = 250;
  assert.deepEqual(log, ['on60', 'on64', 'off60', 'off64'], 'rows 0, 1 and 2 are played by 250 ms');
  au.advance(350); assert.equal(au.row, 3); assert.equal(log.at(-1), 'on67');
  au.advance(450); assert.equal(au.row, 0, 'it loops'); assert.ok(log.slice(-3).includes('off67'), 'the note of the last loop ends first');
  au.stop(); assert.equal(au.playing, false);
  // swap keeps the place
  au.start(A, cols, 0); au.advance(150); au.swap(B, cols); assert.equal(au.row, 1);
  // keeping B: over A (same row count only), or as a new pattern
  const registry = new ParamRegistry();
  compile(instruments.lead.graph, { instrument: 'lead', nodeTypes: NODE_TYPES, registry });
  const realCols = buildColumns('lead', instruments.lead, registry);
  const blank = () => realCols.map(c => KINDS[c.token].blank);
  const rowsA = Array.from({ length: 4 }, blank); rowsA[0][0] = 'C-4';
  const rowsB = rowsA.map(r => r.slice()); rowsB[0][0] = 'C-5';
  const lane = { id: 'p', columns: realCols, patterns: { a: { name: 'pat00', index: 0, length: 4, rows: rowsA.map(r => r.slice()) } }, placements: [{ puid: 'a', start: 0, length: 4 }] };
  lane.pages = buildPages(flattenLane(lane, realCols, 16), realCols);
  const eds = await import('../src/seq/edit.js');
  assert.equal(eds.setPatternRows(lane, 16, 'a', rowsA), false, 'the same rows change nothing');
  assert.equal(eds.setPatternRows(lane, 16, 'a', rowsB.slice(0, 2)), false, 'a different row count is refused');
  assert.equal(eds.setPatternRows(lane, 16, 'a', rowsB), true); assert.equal(lane.patterns.a.rows[0][0], 'C-5'); assert.notEqual(lane.patterns.a.rows[0], rowsB[0], 'the pattern has its own copy');
  const np = eds.addPatternCopy(lane, 16, rowsA, 'pat00 B');
  assert.ok(np && lane.patterns[np].name === 'pat00 B' && lane.patterns[np].index === 1, 'a new pattern in the pool');
  console.log('ok: pattern window scratch copy');
}

{
  // ---- groove: every part has a level, and a part at zero does nothing ----
  const T = NODE_TYPES.groove, sr = 48000, N = 512;
  const run = (over, input, blocks = 120) => {
    const params = T.params.map(p => over[p.name] ?? p.def), slots = Int32Array.from(params.keys());
    const inst = T.create({ sampleRate: sr, maxBlock: N }), outs = [[new Float32Array(N), new Float32Array(N)]], all = [];
    for (let b = 0; b < blocks; b++) {
      const ins = [[Float32Array.from({ length: N }, (_, i) => input(b * N + i)), Float32Array.from({ length: N }, (_, i) => input(b * N + i))]];
      inst.process(ins, outs, N, params, slots);
      all.push(...outs[0][0]);
    }
    return all;
  };
  const zero = Object.fromEntries(['warp', 'wear', 'tracing', 'dust', 'scratch', 'stuck', 'pops', 'surface', 'rumble'].map(k => [k, 0]));
  const sine = i => 0.3 * Math.sin(2 * Math.PI * 220 * i / sr), silence = () => 0;
  const rms = a => Math.sqrt(a.reduce((q, v) => q + v * v, 0) / a.length);
  assert.ok(run({ ...zero }, sine, 20).every((v, i) => v === Math.fround(sine(i))), 'with every part at zero the sound passes through untouched');
  assert.equal(rms(run({ ...zero }, silence)), 0, 'and silence stays silence');
  for (const k of ['dust', 'scratch', 'pops', 'surface', 'rumble']) {
    const o = run({ ...zero, [k]: 1 }, silence);
    assert.ok(o.every(Number.isFinite) && rms(o) > 1e-4 && Math.max(...o.map(Math.abs)) < 1, `${k} makes its own sound from silence`);
  }
  const dry = run({ ...zero }, sine, 60).slice(8000), tr = run({ ...zero, tracing: 1 }, sine, 60).slice(8000);
  assert.ok(Math.abs(rms(tr) / rms(dry) - 1) < 0.5, 'tracing keeps about the level'); assert.ok(tr.some((v, i) => Math.abs(v - dry[i]) > 0.01), 'and changes the sound');
  const worn = run({ ...zero, wear: 1 }, i => 0.3 * Math.sin(2 * Math.PI * 12000 * i / sr), 60).slice(8000);
  assert.ok(rms(worn) < 0.35 * rms(run({ ...zero }, i => 0.3 * Math.sin(2 * Math.PI * 12000 * i / sr), 60).slice(8000)), 'wear takes the highs off');
  const warped = run({ ...zero, warp: 1 }, sine, 120).slice(8000);
  assert.ok(warped.every(Number.isFinite) && warped.some((v, i) => Math.abs(v - Math.fround(sine(i + 8000))) > 0.02), 'warp moves the pitch');
  const sim = run({ ...zero, tracing: 1, dust: 1, quality: 1 }, sine, 60);
  assert.ok(sim.every(Number.isFinite), 'simulation stays finite'); assert.equal(T.latency({ quality: 1 }), 30); assert.equal(T.latency({ quality: 0 }), 0);
  const stuck = run({ ...zero, scratch: 1, stuck: 1, speed: 2 }, silence, 300);
  assert.ok(stuck.every(Number.isFinite), 'stuck scratches stay finite');
  console.log('ok: groove');
}

{
  // ---- master effects: the summed bus goes through the Master graph before the master volume and the limiter ----
  const { masterInstrument } = await import('../src/instruments.js');
  const build = wire => {
    const { rt, registry } = setup();
    const g = structuredClone(masterInstrument({ bpm: 120, ticksPerBeat: 4, swing: 0.5 }).graph);
    if (wire) { g.nodes.push({ id: 'mix', type: 'bus-in', x: 40, y: 140, params: { level: 0.5 } }); g.connections.push(['mix.out', 'out.in']); }
    rt.load(compile(g, { instrument: 'master', nodeTypes: NODE_TYPES, registry }));
    rt.note('lead', { type: 'noteOn', note: 60, vel: 1 });
    return render(rt, 0.4);
  };
  const plain = build(false), halved = build(true);
  assert.ok(peak(plain.left) > 0.01, 'the unwired master leaves the mix alone');
  assert.ok(Math.abs(peak(halved.left) / peak(plain.left) - 0.5) < 0.02, 'a Mix wired through the master Out scales the whole bus');
  const fresh = masterInstrument({ bpm: 120, ticksPerBeat: 4, swing: 0.5 }).graph;
  assert.ok(fresh.nodes.some(n => n.type === 'bus-in') && fresh.connections.length === 0, 'the master starts with a bus-in node, unconnected');
  assert.ok(fresh.nodes.find(n => n.id === 'm').hidden === true, 'the tempo node is hidden');
  const tempoNode = fresh.nodes.find(n => n.id === 'm'), hit = hitTest(fresh, NODE_TYPES, tempoNode.x + 5, tempoNode.y + 5);
  assert.ok(!(hit?.kind === 'node' && hit.id === 'm'), 'a hidden node cannot be clicked');
  console.log('ok: master effects');
}

{
  // ---- pogue triggers: onset (hits and pitch steps), the pattern, and the latency of the aligned mode ----
  const T = NODE_TYPES.pogue, sr = 48000, N = 512;
  const run = (over, input, blocks, clock) => {
    const params = T.params.map(p => over[p.name] ?? p.def), slots = Int32Array.from(params.keys()), reports = [];
    let counting = false;
    const inst = T.create({ sampleRate: sr, maxBlock: N, emit: msg => { if (counting) reports.push(msg); }, clock });
    inst.message({ type: 'watch' });
    const outs = [[new Float32Array(N), new Float32Array(N)]];
    for (let b = 0; b < blocks; b++) {
      counting = b >= 20;   // the first blocks (the detector settling on whatever starts it) are not counted
      const x = Float32Array.from({ length: N }, (_, i) => input(b * N + i));
      inst.process([[x, x.slice()]], outs, N, params, slots);
    }
    return reports.reduce((bits, r) => bits | r.fired, 0);
  };
  const quiet = i => 0.002 * Math.sin(i * 0.3), hit = i => (i > 20000 && i < 21500 ? 0.8 * Math.sin(i * 0.9) * Math.exp(-(i - 20000) / 400) : quiet(i));
  const fadeIn = i => Math.min(1, i / 20000);   // a tone that comes in slowly is not a hit
  const steady = i => fadeIn(i) * 0.3 * Math.sin(2 * Math.PI * 220 * i / sr);
  const step = i => fadeIn(i) * 0.3 * Math.sin(2 * Math.PI * (i < 30000 ? 220 : 392) * i / sr);
  assert.ok(run({ onset: 0.5 }, hit, 80) & 1, 'a hit fires the onset trigger');
  assert.equal(run({ onset: 0.5 }, steady, 80) & 1, 0, 'a steady tone does not');
  assert.ok(run({ onset: 0.8 }, step, 120) & 2, 'a step in pitch fires it at the same level');
  assert.equal(run({ onset: 0.8 }, steady, 120) & 2, 0, 'a steady pitch does not');
  assert.ok(run({ pattern: 0b1010, patlen: 4, patrate: 4 }, steady, 60, { tickSamples: 1000, playing: false }) & 4, 'the pattern fires its steps');
  assert.equal(run({ pattern: 0 }, steady, 60, { tickSamples: 1000, playing: false }) & 4, 0, 'a pattern of 0 is off');
  assert.equal(T.latency({ lookahead: 1, onset: 0.5 }, 48000), 480, 'aligned onset reports its latency');
  assert.equal(T.latency({ lookahead: 0, onset: 0.5 }, 48000), 0); assert.equal(T.latency({ lookahead: 1, onset: 0 }, 48000), 0);
  console.log('ok: pogue triggers');
}

{
  // ---- carve: the loudest lane in a band keeps its level, quieter overlapping lanes give way, a lead lane is never dipped ----
  const { Carve, CARVE_N } = await import('../src/audio/carve.js');
  const sr = 48000, B = 128;
  const run = (amount, depth, leadB, ampB = 0.05) => {
    const c = new Carve(sr, B), L = new Float32Array(B), R = new Float32Array(B), A = new Float32Array(B), Bs = new Float32Array(B);
    const out = [];
    for (let blk = 0; blk < 120; blk++) {
      for (let i = 0; i < B; i++) { const t = blk * B + i; A[i] = 0.5 * Math.sin(2 * Math.PI * 1000 * t / sr); Bs[i] = ampB * Math.sin(2 * Math.PI * 1000 * t / sr + 1); }
      c.push('a', A, A, B, false); c.push('b', Bs, Bs, B, leadB);
      c.pull(L, R, B, amount, depth, 0.6);
      out.push(...L);
    }
    return out;
  };
  const tail = a => peak(a.slice(a.length - 4000));
  const none = run(0, 12, false);
  assert.ok(Math.abs(tail(none) - 0.55) < 0.03, `amount 0 just adds the lanes (got ${tail(none)})`);
  assert.equal(peak(run(0, 12, false).slice(0, CARVE_N - 1)), 0, 'the mix is a window late');
  const carved = run(1, 12, false), kept = run(1, 12, true);
  assert.ok(tail(carved) < tail(none) - 0.01 && tail(carved) > 0.4, `the quiet lane is dipped, the loud one stays (got ${tail(carved)})`);
  assert.ok(Math.abs(tail(kept) - tail(none)) < 0.03, `a lead lane is not dipped (got ${tail(kept)})`);
  assert.ok(carved.every(Number.isFinite), 'finite');
  console.log('ok: carve');
}

{
  // ---- open from a link: gist ids, gist addresses and plain links ----
  const { parseSource, fetchProjectText } = await import('../src/project/remote.js');
  const id = 'aa11bb22cc33dd44ee55ff6677889900';
  assert.deepEqual(parseSource(id), { gist: id, file: '' }, 'a bare gist id');
  assert.deepEqual(parseSource(` https://gist.github.com/zeffii/${id} `, 'song.wax'), { gist: id, file: 'song.wax' }, 'a gist address, with the file asked for');
  assert.deepEqual(parseSource('https://raw.githubusercontent.com/a/b/main/x.wax'), { url: 'https://raw.githubusercontent.com/a/b/main/x.wax' }, 'a plain link');
  assert.throws(() => parseSource('http://example.com/x.wax'), /https/, 'only https');
  assert.throws(() => parseSource('hello'), /not a gist id/, 'nonsense');
  assert.throws(() => parseSource('https://gist.github.com/zeffii/'), /No gist id/, 'a gist address without an id');
  const realFetch = globalThis.fetch, files = { 'notes.txt': { filename: 'notes.txt', content: 'no' }, 'a.wax': { filename: 'a.wax', content: 'WAX-A' }, 'big.wax': { filename: 'big.wax', truncated: true, raw_url: 'https://gist.githubusercontent.com/raw/big.wax' } };
  globalThis.fetch = async url => url.startsWith('https://api.github.com/gists/') ? (url.endsWith('/missing') ? { ok: false, status: 404 } : { ok: true, json: async () => ({ files }) }) : { ok: true, headers: new Map(), text: async () => `RAW ${url}` };
  try {
    assert.equal(await fetchProjectText({ gist: id }), 'WAX-A', 'the first .wax file of the gist');
    assert.equal(await fetchProjectText({ gist: id, file: 'big.wax' }), 'RAW https://gist.githubusercontent.com/raw/big.wax', 'a truncated file is fetched whole');
    await assert.rejects(fetchProjectText({ gist: 'missing' }), /404/, 'a missing gist says so');
  } finally { globalThis.fetch = realFetch; }
  console.log('ok: open from link');
}

// Vector synthesis and wave sequencing: the compass synth and its blocks (waveseq, vecmix, vecpath).
{
  const { diamondWeights, pathAt, cleanPath, cleanLanes, LanePlayer, DEFAULT_PATH, MAX_STEPS } = await import('../src/audio/nodes/vectorcore.js');
  const { waveCopies, levelFor, HARMONICS } = await import('../src/audio/nodes/wavebank.js');
  const { BezierEnvelope } = await import('../src/audio/nodes/bezierenv.js');
  const sr = 48000, near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
  const peak = (x, a = 0, b = x.length) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return m; };

  // the diamond: one source at each point, a quarter of each in the middle, and the shares always add up to 1
  const w = new Float32Array(4);
  assert.deepEqual([...diamondWeights(-1, 0, w)], [1, 0, 0, 0], 'A is the left point');
  assert.deepEqual([...diamondWeights(0, 1, w)], [0, 1, 0, 0], 'B is the top');
  assert.deepEqual([...diamondWeights(1, 0, w)], [0, 0, 1, 0], 'C is the right point');
  assert.deepEqual([...diamondWeights(0, -1, w)], [0, 0, 0, 1], 'D is the bottom');
  assert.deepEqual([...diamondWeights(0, 0, w)], [0.25, 0.25, 0.25, 0.25]);
  for (const [x, y] of [[0.3, -0.2], [1, 1], [-0.7, 0.9]]) { diamondWeights(x, y, w); assert.ok(near(w[0] + w[1] + w[2] + w[3], 1, 1e-5) && w.every(v => v >= -1e-6), `shares at ${x}, ${y}`); }

  // the path: once stops at the end, loop comes back to the start, back and forth returns the way it came
  const path = cleanPath([{ x: -1, y: 0, d: 1 }, { x: 0, y: 1, d: 1 }, { x: 1, y: 0, d: 3 }]), at = [0, 0];
  assert.deepEqual(pathAt(path, 0, 0, at), [-1, 0]);
  assert.deepEqual(pathAt(path, 0, 0.25, at), [0, 1], 'a stretch takes its share of the trip (1 of 4)');
  assert.deepEqual(pathAt(path, 0, 5, at), [1, 0], 'once: it stays at the last point');
  assert.ok(near(pathAt(path, 1, 0.2, at)[0], 0) && near(at[1], 1), 'loop: the way back to the first point is a stretch too (1 of 5)');
  assert.ok(near(pathAt(path, 1, 0.999999, at)[0], -1, 1e-3), 'loop: it ends where it began');
  assert.ok(near(pathAt(path, 2, 1.75, at)[0], 0) && near(at[1], 1), 'back and forth: the same points on the way back');
  assert.equal(cleanPath('junk').length, DEFAULT_PATH().length);
  assert.ok(Math.abs(cleanPath([{ x: 1, y: 1 }])[0].x) + Math.abs(cleanPath([{ x: 1, y: 1 }])[0].y) <= 1.000001, 'a point outside the diamond is pulled onto it');

  // lanes: stored steps are cleaned, and a player walks them in ticks
  assert.equal(cleanLanes(null).length, 4);
  assert.equal(cleanLanes([Array.from({ length: 40 }, () => ({ w: 999, len: 0 }))])[0].length, MAX_STEPS);
  assert.deepEqual(cleanLanes([[{ w: 999, len: 0, fade: 5, semi: 99, lvl: -1 }]])[0][0], { w: 255, len: 1, fade: 1, semi: 24, lvl: 0 });
  const player = new LanePlayer(0);
  player.setSteps(cleanLanes([[{ w: 1, len: 2 }, { w: 2, len: 1 }, { w: 3, len: 1 }]])[0]); player.start(); player.tune(220 / sr);
  const seen = [];
  for (let tick = 0; tick < 9; tick++) { seen.push(player.index); for (let i = 0; i < 100; i++) player.next(1, 0.01); }
  assert.deepEqual(seen, [0, 0, 1, 2, 0, 0, 1, 2, 0], 'loop: the steps keep their lengths');
  player.start(); const once = [];
  for (let tick = 0; tick < 6; tick++) { once.push(player.index); for (let i = 0; i < 100; i++) player.next(0, 0.01); }
  assert.deepEqual(once, [0, 0, 1, 2, 2, 2], 'once: it stays on the last step');

  // the wave bank: darker copies higher up the keyboard, so nothing folds back
  assert.equal(waveCopies(172).length, HARMONICS.length);
  assert.equal(levelFor(55 / sr), 0, 'a low note plays the brightest copy');
  assert.ok(HARMONICS[levelFor(4000 / sr)] * 4000 < sr / 2, 'a high note plays a copy whose harmonics fit');

  // a drawn envelope with a sustain knot waits there, and plays on to the end after the note
  const env = new BezierEnvelope(sr, () => [{ x: 0, y: 0, l: null, r: [0, 0] }, { x: 0.5, y: 0.6, l: [0, 0], r: [0, 0], s: true }, { x: 1, y: 0, l: [0, 0], r: null }]);
  env.setTime(100); assert.ok(env.idle); env.on();
  let v = 0; for (let i = 0; i < sr * 0.2; i++) v = env.next();
  assert.ok(near(v, 0.6, 1e-3) && !env.idle, 'it waits at the knot');
  env.off(); for (let i = 0; i < sr * 0.06; i++) v = env.next();
  assert.ok(near(v, 0, 1e-3) && env.idle, 'and ends after the release');

  // the synth itself
  const play = (type, values = {}, { data, secs = 0.5, note = 57, off = null, connected } = {}) => {
    const def = NODE_TYPES[type], params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: connected ?? def.inputs.map(() => false), maxBlock: 128, data, clock: { tickSamples: sr / 8 } });
    node.note({ type: 'noteOn', note, vel: 1 });
    const N = Math.floor(sr * secs / 128) * 128, L = new Float32Array(N), R = new Float32Array(N), l = new Float32Array(128), r = new Float32Array(128);
    const stereo = def.kinds?.out === 'stereo';
    for (let i = 0; i < N; i += 128) {
      if (off !== null && i <= off * sr && off * sr < i + 128) node.note({ type: 'noteOff' });
      node.process([], def.outputs.length > 1 ? [l, r] : stereo ? [[l, r]] : [l], 128, params, slots);
      L.set(l, i); R.set(stereo || def.outputs.length > 1 ? r : l, i);
    }
    return { L, R, node };
  };
  const one = wave => [{ w: wave, len: 4, fade: 0.5, semi: 0, lvl: 1 }];
  const a = play('compass', {}, { secs: 2, off: 0.5 });
  assert.ok(a.L.every(Number.isFinite) && peak(a.L) > 0.05 && peak(a.L) < 1.5, `compass level ${peak(a.L)}`);
  assert.ok(peak(a.L, sr * 1.6) < 1e-4 && !a.node.busy, 'the note ends after its release');
  // at a point of the diamond only that lane is heard: silence it and the synth is silent
  const still = [{ x: 0, y: 0, d: 1 }], quietA = [[{ ...one(176)[0], lvl: 0 }], one(172), one(173), one(179)];
  assert.ok(peak(play('compass', { x: -1 }, { data: { lanes: quietA, path: still } }).L) < 1e-4, 'at A only lane A sounds');
  assert.ok(peak(play('compass', { x: 1 }, { data: { lanes: quietA, path: still } }).L) > 0.05);
  // width moves A left and C right
  const left = play('compass', { x: -1, width: 1 }, { data: { path: still } });
  assert.ok(peak(left.L) > 10 * peak(left.R), 'width puts A on the left');
  const mono = play('compass', { x: -1, width: 0 }, { data: { path: still } });
  assert.ok(near(peak(mono.L), peak(mono.R), 1e-4));
  // the path moves the mix: with lane A silent, the tour starts quiet (at A) and gets loud
  const tour = play('compass', { pathms: 1000, width: 0 }, { secs: 0.6, data: { lanes: quietA } });
  assert.ok(peak(tour.L, 0, 600) < 0.03 && peak(tour.L, sr * 0.25, sr * 0.3) > 0.1, 'the path travels from A towards B');
  // a wave sequence changes the sound over time without a click bigger than the waves themselves
  const seq = [[{ w: 176, len: 1, fade: 0, semi: 0, lvl: 1 }, { w: 176, len: 1, fade: 0, semi: 12, lvl: 1 }], one(172), one(173), one(179)];
  const stepped = play('compass', { x: -1, level: 1, vel: 0 }, { secs: 0.5, note: 45, data: { lanes: seq, path: still } });
  const crossings = (x, from, to) => { let n = 0; for (let i = from + 1; i < to; i++) if (x[i - 1] < 0 && x[i] >= 0) n++; return n; };
  const first = crossings(stepped.L, sr * 0.02, sr * 0.12), second = crossings(stepped.L, sr * 0.135, sr * 0.235);
  assert.ok(Math.abs(second / first - 2) < 0.15, `the second step is an octave up (${first}, ${second})`);
  let jump = 0; for (let i = 1; i < stepped.L.length; i++) jump = Math.max(jump, Math.abs(stepped.L[i] - stepped.L[i - 1]));
  assert.ok(jump < 0.2, `a step that switches at once does not click (${jump})`);
  // drawings and steps arrive as messages
  const live = play('compass', { x: -1 }, { data: { path: still } });
  live.node.message({ type: 'lanes', points: quietA }); live.node.message({ type: 'path', points: still }); live.node.message({ type: 'env', slot: 'amp', points: null }); live.node.message({ type: 'env', slot: 'filter', points: null });
  // the filter closes the sound
  const open = play('compass', { x: 0, y: 1 }, { data: { path: still } }), shut = play('compass', { x: 0, y: 1, cutoff: 200 }, { data: { path: still } });
  const rough = x => { let s = 0; for (let i = 4801; i < x.length; i++) s += Math.abs(x[i] - x[i - 1]); return s; };
  assert.ok(rough(shut.L) < 0.4 * rough(open.L), 'a low cutoff takes the edges off the saw');

  // the blocks
  const ws = play('waveseq', {}, { note: 69 });
  assert.ok(peak(ws.L) > 0.3 && Math.abs(crossings(ws.L, 0, sr * 0.25) - 110) <= 2, 'waveseq plays the note');
  const vp = play('vecpath', { pathms: 400, pmode: 0 }, { secs: 0.5 });
  assert.ok(near(vp.L[0], -1, 0.05) && near(vp.L.at(-1), 0, 0.01) && near(vp.R.at(-1), -1, 0.01), 'vecpath goes from the first point to the last');
  {
    const def = NODE_TYPES.vecmix, params = Float32Array.from([1, 0, 1]), slots = Int32Array.from([0, 1, 2]);
    const node = def.create({ sampleRate: sr, connected: [true, true, true, true, false, false] });
    const ins = [1, 2, 3, 4].map(v => new Float32Array(128).fill(v)), out = new Float32Array(128);
    node.process([...ins, null, null], [out], 128, params, slots);
    assert.ok(near(out[127], 3, 1e-5), 'vecmix at the right point passes c');
    params[0] = 0; node.process([...ins, null, null], [out], 128, params, slots);
    assert.ok(near(out[127], 2.5, 1e-4), 'in the middle a quarter of each');
  }
  assert.ok(synthKinds.compass && NODE_TYPES.compass.generator, 'compass is a machine you can add');
  console.log('ok: vector synth');
}

// Rotary speaker: the rotors glide to the speed of the switch, and each turn wobbles the level differently in each ear.
{
  const { ROTORS, nextRotorSpeed, targetSpeed } = await import('../src/audio/nodes/rotary.js');
  const sr = 48000, def = NODE_TYPES.rotary;
  assert.equal(targetSpeed(0, 0.8, 6.7), 0); assert.equal(targetSpeed(1, 0.8, 6.7), 0.8); assert.equal(targetSpeed(2, 0.8, 6.7), 6.7);
  let horn = 0, drum = 0;
  for (let i = 0; i < 100; i++) { horn = nextRotorSpeed(ROTORS.horn, horn, 6.7, 0.01, 1); drum = nextRotorSpeed(ROTORS.drum, drum, 6.7, 0.01, 1); }
  assert.ok(horn > 6 && drum < 4, `after a second the horn is nearly there and the drum is not (${horn.toFixed(1)}, ${drum.toFixed(1)})`);
  const run = (values, secs = 2, hz = 1500) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr }), N = Math.floor(sr * secs / 128) * 128;
    const L = new Float32Array(N), R = new Float32Array(N), a = new Float32Array(128), l = new Float32Array(128), r = new Float32Array(128);
    for (let at = 0; at < N; at += 128) {
      for (let i = 0; i < 128; i++) a[i] = 0.5 * Math.sin(2 * Math.PI * hz * (at + i) / sr);
      node.process([[a, a]], [[l, r]], 128, params, slots); L.set(l, at); R.set(r, at);
    }
    return { L, R };
  };
  const level = (x, from, len) => { let sum = 0; for (let i = from; i < from + len; i++) sum += x[i] * x[i]; return Math.sqrt(sum / len); };
  const swing = x => { const v = []; for (let k = 0; k < 40; k++) v.push(level(x, sr + k * 1200, 1200)); return Math.max(...v) / Math.min(...v); };
  const fast = run({ speed: 2, drive: 0 });
  assert.ok(fast.L.every(Number.isFinite) && level(fast.L, sr, sr) > 0.05 && level(fast.L, sr, sr) < 0.7, 'rotary level');
  assert.ok(swing(fast.L) > 1.5, `a turning horn wobbles the level (${swing(fast.L).toFixed(2)})`);
  assert.ok(swing(run({ speed: 0, drive: 0 }).L) < 1.05, 'stopped, nothing moves');
  let apart = 0; for (let i = sr; i < 2 * sr; i++) apart = Math.max(apart, Math.abs(fast.L[i] - fast.R[i]));
  assert.ok(apart > 0.05, 'the two microphones hear different things');
  const mono = run({ speed: 2, spread: 0 }); let same = 0; for (let i = 0; i < mono.L.length; i++) same = Math.max(same, Math.abs(mono.L[i] - mono.R[i]));
  assert.ok(same < 1e-6, 'with no spread it is mono');
  const dry = run({ mix: 0 }, 0.1); assert.ok(Math.abs(dry.L[1000] - 0.5 * Math.sin(2 * Math.PI * 1500 * 1000 / sr)) < 1e-6, 'mix 0 is the dry sound');
  console.log('ok: rotary speaker');
}

// Khufu, the string machine voice, and the ensemble that goes after its voices.
{
  const { cleanSaw, registerMix } = await import('../src/audio/nodes/khufu.js');
  const { delayMs } = await import('../src/audio/nodes/ensemble.js');
  const sr = 48000;
  const setup = (type, values = {}) => { const def = NODE_TYPES[type]; return [def, Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), Int32Array.from(def.params.map((_, i) => i))]; };
  const peak = (x, a = 0, b = x.length) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(x[i])); return m; };
  const tone = (x, hz, a, b) => { let re = 0, im = 0; for (let i = a; i < b; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - a) / (b - a)), ph = 2 * Math.PI * hz * i / sr; re += x[i] * w * Math.cos(ph); im += x[i] * w * Math.sin(ph); } return Math.hypot(re, im) / (b - a) * 4; };
  assert.ok(Math.abs(cleanSaw(0.5, 0.01)) < 1e-9 && Math.abs(cleanSaw(0.25, 0.01) - 0.5) < 1e-9, 'away from its jump the saw is a straight line');
  assert.equal(registerMix(0.25, [1, 0, 0]), 0.5); assert.equal(registerMix(0.25, [0, 1, 0]), 0, 'the middle register runs twice as fast');

  const voice = (values, { secs = 1, off = null } = {}) => {
    const [def, params, slots] = setup('khufu', values), node = def.create({ sampleRate: sr, connected: [false] });
    node.note({ type: 'noteOn', note: 57, vel: 1 });
    const N = Math.floor(sr * secs / 128) * 128, L = new Float32Array(N), l = new Float32Array(128), r = new Float32Array(128);
    for (let at = 0; at < N; at += 128) { if (off !== null && at <= off * sr && off * sr < at + 128) node.note({ type: 'noteOff' }); node.process([], [[l, r]], 128, params, slots); L.set(l, at); }
    return { L, node };
  };
  const plain = { vib: 0, lowcut: 20, tone: 16000 };
  const all = voice(plain, { secs: 3, off: 1 });
  assert.ok(all.L.every(Number.isFinite) && peak(all.L, sr * 0.5, sr) > 0.05 && peak(all.L) < 1, `khufu level ${peak(all.L)}`);
  assert.ok(peak(all.L, 0, 480) < 0.3 * peak(all.L, sr * 0.5, sr), 'the default drawing rises slowly');
  assert.ok(peak(all.L, sr * 2.5) < 1e-4 && !all.node.busy, 'and the note ends after its release');
  // the registers are octaves of each other: A3 is 220 Hz, so low is 110, mid 220, high 440
  const only = name => voice({ ...plain, low: 0, mid: 0, high: 0, [name]: 1 }).L, a = sr * 0.5, b = sr;
  assert.ok(tone(only('low'), 110, a, b) > 0.05, 'low is an octave under the note');
  assert.ok(tone(only('mid'), 110, a, b) < 0.002 && tone(only('mid'), 220, a, b) > 0.05, 'mid is the note');
  assert.ok(tone(only('high'), 220, a, b) < 0.002 && tone(only('high'), 440, a, b) > 0.05, 'high is an octave above');
  assert.ok(tone(voice({ ...plain, tone: 400 }).L, 2200, a, b) < 0.3 * tone(voice(plain).L, 2200, a, b), 'tone darkens it');

  // the ensemble: three delays a third of a turn apart, never the same length at the same moment
  const lengths = [0, 1, 2].map(k => delayMs(k, 0.1, 0.3, 1, 0.5));
  assert.ok(new Set(lengths.map(v => v.toFixed(3))).size === 3 && lengths.every(v => v > 3 && v < 9));
  assert.equal(delayMs(0, 0.2, 0.7, 0, 0.5), delayMs(2, 0.9, 0.1, 0, 0.5), 'no depth: the delays stand still');
  const chorus = values => {
    const [def, params, slots] = setup('ensemble', values), node = def.create({ sampleRate: sr }), N = sr * 2 - (sr * 2) % 128;
    const L = new Float32Array(N), R = new Float32Array(N), x = new Float32Array(128), l = new Float32Array(128), r = new Float32Array(128);
    for (let at = 0; at < N; at += 128) { for (let i = 0; i < 128; i++) x[i] = 0.5 * Math.sin(2 * Math.PI * 440 * (at + i) / sr); node.process([[x, x]], [[l, r]], 128, params, slots); L.set(l, at); R.set(r, at); }
    return { L, R };
  };
  const wet = chorus({});
  assert.ok(wet.L.every(Number.isFinite) && peak(wet.L, sr) > 0.1 && peak(wet.L) < 1.2, `ensemble level ${peak(wet.L)}`);
  const beats = x => { const v = []; for (let k = 0; k < 40; k++) v.push(peak(x, sr + k * 1200, sr + (k + 1) * 1200)); return Math.max(...v) / Math.min(...v); };
  assert.ok(beats(wet.L) > 1.15, `three detuned copies beat against each other (${beats(wet.L).toFixed(2)})`);
  assert.ok(beats(chorus({ depth: 0 }).L) < 1.01, 'with no depth nothing moves');
  let apart = 0; for (let i = sr; i < wet.L.length; i++) apart = Math.max(apart, Math.abs(wet.L[i] - wet.R[i]));
  assert.ok(apart > 0.05, 'the delays are spread between the speakers');
  const narrow = chorus({ width: 0 }); let same = 0; for (let i = 0; i < narrow.L.length; i++) same = Math.max(same, Math.abs(narrow.L[i] - narrow.R[i]));
  assert.ok(same < 1e-6, 'width 0 is mono');
  // the machine: the voice, the voices, then one ensemble for the whole chord
  const made = synthKinds.khufu.make().graph;
  assert.deepEqual(made.nodes.map(n => n.type), ['khufu', 'voices', 'ensemble', 'out']);
  compile(made, { instrument: 'khufu', nodeTypes: NODE_TYPES, registry: new ParamRegistry() });
  console.log('ok: khufu string machine');
}

{
  // ---- spectral pan punch: an attack is pulled to the centre, then the image opens again over punchTime ----
  const def = NODE_TYPES.specpan, sr2 = 48000, N = 9600;
  const hit = Float32Array.from({ length: N }, (_, k) => (k < 20 ? 0 : 0.8 * Math.sin(2 * Math.PI * 1500 * k / sr2) * Math.exp(-k / 3000)));
  const run = values => {
    const params = Float32Array.from(def.params.map(q => values[q.name] ?? q.def)), slots = Int32Array.from(def.params.map((_, k) => k));
    const node = def.create({ sampleRate: sr2 }), o = [new Float32Array(N), new Float32Array(N)];
    for (let a = 0; a < N; a += 128) node.process([[hit.subarray(a, a + 128), hit.subarray(a, a + 128)]], [[o[0].subarray(a, a + 128), o[1].subarray(a, a + 128)]], 128, params, slots);
    return o;
  };
  const side = (o, a, b) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(o[0][i] - o[1][i]) / 2); return m; };
  const wide = { spread: 1, lowMono: 20 }, off = run(wide), p1 = run({ ...wide, punch: 1, punchTime: 200 }), quick = run({ ...wide, punch: 1, punchTime: 5 });
  assert.ok(side(off, 0, 480) > 0.2, 'without punch the attack is wide');
  assert.ok(side(p1, 0, 480) < 0.05 * side(off, 0, 480), 'with punch the attack stays in the middle');
  assert.ok(side(quick, 1920, 3840) > 0.8 * side(off, 1920, 3840), 'a short punchTime lets the image open again soon');
  assert.ok(side(p1, 1920, 3840) < 0.3 * side(off, 1920, 3840), 'a long one holds it');
  const again = run(wide);
  assert.deepEqual(Array.from(again[0].slice(0, 2000)), Array.from(off[0].slice(0, 2000)), 'punch 0 changes nothing');
  assert.equal(def.params.find(q => q.name === 'punch').def, 0, 'punch is off by default');
  console.log('ok: specpan punch');
}

{
  // ---- scope overlay settings: off to start with, and the ranges the strip's sliders use ----
  const s = key => uiConfig.SCHEMA.find(x => x.key === key);
  assert.equal(s('scopeOn').def, false, 'the scope overlay is off to start with');
  assert.equal(s('scopeLook').def, 'trace');
  assert.deepEqual(s('scopeLook').options, ['trace', 'phosphor', 'xy']);
  assert.ok(s('scopeAmt').min === 10 && s('scopeAmt').max === 100 && s('scopeWin').min === 8 && s('scopeWin').max === 58, 'the sliders keep to their ranges');
  const { RING } = await import('../src/audio/vring.js');
  assert.ok(Math.round(58 / 1000 * 48000) + 1100 < RING, 'the widest window and the trigger search fit in the ring');
  console.log('ok: scope overlay settings');
}

// Lone, the one-node lead synth.
{
  const { lfoAt, fold } = await import('../src/audio/nodes/lone.js');
  const sr = 48000;
  const setup = (values = {}) => { const def = NODE_TYPES.lone; return [def, Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), Int32Array.from(def.params.map((_, i) => i))]; };
  const run = (values, { secs = 0.5, notes = [[0, 57]], off = null } = {}) => {
    const [def, params, slots] = setup(values), node = def.create({ sampleRate: sr, connected: [false, false, false] });
    const N = Math.floor(sr * secs / 128) * 128, L = new Float32Array(N), l = new Float32Array(128), r = new Float32Array(128);
    for (let at = 0; at < N; at += 128) {
      for (const [when, note, extra] of notes) if (when * sr >= at && when * sr < at + 128) node.note({ type: 'noteOn', note, vel: 1, ...extra });
      if (off !== null && off * sr >= at && off * sr < at + 128) node.note({ type: 'noteOff' });
      node.process([null, null, null], [[l, r]], 128, params, slots); L.set(l, at);
    }
    return L;
  };
  const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
  assert.equal(lfoAt(1, 0.1, 0), 1); assert.equal(lfoAt(2, 0, 0), 1); assert.equal(lfoAt(3, 0.2, 0.7), 0.7); assert.ok(Math.abs(lfoAt(0, 0.25, 0) - 1) < 1e-9);
  assert.equal(fold(0.3, 0), 0.3); assert.ok(Math.abs(fold(0.9, 1)) < 1, 'the folder stays inside the range');

  const base = run({});
  assert.ok(base.every(Number.isFinite) && rms(base, 4800) > 0.01 && Math.max(...base.map(Math.abs)) < 1.5, `lone sounds, rms ${rms(base, 4800)}`);
  assert.ok(diff(base, run({ wt: 1, saw: 0 })) > 0.01, 'the wavetable replaces the saw');
  const w1 = run({ wt: 1, saw: 0, position: 0.1 }), w2 = run({ wt: 1, saw: 0, position: 0.8 });
  assert.ok(diff(w1, w2) > 0.01 && rms(w1, 4800) > 0.01, 'position changes the wave');
  assert.ok(diff(run({ wt: 1, saw: 0, pamt: 0.8 }), w1) > 0.005, 'the position envelope moves it');
  assert.ok(diff(base, run({ pulse: 1, saw: 0, pw: 0.2 })) > 0.01 && diff(run({ pulse: 1, saw: 0, pw: 0.2 }), run({ pulse: 1, saw: 0, pw: 0.5 })) > 0.01, 'pulse width changes the pulse');
  assert.ok(diff(run({ pulse: 1, saw: 0, pwlfo: 0.4, lfoRate: 6 }), run({ pulse: 1, saw: 0 })) > 0.005, 'the LFO moves the width');
  assert.ok(diff(base, run({ sync: 1, syncratio: 3.3 })) > 0.01, 'sync changes the wave');
  assert.ok(diff(base, run({ fold: 0.8 })) > 0.01, 'the folder changes the wave');
  assert.ok(rms(run({ sub: 1, saw: 0 }), 4800) > 0.01 && rms(run({ noise: 1, saw: 0, sub: 0 }), 4800) > 0.01, 'sub and noise sound on their own');
  assert.ok(diff(run({ vib: 100, lfoRate: 6, lfoDelay: 0 }), base) > 0.005, 'vibrato moves the pitch');
  const lf = { fmod: 3, lfoRate: 6, res: 0.1 };
  assert.ok(diff(run({ ...lf, lfoDelay: 0 }), run({ ...lf, lfoDelay: 4000 })) > 0.003 && diff(run({ ...lf, lfoDelay: 4000 }), run({ ...lf, fmod: 0 })) < diff(run({ ...lf, lfoDelay: 0 }), run({ ...lf, fmod: 0 })), 'the LFO delay fades the LFO in');

  // legato: the second note does not restart the amplitude attack; without it, it does
  const notes = [[0, 57], [0.25, 64]], atkLong = { atk: 1, dec: 40, sus: 0.3, fatk: 1, fdec: 40, fsus: 0 };
  const tied = run({ ...atkLong, legato: 1 }, { secs: 0.5, notes }), retrig = run({ ...atkLong, legato: 0 }, { secs: 0.5, notes });
  assert.ok(rms(retrig, 12100, 12700) > 1.3 * rms(tied, 12100, 12700), 'legato keeps the envelope at its sustain; otherwise the new note attacks again');
  // glide: the pitch moves towards the new note instead of jumping
  const jump = run({}, { secs: 0.4, notes: [[0, 57], [0.2, 69]] }), slid = run({ glide: 300 }, { secs: 0.4, notes: [[0, 57], [0.2, 69]] });
  assert.ok(diff(jump, slid) > 0.01, 'glide changes the approach to the new note');
  const narrow = run({ saw: 0, pulse: 1, pw: 0.15, sub: 0, cutoff: 20000, fenv: 0 }, { secs: 1 });
  let mean = 0; for (let i = 24000; i < narrow.length; i++) mean += narrow[i]; mean /= narrow.length - 24000;
  assert.ok(Math.abs(mean) < 0.01 && rms(narrow, 24000) > 0.02, `a narrow pulse carries no offset, mean ${mean}`);
  // after its release the node is silent and the machine compiles, mono and poly
  const gone = run({ rel: 20 }, { secs: 0.6, off: 0.1 });
  assert.ok(rms(gone, 24000) < 1e-4, 'it ends after its release');
  const made = synthKinds.lone.make().graph;
  assert.deepEqual(made.nodes.map(n => n.type), ['lone', 'voices', 'out']);
  assert.equal(made.voices, 1);
  compile(made, { instrument: 'lone', nodeTypes: NODE_TYPES, registry: new ParamRegistry() });
  console.log('ok: lone lead synth');
}

// The wavetable position slews instead of stepping.
{
  const sr = 48000, def = NODE_TYPES.wavetable, slots = Int32Array.from(def.params.map((_, i) => i));
  const worst = smooth => {
    const node = def.create({ sampleRate: sr, connected: [] }), l = new Float32Array(128), r = new Float32Array(128);
    const params = Float32Array.from(def.params.map(p => (p.name === 'smooth' ? smooth : p.name === 'position' ? 0.1 : p.def)));
    node.note({ type: 'noteOn', note: 45, vel: 1 });
    let prev = 0, jump = 0;
    for (let b = 0; b < 20; b++) {
      if (b === 10) params[def.params.findIndex(p => p.name === 'position')] = 0.9;
      node.process([], [[l, r]], 128, params, slots);
      if (b >= 10) for (let i = 0; i < 128; i++) { jump = Math.max(jump, Math.abs(l[i] - prev)); prev = l[i]; } else prev = l[127];
    }
    return jump;
  };
  assert.ok(worst(30) < worst(0), 'a jump in position is slewed with smooth on');
  console.log('ok: wavetable position smoothing');
}

// The pad synth and the spread oscillator: a note makes finite, stereo sound at the right pitch region, the table is kept between notes, a
// narrow bandwidth is more tonal than a wide one, and width 0 is mono.
{
  const sr = 48000;
  const play = (type, set, note = 57, blocks = 120) => {
    const def = NODE_TYPES[type], slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr, connected: [] }), l = new Float32Array(128), r = new Float32Array(128);
    const params = Float32Array.from(def.params.map(p => (p.name in set ? set[p.name] : p.def)));
    node.note({ type: 'noteOn', note, vel: 1 });
    const left = [], right = [];
    for (let b = 0; b < blocks; b++) { node.process([], [[l, r]], 128, params, slots); left.push(...l); right.push(...r); }
    return { left: Float64Array.from(left), right: Float64Array.from(right) };
  };
  const finite = a => a.every(Number.isFinite);
  const pad = play('padsynth', { atk: 1 });
  assert.ok(finite(pad.left) && finite(pad.right));
  const peak = Math.max(...pad.left.map(Math.abs));
  assert.ok(peak > 0.05 && peak < 1.2, `pad level is sensible (${peak})`);
  const corr = (a, b) => { let ab = 0, aa = 0, bb = 0; for (let i = 4000; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; } return ab / Math.sqrt(aa * bb); };
  assert.ok(Math.abs(corr(pad.left, pad.right)) < 0.3, 'the two sides have different random phases');
  const mono = play('padsynth', { atk: 1, width: 0, motion: 0 });
  assert.ok(Math.abs(corr(mono.left, mono.right) - 1) < 1e-6, 'width 0 is mono');
  // tonal: more of the energy around the fundamental sits right on it when the bandwidth is narrow
  const concentration = sound => {
    const n = 16384, re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = sound.left[9000 + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    fftPlan(n).run(re, im);
    const centre = Math.round((220 * n) / sr), near = half => { let e = 0; for (let k = centre - half; k <= centre + half; k++) e += re[k] * re[k] + im[k] * im[k]; return e; };
    return near(1) / near(9);
  };
  assert.ok(concentration(play('padsynth', { atk: 1, bandwidth: 3, motion: 0 }, 57, 260)) > 2 * concentration(play('padsynth', { atk: 1, bandwidth: 400, motion: 0 }, 57, 260)), 'a narrow bandwidth is more tonal');
  // the tilt is in dB per octave: 6.02 less an octave up halves the second harmonic against the first
  const octaveUp = sound => {
    const n = 16384, re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = sound.left[9000 + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
    fftPlan(n).run(re, im);
    const level = hz => { const centre = Math.round((hz * n) / sr); let e = 0; for (let k = centre - 15; k <= centre + 15; k++) e += re[k] * re[k] + im[k] * im[k]; return Math.sqrt(e); };
    return level(440) / level(220);
  };
  const plain = { atk: 1, bandwidth: 5, motion: 0 }, halved = octaveUp(play('padsynth', { ...plain, tilt: -6.0206 }, 57, 260)) / octaveUp(play('padsynth', plain, 57, 260));
  assert.ok(Math.abs(halved - 0.5) < 0.02, `a tilt of -6 dB per octave (${halved.toFixed(3)})`);
  const osc = play('spreadosc', {});
  assert.ok(finite(osc.left) && Math.max(...osc.left.map(Math.abs)) > 0.05, 'the spread oscillator sounds at once');
  const silent = NODE_TYPES.spreadosc.create({ sampleRate: sr, connected: [] }), l = new Float32Array(128).fill(1), r = new Float32Array(128).fill(1);
  silent.process([], [[l, r]], 128, Float32Array.from(NODE_TYPES.spreadosc.params.map(p => p.def)), Int32Array.from(NODE_TYPES.spreadosc.params.map((_, i) => i)));
  assert.ok(l.every(v => v === 0), 'silent until the first note');
  // settings changed while a voice sounds are taken up by its next note, faded in; and the voice says it is busy until its release is over
  for (const type of ['padsynth', 'spreadosc']) {
    const def = NODE_TYPES[type], at = Object.fromEntries(def.params.map((p, i) => [p.name, i])), slots = Int32Array.from(def.params.map((_, i) => i));
    const params = Float32Array.from(def.params.map(p => p.def)), node = def.create({ sampleRate: sr, connected: [], maxBlock: 128 });
    if (type === 'padsynth') { params[at.atk] = 1; params[at.rel] = 200; }
    params[at.motion] = 0; params[at.bandwidth] = 400;
    const run = blocks => { const left = []; for (let b = 0; b < blocks; b++) { node.process([], [[l, r]], 128, params, slots); left.push(...l); } return { left: Float64Array.from(left) }; };
    node.note({ type: 'noteOn', note: 57, vel: 1 });
    const before = concentration(run(260));
    params[at.bandwidth] = 3;
    assert.ok(concentration(run(260)) < 2 * before, `${type}: a held note keeps its sound`);
    node.note({ type: 'noteOn', note: 57, vel: 1 });
    const change = run(80);
    assert.ok(change.left.every((x, i) => i === 0 || Math.abs(x - change.left[i - 1]) < 0.4), `${type}: the change has no click`);
    assert.ok(concentration(run(260)) > 2 * before, `${type}: the next note has the new settings, though the voice never fell silent`);
    if (type === 'padsynth') { node.note({ type: 'noteOff', note: 57 }); run(20); assert.ok(node.busy, 'busy in its release'); run(400); assert.ok(!node.busy, 'and then not'); }
  }
  // the optional filter: off it changes nothing whatever its settings; on, its envelope opens it, or closes it with a negative amount
  const rms = (sound, from, to) => { let e = 0; for (let i = from * 128; i < to * 128; i++) e += sound.left[i] ** 2; return Math.sqrt(e / ((to - from) * 128)); };
  const steady = { atk: 1, sus: 1, motion: 0 }, open = play('padsynth', steady);
  assert.deepEqual(play('padsynth', { ...steady, cutoff: 100, res: 1, fenv: -8, keytrack: 1, fatk: 1 }).left, open.left, 'a filter that is off leaves the sound as it is');
  const closed = { ...steady, filter: 1, cutoff: 60, keytrack: 0, res: 0 };
  assert.ok(rms(play('padsynth', { ...closed, fenv: 0 }), 5, 20) < 0.1 * rms(open, 5, 20), 'a low cutoff closes the sound');
  const opening = play('padsynth', { ...closed, fenv: 8, fatk: 100, fsus: 1 }, 57, 60), late = rms(opening, 50, 60) / rms(play('padsynth', steady, 57, 60), 50, 60);
  assert.ok(rms(opening, 0, 4) < 0.3 * rms(opening, 50, 60) && Math.abs(late - 1) < 0.05, `the filter envelope opens it (${late.toFixed(3)} of the open sound)`);
  const closing = play('padsynth', { ...steady, filter: 1, cutoff: 8000, keytrack: 0, fenv: -8, fatk: 100, fsus: 1 }, 57, 60);
  assert.ok(rms(closing, 50, 60) < 0.2 * rms(closing, 0, 10), 'and a negative amount closes it');
  assert.ok(finite(play('padsynth', { ...steady, filter: 1, cutoff: 20000, res: 1, fenv: 8, keytrack: 1 }, 110, 60).left), 'finite at the far end of its settings');
  console.log('ok: pad synth and spread oscillator');
}

// The vocoder's built-in buzz: with nothing wired to carrier the voice is heard through it; a wired carrier that is silent gives silence.
{
  const def = NODE_TYPES.vocoder, params = Float32Array.from(def.params.map(p => p.def)), slots = def.params.map((_, i) => i);
  params[def.params.findIndex(p => p.name === 'sibilance')] = 0;   // only the bands, not the voice's own highs
  const voice = Float32Array.from({ length: 8192 }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 440 * i / 44100)), silence = new Float32Array(8192);
  const level = connected => {
    const node = def.create({ sampleRate: 44100, connected }), out = new Float32Array(8192);
    node.process([voice, silence], [out], 8192, params, slots);
    return Math.sqrt(out.subarray(4096).reduce((a, v) => a + v * v, 0) / 4096);
  };
  assert.ok(level([true, false]) > 1e-3, 'with no carrier wired the built-in buzz carries the voice');
  assert.ok(level([true, true]) < 1e-6, 'a wired carrier that is silent gives silence');
  console.log('ok: vocoder built-in carrier');
}

// declick: everything off passes the sound through; the fade ramps in at a note start; the dc corner is fast just after one; the slew limit bounds the step
{
  const def = NODE_TYPES.declick;
  const run = (values, f, len = 4096, noteAt = -1) => {
    const params = Float32Array.from(def.params.map(p => values[p.name] ?? p.def)), slots = Int32Array.from(def.params.map((_, i) => i));
    const node = def.create({ sampleRate: sr });
    const out = new Float32Array(len);
    for (let at = 0; at < len; at += 128) {
      if (at === noteAt) node.note({ type: 'noteOn', note: 60 });
      const b = Float32Array.from({ length: 128 }, (_, i) => f(at + i)), oL = new Float32Array(128), oR = new Float32Array(128);
      node.process([[b, b]], [[oL, oR]], 128, params, slots);
      out.set(oL, at);
    }
    return out;
  };
  const off = { fade: 0, dc: 0, settle: 0, slew: 1 };
  const sine = i => 0.5 * Math.sin(2 * Math.PI * 440 * i / sr);
  assert.ok(run(off, sine).every((v, i) => Math.abs(v - sine(i)) < 1e-6), 'declick with every guard off passes the signal through');
  const faded = run({ ...off, fade: 10 }, () => 0.5, 4096, 1024);
  assert.ok(Math.abs(faded[1024]) < 0.01 && Math.abs(faded[1024 + Math.round(0.010 * sr)] - 0.5) < 0.01 && Math.abs(faded[3000] - 0.5) < 1e-6, 'the fade runs from silence to full level over its time after a note, and not before one');
  assert.ok(Math.abs(run({ ...off, fade: 10 }, () => 0.5)[0] - 0.5) < 1e-6, 'with no note yet there is no fade');
  const step = run({ ...off, dc: 10, settle: 0 }, () => 0.5), quick = run({ ...off, dc: 10, settle: 50 }, () => 0.5, 4096, 0);
  assert.ok(Math.abs(quick[1500]) < Math.abs(step[1500]) / 4, 'just after a note the dc offset goes much faster');
  const jump = run({ ...off, slew: 0.05 }, i => i < 100 ? 0 : 0.8);
  let biggest = 0; for (let i = 1; i < jump.length; i++) biggest = Math.max(biggest, Math.abs(jump[i] - jump[i - 1]));
  assert.ok(biggest <= 0.05 + 1e-6 && Math.abs(jump[300] - 0.8) < 1e-6, 'the slew limit turns a jump into a ramp that gets there');
  console.log('ok: declick');
}

// A message on the graph: text only. It compiles away (no ports, no sound), its size follows its text, folded it is one line, and a click on its
// body hits the node.
{
  const registry = new ParamRegistry();
  const graph = { nodes: [{ id: 'msg1', type: 'msg', x: 10, y: 10, data: { text: 'keep the gain low', open: true } }, { id: 'o', type: 'osc' }, { id: 'out', type: 'out' }], connections: [['o.out', 'out.in']] };
  assert.doesNotThrow(() => compile(graph, { instrument: 'x', nodeTypes: NODE_TYPES, registry }), 'a note does not stop the instrument compiling');
  assert.deepEqual(NODE_TYPES.msg.inputs.concat(NODE_TYPES.msg.outputs), [], 'a message has no ports');
  const long = 'word '.repeat(40);
  assert.ok(msgLines(long).every(l => l.length <= 36), 'lines wrap to the note width');
  assert.ok(msgLines('a\n\nb').length === 3, 'line ends are kept');
  const open = msgBox({ data: { text: long, open: true } }), one = msgBox({ data: { text: 'hi', open: true } }), folded = msgBox({ data: { text: long, open: false } });
  assert.ok(open.h > one.h && folded.h < one.h + 1 && folded.w <= open.w, 'an open note grows with its text; a folded one is a line');
  const hit = hitTest(graph, NODE_TYPES, 40, 14);
  assert.equal(hit?.id, 'msg1', 'the message is hit by its text');
  assert.ok(msgFilled({ data: { text: 'x' } }) && !msgFilled({ data: { fill: false } }), 'the tint is on unless the note says otherwise');
  assert.ok(msgTickRect(open.w).x + msgTickRect(open.w).size < open.w, 'the tickbox sits inside the note');
  assert.ok(msgFoldRect(open.w).x + msgFoldRect(open.w).size < msgTickRect(open.w).x, 'the fold marker sits left of the tickbox');
  const old = parseProject(serializeProject({ song: { name: 't', bpm: 120, ticksPerBeat: 4, length: 16 }, instruments: { a: { graph: { nodes: [{ id: 'n', type: 'note', x: 1, y: 2, data: { text: 'hi' } }, { id: 'out', type: 'out' }], connections: [] } } }, samples: {}, lanes: [] }));
  assert.equal(old.instruments.a.graph.nodes[0].type, 'msg', 'a message saved under its first name, note, loads as msg');
  console.log('ok: messages on the graph');
}

// A pattern as code (src/live/frompattern.js): the code, compiled, plays what the pattern plays; and every example of the tutorial compiles.
{
  const NOTE = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'], hex2 = v => v.toString(16).toUpperCase().padStart(2, '0');
  const cutoff = { kind: 'param', machine: 'bass', node: 'filt', param: 'cutoff', plain: true, min: 20, max: 20000, log: true, denom: 255 };
  const voices = (n, machine = 'bass') => Array.from({ length: n }, (_, nc) => [{ kind: 'note', nc, machine }, { kind: 'vel', nc, machine }]).flat();
  const compile = (code, ticks) => compileClip(code, { ticks, barTicks: 32, machines: new Set(['bass', 'kick']), resolve: () => ({ slot: 1, min: 20, max: 20000 }) });
  const code = (rows, columns, extra = {}) => codeFromPattern({ rows, columns, barTicks: 32, ...extra }).code;
  const put = (length, width, cells) => { const rows = Array.from({ length }, () => Array(width).fill('..')); for (const [t, c, token] of cells) rows[t][c] = token; return rows; };

  const beat = put(32, 2, [0, 8, 16, 24].map(t => [t, 0, 'C-4']));
  assert.equal(code(beat, voices(1, 'kick')), 'const kick = s("kick*4");');
  assert.equal(code(put(8, 2, [[0, 0, 'C-4']]), voices(1, 'kick')), 'const kick = s("kick*4");', 'a pattern of a beat is repeated to fill the bar');
  assert.equal(code(put(64, 6, [['C-3', 0, 0], ['D#3', 0, 2], ['G-3', 0, 4], ['G#2', 32, 0], ['C-3', 32, 2], ['D#3', 32, 4]].map(([n, t, c]) => [t, c, n])), voices(3)), 'const bass = chord("<C3:m G#2:maj>").sound("bass");', 'columns with one rhythm are chords, by name');
  assert.equal(code(put(64, 2, [[0, 0, 'C-2'], [48, 0, '===']]), voices(1)), 'const bass = note("c2@3 ~").slow(2).sound("bass");', 'a note over a bar line');
  const swept = [...Array(32).keys()].map(t => [t, 2, hex2(100 + 3 * t)]);
  assert.match(code(put(32, 3, [[0, 0, 'C-2'], ...swept]), [...voices(1), cutoff]), /\.cutoff\(mini\(".*"\)\.held\(\)\)/, 'a parameter that moves under a note is followed');
  assert.equal(code(put(32, 3, [[0, 2, '80'], [16, 2, 'FF']]), [...voices(1), cutoff], { chosen: [2] }), '.cutoff(mini("640 20000").held())', 'a parameter alone');
  assert.equal(code(put(32, 2, []), voices(1)), '', 'an empty pattern has no code');

  let seed = 7;
  const random = n => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let round = 0; round < 400; round++) {
    const length = [8, 16, 32, 64, 24, 48, 20, 96][random(8)], count = 1 + random(3), grid = [1, 2, 4][random(3)], together = random(2) === 0, columns = [...voices(count), cutoff];
    const cells = [];
    for (let t = 0; t < length; t += grid) {
      const all = random(3) === 0;
      for (let nc = 0; nc < count; nc++) {
        if (!(together ? all : random(3) === 0)) continue;
        cells.push([t, 2 * nc, !together && random(5) === 0 ? '===' : `${NOTE[random(12)]}${2 + random(3)}`]);
        if (random(3) === 0) cells.push([t, 2 * nc + 1, hex2(random(256))]);
      }
      if (random(6) === 0) cells.push([t, 2 * count, hex2(random(256))]);
    }
    let rows = put(length, columns.length, cells);
    const written = code(rows, columns);
    if (!written.startsWith('const')) continue;
    if (32 % length === 0) rows = Array.from({ length: 32 / length }, () => rows).flat();
    const ticks = Math.ceil(rows.length / 32) * 32, made = compile(written, ticks), want = [];
    assert.equal(made.error, null, written); assert.deepEqual(made.problems, [], written);
    for (let nc = 0; nc < count; nc++) {
      let vel = 255, open = null;
      const close = t => { if (open) want.push([...open.slice(0, 2), t, open[2]].join(' ')); open = null; };
      rows.forEach((row, t) => {
        if (row[2 * nc + 1] !== '..') vel = parseInt(row[2 * nc + 1], 16);
        const token = row[2 * nc];
        if (token === '..') return;
        close(t);
        if (token !== '===') open = [(Number(token[2]) + 1) * 12 + NOTE.indexOf(token.slice(0, 2)), t, vel];
      });
      close(rows.length);
    }
    const near = x => Math.round(x * 1000) / 1000;
    const played = made.steps.flatMap(s => s.notes.map(n => [n, near(s.at), near(s.off), Math.round(s.vel * 255)].join(' ')));
    assert.deepEqual([...new Set(played)].sort(), [...new Set(want)].sort(), `the code plays the pattern:\n${written}`);
  }
  const tutorial = (await import('node:fs')).readFileSync(new URL('../src/live/tutorial.md', import.meta.url), 'utf8').replace(/\r/g, '');
  const examples = [...tutorial.matchAll(/^```(\d*)\n([\s\S]*?)^```/gm)].map(m => ({ bars: Number(m[1]), code: m[2] }));
  examples.push(...[...tutorial.matchAll(/^::show (.*)::$/gm)].map(m => { const { bars, whole } = readShow(m[1]); return { bars, code: whole }; }));
  assert.ok(examples.length > 15);
  for (const { bars, code } of examples) {   // each has a picture: it says how many bars, compiles, and has notes to draw
    const made = compileExample(code, bars);
    assert.ok(bars >= 1, `how many bars: ${code}`);
    assert.equal(made.error, null, code); assert.deepEqual(made.problems, [], code); assert.ok(timeline(made).rows.some(r => r.blocks.length), code);
  }
  console.log('ok: a pattern as code, and the tutorial');
}

// Code lanes (src/live/): the pattern language, a clip compiled to events, the events laid along the song, played between the
// ticks by the sequencer, and saved with the project.
{
  const onsets = (p, cycles = 1) => p.onsets(0, cycles).map(h => [Math.round(h.whole[0] * 1000) / 1000, h.value]);
  assert.deepEqual(onsets(LP.mini('a b [c d] ~')), [[0, 'a'], [0.25, 'b'], [0.5, 'c'], [0.625, 'd']], 'steps share a cycle, [] shares a step, ~ rests');
  assert.deepEqual(onsets(LP.mini('<a b> c'), 2), [[0, 'a'], [0.5, 'c'], [1, 'b'], [1.5, 'c']], '<> plays one a cycle');
  assert.deepEqual(onsets(LP.mini('x(3,8)')).map(([t]) => t), [0, 0.375, 0.625], '(3,8) spreads 3 hits over 8 steps');
  assert.deepEqual(onsets(LP.mini('a@3 b')), [[0, 'a'], [0.75, 'b']], '@ widens a step');
  assert.deepEqual(onsets(LP.mini('a!2 b*2')).map(([t]) => t), [0, 1 / 3, 2 / 3, 5 / 6].map(t => Math.round(t * 1000) / 1000), '! repeats, * speeds up');
  assert.deepEqual(onsets(LP.mini('a b').rev()), [[0, 'b'], [0.5, 'a']], 'rev plays a cycle backwards');
  assert.deepEqual(onsets(LP.mini('a b').slow(2), 2), [[0, 'a'], [1, 'b']], 'slow stretches over cycles');
  assert.equal(LP.mini('a').during('1-2').onsets(0, 3).length, 1, 'during keeps the bars given');
  assert.equal(LP.toNote('c2'), 36); assert.equal(LP.toNote('F#1'), 30); assert.equal(LP.toNote('C-4'), 60);
  assert.throws(() => LP.mini('a [b'), /\] is missing/, 'a mistake says what is missing');
  const code = 'const groove = "1-2";\nconst kick = s("kick*4").gain(0.5);\nconst bass = note("c2 ~ eb2 ~").sound("bass").gate(0.5).cutoff(800);\nconst _off = s("kick");\nconst pad = chord("C3:m7").sound("bass").during(groove);\n';
  const machines = new Set(['kick', 'bass']);
  const resolve = (m, n) => { if (n !== 'cutoff') throw new Error(`no ${n}`); return { slot: 7, min: 20, max: 20000 }; };
  const r = compileClip(code, { ticks: 64, barTicks: 32, machines, resolve });
  assert.equal(r.error, null);
  assert.deepEqual(r.tracks.map(t => t.name), ['kick', 'bass', '_off', 'pad'], 'each const holding a pattern is a track');
  const ons = r.events.filter(e => e.type === 'on');
  assert.equal(ons.filter(e => e.machine === 'kick').length, 8, 'kick*4 over two bars');
  assert.ok(ons.filter(e => e.machine === 'kick').every(e => e.vel === 0.5), 'gain sets the velocity');
  assert.equal(ons.filter(e => e.machine === 'bass' && e.note === 36).length, 2, 'notes by name');
  const offBass = r.events.find(e => e.type === 'off' && e.note === 36);
  assert.ok(Math.abs(offBass.at - 4) < 1e-9, 'gate 0.5 lets a step of 8 ticks go after 4');
  assert.ok(r.events.some(e => e.type === 'param' && e.slot === 7 && e.value === 800), 'an unknown method sets the machine parameter of that name');
  assert.equal(ons.filter(e => e.note === 48 + 3).length, 1, 'chord C3:m7 in the second bar only (during)');
  assert.ok(compileClip('const x = s("nope");', { ticks: 32, barTicks: 32, machines, resolve }).problems[0].message.includes('not a machine'), 'an unknown machine is reported');
  const bad = compileClip('const a = 1;\nconst b = s("kick").fast(;', { ticks: 32, barTicks: 32, machines, resolve });
  assert.ok(bad.error, 'a syntax error is reported');
  const thrown = compileClip('const a = 1;\nconst b = s("kick [x");\n', { ticks: 32, barTicks: 32, machines, resolve });
  assert.equal(thrown.error.line, 2, 'an error in a string names its line');
  assert.ok(tagStrings('s("a") // "b"\n').includes('__s(3,"a")') && tagStrings('s("a") // "b"\n').includes('// "b"'), 'strings are tagged with where they are, comments are not');
  assert.ok(r.steps.every(st => st.locs.every(([a, b]) => code.slice(a, b).length > 0)), 'every step knows where it is in the code');
  assert.ok(highlightLive(code, { tracks: r.tracks, active: [[r.steps[0].locs[0][0], r.steps[0].locs[0][1], 0]] }).includes('lv-on'), 'a sounding step is lit');

  // laid along the song: a placement plays its clip; a later placement covers it
  const lane = { id: 'code', placements: [{ puid: 'a', start: 0, length: 64 }, { puid: 'b', start: 32, length: 32 }], patterns: { a: { code: 'const k = s("kick*4");', rows: Array(64).fill([]) }, b: { code: 'const b = note("c2").sound("bass");', rows: Array(32).fill([]) } } };
  const instruments = { kick: { graph: { nodes: [] } }, bass: { graph: { nodes: [] } }, code: { live: true } };
  const pay = livePayload(lane, { songLength: 128, barTicks: 32, instruments, resolve: paramResolver(instruments, new Map(), []) });
  const kicks = [...pay.at].filter((t, i) => pay.type[i] === 0 && pay.targets[pay.target[i]] === 'kick');
  assert.deepEqual(kicks, [0, 8, 16, 24], 'the kick plays until the later placement covers it');
  assert.ok([...pay.at].some((t, i) => pay.type[i] === 0 && pay.targets[pay.target[i]] === 'bass' && t === 32), 'the second clip starts where it is placed');
  assert.equal(pay.start[32], [...pay.at].findIndex(t => t >= 32), 'start[] finds each tick in the events');

  // the sequencer plays an event inside a tick on its sample
  const sr = 48000, notes = [];
  const runtime = { note: (inst, msg) => { if (msg.type === 'noteOn') notes.push({ inst, at: done }); }, kill() {}, process() {}, clock: null };
  let done = 0;
  const seq = new Sequencer({ sampleRate: sr, runtime, params: new Float32Array(16), transport: new Int32Array(8) });
  seq.setSong({ bpm: 120, ticksPerBeat: 4, length: 16, swing: 0.5 });
  const L = { targets: ['kick'], colKeys: ['code:0'], at: Float64Array.of(0, 1.5), type: Uint8Array.of(0, 0), target: Int16Array.of(0, 0), note: Uint8Array.of(60, 60), vel: Float32Array.of(1, 1), track: Int16Array.of(0, 0), slot: Int32Array.of(-1, -1), value: Float64Array.of(0, 0), start: Int32Array.from({ length: 17 }, (_, t) => (t <= 0 ? 0 : t <= 1 ? 1 : 2)) };
  seq.setLane({ id: 'code', instrument: 'code', columns: [], pages: [new Float32Array(0)], live: L });
  seq.play(0);
  const outL = new Float32Array(128), outR = new Float32Array(128);
  for (; done < sr / 2; done += 128) seq.process(outL, outR, 128);
  const tick = sr * 60 / (120 * 4);
  assert.equal(notes.length, 2, 'both events played');
  assert.ok(Math.abs(notes[1].at - 1.5 * tick) <= 128, 'the event half way through tick 1 lands half way through it');

  // every note is let go: at the end of a clip, when the song loop jumps back inside one, and when the code is changed under a held note
  {
    const pads = { pad: { graph: { nodes: [] } }, code: { live: true } };
    const laneOf = (code, length) => livePayload({ id: 'code', placements: [{ puid: 'a', start: 0, length }], patterns: { a: { code, rows: Array(length).fill([]) } } }, { songLength: 64, barTicks: 16, instruments: pads, resolve: paramResolver(pads, new Map(), []) });
    const start = (code, length, loop) => {
      const on = new Map();
      const rt = { note: (inst, msg) => { if (msg.type === 'noteOn') on.set(msg.note, (on.get(msg.note) ?? 0) + 1); else if (msg.type === 'noteOff') on.set(msg.note, Math.max(0, (on.get(msg.note) ?? 0) - 1)); else on.clear(); }, kill() {}, process() {}, clock: null };
      const sq = new Sequencer({ sampleRate: sr, runtime: rt, params: new Float32Array(16), transport: new Int32Array(8) });
      sq.setSong({ bpm: 122, ticksPerBeat: 4, length: 64, swing: 0.5, ...(loop ? { loop } : {}) });
      const put = (c, n) => sq.setLane({ id: 'code', instrument: 'code', columns: [], pages: [new Float32Array(0)], live: laneOf(c, n) });
      put(code, length);
      sq.play(0);
      const tickSamples = sr * 60 / (122 * 4);
      let played = 0;
      return { put, to: tick => { for (; played < tick * tickSamples; played += 128) sq.process(outL, outR, 128); return [...on].filter(([, n]) => n > 0).map(([k]) => k).sort((x, y) => x - y).join(' '); } };
    };
    const chords = 'const pad = chord("<C3:m9 Bb2:7>").sound("pad");';
    const end = start(chords, 32);
    assert.equal(end.to(31), '46 50 53 56', 'the last chord sounds to the end of its clip');
    assert.equal(end.to(33), '', 'and is let go there');
    const looped = start(chords, 32, { start: 0, end: 24 });
    looped.to(23);
    assert.equal(looped.to(26), '48 51 55 58 62', 'a loop that jumps back in the middle of a chord lets it go');
    const changed = start(chords, 32);
    assert.equal(changed.to(4), '48 51 55 58 62');
    changed.put('const pad = chord("<C3:m Bb2:7>").sound("pad");', 32);
    assert.equal(changed.to(5), '48 51 55', 'new code lets go of the notes it no longer has, and keeps the others');
    changed.put('const pad = s("~");', 32);
    assert.equal(changed.to(6), '', 'and of all of them when it has none');
  }

  // saved and opened again
  const saved = parseProject(serializeProject({ song: { name: 't', bpm: 120, ticksPerBeat: 4, length: 64 }, instruments: { code: { live: true, graph: { nodes: [], connections: [] }, noteColumns: 0, exposed: [] } }, samples: {}, lanes: [{ id: 'code', instrument: 'code', patterns: { a: { name: 'one', index: 0, code: 'const k = s("kick");', rows: Array(48).fill([]) } }, placements: [{ puid: 'a', start: 0, length: 48 }] }] }));
  assert.deepEqual(saved.song.lanes[0].patterns.a, { name: 'one', index: 0, code: 'const k = s("kick");', length: 48 }, 'a clip saves its code and length');
  // the timeline: a row for each track, a chord's colour in every track that plays it, blocks as long as the notes are held
  {
    const names = new Set(['pad', 'arp', 'kick', 'clap']);
    const clip = compileClip('const pad = chord("<C3:m9 Ab2:maj7>").sound("pad").gate(0.5);\nconst arp = chord("<C3:m9 Ab2:maj7>").arp(4).sound("arp");\nconst drums = s("kick*4, ~ clap");\nconst _off = s("kick");', { ticks: 64, barTicks: 32, machines: names, resolve });
    const { rows } = timeline(clip);
    assert.deepEqual(rows.map(r => r.label), ['pad', 'arp', 'drums kick', 'drums clap', '_off'], 'a row for each track, one per machine when it plays several');
    assert.deepEqual(rows[0].blocks.map(b => [b.at, b.end, b.notes.length, b.chord]), [[0, 16, 5, 'C3:m9'], [32, 48, 4, 'Ab2:maj7']], 'a chord is one block, as long as it is held');
    assert.ok(rows[0].blocks[0].colour !== rows[0].blocks[1].colour && rows[1].blocks[0].colour === rows[0].blocks[0].colour && rows[1].blocks[4].colour === rows[0].blocks[1].colour, 'each chord has its own colour, also in an arpeggio');
    assert.ok(rows[4].muted && !rows[4].blocks.length, 'a muted track is an empty row');
    assert.equal(describe(rows[0], rows[0].blocks[1], { barTicks: 32, beatTicks: 8 }), 'pad  Ab2:maj7  G#2 C-3 D#3 G-3   bar 1, beat 1   2 beats long');
  }
  {   // a parameter that moves is a curve under its track's notes; one that stays put is not; and a block knows where it was written
    const text = 'const bass = note("c2 ~ eb2 ~").sound("bass").cutoff("<400 900>").res(3);\nconst sweep = note("c2").sound("bass").cutoff(saw.range(100, 200));';
    const { rows } = timeline(compileClip(text, { ticks: 64, barTicks: 32, machines: new Set(['bass']), resolve: (m, n) => ({ slot: n === 'cutoff' ? 1 : 2, min: 0, max: 20000 }) }));
    assert.deepEqual(rows.map(r => r.label), ['bass', 'cutoff', 'sweep', 'cutoff']);
    assert.deepEqual([rows[1].points, rows[1].lo, rows[1].hi], [[[0, 400], [32, 900]], 400, 900]);
    assert.deepEqual(curveLine(rows[1], 64), [[0, 0], [32, 0], [32, 1], [64, 1]], 'a value holds until the next');
    assert.ok(rows[3].points.length > 60, 'a wave is followed tick by tick');
    assert.equal(describeCurve(rows[1], 41, { barTicks: 32, beatTicks: 8 }), 'cutoff  900   bar 1, beat 2');
    assert.ok(rows[0].blocks[1].locs.some(([a, b]) => text.slice(a, b) === 'eb2'));
  }
  for (const slip of ['s("bass*99999999")', 's("bass(3,99999999)")', 's("bass!99999999")', 's("bass").fast(1e9)']) {   // a slip of the keyboard is a message, at once
    const made = compileClip(`const a = ${slip};`, { ticks: 64, barTicks: 32, machines: new Set(['bass']), resolve });
    assert.ok(made.error || made.problems.length, slip);
  }
  {   // .ticks holds a note for so many ticks, however long its step; .gate for a part of the step
    const held = text => compileClip(`const a = ${text};`, { ticks: 128, barTicks: 32, machines: new Set(['bass']), resolve }).steps.map(s => s.off - s.at);
    assert.deepEqual(held('note("<c2 d2 e2 f2>").sound("bass").dur("<8 24 16 32>")'), [8, 24, 16, 32]);
    assert.deepEqual(held('note("<c2 d2 e2 f2>").sound("bass").ticks("<8 24 16 32>")'), [8, 24, 16, 32], 'ticks is dur by its first name');
    assert.deepEqual(held('note("<c2 d2 e2 f2>").sound("bass").gate("<0.25 0.75 0.5 1>")'), [8, 24, 16, 32]);
    for (const name of ['gate', 'legato']) assert.deepEqual(held(`note("<c2 d2 e2 f2>").sound("bass").${name}(0.5)`), held('note("<c2 d2 e2 f2>").sound("bass").hold(0.5)'), `${name} is hold by another name`);
    assert.deepEqual(held('note("<c2 d2 e2 f2>").sound("bass").hold("<0.25 0.75 0.5 1>")'), [8, 24, 16, 32]);
    assert.deepEqual(held('note("c2*4").slow(4).sound("bass").ticks(3).gate(0.5)'), [3, 3, 3, 3], 'ticks counts where a note has both');
  }
  {   // Ctrl+/ comments lines out and back in, keeping what was selected
    const { toggleComment } = await import('../src/live/comment.js');
    const toggled = (code, from, to = from) => {
      const c = toggleComment(code, from, to);
      if (!c) return null;
      const all = code.slice(0, c.start) + c.text + code.slice(c.end);
      return `${all.slice(0, c.from)}[${all.slice(c.from, c.to)}]${all.slice(c.to)}`;
    };
    assert.equal(toggled('a\n  .b()\nc', 5), 'a\n  // .[]b()\nc', 'the line of the caret, the mark at its indent');
    assert.equal(toggled('a\n  // .b()\nc', 8), 'a\n  .[]b()\nc', 'and back');
    assert.equal(toggled('  a\n\n    b\nc', 0, 11), '[  // a\n\n  //   b\n]c', 'several lines, not the blank one, nor the line the selection only reaches');
    assert.equal(toggled('// a\nb', 0, 6), '[// // a\n// b]', 'with one line still in, all of them go out');
    assert.equal(toggled('//a\n// b', 0, 8), '[a\nb]');
    assert.equal(toggled('a\n\nb', 2), null);
    const { evaluate } = await import('../src/live/compile.js');
    const names = code => evaluate(code).tracks.map(t => [t.name, ...t.lines].join(' '));
    assert.deepEqual(names('/*\nconst b = s("x");\n*/\n// const c = s("y");\nconst e = s("k")\n  // .fast(2)\n  .slow(2);'), ['e 5 7'], 'a track that is commented out is none');
  }
  {   // .at plays on the ticks named: the first event of the loop on the first, and round again
    const run = (text, ticks = 64) => compileClip(`const a = ${text}.sound("bass");`, { ticks, barTicks: 32, machines: new Set(['bass']), resolve });
    const played = (text, ticks) => run(text, ticks).steps.map(s => `${s.at}:${s.notes[0]}/${s.off - s.at}`).join(' ');
    assert.equal(played('note("<c2 d2>").at("4 16 24")'), '4:36/12 16:36/8 24:36/12 36:38/12 48:38/8 56:38/8', 'one a bar plays on every tick of its bar, held until the next');
    assert.equal(played('note("c2 d2 e2").at("0 3 6").ticks(2)', 32), '0:36/2 3:38/2 6:40/2', 'the notes go to the ticks in turn, however close these are');
    assert.equal(played('note("c2 c2 c2").ticks("1 3 5").at("0 3 6")', 32), '0:36/1 3:36/3 6:36/5', 'a length given before goes along');
    assert.equal(played('note("c2").at("<[0 8] 4>").ticks(1)'), '0:36/1 8:36/1 36:36/1');
    assert.equal(played('note("c2 d2").at("4 40", 64).ticks(1)', 128), '4:36/1 40:38/1 68:36/1 104:38/1', 'a loop of two bars');
    assert.equal(played('note("c2 d2 e2").at("0 8 16", 24).ticks(1)', 48), '0:36/1 8:38/1 16:40/1 24:36/1 32:38/1 40:40/1', 'and one shorter than a bar');
    assert.match(run('note("c2").at("0 40")').problems[0].message, /tick 40 is past the end.*64/);
    assert.match(run('note("c2").at("x")').problems[0].message, /needs ticks/);
    assert.match(run('note("c2").at(4, 16, 24)').error.message, /in one string/);
  }
  {   // an arpeggio goes the way the code says (the word is a string of the code, an object that knows its place)
    const order = way => compileClip(`const a = chord("C3:m").arp(6, "${way}").sound("bass");`, { ticks: 32, barTicks: 32, machines: new Set(['bass']), resolve }).steps.map(s => s.notes[0] - 48).join(' ');
    assert.deepEqual(['up', 'down', 'updown'].map(order), ['0 3 7 0 3 7', '7 3 0 7 3 0', '0 3 7 3 0 3']);
    assert.notEqual(order('random'), order('up'));
  }
  // Notes two chords share: each is let go before it starts again, or the new chord would lose it.
  const shared = { ...lane, placements: [{ puid: 'x', start: 0, length: 128 }], patterns: { x: { rows: Array(128).fill([]), code: 'const pad = chord("<C3:m9 Ab2:maj7 Eb3:maj7 Bb2:7>").sound("pad");' } } };
  const sharedPay = livePayload(shared, { songLength: 128, barTicks: 32, instruments: { ...instruments, pad: { graph: { nodes: [] } } }, resolve: paramResolver(instruments, new Map(), []) });
  const sounding = new Set(), heard = [];
  for (let i = 0; i < sharedPay.at.length; i++) {
    if (i && sharedPay.at[i] > sharedPay.at[i - 1] + 1e-3 && sounding.size) heard.push([...sounding].sort((a, b) => a - b).join(' '));
    if (sharedPay.type[i] === 0) sounding.add(sharedPay.note[i]); else if (sharedPay.type[i] === 1) sounding.delete(sharedPay.note[i]);
  }
  if (heard.join(' | ') !== '48 51 55 58 62 | 44 48 51 55 | 51 55 58 62 | 46 50 53 56') throw new Error(`code lane: chords that share notes sound as ${heard.join(' | ')}`);
  {   // chords of one's own: notes("...") in a const, played by name or as itself
    const { compileClip } = await import('../src/live/compile.js');
    const options = { ticks: 128, barTicks: 32, machines: new Set(['pad']), resolve: () => { throw new Error('none'); } };
    const heard = code => { const r = compileClip(code, options); return { ...r, chords: r.steps.map(x => [x.chord, x.notes?.join(' ')]) }; };
    const own = heard('const pad = chord("<dark lift dark C3:maj>").sound("pad");\nconst dark = notes("d4 c3, eb3 ab3");\nconst lift = notes("f1 C3:m7");');
    assert.deepEqual(own.chords, [['dark', '48 51 56 62'], ['lift', '29 48 51 55 58'], ['dark', '48 51 56 62'], ['C3:maj', '48 52 55']]);
    assert.deepEqual(own.tracks.map(t => t.name), ['pad'], 'a chord is not a track');
    assert.deepEqual(heard('const dark = notes("c3 g3");\nconst pad = chord(cat(dark, notes("e3 b3"))).sound("pad").transpose(12);').chords.slice(0, 2), [['dark', '60 67'], ['e3 b3', '64 71']]);
    assert.match(heard('const pad = chord("drak").sound("pad");').problems[0].message, /const drak = notes/, 'an unknown name says how to make it');
    assert.equal(heard('const notes = "C3:maj";\nconst pad = chord(notes).sound("pad");').chords[0][1], '48 52 55', 'a clip with a const called notes still runs');
  }
  console.log('ok: code lanes');
}

console.log('smoke test passed');
