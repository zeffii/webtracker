// How a parameter's value is shown in real units: "200 ms", "1.2 kHz", "+7 st", "triangle". A unit is looked up by
// node type and parameter name, then by the name alone; a parameter with named choices shows the name instead.
import { WAVES as PULSARET_WAVES } from '../audio/nodes/pulsarcore.js';
import { PATH_MODES, SEQ_MODES } from '../audio/nodes/vectorcore.js';
import { SPEEDS as ROTARY_SPEEDS } from '../audio/nodes/rotary.js';
import { ALGORITHMS } from '../audio/nodes/fmsynth.js';
import { VOICINGS as AMP_VOICINGS, CABS as AMP_CABS } from '../audio/nodes/amp.js';
import { MODES as ARP_MODES, RATE_NAMES as ARP_RATES, RETRIGGER as ARP_RETRIG } from '../audio/nodes/arp.js';

const UNIT = {
  attack: 'ms', decay: 'ms', release: 'ms', atk: 'ms', dec: 'ms', rel: 'ms', fatk: 'ms', fdec: 'ms', frel: 'ms', patk: 'ms', pdec: 'ms', prel: 'ms',
  glide: 'ms', predelay: 'ms', tune: 'st', tune2: 'st', fine: 'ct', detune: 'ct', freq: 'Hz', cutoff: 'Hz', rate: 'Hz', lfoRate: 'Hz', vrate: 'Hz', pwmrate: 'Hz',
  threshold: 'dB', makeup: 'dB', knee: 'dB', range: 'dB', hyst: 'dB', floor: 'dB', fenv: 'oct', mix: '%', width: '%',
};
const TYPE_UNIT = {
  reflect: { width: 'm', depth: 'm', height: 'm', srcx: '%', srcy: '%', lisx: '%', lisy: '%', absorb: '%', taps: '', damp: 'Hz', mix: '%' },
  headpan: { angle: '\u00b0', distance: 'm', head: 'cm', shadow: '%', mix: '%' },
  notepan: { range: '%', centre: '%', glide: 'ms', rate: 'Hz', amp: '%', spread: '%', behind: '%' },
  sympathy: { root: '', partials: '', ringtime: 'ms', damp: 'Hz', detune: 'ct', width: '%', mix: '%' },
  haas: { time: 'ms', gain: '%', damp: 'Hz', mix: '%' },
  lone: { smooth: 'ms', pw: '', pwlfo: '', pwenv: '', syncratio: 'x', cutoff: 'Hz', fenv: 'oct', fmod: 'oct', fatk: 'ms', fdec: 'ms', frel: 'ms', atk: 'ms', dec: 'ms', rel: 'ms', patk: 'ms', pdec: 'ms', prel: 'ms', lfoRate: 'Hz', lfoDelay: 'ms', vib: 'ct', glide: 'ms', slide: 'ticks', tune: 'st', fine: 'ct' },
  khufu: { low: '%', mid: '%', high: '%', tone: 'Hz', lowcut: 'Hz', vib: 'ct', vibrate: 'Hz', tune: 'st', fine: 'ct', atime: 'ms', vel: '%', level: '' },
  ensemble: { slow: 'Hz', fast: 'Hz', depth: '%', shimmer: '%', width: '%', tone: 'Hz', mix: '%' },
  rotary: { slow: 'Hz', fast: 'Hz', inertia: 'x', drive: '%', doppler: 'x', tremolo: '%', spread: '%', balance: '%', cross: 'Hz', mix: '%' },
  ringmod: { freq: 'Hz', ratio: '', offset: 'Hz', depth: '%', mix: '%' },
  chorus: { depth: 'ms', delay: 'ms' },
  pogue: { pregain: 'dB', postgain: 'dB', mindelay: 'ms', maxdelay: 'ms', inertia: 'ms', lpcut: 'Hz', hpcut: 'Hz', resolution: 'Hz', change: '%', feedback: '', xfeedback: '', saturation: '%', degrade: '%', dither: '%', errormix: '%', lpq: '', hpq: '', onset: '', pattern: '', patlen: '', span: 's', dry: '%' },
  flanger: { depth: 'ms', delay: 'ms' },
  comb: { freq: 'Hz', spread: 'ct' },
  clap: { tone: 'Hz', spacing: 'ms', burstDecay: 'ms', tailDecay: 'ms', spread: '%', drive: '%' },
  urugraVerb: { predelay: 'ms', decay: '' },
  convolver: { decay: 's', predelay: 'ms', lowcut: 'Hz', highcut: 'Hz', level: 'dB' },
  phaser: { depth: 'oct' },
  delay: { time: 'ms' },
  multitap: { time: 'ms' },
  tapdelay: { ticks: 'ticks', ms: 'ms', lowcut: 'Hz', highcut: 'Hz', decay: '%', fade: '%', pingpong: '%', drive: '%', mix: '%' },
  prismacanyon: { time: 'ms', cutoff: 'Hz', bass: 'dB', treble: 'dB' },
  shiva: { length: 'ms', damp: '%' },
  hall: { decay: 's' }, plate: { decay: 's' }, shimmer: { decay: 's', pitch: 'st' }, string: { decay: 's', release: 'ms' }, snarl: { vco2pitch: 'st', detune: 'ct', hpcut: 'Hz', lpcut: 'Hz', eg1delay: 'ms', eg1attack: 'ms', eg1release: 'ms', attack: 'ms', hold: 'ms', decay: 'ms', release: 'ms', mgrate: 'Hz', port: 'ms', tune: 'st' }, clang: { release: 'ms', tune: 'st', stretch: '' }, membrane: { release: 'ms', tune: 'st' }, jawharp: { mouth: 'st', track: '%', focus: '', decay: 's', tune: 'st', release: 'ms' },
  env: {}, env2: { time: 'ms' }, lfo: {},
  amp: { gain: '', bass: '', mid: '', treble: '', master: '', presence: '', depth: '', level: '' },
  distortion: { tone: 'Hz' },
  exciter: { freq: 'Hz' },
  transient: { attack: '', sustain: '', speed: 'x' },
  split: { f1: 'Hz', f2: 'Hz', f3: 'Hz' },
  compressor: { ratio: ':1' },
  follower: { gain: 'dB' },
  crusher: { rate: 'Hz', bits: 'bit' },
  mbcomp: { f1: 'Hz', f2: 'Hz', f3: 'Hz', knee: 'dB', out: 'dB', ...Object.fromEntries(['low', 'lowmid', 'highmid', 'high'].flatMap(b => [[`${b}Thresh`, 'dB'], [`${b}Ratio`, ':1'], [`${b}Attack`, 'ms'], [`${b}Release`, 'ms'], [`${b}Gain`, 'dB']])) },
  tempo: { ceiling: 'dB', boost: 'dB', release: 'ms' },
  dcblock: { freq: 'Hz' },
  declick: { fade: 'ms', dc: 'Hz', settle: 'ms' },
  modchan: {},
  xmchan: {},
  itchan: {},
  tap: { fade: 'ms', fadein: 'ms' },
  vocoder: { low: 'Hz', high: 'Hz', attack: 'ms', release: 'ms', shift: 'st', sibilance: '%', tune: 'Hz', noise: '%', level: '' },
  sweep: { resonance: '%' },
  filter: { keytrack: '%' },
  circuit: { mix: '%', slew: 'V/ms', millerfreq: 'Hz', bandwidth: 'Hz', loopfreq: 'Hz', margin: 'deg', bits: 'bit', hiss: 'dB', length: 'ms', drift: '%', feedback: '%', miller: '%', jitter: '%', reflect: '%' },
  ladder: { cutoff: 'Hz', drive: '%', rate: 'Hz', depth: 'oct', mix: '%', phase: '%', keytrack: '%' },
  twin: { tilt: 'dB', tiltfreq: 'Hz', time1: 'ms', time2: 'ms', depth1: 'oct', depth2: 'oct', trigger: 'dB', cutoff1: 'Hz', cutoff2: 'Hz', res1: '%', res2: '%', blend: '%', detune: 'ct', transpose: 'st', lforate: 'Hz', fattack: 'ms', frelease: 'ms', drive: '%', noise: '%', feedback: '%', mix: '%', level: '' },
  filterpro: { cutoff: 'Hz', vowel: '', damp: '%', drive: '%', bias: '%', level: '' },
  groove: { speed: ['33 rpm', '45 rpm', '78 rpm'], quality: ['standard', 'simulation'], keep: ['off', 'on'] },
  duette: { vco2pitch: 'ct', cutoff: 'Hz', attack: 'ms', decay: 'ms', port: 'ms', slide: 'ms', tune: 'st' },
  squelch: { tune: 'st', cutoff: 'Hz', decay: 'ms', slide: 'ms', rel: 'ms' },
  combperc: { decay: 'ms', click: 'ms', tune: 'st', sweep: 'oct', sdec: 'ms' },
  hat808: { tune: 'st', tone: 'Hz', cdec: 'ms', odec: 'ms' },
  djembe: { decay: 'ms', bodyhz: 'Hz', drawms: 'ms', draw: 'st', tune: 'st', stroke: '%', skin: '%', bend: '%', goblet: '%', rattle: '%', chaos: '%', crack: '%', human: '%', vel: '%' },
  bongo: { ring: 'ms', crack: '%', shell: '%', rim: '%', snap: '%', skin: '%', human: '%', vel: '%', tune: 'st' },
  hat2: { tune: 'st', body: 'Hz', tone: 'Hz', crate: 'x', orate: 'x', human: '%', spread: '%', noise: '%', frate: 'Hz', fdepth: '%', flange: '%', crush: '%', bits: 'bit', down: 'x' },
  sampler: { release: 'ms', nnaFade: 'ms', retrig: 'ticks', root: '' },
  ctrl: { time: 'subticks' },
  times: { by: 'x' },
  cardinal: { o1pw: '%', o2pw: '%', o2semi: 'st', o2fine: 'ct', fm: '%', ring: '%', mix: '%', noise: '%', detune: 'ct', width: '%', cutoff: 'Hz', res: '%', dist: '%', fkey: '%', matk: 'ms', mdec: 'ms', mrel: 'ms', msus: '%', e2cut: 'oct', e2pitch: 'st', e2fm: '%', e2pw: '%', atk: 'ms', dec: 'ms', rel: 'ms', sus: '%', vel: '%', l1rate: 'Hz', l2rate: 'Hz', l1amt: '%', l2amt: '%', glide: 'ms', slide: 'ticks', level: '%' },
  drumsynth2: { startPitch: 'Hz', endPitch: 'Hz', pitchMul: 'x', prate: 'x', arate: 'x', nrate: 'x', harm: '%', drive: '%', noise: '%', noiseTone: 'Hz', noiseHigh: 'Hz', click: '%', clickLen: 'ms', clickTone: 'Hz', clickTail: 'ms', body: '%', boost: 'dB', boostFreq: 'Hz' },
  drumsynth: { startPitch: 'Hz', endPitch: 'Hz', pitchMul: 'x', patk: 'ms', pdec: 'ms', prel: 'ms', attack: 'ms', decay: 'ms', release: 'ms', drive: '%', noise: '%', noiseTone: 'Hz', natk: 'ms', ndec: 'ms', nrel: 'ms', click: '%', clickLen: 'ms', clickTone: 'Hz', clickTail: 'ms', body: '%' },
  woodblock: { tone: 'Hz', damping: 'ms', loss: '%', bend: 'st', attack: 'ms', decay: 'ms', release: 'ms', patk: 'ms', pdec: 'ms', prel: 'ms' },
  granular: { size: 'ms', pitchRand: 'ct', spread: '%', attack: 'ms', decay: 'ms', release: 'ms' },
  compass: { path: '%', pathms: 'ms', rate: 'x', tune: 'st', fine: 'ct', atune: 'st', btune: 'st', ctune: 'st', dtune: 'st', detune: 'ct', width: '%', glide: 'ms', cutoff: 'Hz', res: '%', fenv: 'oct', ftime: 'ms', ftrack: '%', atime: 'ms', vel: '%', level: '' },
  waveseq: { freq: 'Hz', tune: 'st', fine: 'ct', rate: 'x', level: '' },
  vecpath: { pathms: 'ms', amount: '%' },
  pulsar: { formant: 'Hz', track: '%', tune: 'st', sweep: 'oct', sweepms: 'ms', mask: '%', jitter: '%', scatter: '%', glide: 'ms', atk: 'ms', dec: 'ms', sus: '%', rel: 'ms', vel: '%', level: '' },
  pulsetrain: { freq: 'Hz', tune: 'st', formant: 'Hz', mask: '%', jitter: '%', scatter: '%', level: '' },
  subsynth: { slide: 'ticks', spread: 'ct', width: '%' },
  fourpole: { transpose: 'st', detune: 'ct', atk: 'ms', dec: 'ms', rel: 'ms', atk2: 'ms', dec2: 'ms', rel2: 'ms', inertia: 'ms', glide: 'ms', vibrate: 'Hz', tuning: 'Hz' },
  oberheim: { vib: 'ct', sweep: 'st' },
  piano2: { decay: 's', detune: 'ct', release: 'ms', pos: '%', poskey: '%', thump: '%', knock: '%', width: '%', board: '%', phantom: '%', sympathy: '%', una: '%', variance: '%', sing: '%', shape: '%', shapems: 'ms', swing: '%' },
  piano: { decay: 's', detune: 'ct', release: 'ms', pos: '%', thump: '%', body: '%', width: '%' },
  addsynth: { tilt: 'dB/oct', hdecay: '' },
  padsynth: { bandwidth: 'ct', tilt: 'dB/oct', width: '%', motion: '%', tune: 'st', glide: 'ms', atk: 'ms', dec: 'ms', rel: 'ms', cutoff: 'Hz', fenv: 'oct', fatk: 'ms', fdec: 'ms', frel: 'ms' },
  spreadosc: { bandwidth: 'ct', tilt: 'dB/oct', width: '%', motion: '%', tune: 'st' },
  specsynth: { tilt: 'dB/oct' },
  wavetable: { smooth: 'ms' },
  fmsynth: {},
  dvii: { tune: 'st', speed: 'x' },
  blur: { time: 'ms' },
  saturator: { drive: 'dB', bias: '', bass: 'Hz', tone: 'Hz', mix: '%', out: 'dB' },
  mbsat: { f1: 'Hz', f2: 'Hz', f3: 'Hz', bias: '', mix: '%', out: 'dB', lowDrive: 'dB', lowmidDrive: 'dB', highmidDrive: 'dB', highDrive: 'dB', lowGain: 'dB', lowmidGain: 'dB', highmidGain: 'dB', highGain: 'dB' },
  hpss: { length: 'ms', width: 'Hz', sharp: '' },
  simplify: { atoms: '', floor: 'dB', stick: '%' },
  kaleidoscope: { low: 'Hz', high: 'Hz', rotate: '', edge: 'st', level: 'dB', mix: '%', stretch: '%', decay: '%', overtones: '', under: '' },
  bodyblur: { smooth: '', time: 'ms', round: '', split: '', mix: '%' },
  islands: { depth: 'dB', contrast: '%', islands: '%', smooth: '', mix: '%' },
  specdyn: { threshold: 'dB', ratio: ':1', tilt: 'dB/oct', attack: 'ms', release: 'ms', makeup: 'dB', smooth: '', mix: '%' },
  xsynth: { amount: '%', smooth: '', detail: '%', mix: '%' },
  mosh: { motion: '%', slide: '%', keyframe: 'ms', hold: '%', heal: '%', bloom: '%', smooth: '', mix: '%' },
  gater: { smooth: 'ms', depth: '%' },
  arp: { rate: '', gate: '%', swing: '', transpose: 'st', cycle1: 'st', cycle2: 'st', humanize: '%', level: '' },
  chord: { strum: 'ms', level: '' },
  listen: { transpose: 'st', level: '' },
  freqshift: { shift: 'Hz' },
  specpan: { lowMono: 'Hz', rotate: '', spread: '%', mix: '%', rate: 'Hz', sweep: '', punch: '%', punchTime: 'ms', wave: ['sine', 'triangle', 'saw', 'square'] },
};
for (const k of [1, 2, 3, 4]) {
  Object.assign(TYPE_UNIT.fmsynth, { [`ratio${k}`]: 'x', [`fine${k}`]: 'ct', [`atk${k}`]: 'ms', [`dec${k}`]: 'ms', [`rel${k}`]: 'ms' });
}
for (let k = 1; k <= 5; k++) TYPE_UNIT.eq = { ...TYPE_UNIT.eq, [`f${k}`]: 'Hz', [`g${k}`]: 'dB', lowcut: 'Hz', highcut: 'Hz' };

