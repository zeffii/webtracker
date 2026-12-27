// "As code" (the pattern editor's right-click menu): the pattern under the cursor in the code lanes' language (frompattern.js), in a floating
// window, to copy and paste into a clip. It shows the column (or the selected columns), or the whole pattern.
import { createFloatWindow, copyText } from '../ui/kit/floatwin.js';
import { codeFromPattern } from './frompattern.js';
import { highlightLive } from './highlight.js';

export function createPatternCode() {
  const win = createFloatWindow({ key: 'webtracker.patternCodePos', name: 'pattern as code', className: 'pcode' });
  win.body.innerHTML = `<div class="pc-head"><button type="button" data-all="">column</button><button type="button" data-all="1">whole pattern</button><button type="button" class="pc-copy">copy</button></div>
    <pre class="pc-code" tabindex="0"></pre><div class="pc-say"></div>`;
  const code = win.body.querySelector('.pc-code'), say = win.body.querySelector('.pc-say'), copy = win.body.querySelector('.pc-copy');
  let shown = null, all = false, text = '';

  function draw() {
    const made = codeFromPattern({ ...shown, chosen: all ? null : shown.chosen });
    text = made.code;
    code.innerHTML = text ? highlightLive(text, {}) : 'Nothing here to write as code.';
    say.textContent = made.remarks.join('\n');
    copy.disabled = !text;
    copy.textContent = 'copy';
    for (const b of win.body.querySelectorAll('[data-all]')) b.classList.toggle('on', !!b.dataset.all === all);
  }
  win.body.addEventListener('click', async e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button !== copy) { all = !!button.dataset.all; draw(); return; }
    copy.textContent = await copyText(text) ? 'copied' : 'not copied';
  });
  return {
    // pattern: what codeFromPattern takes, and `title`
    show(pattern) {
      shown = pattern;
      all = false;
      draw();
      win.show(pattern.title);
      copy.focus();
    },
  };
}
