import * as config from '../ui/config.js';
import { factoryPresets, userPresets, saveUserPreset, deleteUserPreset, capture, valuesOf, DATA_KEYS } from './nodepresets.js';
import { presetRowShown, setPresetRow, presetHex } from '../project/presets.js';
import { MODES, SIZES, scopeBox, headerHit, drawScope, modesFor } from './scope.js';
import { addNode, replaceNode, autoLayout, connect, disconnect, duplicateNodes, insertOnWire, pruneDef, pullOut, removeNode, removeAndJoin, setBits, setExposed, setParam, setPort, nudgeClear } from './edit.js';

// The modular view: a canvas of nodes and wires for one instrument's graph, plus a panel
// for the selected node's parameters. Drag a node to move it, drag from an output dot to
// an input dot to wire them, click a wire or node and press Delete to remove it. A change
// to the wiring or the exposed parameters calls onStructure so the instrument is rebuilt
// and swapped in; a parameter change calls onParam and is heard at once.
import { GLYPHS, drawFace } from './glyphs.js';
import { CIRCUIT, circuitBox } from './circuit.js';
import { LOWER, UPPER } from '../seq/piano.js';
import { inputsOf, portKind, resolveKinds } from './kinds.js';
import { compactLayout, COMPACT_ROW } from './tilelayout.js';
import { eligibleSources, playedBy, setParts } from './sidechain.js';
import { factsFor, hintFor } from './hints.js';
import { choices, display, unitOf } from './units.js';
import { timeKind, toTicks, fromTicks, tickMarks, snapTo, tickText } from './ticks.js';
import { createParamView } from './paramview.js';
import { createSpecPanView } from './specpaneditor.js';
import { createCanyonView } from './canyonview.js';
import { createDrumView } from './drumview.js';
import { createDrum2View } from './drum2view.js';
import { createHat2View } from './hat2view.js';
import { createPulsarView } from './pulsarview.js';
import { createPiano2View } from './piano2view.js';
import { createCompassView } from './compassview.js';
import { createRotaryView } from './rotaryview.js';
import { createKhufuView } from './khufuview.js';
import { createItChanView } from './itchanview.js';
import { createEnsembleView } from './ensembleview.js';
import { createKaleidoscopeView } from './kaleidoscopeview.js';
import { createReflectView } from './reflectview.js';
import { createHeadView } from './headview.js';
import { createHaasView } from './haasview.js';
import { createTapDelayView } from './tapdelayview.js';
import { createFilterProView } from './filterproview.js';
import { createTwinView } from './twinview.js';
import { createPogueView } from './pogueview.js';
import { createRingView } from './ringview.js';
import { createSympathyView } from './sympathyview.js';
import { createNotePanView } from './notepanview.js';
import { createBezierEditor } from './bezieredit.js';
import { DEFAULT_ENV2 } from '../audio/nodes/env2.js';
import { FLAT_PITCH, PITCH_PRESETS as DJEMBE_PITCH_PRESETS } from '../audio/nodes/djembe.js';
import { createMembraneView } from './membraneview.js';
import { createGranularView } from './granularview.js';
import { createCardinalView } from './cardinalview.js';
import { rangeTargetOf, speaksPortUnits, PORT_UNIT_PARAMS, portUnitDefault } from './rangetarget.js';
import { createIntView } from './intview.js';
import { createRangeView } from './rangeview.js';
import { createCurveEditor } from './curveeditor.js';
import { createTapEditor } from './tapeditor.js';
import { createDxView } from './dxview.js';
import { createGateEditor } from './gateeditor.js';
import { createChordView } from './chordview.js';
import { samplerCommands } from '../instruments.js';
import { createSpectrumEditor } from './spectrumeditor.js';
import { createWaveEditor } from './waveeditor.js';
import { createOscWaveEditor } from './oscwave.js';
import { createWavetableEditor } from './wavetableeditor.js';
import { createGenexprEditor } from './genexpreditor.js';

// The help box beside a parameter: one floating note, shown beside the "?" while the mouse (or keyboard focus) is on it.
let tipEl = null;
const hideTip = () => { if (tipEl) tipEl.style.display = 'none'; };
const showTip = (anchor, { title, text, facts }) => {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'hint-pop'; document.body.append(tipEl); }
  tipEl.replaceChildren();
  const h = document.createElement('b'); h.textContent = title;
  const p = document.createElement('p'); p.textContent = text || 'No description yet.';
  const f = document.createElement('small'); f.textContent = facts;
  tipEl.append(h, p, f);
  tipEl.style.display = 'block';
  const box = anchor.getBoundingClientRect(), pop = tipEl.getBoundingClientRect();
  const left = Math.max(8, Math.min(box.right + 8, innerWidth - pop.width - 8));
  const top = Math.max(8, Math.min(box.top - 4, innerHeight - pop.height - 8));
  tipEl.style.left = `${left}px`; tipEl.style.top = `${top}px`;
};

// Geometry. A node's shape comes from its type: 'box' for processors, 'rounded' for
// sources and 'circle' for mixing and gain. Ports sit on the left (inputs) and right (outputs).
export const ROW = 16, PORT_R = 4;
// The node look setting (Config, Graph): 'classic' or 'compact'. See tilelayout.js.
const compactLook = () => config.get('nodeLook') === 'compact';
// The value a pattern cell holds for a parameter's value: what an exposed parameter's column would show, in hex.
// A whole-number parameter's cell is the number itself (counted from its minimum); the others run across the range.
export const hexOf = (spec, entry, value) => {
  const digits = entry.bits === 16 ? 4 : entry.bits === 4 ? 1 : 2, denom = 16 ** digits - 1;
  let n;
  if (spec.int) n = value - spec.min;
  else {
    const x = entry.scale === 'log' && spec.min > 0 ? Math.log(value / spec.min) / Math.log(spec.max / spec.min) : (value - spec.min) / (spec.max - spec.min);
    n = x * denom;
  }
  return Math.min(denom, Math.max(0, Math.round(n))).toString(16).toUpperCase().padStart(digits, '0');
};

export const MIN_HEIGHT = 160, MAX_HEIGHT = 1600;   // the graph area, in pixels
const SHAPE_W = { box: 112, rounded: 100, speaker: 100 };
// The compact look's layout for a tile (cached on nothing: it is a few comparisons).
// The compact look keeps the parameter inputs (the '@' ports a node was given) off its face: they are a strip of small dots under the tile that
// moves with it. The face holds only the node's own signal inputs.
const isCircuit = node => node?.look === 'circuit';   // drawn as a circuit symbol (the bild popup's look; see circuit.js)
const stripped = (def, node) => compactLook() && !def.size && def.shape !== 'dot' && !isCircuit(node);
const faceInputs = (node, def) => (stripped(def, node) ? def.inputs : inputsOf(node, def));
const STRIP_STEP = 11, STRIP_GAP = 7;   // the dots' spacing, and how far under the tile they hang
const tileOf = (def, node) => compactLayout(def, faceInputs(node, def), def.outputs);
// ---- Notes: text left on the graph ----
// A message is drawn as text on a tinted background, with a wide handle down its left edge (drag anywhere on it to move the message) holding the fold
// marker, and a tickbox at the right that only shows or hides the tint. Its size comes from its text, in whole characters of the 12px monospace
// face (the size the rest of the UI uses), so drawing, hit testing and the editing box all agree.
export const MSG_CHARS = 36, MSG_CHAR_W = 7.2, MSG_LINE = 16, MSG_INDENT = 20, MSG_RIGHT = 38, MSG_FONT = '12px ui-monospace, Consolas, monospace';
export const msgOpen = node => node.data?.open !== false;
export const msgFilled = node => node.data?.fill !== false;   // the tint is on unless the message says otherwise
export const msgText = node => (typeof node.data?.text === 'string' ? node.data.text : '');
// The text broken into lines of at most `chars` characters: at the line ends it has, then at spaces (a longer word is cut).
export function msgLines(text, chars = MSG_CHARS) {
  const out = [];
  for (const paragraph of String(text).split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      let rest = word;
      while (rest.length > chars) { if (line) { out.push(line); line = ''; } out.push(rest.slice(0, chars)); rest = rest.slice(chars); }
      if (!line) line = rest;
      else if (line.length + 1 + rest.length <= chars) line += ` ${rest}`;
      else { out.push(line); line = rest; }
    }
    out.push(line);
  }
  return out;
}
export function msgBox(node) {
  if (!msgOpen(node)) {
    const first = msgText(node).split('\n')[0];
    return { w: MSG_INDENT + Math.min(MSG_CHARS, first.length || 4) * MSG_CHAR_W + MSG_RIGHT, h: MSG_LINE + 8 };
  }
  return { w: MSG_INDENT + MSG_CHARS * MSG_CHAR_W + MSG_RIGHT, h: msgLines(msgText(node)).length * MSG_LINE + 8 };
}
// The two small controls at the top right, relative to the message's corner: the fold marker, then the tickbox.
export const msgFoldRect = w => ({ x: w - MSG_RIGHT + 4, y: 5, size: 11 });
export const msgTickRect = w => ({ x: w - MSG_RIGHT + 21, y: 5, size: 11 });

// Draws one message: the tint, the handle with its fold marker, the tickbox and the text (no text while its editing box is on top).
function drawMsg(ctx, node, w, h, chosen, ink, accent, editing) {
  const open = msgOpen(node), text = msgText(node), filled = msgFilled(node);
  ctx.save();
  if (filled) { ctx.fillStyle = 'rgba(224, 170, 60, 0.2)'; ctx.fillRect(node.x, node.y, w, h); }
  ctx.fillStyle = chosen ? accent : 'rgba(128, 128, 128, 0.3)';   // the handle: the whole strip drags the message
  ctx.globalAlpha = chosen ? 0.55 : 1;
  ctx.fillRect(node.x, node.y, MSG_INDENT - 4, h);
  ctx.globalAlpha = 1;
  const f = msgFoldRect(w), fx = node.x + f.x, fy = node.y + f.y;
  ctx.fillStyle = 'rgba(128, 128, 128, 0.95)';
  ctx.beginPath();   // the fold marker: down when open, right when folded
  if (open) { ctx.moveTo(fx, fy + 2); ctx.lineTo(fx + 11, fy + 2); ctx.lineTo(fx + 5.5, fy + 9); }
  else { ctx.moveTo(fx + 2, fy); ctx.lineTo(fx + 2, fy + 11); ctx.lineTo(fx + 9, fy + 5.5); }
  ctx.closePath(); ctx.fill();
  const t = msgTickRect(w);   // the tickbox: tint on or off
  ctx.strokeStyle = 'rgba(128, 128, 128, 0.9)'; ctx.lineWidth = 1;
  ctx.strokeRect(node.x + t.x + 0.5, node.y + t.y + 0.5, t.size, t.size);
  if (filled) { ctx.fillStyle = 'rgba(224, 170, 60, 0.95)'; ctx.fillRect(node.x + t.x + 3, node.y + t.y + 3, t.size - 5, t.size - 5); }
  if (!editing) {
    ctx.font = MSG_FONT;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = ink;
    ctx.globalAlpha = text ? 1 : 0.45;
    if (open) msgLines(text || '(a message: click to type)').forEach((line, i) => ctx.fillText(line, node.x + MSG_INDENT, node.y + 15 + i * MSG_LINE));
    else ctx.fillText((text.split('\n')[0] || 'msg').slice(0, MSG_CHARS), node.x + MSG_INDENT, node.y + 15);
  }
  ctx.restore();
}

export const nodeBox = (def, node) => {
  if (def.msg) return msgBox(node);
  if (isCircuit(node)) return circuitBox(Math.max(inputsOf(node, def).length, def.outputs.length, 1));
  if (def.size) return { ...def.size };   // a node that draws its own face (the arp's step mask)
  if (compactLook() && def.shape !== 'dot') { const { w, h } = tileOf(def, node); return { w, h }; }
  const rows = Math.max(faceInputs(node, def).length, def.outputs.length, 1);
  const h = Math.max(rows * ROW + 10, def.shape === 'circle' ? 44 : 0);
  return { w: def.shape === 'circle' ? h : SHAPE_W[def.shape ?? 'box'], h };
};
export const portPos = (node, def, side, index) => {
  const { w, h } = nodeBox(def, node);
  if (side === 'in' && stripped(def, node) && index >= def.inputs.length) return { x: node.x + 8 + (index - def.inputs.length) * STRIP_STEP, y: node.y + h + STRIP_GAP };   // a parameter port, in the strip
  const n = side === 'in' ? faceInputs(node, def).length : def.outputs.length;
  const row = compactLook() && !def.size && def.shape !== 'dot' && !isCircuit(node) ? COMPACT_ROW : ROW;
  const y = node.y + (h - n * row) / 2 + row / 2 + index * row;
  let x = side === 'in' ? node.x : node.x + w;
  if (def.shape === 'circle' && !isCircuit(node)) {   // keep the dot on the circle's edge
    const r = w / 2, dy = y - (node.y + r), dx = Math.sqrt(Math.max(0, r * r - dy * dy));
    x = node.x + r + (side === 'in' ? -dx : dx);
  }
  return { x, y };
};
const inside = (node, def, x, y) => {
  const { w, h } = nodeBox(def, node);
  if ((def.shape === 'circle' || def.shape === 'dot') && !isCircuit(node)) return Math.hypot(x - (node.x + w / 2), y - (node.y + h / 2)) <= w / 2 + 2;
  return x >= node.x && x <= node.x + w && y >= node.y && y <= node.y + h;
};
const nodeHit = inside;   // (createPatcher has an `inside` of its own for plain rectangles)

// Wire and port colours by what the signal is: audio, or control (envelopes, lfos, triggers).
export { portKind };
export const KIND_COLOR = { audio: '#5e94c9', control: '#e09429', stereo: '#b177c5', param: '#f4857b' };   // the defaults; Config's Graph group changes them
const kindColour = kind => config.get(`wire${kind[0].toUpperCase()}${kind.slice(1)}`) ?? KIND_COLOR[kind];
const KIND_TEXT = {
  audio: 'audio: a mono signal',
  control: 'control: an envelope, lfo or trigger signal',
  stereo: 'stereo audio: left and right travel on this one wire',
  param: 'parameter control: a 0 to 1 signal mapped onto a parameter',
};

// How far the wire leaves a port before it bends: 50 px normally, shrinking to nothing as the two ends come within
// Config's wireStraight distance of each other (fully straight at that distance, full arms at twice it).
const arm = (a, b) => {
  const s = config.get('wireStraight');
  return s > 0 ? 50 * Math.max(0, Math.min(1, (Math.hypot(b.x - a.x, b.y - a.y) - s) / s)) : 50;
};

const bezier = (a, b, t) => {
  const k = arm(a, b), c1 = { x: a.x + k, y: a.y }, c2 = { x: b.x - k, y: b.y }, u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return { x: w[0] * a.x + w[1] * c1.x + w[2] * c2.x + w[3] * b.x, y: w[0] * a.y + w[1] * c1.y + w[2] * c2.y + w[3] * b.y };
};

const linkEnds = (desc, nodeTypes, link, kindOf) => {
  const [from, to] = link.map(r => r.split('.'));
  const a = desc.nodes.find(n => n.id === from[0]), b = desc.nodes.find(n => n.id === to[0]);
  return {
    a: portPos(a, nodeTypes[a.type], 'out', nodeTypes[a.type].outputs.indexOf(from[1])),
    b: portPos(b, nodeTypes[b.type], 'in', inputsOf(b, nodeTypes[b.type]).indexOf(to[1])),
    kind: kindOf ? kindOf(a, from[1]) : portKind(nodeTypes[a.type], from[1], a),
  };
};

// What is under the point: a port, a node, a wire, or nothing. Ports win over nodes.
export function hitTest(desc, nodeTypes, x, y) {
  const near = (p, r) => Math.hypot(p.x - x, p.y - y) <= r;
  for (const node of [...desc.nodes].reverse()) {
    if (node.hidden) continue;   // (the Master's tempo node is not shown)
    const def = nodeTypes[node.type];
    for (const [side, names] of [['in', inputsOf(node, def)], ['out', def.outputs]]) {
      for (let i = 0; i < names.length; i++) {
        if (near(portPos(node, def, side, i), def.shape === 'dot' ? PORT_R - 0.5 : PORT_R + 4)) return { kind: 'port', side, node: node.id, port: names[i] };
      }
    }
  }
  for (const node of [...desc.nodes].reverse()) {
    if (node.hidden) continue;
    if (inside(node, nodeTypes[node.type], x, y)) return { kind: 'node', id: node.id };
  }
  for (let i = 0; i < desc.connections.length; i++) {
    const { a, b } = linkEnds(desc, nodeTypes, desc.connections[i]);
    let prev = bezier(a, b, 0);   // the distance to each short stretch of the wire, so a long wire has no gaps between sample points
    for (let s = 1; s <= 40; s++) {
      const q = bezier(a, b, s / 40), dx = q.x - prev.x, dy = q.y - prev.y, len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, ((x - prev.x) * dx + (y - prev.y) * dy) / len2)) : 0;
      if (Math.hypot(prev.x + t * dx - x, prev.y + t * dy - y) <= 7) return { kind: 'link', index: i };
      prev = q;
    }
  }
  return null;
}

// Slider position 0..1 <-> parameter value. Wide positive ranges are logarithmic.
const isLog = spec => spec.min > 0 && spec.max / spec.min >= 50;
const toValue = (spec, pos) => {
  const v = isLog(spec) ? spec.min * Math.pow(spec.max / spec.min, pos) : spec.min + pos * (spec.max - spec.min);
  return spec.int ? Math.round(v) : v;
};
const toPos = (spec, v) => (isLog(spec) ? Math.log(v / spec.min) / Math.log(spec.max / spec.min) : (v - spec.min) / (spec.max - spec.min));
const fmt = v => String(Number(v.toPrecision(4)));
const VECTOR_EDITORS = new Set(['compass', 'waveseq', 'vecmix', 'vecpath']);   // the node panels made by compassview.js

