import { MODES as ARP_MODES, RATE_NAMES as ARP_RATES } from '../audio/nodes/arp.js';
// Small fixed pictures for the inside of a node, drawn with canvas paths. Each takes
// (ctx, cx, cy, w, h) and strokes in the current stroke style. Together with the node's
// shape they say what the node does: sources are rounded with a waveform, processors are
// boxes with a response curve, mixing and gain are circles.
const line = (ctx, pts) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
};
const curve = (ctx, cx, cy, w, h, fn, steps = 24) => {
  line(ctx, Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [cx - w / 2 + t * w, cy - (fn(t) * h) / 2];
  }));
};

export const GLYPHS = {
  bild: (ctx, cx, cy, w, h) => {   // a small patch: two blocks wired into a third
    const s = Math.min(w, h) / 4;
    for (const [x, y] of [[cx - w / 2 + s, cy - s * 1.1], [cx - w / 2 + s, cy + s * 1.1], [cx + w / 2 - s, cy]]) { ctx.beginPath(); ctx.rect(x - s * 0.7, y - s * 0.7, s * 1.4, s * 1.4); ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(cx - w / 2 + s * 1.7, cy - s * 1.1); ctx.bezierCurveTo(cx, cy - s * 1.1, cx - s, cy, cx + w / 2 - s * 1.7, cy);
    ctx.moveTo(cx - w / 2 + s * 1.7, cy + s * 1.1); ctx.bezierCurveTo(cx, cy + s * 1.1, cx - s, cy, cx + w / 2 - s * 1.7, cy);
    ctx.stroke();
  },
  osc: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => Math.sin(t * Math.PI * 4)),
  lfo: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => Math.sin(t * Math.PI * 2) * 0.9),
  sample: (ctx, cx, cy, w, h) => {
    const env = [0.1, 0.9, 0.6, 0.75, 0.35, 0.5, 0.2, 0.25, 0.08];   // a decaying, uneven waveform
    ctx.beginPath();
    env.forEach((a, i) => {
      const x = cx - w / 2 + (i / (env.length - 1)) * w, y = (i % 2 ? -1 : 1) * a * h * 0.5;
      ctx.moveTo(x, cy - y);
      ctx.lineTo(x, cy + y);
    });
    ctx.stroke();
  },
  adsr: (ctx, cx, cy, w, h) => {
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0)], [x(0.2), y(1)], [x(0.4), y(0.55)], [x(0.75), y(0.55)], [x(1), y(0)]]);
  },
  lowpass: (ctx, cx, cy, w, h) => {
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.7)], [x(0.5), y(0.7)], [x(0.65), y(0.95)], [x(0.85), y(0.3)], [x(1), y(0)]]);
  },
  delay: (ctx, cx, cy, w, h) => {
    ctx.beginPath();
    [1, 0.7, 0.5, 0.35, 0.2].forEach((a, i) => {
      const x = cx - w / 2 + (i / 4) * w;
      ctx.moveTo(x, cy + h / 2);
      ctx.lineTo(x, cy + h / 2 - a * h);
    });
    ctx.stroke();
  },
  gain: (ctx, cx, cy, w, h) => {
    const s = Math.min(w, h) * 0.45;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.6, cy - s);
    ctx.lineTo(cx + s, cy);
    ctx.lineTo(cx - s * 0.6, cy + s);
    ctx.closePath();
    ctx.stroke();
  },
  mix: (ctx, cx, cy, w, h) => {
    const s = Math.min(w, h) * 0.3;
    line(ctx, [[cx - s, cy - s], [cx + s, cy + s]]);
    line(ctx, [[cx - s, cy + s], [cx + s, cy - s]]);
  },
  pan: (ctx, cx, cy, w, h) => {   // two arrows pointing apart
    const s = Math.min(w, h) * 0.4;
    line(ctx, [[cx - s, cy], [cx + s, cy]]);
    line(ctx, [[cx - s * 0.4, cy - s * 0.5], [cx - s, cy], [cx - s * 0.4, cy + s * 0.5]]);
    line(ctx, [[cx + s * 0.4, cy - s * 0.5], [cx + s, cy], [cx + s * 0.4, cy + s * 0.5]]);
  },
  reflect: (ctx, cx, cy, w, h) => {   // a sound, and its echo off the wall
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0.1), y(0.2)], [x(0.55), y(0.85)], [x(0.9), y(0.2)]]);
    line(ctx, [[x(0.05), y(0.9)], [x(0.95), y(0.9)]]);
    line(ctx, [[x(0.3), y(0.5)], [x(0.3), y(0.2)]]);
  },
  headpan: (ctx, cx, cy, w, h) => {   // a head seen from above, with a sound reaching it from the side
    const r = Math.min(w, h) * 0.26;
    ctx.beginPath(); ctx.arc(cx + w * 0.08, cy, r, 0, Math.PI * 2); ctx.stroke();
    line(ctx, [[cx + w * 0.08, cy - r], [cx + w * 0.08, cy - r * 1.45]]);
    line(ctx, [[cx - w * 0.46, cy - h * 0.3], [cx - w * 0.12, cy - h * 0.04]]);
  },
  lone: (ctx, cx, cy, w, h) => {   // a saw over a square: the lead and its sub
    const x = f => cx - w / 2 + f * w;
    line(ctx, [[x(0), cy - h * 0.05], [x(0.5), cy - h * 0.38], [x(0.5), cy - h * 0.05], [x(1), cy - h * 0.38]]);
    line(ctx, [[x(0), cy + h * 0.38], [x(0), cy + h * 0.12], [x(0.5), cy + h * 0.12], [x(0.5), cy + h * 0.38], [x(1), cy + h * 0.38]]);
  },
  khufu: (ctx, cx, cy, w, h) => {   // three saws an octave apart, stacked
    const x = f => cx - w / 2 + f * w;
    [[1, -0.3], [2, 0], [4, 0.3]].forEach(([teeth, at]) => {
      const pts = [];
      for (let t = 0; t < teeth; t++) pts.push([x(t / teeth), cy + (at - 0.11) * h], [x((t + 1) / teeth), cy + (at + 0.11) * h]);
      line(ctx, pts);
    });
  },
  ensemble: (ctx, cx, cy, w, h) => {   // three waves, each a third of a turn behind the last
    for (let k = 0; k < 3; k++) curve(ctx, cx, cy, w, h * 0.7, t => Math.sin(t * Math.PI * 2 + (k * Math.PI * 2) / 3), 20);
  },
  rotary: (ctx, cx, cy, w, h) => {   // a rotor seen from above: a circle, the speaker's arm, and arcs of its turning
    const r = Math.min(w, h) * 0.3;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    line(ctx, [[cx, cy], [cx + r * 0.7, cy - r * 0.7]]);
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, -0.5, 0.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.5, Math.PI - 0.5, Math.PI + 0.6); ctx.stroke();
  },
  haas: (ctx, cx, cy, w, h) => {   // one pulse, and the same pulse a little later
    line(ctx, [[cx - w * 0.4, cy - h * 0.05], [cx - w * 0.4, cy - h * 0.4]]);
    line(ctx, [[cx - w * 0.4, cy - h * 0.05], [cx + w * 0.4, cy - h * 0.05]]);
    line(ctx, [[cx - w * 0.1, cy + h * 0.4], [cx - w * 0.1, cy + h * 0.05]]);
    line(ctx, [[cx - w * 0.4, cy + h * 0.4], [cx + w * 0.4, cy + h * 0.4]]);
  },
  ringmod: (ctx, cx, cy, w, h) => {   // a wave, multiplied by a faster one
    curve(ctx, cx, cy, w, h * 0.8, t => Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI * 14), 48);
  },
  notepan: (ctx, cx, cy, w, h) => {   // a circle seen from above with notes round it
    const r = Math.min(w, h) * 0.38;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    for (const a of [-0.9, 0.35, 1.7]) { ctx.beginPath(); ctx.arc(cx + Math.sin(a) * r, cy - Math.cos(a) * r, 2.2, 0, Math.PI * 2); ctx.fill(); }
  },
  sympathy: (ctx, cx, cy, w, h) => {   // three strings, the middle one swinging in answer
    for (let i = 0; i < 3; i++) { const x = cx + (i - 1) * w * 0.3; ctx.beginPath(); ctx.moveTo(x, cy - h * 0.42); ctx.lineTo(x, cy + h * 0.42); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx, cy - h * 0.42); ctx.quadraticCurveTo(cx + w * 0.16, cy, cx, cy + h * 0.42); ctx.stroke();
  },
  chorus: (ctx, cx, cy, w, h) => {   // two waves drifting against each other
    curve(ctx, cx, cy - h * 0.18, w, h * 0.5, t => Math.sin(t * Math.PI * 3));
    curve(ctx, cx, cy + h * 0.18, w, h * 0.5, t => Math.sin(t * Math.PI * 3 + 1.2));
  },
  pogue: (ctx, cx, cy, w, h) => {   // three wobbly voices, the bottom one gone to steps
    curve(ctx, cx, cy - h * 0.3, w, h * 0.3, t => Math.sin(t * Math.PI * 3), 24);
    curve(ctx, cx, cy, w, h * 0.3, t => Math.sin(t * Math.PI * 3 + 1.4), 24);
    curve(ctx, cx, cy + h * 0.3, w, h * 0.3, t => Math.round(3 * Math.sin(t * Math.PI * 3 + 2.6)) / 3, 24);
  },
  convolver: (ctx, cx, cy, w, h) => {   // a spike and the tail it leaves
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath(); ctx.moveTo(x(0.08), y(0.1)); ctx.lineTo(x(0.08), y(0.95));
    for (let i = 0; i <= 14; i++) { const t = i / 14, X = x(0.2 + t * 0.75), A = 0.55 * Math.exp(-t * 3.2); ctx.moveTo(X, y(0.1 + 0.3)); ctx.lineTo(X, y(0.4 + (i % 2 ? A : -A) * 0.6)); }
    ctx.stroke();
  },
  urugraVerb: (ctx, cx, cy, w, h) => {   // echoes falling away, the later ones blurred together
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath();
    [0.08, 0.26, 0.4, 0.5, 0.58].forEach((f, i) => { ctx.moveTo(x(f), y(0.1)); ctx.lineTo(x(f), y(0.1 + 0.85 * Math.pow(0.62, i))); });
    ctx.moveTo(x(0.62), y(0.1)); ctx.quadraticCurveTo(x(0.78), y(0.22), x(0.95), y(0.1));
    ctx.stroke();
  },
  clap: (ctx, cx, cy, w, h) => {   // three quick spikes and a longer tail
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath();
    [0.06, 0.16, 0.26].forEach(f => { ctx.moveTo(x(f), y(0.1)); ctx.lineTo(x(f), y(0.8)); });
    ctx.moveTo(x(0.36), y(0.1)); ctx.lineTo(x(0.36), y(0.9));
    ctx.quadraticCurveTo(x(0.5), y(0.3), x(0.95), y(0.1));
    ctx.stroke();
  },
  comb: (ctx, cx, cy, w, h) => {   // evenly spaced teeth that fall away to the right
    line(ctx, [[cx - w / 2, cy + h * 0.35], [cx + w / 2, cy + h * 0.35]]);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) { const x = cx - w / 2 + (i + 0.5) / 7 * w; ctx.moveTo(x, cy + h * 0.35); ctx.lineTo(x, cy + h * 0.35 - h * 0.7 * Math.pow(0.82, i)); }
    ctx.stroke();
  },
  phaser: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => 0.8 - 1.8 * Math.abs(Math.sin(t * Math.PI * 2.5)) * (0.4 + t * 0.6)),   // a response with moving notches
  flanger: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => Math.sin(Math.PI * 2 * (1.5 * t + 3 * t * t)) * 0.85, 40),   // a wave sweeping upwards
  amp: (ctx, cx, cy, w, h) => {   // a valve: the glass dome on its base, with the plates inside
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath(); ctx.moveTo(x(0.2), y(0.3)); ctx.lineTo(x(0.2), y(0.62)); ctx.arc(x(0.5), y(0.62), w * 0.3, Math.PI, 0); ctx.lineTo(x(0.8), y(0.3)); ctx.closePath(); ctx.stroke();
    line(ctx, [[x(0.4), y(0.3)], [x(0.4), y(0.72)]]); line(ctx, [[x(0.6), y(0.3)], [x(0.6), y(0.72)]]);
    line(ctx, [[x(0.3), y(0.3)], [x(0.3), y(0.08)]]); line(ctx, [[x(0.5), y(0.3)], [x(0.5), y(0.08)]]); line(ctx, [[x(0.7), y(0.3)], [x(0.7), y(0.08)]]);
  },
  distortion: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => Math.max(-0.55, Math.min(0.55, 1.7 * Math.sin(t * Math.PI * 2))) / 0.55 * 0.8),   // a sine with its peaks cut off
  shiva: (ctx, cx, cy, w, h) => {   // stems of different heights, a dot on each for its pan
    line(ctx, [[cx - w / 2, cy + h * 0.35], [cx + w / 2, cy + h * 0.35]]);
    ctx.beginPath();
    [0.5, 0.9, 0.35, 0.7, 0.25, 0.5].forEach((a, i) => {
      const x = cx - w / 2 + ((i + 0.5) / 6) * w;
      ctx.moveTo(x, cy + h * 0.35);
      ctx.lineTo(x, cy + h * 0.35 - a * h * 0.85);
    });
    ctx.stroke();
  },
  gater: (ctx, cx, cy, w, h) => {   // a square pulse train: open, closed, open, open
    const x0 = cx - w / 2, base = cy + h * 0.3, top = cy - h * 0.3, u = w / 8;
    ctx.beginPath();
    ctx.moveTo(x0, base);
    [[0, 1], [1, 0], [2, 1], [3, 1], [4, 0], [5, 1]].forEach(([i, on], k, a) => {
      const y = on ? top : base;
      ctx.lineTo(x0 + i * u * 1.33, y); ctx.lineTo(x0 + (i + 1) * u * 1.33, y);
    });
    ctx.stroke();
  },
  specpan: (ctx, cx, cy, w, h) => {   // bars of the spectrum leaning left and right of a centre line
    ctx.beginPath();
    [-0.3, 0.25, -0.15, 0.3, -0.25].forEach((d, i) => { const y = cy - h * 0.34 + i * h * 0.17; ctx.moveTo(cx, y); ctx.lineTo(cx + d * w, y); });
    ctx.moveTo(cx, cy - h * 0.4); ctx.lineTo(cx, cy + h * 0.4);
    ctx.stroke();
  },
  kaleidoscope: (ctx, cx, cy, w, h) => {   // a peak, then its mirror image, then the peak again
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0.04), y(0.1)], [x(0.2), y(0.85)], [x(0.34), y(0.1)]]);
    line(ctx, [[x(0.34), y(0.1)], [x(0.5), y(0.85)], [x(0.66), y(0.1)]]);
    line(ctx, [[x(0.66), y(0.1)], [x(0.8), y(0.85)], [x(0.96), y(0.1)]]);
    line(ctx, [[x(0.34), y(0.02)], [x(0.34), y(0.95)]]); line(ctx, [[x(0.66), y(0.02)], [x(0.66), y(0.95)]]);
  },
  freqshift: (ctx, cx, cy, w, h) => {   // a row of harmonics, all moved along by the same step
    for (const [dy, dx] of [[-0.25, 0], [0.2, 0.18]]) {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const x = cx - w * 0.42 + i * w * 0.2 + dx * w; ctx.moveTo(x, cy + h * (dy + 0.25)); ctx.lineTo(x, cy + h * (dy - 0.15 - i * 0.04)); }
      ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx - w * 0.1, cy); ctx.lineTo(cx + w * 0.3, cy); ctx.stroke();
  },
  blur: (ctx, cx, cy, w, h) => {   // sharp spectral bars on the left, melting into a smooth hill on the right
    const base = cy + h * 0.4;
    ctx.beginPath();
    [0.8, 0.25, 0.65, 0.2].forEach((a, i) => { const x = cx - w / 2 + (i + 0.5) * (w * 0.5 / 4); ctx.moveTo(x, base); ctx.lineTo(x, base - a * h * 0.8); });
    ctx.stroke();
    curve(ctx, cx + w * 0.25, base - h * 0.28, w * 0.5, h * 0.56, t => Math.exp(-Math.pow((t - 0.5) / 0.28, 2)) * 0.9 - 0.45, 32);
  },
  saturator: (ctx, cx, cy, w, h) => {   // a sine pushed into a rounded wall
    curve(ctx, cx, cy, w, h * 0.8, t => Math.tanh((t - 0.5) * 7) * 0.5, 40);
  },
  mbsat: (ctx, cx, cy, w, h) => {   // the same rounded wall, four times in a row, getting steeper
    [0.5, 0.8, 1.2, 1.8].forEach((k, i) => curve(ctx, cx - w / 2 + (i * w) / 4, cy - h * 0.35, w / 4 - 1, h * 0.7, t => Math.tanh((t - 0.5) * 4 * k) * 0.5, 14));
  },
  hpss: (ctx, cx, cy, w, h) => {   // a held line across the top, hit stripes down below
    line(ctx, [[cx - w / 2, cy - h * 0.25], [cx + w / 2, cy - h * 0.25]]);
    [0.2, 0.5, 0.8].forEach(f => line(ctx, [[cx - w / 2 + f * w, cy + h * 0.05], [cx - w / 2 + f * w, cy + h * 0.45]]));
  },
  simplify: (ctx, cx, cy, w, h) => {   // one Gabor atom: a sine under a bell
    curve(ctx, cx, cy, w, h * 0.8, t => 0.5 * Math.exp(-((t - 0.5) ** 2) / 0.03) * Math.sin((t - 0.5) * 32), 48);
  },
  bodyblur: (ctx, cx, cy, w, h) => {   // a rough line smoothed on one side, the hit stripes left alone
    curve(ctx, cx - w / 2, cy - h * 0.45, w * 0.6, h * 0.4, t => 0.25 * Math.sin(t * 40) * (1 - t) , 40);
    line(ctx, [[cx - w / 2 + w * 0.6, cy - h * 0.25], [cx + w / 2, cy - h * 0.25]]);
    [0.2, 0.5, 0.8].forEach(f => line(ctx, [[cx - w / 2 + f * w, cy + h * 0.05], [cx - w / 2 + f * w, cy + h * 0.45]]));
  },
  specdyn: (ctx, cx, cy, w, h) => {   // a spectrum pressed flat under a threshold line, tilted
    const base = cy + h * 0.4;
    [0.9, 0.5, 0.75, 0.4].forEach((a, i) => { const x = cx - w / 2 + (i + 0.5) * (w / 4); line(ctx, [[x, base], [x, base - Math.min(a, 0.55) * h * 0.8]]); });
    line(ctx, [[cx - w / 2, cy - h * 0.1], [cx + w / 2, cy - h * 0.25]]);
  },
  islands: (ctx, cx, cy, w, h) => {   // a soft hump with a thin bright spike standing in it, and the rest pressed down
    const base = cy + h * 0.4;
    curve(ctx, cx, base, w, h * 0.9, t => Math.exp(-(((t - 0.5) / 0.22) ** 2)) * 0.9, 30);
    line(ctx, [[cx, base], [cx, base - h * 0.8]]);
  },
  mosh: (ctx, cx, cy, w, h) => {   // a row of bars smeared sideways: a picture dragged by motion
    const base = cy + h * 0.4;
    [0.7, 0.45, 0.8, 0.35].forEach((a, i) => { const x = cx - w / 2 + (i + 0.5) * (w / 4); line(ctx, [[x, base], [x + (i % 2 ? 1 : -1) * w * 0.06, base - a * h * 0.8]]); });
    line(ctx, [[cx - w / 2, cy - h * 0.2], [cx - w * 0.1, cy - h * 0.2]]);
    line(ctx, [[cx - w * 0.1, cy - h * 0.2], [cx + w / 2, cy - h * 0.38]]);
  },
  xsynth: (ctx, cx, cy, w, h) => {   // one shape drawn over another
    curve(ctx, cx - w / 2, cy - h * 0.3, w, h * 0.6, t => Math.exp(-Math.pow((t - 0.3) / 0.15, 2)) - 0.5, 32);
    curve(ctx, cx - w / 2, cy - h * 0.3, w, h * 0.6, t => 0.8 * Math.exp(-Math.pow((t - 0.7) / 0.2, 2)) - 0.5, 32);
  },
  prismacanyon: (ctx, cx, cy, w, h) => {   // echoes stepping down in height, in four rows
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    [0.8, 0.62, 0.46, 0.32, 0.2].forEach((v, i) => line(ctx, [[x(0.1 + i * 0.19), y(0.12)], [x(0.1 + i * 0.19), y(0.12 + v * 0.8)]]));
    line(ctx, [[x(0.04), y(0.12)], [x(0.96), y(0.12)]]);
  },
  multitap: (ctx, cx, cy, w, h) => {   // taps fanning left and right of a centre line
    line(ctx, [[cx - w / 2, cy], [cx + w / 2, cy]]);
    ctx.beginPath();
    [1, -0.8, 0.6, -0.45, 0.3].forEach((a, i) => {
      const x = cx - w / 2 + (i / 4) * w;
      ctx.moveTo(x, cy);
      ctx.lineTo(x, cy - (a * h) / 2);
    });
    ctx.stroke();
  },
  random: (ctx, cx, cy, w, h) => line(ctx, [[-0.4, 0.3], [-0.4, -0.2], [-0.15, -0.2], [-0.15, 0.4], [0.1, 0.4], [0.1, -0.1], [0.4, -0.1]].map(([x, y]) => [cx + x * w, cy + y * h])),
  wavefolder: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w * 0.8, h, t => Math.sin((t * 2 - 1) * 4.2)),
  pluckgate: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w * 0.8, h * 0.8, t => 1 - 2 * Math.pow(1 - Math.pow(t, 0.35), 1)),
  westcoast: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w * 0.8, h, t => Math.sin((Math.sin(t * 6.28) * 1.2 + t * 6.28 * 2) * 1) * (1 - t * 0.7)),
  waveshaper: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w * 0.8, h, t => Math.tanh((t * 2 - 1) * 2.5)),
  exciter: (ctx, cx, cy, w, h) => {   // a high-pass slope with a few harmonics above it
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0)], [x(0.4), y(0.2)], [x(0.6), y(0.55)], [x(1), y(0.55)]]);
    ctx.beginPath();
    [0.55, 0.75, 0.95].forEach((f, i) => { ctx.moveTo(x(f), y(0.75)); ctx.lineTo(x(f), y(0.95 - i * 0.12)); });
    ctx.stroke();
  },
  transient: (ctx, cx, cy, w, h) => {   // a spike that falls to a low tail
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.1)], [x(0.2), y(1)], [x(0.32), y(0.3)], [x(1), y(0.15)]]);
  },
  split: (ctx, cx, cy, w, h) => {   // one line fanning out to four
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(cx - w / 2, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + w / 2, cy - h / 2 + (i / 3) * h);
    }
    ctx.stroke();
  },
  compressor: (ctx, cx, cy, w, h) => {   // the transfer curve: straight, then flatter above the threshold
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0)], [x(0.45), y(0.45)], [x(0.6), y(0.55)], [x(1), y(0.7)]]);
  },
  eq: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => 0.55 * Math.exp(-Math.pow((t - 0.3) / 0.1, 2)) - 0.45 * Math.exp(-Math.pow((t - 0.72) / 0.12, 2)), 40),   // a boost and a cut
  crusher: (ctx, cx, cy, w, h) => { const pts = []; for (let i = 0; i < 8; i++) { const y = Math.round(Math.sin(i / 7 * Math.PI * 1.5 + 0.2) * 2.4) / 2.4 * 0.4; const x0 = cx - w / 2 + i / 8 * w, x1 = cx - w / 2 + (i + 1) / 8 * w; pts.push([x0, cy - y * h], [x1, cy - y * h]); } line(ctx, pts); },   // a stepped wave
  dcblock: (ctx, cx, cy, w, h) => {   // a wave riding above the centre line, then settling onto it
    ctx.save();
    ctx.setLineDash([2, 3]);
    line(ctx, [[cx - w / 2, cy], [cx + w / 2, cy]]);
    ctx.restore();
    curve(ctx, cx, cy, w, h, t => 0.2 * Math.sin(t * Math.PI * 5) + (t < 0.35 ? 0.28 : t < 0.65 ? 0.28 * (0.65 - t) / 0.3 : 0) - 0.04, 40);
  },
  declick: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => { const u = Math.min(1, t / 0.4); return 0.4 * u * u * (3 - 2 * u) * Math.sin(t * Math.PI * 7); }, 48),   // a wave that grows in smoothly instead of starting hard
  ctrl: (ctx, cx, cy, w, h) => line(ctx, [[cx - w / 2, cy + h * 0.3], [cx - w * 0.1, cy + h * 0.3], [cx + w * 0.1, cy - h * 0.3], [cx + w / 2, cy - h * 0.3]]),   // a glide from one level to another
  range: (ctx, cx, cy, w, h) => {   // a short span mapped onto a taller one
    line(ctx, [[cx - w / 2, cy + h * 0.1], [cx - w / 2, cy - h * 0.1]]);
    line(ctx, [[cx - w / 2, cy], [cx - w * 0.1, cy]]);
    line(ctx, [[cx - w * 0.1, cy], [cx + w * 0.15, cy - h * 0.4]]);
    line(ctx, [[cx - w * 0.1, cy], [cx + w * 0.15, cy + h * 0.4]]);
    line(ctx, [[cx + w / 2, cy - h * 0.4], [cx + w / 2, cy + h * 0.4]]);
  },
  add: (ctx, cx, cy, w, h) => { line(ctx, [[cx - w * 0.3, cy], [cx + w * 0.3, cy]]); line(ctx, [[cx, cy - h * 0.3], [cx, cy + h * 0.3]]); },
  times: (ctx, cx, cy, w, h) => { line(ctx, [[cx - w * 0.25, cy - h * 0.25], [cx + w * 0.25, cy + h * 0.25]]); line(ctx, [[cx - w * 0.25, cy + h * 0.25], [cx + w * 0.25, cy - h * 0.25]]); },
  int: (ctx, cx, cy, w, h) => line(ctx, [[cx - w / 2, cy + h * 0.3], [cx - w * 0.2, cy + h * 0.3], [cx - w * 0.2, cy], [cx + w * 0.1, cy], [cx + w * 0.1, cy - h * 0.3], [cx + w / 2, cy - h * 0.3]]),   // a staircase
  float: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => 0.3 - 0.6 * t, 20),   // a smooth ramp
  gate: (ctx, cx, cy, w, h) => {   // a signal chopped into blocks
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.5)], [x(0.05), y(0.95)], [x(0.15), y(0.05)], [x(0.25), y(0.9)], [x(0.3), y(0.5)], [x(0.45), y(0.5)], [x(0.5), y(0.95)], [x(0.6), y(0.05)], [x(0.7), y(0.9)], [x(0.75), y(0.5)], [x(1), y(0.5)]]);
  },
  hall: (ctx, cx, cy, w, h) => {   // reflections thinning out under a decaying envelope
    ctx.beginPath();
    [1, 0.55, 0.7, 0.35, 0.45, 0.2, 0.28, 0.1, 0.14, 0.05].forEach((a, i) => {
      const x = cx - w / 2 + (i / 9) * w;
      ctx.moveTo(x, cy + h / 2);
      ctx.lineTo(x, cy + h / 2 - a * h);
    });
    ctx.stroke();
  },
  plate: (ctx, cx, cy, w, h) => {   // a thin sheet, shaking
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0.1), y(0.15)], [x(0.9), y(0.15)], [x(0.9), y(0.85)], [x(0.1), y(0.85)], [x(0.1), y(0.15)]]);
    curve(ctx, cx, cy, w * 0.7, h * 0.5, t => Math.sin(t * Math.PI * 5) * Math.exp(-t * 1.2) * 0.9, 40);
  },
  shimmer: (ctx, cx, cy, w, h) => {   // sparkles rising
    const star = (sx, sy, r) => { line(ctx, [[sx - r, sy], [sx + r, sy]]); line(ctx, [[sx, sy - r], [sx, sy + r]]); };
    star(cx - w * 0.15, cy + h * 0.1, h * 0.36); star(cx + w * 0.28, cy - h * 0.22, h * 0.2); star(cx + w * 0.1, cy + h * 0.3, h * 0.12);
  },
  braces: (ctx, cx, cy, w, h) => {   // { }: code
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0.38), y(0.9)], [x(0.28), y(0.86)], [x(0.28), y(0.58)], [x(0.14), y(0.5)], [x(0.28), y(0.42)], [x(0.28), y(0.14)], [x(0.38), y(0.1)]]);
    line(ctx, [[x(0.62), y(0.9)], [x(0.72), y(0.86)], [x(0.72), y(0.58)], [x(0.86), y(0.5)], [x(0.72), y(0.42)], [x(0.72), y(0.14)], [x(0.62), y(0.1)]]);
  },
  oberheim: (ctx, cx, cy, w, h) => {   // a notch swept across a pulse: the filter's lowpass, notch and highpass in one curve
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.35)], [x(0.12), y(0.35)], [x(0.12), y(0.8)], [x(0.3), y(0.8)], [x(0.3), y(0.35)], [x(0.42), y(0.35)], [x(0.42), y(0.8)], [x(0.6), y(0.8)], [x(0.6), y(0.35)], [x(1), y(0.35)]]);
    curve(ctx, cx, cy + h * 0.3, w, h * 0.3, t => 0.8 - 1.6 * Math.exp(-Math.pow((t - 0.5) / 0.14, 2)) , 40);
  },
  arp: (ctx, cx, cy, w, h) => {   // a rising staircase of notes: the arp climbing a chord
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    [[0, 0.1], [0.25, 0.35], [0.5, 0.6], [0.75, 0.85]].forEach(([f, v]) => line(ctx, [[x(f), y(v)], [x(f + 0.18), y(v)]]));
    line(ctx, [[x(0.18), y(0.1)], [x(0.25), y(0.35)]]); line(ctx, [[x(0.43), y(0.35)], [x(0.5), y(0.6)]]); line(ctx, [[x(0.68), y(0.6)], [x(0.75), y(0.85)]]);
  },
  chord: (ctx, cx, cy, w, h) => {   // three notes stacked on one stem: a chord
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    for (const v of [0.2, 0.5, 0.8]) { ctx.beginPath(); ctx.ellipse(x(0.4), y(v), w * 0.14, h * 0.09, -0.3, 0, 7); ctx.fill(); }
    line(ctx, [[x(0.54), y(0.2)], [x(0.54), y(1)]]);
  },
  oscout: (ctx, cx, cy, w, h) => {   // a dot sending rings outwards: a signal leaving the program
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath(); ctx.arc(x(0.2), y(0.5), h * 0.07, 0, 7); ctx.fill();
    for (const r of [0.2, 0.4, 0.6]) { ctx.beginPath(); ctx.arc(x(0.2), y(0.5), h * r, -0.8, 0.8); ctx.stroke(); }
  },
  notetrig: (ctx, cx, cy, w, h) => {   // a note's block, and the spike it fires
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.08)], [x(0.15), y(0.08)], [x(0.15), y(0.45)], [x(0.7), y(0.45)], [x(0.7), y(0.08)], [x(1), y(0.08)]]);
    line(ctx, [[x(0.15), y(0.55)], [x(0.15), y(0.95)]]); line(ctx, [[x(0.1), y(0.85)], [x(0.15), y(0.95)], [x(0.2), y(0.85)]]);
  },
  compass: (ctx, cx, cy, w, h) => {   // the diamond, with a path across it
    const r = Math.min(w, h) / 2;
    line(ctx, [[cx - r, cy], [cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]]);
    line(ctx, [[cx - r * 0.55, cy + r * 0.1], [cx - r * 0.1, cy - r * 0.45], [cx + r * 0.35, cy + r * 0.2], [cx + r * 0.05, cy + r * 0.5]]);
  },
  vecmix: (ctx, cx, cy, w, h) => {   // the diamond, with the + that sets the mix
    const r = Math.min(w, h) / 2, px = cx + r * 0.2, py = cy - r * 0.15, arm = r * 0.22;
    line(ctx, [[cx - r, cy], [cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]]);
    line(ctx, [[px - arm, py], [px + arm, py]]); line(ctx, [[px, py - arm], [px, py + arm]]);
  },
  vecpath: (ctx, cx, cy, w, h) => {   // a path through a few points
    const r = Math.min(w, h) / 2, pts = [[cx - r * 0.9, cy + r * 0.3], [cx - r * 0.3, cy - r * 0.6], [cx + r * 0.3, cy + r * 0.4], [cx + r * 0.9, cy - r * 0.3]];
    line(ctx, pts);
    for (const [x, y] of pts) { ctx.beginPath(); ctx.arc(x, y, Math.max(1, r * 0.1), 0, 7); ctx.stroke(); }
  },
  waveseq: (ctx, cx, cy, w, h) => {   // three different waves in a row: a sine, a saw, a square
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    curve(ctx, x(0.15), cy, w * 0.3, h * 0.8, t => Math.sin(t * Math.PI * 2), 14);
    line(ctx, [[x(0.36), y(0.1)], [x(0.64), y(0.9)], [x(0.64), y(0.1)]]);
    line(ctx, [[x(0.7), y(0.1)], [x(0.7), y(0.9)], [x(0.85), y(0.9)], [x(0.85), y(0.1)], [x(1), y(0.1)]]);
  },
  pulsar: (ctx, cx, cy, w, h) => {   // short bursts, each under its own hump, with silence between
    for (let b = 0; b < 3; b++) {
      const x0 = cx - w / 2 + (b + 0.1) * w / 3, bw = w / 3 * 0.55;
      curve(ctx, x0 + bw / 2, cy, bw, h * 0.8, t => Math.sin(t * Math.PI * 4) * Math.sin(t * Math.PI), 20);
    }
  },
  subsynth: (ctx, cx, cy, w, h) => {   // a saw, the raw material the filter carves
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.1)], [x(0.3), y(0.95)], [x(0.3), y(0.1)], [x(0.6), y(0.95)], [x(0.6), y(0.1)], [x(1), y(0.95)]]);
  },
  fourpole: (ctx, cx, cy, w, h) => {   // two waves, a saw over a square, summed
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.55)], [x(0.3), y(0.95)], [x(0.3), y(0.55)], [x(0.6), y(0.95)], [x(0.6), y(0.55)], [x(1), y(0.95)]]);
    line(ctx, [[x(0), y(0.1)], [x(0), y(0.4)], [x(0.25), y(0.4)], [x(0.25), y(0.1)], [x(0.5), y(0.1)], [x(0.5), y(0.4)], [x(0.75), y(0.4)], [x(0.75), y(0.1)], [x(1), y(0.1)]]);
  },
  wavetable: (ctx, cx, cy, w, h) => { for (let r = 0; r < 4; r++) { const oy = cy + (r - 1.5) * h * 0.2; ctx.beginPath(); for (let i = 0; i <= 24; i++) { const t = i / 24, x = cx - w / 2 + t * w, y = oy - Math.sin(t * Math.PI * 2 * (1 + r * 0.5)) * h * 0.1; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); } },   // a stack of waves
  granular: (ctx, cx, cy, w, h) => { for (let i = 0; i < 7; i++) { const x = cx + (i - 3) * w * 0.13, a = h * (0.16 + 0.1 * ((i * 5) % 4)); ctx.beginPath(); ctx.ellipse(x, cy + ((i * 3) % 3 - 1) * h * 0.12, w * 0.05, a, 0, 0, Math.PI * 2); ctx.stroke(); } },
  follower: (ctx, cx, cy, w, h) => { const env = t => (t < 0.3 ? t / 0.3 : Math.exp(-(t - 0.3) * 3)); for (let i = 0; i < 12; i++) { const t = i / 11, x = cx - w / 2 + t * w, a = env(t) * h * 0.45 * (i % 2 ? 0.55 : 1); line(ctx, [[x, cy - a], [x, cy + a]]); } curve(ctx, cx, cy - h * 0.45, w, h * 0.9, env, 40); },   // a burst under its outline
  tap: (ctx, cx, cy, w, h) => { line(ctx, [[cx - w / 2, cy - h * 0.15], [cx + w / 2, cy - h * 0.15]]); line(ctx, [[cx, cy - h * 0.15], [cx, cy + h * 0.35]]); ctx.beginPath(); ctx.arc(cx, cy + h * 0.38, h * 0.12, 0, 7); ctx.stroke(); },   // a line with a branch dropping off it to a dot
  bands: (ctx, cx, cy, w, h) => { for (let i = 0; i < 8; i++) { const x = cx - w / 2 + (i + 0.5) / 8 * w, a = h * (0.2 + 0.7 * Math.abs(Math.sin(i * 1.3 + 0.4))); line(ctx, [[x, cy + h / 2], [x, cy + h / 2 - a]]); } },   // a row of level bars: a vocoder's bands
  specsynth: (ctx, cx, cy, w, h) => { for (let i = 0; i < 9; i++) { const x = cx - w / 2 + (i + 0.5) / 9 * w, a = h * (0.12 + 0.75 * Math.abs(Math.sin(i * 1.7 + 0.6)) * Math.exp(-i * 0.18)); line(ctx, [[x, cy + h / 2], [x, cy + h / 2 - a]]); } },   // bars of a spectrum
  listen: (ctx, cx, cy, w, h) => {   // a note arriving from outside: a stem and head, with an arrow going in
    line(ctx, [[cx - w / 2, cy - h * 0.25], [cx - w * 0.1, cy - h * 0.25]]);
    line(ctx, [[cx - w * 0.2, cy - h * 0.38], [cx - w * 0.1, cy - h * 0.25], [cx - w * 0.2, cy - h * 0.12]]);
    line(ctx, [[cx + w * 0.3, cy + h * 0.4], [cx + w * 0.3, cy - h * 0.2]]);
    ctx.beginPath(); ctx.ellipse(cx + w * 0.2, cy + h * 0.4, w * 0.1, h * 0.08, -0.3, 0, Math.PI * 2); ctx.stroke();
  },
  'bus-in': (ctx, cx, cy, w, h) => { for (const k of [-0.3, 0, 0.3]) line(ctx, [[cx - w / 2, cy + h * k], [cx + w * 0.05, cy + h * 0.0]]); line(ctx, [[cx + w * 0.05, cy], [cx + w / 2, cy]]); },
  sidechain: (ctx, cx, cy, w, h) => { line(ctx, [[cx - w / 2, cy - h * 0.25], [cx + w * 0.1, cy - h * 0.25], [cx + w * 0.1, cy + h * 0.25], [cx + w / 2, cy + h * 0.25]]); line(ctx, [[cx + w * 0.3, cy + h * 0.12], [cx + w / 2, cy + h * 0.25], [cx + w * 0.3, cy + h * 0.38]]); },   // a signal from outside, coming in
  piano: (ctx, cx, cy, w, h) => {   // a few white keys with the black ones between them
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0)], [x(0), y(1)]]); line(ctx, [[x(1), y(0)], [x(1), y(1)]]);
    for (let i = 1; i < 5; i++) line(ctx, [[x(i / 5), y(0)], [x(i / 5), y(1)]]);
    const lw = ctx.lineWidth; ctx.lineWidth = 3.5;
    for (const i of [1, 2, 4]) line(ctx, [[x(i / 5), y(1)], [x(i / 5), y(0.45)]]);   // the black keys
    ctx.lineWidth = lw;
  },
  piano2: (ctx, cx, cy, w, h) => {   // the keys, with a string swinging over them
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0)], [x(0), y(0.55)]]); line(ctx, [[x(1), y(0)], [x(1), y(0.55)]]); line(ctx, [[x(0), y(0)], [x(1), y(0)]]);
    for (let i = 1; i < 5; i++) line(ctx, [[x(i / 5), y(0)], [x(i / 5), y(0.55)]]);
    curve(ctx, cx, cy - h * 0.3, w, h * 0.4, t => Math.sin(t * Math.PI * 5) * Math.pow(1 - t, 0.8) * 0.9, 48);
  },
  modchan: (ctx, cx, cy, w, h) => {   // an 8-bit sample: a stepped wave
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const y = Math.round(Math.sin(i / 9 * Math.PI * 2) * 3) / 3 * 0.42;
      const x0 = cx - w / 2 + i / 10 * w, x1 = cx - w / 2 + (i + 1) / 10 * w;
      pts.push([x0, cy - y * h], [x1, cy - y * h]);
    }
    line(ctx, pts);
  },
  xmchan: (ctx, cx, cy, w, h) => {   // a sample under its volume envelope: attack, sustain, release
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.1)], [x(0.15), y(0.9)], [x(0.35), y(0.6)], [x(0.7), y(0.6)], [x(1), y(0.1)]]);
    const pts = [];
    for (let i = 0; i < 8; i++) pts.push([x(0.15 + i * 0.07), y(0.25 + (i % 2) * 0.15)]);
    line(ctx, pts);
  },
  itchan: (ctx, cx, cy, w, h) => {   // a sample envelope over a filter slope
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    line(ctx, [[x(0), y(0.55)], [x(0.15), y(0.95)], [x(0.4), y(0.75)], [x(0.7), y(0.75)], [x(1), y(0.4)]]);
    line(ctx, [[x(0.05), y(0.2)], [x(0.55), y(0.2)], [x(0.7), y(0.35)], [x(0.95), y(0.05)]]);
  },
  cardinal: (ctx, cx, cy, w, h) => {   // a saw wave over a filter slope
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(x(0.08 + i * 0.28), y(0.15)); ctx.lineTo(x(0.08 + i * 0.28), y(0.85)); ctx.lineTo(x(0.36 + i * 0.28), y(0.15)); } ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x(0.05), y(0.95)); ctx.lineTo(x(0.6), y(0.95)); ctx.quadraticCurveTo(x(0.75), y(0.95), x(0.95), y(0.45)); ctx.stroke();
  },
  env2: (ctx, cx, cy, w, h) => {   // a drawn curve with the handle on its first anchor
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath(); ctx.moveTo(x(0.1), y(0.85)); ctx.bezierCurveTo(x(0.45), y(0.85), x(0.5), y(0.15), x(0.9), y(0.15)); ctx.stroke();
    ctx.beginPath(); ctx.arc(x(0.1), y(0.85), 1.6, 0, 6.3); ctx.moveTo(x(0.1), y(0.85)); ctx.lineTo(x(0.45), y(0.85)); ctx.stroke();
  },
  drumsynth2: (ctx, cx, cy, w, h) => {   // a drawn curve with its handle, falling, and the spike of the click
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath(); ctx.moveTo(x(0.12), y(0.9)); ctx.bezierCurveTo(x(0.3), y(0.15), x(0.55), y(0.2), x(0.92), y(0.2)); ctx.stroke();
    ctx.beginPath(); ctx.arc(x(0.12), y(0.9), 1.6, 0, 6.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x(0.12), y(0.9)); ctx.lineTo(x(0.3), y(0.15)); ctx.stroke();
  },
  drumsynth: (ctx, cx, cy, w, h) => {   // a falling pitch sweep, with a spike at the start
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath(); for (let i = 0; i <= 14; i++) { const t = i / 14; const Y = y(0.2 + 0.65 * Math.exp(-t * 4)); i ? ctx.lineTo(x(0.12 + t * 0.8), Y) : ctx.moveTo(x(0.12 + t * 0.8), Y); } ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x(0.12), y(0.1)); ctx.lineTo(x(0.12), y(0.95)); ctx.moveTo(x(0.04), y(0.5)); ctx.lineTo(x(0.2), y(0.5)); ctx.stroke();
  },
  woodblock: (ctx, cx, cy, w, h) => {   // a block with a ringing, falling trace over it
    ctx.strokeRect(cx - w * 0.4, cy + h * 0.05, w * 0.8, h * 0.32);
    ctx.beginPath(); for (let i = 0; i <= 16; i++) { const t = i / 16, X = cx - w * 0.4 + t * w * 0.8, Y = cy - h * 0.2 + Math.sin(t * 38) * Math.exp(-t * 4) * h * 0.28; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); } ctx.stroke();
  },
  hat808: (ctx, cx, cy, w, h) => {   // two bursts of noise: a short one and a longer, ringing one
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    const burst = (from, len, amp) => { const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([x(from + t * len), y(0.5 + (i % 2 ? 1 : -1) * amp * Math.exp(-t * (len > 0.3 ? 3 : 6)) * 0.5)]); } return pts; };
    line(ctx, burst(0.02, 0.2, 0.7));
    line(ctx, burst(0.32, 0.64, 0.9));
  },
  djembe: (ctx, cx, cy, w, h) => {   // a goblet drum: the head on top, the bowl narrowing to the waist and the foot flaring out
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    const head = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; head.push([x(0.5 + Math.cos(a) * 0.3), y(0.9 + Math.sin(a) * 0.08)]); }
    line(ctx, head);
    line(ctx, [[x(0.2), y(0.9)], [x(0.28), y(0.62)], [x(0.42), y(0.45)], [x(0.4), y(0.25)], [x(0.3), y(0.06)]]);
    line(ctx, [[x(0.8), y(0.9)], [x(0.72), y(0.62)], [x(0.58), y(0.45)], [x(0.6), y(0.25)], [x(0.7), y(0.06)]]);
  },
  bongo: (ctx, cx, cy, w, h) => {   // two small drum heads side by side, seen from the front
    const ell = (x0, y0, rx, ry) => { const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; pts.push([x0 + Math.cos(a) * rx, y0 + Math.sin(a) * ry]); } return pts; };
    line(ctx, ell(cx - w * 0.24, cy - h * 0.1, w * 0.2, h * 0.14));
    line(ctx, ell(cx + w * 0.24, cy - h * 0.1, w * 0.26, h * 0.17));
    line(ctx, [[cx - w * 0.44, cy - h * 0.1], [cx - w * 0.38, cy + h * 0.4]]);
    line(ctx, [[cx - w * 0.04, cy - h * 0.1], [cx + w * 0.02, cy + h * 0.4]]);
    line(ctx, [[cx + w * 0.5, cy - h * 0.1], [cx + w * 0.42, cy + h * 0.4]]);
  },
  hat2: (ctx, cx, cy, w, h) => {   // a burst of noise falling under a drawn curve
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([x(0.04 + t * 0.92), y(0.5 + (i % 2 ? 1 : -1) * 0.8 * Math.exp(-t * 4) * 0.5)]); }
    line(ctx, pts);
    line(ctx, [[x(0.04), y(0.95)], [x(0.3), y(0.5)], [x(0.96), y(0.08)]]);
  },
  mbcomp: (ctx, cx, cy, w, h) => {   // four bars, each squashed to a different height
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    [0.8, 0.55, 0.7, 0.4].forEach((top, k) => {
      const x0 = 0.08 + k * 0.23, x1 = x0 + 0.17;
      line(ctx, [[x(x0), y(0.1)], [x(x0), y(top)], [x(x1), y(top)], [x(x1), y(0.1)]]);
      line(ctx, [[x(x0), y(top - 0.18)], [x(x1), y(top - 0.18)]]);
    });
  },
  tape: (ctx, cx, cy, w, h) => {   // two reels joined by a tape path
    const r = Math.min(w, h) * 0.2, lx = cx - w * 0.24, rx = cx + w * 0.24, y = cy - h * 0.05;
    for (const x of [lx, rx]) { const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } line(ctx, pts); }
    line(ctx, [[lx - r, y + 0.2 * h], [lx, y + r], [rx, y + r], [rx + r, y + 0.2 * h]]);
  },
  circuit: (ctx, cx, cy, w, h) => {   // a sine, then the same wave with its peaks rounded and its edges slewed
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    const sine = []; for (let i = 0; i <= 16; i++) { const t = i / 16; sine.push([x(0.04 + t * 0.4), y(0.5 + 0.38 * Math.sin(t * Math.PI * 2))]); }
    line(ctx, sine);
    line(ctx, [[x(0.56), y(0.5)], [x(0.64), y(0.84)], [x(0.72), y(0.84)], [x(0.8), y(0.16)], [x(0.88), y(0.16)], [x(0.96), y(0.5)]]);
  },
  groove: (ctx, cx, cy, w, h) => {   // a record: the rim, two grooves, the label and the spindle hole
    const r = Math.min(w, h) * 0.42, ring = rr => { const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); } line(ctx, pts); };
    ring(r); ring(r * 0.78); ring(r * 0.58); ring(r * 0.24);
    line(ctx, [[cx + r * 0.9, cy - r * 0.9], [cx + r * 0.3, cy - r * 0.2]]);   // the arm
  },
  squelch: (ctx, cx, cy, w, h) => {   // a saw tooth rising through a resonant filter peak
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    const saw = []; for (let i = 0; i <= 3; i++) { saw.push([x(0.05 + i * 0.12), y(0.15)], [x(0.05 + i * 0.12 + 0.11), y(0.55)]); }
    line(ctx, saw);
    const curve = []; for (let i = 0; i <= 24; i++) { const t = i / 24; curve.push([x(0.5 + t * 0.45), y(0.78 - 0.45 * t * t + 0.28 * Math.exp(-Math.pow((t - 0.55) / 0.08, 2)))]); }
    line(ctx, curve);
  },
  duette: (ctx, cx, cy, w, h) => {   // two saw teeth, one a little higher, over a filter slope
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    const saw = (x0, n, d, lo, hi) => { const a = []; for (let i = 0; i < n; i++) a.push([x(x0 + i * d), y(lo)], [x(x0 + i * d + d * 0.92), y(hi)]); return a; };
    line(ctx, saw(0.05, 3, 0.15, 0.5, 0.9));
    line(ctx, saw(0.05, 4, 0.11, 0.1, 0.4));
    const curve = []; for (let i = 0; i <= 12; i++) { const t = i / 12; curve.push([x(0.62 + t * 0.33), y(0.9 - 0.7 * t * t)]); }
    line(ctx, curve);
  },
  noise: (ctx, cx, cy, w, h) => {   // a jagged random line
    const pts = []; let s = 7;
    for (let i = 0; i <= 28; i++) { s = (s * 9301 + 49297) % 233280; pts.push([cx - w / 2 + (i / 28) * w, cy + (s / 233280 - 0.5) * h * 0.85]); }
    line(ctx, pts);
  },
  membrane: (ctx, cx, cy, w, h) => {   // a drum head seen from the side, bowed, over a falling ring
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    const head = []; for (let i = 0; i <= 24; i++) { const t = i / 24; head.push([x(0.04 + t * 0.92), y(0.72 - 0.16 * Math.sin(t * Math.PI))]); }
    line(ctx, head);
    const ring = []; for (let i = 0; i <= 30; i++) { const t = i / 30; ring.push([x(0.04 + t * 0.92), y(0.32 + Math.sin(t * 22) * 0.2 * Math.pow(1 - t, 1.6))]); }
    line(ctx, ring);
  },
  combperc: (ctx, cx, cy, w, h) => {   // a comb of teeth over a falling ring
    const x = f => cx - w / 2 + f * w, y = f => cy + h / 2 - f * h;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { ctx.moveTo(x(0.1 + i * 0.2), y(0.5)); ctx.lineTo(x(0.1 + i * 0.2), y(0.95 - i * 0.08)); }
    ctx.moveTo(x(0.02), y(0.5)); ctx.lineTo(x(0.98), y(0.5));
    ctx.stroke();
    const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30; pts.push([x(0.02 + t * 0.96), y(0.22 + Math.sin(t * 30) * 0.2 * Math.pow(1 - t, 1.4))]); }
    line(ctx, pts);
  },
  string: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => Math.sin(t * Math.PI * 7) * Math.pow(1 - t, 1.3) * 0.9, 56),   // a ringing, fading string
  snarl: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => (t < 0.5 ? -0.3 + 0.9 * Math.pow(t * 2, 3) : 0.6 - 0.9 * Math.pow((t - 0.5) * 2, 0.8)) * (0.55 + 0.45 * Math.exp(-Math.pow((t - 0.5) / 0.07, 2))) - 0.1, 64),   // a high-pass rise meeting a low-pass fall, with a peak where they cross
  clang: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => (Math.sin(t * Math.PI * 17) * 0.6 + Math.sin(t * Math.PI * 29.3) * 0.4) * Math.exp(-t * 4.5) * 1.1, 80),   // a hit: inharmonic ringing falling away
  jawharp: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => Math.pow(Math.max(0, Math.sin(t * Math.PI * 12)), 5) * Math.sin(t * Math.PI) * 0.9 - 0.25, 72),   // narrow puffs of air swelling and fading as the mouth opens and closes
  dvii: (ctx, cx, cy, w, h) => {   // a stack of six small boxes joined by lines: operators in an algorithm
    const bw = w * 0.22, bh = h * 0.2, xs = [-0.3, 0.3];
    ctx.beginPath();
    for (const dx of xs) for (let r = 0; r < 3; r++) ctx.rect(cx + dx * w - bw / 2, cy - h * 0.45 + r * h * 0.32, bw, bh);
    for (const dx of xs) for (let r = 0; r < 2; r++) { ctx.moveTo(cx + dx * w, cy - h * 0.45 + r * h * 0.32 + bh); ctx.lineTo(cx + dx * w, cy - h * 0.45 + (r + 1) * h * 0.32); }
    ctx.stroke();
  },
  fmsynth: (ctx, cx, cy, w, h) => curve(ctx, cx, cy, w, h, t => Math.sin(t * Math.PI * 4 + 2.2 * Math.sin(t * Math.PI * 10)) * 0.85, 48),   // a sine bent by another
  padsynth: (ctx, cx, cy, w, h) => {   // harmonics smeared into soft humps
    ctx.beginPath();
    [1, 0.55, 0.35, 0.25].forEach((a, i) => {
      const x = cx - w / 2 + ((i + 0.5) / 4) * w, half = (w / 4) * 0.45;
      for (let t = -1; t <= 1.001; t += 0.25) {
        const px = x + t * half, py = cy + h / 2 - a * h * Math.exp(-t * t * 2.2);
        if (t === -1) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    });
    ctx.stroke();
  },
  addsynth: (ctx, cx, cy, w, h) => {   // a row of harmonics falling away
    ctx.beginPath();
    [1, 0.5, 0.33, 0.25, 0.2, 0.16, 0.14].forEach((a, i) => {
      const x = cx - w / 2 + (i / 6) * w;
      ctx.moveTo(x, cy + h / 2);
      ctx.lineTo(x, cy + h / 2 - a * h);
    });
    ctx.stroke();
  },
  voices: (ctx, cx, cy, w, h) => {   // several lines fanning in to one
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(cx - w / 2, cy - h / 2 + (i / 2) * h);
      ctx.lineTo(cx, cy);
    }
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + w / 2, cy);
    ctx.stroke();
  },
  speaker: (ctx, cx, cy, w, h) => {
    const s = Math.min(w, h) * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx - s, cy - s * 0.4);
    ctx.lineTo(cx - s * 0.4, cy - s * 0.4);
    ctx.lineTo(cx + s * 0.3, cy - s);
    ctx.lineTo(cx + s * 0.3, cy + s);
    ctx.lineTo(cx - s * 0.4, cy + s * 0.4);
    ctx.lineTo(cx - s, cy + s * 0.4);
    ctx.closePath();
    ctx.stroke();
  },
};

