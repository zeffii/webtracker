// Djembe: a goblet hand drum, with a few eccentric habits. A goatskin head rings as a bank of modes (the ratios of a round skin), the
// goblet's hollow body booms under it (a Helmholtz resonance, the drum's bass), and the hand adds its crack. On top of the pitch the head
// makes itself, a drawn curve bends every hit.
//   stroke    how the head is hit, as a slide: 0 bass (the palm in the middle: the body booms, the head hardly rings), 0.5 tone (the flat
//             fingers at the edge: the head rings open), 1 slap (the fingertips crack at the edge: bright, short, a crack of noise). Every
//             point between is a mix of the neighbours, so it can be a pattern command
//   decay     ms for an open tone to fall 60 dB; the stroke scales it
//   skin      how much faster the high modes die than the low ones: higher is a duller, wetter skin
//   bend      the skin tightens as it swings: a hard hit starts sharp and falls to its pitch as it dies away
//   goblet    the level of the body's boom; `bodyhz` its pitch (a big goblet is low)
//   rattle    the metal jingles laced to the rim: they buzz while the head moves
//   chaos     the eccentric part: the head's main mode pulls on the pitch of all the others, so a loud hit growls and chirps
//   crack     the noise of the hand on the skin; it follows the stroke, so a slap cracks and a bass hit does not
//   human     every hit a little different: its pitch, level and where the hand lands
//   draw      how far the drawn pitch curve reaches, in semitones either way: the middle of the drawing is no change, the top this many
//             semitones up, the bottom this many down. `drawms` is how long the drawing lasts from the hit (it holds its last value after)
//   tune, vel, level   the pitch against the note, how much the velocity counts, the output level
// The note is the pitch of the head's main tone. Monophonic: a new hit adds to what is ringing; the voices node makes it polyphonic.
// data.env.pitch is the drawn pitch curve (bezier.js).
import { cleanSpline, envelopeTable, readEnvelope } from './bezier.js';

const SPEC = [
  { name: 'stroke', min: 0, max: 1, def: 0.5 },
  { name: 'decay', min: 30, max: 2000, def: 380 },      // ms for an open tone to fall 60 dB
  { name: 'skin', min: 0, max: 1, def: 0.4 },
  { name: 'bend', min: 0, max: 1, def: 0.35 },
  { name: 'goblet', min: 0, max: 1, def: 0.5 },
  { name: 'bodyhz', min: 40, max: 200, def: 82 },        // Hz
  { name: 'rattle', min: 0, max: 1, def: 0 },
  { name: 'chaos', min: 0, max: 1, def: 0.15 },
  { name: 'crack', min: 0, max: 1, def: 0.5 },
  { name: 'human', min: 0, max: 1, def: 0.3 },
  { name: 'draw', min: 0, max: 24, def: 12 },            // semitones either way at the top and bottom of the drawing
  { name: 'drawms', min: 20, max: 4000, def: 400 },      // ms the drawing lasts
  { name: 'tune', min: -48, max: 48, def: 0 },
  { name: 'vel', min: 0, max: 1, def: 0.6 },
  { name: 'level', min: 0, max: 1, def: 0.6 },
];
const P = {};
SPEC.forEach((s, i) => { P[s.name] = i; });

// The head's modes: the ratios of a round skin and how loud each starts in an open tone. The radial ones (the first and the fourth, which
// have no node line through the middle) are the ones a hit in the middle still rings.
export const MODES = [
  { ratio: 1, weight: 1, radial: true },
  { ratio: 1.594, weight: 0.62 },
  { ratio: 2.136, weight: 0.46 },
  { ratio: 2.296, weight: 0.36, radial: true },
  { ratio: 2.653, weight: 0.28 },
  { ratio: 2.918, weight: 0.22 },
  { ratio: 3.156, weight: 0.18 },
  { ratio: 3.501, weight: 0.15 },
  { ratio: 3.6, weight: 0.13 },
  { ratio: 4.06, weight: 0.11 },
];
const COUNT = MODES.length;

