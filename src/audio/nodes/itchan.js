// One Impulse Tracker channel: an IT playroutine for IT files and IT-style patterns. Like the XM channel it plays instruments (keymaps,
// volume / panning / pitch envelopes with sustain and loop points, fadeout, pitch-pan separation), and on top of that it has what makes
// IT what it is:
//   * New Note Actions. A new note on the channel does not have to cut the one still playing: the old voice goes to the background and
//     is cut, carried on, released or faded (the instrument's NNA), and the duplicate check (DCT, DCA) can silence background voices
//     that play the same note, sample or instrument. Up to MAX_BACK voices play behind the host voice.
//   * A resonant low-pass filter on every voice: cutoff and resonance from the instrument, the Zxx effects, and a filter envelope.
//   * Sample sustain loops (kept while the key is down) and ping-pong loops, sample auto-vibrato.
//
// Timing is as for the XM channel: the song's tick is the IT tick, a row is `speed` song ticks, and a row starts when the Cmd column
// writes `fx` (command 01); the note, the Ins cell and the Vol cell of that tick come with it.
//
// The pattern cells:
//   note      C-0 to G-9 play a note, === is the key off, ^^^ cuts the host voice
//   Ins       the instrument (the sample, when the data has no instruments), 00 is number 1
//   Vol       the volume column byte, as in IT: 00-40 set volume, 41-4A fine up, 4B-54 fine down, 55-5E slide up, 5F-68 slide down,
//             69-72 portamento down, 73-7C portamento up, 80-C0 panning, C1-CA tone portamento, CB-D4 vibrato depth
//   Off       where a note starts in its sample, as the sampler's Off: 0000 the start, FFFF the end; with Cmd FF (the block count) below FFFF,
//             an exact frame (FF 0002 with Off 0300 is frame 2:0300); Cmd F0 puts it back to a fraction. The effect O wins on its row
//   Cmd 01    the effect word: the effect number (A is 1 ... Z is 26, written in hex) then the parameter byte, so 010404 is D04
// Effects: D volume slide, E/F portamento down/up, G tone portamento, H vibrato, I tremor, J arpeggio, K/L vibrato / tone portamento
// + volume slide, M channel volume, N channel volume slide, O sample offset, P pan slide, Q retrigger, R tremolo, S0-SF (S3 S4 S5
// waveforms, S7 NNA and envelope switches, S8 pan, S9E play forward, S9F play backward (on a note's row it starts backward, from
// the Off column's place or the effect O's, back towards the start; on its own it turns the playing sample round), SA high offset, SC note cut, SD note delay, SF macro), U fine vibrato, X pan, Y
// panbrello, Z filter (Z00-Z7F cutoff, Z80-Z8F resonance). A, B, C, SB, SE, T, V, W and S6 belong to the song: the importer plays them
// out into the arrangement, so here they do nothing.
//
// IT 3 mode (data.it3): stereo samples and crossfaded loops (the sample's loopXfade / susXfade), neither of which IT has.
// data (set by the importer, kept with the node): { linear, oldEffects, compatG, chanVol, chanPan, ins: [instrument or null],
//   smp: [sample extras] }, an instrument being { nna, dct, dca, fade, pps, ppc, gbv, pan, ifc, ifr, map: [120 slots, -1 for none],
//   notes: [120 notes] (optional remap), vol / pan / pit: envelope, filter: the pitch envelope moves the cutoff }, an envelope
//   { pts: [x0, y0, x1, y1, ...] (ticks, 0..64), ls, le, ss, se: point numbers or -1 }, and the sample extras { pp, spp (ping-pong
//   loop, ping-pong sustain loop), pan (-1: none, else 0..64), vib: [speed, depth, rate, type], proxy: { start, end, loop, sus } } (the
//   proxy is a stretch of the bank sample and loops of the slot's own: see buildSlot and graph/itchanmodel.js).
// Without data, instrument n plays sample slot n.
import { INTERP_NEAREST, INTERP_LINEAR, cubicHermite } from './interp.js';
const SPEC = [
  { name: 'ins', min: 0, max: 255, def: 0, int: true },
  { name: 'vcol', min: 0, max: 255, def: 0, int: true },
  { name: 'fx', min: 0, max: 0x1aff, def: 0, int: true },
  { name: 'level', min: 0, max: 1, def: 0.45 },
  { name: 'interp', min: 0, max: 2, def: 1, int: true },        // 0 nearest sample, 1 linear (the default), 2 cubic
  { name: 'offset', min: 0, max: 1, def: 0 },                        // the Off column: where a note starts, as a fraction of the sample (0000 start, FFFF end)
  { name: 'blockCount', min: 0, max: 65535, def: 65535, int: true },  // below 65535, Off holds the low four hex digits of a frame number and this the blocks of 65536 frames before it
  // The sampler's pitch commands, on top of the IT effects (they multiply the pitch the period gives). Times count in subticks.
  { name: 'subdivide', min: 1, max: 255, def: 6, int: true },          // subticks in a tick
  { name: 'portDown', min: 0, max: 65535, def: 0, int: true },         // slide down XX semitones over YY subticks
  { name: 'portUp', min: 0, max: 65535, def: 0, int: true },           // slide up XX semitones over YY subticks
  { name: 'portFineDown', min: 0, max: 65535, def: 0, int: true },     // down XX/256 semitone over YY subticks
  { name: 'portFineUp', min: 0, max: 65535, def: 0, int: true },       // up XX/256 semitone over YY subticks
  { name: 'portTo', min: 0, max: 65535 / 16, def: 0 },                 // a note after one still sounding glides to its pitch over this many subticks (0: a new note)
  { name: 'vibSpeed', min: 0, max: 65535 / 16, def: 0 },               // vibrato period in subticks; 0 off
  { name: 'vibDepth', min: 0, max: 65535 / 256, def: 0 },              // semitones
  { name: 'vibWave', min: 0, max: 3, def: 0, int: true },              // 0 sine, 1 triangle, 2 square, 3 saw
  { name: 'vibPhase', min: 0, max: 65535, def: 65535, int: true },     // every note starts its vibrato at this phase (XXYY of a turn); FFFF: free running
  { name: 'vibSync', min: 0, max: 65535, def: 0, int: true },          // sets the vibrato phase now
  { name: 'range', min: 0, max: 65535, def: 65535, int: true },        // play one of the sample's ranges (the sampler's F1): its start to its end, no loops; 65535 off
  // The sampler's volume slides, on top of the IT volume (they multiply it). XXYY: XX the time in subticks (or 10 ms steps for the Ms
  // ones), YY the amount; a new note takes the one that is set, and one written while a note plays slides it.
  { name: 'volLin', min: 0, max: 65535, def: 0, int: true },           // a straight slide to the level YY/40 (40 is the note's own level)
  { name: 'volLog', min: 0, max: 65535, def: 0, int: true },           // the same, even in dB
  { name: 'volDown', min: 0, max: 65535, def: 0, int: true },          // down by YY dB, even in dB
  { name: 'volUp', min: 0, max: 65535, def: 0, int: true },            // up by YY dB
  { name: 'volFineDown', min: 0, max: 65535, def: 0, int: true },      // down by YY/256 dB
  { name: 'volFineUp', min: 0, max: 65535, def: 0, int: true },        // up by YY/256 dB
  { name: 'volDownMs', min: 0, max: 65535, def: 0, int: true },        // as volDown, over 10 * XX milliseconds
  { name: 'volUpMs', min: 0, max: 65535, def: 0, int: true },
  { name: 'volFineDownMs', min: 0, max: 65535, def: 0, int: true },
  { name: 'volFineUpMs', min: 0, max: 65535, def: 0, int: true },
  { name: 'reverse', min: 0, max: 1, def: 0, int: true },   // written from the pattern (Cmd 0A): 1 the playing sample turns backward, 0 forward again (as S9F, S9E)
];
const RANGE_FADE = 0.002;   // seconds: a range's end fades out over this, finishing at the end
const PORT_NAMES = ['portDown', 'portUp', 'portFineDown', 'portFineUp'];
const VOL_NAMES = ['volLin', 'volLog', 'volDown', 'volUp', 'volFineDown', 'volFineUp', 'volDownMs', 'volUpMs', 'volFineDownMs', 'volFineUpMs'];
const VOL_FLOOR = 1e-6;   // a slide to nothing stops at -120 dB, as the sampler's
const P = {};
SPEC.forEach((s, i) => { P[s.name] = i; });