export function createPatcher({ circuit = null, onEditBild = () => {}, songPresets = null, getTiming = () => null, onHelp = () => {}, canvas, panel, toolsEl = null, paramPanel = null, exposedDock = null, floatDock = null, onScope = () => {}, onEscape = () => {}, statusEl, doc = document, nodeTypes, onStructure, onParam, onData = () => {}, onContext = () => {}, onNote = () => {}, getSampleIds = () => [], getSample = () => null, getGrainSource = () => null, readLive = () => undefined }) {
  let oscWave = null;       // the drawn wave of an oscillator, dimmed unless its wave is 'drawn'
  let gateEditor = null;    // the step pattern of a trance gate, redrawn when its length moves
  let dxView = null;        // the bank loader and algorithm view of a DVIIloader
  let intView = null;
  let chordView = null;
  let rangeView = null;
  let membraneView = null;   // the head, the mode that is picked and the modes that ring, of a Membrane machine
  let granularView = null;   // the sample, the grains and the cloud of a granular synth
  let cardinalView = null;   // the oscillators, filter, envelopes and LFOs of a Cardinal synth
  let env2Editor = null;    // the drawn envelope of an Env 2 node
  let spaceView = null;     // the panel of a room or head effect (reflect, headpan, haas, ringmod, sympathy)
  let kalView = null;       // the spectrum in, the spectrum out and the band of a kaleidoscope
  let twinEnvs = [];        // the two drawn envelopes of the twin filter
  let hat2View = null;      // the two drawn volumes of Hi-hat 2
  let piano2View = null;    // the curve and the fade of the Piano 2 nodes
  let pulsarView = null;    // the pulse train and the drawings of the pulsar nodes
  let khufuView = null;     // the registers and the amplitude drawing of the Khufu string voice
  let itChanView = null;    // the sample area and the instrument envelopes of an IT channel
  let compassView = null;   // the diamond, the wave sequences and the drawings of the vector nodes
  let drum2View = null;     // the three drawn envelopes of drum synth 2 and the hit they make
  let drumView = null;      // the envelopes, the click and the composed root note of a drum synth, redrawn when its parameters move
  let canyonView = null;    // the echoes of a Prisma Canyon against the song's ticks, redrawn when its parameters move
  let specView = null;      // the pan-against-frequency view of a spectral panner, redrawn when its parameters move
  let tapEditor = null;     // the tap view of a Shiva delay, redrawn when its parameters move
  let tableEditor = null;   // the wavetable panel of the selected node, redrawn when position or mix move
  let instruments = {}, instId = null, selected = null, drag = null, dirty = true;
  let hoverNode = null;   // the node under the mouse (the circuit look names it)
  const gridOff = { x: 0, y: 0 };   // where the grid's dots sit: panning moves the nodes, so the grid moves with them
  const lastSelected = new Map();   // instrument -> the node that was selected when you left it
  // The scopes: an eye on a node shows what it puts out (a scope beside it: wave, spectrum or xy, 200 or 400 pixels).
  // The choice lives on the node as node.scope = { mode, size }; the samples arrive from the audio side.
  const scopeData = new Map();   // node id -> { l, r, sr }
  const cloudData = new Map();   // granular node id -> { head, t, sr, gain, grains: [{ at, step, len, shape, t }] }: its grains, as they started
  const eyeRect = node => { const { w } = nodeBox(nodeTypes[node.type], node); return { x: node.x + w / 2 + node.id.length * 3.3 + 1, y: node.y - 14, w: 20, h: 14 }; };   // after the node's name (11 px mono, 6.6 px a letter, centred above the shape)
  const scopeRectOf = node => {
    const { w, h } = nodeBox(nodeTypes[node.type], node), b = scopeBox(node, w, h, node.scope.size, node.scope.mode);
    if (selected?.kind === 'node' && selected.id === node.id && nodeTypes[node.type].adsr?.length) {   // its envelope box is open: the scope sits beside it, level with its middle
      const e = envRect({ x: node.x, y: node.y, w, h });
      b.x = e.x + e.w + 8; b.y = Math.max(2, e.y + e.h / 2 - b.size / 2);
    }
    return b;
  };
  const inside = (r, x, y, w = r.w, h = r.h) => x >= r.x && x <= r.x + w && y >= r.y && y <= r.y + h;
  function setScope(node, on) {
    // a gain node opens as a level meter
    if (on) node.scope = { mode: node.type === 'gain' ? 'vu' : 'wave', size: SIZES[0] }; else delete node.scope;
    scopeData.delete(node.id);
    onScope(instId, node.id, on);
    dirty = true;
  }
  // a click on an eye or on an open scope's header; true when it was used
  function scopeClick(x, y) {
    for (const node of [...desc().nodes].reverse()) {
      if (!nodeTypes[node.type].outputs.length || nodeTypes[node.type].shape === 'dot') continue;
      if (inside(eyeRect(node), x, y)) { setScope(node, !node.scope); return true; }
      if (!node.scope) continue;
      const box = scopeRectOf(node), part = headerHit(box, x, y, node.scope.mode, modesFor(node.type));
      if (part === 'eye') { setScope(node, false); return true; }
      if (part === 'size') node.scope.size = SIZES[(SIZES.indexOf(node.scope.size) + 1) % SIZES.length];
      else if (part) node.scope.mode = part;
      else if (!inside(box, x, y, box.w ?? box.size, box.size)) continue;
      dirty = true;
      return true;
    }
    return false;
  }
  const group = new Set();   // nodes picked together with the lasso (or Shift+click): they move as one
  const ctx = canvas.getContext('2d');
  let W = canvas.width;
  let H = canvas.height;
  // The picture is drawn at the screen's own pixel density so the text is crisp. The backing store is a whole number of device pixels (a fractional
  // one is cut short and then stretched to the box: soft text), and the scale is the real ratio of the two. dpr is read again at every draw: the
  // window can move to another screen, or the page be zoomed.
  let dpr = globalThis.devicePixelRatio || 1;
  const snap = v => Math.round(v * dpr) / dpr;   // a position on a whole device pixel
  const sizeBacking = () => {
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform?.(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  };
  if (dpr !== 1) sizeBacking();

  const def = () => instruments[instId];
  const desc = () => def().graph;
  // Keyjazz: in an instrument with a generator node (an oscillator, a sampler, a synth) the piano keys play the whole
  // instrument while held, as in the pattern view, whichever node is selected; [ and ] change the octave.
  const PIANO = { ...LOWER, ...UPPER };
  const held = new Map();   // key -> the note it started, so a key released after an octave change stops the right one
  let octave = 3, overDx = false;   // overDx: the mouse is over the DX panel (its keys play notes)
  // The keys play the instrument whichever node is selected (to tweak a filter while playing, say), as long as it has a generator.
  const canJazz = () => !!instId && !!def() && desc().nodes.some(n => nodeTypes[n.type]?.generator);
  const releaseKeys = () => { for (const note of held.values()) onNote(instId, note, false); held.clear(); };
  const say = text => { if (statusEl) statusEl.textContent = text; };
  const structure = (id = instId) => { dirty = true; onStructure(id); };

  // ---- undo: a snapshot of the instrument (graph, exposed columns, commands, samples) after each edit the user finishes ----
  const history = new Map();   // instrument id -> { undo: [json], redo: [json], last: json }
  const snapshot = () => JSON.stringify(def());
  const historyOf = () => { let h = history.get(instId); if (!h) { h = { undo: [], redo: [], last: snapshot() }; history.set(instId, h); } return h; };
  const commit = () => {
    if (!instId || !def()) return;
    const h = historyOf(), now = snapshot();
    if (now === h.last) return;
    h.undo.push(h.last); if (h.undo.length > 100) h.undo.shift();
    h.redo.length = 0; h.last = now;
  };
  const restore = json => {
    const d = def(), obj = JSON.parse(json);
    for (const k of Object.keys(d)) delete d[k];
    Object.assign(d, obj);
    if (selected?.kind === 'node' && !desc().nodes.some(n => n.id === selected.id)) selected = null;
    else if (selected?.kind === 'link') selected = null;
    for (const id of [...group]) if (!desc().nodes.some(n => n.id === id)) group.delete(id);
    structure(); renderPanel();
  };
  const stepHistory = (from, to, word) => {
    if (!instId || !def()) return false;
    commit();
    const h = historyOf();
    if (!h[from].length) { say(`nothing to ${word}`); return true; }
    h[to].push(h.last);
    h.last = h[from].pop();
    restore(h.last);
    say(`${word} (${h.undo.length} step${h.undo.length === 1 ? '' : 's'} of history left)`);
    return true;
  };

  // an edit is finished when a mouse button or key comes up or a field changes: that is when it becomes an undo step
  for (const t of [canvas, panel, paramPanel, exposedDock, floatDock, toolsEl]) for (const ev of ['mouseup', 'pointerup', 'keyup', 'change']) t?.addEventListener?.(ev, () => setTimeout(commit, 0));

  // ---- the panel for the selected node ----
  const el = (tag, props = {}, ...kids) => {
    const e = doc.createElement(tag);
    Object.assign(e, props);
    for (const k of kids) e.appendChild(typeof k === 'string' ? doc.createTextNode(k) : k);
    return e;
  };

  // The docked parameter panel (when the page has one): rows for the selected node, driven by the keys of the graph.
  const paramView = paramPanel ? createParamView({ doc, el: paramPanel, showTip, hideTip, onFocusBack: () => canvas.focus?.() }) : null;
  // The exposed parameters, always shown in a dock of their own on the left of the graph.
  const exposedView = exposedDock ? createParamView({ doc, el: exposedDock, side: 'left', showTip, hideTip, onFocusBack: () => canvas.focus?.() }) : null;
  // The same exposed rows in a floating window (it belongs to the page, which shows and moves it).
  const floatView = floatDock ? createParamView({ doc, el: floatDock, side: 'left', showTip, hideTip, onFocusBack: () => doc.activeElement?.blur?.() }) : null;
  let floatOn = false;
  const pins = new Map();   // instrument id -> the node ids whose parameters are pinned in the panel
  const pinsOf = () => { const s = pins.get(instId) ?? new Set(); for (const id of [...s]) if (!desc().nodes.some(n => n.id === id)) s.delete(id); pins.set(instId, s); return s; };
  const togglePin = id => { const s = pinsOf(); if (s.has(id)) s.delete(id); else s.add(id); renderNodePanel(); };
  const cursorMemo = new Map();   // the row last selected in each node's panel
  let shownNode = null;
  const clamp01 = x => Math.min(1, Math.max(0, x));

  // The panel rows of one node: each reads and writes the node's parameter, and carries the row's menu actions.
  // The rows as shown: with "hide command parameters" on, those that a CC command writes are left out.
  // A sampler node in any instrument has the sampler's command parameters, even where the instrument has no command table
  // to give them ids: they count as command parameters for hiding.
  const SAMPLER_CMD = new Set(samplerCommands.filter(c => c.node === 'sampler' && c.param).map(c => c.param));
  const shownRows = rows => rows.filter(r => !r.hidden && (!config.get('pvHideCc') || (r.cc === undefined && !r.adv)));
  // `id` is the instrument the node belongs to: the one open in the graph, or (for a meta machine's parameters) another one.
  function rowsFor(node, type, id = instId) {
    const D = () => instruments[id], G = () => D().graph;
    const tgt = speaksPortUnits(type.type) ? rangeTargetOf(G(), nodeTypes, node.id) : null;
    const unitNames = PORT_UNIT_PARAMS[type.type] ?? [];
    // An lfo wired to a parameter port runs between lo and hi in the port's units: its swing settings are put away; unwired, lo and hi are.
    const putAway = type.type === 'lfo' ? (tgt ? ['amount', 'range', 'min', 'max'] : unitNames) : [];
    return type.params.map(base => {
      const ruled = !!tgt && unitNames.includes(base.name);   // a range node's (or wired lfo's) lo and hi are in the units of the port it feeds
      const spec = ruled ? { ...base, min: tgt.min, max: tgt.max, int: tgt.int, def: portUnitDefault(type.type, base.name, tgt) } : base;
      const uType = ruled ? tgt.type : node.type, uName = ruled ? tgt.param : spec.name;
      const get = () => readLive(id, node.id, spec.name) ?? node.params?.[spec.name] ?? spec.def;
      const entry = () => D().exposed.find(e => e.node === node.id && e.param === spec.name);
      const span = spec.max - spec.min;
      const apply = v => {
        setParam(G(), node.id, spec.name, v);
        onParam(id, node.id, spec.name, v);
        dirty = true;   // the envelope drawn beside the node follows
        if (spec.name === 'position' || spec.name === 'mix' || spec.name === 'source') tableEditor?.refresh();
        if (type.editor === 'taps') tapEditor?.refresh();
        if (type.editor === 'gate') gateEditor?.refresh();
        if (type.editor === 'oscwave' && spec.name === 'wave') oscWave?.refresh();
        if (type.editor === 'specpan') specView?.refresh();
        if (type.editor === 'canyon') canyonView?.refresh();
        if (type.editor === 'drumsynth') drumView?.refresh();
        if (type.editor === 'drumsynth2') drum2View?.refresh();
        if (type.editor === 'env2' || type.editor === 'djembe') env2Editor?.refresh();
        if (type.editor === 'twin') twinEnvs.forEach(e => e.refresh());
        if (type.editor === 'hat2') hat2View?.refresh();
        if (type.editor === 'pulsar' || type.editor === 'pulsetrain') pulsarView?.refresh();
        if (type.editor === 'piano2') piano2View?.refresh();
        if (VECTOR_EDITORS.has(type.editor)) compassView?.refresh();
        if (type.editor === 'khufu') khufuView?.refresh();
        if (type.editor === 'itchan') itChanView?.refresh();
        if (type.editor === 'kaleidoscope') kalView?.refresh();
        spaceView?.refresh();
        if (type.editor === 'cardinal') cardinalView?.refresh();
        if (type.editor === 'membrane') membraneView?.refresh();
        if (type.editor === 'granular') granularView?.refresh();
        if (type.editor === 'int') intView?.refresh();
        if (type.editor === 'chord') chordView?.refresh();
        if (speaksPortUnits(type.type)) rangeView?.refresh();
        if (type.editor === 'dx' && spec.name === 'voice') dxView?.refresh();
        if (type.params.some(p => p.needs === spec.name)) paramView?.refresh();   // the rows that need this one are greyed or not
        if (entry()) exposedView?.refresh();   // repaint in place: rebuilding the dock would drop a drag that is under way
      };
      const names = choices(uType, uName);
      return {
        name: spec.name,
        hidden: putAway.includes(spec.name),
        cc: (() => { const c = (D().commands ?? []).find(k => k.node === node.id && k.param === spec.name); return c ? c.id.toString(16).toUpperCase().padStart(2, '0') : undefined; })(),   // the command that writes it from a pattern
        adv: node.type === 'sampler' && SAMPLER_CMD.has(spec.name),
        pos: () => clamp01(toPos(spec, get())),
        setPos: p => apply(toValue(spec, p)),
        display: () => display(uType, { ...spec, name: uName }, get()),
        text: () => (unitOf(uType, uName) === '%' ? String(Math.round(get() * 100)) : names ? names[Math.round(get() - spec.min)] ?? fmt(get()) : fmt(get())),
        type: text => {
          const t = String(text).trim().toLowerCase();
          const named = names?.findIndex(n => n.toLowerCase() === t);
          let v = named >= 0 ? spec.min + named : Number.parseFloat(t);
          if (!Number.isFinite(v)) return false;
          if (unitOf(uType, uName) === '%' && named === undefined) v /= 100;
          apply(Math.min(spec.max, Math.max(spec.min, spec.int ? Math.round(v) : v)));
          return true;
        },
        hex: () => { const e = entry(); return e ? hexOf(spec, e, get()) : ''; },
        // Song ticks on a time or rate slider: the value in ticks, the lines, and where a drag snaps to (see ticks.js).
        ticks: (() => {
          const kind = timeKind(node.type, spec.name);
          if (!kind || spec.int) return null;
          const log = isLog(spec);
          return {
            text: () => { const t = getTiming(); return t ? tickText(toTicks(kind, get(), t.tickMs)) : ''; },
            marks: width => { const t = getTiming(); return t && t.lines ? tickMarks({ kind, min: spec.min, max: spec.max, log, toPos: v => toPos(spec, v), tickMs: t.tickMs, perBeat: t.perBeat, width }) : []; },
            tempo: () => { const t = getTiming(); return t ? `${t.tickMs.toFixed(3)}|${t.perBeat}|${t.lines}` : ''; },
            snap: (pos, width) => { const t = getTiming(); if (!t || !t.snap || !t.lines) return pos; const m = snapTo(tickMarks({ kind, min: spec.min, max: spec.max, log, toPos: v => toPos(spec, v), tickMs: t.tickMs, perBeat: t.perBeat, width }), pos, width); return m ? m.pos : pos; },
          };
        })(),
        step: spec.int ? 1 / span : 0.005,
        big: spec.int ? Math.max(1, Math.round(span / 10)) / span : 0.05,
        fine: spec.int ? 1 / span : 0.001,
        wired: G().connections.some(([, to]) => to === `${node.id}.@${spec.name}`),
        get idle() { return !!spec.needs && !((readLive(id, node.id, spec.needs) ?? node.params?.[spec.needs] ?? type.params.find(p => p.name === spec.needs).def) > 0); },
        get exposed() { return !!entry(); },
        get bits() { return entry()?.bits ?? 8; },
        get ported() { return (node.ports ?? []).includes(spec.name); },
        hint: () => ({ title: spec.name, text: hintFor(node.type, base) + (ruled ? ` Now in the units of ${tgt.node}.${tgt.param}.` : ''), facts: factsFor(spec) }),
        reset: () => apply(spec.def),
        expose: on => { if (!D()) return; setExposed(D(), nodeTypes, node.id, spec.name, on); structure(id); renderPanel(); },
        setBits: bits => { if (!D()) return; setBits(D(), node.id, spec.name, bits); structure(id); renderPanel(); },
        port: on => { if (!D()) return; setPort(G(), nodeTypes, node.id, spec.name, on); structure(id); dirty = true; renderPanel(); },
      };
    });
  }

  function duplicateSelected() {
    if (!instId) return;
    const ids = group.size ? [...group] : selected?.kind === 'node' ? [selected.id] : [];
    if (!ids.length) return;
    try {
      const made = duplicateNodes(desc(), nodeTypes, ids);
      if (!made.length) return;
      group.clear();
      if (made.length > 1) { for (const m of made) group.add(m); selected = null; } else selected = { kind: 'node', id: made[0] };
      say(made.length > 1 ? `Duplicated ${made.length} nodes` : `Duplicated as ${made[0]}`);
      renderPanel(); structure();
    } catch (err) { say(err.message); }
  }

  // While one node is dragged: the wire it is over (it would be put into that wire on release), and whether it has
  // been dragged out of its own chain (its neighbours would then be joined up).
  function updateDrop() {
    const id = drag.ids[0], node = desc().nodes.find(n => n.id === id), type = nodeTypes[node.type];
    drag.hover = null; drag.pull = false;
    if (drag.free) { if (drag.msg !== 'free') { drag.msg = 'free'; say(`Moving ${id} only: its wires stay as they are`); } return; }   // Esc was pressed
    const ins = inputsOf(node, type);
    const kindIn = ins.length && !ins[0].startsWith('@') ? portKind(type, ins[0], node) : null, kindOut = type.outputs.length ? portKind(type, type.outputs[0], node) : null;
    if (type.master || !kindIn || !kindOut || kindIn === 'control' || kindOut === 'control') return;
    const { w, h } = nodeBox(type, node), cx = node.x + w / 2, cy = node.y + h / 2;
    const { kindOf } = resolveKinds(desc(), nodeTypes);
    let best = 16;
    desc().connections.forEach((link, i) => {
      if (link[0].split('.')[0] === id || link[1].split('.')[0] === id) return;
      const { a, b, kind } = linkEnds(desc(), nodeTypes, link, kindOf);
      if (kind !== 'audio' && kind !== 'stereo') return;
      for (let s = 0; s <= 24; s++) { const p = bezier(a, b, s / 24), d = Math.hypot(p.x - cx, p.y - cy); if (d < best) { best = d; drag.hover = i; } }
    });
    if (drag.inline && config.get('graphPullOut')) {   // far from the line between its neighbours: pulled out of the chain
      const { a, b } = drag.inline;
      const dx = b.x - a.x, dy = b.y - a.y, t = Math.min(1, Math.max(0, ((cx - a.x) * dx + (cy - a.y) * dy) / (dx * dx + dy * dy || 1)));
      drag.pull = Math.hypot(a.x + t * dx - cx, a.y + t * dy - cy) > 70;
    }
    if (drag.force) drag.pull = !!drag.inline && drag.moved;
    const msg = drag.hover !== null ? `Release to put ${id} into this wire` : drag.pull ? `Release to take ${id} out of its chain` : '';
    if (msg !== drag.msg) { drag.msg = msg; say(msg); }
  }

  function removeSelected(join = false) {
    if (!instId) return;
    const take = id => (join ? removeAndJoin(desc(), nodeTypes, id) : removeNode(desc(), nodeTypes, id));
    if (group.size) {
      try {
        for (const id of group) if (!nodeTypes[desc().nodes.find(n => n.id === id)?.type]?.master) take(id);
        pruneDef(def(), nodeTypes);
        group.clear(); selected = null;
        say(''); renderPanel(); structure();
      } catch (err) { say(err.message); }
      return;
    }
    if (!selected) return;
    try {
      if (selected.kind === 'node') {
        take(selected.id);
        pruneDef(def(), nodeTypes);
      } else {
        const [from, to] = desc().connections[selected.index];
        disconnect(desc(), from, to);
      }
      selected = null;
      say('');
      renderPanel();
      structure();
    } catch (err) {
      say(err.message);
    }
  }

  // The exposed parameters: the rows of the left dock, each named by its pattern-column label. A meta machine exposes the
  // parameters it plays (its Selections): the rows are those of the machines they belong to, named after the machine; its
  // notes, velocities and triggers have no slider, so they are left out.
  function exposedRows() {
    if (!instId) return [];
    if (def().meta) return metaRows();
    return def().exposed.flatMap(x => {
      const node = desc().nodes.find(n => n.id === x.node);
      const type = node && nodeTypes[node.type];
      const row = type && rowsFor(node, type).find(r => r.name === x.param);
      return row ? [Object.create(row, { name: { value: x.label } })] : [];
    });
  }

  function metaRows() {
    return (def().meta.columns ?? []).flatMap(spec => {
      const target = spec.role === 'param' && spec.instrument !== instId ? instruments[spec.instrument] : null;
      const x = target?.exposed?.find(e => e.node === spec.node && e.param === spec.param);
      const node = x && target.graph.nodes.find(n => n.id === x.node);
      const type = node && nodeTypes[node.type];
      const row = type && rowsFor(node, type, spec.instrument).find(r => r.name === x.param);
      return row ? [Object.create(row, { name: { value: spec.header || `${spec.instrument} · ${x.label ?? x.param}` } })] : [];
    });
  }

  const nothingExposed = () => (instId && def().meta ? 'This meta machine plays no parameters yet: add some in its Selections.' : 'Nothing exposed in this machine yet.');

  // The exposed rows of any machine, not only the one shown in the graph (a meta machine's rows are only known while it is shown).
  function exposedRowsOf(id) {
    const d = instruments[id];
    if (!d) return [];
    if (d.meta) return id === instId ? metaRows() : [];
    return d.exposed.flatMap(x => {
      const node = d.graph.nodes.find(n => n.id === x.node);
      const type = node && nodeTypes[node.type];
      const row = type && rowsFor(node, type, id).find(r => r.name === x.param);
      return row ? [Object.create(row, { name: { value: x.label } })] : [];
    });
  }

  // A parameter panel kept for one machine, in an element of the page's own (a floating window that stays until closed).
  // It is kept current like the other panels. Returns { render, refresh, release, open }.
  const machineViews = new Set();
  // `where` is the document the rows are drawn in: the page's own, or a window the panel was popped out to (its tooltips stay in the page).
  function machinePanel(id, host, where = doc) {
    const own = where === doc;
    const view = createParamView({ doc: where, el: host, side: 'left', showTip: own ? showTip : () => {}, hideTip: own ? hideTip : () => {}, onFocusBack: () => where.activeElement?.blur?.() });
    const entry = { id, host, view };
    entry.render = () => {
      if (!instruments[id]) { view.hide(); return; }
      host.classList.toggle('wide', !!instruments[id].meta);
      view.show('', exposedRowsOf(id), view.cursor, instruments[id].meta ? 'This meta machine plays no parameters yet, or is not the one shown in the graph.' : 'Nothing exposed in this machine yet.');
    };
    machineViews.add(entry);
    entry.render();
    return { render: entry.render, refresh: () => view.refresh(), release: () => { view.hide(); machineViews.delete(entry); }, get open() { return view.open; } };
  }

  // The parameters of one node of any machine, in a panel of the caller's (the picture window's Parameters tab): the same rows and the same
  // controls as the main parameter view. show(machine, node) switches it. Kept current like the others. Returns { show, refresh, release }.
  const nodeViews = new Set();
  function nodePanel(host, where) {
    const view = createParamView({ doc: where, el: host, side: 'left', showTip: () => {}, hideTip: () => {}, onFocusBack: () => where.activeElement?.blur?.() });
    const entry = { host, view, machine: null, node: null };
    entry.render = () => {
      const d = instruments[entry.machine], node = d?.graph.nodes.find(n => n.id === entry.node), type = node && nodeTypes[node.type];
      if (!type) { view.hide(); return; }
      view.show(`${node.id} · ${node.type}`, shownRows(rowsFor(node, type, entry.machine)), view.cursor, '');
    };
    nodeViews.add(entry);
    return {
      show(machine, node) { entry.machine = machine; entry.node = node; entry.render(); },
      refresh: () => view.refresh(),
      release: () => { view.hide(); nodeViews.delete(entry); },
    };
  }
  // How the map frames a machine's graph: every node (and its name above it) scaled to fit the strip with a margin all round,
  // never bigger than life. Returns the scale and where the graph's origin lands.
  const MAP_PAD = 12;
  function mapFrame(d, W, H) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const n of d.graph.nodes) {
      const { w, h } = nodeBox(nodeTypes[n.type], n);
      x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y - 12); x1 = Math.max(x1, n.x + w); y1 = Math.max(y1, n.y + h);
    }
    if (!isFinite(x0)) return { s: 1, ox: 0, oy: 0 };
    const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0);
    const s = Math.min(1, (W - 2 * MAP_PAD) / bw, (H - 2 * MAP_PAD) / bh);
    return { s, ox: (W - bw * s) / 2 - x0 * s, oy: (H - bh * s) / 2 - y0 * s };
  }
  // The node under a point of the map (the same framing as drawMap), or null.
  function nodeAtMap(machine, nodeId, x, y, W, H) {
    const d = instruments[machine];
    if (!d) return null;
    const { s, ox, oy } = mapFrame(d, W, H), gx = (x - ox) / s, gy = (y - oy) / s;
    const hit = d.graph.nodes.find(n => nodeTypes[n.type].params.length && nodeHit(n, nodeTypes[n.type], gx, gy));
    return hit?.id ?? null;
  }
  // The nodes of a machine a window can step through (the ones with parameters), in the order of the graph.
  const nodeIdsOf = machine => (instruments[machine]?.graph.nodes ?? []).filter(n => nodeTypes[n.type]?.params.length).map(n => n.id);
  // A map of a machine's graph: the nodes as small boxes and the wires between them, the whole graph fitted into the strip and the
  // given node in the accent colour. Drawn into any 2D context (the picture window's canvas).
  function drawMap(ctx, W, H, machine, nodeId, ink, accent) {
    ctx.clearRect(0, 0, W, H);
    const d = instruments[machine], node = d?.graph.nodes.find(n => n.id === nodeId);
    if (!d || !node) return;
    const { s, ox, oy } = mapFrame(d, W, H);
    ctx.save();
    ctx.translate(ox, oy); ctx.scale(s, s);
    ctx.lineWidth = 1.2 / s; ctx.globalAlpha = 0.5;
    for (const link of d.graph.connections) {
      try {
        const { a, b } = linkEnds(d.graph, nodeTypes, link);
        ctx.strokeStyle = ink; ctx.beginPath(); ctx.moveTo(a.x, a.y);
        const k = arm(a, b); ctx.bezierCurveTo(a.x + k, a.y, b.x - k, b.y, b.x, b.y); ctx.stroke();
      } catch { /* a wire to a node that is gone */ }
    }
    ctx.globalAlpha = 1; ctx.font = `${10 / s}px ui-monospace, Consolas, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';   // (names stay 10px however small the graph is drawn)
    for (const n of d.graph.nodes) {
      const t = nodeTypes[n.type], box = nodeBox(t, n), here = n.id === nodeId;
      ctx.beginPath();
      if (t.shape === 'circle' || t.shape === 'dot') ctx.arc(n.x + box.w / 2, n.y + box.h / 2, box.w / 2, 0, 2 * Math.PI);
      else ctx.roundRect(n.x, n.y, box.w, box.h, t.shape === 'rounded' ? 8 : 2);
      ctx.fillStyle = here ? accent : ink; ctx.globalAlpha = here ? 0.9 : 0.18; ctx.fill();
      if (here) { ctx.globalAlpha = 1; ctx.strokeStyle = accent; ctx.lineWidth = 2 / s; ctx.stroke(); }
      ctx.globalAlpha = here ? 1 : 0.7; ctx.fillStyle = ink; ctx.fillText(n.id, n.x + box.w / 2, n.y - 6 / s);
    }
    ctx.restore();
  }

  // The following panel (the floating window with the cursor lane's machine) can also be drawn in a window of its own; each such
  // copy follows the same machine as the panel in the page does, and is released when its window closes.
  const floatCopies = new Set();
  function floatPanel(host, where) {
    const view = createParamView({ doc: where, el: host, side: 'left', showTip: () => {}, hideTip: () => {}, onFocusBack: () => where.activeElement?.blur?.() });
    const copy = { host, view };
    floatCopies.add(copy);
    renderFloat();
    return { refresh: () => view.refresh(), release: () => { view.hide(); floatCopies.delete(copy); }, get open() { return view.open; } };
  }

  function renderFloat() {
    for (const { host, view } of floatCopies) {
      if (!instId) { view.hide(); continue; }
      host.classList.toggle('wide', !!def().meta);
      view.show('', exposedRows(), view.cursor, nothingExposed());
    }
    if (!floatView) return;
    if (!floatOn || !instId) { floatView.hide(); return; }
    floatDock.classList.toggle('wide', !!def().meta);   // a meta machine's rows are named after the machine they belong to
    floatView.show('', exposedRows(), floatView.cursor, nothingExposed());
  }

  function renderExposed() {
    renderFloat();
    for (const m of machineViews) m.render();
    for (const n of nodeViews) n.render();
    if (!exposedView) return;
    if (!instId) { exposedView.hide(); return; }
    exposedView.show('exposed', exposedRows(), exposedView.cursor, instId && def().meta ? nothingExposed() : 'Nothing exposed yet. Select a node, press Enter on a row and choose "Expose".');
  }

  const renderPanel = () => { renderNodePanel(); renderExposed(); };

  // A node's song presets: kept in the song, each with a number in 20xx that command 00 recalls from a pattern. Click one to recall it
  // (and choose it for Overwrite, Rename and the ✕); type a name and Save for a new one.
  const songPresetChoice = new Map();   // node id -> the preset chosen in its row
  function songPresetRow(node) {
    const list = songPresets.list(instId, node.id);
    if (!list.some(p => p.id === songPresetChoice.get(node.id))) songPresetChoice.delete(node.id);
    const chosen = songPresetChoice.get(node.id) ?? null;
    const tell = text => say(text);
    const act = f => { try { f(); } catch (err) { tell(err.message); } renderPanel(); dirty = true; };
    const buttons = list.map(p => {
      const b = el('button', { textContent: `${presetHex(p.id)} ${p.name}`, title: 'Click to recall it' });
      b.classList.toggle('active', p.id === chosen);
      b.addEventListener('click', () => act(() => { songPresets.recall(instId, p.id); songPresetChoice.set(node.id, p.id); tell(`Recalled ${node.id} preset ${presetHex(p.id)}.`); }));
      return b;
    });
    const name = el('input', { placeholder: 'preset name', ariaLabel: `Name for a ${node.id} preset`, size: 12, value: list.find(p => p.id === chosen)?.name ?? '' });
    name.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') saveNew.click(); });
    const saveNew = el('button', { textContent: 'Save new', title: 'Keep this node\'s settings as a new song preset' });
    saveNew.addEventListener('click', () => act(() => { const made = songPresets.save(instId, node.id, name.value.trim()); songPresetChoice.set(node.id, made); tell(`Saved ${node.id} preset ${presetHex(made)}.`); }));
    const need = () => { if (chosen === null) throw new Error('Click a preset to choose it first.'); };
    const over = el('button', { textContent: 'Overwrite', title: 'Replace the chosen preset with this node\'s settings now' });
    over.addEventListener('click', () => act(() => { need(); songPresets.overwrite(instId, chosen); tell('Replaced the preset with the current settings.'); }));
    const rename = el('button', { textContent: 'Rename', title: 'Give the chosen preset the name in the box' });
    rename.addEventListener('click', () => act(() => { need(); songPresets.rename(instId, chosen, name.value); tell('Renamed.'); }));
    let armed = false;   // the ✕ asks once: a second click removes
    const remove = el('button', { textContent: '✕', title: 'Remove the chosen preset (click twice); the others keep their numbers' });
    remove.addEventListener('click', () => {
      if (chosen === null) { tell('Click a preset to choose it first.'); return; }
      if (!armed) { armed = true; remove.textContent = 'sure?'; return; }
      act(() => { songPresets.remove(instId, chosen); songPresetChoice.delete(node.id); tell('Removed the preset; the others keep their numbers.'); });
    });
    return el('div', { className: 'prow songpresets' }, el('span', { className: 'sp-label', textContent: `${node.id} presets` }),
      ...(buttons.length ? buttons : [el('span', { className: 'sp-none', textContent: 'none yet' })]), name, saveNew, over, rename, remove);
  }

  function renderNodePanel() {
    const node = selected?.kind === 'node' ? desc().nodes.find(n => n.id === selected.id) : null;
    const pinnedList = (skip = null) => (instId ? [...pinsOf()] : []).filter(id => id !== skip).flatMap(id => {
      const n = desc().nodes.find(x => x.id === id), t = n && nodeTypes[n.type];
      return t ? [{ title: `${n.id} · ${n.type}`, rows: shownRows(rowsFor(n, t)), unpin: () => togglePin(id) }] : [];
    });
    if (!node) {
      if (paramView) {
        if (shownNode) cursorMemo.set(shownNode, paramView.cursor);
        shownNode = null;
        const list = pinnedList();
        if (list.length) paramView.show('', [], 0, '', null, list); else paramView.hide();
      }
      toolsEl?.replaceChildren(); itChanView = null;
      panel.replaceChildren(el('p', {}, instId ? 'Click a node to edit its parameters.' : 'No instrument.'));
      return;
    }
    const type = nodeTypes[node.type];
    if (paramView) {
      if (shownNode && shownNode !== node.id) cursorMemo.set(shownNode, paramView.cursor);
      paramView.show(`${node.id} · ${node.type}`, shownRows(rowsFor(node, type)), shownNode === node.id ? paramView.cursor : cursorMemo.get(node.id) ?? 0, '', { on: pinsOf().has(node.id), toggle: () => togglePin(node.id), help: () => onHelp(node.type), cc: def()?.commands?.length || node.type === 'sampler' ? { hidden: config.get('pvHideCc'), toggle: () => { config.set('pvHideCc', !config.get('pvHideCc')); renderPanel(); } } : null }, pinnedList(node.id));
      shownNode = node.id;
    }
    const items = [];
    if (node.type === 'bild') {   // a bild node's patch is edited in its popup (double-clicking the node opens it too)
      const open = el('button', { type: 'button', textContent: 'Edit patch' });
      open.addEventListener('click', () => onEditBild(instId, node.id));
      items.push(el('div', { className: 'pv-row' }, open));
    }
    // The views (the pictures and editors of a node) are marked, and end up side by side in one strip (see stripped() below and
    // .subui-strip in index.html). The rows of controls stay one to a line.
    const sub = view => { view.classList?.add('subui'); return view; };
    if (type.instrumentSource) {   // which instrument this node listens to; the ones that would make a loop are not offered
      const options = eligibleSources(instruments, instId).filter(id => id !== instId);
      const pick = el('select', { ariaLabel: 'Instrument to listen to' }, el('option', { value: '', textContent: '(none)' }), ...options.map(id => el('option', { value: id, textContent: id })));
      pick.value = options.includes(node.source) ? node.source : '';
      pick.addEventListener('change', () => {
        if (pick.value !== node.source) delete node.parts;   // a new source starts with all of what it plays
        if (pick.value) node.source = pick.value; else delete node.source;
        structure();
        renderNodePanel();
        dirty = true;
      });
      items.splice(1, 0, el('div', { className: 'prow' }, el('span', { textContent: 'listens to' }), pick),
        el('p', { className: 'help' }, 'Instruments that already listen to this one are not offered: an instrument cannot hear itself, not even by way of others.'));
      const played = node.type === 'sidechain' && node.source ? playedBy(instruments[node.source], node.source) : [];
      if (played.length) {   // a meta machine has no sound of its own: this node hears the machines it plays, added together
        const heard = new Set(node.parts ?? played);
        const boxes = played.map(id => {
          const box = el('input', { type: 'checkbox', checked: heard.has(id), ariaLabel: `Hear ${id}` });
          box.addEventListener('change', () => {
            if (box.checked) heard.add(id); else heard.delete(id);
            setParts(instruments, instId, node.id, [...heard]);
            structure();
            renderNodePanel();
          });
          return el('label', { className: 'prow' }, box, el('span', { textContent: id }));
        });
        items.splice(3, 0, el('p', { className: 'help' }, `${node.source} is a meta machine: this node hears the machines it plays, added together. Untick the ones to leave out.`), ...boxes);
      }
    }
    if (type.editor === 'curve') {   // a drawable transfer curve, kept on the node and sent live
      const editor = createCurveEditor({
        doc, points: node.data?.curve,
        onChange: points => {
          node.data = { ...node.data, curve: points };
          onData(instId, node.id, { type: 'curve', points });
        },
      });
      items.splice(1, 0, sub(editor.el));
    }
    if (type.editor === 'spectrum') {   // drawable harmonic levels, kept on the node and sent live
      const editor = createSpectrumEditor({
        doc, points: node.data?.spectrum,
        onChange: points => {
          node.data = { ...node.data, spectrum: points };
          onData(instId, node.id, { type: 'spectrum', points });
        },
      });
      items.splice(1, 0, sub(editor.el));
    }
    if (type.editor === 'wave') {   // one drawable single-cycle waveform per operator, kept on the node and sent live
      const editor = createWaveEditor({
        doc, waves: node.data?.waves,
        onChange: waves => {
          node.data = { ...node.data, waves };
          onData(instId, node.id, { type: 'waves', points: waves });
        },
      });
      items.splice(1, 0, sub(editor.el));
    }
    oscWave = null;
    if (type.editor === 'oscwave') {   // one drawable single-cycle wave, kept on the node and sent live
      oscWave = createOscWaveEditor({
        doc, points: node.data?.wave,
        getWave: () => Math.round(readLive(instId, node.id, 'wave') ?? node.params?.wave ?? 0),
        onChange: points => {
          node.data = { ...node.data, wave: points };
          onData(instId, node.id, { type: 'wave', points });
        },
      });
      items.splice(1, 0, sub(oscWave.el));
    }
    gateEditor = null;
    if (type.editor === 'gate') {   // the step levels, kept on the node and sent live
      gateEditor = createGateEditor({
        doc, points: node.data?.gate,
        getParam: name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0,
        onChange: points => {
          node.data = { ...node.data, gate: points };
          onData(instId, node.id, { type: 'gate', points });
        },
      });
      items.splice(1, 0, sub(gateEditor.el));
    }
    if (type.editor === 'genexpr') {   // the code of a GenExpr node, kept on the node and sent live; its Params move the knobs
      const code = createGenexprEditor({
        doc, code: node.data?.code, ...(type.code ? { options: { tracks: type.code.tracks }, templates: type.code.templates, fallback: type.code.templates[0].code } : {}),
        setKnob: (i, value) => { const name = `p${i + 1}`; setParam(desc(), node.id, name, value); onParam(instId, node.id, name, value); paramView?.refresh(); },
        onChange: text => { node.data = { ...node.data, code: text }; onData(instId, node.id, { type: 'code', text }); },
      });
      items.splice(1, 0, sub(code.el));
    }
    dxView = null; overDx = false;
    if (type.editor === 'dx') {   // a DX7 bank on the node, sent live; the voice parameter picks from it
      const voiceParam = () => Math.round(readLive(instId, node.id, 'voice') ?? node.params?.voice ?? 0);
      dxView = createDxView({
        doc, bank: node.data?.bank, say,
        getVoice: voiceParam,
        setVoice: i => { setParam(desc(), node.id, 'voice', i); onParam(instId, node.id, 'voice', i); paramView?.refresh(); dxView?.refresh(); },
        getParam: name => Math.round(readLive(instId, node.id, name) ?? node.params?.[name] ?? 0),
        setParamValue: (name, value) => { setParam(desc(), node.id, name, value); onParam(instId, node.id, name, value); paramView?.refresh(); },
        onBank: points => { node.data = { ...node.data, bank: points }; onData(instId, node.id, { type: 'bank', points }); },
      });
      dxView.el.addEventListener('mouseenter', () => { overDx = true; });
      dxView.el.addEventListener('mouseleave', () => { overDx = false; });
      dxView.el.classList.add('fill');
      items.splice(1, 0, sub(dxView.el));
    }
    specView = null;
    if (type.editor === 'specpan') {   // the pan of each band against frequency, drawn from the parameters
      specView = createSpecPanView({ doc, getParam: name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0 });
      items.splice(1, 0, sub(specView.el));
    }
    cardinalView = null;
    if (type.editor === 'cardinal') {   // the oscillators, filter, envelopes and LFOs, drawn from the parameters
      cardinalView = createCardinalView({ doc, getParam: name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(q => q.name === name)?.def ?? 0 });
      items.splice(1, 0, sub(cardinalView.el));
    }
    membraneView = null;
    if (type.editor === 'membrane') {   // the head and its modes, drawn from the parameters
      membraneView = createMembraneView({ doc, getParam: name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(q => q.name === name)?.def ?? 0 });
      items.splice(1, 0, sub(membraneView.el));
    }
    granularView = null;
    if (type.editor === 'granular') {   // the sample the grains are cut from, the grains and the cloud, drawn from the parameters
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(q => q.name === name)?.def ?? 0;
      granularView = createGranularView({
        doc, getParam: param,
        getSample: () => { const cur = def().samples?.[node.id], list = Array.isArray(cur) ? cur : cur === undefined ? [] : [cur]; const id = list[Math.round(param('sample'))]; return id === undefined ? null : getSample(id); },
      });
      items.splice(1, 0, sub(granularView.el));
    }
    // The memory slots of a node's drawings, kept in node.data.memory[slot] and saved with the song
    const memoryOf = slot => ({
      get: () => node.data?.memory?.[slot],
      set: list => { node.data = { ...node.data, memory: { ...node.data?.memory, [slot]: list } }; onData(instId, node.id, { type: 'memory', slot }); },
    });
    env2Editor = null;
    if (type.editor === 'env2') {   // one drawn envelope, kept on the node and sent live
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      env2Editor = createBezierEditor({
        doc, title: 'ENVELOPE', color: 'hsl(35 85% 55%)', points: node.data?.env?.main, fallback: DEFAULT_ENV2, firstHandle: true, knot: true, memory: memoryOf('main'),
        getMs: () => param('time'), labels: () => [`${Math.round(param('amount') * 100) / 100}`, '0'],
        onChange: points => {
          node.data = { ...node.data, env: { ...node.data?.env, main: points } };
          onData(instId, node.id, { type: 'env', slot: 'main', points });
        },
      });
      items.splice(1, 0, sub(env2Editor.el));
    }
    if (type.editor === 'djembe') {   // the drawn pitch on top of the head's own, kept on the node and sent live
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      env2Editor = createBezierEditor({
        doc, title: 'PITCH', color: 'hsl(35 85% 55%)', points: node.data?.env?.pitch, fallback: FLAT_PITCH, memory: memoryOf('pitch'), presets: DJEMBE_PITCH_PRESETS,
        getMs: () => param('drawms'), labels: () => [`+${Math.round(param('draw'))} st`, `-${Math.round(param('draw'))} st`],
        onChange: points => {
          node.data = { ...node.data, env: { ...node.data?.env, pitch: points } };
          onData(instId, node.id, { type: 'env', slot: 'pitch', points });
        },
      });
      items.splice(1, 0, sub(env2Editor.el));
    }
    drum2View = null;
    if (type.editor === 'drumsynth2') {   // three drawn envelopes, kept on the node and sent live, and the composed hit
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      drum2View = createDrum2View({
        doc, memoryOf, getParam: param, env: node.data?.env ?? {},
        getClickSample: () => { const cur = def().samples?.[node.id], list = Array.isArray(cur) ? cur : cur === undefined ? [] : [cur]; const id = list[Math.round(param('clickSample'))]; return id === undefined ? null : getSample(id); },
        onChange: (slot, points) => {
          node.data = { ...node.data, env: { ...node.data?.env, [slot]: points } };
          onData(instId, node.id, { type: 'env', slot, points });
        },
      });
      items.splice(1, 0, sub(drum2View.el));
    }
    spaceView = null;
    const SPACE = { reflect: createReflectView, headpan: createHeadView, haas: createHaasView, tapdelay: createTapDelayView, ringmod: createRingView, sympathy: createSympathyView, notepan: createNotePanView, filterpro: createFilterProView, twin: createTwinView, pogue: createPogueView, rotary: createRotaryView, ensemble: createEnsembleView };
    if (SPACE[type.editor]) {   // the plan of the room, the head, the delay pulses, the sidebands or the strings, each live with its parameters
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      spaceView = SPACE[type.editor]({
        doc, getParam: param,
        setParam: (name, value) => { setParam(desc(), node.id, name, value); onParam(instId, node.id, name, value); paramView?.refresh(); },
        watch: () => onData(instId, node.id, { type: 'watch' }),
      });
      spaceView.nodeId = node.id;
      items.splice(1, 0, sub(spaceView.el));
    }
    twinEnvs = [];
    if (type.editor === 'twin') {   // its two drawn envelopes, side by side after the response picture, kept on the node and sent live
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      [['a', 'ENVELOPE 1', 'hsl(175 60% 52%)', 'time1'], ['b', 'ENVELOPE 2', 'hsl(40 95% 62%)', 'time2']].forEach(([slot, title, color, time], k) => {
        const editor = createBezierEditor({
          doc, title, color, points: node.data?.env?.[slot], fallback: DEFAULT_ENV2, firstHandle: true, knot: true, memory: memoryOf(slot),
          getMs: () => param(time), labels: () => ['up', '0'],
          onChange: points => {
            node.data = { ...node.data, env: { ...node.data?.env, [slot]: points } };
            onData(instId, node.id, { type: 'env', slot, points });
          },
        });
        twinEnvs.push(editor);
        items.splice(2 + k, 0, sub(editor.el));
      });
    }
    kalView = null;
    if (type.editor === 'kaleidoscope') {   // the live spectrum with the band to drag, and the arrayed result
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      kalView = createKaleidoscopeView({
        doc, getParam: param,
        setParam: (name, value) => { setParam(desc(), node.id, name, value); onParam(instId, node.id, name, value); paramView?.refresh(); },
        watch: () => onData(instId, node.id, { type: 'watch' }),
      });
      kalView.nodeId = node.id;
      items.splice(1, 0, sub(kalView.el));
    }
    hat2View = null;
    if (type.editor === 'hat2') {   // the volume drawings of the closed and the open hat, kept on the node and sent live
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      hat2View = createHat2View({
        doc, memoryOf, getParam: param, env: node.data?.env ?? {},
        onChange: (slot, points) => {
          node.data = { ...node.data, env: { ...node.data?.env, [slot]: points } };
          onData(instId, node.id, { type: 'env', slot, points });
        },
      });
      items.splice(1, 0, sub(hat2View.el));
    }
    piano2View = null;
    if (type.editor === 'piano2') {   // the curve laid on the wave and its fade over a note, kept on the node and sent live
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      piano2View = createPiano2View({
        doc, memoryOf, getParam: param, env: node.data?.env ?? {},
        onChange: (slot, points) => {
          node.data = { ...node.data, env: { ...node.data?.env, [slot]: points } };
          onData(instId, node.id, { type: 'env', slot, points });
        },
      });
      items.splice(1, 0, sub(piano2View.el));
    }
    pulsarView = null;
    if (type.editor === 'pulsar' || type.editor === 'pulsetrain') {   // the pulse train, the window over each pulsaret and (the synth) the formant sweep
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      pulsarView = createPulsarView({
        doc, memoryOf, getParam: param, env: node.data?.env ?? {}, sweep: type.editor === 'pulsar',
        onChange: (slot, points) => {
          node.data = { ...node.data, env: { ...node.data?.env, [slot]: points } };
          onData(instId, node.id, { type: 'env', slot, points });
        },
      });
      items.splice(1, 0, sub(pulsarView.el));
    }
    khufuView = null;
    if (type.editor === 'khufu') {   // the registers, and the amplitude drawing, kept on the node and sent live
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      khufuView = createKhufuView({
        doc, memoryOf, getParam: param, env: node.data?.env ?? {},
        onChange: (slot, points) => {
          node.data = { ...node.data, env: { ...node.data?.env, [slot]: points } };
          onData(instId, node.id, { type: 'env', slot, points });
        },
      });
      items.splice(1, 0, sub(khufuView.el));
    }
    itChanView = null;
    if (type.editor === 'itchan') {   // the samples as proxies of the bank's, and the instruments' envelopes: kept on the node and sent live
      const list = () => { const cur = def().samples?.[node.id]; return Array.isArray(cur) ? cur : cur === undefined ? [] : [cur]; };
      itChanView = createItChanView({
        doc, getTiming, getData: () => node.data ?? {}, getSampleIds: list, getSample, isIt3: () => node.data?.it3 === true, watch: () => onData(instId, node.id, { type: 'watch' }),
        setData: next => {
          node.data = next;
          onData(instId, node.id, { type: 'ins', ins: next.ins });
          onData(instId, node.id, { type: 'smp', smp: next.smp });
        },
      });
      items.splice(1, 0, sub(itChanView.el));
    }
    compassView = null;
    if (VECTOR_EDITORS.has(type.editor)) {   // the diamond and its path, the wave sequences and the two drawings: kept on the node and sent live
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      compassView = createCompassView({
        doc, memoryOf, kind: type.editor, data: node.data ?? {}, getParam: param,
        setParam: (name, value) => { setParam(desc(), node.id, name, value); onParam(instId, node.id, name, value); paramView?.refresh(); },
        onData: (kind, value) => {
          if (kind.startsWith('env.')) {
            const slot = kind.slice(4);
            node.data = { ...node.data, env: { ...node.data?.env, [slot]: value } };
            onData(instId, node.id, { type: 'env', slot, points: value });
          } else {
            node.data = { ...node.data, [kind]: value };
            onData(instId, node.id, { type: kind, points: value });
          }
        },
      });
      items.splice(1, 0, sub(compassView.el));
    }
    drumView = null;
    if (type.editor === 'drumsynth') {   // the envelopes, the click and the composed note, drawn from the parameters and the click sample
      const param = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      drumView = createDrumView({
        doc, getParam: param,
        getClickSample: () => { const cur = def().samples?.[node.id], list = Array.isArray(cur) ? cur : cur === undefined ? [] : [cur]; const id = list[Math.round(param('clickSample'))]; return id === undefined ? null : getSample(id); },
      });
      items.splice(1, 0, sub(drumView.el));
    }
    rangeView = null;
    if (node.type === 'range' || (node.type === 'lfo' && rangeTargetOf(desc(), nodeTypes, node.id))) {   // the port it feeds and the stretch of its span in use
      const target = () => rangeTargetOf(desc(), nodeTypes, node.id);
      rangeView = createRangeView({
        doc, getTarget: target,
        getParam: name => readLive(instId, node.id, name) ?? node.params?.[name] ?? portUnitDefault(node.type, name, target()) ?? type.params.find(q => q.name === name)?.def ?? 0,
        getLive: node.type === 'lfo' ? () => { const t = target(); return t ? readLive(instId, t.node, t.param) : undefined; } : null,   // where the wave has the port now
      });
      items.splice(1, 0, sub(rangeView.el));
    }
    intView = null;
    if (type.editor === 'int') {   // a number box with - and + buttons
      const spec = type.params[0];
      intView = createIntView({
        doc, min: spec.min, max: spec.max,
        get: () => readLive(instId, node.id, 'value') ?? node.params?.value ?? spec.def,
        set: v => { setParam(desc(), node.id, 'value', v); onParam(instId, node.id, 'value', v); paramView?.refresh(); exposedView?.refresh(); dirty = true; },
      });
      items.splice(1, 0, sub(intView.el));
    }
    chordView = null;
    if (type.editor === 'chord') {   // the 256 chord names, kept on the node and sent live
      const live = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(q => q.name === name)?.def ?? 0;
      chordView = createChordView({
        doc,
        get: i => node.data?.chords?.[i.toString(16).toUpperCase().padStart(2, '0')],
        set: (i, text) => {
          const slots = { ...node.data?.chords };
          const key = i.toString(16).toUpperCase().padStart(2, '0');
          if (text) slots[key] = text; else delete slots[key];
          node.data = { ...node.data, chords: slots };
          onData(instId, node.id, { type: 'chords', points: slots });
        },
        current: () => Math.round(live('chord')),
        octave: () => Math.round(live('octave')),
      });
      items.splice(1, 0, sub(chordView.el));
    }
    canyonView = null;
    if (type.editor === 'canyon') {   // the four delay lines and their echoes against the ticks, drawn from the parameters
      canyonView = createCanyonView({ doc, getTiming, getParam: name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0 });
      items.splice(1, 0, sub(canyonView.el));
    }
    tapEditor = null;
    if (type.editor === 'taps') {   // the taps of a Shiva delay, kept on the node and sent live
      tapEditor = createTapEditor({
        doc, points: node.data?.taps,
        getParam: name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0,
        onChange: points => {
          node.data = { ...node.data, taps: points };
          onData(instId, node.id, { type: 'taps', points });
        },
      });
      items.splice(1, 0, sub(tapEditor.el));
    }
    tableEditor = null;
    if (type.editor === 'wavetable') {   // the table and the A / B waves, kept on the node and sent live
      tableEditor = createWavetableEditor({
        doc, data: node.data, getSampleIds, getSample,
        getParam: name => node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0,
        onChange: (kind, points) => {
          node.data = { ...node.data };
          if (points === null) delete node.data[kind]; else node.data[kind] = points;
          if (kind !== 'meta') onData(instId, node.id, { type: kind, points });
          else if (!node.data.meta) delete node.data.meta;
        },
      });
      items.splice(1, 0, sub(tableEditor.el));
    }
    if (nodeTypes[node.type]?.samples) {   // the samples this node plays: a list, picked from a pattern by the Smp column (00 is the first)
      const cur = def().samples?.[node.id];
      const list = Array.isArray(cur) ? [...cur] : cur === undefined ? [] : [cur];
      const save = next => {
        def().samples = { ...def().samples, [node.id]: next.length === 1 ? next[0] : next };
        structure();
        renderNodePanel();   // the list changed length
      };
      const rows = list.map((sampleId, i) => {
        const picker = el('select', {}, ...getSampleIds().map(id => el('option', { value: id, textContent: id })));
        picker.value = sampleId;
        picker.addEventListener('change', () => save(list.map((v, k) => (k === i ? picker.value : v))));
        const parts = [el('span', { textContent: `sample ${i.toString(16).toUpperCase().padStart(2, '0')}` }), picker];
        if (list.length > 1) {
          const remove = el('button', { textContent: '✕', title: 'Remove this sample from the list' });
          remove.addEventListener('click', () => save(list.filter((_, k) => k !== i)));
          parts.push(remove);
        }
        return el('div', { className: 'prow' }, ...parts);
      });
      const add = el('button', { textContent: 'Add sample', title: 'Add another sample to the list, to play with the Smp column' });
      add.addEventListener('click', () => { if (getSampleIds().length) save([...list, getSampleIds()[0]]); });
      items.splice(1, 0, ...rows, add);
    }
    if (!type.master && type.params.length) {   // presets: the ones the node type ships, and the ones you saved for it
      const live = name => readLive(instId, node.id, name);
      const pick = el('select', { ariaLabel: 'Node preset' });
      const fill = chosen => {
        const f = factoryPresets(type), u = userPresets(node.type);
        pick.replaceChildren(el('option', { value: '', textContent: '(preset list)' }),
          ...(f.length ? [el('optgroup', { label: 'factory' }, ...f.map(x => el('option', { value: `f:${x.name}`, textContent: x.name })))] : []),
          ...(u.length ? [el('optgroup', { label: 'yours' }, ...u.map(x => el('option', { value: `u:${x.name}`, textContent: x.name })))] : []));
        pick.value = chosen ?? '';
      };
      fill();
      pick.addEventListener('change', () => {
        const [kind, ...rest] = pick.value.split(':'), name = rest.join(':');
        const preset = kind === 'f' ? factoryPresets(type).find(x => x.name === name) : kind === 'u' ? userPresets(node.type).find(x => x.name === name) : null;
        if (!preset) return;
        for (const [k, v] of valuesOf(preset, type)) { setParam(desc(), node.id, k, v); onParam(instId, node.id, k, v); }
        for (const k of DATA_KEYS) if (preset.data?.[k]) { node.data = { ...node.data, [k]: [...preset.data[k]] }; onData(instId, node.id, { type: k, points: [...preset.data[k]] }); }
        dirty = true; renderPanel();
      });
      const name = el('input', { placeholder: 'save as…', ariaLabel: 'Name for a new preset', size: 12 });
      const save = el('button', { textContent: 'Save', title: 'Keep this node\'s settings as a preset for every node of this type (kept in this browser)' });
      save.addEventListener('click', () => {
        const n = name.value.trim(); if (!n) return;
        if (saveUserPreset(node.type, capture(node, type, n, live))) { name.value = ''; fill(`u:${n}`); say(`Saved the preset "${n}".`); } else say('The browser would not keep the preset.');
      });
      const drop = el('button', { textContent: '✕', title: 'Delete the chosen preset of yours' });
      drop.addEventListener('click', () => { if (pick.value.startsWith('u:')) { deleteUserPreset(node.type, pick.value.slice(2)); fill(); } });
      // the song preset row of this node, on or off (on by default for the big generators)
      const rowOn = el('input', { type: 'checkbox', checked: presetRowShown(node, type), ariaLabel: 'Song presets row' });
      rowOn.addEventListener('change', () => { setPresetRow(node, type, rowOn.checked); renderPanel(); dirty = true; });
      const rowToggle = el('label', { className: 'pr-toggle', title: 'Show this node\'s song presets: kept in the song, recalled from a pattern with 00 and the number (20xx)' }, rowOn, el('span', { textContent: 'song presets' }));
      items.unshift(el('div', { className: 'prow presets' }, el('span', { textContent: 'selected node preset' }), pick, drop, name, save, ...(songPresets ? [rowToggle] : [])));   // (no song presets in a bild patch: the bild node's are the instrument's)
      if (songPresets && presetRowShown(node, type)) items.splice(1, 0, songPresetRow(node));
    }
    // the preset row and the duplicate and delete buttons live in the bar above the graph, next to Add node
    const tool = x => x.classList?.contains('presets') || x.classList?.contains('tool');
    // The rows of controls stack as they always did; the views go into one strip, side by side, which scrolls sideways (with its own bar)
    // when they are wider than the panel, as a chain of devices does in a DAW. One rule for every node: a new picture is just one more
    // view in the strip.
    // The strip's own scroll bar, thin and above it, drawn only while something is cut off (the native one is hidden): drag the thumb,
    // click the track to move a page, or use the wheel or a trackpad on the strip as usual.
    const scrollable = strip => {
      const thumb = el('div', { className: 'subui-thumb' }), bar = el('div', { className: 'subui-bar' }, thumb);
      const wrap = el('div', { className: 'subui-scroll' }, bar, strip);
      const update = () => {
        const { scrollWidth, clientWidth, scrollLeft } = strip, over = scrollWidth - clientWidth > 1;
        bar.hidden = !over;
        if (!over) return;
        thumb.style.width = `${clientWidth / scrollWidth * 100}%`; thumb.style.left = `${scrollLeft / scrollWidth * 100}%`;
      };
      let grab = null;
      bar.addEventListener('pointerdown', e => {
        const track = bar.getBoundingClientRect(), at = (e.clientX - track.left) / (track.width || 1) * strip.scrollWidth;
        const left = strip.scrollLeft;
        if (at >= left && at <= left + strip.clientWidth) grab = { x: e.clientX, left, ratio: strip.scrollWidth / (track.width || 1) };   // on the thumb: drag it
        else strip.scrollLeft = at - strip.clientWidth / 2;   // off it: that spot to the middle
        bar.setPointerCapture?.(e.pointerId); e.preventDefault();
      });
      bar.addEventListener('pointermove', e => { if (grab) strip.scrollLeft = grab.left + (e.clientX - grab.x) * grab.ratio; });
      const release = () => { grab = null; };
      bar.addEventListener('pointerup', release); bar.addEventListener('pointercancel', release);
      strip.addEventListener('scroll', update);
      if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(strip);
      requestAnimationFrame?.(update);
      return wrap;
    };
    const stripped = list => {
      const out = [], views = list.filter(x => x.classList?.contains('subui'));
      let placed = false;
      for (const x of list) {
        if (!views.includes(x)) { out.push(x); continue; }
        if (!placed) { placed = true; out.push(scrollable(el('div', { className: 'subui-strip' }, ...views))); }
      }
      return out;
    };
    if (toolsEl) { toolsEl.replaceChildren(...items.filter(tool)); panel.replaceChildren(...stripped(items.filter(x => !tool(x)))); } else panel.replaceChildren(...stripped(items));
  }

  // ---- mouse and keyboard ----
  // For a node that sits in a chain (something into its first input, something out of its first output): where its
  // neighbours' ports are, so that dragging it away from the line between them can be told.
  function inlineOf(node) {
    const type = nodeTypes[node.type], ins = inputsOf(node, type);
    if (type.master || !ins.length || !type.outputs.length) return null;
    const inn = `${node.id}.${ins[0]}`, out = `${node.id}.${type.outputs[0]}`;
    const f = desc().connections.find(([, t]) => t === inn), t = desc().connections.find(([from]) => from === out);
    if (!f || !t) return null;
    return { a: linkEnds(desc(), nodeTypes, [f[0], inn]).a, b: linkEnds(desc(), nodeTypes, [out, t[1]]).b };
  }

  // ---- port hover, and picking a wire up by its end ----
  // The port under the mouse pulses; with several wires on it, Tab chooses which one is lit (the one that a click on the port picks up).
  let hoverPort = null, pickWire = 0;
  const wiresAt = h => (h ? desc().connections.map((c, i) => [c, i]).filter(([c]) => c[h.side === 'in' ? 1 : 0] === `${h.node}.${h.port}`).map(([, i]) => i) : []);
  const litWire = () => { const ws = wiresAt(hoverPort); return ws.length ? ws[pickWire % ws.length] : -1; };
  // A small tip with the port's name and what it carries, after the mouse has rested on a port for half a second (the status line says
  // the same at once, but a parameter port in the strip under a tile has no label of its own).
  let portTip = null, portTipTimer = 0;
  const hidePortTip = () => { clearTimeout(portTipTimer); if (portTip) { portTip.remove(); portTip = null; } };
  function armPortTip(p) {
    hidePortTip();
    if (!p || drag) return;
    portTipTimer = setTimeout(() => {
      const node = desc()?.nodes.find(n => n.id === p.node); if (!node) return;
      const type = nodeTypes[node.type], at = portPos(node, type, p.side, p.side === 'in' ? inputsOf(node, type).indexOf(p.port) : type.outputs.indexOf(p.port));
      const { kindOf } = resolveKinds(desc(), nodeTypes), box = canvas.getBoundingClientRect();
      portTip = doc.createElement('div');
      portTip.className = 'port-tip';
      portTip.textContent = `${p.port.startsWith('@') ? `${p.port.slice(1)} (parameter)` : p.port} · ${p.side === 'in' ? 'in' : 'out'} · ${KIND_TEXT[kindOf(node, p.port)].split(':')[0]}`;
      doc.body.append(portTip);
      portTip.style.left = `${box.left + at.x + 10}px`; portTip.style.top = `${box.top + at.y + 12}px`;
    }, 500);
  }
  function setHover(e) {
    if (!def()) return null;   // an empty song has no instrument to hover over
    const h = hitTest(desc(), nodeTypes, e.offsetX, e.offsetY), p = h?.kind === 'port' ? h : null;
    const overNode = h?.kind === 'node' ? h.id : h?.kind === 'port' ? h.node : null;
    if (overNode !== hoverNode) { hoverNode = overNode; dirty = true; }
    const same = p && hoverPort && p.node === hoverPort.node && p.port === hoverPort.port && p.side === hoverPort.side;
    if (!same) { hoverPort = p; pickWire = 0; dirty = true; armPortTip(p); if (p && (!doc.activeElement || doc.activeElement === doc.body)) canvas.focus?.(); }
    return h;
  }
  const portRef = (ref, side) => { const [id, port] = ref.split('.'), node = desc().nodes.find(n => n.id === id), type = nodeTypes[node.type]; return portPos(node, type, side, side === 'out' ? type.outputs.indexOf(port) : inputsOf(node, type).indexOf(port)); };
  function dropWire(d, restore) {   // puts a picked-up wire back (or, restore false, leaves it removed)
    if (d.started && restore) { try { connect(desc(), nodeTypes, d.link[0], d.link[1]); } catch {} }
    if (d.started) structure();
  }

  // ---- messages: pressing the text types into it, the marker folds it, the line at its left drags it ----
  let msgEdit = null;   // { id, box }: the message being typed into and the text box laid over it
  const endMsgEdit = () => {
    if (!msgEdit) return;
    const { box } = msgEdit;
    msgEdit = null;
    box.remove();
    canvas.focus?.();
    dirty = true;
    setTimeout(commit, 0);   // the whole edit is one undo step
  };
  const beginMsgEdit = id => {
    const node = desc().nodes.find(n => n.id === id);
    if (!node || !doc.createElement) return;
    endMsgEdit();
    if (!msgOpen(node)) node.data = { ...node.data, open: true };
    const box = doc.createElement('textarea');
    msgEdit = { id, box };
    const place = () => {
      const { w, h } = msgBox(node), r = canvas.getBoundingClientRect?.() ?? { left: 0, top: 0 };
      Object.assign(box.style, {
        position: 'fixed', left: `${r.left + node.x + MSG_INDENT}px`, top: `${r.top + node.y + 4}px`, width: `${w - MSG_INDENT - MSG_RIGHT + 8}px`, height: `${h - 8}px`,
        margin: '0', padding: '0', border: '0', outline: 'none', resize: 'none', overflow: 'hidden', background: 'transparent', color: 'inherit',
        font: `12px/${MSG_LINE}px ui-monospace, Consolas, monospace`, whiteSpace: 'pre-wrap', zIndex: '50',
      });
    };
    box.value = msgText(node);
    box.spellcheck = false;
    place();
    box.addEventListener('input', () => { node.data = { ...node.data, text: box.value }; place(); dirty = true; });
    box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); endMsgEdit(); } });
    box.addEventListener('keyup', e => e.stopPropagation());
    box.addEventListener('blur', () => { if (msgEdit?.box === box) endMsgEdit(); });
    doc.body.appendChild(box);
    box.focus();
    dirty = true;
  };
  const inRect = (r, lx, ly) => lx >= r.x - 2 && lx <= r.x + r.size + 2 && ly >= r.y - 2 && ly <= r.y + r.size + 2;
  function msgMouse(id, x, y, e) {
    const node = desc().nodes.find(n => n.id === id), { w } = msgBox(node), lx = x - node.x, ly = y - node.y;
    if (lx < MSG_INDENT - 4) return false;   // the handle: picked and dragged like any node
    e.preventDefault?.();
    selected = { kind: 'node', id };
    group.clear();
    if (inRect(msgFoldRect(w), lx, ly)) { endMsgEdit(); node.data = { ...node.data, open: !msgOpen(node) }; dirty = true; renderPanel(); commit(); return true; }
    if (inRect(msgTickRect(w), lx, ly)) { node.data = { ...node.data, fill: !msgFilled(node) }; dirty = true; commit(); return true; }   // the tickbox: only the tint
    beginMsgEdit(id);
    renderPanel();
    return true;
  }

  canvas.addEventListener('mousedown', e => {
    hidePortTip();
    if (!instId) return;
    canvas.focus?.();
    const x = e.offsetX, y = e.offsetY;
    if (e.button === 1) {   // middle button: pan the whole graph
      e.preventDefault?.();
      drag = { kind: 'pan', x, y };
      return;
    }
    if (e.button === 0 && scopeClick(x, y)) return;
    const handle = e.button === 0 ? responseHandleAt(x, y) : null;
    if (handle) { drag = { kind: 'response', handle, x, y }; canvas.style.cursor = 'grabbing'; return; }
    const hit = hitTest(desc(), nodeTypes, x, y);
    say('');
    if (hit?.kind === 'node' && e.button === 0 && !e.shiftKey && !e.altKey && nodeTypes[desc().nodes.find(n => n.id === hit.id)?.type]?.msg && msgMouse(hit.id, x, y, e)) return;
    if (hit?.kind === 'node' && e.altKey && e.button === 0) {   // Alt+drag: a copy of the node (or the group) is made and moved
      try {
        const made = duplicateNodes(desc(), nodeTypes, group.has(hit.id) ? [...group] : [hit.id]);
        if (made.length) {
          group.clear();
          if (made.length > 1) { for (const m of made) group.add(m); selected = null; } else selected = { kind: 'node', id: made[0] };
          drag = { kind: 'move', ids: made, x, y, from: new Map(made.map(id => { const n = desc().nodes.find(k => k.id === id); return [id, { x: n.x, y: n.y }]; })) };
          say(made.length > 1 ? `Moving ${made.length} copies` : `Moving a copy of ${hit.id}`);
          renderPanel(); structure(); dirty = true;
          return;
        }
      } catch (err) { say(err.message); }
    }
    if (hit?.kind === 'node' && e.shiftKey) {   // Shift+click adds a node to the group; Shift+drag moves it out of its chain
      const node = desc().nodes.find(n => n.id === hit.id);
      drag = { kind: 'move', ids: [hit.id], x, y, from: new Map([[hit.id, { x: node.x, y: node.y }]]), inline: inlineOf(node), force: true, moved: false, shiftId: hit.id };
      return;
    }
    if (hit?.kind === 'node' && group.has(hit.id)) {   // a node of the group: drag them all
      drag = { kind: 'move', ids: [...group], x, y, from: new Map([...group].map(id => { const n = desc().nodes.find(k => k.id === id); return [id, { x: n.x, y: n.y }]; })) };
      dirty = true;
      return;
    }
    group.clear();
    if (hit?.kind === 'port' && !e.shiftKey && wiresAt(hit).length && e.button === 0) {   // a wire's end: drag it away (Shift starts a new wire instead)
      const at = litWire() >= 0 && hoverPort && hoverPort.node === hit.node && hoverPort.port === hit.port ? litWire() : wiresAt(hit)[0];
      drag = { kind: 'rewire', link: [...desc().connections[at]], moving: hit.side === 'in' ? 'to' : 'from', node: hit.node, x, y, x0: x, y0: y, started: false };
      selected = { kind: 'node', id: hit.node };
      return;
    }
    if (hit?.kind === 'port' && hit.side === 'in' && e.button === 0) {   // a free input: drag a wire from it to an output
      drag = { kind: 'connectin', to: `${hit.node}.${hit.port}`, x, y };
      selected = { kind: 'node', id: hit.node };
    } else if (hit?.kind === 'port' && hit.side === 'out') {
      drag = { kind: 'connect', from: `${hit.node}.${hit.port}`, x, y };
    } else if (hit?.kind === 'port' || hit?.kind === 'node') {
      const id = hit.kind === 'node' ? hit.id : hit.node;
      const node = desc().nodes.find(n => n.id === id);
      selected = { kind: 'node', id };
      drag = { kind: 'move', ids: [id], x, y, from: new Map([[id, { x: node.x, y: node.y }]]), inline: inlineOf(node) };
    } else if (hit?.kind === 'link') {
      selected = { kind: 'link', index: hit.index };
    } else {
      selected = null;
      if (e.button === 0) drag = { kind: 'lasso', x0: x, y0: y, x, y };   // drag on empty space: lasso
    }
    renderPanel();
    dirty = true;
  });

  // Hovering a wire or a port says what it carries in the status line under the graph.
  let hoverText = '';
  canvas.addEventListener('mousemove', e => {
    if (drag) return;
    const grab = responseHandleAt(e.offsetX, e.offsetY);
    canvas.style.cursor = grab ? 'grab' : '';
    if (grab) { hoverText = grab.kind === 'cut' ? `Drag sideways to set the ${grab.name === 'lowcut' ? 'low' : 'high'} cut` : `Band ${grab.band}: drag for frequency and gain, wheel for Q`; say(hoverText); return; }
    let text = '';
    const h = setHover(e);
    if (h?.kind === 'link' || h?.kind === 'port') {
      const { kindOf } = resolveKinds(desc(), nodeTypes);
      if (h.kind === 'link') {
        const link = desc().connections[h.index], a = desc().nodes.find(n => n.id === link[0].split('.')[0]);
        text = `Wire ${link[0]} to ${link[1]}, ${KIND_TEXT[kindOf(a, link[0].split('.')[1])]}`;
      } else {
        const node = desc().nodes.find(n => n.id === h.node);
        text = `${h.side === 'in' ? 'Input' : 'Output'} ${h.node}.${h.port}, ${KIND_TEXT[kindOf(node, h.port)]}`;
      }
    }
    if (h?.kind === 'port') { const n = wiresAt(h).length; if (n) text += n > 1 ? ` — ${n} wires: Tab picks one, then drag the port to move it (Shift+drag makes a new wire)` : ' — drag to move its wire'; }
    if (text) { hoverText = text; say(text); }
    else if (hoverText) { if (statusEl?.textContent === hoverText) say(''); hoverText = ''; }
  });
  config.onChange?.(k => { if (k.startsWith('wire') || k === 'nodeLook') dirty = true; });
  canvas.addEventListener('mouseleave', () => { if (hoverText && statusEl?.textContent === hoverText) say(''); hoverText = ''; });

  canvas.addEventListener('mousemove', e => {
    if (!drag) return;
    if (drag.kind === 'move') {
      let dx = e.offsetX - drag.x, dy = e.offsetY - drag.y;
      if (config.get('graphSnap') && !e.ctrlKey) {   // the first node lands on a dot, the rest of a group keep their distance from it
        const g = config.get('graphGridSize'), f = drag.from.values().next().value;
        dx = Math.round((f.x + dx - gridOff.x) / g) * g + gridOff.x - f.x; dy = Math.round((f.y + dy - gridOff.y) / g) * g + gridOff.y - f.y;
      }
      for (const { x, y } of drag.from.values()) { dx = Math.max(dx, -x); dy = Math.max(dy, 14 - y); }   // none leaves the top or left edge (room above for the name)
      for (const [id, p] of drag.from) { const node = desc().nodes.find(n => n.id === id); node.x = p.x + dx; node.y = p.y + dy; }
      if (drag.force && !drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
      if (drag.ids.length === 1) updateDrop();
    } else if (drag.kind === 'response') {
      dragResponse(drag.handle, e.offsetX, e.offsetY);
    } else if (drag.kind === 'pan') {
      const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y;
      drag.x = e.offsetX; drag.y = e.offsetY;
      for (const node of desc().nodes) { node.x += dx; node.y += dy; }
      gridOff.x += dx; gridOff.y += dy;
    } else if (drag.kind === 'lasso') {
      drag.x = e.offsetX; drag.y = e.offsetY;
    } else if (drag.kind === 'rewire') {
      drag.x = e.offsetX; drag.y = e.offsetY;
      if (!drag.started && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 4) {
        drag.started = true;
        disconnect(desc(), drag.link[0], drag.link[1]);
        say('Drop it on another port, or anywhere else to leave it unplugged (Esc puts it back)');
      }
      setHover(e);
    } else {
      if (drag.kind === 'connect' || drag.kind === 'connectin') setHover(e);
      drag.x = e.offsetX;
      drag.y = e.offsetY;
    }
    dirty = true;
  });

  canvas.addEventListener('mouseup', e => {
    if (!drag) return;
    const d = drag;
    drag = null;
    dirty = true;
    if (d.kind === 'response') { canvas.style.cursor = ''; renderPanel(); return; }
    if (d.force && !d.moved) {   // a Shift+click: the node joins the group
      for (const [id, p] of d.from) { const n = desc().nodes.find(k => k.id === id); n.x = p.x; n.y = p.y; }
      if (selected?.kind === 'node') group.add(selected.id);
      group.add(d.shiftId);
      selected = null;
      renderPanel();
      return;
    }
    if (d.kind === 'move' && (d.hover != null || d.pull)) {
      const id = d.ids[0], link = d.hover != null ? [...desc().connections[d.hover]] : null;
      try {
        if (d.pull) pullOut(desc(), nodeTypes, id);
        if (link) insertOnWire(desc(), nodeTypes, id, link);
        say(link ? `${id} is now in that wire` : `${id} taken out of its chain`);
        structure();
      } catch (err) { say(err.message); }
      return;
    }
    if (d.kind === 'lasso') {
      const [x0, x1] = [Math.min(d.x0, d.x), Math.max(d.x0, d.x)], [y0, y1] = [Math.min(d.y0, d.y), Math.max(d.y0, d.y)];
      if (x1 - x0 < 4 && y1 - y0 < 4) return;   // a plain click
      for (const node of desc().nodes) {
        const { w, h } = nodeBox(nodeTypes[node.type], node);
        if (node.x < x1 && node.x + w > x0 && node.y < y1 && node.y + h > y0) group.add(node.id);
      }
      return;
    }
    if (d.kind === 'rewire') {
      if (!d.started) { renderPanel(); return; }   // only a click: the node is selected
      const hit = hitTest(desc(), nodeTypes, e.offsetX, e.offsetY), want = d.moving === 'to' ? 'in' : 'out';
      if (hit?.kind === 'port' && hit.side === want) {
        const ref = `${hit.node}.${hit.port}`;
        try {
          if (d.moving === 'to') connect(desc(), nodeTypes, d.link[0], ref); else connect(desc(), nodeTypes, ref, d.link[1]);
          say(`Wire moved to ${ref}`);
        } catch (err) { say(err.message); try { connect(desc(), nodeTypes, d.link[0], d.link[1]); } catch {} }
      } else say('Wire unplugged');
      structure(); renderPanel();
      return;
    }
    if (d.kind === 'connectin') {
      const hit = hitTest(desc(), nodeTypes, e.offsetX, e.offsetY);
      if (hit?.kind !== 'port' || hit.side !== 'out') { renderPanel(); return; }
      try { connect(desc(), nodeTypes, `${hit.node}.${hit.port}`, d.to); say(''); structure(); } catch (err) { say(err.message); }
      return;
    }
    if (d.kind !== 'connect') return;
    const hit = hitTest(desc(), nodeTypes, e.offsetX, e.offsetY);
    if (hit?.kind !== 'port' || hit.side !== 'in') return;
    try {
      connect(desc(), nodeTypes, d.from, `${hit.node}.${hit.port}`);
      say('');
      structure();
    } catch (err) {
      say(err.message);
    }
  });

  // Right-click, or double-click on empty space, asks for the insert menu at that point.
  // The wheel over a band's dot widens or narrows it (Q).
  canvas.addEventListener('wheel', e => {
    const h = responseHandleAt(e.offsetX, e.offsetY);
    if (!h || h.kind !== 'band') return;
    e.preventDefault();
    const node = desc().nodes.find(n => n.id === h.node), spec = nodeTypes[node.type].params.find(p => p.name === `q${h.band}`);
    const now = node.params?.[spec.name] ?? spec.def, next = Math.min(spec.max, Math.max(spec.min, now * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
    setParam(desc(), node.id, spec.name, next); onParam(instId, node.id, spec.name, next);
    paramView?.refresh(); say(`Band ${h.band} Q ${next.toFixed(2)}`); dirty = true;
  }, { passive: false });
  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (!instId) return;
    const hit = hitTest(desc(), nodeTypes, e.offsetX, e.offsetY), id = hit?.kind === 'node' ? hit.id : hit?.kind === 'port' ? hit.node : null;
    const node = id && desc().nodes.find(n => n.id === id);
    if (node && !nodeTypes[node.type].master) {   // right-click on a node: the menu replaces it
      selected = { kind: 'node', id }; group.clear(); renderPanel(); dirty = true;
      onContext({ x: e.offsetX, y: e.offsetY, replace: { id, type: node.type } });
    } else if (hit?.kind === 'link') {   // right-click on a wire: the menu puts the node into that wire
      selected = { kind: 'link', index: hit.index }; group.clear(); renderPanel(); dirty = true;
      onContext({ x: e.offsetX, y: e.offsetY, wire: hit.index });
    } else onContext({ x: e.offsetX, y: e.offsetY });
  });
  canvas.addEventListener('dblclick', e => {
    if (!instId) return;
    const hit = hitTest(desc(), nodeTypes, e.offsetX, e.offsetY);
    if (!hit) onContext({ x: e.offsetX, y: e.offsetY });
    else if (hit.kind === 'node' && desc().nodes.find(n => n.id === hit.id)?.type === 'bild') onEditBild(instId, hit.id);   // a bild node: its patch
  });

  canvas.addEventListener('mouseleave', () => { if (drag?.kind === 'rewire') dropWire(drag, true); drag = null; hoverPort = null; dirty = true; hidePortTip(); });

  // Moves the selection to the nearest node in a direction ('left', 'right', 'up', 'down'), or to the next one
  // ('next', 'prev') in left-to-right order. With nothing selected the leftmost node is chosen.
  function selectNear(way) {
    if (!instId) return false;
    const boxOf = n => { const { w, h } = nodeBox(nodeTypes[n.type], n); return { x: n.x + w / 2, y: n.y + h / 2 }; };
    const nodes = desc().nodes.filter(n => n.x !== undefined && !n.hidden);
    if (!nodes.length) return false;
    const order = [...nodes].sort((a, b) => boxOf(a).x - boxOf(b).x || boxOf(a).y - boxOf(b).y);
    const here = selected?.kind === 'node' ? nodes.find(n => n.id === selected.id) : null;
    let next = null;
    if (!here) next = order[0];
    else if (way === 'next' || way === 'prev') next = order[(order.indexOf(here) + (way === 'next' ? 1 : order.length - 1)) % order.length];
    else {
      const c = boxOf(here);
      let best = Infinity;
      for (const n of nodes) {
        if (n === here) continue;
        const p = boxOf(n), dx = p.x - c.x, dy = p.y - c.y;
        const along = way === 'right' ? dx : way === 'left' ? -dx : way === 'down' ? dy : -dy;
        const across = way === 'left' || way === 'right' ? Math.abs(dy) : Math.abs(dx);
        if (along <= 0) continue;
        const score = along + 2 * across;
        if (score < best) { best = score; next = n; }
      }
    }
    if (!next) return true;
    selected = { kind: 'node', id: next.id };
    renderPanel();
    dirty = true;
    return true;
  }

  // Tab with the mouse over a port that has several wires: choose the one that is lit and would be picked up.
  function tabPick(e) {
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey || !hoverPort || drag) return false;
    const ws = wiresAt(hoverPort);
    if (ws.length < 2) return false;
    pickWire = (pickWire + (e.shiftKey ? -1 : 1) + ws.length * 8) % ws.length;
    const [f, t] = desc().connections[ws[pickWire]];
    say(`Wire ${pickWire + 1} of ${ws.length}: ${f} to ${t}. Drag the port to move it`);
    dirty = true; e.preventDefault(); e.stopPropagation?.();
    return true;
  }
  doc.addEventListener?.('keydown', e => { if (e.target !== canvas && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) tabPick(e); }, true);   // the canvas need not have the focus

  canvas.addEventListener('keydown', e => {
    if (tabPick(e)) return;
    // With a node selected, its parameter panel takes the arrows, Home/End, PageUp/PageDown and Enter (Alt+arrows move between nodes)
    if (paramView && selected?.kind === 'node' && !e.altKey && !e.metaKey && paramView.key(e)) { e.preventDefault?.(); return; }
    if (e.key === 'Escape' && drag?.kind === 'rewire') { dropWire(drag, true); drag = null; say('Wire put back'); dirty = true; e.preventDefault?.(); return; }
    if (e.key === 'Escape' && drag?.kind === 'move') {   // Esc while dragging a node: just move it, leave the wires alone
      drag.free = true;
      if (drag.ids.length === 1) updateDrop();
      dirty = true; e.preventDefault?.(); return;
    }
    if (e.key === 'Escape') { onEscape(); e.preventDefault?.(); return; }
    if (e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'd' || e.key === 'D')) { duplicateSelected(); e.preventDefault(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace' || (e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'x' || e.key === 'X'))) {   // Ctrl+X removes too
      removeSelected();
      e.preventDefault();
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyV' && (group.size || selected?.kind === 'node')) {   // Alt+V keeps (or stops keeping) the pictures beside the node(s)
      const ids = group.size ? [...group] : [selected.id], nodes = desc().nodes.filter(n => ids.includes(n.id) && (nodeTypes[n.type]?.curves || nodeTypes[n.type]?.adsr?.length));
      if (nodes.length) {
        const on = !nodes.every(n => n.keepView);
        for (const n of nodes) { if (on) n.keepView = true; else delete n.keepView; }
        say(on ? 'Its picture stays on when it is not selected (Alt+V again to stop)' : 'Its picture shows only while it is selected');
        dirty = true; e.preventDefault(); return;
      }
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyR' && (group.size || selected?.kind === 'node')) {   // Alt+R takes a node out and joins the wires round it (plain R is a keyjazz key)
      removeSelected(true);
      e.preventDefault();
      return;
    }
    if (!e.ctrlKey && !e.altKey && !e.metaKey && canJazz()) {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === '[' || k === ']') { octave = Math.min(8, Math.max(0, octave + (k === ']' ? 1 : -1))); say(`Keyjazz octave ${octave}`); e.preventDefault(); return; }
      if (Object.hasOwn(PIANO, k)) {
        if (!e.repeat && !held.has(k)) { const note = (octave + 1) * 12 + PIANO[k]; /* the pattern's octave numbers: C-4 is MIDI 60 */ held.set(k, note); onNote(instId, note, true); }
        e.preventDefault();
        return;
      }
    }
    const way = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key] ?? (e.key === 'Tab' ? (e.shiftKey ? 'prev' : 'next') : null);
    if (way && !e.ctrlKey && !e.metaKey && selectNear(way)) e.preventDefault();
  });

  canvas.addEventListener('keyup', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (held.has(k)) { onNote(instId, held.get(k), false); held.delete(k); }
  });
  canvas.addEventListener('blur', releaseKeys);

  // Keyjazz over the DX panel: while the mouse is over its box the piano keys play the instrument, whatever has the focus
  // (a slider or a button in the panel would otherwise keep the keys); typing in a text field is left alone.
  const typing = t => /^(TEXTAREA|SELECT)$/.test(t?.tagName) || (t?.tagName === 'INPUT' && !/^(range|checkbox|radio|button|file)$/.test(t.type)) || t?.isContentEditable === true;
  // The same goes for the parameter panels (the focus can be on a slider or a button in one, after a click): only the box
  // for typing a value keeps the keys.
  const inDocks = t => [paramPanel, exposedDock, floatDock].some(h => h?.contains?.(t));
  const jazzHere = t => overDx || (inDocks(t) && canJazz());
  doc.addEventListener?.('keydown', e => {
    if (!jazzHere(e.target) || typing(e.target) || e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === '[' || k === ']') { octave = Math.min(8, Math.max(0, octave + (k === ']' ? 1 : -1))); say(`Keyjazz octave ${octave}`); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (!Object.hasOwn(PIANO, k)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (!e.repeat && !held.has(k)) { const note = (octave + 1) * 12 + PIANO[k]; held.set(k, note); onNote(instId, note, true); }
  }, true);
  doc.addEventListener?.('keyup', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (held.has(k) && (overDx || inDocks(e.target))) { onNote(instId, held.get(k), false); held.delete(k); e.stopImmediatePropagation(); }
  }, true);

  // ---- drawing ----
  // The envelope of the selected node, drawn big in a box beside it: every ADSR the node type lists (a synth with
  // a filter envelope, or an FM synth with one per operator, shows them overlaid). Attack is a straight rise;
  // decay and release fall exponentially, and the node's times are to fall by 60 dB, so the drawing shows the
  // part that matters (down to 1%) and a sustain stage of a quarter of the whole length.
  const GROUP_COLOUR = ['hsl(35 85% 52%)', 'hsl(200 70% 50%)', 'hsl(145 55% 42%)', 'hsl(300 50% 55%)'];
  const ENV_W = 204, ENV_H = 86;
  // below the node, where the row of the graph leaves room (above it when the node is low in the graph)
  function envRect(box) {
    const x = Math.min(Math.max(4, box.x + box.w / 2 - ENV_W / 2), Math.max(4, W - ENV_W - 4));
    const below = box.y + box.h + 16;
    return { x, y: below + ENV_H <= H - 4 ? below : Math.max(4, box.y - ENV_H - 22), w: ENV_W, h: ENV_H };
  }
  function drawEnvelopes(node, type, box, ink) {
    const value = name => node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
    const groups = type.adsr.filter(g => !g.needs || value(g.needs) > 0).map(g => ({ a: value(g.atk), d: value(g.dec), s: value(g.sus), r: value(g.rel) }));
    const widest = Math.max(...groups.map(g => g.a + g.d * 0.67 + g.r * 0.67));
    const total = widest * 1.33, hold = total * 0.25;   // the sustain stage is drawn a quarter as long as the rest
    const { x: x0, y: y0 } = envRect(box);
    const px = x0 + 7, pw = ENV_W - 14, py = y0 + 17, ph = 50;
    ctx.save();
    // no box: four corner ticks close around the drawing, so whatever lies under it stays visible
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.7)';
    ctx.lineWidth = 1;
    const L = 8, r = x0 + ENV_W - 0.5, b = y0 + ENV_H - 0.5, l = x0 + 0.5, tp = y0 + 0.5;
    ctx.beginPath();
    ctx.moveTo(l, tp + L); ctx.lineTo(l, tp); ctx.lineTo(l + L, tp);
    ctx.moveTo(r - L, tp); ctx.lineTo(r, tp); ctx.lineTo(r, tp + L);
    ctx.moveTo(l, b - L); ctx.lineTo(l, b); ctx.lineTo(l + L, b);
    ctx.moveTo(r - L, b); ctx.lineTo(r, b); ctx.lineTo(r, b - L);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${node.id} envelope`, x0 + 8, y0 + 4);
    ctx.globalAlpha = 0.25;   // the baseline and the top
    ctx.fillRect(px, py + ph, pw, 1);
    ctx.fillRect(px, py, pw, 1);
    ctx.globalAlpha = 1;
    const xt = ms => px + (ms / (total + hold)) * pw, yv = v => py + ph - v * ph;
    groups.forEach((g, gi) => {
      const aEnd = g.a, dEnd = g.a + g.d * 0.67, sEnd = dEnd + hold, rEnd = sEnd + g.r * 0.67;
      ctx.beginPath();
      ctx.strokeStyle = GROUP_COLOUR[gi % GROUP_COLOUR.length];
      ctx.lineWidth = groups.length > 1 ? 1.75 : 2.5;
      ctx.moveTo(xt(0), yv(0));
      ctx.lineTo(xt(aEnd), yv(1));
      for (let k = 1; k <= 24; k++) { const t = (g.d * 0.67 * k) / 24; ctx.lineTo(xt(aEnd + t), yv(g.s + (1 - g.s) * Math.pow(0.001, t / g.d))); }
      ctx.lineTo(xt(sEnd), yv(g.s));
      for (let k = 1; k <= 24; k++) { const t = (g.r * 0.67 * k) / 24; ctx.lineTo(xt(sEnd + t), yv(g.s * Math.pow(0.001, t / g.r))); }
      ctx.stroke();
      ctx.lineTo(xt(rEnd), yv(0)); ctx.lineTo(xt(0), yv(0));   // a faint fill under the curve
      ctx.globalAlpha = 0.14; ctx.fillStyle = GROUP_COLOUR[gi % GROUP_COLOUR.length]; ctx.fill(); ctx.globalAlpha = 1;
      if (gi === 0) {   // the stage boundaries
        ctx.globalAlpha = 0.3;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1;
        for (const e of [aEnd, dEnd, sEnd]) { ctx.beginPath(); ctx.moveTo(xt(e), py); ctx.lineTo(xt(e), py + ph); ctx.stroke(); }
        ctx.globalAlpha = 1;
      }
    });
    ctx.fillStyle = ink;
    const g = groups[0], ms = v => (v >= 100 ? Math.round(v) : v.toFixed(1));
    ctx.fillText(`A ${ms(g.a)}  D ${ms(g.d)}  S ${g.s.toFixed(2)}  R ${ms(g.r)}`, px, py + ph + 6);
    ctx.restore();
  }

  // The frequency response of an equaliser-like node: the sum of its bands as a filled curve, each band's own curve
  // thin in its colour, a dot per band (numbered), a 20 Hz to 20 kHz log axis and a +-18 dB scale.
  const RESP_W = 320, RESP_H = 190, RESP_DB = 18, F_LO = 20, F_HI = 20000;
  const respPicture = new Map();   // node id -> where its response picture was last drawn, and its handles

  // The handle under a point, in a response picture that is showing: a band's dot or a cut's triangle.
  function responseHandleAt(x, y) {
    for (const [id, pic] of respPicture) {
      if (!desc().nodes.some(n => n.id === id)) continue;
      let best = null, bestD = 10;
      for (const h of pic.handles) { const d = Math.hypot(h.x - x, h.y - y); if (d < bestD) { best = { ...h, node: id }; bestD = d; } }
      if (best) return best;
    }
    return null;
  }
  // Move a handle to a point: sideways is frequency, up and down is a band's gain (the dot sits on the combined curve,
  // so the gain is what is left once the other bands are counted).
  function dragResponse(h, x, y) {
    const pic = respPicture.get(h.node), node = desc().nodes.find(n => n.id === h.node), type = nodeTypes[node?.type];
    if (!pic || !type) return;
    const clampTo = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const freq = F_LO * Math.pow(F_HI / F_LO, clampTo((x - pic.px) / pic.pw, 0, 1));
    const set = (name, v) => { const spec = type.params.find(p => p.name === name); v = clampTo(v, spec.min, spec.max); setParam(desc(), node.id, name, v); onParam(instId, node.id, name, v); };
    if (h.kind === 'cut') { set(h.name, freq); }
    else {
      set(`f${h.band}`, freq);
      const value = name => node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
      const others = type.curves(n => (n === `g${h.band}` ? 0 : value(n)), 48000).reduce((t, b) => (b.off ? t : t + b.db(value(`f${h.band}`))), 0);
      const want = ((pic.py + pic.ph / 2 - y) / (pic.ph / 2)) * RESP_DB;
      set(`g${h.band}`, Math.round((want - others) * 10) / 10);
    }
    paramView?.refresh(); dirty = true;
  }
  function drawResponse(node, type, box, ink) {
    const value = name => node.params?.[name] ?? type.params.find(p => p.name === name)?.def ?? 0;
    const bands = type.curves(value, 48000);
    const x0 = Math.min(Math.max(4, box.x + box.w / 2 - RESP_W / 2), Math.max(4, W - RESP_W - 4));
    const below = box.y + box.h + 16;
    const y0 = below + RESP_H <= H - 4 ? below : Math.max(4, box.y - RESP_H - 22);
    const px = x0 + 30, pw = RESP_W - 42, py = y0 + 20, ph = RESP_H - 44;
    const xf = f => px + (Math.log(f / F_LO) / Math.log(F_HI / F_LO)) * pw;
    const yd = db => py + ph / 2 - (Math.max(-RESP_DB, Math.min(RESP_DB, db)) / RESP_DB) * (ph / 2);
    const handles = [];   // what the mouse can take hold of in this picture (see responseHandleAt)
    respPicture.set(node.id, { x0, y0, px, py, pw, ph, handles });
    ctx.save();
    ctx.fillStyle = (typeof getComputedStyle === 'function' && getComputedStyle(canvas).backgroundColor) || '#d9dae0';
    ctx.fillRect(x0, y0, RESP_W, RESP_H);
    ctx.fillStyle = 'rgba(128, 128, 128, 0.16)';
    ctx.fillRect(x0, y0, RESP_W, RESP_H);
    ctx.strokeStyle = 'rgba(128, 128, 128, 0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, RESP_W - 1, RESP_H - 1);
    ctx.fillStyle = ink;
    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${node.id} response`, x0 + 8, y0 + 4);
    // the grid: decades and octave-ish marks across, 6 dB steps down
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
      ctx.globalAlpha = f === 100 || f === 1000 || f === 10000 ? 0.28 : 0.12;
      ctx.beginPath(); ctx.moveTo(Math.round(xf(f)) + 0.5, py); ctx.lineTo(Math.round(xf(f)) + 0.5, py + ph); ctx.stroke();
    }
    for (const db of [-18, -12, -6, 0, 6, 12, 18]) {
      ctx.globalAlpha = db === 0 ? 0.45 : 0.12;
      ctx.beginPath(); ctx.moveTo(px, Math.round(yd(db)) + 0.5); ctx.lineTo(px + pw, Math.round(yd(db)) + 0.5); ctx.stroke();
    }
    ctx.globalAlpha = 0.75;
    ctx.textBaseline = 'middle';
    for (const db of [-12, 0, 12]) ctx.fillText(`${db > 0 ? '+' : ''}${db}`, x0 + 5, yd(db));
    ctx.textBaseline = 'top';
    for (const [f, name] of [[100, '100'], [1000, '1k'], [10000, '10k']]) ctx.fillText(name, xf(f) - 6, py + ph + 4);
    ctx.globalAlpha = 1;
    const steps = Math.floor(pw), freq = i => F_LO * Math.pow(F_HI / F_LO, i / steps);
    bands.forEach((b, bi) => {
      if (b.off) return;
      ctx.beginPath();
      ctx.strokeStyle = GROUP_COLOUR[bi % GROUP_COLOUR.length];
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1;
      for (let i = 0; i <= steps; i += 2) { const x = px + (i / steps) * pw, y = yd(b.db(freq(i))); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    const total = i => bands.reduce((t, b) => (b.off ? t : t + b.db(freq(i))), 0);
    ctx.beginPath();   // the combined response: filled down to the 0 dB line, then the line itself
    ctx.moveTo(px, yd(0));
    for (let i = 0; i <= steps; i++) ctx.lineTo(px + (i / steps) * pw, yd(total(i)));
    ctx.lineTo(px + pw, yd(0));
    ctx.closePath();
    ctx.globalAlpha = 0.18; ctx.fillStyle = ink; ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) { const x = px + (i / steps) * pw, y = yd(total(i)); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.strokeStyle = ink; ctx.lineWidth = 2.25; ctx.stroke();
    bands.forEach((b, bi) => {   // a dot for each band, at its frequency and its gain on the combined curve
      if (b.cut) return;
      const x = xf(b.f), y = yd(bands.reduce((t, c) => (c.off ? t : t + c.db(b.f)), 0));   // on the combined curve
      ctx.fillStyle = GROUP_COLOUR[bi % GROUP_COLOUR.length];
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ink;
      ctx.fillText(String(b.band), x - 3, y - 17);
      handles.push({ kind: 'band', band: b.band, x, y });
    });
    for (const cut of [{ name: 'lowcut', f: value('lowcut'), on: value('lowcut') > 20.5 }, { name: 'highcut', f: value('highcut'), on: value('highcut') < 19990 }]) {
      const x = xf(cut.f), y = py + 7;   // a small triangle at the top edge: drag it sideways to set a cut
      ctx.fillStyle = ink; ctx.globalAlpha = cut.on ? 0.9 : 0.35;
      ctx.beginPath(); ctx.moveTo(x - 5, y - 5); ctx.lineTo(x + 5, y - 5); ctx.lineTo(x, y + 4); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      handles.push({ kind: 'cut', name: cut.name, x, y });
    }
    ctx.fillStyle = ink;
    ctx.fillText('dB', x0 + 5, y0 + RESP_H - 18);
    ctx.restore();
  }

  // Values written by the pattern editor live in the shared block, not the graph description: repaint the panels when they move.
  let liveSig = '';
  function followLive() {
    if (!instId || !def()) return;
    const parts = [];
    const sel = selected?.kind === 'node' ? desc().nodes.find(n => n.id === selected.id) : null;
    if (sel && paramView?.open) for (const sp of nodeTypes[sel.type]?.params ?? []) parts.push(readLive(instId, sel.id, sp.name));
    if (exposedView?.open || floatView?.open || floatCopies.size) for (const e of def().exposed) parts.push(readLive(instId, e.node, e.param));
    for (const m of machineViews) for (const e of instruments[m.id]?.exposed ?? []) parts.push(readLive(m.id, e.node, e.param));
    const sig = parts.join(',');
    if (sig === liveSig) return;
    liveSig = sig;
    paramView?.refresh(); exposedView?.refresh(); floatView?.refresh(); for (const c of floatCopies) c.view.refresh(); for (const m of machineViews) m.view.refresh(); for (const n of nodeViews) n.view.refresh(); tapEditor?.refresh(); gateEditor?.refresh(); specView?.refresh(); canyonView?.refresh(); drumView?.refresh(); drum2View?.refresh(); hat2View?.refresh(); kalView?.refresh(); spaceView?.refresh(); env2Editor?.refresh(); cardinalView?.refresh(); membraneView?.refresh(); granularView?.refresh(); intView?.refresh(); chordView?.refresh(); rangeView?.refresh(); dxView?.refresh();
  }

  // A graph is moved clear of the exposed-parameters dock once when its instrument is first shown after a load (the file
  // loaded, a new project, a new instrument): the nodes, their names and eyes and any scopes must not sit under it.
  // It waits for the first frame in which the canvas and the dock can be measured; after that the graph is the user's.
  const tidied = new WeakSet();   // by graph: a reloaded file makes new graphs, adding an instrument leaves the others alone
  let tidyPending = false;
  function tidy() {
    if (!tidyPending || !instId || !def()) return;
    const cv = canvas.getBoundingClientRect?.(), dk = exposedDock?.getBoundingClientRect?.();
    if (!cv || !cv.width) return;   // not on screen yet: try again next frame
    tidyPending = false;
    tidied.add(desc());
    if (!dk || !dk.width || exposedDock.style?.display === 'none') return;   // nothing exposed: no dock
    const boxes = [];
    for (const node of desc().nodes) {
      if (node.hidden) continue;
      const { w, h } = nodeBox(nodeTypes[node.type], node);
      boxes.push({ x: node.x, y: node.y - 14, w, h: h + 14 });   // the name and the eye above
      if (node.scope) { const b = scopeBox(node, w, h, node.scope.size, node.scope.mode); boxes.push({ x: b.x, y: b.y, w: b.w ?? b.size, h: b.size }); }
    }
    const { dx, dy } = nudgeClear(boxes, { x: dk.left - cv.left, y: dk.top - cv.top, w: dk.width, h: dk.height }, { w: canvas.width, h: canvas.height });
    if (!dx && !dy) return;
    for (const node of desc().nodes) { node.x += dx; node.y += dy; }
    dirty = true;
  }

  // A node in the circuit look: its symbol, its ports as small dots, its name above it when hovered, selected or asked for (the
  // popup's Names toggle), and its port names beside the dots while hovered.
  function drawCircuitNode(placed, ink, accent, backdrop, kindOf) {
    const node = { ...placed, x: snap(placed.x), y: snap(placed.y) }, type = nodeTypes[node.type], { w, h } = nodeBox(type, placed);
    const chosen = (selected?.kind === 'node' && selected.id === node.id) || group.has(node.id), hovered = hoverNode === node.id;
    ctx.save();
    ctx.lineWidth = chosen ? 2 : 1.4; ctx.strokeStyle = chosen ? accent : ink; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (backdrop) { ctx.fillStyle = backdrop; ctx.fillRect(node.x + 6, node.y + 2, w - 12, h - 4); }   // wires run behind a symbol, not through it
    (CIRCUIT[node.type] ?? ((c, x, y, bw, bh) => { c.beginPath(); c.rect(x + 8, y + 4, bw - 16, bh - 8); c.stroke(); }))(ctx, node.x, node.y, w, h);
    ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = chosen ? accent : ink;
    if (hovered || chosen || circuit.names?.()) ctx.fillText(node.id, snap(node.x + w / 2), snap(node.y - 4));
    ctx.font = '9px ui-monospace, Consolas, monospace'; ctx.textBaseline = 'middle';
    for (const [side, names] of [['in', inputsOf(node, type)], ['out', type.outputs]]) {
      names.forEach((name, i) => {
        const p = portPos(placed, type, side, i);
        const hov = hoverPort && hoverPort.node === node.id && hoverPort.port === name && hoverPort.side === side;
        ctx.beginPath(); ctx.arc(p.x, p.y, hov ? 3.6 : 2.6, 0, 2 * Math.PI); ctx.fillStyle = kindColour(kindOf(placed, name)); ctx.fill();
        if (hovered && names.length > 1) {
          ctx.fillStyle = ink; ctx.globalAlpha = 0.7; ctx.textAlign = side === 'in' ? 'right' : 'left';
          ctx.fillText(name.startsWith('@') ? name.slice(1) : name, p.x + (side === 'in' ? -5 : 5), p.y);
          ctx.globalAlpha = 1;
        }
      });
    }
    ctx.restore();
  }

  function draw() {
    tidy();
    followLive();
    if (hoverPort) dirty = true;   // the hovered port pulses
    { const d = globalThis.devicePixelRatio || 1; if (d !== dpr) { dpr = d; sizeBacking(); dirty = true; } }   // moved to another screen, or zoomed
    if (!dirty) return;
    dirty = false;
    ctx.clearRect(0, 0, W, H);
    if (!instId) return;
    const ink = typeof getComputedStyle === 'function' ? getComputedStyle(canvas).color : '#888';
    if (config.get('graphGrid')) {   // a very faint grid of dots, a brighter one every few
      const g = config.get('graphGridSize'), major = config.get('graphGridMajor'), mod = (a, m) => ((a % m) + m) % m;
      const ox = mod(gridOff.x, g), oy = mod(gridOff.y, g), i0 = Math.round((ox - gridOff.x) / g), j0 = Math.round((oy - gridOff.y) / g);
      ctx.fillStyle = ink;
      for (let j = 0, y = oy; y < H; j++, y += g) for (let i = 0, x = ox; x < W; i++, x += g) {
        const big = major > 0 && mod(i + i0, major) === 0 && mod(j + j0, major) === 0;
        ctx.globalAlpha = big ? 0.3 : 0.11;
        ctx.fillRect(Math.round(x) - (big ? 1 : 0.5), Math.round(y) - (big ? 1 : 0.5), big ? 2 : 1.5, big ? 2 : 1.5);
      }
      ctx.globalAlpha = 1;
    }
    const accent = (typeof getComputedStyle === 'function' && getComputedStyle(canvas).getPropertyValue('--accent').trim()) || 'hsl(210 70% 55%)';
    const backdrop = (() => {   // what is behind the graph, so a node can be filled with it and hide the wires that pass under it
      if (typeof getComputedStyle !== 'function') return null;
      for (let e = canvas; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) return c; }
      return null;
    })();
    ctx.font = '12px ui-monospace, Consolas, monospace';
    ctx.lineWidth = 1.5;

    const { kindOf } = resolveKinds(desc(), nodeTypes);
    desc().connections.forEach((link, i) => {
      const { a, b, kind } = linkEnds(desc(), nodeTypes, link, kindOf);
      const hot = drag?.kind === 'move' && drag.hover === i;
      const lit = hoverPort && litWire() === i && !drag;
      const chosen = hot || lit || (selected?.kind === 'link' && selected.index === i);
      ctx.beginPath();
      ctx.strokeStyle = chosen ? accent : kindColour(kind);
      ctx.lineWidth = (hot ? 5 : lit ? 4.5 : chosen ? 3.5 : kind === 'stereo' ? 3 : 1.75) * (compactLook() ? 0.65 : 1);   // a stereo pair is drawn heavier; the compact look draws every wire thinner
      ctx.setLineDash((kind === 'control' || kind === 'param') && config.get('wireDashed') ? [7, 5] : []);   // control wires dashed
      ctx.moveTo(a.x, a.y);
      { const k = arm(a, b); ctx.bezierCurveTo(a.x + k, a.y, b.x - k, b.y, b.x, b.y); }
      ctx.stroke();
      ctx.setLineDash([]);
    });
    if (drag?.kind === 'move' && drag.pull && drag.inline) {   // where the neighbours would be joined
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(drag.inline.a.x, drag.inline.a.y);
      { const k = arm(drag.inline.a, drag.inline.b); ctx.bezierCurveTo(drag.inline.a.x + k, drag.inline.a.y, drag.inline.b.x - k, drag.inline.b.y, drag.inline.b.x, drag.inline.b.y); }
      ctx.stroke();
      ctx.restore();
    }
    if (drag?.kind === 'rewire' && drag.started) {   // the picked-up wire, still held by its other end
      const fixed = drag.moving === 'to' ? portRef(drag.link[0], 'out') : portRef(drag.link[1], 'in');
      const cur = { x: drag.x, y: drag.y }, [a, b] = drag.moving === 'to' ? [fixed, cur] : [cur, fixed];
      ctx.beginPath(); ctx.strokeStyle = accent; ctx.lineWidth = 2.25; ctx.setLineDash([6, 4]);
      ctx.moveTo(a.x, a.y); { const k = arm(a, b); ctx.bezierCurveTo(a.x + k, a.y, b.x - k, b.y, b.x, b.y); } ctx.stroke(); ctx.setLineDash([]);
    }
    if (drag?.kind === 'connectin') {
      const b = portRef(drag.to, 'in'), a = { x: drag.x, y: drag.y };
      ctx.beginPath(); ctx.strokeStyle = accent; ctx.lineWidth = 1.75;
      ctx.moveTo(a.x, a.y); { const k = arm(a, b); ctx.bezierCurveTo(a.x + k, a.y, b.x - k, b.y, b.x, b.y); } ctx.stroke();
    }
    if (drag?.kind === 'connect') {
      const [id, port] = drag.from.split('.');
      const node = desc().nodes.find(n => n.id === id), type = nodeTypes[node.type];
      const a = portPos(node, type, 'out', type.outputs.indexOf(port));
      ctx.beginPath();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.75;
      ctx.moveTo(a.x, a.y);
      { const b = { x: drag.x, y: drag.y }, k = arm(a, b); ctx.bezierCurveTo(a.x + k, a.y, b.x - k, b.y, b.x, b.y); }
      ctx.stroke();
    }

    if (circuit) for (const n of desc().nodes) if (n.look !== 'circuit') Object.defineProperty(n, 'look', { value: 'circuit', enumerable: false, configurable: true });   // (never saved)
    for (const placed of desc().nodes) {
      if (placed.hidden) continue;
      if (placed.look === 'circuit') { drawCircuitNode(placed, ink, accent, backdrop, kindOf); continue; }
      const node = { ...placed, x: snap(placed.x), y: snap(placed.y) };   // drawn on whole device pixels: a node saved at 108.07 would put its text between two rows of pixels
      const type = nodeTypes[node.type], { w, h } = nodeBox(type, node);
      const compact = compactLook() && !type.size && type.shape !== 'dot', layout = compact ? tileOf(type, node) : null;   // the compact look: flat fill, an outline only when chosen, short port names
      const text = (str, x, y) => ctx.fillText(str, snap(x), snap(y));
      const chosen = (selected?.kind === 'node' && selected.id === node.id) || group.has(node.id);
      if (type.msg) { drawMsg(ctx, node, w, h, chosen, ink, accent, msgEdit?.id === node.id); continue; }   // text on the graph, not a tile
      ctx.beginPath();
      if (type.shape === 'circle' || type.shape === 'dot') ctx.arc(node.x + w / 2, node.y + h / 2, w / 2, 0, 2 * Math.PI);
      else if (type.shape === 'rounded') ctx.roundRect(node.x, node.y, w, h, 10);
      else if (type.shape === 'speaker') {   // a small back and a cone that opens to the right
        ctx.moveTo(node.x, node.y + 0.3 * h); ctx.lineTo(node.x + 0.38 * w, node.y + 0.3 * h);
        ctx.lineTo(node.x + w, node.y); ctx.lineTo(node.x + w, node.y + h);
        ctx.lineTo(node.x + 0.38 * w, node.y + 0.7 * h); ctx.lineTo(node.x, node.y + 0.7 * h);
        ctx.closePath();
      }
      else ctx.rect(node.x, node.y, w, h);
      if (backdrop && type.shape !== 'dot') { ctx.fillStyle = backdrop; ctx.fill(); }   // wires run behind a node, not through it
      ctx.fillStyle = type.shape === 'dot' ? kindColour(kindOf(node, 'out')) : compact ? 'rgba(128, 128, 128, 0.2)' : 'rgba(128, 128, 128, 0.18)';   // a route point is a solid dot in its wire's colour
      ctx.fill();
      if (!compact || chosen) {
        ctx.strokeStyle = chosen ? accent : type.shape === 'dot' ? ink : 'rgba(128, 128, 128, 0.55)';   // a quiet grey until selected (compact: no outline at all until then)
        ctx.lineWidth = chosen ? (compact ? 2 : 2.5) : type.shape === 'dot' ? 1 : 1.5;
        ctx.stroke();
      }

      ctx.fillStyle = ink;
      ctx.font = '11px ui-monospace, Consolas, monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center';
      if (type.shape !== 'dot' || chosen) text(node.id, node.x + w / 2, node.y - 5);   // the name sits above the shape (a route dot shows it only when chosen)
      if (node.keepView) { ctx.beginPath(); ctx.arc(node.x + w - 4, node.y + 4, 2.2, 0, 2 * Math.PI); ctx.fillStyle = accent; ctx.fill(); }   // a dot: its pictures stay on
      if (node.type === 'tap') { const slot = Math.round(node.params?.smp ?? type.params.find(q => q.name === 'smp').def), copy = Math.round(node.params?.copy ?? 0); text(slot >= 1 && slot <= 16 ? `\u2192 tap${String(slot).padStart(2, '0')}${copy ? `, copy ${copy}` : ''}` : '\u2192 (off)', node.x + w / 2, node.y + h + 12); }   // where it writes
      if (node.type === 'sidechain' || node.type === 'listen') { text(node.source ? `\u2190 ${node.source}` : '\u2190 (none)', node.x + w / 2, node.y + h + 12); }   // where it listens to

      if (type.face) {   // the node shows its own state on its face, selected or not
        const live = name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(q => q.name === name)?.def ?? 0;
        drawFace(ctx, type.face, node.x, node.y, w, h, { node, live, ink });
      }
      const glyph = type.face ? null : GLYPHS[type.glyph];
      if (glyph) {
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 1.25;
        const circle = type.shape === 'circle';
        if (layout) glyph(ctx, node.x + layout.glyph.x, node.y + h / 2, layout.glyph.w, layout.glyph.h);   // between the label columns
        else glyph(ctx, node.x + w / 2, node.y + h / 2, circle ? w * 0.55 : w - 64, circle ? w * 0.55 : Math.min(h - 12, 24));
        ctx.globalAlpha = 1;
      }

      ctx.font = '10px ui-monospace, Consolas, monospace';
      ctx.textBaseline = 'middle';
      for (const [side, names] of type.shape === 'dot' ? [] : [['in', inputsOf(node, type)], ['out', type.outputs]]) {   // a route dot is its own port
        names.forEach((name, i) => {
          const p = portPos(node, type, side, i);
          ctx.beginPath();
          const hov = hoverPort && hoverPort.node === node.id && hoverPort.port === name && hoverPort.side === side;
          ctx.arc(p.x, p.y, (compact ? PORT_R / 2 : PORT_R) + (hov ? 0.4 + 1 * (0.5 + 0.5 * Math.sin(Date.now() / 260)) : 0), 0, 2 * Math.PI);   // the compact look: ports are half the radius (hitting one still has the full reach)
          ctx.fillStyle = kindColour(kindOf(node, name));
          ctx.fill();
          if (!compact) { ctx.strokeStyle = ink; ctx.lineWidth = 1; ctx.stroke(); }   // (a ring would swallow a dot this small: the compact look shows just its colour)
          const inStrip = side === 'in' && layout && i >= type.inputs.length;   // a parameter dot under the tile: named by the hover tip, not drawn
          const label = inStrip ? '' : layout ? layout.labels[side][i] : name.startsWith('@') ? name.slice(1) : name;   // compact: none for a lone port, L and R for left and right
          if (type.shape !== 'circle' && label) {   // the shape has no room for names inside a circle
            ctx.fillStyle = ink;
            ctx.globalAlpha = 0.75;
            ctx.textAlign = side === 'in' ? 'left' : 'right';
            text(label, p.x + (side === 'in' ? 8 : -8), p.y);
            ctx.globalAlpha = 1;
          }
        });
      }
    }
    ctx.font = '11px ui-monospace, Consolas, monospace'; ctx.textBaseline = 'alphabetic';   // the name's own font and baseline
    const xMid = ((ctx.measureText?.('x') ?? {}).actualBoundingBoxAscent ?? 5.7) / 2;   // how far the middle of a lowercase x sits above the name's baseline
    for (const node of desc().nodes) {
      if (node.hidden || !nodeTypes[node.type].outputs.length || nodeTypes[node.type].shape === 'dot' || node.look === 'circuit') continue;
      const r = eyeRect(node), on = !!node.scope, cx = r.x + r.w / 2, cy = node.y - 5 - xMid;   // the cornea is the eye's origin, level with the middle of the lowercase letters of the name beside it
      ctx.save();
      ctx.strokeStyle = on ? accent : ink; ctx.fillStyle = on ? accent : ink; ctx.globalAlpha = on ? 1 : 0.3; ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.moveTo(cx - 7, cy); ctx.quadraticCurveTo(cx, cy - 8, cx + 7, cy); ctx.quadraticCurveTo(cx, cy + 8, cx - 7, cy); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 2.4, 0, 2 * Math.PI); ctx.fill();
      ctx.restore();
    }
    let moving = false;
    for (const node of desc().nodes) {
      if (!node.scope) continue;
      let data = scopeData.get(node.id);
      if (node.type === 'granular' && (node.scope.mode === 'cloud' || node.scope.mode === 'grain')) {   // what the grain scopes draw from
        const type = nodeTypes.granular;
        data = { cloud: cloudData.get(node.id), src: getGrainSource(instId, node.id), param: name => readLive(instId, node.id, name) ?? node.params?.[name] ?? type.params.find(q => q.name === name)?.def ?? 0 };
      }
      moving = drawScope(ctx, scopeRectOf(node), node.scope, data, ink, modesFor(node.type)) || moving;
    }
    if (moving) dirty = true;   // a level meter still falling
    if (drag?.kind === 'move' && drag.hover != null) {   // the wire the node would go into, over the nodes so it shows
      const { a, b } = linkEnds(desc(), nodeTypes, desc().connections[drag.hover]);
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      { const k = arm(a, b); ctx.bezierCurveTo(a.x + k, a.y, b.x - k, b.y, b.x, b.y); }
      ctx.stroke();
      ctx.restore();
    }
    if (drag?.kind === 'lasso') {
      ctx.save();
      ctx.setLineDash([4, 3]); ctx.lineWidth = 1; ctx.strokeStyle = accent; ctx.fillStyle = 'hsl(210 70% 55% / 0.12)';
      ctx.fillRect(drag.x0, drag.y0, drag.x - drag.x0, drag.y - drag.y0);
      ctx.strokeRect(drag.x0, drag.y0, drag.x - drag.x0, drag.y - drag.y0);
      ctx.restore();
    }
    // The pictures beside a node (a filter's response, an envelope's shape) show for the selected node, and stay for every node
    // that was told to keep them (Alt+V).
    respPicture.clear();
    for (const n of desc().nodes) {
      const t = nodeTypes[n.type];
      if (!t || !(n.keepView || (selected?.kind === 'node' && selected.id === n.id))) continue;
      const box = { x: n.x, y: n.y, ...nodeBox(t, n) };
      if (t.curves) drawResponse(n, t, box, ink);
      if (t.adsr?.length) drawEnvelopes(n, t, box, ink);
    }
  }

  return {
    // Ctrl+D, Ctrl+X and Delete from anywhere on the instrument screen that is not a text field: the same as on the canvas. Returns whether it was used.
    nodeKey(e) {
      if (!instId || e.altKey || e.metaKey || selected?.kind !== 'node') return false;
      if (e.ctrlKey && !e.shiftKey && (e.key === 'd' || e.key === 'D')) { duplicateSelected(); return true; }
      if ((e.ctrlKey && !e.shiftKey && (e.key === 'x' || e.key === 'X')) || (!e.ctrlKey && e.key === 'Delete')) { removeSelected(); return true; }
      return false;
    },
    // F1 with a node selected: asks the page to show that node's help. Returns whether there was a node.
    helpSelected() {
      const node = selected?.kind === 'node' ? desc().nodes.find(n => n.id === selected.id) : null;
      if (node) onHelp(node.type);
      return !!node;
    },
    // instruments: { id: { graph, exposed, commands?, samples? } }.
    load({ instruments: next }) {
      instruments = next;
      this.show(instId in instruments && instId !== 'master' ? instId : Object.keys(instruments).find(k => k !== 'master') ?? null);   // (the master lane's instrument has no graph to edit)
    },
    // the audio side's latest samples for the watched instrument
    repaint() { dirty = true; if (instId && def()) renderPanel(); },   // the colours changed: the editors in the panel draw themselves again
    // a granular node's new grains (and where it is reading), when one of its scopes is open
    feedCloud(id, node, msg, sr) {
      if (id !== instId) return;
      const now = performance.now();
      let c = cloudData.get(node);
      if (!c) cloudData.set(node, c = { head: 0, t: now, sr, gain: 1, grains: [] });
      c.head = msg.head; c.t = now; c.sr = sr;
      for (const [at, step, len, shape] of msg.grains) c.grains.push({ at, step, len, shape, t: now });
      if (c.grains.length > 40) c.grains.splice(0, c.grains.length - 40);
      dirty = true;
    },
    feedSpace(id, node, msg) { if (id === instId && spaceView?.nodeId === node) spaceView.feed?.(msg); },
    feedHeads(id, node, msg) { if (id === instId && selected?.kind === 'node' && selected.id === node) itChanView?.feed(msg); },
    feedKal(id, node, msg) { if (id === instId && kalView?.nodeId === node) kalView.feed(msg); },
    feedScope(id, node, l, r, sr) { if (id === instId) { scopeData.set(node, { l, r, sr }); dirty = true; } },
    undo: () => stepHistory('undo', 'redo', 'undone'),
    redo: () => stepHistory('redo', 'undo', 'redone'),
    show(id) {
      if (instId && instId !== id && def()) for (const n of desc().nodes) if (n.scope) onScope(instId, n.id, false);   // (the old instrument may be gone from a newly loaded project)
      if (instId && selected?.kind === 'node') lastSelected.set(instId, selected.id);   // coming back to an instrument finds the node you left selected
      const same = id === instId, kept = same && selected?.kind === 'node' ? selected.id : null;
      instId = id;
      if (id && def()) { const h = history.get(id); if (h && h.last !== snapshot()) history.delete(id); historyOf(); }   // a history from before the project was reloaded is dropped
      scopeData.clear(); cloudData.clear();
      if (id) for (const n of desc().nodes) if (n.scope) onScope(id, n.id, true);
      // The node that should take the keyjazz: the one selected last time here, else the first generator (an oscillator, a
      // sampler, a synth), so the piano keys play the instrument at once.
      const has = nid => !!nid && !!desc()?.nodes.some(n => n.id === nid);
      const pick = id ? [kept, lastSelected.get(id)].find(has) ?? desc().nodes.find(n => nodeTypes[n.type]?.generator)?.id : null;
      selected = pick ? { kind: 'node', id: pick } : null;
      group.clear();
      drag = null;
      if (id) autoLayout(desc(), nodeTypes);
      tidyPending = !!id && !tidied.has(desc());
      renderPanel();
      dirty = true;
    },
    add(type, at) {
      if (!instId) return;
      try {
        const n = desc().nodes.length;
        const pos = at ? { x: Math.max(0, at.x), y: Math.max(14, at.y) } : { x: 20 + (n % 5) * 150, y: 30 + Math.floor(n / 5) * 80 };
        const id = addNode(desc(), nodeTypes, type, pos);
        if (nodeTypes[type]?.samples && getSampleIds().length) def().samples = { ...def().samples, [id]: getSampleIds()[0] };
        selected = { kind: 'node', id };
        say('');
        renderPanel();
        structure();
        if (type === 'msg') beginMsgEdit(id);   // a new message: type at once
      } catch (err) {
        say(err.message);
      }
    },
    // Puts a new node into the middle of a wire (the right-click menu on a wire): it is wired to both ends, and the nodes to
    // the right of its place move over so it has room and nothing overlaps.
    insertIntoWire(type, index) {
      if (!instId) return;
      const before = structuredClone(def().graph ?? null);
      try {
        const link = [...desc().connections[index]];
        const d = desc(), byId = id => d.nodes.find(n => n.id === id);
        const A = byId(link[0].split('.')[0]), B = byId(link[1].split('.')[0]);
        const tdef = nodeTypes[type], size = nodeBox(tdef, { type, x: 0, y: 0 });
        const pa = portPos(A, nodeTypes[A.type], 'out', nodeTypes[A.type].outputs.indexOf(link[0].split('.')[1]));
        const pb = portPos(B, nodeTypes[B.type], 'in', inputsOf(B, nodeTypes[B.type]).indexOf(link[1].split('.')[1]));
        const GAP = 36, need = size.w + 2 * GAP, room = pb.x - pa.x, dx = Math.max(0, need - room);
        const midX = (pa.x + pb.x) / 2, midY = (pa.y + pb.y) / 2;
        const moved = d.nodes.filter(n => n.x !== undefined && n.x + nodeBox(nodeTypes[n.type], n).w / 2 > midX);
        const id = addNode(d, nodeTypes, type, { x: Math.max(0, midX - size.w / 2), y: Math.max(14, midY - size.h / 2) });
        for (const n of moved) if (n.id !== id) n.x += dx;
        const node = byId(id);
        node.x = Math.max(0, (pa.x + pb.x + dx) / 2 - size.w / 2);
        if (nodeTypes[type]?.samples && getSampleIds().length) def().samples = { ...def().samples, [id]: getSampleIds()[0] };
        insertOnWire(d, nodeTypes, id, link);
        selected = { kind: 'node', id };
        group.clear();
        say(`${id} is now in that wire`);
        renderPanel();
        structure();
        dirty = true;
      } catch (err) {
        if (before) def().graph = before;
        say(err.message);
        renderPanel();
        dirty = true;
      }
    },
    // Swaps a node for one of another type (the right-click menu on a node), keeping its place, wires and shared parameters.
    replace(id, type) {
      if (!instId) return;
      try {
        const { id: now, renamed } = replaceNode(desc(), nodeTypes, id, type);
        if (renamed) {   // what pointed at the old id follows it
          const d = def();
          d.exposed = (d.exposed ?? []).map(e => (e.node === renamed ? { ...e, node: now } : e));
          if (d.commands) d.commands = d.commands.map(c => (c.node === renamed ? { ...c, node: now } : c));
          if (d.samples && renamed in d.samples) { const { [renamed]: smp, ...rest } = d.samples; d.samples = nodeTypes[type]?.samples ? { ...rest, [now]: smp } : rest; }
        } else if (def().samples?.[now] && !nodeTypes[type]?.samples) { const { [now]: _gone, ...rest } = def().samples; def().samples = rest; }
        if (nodeTypes[type]?.samples && !def().samples?.[now] && getSampleIds().length) def().samples = { ...def().samples, [now]: getSampleIds()[0] };
        pruneDef(def(), nodeTypes);   // exposed parameters and commands the new type does not have go
        selected = { kind: 'node', id: now };
        group.clear();
        say(`${id} is now a ${type}${renamed ? ` (${now})` : ''}.`);
        renderPanel();
        structure();
      } catch (err) {
        say(err.message);
      }
    },
    // Draws the panel again, for when parameters were changed from outside (a preset).
    refreshPanel() { renderPanel(); dirty = true; },
    // The rows behind the two parameter panels (what they draw), for the tests and for anything that wants the values.
    paramRows() { const node = selected?.kind === 'node' ? desc().nodes.find(n => n.id === selected.id) : null; return node ? shownRows(rowsFor(node, nodeTypes[node.type])) : []; },
    exposedRows,
    // Changes the width of the graph area in CSS pixels; the graph is drawn again at once.
    fit(width) {
      const w = Math.round(Math.max(400, width));
      if (w === W) return W;
      W = w;
      sizeBacking();
      dirty = true;
      draw();   // at once: the observer runs after the frame's callbacks, so waiting for the next frame shows a cleared canvas
      return W;
    },
    get width() { return W; },
    // Changes the height of the graph area in CSS pixels (the width stays); the graph is drawn again at once.
    resize(height) {
      H = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, height)));
      if (paramPanel) (paramPanel.parentElement ?? paramPanel).style.maxHeight = `${H - 2}px`;
      sizeBacking();   // a new size clears the canvas and its transform
      dirty = true;
      draw();
      return H;
    },
    get height() { return H; },
    get selectedNode() { return selected?.kind === 'node' ? selected.id : null; },
    draw,
    // the floating exposed-parameters window: on or off, and kept current while another screen is showing
    float(on) { floatOn = !!on; renderFloat(); },
    floatPanel,   // the following panel drawn in a window of its own (see main.js)
    nodePanel, nodeIdsOf, drawMap, nodeAt: nodeAtMap,   // one node's parameters in a panel of the caller's, and the cropped graph map (the picture window's Parameters tab)
    machinePanel,   // a parameter panel for any one machine, in an element of the page's own (see src/ui/paramfloats.js)
    refreshExposed() { renderExposed(); },   // a meta machine's Selections changed: its parameter rows are the ones it plays
    live() { followLive(); },
    get floating() { return !!floatView?.open; },
    get instrument() { return instId; },
    get octave() { return octave; },
    releaseKeys,
  };
}
