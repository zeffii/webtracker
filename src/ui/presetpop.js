// The preset popup (Ctrl+P in a Cmd cell): the song presets of the lane's instrument, grouped by who they are for (the instrument,
// then each node). Up and Down choose, typing filters by name, Enter writes 00 and the preset's number into the cell, Esc closes.
// The last lines save the current sound as a new preset, for the instrument or for one node; what is typed becomes its name.
// opts:
//   { title, presets: [{ id, name, node }], scopes: [null | nodeId] (who a new preset can be for), anchor: { x, y },
//     onPick(id), onSave(scope, name) }
// Without a page (the tests) it does nothing.
import { popups } from './kit/popups.js';
import { presetHex } from '../project/presets.js';

export function showPresetPopup(opts, { doc = typeof document === 'undefined' ? null : document } = {}) {
  if (!doc) return () => {};
  const box = doc.createElement('div');
  box.className = 'preset-pop';
  box.tabIndex = -1;
  const make = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const head = make('div', 'pp-title', opts.title);
  const find = make('div', 'pp-find');
  const list = make('div', 'pp-list');
  box.append(head, find, list);

  let typed = '', at = 0, choices = [];
  let layer = null;
  const close = () => { box.remove(); layer?.release(); };

  function render() {
    const q = typed.trim().toLowerCase();
    const shown = opts.presets.filter(p => !q || p.name.toLowerCase().includes(q) || presetHex(p.id).toLowerCase() === q);
    choices = [];
    list.textContent = '';
    for (const scope of [null, ...new Set(opts.presets.map(p => p.node).filter(Boolean))]) {
      const group = shown.filter(p => (p.node ?? null) === scope);
      if (!group.length) continue;
      list.append(make('div', 'pp-group', scope ?? 'instrument'));
      for (const p of group) choices.push({ line: line(`${presetHex(p.id)}  ${p.name}`), run: () => opts.onPick(p.id) });
    }
    if (!choices.length) list.append(make('div', 'pp-none', opts.presets.length ? 'No preset has that name.' : 'No presets yet.'));
    list.append(make('div', 'pp-rule'));
    const name = typed.trim();
    for (const scope of opts.scopes) {
      const label = `+ save ${scope ?? 'instrument'} as new${name ? `: ${name}` : '…'}`;
      choices.push({ line: line(label, 'pp-save'), run: () => opts.onSave(scope, name) });
    }
    at = Math.max(0, Math.min(at, choices.length - 1));
    choices.forEach((c, i) => {
      c.line.classList.toggle('on', i === at);
      c.line.addEventListener('click', () => { close(); c.run(); });
    });
    find.textContent = typed ? `find: ${typed}` : 'type to find, or to name a new preset';
    find.classList.toggle('empty', !typed);
    choices[at]?.line.scrollIntoView?.({ block: 'nearest' });
  }
  function line(text, cls = '') {
    const e = make('div', `pp-row ${cls}`.trim(), text);
    list.append(e);
    return e;
  }

  const onKey = e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return true;   // nothing else while it is open
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at = (at + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % Math.max(1, choices.length); render(); return true; }
    if (e.key === 'Enter') { const c = choices[at]; close(); c?.run(); return true; }
    if (e.key === 'Backspace') { typed = typed.slice(0, -1); at = 0; render(); return true; }
    if (e.key.length === 1) { typed = (typed + e.key).slice(0, 32); at = 0; render(); return true; }
    return e.key !== 'Escape';
  };

  doc.body.append(box);
  render();
  const w = box.offsetWidth, hh = box.offsetHeight, vw = doc.documentElement.clientWidth, vh = doc.documentElement.clientHeight;
  box.style.left = `${Math.max(0, Math.min(opts.anchor?.x ?? 40, vw - w - 4))}px`;
  box.style.top = `${Math.max(0, Math.min(opts.anchor?.y ?? 40, vh - hh - 4))}px`;
  layer = popups.open({ name: 'presets', element: box, close: () => box.remove(), onKey, doc });
  return close;
}