// Three strokes and how they differ; `stroke` slides between them: bass (0), tone (0.5), slap (1).
const BASS = { decay: 0.7, bright: -1.2, crack: 0.1, body: 1, centre: 1, level: 1 };
const TONE = { decay: 1, bright: 0, crack: 0.25, body: 0.35, centre: 0, level: 1 };
const SLAP = { decay: 0.45, bright: 1.4, crack: 1, body: 0.12, centre: 0, level: 1.1 };
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, a[k] + (b[k] - a[k]) * t]));
const strokeAt = s => (s < 0.5 ? mix(BASS, TONE, s * 2) : mix(TONE, SLAP, (s - 0.5) * 2));

// The drawing a node plays until one is drawn: flat in the middle, no change to the pitch.
export const FLAT_PITCH = () => [{ x: 0, y: 0.5, l: null, r: [0, 0] }, { x: 1, y: 0.5, l: [0, 0], r: null }];
// A few starting shapes for the drawing editor (not sounds: the drawing only, as the other drawn nodes offer)
export const PITCH_PRESETS = {
  flat: FLAT_PITCH,
  drop: () => [{ x: 0, y: 0.8, l: null, r: [0.08, -0.25] }, { x: 1, y: 0.5, l: [-0.5, 0], r: null }],
  rise: () => [{ x: 0, y: 0.5, l: null, r: [0.4, 0] }, { x: 1, y: 0.62, l: [-0.3, 0], r: null }],
  wobble: () => [{ x: 0, y: 0.5, l: null, r: [0.08, 0.15] }, { x: 0.25, y: 0.6, l: [-0.06, 0], r: [0.06, 0] }, { x: 0.5, y: 0.42, l: [-0.06, 0], r: [0.06, 0] }, { x: 0.75, y: 0.55, l: [-0.06, 0], r: [0.06, 0] }, { x: 1, y: 0.5, l: [-0.08, 0], r: null }],
};