const SINE = [0, 24, 49, 74, 97, 120, 141, 161, 180, 197, 212, 224, 235, 244, 250, 253, 255, 253, 250, 244, 235, 224, 212, 197, 180, 161, 141, 120, 97, 74, 49, 24];
const MIDI_C0 = 12;
const C5 = 60;                         // the note a sample plays at its own rate (IT note numbers count from C-0)
const CUT_QUIET = 1e-5;                // below this gain a voice that is cut is not worth letting down
const MAX_BACK = 31;                   // background voices
const MAX_PERIOD = 32000;
const FADE_FULL = 65536;               // the fadeout volume of a new note; every tick of a fade takes 64 times the instrument's fadeout

// Pitch is kept as a "period": linear (64 to a semitone, higher notes have smaller periods) or Amiga (the classic table, times four).
// A note is counted in semitones from C-0 as an XM note would be (IT C-5 is the note an XM plays at 8363 Hz on C-4), a sample's own
// speed folded in as a tuning.
const periodOf = (note, linear) => (linear ? 7680 - (note - 12) * 64 : 1712 * Math.pow(2, (60 - note) / 12));
const rateOf = (period, linear) => (linear ? 8363 * Math.pow(2, (4608 - period) / 768) : 8363 * 1712 / period);

const wave = (kind, pos) => {   // -64..64 for a position 0..63 of the cycle: sine, ramp down, square (random is left to the caller)
  const w = kind & 3, p = pos & 63;
  if (w === 0) return (p & 32 ? -1 : 1) * Math.round(SINE[p & 31] / 4);
  if (w === 1) return 64 - p * 2;
  if (w === 2) return p < 32 ? 64 : -64;
  return 0;
};

const envValue = (env, pos) => {
  const p = env.pts, last = p.length - 2;
  if (pos <= p[0]) return p[1];
  for (let i = 0; i < last; i += 2) {
    const x0 = p[i], x1 = p[i + 2];
    if (pos < x1) return x1 > x0 ? p[i + 1] + (p[i + 3] - p[i + 1]) * (pos - x0) / (x1 - x0) : p[i + 3];
  }
  return p[last + 1];
};
// The position after `pos`, one song tick on: the envelope's rate (1 is IT's own speed) is how far it moves in a tick. The sustain loop
// holds while the key is down, the loop turns at its end.
const envNext = (env, pos, keyOn) => {
  const p = env.pts;
  const next = pos + env.rate;
  if (keyOn && env.ss >= 0 && next > p[env.se * 2]) return p[env.ss * 2];
  if (env.ls >= 0 && next > p[env.le * 2]) return p[env.ls * 2];
  return next;
};
// The sustain loop of a sample whose loop follows the pitch of the note (IT 3): its width is the drawn one times 2 to the power of
// `amount` for each octave above C-5 (1 keeps the loop's length in time the same, 0 its length in frames, negative the other way),
// grown or shrunk about its centre, or with its left or its right end held, and kept inside the sample.
const trackedSustain = (S, note, length) => {
  const { mode, amount } = S.strack, width = S.se - S.ss;
  const scaled = Math.min(length, Math.max(2, Math.round(width * Math.pow(2, Math.max(-6, Math.min(6, amount * (note - C5) / 12))))));
  let start = mode === 'left' ? S.ss : mode === 'right' ? S.se - scaled : Math.round((S.ss + S.se) / 2 - scaled / 2);
  start = Math.max(0, Math.min(length - scaled, start));
  return { start, end: start + scaled, xfade: Math.max(0, Math.min(S.sxf, start, scaled)) };
};
// The pitch commands' vibrato wave, -1..1 over a turn (0..1): sine, triangle, square, saw (the sampler's)
const vibShape = (w, ph) => (w === 1 ? 4 * Math.abs(ph - 0.5) - 1 : w === 2 ? (ph < 0.5 ? 1 : -1) : w === 3 ? 2 * ph - 1 : Math.sin(ph * 2 * Math.PI));
const validEnvelope = e => (e && Array.isArray(e.pts) && e.pts.length >= 2
  ? { pts: e.pts.map(Number), ls: e.ls ?? -1, le: e.le ?? -1, ss: e.ss ?? -1, se: e.se ?? -1, rate: Number(e.rate) > 0 ? Math.max(0.05, Math.min(16, Number(e.rate))) : 1 } : null);

export const FX = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, I: 9, J: 10, K: 11, L: 12, M: 13, N: 14, O: 15, P: 16, Q: 17, R: 18, S: 19, T: 20, U: 21, V: 22, W: 23, X: 24, Y: 25, Z: 26 };

