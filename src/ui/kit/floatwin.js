// A floating window you work beside: a title bar to drag it by, a close button, and a body its owner fills. Escape closes it only while the
// focus is inside it (kit/popups.js, focusScoped), and where it was dragged to is remembered under `key`.
//
//   const win = createFloatWindow({ key: 'webtracker.tutorialPos', name: 'tutorial', className: 'tutorial' });
//   win.body.append(...); win.show('Tutorial'); win.hide(); win.open
import { popups } from './popups.js';

export function createFloatWindow({ key, name, className = '', doc = document, onHide = () => {} }) {
  const make = (tag, cls, text = '') => { const e = doc.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const box = make('div', `fw ${className}`), bar = make('div', 'fw-bar'), title = make('span', 'fw-title'), x = make('button', 'fw-close', '×'), body = make('div', 'fw-body');
  box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', name);
  x.type = 'button'; x.title = 'Close'; x.setAttribute('aria-label', `Close the ${name}`);
  bar.append(title, x);
  box.append(bar, body);
  doc.body.append(box);

  const place = (left, top) => Object.assign(box.style, { left: `${Math.min(innerWidth - 60, Math.max(0, left))}px`, top: `${Math.min(innerHeight - 30, Math.max(0, top))}px`, right: 'auto' });
  try { const at = JSON.parse(localStorage.getItem(key) ?? 'null'); if (at) place(at.x, at.y); } catch { /* none kept */ }
  bar.addEventListener('pointerdown', e => {
    if (e.target === x) return;
    const r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    bar.setPointerCapture?.(e.pointerId);
    const move = ev => place(ev.clientX - dx, ev.clientY - dy);
    const up = () => {
      bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up);
      const at = box.getBoundingClientRect();
      try { localStorage.setItem(key, JSON.stringify({ x: Math.round(at.left), y: Math.round(at.top) })); } catch { /* not kept */ }
    };
    bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up);
  });

  let layer = null;
  const hide = () => { if (box.hidden) return; box.hidden = true; layer?.release(); layer = null; onHide(); };
  x.addEventListener('click', hide);
  // (keys typed in the window are its own: they play no notes and move no cursor; the F keys still play and stop)
  box.addEventListener('keydown', e => { if (!/^F\d+$/.test(e.key)) e.stopPropagation(); });
  return {
    box, body, hide,
    get open() { return !box.hidden; },
    show(text) {
      title.textContent = text;
      box.hidden = false;
      layer?.release();
      layer = popups.open({ name, element: box, close: hide, focusScoped: true, outside: false, doc });
    },
  };
}

// Puts text on the clipboard; whether it worked.
export async function copyText(text, doc = document) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* not allowed here: the old way */ }
  const area = doc.createElement('textarea');
  area.value = text;
  doc.body.append(area);
  area.select();
  const done = doc.execCommand('copy');
  area.remove();
  return done;
}
