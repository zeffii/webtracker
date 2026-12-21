// The bild node's popup: its patch of building blocks, edited live. A second patcher (graph/patcher.js) works on the patch as if it
// were an instrument's graph, drawn in the circuit look (graph/circuit.js); every change rebuilds the instrument at once, so the
// sound follows the wiring. On the left the palette (only building blocks), on the right the selected block's parameters and the
// macros (the bild node's knobs m1..m8, each driving parameters of the patch over a range).
//
// createBildEditor({ nodeTypes, project(), onStructure(instrument), onParam(instrument, node, param, value), onNote(instrument, note, on),
//   getTiming(), onHelp(type) }) -> { open(instrument, bildNodeId), close(), isOpen }

import { createPatcher } from '../graph/patcher.js';
import { createInsertMenu } from '../graph/menu.js';
import { autoLayout } from '../graph/edit.js';
import { BILD_BLOCKS, blockId, freshPatch, isBlock, withOutNode } from '../graph/bild.js';
import { MACROS } from '../audio/nodes/bild.js';

const PROXY = 'bild';   // the patch's name inside the popup's patcher
const NAMES_KEY = 'webtracker.bildNames';

export function createBildEditor({ nodeTypes, project, onStructure, onParam, onNote = () => {}, getTiming = () => null, onHelp = () => {}, doc = document }) {
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(doc.createElement(tag), props); e.append(...kids); return e; };
  let inst = null, bild = null, proxy = null, patcher = null, menu = null;
  let namesOn = false;
  try { namesOn = localStorage.getItem(NAMES_KEY) === '1'; } catch {}

  // ---- the frame ----
  const title = el('b', { className: 'bp-title' });
  const names = el('input', { type: 'checkbox', checked: namesOn });
  const undo = el('button', { type: 'button', textContent: 'Undo', title: 'Undo (Ctrl+Z on the patch)' });
  const redo = el('button', { type: 'button', textContent: 'Redo', title: 'Redo (Ctrl+Y on the patch)' });
  const closer = el('button', { type: 'button', className: 'bp-close', textContent: '\u00d7', title: 'Close (Esc)' });
  const head = el('div', { className: 'bp-head' }, title, el('span', { className: 'bp-gap' }), el('label', { title: 'Show every block\u2019s name above it (else only the hovered and selected ones)' }, names, ' names'), undo, redo, closer);
  const palette = el('div', { className: 'bp-palette' });
  const canvas = el('canvas', { className: 'bp-canvas', tabIndex: 0 });
  const wrap = el('div', { className: 'bp-wrap' }, canvas);
  const panel = el('div', { className: 'bp-tools' });   // the selected block's pictures and editors, under the patch
  const params = el('div', { className: 'bp-params' });
  const macrosEl = el('div', { className: 'bp-macros' });
  const side = el('div', { className: 'bp-side' }, el('div', { className: 'bp-label', textContent: 'SELECTED' }), el('div', { className: 'bp-pv' }, params), el('div', { className: 'bp-label', textContent: 'MACROS \u00b7 the knobs on the node' }), macrosEl);
  const status = el('div', { className: 'bp-status' });
  const middle = el('div', { className: 'bp-middle' }, wrap, panel);
  const box = el('div', { className: 'bild-pop', hidden: true, role: 'dialog' }, head, el('div', { className: 'bp-body' }, palette, middle, side), status);
  doc.body.append(box);

  // keys pressed in the popup stay in it (the pattern editor and the rest of the page do not see them)
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { close(); e.preventDefault(); } e.stopPropagation(); });
  box.addEventListener('keyup', e => e.stopPropagation());
  closer.addEventListener('click', () => close());
  names.addEventListener('change', () => { namesOn = names.checked; try { localStorage.setItem(NAMES_KEY, namesOn ? '1' : '0'); } catch {} patcher?.draw?.(); patcher && (patcher.refreshPanel(), 0); });
  undo.addEventListener('click', () => patcher?.undo());
  redo.addEventListener('click', () => patcher?.redo());

  for (const [group, types] of BILD_BLOCKS) {
    const shown = types.filter(t => nodeTypes[t] && t !== 'bildout');
    if (!shown.length) continue;
    palette.append(el('div', { className: 'bp-label', textContent: group.toUpperCase() }));
    const row = el('div', { className: 'bp-blocks' });
    for (const type of shown) {
      const b = el('button', { type: 'button', textContent: type, title: `Add ${type}` });
      b.addEventListener('click', () => { patcher?.add(type); canvas.focus(); });
      row.append(b);
    }
    palette.append(row);
  }

  const node = () => project()?.instruments[inst]?.graph.nodes.find(n => n.id === bild && n.type === 'bild') ?? null;
  // the patch is the popup patcher's graph; an undo there swaps the object, so the node is pointed at it again
  const sync = () => { const n = node(); if (n && proxy) n.patch = proxy.graph; return n; };
  const rebuild = () => { if (sync()) onStructure(inst); renderMacros(); };

  function ensurePatcher() {
    if (patcher) return;
    const blockTypes = Object.fromEntries(Object.entries(nodeTypes).filter(([t]) => isBlock(t) && t !== 'bildout'));
    patcher = createPatcher({
      circuit: { names: () => namesOn },
      canvas, panel, paramPanel: params, statusEl: status, nodeTypes, doc,
      getTiming, onHelp,
      onEscape: () => close(),
      onStructure: () => rebuild(),
      onParam: (id, n, name, value) => { sync(); onParam(inst, blockId(bild, n), name, value); },
      onNote: (id, note, on) => onNote(inst, note, on),
      onContext: ({ x, y, replace, wire }) => menu.open(x, y, replace, wire),
    });
    menu = createInsertMenu({ parent: wrap, nodeTypes: blockTypes, doc, onPick: (type, at, replacing, wire) => (wire != null ? patcher.insertIntoWire(type, wire) : replacing ? patcher.replace(replacing.id, type) : patcher.add(type, at)) });
    canvas.addEventListener('mousedown', () => menu.close());
    canvas.addEventListener('click', () => renderMacros());   // (a new block selected: the macros' target picker lists its parameters)
  }

  // ---- the macros ----
  function renderMacros() {
    const n = node();
    if (!n) { macrosEl.replaceChildren(); return; }
    const patch = n.patch, macros = patch.macros ??= [];
    const blocks = patch.nodes.filter(b => b.type !== 'bildout');
    const changed = () => { rebuild(); };
    const rows = macros.map((m, k) => {
      const label = el('input', { value: m.label ?? '', maxLength: 4, size: 4, placeholder: `m${k + 1}`, title: `Macro ${k + 1}: its short name (the knob m${k + 1} on the node)` });
      label.addEventListener('change', () => { m.label = label.value.trim(); changed(); });
      const remove = el('button', { type: 'button', textContent: '\u00d7', title: 'Remove the macro (the macros after it move up a knob)' });
      remove.addEventListener('click', () => { macros.splice(k, 1); changed(); });
      // a target: one parameter of a block, driven from lo (knob at 0) to hi (knob at 1)
      const targets = (m.targets ??= []).map((t, i) => {
        const spec = nodeTypes[blocks.find(b => b.id === t.node)?.type]?.params.find(p => p.name === t.param);
        const num = (v, set) => { const f = el('input', { type: 'number', value: String(v), step: 'any', className: 'bp-num' }); f.addEventListener('change', () => { const x = Number(f.value); if (Number.isFinite(x)) { set(x); changed(); } }); return f; };
        const drop = el('button', { type: 'button', textContent: '\u00d7', title: 'Remove this target' });
        drop.addEventListener('click', () => { m.targets.splice(i, 1); changed(); });
        return el('div', { className: 'bp-target' }, el('span', { textContent: `${t.node}.${t.param}`, title: spec ? `${spec.min} to ${spec.max}` : 'no such parameter' }), num(t.lo, x => { t.lo = x; }), num(t.hi, x => { t.hi = x; }), drop);
      });
      // + target: a parameter of the selected block (else of any block)
      const picked = blocks.find(b => b.id === patcher?.selectedNode);
      const options = (picked ? [picked] : blocks).flatMap(b => (nodeTypes[b.type]?.params ?? []).filter(p => p.min !== undefined && p.max !== undefined && !p.hidden).map(p => ({ b, p })));
      const pick = el('select', { title: 'Drive a parameter of the selected block (pick a block on the graph first to shorten the list)' }, el('option', { value: '', textContent: '+ target' }), ...options.map(({ b, p }, i) => el('option', { value: String(i), textContent: `${b.id}.${p.name}` })));
      pick.addEventListener('change', () => {
        const o = options[Number(pick.value)];
        if (!o) return;
        const now = o.b.params?.[o.p.name] ?? o.p.def ?? o.p.min;
        m.targets.push({ node: o.b.id, param: o.p.name, lo: o.p.min, hi: Number.isFinite(now) && now > o.p.min ? now : o.p.max });
        changed();
      });
      return el('div', { className: 'bp-macro' }, el('div', { className: 'bp-macro-head' }, el('span', { className: 'bp-knob', textContent: `m${k + 1}` }), label, pick, remove), ...targets);
    });
    const add = el('button', { type: 'button', textContent: '+ macro', disabled: macros.length >= MACROS, title: `Up to ${MACROS} macros (the node's knobs m1..m${MACROS})` });
    add.addEventListener('click', () => { macros.push({ label: '', targets: [] }); renderMacros(); });
    macrosEl.replaceChildren(...rows, add);
  }

  // ---- open and close ----
  function open(instrument, bildId) {
    inst = instrument; bild = bildId;
    const n = node();
    if (!n) return false;
    n.patch = withOutNode(n.patch ?? freshPatch());
    if (n.patch.nodes.some(b => b.x === undefined)) autoLayout(n.patch, nodeTypes);   // a patch written by hand: laid out left to right
    ensurePatcher();
    proxy = { graph: n.patch, exposed: [], commands: [] };
    title.textContent = `bild \u00b7 ${instrument} / ${bildId}`;
    box.hidden = false;
    patcher.load({ instruments: { [PROXY]: proxy } });
    patcher.show(PROXY);
    const r = wrap.getBoundingClientRect();
    patcher.fit(r.width - 2);
    patcher.resize(r.height - 2);
    renderMacros();
    onStructure(inst);   // (a patch given its out node just now)
    canvas.focus();
    return true;
  }
  function close() {
    if (box.hidden) return;
    patcher?.releaseKeys();
    menu?.close();
    box.hidden = true;
  }
  if (globalThis.ResizeObserver) new ResizeObserver(() => { if (!box.hidden && patcher) { const r = wrap.getBoundingClientRect(); patcher.fit(r.width - 2); patcher.resize(r.height - 2); } }).observe(wrap);

  return { open, close, get isOpen() { return !box.hidden; }, get patcher() { return patcher; }, box };
}
