// Starting points for the genline node: programs written for its tracks. Every note column of the lane is a track, and every
// track runs its own copies of the code (one per voice), so `track` can make each column a different sound. The Params are
// shared by every track (the machine's group parameters). Each one is checked by the tests: it compiles, sounds and stays finite.
// The instrument templates of the code node work here too (they are listed after these).
import { TEMPLATES } from './templates.js';

export const LINE_TEMPLATES = [
  {
    name: 'Drum kit by track', kind: 'drum',
    code: `// Track 1 is a kick, track 2 a snare, track 3 a hat, track 4 a tom: one column each.
// The note's pitch tunes the kick and the tom; any note plays the snare and the hat.
Param decay(1, min=0.2, max=4);        // every drum's length, together
Param tone(0.5, min=0, max=1);         // snare: tone against noise; hat: how bright
Param drive(1.5, min=1, max=6);
History env(0);
History amp(0);
History ph(0);
History prev(0);

amp = trig ? 1 : amp * pow(0.001, 1 / mstosamps(decay * (track == 0 ? 320 : track == 1 ? 160 : track == 2 ? 60 : 260)));
env = trig ? 1 : env * pow(0.001, 1 / mstosamps(track == 0 ? 50 : 30));
n = noise();
hp = n - prev;
prev = n;
f = track == 1 ? 185 : freq;
ph = fract(ph + f * (1 + (track == 0 ? 5 : 1.2) * env * env) / samplerate);
body = sin(twopi * ph);
x = track == 0 ? body : track == 1 ? mix(hp, body, tone * 0.6) : track == 2 ? hp * (0.4 + tone) : body;
out1 = tanh(x * drive) * amp * vel * 0.7;
out2 = out1;
`,
  },
  {
    name: 'Snare', kind: 'drum',
    code: `// A short sine at 180 Hz under a burst of noise; tone moves it from rattle to thump.
Param tone(0.35, min=0, max=1);
Param decay(170, min=40, max=800);   // ms
Param snap(0.6, min=0, max=1);        // the click of the noise at the very start
History amp(0);
History env(0);
History ph(0);
History lp(0);

amp = trig ? 1 : amp * pow(0.001, 1 / mstosamps(decay));
env = trig ? 1 : env * pow(0.001, 1 / mstosamps(12));
ph = fract(ph + 180 * (1 + env * 0.5) / samplerate);
n = noise();
lp = lp + (n - lp) * 0.5;
x = mix(n - lp, sin(twopi * ph), tone) + n * env * snap;
out1 = tanh(x * 1.4) * amp * vel * 0.6;
out2 = out1;
`,
  },
  {
    name: 'Clap', kind: 'drum',
    code: `// Three quick bursts of noise and a tail, through a bandpass made of two one-poles.
Param spread(11, min=4, max=30);     // ms between the bursts
Param decay(220, min=60, max=1200);  // ms, the tail
History t(0);
History tail(0);
History lo(0);
History lo2(0);

t = trig ? 0 : t + 1;
burst = t < mstosamps(spread * 3) ? exp(-mod(t, mstosamps(spread)) / mstosamps(3)) : 0;
tail = trig ? 0 : t > mstosamps(spread * 3) && t < mstosamps(spread * 3) + 2 ? 1 : tail * pow(0.001, 1 / mstosamps(decay));
n = noise() * max(burst, tail);
lo = lo + (n - lo) * 0.35;
lo2 = lo2 + (lo - lo2) * 0.08;
out1 = (lo - lo2) * vel * 1.6;
out2 = out1;
`,
  },
  {
    name: 'Resonant bass', kind: 'synth',
    code: `// A saw through a two-pole resonant lowpass whose cutoff falls after every note.
Param cutoff(400, min=40, max=6000);  // Hz, where the filter settles
Param env(2500, min=0, max=8000);     // Hz it starts above that
Param res(0.7, min=0, max=0.97);
Param decay(180, min=10, max=2000);   // ms
History fe(0);
History low(0);
History band(0);

fe = trig ? 1 : fe * pow(0.001, 1 / mstosamps(decay));
amp = slide(gate, mstosamps(2), mstosamps(60));
saw = phasor(freq) * 2 - 1;
fc = clamp(cutoff + env * fe, 30, samplerate * 0.2);
k = 2 * sin(pi * fc / samplerate);
low = low + k * band;
band = band + k * (saw - low - band * (1 - res) * 2);
out1 = tanh(low * 1.2) * amp * vel * 0.6;
out2 = out1;
`,
  },
  {
    name: 'Chip lead', kind: 'synth',
    code: `// A pulse wave whose width sweeps, with a little vibrato that comes in after the attack.
Param width(0.3, min=0.05, max=0.5);
Param sweep(0.15, min=0, max=0.45);   // how far the width moves
Param rate(0.6, min=0.05, max=8);     // Hz, the width's sweep
Param release(120, min=5, max=2000);  // ms
History held(0);

held = trig ? 0 : held + 1;
vib = 1 + 0.004 * cycle(5.5) * clamp(held / mstosamps(250) - 1, 0, 1);
w = clamp(width + sweep * cycle(rate), 0.02, 0.98);
x = phasor(freq * vib) < w ? 1 : -1;
out1 = x * slide(gate, mstosamps(3), mstosamps(release)) * vel * 0.25;
out2 = out1;
`,
  },
  ...TEMPLATES.filter(t => t.kind === 'instrument').map(t => ({ ...t, kind: 'synth', code: t.code.replace(/ ?Put this node in front of a Voices node\./, '') })),
];
