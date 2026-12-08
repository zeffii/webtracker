// The code lane editor: beside the pattern grid while the caret is in a code lane, showing the clip under the caret. The code is
// coloured by track, and while the song plays the steps sounding now are lit. Ctrl+Enter applies the code (the lane plays it
// from then on), Esc goes back to the grid; a mistake keeps the last code that worked playing, and its line is marked.
import { highlightLive } from './highlight.js';

// options:
//   context(): { lane, clip, puid, placement } for the caret, or null when the caret is not in a code lane
//   compile(code, clip): what the lane makes of the code ({ steps, tracks, error, problems })
//   apply(lane, puid, code): the code is taken (the caller sends the lane to the engine and marks the song changed)
//   insert(): puts a clip under the caret (Enter on an empty place); returns whether it did
//   playTick(): the tick sounding now (with its fraction), or null when the song is stopped
//   back(): focus the grid again
export function createLivePanel({ host, context, compile, apply, insert = () => false, playTick, back }) {
  const root = document.createElement('div');
  root.id = 'live-panel';
  root.hidden = true;
  root.innerHTML = `<div class="lv-head"><span class="lv-title"></span><span class="lv-state"></span></div>
    <div class="lv-box"><pre class="lv-hl" aria-hidden="true"></pre><textarea class="lv-ta" spellcheck="false" wrap="off" autocapitalize="off" autocomplete="off" aria-label="Code of the clip"></textarea></div>
    <div class="lv-msg" aria-live="polite"></div>
    <div class="lv-keys"><kbd>Ctrl</kbd> <kbd>Enter</kbd> apply &nbsp; <kbd>Esc</kbd> grid &nbsp; <kbd>Enter</kbd> in the grid: edit the clip <span class="lv-help" title="One cycle is one bar. Each const that holds a pattern with a machine is a track: s(&quot;kick*4&quot;) plays the machine kick, note(&quot;c2 eb2&quot;).sound(&quot;bass&quot;) notes on bass, chord(&quot;&lt;F#3:m7 D3:maj7&gt;&quot;) chords. Strings: ~ rest, [a b] one step, &lt;a b&gt; one per cycle, *2 /2, (3,8) Euclidean, ? sometimes, @2 wider, !2 twice. Then .gain .velocity .gate .transpose .slow .fast .rev .every(4, fast(2)) .during(&quot;4-12&quot;) .swing .humanize .arp(8, &quot;updown&quot;), and any parameter of the machine by name: .cutoff(800), .p(&quot;filt1.cutoff&quot;, saw.range(200, 2000).slow(8)). A name starting with _ mutes the track.">(?)</span></div>`;
  host.append(root);
  const ta = root.querySelector('.lv-ta'), hl = root.querySelector('.lv-hl'), title = root.querySelector('.lv-title'), state = root.querySelector('.lv-state'), msg = root.querySelector('.lv-msg');

  let ctx = null, result = null, litKey = '', raf = 0;

  const applied = () => (ctx?.clip ? ctx.clip.code ?? '' : '');
  const clean = () => ctx?.clip && ta.value === applied();
  function paint(active = []) {
    const tracks = clean() ? (result?.error && ctx.clip.lastGood !== undefined ? compile(ctx.clip.lastGood, ctx.clip).tracks : result?.tracks ?? []) : [];
    hl.innerHTML = highlightLive(ta.value, { tracks, active: clean() ? active : [], errorLine: clean() ? result?.error?.line ?? null : null });
    hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft;
  }
  function report() {
    if (!ctx?.clip) { state.textContent = ''; msg.textContent = ''; return; }
    state.textContent = clean() ? '' : 'edited · Ctrl+Enter applies';
    state.classList.toggle('lv-dirty', !clean());
    if (result?.error) msg.textContent = `${result.error.line ? `line ${result.error.line}: ` : ''}${result.error.message}${ctx.clip.lastGood !== undefined ? ' (the last code that worked keeps playing)' : ''}`;
    else if (result?.problems?.length) msg.textContent = result.problems.map(p => `${p.track}: ${p.message}`).join(' · ');
    else msg.textContent = result ? `${result.tracks.length} track${result.tracks.length === 1 ? '' : 's'}` : '';
    msg.classList.toggle('lv-bad', !!(result?.error || result?.problems?.length));
  }
  function recompile() { result = ctx?.clip ? compile(applied(), ctx.clip) : null; }

  // Follows the caret: the clip under it, or a word on what Enter does.
  function follow() {
    const next = context();
    if (!next) { hide(); return; }
    const same = ctx && next.lane === ctx.lane && next.puid === ctx.puid;
    ctx = next;
    root.hidden = false;
    if (!ctx.clip) {
      title.textContent = `${ctx.lane.id} · no clip here`;
      if (document.activeElement !== ta) ta.value = '';
      ta.disabled = true;
      result = null;
      msg.textContent = 'Enter in the grid puts a clip here.';
      state.textContent = '';
      paint();
      return;
    }
    ta.disabled = false;
    title.textContent = `${ctx.lane.id} · ${ctx.clip.name}`;
    if (!same || document.activeElement !== ta) ta.value = applied();
    recompile();
    report();
    paint();
    loop();
  }
  function hide() { ctx = null; root.hidden = true; cancelAnimationFrame(raf); raf = 0; }

  // While playing: the steps sounding now in the clip shown, lit.
  function loop() {
    cancelAnimationFrame(raf);
    const step = () => {
      raf = 0;
      if (root.hidden || !ctx?.clip) return;
      const t = playTick(), pl = ctx.placement;
      let active = [];
      if (t !== null && pl && t >= pl.start && t < pl.start + pl.length && result?.steps) {
        const rel = t - pl.start;
        active = result.steps.filter(s => s.at <= rel + 1e-6 && rel < s.end).flatMap(s => s.locs.map(([a, b]) => [a, b, s.track]));
      }
      const key = active.map(a => a.join(',')).join(' ');
      if (key !== litKey) { litKey = key; paint(active); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function take() {
    if (!ctx?.clip) return;
    apply(ctx.lane, ctx.puid, ta.value);
    recompile();
    if (!result.error) ctx.clip.lastGood = ta.value;
    report();
    litKey = '';
    paint();
  }

  ta.addEventListener('input', () => { report(); paint(); });
  ta.addEventListener('scroll', () => { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; });
  ta.addEventListener('keydown', e => {
    if (!/^F\d+$/.test(e.key)) e.stopPropagation();   // the keys belong to the code while it is being edited (F5 to F8 still play and stop)
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); take(); return; }
    if (e.key === 'Escape') { e.preventDefault(); back(); return; }
    if (e.key === 'Tab') {   // two spaces (Shift+Tab takes two away at the start of the line)
      e.preventDefault();
      const { selectionStart: a, value: v } = ta, lineStart = v.lastIndexOf('\n', a - 1) + 1;
      if (e.shiftKey) { if (v.slice(lineStart, lineStart + 2) === '  ') { ta.setRangeText('', lineStart, lineStart + 2, 'end'); ta.selectionStart = ta.selectionEnd = Math.max(lineStart, a - 2); } }
      else ta.setRangeText('  ', a, ta.selectionEnd, 'end');
      report(); paint();
    }
  });

  return {
    follow,
    hide,
    get shown() { return !root.hidden; },
    get editing() { return document.activeElement === ta; },
    // Enter in the grid on a code lane: edit the clip under the caret (one is put there first when there is none).
    edit() {
      if (!ctx) return false;
      if (!ctx.clip) { if (!insert()) return false; follow(); }
      if (!ctx?.clip) return false;
      ta.focus();
      return true;
    },
    refresh() { if (ctx) { recompile(); report(); litKey = ''; paint(); } },
  };
}
