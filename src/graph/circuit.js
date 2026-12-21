// The circuit look of the bild popup: each building block drawn as a circuit-diagram symbol rather than a tile (an AC source for an
// oscillator, an amplifier triangle for a gain stage, a summing junction for a mix, a potentiometer for a control...). The wires are
// the graph's usual curves. A node is drawn this way when it carries `look: 'circuit'` (a property the popup sets on its nodes and
// that is never saved).
//
// CIRCUIT[type](ctx, x, y, w, h) strokes the symbol in the current stroke style inside the node's box; the box is circuitBox().

export const CIRCUIT_W = 56;
const ROW = 16;

// The node's box in the circuit look: a square-ish cell, tall enough for its ports.
export function circuitBox(rows) {
  return { w: CIRCUIT_W, h: Math.max(rows * ROW + 8, 40) };
}

const path = (ctx, pts, close = false) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
  ctx.stroke();
};
const wave = (ctx, cx, cy, w, h, fn, steps = 28) => path(ctx, Array.from({ length: steps + 1 }, (_, i) => { const t = i / steps; return [cx - w / 2 + t * w, cy - fn(t) * h / 2]; }));
const ring = (ctx, cx, cy, r) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.stroke(); };
const leads = (ctx, x, y, w, h, l, r) => {   // the short wires from the box's edges to the symbol
  const cy = y + h / 2;
  if (l !== null) path(ctx, [[x, cy], [l, cy]]);
  if (r !== null) path(ctx, [[r, cy], [x + w, cy]]);
};
const box = (ctx, x, y, w, h, inset = 8) => { ctx.beginPath(); ctx.rect(x + inset, y + 4, w - 2 * inset, h - 8); ctx.stroke(); };

// a source: a circle with what it makes inside, a lead out to the right
const source = fn => (ctx, x, y, w, h) => {
  const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2 - 4;
  ring(ctx, cx, cy, r);
  leads(ctx, x, y, w, h, null, cx + r);
  fn(ctx, cx, cy, r);
};
// an operator: a small circle with a sign (a summing junction, a multiplier)
const junction = sign => (ctx, x, y, w, h) => {
  const cx = x + w / 2, cy = y + h / 2, r = Math.min(13, h / 2 - 3);
  ring(ctx, cx, cy, r);
  leads(ctx, x, y, w, h, cx - r, cx + r);
  const s = r * 0.55;
  if (sign === '+') { path(ctx, [[cx - s, cy], [cx + s, cy]]); path(ctx, [[cx, cy - s], [cx, cy + s]]); }
  else if (sign === 'x') { path(ctx, [[cx - s * 0.75, cy - s * 0.75], [cx + s * 0.75, cy + s * 0.75]]); path(ctx, [[cx - s * 0.75, cy + s * 0.75], [cx + s * 0.75, cy - s * 0.75]]); }
  else if (sign === 'sigma') path(ctx, [[cx + s * 0.6, cy - s], [cx - s * 0.6, cy - s], [cx + s * 0.1, cy], [cx - s * 0.6, cy + s], [cx + s * 0.6, cy + s]]);
};
// a filter: the block with stacked tildes, the crossed ones being what it takes away
const filterSymbol = (crossed, rungs = 3) => (ctx, x, y, w, h) => {
  box(ctx, x, y, w, h);
  leads(ctx, x, y, w, h, x + 8, x + w - 8);
  const cx = x + w / 2, top = y + 4, inner = h - 8, tw = w - 28;
  for (let i = 0; i < rungs; i++) {
    const cy = top + inner * (i + 1) / (rungs + 1);
    wave(ctx, cx, cy, tw, 4, t => Math.sin(t * Math.PI * 2), 14);
    if (crossed.includes(i)) path(ctx, [[cx - 4, cy + 4], [cx + 4, cy - 4]]);
  }
};
// a shaper: the block with its transfer curve, drawn on a small cross of axes
const shaper = fn => (ctx, x, y, w, h) => {
  box(ctx, x, y, w, h);
  leads(ctx, x, y, w, h, x + 8, x + w - 8);
  const cx = x + w / 2, cy = y + h / 2, s = Math.min(w - 24, h - 14) / 2;
  ctx.save(); ctx.globalAlpha *= 0.4; path(ctx, [[cx - s, cy], [cx + s, cy]]); path(ctx, [[cx, cy - s], [cx, cy + s]]); ctx.restore();
  path(ctx, Array.from({ length: 25 }, (_, i) => { const u = i / 12 - 1; return [cx + u * s, cy - fn(u) * s]; }));
};
// a control: a potentiometer (a resistor with the wiper's arrow), its lead out to the right
const pot = arrow => (ctx, x, y, w, h) => {
  const cy = y + h / 2, l = x + 12, r = x + w - 10, zig = 6;
  const pts = [[x + 6, cy], [l, cy]];
  for (let i = 0; i < zig; i++) pts.push([l + (r - l) * (i + 0.5) / zig, cy + (i % 2 ? 5 : -5)]);
  pts.push([r, cy], [x + w, cy]);
  path(ctx, pts);
  if (arrow) { path(ctx, [[x + w / 2 - 9, cy + 11], [x + w / 2 + 9, cy - 11]]); path(ctx, [[x + w / 2 + 9, cy - 11], [x + w / 2 + 3, cy - 10]]); path(ctx, [[x + w / 2 + 9, cy - 11], [x + w / 2 + 8, cy - 5]]); }
};
// a modulator: the block (like a chip) with the shape it makes
const chip = fn => (ctx, x, y, w, h) => {
  box(ctx, x, y, w, h, 10);
  leads(ctx, x, y, w, h, null, x + w - 10);
  fn(ctx, x + w / 2, y + h / 2, w - 30, Math.min(h - 18, 16));
};

