// strudel.html: the Strudel tutorial as a page of its own. The text and the examples are those of the tutorial inside Wax (tutorial.md),
// so there is one tutorial to look after; here every example can also be played and changed (example-card.js).
import { renderMarkdown } from '../../ui/markdown.js';
import { readShow } from '../example.js';
import { createExampleCard } from './example-card.js';

const TEXT = new URL('../tutorial.md', import.meta.url);
const OWN = 'webtracker.strudelOwn';   // the text of the "Your own" box
const FIRST = `const kick = s("kick*4");
const hats = s("[~ hat]*4").gain(0.6);
const bass = note("<c2*8 c2*8 ab1*8 bb1*8>").sound("bass").gate(0.5)
  .cutoff(sine.range(300, 1500).slow(4));
const pad  = chord("<C3:m9 C3:m9 Ab2:maj7 Bb2:7>").sound("pad").gain(0.5);`;

const remembered = () => { try { return localStorage.getItem(OWN); } catch { return null; } };
const remember = code => { try { localStorage.setItem(OWN, code); } catch { /* not kept */ } };

// The box at the top: any code, for as many bars as wanted, kept for the next visit.
function buildOwn(place) {
  const card = createExampleCard({ code: FIRST, bars: 4, onChange: remember });
  const box = card.el.querySelector('textarea'), kept = remembered();
  if (kept !== null && kept !== FIRST) { box.value = kept; box.dispatchEvent(new Event('input')); }
  const bars = document.createElement('label');
  bars.className = 'ex-bars';
  bars.innerHTML = 'bars <select><option>1<option>2<option selected>4<option>8</select>';
  bars.querySelector('select').addEventListener('change', e => card.setBars(Number(e.target.value)));
  card.el.querySelector('.ex-bar').append(bars);
  place.append(card.el);
}

// The tutorial's text, its examples made into cards.
function buildTutorial(place, text) {
  place.innerHTML = renderMarkdown(text);
  place.querySelector('h1')?.remove();   // (the page has its own title)
  for (const p of place.querySelectorAll('p')) if (/^Click an example/.test(p.textContent)) p.remove();   // (about the window inside Wax)
  for (const pre of place.querySelectorAll('pre[data-info]')) pre.replaceWith(createExampleCard({ code: pre.textContent, bars: Number(pre.dataset.info) }).el);
  for (const widget of place.querySelectorAll('.md-widget[data-widget="show"]')) {
    const { bars, code, words } = readShow(widget.dataset.args);
    widget.replaceWith(createExampleCard({ code, bars, words: renderMarkdown(words), line: true }).el);
  }
}

// The list of parts at the side, with the one being read marked.
function buildContents(list, headings) {
  const links = new Map();
  for (const h of headings) {
    h.id = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const link = document.createElement('a');
    link.href = `#${h.id}`;
    link.textContent = h.textContent;
    links.set(h, link);
    list.append(link);
  }
  const mark = () => {
    const read = headings.findLast(h => h.getBoundingClientRect().top < innerHeight * 0.3) ?? headings[0];
    for (const [h, link] of links) link.toggleAttribute('aria-current', h === read);
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
}

const answer = await fetch(TEXT);
buildOwn(document.getElementById('own'));
buildTutorial(document.getElementById('tutorial'), await answer.text());
buildContents(document.getElementById('contents'), [...document.querySelectorAll('main h2')]);
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
