// A parsed project on an engine that runs, with none of the tracker's screens: for the player (wax-player.js) and the Strudel page
// (src/live/page). Returns the song's lanes as they are sent to the engine.
import { prepareSong } from '../seq/lane.js';
import { ensurePool, slotsOf, sampleMessage, syncSamplerStereo } from '../project/ops.js';

export function openOnEngine(engine, { song, instruments, samples }) {
  engine.reset();
  ensurePool(samples, engine.ctx.sampleRate);
  for (const [id, def] of Object.entries(instruments)) {
    syncSamplerStereo(def, samples);
    engine.loadInstrument(id, def.graph);
    for (const node of Object.keys(def.samples ?? {})) slotsOf(def.samples[node]).forEach((sampleId, slot) => { if (samples[sampleId]) engine.sendToNode(id, node, sampleMessage(samples[sampleId], slot)); });
  }
  const lanes = prepareSong(song, instruments, engine.registry).map(({ id, instrument, columns, pages, mask, auto }) => ({ id, instrument, columns, pages, mask, auto }));
  engine.setSong(song);
  for (const lane of lanes) engine.setLane(lane);
  return lanes;
}