export const CIRCUIT = {
  osc: source((ctx, cx, cy, r) => wave(ctx, cx, cy, r * 1.3, r * 0.9, t => Math.sin(t * Math.PI * 2))),
  spreadosc: source((ctx, cx, cy, r) => { wave(ctx, cx, cy - 2, r * 1.3, r * 0.6, t => Math.sin(t * Math.PI * 2)); wave(ctx, cx, cy + 3, r * 1.3, r * 0.6, t => Math.sin(t * Math.PI * 2 + 1)); }),
  pulsetrain: source((ctx, cx, cy, r) => { const a = r * 0.6, b = r * 0.35; path(ctx, [[cx - a, cy + b], [cx - a * 0.4, cy + b], [cx - a * 0.4, cy - b], [cx + a * 0.2, cy - b], [cx + a * 0.2, cy + b], [cx + a, cy + b]]); }),
  noise: source((ctx, cx, cy, r) => { const k = [0.2, -0.7, 0.5, -0.3, 0.9, -0.5, 0.1, -0.9, 0.6, -0.2]; path(ctx, k.map((v, i) => [cx - r * 0.65 + i * r * 1.3 / (k.length - 1), cy - v * r * 0.45])); }),
  lfo: source((ctx, cx, cy, r) => wave(ctx, cx, cy, r * 1.3, r * 0.9, t => Math.sin(t * Math.PI))),
  random: source((ctx, cx, cy, r) => { const a = r * 0.65, s = [0.4, -0.5, 0.7, -0.1]; const pts = []; s.forEach((v, i) => { pts.push([cx - a + i * a / 2, cy - v * r * 0.5], [cx - a + (i + 1) * a / 2, cy - v * r * 0.5]); }); path(ctx, pts); }),
  env: chip((ctx, cx, cy, w, h) => path(ctx, [[cx - w / 2, cy + h / 2], [cx - w / 4, cy - h / 2], [cx, cy], [cx + w / 4, cy], [cx + w / 2, cy + h / 2]])),
  env2: chip((ctx, cx, cy, w, h) => path(ctx, [[cx - w / 2, cy + h / 2], [cx - w / 3, cy - h / 2], [cx - w / 8, cy - h / 6], [cx + w / 6, cy], [cx + w / 4, cy], [cx + w / 2, cy + h / 2]])),
  filter: filterSymbol([0]),        // lowpass: the top (high) tilde crossed
  ladder: filterSymbol([0, 1], 4),
  twin: filterSymbol([0, 2]),
  sweep: filterSymbol([1]),
  eq: filterSymbol([]),
  comb: (ctx, x, y, w, h) => {
    box(ctx, x, y, w, h);
    leads(ctx, x, y, w, h, x + 8, x + w - 8);
    const base = y + h / 2 + 7;
    for (let i = 0; i < 5; i++) { const tx = x + 16 + i * (w - 32) / 4; path(ctx, [[tx, base], [tx, base - 13]]); }
    path(ctx, [[x + 14, base], [x + w - 14, base]]);
  },
  dcblock: (ctx, x, y, w, h) => {   // a capacitor in series
    const cx = x + w / 2, cy = y + h / 2;
    leads(ctx, x, y, w, h, cx - 3, cx + 3);
    path(ctx, [[cx - 3, cy - 10], [cx - 3, cy + 10]]); path(ctx, [[cx + 3, cy - 10], [cx + 3, cy + 10]]);
  },
  gain: (ctx, x, y, w, h) => {   // an amplifier
    const cy = y + h / 2, l = x + 12, r = x + w - 10, s = Math.min(14, h / 2 - 3);
    leads(ctx, x, y, w, h, l, r);
    path(ctx, [[l, cy - s], [r, cy], [l, cy + s]], true);
  },
  pan: (ctx, x, y, w, h) => {   // an amplifier that forks
    const cy = y + h / 2, l = x + 10, r = x + w - 18, s = Math.min(12, h / 2 - 3);
    leads(ctx, x, y, w, h, l, null);
    path(ctx, [[l, cy - s], [r, cy], [l, cy + s]], true);
    path(ctx, [[r, cy], [x + w - 8, cy - 7], [x + w, cy - 7]]); path(ctx, [[r, cy], [x + w - 8, cy + 7], [x + w, cy + 7]]);
  },
  mix: junction('sigma'),
  vecmix: junction('sigma'),
  add: junction('+'),
  times: junction('x'),
  ringmod: junction('x'),
  distortion: (ctx, x, y, w, h) => {   // two diodes back to back, clipping to ground
    const cx = x + w / 2, cy = y + h / 2;
    leads(ctx, x, y, w, h, x + 8, x + w - 8);
    path(ctx, [[x + 8, cy], [x + w - 8, cy]]);
    path(ctx, [[cx, cy], [cx, cy + 4]]);
    path(ctx, [[cx - 5, cy + 4], [cx + 5, cy + 4], [cx, cy + 11]], true); path(ctx, [[cx - 5, cy + 11], [cx + 5, cy + 11]]);
    path(ctx, [[cx - 6, cy + 15], [cx + 6, cy + 15]]); path(ctx, [[cx - 3, cy + 18], [cx + 3, cy + 18]]);
  },
  saturator: shaper(u => Math.tanh(u * 2.2) / Math.tanh(2.2)),
  waveshaper: shaper(u => Math.sin(u * Math.PI / 2) ** 3 * 0.4 + u * 0.6),
  wavefolder: shaper(u => Math.sin(u * Math.PI * 1.5) * 0.9),
  crusher: shaper(u => Math.round(u * 3) / 3),
  range: shaper(u => 0.2 + u * 0.6),
  follower: (ctx, x, y, w, h) => {   // a diode into a capacitor: an envelope detector
    const cy = y + h / 2, cx = x + w / 2 - 4;
    leads(ctx, x, y, w, h, cx - 6, cx + 5);
    path(ctx, [[cx - 6, cy - 6], [cx + 4, cy], [cx - 6, cy + 6]], true); path(ctx, [[cx + 5, cy - 6], [cx + 5, cy + 6]]);
    path(ctx, [[cx + 14, cy], [cx + 14, cy + 6]]); path(ctx, [[cx + 9, cy + 6], [cx + 19, cy + 6]]); path(ctx, [[cx + 9, cy + 10], [cx + 19, cy + 10]]);
  },
  int: pot(false),
  float: pot(false),
  ctrl: pot(true),
  bildout: (ctx, x, y, w, h) => {   // the patch's out: a speaker
    const cy = y + h / 2, l = x + 14;
    leads(ctx, x, y, w, h, l, null);
    path(ctx, [[l, cy - 6], [l + 8, cy - 6], [l + 8, cy + 6], [l, cy + 6]], true);
    path(ctx, [[l + 8, cy - 6], [l + 20, cy - 14], [l + 20, cy + 14], [l + 8, cy + 6]]);
  },
};
