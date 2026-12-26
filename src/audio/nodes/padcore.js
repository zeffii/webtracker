// The spread table behind the pad synth (padsynth) and the spread oscillator (spreadosc).
//
// A sound that is a few harmonics, each smeared into a narrow band of frequencies with random phases, is a pad: no two cycles alike,
// no oscillator edge. It is made in the frequency domain, then one inverse FFT turns it into a table that loops without a seam, and
// playing the table at a speed sets the pitch. This is the PADsynth idea.
//
// A table is made for each octave band (the note's octave, read at 0.7 to 1.4 times its own speed, so the top harmonics stay under
// the Nyquist frequency), once for the left channel and once for the right with other random phases, which is where the width comes
// from. Tables are kept by their settings, so a note with settings already heard costs nothing.
import { fftPlan } from '../fft.js';

export const TABLE_SIZES = [32768, 8192, 65536];   // quality 0 standard, 1 eco, 2 high (finer bandwidth at low notes)
const BAND_MAX = 10;
const RATIO_TOP = 1.4143;   // the highest note of a band is this far above the pitch the table was made at
const TABLE_RMS = 0.5;
const SEEDS = [0x2545f491, 0x9e3779b9];   // left, right: the random phases
const DB_PER_OCTAVE = 0.015051499783199059;   // log10(2) / 20: a gain of 10^(tilt * log2(n) / 20) is n ^ (tilt * this)
const CACHE_MAX = 24;
const cache = new Map();

export const bandOf = note => Math.min(BAND_MAX, Math.max(0, Math.floor(note / 12)));
// The pitch a band's table is made at: the middle of its octave (six semitones above the C that starts it).
export const bandPitch = band => 440 * Math.pow(2, (band * 12 + 6 - 69) / 12);

// The two tables of a band and settings, made in pieces: work(units) does that much of it (a unit is one step of an inner loop), so a table
// wanted while the song plays can be made over many blocks without holding the sound up. `p`: bandwidth (cents, of the first harmonic),
// spread (how the bandwidth grows with the harmonic number), tilt (dB per octave), evenodd (-1 .. 1), stretch (0 .. 1), harmonics.
class TableBuild {
  constructor(sampleRate, size, band, p) {
    this.size = size;
    this.plan = fftPlan(size);
    this.bands = harmonicBands(sampleRate, size, band, p);
    this.mag = new Float64Array(size / 2);
    this.re = new Float64Array(size); this.im = new Float64Array(size);
    this.tables = { size, left: new Float32Array(size), right: new Float32Array(size) };
    const steps = this.bands.reduce((n, b) => n + b.hi - b.lo + 1, 0);
    const channel = size / 2 + size + (size / 2) * Math.round(Math.log2(size)) + 2 * size;
    this.total = steps + 2 * channel;
    this.done = 0;      // units worked
    this.channel = 0;   // 0 left, 1 right
    this.stage = 'magnitudes';
    this.at = 0;        // how far into the stage
    this.harmonic = 0;  // magnitudes: which of the bands
    this.half = 1;      // transform: half the size of the groups now being joined
    this.sum = 0; this.rng = 0;
    if (!this.bands.length) this.next('phases');
  }
  get finished() { return this.stage === 'finished'; }
  next(stage) { this.stage = stage; this.at = 0; if (stage === 'phases') this.rng = SEEDS[this.channel]; else if (stage === 'transform') this.half = 1; else if (stage === 'level') this.sum = 0; }
  // Works until `fraction` of the whole is done (1: to the end).
  workTo(fraction) {
    const goal = fraction >= 1 ? Infinity : Math.floor(this.total * fraction);
    while (!this.finished && this.done < goal) this.done += this[this.stage](Math.min(8192, goal - this.done));
  }

