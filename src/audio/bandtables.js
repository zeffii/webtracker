// Builds the osc node's band-limited tables on the main thread, in the background, and sends them to the audio
// thread, so playing a wave at clean quality never makes the audio thread stop to build one (bandlimit.js).
//
// The fixed waves are queued as the engine starts. A drawn wave is queued when a machine with an osc node is loaded,
// and again a moment after it is redrawn (while the pen is moving, only the last drawing counts). One table is built
// per turn of the event loop, so the page stays responsive. Built tables are kept, so a restarted engine gets them again.
import { bandLimitedTable } from './nodes/bandlimit.js';
import { normalizeWave } from './nodes/waves.js';
import { OSC_SHAPES, drawnShape, fixedTableKey, drawnTableKey } from './nodes/oscshapes.js';

const DRAWN_KEEP = 32;     // drawn waves' tables kept here at most, as on the audio thread
const REDRAW_WAIT = 200;   // ms after the last change to a drawing before its table is built

export class BandTableBuilder {
  constructor(send) {
    this.send = send;             // (key, levels) -> posts one table to the audio thread
    this.built = new Map();       // key -> levels
    this.queue = new Map();       // key -> shape, waiting to be built
    this.waiting = new Map();     // `${instrument}/${node}` -> timer of a drawing still being changed
    this.busy = false;
  }

  // On (re)start: send what is built already, then queue the fixed waves.
  start() {
    for (const [key, levels] of this.built) this.send(key, levels);
    for (const wave of Object.keys(OSC_SHAPES)) this.want(fixedTableKey(wave), OSC_SHAPES[wave]);
  }

  // Every drawn wave of the osc nodes in a compiled machine.
  wantGraph(graph) {
    for (const node of graph.nodes ?? []) if (node.type === 'osc') this.wantDrawn(node.data?.wave);
  }

  wantDrawn(points) {
    const wave = normalizeWave(points);
    this.want(drawnTableKey(wave), drawnShape(wave));
  }

  // A drawing that changed: built once it has been still for a moment.
  redrawn(instrument, node, points) {
    const id = `${instrument}/${node}`;
    clearTimeout(this.waiting.get(id));
    this.waiting.set(id, setTimeout(() => { this.waiting.delete(id); this.wantDrawn(points); }, REDRAW_WAIT));
  }

  want(key, shape) {
    if (this.built.has(key) || this.queue.has(key)) return;
    this.queue.set(key, shape);
    this.buildSoon();
  }

  buildSoon() {
    if (this.busy || !this.queue.size) return;
    this.busy = true;
    setTimeout(() => this.buildNext(), 0);
  }

  buildNext() {
    this.busy = false;
    const [key, shape] = this.queue.entries().next().value;
    this.queue.delete(key);
    const { levels } = bandLimitedTable(shape);
    this.keep(key, levels);
    this.send(key, levels);
    this.buildSoon();
  }

  keep(key, levels) {
    this.built.set(key, levels);
    const drawn = [...this.built.keys()].filter(k => k.startsWith('drawn:'));
    for (const old of drawn.slice(0, Math.max(0, drawn.length - DRAWN_KEEP))) this.built.delete(old);
  }
}
