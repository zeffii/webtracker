// One example of the Strudel page: its picture, its code (which can be changed: the picture follows the typing) and a play button.
// While it plays, a line moves through the picture, the steps that sound light up in the code, and Ctrl+Enter swaps changed code in.
import { copyText } from '../../ui/kit/floatwin.js';
import { compileExample, exampleRows, wholeLine, BAR_TICKS, BEAT_TICKS } from '../example.js';
import { isCommentKey, toggleCommentIn } from '../comment.js';
import { highlightLive } from '../highlight.js';
import { createTimelineView } from '../timelineview.js';
import * as sound from './sound.js';

let playing = null;   // the card that plays

function stopPlaying() {
  if (!playing) return;
  const card = playing;
  playing = null;
  sound.stop();
  card.rest();
}

// code: what is shown; bars: how many of them; words: HTML beside it. line: the code is one expression (example.js wholeLine makes it a
// track), the picture has no bar numbers, and it all sits on one line. onChange(code): it was edited.
export function createExampleCard({ code: original, bars, words = '', line = false, onChange = () => {} }) {
  const el = document.createElement('div');
  el.className = `ex${line ? ' ex-line' : ''}`;
  el.innerHTML = `<div class="ex-side"><div class="ex-code"><pre aria-hidden="true"></pre><textarea rows="1" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="The example's code"></textarea></div>
    ${words ? `<div class="ex-words">${words}</div>` : ''}</div>
    <div class="ex-time"></div>
    <div class="ex-bar"><button type="button" class="ex-play">play</button><button type="button" class="ex-reset" hidden>undo changes</button><button type="button" class="ex-copy">copy</button><span class="ex-say" role="status"></span></div>`;
  const $ = name => el.querySelector(name);
  const pre = $('pre'), box = $('textarea'), playButton = $('.ex-play'), reset = $('.ex-reset'), copy = $('.ex-copy'), say = $('.ex-say');
  const view = createTimelineView({ zoomed: true, plain: line });
  $('.ex-time').append(view.el);
  box.value = original;

  // The code as a clip, and how far the text shown lies into it.
  const { before } = wholeLine('');
  const whole = () => (line ? wholeLine(box.value).code : box.value), offset = line ? before.length : 0;
  let shown = null, applied = null, lit = '';   // shown: the last code that could be read, compiled; applied: the code that plays

  function paint(tick = null) {
    const active = tick === null || applied !== whole() ? [] : shown.steps.filter(s => s.at <= tick && tick < s.end).flatMap(s => s.locs.map(([a, b]) => [a - offset, b - offset, s.track]));
    const key = JSON.stringify(active);
    if (tick !== null && key === lit) return;
    lit = key;
    pre.innerHTML = highlightLive(box.value, { tracks: line ? [] : shown?.tracks ?? [], active });
  }
  function read() {
    const code = whole(), made = compileExample(code, bars);
    if (!made.error) {
      shown = made;
      view.setRows(exampleRows(made), { ticks: bars * BAR_TICKS, barTicks: BAR_TICKS, beatTicks: BEAT_TICKS, room: Infinity });
    }
    const wrong = made.error?.message ?? made.problems.map(p => p.message).join(' · ');
    say.textContent = wrong || (playing === card && applied !== code ? 'Ctrl+Enter plays the change' : '');
    reset.hidden = box.value === original;
    paint();
  }

  function follow() {
    if (playing !== card) return;
    const tick = sound.position();
    view.play(tick);
    paint(tick);
    requestAnimationFrame(follow);
  }
  async function play() {
    if (playing !== card) stopPlaying();
    playing = card;
    applied = whole();
    playButton.textContent = 'stop';
    el.classList.add('on');
    say.textContent = '';
    try { await sound.play(applied, bars); } catch (err) { if (playing === card) stopPlaying(); say.textContent = `No sound: ${err.message}`; return; }
    if (playing === card) follow(); else if (!playing) sound.stop();   // (stopped, or another started, while the engine was starting)
  }
  const card = {
    el,
    rest() { playButton.textContent = 'play'; el.classList.remove('on'); applied = null; view.play(null); paint(); },
    setBars(n) { bars = n; if (playing === card) stopPlaying(); read(); },
  };

  playButton.addEventListener('click', () => { if (playing === card) stopPlaying(); else play(); });
  reset.addEventListener('click', () => { box.value = original; read(); onChange(box.value); if (playing === card) { applied = whole(); sound.change(applied); read(); } });
  copy.addEventListener('click', async () => { copy.textContent = await copyText(whole()) ? 'copied' : 'not copied'; setTimeout(() => { copy.textContent = 'copy'; }, 1200); });
  const showCaret = () => view.caret(document.activeElement === box ? box.selectionStart + offset : null);
  for (const event of ['input', 'keyup', 'mouseup', 'focus', 'blur']) box.addEventListener(event, showCaret);
  box.addEventListener('input', () => { read(); onChange(box.value); });
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') box.blur();
    if (!line && isCommentKey(e)) { e.preventDefault(); toggleCommentIn(box); return; }
    if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    if (playing !== card) { play(); return; }
    applied = whole();
    sound.change(applied);
    read();
  });
  read();
  return card;
}
