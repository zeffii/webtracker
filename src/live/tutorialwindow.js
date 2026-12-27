// The Strudel tutorial (tutorial.md) in a floating window beside the code. Everything in it is shown as time first: each example has its
// timeline drawn above it (timelineview.js, as under the code of a clip), and is copied with a click.
//   ```4 ... ```                    an example, with a picture of 4 bars of it
//   ::show 4 | CODE | WORDS::       a small one on a line: the code and a few words, and the picture beside them
import { createFloatWindow, copyText } from '../ui/kit/floatwin.js';
import { renderMarkdown } from '../ui/markdown.js';
import { compileExample, exampleRows, readShow, BAR_TICKS, BEAT_TICKS } from './example.js';
import { createTimelineView } from './timelineview.js';

const TEXT = new URL('./tutorial.md', import.meta.url);

function picture(code, bars, options) {
  const view = createTimelineView({ zoomed: true, ...options });
  view.setRows(exampleRows(compileExample(code, bars)), { ticks: bars * BAR_TICKS, barTicks: BAR_TICKS, beatTicks: BEAT_TICKS, room: Infinity });
  return view.el;
}

function drawExamples(body) {
  for (const example of body.querySelectorAll('pre[data-info]')) {
    example.before(picture(example.textContent, Number(example.dataset.info)));
    example.dataset.copy = example.textContent;
  }
  for (const line of body.querySelectorAll('.md-widget[data-widget="show"]')) {
    const { bars, code, whole, words } = readShow(line.dataset.args);
    line.className = 'tut-show';
    line.dataset.copy = whole;
    line.innerHTML = renderMarkdown(words).replace(/^<p>/, '<div><code></code><span>').replace(/<\/p>$/, '</span></div>');
    line.querySelector('code').textContent = code;
    line.append(picture(whole, bars, { plain: true }));
  }
  for (const el of body.querySelectorAll('[data-copy]')) el.title = 'Click to copy';
}

export function createTutorialWindow() {
  const win = createFloatWindow({ key: 'webtracker.tutorialPos', name: 'tutorial', className: 'tut fw-lifted' });
  let loaded = false;
  async function load() {
    win.body.textContent = 'Loading…';
    try {
      const answer = await fetch(TEXT);
      if (!answer.ok) throw new Error(String(answer.status));
      win.body.innerHTML = renderMarkdown(await answer.text());
    } catch { win.body.textContent = 'The tutorial could not be loaded.'; return; }
    loaded = true;
    drawExamples(win.body);
    win.body.querySelector('h1').insertAdjacentHTML('afterend', '<p><a href="strudel.html" target="_blank">Open it as a page</a>, where the examples play and can be changed.</p>');
  }
  win.body.addEventListener('click', async e => {
    const example = e.target.closest('[data-copy]');
    if (!example || String(getSelection())) return;   // (selecting part of it is not a click)
    const done = await copyText(example.dataset.copy);
    example.dataset.said = done ? 'copied' : 'not copied';
    setTimeout(() => { delete example.dataset.said; }, 1200);
  });
  return {
    toggle() { if (win.open) win.hide(); else { win.show('Strudel in Wax'); if (!loaded) load(); } },
  };
}