// A node's face: its state drawn on the node, so it can be read without selecting it. The arp shows its 16-step mask (the bars
// beyond `steps` dimmed) over a line of its settings.
const FACES = {
  arp: (ctx, x, y, w, h, { node, live, ink }) => {
    const mask = Array.isArray(node.data?.gate) && node.data.gate.length === 16 ? node.data.gate : Array(16).fill(1);
    const steps = Math.round(live('steps')), pad = 10, top = y + 8, barH = h - 38, bw = (w - 2 * pad) / 16;
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const bx = x + pad + i * bw, on = i < steps;
      ctx.globalAlpha = 0.18; ctx.fillStyle = ink; ctx.fillRect(bx + 1, top, bw - 2, barH);
      ctx.globalAlpha = on ? 1 : 0.3; ctx.fillStyle = i % 4 === 0 ? 'hsl(35 85% 52%)' : 'hsl(35 70% 62%)';
      const v = Math.max(0, Math.min(1, mask[i] ?? 0)) * barH;
      ctx.fillRect(bx + 1, top + barH - v, bw - 2, v);
    }
    ctx.globalAlpha = 0.85; ctx.fillStyle = ink;
    ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const mode = ARP_MODES[Math.round(live('mode'))] ?? '?', rate = ARP_RATES[Math.round(live('rate'))] ?? '?', oct = Math.round(live('octaves'));
    const bits = [mode, rate, ...(oct > 1 ? [`${oct} oct`] : []), ...(live('hold') >= 0.5 ? ['hold'] : []), ...(Math.round(live('transpose')) ? [`${Math.round(live('transpose')) > 0 ? '+' : ''}${Math.round(live('transpose'))} st`] : [])];
    ctx.fillText(bits.join(' \u00b7 '), x + w / 2, y + h - 8, w - 12);
    ctx.restore();
  },
};
export const drawFace = (ctx, name, x, y, w, h, state) => FACES[name]?.(ctx, x, y, w, h, state);
