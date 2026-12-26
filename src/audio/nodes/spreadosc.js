// Spread oscillator: the sound source of the pad synth (padsynth) on its own, with no envelope, so it can go through any filter, amp
// and envelope you wire after it. A few harmonics, each smeared into a band of frequencies with random phases, made into a table
// and played at the note's speed. Silent until the first note; the last note sets the pitch.
// Settings are as the pad synth's (bandwidth, spread, tilt, evenodd, stretch, harmonics, width, motion); the table is chosen when a
// note starts, so changes to the first six are heard from the next note. `fm` bends the pitch, in octaves.
import { SpreadVoice } from './padcore.js';

const SPEC = [
  { name: 'bandwidth', min: 1, max: 400, def: 45 },
  { name: 'spread', min: 0, max: 2, def: 1 },
  { name: 'tilt', min: -12, max: 12, def: 0 },
  { name: 'evenodd', min: -1, max: 1, def: 0 },
  { name: 'stretch', min: 0, max: 1, def: 0 },
  { name: 'harmonics', min: 1, max: 64, def: 32, int: true },
  { name: 'width', min: 0, max: 1, def: 0.8 },
  { name: 'motion', min: 0, max: 1, def: 0.4 },
  { name: 'tune', min: -48, max: 48, def: 0 },
  { name: 'level', min: 0, max: 1, def: 0.5 },
  { name: 'quality', min: 0, max: 2, def: 0, int: true },   // 0 standard, 1 eco (a shorter table), 2 high (a longer one)
];
const P = {};
SPEC.forEach((s, i) => { P[s.name] = i; });

export default {
  type: 'spreadosc',
  inputs: ['fm'],   // octaves, per block
  outputs: ['out'],
  category: 'Sources',
  generator: true,
  shape: 'rounded',
  glyph: 'padsynth',
  kinds: { fm: 'control', out: 'stereo' },
  params: SPEC,
  create({ sampleRate, connected, maxBlock = 512, shared = {} }) {
    const fmOn = connected[0];
    const osc = new SpreadVoice(sampleRate, maxBlock, shared);
    let note = 60, sounding = false, started = false, silent = true;   // started: a note has come since the last block; silent: it came to a silent voice
    return {
      note(msg) {
        if (msg.type === 'noteOn') { if (!sounding) silent = true; note = msg.note; sounding = started = true; }
        else if (msg.type === 'noteCut') sounding = false;
      },
      process(inputs, outputs, n, params, slots) {
        const [outL, outR] = outputs[0];
        if (!sounding) { outL.fill(0, 0, n); outR.fill(0, 0, n); return; }
        const g = name => params[slots[P[name]]];
        if (started) {
          osc.start(note, g('quality'), { bandwidth: g('bandwidth'), spread: g('spread'), tilt: g('tilt'), evenodd: g('evenodd'), stretch: g('stretch'), harmonics: g('harmonics') }, silent);
          started = silent = false;
        }
        const freq = 440 * Math.pow(2, (note + g('tune') - 69) / 12);
        osc.render(n, freq * (fmOn ? Math.pow(2, inputs[0][0]) : 1), g('motion'), g('width'), outL, outR);
        const level = g('level');
        for (let i = 0; i < n; i++) { outL[i] *= level; outR[i] *= level; }
      },
    };
  },
};
