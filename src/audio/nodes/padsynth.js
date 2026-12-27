// Pad synth: a few harmonics, each smeared into a band of frequencies with random phases (the PADsynth idea), made into a table and
// played at the note's speed. The result has no edge and no two cycles alike: a slow, wide, evolving pad. The oscillator on its own,
// without the envelope, is the spread oscillator (spreadosc).
//   bandwidth  how far the first harmonic is smeared, in cents: narrow is a clear tone, wide is a choir or a wash
//   spread     how much more the higher harmonics are smeared (0 the same, 1 in proportion to the harmonic number)
//   tilt       dB per octave across the harmonics (negative darkens)
//   evenodd    -1 silences the even harmonics (hollow), +1 the odd ones
//   stretch    harmonic n sits at n * f * sqrt(1 + B n^2): 0 is harmonic, more is bell-like
//   harmonics  how many are used (1 to 64)
//   width      0 is mono, 1 the left and right tables (different random phases) as they are
//   motion     a slow wobble of each side's pitch against the other, up to 12 cents
//   filter     1 puts a low-pass after it (steeplowpass.js): cutoff, res, keytrack, and an envelope of its own (fatk, fdec, fsus, frel) that
//              moves the cutoff by fenv octaves. 0, the default, leaves the sound as it is.
// The table is chosen when a note starts, so changes to bandwidth to harmonics are heard from the next note. Monophonic, last note wins,
// with glide.
import { Adsr } from './adsr.js';
import { SpreadVoice } from './padcore.js';
import { SteepLowPass } from './steeplowpass.js';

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
  { name: 'glide', min: 0, max: 2000, def: 0 },
  { name: 'atk', min: 0.1, max: 5000, def: 900 },
  { name: 'dec', min: 1, max: 5000, def: 800 },
  { name: 'sus', min: 0, max: 1, def: 0.9 },
  { name: 'rel', min: 1, max: 5000, def: 1500 },
  { name: 'vel', min: 0, max: 1, def: 0.4 },
  { name: 'level', min: 0, max: 1, def: 0.5 },
  { name: 'quality', min: 0, max: 2, def: 0, int: true },   // 0 standard, 1 eco (a shorter table), 2 high (a longer one)
  { name: 'filter', min: 0, max: 1, def: 0, int: true },     // 0 off, 1 on; what needs it is greyed while it is off
  { name: 'cutoff', min: 20, max: 20000, def: 500, needs: 'filter' },   // Hz
  { name: 'res', min: 0, max: 1, def: 0.15, needs: 'filter' },
  { name: 'fenv', min: -8, max: 8, def: 3, needs: 'filter' },           // octaves of cutoff the filter envelope adds
  { name: 'keytrack', min: 0, max: 1, def: 0.5, needs: 'filter' },
  { name: 'fatk', min: 0.1, max: 5000, def: 1200, needs: 'filter' },    // filter envelope, ms
  { name: 'fdec', min: 1, max: 5000, def: 2500, needs: 'filter' },
  { name: 'fsus', min: 0, max: 1, def: 0.4, needs: 'filter' },
  { name: 'frel', min: 1, max: 5000, def: 1500, needs: 'filter' },
];
const P = {};
SPEC.forEach((s, i) => { P[s.name] = i; });

const SUB_BLOCK = 8;      // samples between two settings of the cutoff
const SWITCH_MS = 20;     // switching the filter while a note sounds is a crossfade

export default {
  type: 'padsynth',
  inputs: ['pitch', 'cut'],   // both in octaves
  outputs: ['out'],
  category: 'Sources',
  generator: true,
  adsr: [{ atk: 'atk', dec: 'dec', sus: 'sus', rel: 'rel' }, { atk: 'fatk', dec: 'fdec', sus: 'fsus', rel: 'frel', needs: 'filter' }],
  shape: 'rounded',
  glyph: 'padsynth',
  kinds: { pitch: 'control', cut: 'control', out: 'stereo' },
  params: SPEC,
  create({ sampleRate, connected, maxBlock = 512, shared = {} }) {
    const pitchOn = connected[0], cutOn = connected[1];
    const amp = new Adsr(sampleRate), sweep = new Adsr(sampleRate), lowpass = new SteepLowPass(sampleRate), osc = new SpreadVoice(sampleRate, maxBlock, shared);
    let note = 60, pos = 60, velocity = 1, started = false, silent = true;   // started: a note has come since the last block; silent: it came to a silent voice
    let wet = 0;   // how much of the filtered sound is heard: 0 or 1, or on the way when the filter was just switched

    // The filter over a block, in place.
    function filterBlock(outL, outR, n, on, g, cutIn) {
      sweep.set(g('fatk'), g('fdec'), g('fsus'), g('frel'));
      const cutoff = g('cutoff'), res = g('res'), depth = g('fenv'), keyOct = (g('keytrack') * (pos - 60)) / 12, step = 1000 / (SWITCH_MS * sampleRate);
      if (wet === 0) lowpass.reset();
      for (let i = 0; i < n; i++) {
        const e = sweep.next();
        if (i % SUB_BLOCK === 0) lowpass.set(cutoff * Math.pow(2, depth * e + keyOct + (cutIn ? cutIn[i] : 0)), res);
        lowpass.next(outL[i], outR[i]);
        if (wet !== on) wet = on ? Math.min(1, wet + step) : Math.max(0, wet - step);
        outL[i] = wet * lowpass.left + (1 - wet) * outL[i];
        outR[i] = wet * lowpass.right + (1 - wet) * outR[i];
      }
    }
    return {
      get busy() { return !amp.idle; },   // the release runs to its end, so the voice's next note starts afresh
      note(msg) {
        if (msg.type === 'noteOn') {
          if (amp.idle) { pos = msg.note; silent = true; }   // (a note on a sounding voice only moves the pitch)
          started = true;
          note = msg.note; velocity = msg.vel ?? 1;
          amp.on(); sweep.on();
        } else if (msg.type === 'noteOff' || msg.type === 'allOff') { amp.off(); sweep.off(); }
        else if (msg.type === 'noteCut') { amp.cut(); sweep.cut(); }
      },
      process(inputs, outputs, n, params, slots) {
        const [outL, outR] = outputs[0];
        if (amp.idle) { outL.fill(0, 0, n); outR.fill(0, 0, n); return; }
        const g = name => params[slots[P[name]]];
        amp.set(g('atk'), g('dec'), g('sus'), g('rel'));
        const filterOn = g('filter') >= 0.5 ? 1 : 0;
        const glideMs = g('glide');
        if (glideMs > 0.5) pos += (note - pos) * (1 - Math.exp(-n / (sampleRate * glideMs * 0.001 / 3)));
        else pos = note;
        if (started) {
          osc.start(note, g('quality'), { bandwidth: g('bandwidth'), spread: g('spread'), tilt: g('tilt'), evenodd: g('evenodd'), stretch: g('stretch'), harmonics: g('harmonics') }, silent);
          if (silent) { wet = filterOn; lowpass.reset(); }
          started = silent = false;
        }
        const freq = 440 * Math.pow(2, (pos + g('tune') - 69) / 12);
        osc.render(n, freq * (pitchOn ? Math.pow(2, inputs[0][0]) : 1), g('motion'), g('width'), outL, outR);
        if (filterOn || wet > 0) filterBlock(outL, outR, n, filterOn, g, cutOn ? inputs[1] : null);
        const level = g('level') * (1 - g('vel') + g('vel') * velocity);
        for (let i = 0; i < n; i++) { const e = amp.next() * level; outL[i] *= e; outR[i] *= e; }
      },
    };
  },
};
