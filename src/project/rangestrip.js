// The range strip of the Samples screen: the sample's ranges as bars under the waveform, like a gantt chart, and a table of them.
//
// A range is a stretch of the sample ([start, end) in frames) that the sampler plays with the range command (F1 xxyy): from its start to
// its end, without looping. Ranges are numbered by start and then by end (see cleanRanges in ops.js), so the number written in a pattern
// is the number on the bar. Adding a range before others renumbers the ones after it.
//
//   drag on an empty part of the strip    make a range
//   drag a bar's end                       move that end
//   drag a bar                             move the range, its length kept
//   click a bar (or a table row)           pick it: it is shaded over the waveform
//   double-click a bar                     select its frames on the waveform
//   Delete / Backspace                     remove the picked range         Esc   pick none         Ctrl+Z / Ctrl+Y   undo / redo
//
// The strip shares the waveform's view (its zoom and its frame-to-x mapping), so a bar sits under the sound it plays.

import { cleanRanges } from './ops.js';

const LANE = 16;          // the height of one row of bars
const GRAB = 5;           // how near an end the pointer must be to take it
const FILL = '#ff8a2a';   // the bars: orange, see-through so they read as marks and not as blocks

const hex4 = n => n.toString(16).toUpperCase().padStart(4, '0');

// Puts each range in the first row where it fits after the one before, in their numbered order.
function lanesOf(ranges) {
  const ends = [];
  return ranges.map(([a, b]) => {
    let k = ends.findIndex(e => e <= a);
    if (k < 0) { k = ends.length; ends.push(0); }
    ends[k] = b;
    return k;
  });
}

