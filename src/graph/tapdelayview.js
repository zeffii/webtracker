import { ORANGE, BLUE, PINK, makeCanvas, drag, clamp, forPage } from './spaceui.js';
import { tapPosition, FEELS } from '../audio/nodes/tapdelay.js';

// The tap delay panel. Above: the taps of one pass along the time (their height their level, blue on the left, pink on the right),
// and fainter after them the second and third passes the feedback brings back. Drag across to set the time between taps, up and
// down for the decay. Below: what the feedback goes through each time round (the low cut and the high cut); drag a handle to move it.
const W = 560, TOP = 150, H = 300, PL = 34, PR = 12;
const FEEL_TIMES = [1, 1.5, 2 / 3];

export function createTapDelayView({ doc = document, getParam, setParam }) {
  const el = doc.createElement('div'); el.className = 'spacepanel';
  const { canvas, ctx, ink } = makeCanvas(doc, W, H, 'sp-pad');
  const info = doc.createElement('div'); info.className = 'sp-info';
  el.append(canvas, info);
  const synced = () => getParam('sync') >= 0.5;
  // the time between taps in the panel's unit (ticks when synced, ms when not), and the span the picture shows
  const step = () => (synced() ? getParam('ticks') * FEEL_TIMES[Math.round(getParam('feel'))] : getParam('ms'));
  const span = () => (synced() ? 96 : 3000);   // ticks or ms across the picture (fixed, so a drag lands where the pointer is)
  const X = t => PL + t / span() * (W - PL - PR);
  const base = TOP - 26, tall = TOP - 52;
  const lo = Math.log10(20), hi = Math.log10(20000);
  const fx = f => PL + (Math.log10(f) - lo) / (hi - lo) * (W - PL - PR);
  const xf = x => Math.pow(10, lo + (x - PL) / (W - PL - PR) * (hi - lo));

  // the response of the feedback's filters: a one pole low cut and a two pole high cut
  const response = f => {
    const lc = getParam('lowcut'), hc = getParam('highcut');
    const hp = (f / lc) / Math.hypot(1, f / lc), lp = 1 / (1 + (f / hc) * (f / hc));
    return hp * lp;
  };

  function draw() {
    if (!ctx) return;
    const c = ink(), blue = forPage(BLUE, c), pink = forPage(PINK, c), orange = forPage(ORANGE, c);
    const taps = Math.round(getParam('taps')), shape = getParam('shape'), decay = getParam('decay'), ping = getParam('pingpong'), fb = getParam('feedback');
    ctx.clearRect(0, 0, W, H);
    ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.textBaseline = 'top';
    // the time axis: ticks or ms
    ctx.globalAlpha = 0.25; ctx.strokeStyle = c; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PL, base + 0.5); ctx.lineTo(W - PR, base + 0.5); ctx.stroke();
    const every = synced() ? [1, 2, 4, 8, 16, 32, 64].find(e => span() / e <= 12) : [10, 25, 50, 100, 250, 500, 1000, 2000].find(e => span() / e <= 10);
    ctx.globalAlpha = 0.55; ctx.fillStyle = c;
    for (let t = 0; t <= span(); t += every) { ctx.fillRect(X(t), base, 1, 4); ctx.fillText(String(t), X(t) - 3, base + 6); }
    ctx.fillText(synced() ? 'ticks' : 'ms', W - PR - 30, base + 6);
    // the dry sound at 0, then three passes of taps (the later ones fainter: what the feedback brings back)
    ctx.globalAlpha = 0.9; ctx.strokeStyle = c; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(0), base); ctx.lineTo(X(0), base - tall); ctx.stroke();
    const passLen = step() * tapPosition(taps, taps, shape);
    for (let pass = 0; pass < 3; pass++) {
      const passLevel = Math.pow(fb * Math.pow(decay, taps - 1), pass);
      for (let k = 1; k <= taps; k++) {
        const t = pass * passLen + step() * tapPosition(k, taps, shape);
        if (t > span()) continue;
        const level = clamp(passLevel * Math.pow(decay, k - 1), 0, 1), right = (k - 1) % 2 === 1 && ping > 0, mid = ping === 0;
        ctx.globalAlpha = pass === 0 ? 1 : 0.45 / pass;
        ctx.strokeStyle = mid ? c : right ? pink : blue; ctx.lineWidth = pass === 0 ? 3 : 2;
        const x = X(t), y = base - tall * level;
        ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, y); ctx.stroke();
        if (pass === 0) { ctx.fillStyle = ctx.strokeStyle; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 0.7; ctx.fillStyle = blue; ctx.fillText('L', 8, 10); ctx.fillStyle = pink; ctx.fillText('R', 18, 10);
    // the handle: across, the last tap of the first pass (the time between taps); up and down, the decay
    ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(X(step() * tapPosition(taps, taps, shape)), base - tall * decay, 6, 0, 7); ctx.stroke();

    // the feedback's filters
    const y0 = TOP + 14, ph = H - y0 - 22, db = v => 20 * Math.log10(Math.max(1e-4, v)), Y = d => y0 + 6 + clamp(-d, 0, 30) / 30 * (ph - 6);
    ctx.globalAlpha = 0.2; ctx.strokeStyle = c; ctx.lineWidth = 1;
    for (const f of [100, 1000, 10000]) { ctx.beginPath(); ctx.moveTo(fx(f), y0); ctx.lineTo(fx(f), y0 + ph); ctx.stroke(); }
    ctx.globalAlpha = 0.6; ctx.fillStyle = c;
    ctx.fillText(`each time round: ${Math.round(fb * 100)}% back${getParam('drive') > 0 ? `, driven ${Math.round(getParam('drive') * 100)}%` : ''}`, PL, y0 - 12);
    for (const [f, t] of [[100, '100'], [1000, '1k'], [10000, '10k']]) ctx.fillText(t, fx(f) - 6, y0 + ph + 4);
    ctx.globalAlpha = 1; ctx.strokeStyle = orange; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i <= 240; i++) { const f = Math.pow(10, lo + (hi - lo) * i / 240), y = Y(db(response(f))); i ? ctx.lineTo(fx(f), y) : ctx.moveTo(fx(f), y); }
    ctx.stroke();
    for (const name of ['lowcut', 'highcut']) { const x = fx(getParam(name)); ctx.fillStyle = orange; ctx.beginPath(); ctx.arc(x, Y(-3), 4, 0, 7); ctx.fill(); }

    const unit = synced() ? `${+getParam('ticks').toFixed(2)} ticks${Math.round(getParam('feel')) ? ` ${FEELS[Math.round(getParam('feel'))]}` : ''}` : `${Math.round(getParam('ms'))} ms`;
    info.textContent = `${taps} tap${taps === 1 ? '' : 's'}, ${unit} apart   feedback ${Math.round(fb * 100)}% through ${Math.round(getParam('lowcut'))} Hz to ${(getParam('highcut') / 1000).toFixed(1)} kHz`;
  }

  // drag: above, across for the time between taps (snapped to quarter ticks when synced) and up and down for the decay; below, the
  // nearest handle (the low cut or the high cut) across
  let target = null;
  drag(canvas, W, H, {
    start(x, y) {
      if (x < PL) return false;
      target = y < TOP ? 'taps' : Math.abs(x - fx(getParam('lowcut'))) < Math.abs(x - fx(getParam('highcut'))) ? 'lowcut' : 'highcut';
      return true;
    },
    move(x, y) {
      if (target === 'taps') {
        const taps = Math.round(getParam('taps')), last = tapPosition(taps, taps, getParam('shape'));
        const t = clamp((x - PL) / (W - PL - PR), 0.002, 1) * span() / last;   // the step that puts the last tap under the pointer
        if (synced()) setParam('ticks', clamp(Math.round(t / FEEL_TIMES[Math.round(getParam('feel'))] * 4) / 4, 0.25, 64));
        else setParam('ms', clamp(Math.round(t), 1, 2000));
        setParam('decay', Math.round(clamp((base - y) / tall, 0, 1) * 100) / 100);
      } else setParam(target, Math.round(clamp(xf(x), target === 'lowcut' ? 20 : 500, target === 'lowcut' ? 2000 : 20000)));
      draw();
    },
    done() { target = null; },
  });
  draw();
  return { el, refresh: draw, draw };
}