const ONOFF = ['off', 'on'];
const WAVES = { osc: ['sine', 'saw', 'square', 'triangle', 'pulse', 'half sine', 'rect sine', 'steps', 'drawn'] };
const NAMES = {
  osc: { wave: WAVES.osc, track: ONOFF, reset: ONOFF, quality: ['standard', 'clean'] },
  noise: { restart: ONOFF, free: ONOFF, tilt: 'dB/oct' },
  squelch: { wave: ['saw', 'square'], sld: ONOFF, mode: ['ladder plain', 'ladder hot', 'diode stock', 'diode mod'] },
  tempo: { limit: ONOFF },
  circuit: { algorithm: ['serial', 'front end first', 'device feedback', 'converter first', 'noise first', 'loop first'], oversample: ['1x', '2x', '4x'], slew_on: ONOFF, device_on: ONOFF, miller_on: ONOFF, bandwidth_on: ONOFF, loop_on: ONOFF, converter_on: ONOFF, noise_on: ONOFF, wire_on: ONOFF },
  tape: { type: ['studio reel', 'chrome cassette', 'ferric cassette', 'worn cassette', 'dictaphone', 'dubbed copy'] },
  duette: { vco1wave: ['saw', 'triangle', 'square'], vco2wave: ['saw', 'triangle', 'noise'], vco2oct: ["16'", "8'", "4'", "2'"], mod: ['off', 'sync', 'ring'], egtype: ['A/D', 'A/G/D', 'gate'], egtarget: ['pitch', 'pitch 2', 'cutoff'], lfowave: ['saw', 'triangle', 'square'], lfomode: ['fast', 'slow', '1-shot'], lfotarget: ['pitch', 'shape', 'cutoff'], portmode: ['auto', 'always'], sld: ONOFF },
  lfo: { shape: ['sine', 'triangle', 'saw', 'square'], reset: ONOFF, range: ['swing by amount', 'between min and max'] },
  filter: { mode: ['lowpass', 'bandpass', 'highpass'] },
  sweep: { slope: ['12 dB', '24 dB'] },
  ladder: { shape: ['sine', 'triangle', 'saw down', 'square'] },
  twin: { lock: ['free', 'ratio'], track: ['off', 'follow'], lfoshape: ['sine', 'triangle', 'saw down', 'square'], pick1: ['envelope 1', 'envelope 2'], pick2: ['envelope 1', 'envelope 2'], fbsource: ['filter 1', 'output'] },
  filterpro: { mode: ['lowpass', 'bandpass', 'highpass', 'notch', 'peak', 'allpass', 'morph', 'lowpass 24', 'ladder', 'vowel', 'comb +', 'comb -'] },
  amp: { voicing: AMP_VOICINGS, cab: AMP_CABS, oversample: ['1x', '2x', '4x'] },
  distortion: { mode: ['soft', 'hard', 'tube', 'fuzz'], oversample: ['1x', '2x', '4x'] },
  waveshaper: { oversample: ['1x', '2x', '4x'] },
  random: { mode: ['free', 'per note', 'on trigger'], rate: 'Hz', bipolar: ['0 to 1', '-1 to 1'] },
  wavefolder: { oversample: ['1x', '2x', '4x'] },
  pluckgate: { mode: ['gain+filter', 'gain', 'filter'], open: 'ms', close: 'ms', atk: 'ms', dec: 'ms', rel: 'ms' },
  westcoast: { wave: ['sine', 'triangle', 'saw', 'square', 'drawn'], modwave: ['sine', 'triangle'], sync: ['off', 'on'], mode: ['gain+filter', 'gain', 'filter'], quality: ['standard', 'high', 'ultra'], modtune: 'ct', tatk: 'ms', tdec: 'ms', trel: 'ms', lpgatk: 'ms', lpgdec: 'ms', atk: 'ms', dec: 'ms', rel: 'ms', glide: 'ms' },
  follower: { mode: ['peak', 'rms'], invert: ONOFF },
  notetrig: { legato: ONOFF },
  oscout: { mode: ['Renoise addresses', 'Wax addresses'], instrument: '', track: '', transpose: 'st' },
  arp: { mode: ARP_MODES, rate: ARP_RATES, retrigger: ARP_RETRIG, veltype: ['played', 'fixed'], hold: ONOFF, thru: ONOFF },
  chord: { follow: ONOFF, direction: ['from the lowest', 'from the highest'] },
  sampler: { reverse: ONOFF, interp: ['none', 'linear', 'cubic'] },
  itchan: { interp: ['none', 'linear', 'cubic'] },
  fourpole: {
    wave1: ['sine', 'triangle', 'square', 'upsaw', 'downsaw', 'sawoid 1', 'sawoid 2', 'sawoid 3', 'noise 1', 'noise 2'],
    wave2: ['sine', 'triangle', 'square', 'upsaw', 'downsaw', 'sawoid 1', 'sawoid 2', 'sawoid 3', 'noise 1', 'noise 2', 'off'],
    mix: ['1+2', '1-2', '2-1', '1*2', '1/2', '2/1'],
    f1type: ['off', 'lowpass', 'highpass'], f2type: ['off', 'slave', 'lowpass', 'highpass'], f3type: ['off', 'slave', 'lowpass', 'highpass'], f4type: ['off', 'slave', 'lowpass', 'highpass'],
    route: ['1>2>3>4', '1+2>3>4', '1>2>3+4', '1>2+3>4', '1>2+3+4', '1+2>3+4', '1+2+3>4', '1+2+3+4'],
    limit: ['22050 Hz', '12000 Hz', '6000 Hz', '3000 Hz', '1500 Hz', '750 Hz', '325 Hz', 'note', 'note x2', 'note x3', 'note x4', 'note /2', 'note /3', 'note /4'],
  },
  compass: { pmode: PATH_MODES, smode: SEQ_MODES },
  waveseq: { track: ONOFF, smode: SEQ_MODES },
  vecpath: { pmode: PATH_MODES },
  pulsar: { wave: PULSARET_WAVES },
  pulsetrain: { wave: PULSARET_WAVES, track: ONOFF },
  lone: { suboct: ['-1 oct', '-2 oct'], subwave: ['square', 'sine'], sync: ONOFF, legato: ONOFF, lfoShape: ['triangle', 'square', 'saw', 'random'] },
  padsynth: { filter: ONOFF },
  subsynth: { wave1: ['saw', 'square', 'triangle', 'sine'], wave2: ['saw', 'square', 'triangle', 'sine'] },
  oberheim: { wave1: ['saw', 'pulse', 'triangle'], wave2: ['saw', 'pulse', 'triangle'], sync: ONOFF },
  wavetable: { source: ['table', 'pair'], snap: ONOFF },
  granular: { keytrack: ONOFF },
  woodblock: { keytrack: ONOFF },
  cardinal: { o1wave: ['triangle', 'saw', 'pulse', 'sine', 'noise'], o2wave: ['triangle', 'saw', 'pulse', 'sine', 'noise'], o2track: ONOFF, o2sync: ONOFF, ftype: ['lowpass 24', 'lowpass 12', 'bandpass', 'highpass', 'notch'], l1wave: ['sine', 'triangle', 'saw', 'square', 'random'], l2wave: ['sine', 'triangle', 'saw', 'square', 'random'], l1dest: ['pitch 1+2', 'pitch 2', 'fm', 'pulse width', 'filter', 'level'], l2dest: ['pitch 1+2', 'pitch 2', 'fm', 'pulse width', 'filter', 'level'], quality: ['standard', 'eco'] },
  hat2: { choke: ONOFF },
  drumsynth2: { keytrack: ONOFF, noiseType: ['white', 'pink', 'brown', 'blue', 'violet', 'velvet', 'crackle', 'stepped'], clickMode: ['synthesized', 'sample'] },
  drumsynth: { keytrack: ONOFF, noiseType: ['white', 'pink', 'brown', 'blue', 'violet'], clickMode: ['synthesized', 'sample'] },
  fmsynth: { algo: ALGORITHMS.map(a => a.name) },
  dvii: { gritty: ONOFF },
  blur: { freeze: ONOFF, size: ['1024', '2048', '4096'] },
  saturator: { type: ['soft', 'tape', 'tube', 'clip'], quality: ['standard', 'eco', 'hq'] },
  mbsat: { type: ['soft', 'tape', 'tube', 'clip'], quality: ['standard', 'eco', 'hq'] },
  hpss: { size: ['1024', '2048', '4096'] },
  simplify: { size: ['1024', '2048', '4096'] },
  notepan: { style: ['keyboard', 'fan', 'alternate', 'random', 'cluster', 'mirror'], shape: ['swing', 'triangle', 'orbit'] },
  sympathy: { follow: ONOFF, chord: ['open', 'major', 'minor', 'maj7', 'min7', 'sus4', 'dim', 'whole'] },
  haas: { side: ['left', 'right'] },
  tapdelay: { sync: ['ms', 'song'], feel: ['straight', 'dotted', 'triplet'] },
  rotary: { speed: ROTARY_SPEEDS },
  ringmod: { track: ONOFF, wave: ['sine', 'triangle', 'square', 'saw'] },
  kaleidoscope: { mode: ['mirror', 'repeat', 'overtone'], size: ['1024', '2048', '4096'] },
  snarl: { vco1wave: ['saw', 'triangle', 'pulse', 'noise'], vco1oct: ['32\'', '16\'', '8\'', '4\''], vco2wave: ['saw', 'square', 'pulse', 'ring'], vco2oct: ['32\'', '16\'', '8\'', '4\''], mgwave: ['triangle', 'saw', 'ramp', 'square', 'random'] },
  membrane: { quality: ['standard', 'eco'] },
  bodyblur: { size: ['1024', '2048', '4096'], quality: ['standard', 'eco'] },
  pogue: { stereo: ['mono', 'wide', 'spread'], interp: ['none', 'linear', 'cubic'], patrate: ARP_RATES, moves: ['new targets', 'phase jump', 'both'], lookahead: ['live', 'aligned'] },
  specdyn: { size: ['1024', '2048', '4096'] },
  islands: { size: ['2048', '4096', '8192', '16384'] },
  xsynth: { size: ['1024', '2048', '4096'] },
  mosh: { size: ['1024', '2048', '4096'] },
};

