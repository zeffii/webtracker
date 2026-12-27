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

// The rows of its picture (timeline.js). In a line's example the one track's name says nothing, so its machines' names are enough.
export function exampleRows(code, bars) {
  const { rows } = timeline(compileExample(code, bars));
  for (const row of rows) row.label = row.label.replace(/^part ?/, '') || 'notes';
  return rows;
}

// A "::show BARS | CODE | WORDS::" line of the tutorial: { bars, code (as shown), whole (as a line that plays, to copy), words }.
export function readShow(args) {
  const [bars, code, words = ''] = args.split(' | ').map(part => part.trim());
  const sound = /^s\(|\.sound\(/.test(code) ? '' : code.startsWith('chord') ? `.sound("${code.includes('.arp(') ? 'arp' : 'pad'}")` : '.sound("bass")';
  return { bars: Number(bars), code, whole: `const part = ${code}${sound};`, words };
}
