// Plays the Strudel page's examples: Wax's own engine with the demo song codelane2, whose code lane is given the example as its one clip,
// looped. One example plays at a time. The engine starts with the first press of play (a browser allows no sound before a click).
import { Engine } from '../../audio/engine.js';
import { parseProject } from '../../project/file.js';
import { ensureMaster } from '../../instruments.js';
import { openOnEngine } from '../../player/open.js';
import { livePayload, paramResolver } from '../lanes.js';
import { BAR_TICKS } from '../example.js';

const SONG = new URL('../../project/demos/codelane2.wax', import.meta.url);

let starting = null, band = null;   // band: { engine, project, codeLane, settings } once the engine runs
let clip = null;                    // what plays: { code, ticks }

async function start() {
  const engine = new Engine();
  const [text] = await Promise.all([fetch(SONG, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`the demo song: ${r.status}`); return r.text(); }), engine.start()]);
  const project = parseProject(text);
  ensureMaster(project);
  engine.liveOf = id => (id === band?.codeLane.id && clip ? payload() : null);
  const codeLane = openOnEngine(engine, project).find(lane => project.instruments[lane.instrument].live);
  band = { engine, project, codeLane, settings: Float32Array.from(engine.registry.values) };
}

// The code lane's events: the example as one clip that fills the song.
function payload() {
  const { engine: { registry }, project: { instruments }, codeLane } = band;
  const lane = { id: codeLane.id, patterns: { example: clip.pattern }, placements: [{ puid: 'example', start: 0, length: clip.ticks }] };
  return livePayload(lane, { songLength: clip.ticks, barTicks: BAR_TICKS, instruments, resolve: paramResolver(instruments, registry.slots, registry.meta), epoch: registry.slots.size });
}

// Starts `bars` bars of some code from the beginning, over and over.
export async function play(code, bars) {
  starting ??= start();
  try { await starting; } catch (err) { starting = null; throw err; }
  const { engine, project, codeLane, settings } = band;
  await engine.wake();
  engine.stop();
  engine.registry.values.set(settings);   // (what the last example turned is turned back)
  clip = { pattern: { code, length: bars * BAR_TICKS }, ticks: bars * BAR_TICKS };
  engine.setSong({ ...project.song, length: clip.ticks, loop: { start: 0, end: clip.ticks } });
  engine.setLane(codeLane);
  engine.play(0);
}

// Other code for what plays, without stopping it (a mistake in it keeps the last code that worked).
export function change(code) {
  if (!clip) return;
  clip.pattern.code = code;
  band.engine.setLane(band.codeLane);
}

export function stop() { band?.engine.stop(); clip = null; }

// Where it is, in ticks from the example's start.
export const position = () => (clip ? band.engine.position % clip.ticks : null);