const trim = (v, digits = 4) => String(Number(Number(v).toPrecision(digits)));
const sign = (v, text) => (v > 0 ? `+${text}` : text);

// The names of a parameter's choices, or null.
export const choices = (type, name) => NAMES[type]?.[name] ?? null;

export const unitOf = (type, name) => TYPE_UNIT[type]?.[name] ?? UNIT[name] ?? '';

// The value as text, in real units, for a parameter spec and its type name.
export function display(type, spec, value) {
  const names = NAMES[type]?.[spec.name];
  if (names) return names[Math.round(value) - Math.round(spec.min)] ?? String(Math.round(value));
  if (spec.int && spec.max - spec.min <= 1 && spec.min === 0) return ONOFF[Math.round(value)] ?? String(value);
  const u = unitOf(type, spec.name);
  switch (u) {
    case '%': return `${Math.round(value * 100)}%`;
    case 'ms': return Math.abs(value) >= 1000 ? `${trim(value / 1000, 3)} s` : `${trim(value, 3)} ms`;
    case 'Hz': return Math.abs(value) >= 1000 ? `${trim(value / 1000, 3)} kHz` : `${trim(value, 3)} Hz`;
    case 'st': case 'ct': return `${sign(value, trim(value, 3))} ${u}`;
    case 'dB': case 'oct': return `${sign(value, trim(value, 3))} ${u}`;
    case 'dB/oct': return `${sign(value, trim(value, 3))} ${u}`;
    case ':1': return `${trim(value, 3)}:1`;
    case 'x': return `${trim(value, 3)}x`;
    case '': return trim(value, 4);
    default: return `${trim(value, 4)} ${u}`;
  }
}