export function createRangeStrip({ canvas, tableEl, waveform, onCommit, onSelectFrames = () => {}, onUndo = () => {}, say = () => {} }) {
  const ctx = canvas.getContext?.('2d');
  const dpr = globalThis.devicePixelRatio || 1;
  let picked = null;   // the picked range as [start, end] (it keeps its place when the numbers change)
  let drag = null;     // { kind: 'make' | 'start' | 'end' | 'move', from, grab, index, preview: [start, end], moved }
  let lastKey = null, tableKey = null;

  const sample = () => waveform.sample();
  const ranges = () => sample()?.ranges ?? [];
  const frames = () => sample()?.data.length ?? 0;
  const pickedIndex = () => (picked ? ranges().findIndex(([a, b]) => a === picked[0] && b === picked[1]) : -1);
  // what is drawn: the stored ranges, with the one being dragged in its new place
  const shown = () => {
    const list = ranges().map(r => [...r]);
    if (drag?.preview) { if (drag.index >= 0) list[drag.index] = drag.preview; else list.push(drag.preview); }
    return list;
  };

  const pick = range => {
    picked = range ? [...range] : null;
    waveform.setShade(picked ? { from: picked[0], to: picked[1] } : null);
    lastKey = null; tableKey = null;
  };

  const commit = (list, keep) => {
    const users = onCommit(list);
    if (users === false) return;
    const clean = cleanRanges(list, frames());
    pick(keep ? clean.find(([a, b]) => a === Math.round(keep[0]) && b === Math.round(keep[1])) ?? null : null);
  };

  // ---- drawing ----
  function draw() {
    // the table follows the stored ranges (an undo, an edit of the sound, another sample shown); a pick that is gone is dropped
    const tk = `${waveform.sampleId}:${JSON.stringify(ranges())}:${picked?.join('-')}`;
    if (tk !== tableKey) {
      tableKey = tk;
      if (picked && pickedIndex() < 0) { picked = null; waveform.setShade(null); }
      renderTable();
    }
    if (!ctx) return;
    const s = sample(), W = waveform.width, list = shown(), lanes = lanesOf(list);
    const H = (Math.max(0, ...lanes) + 2) * LANE;   // one row more than used: room to make a new range under the others
    const ink = typeof getComputedStyle === 'function' ? getComputedStyle(canvas).color : '#888';
    const key = `${s ? waveform.sampleId : ''}:${waveform.view.join('-')}:${W}:${H}:${JSON.stringify(list)}:${picked?.join('-')}:${ink}`;
    if (key === lastKey) return;
    lastKey = key;
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
      ctx.setTransform?.(dpr, 0, 0, dpr, 0, 0);
    }
    ctx.clearRect(0, 0, W, H);
    if (!s) return;
    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.textBaseline = 'middle';
    if (!list.length) {
      ctx.fillStyle = ink; ctx.globalAlpha = 0.45;
      ctx.fillText('ranges: drag here to make one', 4, LANE / 2 + 1);
      ctx.globalAlpha = 1;
    }
    const pi = pickedIndex();
    list.forEach(([a, b], i) => {
      const x0 = waveform.xOf(a), x1 = waveform.xOf(b), y = lanes[i] * LANE + 1;
      if (x1 < 0 || x0 > W) return;
      const on = drag?.index === i || (!drag && i === pi);
      ctx.fillStyle = FILL; ctx.globalAlpha = on ? 0.8 : 0.42;
      ctx.fillRect(x0, y, Math.max(1, x1 - x0), LANE - 3);
      ctx.globalAlpha = 1;
      if (x1 - x0 > 30) { ctx.fillStyle = ink; ctx.fillText(drag && drag.index === i ? '····' : hex4(i), Math.max(x0, 0) + 3, y + (LANE - 3) / 2); }
    });
  }

  // ---- the table: number, start, end, frames; a click picks, the cross removes ----
  function renderTable() {
    if (!tableEl) return;
    const doc = tableEl.ownerDocument, list = ranges(), pi = pickedIndex(), digits = Math.max(5, String(frames()).length);
    const pad = n => String(n).padStart(digits, '0');
    const make = (tag, props = {}, ...kids) => { const e = doc.createElement(tag); Object.assign(e, props); e.append(...kids); return e; };
    const add = make('button', { type: 'button', className: 'rg-add', textContent: '+ range from selection', title: 'Make a range of the frames selected on the waveform' });
    add.addEventListener('click', () => {
      const [from, to] = waveform.selectionFrames?.() ?? [0, 0];
      if (!(to - from >= 2)) { say('Select some frames on the waveform first.'); return; }
      commit([...ranges(), [from, to]], [from, to]);
    });
    // a real table: fixed columns, numbers to the right, the cross in a column of its own
    const head = make('tr', { className: 'rg-head' }, make('td', { textContent: 'range' }), make('td', { className: 'n', textContent: 'start' }), make('td', { className: 'n', textContent: 'end' }), make('td', { className: 'n', textContent: 'frames' }), make('td'));
    const rows = list.map(([a, b], i) => {
      const x = make('button', { type: 'button', className: 'rg-x', textContent: '×', title: 'Remove this range' });
      x.addEventListener('click', e => { e.stopPropagation(); commit(list.filter((_, k) => k !== i), null); });
      const tr = make('tr', { className: `rg-row${i === pi ? ' on' : ''}` }, make('td', { textContent: hex4(i) }), make('td', { className: 'n', textContent: pad(a) }), make('td', { className: 'n', textContent: pad(b) }), make('td', { className: 'n', textContent: String(b - a) }), make('td', {}, x));
      tr.addEventListener('mousedown', e => { if (e.target === x) return; pick(i === pi ? null : [a, b]); });
      tr.addEventListener('dblclick', () => onSelectFrames(a, b));
      return tr;
    });
    const cols = make('colgroup', {}, ...['5ch', `${digits + 2}ch`, `${digits + 2}ch`, `${digits + 2}ch`, '3ch'].map(w => { const c = make('col'); c.style.width = w; return c; }));
    const table = make('table', { className: 'rg-table' }, cols, make('thead', {}, head), make('tbody', {}, ...rows));
    table.style.width = `${5 + 3 * (digits + 2) + 3}ch`;
    tableEl.replaceChildren(make('div', { className: 'rg-bar' }, add), table);
  }

  // ---- the mouse ----
  const local = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // what is under a point: { index, part: 'start' | 'end' | 'body' } or null
  function hit(x, y) {
    const list = ranges(), lanes = lanesOf(list), lane = Math.floor(y / LANE);
    let best = null;
    list.forEach(([a, b], i) => {
      if (lanes[i] !== lane) return;
      const x0 = waveform.xOf(a), x1 = waveform.xOf(b);
      if (Math.abs(x - x0) <= GRAB) best = { index: i, part: 'start' };
      else if (Math.abs(x - x1) <= GRAB) best = best ?? { index: i, part: 'end' };
      else if (x > x0 && x < x1) best = best ?? { index: i, part: 'body' };
    });
    return best;
  }
  const clampFrame = f => Math.max(0, Math.min(frames(), Math.round(f)));

  canvas.addEventListener('pointerdown', e => {
    if (!sample() || e.button !== 0) return;
    canvas.focus?.();
    const { x, y } = local(e), h = hit(x, y), at = clampFrame(waveform.frameAt(x));
    canvas.setPointerCapture?.(e.pointerId);
    if (!h) { drag = { kind: 'make', from: at, index: -1, preview: null, moved: false }; return; }
    const r = ranges()[h.index];
    drag = { kind: h.part === 'body' ? 'move' : h.part, index: h.index, grab: at - r[0], preview: null, moved: false, was: [...r] };
  });
  canvas.addEventListener('pointermove', e => {
    const { x, y } = local(e);
    if (!drag) {
      const h = sample() ? hit(x, y) : null;
      canvas.style.cursor = !h ? 'crosshair' : h.part === 'body' ? 'grab' : 'col-resize';
      return;
    }
    const at = clampFrame(waveform.frameAt(x)), n = frames();
    drag.moved = true;
    if (drag.kind === 'make') drag.preview = [Math.min(drag.from, at), Math.max(drag.from, at)];
    else if (drag.kind === 'move') { const len = drag.was[1] - drag.was[0], a = Math.max(0, Math.min(n - len, at - drag.grab)); drag.preview = [a, a + len]; }
    else if (drag.kind === 'start') drag.preview = [Math.min(at, drag.was[1] - 2), drag.was[1]];
    else drag.preview = [drag.was[0], Math.max(at, drag.was[0] + 2)];
    lastKey = null; draw();
  });
  const finish = () => {
    const d = drag; drag = null; lastKey = null;
    if (!d) return;
    if (!d.moved || !d.preview) {   // a click: pick the bar under it, or pick none
      pick(d.index >= 0 ? ranges()[d.index] : null);
      draw();
      return;
    }
    if (d.kind === 'make' && d.preview[1] - d.preview[0] < 2) { draw(); return; }
    const list = ranges().map(r => [...r]);
    if (d.index >= 0) list[d.index] = d.preview; else list.push(d.preview);
    commit(list, d.preview);
    draw();
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', () => { drag = null; lastKey = null; draw(); });
  canvas.addEventListener('dblclick', e => {
    const { x, y } = local(e), h = hit(x, y);
    if (h) { const [a, b] = ranges()[h.index]; onSelectFrames(a, b); }
  });
  canvas.addEventListener('keydown', e => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key === 'z' || e.key === 'Z' || e.key === 'y')) { onUndo(e.key === 'y' || e.shiftKey); e.preventDefault(); e.stopPropagation(); return; }   // the sample's undo, as on the rest of the screen
    if ((e.key === 'Delete' || e.key === 'Backspace') && pickedIndex() >= 0) {
      const i = pickedIndex();
      commit(ranges().filter((_, k) => k !== i), null);
      e.preventDefault(); e.stopPropagation();
    } else if (e.key === 'Escape' && picked) { pick(null); draw(); e.preventDefault(); e.stopPropagation(); }
  });

  return { draw };
}