export default {
  type: 'itchan',
  inputs: [],
  outputs: ['out'],
  category: 'Sources',
  samples: true,
  generator: true,
  shared: true,
  shape: 'rounded',
  glyph: 'itchan',
  editor: 'itchan',
  kinds: { out: 'stereo' },
  params: SPEC,
  create({ sampleRate, clock, data, emit }) {
    const it3 = data?.it3 === true;   // IT 3 mode: stereo samples and crossfaded loops, which IT itself does not have
    let linear = data?.linear !== false, oldEffects = data?.oldEffects === true, compatG = data?.compatG !== false;
    let hasInstruments = false, instruments = [];
    // The instrument table, from the node's data: also what the editor sends when an instrument is edited (running notes keep playing).
    const loadInstruments = list => {
      hasInstruments = Array.isArray(list) && list.length > 0;
      instruments = (Array.isArray(list) ? list : []).map(i => (i ? {
        nna: i.nna | 0, dct: i.dct | 0, dca: i.dca | 0, fade: i.fade | 0, pps: i.pps | 0, ppc: i.ppc ?? C5, gbv: i.gbv ?? 128,
        pan: i.pan ?? -1, ifc: i.ifc ?? -1, ifr: i.ifr ?? -1, map: Array.isArray(i.map) ? i.map : [], notes: Array.isArray(i.notes) ? i.notes : null,
        vol: validEnvelope(i.vol), pan2: validEnvelope(i.pan2), pit: validEnvelope(i.pit), filter: i.filter === true,
      } : null));
    };
    loadInstruments(data?.ins);
    let extras = Array.isArray(data?.smp) ? data.smp : [];
    const raw = [];   // the sample messages as the bank sent them, so a slot can be rebuilt when its proxy changes
    const bank = [];
    let dice = 0x2545f491;
    const random = () => { dice ^= dice << 13; dice >>>= 0; dice ^= dice >>> 17; dice ^= dice << 5; dice >>>= 0; return dice; };

    // channel state
    let chanVol = data?.chanVol ?? 64, chanPan = data?.chanPan ?? 32, cut = 127, res = 0;
    let curIns = 0;
    // The note the last row started and its volume then: a row that writes only the Off column (or the block count) starts it again from there.
    let lastNote = -1, lastNoteVol = 64, lastOff = -1, lastBlock = -1, lastRev = -1;
    // memories
    let memD = 0, memEF = 0, memG = 0, memI = 0, memJ = 0, memN = 0, memO = 0, memP = 0, memQ = 0, memS = 0, memHigh = 0, memVol = 0;
    let vibWave = 0, tremWave = 0, panWave = 0, vibPos = 0, vibSpeed = 0, vibDepth = 0, tremPos = 0, tremSpeed = 0, tremDepth = 0, panPos = 0, panSpeed = 0, panDepth = 0;
    let tremorCount = 0, tremorOn = true, retrigCount = 0, nnaOverride = -1, panbrelloOut = 0;
    // the row
    let cmd = 0, par = 0, vcol = 0, tickInRow = 0, delayedRow = null, noteCutAt = -1;
    let pendingNote = -1, pendingOff = false, pendingCut = false, lastTick = 0, lastFx = -1, lastIns = -1, lastVcol = -1, idleSamples = 0;
    let envOverride = [true, true, true];   // volume, panning and pitch envelopes on (S77 to S7C)
    // the pitch commands (read at the start of every block)
    let subdivide = 6, glideTime = 0, vibInc = 0, vibDepthSt = 0, vibWaveNo = 0, vibFree = 0, lastVibSync = NaN;
    const lastPort = new Float64Array(PORT_NAMES.length), lastVolSlide = new Float64Array(VOL_NAMES.length);

    const newVoice = () => ({
      active: false, slot: -1, pos: 0, dir: 1, rev: false, note: C5, ins: -1, period: 0, outPeriod: 0, target: 0,
      vol: 64, outVol: 64, pan: 32, gain: 0, keyOn: true, fading: false, fadeVol: FADE_FULL,
      volEnvPos: 0, panEnvPos: 0, pitEnvPos: 0, autoPos: 0, autoAmp: 0, cut: 127, res: 0, envVol: 64, envPan: 32, envMod: 0, pitchOff: 0, autoDelta: 0,
      fg: 1, fb0: 0, fb1: 0, filterOn: false, y: [0, 0, 0, 0],
      bend: 1, portLeft: 0, portMul: 1, vibPh: 0, fresh: false,   // the pitch commands: a pitch factor, its slide, the vibrato's phase, a note not yet seen by them
      volMul: 1, vsKind: 0, vsLeft: 0, vsStep: 0,   // the volume slides: a level factor, how it moves (1 by adding, 2 by multiplying), for how many more samples, by what
      rangeStart: 0, rangeEnd: -1,   // playing a range: where it starts and ends (frames of the slot); rangeEnd -1 when not
    });
    let uidCounter = 0, watchLeft = 0, sinceReport = 0;   // a number for each note, and the playhead report (sent only while a panel is watching)
    let host = newVoice();
    let back = [];
    host.period = host.outPeriod = host.target = periodOf(C5, linear);
    host.pan = chanPan;   // a note takes the channel's panning unless its sample or instrument has one of its own

    const clampVol = v => Math.max(0, Math.min(64, Math.round(v)));
    const clampPan = v => Math.max(0, Math.min(64, Math.round(v)));
    const clampPeriod = v => Math.max(1, Math.min(MAX_PERIOD, v));
    const instrumentOf = v => (hasInstruments ? instruments[v.ins] ?? null : null);
    // The Off column (as the sampler's): a fraction of the slot's sample, or, with a block count below FFFF, an exact frame (blocks of 65536
    // frames, then Off's four hex digits). Read at the start of every block, so a note starts from what the row wrote.
    let colOff = 0, colBlock = 65535, colRange = 65535;
    const columnOffset = slot => {
      const S = bank[slot], last = S ? S.sample.length - 1 : 0, off = Math.max(0, Math.min(1, colOff)), block = Math.floor(colBlock);
      return block < 65535 ? block * 65536 + Math.round(off * 65535) : off * last;
    };
    const slotFor = (insNo, n) => {   // [the sample slot, the note it plays] for an instrument number and a note
      if (!hasInstruments) return [insNo, n];
      const I = instruments[insNo];
      if (!I) return [-1, n];
      const slot = I.map[n] ?? -1;
      return [slot, I.notes?.[n] ?? n];
    };
    const extra = slot => extras[slot] ?? null;
    const tuneOf = slot => (bank[slot] ? bank[slot].tune : 0);

    // A pitch slide on voice v: kind is the index in PORT_NAMES, value XXYY (XX semitones, or XX/256 for the fine ones, over YY subticks)
    const startPort = (v, kind, value) => {
      const a = (value >> 8) & 255, t = value & 255, semis = kind === 0 ? -a : kind === 1 ? a : kind === 2 ? -a / 256 : a / 256;
      v.portLeft = Math.max(1, Math.round(t / subdivide * (clock?.tickSamples ?? 0)));
      v.portMul = Math.pow(2, semis / 12 / v.portLeft);
    };
    // A volume slide on voice v: kind is the index in VOL_NAMES, value XXYY (as the sampler's)
    const startVolSlide = (v, kind, value) => {
      const t = (value >> 8) & 255, a = value & 255, cur = Math.max(VOL_FLOOR, v.volMul);
      const n = Math.max(1, Math.round(kind >= 6 ? t * 0.01 * sampleRate : t / subdivide * (clock?.tickSamples ?? 0)));   // the Ms ones: 10 * t milliseconds
      v.vsLeft = n;
      if (kind === 0) { v.vsKind = 1; v.vsStep = (a / 64 - v.volMul) / n; return; }
      const k = kind >= 6 ? kind - 4 : kind, down = k === 2 || k === 4, fine = k >= 4;   // the Ms kinds are the same slides with another unit of time
      const target = k === 1 ? Math.max(VOL_FLOOR, a / 64) : cur * Math.pow(10, (down ? -1 : 1) * (fine ? a / 256 : a) / 20);
      v.vsKind = 2; v.vsStep = Math.pow(Math.max(VOL_FLOOR, target) / cur, 1 / n);
    };
    // portTo: the host voice keeps sounding and bends from where it is to the new note's pitch over the glide time
    const glideTo = n => {
      const [, played] = slotFor(curIns, n);
      const period = clampPeriod(periodOf(played + tuneOf(host.slot), linear));
      const ratio = rateOf(period, linear) / rateOf(host.period, linear);
      host.bend /= ratio;
      host.period = host.outPeriod = host.target = period;
      host.note = played;
      host.portLeft = Math.max(1, Math.round(glideTime / subdivide * (clock?.tickSamples ?? 0)));
      host.portMul = Math.pow(ratio, 1 / host.portLeft);
    };
    // After the tick: a new note takes the slide that is set and its vibrato phase; a slide written while a note plays slides it
    const pitchCommands = (params, slots) => {
      const values = PORT_NAMES.map(name => { const x = params[slots[P[name]]]; return Number.isFinite(x) ? Math.floor(x) : 0; });
      const volValues = VOL_NAMES.map(name => { const x = params[slots[P[name]]]; return Number.isFinite(x) ? Math.floor(x) : 0; });
      if (host.fresh) {
        host.fresh = false;
        const k = values.findIndex(x => x > 0);
        if (k >= 0) startPort(host, k, values[k]);
        const kv = volValues.findIndex(x => x > 0);
        if (kv >= 0) startVolSlide(host, kv, volValues[kv]);
        const ph = Math.floor(params[slots[P.vibPhase]]);
        host.vibPh = Number.isFinite(ph) && ph < 65535 ? ph / 65536 : vibFree;
      } else if (host.active) {
        values.forEach((x, k) => { if (x !== lastPort[k] && x > 0) startPort(host, k, x); });
        volValues.forEach((x, k) => { if (x !== lastVolSlide[k] && x > 0) startVolSlide(host, k, x); });
      }
      values.forEach((x, k) => { lastPort[k] = x; });
      volValues.forEach((x, k) => { lastVolSlide[k] = x; });
    };
    const readPitchSettings = (params, slots) => {
      const get = (name, def) => { const x = params[slots[P[name]]]; return Number.isFinite(x) ? x : def; };
      subdivide = Math.max(1, Math.floor(get('subdivide', 6)));
      glideTime = get('portTo', 0);
      const subSamples = (clock?.tickSamples ?? 0) / subdivide, speed = get('vibSpeed', 0);
      vibInc = speed > 0 && subSamples > 0 ? 1 / (speed * subSamples) : 0;
      vibDepthSt = get('vibDepth', 0); vibWaveNo = Math.floor(get('vibWave', 0));
      const sync = params[slots[P.vibSync]];
      if (Number.isFinite(sync) && sync !== lastVibSync) {
        if (Number.isFinite(lastVibSync)) { vibFree = sync / 65536; host.vibPh = vibFree; for (const b of back) b.vibPh = vibFree; }
        lastVibSync = sync;
      }
    };

    const silence = v => { v.active = false; };
    const keyOffVoice = v => {
      v.keyOn = false; v.fading = true;
      if (!instrumentOf(v)) v.vol = 0;   // without an instrument a key off is a cut
    };
    const resetVoiceEnvelopes = v => {
      v.keyOn = true; v.fading = false; v.fadeVol = FADE_FULL; v.volEnvPos = v.panEnvPos = v.pitEnvPos = 0; v.autoPos = 0; v.autoAmp = 0;
    };

    // The filter coefficients of a voice for this tick (IT's resonant two-pole low-pass, in OpenMPT's form).
    const setupFilter = v => {
      const c = Math.max(0, Math.min(127, v.cut)), r = Math.max(0, Math.min(127, v.res));
      const computed = Math.trunc(c * (v.envMod + 256) / 256);
      if (r === 0 && (computed >= 254 || (c >= 127 && v.envMod >= 0))) { v.filterOn = false; return; }   // cutoff 127 with no resonance is IT's "no filter" (an envelope pulling it down closes it)
      let freq = 110 * Math.pow(2, 0.25 + c * (v.envMod + 256) / (24 * 512));
      freq = Math.max(120, Math.min(20000, freq));
      freq = Math.min(freq, sampleRate / 2);
      const dmp = Math.pow(10, -r * (24 / 128 / 20));
      const fc = freq * 2 * Math.PI, rr = sampleRate / fc;
      const d = dmp * rr + dmp - 1, e = rr * rr;
      v.fg = 1 / (1 + d + e); v.fb0 = (d + e + e) * v.fg; v.fb1 = -e * v.fg;
      v.filterOn = true;
    };

    // A note arrives on the channel: the host voice's note action, the duplicate check, and the new host voice.
    const newNote = (n, insNo, insWritten, offset) => {
      const [slot, played] = slotFor(insNo, n);
      const I = hasInstruments ? instruments[insNo] ?? null : null;
      if (slot < 0 || !bank[slot]) { return false; }
      // duplicate check on the new note's instrument
      if (I && I.dct) {
        const same = v => v.active && (I.dct === 1 ? v.note === played && v.ins === insNo : I.dct === 2 ? v.slot === slot : v.ins === insNo);
        for (const v of [host, ...back]) {
          if (!same(v)) continue;
          if (I.dca === 0) silence(v); else if (I.dca === 1) keyOffVoice(v); else { v.fading = true; }
        }
      }
      // the note action of the voice that was playing
      if (host.active) {
        const old = instrumentOf(host);
        const action = nnaOverride >= 0 ? nnaOverride : old ? old.nna : 0;
        // a note cut by the new one is let down to silence in a few milliseconds, as a background voice, rather than stopped in mid-wave (a click)
        if (action !== 0 || host.gain > CUT_QUIET) {
          const bg = { ...host, y: host.y.slice() };
          if (action === 0) bg.cutting = true; else if (action === 2) keyOffVoice(bg); else if (action === 3) bg.fading = true;
          back.push(bg);
          if (back.length > MAX_BACK) back.shift();
        }
      }
      const v = newVoice();
      v.uid = ++uidCounter;
      v.fresh = true;
      v.slot = slot; v.ins = insNo; v.note = played; v.active = true;
      v.vol = host.vol; v.pan = host.pan; v.cut = cut; v.res = res;
      v.period = v.outPeriod = v.target = clampPeriod(periodOf(played + tuneOf(slot), linear));
      // the effect O, else a range the range command picked, else the Off column
      const picked = offset == null ? bank[slot].ranges[Math.floor(colRange)] : undefined;
      if (picked) { v.pos = v.rangeStart = picked[0]; v.rangeEnd = picked[1]; } else v.pos = offset ?? columnOffset(slot);
      v.active = v.pos < bank[slot].sample.length;
      host = v;
      return true;
    };

    const takeDefaults = (v, insNo) => {   // an instrument number on the row: volume, panning and filter of the instrument and sample
      const S = bank[v.slot];
      if (!S) return;
      const I = hasInstruments ? instruments[insNo] ?? null : null;
      v.vol = clampVol(S.volume * 64);
      if (I && I.pan >= 0) v.pan = I.pan;
      else if (S.panSet) v.pan = clampPan(S.pan * 32 + 32);
      if (I) {
        if (I.ifc >= 0) cut = I.ifc;
        if (I.ifr >= 0) res = I.ifr;
        v.cut = cut; v.res = res;
      }
    };

    // The row's first tick: the note, the instrument, the volume column and the effect's first move.
    const startRow = row => {
      const { off, insWritten, insValue, v: vc, cutNote, offsetOnly } = row;
      const again = offsetOnly && lastNote >= 0;   // an Off value with no note: the last note again, at its volume, from the new place
      const n = again ? lastNote : row.note;
      const porta = cmd === 7 || cmd === 12 || (vc >= 0xC1 && vc <= 0xCA);
      if (insWritten) curIns = insValue;
      if (cutNote) silence(host);
      else if (off) keyOffVoice(host);
      else if (n >= 0) {
        if (porta && host.active) {
          const [, played] = slotFor(curIns, n);
          host.target = clampPeriod(periodOf(played + tuneOf(host.slot), linear));
          if (insWritten) { takeDefaults(host, curIns); resetVoiceEnvelopes(host); }
        } else if (glideTime > 0 && host.active && !host.cutting && host.keyOn && slotFor(curIns, n)[1] !== host.note) {
          glideTo(n);
          if (insWritten) takeDefaults(host, curIns);
        } else {
          if (cmd === 15 && par) memO = par;
          const offset = cmd === 15 ? (memO + memHigh * 256) * 256 : null;
          if (newNote(n, curIns, insWritten, offset)) {
            if (insWritten) takeDefaults(host, curIns);
            if (again) host.vol = lastNoteVol;
            else if (hasInstruments) { const I = instruments[curIns]; if (I && I.ifc >= 0) { cut = I.ifc; host.cut = cut; } if (I && I.ifr >= 0) { res = I.ifr; host.res = res; } }
            const dontReset = (vibWave & 4) !== 0;
            if (!dontReset) vibPos = 0;
            if ((tremWave & 4) === 0) tremPos = 0;
            if ((panWave & 4) === 0) panPos = 0;
            tremorCount = 0; tremorOn = true; retrigCount = 0;
          } else host.active = false;
        }
      } else if (insWritten) { takeDefaults(host, curIns); resetVoiceEnvelopes(host); }
      volumeColumnFirstTick(vc);
      if (n >= 0 && host.active && !cutNote && !off) { lastNote = n; lastNoteVol = host.vol; }
    };

    const volumeColumnFirstTick = vc => {
      if (vc < 0) return;
      if (vc <= 64) host.vol = vc;
      else if (vc <= 74) { const x = vc - 65 || memVol; if (vc - 65) memVol = vc - 65; host.vol = clampVol(host.vol + x); }
      else if (vc <= 84) { const x = vc - 75 || memVol; if (vc - 75) memVol = vc - 75; host.vol = clampVol(host.vol - x); }
      else if (vc <= 94) { if (vc - 85) memVol = vc - 85; }
      else if (vc <= 104) { if (vc - 95) memVol = vc - 95; }
      else if (vc <= 114) { if (vc - 105) memEF = vc - 105; }
      else if (vc <= 124) { if (vc - 115) memEF = vc - 115; }
      else if (vc >= 128 && vc <= 192) host.pan = Math.min(64, vc - 128);
      else if (vc >= 193 && vc <= 202) { const speed = [0, 1, 4, 8, 16, 32, 64, 96, 128, 255][vc - 193]; if (speed) { if (compatG) memEF = speed; else memG = speed; } }
      else if (vc >= 203 && vc <= 212) { if (vc - 203) vibDepth = vc - 203; }
    };
    const volumeColumnLaterTick = vc => {
      if (vc < 0) return;
      if (vc >= 85 && vc <= 94) host.vol = clampVol(host.vol + memVol);
      else if (vc >= 95 && vc <= 104) host.vol = clampVol(host.vol - memVol);
      else if (vc >= 105 && vc <= 114) { host.period = clampPeriod(host.period + memEF * 4); host.outPeriod = host.period; }
      else if (vc >= 115 && vc <= 124) { host.period = clampPeriod(host.period - memEF * 4); host.outPeriod = host.period; }
      else if (vc >= 193 && vc <= 202) slideToTarget();
      else if (vc >= 203 && vc <= 212) vibrato(false);
    };

    const slideToTarget = () => {
      const speed = (compatG ? memEF : memG) * 4;
      if (host.period > host.target) host.period = Math.max(host.target, host.period - speed);
      else if (host.period < host.target) host.period = Math.min(host.target, host.period + speed);
      host.outPeriod = host.period;
    };
    const vibrato = fine => {
      const delta = (wave(vibWave, vibPos) * vibDepth) >> (fine ? 7 : oldEffects ? 4 : 5);
      host.outPeriod = host.period + delta;
      vibPos = (vibPos + vibSpeed) & 63;
    };
    const volumeSlide = (param, first) => {
      const x = param >> 4, y = param & 15;
      if (first) {
        if (y === 15 && x > 0) host.vol = clampVol(host.vol + x);        // DxF: fine up
        else if (x === 15 && y > 0) host.vol = clampVol(host.vol - y);   // DFy: fine down
        return;
      }
      if (y === 15 && x > 0) return;
      if (x === 15 && y > 0) return;
      if (y === 0) host.vol = clampVol(host.vol + x); else if (x === 0) host.vol = clampVol(host.vol - y);
    };
    const arpeggio = t => {
      const off = t % 3 === 0 ? 0 : t % 3 === 1 ? memJ >> 4 : memJ & 15;
      host.outPeriod = host.period - off * 64;
    };

    const effectFirstTick = () => {
      const x = par & 15, hi = par >> 4;
      switch (cmd) {
        case 4: if (par) memD = par; volumeSlide(memD, true); break;                              // D
        case 5: case 6: {                                                                         // E, F
          if (par) memEF = par;
          const dir = cmd === 5 ? 1 : -1;
          if (memEF >= 0xF0) host.period = clampPeriod(host.period + dir * (memEF & 15) * 4);
          else if (memEF >= 0xE0) host.period = clampPeriod(host.period + dir * (memEF & 15));
          host.outPeriod = host.period;
          break;
        }
        case 7: if (par) { if (compatG) memEF = par; else memG = par; } break;                    // G (the speed is kept as written; slides take 4 periods a unit)
        case 8: if (hi) vibSpeed = hi; if (x) vibDepth = x; if (oldEffects) vibrato(false); break;   // H
        case 9: if (par) memI = par; break;                                                       // I
        case 10: if (par) memJ = par; break;                                                      // J
        case 11: if (par) memD = par; volumeSlide(memD, true); break;                             // K
        case 12: if (par) memD = par; volumeSlide(memD, true); break;                             // L
        case 13: chanVol = Math.min(64, par); break;                                              // M
        case 14: if (par) memN = par; { const a = memN >> 4, b = memN & 15; if (b === 15 && a > 0) chanVol = Math.min(64, chanVol + a); else if (a === 15 && b > 0) chanVol = Math.max(0, chanVol - b); } break;   // N
        case 16: if (par) memP = par; { const a = memP >> 4, b = memP & 15; if (b === 15 && a > 0) host.pan = clampPan(host.pan - a); else if (a === 15 && b > 0) host.pan = clampPan(host.pan + b); } break;   // P
        case 17: if (par) memQ = par; break;                                                      // Q
        case 18: if (hi) tremSpeed = hi; if (x) tremDepth = x; break;                             // R
        case 19: sFirstTick(); break;                                                             // S
        case 21: if (hi) vibSpeed = hi; if (x) vibDepth = x; break;                               // U
        case 24: host.pan = Math.min(64, (par * 64 + 128) >> 8); break;                           // X
        case 25: if (hi) panSpeed = hi; if (x) panDepth = x; break;                               // Y
        case 26: zFilter(); break;                                                                // Z
        default: break;
      }
    };
    const sFirstTick = () => {
      if (par) memS = par;
      const sub = memS >> 4, x = memS & 15;
      switch (sub) {
        case 3: vibWave = x; break;
        case 4: tremWave = x; break;
        case 5: panWave = x; break;
        case 7:   // NNA and envelope switches
          if (x === 0) { for (const b of back) silence(b); }
          else if (x === 1) { for (const b of back) keyOffVoice(b); }
          else if (x === 2) { for (const b of back) b.fading = true; }
          else if (x >= 3 && x <= 6) nnaOverride = x - 3;
          else if (x >= 7 && x <= 12) envOverride[(x - 7) >> 1] = (x & 1) === 1;
          break;
        case 8: host.pan = Math.min(64, x * 4 + (x >> 2)); break;
        case 9:   // S9E forward, S9F backward: the playing sample turns round where it is
          if (x === 14 || x === 15) { host.rev = x === 15; host.dir = host.rev ? -1 : 1; }
          break;
        case 10: memHigh = x; break;
        case 12: if (x === 0) silence(host); else noteCutAt = x; break;
        default: break;
      }
    };
    const zFilter = () => {   // the default macros: Z00-Z7F set the cutoff, Z80-Z8F the resonance
      if (par <= 0x7f) { cut = par; host.cut = cut; }
      else if (par <= 0x8f) { res = (par - 0x80) * 8; host.res = res; }
    };

    const effectLaterTick = t => {
      const x = par & 15, hi = par >> 4;
      switch (cmd) {
        case 4: volumeSlide(memD, false); break;
        case 5: if (memEF < 0xE0) { host.period = clampPeriod(host.period + memEF * 4); host.outPeriod = host.period; } break;
        case 6: if (memEF < 0xE0) { host.period = clampPeriod(host.period - memEF * 4); host.outPeriod = host.period; } break;
        case 7: slideToTarget(); break;
        case 8: vibrato(false); break;
        case 9: {
          const on = (memI >> 4) + 1, off = (memI & 15) + 1;
          tremorOn = tremorCount % (on + off) < on;
          tremorCount++;
          break;
        }
        case 10: arpeggio(t); break;
        case 11: vibrato(false); volumeSlide(memD, false); break;
        case 12: slideToTarget(); volumeSlide(memD, false); break;
        case 14: { const a = memN >> 4, b = memN & 15; if (b === 0) chanVol = Math.min(64, chanVol + a); else if (a === 0) chanVol = Math.max(0, chanVol - b); break; }
        case 16: { const a = memP >> 4, b = memP & 15; if (b === 0) host.pan = clampPan(host.pan - a); else if (a === 0) host.pan = clampPan(host.pan + b); break; }
        case 17: {
          const rate = memQ & 15;
          if (rate && ++retrigCount >= rate) {
            retrigCount = 0;
            const vx = memQ >> 4;
            const changes = [v => v, v => v - 1, v => v - 2, v => v - 4, v => v - 8, v => v - 16, v => v * 2 / 3, v => v / 2,
              v => v, v => v + 1, v => v + 2, v => v + 4, v => v + 8, v => v + 16, v => v * 3 / 2, v => v * 2];
            host.pos = host.rangeEnd >= 0 ? host.rangeStart : 0; host.dir = 1; host.rev = false;
            if (bank[host.slot]) host.active = true;
            host.vol = clampVol(changes[vx](host.vol));
          }
          break;
        }
        case 18: {
          const delta = (wave(tremWave, tremPos) * tremDepth) >> 5;
          host.outVol = clampVol(host.vol + delta);
          tremPos = (tremPos + tremSpeed) & 63;
          break;
        }
        case 19: {
          const sub = memS >> 4, sx = memS & 15;
          if (sub === 12 && t === noteCutAt) { silence(host); noteCutAt = -1; }
          else if (sub === 13 && delayedRow && t === sx) { const row = delayedRow; delayedRow = null; startRow(row); }
          break;
        }
        case 21: vibrato(true); break;
        case 25: panbrelloOut = (wave(panWave, panPos) * panDepth) >> 6; panPos = (panPos + panSpeed) & 63; break;
        default: break;
      }
    };

    // Every tick, playing or not: each voice's envelopes, fadeout, auto-vibrato and filter move on.
    const voiceTick = (v, isHost) => {
      const I = instrumentOf(v), S = bank[v.slot], X = extra(v.slot);
      v.envVol = 64; v.envPan = 32; v.envMod = 0; v.pitchOff = 0; v.autoDelta = 0;
      if (I) {
        if (I.vol && envOverride[0]) {
          v.envVol = envValue(I.vol, v.volEnvPos); v.volEnvPos = envNext(I.vol, v.volEnvPos, v.keyOn);
          // an envelope that has run out at nothing leaves nothing to hear: the voice ends, whatever its sample loop is doing
          if (v.envVol === 0 && v.volEnvPos > I.vol.pts[I.vol.pts.length - 2]) v.active = false;
        }
        if (I.pan2 && envOverride[1]) { v.envPan = envValue(I.pan2, v.panEnvPos); v.panEnvPos = envNext(I.pan2, v.panEnvPos, v.keyOn); }
        if (I.pit && envOverride[2]) {
          const e = envValue(I.pit, v.pitEnvPos); v.pitEnvPos = envNext(I.pit, v.pitEnvPos, v.keyOn);
          if (I.filter) v.envMod = (e - 32) * 8; else v.pitchOff = (e - 32) * 32;
        }
        if (v.fading) {
          if (I.fade) v.fadeVol = Math.max(0, v.fadeVol - I.fade * 64);
          else if (!I.vol || !envOverride[0]) v.fadeVol = 0;
        }
      } else if (v.fading) v.fadeVol = 0;
      if (X && X.vib && X.vib[1] && X.vib[2]) {
        const [speed, depth, rate, type] = X.vib;
        v.autoAmp = Math.min(depth << 8, v.autoAmp + (rate << 2));
        const w = type === 3 ? ((random() >> 8) & 127) - 64 : wave(type, v.autoPos);
        v.autoDelta = (w * v.autoAmp) >> 14;
        v.autoPos = (v.autoPos + speed) & 63;
      }
      if (isHost) { v.cut = cut; v.res = res; }
      setupFilter(v);
      if (v.fading && v.fadeVol === 0) v.active = false;
    };
    const allTick = () => {
      voiceTick(host, true);
      for (const b of back) voiceTick(b, false);
      back = back.filter(b => b.active);
    };

    // One song tick of the channel.
    const tick = (params, slots) => {
      const stamps = clock.stamps;
      const stamp = stamps ? stamps[slots[P.fx]] : 0;
      const insStamp = stamps ? stamps[slots[P.ins]] : 0, vStamp = stamps ? stamps[slots[P.vcol]] : 0;
      const offStamp = stamps ? stamps[slots[P.offset]] : 0, blockStamp = stamps ? stamps[slots[P.blockCount]] : 0;
      const offWritten = (offStamp !== lastOff && offStamp !== 0) || (blockStamp !== lastBlock && blockStamp !== 0);
      lastOff = offStamp; lastBlock = blockStamp;
      const offsetOnly = offWritten && pendingNote < 0 && !pendingOff && !pendingCut;
      const fxWritten = stamp !== lastFx;
      // A row starts when its Cmd cell is written, and also when a note, a key off or cut, an Ins or a Vol cell comes without one (a row with no
      // effect): so a pattern that only has notes plays every one of them, not just the first.
      if (fxWritten || pendingNote >= 0 || pendingOff || pendingCut || (insStamp !== lastIns && insStamp !== 0) || (vStamp !== lastVcol && vStamp !== 0) || offsetOnly) {
        lastFx = stamp;
        const word = fxWritten ? Math.round(params[slots[P.fx]]) : 0;
        cmd = (word >> 8) & 0x3f; par = word & 255; tickInRow = 0; noteCutAt = -1; panbrelloOut = 0;
        if (cmd !== 9) tremorOn = true;
        const insWritten = insStamp !== lastIns && insStamp !== 0;
        const vWritten = vStamp !== lastVcol && vStamp !== 0;
        lastIns = insStamp; lastVcol = vStamp;
        vcol = vWritten ? Math.round(params[slots[P.vcol]]) : -1;
        const row = { note: pendingNote, off: pendingOff, cutNote: pendingCut, insWritten, insValue: Math.max(0, Math.round(params[slots[P.ins]])), v: vcol, offsetOnly };
        pendingNote = -1; pendingOff = false; pendingCut = false; delayedRow = null;
        if (cmd === 19 && ((par ? par : memS) >> 4) === 13 && ((par ? par : memS) & 15) > 0) { if (par) memS = par; delayedRow = row; }   // SDx: the row starts later
        else startRow(row);
        effectFirstTick();
        host.outPeriod = host.period; host.outVol = host.vol;
      } else {
        tickInRow++;
        host.outPeriod = host.period; host.outVol = host.vol; panbrelloOut = cmd === 25 ? panbrelloOut : 0;
        volumeColumnLaterTick(vcol);
        effectLaterTick(tickInRow);
        if (cmd !== 18) host.outVol = host.vol;
      }
      const revStamp = stamps ? stamps[slots[P.reverse]] : 0;   // Cmd 0A: backward (1) or forward (0), on a note's row for that note
      if (revStamp !== lastRev && revStamp !== 0) { host.rev = params[slots[P.reverse]] >= 0.5; host.dir = host.rev ? -1 : 1; }
      lastRev = revStamp;
      allTick();
    };

    // The sound of one voice into the block.
    const mixVoice = (v, n, outL, outR, level, interpolation) => {
      const S = bank[v.slot];
      if (!v.active || !S) { v.gain = 0; return; }
      const sample = S.sample, len = sample.length, X = extra(v.slot);
      const I = instrumentOf(v);
      const pitch = clampPeriod(v.outPeriod - v.pitchOff + (v.autoDelta ? (linear ? -v.autoDelta : v.autoDelta) : 0));
      const inc = rateOf(pitch, linear) / sampleRate;
      let bend = v.bend, portLeft = v.portLeft, vibPh = v.vibPh, volMul = v.volMul, vsLeft = v.vsLeft;
      const vsKind = v.vsKind, vsStep = v.vsStep;
      const fadeSamples = RANGE_FADE * sampleRate;
      const portMul = v.portMul;
      let pan = v.pan + (I ? (v.note - I.ppc) * I.pps / 8 : 0);
      pan += panbrelloOut * (v === host ? 1 : 0);
      pan = clampPan(pan + (v.envPan - 32) * (32 - Math.abs(pan - 32)) / 32);
      const gl = Math.min(1, (64 - pan) / 32), gr = Math.min(1, pan / 32);
      const outVol = v === host ? v.outVol : v.vol;
      const goal = v.cutting || (v === host && !tremorOn) ? 0
        : outVol / 64 * chanVol / 64 * S.globalVolume * (I ? I.gbv / 128 : 1) * v.envVol / 64 * v.fadeVol / FADE_FULL * level;
      const ranged = v.rangeEnd >= 0;
      const useSus = v.keyOn && S.sus && !ranged, mainLoop = S.loop && !ranged;
      const tracked = useSus && S.strack ? trackedSustain(S, v.note, len) : null;   // the sustain loop as this note's pitch makes it
      const ls = tracked ? tracked.start : useSus ? S.ss : S.ls, le = tracked ? tracked.end : useSus ? S.se : S.le;
      const looping = useSus || mainLoop;
      const pingpong = looping && (useSus ? S.spp : S.pp), span = le - ls, top = le - 1;
      if (!pingpong) v.dir = v.rev ? -1 : 1;   // (S9F: backward)
      const right = it3 ? S.right : null;
      const xf = it3 && looping && !pingpong ? (tracked ? tracked.xfade : useSus ? S.sxf : S.xf) : 0;
      // The frame `j` frames on from the start, as the loop plays it: a ping-pong loop holds its turning frame, a
      // forward loop goes round to its start, and past the end of a one-shot there is silence.
      const frameAt = (a, j) => {
        if (pingpong) j = Math.min(top, j);
        else if (looping && j >= le) j = ls + (j - ls) % span;
        return j < len ? a[Math.max(0, j)] : 0;
      };
      const read = (a, q) => {
        const k = Math.floor(q), f = q - k;
        const s0 = a[k] ?? 0;
        if (interpolation === INTERP_NEAREST) return s0;
        const s1 = frameAt(a, k + 1);
        if (interpolation === INTERP_LINEAR) return s0 + (s1 - s0) * f;
        return cubicHermite(frameAt(a, k - 1), s0, s1, frameAt(a, k + 2), f);
      };
      let p = v.pos;
      const filterOn = v.filterOn, fg = v.fg, fb0 = v.fb0, fb1 = v.fb1, y = v.y;
      for (let i = 0; i < n; i++) {
        if (pingpong) {
          if (v.dir > 0 && p >= top) { p = top - ((p - top) % (2 * (top - ls))); v.dir = -1; if (p < ls) { p = 2 * ls - p; v.dir = 1; } }
          else if (v.dir < 0 && p <= ls) { p = ls + ((ls - p) % (2 * (top - ls))); v.dir = 1; if (p > top) { p = 2 * top - p; v.dir = -1; } }
        } else if (looping) {
          if (v.dir > 0 && p >= le) p = ls + (p - ls) % span;
          else if (v.dir < 0 && p < ls) p = le - (ls - p) % span;   // backward round a forward loop: from its start to its end
        } else if (v.dir > 0 ? p >= len || (ranged && p >= v.rangeEnd) : p < 0 || (ranged && p < v.rangeStart)) { v.active = false; break; }
        let sl = read(sample, p), sr2 = right ? read(right, p) : sl;
        if (xf > 0 && p >= le - xf) {   // inside the crossfade the loop's tail blends into the audio before its start
          const t = (p - (le - xf)) / xf, wa = Math.cos(t * Math.PI / 2), wb = Math.sin(t * Math.PI / 2);
          sl = sl * wa + read(sample, p - span) * wb;
          if (right) sr2 = sr2 * wa + read(right, p - span) * wb;
        }
        const s = sl;
        v.gain += (goal - v.gain) * 0.02;
        if (v.cutting && v.gain < CUT_QUIET) { v.active = false; break; }
        if (vsLeft > 0) { volMul = vsKind === 1 ? Math.max(0, volMul + vsStep) : volMul * vsStep; vsLeft--; }
        let l = s * v.gain * volMul * gl, r = sr2 * v.gain * volMul * gr;
        if (ranged) {   // the range's end: a short fade that finishes on it
          const fade = Math.min(1, (v.rangeEnd - p) / Math.max(1e-9, inc * bend * fadeSamples));
          l *= fade; r *= fade;
        }
        if (filterOn) {
          const fl = l * fg + y[0] * fb0 + y[1] * fb1; y[1] = y[0]; y[0] = fl; l = fl;
          const fr = r * fg + y[2] * fb0 + y[3] * fb1; y[3] = y[2]; y[2] = fr; r = fr;
        }
        outL[i] += l; outR[i] += r;
        let step = inc * bend;
        if (vibInc > 0) { step *= Math.pow(2, vibDepthSt * vibShape(vibWaveNo, vibPh) / 12); vibPh += vibInc; if (vibPh >= 1) vibPh -= 1; }
        p += step * v.dir;
        if (portLeft > 0) { bend *= portMul; portLeft--; }
      }
      v.pos = p; v.bend = bend; v.portLeft = portLeft; v.vibPh = vibPh; v.volMul = volMul; v.vsLeft = vsLeft;
    };

    // A slot is a proxy of a bank sample: it takes the sample's loops as they are, unless the node's own settings for the slot
    // (`extras[slot].proxy`) pick a stretch of the sample (`start`, `end` in the sample's frames) and give it loops of its own
    // (`loop` and `sus`, each { on, start, end, pingpong, xfade }, in the sample's frames). Loops the bank gives that lie inside the
    // stretch come along, moved to its start; ones outside it are dropped.
    const buildSlot = (msg, slot) => {
      const proxy = extras[slot]?.proxy ?? null, whole = msg.data.length;
      const a = proxy ? Math.max(0, Math.min(whole - 1, Math.floor(proxy.start ?? 0))) : 0;
      const b = proxy ? Math.max(a + 1, Math.min(whole, Math.floor(proxy.end ?? whole))) : whole;
      const cut = a > 0 || b < whole;
      const S = bank[slot] = {
        sample: cut ? msg.data.subarray(a, b) : msg.data, volume: msg.volume ?? 1, globalVolume: msg.globalVolume ?? 1, pan: Math.max(-1, Math.min(1, msg.pan ?? 0)), panSet: msg.panOn === true, pp: msg.pingpong === true, spp: msg.susPingpong === true,
        tune: 0, offset: a,   // offset: where the stretch starts in the bank sample, for the playhead
        loop: false, ls: 0, le: 0, sus: false, ss: 0, se: 0, right: msg.right ? (cut ? msg.right.subarray(a, b) : msg.right) : null, xf: 0, sxf: 0,
      };
      S.tune = 12 * Math.log2(Math.max(1, msg.rate) / 8363);
      // the sample's ranges, moved to the stretch's start and kept where they lie inside it (the range numbers stay the bank's)
      S.ranges = (Array.isArray(msg.ranges) ? msg.ranges : []).map(r => (Array.isArray(r) ? [Math.max(0, r[0] - a), Math.min(b - a, r[1] - a)] : null)).map(r => (r && r[1] - r[0] >= 2 ? r : null));   // semitones from IT's C-5 (8363 Hz): the sample's own speed
      const length = S.sample.length;
      // one loop: from the proxy when it has its own, else the bank's, kept when it lies inside the stretch
      const place = (own, bankOn, bankStart, bankEnd, bankXfade, bankPing) => {
        let on, start, end, xfade, ping;
        if (own) { on = own.on !== false; start = (own.start ?? 0) - a; end = (own.end ?? 0) - a; xfade = own.xfade ?? 0; ping = own.pingpong === true; }
        else { on = bankOn !== false; start = (bankStart ?? 0) - a; end = (bankEnd ?? 0) - a; xfade = bankXfade ?? 0; ping = bankPing; }
        if (!(on && end - start >= 2 && start >= 0 && end <= length)) return null;
        return { start, end, xfade: Math.max(0, Math.min(Math.floor(xfade), start, end - start)), ping };
      };
      const loop = place(proxy?.loop, msg.loopOn, msg.loopStart, msg.loopEnd, msg.loopXfade, msg.pingpong === true);
      if (loop) { S.loop = true; S.ls = loop.start; S.le = loop.end; S.xf = loop.xfade; S.pp = loop.ping; }
      const sus = place(proxy?.sus, msg.susOn, msg.susStart, msg.susEnd, msg.susXfade, msg.susPingpong === true);
      if (sus) {
        S.sus = true; S.ss = sus.start; S.se = sus.end; S.sxf = sus.xfade; S.spp = sus.ping;
        const track = it3 ? proxy?.sus?.track : null;   // the loop's width follows the pitch: { mode: 'center' | 'left' | 'right', amount }
        S.strack = track && ['center', 'left', 'right'].includes(track.mode) && Number(track.amount) !== 0 ? { mode: track.mode, amount: Number(track.amount) } : null;
      }
    };

    return {
      message(msg) {
        if (msg.type === 'watch') { watchLeft = sampleRate * 3; return; }
        if (msg.type === 'ins') { loadInstruments(msg.ins); return; }
        if (msg.type === 'smp') { extras = Array.isArray(msg.smp) ? msg.smp : []; raw.forEach((m, slot) => { if (m) buildSlot(m, slot); }); return; }
        if (msg.type !== 'sample') return;
        raw[msg.slot | 0] = msg;
        buildSlot(msg, msg.slot | 0);
      },
      note(msg) {
        if (msg.type === 'noteOn') { pendingNote = msg.note - MIDI_C0; pendingOff = false; pendingCut = false; }
        else if (msg.type === 'noteOff' && !msg.implied) { pendingOff = true; if (clock?.playing !== true) keyOffVoice(host); }
        else if (msg.type === 'noteCut') { pendingCut = true; if (clock?.playing !== true) silence(host); }
        else if (msg.type === 'allOff') { silence(host); for (const b of back) silence(b); back = []; pendingNote = -1; pendingOff = false; pendingCut = false; delayedRow = null; cmd = par = 0; vcol = -1; lastFx = -1; lastNote = -1; }
      },
      process(inputs, outputs, n, params, slots) {
        const [outL, outR] = outputs[0];
        const playing = clock?.playing === true;
        const id = clock?.tickId ?? 0;
        colRange = Number.isFinite(params[slots[P.range]]) ? params[slots[P.range]] : 65535;
        colOff = Number.isFinite(params[slots[P.offset]]) ? params[slots[P.offset]] : 0; colBlock = Number.isFinite(params[slots[P.blockCount]]) ? params[slots[P.blockCount]] : 65535;
        readPitchSettings(params, slots);
        if (playing && id !== lastTick) { lastTick = id; tick(params, slots); }
        else if (!playing) {
          lastTick = id;
          if (pendingNote >= 0) {   // not playing: a note from the keyboard sounds at once, with the Ins column's instrument
            curIns = Math.max(0, Math.round(params[slots[P.ins]]));
            cmd = par = 0; vcol = -1;
            if (newNote(pendingNote, curIns, true, null)) takeDefaults(host, curIns);
            host.outPeriod = host.period; host.outVol = host.vol; pendingNote = -1; pendingOff = false;
            idleSamples = 0; allTick();
          }
          idleSamples += n;   // the envelopes keep time on their own, so an instrument can be heard as it will play
          const tickSamples = clock?.tickSamples || sampleRate / 50;
          while (idleSamples >= tickSamples) { idleSamples -= tickSamples; allTick(); }
        }
        pitchCommands(params, slots);
        outL.fill(0, 0, n); outR.fill(0, 0, n);
        const level = params[slots[P.level]], interpolation = Math.round(params[slots[P.interp]]);
        mixVoice(host, n, outL, outR, level, interpolation);
        for (const b of back) mixVoice(b, n, outL, outR, level, interpolation);
        vibFree = (vibFree + vibInc * n) % 1;
        if (watchLeft > 0 && emit) {
          watchLeft -= n; sinceReport += n;
          if (sinceReport >= 1024) {   // about every 23 ms: where each sounding voice is in its bank sample
            sinceReport = 0;
            const heads = [];
            for (const v of [host, ...back]) if (v.active && !v.cutting && v.uid && bank[v.slot]) heads.push([v.uid, v.slot, v.pos + bank[v.slot].offset, v.envVol / 64 * v.fadeVol / FADE_FULL]);   // and the level the envelope and fadeout give it
            emit({ type: 'heads', heads });
          }
        }
      },
    };
  },
};
