// The Strudel tutorial (tutorial.md) in a floating window beside the code: its examples copy with a click, and its ::steps lines are drawn
// as the bar they describe.
import { createFloatWindow, copyText } from '../ui/kit/floatwin.js';
import { renderMarkdown } from '../ui/markdown.js';
import { mini } from './pattern.js';

const TEXT = new URL('./tutorial.md', import.meta.url);

// One bar of a string as boxes along a strip, with lines at the beats.
export function stepsPicture(text) {
  const hits = mini(text).onsets(0, 1).map(h => `<i style="left:${h.whole[0] * 100}%;width:${(h.whole[1] - h.whole[0]) * 100}%"></i>`).join('');
  return `<code>${text.replace(/</g, '&lt;')}</code><span class="tut-bar">${hits}</span>`;
}

export function createTutorialWindow() {
  const win = createFloatWindow({ key: 'webtracker.tutorialPos', name: 'tutorial', className: 'tut' });
  let loaded = false;
  async function load() {
    win.body.textContent = 'Loading…';
    try {
      const answer = await fetch(TEXT);
      if (!answer.ok) throw new Error(String(answer.status));
      win.body.innerHTML = renderMarkdown(await answer.text());
    } catch { win.body.textContent = 'The tutorial could not be loaded.'; return; }
    loaded = true;
    for (const el of win.body.querySelectorAll('.md-widget[data-widget="steps"]')) { el.className = 'tut-steps'; el.innerHTML = stepsPicture(el.dataset.args); }
    for (const el of win.body.querySelectorAll('pre')) el.title = 'Click to copy';
  }
  win.body.addEventListener('click', async e => {
    const example = e.target.closest('pre');
    if (!example || String(getSelection())) return;   // (selecting part of it is not a click)
    const done = await copyText(example.textContent);
    example.dataset.said = done ? 'copied' : 'not copied';
    setTimeout(() => { delete example.dataset.said; }, 1200);
  });
  return {
    toggle() { if (win.open) win.hide(); else { win.show('Strudel in Wax'); if (!loaded) load(); } },
  };
}
