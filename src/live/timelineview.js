// Draws a clip's timeline (timeline.js) under the code of a code lane: bars from left to right, a row for each track and for each parameter
// that moves, and while the song plays a thin line where it is, the blocks sounding now at full strength. The blocks that the step under the
// text caret makes are outlined. Pointing at a block or a curve says what it is. The tutorial draws its examples with it too.
import { timeline, rowHeights, curveLine, describe, describeCurve, tidyValue } from './timeline.js';

const HEAD = 15, LABEL = 58, GAP = 4;   // the bar numbers' line, the track names' column, the space between rows

//   plain: without the bar numbers, and with the tracks' names only where there are several rows
//   zoomed: as big as the text around it (otherwise its own small size), and each note with a firm edge where it starts
export function createTimelineView({ plain = false, zoomed = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lv-time';
  let rows = [], ticks = 1, barTicks = 1, beatTicks = 1, heights = [], playhead = null, caret = null, shown = '';
  const ZOOM_1 = 12;   // the text size, in pixels, at which a zoomed picture has the usual size
  const zoom = () => (zoomed ? parseFloat(getComputedStyle(canvas).fontSize) / ZOOM_1 : 1);
  // (everything below is in unzoomed pixels)
  const head = plain ? 3 : HEAD, label = () => (plain && rows.length < 2 ? 0 : LABEL), width = () => canvas.clientWidth / zoom();

  // clip: { steps, tracks, events } as compiled; room: the most pixels the rows may take. Returns the height it needs (0: nothing to show).
  const set = (clip, size) => setRows(timeline(clip).rows, size);
  function setRows(made, { ticks: t, barTicks: bar, beatTicks: beat, room }) {
    rows = made; ticks = t; barTicks = bar; beatTicks = beat;
    heights = rowHeights(rows, room);
    const height = rows.length ? Math.ceil(head + heights.reduce((a, h) => a + h + GAP, 0)) : 0;
    canvas.hidden = !height;
    canvas.style.height = zoomed ? `${height / ZOOM_1}em` : `${height}px`;
    shown = '';
    draw();
    return height;
  }
  const xOf = tick => label() + (tick / ticks) * (width() - label() - 2);

  // Where a note's block lies in its row: { y, h } from the row's top.
  function place(row, note, h) {
    const names = row.chords ? h * 0.7 / 3.7 : 0;   // (the chords' names have the top of the row)
    if (row.lo === row.hi) return { y: names, h: h - names };
    const each = (h - names) / (row.hi - row.lo + 1), tall = Math.max(4, each);
    return { y: names + (row.hi - note) / (row.hi - row.lo) * (h - names - tall), h: tall };
  }

  function draw() {
    const z = zoom(), w = canvas.clientWidth / z, h = canvas.clientHeight / z, dpr = (window.devicePixelRatio || 1) * z;
    const key = `${w} ${h} ${dpr} ${playhead} ${caret}`;
    if (!w || !h || key === shown) return;
    shown = key;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d'), css = getComputedStyle(canvas), fg = css.color;
    g.scale(dpr, dpr);
    g.font = `10px ${css.fontFamily}`;
    g.textBaseline = 'middle';
    const bars = ticks / barTicks, barWidth = xOf(barTicks) - xOf(0), beatWidth = xOf(beatTicks) - xOf(0);
    const every = Math.max(1, Math.ceil(18 / barWidth));   // (bar numbers no closer than they can be read)
    g.fillStyle = fg;
    for (let b = 0; b < bars; b++) {
      g.globalAlpha = 0.6;
      if (!plain && b % every === 0) g.fillText(String(b), xOf(b * barTicks) + 2, head / 2);
    }
    let y = head;
    rows.forEach((row, i) => {
      const rh = heights[i];
      g.fillStyle = fg;
      g.globalAlpha = 0.06; g.fillRect(label(), y, w - label() - 2, rh);
      g.globalAlpha = row.muted ? 0.35 : 0.75;
      g.save(); g.beginPath(); g.rect(0, y, Math.max(0, label() - 4), rh); g.clip(); 
      if (row.points && rh >= 19) {   // a curve's name, and under it the values it moves between
        g.fillText(row.label, 2, y + 6);
        g.globalAlpha = 0.5; g.font = `9px ${css.fontFamily}`; g.fillText(`${tidyValue(row.lo)}-${tidyValue(row.hi)}`, 2, y + 16); g.font = `10px ${css.fontFamily}`;
      } else g.fillText(row.label, 2, y + Math.min(rh / 2, 9));
      g.restore();
      y += rh + GAP;
    });
    if (beatWidth > 7) { g.globalAlpha = 0.09; for (let t = 0; t < ticks; t += beatTicks) g.fillRect(Math.round(xOf(t)), head, 1, h - head - GAP); }
    g.globalAlpha = 0.3;
    for (let b = 0; b <= bars; b++) g.fillRect(Math.round(xOf(b * barTicks)), Math.max(0, head - 4), 1, h - head - GAP + 4);
    y = head;
    rows.forEach((row, i) => {
      const rh = heights[i];
      let last = '';
      if (row.points) drawCurve(g, row, y, rh);
      for (const b of row.blocks) {
        const x = xOf(b.at), bw = Math.max(2, xOf(b.end) - x - 1), on = playhead !== null && b.at <= playhead && playhead < b.end;
        g.fillStyle = b.colour;
        if (row.chords && b.chord) { g.globalAlpha = on ? 0.4 : 0.2; g.fillRect(x, y, bw, rh); }   // the whole chord as one block, its notes over it
        g.globalAlpha = on ? 1 : 0.35 + 0.4 * b.vel;
        for (const n of b.notes) { const p = place(row, n, rh); g.fillRect(x, y + p.y, bw, Math.max(2, p.h - 1)); if (zoomed && bw > 5) { g.save(); g.globalAlpha = 0.35 + 0.65 * b.vel; g.fillRect(x, y + p.y, 2.5, Math.max(2, p.h - 1)); g.restore(); } }
        if (row.chords && b.chord !== last && bw > 12) {   // a chord's name, where it changes
          g.save(); g.beginPath(); g.rect(x, y, bw, rh); g.clip();
          g.globalAlpha = 0.9; g.fillStyle = fg; g.fillText(b.chord, x + 2, y + rh * 0.35 / 3.7 + 0.5); g.restore();
        }
        last = b.chord;
      }
      if (caret !== null) {   // what the step under the caret plays
        g.strokeStyle = fg; g.globalAlpha = 1; g.lineWidth = 1;
        for (const b of row.blocks) {
          if (!b.locs.some(([from, to]) => caret >= from && caret <= to)) continue;
          const x = xOf(b.at), bw = Math.max(2, xOf(b.end) - x - 1);
          for (const n of b.notes) { const p = place(row, n, rh); g.fillStyle = b.colour; g.fillRect(x, y + p.y, bw, Math.max(2, p.h - 1)); g.strokeRect(x - 0.5, y + p.y - 0.5, bw + 1, Math.max(2, p.h - 1) + 1); }
        }
      }
      y += rh + GAP;
    });
    if (playhead !== null) { g.globalAlpha = 1; g.fillStyle = css.getPropertyValue('--rec').trim() || '#e05050'; g.fillRect(xOf(playhead), head - 4, 1, h - head - GAP + 4); }
    g.globalAlpha = 1;
  }

  function drawCurve(g, row, y, h) {
    const line = curveLine(row, ticks), yOf = v => y + 2 + (1 - v) * (h - 4), floor = y + h;
    g.beginPath();
    g.moveTo(xOf(line[0][0]), floor);
    for (const [at, v] of line) g.lineTo(xOf(at), yOf(v));
    g.lineTo(xOf(ticks), floor);
    g.fillStyle = row.colour; g.globalAlpha = 0.18; g.fill();
    g.beginPath();
    line.forEach(([at, v], i) => (i ? g.lineTo(xOf(at), yOf(v)) : g.moveTo(xOf(at), yOf(v))));
    g.strokeStyle = row.colour; g.lineWidth = 1.3; g.globalAlpha = 0.95; g.stroke();
  }

  // What is under a place on the canvas: { row, block } (or { row, tick } on a curve), or null.
  function at(px, py) {
    let y = head;
    for (let i = 0; i < rows.length; i++) {
      if (py >= y && py < y + heights[i]) {
        const tick = (px - label()) / (width() - label() - 2) * ticks;
        if (rows[i].points) return tick >= 0 ? { row: rows[i], tick } : null;
        const under = rows[i].blocks.filter(b => tick >= b.at && tick < b.end);
        const near = under.find(b => b.notes.some(n => { const p = place(rows[i], n, heights[i]); return py - y >= p.y - 1 && py - y <= p.y + p.h + 1; }));
        const block = near ?? under[0];
        return block ? { row: rows[i], block } : null;
      }
      y += heights[i] + GAP;
    }
    return null;
  }
  canvas.addEventListener('mousemove', e => {
    const hit = at(e.offsetX / zoom(), e.offsetY / zoom());
    canvas.title = !hit ? '' : hit.block ? describe(hit.row, hit.block, { barTicks, beatTicks }) : describeCurve(hit.row, hit.tick, { barTicks, beatTicks });
  });
  new ResizeObserver(() => { shown = ''; draw(); }).observe(canvas);
  new MutationObserver(() => { shown = ''; draw(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });   // (another theme, other colours)

  return {
    el: canvas, set, setRows, draw,
    play(tick) { playhead = tick; draw(); },
    // where the text caret is in the code (null: nowhere)
    caret(at) { caret = at; draw(); },
  };
}
