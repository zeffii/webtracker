// The code lane editor: beside the pattern grid while the caret is in a code lane, showing the clip under the caret. The code is
// coloured by track, and while the song plays the steps sounding now are lit. Ctrl+Enter applies the code (the lane plays it
// from then on) and the caret stays in it, Tab or Esc goes back to the grid; a mistake keeps the last code that worked playing, and its line is marked.
// The timeline under the code follows the text as it is typed (the draft), before any of it is applied.
import { isCommentKey, toggleCommentIn } from './comment.js';
import { highlightLive } from './highlight.js';
import { createTimelineView } from './timelineview.js';

// options:
//   context(): { lane, clip, puid, placement } for the caret, or null when the caret is not in a code lane
//   compile(code, clip): what the lane makes of the code ({ steps, tracks, error, problems })
//   apply(lane, puid, code): the code is taken (the caller sends the lane to the engine and marks the song changed)
//   insert(): puts a clip under the caret (Enter on an empty place); returns whether it did
//   playTick(): the tick sounding now (with its fraction), or null when the song is stopped
//   bar(): { barTicks, beatTicks } of the song
//   back(): focus the grid again
//   tutorial(): open or close the tutorial's window
//   config: the settings (codeFontSize: the size of the code's text; codeTimeline: whether the timeline shows)
export function createLivePanel({ host, context, compile, apply, insert = () => false, playTick, bar, back, tutorial, config }) {
  const root = document.createElement('div');
  root.id = 'live-panel';
  root.hidden = true;
  root.innerHTML = `<div class="lv-head"><span class="lv-title"></span><span class="lv-state"></span><button type="button" class="lv-tut" title="How to write this language, with examples to copy">tutorial</button><button type="button" class="lv-tl" title="The notes this code plays, as blocks along the bars">timeline</button></div>
    <div class="lv-box"><pre class="lv-hl" aria-hidden="true"></pre><textarea class="lv-ta" spellcheck="false" wrap="off" autocapitalize="off" autocomplete="off" aria-label="Code of the clip"></textarea></div>
    <div class="lv-msg" aria-live="polite"></div>
    <div class="lv-keys"><kbd>Ctrl</kbd> <kbd>Enter</kbd> apply &nbsp; <kbd>Tab</kbd>, <kbd>Esc</kbd> grid &nbsp; <kbd>Ctrl</kbd> <kbd>+</kbd> <kbd>-</kbd> <kbd>0</kbd> text size &nbsp; <kbd>Ctrl</kbd> <kbd>/</kbd> comment out &nbsp; <kbd>Enter</kbd> in the grid: edit the clip <span class="lv-help" title="One cycle is one bar. Each const that holds a pattern with a machine is a track: s(&quot;kick*4&quot;) plays the machine kick, note(&quot;c2 d#2&quot;).sound(&quot;bass&quot;) notes on bass, chord(&quot;&lt;F#3:m7 D3:maj7&gt;&quot;) chords. Strings: ~ rest, [a b] one step, &lt;a b&gt; one per cycle, *2 /2, (3,8) Euclidean, ? sometimes, @2 wider, !2 twice. Then .at(&quot;4 16 24&quot;) for the ticks to play on, .gain .velocity .hold .dur .transpose .slow .fast .rev .every(4, fast(2)) .during(&quot;4-12&quot;) .swing .humanize .arp(8, &quot;updown&quot;), and any parameter of the machine by name: .cutoff(800), .p(&quot;filt1.cutoff&quot;, saw.range(200, 2000).slow(8)). A name starting with _ mutes the track.">(?)</span></div>`;
  host.append(root);
  const ta = root.querySelector('.lv-ta'), hl = root.querySelector('.lv-hl'), title = root.querySelector('.lv-title'), state = root.querySelector('.lv-state'), msg = root.querySelector('.lv-msg');

  // The timeline under the code: what the clip plays, when it is switched on.
  const time = createTimelineView(), timeButton = root.querySelector('.lv-tl');
  root.querySelector('.lv-box').after(time.el);
  timeButton.addEventListener('mousedown', e => e.preventDefault());   // (the caret stays where it is)
  timeButton.addEventListener('click', () => config.set('codeTimeline', !config.get('codeTimeline')));
  function showTimeline() {
    const on = config.get('codeTimeline'), good = shownResult();
    timeButton.classList.toggle('on', on);
    const height = on && ctx?.clip && good ? time.set(good, { ticks: ctx.clip.rows?.length ?? ctx.clip.length, ...bar(), room: Math.max(80, host.clientHeight * 0.4) }) : 0;
    time.el.hidden = !height;
  }

  const tutorialButton = root.querySelector('.lv-tut');
  tutorialButton.addEventListener('mousedown', e => e.preventDefault());
  tutorialButton.addEventListener('click', tutorial);

  // The code's text size: Ctrl+plus, Ctrl+minus, Ctrl+0 while it is being edited, Ctrl+wheel over it, or the Config tab.
  const SIZE = { min: 8, max: 40, normal: 13 };
  const box = root.querySelector('.lv-box');
  const showSize = () => { box.style.fontSize = `${config.get('codeFontSize')}px`; };
  const setSize = px => config.set('codeFontSize', Math.max(SIZE.min, Math.min(SIZE.max, px)));
  config.onChange(k => { if (k === 'codeFontSize') showSize(); else if (k === 'codeTimeline') showTimeline(); });
  showSize();
  box.addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();   // (the browser does not zoom the page as well)
    setSize(config.get('codeFontSize') + (e.deltaY < 0 ? 1 : -1));
  }, { passive: false });
  // The key's new size, or null when it is not a size key.
  function sizeForKey(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
    if (e.key === '+' || e.key === '=') return config.get('codeFontSize') + 1;
    if (e.key === '-' || e.key === '_') return config.get('codeFontSize') - 1;
    return e.key === '0' ? SIZE.normal : null;
  }

  let ctx = null, result = null, litKey = '', raf = 0;

  // The draft: the text while it differs from the applied code, compiled a moment after each change only to be drawn. While it cannot be
  // read (a bracket still open) the last draft that could stays, and what is wrong is said when the typing pauses.
  const DRAFT_MS = 80, SAY_MS = 700;
  let draft = null, draftSays = '', draftTimer = 0, sayTimer = 0;
  function dropDraft() { clearTimeout(draftTimer); clearTimeout(sayTimer); draft = null; draftSays = ''; }
  function readDraft() {
    clearTimeout(draftTimer); clearTimeout(sayTimer);
    draftSays = '';
    if (clean()) { dropDraft(); showTimeline(); return; }
    draftTimer = setTimeout(() => {
      if (!ctx?.clip || clean()) return;
      const made = compile(ta.value, ctx.clip);
      if (!made.error) { draft = made; showTimeline(); paint(); }
      const wrong = made.error ? `${made.error.line ? `line ${made.error.line}: ` : ''}${made.error.message}` : made.problems.map(p => `${p.track}: ${p.message}`).join(' · ');
      if (wrong) sayTimer = setTimeout(() => { draftSays = wrong; report(); }, SAY_MS);
    }, DRAFT_MS);
  }
  // What the timeline and the colours show: the draft, or else the code that plays.
  function shownResult() {
    if (draft && !clean()) return draft;
    if (!result?.error) return result;
    return ctx?.clip?.lastGood !== undefined ? compile(ctx.clip.lastGood, ctx.clip) : null;
  }

  const applied = () => (ctx?.clip ? ctx.clip.code ?? '' : '');
  const clean = () => ctx?.clip && ta.value === applied();
  function paint(active = []) {
    const tracks = ctx?.clip ? shownResult()?.tracks ?? [] : [];
    hl.innerHTML = highlightLive(ta.value, { tracks, active: clean() ? active : [], errorLine: clean() ? result?.error?.line ?? null : null });
    hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft;
  }
  function report() {
    if (!ctx?.clip) { state.textContent = ''; msg.textContent = ''; return; }
    state.textContent = clean() ? '' : playTick() === null ? 'edited' : 'edited · Ctrl+Enter plays it now';
    state.classList.toggle('lv-dirty', !clean());
    if (!clean()) { msg.textContent = draftSays; msg.classList.remove('lv-bad'); return; }   // (dim: nothing is wrong with what plays)
    if (result?.error) msg.textContent = `${result.error.line ? `line ${result.error.line}: ` : ''}${result.error.message}${ctx.clip.lastGood !== undefined ? ' (the last code that worked keeps playing)' : ''}`;
    else if (result?.problems?.length) msg.textContent = result.problems.map(p => `${p.track}: ${p.message}`).join(' · ');
    else msg.textContent = result ? `${result.tracks.length} track${result.tracks.length === 1 ? '' : 's'}` : '';
    msg.classList.toggle('lv-bad', !!(result?.error || result?.problems?.length));
  }
  function recompile() { result = ctx?.clip ? compile(applied(), ctx.clip) : null; showTimeline(); }

  // Follows the caret: the clip under it, or a word on what Enter does.
  function follow() {
    const next = context();
    if (!next) { hide(); return; }
    const same = ctx && next.lane === ctx.lane && next.puid === ctx.puid;
    if (!same) keep();
    ctx = next;
    root.hidden = false;
    if (!ctx.clip) {
      title.textContent = `${ctx.lane.id} · no clip here`;
      if (document.activeElement !== ta) ta.value = '';
      ta.disabled = true;
      result = null;
      showTimeline();
      msg.textContent = 'Enter in the grid puts a clip here.';
      state.textContent = '';
      paint();
      return;
    }
    ta.disabled = false;
    title.textContent = `${ctx.lane.id} · ${ctx.clip.name}`;
    if (!same || document.activeElement !== ta) { ta.value = applied(); dropDraft(); }
    recompile();
    report();
    paint();
    loop();
  }
  function hide() { keep(); dropDraft(); ctx = null; root.hidden = true; cancelAnimationFrame(raf); raf = 0; }

  // While playing: the steps sounding now in the clip shown, lit.
  function loop() {
    cancelAnimationFrame(raf);
    const step = () => {
      raf = 0;
      if (root.hidden || !ctx?.clip) return;
      const t = playTick(), pl = ctx.placement;
      let active = [];
      time.play(t !== null && pl && t >= pl.start && t < pl.start + pl.length ? t - pl.start : null);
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
    dropDraft();
    recompile();
    if (!result.error) ctx.clip.lastGood = ta.value;
    report();
    litKey = '';
    paint();
  }

  // What was typed is never left out of the song: it is applied as well when the box is left (not when the whole page is), and by the caller
  // when the song starts and when it is saved. With a mistake in it the last code that worked keeps playing, as after Ctrl+Enter.
  function keep() { if (ctx?.clip && !ta.disabled && !clean()) take(); }
  ta.addEventListener('blur', () => { if (document.hasFocus()) keep(); });

  ta.addEventListener('input', () => { readDraft(); report(); paint(); });
  // the step under the caret is marked in the timeline
  const showCaret = () => time.caret(document.activeElement === ta ? ta.selectionStart : null);
  for (const event of ['input', 'keyup', 'mouseup', 'focus', 'blur']) ta.addEventListener(event, showCaret);
  document.addEventListener('selectionchange', () => { if (document.activeElement === ta) showCaret(); });
  ta.addEventListener('scroll', () => { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; });
  ta.addEventListener('keydown', e => {
    if (!/^F\d+$/.test(e.key)) e.stopPropagation();   // the keys belong to the code while it is being edited (F5 to F8 still play and stop)
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); take(); return; }
    if (isCommentKey(e)) { e.preventDefault(); toggleCommentIn(ta); return; }
    const size = sizeForKey(e);
    if (size !== null) { e.preventDefault(); setSize(size); return; }
    if (e.key === 'Escape' || (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey)) { e.preventDefault(); back(); }
  });

  return {
    follow,
    hide,
    keep,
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
