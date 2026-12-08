// The code lane editor's colouring: each track's statement in its own colour, its strings brighter, the pattern language's own
// functions bold, comments faint, and the steps sounding now lit in their track's colour (as boxes behind the text).
// A line with an error is marked. Returns HTML for the <pre> under the editor's transparent textarea.
import { LIBRARY } from './compile.js';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`(?:[^`\\]|\\[\s\S])*`?)|(\b\d*\.?\d+\b)|([A-Za-z_$][\w$]*)/g;
const KEYWORDS = new Set('const let var function return if else for of new true false null undefined'.split(' '));
const FUNCTIONS = new Set(Object.keys(LIBRARY));
export const TRACK_COLOURS = 8;

// code: the text; tracks: [{ lines: [first, last] }] (1-based); active: [[from, to, track]] offsets into the text;
// errorLine: 1-based or null.
export function highlightLive(code, { tracks = [], active = [], errorLine = null } = {}) {
  const n = code.length;
  const kind = new Array(n).fill('');   // c comment, s string, n number, k keyword, f function, m method
  for (const m of code.matchAll(TOKEN)) {
    const k = m[1] !== undefined ? 'c' : m[2] !== undefined ? 's' : m[3] !== undefined ? 'n'
      : KEYWORDS.has(m[0]) ? 'k' : FUNCTIONS.has(m[0]) && code[m.index - 1] !== '.' ? 'f' : code[m.index - 1] === '.' ? 'm' : '';
    if (k) for (let i = m.index; i < m.index + m[0].length; i++) kind[i] = k;
  }
  // the track of each character, by the lines of its statement
  const track = new Int16Array(n).fill(-1);
  const lineStart = [0];
  for (let i = 0; i < n; i++) if (code[i] === '\n') lineStart.push(i + 1);
  tracks.forEach((t, k) => {
    if (!t.lines) return;
    const from = lineStart[t.lines[0] - 1] ?? n, to = lineStart[t.lines[1]] ?? n;
    for (let i = from; i < to; i++) track[i] = k % TRACK_COLOURS;
  });
  const lit = new Int16Array(n).fill(-1);
  for (const [a, b, t] of active) for (let i = Math.max(0, a); i < Math.min(n, b); i++) lit[i] = t % TRACK_COLOURS;
  const errFrom = errorLine ? lineStart[errorLine - 1] ?? n : n, errTo = errorLine ? (lineStart[errorLine] ?? n + 1) - 1 : n;

  let out = '', i = 0;
  while (i < n) {
    let j = i + 1;
    while (j < n && kind[j] === kind[i] && track[j] === track[i] && lit[j] === lit[i] && code[j] !== '\n' && code[i] !== '\n' && (j < errFrom || j >= errTo) === (i < errFrom || i >= errTo)) j++;
    const text = esc(code.slice(i, j));
    if (code[i] === '\n') { out += text; i = j; continue; }
    const cls = [];
    if (track[i] >= 0 && kind[i] !== 'c') cls.push(`lv-t${track[i]}`);
    if (kind[i]) cls.push(`lv-${kind[i]}`);
    if (lit[i] >= 0) cls.push('lv-on', `lv-b${lit[i]}`);
    if (i >= errFrom && i < errTo) cls.push('lv-err');
    out += cls.length ? `<span class="${cls.join(' ')}">${text}</span>` : text;
    i = j;
  }
  return `${out}\n`;
}