const NODE = {
  type: 'djembe',
  inputs: [],
  outputs: ['out'],
  category: 'Sources',
  generator: true,
  shape: 'rounded',
  glyph: 'djembe',
  editor: 'djembe',   // the patcher panel offers the drawn pitch curve
  kinds: { out: 'stereo' },
  params: SPEC,
  create({ sampleRate, data }) {
    const phase = new Float64Array(COUNT), amp = new Float64Array(COUNT), decay = new Float64Array(COUNT), freq = new Float64Array(COUNT);
    let note = 60, velocity = 1, pending = false, age = 1e9;
    let start0 = 1e-9;                 // the main mode's level at the hit, which the bend and the chaos measure against
    let bodyPhase = 0, bodyAmp = 0, crackAmp = 0, hp = 0, hpx = 0, lp = 0, hitGain = 1;
    let rb1 = 0, rb2 = 0;              // the jingles' band-pass state
    let pitchTable = envelopeTable(cleanSpline(data?.env?.pitch, FLAT_PITCH));
    let seed = 0x1b873593;
    const rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296 * 2 - 1; };
    const TWO_PI = 2 * Math.PI;

    return {
      message(msg) { if (msg.type === 'env' && msg.slot === 'pitch') pitchTable = envelopeTable(cleanSpline(msg.points, FLAT_PITCH)); },
      note(msg) {
        if (msg.type === 'noteOn') { note = msg.note; velocity = Math.max(0, Math.min(1, msg.vel ?? 1)); pending = true; }
        else if (msg.type === 'noteCut') { amp.fill(0); bodyAmp = crackAmp = 0; }
      },
      process(inputs, outputs, n, params, slots) {
        const [outL, outR] = outputs[0];
        const g = name => params[slots[P[name]]];
        const human = g('human'), s = strokeAt(g('stroke'));
        const base = 440 * Math.pow(2, (note + g('tune') - 69) / 12);

        if (pending) {
          pending = false; age = 0;
          const velAmt = g('vel'), loud = 1 - velAmt + velAmt * velocity;
          const pitchJitter = 1 + rand() * 0.01 * human, levelJitter = 1 - Math.abs(rand()) * 0.25 * human;
          hitGain = loud * levelJitter * s.level;
          const bright = s.bright + (velocity - 0.7) * velAmt * 1.2 + rand() * 0.3 * human;   // a hard hit, or a slap, wakes the high modes
          const ring = g('decay') * 0.001 * s.decay, skin = g('skin');
          for (let k = 0; k < COUNT; k++) {
            const m = MODES[k];
            freq[k] = base * m.ratio * pitchJitter;
            const centre = m.radial ? 1 : 1 - 0.85 * s.centre;   // a hit in the middle leaves the modes with a line through it still
            amp[k] += m.weight * centre * Math.pow(m.ratio, bright) * hitGain;
            const t60 = Math.max(0.004, ring * Math.pow(m.ratio, -skin * 1.6));
            decay[k] = Math.pow(10, -3 / (t60 * sampleRate));
          }
          start0 = Math.max(1e-6, amp[0]);
          bodyAmp += g('goblet') * s.body * hitGain * 1.6; bodyPhase = 0;
          crackAmp = g('crack') * s.crack * hitGain;
        }
        const out = g('level') * 0.28;
        const bend = g('bend') * (0.4 + 0.6 * velocity), chaos = g('chaos'), rattle = g('rattle');
        const drawRange = g('draw'), drawLen = Math.max(1, g('drawms') * 0.001 * sampleRate);
        const bodyHz = g('bodyhz'), bodyDecay = Math.exp(-1 / (0.16 * sampleRate)), crackDecay = Math.exp(-1 / (0.005 * sampleRate));
        const hpCoef = Math.exp(-2 * Math.PI * 1500 / sampleRate), lpCoef = 1 - Math.exp(-2 * Math.PI * 8000 / sampleRate);
        // the jingles: a band-pass round 4.2 kHz (RBJ, constant 0 dB peak)
        const w0 = 2 * Math.PI * Math.min(4200, 0.45 * sampleRate) / sampleRate, alpha = Math.sin(w0) / (2 * 3);
        const ra0 = 1 + alpha, rb0 = alpha / ra0, ra1 = -2 * Math.cos(w0) / ra0, ra2 = (1 - alpha) / ra0;
        for (let i = 0; i < n; i++) {
          // the pitch: the bend of the swinging skin (the main mode's level, squared), and the drawn curve, in semitones
          const swing = amp[0] / start0, tension = 1 + 0.3 * bend * swing * swing;
          const drawn = Math.pow(2, (readEnvelope(pitchTable, age / drawLen) - 0.5) * 2 * drawRange / 12);
          const lift = tension * drawn;
          // the main mode first: the others hear where it is (chaos)
          let y = 0, y0 = 0;
          if (amp[0] > 1e-7) {
            phase[0] += freq[0] * lift / sampleRate; phase[0] -= Math.floor(phase[0]);
            y0 = Math.sin(TWO_PI * phase[0]) * amp[0];
            y += y0; amp[0] *= decay[0];
          }
          const pull = 1 + chaos * 0.12 * y0 / start0;
          for (let k = 1; k < COUNT; k++) {
            if (amp[k] < 1e-7) continue;
            phase[k] += freq[k] * lift * pull / sampleRate; phase[k] -= Math.floor(phase[k]);
            y += Math.sin(TWO_PI * phase[k]) * amp[k];
            amp[k] *= decay[k];
          }
          if (bodyAmp > 1e-7) {   // the goblet: a low boom that starts a little sharp, and follows the drawn curve a little
            bodyPhase += bodyHz * (1 + 0.25 * Math.exp(-age / (0.012 * sampleRate))) * Math.pow(drawn, 0.25) / sampleRate; bodyPhase -= Math.floor(bodyPhase);
            y += Math.sin(TWO_PI * bodyPhase) * bodyAmp; bodyAmp *= bodyDecay;
          }
          const r = rand();
          if (crackAmp > 1e-6) {   // the hand on the skin: noise through a high-pass and a low-pass, gone in a few milliseconds
            hp = r - hpx + hpCoef * hp; hpx = r;
            lp += (hp - lp) * lpCoef;
            y += lp * crackAmp * 1.3; crackAmp *= crackDecay;
          }
          if (rattle > 0 && start0 > 1e-6) {   // the jingles buzz while the head moves: noise, band-passed, opened by the head's swing
            const v = rb0 * r + rb1;
            rb1 = -ra1 * v + rb2; rb2 = -rb0 * r - ra2 * v;
            y += v * rattle * Math.abs(y0) / start0 * hitGain * 0.9;
          }
          age++;
          const o = y * out;
          outL[i] = o; outR[i] = o;
        }
        if (!Number.isFinite(hp + lp + bodyPhase + rb1 + rb2)) { hp = lp = hpx = rb1 = rb2 = 0; amp.fill(0); bodyAmp = 0; }
      },
    };
  },
};

export default NODE;
