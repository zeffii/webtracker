// genline: a code machine with tracks. Its sound is a GenExpr program (the same language and compiler as the genexpr node),
// played from the lane's note columns: every note column is a track, and every track has `voices` copies of the code, so a
// note can ring on while the next one starts. Each copy hears its own note as freq (Hz), gate, vel, note and trig, and also
// which track and which voice it is (track and voice, from 0), so one program can be a different drum on every column.
// The Params are the machine's group parameters: p1 to p12, in the order declared, shared by every track.
// It manages its own voices, so it goes straight to the out node (or an effect), not in front of a Voices node.
import { compile } from '../../genexpr/compile.js';
import { LINE_TEMPLATES } from '../../genexpr/linetemplates.js';

export const LINE_PARAMS = 12, LINE_TRACKS = 8, LINE_VOICES = 4;
export const LINE_DEFAULT_CODE = LINE_TEMPLATES[0].code;
const SILENT = 1e-5, SILENT_BLOCKS = 3;   // a let-go voice is freed after this many quiet blocks

export default {
  type: 'genline',
  inputs: [],
  outputs: ['out'],
  kinds: { out: 'stereo' },
  category: 'Sources',
  generator: true,
  shape: 'rounded',
  glyph: 'braces',
  editor: 'genexpr',
  code: { tracks: true, templates: LINE_TEMPLATES },   // what the code panel compiles with and offers
  params: [
    ...Array.from({ length: LINE_PARAMS }, (_, i) => ({ name: `p${i + 1}`, min: 0, max: 1, def: 0.5 })),
    { name: 'voices', min: 1, max: LINE_VOICES, def: 2, int: true },
  ],
  create({ sampleRate, maxBlock = 128, data }) {
    let built = null, meta = [];
    const P = new Float64Array(LINE_PARAMS);
    const voices = [];   // voices[track * LINE_VOICES + v]
    let stamp = 0, tmpL = new Float32Array(maxBlock), tmpR = new Float32Array(maxBlock);
    const fresh = (track, v, old) => ({
      run: built.build(sampleRate),
      N: Float64Array.from([440, 0, 1, 69, 0, track, v]),   // freq, gate, vel, note, trig, track, voice
      active: false, released: false, quiet: 0, stamp: old?.stamp ?? 0,
    });
    const load = text => {
      const r = compile(typeof text === 'string' ? text : LINE_DEFAULT_CODE, { sampleRate, tracks: true });
      if (!r.ok) return;   // the last working program keeps playing
      built = r; meta = r.params;
      for (let t = 0; t < LINE_TRACKS; t++) for (let v = 0; v < LINE_VOICES; v++) {   // new code: new copies, the notes they hold carried over
        const k = t * LINE_VOICES + v, old = voices[k], next = fresh(t, v, old);
        if (old) { next.N.set(old.N); next.N[4] = 0; next.active = old.active; next.released = old.released; }
        voices[k] = next;
      }
    };
    load(data?.code);
    let count = 2;   // the voices each track may use (the voices parameter)
    return {
      message(msg) { if (msg.type === 'code') load(msg.text); },
      note(msg) {
        if (!built) return;
        if (msg.type === 'noteOn') {
          const track = Math.max(0, Math.min(LINE_TRACKS - 1, msg.track ?? 0)), base = track * LINE_VOICES;
          let pick = null;   // a free voice of the track, else the one let go longest ago, else the oldest
          for (let v = 0; v < count; v++) {
            const s = voices[base + v];
            if (!s.active) { pick = s; break; }
            if (!pick || (s.released && (!pick.released || s.stamp < pick.stamp)) || (!s.released && !pick.released && s.stamp < pick.stamp)) pick = s;
          }
          pick.N[0] = 440 * 2 ** ((msg.note - 69) / 12); pick.N[1] = 1; pick.N[2] = msg.vel ?? 1; pick.N[3] = msg.note; pick.N[4] = 1;
          Object.assign(pick, { active: true, released: false, quiet: 0, stamp: ++stamp });
        } else if (msg.type === 'noteOff') {   // the latest held voice of that note
          let best = null;
          for (const s of voices) if (s.active && !s.released && s.N[3] === msg.note && (!best || s.stamp > best.stamp)) best = s;
          if (best) { best.N[1] = 0; best.released = true; }
        } else if (msg.type === 'allOff') {
          for (const s of voices) if (s.active) { s.N[1] = 0; s.released = true; }
        } else if (msg.type === 'noteCut') {   // a cut stops every voice and starts its code again from nothing
          for (let k = 0; k < voices.length; k++) voices[k] = fresh(Math.floor(k / LINE_VOICES), k % LINE_VOICES, voices[k]);
        }
      },
      process(inputs, outputs, n, params, slots) {
        const [outL, outR] = outputs[0];
        outL.fill(0, 0, n); outR.fill(0, 0, n);
        if (!built) return;
        for (let i = 0; i < meta.length; i++) P[i] = meta[i].min + params[slots[i]] * (meta[i].max - meta[i].min);
        count = Math.max(1, Math.min(LINE_VOICES, Math.round(params[slots[LINE_PARAMS]])));
        if (tmpL.length < n) { tmpL = new Float32Array(n); tmpR = new Float32Array(n); }
        for (const s of voices) {
          if (!s.active) continue;
          s.run(null, null, tmpL, tmpR, n, P, s.N);
          s.N[4] = 0;
          let peak = 0;
          for (let i = 0; i < n; i++) {
            outL[i] += tmpL[i]; outR[i] += tmpR[i];
            const a = Math.abs(tmpL[i]) + Math.abs(tmpR[i]); if (a > peak) peak = a;
          }
          if (s.released) { s.quiet = peak < SILENT ? s.quiet + 1 : 0; if (s.quiet >= SILENT_BLOCKS) s.active = false; }
        }
      },
    };
  },
};