  // Each stage does up to `most` units and returns how many it did.
  magnitudes(most) {   // every harmonic as a bell of frequencies (the same for both channels)
    const b = this.bands[this.harmonic], from = b.lo + this.at, to = Math.min(b.hi, from + most - 1);
    for (let k = from; k <= to; k++) { const x = (k - b.centre) / b.width; this.mag[k] += b.amp * Math.exp(-x * x); }
    this.at += to - from + 1;
    if (to === b.hi) { this.at = 0; if (++this.harmonic === this.bands.length) this.next('phases'); }
    return to - from + 1;
  }
  phases(most) {   // a random phase for each frequency
    const { size, mag, re, im } = this, half = size / 2, to = Math.min(half, this.at + most), did = to - this.at;
    if (this.at === 0) { re[0] = im[0] = re[half] = im[half] = 0; }
    let rng = this.rng;
    for (let k = Math.max(1, this.at); k < to; k++) {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      const phase = (rng / 4294967296) * 2 * Math.PI;
      re[k] = mag[k] * Math.cos(phase); im[k] = mag[k] * Math.sin(phase);
      re[size - k] = re[k]; im[size - k] = -im[k];
    }
    this.rng = rng; this.at = to;
    if (to === half) this.next('reorder');
    return did;
  }
  reorder(most) {   // the inverse transform (as fft.js runs it): first each index with its bits the other way round
    const { size, re, im } = this, { rev } = this.plan, to = Math.min(size, this.at + most), did = to - this.at;
    for (let i = this.at; i < to; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    this.at = to;
    if (to === size) this.next('transform');
    return did;
  }
  transform(most) {   // then groups joined two by two, until there is one
    const { size, re, im, half } = this, { cos, sin } = this.plan, step = size / (2 * half);
    const to = Math.min(size / 2, this.at + most), did = to - this.at;
    for (let t = this.at; t < to;) {
      const group = Math.floor(t / half), end = Math.min(to, (group + 1) * half);
      for (let j = t - group * half, a = group * 2 * half + j, k = j * step; t < end; t++, a++, k += step) {
        const b = a + half, wr = cos[k], wi = -sin[k];
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
    this.at = to;
    if (to === size / 2) { this.at = 0; this.half *= 2; if (this.half === size) this.next('level'); }
    return did;
  }
  level(most) {   // how loud it came out
    const { size, re } = this, s = 1 / size, to = Math.min(size, this.at + most), did = to - this.at;
    for (let i = this.at; i < to; i++) { re[i] *= s; this.sum += re[i] * re[i]; }
    this.at = to;
    if (to === size) this.next('copy');
    return did;
  }
  copy(most) {   // the table, at the level all tables have
    const { size, re } = this, scale = this.sum > 1e-30 ? TABLE_RMS / Math.sqrt(this.sum / size) : 0, to = Math.min(size, this.at + most), did = to - this.at;
    const table = this.channel === 0 ? this.tables.left : this.tables.right;
    for (let i = this.at; i < to; i++) table[i] = re[i] * scale;
    this.at = to;
    if (to === size) { if (this.channel === 0) { this.channel = 1; this.next('phases'); } else { this.next('finished'); this.mag = this.re = this.im = null; } }
    return did;
  }
}

// Where each harmonic lies in the spectrum and how wide it is smeared: [{ centre, width, amp, lo, hi }] in bins.
function harmonicBands(sampleRate, size, band, p) {
  const half = size / 2, pitch = bandPitch(band), nyquist = sampleRate * 0.45;
  const stretch = p.stretch * p.stretch * 0.004, sqrtHalfPi = Math.sqrt(Math.PI / 2);
  const out = [];
  for (let h = 1; h <= p.harmonics; h++) {
    const freq = pitch * h * Math.sqrt(1 + stretch * h * h);
    if (freq * RATIO_TOP >= nyquist) break;
    const level = Math.pow(h, p.tilt * DB_PER_OCTAVE) * (h % 2 ? Math.min(1, 1 - p.evenodd) : Math.min(1, 1 + p.evenodd)) / h;
    const bandwidth = (Math.pow(2, p.bandwidth / 1200) - 1) * pitch * Math.pow(h, p.spread);   // Hz
    const width = Math.max(bandwidth * size / (2 * sampleRate), 1);   // bins
    const centre = freq * size / sampleRate;
    const amp = level / Math.sqrt(width * sqrtHalfPi);   // every harmonic keeps its energy however wide it is smeared
    const lo = Math.max(1, Math.floor(centre - 4 * width)), hi = Math.min(half - 1, Math.ceil(centre + 4 * width));
    if (hi >= lo) out.push({ centre, width, amp, lo, hi });
  }
  return out;
}

// Settings as the tables are kept by: rounded, with the table size, and as one text to compare.
function wantedTables(sampleRate, quality, band, settings) {
  const size = TABLE_SIZES[Math.min(2, Math.max(0, quality))];
  const q = x => Math.round(x * 1000) / 1000;
  const p = { bandwidth: q(settings.bandwidth), spread: q(settings.spread), tilt: q(settings.tilt), evenodd: q(settings.evenodd), stretch: q(settings.stretch), harmonics: settings.harmonics };
  const sound = `${sampleRate}|${size}|${p.bandwidth}|${p.spread}|${p.tilt}|${p.evenodd}|${p.stretch}|${p.harmonics}`;
  return { size, band, p, sound, key: `${sound}|${band}` };
}
function kept(key) {
  const found = cache.get(key);
  if (found) { cache.delete(key); cache.set(key, found); }   // (most recently used last)
  return found;
}
function keep(key, tables) {
  cache.set(key, tables);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return tables;
}

// The left and right tables for a band and settings (made at once the first time, then kept).
function tablesNow(sampleRate, want) {
  const found = kept(want.key);
  if (found) return found;
  const build = new TableBuild(sampleRate, want.size, want.band, want.p);
  build.workTo(1);
  return keep(want.key, build.tables);
}
export const spreadTables = (sampleRate, quality, band, settings) => tablesNow(sampleRate, wantedTables(sampleRate, quality, band, settings));

// Reads a pair of tables at a speed: each channel has its own place in its table and its own slow wobble of the speed (`motion`, in
// cents), so the two drift against each other. `width` 0 is mono (the two channels' mean), 1 the two tables as they are.
export class SpreadPlayer {
  constructor(sampleRate, seed = 0x1234abcd) {
    this.sr = sampleRate;
    this.posL = 0; this.posR = 0;
    this.lfoL = 0; this.lfoR = 0;
    this.rng = seed;
    this.fresh = false;   // set by restart(): the first block then turns the starting places into table positions
  }
  // a new note starts the tables at a random place and the wobble at a random phase
  restart() {
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0; this.posL = this.rng / 4294967296;
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0; this.posR = this.rng / 4294967296;
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0; this.lfoL = (this.rng / 4294967296) * 2 * Math.PI;
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0; this.lfoR = (this.rng / 4294967296) * 2 * Math.PI;
    this.fresh = true;
  }
  // `speed`: table steps per sample (the note's frequency over the table's pitch). Fills outL / outR for n samples.
  render(tables, n, speed, motion, width, outL, outR) {
    const size = tables.size, mask = size - 1, tl = tables.left, tr = tables.right;
    if (this.fresh) { this.posL *= size; this.posR *= size; this.fresh = false; }
    const cents = motion * 12;
    const stepL = speed * Math.pow(2, (cents * Math.sin(this.lfoL)) / 1200), stepR = speed * Math.pow(2, (cents * Math.sin(this.lfoR)) / 1200);
    this.lfoL += (2 * Math.PI * 0.11 * n) / this.sr; this.lfoR += (2 * Math.PI * 0.17 * n) / this.sr;
    if (this.lfoL > 2 * Math.PI) this.lfoL -= 2 * Math.PI;
    if (this.lfoR > 2 * Math.PI) this.lfoR -= 2 * Math.PI;
    const mix = (1 - width) * Math.SQRT2 * 0.5;
    let pl = this.posL, pr = this.posR;
    for (let i = 0; i < n; i++) {
      const il = Math.floor(pl), fl = pl - il, ir = Math.floor(pr), fr = pr - ir;
      const l0 = tl[(il - 1) & mask], l1 = tl[il & mask], l2 = tl[(il + 1) & mask], l3 = tl[(il + 2) & mask];
      const r0 = tr[(ir - 1) & mask], r1 = tr[ir & mask], r2 = tr[(ir + 1) & mask], r3 = tr[(ir + 2) & mask];
      const l = ((((3 * (l1 - l2) - l0 + l3) * 0.5) * fl + (2 * l2 + l0 - (5 * l1 + l3) * 0.5)) * fl + (l2 - l0) * 0.5) * fl + l1;
      const r = ((((3 * (r1 - r2) - r0 + r3) * 0.5) * fr + (2 * r2 + r0 - (5 * r1 + r3) * 0.5)) * fr + (r2 - r0) * 0.5) * fr + r1;
      const m = mix * (l + r);
      outL[i] = m + width * l; outR[i] = m + width * r;
      pl += stepL; if (pl >= size) pl -= size;
      pr += stepR; if (pr >= size) pr -= size;
    }
    this.posL = pl; this.posR = pr;
  }
}

// The oscillator of one voice: it plays the tables of its note and settings. Settings that have changed are taken up by the next note:
// its tables are made in pieces while the old ones go on playing, and then faded in. That takes a set time whether or not the tables
// were already there, so a song always renders the same.
const CHANGE_MS = [80, 40, 160], FADE_MS = 25;   // by quality: how long the new tables may take
export class SpreadVoice {
  // `shared`: an object the voices of the node have in common, so tables several of them want are made once.
  constructor(sampleRate, maxBlock, shared) {
    this.sr = sampleRate;
    this.builds = (shared.spreadBuilds ??= new Map());
    this.playing = { player: new SpreadPlayer(sampleRate), tables: null, want: null };
    this.fading = { player: new SpreadPlayer(sampleRate, 0x7f4a7c15), tables: null, want: null };   // the one before, while it fades out
    this.fadeAt = 1;       // how far the fade is, 0 to 1
    this.coming = null;    // { want, tables, build, left, time }: what the voice will play next (left, time in samples)
    this.oldL = new Float32Array(maxBlock); this.oldR = new Float32Array(maxBlock);
  }
  // A note begins. `silent`: the voice was not sounding, so it starts afresh; otherwise only its pitch moves (unless the settings have changed).
  start(note, quality, settings, silent) {
    const now = this.playing, want = wantedTables(this.sr, quality, bandOf(note), settings), changed = !!now.tables && want.sound !== now.want.sound;
    if (!changed) this.coming = null;
    if (silent || !now.tables) {
      this.fadeAt = 1;
      if (!changed) { now.tables = tablesNow(this.sr, want); now.want = want; }
      now.player.restart();
    }
    if (changed && this.coming?.want.key !== want.key) this.ask(want, CHANGE_MS[Math.min(2, Math.max(0, quality))]);
  }
  ask(want, ms) {
    const tables = kept(want.key) ?? null, time = ms * 0.001 * this.sr;
    let build = null;
    if (!tables) {
      build = this.builds.get(want.key);
      if (!build) {
        if (this.builds.size >= 8) this.builds.delete(this.builds.keys().next().value);   // (settings nobody waits for any more; a voice that does has hold of it)
        this.builds.set(want.key, build = new TableBuild(this.sr, want.size, want.band, want.p));
      }
    }
    this.coming = { want, tables, build, left: time, time };
  }
  bringNew(n) {
    const c = this.coming;
    c.left -= n;
    if (c.build) {
      c.build.workTo(1 - Math.max(0, c.left) / c.time);
      if (c.build.finished) { c.tables = keep(c.want.key, c.build.tables); this.builds.delete(c.want.key); c.build = null; }
    }
    if (c.left > 0 || this.fadeAt < 1) return;
    [this.playing, this.fading] = [this.fading, this.playing];
    this.playing.tables = c.tables; this.playing.want = c.want;
    this.playing.player.restart();
    this.fadeAt = 0;
    this.coming = null;
  }
  // `freq`: the pitch, in Hz.
  render(n, freq, motion, width, outL, outR) {
    if (this.coming) this.bringNew(n);
    const now = this.playing;
    now.player.render(now.tables, n, freq / bandPitch(now.want.band), motion, width, outL, outR);
    if (this.fadeAt >= 1) return;
    const was = this.fading, { oldL, oldR } = this, step = 1 / (FADE_MS * 0.001 * this.sr);
    was.player.render(was.tables, n, freq / bandPitch(was.want.band), motion, width, oldL, oldR);
    for (let i = 0; i < n; i++) {
      this.fadeAt = Math.min(1, this.fadeAt + step);
      const a = Math.sin(this.fadeAt * Math.PI * 0.5), b = Math.cos(this.fadeAt * Math.PI * 0.5);
      outL[i] = outL[i] * a + oldL[i] * b; outR[i] = outR[i] * a + oldR[i] * b;
    }
  }
}
