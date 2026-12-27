// The tutorial's examples as something to draw: code compiled as a clip of a song with the machines of the demo song codelane1, in bars of
// four beats of eight ticks. Used by the web's tutorial window and, through native.js, the native one.
import { compileClip } from './compile.js';
import { timeline } from './timeline.js';

export const BAR_TICKS = 32, BEAT_TICKS = 8;
const MACHINES = new Set(['kick', 'hat', 'clap', 'bass', 'pad', 'arp']);
const slots = new Map();   // (any parameter a name is given for; each name its own slot)
const resolve = (machine, name) => {
  const key = `${machine}.${name}`;
  if (!slots.has(key)) slots.set(key, slots.size + 1);
  return { slot: slots.get(key), min: 0, max: 20000 };
};

export const compileExample = (code, bars) => compileClip(code, { ticks: bars * BAR_TICKS, barTicks: BAR_TICKS, machines: MACHINES, resolve });

// The rows of its picture (timeline.js), from what compileExample made. In a line's example the one track's name says nothing, so its
// machines' names are enough.
export function exampleRows(made) {
  const { rows } = timeline(made);
  for (const row of rows) row.label = row.label.replace(/^part ?/, '') || 'notes';
  return rows;
}

// An expression as a line that plays: { code, before } (`before`: what stands in front of it). A note or chord with no machine gets one.
export function wholeLine(expression) {
  const sound = /^s\(|\.sound\(/.test(expression) ? '' : expression.startsWith('chord') ? `.sound("${expression.includes('.arp(') ? 'arp' : 'pad'}")` : '.sound("bass")';
  const before = 'const part = ';
  return { code: `${before}${expression}${sound};`, before };
}

// A "::show BARS | CODE | WORDS::" line of the tutorial: { bars, code (as shown), whole (as a line that plays, to copy), words }.
export function readShow(args) {
  const [bars, code, words = ''] = args.split(' | ').map(part => part.trim());
  return { bars: Number(bars), code, whole: wholeLine(code).code, words };
}
