import { esc } from './html.js';
import { undoTrailHtml } from './undotrail.js';
import { SHADER, MASTER } from '../instruments.js';
import * as config from '../ui/config.js';
import { dimLevel, dimFilter } from '../ui/dim.js';
import { createPlayline, createLoopLines } from '../ui/playline.js';
import { placementAt, puidByIndex, startsAt } from './edit.js';
import { loopAround, loopRange, setLoopPoint, toggleLoop } from './loop.js';
import { showContextMenu } from '../ui/ctxmenu.js';
import { showMachineTree, buildMachineTree } from '../ui/machinetree.js';
import { createMinimap } from './minimap.js';
import { createOverview, firstRowFor } from './overview.js';
import { MAX_SONG } from '../project/ops.js';
import { createCurveView, headMark, shownCurve } from './curveview.js';
import { newCurve, normalise, addSection, removeSection } from './automation.js';

// The sequence editor's marker icons (two characters wide each): a mute flip that silences the lane, one that brings it back, a
// note-off marker.
const MARK_ICONS = {
  mute: '<path d="M1 4h2l3-2.5v7L3 6H1z" fill="currentColor"/><path d="M7.5 3.5l2.5 3M10 3.5l-2.5 3" stroke="currentColor" stroke-width="1.2" fill="none"/>',
  play: '<path d="M3 1.5l6 3.5-6 3.5z" fill="currentColor"/>',
  off: '<path d="M2 3.5h7M2 6.5h7" stroke="currentColor" stroke-width="1.4" fill="none"/>',
};
const MARK_TITLES = { mute: 'muted from here (M)', play: 'plays again from here (M)', off: 'note off here (O)' };
const markIcon = kind => `<svg class="mk mk-${kind}" viewBox="0 0 11 10" aria-label="${MARK_TITLES[kind]}"><title>${MARK_TITLES[kind]}</title>${MARK_ICONS[kind]}</svg>`;

const ROWS = { min: 6, max: 128, normal: 24 };   // rows shown at once
let CELL = 16;      // ticks in one row: a bar by default (the beats in a bar times the ticks in a beat); Ctrl+wheel halves it down to a beat and back
const COLW = 14;     // characters per lane column
const colw = l => (l.instrument === MASTER && config.get('seqMasterNarrow') ? COLW / 2 : COLW);   // the master lane has no notes, so it gets half
const INSET = 6;     // pixels a pattern is inset from the right for each pattern under it
const hex2 = n => n.toString(16).toUpperCase().padStart(2, '0');

