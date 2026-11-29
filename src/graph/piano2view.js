import { createBezierEditor } from './bezieredit.js';
import { ORANGE, BLUE } from './spaceui.js';
import { DEFAULT_CURVE } from '../audio/nodes/piano2.js';

// The Piano 2 panel's drawings: the curve laid on the wave (what comes out for what goes in; the positive half is drawn, the negative half is its
// mirror) and the fade (how much of the shape there is, from the start of each note). Both are kept on the node and sent live.
const CURVE_PRESETS = {
  line: () => [{ x: 0, y: 0, l: null, r: [0, 0] }, { x: 1, y: 1, l: [0, 0], r: null }],   // no change
  soft: DEFAULT_CURVE,                                                                         // a gentle bend towards a ceiling
  hard: () => [{ x: 0, y: 0, l: null, r: [0, 0] }, { x: 0.45, y: 0.45, l: [0, 0], r: [0.03, 0.2] }, { x: 0.62, y: 0.72, l: [-0.02, -0.04], r: [0.2, 0] }, { x: 1, y: 0.72, l: [-0.2, 0], r: null }],
};
const FADE_PRESETS = {
  full: () => [{ x: 0, y: 1, l: null, r: [0, 0] }, { x: 1, y: 1, l: [0, 0], r: null }],
  rise: () => [{ x: 0, y: 0, l: null, r: [0.3, 0] }, { x: 1, y: 1, l: [-0.3, 0], r: null }],
  fall: () => [{ x: 0, y: 1, l: null, r: [0.3, 0] }, { x: 1, y: 0, l: [-0.3, 0], r: null }],
};

export function createPiano2View({ memoryOf, doc = document, getParam, env = {}, onChange }) {
  const el = doc.createElement('div'); el.className = 'curve-editor drum2 piano2-panel';
  const curve = createBezierEditor({
    doc, title: 'CURVE', color: ORANGE, memory: memoryOf?.('curve'), points: env.curve, fallback: DEFAULT_CURVE, level: true, presets: CURVE_PRESETS,
    getMs: () => 1, labels: () => ['out', '0'], onChange: points => onChange('curve', points),
  });
  const fade = createBezierEditor({
    doc, title: 'FADE', color: BLUE, memory: memoryOf?.('fade'), points: env.fade, fallback: FADE_PRESETS.full, presets: FADE_PRESETS,
    getMs: () => getParam('shapems'), labels: () => ['all', 'none'], onChange: points => onChange('fade', points),
  });
  el.append(curve.el, fade.el);
  const draw = () => { curve.draw(); fade.draw(); };
  draw();
  return { el, refresh: draw, draw };
}
