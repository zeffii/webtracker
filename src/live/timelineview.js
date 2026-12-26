// Draws a clip's timeline (timeline.js) under the code of a code lane: bars from left to right, a row for each track, and while the
// song plays a thin line where it is, the blocks sounding now at full strength. Pointing at a block says what it is.
import { timeline, rowHeights, describe } from './timeline.js';

const HEAD = 15, LABEL = 58, GAP = 4;   // the bar numbers' line, the track names' column, the space between rows

export function createTimelineView() {
  const canvas = document.createElement('canvas');
  canvas.className = 'lv-time';
  let rows = [], ticks = 1, barTicks = 1, beatTicks = 1, heights = [], playhead = null, shown = '';

  // clip: { steps, tracks } as compiled; room: the most pixels the rows may take. Returns the height it needs (0: nothing to show).
  function set(clip, { ticks: t, barTicks: bar, beatTicks: beat, room }) {
    rows = timeline(clip).rows; ticks = t; barTicks = bar; beatTicks = beat;
    heights = rowHeights(rows, room);
    const height = rows.length ? Math.ceil(HEAD + heights.reduce((a, h) => a + h + GAP, 0)) : 0;
    canvas.hidden = !height;
    canvas.style.height = `${height}px`;
    shown = '';
    draw();
    return height;
  }
  const xOf = tick => LABEL + (tick / ticks) * (canvas.clientWidth - LABEL - 2);

  // Where a note's block lies in its row: { y, h } from the row's top.
  function place(row, note, h) {
    const names = row.chords ? h * 0.7 / 3.7 : 0;   // (the chords' names have the top of the row)
    if (row.lo === row.hi) return { y: names, h: h - names };
    const each = (h - names) / (row.hi - row.lo + 1), tall = Math.max(4, each);
    return { y: names + (row.hi - note) / (row.hi - row.lo) * (h - names - tall), h: tall };
  }

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = window.devicePixelRatio || 1;
    const key = `${w} ${h} ${dpr} ${playhead}`;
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
      if (b % every === 0) g.fillText(String(b), xOf(b * barTicks) + 2, HEAD / 2);
    }
    let y = HEAD;
    rows.forEach((row, i) => {
      const rh = heights[i];
      g.fillStyle = fg;
      g.globalAlpha = 0.06; g.fillRect(LABEL, y, w - LABEL - 2, rh);
      g.globalAlpha = row.muted ? 0.35 : 0.75;
      g.save(); g.beginPath(); g.rect(0, y, LABEL - 4, rh); g.clip(); g.fillText(row.label, 2, y + Math.min(rh / 2, 9)); g.restore();
      y += rh + GAP;
    });
    if (beatWidth > 7) { g.globalAlpha = 0.09; for (let t = 0; t < ticks; t += beatTicks) g.fillRect(Math.round(xOf(t)), HEAD, 1, h - HEAD - GAP); }
    g.globalAlpha = 0.3;
    for (let b = 0; b <= bars; b++) g.fillRect(Math.round(xOf(b * barTicks)), HEAD - 4, 1, h - HEAD - GAP + 4);
    y = HEAD;
    rows.forEach((row, i) => {
      const rh = heights[i];
      let last = '';
      for (const b of row.blocks) {
        const x = xOf(b.at), bw = Math.max(2, xOf(b.end) - x - 1), on = playhead !== null && b.at <= playhead && playhead < b.end;
        g.fillStyle = b.colour;
        if (row.chords && b.chord) { g.globalAlpha = on ? 0.4 : 0.2; g.fillRect(x, y, bw, rh); }   // the whole chord as one block, its notes over it
        g.globalAlpha = on ? 1 : 0.35 + 0.4 * b.vel;
        for (const n of b.notes) { const p = place(row, n, rh); g.fillRect(x, y + p.y, bw, Math.max(2, p.h - 1)); }
        if (row.chords && b.chord !== last && bw > 12) {   // a chord's name, where it changes
          g.save(); g.beginPath(); g.rect(x, y, bw, rh); g.clip();
          g.globalAlpha = 0.9; g.fillStyle = fg; g.fillText(b.chord, x + 2, y + rh * 0.35 / 3.7 + 0.5); g.restore();
        }
        last = b.chord;
      }
      y += rh + GAP;
    });
    if (playhead !== null) { g.globalAlpha = 1; g.fillStyle = css.getPropertyValue('--rec').trim() || '#e05050'; g.fillRect(xOf(playhead), HEAD - 4, 1, h - HEAD - GAP + 4); }
    g.globalAlpha = 1;
  }

  // The block under a place on the canvas: { row, block }, or null.
  function at(px, py) {
    let y = HEAD;
    for (let i = 0; i < rows.length; i++) {
      if (py >= y && py < y + heights[i]) {
        const tick = (px - LABEL) / (canvas.clientWidth - LABEL - 2) * ticks;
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
    const hit = at(e.offsetX, e.offsetY);
    canvas.title = hit ? describe(hit.row, hit.block, { barTicks, beatTicks }) : '';
  });
  new ResizeObserver(() => { shown = ''; draw(); }).observe(canvas);

  return { el: canvas, set, draw, play(tick) { playhead = tick; draw(); } };
}