// The arrangement, zoomed out: time runs down the rows (one row is 16 ticks) and each lane is a
// column. The cursor sits on a row; edits happen at the row's start, or at the start of a
// pattern that begins inside it. A pattern is a block that starts with its index and name; a later
// pattern covers the ones under it. Keyboard-driven.
export function createSequenceView({ el, statusEl, undoEl = null, listEl, transport, onToggle, onOpen, onMove, onSeek, onParams = () => {}, onPopout = () => {}, instruments = () => [], unassigned = () => [], newKinds = () => [], onNewInstrument = () => {}, onAddLane = () => {}, onMoveLane = () => {}, onBounce = () => {}, onSong = () => {}, onShape = () => {}, follow = () => false }) {
  let lanes = null, len = 0, editor = null, song = null;
  const cur = { lane: 0, tick: 0 };
  let typed = '', message = '';
  let paused = false, lastAuto = null, parkUntil = 0;   // following the song, and the row it last put the cursor on
  let sel = null;          // { lane, tick }: the corner opposite the cursor, while a block of lanes and rows is selected
  let clipboard = null;    // { w, h, items } from the last copy
  let dragging = null;     // the cell where a mouse drag began

  // The row sizes on offer: the divisors of a bar that are at least a beat, biggest first (16, 8, 4 for 4/4 at 4 ticks a beat).
  const barTicks = () => Math.max(1, Math.round(song?.beatsPerBar ?? 4)) * Math.max(1, song?.ticksPerBeat ?? 4);
  const cellSizes = () => {
    const bar = barTicks(), beat = Math.min(bar, Math.max(1, song?.ticksPerBeat ?? 4)), out = [];
    for (let d = bar; d >= beat; d--) if (bar % d === 0) out.push(d);
    return out;
  };
  let wantCell = 0;
  try { wantCell = Number(localStorage.getItem('webtracker.arrangementRow')) || 0; } catch { /* no storage */ }
  const syncCell = () => { const sizes = cellSizes(); const was = CELL; CELL = sizes.includes(wantCell) ? wantCell : sizes[0]; return CELL !== was; };
  const zoomRows = dir => {   // dir 1: smaller rows (zoom in), -1: bigger
    const sizes = cellSizes(), at = sizes.indexOf(CELL), next = Math.max(0, Math.min(sizes.length - 1, (at < 0 ? 0 : at) + dir));
    if (sizes[next] === CELL) { message = `Rows are ${CELL} ticks${CELL === sizes[0] ? ' (a bar)' : ''}: the ${dir > 0 ? 'smallest' : 'biggest'} size.`; return; }
    const topTick = top * CELL;
    wantCell = CELL = sizes[next];
    try { localStorage.setItem('webtracker.arrangementRow', String(CELL)); } catch { /* no storage */ }
    top = Math.floor(topTick / CELL); sel = null; typed = '';
    message = `Rows are ${CELL} ticks.`;
  };

  const load = ({ lanes: l, song: s, editor: e }) => {
    lanes = l; len = s.length; editor = e; song = s; syncCell();
    Object.assign(cur, { lane: 0, tick: 0 });
    typed = ''; message = ''; sel = null;
  };

  const lane = () => lanes[cur.lane];
  const rowStart = t => Math.floor(t / CELL) * CELL;
  // The caret can go on past the song's end (the song grows, in chunks, when something is put there): see the editor's growTo.
  const moveTick = d => { cur.tick = rowStart(Math.min(MAX_SONG - 1, Math.max(0, rowStart(cur.tick) + d * CELL))); typed = ''; };
  const moveLane = d => { cur.lane = (cur.lane + d + lanes.length) % lanes.length; typed = ''; };
  // Left and Right at the first or last lane: wrap round to the other end, or stop (the Wrap button, Config)
  const stepLane = d => { const n = cur.lane + d; if (!config.get('seqWrap') && (n < 0 || n >= lanes.length)) return; moveLane(d); };
  // what a row of lane l shows: the first pattern that starts inside it, else the one covering it.
  // `more` is true when several patterns start in the row (a short one was placed over another).
  const inRow = (l, t0) => {
    const starts = l.placements.filter(p => p.start >= t0 && p.start < t0 + CELL).sort((a, b) => a.start - b.start);
    const pl = starts.length ? placementAt(l, starts[0].start) : placementAt(l, t0);
    return pl ? { ...pl, more: starts.length > 1 } : null;
  };
  const here = () => inRow(lane(), rowStart(cur.tick));
  const editTick = () => { const pl = here(); return pl && pl.start > rowStart(cur.tick) ? pl.start : rowStart(cur.tick); };

  // Placing a pattern by its two-digit shorthand; the cursor then jumps to the end of
  // it, so typing pairs of digits lays patterns out one after another.
  const place = index => {
    const puid = puidByIndex(lane(), index);
    if (puid === undefined) { message = `No pattern ${hex2(index)} in ${lane().id}.`; return; }
    const replacing = startsAt(lane(), cur.tick);
    const placed = editor.placePattern(cur.lane, cur.tick, puid);
    if (!placed) { message = replacing ? 'That pattern is already here.' : 'It does not fit here.'; return; }
    message = `${replacing ? 'Replaced with' : 'Placed'} ${lane().patterns[puid].name}.`;
    cur.tick = rowStart(Math.min(MAX_SONG - 1, cur.tick + placed));
  };

  // The selected block: lanes l0..l1, and rows from t0 to t1 (each the start tick of a row). Without a selection it is
  // the pattern under the cursor, as many rows tall as it is, in the cursor's lane.
  const block = () => {
    const row = rowStart(cur.tick);
    if (sel) return { l0: Math.min(sel.lane, cur.lane), l1: Math.max(sel.lane, cur.lane), t0: Math.min(sel.tick, row), t1: Math.max(sel.tick, row) };
    const pl = here();
    if (!pl) return { l0: cur.lane, l1: cur.lane, t0: row, t1: row };
    return { l0: cur.lane, l1: cur.lane, t0: rowStart(pl.start), t1: rowStart(pl.start + Math.min(pl.length, lane().patterns[pl.puid].length) - 1) };
  };
  const sigOf = l => l.columns.map(c => `${c.token}:${c.label}`).join('|');   // lanes with the same columns can take each other's patterns

  // The placements that start inside a block, remembered with a copy of their patterns, relative to the block's corner.
  const capture = b => {
    const items = [];
    for (let li = b.l0; li <= b.l1; li++) {
      const l = lanes[li];
      for (const p of l.placements) {
        if (p.start < b.t0 || p.start >= b.t1 + CELL) continue;
        const pat = l.patterns[p.puid];
        items.push({ dl: li - b.l0, dt: p.start - b.t0, length: p.length, lane: l.id, puid: p.puid, key: `${l.id}:${p.puid}`, sig: sigOf(l), pattern: { name: pat.name, rows: pat.rows.map(r => r.slice()), color: pat.color } });
      }
    }
    return { w: b.l1 - b.l0 + 1, h: (b.t1 - b.t0) / CELL + 1, items };
  };

  // Puts a captured block down with its corner at lane li0, tick t0, over whatever starts there. A pattern goes back into
  // its own lane as the same pattern; into another lane it is copied, if that lane has the same columns.
  const placeClip = (clip, li0, t0, label) => {
    const jobs = [];
    let skipped = 0;
    for (let i = 0; i < clip.w; i++) {
      const li = li0 + i, mine = clip.items.filter(it => it.dl === i);
      if (li >= lanes.length) { skipped += mine.length; continue; }
      const l = lanes[li], sig = sigOf(l), placements = [];
      let fits = true;
      for (const it of mine) {
        const same = it.lane === l.id && l.patterns[it.puid];
        if (!same && it.sig !== sig) { fits = false; break; }
        placements.push({ start: t0 + it.dt, length: it.length, ...(same ? { puid: it.puid } : { key: it.key, pattern: it.pattern }) });
      }
      if (!fits) { skipped += mine.length; continue; }
      jobs.push({ li, from: t0, to: t0 + clip.h * CELL, placements });
    }
    return { changed: jobs.length ? editor.placeBlocks(jobs, label) : 0, skipped };
  };

  const clearBlock = (b, label) => editor.placeBlocks(Array.from({ length: b.l1 - b.l0 + 1 }, (_, i) => ({ li: b.l0 + i, from: b.t0, to: b.t1 + CELL, placements: [] })), label);
  const count = n => `${n} pattern${n === 1 ? '' : 's'}`;
  const selectBlock = (l0, t0, l1, t1) => {   // the cursor takes the far corner
    if (l0 === l1 && t0 === t1) { sel = null; Object.assign(cur, { lane: l0, tick: t0 }); return; }
    sel = { lane: l0, tick: t0 };
    Object.assign(cur, { lane: l1, tick: t1 });
  };

  const copy = () => {
    const b = block(), clip = capture(b);
    if (!clip.items.length) { message = 'Nothing to copy here.'; return null; }
    clipboard = clip;
    message = `Copied ${count(clip.items.length)}.`;
    return b;
  };
  const paste = () => {
    if (!clipboard) { message = 'Nothing copied.'; return; }
    const at = sel ? block() : { l0: cur.lane, t0: rowStart(cur.tick) };
    if (at.t0 >= MAX_SONG) { message = 'No room here.'; return; }
    const { changed, skipped } = placeClip(clipboard, at.l0, at.t0, 'paste');
    message = changed ? `Pasted ${count(clipboard.items.length - skipped)}${skipped ? `, ${skipped} did not fit` : ''}.` : skipped ? 'Those lanes have different columns.' : 'Nothing changed.';
    if (changed) selectBlock(at.l0, at.t0, Math.min(lanes.length - 1, at.l0 + clipboard.w - 1), rowStart(Math.min(len - 1, at.t0 + (clipboard.h - 1) * CELL)));
  };
  // Ctrl+D: the block is copied to the rows right below it, whatever the cursor is, and the selection moves down with the
  // copy, so pressing it again copies it once more, by the same number of rows.
  const duplicate = () => {
    const b = block(), clip = capture(b);
    if (!clip.items.length) { message = 'Nothing to copy here.'; return; }
    const down = clip.h * CELL, t0 = b.t0 + down;
    if (t0 >= MAX_SONG) { message = 'No room below.'; return; }
    const { changed } = placeClip(clip, b.l0, t0, 'copy down');
    message = changed ? `Copied ${count(clip.items.length)} down.` : 'Nothing changed.';
    const last = rowStart(MAX_SONG - 1);
    if (sel) { sel.tick = Math.min(last, sel.tick + down); cur.tick = Math.min(last, rowStart(cur.tick) + down); }
    else selectBlock(b.l0, t0, b.l1, Math.min(last, t0 + down - CELL));
  };

  // Mouse: click puts the cursor on a cell, dragging selects a block of cells.
  const pointed = e => {
    const cell = e.target?.closest?.('.cell'), rowEl = cell?.parentElement;
    if (!cell || !rowEl) return null;
    const ri = Array.prototype.indexOf.call(el.children, rowEl) - 1, li = Array.from(rowEl.querySelectorAll('.cell')).indexOf(cell);
    return ri < 0 || li < 0 ? null : { lane: li, tick: (top + ri) * CELL };
  };
  // The tick column: a click there puts the playhead on that tick (the row's height covers its ticks), and plays from it
  // when the song is stopped.
  const tickAt = e => {
    const rowEl = e.target?.closest?.('.r');
    if (!rowEl || !e.target.closest('.sg')) return null;   // the tick column is the sticky box at the row's left, wherever the lanes are scrolled to
    const ri = Array.prototype.indexOf.call(el.children, rowEl) - 1;
    if (ri < 0 || (top + ri) * CELL >= Math.max(len, (Math.floor(cur.tick / CELL) + 1) * CELL)) return null;   // (the caret's row past the end shows too)
    const box = rowEl.getBoundingClientRect(), f = Math.min(0.999, Math.max(0, (e.clientY - box.top) / box.height));
    return Math.min(MAX_SONG - 1, (top + ri) * CELL + Math.floor(f * CELL));
  };
  el.addEventListener('mousedown', e => {
    if (!lanes || e.button !== 0) return;
    const at = onSeek ? tickAt(e) : null;
    if (at !== null) {
      e.preventDefault(); el.focus?.();
      cur.tick = rowStart(at); sel = null; typed = '';
      message = `Playing from tick ${at}.`;
      onMove?.(cur.lane, cur.tick);
      onSeek(at);
      return;
    }
    const hit = pointed(e);
    if (!hit) return;
    Object.assign(cur, hit);
    sel = null; typed = ''; message = '';
    dragging = hit;
    e.preventDefault();
    el.focus?.();
    onMove?.(cur.lane, cur.tick);
  });
  el.addEventListener('mousemove', e => {
    if (!lanes || !dragging) return;
    if (!(e.buttons & 1)) { dragging = null; return; }   // the button was let go while the pointer was elsewhere
    const hit = pointed(e);
    if (!hit || (hit.lane === cur.lane && hit.tick === cur.tick)) return;
    sel = hit.lane === dragging.lane && hit.tick === dragging.tick ? null : { ...dragging };
    Object.assign(cur, hit);
    onMove?.(cur.lane, cur.tick);
  });
  // Double-click a pattern: open it in the pattern editor (Ctrl+double-click: on its own, solo-edit).
  el.addEventListener('dblclick', e => {
    if (!lanes || e.button !== 0 || !pointed(e)) return;
    if (here()) onOpen(cur.lane, editTick(), { solo: e.ctrlKey || e.metaKey });
  });
  // The lane's curve items for the right-click menu: one entry per parameter that can have a curve (a tick where it has one),
  // and for the curve on show, switching it off and deleting it.
  const curveItems = li => {
    const l = lanes[li], targets = l.targets ?? [], shown = shownCurve(l), row = rowStart(cur.tick);
    const items = targets.slice(0, 12).map(t => {
      const idx = (l.curves ?? []).findIndex(c => c.target === t.id);
      return {
        label: idx >= 0 ? `✓ Automation curve: ${t.label}` : `Add automation curve: ${t.label}`,
        run: () => {
          if (idx >= 0) { l.shown = idx; message = `Showing the ${t.label} curve.`; draw(); return; }
          const shape = editor.curve(li, 'new curve', null, lane => {
            // over the pattern under the cursor, pinned to both its edges; else four rows from here
            const pl = placementAt(lane, row), pat = pl && lane.patterns[pl.puid], v = t.id === 'out.gain' ? 0.8 : 0.5;
            const t0 = pl ? pl.start : row, t1 = pl ? pl.start + Math.min(pl.length, pat.length) : Math.min(len, row + 4 * CELL);
            const c = newCurve(t.id, t0, v, Number.isFinite(t.dflt) ? normalise(t, t.dflt) : undefined);
            if (pl) c.pts[0].pin = 'start';
            c.pts.push({ t: t1, v, ...(pl ? { pin: 'end' } : {}) }); c.kinds.push('c');
            (lane.curves ??= []).push(c); lane.shown = lane.curves.length - 1;
            return true;
          });
          if (shape === true) onShape(li);
          curves.select(li, l.curves.length - 1, l.curves[l.curves.length - 1].pts.length - 1);
          message = `New ${t.label} curve. Its last anchor is selected: E extends it over the next pattern, Shift+E skips one, B breaks it; or drag the anchors.`;
          draw();
        },
      };
    });
    if (!targets.length) items.push({ label: 'Add automation curve (this lane lists no parameters)', disabled: true });
    if (shown) {
      const ci = l.curves.indexOf(shown), pl = placementAt(l, row), pat = pl && l.patterns[pl.puid];
      items.push({ separator: true });
      if (pl) {
        const t0 = pl.start, t1 = pl.start + Math.min(pl.length, pat.length), inside = shown.pts.some(p => p.t >= t0 && p.t <= t1);
        if (!inside) items.push({ label: 'Curve over this pattern', run: () => { const shape = editor.curve(li, 'curve over a pattern', null, () => addSection(shown, t0, t1, shown.pts[shown.pts.length - 1]?.v ?? 0.5)); if (shape === true) onShape(li); message = 'A section over this pattern, pinned to its edges.'; draw(); } });
        else items.push({ label: 'Remove the curve over this pattern', run: () => { const shape = editor.curve(li, 'remove curve section', null, () => removeSection(shown, t0, t1)); if (shape === true) onShape(li); message = shape ? 'The curve is gone from this pattern (a gap).' : 'Cannot remove the last anchors of a curve: delete the curve instead.'; draw(); } });
      }
      items.push(
        { label: shown.on === false ? 'Switch the curve on' : 'Switch the curve off', run: () => { const shape = editor.curve(li, 'curve on or off', null, () => { shown.on = shown.on === false; return true; }); if (shape === true) onShape(li); message = shown.on === false ? 'Curve off: the parameter is left alone.' : 'Curve on.'; draw(); } },
        { label: 'Delete this curve', run: () => { const shape = editor.curve(li, 'delete curve', null, lane => { lane.curves.splice(ci, 1); lane.shown = 0; return true; }); if (shape === true) onShape(li); message = 'Curve deleted.'; draw(); } });
    }
    return items;
  };
  // Right-click a pattern: the cursor goes there and a small menu offers what the keys do, and the parameters of its lane.
  // Insert lane: a second small menu lists the instruments; the lane goes at the end of the arrangement
  let side = 'right';   // which side of the cursor's lane a new lane goes (kept for the session)
  const laneItems = e => [{
    label: 'Insert lane…', hint: 'next to this one', run: () => insertMenu(e),
  }];
  // The machine tree: pick a kind of instrument; it is added with its own lane, on `side` of the cursor's lane.
  const newInstrumentTree = at => {
    const here = lane();
    if (!here) return;
    if (here.instrument === MASTER && side === 'left') side = 'right';
    showMachineTree(at, buildMachineTree(newKinds()), { title: `new instrument, ${side} of ${here.id}`, onPick: value => { onNewInstrument(value, side); draw(); } });
  };
  const insertMenu = e => {
    const free = unassigned(), here = lane(), isMaster = here.instrument === MASTER;
    if (isMaster && side === 'left') side = 'right';   // nothing goes before the master lane
    const pick = s => () => { side = s; insertMenu(e); };
    showContextMenu(e, [
      { label: `${side === 'left' ? '●' : '○'} To the left of ${here.id}`, disabled: isMaster, run: pick('left') },
      { label: `${side === 'right' ? '●' : '○'} To the right of ${here.id}`, run: pick('right') },
      { separator: true },
      { label: 'New instrument…', hint: 'Shift+I', run: () => newInstrumentTree({ x: e.clientX, y: e.clientY }) },
      { label: 'Instruments without a lane…', hint: free.length ? `${free.length}` : 'none', disabled: !free.length, run: () => showContextMenu(e, [
        { label: `Instrument without a lane, ${side} of ${here.id}:`, disabled: true },
        ...free.map(id => ({ label: id, run: () => { onAddLane(id, side); draw(); } })),
      ]) },
    ]);
  };
  // What the Bounce to sample dialog needs: the lane, and the ranges it can start from (ticks; the end is the first tick not played).
  const bounceInfo = scope => {
    const l = lane(), pl = here(), b = sel ? block() : null, lp = song?.loop ? loopRange(song) : null;
    const pattern = pl ? { start: pl.start, end: pl.start + Math.min(pl.length, l.patterns[pl.puid].length), name: l.patterns[pl.puid].name } : null;
    return {
      laneId: l.id, lane: cur.lane, patternName: pattern?.name, barTicks: barTicks(),
      ranges: { pattern, selection: b ? { start: b.t0, end: Math.min(len, b.t1 + CELL) } : null, loop: lp, lane: { start: 0, end: len } },
      scope: scope ?? (b ? 'selection' : pattern ? 'pattern' : 'lane'),
    };
  };
  el.addEventListener('contextmenu', e => {
    if (!lanes) return;
    const hit = pointed(e);
    if (!hit) return;
    e.preventDefault();
    Object.assign(cur, hit); sel = null; typed = ''; message = '';
    onMove?.(cur.lane, cur.tick);
    draw();
    const li = cur.lane, t = editTick(), go = (label, result, ok) => { act(label, result, ok); draw(); };
    if (!here()) { showContextMenu(e, [...curveItems(li), { separator: true }, ...laneItems(e)]); return; }
    showContextMenu(e, [
      { label: 'Open in the pattern editor', hint: 'Enter', run: () => onOpen(li, t) },
      { label: 'Open on its own', hint: 'Ctrl+double-click', run: () => onOpen(li, t, { solo: true }) },
      { label: 'Show in a pattern window', hint: 'Ctrl+Alt+W', run: () => onPopout(li, t) },
      { separator: true },
      { label: 'Give it its own copy', hint: 'N', run: () => go('clone', editor.clone(li, t), 'Cloned: this placement now has its own copy.') },
      { label: 'Slice here', hint: 'S', run: () => go('slice', editor.slice(li, t), 'Sliced.') },
      { label: 'Remove from the arrangement', hint: 'Delete', run: () => go('remove', editor.remove(li, t), 'Removed. The pattern stays in the list.') },
      { separator: true },
      { label: 'Bounce this pattern to a sample…', hint: 'Ctrl+Shift+B', run: () => onBounce(bounceInfo('pattern')) },
      { label: 'Bounce the lane to a sample…', run: () => onBounce(bounceInfo('lane')) },
      { separator: true },
      { label: 'Rename… (not yet)', disabled: true },
      { label: 'Params', hint: 'Ctrl+Alt+P', run: () => { onParams(li); draw(); } },
      { separator: true },
      ...curveItems(li),
      { separator: true },
      ...laneItems(e),
    ]);
  });
  const stopDrag = () => { dragging = null; };
  el.addEventListener('mouseup', stopDrag);
  el.ownerDocument?.addEventListener?.('mouseup', stopDrag);   // leaving the grid (the side menu, say) does not end the drag: coming back carries on

  // A note-off marker on this row: the lane lets go of what is sounding there.
  const noteOffMark = () => {
    const row = rowStart(cur.tick);
    message = editor.toggleOff(cur.lane, row) ? (lane().offs.includes(row) ? 'Note off from this row.' : 'Note-off marker removed.') : "Can't put one here.";
  };

  // Each edit reports through the message line.
  const act = (label, result, ok) => { message = result ? ok : `Can't ${label} here.`; if (result && editor.freed) message += ` ${editor.freed} curve pin${editor.freed > 1 ? 's' : ''} let go (the curve is unchanged).`; return result; };

  // A small question over the grid: Y or Enter is yes, N is no, Esc cancels. `answer(true | false)` runs on yes or no.
  let dialog = null;
  const closeDialog = () => { dialog?.box.remove(); dialog = null; el.focus(); };
  const askEmpty = (names, answer) => {
    const box = document.createElement('div');
    box.className = 'dlg';
    box.setAttribute('role', 'alertdialog');
    const text = document.createElement('p');
    text.textContent = `Create patterns in the empty lanes (${names.join(', ')})?`;
    const row = document.createElement('div');
    const mk = (label, fn) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick: () => { closeDialog(); fn(); } });
    row.append(mk('Yes (Y)', () => answer(true)), mk('No (N)', () => answer(false)), mk('Cancel (Esc)', () => {}));
    box.append(text, row);
    box.addEventListener('keydown', ev => {
      const k = ev.key.toLowerCase(), buttons = [...row.children], at = buttons.indexOf(document.activeElement);
      if (k === 'y') buttons[0].click();
      else if (k === 'n') buttons[1].click();
      else if (k === 'escape') buttons[2].click();
      else if (k === 'arrowleft' || k === 'arrowright') buttons[(at + (k === 'arrowright' ? 1 : buttons.length - 1)) % buttons.length].focus();
      else if (k !== 'enter' && k !== 'tab') return;
      if (k !== 'tab') ev.preventDefault();
      ev.stopPropagation();
    });
    el.parentNode.append(box);
    dialog = { box, answer };
    row.firstChild.focus();
  };

  // The pattern list's own selection (Ctrl+Up / Down moves it, Space places it): by default the pattern under the cursor.
  let pickUid = null, pickMoved = false;
  const listOrder = () => Object.entries(lane().patterns).sort((x, y) => x[1].index - y[1].index).map(([puid]) => puid);
  const listPick = () => {
    const order = listOrder();
    if (pickUid !== null && order.includes(pickUid)) return pickUid;
    const o = here();
    return o && order.includes(o.puid) ? o.puid : order[0] ?? null;
  };
  // Ctrl+Shift+Left / Right: the machine under the cursor (its lane, with the patterns on it) swaps places with the lane before or after it.
  // The master lane stays first. main.js does the move and puts the cursor back on the lane.
  const moveMachine = d => {
    const here = lane(), first = lanes[0].instrument === MASTER ? 1 : 0;
    if (here.instrument === MASTER) { message = 'The master lane stays where it is.'; return; }
    const to = cur.lane + d;
    if (to < first || to >= lanes.length) { message = d < 0 ? `${here.id} is already the first lane.` : `${here.id} is already the last lane.`; return; }
    onMoveLane(here.id, d);
    message = `Moved ${here.id} ${d < 0 ? 'earlier' : 'later'}.`;
  };
  const stepList = dir => {
    const order = listOrder();
    if (!order.length) { message = 'No patterns in this lane yet.'; return; }
    pickUid = order[Math.max(0, Math.min(order.length - 1, order.indexOf(listPick()) + dir))]; pickMoved = true;
    const p = lane().patterns[pickUid];
    message = `List: ${hex2(p.index)} "${p.name}". Space places it.`;
  };

  el.addEventListener('keydown', e => {
    const altMove = e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'Comma' || e.code === 'Period');   // Alt+, / Alt+.: the only Alt keys here (a one-tick move)
    if (!lanes || (e.altKey && !altMove)) return;
    if (dialog) { if (dialog.box.isConnected) return; dialog = null; }   // (a question whose box has gone from the page must not hold the keys)
    if (curves.key(e)) { e.preventDefault(); e.stopPropagation(); draw(); return; }   // an anchor of a lane curve is selected: E, Shift+E, B, [ ], Left/Right, Delete, Esc
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase(), li0 = cur.lane, tick0 = cur.tick;
      if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { moveMachine(e.key === 'ArrowRight' ? 1 : -1); draw(); e.preventDefault(); return; }
      if (key === 'b' && e.shiftKey) { onBounce(bounceInfo()); e.preventDefault(); return; }   // Ctrl+Shift+B: bounce to a sample
      if ((key === 'b' || key === 'e') && !e.shiftKey) {   // the loop: Ctrl+B starts it at this row, Ctrl+E ends it where this row starts (this row is not in the loop)
        const row = rowStart(cur.tick);
        if (key === 'b' ? row >= len : row > len) editor.extendTo(key === 'b' ? row : row - 1);   // a loop point past the end takes the song out to it
        message = key === 'b' ? setLoopPoint(song, 'start', row) : setLoopPoint(song, 'end', row);
        onSong();
        e.preventDefault();
        return;
      }
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey) { stepList(e.key === 'ArrowUp' ? -1 : 1); e.preventDefault(); return; }   // Ctrl+Up / Down: through the pattern list
      if (key === 'l' && !e.shiftKey) { message = toggleLoop(song); onSong(); e.preventDefault(); return; }   // Ctrl+L: the loop on or off
      if (key === 'z' || key === 'y') {
        const redo = key === 'y' || e.shiftKey;
        const label = redo ? editor.redo() : editor.undo();
        message = label ? `${redo ? 'Redid' : 'Undid'} ${label}.` : `Nothing to ${redo ? 'redo' : 'undo'}.`;
        sel = null;
        e.preventDefault();
      } else if (key === '1') { noteOffMark(); e.preventDefault();
      } else if (key === 'c' || key === 'x') {
        const b = copy();
        if (b && key === 'x') { clearBlock(b, 'cut'); message = `Cut ${count(clipboard.items.length)}.`; }
        e.preventDefault();
      } else if (key === 'v') { paste(); e.preventDefault(); }
      else if (key === 'd' && !e.shiftKey) { duplicate(); e.preventDefault(); }
      else if (key === 'enter') { if (here()) onOpen(cur.lane, editTick(), { solo: true }); else message = 'No pattern here.'; e.preventDefault(); }
      if (onMove && (cur.lane !== li0 || cur.tick !== tick0)) onMove(cur.lane, cur.tick);
      return;
    }
    const k = altMove ? (e.code === 'Period' ? '.' : ',') : e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const li = cur.lane, t = editTick(), before = cur.tick;
    let used = true;
    // Shift with a movement key grows a block of lanes and rows from where the cursor was; Delete removes the patterns in it;
    // any other key drops it.
    if (e.shiftKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'].includes(k)) {
      sel ??= { lane: cur.lane, tick: rowStart(cur.tick) };
      typed = '';
      if (k === 'ArrowLeft') cur.lane = Math.max(0, cur.lane - 1);
      else if (k === 'ArrowRight') cur.lane = Math.min(lanes.length - 1, cur.lane + 1);
      else if (k === 'ArrowUp') moveTick(-1);
      else if (k === 'ArrowDown') moveTick(1);
      else if (k === 'PageUp') moveTick(-16);
      else if (k === 'PageDown') moveTick(16);
      else if (k === 'Home') cur.tick = 0;
      else cur.tick = rowStart(len - 1);
      e.preventDefault();
      if (onMove && (cur.lane !== li || cur.tick !== before)) onMove(cur.lane, cur.tick);
      return;
    }
    if (sel && (k === 'Delete' || k === 'Backspace')) {
      const b = block(), n = capture(b).items.length;
      clearBlock(b, 'clear');
      message = n ? `Removed ${count(n)}.` : 'Nothing there.';
      sel = null;
      e.preventDefault();
      return;
    }
    if (k === 'g' && !e.shiftKey) {   // glue the selected block into one new pattern per lane
      const b = sel ? block() : null;
      if (!b) message = 'Select a block first (Shift+arrows).';
      else {
        const from = b.t0, to = b.t1 + CELL;
        const empty = [];
        for (let li = b.l0; li <= b.l1; li++) if (!lanes[li].placements.some(p => p.start < to && p.start + Math.min(p.length, lanes[li].patterns[p.puid].length) > from)) empty.push(lanes[li].id);
        const run = fillEmpty => {
          const n = editor.mergeRange(b.l0, b.l1, from, to, { fillEmpty });
          message = n ? `Merged into ${n === 1 ? 'one new pattern' : `${n} new patterns, one per lane`}.` : 'Nothing to merge there.';
          draw();
        };
        // Several lanes and some of them empty: ask whether those get an empty pattern too. One lane: of course it does.
        if (b.l1 > b.l0 && empty.length) { askEmpty(empty, run); e.preventDefault(); return; }
        run(true);
      }
      e.preventDefault();
      return;
    }
    if (k === 'i' && !e.shiftKey && sel) {   // I on an empty selection in one lane: a new pattern exactly as long as the selection
      const b = block(), from = b.t0, to = b.t1 + CELL, ln = lanes[b.l0];
      const plays = ln.placements.some(p => p.start < to && p.start + Math.min(p.length, ln.patterns[p.puid].length) > from);
      if (b.l1 > b.l0) message = 'Select one lane: I makes a pattern as long as the selection there.';
      else if (plays) message = 'The selection has patterns in it: G merges them into one.';
      else if (act('insert a pattern', editor.insertPattern(b.l0, from, { overlay: true, rows: to - from }), `Inserted a pattern of ${to - from} rows.`)) sel = null;
      draw();
      e.preventDefault();
      return;
    }
    if (!['Shift', 'Control', 'Alt', 'Meta'].includes(k)) sel = null;
    switch (k) {
      case 'ArrowUp': moveTick(-1); break;
      case 'ArrowDown': moveTick(1); break;
      case 'ArrowLeft': stepLane(-1); break;
      case 'ArrowRight': stepLane(1); break;
      case 'Tab': moveLane(e.shiftKey ? -1 : 1); break;
      case 'PageUp': moveTick(-16); break;
      case 'PageDown': moveTick(16); break;
      case 'Home': cur.tick = 0; typed = ''; break;
      case 'End': cur.tick = rowStart(len - 1); typed = ''; break;
      case 'Escape': typed = ''; message = ''; break;
      case ' ': {   // Space: place the pattern selected in the list here, and move on to where it ends
        const puid = listPick();
        if (puid === null) { message = 'No patterns in this lane yet. Enter makes one.'; break; }
        const at = rowStart(cur.tick), replacing = startsAt(lane(), at), n = editor.placePattern(li, at, puid);
        if (act('place the pattern', n, 'Placed.')) { const p = lane().patterns[puid]; message = `${replacing ? 'Replaced with' : 'Placed'} ${hex2(p.index)} "${p.name}".`; if (at + n < MAX_SONG) cur.tick = rowStart(at + n); }
        break;
      }
      case 'Enter':   // open the pattern under the cursor in the grid, or start a new one
        if (here()) onOpen(li, t);
        else act('insert a pattern', editor.insertPattern(li, t), 'Pattern inserted.');
        break;
      case 'h': config.set('seqNames', !config.get('seqNames')); message = config.get('seqNames') ? 'Pattern names shown.' : 'Pattern names hidden.'; break;   // H: pattern names in the cells on or off
      case 'v': config.set('minimapOn', !config.get('minimapOn')); message = config.get('minimapOn') ? 'Pattern minimaps on.' : 'Pattern minimaps off.'; break;   // V: the pattern minimaps in the cells on or off
      case 'l':   // L: the loop on or off (Ctrl+L too, where the browser lets it through); Shift+L: a loop round the pattern under the cursor
        message = e.shiftKey ? loopAround(song, (pl => pl && { start: pl.start, length: Math.min(pl.length, lane().patterns[pl.puid].length) })(placementAt(lane(), rowStart(cur.tick)))) : toggleLoop(song);
        onSong();
        break;
      case 'i': {
        if (e.shiftKey) { const r = el.getBoundingClientRect(); newInstrumentTree({ x: r.left + 40, y: r.top + 40 }); break; }   // Shift+I: the machine tree, for a new instrument and its lane
        act('insert a pattern', editor.insertPattern(li, t, { overlay: true }), 'Pattern inserted.');
        break;
      }
      case 'n':   // N: the placement gets its own copy, and the copy becomes the list's pick, so Space places it next
        if (act('clone', editor.clone(li, t), 'Cloned: this placement now has its own copy.')) { const o = here(); if (o) { pickUid = o.puid; pickMoved = true; } }
        break;
      case 's': act('slice', editor.slice(li, t), 'Sliced.'); break;
      // + / -: the placement under the cursor sixteen rows longer or shorter; with Shift (the = and - keys shifted, or the keypad's) the
      // pattern itself, and every placement of it
      case '+': case '=': case '-': case '_': {
        const grow = k === '+' || k === '=', whole = e.shiftKey && (k !== '+' || e.code === 'Equal' || e.code === 'NumpadAdd');
        if (whole) {
          const o = here(), p = o && lane().patterns[o.puid];
          act(grow ? 'lengthen the pattern' : 'shorten the pattern', p && editor.patternLength(li, o.puid, p.rows.length + (grow ? 16 : -16)), `Pattern ${grow ? 'lengthened' : 'shortened'}, with all its placements.`);
        } else if (grow) act('extend', editor.resize(li, t, 16), 'Extended.');
        else act('shrink', editor.resize(li, t, -16), 'Shrunk.');
        break;
      }
      case '.': case ',': case '>': case '<': {
        // . alone: the pattern under the cursor goes (it stays in the list), nothing else moves; as . clears a cell in the pattern editor.
        // Moving it: Alt+, / Alt+. a tick, Shift+< / Shift+> sixteen
        if (k === '.' && !e.altKey) {
          if (here()) act('remove', editor.remove(li, t), 'Removed. The pattern stays in the list.');
          else message = 'No pattern here.';
          break;
        }
        if (k === ',' && !e.altKey) break;
        const delta = (k === '.' || k === '>' ? 1 : -1) * CELL * (k === '<' || k === '>' ? 16 : 1);
        const moved = editor.move(li, t, delta);
        if (act('move', moved, 'Moved.')) cur.tick = moved.start;
        break;
      }
      case 'Delete': case 'Backspace':
        if (e.shiftKey) act('pull up', editor.shift(li, rowStart(cur.tick), -1), 'Pulled the patterns from here up 1 tick.');   // Shift: by one tick
        else if (here()) act('remove', editor.remove(li, t), 'Removed. The pattern stays in the list.');
        else act('pull up', editor.shift(li, rowStart(cur.tick), -16), 'Pulled the patterns below up.');   // an empty spot: close the gap, 16 ticks at most
        break;
      case 'Insert': {   // Shift: by one tick
        const by = e.shiftKey ? 1 : 16;
        act('push down', editor.shift(li, rowStart(cur.tick), by), `Pushed the patterns from here down ${by} tick${by === 1 ? '' : 's'}.`);
        break;
      }
      case 'm': {   // start a mute here; again further down to unmute. (Alt+M, in main.js, silences the whole lane.)
        if (e.shiftKey) { used = false; break; }
        const row = rowStart(cur.tick);
        if (!editor.toggleMute(li, row)) { message = "Can't mute here."; break; }
        const l = lane();
        message = !l.mutes.includes(row) ? 'Mute marker removed.' : l.mask[row] ? `${l.id} muted from here.` : `${l.id} plays again from here.`;
        break;
      }
      case 'o': noteOffMark(); break;   // the same as Ctrl+1, which some browsers keep for switching tabs
      case 'k': act('colour', editor.color(li, t, e.shiftKey ? -1 : 1), 'Pattern colour changed.'); break;   // Shift+K steps back
      case 'w':
        if (e.shiftKey) message = editor.restoreWaypoint() ? 'Restored the waypoint.' : 'No waypoint set.';
        else { editor.setWaypoint(); message = 'Waypoint set.'; }
        break;
      default:
        if (/^[0-9a-f]$/.test(k)) {
          typed += k.toUpperCase();
          if (typed.length === 2) { place(parseInt(typed, 16)); typed = ''; }
        } else used = false;
    }
    if (used) e.preventDefault();
    if (onMove && (cur.lane !== li || cur.tick !== before)) onMove(cur.lane, cur.tick);   // keep the grid in step
  });

  // The patterns of a lane as blocks: where each starts and ends, and how many patterns lie under it.
  // A pattern placed over another is drawn inset from the right by one step for each pattern under it,
  // so its name stays at the same x and the one below still shows at the edge.
  const layout = l => l.placements.map((pl, i) => {
    const end = pl.start + Math.min(pl.length, l.patterns[pl.puid].length);
    return { pl, i, start: pl.start, end };
  }).map((e, _, all) => ({ ...e, depth: all.filter(o => o.start < e.start && o.end > e.start).length }))
    .sort((a, b) => a.start - b.start || a.i - b.i);

  const colourOf = pat => {
    const c = pat.color;
    if (Number.isInteger(c) && c >= 0 && c < 16) return { cls: `c${c}`, style: '' };
    if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) return { cls: '', style: c };
    return { cls: `p${pat.index % 6}`, style: '' };
  };

  const playline = createPlayline(el), looplines = createLoopLines(el), minimap = createMinimap(el);
  const overview = createOverview({
    host: el.parentNode, grid: el, colourOf,
    canJump: () => !!lanes && !(follow() && !paused && Atomics.load(transport, 1) === 1),
    onJump: tick => { top = firstRowFor(tick, CELL, rowCount, Math.ceil(len / CELL)); scrolledFor = `${cur.lane},${cur.tick}`; draw(); },   // scrolls like the wheel: the cursor stays where it is
  });
  // Holding Shift shows the name of the pattern under the mouse (or under the caret, with the mouse away from the view) on a dark
  // label at the top of that pattern; letting go hides it. (Shift alone does nothing else in this view; the cells show only their
  // numbers unless pattern names are on.) One element, moved about, so hovering never redraws the view.
  const tag = typeof document !== 'undefined' ? Object.assign(document.createElement('div'), { className: 'pname' }) : null;
  let hover = null, inside = false, shift = false;   // hover: the cell the mouse is over, { lane, tick }; inside: the mouse is in the view
  const updateTag = () => {
    if (!tag || !lanes || !el.children || !el.appendChild) return;
    const at = !shift || config.get('seqNames') ? null : inside ? hover : { lane: cur.lane, tick: cur.tick };
    const lane = at && lanes[at.lane], pl = lane && placementAt(lane, at.tick), pat = pl && lane.patterns[pl.puid];
    const rowEl = pat ? el.children[Math.max(Math.floor(pl.start / CELL), top) - top + 1] : null;   // the pattern's first row, or the top of the view if it starts above it
    const cell = rowEl?.classList?.contains('r') ? rowEl.querySelectorAll('.cell')[at.lane] : null;
    if (!cell) { tag.remove(); return; }
    if (tag.parentNode !== el) el.appendChild(tag);
    tag.textContent = `${hex2(pat.index)} ${pat.name}`;
    tag.style.left = `${cell.offsetLeft}px`;
    tag.style.top = `${rowEl.offsetTop}px`;
  };
  const setShift = on => { if (on !== shift) { shift = on; updateTag(); } };
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', e => { if (e.key === 'Shift') setShift(true); });
    document.addEventListener('keyup', e => { if (e.key === 'Shift') setShift(false); });
    globalThis.addEventListener?.('blur', () => setShift(false));
  }
  el.addEventListener('mousemove', e => { inside = true; shift = e.shiftKey; const at = pointed(e); if (at?.lane !== hover?.lane || at?.tick !== hover?.tick || tag?.parentNode !== (shift ? el : null)) { hover = at; updateTag(); } });
  el.addEventListener('mouseleave', () => { inside = false; hover = null; updateTag(); });
  const curves = createCurveView({
    el, lanes: () => lanes, top: () => top, CELL: () => CELL, len: () => len, get editor() { return editor; },
    say: m => { message = m; statusEl.textContent = m; }, shape: li => onShape(li), menu: (e, items) => showContextMenu(e, items),
  });
  let lineMode = config.get('playhead') === 'line';
  config.onChange(k => { if (k === 'playhead') { lineMode = config.get('playhead') === 'line'; draw(); } });
  let top = 0;                  // the first row on screen
  // The wheel scrolls the rows without moving the cursor; the view follows the cursor again as soon as it moves.
  let wheelAcc = 0, scrolledFor = null, zoomAt = null;
  el.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey) {   // Ctrl+wheel: the size of a row (a bar, half a bar, a beat), one step for each notch
      const now = performance.now();
      if (lanes && e.deltaY !== 0 && now - (zoomAt ?? 0) > 120) { zoomAt = now; zoomRows(e.deltaY < 0 ? 1 : -1); draw(); }
      return;
    }
    if (!lanes || e.deltaY === 0 || (follow() && !paused && Atomics.load(transport, 1) === 1)) return;
    wheelAcc += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    const step = Math.trunc(wheelAcc / 25);   // a notch of a mouse wheel is about four rows
    if (!step) return;
    wheelAcc -= step * 25;
    top = Math.max(0, Math.min(top + step, Math.ceil(len / CELL) - rowCount));
    scrolledFor = `${cur.lane},${cur.tick}`;
    draw();
  }, { passive: false });
  let lastList = '';
  let rowCount = ROWS.normal;   // how many rows are shown; the drag bar under the view changes it
  let painted = '';   // the markup last shown
  // The lane columns are boxes, and 14 characters is not a whole number of pixels, so their edges would fall between pixels and
  // some of the outlines would be drawn two pixels thick. The widths are set in whole device pixels instead (the --cw, --cwn and
  // --gw variables, which the style sheet uses), measured again when the font or the screen's pixel ratio changes.
  let snapped = '';
  const snapColumns = () => {
    if (typeof document === 'undefined' || !el.parentNode || typeof getComputedStyle !== 'function') return;
    const dpr = globalThis.devicePixelRatio || 1, key = `${dpr}|${getComputedStyle(el).font}`;
    if (key === snapped) return;
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
    probe.textContent = 'M'.repeat(100);
    el.appendChild(probe);
    const ch = probe.getBoundingClientRect().width / 100;
    probe.remove();
    if (!(ch > 0)) return;   // not on screen yet: try again at the next draw
    const px = chars => `${Math.round(chars * ch * dpr) / dpr}px`;
    el.style.setProperty('--cw', px(COLW));
    el.style.setProperty('--cwn', px(COLW / 2));
    el.style.setProperty('--gw', px(6));
    snapped = key;
  };

  const draw = () => {
    if (!lanes) return;
    const playing = Atomics.load(transport, 1) === 1, playTick = Atomics.load(transport, 0);
    // Following the song: the cursor goes with the playing row, which stays in the middle of the view while the rows scroll.
    if (!(follow() && playing)) { if (performance.now() > parkUntil) { paused = false; lastAuto = null; } }   // (a song that is just starting again keeps a parked cursor)
    else if (!paused && lastAuto !== null && cur.tick !== lastAuto && config.get('followRoam')) { paused = true; message = 'Follow paused while you move around: F9 follows again.'; }
    const following = follow() && playing && !paused, nowRow = following ? Math.floor(Math.min(len - 1, playTick) / CELL) : -1;
    if (following) { cur.tick = nowRow * CELL; lastAuto = cur.tick; sel = null; typed = ''; }
    const curRow = Math.floor(cur.tick / CELL), rows = Math.max(Math.ceil(len / CELL), curRow + 1);   // (rows past the song's end show while the caret is on one)
    if (following) top = nowRow - (rowCount >> 1);
    else {
      if (scrolledFor !== `${cur.lane},${cur.tick}`) scrolledFor = null;
      if (!scrolledFor && (curRow < top || curRow >= top + rowCount)) top = curRow - Math.min(8, rowCount >> 2);   // only scroll when the cursor leaves the window
    }
    top = Math.max(0, Math.min(top, rows - rowCount));
    const picked = sel ? block() : null;
    const blocks = lanes.map(layout);
    snapColumns();
    const row = (text, cls = '') => `<div class="r${cls}">${text}</div>`;
    // the tick numbers: every four bars a subtle shade, a darker one every sixteen
    if (syncCell()) top = 0;   // the bar changed under us: the row size follows it
    const bar = barTicks(), num = t => { const s = String(t).padStart(4, '0'); return t % (bar * 4) ? `${s} ` : `<span class="gn ${t % (bar * 16) ? 'g2' : 'g1'}">${s} </span>`; };
    const lines = [row(`<span class="sg">      </span>${lanes.map((l, li) => {
      const w = colw(l), mark = headMark(l), head = `${li === cur.lane ? '>' : ' '}${esc(l.id.slice(0, w - (mark === ' ' ? 1 : 3)).padEnd(w - 1 - (mark === ' ' ? 0 : 2)))}${mark === ' ' ? '' : ` ${mark}`}`;
      const dim = dimFilter(dimLevel(l));
      const text = l.silenced ? `<span class="silenced">${head}</span>` : dim ? `<span style="${dim}">${head}</span>` : head;
      return `<span class="hc${w < COLW ? ' nr' : ''}">${text}</span>`;   // a box as wide as the lane's cells, so the names stay above them
    }).join('')}`, ' hd')];

    for (let r = top; r < Math.min(rows, top + rowCount); r++) {
      const t = r * CELL;
      const cells = lanes.map((l, li) => {
        const pl = inRow(l, t);
        const raw = (l.mask?.[t] ?? 0) & 3, level = raw === 3 ? 0 : raw, dim = dimFilter(dimLevel(l)), muted = level > 0, flip = (l.mutes ?? []).includes(t), off = (l.offs ?? []).includes(t);
        const isCur = li === cur.lane && r === curRow;
        // the patterns that touch this row, lowest first; each is a rect, inset by the patterns under it
        const layers = blocks[li].filter(e => e.start < t + CELL && e.end > t).map(e => {
          const { cls, style } = colourOf(l.patterns[e.pl.puid]);
          const edges = `${e.start >= t ? ' st' : ''}${e.end <= t + CELL && !blocks[li].some(o => o.start === e.end) ? ' en' : ''}`;
          // a pattern that starts or ends between two rows is drawn that far into the row, not rounded to the row's edge
          const top = e.start > t ? `;top:${((e.start - t) / CELL * 100).toFixed(2)}%` : '', bottom = e.end < t + CELL ? `;bottom:${((t + CELL - e.end) / CELL * 100).toFixed(2)}%` : '';
          const css = `right:${Math.min(e.depth, 4) * INSET}px${top}${bottom}${style ? `;--c:${style}` : ''}`;
          return `<i class="L${cls ? ` ${cls}` : ''}${edges}" style="${css}"></i>`;
        }).join('');
        const w = colw(l);
        let text = ' '.repeat(w);   // a muted row is shown by the hatch (css .muted), not by drawn dots
        if (pl) {
          const pat = l.patterns[pl.puid];
          text = (pl.start >= t ? (config.get('seqNames') ? `${hex2(pat.index)} ${pat.name}` : hex2(pat.index)) : '').slice(0, w).padEnd(w);
          if (pl.more) text = `${text.slice(0, w - 1)}+`;
        }
        // a mute marker is an icon at the cell's right: a crossed speaker where the lane goes quiet, a play triangle where it
        // comes back; a note-off marker is two bars. At the right, so a pattern's name in the row still shows.
        const icons = [off && 'off', flip && (muted ? 'mute' : 'play')].filter(Boolean);
        const room = w - icons.length * 2 - 1;   // each icon takes two characters; the cell's last one is hidden by the text's left padding
        if (icons.length) text = (pl && pl.start >= t ? text.slice(0, room - 1).trimEnd() : '').padEnd(room);
        const classes = ['cell', w < COLW && 'nr', l.instrument === SHADER && 'shd', level === 2 ? 'silenced' : muted && 'muted', isCur && 'cur', picked && li >= picked.l0 && li <= picked.l1 && t >= picked.t0 && t <= picked.t1 && 'sel'].filter(Boolean).join(' ');
        let inner = esc(text);
        if (icons.length) inner = `${esc(text)}${icons.map(markIcon).join('')} `;
        return `<span class="${classes}"${dim ? ` style="${dim}"` : ''}>${layers}${isCur ? '<i class="cb"></i>' : ''}<span class="t">${inner}</span></span>`;
      });
      lines.push(row(`<span class="sg">${playing && playTick >= t && playTick < t + CELL && !lineMode ? '>' : ' '}${num(t)}</span>${cells.join('')}`, `${r === nowRow ? ' now' : ''}${t > 0 && t % 256 === 0 ? ' k512' : ''}${t >= len ? ' beyond' : ''}`));   // a faint line over every 256th tick
    }

    // the rect is always rowCount rows tall, so the drag bar works even when the song has fewer rows
    for (let r = Math.min(rows, top + rowCount) - top; r < rowCount; r++) lines.push(row(''));
    const trail = undoTrailHtml(editor);
    if (undoEl) { if (undoEl.innerHTML !== trail) undoEl.innerHTML = trail; }   // the trail has a row of its own above the status bar
    else { lines.push(row('')); lines.push(row(trail)); }
    const html = lines.join('');
    if (html !== painted) { el.innerHTML = html; painted = html; }   // unchanged: leave the page alone
    overview.paint(config.get('seqOverview') ? { lanes, len, first: top, last: Math.min(rows, top + rowCount), cell: CELL, loop: song?.loop ?? null, cursor: cur, playTick: playing ? playTick : null, rowCount, rows } : { lanes: [], len, first: 0, last: 0, cell: CELL, cursor: cur, playTick: null, rowCount, rows });
    const head = el.firstElementChild, stop = overview.edge?.() || undefined;   // the strip has its own playhead and loop band: the lines end at its left border
    if (lineMode && playing && head && playTick / CELL >= top && playTick / CELL < Math.min(rows, top + rowCount)) {
      playline.show(head.offsetTop + head.offsetHeight * (1 + playTick / CELL - top), 0, stop);
    } else playline.show(null);
    {
      const lp = song.loop, yOf = t => head && t / CELL >= top && t / CELL <= Math.min(rows, top + rowCount) ? head.offsetTop + head.offsetHeight * (1 + t / CELL - top) : null;
      looplines.show(lp ? [yOf(lp.start), yOf(lp.end)] : null, !!lp?.off, stop);
    }
    curves.paint();

    updateTag();
    if (config.get('minimapOn')) minimap.paint({ lanes, first: top, last: Math.min(rows, top + rowCount), CELL, html, opts: { lengths: config.get('minimapLengths'), caps: config.get('minimapCaps'), params: config.get('minimapParams') } });
    else minimap.hide();

    const owner = here();
    const ownerPat = owner ? lane().patterns[owner.puid] : null;
    statusEl.textContent = [
      `lane ${cur.lane + 1}/${lanes.length} ${lane().id}`, `row ${curRow}/${rows - 1}`, `tick ${editTick()}`,
      ownerPat ? `${hex2(ownerPat.index)} "${ownerPat.name}" used ${lane().placements.filter(p => p.puid === owner.puid).length}x in this lane` : 'no pattern',
      lane().silenced ? 'silenced' : lane().soloMuted ? 'quiet: another lane is soloed' : lane().solo ? 'solo' : (lane().mask?.[rowStart(cur.tick)] & 3) && 'muted',
      shownCurve(lane()) && `curve ${(lane().targets ?? []).find(t => t.id === shownCurve(lane()).target)?.label ?? shownCurve(lane()).target}${shownCurve(lane()).on === false ? ' (off)' : ''}`,
      picked && `selected ${picked.l1 - picked.l0 + 1}x${(picked.t1 - picked.t0) / CELL + 1}`, typed && `typing ${typed}`, message,
    ].filter(Boolean).join(' · ');
    if (listEl) {
      // The patterns of this lane: colour, two-digit shortcut, name and length; the one under the cursor is marked.
      const html = `<div class="ph"><span>${esc(lane().id)}: ${Object.keys(lane().patterns).length} patterns</span><span>len</span></div>${
        Object.entries(lane().patterns).sort((a, b) => a[1].index - b[1].index).map(([puid, p]) => {
          const { cls, style } = colourOf(p);
          return `<div class="pi${owner && owner.puid === puid ? ' here' : ''}${puid === listPick() ? ' pick' : ''}" data-puid="${esc(puid)}"><span class="sw${cls ? ` ${cls}` : ''}"${style ? ` style="background:${style}"` : ''}> </span><span>${hex2(p.index)}</span><span class="pn">${esc(p.name)}</span><span class="pl" title="Double-click to set the length: the pattern and every placement that plays it whole (Shift + / - steps it by 16)">${p.length}</span></div>`;
        }).join('') || '<div class="pi">none yet</div>'}`;
      if (html !== lastList) { lastList = html; listEl.innerHTML = html; }
      if (pickMoved) { pickMoved = false; listEl.querySelector?.('.pick')?.scrollIntoView?.({ block: 'nearest' }); }
    }
  };

  // The pattern list's length: a double-click on a pattern's length opens a small box over it; Enter sets the pattern (and its placements)
  // to that many rows, Esc leaves it.
  listEl?.addEventListener?.('dblclick', e => {
    const cell = e.target.closest?.('.pl'), row = cell?.closest('.pi');
    const puid = row?.dataset.puid, li = cur.lane;
    if (!puid || !lane().patterns[puid]) return;
    const box = Object.assign(document.createElement('input'), { className: 'rename-box', value: String(lane().patterns[puid].rows.length), inputMode: 'numeric' });
    const r = cell.getBoundingClientRect();
    Object.assign(box.style, { left: `${r.right - 64}px`, top: `${r.top - 3}px`, width: '64px' });
    let done = false;
    const close = () => { if (done) return; done = true; box.remove(); el.focus(); };
    box.addEventListener('keydown', ev => {
      ev.stopPropagation();
      if (ev.key === 'Escape') { ev.preventDefault(); close(); }
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      const rows = Math.max(1, Math.min(4096, Math.round(Number(box.value))));
      close();
      if (Number.isFinite(rows) && act('set the length', editor.patternLength(li, puid, rows), `Pattern is ${rows} rows, with all its placements.`)) draw();
      else draw();
    });
    box.addEventListener('blur', close);
    document.body.append(box);
    box.select();
  });

  const goto = (laneIdx, tick) => { cur.lane = laneIdx; cur.tick = rowStart(tick); typed = ''; sel = null; };
  const setRows = n => { rowCount = Math.max(ROWS.min, Math.min(ROWS.max, Math.round(n))); draw(); return rowCount; };
  // What the command console calls here: only the placement under the cursor can be cloned.
  const commands = {
    clone: () => { act('clone', editor.clone(cur.lane, editTick()), 'Cloned: this placement now has its own copy.'); draw(); return message; },
  };
  return { commands, draw, load, goto, setRows, resume() { const was = paused; paused = false; lastAuto = null; return was; }, parked: () => paused, park() { paused = true; lastAuto = null; parkUntil = performance.now() + 2000; }, say: m => { message = m; }, setLength: n => { len = n; }, get rows() { return rowCount; }, get lane() { return cur.lane; }, get tick() { return cur.tick; } };
}
