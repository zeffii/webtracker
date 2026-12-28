import { createFileMenu } from './ui/filemenu.js';
import { Engine } from './audio/engine.js';
import { encodeWav, renderSong } from './audio/export.js';
import { bounceRange } from './audio/bounce.js';
import { askBounce } from './ui/bouncedialog.js';
import { createMeters } from './ui/meters.js';
import { createSplash } from './ui/splash.js';
import { createMachineHelp } from './ui/machinehelp.js';
import { parseRules, analyse, resolve, stepsOf, label as stepLabel, describe as describeRule, noteUnknown, unknownTyped, clearUnknown, ACTIONS } from './ui/console.js';
import { NODE_TYPES } from './audio/nodes/index.js';
import { helpPage } from './graph/help.js';
import { createBackups, hashOf, idbStore, memoryStore, stamp } from './project/backup.js';
import { createBackupPanel } from './ui/backuppanel.js';
import { pruneDef } from './graph/edit.js';
import { createPatcher } from './graph/patcher.js';
import { createBildEditor } from './ui/bildpop.js';
import { createInsertMenu } from './graph/menu.js';
import { createSynthwaveProject } from './project/synthwave.js';
import { createArpDemoProject } from './project/arpdemo.js';
import { artCanvas, encodeMp4 } from './audio/mp4.js';
import { createVisData } from './ui/visdata.js';
import { createVisual, createLabels, DEFAULT_GLSL } from './ui/visual.js';
import { TEMPLATES } from './ui/vistemplates.js';
import { GUIDE } from './ui/shaderguide.js';
import { CANVAS_GUIDE } from './ui/canvasguide.js';
import { createCanvasPicture } from './ui/canvaspicture.js';
import { DEFAULT_CANVAS, CANVAS_TEMPLATES } from './ui/canvasdemo.js';
import { paletteColours } from './ui/palettes.js';
import { createSampleBrowser } from './ui/samplebrowser.js';
import { createShaderView } from './ui/shaderview.js';
import { attachWidthGrip } from './ui/widthgrip.js';
import { mountConfig } from './ui/quickconfig.js';
import { createDspView } from './ui/dspview.js';
import * as ops from './project/ops.js';
import { importMidi, parseMidi } from './project/midi.js';
import { modToProject, parseMod } from './project/mod.js';
import { xmToProject, parseXm } from './project/xm.js';
import { itToProject, parseIt } from './project/it.js';
import { parseSunvox, sunvoxToProject } from './project/sunvox.js';
import * as presets from './project/presets.js';
import { LIBRARY_EXT, addToLibrary, importFromLibrary, newLibrary, parseLibrary, serializeLibrary } from './project/library.js';
import { createRecorder } from './project/recorder.js';
import { poolId, isPool, ensurePool, usersOfSample } from './project/ops.js';
import { idFromName, uniqueId, addLane, addSample, replaceSample, addSamplerInstrument, addSynthInstrument, channelsOf, sampleMessage, slotsOf, syncSamplerStereo } from './project/ops.js';
import { MASTER, SHADER, GRAPH, ensureMaster, synthKinds } from './instruments.js';
import { createMetaEditor } from './ui/metaeditor.js';
import { createStreams } from './ui/streams.js';
import { createNodeSeqEditor } from './nodeseq/editor.js';
import { ensureGraph, cleanGraph } from './nodeseq/graphops.js';
import { resolveNodeseq, metaSourcesOf, nodeseqMessage } from './nodeseq/resolve.js';
import { createSampleScreen } from './project/samplescreen.js';
import { createWaveformView } from './project/waveform.js';
import { createRangeStrip } from './project/rangestrip.js';
import { applyEdit } from './project/sampleedit.js';
import { sampleToWav } from './project/samplewav.js';
import { showContextMenu } from './ui/ctxmenu.js';
import { buildInstrument, fitTail } from './project/ptr.js';
import { ABOUT, CHANGELOG } from './ui/about.js';
import { createManual } from './ui/manual.js';
import { openPopout } from './ui/kit/popout.js';
import { patternMenu } from './seq/patternpop.js';
import { createPatternWindow } from './ui/patternwindow.js';
import { showMachineTree } from './ui/machinetree.js';
import { createPictureWindow } from './ui/picturewindow.js';
import { createPatternOptions } from './ui/patternoptions.js';
import { createGraphRail } from './ui/graphrail.js';
import { createScopeOverlay } from './ui/scopeoverlay.js';
import { createScopeRail } from './ui/scoperail.js';
import { createPatternRoll, rollStyle } from './ui/patternroll.js';
import { SONGS } from './ui/songs.js';
import { renderMarkdown } from './ui/markdown.js';
import { TUTORIAL } from './script/tutorial.js';
import { mountWidgets } from './script/euclidhelp.js';
import { createMidiInput } from './ui/midiin.js';
import { createOscClient } from './ui/oscclient.js';
import { noteMessage } from './osc.js';
import { scanChords, patternFrom } from './project/chordscan.js';
import { defaultRoll, cleanRoll, withFields, rollToPattern, transcribeName, noteLabel } from './project/pianoroll.js';
import { createPianoRollOverlay } from './project/pianorollview.js';
import { noteToken } from './seq/cells.js';
import { createMidiWriter } from './seq/midiwrite.js';
import { createMarkerRegionView } from './project/markerregion.js';
import { parseSource, fetchProjectText } from './project/remote.js';
import { FILE_EXT, INSTRUMENT_EXT, parseInstrument, parseProject, serializeInstrument, serializeProject } from './project/file.js';
import { createEditor } from './seq/editor.js';
import { toggleLoop, loopRange, loopActive } from './seq/loop.js';
import { prepareSong, rebuildInstrumentLanes } from './seq/lane.js';
import * as config from './ui/config.js';
import { createSequenceView } from './seq/seqview.js';
import { attachGrip } from './ui/grip.js';
import { createTrackerView } from './seq/view.js';
import { createTabs } from './ui/tabs.js';
import { createKeymap } from './ui/kit/keys.js';
import { popups } from './ui/kit/popups.js';
import { createMixer } from './ui/mixer.js';
import { createMixerDock } from './ui/mixerdock.js';
import { createBrowser } from './ui/browser.js';
import { createFloating } from './ui/kit/floating.js';
import { createParamFloats } from './ui/paramfloats.js';
import { createSaveFolder } from './project/savefolder.js';
import { createScriptRunner } from './script/client.js';
import { createScriptScreen } from './script/screen.js';
import { createScratch, sendEdits } from './script/scratch.js';
import { placementAt } from './seq/edit.js';
import { renderIslands } from './project/islandrender.js';
import { createPerfMeter } from './ui/perfmeter.js';
import { livePayload, paramResolver, isPlainName, compiled as liveCompiled, starterCode, isLiveMachine } from './live/lanes.js';
import { createLivePanel } from './live/panel.js';
import { createPatternCode } from './live/patterncode.js';
import { createTutorialWindow } from './live/tutorialwindow.js';
const perf = createPerfMeter();

const engine = new Engine();
engine.dither = config.get('dither'); engine.volFloor = config.get('volFloor'); engine.delayComp = config.get('delayComp'); engine.sleep = config.get('sleepIdle');
config.onChange((k, v) => {
  if (k === 'dither') engine.setDither(v); else if (k === 'volFloor') engine.setVolFloor(v);
  else if (k === 'sleepIdle') engine.setSleep(v);
  else if (k === 'delayComp') { engine.setDelayComp(v); for (const id of Object.keys(project?.instruments ?? {})) reloadInstrument(id); }   // every machine is compiled again, with or without the lining up
});
const $ = id => document.getElementById(id);
let started = false, playing = false, project = null, recording = false;

const PLAY_ICON = '<svg class="ico" viewBox="0 0 12 12"><path d="M2.5 1 L10.5 6 L2.5 11 Z" fill="currentColor"/></svg>';
const STOP_ICON = '<svg class="ico" viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8" fill="currentColor"/></svg>';
let stopAudition = () => {};   // the pattern window's A/B loop (set where that window is made)
let pausedAt = null;   // the tick a pause stopped at; Play carries on from there
const setPaused = tick => { pausedAt = tick; $('pause').setAttribute('aria-pressed', String(tick !== null)); };
const setPlaying = (value, from = null) => {
  if (value && from === null && pausedAt !== null) from = pausedAt;   // after a pause, Play resumes
  setPaused(null);
  playing = value;
  if (playing) { scratch?.stop?.(); stopAudition(); }
  if (playing) { livePanel.keep(); engine.play(from); } else engine.stop();
  if (playing) engine.wake().then(ok => { if (!ok && playing) $('status').textContent = `The audio context is ${engine.ctx.state}, so nothing can sound: press Play again, and if it stays silent reload the page (the audio device may have changed).`; });
  $('play').innerHTML = playing ? STOP_ICON : PLAY_ICON;
  $('play').title = playing ? 'Stop (F8)' : pausedAt !== null ? 'Play: carry on from the pause' : 'Play (F5)';
  $('play').setAttribute('aria-label', playing ? 'Stop' : 'Play');
  if (recording) { if (playing) writer.beginPass(); else writer.endPass(); }   // each run of the song is its own undo step
  nsFlags(); if (!playing) nsView?.stopped();
};
const togglePlay = () => setPlaying(!playing);
// Pause stops where the song is and keeps the place; Pause again, or Play, carries on from there (notes held across the pause start again).
const togglePause = () => {
  if (!started) return;
  if (pausedAt !== null) { const at = pausedAt; setPlaying(true); $('status').textContent = `Carrying on from row ${at}.`; }
  else if (playing) { const at = Math.floor(engine.position); setPlaying(false); setPaused(at); $('play').title = 'Play: carry on from the pause'; $('status').textContent = `Paused at row ${at}. Play carries on from here.`; }
};
$('pause').addEventListener('click', e => { togglePause(); e.currentTarget.blur(); });
// Panic: every sounding note stops, and held keyjazz keys are let go.
$('cut').addEventListener('click', e => { if (playing) setPlaying(false); engine.cut(); patcher.releaseKeys(); e.currentTarget.blur(); });
$('panic').addEventListener('click', e => { engine.panic(); patcher.releaseKeys(); e.currentTarget.blur(); });
$('play').addEventListener('click', e => { togglePlay(); e.currentTarget.blur(); });

// The Script panel docked beside the pattern editor: shown with it while the Patterns tab is up.
let keysRefresh = () => {};   // set once the floating shortcuts window exists
let scriptDock = false, dockW = 0;
try { scriptDock = localStorage.getItem('webtracker.scriptDock') === '1'; dockW = Number(localStorage.getItem('webtracker.scriptDockW')) || 0; } catch {}
function applyDock(id = 'patterns', relayout = true) {
  document.body.classList.toggle('sdock', scriptDock);
  if (dockW) document.body.style.setProperty('--dock-w', `${dockW}px`);
  $('script-dock').setAttribute('aria-pressed', String(scriptDock));
  $('script-dock').classList.toggle('active', scriptDock);
  if (id === 'patterns') $('pane-script').hidden = !scriptDock;
  if (relayout) try { view.relayout(); } catch {}
}
function toggleDock() {
  scriptDock = !scriptDock;
  try { localStorage.setItem('webtracker.scriptDock', scriptDock ? '1' : '0'); } catch {}
  applyDock(tabs.active);
  if (scriptDock && tabs.active === 'patterns') $('script').focus(); else if (!scriptDock && tabs.active === 'patterns') $('view').focus();
}
$('script-help').addEventListener('click', e => {
  const on = document.body.classList.toggle('shelp');
  $('script-help').setAttribute('aria-pressed', String(on));
  e.currentTarget.blur();
});
$('script-dock').addEventListener('click', e => { toggleDock(); e.currentTarget.blur(); });
$('dock-grip').addEventListener('mousedown', e => {
  e.preventDefault();
  const move = m => { dockW = Math.max(240, Math.min(window.innerWidth - 360, window.innerWidth - m.clientX)); applyDock(tabs.active); };
  const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); try { localStorage.setItem('webtracker.scriptDockW', String(dockW)); } catch {} };
  addEventListener('mousemove', move); addEventListener('mouseup', up);
});
// The script / scratch splitter and the help column's width: dragged, remembered.
{
  const root = document.body, num = k => { try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; } };
  const save = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };
  const sw = num('webtracker.scriptW'), kw = num('webtracker.keysW');
  if (sw) root.style.setProperty('--script-w', `${sw}px`);
  if (kw) root.style.setProperty('--keys-w', `${kw}px`);
  const drag = (grip, onMove, key) => grip.addEventListener('mousedown', e => {
    e.preventDefault();
    let v = 0;
    const move = m => { v = onMove(m); },
      up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); if (v) save(key, v); };
    addEventListener('mousemove', move); addEventListener('mouseup', up);
  });
  drag($('script-split'), m => {
    const left = $('script-left').getBoundingClientRect().left, room = $('pane-script').querySelector('.pane-main').getBoundingClientRect().width;
    const w = Math.round(Math.max(280, Math.min(room - 300, m.clientX - left)));
    root.style.setProperty('--script-w', `${w}px`);
    return w;
  }, 'webtracker.scriptW');
  drag($('keys-grip'), m => {
    const w = Math.round(Math.max(200, Math.min(window.innerWidth - 400, window.innerWidth - m.clientX - (root.classList.contains('sdock') ? 0 : 8))));
    root.style.setProperty('--keys-w', `${w}px`);
    return w;
  }, 'webtracker.keysW');
}
// Full-screen panes. Switching with an F-key or a click focuses the pane's main element.
let shaderView = null, dspView = null, nsView = null;
let sampleBrowser = null;
let replaceTarget = null;   // the slot a Replace button was pressed on, while the file chooser is open   // the sample browser (made further down); leaving the Samples screen stops what it is playing
let tabBefore = 'arrange', tabNow = 'arrange';   // where the Info close button goes back to (the app opens on Song)
let browser = null;   // the left panel, made below
let paramFloats = null;   // the pinned parameter panels, made once the patcher exists
// The browser shows the list that belongs to the view: patterns for Song and Pattern, machines for Instrument.
function showBrowserFor(id) { browser?.showView(id); const section = { arrange: 'patterns', patterns: 'patterns', instruments: 'machines', samples: 'samples' }[id]; if (section && browser) browser.show(section); }
// Keyboard focus for "the machine list": it lives in the browser, which is switched to it; with the browser closed the graph takes the focus.
const focusMachines = () => { if (browser?.on) browser.show('machines'); (browser?.on ? $('inst-list') : $('patch')).focus(); };
let onArrange = () => {};   // set once the mixer and the arrangement fit exist: the tabs may open on the arrangement before then
const tabs = createTabs({
  onChange: id => { if (id === 'instruments' && (tabNow === 'patterns' || tabNow === 'arrange')) showLaneInstrument(); if (id !== 'samples') sampleBrowser?.stop(); if (id === 'dsp') dspView?.open(patcher?.instrument); if (id === 'nodeseq') nsView?.refresh(); if (id === 'arrange') onArrange(); nsFlags(); if (id === 'shader') { shaderView?.load(); if (!vizOn) config.set('visualOn', true); } if (id !== tabNow) { tabBefore = tabNow; tabNow = id; } applyDock(id); keysRefresh(id); showBrowserFor(id); paramFloats?.setVisible(['arrange', 'patterns', 'instruments', 'samples'].includes(id)); requestAnimationFrame(() => { fitArrangement(); syncFloat(); placeViz(); placeMeters(); }); },
  tabs: [
    // The first-class views, in the order of their keys: Song (the arrangement) opens first.
    { id: 'arrange', key: 'F1', el: $('pane-arrange'), button: $('tab-arrange'), focus: $('seq') },
    { id: 'patterns', key: 'F2', el: $('pane-patterns'), button: $('tab-patterns'), focus: $('view') },
    { id: 'instruments', key: 'F3', el: $('pane-instruments'), button: $('tab-instruments'), focus: { focus: () => focusMachines() } },
    { id: 'samples', key: 'F4', el: $('pane-samples'), button: $('tab-samples'), focus: $('smp') },
    { id: 'config', key: 'F11', el: $('pane-config'), button: $('tab-config'), focus: $('cfg') },
    { id: 'script', key: null, combo: e => e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey && e.code === 'KeyS', el: $('pane-script'), button: $('tab-script'), focus: $('script') },
    { id: 'shader', key: null, combo: e => e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey && e.code === 'KeyG', el: $('pane-shader'), button: $('tab-shader'), focus: $('shader-input') },
    { id: 'dsp', key: null, combo: e => e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey && e.code === 'KeyI', el: $('pane-dsp'), button: $('tab-dsp'), focus: $('dsp-src') },
    { id: 'nodeseq', key: null, combo: e => e.ctrlKey && e.altKey && !e.metaKey && !e.shiftKey && e.code === 'KeyN', el: $('pane-nodeseq'), button: $('tab-nodeseq'), focus: { focus: () => nsView?.focus() } },
    { id: 'info', key: 'F10', el: $('pane-info'), button: $('tab-info'), focus: { focus: () => (!$('info').hidden ? $('info') : $('info-view')).focus() } },
  ],
});
// The app's global shortcuts live in one table (src/ui/kit/keys.js). A few are added further down, next to the thing they drive.
const keys = createKeymap();
popups.attach(document);   // first, so an open popup hears a key before the shortcut table does
keys.attach(document);
keys.otherwise(e => tabs.handleKey(e));   // the F-keys and combos that switch tabs
const inField = e => e.target.matches?.('input:not([type=range]):not([type=checkbox]), textarea, select');
const onLaneScreen = () => project && (tabs.active === 'arrange' || tabs.active === 'patterns');
const here = () => (tabs.active === 'arrange' ? seqView : view).tick;   // the row the cursor is on

// The graph editor: undo and redo (not while typing in a field), the node help, rename the selected instrument
const onGraph = e => tabs.active === 'instruments' && !inField(e);
keys.bind('Mod+KeyZ', () => patcher.undo(), { when: onGraph, name: 'Undo (graph)' });
keys.bind('Mod+Shift+KeyZ', () => patcher.redo(), { when: onGraph, name: 'Redo (graph)' });
keys.bind('Mod+KeyY', () => patcher.redo(), { when: onGraph, name: 'Redo (graph)' });
keys.bind('Mod+Shift+KeyY', () => patcher.redo(), { when: onGraph, name: 'Redo (graph)' });
// Shift+F1 on the graph screen shows the help of the selected node (plain F1 is the Song view, as everywhere), or hides it if it is showing.
// With no node selected there is no help to show, so the key goes on to switch tabs as usual.
const toggleNodeHelp = () => {
  if (!nodeHelp.hidden) { hideHelp(); return true; }
  return patcher.helpSelected() === true;
};
keys.bind('Shift+F1', () => toggleNodeHelp() || false, { when: () => tabs.active === 'instruments', name: 'Help for the selected node' });
keys.bind('Ctrl+F2', () => renameInstrumentBox(), { when: () => tabs.active === 'instruments' && project, name: 'Rename the selected instrument' });

// Windows and panels
keys.bind('Ctrl+Alt+KeyD', () => toggleDock(), { name: 'Dock' });
keys.bind('Ctrl+Alt+KeyF', () => { const on = perf.toggle(); $('status').textContent = on ? 'Frame timing on (Ctrl+Alt+F to close).' : 'Frame timing off.'; }, { name: 'Frame timing' });
keys.bind('Ctrl+Alt+KeyM', () => toggleMeters(), { name: 'Meters' });
keys.bind('Ctrl+Alt+KeyV', () => toggleViz(), { name: 'Visuals' });
keys.bind('Ctrl+Alt+KeyO', () => toggleScope(), { name: 'Scope' });
keys.bind('Ctrl+Alt+KeyH', () => toggleHelp(), { name: 'Help' });

// Recording and MIDI
keys.bind('Ctrl+Shift+KeyR', () => setRecording(!recording), { when: () => project, name: 'Arm or disarm MIDI recording' });
keys.bind('Alt+KeyV', () => {
  const on = !config.get('midiVelocity'); config.set('midiVelocity', on); midiSay(on ? 'MIDI velocity on: key velocity is played and written.' : 'MIDI velocity off: the default volume, nothing written.');
}, { when: () => project, name: 'MIDI velocity on and off' });

// Alt+Up / Alt+Down: the song's tempo, 1 bpm at a time (10 with Shift).
const nudgeTempo = by => () => {
  const bpm = Math.max(20, Math.min(400, project.song.bpm + by));
  if (bpm !== project.song.bpm) { project.song.bpm = bpm; $('bpm').value = bpm; songChanged(); }
  $('status').textContent = `Tempo ${bpm} bpm.`;
};
keys.bind('Alt+ArrowUp', nudgeTempo(1), { when: () => project, name: 'Tempo up 1 bpm' });
keys.bind('Alt+ArrowDown', nudgeTempo(-1), { when: () => project, name: 'Tempo down 1 bpm' });
keys.bind('Alt+Shift+ArrowUp', nudgeTempo(10), { when: () => project, name: 'Tempo up 10 bpm' });
keys.bind('Alt+Shift+ArrowDown', nudgeTempo(-10), { when: () => project, name: 'Tempo down 10 bpm' });

// Alt+S: solo the lane under the cursor (the other lanes let go and play nothing); again to bring everyone back.
keys.bind('Alt+KeyS', () => {
  const li = seqView.lane, on = project.editor.solo(li), name = project.lanes[li]?.id;
  const text = on === null ? 'The master lane cannot be soloed.' : on ? `${name} solo.` : project.lanes.some(l => l.solo) ? `${name} unsoloed.` : 'Solo off: every lane plays.';
  seqView.say(text); view.say(text);
}, { when: onLaneScreen, name: 'Solo the lane under the cursor' });
// Alt+M: silence the lane under the cursor whatever its marks say (the pair of Alt+S); again to bring it back.
keys.bind('Alt+KeyM', () => {
  const li = seqView.lane, name = project.lanes[li]?.id, on = project.editor.silence(li);
  const text = on ? `${name} muted.` : `${name} is back on.`;
  seqView.say(text); view.say(text);
  seqView.draw?.(); view.draw?.();
}, { when: onLaneScreen, name: 'Mute the lane under the cursor' });

// Transport: F5 play song, F6 play from the cursor, F7 play the row, F8 stop, F9 follow, Pause
const transport = { F5: () => setPlaying(true), F6: () => setPlaying(true, here()), F7: () => engine.playRow(here()), F8: () => setPlaying(false), F9: () => toggleFollow(), Pause: () => togglePause() };
const transportNames = { F5: 'Play the song', F6: 'Play from the cursor', F7: 'Play the row', F8: 'Stop', F9: 'Follow mode', Pause: 'Pause' };
for (const [key, run] of Object.entries(transport)) keys.bind(key, () => { if (started || key === 'F9') run(); }, { name: transportNames[key] });

// Song info: a plain text page of notes and greetings, kept in the project.
const infoStatus = () => { const t = $('info').value; $('info-status').textContent = `${t ? t.split('\n').length : 0} lines · ${t.length} characters`; };
// Not editing, the text is shown with its web addresses as links; editing is a plain text box.
const renderInfo = () => {
  const box = $('info-view');
  box.replaceChildren();
  for (const [i, part] of $('info').value.split(/(https?:\/\/[^\s<>"']+)/g).entries()) {
    if (i % 2 === 0) { box.append(part); continue; }
    const url = part.replace(/[.,;:!?)\]]+$/, ''), a = document.createElement('a');
    a.href = url; a.textContent = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    box.append(a, part.slice(url.length));
  }
};
const editInfo = on => {
  if (!on) renderInfo();
  $('info').hidden = !on; $('info-view').hidden = on;
  $('info-edit').textContent = on ? 'Done' : 'Edit';
  (on ? $('info') : $('info-view')).focus();
};
$('info-close').addEventListener('click', () => tabs.show(tabBefore === 'info' ? 'arrange' : tabBefore));
$('info-edit').addEventListener('click', () => editInfo(!$('info').hidden === false));
$('info-view').addEventListener('dblclick', () => editInfo(true));
$('info').addEventListener('keydown', e => { if (e.key === 'Escape') { editInfo(false); e.preventDefault(); } });
$('info').addEventListener('input', () => {
  if (project) { if ($('info').value) project.song.info = $('info').value; else delete project.song.info; }
  infoStatus();
});

// Follow mode: the grids move with the playing row instead of the row marker moving. F9 or the button; remembered here.
let following = config.get('follow');
const syncFollow = () => $('follow').setAttribute('aria-pressed', String(following));
const toggleFollow = () => { if (following && (seqView.resume() | view.resume())) return; config.set('follow', !following); };   // while paused by moving the caret, it follows again first
config.onChange((k, v) => { if (k === 'follow') { following = v; syncFollow(); } });
$('follow').addEventListener('click', () => { toggleFollow(); $('follow').blur(); });
syncFollow();

// The instrument editor shows the machine of the lane the cursor is in (a setting on the Config tab).
let lastLane = -1;
let floatWanted = false;   // the floating parameter window is on: it needs the cursor lane's machine
// F3 from the pattern editor or the arrangement opens the graph of the lane the cursor is in
function showLaneInstrument() {
  const id = project?.lanes?.[view.lane]?.instrument;
  if (!id || id === patcher.instrument || !(id in project.instruments)) return;
  patcher.show(id);
  renderInstList();
}
function followLane(laneIdx) {
  if (laneIdx === lastLane) return;
  lastLane = laneIdx;
  const id = project?.lanes[laneIdx]?.instrument;
  if ((!config.get('followLane') && !floatWanted) || !id || id === patcher.instrument || !(id in project.instruments)) return;
  patcher.show(id);
  renderInstList();
  if (floatWanted) syncFloat();
}

// The machine help panel (Ctrl+Alt+H, or the pattern editor's right-click menu): what the cursor lane's columns and commands do.
// The song presets as the node panels' preset rows and the pattern editor's preset popup use them. `node` null: the whole instrument.
// A change to the list changes the Cmd columns' tables, so the instrument's lanes are rebuilt.
const songPresets = {
  list: (id, node) => (project?.instruments[id]?.presets ?? []).filter(p => (p.node ?? null) === (node ?? null)),
  save(id, node, name) {
    const def = project.instruments[id];
    const made = presets.addPreset(def, presets.capturePreset(def, NODE_TYPES, (n, param) => readLiveParam(id, n, param), name, node));
    refreshLanes(id); renderPresetList();
    return made;
  },
  overwrite(id, presetId) {
    const def = project.instruments[id], p = presets.findPreset(def, presetId);
    presets.overwritePreset(def, presetId, presets.capturePreset(def, NODE_TYPES, (n, param) => readLiveParam(id, n, param), '', p?.node ?? null));
    refreshLanes(id);
  },
  rename(id, presetId, name) { presets.renamePreset(project.instruments[id], presetId, name); refreshLanes(id); renderPresetList(); },
  remove(id, presetId) { presets.removePreset(project.instruments[id], presetId); refreshLanes(id); renderPresetList(); },
  recall: (id, presetId) => applySongPreset(id, presetId),
  // who a new preset can be for, from the pattern popup: the instrument, and each node whose panel shows its preset row
  scopes: id => [null, ...(project?.instruments[id]?.graph.nodes ?? []).filter(n => NODE_TYPES[n.type] && !NODE_TYPES[n.type].master && presets.presetRowShown(n, NODE_TYPES[n.type])).map(n => n.id)],
};
// The windows to read in (tutorial, machine help, a pattern as code) share a text size: Ctrl+wheel over one, or the Config tab.
const showHelpSize = () => document.documentElement.style.setProperty('--help-font', `${config.get('helpFontSize')}px`);
config.onChange(k => { if (k === 'helpFontSize') showHelpSize(); });
showHelpSize();
document.addEventListener('wheel', e => {
  if (!e.ctrlKey || !e.target.closest?.('.fw, .mh')) return;
  e.preventDefault();   // (the browser does not zoom the page as well)
  config.set('helpFontSize', Math.max(8, Math.min(40, config.get('helpFontSize') + (e.deltaY < 0 ? 1 : -1))));
}, { passive: false });
const help = createMachineHelp({ onInsert: (id, row) => view.typeCommand(id, row?.value ?? null) });
const toggleHelp = () => { if (project) help.toggle(project.lanes[view.lane]); };
const view = createTrackerView({
  songPresets,
  follow: () => following,
  el: $('view'), statusEl: $('cursor'), undoEl: $('seq-undo'), transport: engine.transport, onToggle: togglePlay,
  onBack: () => tabs.show('arrange'),
  onRow: tick => { if (started) engine.playRow(tick); },
  onMove: (lane, tick) => { seqView.goto(lane, tick); followLane(lane); help.update(project?.lanes?.[lane]); livePanel?.follow(); },
  onHelp: (lane, id) => help.show(project.lanes[lane], id),
  onCode: (lane, tick, from, to) => showAsCode(project.lanes[lane], tick, from, to),
  // Ctrl+Alt+Up / Down (nothing selected): one more or one fewer note column (a Note and a Vol) for the machine of the cursor lane
  onNoteColumns: (lane, dir) => {
    const def = project.instruments[lane.instrument];
    if (!def) return `${lane.id} has no machine of its own to give a column.`;
    const n = def.noteColumns ?? 1, to = n + dir;
    if (to > 8) return `${lane.instrument} already has 8 note columns.`;
    if (to < 1) return 'A machine keeps at least one note column.';
    def.noteColumns = to;
    reloadInstrument(lane.instrument);
    songChanged();
    return `${lane.instrument}: ${to} note column${to === 1 ? '' : 's'} (Note + Vol each).`;
  },
  onSong: () => songChanged(),
  readParam: slot => engine.registry.values[slot],
  onNote: (instrument, note, on, vel = 1) => { if (!started) return; if (on) engine.noteOn(instrument, note, vel); else engine.noteOff(instrument, note); },
});
// ---- Code lanes (src/live/): clips of code that play the other machines ----
const barTicks = () => Math.max(1, Math.round(project?.song?.beatsPerBar ?? 4)) * (project?.song?.ticksPerBeat ?? 4);
const liveMachines = () => new Set(Object.keys(project?.instruments ?? {}).filter(id => id !== 'master' && !isLiveMachine(project.instruments[id])));
const liveResolve = () => paramResolver(project.instruments, engine.registry.slots, engine.registry.meta);
// What the engine plays for a code lane (asked by engine.setLane for every lane it sends).
engine.liveOf = id => {
  const lane = project?.lanes?.find(l => l.id === id);
  if (!lane?.liveLane) return null;
  try { return livePayload(lane, { songLength: project.song.length, barTicks: barTicks(), instruments: project.instruments, resolve: liveResolve(), epoch: engine.registry.slots.size }); }
  catch (err) { console.error(err); return null; }
};
// "As code" in the pattern editor's menu: the columns from..to of the pattern under the cursor, written in the pattern language.
const patternCode = createPatternCode(), tutorial = createTutorialWindow();
function showAsCode(lane, tick, from, to) {
  const pattern = lane.patterns[placementAt(lane, tick).puid], { instruments } = project;
  const columns = lane.columns.map(c => {
    const machine = c.target ?? lane.instrument;
    return { ...c, machine, plain: c.kind === 'param' && isPlainName(instruments, engine.registry.slots, machine, c.node, c.param) };
  });
  const chosen = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  patternCode.show({ title: `${lane.id} · ${pattern.name ?? ''} · as code`, rows: pattern.rows, columns, chosen, barTicks: barTicks() });
}
const sendLane = l => engine.setLane({ id: l.id, instrument: l.instrument, columns: l.columns, pages: l.pages, mask: l.mask, auto: l.auto });
function sendLiveLanes() { for (const l of project?.lanes ?? []) if (l.liveLane) sendLane(l); }
const livePanel = createLivePanel({
  config,
  host: $('pane-patterns').querySelector('.pane-main'),
  context: () => {
    const lane = project?.lanes?.[view.lane];
    if (!lane?.liveLane) return null;
    const placement = placementAt(lane, view.tick);
    return { lane, placement, puid: placement?.puid ?? null, clip: placement ? lane.patterns[placement.puid] : null };
  },
  compile: (code, clip) => liveCompiled(code, { ticks: clip.rows?.length ?? clip.length, barTicks: barTicks(), machines: liveMachines(), resolve: liveResolve(), epoch: engine.registry.slots.size }),
  apply: (lane, puid, code) => { lane.patterns[puid].code = code; sendLane(lane); songChanged(); },
  insert: () => {
    const li = view.lane, lane = project.lanes[li], bars = 4;
    const puid = project.editor.insertPattern(li, view.tick, { rows: bars * barTicks() });
    if (!puid) return false;
    lane.patterns[puid].code = starterCode([...liveMachines()]);
    sendLane(lane); seqView.draw?.(); view.draw?.();
    return true;
  },
  playTick: () => (playing ? Atomics.load(engine.transport, 0) + (engine.transport[2] ?? 0) / 65536 : null),
  bar: () => ({ barTicks: barTicks(), beatTicks: project?.song?.ticksPerBeat ?? 4 }),
  back: () => $('view').focus(),
  tutorial: () => tutorial.toggle(),
});
// Enter in the grid on a code lane edits the clip under the caret (or puts one there).
$('view').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || !livePanel.shown) return;
  if (livePanel.edit()) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

// The sample lists of the pickers: every normal sample, and the tap slots that hold a take or that an instrument already
// plays; the other tap slots are left out unless Config says to show them.
const pickableSamples = () => {
  const used = new Set(Object.values(project.instruments ?? {}).flatMap(d => Object.values(d.samples ?? {}).flat()));
  return Object.entries(project.samples).filter(([id, smp]) => !isPool(id) || smp.taken || used.has(id) || config.get('tapSlots')).map(([id]) => id);
};
const seqView = createSequenceView({
  follow: () => following,
  el: $('seq'), statusEl: $('seq-status'), undoEl: $('seq-undo'), listEl: $('seq-list'), transport: engine.transport, onToggle: togglePlay,
  onOpen: (lane, tick, { solo = false } = {}) => { if (!solo || !view.enterSolo(lane, tick)) view.goto(lane, tick); tabs.show('patterns'); },
  onMove: (lane, tick) => { mixer.cursor(); view.goto(lane, tick); followLane(lane); help.update(project?.lanes?.[lane]); livePanel?.follow(); },
  onParams: () => setFloat(true),
  onPopout: (li, t) => showPatternAt(li, t),
  instruments: () => listedInstruments(),
  unassigned: () => { const used = new Set(project.lanes.map(l => l.instrument)); return listedInstruments().filter(id => !used.has(id)); },
  newKinds: () => [
    ...Object.entries(synthKinds).filter(([k]) => k !== 'empty').map(([k, { label }]) => ({ value: `synth:${k}`, label })),
    { value: 'sampler', label: 'Sampler (plays a sample)', disabled: !$('new-inst-sample').value },
    { value: 'synth:empty', label: synthKinds.empty.label },
  ],
  onNewInstrument: (value, side) => makeInstrument(value, '', side),
  onAddLane: (id, side) => { try { const at = cursorLane(), lane = addLaneFor(id); placeLane(lane.id, at, side); projStatus(`Added lane ${lane.id}.`); } catch (err) { projStatus(err.message); } },
  onMoveLane: (id, d) => {   // Ctrl+Shift+Left / Right in the Sequence Editor: the cursor stays on the lane and the row
    const tick = seqView.tick;
    reshape(() => { ops.moveLane(project, id, d); return { lane: id }; }, { keepPlaying: true });
    const at = project.lanes.findIndex(l => l.id === id);
    if (at >= 0) { seqView.goto(at, tick); view.goto(at, 0); followLane(at); }
  },
  onBounce: info => bounceToSample(info),
  onSeek: tick => { if (!started) return; if (playing) engine.play(tick); else setPlaying(true, tick); },
  onSong: () => songChanged(),
  onShape: li => { mixer?.refresh(); const l = project?.lanes?.[li]; if (l) engine.setLane({ id: l.id, instrument: l.instrument, columns: l.columns, pages: l.pages, mask: l.mask, auto: l.auto }); },
});

// ---- The mixer under the arrangement ----
// Each strip proxies the Out node of its lane's instrument; its gain and master switch are written to that node, and to the running engine.
const mixer = createMixer({
  el: $('mixer'),
  lanes: () => project?.lanes ?? [],
  instruments: () => project?.instruments ?? {},
  cursorLane: () => seqView.lane,
  // the value goes to the running engine only (a test gain)
  hear: (inst, nodeId, name, value) => { const address = `${inst}.${nodeId}.${name}`; if (engine.registry.slots.has(address)) engine.set(address, value); },
  // the value goes into the project's Out node as well
  setParam: (inst, nodeId, name, value) => {
    const node = project.instruments[inst].graph.nodes.find(n => n.id === nodeId);
    node.params = { ...node.params, [name]: value };
    const address = `${inst}.${nodeId}.${name}`;
    if (engine.registry.slots.has(address)) engine.set(address, value);
  },
  solo: li => { project.editor.solo(li); seqView.draw?.(); },
  silence: li => { project.editor.silence(li); seqView.draw?.(); view.draw?.(); },
  openInstrument: inst => { patcher.show(inst); renderInstList(); tabs.show('instruments'); },   // a strip's goto button
});
engine.onLevels = peaks => mixer.levels(peaks);
let mixerDock = null;   // made below, once the meters are (the bottom of the window is laid out by layoutBottom)
const bottomExtra = () => mixerDock?.shownHeight() ?? 0;   // what the mixer dock takes off the views
let metersBand = null;   // set once the meters exist: the height of the meter band while it is open
const roomBelow = () => bottomExtra() + (metersBand?.() ?? 0);   // everything between the views and the bottom of the window, apart from the status bar

// ---- Scripts ----
// A script runs in a Worker on a copy of the pattern under the pattern editor's cursor (or its selection) and gives back
// the cells to change, which go in as one undo step. See src/script/.
const scriptTarget = () => {
  if (!project?.editor) return { error: 'Open or start a project first.' };
  const li = view.lane, lane = project.lanes[li], pl = lane && placementAt(lane, view.tick);
  if (!pl) return { error: 'There is no pattern under the cursor in the pattern editor: put the cursor in one first (F2).' };
  const pat = lane.patterns[pl.puid], len = Math.min(pl.length, pat.rows.length), r = view.selection;
  const columns = lane.columns.map(c => ({ kind: c.kind, token: c.token, label: c.label, key: c.key, ...(c.param ? { param: c.param, node: c.node, base: c.base } : {}) }));
  const selection = r ? { r0: Math.max(0, r.t0 - pl.start), r1: Math.min(len - 1, r.t1 - pl.start), c0: r.c0, c1: r.c1 } : null;
  const shared = lane.placements.filter(p => p.puid === pl.puid).length;
  if (shared > 1 && config.get('midiShared') === 'ask') return { error: `This pattern is used ${shared} times: clone it first (Ctrl+G in the pattern editor), or let MIDI and scripts write into shared patterns in Config.` };
  return {
    request: { pattern: { name: pat.name, lane: lane.id, instrument: lane.instrument, columns, rows: pat.rows.slice(0, len) }, selection, cursor: { row: view.tick - pl.start, col: view.col } },
    apply: edits => project.editor.setCells(li, edits.map(e => ({ tick: pl.start + e.row, col: e.col, token: e.token })), 'script'),
    label: `${lane.id} ${pat.name}${shared > 1 ? ` (used ${shared} times)` : ''}`,
  };
};
const scriptRunner = createScriptRunner({ limit: () => config.get('scriptLimit') });
const scriptScreen = createScriptScreen({
  area: $('script'), hl: $('script-hl'), viz: $('script-viz'), runButton: $('script-run'), status: $('script-status'), out: $('script-out'), line: $('script-line'),
  runner: scriptRunner,
  target: scriptTarget,
  onText: text => { if (project) { if (text) project.song.script = text; else delete project.song.script; } },
  midi: () => ({ window: config.get('midiWindow'), order: config.get('midiOrder') }),
});
// The scratch pattern: a grid to explore triggers in before anything is written to a pattern. The script fills it
// (each tbin goes to the next column), and 'send to pattern' writes it into the pattern under the cursor.
const scratch = createScratch({
  el: $('scratch'),
  run: (code, rows) => scriptRunner.run({
    code, scratch: true, selection: null,
    pattern: { name: 'scratch', lane: 'scratch', instrument: '', columns: Array.from({ length: 8 }, (_, i) => ({ kind: 'note', token: 'note', label: `N${i + 1}`, key: `note:${i}` })), rows: Array.from({ length: rows }, () => Array(8).fill('...')) },
  }),
  getCode: () => scriptScreen.text,
  insert: text => scriptScreen.insert(text),
  say: text => scriptScreen.say(text),
  send: cols => {
    const t = scriptTarget();
    if (t.error) return t.error;
    const { columns, rows } = t.request.pattern, sel = t.request.selection;
    const noteCols = columns.flatMap((c, i) => (c.token === 'note' ? [i] : []));
    const res = sendEdits(cols, noteCols, sel ? sel.r0 : 0, rows.length);
    if (res.error) return `Not sent: ${res.error}.`;
    const n = t.apply(res.edits);
    return `${t.label}: ${n} cell${n === 1 ? '' : 's'} written from the scratch pattern.`;
  },
  voice: () => {
    if (!started) return { error: 'Click the first screen to start the audio first.' };
    const id = project?.lanes?.[view.lane]?.instrument;
    if (!id || id === 'master') return { error: 'Put the pattern cursor in a lane with an instrument (pattern editor) to hear the grid.' };
    return { on: m => engine.noteOn(id, m, 1), off: m => engine.noteOff(id, m), tickMs: () => 60000 / (project.song.bpm * project.song.ticksPerBeat) };
  },
});

// Ctrl+Alt+R in the pattern editor: run the whole script on the pattern there.
keys.bind('Ctrl+Alt+KeyR', () => {
  view.say('Running the script...');
  scriptScreen.run().then(text => view.say(text));
}, { when: () => tabs.active === 'patterns', name: 'Run the script on the pattern' });

// ---- the floating parameter window ----
// The exposed sliders of the cursor lane's machine, over the pattern editor or the arrangement; the graph's own dock covers the rest.
// The window that follows the cursor lane's machine. Its title bar has a pin: that keeps a panel for the machine open (see paramfloats.js).
const followPanel = createFloating({
  id: 'follow', title: 'parameters', storageKey: 'webtracker.floatPos',
  buttons: [{ text: '\u21f1', title: 'Pop this panel out into a window of its own; closing that window brings it back', onClick: () => popOutFollow() }, { text: 'pin', title: 'Keep a panel for this machine open until it is closed (a second press puts it away)', onClick: () => { if (patcher.instrument) paramFloats.toggle(patcher.instrument); } }],
  onClose: () => setFloat(false),
});
followPanel.content.id = 'float-scroll';   // the patcher fills it (the id is also the hook for the styling of a meta machine's wide rows)
// The follow panel in a window of its own: the same rows, following the same machine. Closing the window brings the panel back.
let followPopout = null;
function popOutFollow() {
  if (followPopout) return;
  const win = openPopout({ title: 'parameters', onClosed: popInFollow });
  if (!win) { view.say('The browser blocked the pop-out window: allow pop-ups for this page.'); return; }
  followPopout = { win, panel: patcher.floatPanel(win.host, win.doc) };
  followPanel.setAway(true);
  syncFloat();
}
function popInFollow() {
  if (!followPopout) return;
  followPopout.panel.release(); followPopout = null;
  followPanel.setAway(false);
  syncFloat();
}
const syncFloat = () => {
  const show = floatWanted && (tabs.active === 'patterns' || tabs.active === 'arrange');
  patcher.float(show);
  $('float-toggle').setAttribute('aria-pressed', String(floatWanted));
  if (show) followPanel.setTitle(`${patcher.instrument ?? ''} · parameters`);
  if (followPopout) followPopout.win.doc.title = `${patcher.instrument ?? ''} · parameters`;
  if (followPopout && !floatWanted) followPopout.win.close();   // switching the floating window off takes its pop-out with it
};
const setFloat = on => {
  floatWanted = on;
  try { localStorage.setItem('webtracker.float', on ? '1' : '0'); } catch {}
  if (on) { lastLane = -1; followLane(seqView.lane); }
  syncFloat();
};
{
  try { floatWanted = localStorage.getItem('webtracker.float') === '1'; } catch {}
  $('float-toggle').addEventListener('click', e => { setFloat(!floatWanted); e.currentTarget.blur(); });
  keys.bind('Ctrl+Alt+KeyP', () => setFloat(!floatWanted), { name: 'Floating parameter window' });
}

// ---- MIDI keyboard ----
// Plays the machine under the cursor (the selected instrument in the graph view, the sample on the sample screen), enters
// notes at the cursor in the pattern editor, and with Rec armed writes them into the playing song on the nearest tick.
const midiVoices = new Map();   // MIDI note -> what its press started, so the release stops that and nothing else
const midiSay = text => { (tabs.active === 'arrange' ? seqView : view).say(text); };
const writer = createMidiWriter({
  lanes: () => project?.lanes ?? [], editor: () => project.editor, length: () => project.song.length, loop: () => (project.song.loop && !project.song.loop.off ? project.song.loop : null),
  settings: () => ({ chord: config.get('midiChord'), window: config.get('midiWindow'), velocity: config.get('midiVelocity'), offs: config.get('midiOffs'), paramStep: config.get('midiParamStep'), shared: config.get('midiShared'), order: config.get('midiOrder') }),
});
// A slider moved while recording: into the cursor lane if it plays that machine, else the first lane that does.
const saidParam = new Set();
function recordParam(instrument, node, param, value) {
  const lanes = project?.lanes ?? [];
  const li = lanes[seqView.lane]?.instrument === instrument ? seqView.lane : lanes.findIndex(l => l.instrument === instrument);
  if (li < 0) return;
  const r = writer.recParam({ li, node, param, value, pos: engine.position - latencyTicks() });
  if (!r.wrote && r.message && !saidParam.has(r.message)) { saidParam.add(r.message); midiSay(r.message); }
}
const setRecording = on => {
  saidParam.clear();
  recording = on;
  $('rec').setAttribute('aria-pressed', String(on));
  if (on) writer.beginPass(); else writer.endPass();
  nsFlags(); nsView?.refresh();
  midiSay(on ? (playing ? 'Recording: play on the MIDI keyboard.' : 'Rec armed: it records while the song plays.') : 'Recording off.');
};
$('rec').addEventListener('click', e => { setRecording(!recording); e.currentTarget.blur(); });
const latencyTicks = () => {
  const ms = engine.health().latency + config.get('midiLatency');   // (with delay compensation on, the position already is where the sound is)
  return ms / (60000 / (project.song.bpm * project.song.ticksPerBeat));
};
const midiIn = createMidiInput({
  channel: () => config.get('midiChannel'),
  onState: ({ on, names, error }) => { if (error) midiSay(error); else if (on) midiSay(names.length ? `MIDI: ${names.join(', ')}` : 'MIDI on, no input found.'); },
  onNote: ({ on, note, vel, time }) => {
    if (!started || !project) return;
    const v = config.get('midiVelocity') ? Math.max(1, vel) / 127 : 1;
    const tab = tabs.active;
    if (!on) {   // a release: stop what the press started, then the writers see it
      const s = midiVoices.get(note);
      midiVoices.delete(note);
      if (s?.id !== undefined) engine.noteOff(s.id, note);
      else if (s?.sample !== undefined) playSample(s.sample, note, false);
      if (recording && playing && (tab === 'arrange' || tab === 'patterns')) writer.recOff({ midi: note, pos: engine.position - latencyTicks() });
      if (tab === 'patterns') {
        const end = writer.stepOff({ midi: note });
        if (end.ended && config.get('midiAdvance') === 'row' && view.lane === end.li && view.tick === end.tick) view.stepRows(1);
      }
      return;
    }
    if (tab === 'patterns' || tab === 'arrange') {
      const li = tab === 'arrange' ? seqView.lane : view.lane, lane = project.lanes[li], id = lane?.instrument;
      if (!id || id === 'master') return;
      const prev = midiVoices.get(note);
      if (prev?.id !== undefined) engine.noteOff(prev.id, note);
      midiVoices.set(note, { id });
      engine.noteOn(id, note, v);
      let result = null;
      if (recording && playing) result = writer.recOn({ li, midi: note, vel, pos: engine.position - latencyTicks() });
      else if (tab === 'patterns') result = writer.stepOn({ li, tick: view.tick, col: view.col, midi: note, vel, time });
      if (result?.message) midiSay(result.message);
    } else if (tab === 'script') {
      scriptScreen.midiNote(note);
    } else if (tab === 'instruments') {
      const id = patcher.instrument;
      if (!id) return;
      midiVoices.set(note, { id });
      engine.noteOn(id, note, v);
    } else if (tab === 'samples' && sampleScreen.selected) {
      midiVoices.set(note, { sample: sampleScreen.selected });
      playSample(sampleScreen.selected, note, true);
    }
  },
});
config.onChange(k => { if (k === 'midiOn') midiIn.enable(config.get('midiOn')); });
if (config.get('midiOn')) midiIn.enable(true);

// The help page of a node (Shift+F1 with a node selected, or the ? on its parameter window): a panel over the instrument screen.
const nodeHelp = $('node-help');
let nodeHelpLayer = null;   // its place on the popup stack while it shows: Escape or Shift+F1 with the focus in it closes it
function showHelp(type) {
  const def = NODE_TYPES[type];
  if (!def) return;
  const page = helpPage(type, def);
  $('node-help-title').textContent = page.title;
  $('node-help-body').innerHTML = page.html;
  nodeHelp.hidden = false;
  nodeHelpLayer?.release();
  nodeHelpLayer = popups.open({ name: 'node help', element: nodeHelp, close: hideHelp, onKey: e => { if (e.key !== 'F1') return false; hideHelp(); return true; }, focusScoped: true, outside: false, doc: document });
  $('node-help-body').scrollTop = 0;
  nodeHelp.focus();
}
function hideHelp() { if (nodeHelp.hidden) return false; nodeHelp.hidden = true; nodeHelpLayer?.release(); $('patch').focus(); return true; }
$('node-help-close').addEventListener('click', hideHelp);
const monoOf = new WeakMap();   // a stereo sample's one-channel mix, for the granular scope
const patcher = createPatcher({
  onEditBild: (id, node) => bildEditor.open(id, node),
  songPresets,
  onHelp: showHelp,
  // the song's tick, for the lines on time and rate sliders: how long it is, how many make a beat, whether to show them and snap to them
  getTiming: () => (project?.song ? { tickMs: 60000 / (project.song.bpm * project.song.ticksPerBeat), perBeat: project.song.ticksPerBeat, lines: config.get('tickLines'), snap: config.get('tickSnap') } : null),
  onNote: (id, note, on) => { if (!started) return; if (on) engine.noteOn(id, note, 1); else engine.noteOff(id, note); },
  canvas: $('patch'), panel: $('patch-panel'), toolsEl: $('patch-tools'), paramPanel: $('patch-scroll'), exposedDock: $('exposed-scroll'), floatDock: $('float-scroll'), onEscape: () => focusMachines(), statusEl: $('patch-status'), nodeTypes: NODE_TYPES,
  onStructure: id => reloadInstrument(id),
  onContext: ({ x, y, replace, wire }) => menu.open(x, y, replace, wire),
  onData: (id, node, msg) => engine.sendToNode(id, node, msg),
  onScope: (id, node, on) => {
    engine.scope(id, node, on);
    if (project?.instruments[id]?.graph.nodes.some(n => n.id === node && n.type === 'granular')) engine.sendToNode(id, node, { type: 'watch', on });   // a granular scope draws its grains
  },
  getGrainSource: (id, node) => {   // the sample a granular node reads, as one channel
    const inst = project?.instruments[id], n = inst?.graph.nodes.find(q => q.id === node);
    if (!n) return null;
    const a = `${id}.${node}.sample`, pick = Math.max(0, Math.floor(engine.registry.slots.has(a) ? engine.registry.get(a) : n.params?.sample ?? 0));
    const s = project.samples[slotsOf(inst.samples?.[node])[pick]];
    if (!s) return null;
    if (!s.right) return s.data;
    let m = monoOf.get(s.data);
    if (!m) monoOf.set(s.data, m = Float32Array.from(s.data, (v, i) => (v + s.right[i]) * 0.5));
    return m;
  },
  readLive: (id, node, name) => { const a = `${id}.${node}.${name}`; return engine.registry.slots.has(a) ? engine.registry.get(a) : undefined; },
  getSampleIds: () => pickableSamples(),
  getSample: id => { const s = project.samples[id]; return s ? { data: s.right ? Float32Array.from(s.data, (v, i) => (v + s.right[i]) * 0.5) : s.data, rate: s.rate } : null; },
  onParam: (id, node, name, value) => {
    presetEdited(id);
    const address = `${id}.${node}.${name}`;
    if (engine.registry.slots.has(address)) engine.set(address, value);
    if (recording && playing) recordParam(id, node, name, value);
  },
});

// The height of the graph area, the pattern editor and the arrangement: drag the bar under each (or Up/Down on it);
// the rest of the screen follows. The choices are remembered in this browser.
// The graph fills the space between the list and the shortcut panel.
if (globalThis.ResizeObserver) new ResizeObserver(() => { const w = $('patch-wrap').clientWidth; if (w > 0) patcher.fit(w - 2); }).observe($('patch-wrap'));
// The arrangement's pattern list: drag the bar between it and the sequence (all the way right hides it; double-click toggles).
{
  const pane = $('pane-arrange'), grip = $('side-grip'), DEFAULT = 320;
  let w = DEFAULT;
  try { const n = localStorage.getItem('webtracker.sideWidth'); if (n !== null) w = Number(n); } catch {}
  const apply = n => {
    w = Math.max(0, Math.min(700, Math.round(n)));
    if (w < 70) w = 0;
    pane.classList.toggle('noside', w === 0);
    if (w) pane.style.setProperty('--side-w', `${w}px`);
    try { localStorage.setItem('webtracker.sideWidth', String(w)); } catch {}
    try { seqView.draw(); } catch {}
  };
  grip.addEventListener('pointerdown', e => {
    grip.setPointerCapture?.(e.pointerId); grip.classList.add('dragging'); e.preventDefault();
    const move = ev => { const r = pane.getBoundingClientRect(); apply(r.right - 12 - 8 - ev.clientX); };
    const up = () => { grip.classList.remove('dragging'); grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  });
  grip.addEventListener('dblclick', () => apply(w ? 0 : DEFAULT));
  grip.addEventListener('keydown', e => {
    const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!d) return;
    apply((w || 0) + d * (e.shiftKey ? 60 : 20)); e.preventDefault();
  });
  apply(w);
}
attachGrip({ grip: $('patch-grip'), key: 'webtracker.graphHeight', get: () => patcher.height, set: h => patcher.resize(h), step: 20, bigStep: 100, normal: 460 });
attachGrip({ grip: $('view-grip'), key: 'webtracker.patternRows', get: () => view.rows, set: n => view.setRows(n), unit: () => view.lineHeight(), step: 1, bigStep: 8, normal: 24 });
// The pattern editor and the arrangement fill the window: the rows shown follow the height that is left (Config: viewFit, seqFit);
// the drag bars are for when that is off. The footer's height changes with the tab (the cursor rows), so the page's bottom padding follows it.
const fitArrangement = () => {
  const foot = $('footer').offsetHeight;
  document.body.style.setProperty('--footer-h', `${foot}px`);
  document.body.classList.toggle('seqfit', config.get('seqFit'));
  document.body.classList.toggle('viewfit', config.get('viewFit'));
  if (config.get('seqFit') && tabs.active === 'arrange') {
    const el = $('seq'), pane = $('pane-arrange'), room = innerHeight - el.getBoundingClientRect().top - foot - roomBelow() - 2;
    document.body.style.setProperty('--arr-h', `${Math.max(0, innerHeight - pane.getBoundingClientRect().top - foot - roomBelow())}px`);   // the panels reach the top of the status bar
    // The rows that fit are found by measuring, not by counting elements (the arrangement has a header line and overlays on top of its rows, and any
    // count of them goes wrong in a way that depends on the last draw): draw, see how tall it came out, add or take away what is over or missing, look again.
    let rows = Math.floor(room / 18);
    for (let pass = 0; pass < 4; pass++) {
      seqView.setRows(rows);
      const drawn = el.querySelectorAll('.r'), height = drawn.length ? drawn[drawn.length - 1].getBoundingClientRect().bottom - el.getBoundingClientRect().top : 0;   // down to the last row (the overlays are taller than the rows, so scrollHeight is no use)
      const spare = Math.floor((room - height) / 18);   // negative: too tall
      if (spare === 0) break;
      rows = seqView.rows + spare;
    }
  }
  if (config.get('viewFit') && tabs.active === 'patterns') {
    // the view is as tall as its rows: add or take away what is over or missing, and look again until nothing more fits
    // (one pass is not enough when the font size makes the measured line height a little off)
    const el = $('view');
    for (let pass = 0; pass < 6; pass++) {
      const room = innerHeight - el.getBoundingClientRect().bottom - foot - roomBelow() - 2, n = Math.floor(room / view.lineHeight());
      if (n === 0) break;
      view.setRows(view.rows + n);
    }
  }
};
addEventListener('resize', fitArrangement);
onArrange = () => { mixer.refresh(); fitArrangement(); };   // from here the arrangement tab refreshes the mixer
if (globalThis.ResizeObserver) new ResizeObserver(() => fitArrangement()).observe($('footer'));
config.onChange(k => { if (k === 'seqFit' || k === 'viewFit') fitArrangement(); });
// A new font size changes the line height: fit again once the grid has been redrawn with it (otherwise rows are left over or missing).
config.onChange(k => { if (k === 'fontSize') requestAnimationFrame(fitArrangement); });
attachGrip({ grip: $('seq-grip'), key: 'webtracker.arrangementRows', get: () => seqView.rows, set: n => seqView.setRows(n), unit: () => 18, step: 1, bigStep: 8, normal: 24 });

// The keyboard shortcuts of the screen in view, in a small floating window: the Shortcuts button opens and closes it, Esc
// closes it, and its title bar drags it. Its text is a copy of the screen's own shortcut list, taken when it opens and when the
// screen changes. (The old fixed panels are always hidden; the script tutorial and the arrangement's pattern list stay.)
(() => {
  document.body.classList.add('nokeys');
  const box = $('keys-float'), body = $('keys-float-body'), button = $('keys-toggle');
  const PANES = { patterns: 'pane-patterns', samples: 'pane-samples', instruments: 'pane-instruments', arrange: 'pane-arrange' };
  const fill = id => {
    const aside = PANES[id] && document.querySelector(`#${PANES[id]} .keys`);
    body.replaceChildren();
    if (!aside) { body.append(Object.assign(document.createElement('p'), { textContent: 'This screen has no shortcut list of its own.' })); return; }
    for (const n of aside.children) if (!['seq-side', 'seq-tools'].includes(n.id) && n.tagName !== 'H3') body.append(n.cloneNode(true));
    $('keys-float-title').textContent = `Shortcuts: ${id === 'arrange' ? 'arrangement' : id}`;
    narrow();
  };
  // The find box: a shortcut stays when its key and its text together hold every word typed (as whole or partial words).
  const find = $('keys-find');
  const narrow = () => {
    const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
    body.querySelector('.none')?.remove();
    let shown = 0;
    for (const dl of body.querySelectorAll('dl')) {
      const kids = [...dl.children];
      for (let i = 0; i < kids.length; i += 2) {
        const text = `${kids[i].textContent} ${kids[i + 1]?.textContent ?? ''}`.toLowerCase(), keep = words.every(w => text.includes(w));
        kids[i].hidden = !keep; if (kids[i + 1]) kids[i + 1].hidden = !keep;
        if (keep) shown++;
      }
    }
    if (words.length && !shown) body.append(Object.assign(document.createElement('p'), { className: 'none', textContent: 'No shortcut has all of those words.' }));
  };
  find.addEventListener('input', narrow);
  let layer = null;   // its place on the popup stack while it shows
  const open = id => {
    fill(id); box.hidden = false; button.setAttribute('aria-pressed', 'true');
    layer?.release();
    layer = popups.open({ name: 'shortcut list', element: box, close, outside: false, doc: document });   // Esc closes it from anywhere, before anything else sees the key
  };
  const close = () => { if (box.hidden) return false; box.hidden = true; layer?.release(); button.setAttribute('aria-pressed', 'false'); return true; };
  button.addEventListener('click', () => { if (box.hidden) open(tabs.active); else close(); button.blur(); });
  $('keys-float-close').addEventListener('click', close);
  // dragging by the title bar
  $('keys-float').querySelector('header').addEventListener('mousedown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    const r = box.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = m => { box.style.left = `${Math.max(0, Math.min(innerWidth - 60, m.clientX - dx))}px`; box.style.top = `${Math.max(0, Math.min(innerHeight - 30, m.clientY - dy))}px`; box.style.right = 'auto'; };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
    addEventListener('mousemove', move); addEventListener('mouseup', up);
  });
  keysRefresh = id => { if (!box.hidden) fill(id); };
})();

// The floating insert menu lives over the patcher canvas.
// The bild node's popup: its patch of building blocks (src/ui/bildpop.js); every change rebuilds the instrument, so it sounds at once.
const bildEditor = createBildEditor({
  nodeTypes: NODE_TYPES,
  project: () => project,
  onStructure: id => { reloadInstrument(id); presetEdited(id); },
  onParam: (id, node, name, value) => { presetEdited(id); const address = `${id}.${node}.${name}`; if (engine.registry.slots.has(address)) engine.set(address, value); },
  onNote: (id, note, on) => { if (!started) return; if (on) engine.noteOn(id, note, 1); else engine.noteOff(id, note); },
  getTiming: () => (project?.song ? { tickMs: 60000 / (project.song.bpm * project.song.ticksPerBeat), perBeat: project.song.ticksPerBeat, lines: config.get('tickLines'), snap: config.get('tickSnap') } : null),
  onHelp: showHelp,
});
const menu = createInsertMenu({ parent: $('patch-wrap'), nodeTypes: NODE_TYPES, onPick: (type, at, replacing, wire) => (wire != null ? patcher.insertIntoWire(type, wire) : replacing ? patcher.replace(replacing.id, type) : patcher.add(type, at)) });
$('patch').addEventListener('mousedown', () => menu.close());

const sendSample = (id, node) => {
  slotsOf(project.instruments[id].samples[node]).forEach((sampleId, slot) => {
    if (project.samples[sampleId]) engine.sendToNode(id, node, sampleMessage(project.samples[sampleId], slot));
  });
};
const loadInst = id => {
  syncSamplerStereo(project.instruments[id], project.samples);
  engine.loadInstrument(id, project.instruments[id].graph);
};
const sendSamples = id => { for (const node of Object.keys(project.instruments[id].samples ?? {})) sendSample(id, node); };

// Song name, tempo and position, shown in the header on every screen.
const songInfo = () => {
  if (!project) return;
  const looping = String(!!project.song.loop && !project.song.loop.off);
  if ($('loopbtn').getAttribute('aria-pressed') !== looping) $('loopbtn').setAttribute('aria-pressed', looping);
  // the estimated length: the loop when it is on, else the whole song, at the song's tempo (a tempo written in the master lane is not counted)
  const song = project.song, loop = loopActive(song), { start, end } = loopRange(song), ticks = loop ? end - start : song.length;
  const seconds = Math.round(ticks * 60 / (song.bpm * (song.ticksPerBeat ?? 4)));
  const clock = `${seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}` : Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  $('songtime').textContent = `~${clock}${loop ? ' loop' : ''}`;
  $('songtime-label').title = `Estimated length at ${song.bpm} bpm: ${ticks} ticks, ${loop ? `the loop (ticks ${start} to ${end - 1})` : 'the whole song'}. A tempo set in the master lane is not counted.`;
  const { name, length } = project.song;
  const tick = Atomics.load(engine.transport, 0);
  $('song-info').textContent = `${name ?? 'untitled'} · row ${String(tick).padStart(2, '0')}/${length}`;
};

const projStatus = text => { $('proj-status').textContent = text; };
// the link to the OSC relay, for the OSC out machines
let oscSaid = null;
const osc = createOscClient({ port: () => config.get('oscPort'), onState: ({ up, error }) => { const said = up ? 'up' : error; if (said === oscSaid) return; oscSaid = said; projStatus(up ? 'OSC relay connected.' : `OSC: ${error}.`); } });

// The lists that depend on what the project holds: instruments, samples, the sample list.
function refreshProjectUi() {
  pushMetaSources();
  const fill = (select, ids) => {
    const keep = select.value;
    select.replaceChildren(...ids.map(id => new Option(id, id)));
    if (ids.includes(keep)) select.value = keep;
  };
  renderInstList();
  fill($('new-inst-sample'), pickableSamples());
  paramFloats?.reconcile();   // pinned panels follow the machines that exist
}

// Alt+Left and Alt+Right are the browser's back and forward; they must not leave the page.
document.addEventListener('keydown', e => { if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) e.preventDefault(); }, true);

// The instruments the list shows: all but the master lane's.
// The instruments in the order of the lanes that play them (as the mixer shows them), then any that no lane plays, in file order
// (below a divider in the list; Move earlier/later orders those).
const lanedInstruments = () => {
  const ids = Object.keys(project.instruments);
  return [...new Set((project.lanes ?? []).map(l => l.instrument))].filter(id => id !== MASTER && ids.includes(id));
};
const listedInstruments = () => {
  const byLane = lanedInstruments();
  return [...byLane, ...Object.keys(project.instruments).filter(id => id !== MASTER && !byLane.includes(id))];
};

// Keys in the instrument list: Up/Down choose, Home/End jump, Enter goes to the graph.
paramFloats = createParamFloats({ patcher, instrumentIds: () => Object.keys(project?.instruments ?? {}).filter(id => id !== MASTER), say: text => projStatus(text) });
$('inst-list').addEventListener('keydown', e => {
  if (!project || e.ctrlKey || e.altKey || e.metaKey) return;
  const ids = listedInstruments(), at = ids.indexOf(patcher.instrument);
  const go = to => { patcher.show(ids[Math.min(ids.length - 1, Math.max(0, to))]); renderInstList(); e.preventDefault(); };
  if (e.key === 'ArrowUp') go(at - 1);
  else if (e.key === 'ArrowDown') go(at + 1);
  else if (e.key === 'Home') go(0);
  else if (e.key === 'End') go(ids.length - 1);
  else if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 'Tab' && !e.shiftKey) { $('patch').focus(); e.preventDefault(); }
});

// A meta machine has no graph to patch: its Selections editor stands where the patcher does.
const metaEditor = createMetaEditor({
  root: $('meta-editor'),
  getProject: () => project,
  onChange: id => { refreshLanes(id); patcher.refreshExposed(); pushMetaSources(); },
  onAddLane: id => { addLaneFor(id); refreshProjectUi(); },
  // A machine that a meta machine plays for the first time has no use for an empty lane of its own: it goes from the arrangement
  // (a lane that holds patterns stays, and can be removed by hand).
  onBind: id => {
    const empty = project.lanes.filter(l => l.instrument === id && l.placements.length === 0);
    if (!empty.length) return;
    reshape(() => { for (const l of empty) ops.removeLane(project, l.id); });
    metaEditor.render(`Added. The empty lane of ${id} is gone from the arrangement: the meta machine plays it now.`);
  },
});
function syncMetaEditor() {
  const id = patcher.instrument, meta = !!project?.instruments[id]?.meta;
  if (meta) metaEditor.show(id); else metaEditor.hide();
  for (const part of ['patch-wrap', 'patch-status', 'patch-panel']) $(part).hidden = meta;
}

// The narrow instrument list beside the patcher.
function renderInstList() {
  const buttons = listedInstruments().map((id, i) => {
    const b = document.createElement('button');
    b.textContent = `${id === patcher.instrument ? '>' : ' '} ${String(i + 1).padStart(2, '0')} ${id}`;
    b.tabIndex = -1;
    b.classList.toggle('active', id === patcher.instrument);
    b.dataset.id = id;
    b.addEventListener('click', () => { patcher.show(id); renderInstList(); $('patch').focus(); });
    return b;
  });
  const laned = lanedInstruments().length;
  if (laned > 0 && laned < buttons.length) {   // a divider between the machines that lanes play and those no lane plays
    const rule = document.createElement('hr'); rule.className = 'inst-divider'; rule.title = 'Below: machines that no lane plays';
    buttons.splice(laned, 0, rule);
  }
  const master = document.createElement('button');   // the Master's graph: effects on the summed mix, before the master volume and the limiter
  master.textContent = `${patcher.instrument === MASTER ? '>' : ' '} ·· master effects`;
  master.title = 'The Master machine: add a bus-in node (Routing) and effects after it, wired to its Out, to process the whole song before the master volume and the limiter.';
  master.tabIndex = -1;
  master.classList.toggle('active', patcher.instrument === MASTER);
  master.addEventListener('click', () => { patcher.show(MASTER); renderInstList(); $('patch').focus(); });
  $('inst-list').replaceChildren(...buttons, master);
  renderLaneInstruments();
  renderPresetList();
  syncPoly();
  syncMetaEditor();
}

// The lane the buttons under the arrangement act on: the one the arrangement cursor is in.
const cursorLane = () => project.lanes[seqView.lane]?.id ?? null;
let shownLane;   // the lane whose name the rename field shows
function syncLaneName() {
  const id = cursorLane();
  if (id === shownLane || document.activeElement === $('lane-name')) return;
  shownLane = id;
  $('lane-name').value = id ?? '';
}
// The instruments a new lane can play.
function renderLaneInstruments() {
  const select = $('add-lane-inst'), keep = select.value || patcher.instrument;
  select.replaceChildren(...listedInstruments().map(id => Object.assign(document.createElement('option'), { value: id, textContent: id })));
  if ([...select.options].some(o => o.value === keep)) select.value = keep;
}

// Changing the shape of the project (names, order, copies, removals): stop, change it, and load the
// whole project again so the engine, the columns and the lists agree. Pattern undo history is lost.
// With keepPlaying (a rename: the sound does not change), a song that was playing carries straight on from where it was.
function reshape(change, { instrument = patcher.instrument, lane = cursorLane(), keepPlaying = false } = {}) {
  try {
    const resumeAt = keepPlaying && playing ? Math.floor(engine.position) : null;
    if (playing) setPlaying(false);
    const result = change();
    const select = typeof result === 'object' && result !== null ? result : {};
    openProject(ops.projectData(project), { stay: true, instrument: select.instrument ?? instrument, lane: select.lane ?? lane });
    if (resumeAt !== null) setPlaying(true, resumeAt);
    $('patch-status').textContent = select.message ?? '';
  } catch (err) {
    $('patch-status').textContent = err.message;
  }
}

// A button that asks twice: the first click arms it, a second within three seconds does it.
function confirmed(button, label, action) {
  let timer = null;
  button.addEventListener('click', () => {
    if (timer === null) {
      button.textContent = 'Really?';
      timer = setTimeout(() => { button.textContent = label; timer = null; }, 3000);
      return;
    }
    clearTimeout(timer); timer = null;
    button.textContent = label;
    action();
  });
}

// ---- presets ----
let selectedPreset = null;
function renderPresetList() {
  const def = project.instruments[patcher.instrument];
  const list = (def?.presets ?? []).filter(p => !p.node);   // the whole-instrument ones; a node's own are in its panel
  if (!list.some(p => p.id === selectedPreset)) selectedPreset = null;
  $('preset-list').replaceChildren(...list.map(p => {
    const b = document.createElement('button');
    b.textContent = `${presets.presetHex(p.id)}  ${p.name}`;
    b.title = 'Click to recall it';
    b.classList.toggle('active', p.id === selectedPreset);
    b.addEventListener('click', () => recallPreset(p.id));
    return b;
  }));
  $('preset-name').value = list.find(p => p.id === selectedPreset)?.name ?? '';
  $('preset-name').placeholder = 'preset name';
}

// The moment a slider moves, the sound is no longer the named preset: the name box empties and asks for a new name, so the old
// preset is not renamed or saved over by accident. (Overwrite is still there, on purpose.)
const NEW_PRESET_HINT = '> Enter new preset name <';
function presetEdited(id) {
  if (id !== patcher.instrument) return;
  const box = $('preset-name'), shown = project?.instruments[id]?.presets?.find(p => p.id === selectedPreset)?.name;
  if (!box || !shown || box.value !== shown) return;   // only while the box still names the selected preset: a name being typed stays
  box.value = ''; box.placeholder = NEW_PRESET_HINT;
}
// What the instrument sounds like now: the live value of every parameter.
const snapshotNow = (id, name) => presets.capturePreset(project.instruments[id], NODE_TYPES, (node, param) => {
  const address = `${id}.${node}.${param}`;
  return engine.registry.slots.has(address) ? engine.registry.get(address) : undefined;
}, name);

// Recalls a song preset of instrument `id` into its graph and the running engine (a node's preset changes that node only).
function applySongPreset(id, presetId) {
  const def = project.instruments[id];
  const { params, data } = presets.applyPreset(def, NODE_TYPES, presetId);
  for (const [node, name, value] of params) {
    const address = `${id}.${node}.${name}`;
    if (engine.registry.slots.has(address)) engine.set(address, value);
  }
  for (const [node, type, points] of data) engine.sendToNode(id, node, { type, points });
  if (id === patcher.instrument) patcher.refreshPanel();
}
function recallPreset(presetId) {
  const id = patcher.instrument;
  if (!project.instruments[id]) return;
  try {
    applySongPreset(id, presetId);
    selectedPreset = presetId;
    renderPresetList();
    $('patch-status').textContent = `Recalled preset ${presets.presetHex(presetId)}.`;
  } catch (err) {
    $('patch-status').textContent = err.message;
  }
}

function readLiveParam(id, node, name) {
  const address = `${id}.${node}.${name}`;
  return engine.registry.slots.has(address) ? engine.registry.get(address) : undefined;
}

// Changing the list of presets changes the Cmd column's table, so the lanes are rebuilt.
function presetsChanged(message) {
  refreshLanes(patcher.instrument);
  renderPresetList();
  $('patch-status').textContent = message;
}
$('preset-save').addEventListener('click', () => {
  const id = patcher.instrument;
  if (!id) return;
  selectedPreset = presets.addPreset(project.instruments[id], snapshotNow(id, $('preset-name').value.trim()));
  presetsChanged(`Saved preset ${presets.presetHex(selectedPreset)}.`);
});
$('preset-over').addEventListener('click', () => {
  const id = patcher.instrument;
  if (!id || selectedPreset === null) { $('patch-status').textContent = 'Click a preset to select it first.'; return; }
  presets.overwritePreset(project.instruments[id], selectedPreset, snapshotNow(id, ''));
  presetsChanged('Replaced the preset with the current sound.');
});
$('preset-rename').addEventListener('click', () => {
  const id = patcher.instrument;
  if (!id || selectedPreset === null) { $('patch-status').textContent = 'Click a preset to select it first.'; return; }
  try { presets.renamePreset(project.instruments[id], selectedPreset, $('preset-name').value); presetsChanged('Renamed.'); } catch (err) { $('patch-status').textContent = err.message; }
});
$('preset-name').addEventListener('keydown', e => { if (e.key === 'Enter') $('preset-save').click(); e.stopPropagation(); });
confirmed($('preset-remove'), 'Remove', () => {
  const id = patcher.instrument;
  if (!id || selectedPreset === null) { $('patch-status').textContent = 'Click a preset to select it first.'; return; }
  presets.removePreset(project.instruments[id], selectedPreset);
  selectedPreset = null;
  presetsChanged('Removed the preset; the others keep their numbers.');
});

// ---- preset library (.wxpr) ----
let library = newLibrary(), libSelected = null;
function renderLibrary() {
  if (libSelected >= library.presets.length) libSelected = null;
  $('lib-list').replaceChildren(...library.presets.map((p, i) => {
    const b = document.createElement('button');
    b.textContent = p.machine ? `${p.name}  (${p.machine})` : p.name;
    b.classList.toggle('active', i === libSelected);
    b.addEventListener('click', () => { libSelected = i; renderLibrary(); });
    return b;
  }));
}
$('lib-load').addEventListener('click', () => $('lib-file').click());
$('lib-file').addEventListener('change', async e => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try {
    library = parseLibrary(await file.text());
    libSelected = null;
    renderLibrary();
    $('patch-status').textContent = `Opened ${file.name}: ${library.presets.length} presets.`;
  } catch (err) {
    $('patch-status').textContent = err.message;
  }
});
$('lib-add').addEventListener('click', () => {
  const id = patcher.instrument;
  if (!id || libSelected === null) { $('patch-status').textContent = 'Click a library preset first.'; return; }
  selectedPreset = importFromLibrary(project.instruments[id], library.presets[libSelected]);
  presetsChanged(`Added "${library.presets[libSelected].name}" to ${id}.`);
});
$('lib-save').addEventListener('click', () => {
  const id = patcher.instrument;
  if (!id) return;
  const count = addToLibrary(library, project.instruments[id], id, selectedPreset === null ? null : [selectedPreset]);
  if (!count) { $('patch-status').textContent = 'This instrument has no presets to save.'; return; }
  renderLibrary();
  saveFile(`presets${LIBRARY_EXT}`, serializeLibrary(library), 'other', 'application/json').then(saved => { if (saved) $('patch-status').textContent = `Saved ${count} to ${saved} (${library.presets.length} in the library).`; });
});

// ---- instrument files ----
$('inst-export').addEventListener('click', () => {
  const id = patcher.instrument;
  if (!id) return;
  saveFile(`${id}${INSTRUMENT_EXT}`, serializeInstrument(project, id), 'instrument', 'application/json').then(saved => { if (saved) $('patch-status').textContent = `Saved ${saved}.`; });
});
$('inst-import').addEventListener('click', () => $('inst-file').click());
$('inst-file').addEventListener('change', async e => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  try {
    const parsed = parseInstrument(await file.text());
    reshape(() => { const id = ops.importInstrument(project, parsed); return { instrument: id, message: `Imported ${id}.` }; });
  } catch (err) {
    $('patch-status').textContent = err.message;
  }
});

// ---- Config tab: one row per setting in config.SCHEMA ----
{
  const status = text => { $('cfg-status').textContent = text; };
  const render = () => {
    const sections = [];
    let card = null;
    for (const { group, items } of config.grouped()) {
      const sec = document.createElement('div'), head = document.createElement('div');
      sec.className = 'cfg-sec';
      head.append(Object.assign(document.createElement('h2'), { textContent: group }), Object.assign(document.createElement('p'), { textContent: config.GROUPS[group] ?? '' }));
      card = Object.assign(document.createElement('div'), { className: 'cfg-card' });
      sec.append(head, card);
      sections.push(sec);
      for (const s of items) {
      if (s.type === 'rules') {
        const box = Object.assign(document.createElement('div'), { className: 'cfg-rules' }), ta = Object.assign(document.createElement('textarea'), { className: 'rules-ta', value: config.get(s.key), spellcheck: false, ariaLabel: s.label }), state = Object.assign(document.createElement('ul'), { className: 'rules-state' });
        box.style.cssText = 'display:block;padding:6px 12px;border-top:1px solid color-mix(in srgb, var(--fg) 12%, transparent)';
        ta.wrap = 'off';
        const gutter = Object.assign(document.createElement('div'), { className: 'rules-gutter', ariaHidden: 'true' }), wrap = Object.assign(document.createElement('div'), { className: 'rules-wrap' });
        wrap.append(gutter, ta);
        ta.addEventListener('scroll', () => { gutter.scrollTop = ta.scrollTop; });
        const show = () => {
          const rules = analyse(parseRules(ta.value)), total = ta.value.split('\n').length, off = new Set(rules.filter(r => !r.usable).map(r => r.line));
          gutter.replaceChildren(...Array.from({ length: total }, (_, i) => Object.assign(document.createElement('div'), { textContent: i + 1, className: off.has(i + 1) ? 'bad' : '' })));
          gutter.scrollTop = ta.scrollTop;
          const items = rules.map(r => Object.assign(document.createElement('li'), { className: r.usable ? 'ok' : 'bad', textContent: r.usable ? `line ${r.line}: ${r.text}` : `OFF  ${describeRule(r)}` }));
          const bad = rules.filter(r => !r.usable).length, unknown = Object.entries(unknownTyped());
          const note = Object.assign(document.createElement('li'), { textContent: bad ? `${bad} rule${bad === 1 ? ' is' : 's are'} switched off until fixed.` : `${rules.length} rules, all on. Actions: ${Object.keys(ACTIONS).join(', ')}.` });
          if (bad) note.className = 'bad';
          const more = [];
          if (unknown.length) {
            const li = Object.assign(document.createElement('li'), { textContent: `Typed but not understood: ${unknown.sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t, n]) => `${t}${n > 1 ? ` (${n}x)` : ''}`).join(', ')} ` });
            li.append(Object.assign(document.createElement('button'), { type: 'button', textContent: 'clear', onclick: () => { clearUnknown(); show(); } }));
            more.push(li);
          }
          state.replaceChildren(note, ...items.filter(li => li.className === 'bad'), ...more);
        };
        ta.addEventListener('input', () => { config.set(s.key, ta.value); show(); });
        ta.addEventListener('keydown', e => { if (e.key !== 'Tab' && !/^F\d+$/.test(e.key)) e.stopPropagation(); });
        const reset = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Back to the default rules', onclick: () => { ta.value = s.def; config.set(s.key, s.def); show(); } });
        show();
        box.append(wrap, state, reset);
        card.append(box);
        continue;
      }
      const label = document.createElement('label'), text = document.createElement('span');
      text.textContent = s.label;
      if (s.hint) text.append(document.createElement('br'), Object.assign(document.createElement('small'), { textContent: s.hint }));
      let input;
      if (s.type === 'choice') {
        input = document.createElement('select');
        for (const o of s.options) input.append(Object.assign(document.createElement('option'), { value: o, textContent: s.labels?.[o] ?? o }));
        input.value = config.get(s.key);
        input.addEventListener('change', () => config.set(s.key, input.value));
      } else if (s.type === 'code') {   // a text box for a shader: kept when you leave it; the text runs the full width, the box under it
        label.classList.add('cfg-code');
        input = Object.assign(document.createElement('textarea'), { value: config.get(s.key), spellcheck: false, rows: 14, ariaLabel: s.label });
        input.style.cssText = 'width:100%;font:12px ui-monospace,Consolas,monospace;white-space:pre;tab-size:2';
        input.addEventListener('change', () => config.set(s.key, input.value));
        input.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); input.setRangeText('  ', input.selectionStart, input.selectionEnd, 'end'); } });
      } else if (s.type === 'image') {   // a picture kept in the settings, cropped square and scaled down so it stays small
        const holder = document.createElement('span'), thumb = Object.assign(document.createElement('img'), { width: 48, height: 48, alt: '' }), pick = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Choose...' }), clear = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Clear' }), file = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true });
        const show = () => { const v = config.get(s.key); thumb.hidden = !v; if (v) thumb.src = v; clear.hidden = !v; };
        pick.addEventListener('click', () => file.click());
        clear.addEventListener('click', () => { config.set(s.key, ''); show(); });
        file.addEventListener('change', async () => {
          const f = file.files?.[0]; file.value = '';
          if (!f) return;
          try {
            const c = await artCanvas(f, { size: 300 }), blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
            const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
            config.set(s.key, url); show();
          } catch (err) { $('status').textContent = `That picture could not be read: ${err.message}`; }
        });
        holder.append(thumb, pick, clear, file);
        holder.style.cssText = 'display:inline-flex;gap:8px;align-items:center';
        show();
        input = holder;
      } else if (s.type === 'colour') {
        input = Object.assign(document.createElement('input'), { type: 'color', value: config.get(s.key) });
        input.addEventListener('input', () => config.set(s.key, input.value));
      } else {
        input = Object.assign(document.createElement('input'), { type: s.type === 'bool' ? 'checkbox' : 'number' });
        if (s.type === 'int') Object.assign(input, { min: s.min, max: s.max });
        if (s.type === 'bool') { input.checked = config.get(s.key); input.addEventListener('change', () => config.set(s.key, input.checked)); }
        else { input.value = config.get(s.key); input.addEventListener('change', () => { input.value = config.set(s.key, input.value); }); }
      }
      input.classList.add('v');
      input.addEventListener('keydown', e => { if (e.key !== 'Tab' && !/^F\d+$/.test(e.key)) e.stopPropagation(); });
      label.append(text, input);
      card.append(label);
      }
    }
    // the backup section holds the buttons
    const backup = document.createElement('div');
    backup.className = 'cfg-sec';
    const bhead = document.createElement('div');
    bhead.append(Object.assign(document.createElement('h2'), { textContent: 'Settings file' }), Object.assign(document.createElement('p'), { textContent: 'Keep a copy of your settings or send them to someone.' }));
    const bcard = Object.assign(document.createElement('div'), { className: 'cfg-card' });
    const brow = Object.assign(document.createElement('div'), { className: 'cfg-row' });
    const btext = document.createElement('span');
    btext.append('Settings file', document.createElement('br'), Object.assign(document.createElement('small'), { textContent: 'webtracker-config.json' }));
    brow.append(btext, $('cfg-export'), $('cfg-import'));
    const foot = Object.assign(document.createElement('div'), { className: 'cfg-row cfg-foot' });
    foot.append(Object.assign(document.createElement('span'), { innerHTML: '<small>Put every setting back to its default</small>' }), $('cfg-reset'));
    bcard.append(brow, foot);
    backup.append(bhead, bcard);
    sections.push(backup);
    $('cfg').replaceChildren(...sections);
  };
  render();
  config.onChange(() => { if (!$('cfg').contains(document.activeElement)) render(); });
  $('cfg-export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([config.exportJson()], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'webtracker-config.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('Exported webtracker-config.json.');
  });
  $('cfg-import').addEventListener('click', () => $('cfg-file').click());
  $('cfg-file').addEventListener('change', async () => {
    const file = $('cfg-file').files[0];
    $('cfg-file').value = '';
    if (!file) return;
    try { const n = config.importJson(await file.text()); render(); status(`Imported ${n} settings from ${file.name}.`); } catch (err) { status(err.message); }
  });
  $('cfg-reset').addEventListener('click', () => { config.reset(); render(); status('All settings are back to their defaults.'); });
}

// ---- colour theme (the themes themselves are in themes.css) ----
const showTheme = theme => {
  document.documentElement.dataset.theme = theme;
  $('theme').value = theme;
  patcher.repaint();
  window.dispatchEvent(new Event('resize'));
};
$('theme').addEventListener('change', () => { config.set('theme', $('theme').value); $('theme').blur(); });
$('theme').addEventListener('keydown', e => e.stopPropagation());
config.onChange((k, v) => { if (k === 'theme') showTheme(v); });
showTheme(config.get('theme'));
// the code boxes' own theme: an attribute on the page that themes.css reads ("same" has none)
const showCodeTheme = v => { if (!v || v === 'same') delete document.documentElement.dataset.codeTheme; else document.documentElement.dataset.codeTheme = v; };
config.onChange((k, v) => { if (k === 'codeTheme') showCodeTheme(v); });
showCodeTheme(config.get('codeTheme'));

// ---- the script tutorial: markdown, and a click on an example puts it in the try-a-line box ----
{
  const tut = $('script-tut');
  tut.innerHTML = renderMarkdown(TUTORIAL);
  mountWidgets(tut, { put: text => { const l = $('script-line'); l.value = text; l.focus(); } });
  for (const code of tut.querySelectorAll('pre code')) {
    code.title = 'Click to put this in the box below the output, to try it';
    code.addEventListener('click', () => { const l = $('script-line'); l.value = code.textContent.trim().split('\n')[0]; l.focus(); });
  }
}

// ---- the manual ----
const manual = createManual({ dialog: $('manual'), openButton: $('manual-open') });
$('manual').querySelector('.mn-close').addEventListener('click', () => manual.close());
keys.bind('Ctrl+Alt+KeyB', () => manual.toggle(), { name: 'The manual' });

// ---- about ----
{
  const body = $('about-body'), el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls ?? '' });
  body.append(el('h2', document.title));
  ABOUT.forEach((text, i) => body.append(el('p', text, i === ABOUT.length - 1 ? 'last' : '')));
  body.append(el('h3', 'Songs to explore'));
  body.append(el('p', 'Open one to look inside it. It replaces the project you have open, so save first if you want to keep that.', 'songs-note'));
  const songList = el('div', '', 'songs');
  for (const song of SONGS) {
    const row = el('button', '', 'song');
    row.type = 'button';
    row.append(el('span', song.name, 'song-name'), el('span', song.line, 'song-line'));
    row.addEventListener('click', async () => {
      if (dirty && !confirm(`Open "${song.name}"? Your current project has changes that are not saved.`)) return;
      try {
        const reply = await fetch(new URL(`./project/${song.file}`, import.meta.url));
        if (!reply.ok) throw new Error(`${song.file}: ${reply.status}`);
        openProject(parseProject(await reply.text()));
        $('about').close();
        projStatus(`Opened "${song.name}".`);
      } catch (err) { console.warn(err); projStatus(`Could not open "${song.name}": ${err.message}`); }
    });
    songList.append(row);
  }
  body.append(songList);
  body.append(el('h3', 'Changelog'));
  for (const [build, lines] of CHANGELOG) {
    body.append(el('h4', build));
    const ul = document.createElement('ul');
    for (const line of lines) ul.append(el('li', line));
    body.append(ul);
  }
  $('about-open').addEventListener('click', e => { $('about').showModal(); $('about').scrollTop = 0; e.currentTarget.blur(); });
}

// ---- tempo and swing ----
$('loopbtn').addEventListener('click', () => { if (!project) return; const m = toggleLoop(project.song); songChanged(); (tabs.active === 'arrange' ? seqView : view).say?.(m); (tabs.active === 'arrange' ? seqView : view).draw?.(); $('loopbtn').blur(); });
const songChanged = () => { engine.setSong(project.song); songInfo(); };
// the tempo follows every step of the box (arrows, spinner, typing) at once, not only when it is left
$('bpm').addEventListener('input', () => {
  const v = Math.round(Number($('bpm').value) * 100) / 100;
  if (!project || !Number.isFinite(v) || v < 1 || v > 800 || v === project.song.bpm) return;
  project.song.bpm = v;
  songChanged();
});
$('bpm').addEventListener('change', () => {
  project.song.bpm = Math.max(1, Math.min(800, Math.round(Number($('bpm').value) * 100) / 100 || project.song.bpm));
  $('bpm').value = project.song.bpm;
  songChanged();
});
$('swing').addEventListener('change', () => {
  const pct = Math.max(50, Math.min(75, Math.round(Number($('swing').value)) || 50));
  project.song.swing = pct / 100;
  $('swing').value = pct;
  songChanged();
});
// Ticks per beat: the bpm readout follows so a tick keeps its length and the music its tempo.
$('tpb').addEventListener('change', () => {
  const old = project.song.ticksPerBeat ?? 4, n = Math.max(1, Math.min(32, Math.round(Number($('tpb').value)) || old));
  $('tpb').value = n;
  if (n === old) return;
  project.song.bpm = Math.max(1, Math.min(800, Math.round(project.song.bpm * old / n * 100) / 100));
  project.song.ticksPerBeat = n;
  $('bpm').value = project.song.bpm;
  songChanged(); seqView.draw(); view.draw?.();
});
$('bar').addEventListener('change', () => {
  const n = Math.max(1, Math.min(16, Math.round(Number($('bar').value)) || 4));
  if (n === 4) delete project.song.beatsPerBar; else project.song.beatsPerBar = n;
  $('bar').value = n;
  songChanged(); seqView.draw();
});
// The editor changed the song's length (a pattern was put past the end, or an undo took that back): the lanes are already laid out for it,
// so the audio thread and the views follow. The song goes on playing.
function songLengthChanged(n) {
  project.song.length = n;
  engine.setSong(ops.projectData(project).song);
  for (const { id, instrument, columns, pages, mask, auto } of project.lanes) engine.setLane({ id, instrument, columns, pages, mask, auto });
  seqView.setLength(n); view.setLength(n);
  $('length').value = n; songInfo();
}
// A new song length is sent to the running engine as it is: the song goes on playing (the other reshaping edits reload the project and stop it).
$('length').addEventListener('change', () => {
  const before = project.song.length;
  try {
    const n = ops.setSongLength(project, $('length').value);
    const data = ops.projectData(project);
    const at = { lane: seqView.lane, tick: seqView.tick, vTick: view.tick };
    const lanes = prepareSong(data.song, project.instruments, engine.registry);
    engine.setSong(data.song);
    for (const { id, instrument, columns, pages, mask, auto } of lanes) engine.setLane({ id, instrument, columns, pages, mask, auto });
    const editor = createEditor(lanes, data.song.length, { onLength: songLengthChanged });
    project = { song: data.song, instruments: project.instruments, samples: project.samples, lanes, editor };
    sendLiveLanes();
    seqView.load({ lanes, song: data.song, editor });
    mixer.refresh();
    view.load({ lanes, song: data.song, editor });
    livePanel.follow();   // (the caret may stand on a code lane already)
    const lane = Math.min(at.lane, lanes.length - 1);
    seqView.goto(lane, Math.min(at.tick, n - 1)); view.goto(lane, Math.min(at.vTick ?? 0, n - 1));
    $('length').value = n; songInfo();
    $('patch-status').textContent = `Song length ${n} ticks.`;
  } catch (err) {
    $('length').value = before;
    $('patch-status').textContent = err.message;
  }
});
const insertSilence = n => {
  const tick = seqView.tick, lane = seqView.lane;
  reshape(() => { const k = ops.insertTicks(project, tick, n, { cut: config.get('insertCut') }); return { message: `Inserted ${k} ticks at ${Math.floor(tick / 16) * 16}.` }; }, { lane });
  seqView.goto(lane, tick);
  $('seq-status').textContent = $('patch-status').textContent;
};
$('seq-wrap').setAttribute('aria-pressed', String(config.get('seqWrap')));
$('seq-wrap').addEventListener('click', () => config.set('seqWrap', !config.get('seqWrap')));
config.onChange((k, v) => { if (k === 'seqWrap') $('seq-wrap').setAttribute('aria-pressed', String(v)); });
$('ins-n').value = config.get('insertLength');
$('ins-cut').checked = config.get('insertCut');
$('ins-cut').addEventListener('change', () => config.set('insertCut', $('ins-cut').checked));
config.onChange((k, v) => { if (k === 'insertCut') $('ins-cut').checked = v; else if (k === 'insertLength') $('ins-n').value = v; });
$('ins-go').addEventListener('click', () => insertSilence($('ins-n').value));
$('ins-n').addEventListener('keydown', e => { if (e.key === 'Enter') insertSilence($('ins-n').value); });
for (const b of document.querySelectorAll('.ins-pre')) { b.disabled = false; b.addEventListener('click', () => { $('ins-n').value = b.dataset.n; insertSilence(b.dataset.n); }); }
for (const id of ['length', 'ins-n', 'bpm', 'swing', 'tpb', 'bar', 'pname']) $(id).addEventListener('keydown', e => e.stopPropagation());

// Rename the selected instrument: Ctrl+F2, or right-click it in the list. A small box opens over its row; Enter renames, Escape or a click elsewhere leaves it.
function renameInstrumentBox() {
  const id = patcher.instrument;
  if (!project || !id || document.querySelector('.rename-box')) return;
  const row = $('inst-list').querySelector('button.active')?.getBoundingClientRect() ?? $('inst-list').getBoundingClientRect();
  const box = document.createElement('input');
  box.className = 'rename-box'; box.value = id; box.size = 18; box.setAttribute('aria-label', 'New name for the instrument');
  Object.assign(box.style, { left: `${row.left}px`, top: `${row.top - 1}px`, width: `${Math.max(row.width, 180)}px`, height: `${row.height + 2}px` });
  let done = false;
  const finish = ok => {
    if (done) return; done = true;
    const text = box.value.trim(); box.remove(); focusMachines();
    if (ok && text && text !== id) reshape(() => { const next = ops.renameInstrument(project, id, text); return { instrument: next, message: `Renamed to ${next}.` }; }, { keepPlaying: true });
  };
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); });
  box.addEventListener('blur', () => finish(false));
  document.body.append(box); box.focus(); box.select();
}
$('inst-list').addEventListener('contextmenu', e => {
  const b = e.target.closest?.('button'); if (!b || !project) return;
  e.preventDefault();
  const id = b.dataset.id;
  if (id && id !== patcher.instrument) { patcher.show(id); renderInstList(); }
  showContextMenu(e, [{ label: 'Rename', hint: 'Ctrl+F2', run: renameInstrumentBox }]);
});
$('inst-up').addEventListener('click', () => { const id = patcher.instrument; if (id) reshape(() => { ops.moveInstrument(project, id, -1); }); });
$('inst-down').addEventListener('click', () => { const id = patcher.instrument; if (id) reshape(() => { ops.moveInstrument(project, id, 1); }); });
$('inst-dup').addEventListener('click', () => {
  const id = patcher.instrument;
  if (id) reshape(() => { const next = ops.duplicateInstrument(project, id); return { instrument: next, message: `Copied to ${next}.` }; });
});
confirmed($('inst-remove'), 'Remove', () => { const id = patcher.instrument; if (id) reshape(() => { ops.removeInstrument(project, id); return { message: `Removed ${id}.` }; }); });

$('lane-rename').addEventListener('click', () => {
  const id = cursorLane();
  if (id) reshape(() => { const next = ops.renameLane(project, id, $('lane-name').value); return { lane: next, message: `Renamed to ${next}.` }; }, { keepPlaying: true });
});
$('lane-name').addEventListener('keydown', e => { if (e.key === 'Enter') $('lane-rename').click(); e.stopPropagation(); });
$('lane-left').addEventListener('click', () => { const id = cursorLane(); if (id) reshape(() => { ops.moveLane(project, id, -1); }); });
$('lane-right').addEventListener('click', () => { const id = cursorLane(); if (id) reshape(() => { ops.moveLane(project, id, 1); }); });
$('lane-clone').addEventListener('click', () => {
  const id = cursorLane();
  if (!id) return;
  const options = { patterns: $('clone-pat').checked, curves: $('clone-auto').checked };
  reshape(() => { const copy = ops.cloneLaneWithMachine(project, id, options); return { lane: copy.id, instrument: copy.instrument, message: `Cloned ${id} with its machine: ${copy.id} plays ${copy.instrument}.` }; });
});
$('lane-dup').addEventListener('click', () => {
  const id = cursorLane();
  if (id) reshape(() => { const copy = ops.duplicateLane(project, id); return { lane: copy.id, message: `Copied to ${copy.id}.` }; });
});
const removeLane = (id, withMachine) => {
  if (!id) return;
  reshape(() => {
    const inst = project.lanes.find(l => l.id === id)?.instrument;
    ops.removeLane(project, id);
    if (!withMachine) return { message: `Removed ${id}.` };
    const shared = project.lanes.some(l => l.instrument === inst);
    if (inst && !shared) ops.removeInstrument(project, inst);
    return { message: shared ? `Removed (${id}) lane; (${inst}) instrument is still played by another lane.` : `Removed (${id}) lane, and (${inst}) instrument.` };
  });
};
confirmed($('lane-remove-all'), 'Remove with machine', () => removeLane(cursorLane(), true));
confirmed($('lane-remove'), 'Remove', () => removeLane(cursorLane(), false));

// The polyphony fields show the selected instrument's settings.
function syncPoly() {
  const def = project.instruments[patcher.instrument];
  $('inst-voices').value = def?.graph.voices ?? 1;
  $('inst-notecols').value = def?.noteColumns ?? 1;
  $('inst-tune').value = def?.graph.tune ?? 0;
  $('inst-sleep').checked = def?.graph.sleep !== 'never';
  $('inst-prevms').value = def?.previewMs ?? 0;
}
// Preview time: the least time a key's note sounds on this machine (a saved field of the instrument; 0 leaves it out).
$('inst-prevms').addEventListener('change', () => {
  const def = project.instruments[patcher.instrument];
  if (!def) return;
  const n = Math.max(0, Math.min(10000, Math.round(Number($('inst-prevms').value)) || 0));
  if (n) def.previewMs = n; else delete def.previewMs;
  syncPoly();
});
// Tune: semitones every note of the machine is moved by on its way in (a saved field of the graph; 0 leaves it out).
$('inst-tune').addEventListener('change', () => {
  const def = project.instruments[patcher.instrument];
  if (!def) return;
  const n = Math.max(-48, Math.min(48, Math.round(Number($('inst-tune').value)) || 0));
  if (n) def.graph.tune = n; else delete def.graph.tune;
  reloadInstrument(patcher.instrument);
  syncPoly();
});
// Sleep when quiet (audio/sleep.js): on by default; unticked, the machine runs all the time.
$('inst-sleep').addEventListener('change', () => {
  const def = project.instruments[patcher.instrument];
  if (!def) return;
  if ($('inst-sleep').checked) delete def.graph.sleep; else def.graph.sleep = 'never';
  reloadInstrument(patcher.instrument);
  syncPoly();
});

// Polyphony: how many copies of the instrument play at once, and how many notes a row can hold.
for (const [id, field, max] of [['inst-voices', 'voices', 16], ['inst-notecols', 'noteColumns', 8]]) {
  $(id).addEventListener('change', () => {
    const def = project.instruments[patcher.instrument];
    if (!def) return;
    const n = Math.max(1, Math.min(max, Math.round(Number($(id).value)) || 1));
    if (field === 'voices') def.graph.voices = n; else def.noteColumns = n;
    reloadInstrument(patcher.instrument);
    syncPoly();   // not renderInstList: the list must stay put, or a click that blurs this field is lost
  });
}

// The waveform fills the width of the sample screen.
// The marker region view sits to its right, a sixteenth of its width.
if (globalThis.ResizeObserver) new ResizeObserver(() => {
  const total = $('wave-row').clientWidth - 8;
  if (total <= 0) return;
  const r = Math.max(24, Math.floor(total / 17));
  region.fit(r - 2);
  waveform.fit(total - r - 2);
}).observe($('wave-row'));
const sendLoop = users => users.forEach(({ instrument, node }) => sendSample(instrument, node));
const region = createMarkerRegionView({ canvas: $('region'), getSample: () => waveform.sample(), getActive: () => waveform.activeFrame() });
const waveform = createWaveformView({
  canvas: $('wave'), statusEl: $('proj-status'), getProject: () => project,
  onLoop: users => { sendLoop(users); auditionDirty = true; },
  onSlices: users => { sendLoop(users); auditionDirty = true; },
  onActiveSlice: i => sampleScreen.setActiveSlice(i),   // the screen redraws itself, so its numbers follow the markers
  onSelect: ({ from, to }) => sampleScreen.setSelection(from, to),
  onHead: frame => sampleScreen.setHead(frame),
  onFocus: () => $('smp').focus(),
  onMenu: (e, frame) => {   // right click on the display: the edits, acting on the selection (else the whole sample)
    const [from, to] = sampleScreen.selection, has = to > from, s = waveform.sample();
    const scope = has ? 'selection' : 'whole sample';
    const edit = tool => () => { sampleScreen.runEdit(tool); $('smp').focus(); };
    showContextMenu(e, [
      { label: 'Trim to selection', hint: has ? 'Shift+C' : 'no selection: loop region', run: edit('crop') },
      { label: 'Cut selection', hint: 'Shift+X', disabled: !has, run: edit('cut') },
      { label: 'Copy', hint: 'Ctrl+C', disabled: !has, run: () => { sampleScreen.copy(); $('smp').focus(); } },
      { label: 'Cut', hint: 'Ctrl+X', disabled: !has, run: () => { sampleScreen.copy(true); $('smp').focus(); } },
      { label: 'Paste at the playhead', hint: 'Ctrl+V', disabled: !sampleScreen.hasClip, run: () => { sampleScreen.paste('insert'); $('smp').focus(); } },
      { label: 'Paste over', hint: 'Ctrl+Shift+V', disabled: !sampleScreen.hasClip, run: () => { sampleScreen.paste('overwrite'); $('smp').focus(); } },
      { label: 'Put the playhead here', hint: `frame ${frame}`, run: () => { sampleScreen.setHead(frame); $('smp').focus(); } },
      { separator: true },
      { label: 'Copy selection to a new sample', disabled: !has, run: copySelection },
      { label: 'Save sample to disk…', hint: '.wav', disabled: !s, run: () => saveSampleToDisk(true) },
      { label: 'Save selection to disk…', hint: '.wav', disabled: !has, run: () => saveSampleToDisk(false) },
      { label: 'Silence', hint: `Shift+S · ${scope}`, run: edit('silence') },
      { separator: true },
      { label: 'Reverse', hint: `Shift+R · ${scope}`, run: edit('reverse') },
      { label: 'Normalise', hint: `Shift+N · ${scope}`, run: edit('normalise') },
      { label: 'Fade in', hint: `Shift+I · ${scope}`, run: edit('fadeIn') },
      { label: 'Fade out', hint: `Shift+O · ${scope}`, run: edit('fadeOut') },
      { label: 'Remove DC offset', hint: `Shift+D · ${scope}`, run: edit('removeDc') },
      { label: 'Trim silence at the start', hint: 'whole sample', run: edit('trimStart') },
      { label: 'Bake loop crossfades', hint: 'Shift+B', run: edit('bakeCrossfade') },
      { separator: true },
      { label: 'Zoom to selection', hint: 'Shift+Z', disabled: !has, run: () => waveform.zoom('selection') },
      { label: 'Zoom out', hint: 'Shift+A', run: () => waveform.zoom('out') },
      { label: 'Show whole sample', hint: 'Shift+W', run: () => waveform.zoom('all') },
      { separator: true },
      { label: 'Select all', run: () => sampleScreen.setSelection(0, s?.data.length ?? 0) },
      { label: 'Clear selection', disabled: !has, run: () => sampleScreen.setSelection(0, 0) },
      { label: 'Post-transient resynthesis', hint: `${scope} → new instrument`, run: resynthesize },
      { label: `Mark a slice here`, hint: `frame ${frame}`, run: () => sampleScreen.markSlice(frame) },
      { separator: true },
      { label: 'Undo', hint: 'Ctrl+Z', run: () => sampleScreen.undoRedo(false) },
      { label: 'Redo', hint: 'Ctrl+Y', run: () => sampleScreen.undoRedo(true) },
    ]);
  },
});
// Right click on the display: the sample (or the selection) as a .wav file, at its own rate, 24 bit, with its slice markers as cue points.
function saveSampleToDisk(whole) {
  const id = sampleScreen.selected, s = id ? project?.samples?.[id] : null;
  if (!s) { projStatus('Pick a sample first.'); return; }
  const [from, to] = sampleScreen.selection, part = !whole && to > from;
  const base = id.replace(/\.(wav|aiff?|flac|mp3|ogg|m4a)$/i, '').replace(/[\\/:*?"<>|]/g, '_') || 'sample';
  const name = `${base}${part ? '-selection' : ''}.wav`;
  saveFile(name, sampleToWav(s, part ? { from, to } : {}), 'wav', 'audio/wav').then(saved => { if (saved) projStatus(`Saved ${part ? `the selection of ${id}` : id} as ${saved}.`); });
}
attachGrip({ grip: $('wave-grip'), key: 'webtracker.waveformHeight', get: () => waveform.height, set: h => region.resize(waveform.resize(h)), step: 20, bigStep: 100, normal: 160 });

// Keyjazz in the sample screen: the sample on its own, through a hidden instrument that is just a sampler
// into the output, so only the sample's own volume, global volume and pan apply. The instrument lives in the
// engine only, never in the project, and is rebuilt when the project is loaded or the sample changes shape.
const AUDITION = '__audition';
let audition = null, auditionDirty = true;   // { id, stereo } of what is loaded; whether the engine needs the sample again
const prepareAudition = id => {
  const s = project.samples[id];
  if (!audition || audition.id !== id || audition.stereo !== !!s.right) {
    const def = { graph: { nodes: [{ id: 'sampler', type: 'sampler' }, { id: 'out', type: 'out', params: { gain: 0.45 } }], connections: [['sampler.out', 'out.in']] }, samples: { sampler: id } };
    syncSamplerStereo(def, project.samples);
    engine.loadInstrument(AUDITION, def.graph);
    audition = { id, stereo: !!s.right };
    auditionDirty = true;
  }
  if (auditionDirty) { engine.sendToNode(AUDITION, 'sampler', sampleMessage(s)); auditionDirty = false; }
};
// The sample screen's playhead is an estimate from the clock: where the note started, how fast it plays, and the loops it is in (the audio
// thread reports no voice positions). It ends with the sample, with a cut, or a moment after the key is let go of a looping sample.
let run = null;
const auditionHead = () => {
  if (!run) return null;
  const s = project?.samples?.[run.id], now = performance.now();
  if (!s) { run = null; return null; }
  const dt = (now - run.t) / 1000; run.t = now;
  run.pos += dt * s.rate * run.speed;
  const len = s.data.length;
  if (run.held && s.susOn && run.pos >= s.susEnd) run.pos = s.susStart + (run.pos - s.susStart) % Math.max(1, s.susEnd - s.susStart);
  else if (s.loopOn && !(run.held && s.susOn) && run.pos >= s.loopEnd) run.pos = s.loopStart + (run.pos - s.loopStart) % Math.max(1, s.loopEnd - s.loopStart);
  if (run.pos >= len - 1 || (run.cut !== undefined && now >= run.cut) || (run.until !== undefined && now >= run.until)) run = null;
  return run ? run.pos : null;
};
const playSample = (id, note, on, frame = 0, cutIn = 0) => {   // frame: where in the sample the note starts (0 is the beginning); cutIn: seconds after which it stops by itself
  if (!started || !(id in project.samples)) return;
  const s = project.samples[id];
  if (on) {
    prepareAudition(id);
    engine.set(`${AUDITION}.sampler.offset`, Math.min(1, Math.max(0, frame / Math.max(1, s.data.length - 1))));
    engine.noteOn(AUDITION, note, 1, { choke: true, ...(cutIn > 0 ? { cutIn } : {}) });   // a new note fades the old one, loop or not
    run = { id, pos: frame, t: performance.now(), speed: Math.pow(2, (note - 60) / 12), held: true, note, ...(cutIn > 0 ? { cut: performance.now() + cutIn * 1000 } : {}) };
  } else if (audition && cutIn < 0) { engine.noteCut(AUDITION); run = null; }
  else if (audition) {
    engine.noteOff(AUDITION, note);
    if (run?.note === note) { run.held = false; if (s.loopOn || s.susOn) run.until = performance.now() + 200; }
  }
};
// Space with the mouse over the waveform plays the sample from its start; Alt+Space (or Ctrl+Space, as some systems keep Alt+Space for
// the window menu) from the slice marker at or to the left of the mouse. The note lasts while the key is held.
let waveX = null;
{
  const wave = $('wave');
  wave.addEventListener('mousemove', e => { waveX = e.offsetX; });
  wave.addEventListener('mouseleave', () => { waveX = null; });
  document.addEventListener('keydown', e => {
    if (e.key !== ' ' || waveX === null || tabs.active !== 'samples') return;
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target?.tagName) || $('autoslice').open) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat || !started) return;
    const at = waveform.frameAtX(waveX), from = e.altKey || e.ctrlKey ? waveform.sliceBefore(at) : sampleScreen.head;
    if (sampleScreen.playFrom('wave-space', Math.max(0, from))) {
      const slice = from >= 0 && (e.altKey || e.ctrlKey) ? (waveform.sample()?.slices ?? []).slice().sort((a, b) => a - b).indexOf(from) : -1;
      sampleScreen.say(e.altKey || e.ctrlKey ? (from >= 0 ? `Playing from slice ${slice.toString(16).toUpperCase().padStart(2, '0')}, frame ${from}.` : 'No slice marker to the left: playing from the start.') : sampleScreen.head > 0 ? `Playing from the playhead, frame ${from}.` : 'Playing from the start.');
    }
  }, true);
  // Ctrl+C, Ctrl+X and Ctrl+V with the mouse over the waveform copy, cut and paste (Shift on V: over what is there), wherever the focus is
  document.addEventListener('keydown', e => {
    if (!e.ctrlKey || e.altKey || e.metaKey || !['c', 'x', 'v'].includes(e.key.toLowerCase()) || waveX === null || tabs.active !== 'samples') return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || $('autoslice').open) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const k = e.key.toLowerCase();
    if (k === 'c') sampleScreen.copy(); else if (k === 'x') sampleScreen.copy(true); else sampleScreen.paste(e.shiftKey ? 'overwrite' : 'insert');
  }, true);
  // The playhead with the keys: after a click on the waveform (or with the mouse over it), Left and Right move it one frame, Shift one
  // pixel of the view; Home and End put it at the start or the end. So it can be placed sample accurately, e.g. at the very start.
  let waveClicked = false;   // the last press was on the waveform: the arrows are for the playhead until a press somewhere else
  document.addEventListener('pointerdown', e => { waveClicked = !!e.target?.closest?.('#wave'); }, true);
  document.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || (waveX === null && !waveClicked) || tabs.active !== 'samples') return;
    if (e.ctrlKey || e.altKey || e.metaKey || !waveform.sample()) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || $('autoslice').open) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === 'Home') sampleScreen.moveHead({ to: 'start' });
    else if (e.key === 'End') sampleScreen.moveHead({ to: 'end' });
    else sampleScreen.moveHead({ delta: (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? Math.round(waveform.framesPerPixel()) : 1) });
  }, true);
  // Delete with the mouse over the waveform takes out the selected part (the same as Shift+X); it never removes the sample from the list
  document.addEventListener('keydown', e => {
    if (e.key !== 'Delete' || waveX === null || tabs.active !== 'samples') return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || $('autoslice').open) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const [from, to] = sampleScreen.selection;
    if (to > from) sampleScreen.runEdit('cut');
    else sampleScreen.say('Nothing is selected: drag on the waveform to choose what to delete.');
  }, true);
  document.addEventListener('keyup', e => { if (e.key === ' ') sampleScreen.release('wave-space'); }, true);
  window.addEventListener('blur', () => sampleScreen.release('wave-space'));
}
let autoSliceOpen = () => {};
let chordScanOpen = () => {};
let rollToggle = () => {}, rollOverlay = null;
// The sample's ranges, as bars under the waveform and a table (rangestrip.js). A change is one undoable edit of the sample.
const rangeStrip = createRangeStrip({
  canvas: $('ranges'), tableEl: $('range-table'), waveform,
  say: text => { $('proj-status').textContent = text; },
  onCommit: list => {
    const id = waveform.sampleId;
    if (!id) return false;
    try { sendLoop(applyEdit(project, id, sampleScreen.history, 'ranges', null, list)); auditionDirty = true; $('proj-status').textContent = ''; return true; }
    catch (err) { $('proj-status').textContent = err.message; return false; }
  },
  onSelectFrames: (from, to) => { sampleScreen.setSelection(from, to); waveform.setSelection(from, to); },
  onUndo: redo => sampleScreen.undoRedo(redo),
});

const sampleScreen = createSampleScreen({
  el: $('smp'), listEl: $('smp-list'), statusEl: $('proj-status'), getProject: () => project,
  onChange: users => { sendLoop(users); auditionDirty = true; },   // loops, levels and edits change what the sample plays
  tapSlots: () => config.get('tapSlots'), onTapSlots: () => config.set('tapSlots', !config.get('tapSlots')),
  onSelect: id => { waveform.show(id); rollOverlay?.forget(); auditionDirty = true; },
  onRemove: refreshProjectUi,
  onRename: () => { refreshProjectUi(); patcher.show(patcher.instrument); },
  onNote: playSample,
  onSelection: (from, to) => waveform.setSelection(from, to),
  onHead: frame => waveform.setHead(frame),
  onReveal: frame => waveform.reveal(frame),
  onSlice: i => waveform.setActiveSlice(i),
  onZoom: kind => waveform.zoom(kind),
  onAutoSlice: () => autoSliceOpen(),
  onChords: () => chordScanOpen(),
  onRoll: () => rollToggle(),
  rollUndo: redo => !!rollOverlay?.undo(redo),
  onLoad: () => $('sample-file').click(),
  onReplace: id => { replaceTarget = id; $('replace-file').click(); },
  onKeep: id => {   // K: copy the sample under the cursor into a new normal sample
    const s = project.samples[id];
    if (!s) return;
    const copy = addSample(project, isPool(id) ? `${id}_kept` : `${id}_copy`, s.rate, s.data.slice(), s.right?.slice());
    for (const k of ['loopStart', 'loopEnd', 'loopOn', 'loopXfade', 'susStart', 'susEnd', 'susOn', 'susXfade', 'volume', 'globalVolume', 'pan', 'slices']) if (s[k] !== undefined) project.samples[copy][k] = structuredClone(s[k]);
    refreshProjectUi(); sampleScreen.select(copy); projStatus(`Copied ${id} to ${copy}.`);
  },
  onView: mode => waveform.setMode(mode),
  onEdited: () => waveform.invalidate(),
});

// The selection on the Samples screen, copied into a new sample of its own (the original is left as it is); markers inside it come along.
function copySelection() {
  const id = sampleScreen.selected, s = project?.samples[id], [from, to] = sampleScreen.selection;
  if (!s || !(to > from)) return projStatus('Select a stretch of the sample first.');
  const a = Math.max(0, Math.round(from)), z = Math.min(s.data.length, Math.round(to));
  const copy = addSample(project, `${id}_sel`, s.rate, s.data.slice(a, z), s.right?.slice(a, z));
  for (const k of ['volume', 'globalVolume', 'pan']) if (s[k] !== undefined) project.samples[copy][k] = s[k];
  const marks = (s.slices ?? []).filter(m => m >= a && m < z).map(m => m - a);
  if (marks.length) project.samples[copy].slices = marks;
  refreshProjectUi(); sampleScreen.select(copy); projStatus(`Copied ${z - a} frames of ${id} to ${copy}.`);
}

// The island pass on the sample under the cursor (its selection, else the whole of it), written to a new sample: the peak of
// every note kept, the smear and hiss between turned down. The amounts are the piano roll bar's sliders (a default pair when both are 0).
function islandsToSample() {
  const id = sampleScreen.selected, s = project?.samples[id];
  if (!s) return projStatus('Pick a sample first.');
  let [from, to] = sampleScreen.selection;
  if (!(to > from)) { from = 0; to = s.data.length; }
  const a = Math.max(0, Math.round(from)), z = Math.min(s.data.length, Math.round(to));
  let contrast = config.get('rollContrast') / 100, islands = config.get('rollIslands') / 100;
  if (contrast === 0 && islands === 0) { contrast = 0.5; islands = 0.7; }
  projStatus(`Finding the islands in ${id}…`);
  setTimeout(() => {   // let the message paint first: a long sample takes a few seconds
    try {
      const channels = [s.data.subarray(a, z), ...(s.right ? [s.right.subarray(a, z)] : [])];
      const [left, right] = renderIslands(channels, { contrast, islands });
      const copy = addSample(project, `${id}_islands`, s.rate, left, right);
      for (const k of ['volume', 'globalVolume', 'pan']) if (s[k] !== undefined) project.samples[copy][k] = s[k];
      refreshProjectUi(); sampleScreen.select(copy); projStatus(`Islands of ${id} (contrast ${Math.round(contrast * 100)}, islands ${Math.round(islands * 100)}) are in ${copy}.`);
    } catch (err) { projStatus(`Islands: ${err.message}`); }
  }, 30);
}
$('islands-render').addEventListener('click', islandsToSample);

// A new empty lane for an instrument that is already loaded in the engine.
// Post-transient resynthesis of the sample on the Samples screen (its selection, else the whole sample): the attack is kept
// as a new small sample and the rest becomes a tree of synth branches in a new instrument with its own lane.
function resynthesize() {
  const id = sampleScreen.selected, s = project.samples[id];
  if (!s) return projStatus('Pick a sample first.');
  let [from, to] = sampleScreen.selection;
  if (!(to > from)) { from = 0; to = s.data.length; }
  const mono = new Float32Array(to - from);
  for (let i = 0; i < mono.length; i++) mono[i] = s.right ? (s.data[from + i] + s.right[from + i]) / 2 : s.data[from + i];
  projStatus('Fitting the tail…');
  setTimeout(() => {   // let the message paint first: the fit takes a moment
    try {
      const fit = fitTail(mono, s.rate, { max: config.get('ptrMax'), tolerance: config.get('ptrTolerance') / 100, transientMs: config.get('ptrTransient') });
      const sampleId = addSample(project, `${id}_attack`, s.rate, fit.transient);
      const name = uniqueId(new Set(Object.keys(project.instruments)), idFromName(`${id}_ptr`));
      project.instruments[name] = buildInstrument(fit, sampleId);
      loadInst(name);
      sendSamples(name);
      addLaneFor(name);
      patcher.load({ instruments: project.instruments });
      refreshProjectUi();
      const tonal = fit.branches.filter(b => b.type === 'tonal').length, noise = fit.branches.length - tonal;
      projStatus(`Added ${name}: the first ${fit.cutMs.toFixed(0)} ms kept as ${sampleId}, the tail as ${fit.branches.length} of at most ${fit.max} branches (${tonal} tonal, ${noise} noise), ${(fit.match * 100).toFixed(0)}% of the tail matched.`);
    } catch (err) {
      projStatus(err.message);
    }
  }, 30);
}

// A lane just added at the end goes next to another one instead: side 'left' or 'right' of lane `besideId` (never before the master lane).
function placeLane(id, besideId, side) {
  const at = project.lanes.findIndex(l => l.id === besideId), from = project.lanes.findIndex(l => l.id === id);
  if (at < 0 || from < 0) return;
  const target = Math.max(1, at + (side === 'right' ? 1 : 0));
  if (target === from) return;
  // a new lane changes no sound, so a song that is playing carries on, and the cursor stays on its row (now on the new lane)
  const tick = seqView.tick, parked = seqView.parked();   // parked: the cursor was set aside from the playing row (follow paused)
  reshape(() => { ops.moveLane(project, id, target - from); return { lane: id }; }, { keepPlaying: true });
  const now = project.lanes.findIndex(l => l.id === id);
  if (now >= 0) { seqView.goto(now, tick); view.goto(now, 0); followLane(now); if (parked) seqView.park(); }
}

function addLaneFor(instrumentId) {
  const lane = addLane(project, engine.registry, instrumentId);
  engine.setLane({ id: lane.id, instrument: lane.instrument, columns: lane.columns, pages: lane.pages, mask: lane.mask, auto: lane.auto });
  project.editor.clear();
  view.relayout();
  return lane;
}

// The columns of an instrument's lanes need rebuilding (its exposed parameters or presets changed).
// Cells follow their column; undo history is cleared.
function refreshLanes(id) {
  for (const { id: laneId, instrument, columns, pages, mask, auto } of rebuildInstrumentLanes(project.lanes, project.song, project.instruments, engine.registry, id)) {
    engine.setLane({ id: laneId, instrument, columns, pages, mask, auto });
  }
  project.editor.clear();
  view.relayout();
}

// The wiring or the exposed parameters of an instrument changed: recompile it, swap it in,
// and rebuild the columns of its lanes. Cells follow their column; undo history is cleared.
function reloadInstrument(id) {
  try {
    const def = project.instruments[id];
    pruneDef(def, NODE_TYPES);
    loadInst(id);
    sendSamples(id);
    refreshLanes(id);
    nsPush();
  } catch (err) {
    $('patch-status').textContent = err.message;
  }
}

// Loads a project into the running engine: { song, instruments, samples }.
function openProject({ song, instruments, samples }, { stay = false, instrument = null, lane = null } = {}) {
  ensureMaster({ song, instruments });
  if (song.nodeseq) cleanGraph(ensureGraph(song));   // a hand-edited file cannot trip the engine
  if (playing) setPlaying(false);
  engine.reset();
  audition = null;
  sampleScreen.history.clear();
  ensurePool(samples, engine.ctx?.sampleRate);
  project = { song, instruments, samples, lanes: [], editor: null };
  for (const id of Object.keys(instruments)) {
    loadInst(id);
    sendSamples(id);
  }
  const lanes = prepareSong(song, instruments, engine.registry);
  engine.setSong(song);
  for (const { id, instrument, columns, pages, mask, auto } of lanes) engine.setLane({ id, instrument, columns, pages, mask, auto });
  const editor = createEditor(lanes, song.length, { onLength: songLengthChanged });
  project = { song, instruments, samples, lanes, editor };
  sendLiveLanes();
  patcher.load({ instruments });
  if (instrument in instruments) patcher.show(instrument);
  nsPush(); nsView?.load();
  refreshProjectUi();
  seqView.load({ lanes, song, editor });
  mixer.drop(); mixer.refresh();   // a loaded project forgets any test gains
  view.load({ lanes, song, editor });
  const at = Math.max(lanes.length > 1 ? 1 : 0, lanes.findIndex(l => l.id === lane));   // not the master lane, to start with
  view.goto(at, 0); seqView.goto(at, 0);
  livePanel.follow();   // (the caret may stand on a code lane already)
  scriptScreen.load(song.script);
  shaderStore.index = 0; pushShaders(); shaderView?.load();
  $('info').value = song.info ?? '';
  infoStatus();
  if (song.info) { renderInfo(); $('info').hidden = true; $('info-view').hidden = false; $('info-edit').textContent = 'Edit'; }
  else { $('info').hidden = false; $('info-view').hidden = true; $('info-edit').textContent = 'Done'; }
  $('length').value = song.length;
  $('bpm').value = song.bpm;
  $('swing').value = Math.round((song.swing ?? 0.5) * 100);
  $('tpb').value = song.ticksPerBeat ?? 4;
  $('bar').value = song.beatsPerBar ?? 4;
  $('pname').value = song.name ?? 'untitled'; $('pname').disabled = false;
  if (!stay) markSaved(); else scheduleCheck();
  if (!stay) { tabs.show('arrange'); backups.baselineDownload?.(); }
}

const downloadBytes = (name, bytes, type) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
};
const download = (name, text) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
};

// Save with the browser's save dialog (per-kind remembered folder, or the default save folder), else a plain download.
// `kind` is project, instrument, wav or other; `data` is text or bytes. A dialog needs a recent click, so after a long wait
// (a rendered export) the browser refuses it and the file is downloaded instead. Returns the file name, or null when cancelled.
const saveFolder = createSaveFolder();
const saveFile = async (name, data, kind = 'other', mime = 'application/octet-stream') => {
  try {
    const saved = await saveFolder.save(name, data, kind);
    if (saved) return saved;
  } catch (err) {
    if (err?.name === 'AbortError') return null;
  }
  downloadBytes(name, typeof data === 'function' ? data(name) : data, mime);
  return name;
};

// New: clear part of the project or all of it. Clearing patterns or the arrangement works on a copy of what is saved,
// then reopens it, so the instruments, samples and settings come back exactly as they were.
// The File menu (ui/filemenu.js) holds Open, New, New From Existing, Save, Export and Backups; the buttons below keep their ids.
createFileMenu({ button: $('filemenu-btn'), menu: $('file-menu'), sub: $('new-menu'), subButton: $('new-existing') });
const clearProject = kind => {
  const what = { arrangement: 'the arrangement', patterns: 'every pattern and the arrangement', everything: 'everything (instruments, samples, patterns and arrangement; only the master lane is left)' }[kind];
  if (!confirm(`Clear ${what}? This cannot be undone; save first if you want to keep it.`)) return;
  backups.snapshot('before clear');
  const { song } = project;
  if (kind === 'everything') {
    // nothing left but the master lane (it is always there); instruments and lanes are added from the instrument screen
    openProject({ song: { name: 'untitled', bpm: song.bpm, ticksPerBeat: song.ticksPerBeat, length: song.length, lanes: [] }, instruments: {}, samples: {} });
  } else {
    const saved = parseProject(serializeProject(project));
    for (const lane of saved.song.lanes) { lane.placements = []; if (kind === 'patterns') lane.patterns = {}; }
    openProject(saved, { stay: true, instrument: patcher.instrument, lane: cursorLane() });
  }
  projStatus(kind === 'everything' ? 'Cleared everything.' : `Cleared ${what}.`);
};
$('new').addEventListener('click', () => clearProject('everything'));
$('new-menu').addEventListener('click', e => { const kind = e.target.dataset?.clear; if (kind) clearProject(kind); });

// Backups: snapshots in the browser's database, and a copy in a chosen folder (project/backup.js); the panel opens from File, Backups.
const backups = createBackups({
  serialize: () => (project ? serializeProject(project) : null),
  getName: () => project?.song?.name ?? 'untitled',
  options: () => ({ on: config.get('backupOn'), minutes: config.get('backupMinutes'), keep: config.get('backupKeep'), folderMode: config.get('backupFolderMode') }),
  store: typeof indexedDB !== 'undefined' ? idbStore() : memoryStore(),
  onChange: () => backupPanel?.refresh(),
});
const backupPanel = createBackupPanel({
  el: $('backup-panel'), backups, say: text => { $('status').textContent = text; },
  canPickFolder: typeof showDirectoryPicker === 'function', isBrave: !!navigator.brave,
  pickFolder: () => showDirectoryPicker({ id: 'webtracker-backup', mode: 'readwrite' }),
  onRestore: (text, meta) => {
    try {
      const data = parseProject(text);
      backups.snapshot('before restore');
      openProject(data);
      backupPanel.hide();
      $('status').textContent = `Restored the backup from ${new Date(meta.time).toLocaleString()}. The project before it was backed up.`;
    } catch (err) { $('status').textContent = err.message; }
  },
  onSave: (text, meta) => download(`${meta.name ?? 'untitled'}-${stamp(meta.time)}${FILE_EXT}`, text),
});
$('backups').addEventListener('click', () => (backupPanel.open ? backupPanel.hide() : backupPanel.show()));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && project && config.get('backupOn')) backups.snapshot('auto'); });
config.onChange(k => { if (k === 'backupMinutes' || k === 'backupOn') backups.restart(); if (k === 'backupDownload' || k === 'backupDownloadMinutes') startDownloads(); });
let downloadTimer = null;
function startDownloads() {
  clearInterval(downloadTimer); downloadTimer = null;
  if (!config.get('backupDownload')) return;
  backups.baselineDownload();
  downloadTimer = setInterval(() => {
    const d = backups.takeDownload();
    if (d) { download(`${d.name}-${stamp(d.time)}${FILE_EXT}`, d.text); $('status').textContent = 'Downloaded a backup file.'; }
  }, Math.max(1, config.get('backupDownloadMinutes')) * 60000);
}

// Meter band: Ctrl+Alt+M or the Meters button. It sits above the status bar, and the page gets room under it.
const metersBox = $('meters');
const meters = createMeters({
  box: metersBox, transport: engine.transport, sab: engine.vring, lsab: engine.lring, lanes: () => project?.lanes ?? [], setTaps: ids => engine.setLaneTaps(ids), sampleRate: () => engine.ctx?.sampleRate ?? 44100,
  options: () => ({ spectrum: config.get('meterSpectrum'), level: config.get('meterLevel'), corr: config.get('meterCorr'), limiter: config.get('meterLimiter'), ceiling: (() => { const k = engine.registry.slots.get('master.m.ceiling'); return k === undefined ? -0.3 : engine.registry.values[k]; })(), width: config.get('meterWidth'), sgram: config.get('meterSgram'), layers: config.get('meterLayers'), colour: config.get('meterColour'), vscope: config.get('meterScope'), linger: config.get('vscopeLinger'), glow: config.get('vscopeGlow') }),
});
// The bottom of the window, from the bottom up: the status bar, the meters (when on), the mixer dock (when on). The views' bottom padding
// leaves room for all of them.
const layoutBottom = () => {
  const foot = $('footer').offsetHeight, metersH = meters.open ? config.get('meterHeight') : 0, dockH = bottomExtra();
  document.body.style.setProperty('--header-h', `${$('header').offsetHeight}px`);
  document.body.style.setProperty('--bottom-h', `${foot + metersH}px`);   // the browser stops above the status bar and the meters; the mixer dock sits beside it, not under it
  metersBox.style.bottom = `${foot}px`; metersBox.style.height = `${config.get('meterHeight')}px`;
  $('mixer-dock').style.bottom = `${foot + metersH}px`;
  document.body.style.setProperty('--dock-h', `${dockH}px`);
  document.body.style.paddingBottom = meters.open ? `${foot + metersH + dockH}px` : '';
  fitArrangement();   // the mixer dock or the meter band came, went or changed height: the rows shown follow
};
metersBand = () => (meters.open ? config.get('meterHeight') : 0);
const placeMeters = layoutBottom;
const showMeters = on => { if (on) meters.show(); else meters.hide(); $('meters-btn').setAttribute('aria-pressed', String(on)); placeMeters(); };
const toggleMeters = () => config.set('meterOn', !meters.open);

// The mixer dock is along the bottom of every view; the strips are redrawn whenever it opens, and the engine only sends levels while it is open.
mixerDock = createMixerDock({
  dock: $('mixer-dock'), grip: $('mixer-grip'),
  onChange: on => {
    $('mixer-toggle').setAttribute('aria-pressed', String(on));
    engine.setLevels(on);
    if (on) mixer.refresh();
    layoutBottom();
  },
});
$('mixer-toggle').addEventListener('mousedown', e => e.preventDefault());   // the view keeps the focus
$('mixer-toggle').addEventListener('click', () => mixerDock.toggle());

// The pattern roll: the notes of the pattern under the cursor as a piano roll, in a window of its own (a plain popup: the picture
// already uses the one Picture-in-Picture window there can be). It is drawn from its own frame loop and follows the pattern cursor.
let rollWin = null;
const openRoll = () => {
  if (rollWin && !rollWin.closed) { rollWin.focus(); return; }
  const w = window.open('', 'wax-roll', 'popup,width=380,height=620');
  if (!w) { $('status').textContent = 'The browser blocked the pattern roll window: allow pop-ups for this page.'; return; }
  rollWin = w;
  w.document.title = 'Wax pattern roll';
  for (const sheet of document.head.querySelectorAll('link[rel="stylesheet"], style')) w.document.head.append(w.document.importNode(sheet, true));
  w.document.documentElement.className = document.documentElement.className;
  for (const [k, v] of Object.entries(document.documentElement.dataset)) w.document.documentElement.dataset[k] = v;
  w.document.head.append(Object.assign(w.document.createElement('style'), { textContent: rollStyle }));
  w.document.body.replaceChildren();
  const roll = createPatternRoll({ win: w, host: w.document.body, playing: () => (Atomics.load(engine.transport, 1) === 1 ? Atomics.load(engine.transport, 0) : -1), follow: () => config.get('follow'), editing: config.get('rollEdit'), onEditing: v => config.set('rollEdit', v), volume: config.get('rollVolume'), onVolume: v => config.set('rollVolume', v), target: () => (project?.lanes?.[view.lane] ? { lane: project.lanes[view.lane], li: view.lane, tick: view.tick } : null),
    edit: (li, items, label, key) => { const done = project.editor.setCells(li, items, label, key); if (done) { view.draw(); seqView.draw(); } return done; },
    previewMs: id => project.instruments[id]?.previewMs ?? 0,
    onNote: (instrument, midi, on) => { if (!started || !config.get('notePreview')) return; if (on) engine.noteOn(instrument, midi, 1); else engine.noteOff(instrument, midi); },
    noteLen: () => config.get('rollNoteRows'), onNoteLen: v => config.set('rollNoteRows', v),
    onUndo: redo => { const label = redo ? project.editor.redo() : project.editor.undo(); if (label) { view.draw(); seqView.draw(); } },
    onPlay: togglePlay,
    onJump: (li, tick, col) => { view.setCursor(li, tick, col); seqView.goto(li, tick); view.draw(); } });
  const loop = () => { if (rollWin !== w || w.closed) return; try { roll.refresh(); } catch (e) { console.error(e); } w.requestAnimationFrame(loop); };
  w.requestAnimationFrame(loop);
  w.addEventListener('pagehide', () => { if (rollWin === w) rollWin = null; });
  addEventListener('pagehide', () => w.close());
};
// The pattern window: one pattern, read-only, in a window of its own. Instruments -> Patterns picks which one; picking again
// moves the same window to that pattern. It reads the project every frame, so edits show at once.
const pickPattern = (at, doc = document) => {
  const tree = patternMenu(project?.lanes ?? []);
  if (!tree.length) { $('status').textContent = 'No patterns to show.'; return; }
  showMachineTree(at, tree, { title: 'Instruments → Patterns', doc, onPick: v => showPattern(v.li, v.puid) });
};
// The pattern under a place in the song (a lane and a tick), the one the arrangement or the pattern editor is looking at.
const showPatternAt = (li, tick) => {
  const lane = project?.lanes?.[li], pl = lane && placementAt(lane, tick);
  if (!pl) { $('status').textContent = 'No pattern here.'; return; }
  showPattern(li, pl.puid);
};
const showPatternUnderCursor = () => showPatternAt(view.lane, view.tick);
const patternWindow = createPatternWindow({
  lanes: () => project?.lanes,
  voiceFor: li => {
    if (!started) return { error: 'Click the first screen to start the audio first.' };
    const id = project?.lanes?.[li]?.instrument;
    if (!id || id === 'master') return { error: 'This lane has no instrument to play.' };
    if (playing) { setPlaying(false); $('status').textContent = 'The song stopped: A and B play on their own, so you hear only the one you test.'; }
    return { on: (m, v) => engine.noteOn(id, m, v), off: m => engine.noteOff(id, m), tickMs: () => 60000 / (project.song.bpm * project.song.ticksPerBeat) };
  },
  transportTick: () => (Atomics.load(engine.transport, 1) === 1 ? Atomics.load(engine.transport, 0) : -1),
  replaceRows: (li, puid, rows) => { const done = project.editor.setPatternRows(li, puid, rows); if (done) { view.draw(); seqView.draw(); } return done; },
  addCopy: (li, rows, name) => { const puid = project.editor.addPatternCopy(li, rows, name); if (puid) { view.draw(); seqView.draw(); } return puid; },
  pick: pickPattern,
  say: text => { $('status').textContent = text; },
});
const showPattern = (li, puid) => patternWindow.show(li, puid);
stopAudition = () => patternWindow.stop();
keys.bind('Ctrl+Alt+KeyW', showPatternUnderCursor, { when: () => project, name: 'Show the pattern under the cursor in a window' });
createGraphRail({ host: $('patch-wrap'), config, repaint: () => patcher.repaint() });
// The scope overlay over the pattern view, and its strip at the view's left edge (Ctrl+Alt+L)
{
  const host = $('seq').parentElement;
  createScopeOverlay({ host, over: $('seq'), ring: engine.vring, sampleRate: () => engine.ctx?.sampleRate ?? 48000, config });
  createScopeRail({ host, config });
  keys.bind('Ctrl+Alt+KeyL', () => config.set('scopeOn', !config.get('scopeOn')), { name: 'Scope overlay' });
}
createPatternOptions({ el: $('pat-side'), config, view, focusGrid: () => $('view').focus(), openRoll, openPatternWindow: showPatternUnderCursor });

// The browser holds the lists that used to sit in the views: the arrangement's pattern list and the instrument list move in here.
browser = createBrowser({
  el: $('browser'), tabsEl: $('browser-tabs'), bodyEl: $('browser-body'), grip: $('browser-grip'),
  sections: [
    { id: 'patterns', label: 'Patterns', element: $('seq-side') },
    { id: 'machines', label: 'Machines', element: $('inst-list') },
    { id: 'samples', label: 'Samples', element: $('smp-list') },
  ],
  // What sits under the lists, by view: the instrument options, and the lane controls of the song.
  options: [
    { views: ['instruments'], element: $('inst-side') },
    { views: ['arrange'], element: $('seq-tools') },
    { views: ['patterns'], element: $('pat-side') },
    { views: ['samples'], element: $('smp-slate') },
  ],
  splitGrip: $('browser-split'), optionsEl: $('browser-options'),
  onChange: on => { $('browser-toggle').setAttribute('aria-pressed', String(on)); layoutBottom(); requestAnimationFrame(() => { fitArrangement(); try { seqView.draw(); } catch {} }); },
});
browser.showView(tabs.active);
$('browser-toggle').addEventListener('mousedown', e => e.preventDefault());
$('browser-toggle').addEventListener('click', () => browser.toggle());
keys.bind('Alt+KeyB', () => browser.toggle(), { name: 'Show or hide the browser' });


// The master limiter switch on the status bar: the master lane's `limit` parameter, kept in the project so it is saved with it.
const limitSlot = () => engine.registry.slots.get('master.m.limit');
const limitOn = () => { const s = limitSlot(); return s !== undefined && engine.registry.values[s] >= 0.5; };
const paintLimit = () => { const on = String(limitOn()); if ($('limit-btn').getAttribute('aria-pressed') !== on) $('limit-btn').setAttribute('aria-pressed', on); };
$('limit-btn').addEventListener('click', () => {
  const node = project?.instruments?.master?.graph.nodes.find(n => n.id === 'm');
  if (!node || limitSlot() === undefined) return;
  const v = limitOn() ? 0 : 1;
  (node.params ??= {}).limit = v;
  engine.set('master.m.limit', v);
  paintLimit();
});
// The latency compensation switch beside it: the same setting as Config, Playing, Delay compensation.
const paintLatency = () => $('latency-btn').setAttribute('aria-pressed', String(config.get('delayComp')));
$('latency-btn').addEventListener('click', () => config.set('delayComp', !config.get('delayComp')));
config.onChange(k => { if (k === 'delayComp') paintLatency(); });
// The Script, Shader and DSP views (and the Script dock toggle): their rail buttons only show when the flask button in the status bar (or Config) says so.
const paintCodeViews = () => { const on = config.get('codeViews'); for (const id of ['tab-script', 'tab-shader', 'tab-dsp', 'script-dock', 'rail-sep-dock']) $(id).hidden = !on; $('codeviews-btn').setAttribute('aria-pressed', String(on)); };
$('codeviews-btn').addEventListener('click', () => config.set('codeViews', !config.get('codeViews')));
config.onChange(k => { if (k === 'codeViews') paintCodeViews(); });
paintCodeViews();
paintLatency();
setInterval(paintLimit, 400);   // the pattern or the parameter panel can switch it too

// The Stream Manager (ui/streams.js): hidden until the eye button in the bottom bar opens it.
const streams = createStreams({
  root: $('streams'), button: $('streams-btn'), footer: $('footer'), engine, lanes: () => project?.lanes ?? [], instruments: () => project?.instruments ?? {}, nodeTypes: NODE_TYPES,
  sampleRate: () => engine.ctx?.sampleRate ?? 44100, skip: [MASTER], silent: [SHADER, GRAPH],
});
engine.onStreams = rows => streams.update(rows);
keys.bind('Ctrl+Alt+KeyE', () => streams.toggle(), { name: 'Streams' });

// ---- the Node Sequencer (nodeseq/editor.js, audio/nodeseq.js): a graph of event and control wires that runs beside the pattern lanes ----
const nsSkip = new Set([MASTER, SHADER, GRAPH]);
const nsNotes = () => Object.entries(project?.instruments ?? {}).filter(([id, d]) => !nsSkip.has(id) && (d.noteColumns ?? 1) > 0).map(([id]) => ({ value: id, label: id }));
const nsParams = () => Object.entries(project?.instruments ?? {}).filter(([id]) => !nsSkip.has(id)).flatMap(([id, d]) => (d.exposed ?? []).map(e => ({ value: `${id}.${e.node}.${e.param}`, label: e.label ?? e.param, group: id })));
// What the engine is told about the graph is worked out in nodeseq/resolve.js (the offline tools use the same functions).
function pushMetaSources() { if (project && engine.node) engine.setMetaSources(metaSourcesOf(project)); }
function nsPush() { if (!project || !engine.node) return; pushMetaSources(); engine.setNodeseq(nodeseqMessage(project), resolveNodeseq(project, engine.registry)); }
function nsFlags() { if (engine.node) engine.nodeseqFlags({ watch: tabs.active === 'nodeseq' && playing, record: recording && playing }); }
const nsSay = t => { $('proj-status').textContent = t; };
function nsLane() {
  if (!project) return;
  if (project.lanes.some(l => l.instrument === GRAPH)) { nsSay('The pattern lane for the groups is there already (the "graph" lane).'); return; }
  if (ops.ensureGraphMachine(project)) loadInst(GRAPH);
  addLaneFor(GRAPH); patcher.load({ instruments: project.instruments }); refreshProjectUi(); nsPush(); scheduleCheck();
  nsSay('Made the "graph" lane: a 1 in a G column starts that group, a 0 stops it.');
}
// Notes the graph plays are written into the lanes of their instrument while Rec is armed and the song plays.
function nsRecord(m) {
  if (!recording || !playing || !project) return;
  const li = project.lanes.findIndex(l => l.instrument === m.target);
  if (li < 0) return;
  const subs = project.song.nodeseq?.sub ?? 4, pos = m.tick + m.sub / subs, vel = Math.max(1, Math.round(m.vel * 127));
  const r = writer.recOn({ li, midi: m.note, vel, pos });
  if (!r.wrote && r.message && !saidParam.has(r.message)) { saidParam.add(r.message); nsSay(r.message); }
  writer.recOff({ midi: m.note, pos: pos + m.subs / subs });
}
nsView = createNodeSeqEditor({
  root: $('pane-nodeseq'), getSong: () => project?.song, noteTargets: nsNotes, paramTargets: nsParams, say: nsSay,
  isRecording: () => recording,
  onStructure: () => { nsPush(); scheduleCheck(); },
  onParam: (id, name, value) => { engine.nodeseqParam(id, name, value); scheduleCheck(); },
  onData: (id, data) => { engine.nodeseqData(id, data); scheduleCheck(); },
  onGroupLane: nsLane,
  onHear: ({ target, note, vel = 1, on }) => { if (!started) return; if (on) engine.noteOn(target, note, vel); else engine.noteOff(target, note); },
});
globalThis.waxDebug = { nsView, engine, project: () => project };   // for the browser tests
engine.onNodeseq = m => { if (m.type === 'nsnote') nsRecord(m); else nsView.activity(m); };

// The live picture: a 300 x 300 shader in the corner, fed by what the lanes play (ui/visdata.js, ui/visual.js).
const vizBox = $('viz'), vizErr = $('viz-err');
// The shader machine: numbers the shader exposes as pattern columns (see addShaderKnob). get gives a number's value, 0 to 1.
const shaderMachine = {
  names: () => (project?.instruments[SHADER]?.exposed ?? []).filter(e => e.param !== 'shader').map(e => e.label),
  entry: name => project?.instruments[SHADER]?.exposed.find(e => e.label === name),
  get(name) { const e = this.entry(name), slot = e && engine.registry.slots.get(`${SHADER}.${e.node}.${e.param}`); return slot === undefined ? undefined : engine.registry.values[slot]; },
  set(name, value) {   // from a slider: the engine's value and the project's, so it is saved
    const e = this.entry(name); if (!e) return;
    engine.set(`${SHADER}.${e.node}.${e.param}`, value);
    project.instruments[SHADER].graph.nodes.find(n => n.id === e.node).params[e.param] = value;
  },
  expose(name, value) {
    if (!project) throw new Error('Open a project first.');
    const r = ops.addShaderKnob(project, name, value);
    if (r.first) { loadInst(SHADER); addLaneFor(SHADER); patcher.load({ instruments: project.instruments }); refreshProjectUi(); }
    else reloadInstrument(SHADER);
    return r.name;
  },
  remove(name) { ops.removeShaderKnob(project, name); reloadInstrument(SHADER); },
  ensure() {   // a song with several shaders needs the lane that holds the Shd column
    if (ops.ensureShaderMachine(project)) { loadInst(SHADER); addLaneFor(SHADER); patcher.load({ instruments: project.instruments }); refreshProjectUi(); }
  },
};
// The picture's shaders live in the project (song.shaders, up to 16; the shader lane's Shd column picks one, 0 to F); a project with none uses the
// text in Config. `index` is the one being edited, which the picture shows while the Shader screen is open.
const shaderList = () => project?.song.shaders ?? [];
const isCanvasPicture = i => !!shaderList()[i]?.canvas;
// the text being edited for picture i: its JavaScript when it is a canvas picture, its GLSL otherwise ('' is the built-in / the starting canvas picture)
const shaderText = i => (isCanvasPicture(i) ? shaderList()[i].js ?? '' : shaderList()[i]?.glsl || (i === 0 ? config.get('visualGlsl') : ''));
const canvasText = i => (isCanvasPicture(i) ? shaderText(i).trim() ? shaderText(i) : DEFAULT_CANVAS : null);
const shaderCount = () => Math.max(1, shaderList().length);
const pushShaders = () => {
  visual?.setSources(Array.from({ length: shaderCount() }, (_, i) => (isCanvasPicture(i) ? '' : shaderText(i))));
  drawing?.setSources(Array.from({ length: shaderCount() }, (_, i) => canvasText(i)));
};
const shaderStore = {
  index: 0,
  get: () => shaderText(shaderStore.index),
  set(text) {
    if (!project) return;
    const list = project.song.shaders ??= [{ name: 'main', glsl: '' }];
    const entry = list[this.index] ??= { name: String(this.index), glsl: '' };
    if (entry.canvas) entry.js = text; else entry.glsl = text;
    if (list.length === 1 && !list[0].glsl && !list[0].js && !list[0].canvas) delete project.song.shaders;
    pushShaders(); scheduleCheck();
  },
  texts: () => Array.from({ length: shaderCount() }, (_, i) => shaderText(i)),
  list: () => Array.from({ length: shaderCount() }, (_, i) => ({ name: shaderList()[i]?.name ?? 'main' })),
  select(i) { this.index = Math.max(0, Math.min(shaderCount() - 1, i)); },
  kind: () => (isCanvasPicture(shaderStore.index) ? 'canvas' : 'glsl'),
  // a picture is a shader or a canvas picture; each keeps its own text, so switching back and forth loses nothing
  setKind(kind) {
    if (!project) throw new Error('Open a project first.');
    const list = project.song.shaders ??= [{ name: 'main', glsl: shaderText(0) }];
    const entry = list[this.index] ??= { name: String(this.index), glsl: '' };
    if (kind === 'canvas') { entry.canvas = true; entry.js ??= ''; } else delete entry.canvas;
    if (!entry.glsl && !entry.canvas && list.length === 1 && !entry.js) delete project.song.shaders;
    pushShaders(); scheduleCheck();
  },
  insert(at, glsl, name, extra = {}) {
    if (!project) throw new Error('Open a project first.');
    if (shaderCount() >= 16) throw new Error('A song can have 16 shaders (0 to F).');
    const list = project.song.shaders ??= [{ name: 'main', glsl: shaderText(0) }];
    list.splice(at, 0, { name, glsl, ...extra });
    shaderMachine.ensure();
    this.index = at; pushShaders(); scheduleCheck();
  },
  // a copy keeps the kind: the other kind's text comes along too
  extra: i => { const e = shaderList()[i]; return e?.canvas ? { canvas: true, js: e.js ?? '' } : e?.js ? { js: e.js } : {}; },
  add() { this.insert(shaderCount(), isCanvasPicture(this.index) ? (shaderList()[this.index].glsl ?? '') : shaderText(this.index), `shader ${shaderCount().toString(16).toUpperCase()}`, this.extra(this.index)); },
  duplicate() { this.insert(this.index + 1, isCanvasPicture(this.index) ? (shaderList()[this.index].glsl ?? '') : shaderText(this.index), `${this.list()[this.index].name} copy`.slice(0, 24), this.extra(this.index)); },
  rename(i, name) { if (project?.song.shaders?.[i]) { project.song.shaders[i].name = name; scheduleCheck(); } else if (project) { project.song.shaders = [{ name, glsl: shaderText(0) }]; scheduleCheck(); } },
  remove(i) {
    if (shaderCount() < 2) throw new Error('A song keeps at least one shader. Use Built-in to clear it.');
    project.song.shaders.splice(i, 1);
    if (project.song.shaders.length === 1 && !project.song.shaders[0].glsl && !project.song.shaders[0].js && !project.song.shaders[0].canvas) delete project.song.shaders;
    this.index = Math.min(this.index, shaderCount() - 1); pushShaders(); scheduleCheck();
  },
};
const visdata = createVisData({ lanes: () => project?.lanes ?? [], transport: engine.transport, song: () => project?.song, decayMs: () => config.get('visualDecay'), knob: name => shaderMachine.get(name) });
let visual = null, drawing = null, labels = null, vizOn = false, drawingOn = false;
shaderView = createShaderView({
  parts: { kind: $('shader-kind'), input: $('shader-input'), paint: $('shader-paint'), gutter: $('shader-gutter'), status: $('shader-status'), templates: $('shader-templates'), reset: $('shader-reset'), clip: $('shader-clip'), slidersOn: $('shader-sliders'), pick: $('shader-pick'), add: $('shader-add'), dup: $('shader-dup'), rename: $('shader-rename'), del: $('shader-del'), knobs: $('shader-knobs'), knobsOn: $('shader-knobs-on') },
  config, store: shaderStore, defaultSource: DEFAULT_GLSL, templates: TEMPLATES, machine: shaderMachine,
  canvas: { defaultSource: DEFAULT_CANVAS, templates: CANVAS_TEMPLATES },
  onSwitch: () => renderGuide(),
});
$('shader-pop').addEventListener('click', () => popOut());
attachWidthGrip($('shader-box'), { name: 'shader', row: $('shader-main'), follow: $('shader-status'), reserve: () => ($('shader-knobs').hidden ? 0 : $('shader-knobs').offsetWidth + 10) });
attachWidthGrip($('script-box'), { name: 'script', follow: $('script-status') });
// the guide under the editor: the shader guide, or the canvas guide while a canvas picture is being edited; built the first time it is opened.
// Each whole shader example has a button that puts it in the editor (Ctrl+Z undoes).
const renderGuide = () => {
  const box = $('shader-guide'), body = $('shader-guide-body'), canvas = shaderView?.isCanvas();
  box.querySelector('summary').textContent = canvas ? 'Canvas guide: how it works, time and ticks, the song, drawing helpers' : 'Shader guide: how it works, writing one, built-in functions, further reading';
  if (!box.open) { body.textContent = ''; body.dataset.kind = ''; return; }
  const kind = canvas ? 'canvas' : 'glsl';
  if (body.dataset.kind === kind) return;
  body.dataset.kind = kind;
  body.innerHTML = renderMarkdown(canvas ? CANVAS_GUIDE : GUIDE);
  for (const pre of body.querySelectorAll('pre')) {
    const text = pre.textContent.trim();
    if (canvas || !/void\s+main\s*\(/.test(text)) continue;
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'try', textContent: 'Try it in the editor', title: 'Replaces the shader in the editor with this one; Ctrl+Z in the editor brings yours back' });
    button.addEventListener('click', () => shaderView.tryText(`${text}\n`));
    pre.after(button);
  }
};
$('shader-guide').addEventListener('toggle', renderGuide);
dspView = createDspView({
  parts: { inst: $('dsp-inst'), chain: $('dsp-chain'), gut: $('dsp-gut'), src: $('dsp-src'), prm: $('dsp-prm'), ports: $('dsp-ports'), kern: $('dsp-kern'), foot: $('dsp-foot'), foldAll: $('dsp-fold'), unfoldAll: $('dsp-unfold'), diag: $('dsp-diag'), circ: $('dsp-circ'), open: $('dsp-open'), code: $('dsp-code') },
  getProject: () => project, nodeTypes: NODE_TYPES,
  value: (inst, node, param) => { const slot = engine.registry.slots.get(`${inst}.${node}.${param}`); return slot === undefined ? undefined : engine.registry.values[slot]; },
});
mountConfig($('shader-cfg'), config, [['visualSize', 'Resolution'], ['visualDecay', 'Hit fade (ms)'], ['visualSkeleton', 'Pattern skeleton']]);
mountConfig($('as-cfg'), config, [['sliceSensitivity', 'Sensitivity (%)', 'range'], ['sliceMinGap', 'Shortest gap (ms)'], ['sliceReplace', 'Replace the markers in range'], ['sliceWhole', 'Operate on the whole sample']]);
// Auto-slice: a dialog with its two settings and a live count of the hits they find, so a setting can be tried before it is applied
{
  const dlg = $('autoslice'), count = $('as-count');
  const refresh = () => {
    if (!dlg.open) return;
    const r = sampleScreen.autoSlice.preview();
    $('as-go').disabled = !r.hits.length;
    waveform.setGhost(r.marks, r.replace ? { from: r.from, to: r.to } : null);
    count.textContent = !r.name ? 'Pick a sample first.' : r.hits.length ? `${r.hits.length} hits found${r.whole ? '' : ' in the selection'}.` : `No hits found${r.whole ? '' : ' in the selection'}: raise the sensitivity or shorten the gap.`;
  };
  const open = () => { if (!started) return; if (!sampleScreen.selected) { $('proj-status').textContent = 'Pick a sample first.'; return; } dlg.showModal(); refresh(); $('as-cfg').querySelector('input')?.focus(); };
  config.onChange(k => { if (k === 'sliceSensitivity' || k === 'sliceMinGap' || k === 'sliceReplace' || k === 'sliceWhole') refresh(); });
  dlg.addEventListener('keydown', e => e.stopPropagation());
  $('as-go').addEventListener('click', () => { const msg = sampleScreen.autoSlice.apply(); dlg.close(); $('proj-status').textContent = msg; $('smp').focus(); });
  $('as-cancel').addEventListener('click', () => { dlg.close(); $('smp').focus(); });
  dlg.addEventListener('close', () => { waveform.setGhost(null); $('smp').focus(); });
  $('autoslice-open').addEventListener('click', open);
  autoSliceOpen = open;
}
// Detect chords: the notes of each chord in the sample (or its selection) as a preview, and a button that writes them into a new pattern
{
  const dlg = $('chordscan'), list = $('cs-list'), count = $('cs-count'), laneSel = $('cs-lane'), tickIn = $('cs-tick');
  let result = null, timer = 0;
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const flatNames = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const noteName = (m, flats = false) => `${(flats ? flatNames : names)[m % 12]}${Math.floor(m / 12) - 1}`;
  const noteCols = lane => lane.columns.flatMap((c, i) => (c.token === 'note' ? [i] : []));
  const fillLanes = () => {
    const keep = laneSel.value;
    laneSel.replaceChildren(...project.lanes.map((l, i) => (noteCols(l).length ? Object.assign(document.createElement('option'), { value: String(i), textContent: `${l.id} (${noteCols(l).length} note column${noteCols(l).length === 1 ? '' : 's'})` }) : null)).filter(Boolean));
    const want = [keep, String(seqView.lane)].find(v => v !== undefined && [...laneSel.options].some(o => o.value === v));
    if (want !== undefined) laneSel.value = want;
  };
  // Hearing a chord: its notes play together for half a second on the instrument of the chosen lane. By default only the notes that
  // belong to the named chord; with "extra notes" every note found (the extra ones may be overtones of the others, or incidentals).
  let heard = null;
  const stopHeard = () => { if (!heard) return; clearTimeout(heard.timer); for (const m of heard.notes) engine.noteOff(heard.instrument, m); heard = null; };
  const audition = g => {
    const lane = project.lanes[Number(laneSel.value)];
    if (!started || !lane) { count.textContent = 'Pick a lane to play the test on.'; return; }
    stopHeard();
    const core = g.notes.filter(m => !(g.extras ?? []).includes(m % 12)), notes = $('cs-extras').checked || core.length < 2 ? g.notes : core;
    for (const m of notes) engine.noteOn(lane.instrument, m, 0.8);
    heard = { instrument: lane.instrument, notes, timer: setTimeout(stopHeard, 500) };
  };
  const bpm = () => config.get('chordBpm') || project.song.bpm;
  const scan = () => {
    const name = sampleScreen.selected, s = name ? project.samples[name] : null;
    result = null;
    if (!s) { list.replaceChildren(); count.textContent = 'Pick a sample first.'; $('cs-go').disabled = true; return; }
    let [from, to] = sampleScreen.selection;
    if (!(to > from)) { from = 0; to = s.data.length; }
    const split = config.get('chordSplit');
    const r = scanChords(s.data, s.right, s.rate, { from, to, split: split === 'onsets' ? 'onsets' : Number(split), bpm: bpm(), maxNotes: config.get('chordMaxNotes'), threshold: config.get('chordThreshold') / 100 });
    result = { ...r, rate: s.rate };
    const t = f => `${Math.floor(f / s.rate / 60)}:${(f / s.rate % 60).toFixed(2).padStart(5, '0')}`;
    list.replaceChildren(...r.segments.map(g => {
      const row = document.createElement('button');
      row.type = 'button'; row.className = `cs-row${g.exact ? '' : ' guess'}`; row.title = 'Click to hear this chord';
      row.textContent = `${t(g.frame0)}  ${(g.exact ? g.name : `${g.name} ?`).padEnd(16)} ${g.notes.map(m => noteName(m, r.flats)).join(' ').padEnd(22)}${g.alts?.length ? ` or ${g.alts.join(', ')}` : ''}`;
      row.addEventListener('click', () => audition(g));
      return row;
    }));
    count.textContent = r.segments.length ? `${r.segments.length} chord${r.segments.length === 1 ? '' : 's'} found${to - from < s.data.length ? ' in the selection' : ''}.` : 'No notes found: pick a part of the sample that sounds, or lower the weakest-note setting.';
    $('cs-go').disabled = !r.segments.length || !laneSel.options.length;
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(() => { if (dlg.open) scan(); }, 150); };
  const open = () => {
    if (!started) return;
    if (!sampleScreen.selected) { $('proj-status').textContent = 'Pick a sample first.'; return; }
    fillLanes();
    tickIn.value = String(Math.floor(seqView.tick / 16) * 16);
    dlg.showModal();
    scan();
  };
  mountConfig($('cs-cfg'), config, [['chordSplit', 'Cut the recording'], ['chordMaxNotes', 'Most notes in a chord'], ['chordThreshold', 'Weakest note kept (%)'], ['chordBpm', 'Tempo of the recording (0: the song\'s)']]);
  config.onChange(k => { if (k.startsWith('chord')) later(); });
  dlg.addEventListener('keydown', e => e.stopPropagation());
  $('cs-go').addEventListener('click', () => {
    const li = Number(laneSel.value), lane = project.lanes[li], at = Math.max(0, Math.round(Number(tickIn.value) || 0));
    if (!result?.segments.length || !lane) return;
    const cols = noteCols(lane), tps = bpm() / 60 * (project.song.ticksPerBeat ?? 4);
    const { rows, items } = patternFrom(result.segments, result.rate, { tps, cols: cols.length, noteToken });
    const base = Math.floor(at / 16) * 16;
    const clash = lane.placements.find(p => p.start < base + rows && p.start + p.length > base);
    if (clash) { count.textContent = `A pattern of ${lane.id} is in the way (it is at tick ${clash.start}): pick a later start or another lane.`; return; }
    const puid = project.editor.transcribe(li, base, rows, items.map(i => ({ ...i, col: cols[i.col] })));
    if (puid === null || puid === undefined) { count.textContent = 'Could not make a pattern there.'; return; }
    engine.setLane({ id: lane.id, instrument: lane.instrument, columns: lane.columns, pages: lane.pages, mask: lane.mask, auto: lane.auto });
    songChanged();
    dlg.close();
    $('proj-status').textContent = `Wrote ${result.segments.length} chord${result.segments.length === 1 ? '' : 's'} into ${lane.id} at tick ${base}, ${rows} rows. Open the Arrangement to hear it.`;
  });
  $('cs-cancel').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { stopHeard(); $('smp').focus(); });
  $('chordscan-open').addEventListener('click', open);
  chordScanOpen = open;
}
// The piano roll over the sample display (pianoroll.js holds the data, pianorollview.js draws it and takes the mouse). Its notes are an
// annotation kept with the sample (`sample.roll`, saved in the .wax); "write pattern" turns them into a new pattern of a lane.
let rollBarSync = () => {};
{
  const bar = $('roll-bar'), msg = $('rb-msg'), instSel = $('rb-inst'), laneSel = $('rb-lane');
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const noteCols = lane => lane.columns.flatMap((c, i) => (c.token === 'note' ? [i] : []));
  // 'C-2', 'C2', 'f#3', 'Db4' → MIDI (C-4 is 60 here, as in the roll's labels), or null
  const parseNote = text => {
    const m = /^\s*([a-g])\s*([#b]?)\s*-?\s*(-?\d)\s*$/i.exec(text ?? '');
    if (!m) return null;
    const pc = NAMES.indexOf(m[1].toUpperCase()) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return (Number(m[3]) + 1) * 12 + pc;
  };
  const sample = () => waveform.sample() ?? null;
  const frames = () => sample()?.data.length ?? 0;
  const say = text => { msg.textContent = text; };
  // the notes sounding now, on the picked instrument
  let sounding = null;
  const stop = () => { if (!sounding) return; for (const m of sounding.notes) engine.noteOff(sounding.instrument, m); sounding = null; };
  const play = notes => {
    stop();
    const instrument = instSel.value;
    if (!started || !instrument || !(instrument in project.instruments)) { say('Pick an instrument to hear the notes on.'); return; }
    for (const m of notes) engine.noteOn(instrument, m, 0.8);
    sounding = { instrument, notes: [...notes] };
  };
  const store = roll => { const s = sample(); if (!s) return; s.roll = roll; waveform.redraw(); };
  rollOverlay = createPianoRollOverlay({
    getSample: sample,
    getSettings: () => ({ on: config.get('rollOn'), snap: config.get('rollSnap'), overtones: config.get('rollOvertones'), contrast: config.get('rollContrast') / 100, islands: config.get('rollIslands') / 100 }),
    onChange: store, onPlay: play, onStop: stop,
  });
  waveform.setOverlay(rollOverlay);
  // a sample gets its roll the first time the roll is shown on it: over the selection when there is one, else the whole sample
  const ensure = () => {
    const s = sample();
    if (!s || !config.get('rollOn')) return null;
    if (!s.roll) {
      const [from, to] = sampleScreen.selection;
      s.roll = to > from ? { ...defaultRoll(s.data.length), start: from, end: to } : defaultRoll(s.data.length);
    }
    return s.roll;
  };
  const fillInstruments = () => {
    const ids = Object.keys(project.instruments ?? {}).filter(id => id !== 'master');
    const keep = instSel.value || project.lanes[seqView.lane]?.instrument;
    if (instSel.options.length !== ids.length || [...instSel.options].some((o, i) => o.value !== ids[i])) instSel.replaceChildren(...ids.map(id => Object.assign(document.createElement('option'), { value: id, textContent: id })));
    if (ids.includes(keep)) instSel.value = keep;
  };
  const fillLanes = () => {
    const opts = project.lanes.map((l, i) => [i, l, noteCols(l).length]).filter(([, , n]) => n);
    const keep = laneSel.value || String(seqView.lane);
    const sig = opts.map(([i, l, n]) => `${i}:${l.id}:${n}`).join();
    if (laneSel.dataset.sig !== sig) {
      laneSel.dataset.sig = sig;
      laneSel.replaceChildren(...opts.map(([i, l, n]) => Object.assign(document.createElement('option'), { value: String(i), textContent: `${l.id} (${n})` })));
    }
    if ([...laneSel.options].some(o => o.value === keep)) laneSel.value = keep;
  };
  // the fields follow the roll of the sample shown (unless one is being typed in)
  let shownKey = '';
  rollBarSync = () => {
    const on = !!config.get('rollOn');
    bar.hidden = !on;
    $('roll-toggle').setAttribute('aria-pressed', String(on));
    $('rb-snap').setAttribute('aria-pressed', String(!!config.get('rollSnap')));
    $('rb-over').setAttribute('aria-pressed', String(!!config.get('rollOvertones')));
    if (!on || !project) return;
    const r = ensure();
    // the two pickers list the song's instruments and its lanes with note columns, so a change there refills them too (not only a change of the roll)
    const songSig = `${Object.keys(project.instruments ?? {}).join()}|${project.lanes.map(l => `${l.id}:${noteCols(l).length}`).join()}`;
    const key = `${r ? `${waveform.sampleId}:${r.rows}:${r.a4}:${r.cents}:${r.lo}:${r.hi}` : 'none'}|${songSig}`;
    if (key === shownKey) return;
    shownKey = key;
    fillInstruments(); fillLanes();
    if (!r) { say('Pick a sample first.'); return; }
    const set = (id, v) => { const el = $(id); if (document.activeElement !== el) el.value = v; };
    for (const [id, key] of [['rb-contrast', 'rollContrast'], ['rb-islands', 'rollIslands']]) { set(id, config.get(key)); $(id).style.setProperty('--p', `${config.get(key)}%`); }
    set('rb-rows', r.rows); set('rb-a4', r.a4); set('rb-cents', r.cents); set('rb-lo', noteLabel(r.lo)); set('rb-hi', noteLabel(r.hi));
    if ($('rb-tick').value === '') $('rb-tick').value = String(Math.floor(seqView.tick / 16) * 16);
  };
  // a field typed in: the roll takes the new value (cleaned into range), as one undoable step
  const field = (id, read) => $(id).addEventListener('change', () => {
    const s = sample(), r = ensure();
    if (!s || !r) return;
    const v = read($(id).value);
    if (v === null || v === undefined || Number.isNaN(v)) { shownKey = ''; say('That is not a value the roll can take.'); return; }
    const next = withFields(r, v, s.data.length);
    rollOverlay.commit(next);
    shownKey = ''; say('');
  });
  field('rb-rows', v => ({ rows: Math.round(Number(v)) }));
  field('rb-a4', v => ({ a4: Number(v) }));
  field('rb-cents', v => ({ cents: Number(v) }));
  field('rb-lo', v => { const m = parseNote(v); return m === null ? null : { lo: m }; });
  field('rb-hi', v => { const m = parseNote(v); return m === null ? null : { hi: m }; });
  for (const id of ['rb-rows', 'rb-a4', 'rb-cents', 'rb-lo', 'rb-hi', 'rb-tick']) $(id).addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
  for (const id of ['rb-inst', 'rb-lane']) $(id).addEventListener('keydown', e => e.stopPropagation());
  $('rb-snap').addEventListener('click', () => config.set('rollSnap', !config.get('rollSnap')));
  for (const [id, key] of [['rb-contrast', 'rollContrast'], ['rb-islands', 'rollIslands']]) {
    const shade = () => $(id).style.setProperty('--p', `${$(id).value}%`);
    $(id).value = String(config.get(key)); shade();
    $(id).addEventListener('input', () => { config.set(key, Number($(id).value)); shade(); waveform.redraw(); });
    $(id).addEventListener('keydown', e => e.stopPropagation());
  }
  $('rb-over').addEventListener('click', () => { config.set('rollOvertones', !config.get('rollOvertones')); waveform.redraw(); });
  $('rb-sel').addEventListener('click', () => {
    const s = sample(), r = ensure();
    if (!s || !r) return;
    let [from, to] = sampleScreen.selection;
    if (!(to > from)) { from = s.loopStart ?? 0; to = s.loopEnd ?? 0; }
    if (!(to > from)) { say('Select a range (or set a loop) first.'); return; }
    const next = withFields(r, { start: from, end: to }, s.data.length);
    rollOverlay.commit(next);
    say('');
  });
  $('rb-clear').addEventListener('click', () => {
    const s = sample(), r = ensure();
    if (!s || !r?.notes.length) return;
    rollOverlay.commit({ ...r, notes: [] });
    say('Cleared. Ctrl+Z brings the notes back.');
  });
  $('rb-write').addEventListener('click', () => {
    const s = sample(), r = s?.roll ? cleanRoll(s.roll, s.data.length) : null;
    const li = Number(laneSel.value), lane = project.lanes[li];
    if (!r?.notes.length) { say('Draw some notes first.'); return; }
    if (!lane) { say('Pick a lane with note columns.'); return; }
    const cols = noteCols(lane), at = Math.max(0, Math.round(Number($('rb-tick').value) || 0)), base = Math.floor(at / 16) * 16;
    const { rows, items, dropped } = rollToPattern(r, { cols: cols.length, noteToken });
    const clash = lane.placements.find(p => p.start < base + rows && p.start + p.length > base);
    if (clash) { say(`A pattern of ${lane.id} is in the way (at tick ${clash.start}): pick a later tick or another lane.`); return; }
    const puid = project.editor.transcribe(li, base, rows, items.map(i => ({ ...i, col: cols[i.col] })), 'piano roll', transcribeName);
    if (puid === null || puid === undefined) { say('Could not make a pattern there.'); return; }
    engine.setLane({ id: lane.id, instrument: lane.instrument, columns: lane.columns, pages: lane.pages, mask: lane.mask, auto: lane.auto });
    songChanged();
    $('rb-tick').value = String(base + Math.ceil(rows / 16) * 16);   // the next write goes after this one
    say(`Wrote "${lane.patterns[puid].name}" into ${lane.id} at tick ${base}, ${rows} rows${dropped ? `; ${dropped} note${dropped === 1 ? '' : 's'} left out (past E, or no free column)` : ''}.`);
  });
  rollToggle = () => {
    if (!sample()) { $('proj-status').textContent = 'Pick a sample first.'; return; }
    config.set('rollOn', !config.get('rollOn'));
    if (!config.get('rollOn')) stop();
    shownKey = ''; waveform.redraw();
  };
  $('roll-toggle').addEventListener('click', () => { rollToggle(); $('smp').focus(); });
  config.onChange(k => { if (k.startsWith('roll')) { shownKey = ''; waveform.redraw(); } });
}
const placeViz = () => { if (pip) return; const left = config.get('visualLeft'); vizBox.style.left = left ? `calc(var(--rail) + 14px)` : ''; vizBox.style.right = left ? 'auto' : ''; vizBox.style.bottom = `${$('footer').offsetHeight + (meters.open ? config.get('meterHeight') : 0) + 14}px`; };
const showViz = on => {
  vizOn = on;
  if (on && !visual) {
    visual = createVisual($('viz-canvas'), { colours: paletteColours(config.get), onRestore: () => { visual = null; showViz(vizOn); }, onError: text => { vizErr.hidden = !text; vizErr.textContent = text; shaderView?.error(text); } });
    if (!visual) { vizOn = false; $('status').textContent = 'The live picture needs WebGL, which this browser does not have.'; }
    else {
      visual.resize(Number(config.get('visualSize')));
      const report = text => { vizErr.hidden = !text; vizErr.textContent = text; shaderView?.error(text); };
      drawing = createCanvasPicture($('viz-draw'), { size: Number(config.get('visualSize')), colours: paletteColours(config.get), onError: report });
      pushShaders(); labels = createLabels($('viz-text'), Number(config.get('visualSize')));
    }
  }
  if (!vizOn && pip) pip.close();
  vizBox.hidden = !vizOn; $('viz-btn').setAttribute('aria-pressed', String(vizOn)); placeViz();
};
const drawViz = now => {
  const d = visdata.frame(now ?? performance.now());
  d.skeleton = config.get('visualSkeleton'); if (tabs.active === 'shader') d.shader = shaderStore.index;
  const painted = drawing?.draw(d) ?? false;   // true when the picture on show is a canvas picture; the shader then rests
  if (painted !== drawingOn) { drawingOn = painted; $('viz-draw').hidden = !painted; }
  if (!painted) visual.draw(d);
  labels?.update(d.names, painted ? 0 : d.skeleton);
};
// The picture in a window of its own: Document Picture-in-Picture (Chrome, Edge, Brave), an always-on-top window that can go to any
// screen. The picture's box moves into it and is drawn from that window's own frame loop, which keeps running when this window is
// covered by other programs. Closing the window, or the button again, brings the box back.
let pip = null, pipTabs = null;
const popStyle = `html,body{margin:0;padding:0;height:100%;background:#111;overflow:hidden}
html body{display:flex!important;flex-direction:column;width:100%;color:#cfe3e7}
.pw-tabs{flex:none;display:flex;gap:2px;padding:2px 4px;background:#1a1d1f}
.pw-tabs button{background:none;border:0;color:#8fa4a9;font:12px system-ui,sans-serif;padding:3px 10px;cursor:pointer;border-bottom:2px solid transparent}
.pw-tabs button[aria-selected=true]{color:#fff;border-bottom-color:var(--accent,#4a8fe0)}
.pw-pane{flex:1;min-height:0;position:relative;width:100%;box-sizing:border-box}
.pw-pane[hidden]{display:none}
.pw-params{display:flex;flex-direction:column;overflow:hidden;background:var(--bg,#1a1d1f);color:var(--fg,#cfe3e7)}
.pw-map{flex:none;width:100%;display:block;cursor:pointer;border-bottom:1px solid rgba(128,128,128,.35)}
.pw-step{flex:none;display:flex;align-items:center;gap:.5rem;padding:2px 8px;font:12px ui-monospace,Consolas,monospace}
.pw-what{opacity:.55;width:5.5ch}
.pw-name{flex:none;width:14ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}
.pw-rowswrap{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;width:auto!important}   /* the parameter view sets a pixel width on its dock: here it is always the window's */
.pw-params{font:11px/16px ui-monospace,Consolas,monospace;user-select:none}
.pw-rows{flex:none}
.pw-rows .pv-row{grid-template-columns:11ch 1fr auto}
.pw-rows .pv-tg{display:flex}
#viz{position:absolute;inset:0;width:auto;height:auto;border-radius:0;box-shadow:none;background:#111}
#viz canvas{position:absolute;left:50%;top:50%;width:100vmin;height:100vmin;transform:translate(-50%,-50%);display:block}
#viz canvas[hidden]{display:none}
#viz-text{pointer-events:none}
#viz-side{display:none}
#viz-pop,#viz-close{position:absolute;right:36px;top:6px;width:26px;height:26px;padding:0;opacity:0;transition:opacity .15s;background:rgba(0,0,0,.55);color:#cfe3e7;border:0;border-radius:4px;cursor:pointer;z-index:2}
#viz-close{right:6px}
#viz:hover #viz-pop,#viz:hover #viz-close{opacity:1}
#viz-err{position:absolute;left:0;right:0;bottom:0;padding:3px 8px;font:11px ui-monospace,Consolas,monospace;color:#ffd9d4;background:rgba(120,20,10,.85)}
#viz-err[hidden]{display:none}`;
const popOut = async () => {
  if (pip) { pip.close(); return; }
  if (!vizOn || !visual) return;
  if (!('documentPictureInPicture' in window)) { $('status').textContent = 'This browser has no floating windows (Document Picture-in-Picture: Chrome, Edge and Brave have it).'; return; }
  try {
    const w = await documentPictureInPicture.requestWindow({ width: 360, height: 520 });
    pip = w;
    for (const sheet of document.head.querySelectorAll('link[rel="stylesheet"], style')) w.document.head.append(w.document.importNode(sheet, true));   // the page's styles: the Parameters tab uses the parameter view's
    w.document.documentElement.className = document.documentElement.className;
    for (const [k, v] of Object.entries(document.documentElement.dataset)) w.document.documentElement.dataset[k] = v;   // the colour theme
    w.document.head.append(Object.assign(w.document.createElement('style'), { textContent: popStyle }));
    w.document.title = 'Wax picture';
    vizBox.style.bottom = '';
    pipTabs = createPictureWindow({ win: w, host: w.document.body, patcher, machineIds: () => Object.keys(project?.instruments ?? {}).filter(id => id !== MASTER) });
    pipTabs.picturePane.append(w.document.adoptNode(vizBox));
    $('viz-btn').setAttribute('aria-pressed', 'true');
    const loop = now => { if (pip !== w) return; if (vizOn && visual) drawViz(performance.now()); pipTabs?.refresh(); w.requestAnimationFrame(loop); };
    w.requestAnimationFrame(loop);
    w.addEventListener('pagehide', () => { if (pip === w) { pip = null; pipTabs?.release(); pipTabs = null; document.body.append(document.adoptNode(vizBox)); vizBox.hidden = !vizOn; placeViz(); } });
    w.document.getElementById('viz-pop').addEventListener('click', () => w.close());
  } catch (e) { $('status').textContent = `Could not open the floating window: ${e.message}`; }
};
$('viz-pop').addEventListener('click', popOut);
$('viz-side').addEventListener('click', () => config.set('visualLeft', !config.get('visualLeft')));
config.onChange(k => { if (k === 'visualLeft') placeViz(); });
$('viz-close').addEventListener('click', () => config.set('visualOn', false));   // closes the picture, in its floating window too
const toggleViz = () => config.set('visualOn', !vizOn);
$('viz-btn').addEventListener('click', toggleViz);
addEventListener('resize', placeViz);
// Ctrl+Alt+O: the vectorscope panel of the meter band on or off (the band opens if it is closed)
const toggleScope = () => { if (!meters.open) { config.set('meterScope', true); config.set('meterOn', true); } else config.set('meterScope', !config.get('meterScope')); };

// ---- the command console: | opens a one-line box that runs a rule from the list in Config on the selection ----
const cmdbar = $('cmdbar'), cmd = $('cmd'), cmdHint = $('cmd-hint');
let rules = analyse(parseRules(config.get('consoleRules'))), cmdHistory = [], cmdAt = -1;
config.onChange(k => { if (k === 'consoleRules') rules = analyse(parseRules(config.get('consoleRules'))); });
const placeCmd = () => { cmdbar.style.bottom = `${$('footer').offsetHeight + (meters.open ? config.get('meterHeight') : 0)}px`; };
const closeCmd = (refocus = true) => { cmdbar.hidden = true; cmdBarOpen = false; if (refocus) tabs.show(tabs.active); };
let cmdBarOpen = false;
const openCmd = () => { placeCmd(); cmdbar.hidden = false; cmdBarOpen = true; cmd.value = ''; cmdHint.className = ''; cmdHint.textContent = 'a rule from Config, then Enter (Esc closes, ? lists them)'; cmdAt = -1; cmd.focus(); };
const hintFor = text => {
  const r = resolve(rules, text);
  if (r.empty) return ['a rule from Config, then Enter (Esc closes, ? lists them)', false];
  if (r.none) return [r.blocked ? `that rule is switched off (${describeRule(r.blocked)})` : r.near.length ? `no match; did you mean: ${r.near.map(x => x.split('->')[0].trim()).join(', ')}` : 'no rule for that', true];
  return [stepsOf(r).map(([a, n]) => stepLabel(a, n)).join(', then '), false];
};
cmd.addEventListener('input', () => { if (cmd.value.trim() === '?') { cmdHint.className = ''; cmdHint.textContent = rules.filter(r => r.usable).map(r => r.text.split('->')[0].trim()).join('   '); return; } const [t, bad] = hintFor(cmd.value); cmdHint.textContent = t; cmdHint.className = bad ? 'bad' : ''; });
cmd.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); closeCmd(); return; }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    if (!cmdHistory.length) return;
    cmdAt = e.key === 'ArrowUp' ? Math.min(cmdHistory.length - 1, cmdAt + 1) : Math.max(-1, cmdAt - 1);
    cmd.value = cmdAt < 0 ? '' : cmdHistory[cmdAt]; cmd.dispatchEvent(new Event('input'));
    return;
  }
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const text = cmd.value.trim();
  if (!text || text === '?') return;
  const r = resolve(rules, text);
  if (r.none) { if (!r.blocked) noteUnknown(text); const [t] = hintFor(text); cmdHint.textContent = t; cmdHint.className = 'bad'; return; }
  const table = (tabs.active === 'arrange' ? seqView : view).commands, said = [];
  for (const [action, n] of stepsOf(r)) {
    if (!table[action]) { said.push(`${action} is not available here`); break; }
    said.push(table[action](n));
  }
  cmdHistory = [text, ...cmdHistory.filter(x => x !== text)].slice(0, 30);
  closeCmd();
  (tabs.active === 'arrange' ? seqView : view).say?.(said.filter(Boolean).join(' '));
  (tabs.active === 'arrange' ? seqView : view).draw();
});
document.addEventListener('keydown', e => {
  if (e.key !== '|' || e.ctrlKey || e.altKey || e.metaKey || cmdBarOpen || (tabs.active !== 'patterns' && tabs.active !== 'arrange')) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '')) return;
  e.preventDefault(); e.stopPropagation(); openCmd();
}, true);
config.onChange((k, v) => { if (k === 'visualOn') showViz(v); else if (k === 'visualPalette' || k === 'visualColour1' || k === 'visualColour2') { visual?.setColours(paletteColours(config.get)); drawing?.setColours(paletteColours(config.get)); } else if (k === 'visualGlsl') { pushShaders(); shaderView?.load(); } else if (k === 'visualSize') { visual?.resize(Number(v)); drawing?.resize(Number(v)); labels?.resize(Number(v)); } else if (k === 'meterOn') { showMeters(v); placeViz(); } else if (k.startsWith('meter')) { meters.rebuild(); placeMeters(); } });
$('meters-btn').addEventListener('click', toggleMeters);
addEventListener('resize', placeMeters);
showMeters(config.get('meterOn'));
showViz(config.get('visualOn'));

// Bounce to sample (Ctrl+Shift+B in the Sequence Editor, or its right-click menu): a range of ticks, of one lane or of the whole
// mix, rendered offline into a new sample as long as the range plus whatever still rings. A slice marker sits where the range
// ends, so the tails can be seen. The progress shows in the same bar as Export, and pressing Export's button cancels it.
let bouncing = false;
async function bounceToSample(info) {
  if (!project || !engine.node) return projStatus('Press Start first: the sound is made by the audio engine.');
  if (exporting || bouncing) return projStatus('Another render is running.');
  const choice = await askBounce(info);
  $('seq').focus();
  if (!choice) return;
  const cancel = exporting = { on: false }, say = text => { $('status').textContent = text; }, bar = $('xprog');
  const show = f => { bar.hidden = false; bar.firstElementChild.style.width = `${Math.round(Math.min(1, Math.max(0, f)) * 100)}%`; };
  bouncing = true; show(0);
  try {
    if (playing) setPlaying(false);
    const lane = choice.solo ? project.lanes[info.lane].id : null;
    const out = await bounceRange(engine.exportState(), { from: choice.from, to: choice.to, lane, maxTail: choice.maxTail, cancel, onProgress: f => { show(f); say(`Bouncing ${choice.name}: ${Math.round(f * 100)}%`); } });
    if (!out) return say('Bounce cancelled.');
    const id = addSample(project, choice.name, out.sampleRate, out.left, out.right ?? undefined);
    if (choice.marker && out.marker > 0 && out.marker < out.left.length) ops.setSlices(project, id, [out.marker]);
    refreshProjectUi(); sampleScreen.select(id);
    const tail = out.seconds - out.marker / out.sampleRate;
    projStatus(`Bounced ticks ${choice.from}–${choice.to} to ${id}: ${out.seconds.toFixed(2)} s, of which ${tail.toFixed(2)} s is tail${out.right ? '' : ' (mono: both sides were alike)'}.`);
    say(`Bounced ${id}.`);
  } catch (e) { say(`Bounce failed: ${e.message}`); }
  finally { exporting = null; bouncing = false; bar.hidden = true; }
}

// Export: the whole song, once, offline, as a WAV file. Pressing the button again while it renders cancels.
let exporting = null;
$('export').addEventListener('click', async () => {
  if (exporting) { exporting.on = true; return; }
  if (!project || !engine.node) return;
  const cancel = exporting = { on: false }, button = $('export'), say = text => { $('status').textContent = text; };
  const mp4 = config.get('exportFormat') === 'mp4', bar = $('xprog'), icon = button.innerHTML;
  const show = f => { bar.hidden = false; bar.firstElementChild.style.width = `${Math.round(Math.min(1, Math.max(0, f)) * 100)}%`; };
  show(0);
  button.title = 'Cancel the export';
  try {
    engine.stop();
    const out = await renderSong(engine.exportState(), { tail: config.get('exportTail'), cancel, onProgress: f => { show(mp4 ? f / 2 : f); say(`Rendering the song: ${Math.round(f * 100)}%`); } });
    if (!out) say('Export cancelled.');
    else if (config.get('exportFormat') === 'mp4') {
      const name = project.song.name ?? 'untitled', saved = config.get('exportArt');
      const art = await artCanvas(saved ? await (await fetch(saved)).blob() : null, { size: 300, title: name });
      const file = await encodeMp4(out, { art, cancel, onProgress: f => { show(.5 + f / 2); say(`Encoding the MP4: ${Math.round(f * 100)}%`); } });
      if (!file) say('Export cancelled.');
      else {
        await saveFile(`${name}.mp4`, file.blob, 'other', 'video/mp4');
        say(`Exported ${Math.floor(out.seconds / 60)}:${String(Math.round(out.seconds % 60)).padStart(2, '0')} to MP4 (${file.video} picture, ${file.audio} sound, ${(file.blob.size / 1048576).toFixed(1)} MB).`);
      }
    } else {
      const bits = Number(config.get('exportBits'));
      await saveFile(`${project.song.name ?? 'untitled'}.wav`, encodeWav(out, bits), 'wav', 'audio/wav');
      const db = out.peak > 0 ? 20 * Math.log10(out.peak) : -Infinity;
      say(`Exported ${Math.floor(out.seconds / 60)}:${String(Math.round(out.seconds % 60)).padStart(2, '0')} to WAV, peak ${db.toFixed(1)} dB${out.peak > 1 && bits !== 32 ? ' (it clips: lower the master volume or use 32-bit float)' : ''}.`);
    }
  } catch (e) { say(`Export failed: ${e.message}`); }
  exporting = null;
  bar.hidden = true;
  button.innerHTML = icon;
  button.title = 'Export: render the whole song to a WAV or MP4 file, with a tail after the end (type and length in Config); press again while it runs to cancel';
});

// The project name in the header, and a * after it once the project differs from what was last saved or opened. The check
// serializes the project, so it runs at most every second or so after the user does something, and stops once it is dirty.
let savedHash = null, dirty = false, checkTimer = null, checkCost = 0;
const setDirty = d => { dirty = d; $('dirty').hidden = !d; };
function markSaved() { savedHash = project ? hashOf(serializeProject(project)) : null; setDirty(false); }
function checkDirty() {
  checkTimer = null;
  if (!project || savedHash === null) return;
  const t0 = performance.now(), h = hashOf(serializeProject(project));
  checkCost = performance.now() - t0;
  setDirty(h !== savedHash);
}
function scheduleCheck() { if (checkTimer || dirty || !project) return; checkTimer = setTimeout(checkDirty, Math.max(1000, checkCost * 40)); }
for (const ev of ['keydown', 'pointerup', 'change', 'input', 'drop']) document.addEventListener(ev, scheduleCheck, true);
setInterval(scheduleCheck, 4000);   // MIDI recording and the like change the project with no key or click
$('pname').addEventListener('change', () => {
  if (!project) return;
  project.song.name = $('pname').value.trim() || 'untitled';
  $('pname').value = project.song.name;
  checkDirty();
});
// Ctrl+S: Save as, from anywhere (the capture phase, so even a number field that swallows keys lets it through)
keys.bind('Mod+KeyS', () => { if (project) saveProject(); }, { capture: true, stop: true, name: 'Save as' });
$('pname').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') $('pname').blur(); });

// Save as (File, Save and Ctrl+S): the browser's own save dialog, for a name and a folder, where it has one;
// otherwise a plain download.
async function saveProject() {
  livePanel.keep();   // (code typed and not applied yet)
  const text = serializeProject(project), name = `${project.song.name ?? 'untitled'}${FILE_EXT}`;
  try {
    const saved = await saveFolder.save(name, chosen => {   // the file name the dialog gives becomes the project name
      const base = chosen.replace(/\.[^.]*$/, '');
      if (base && base !== project.song.name) { project.song.name = base; $('pname').value = base; }
      return serializeProject(project);
    }, 'project');
    if (saved) {
      backups.snapshot('save');
      markSaved();
      $('status').textContent = `Saved ${saved}.`;
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') { $('status').textContent = 'Save cancelled.'; return; }   // closed the dialog
  }
  download(name, text);
  backups.snapshot('save');
  markSaved();
  $('status').textContent = 'Saved.';
}
$('save').addEventListener('click', () => { saveProject(); });
$('load').addEventListener('click', () => $('file').click());
// Open from link: a gist id or address, or a link to a .wax file
$('load-link').addEventListener('click', async () => {
  const input = prompt('A gist id or address, or a link to a .wax file:');
  if (!input?.trim()) return;
  if (dirty && !confirm('Your current project has changes that are not saved. Open the link anyway?')) return;
  try {
    openProject(parseProject(await fetchProjectText(parseSource(input))));
    $('status').textContent = 'Opened the project from the link.';
  } catch (err) { $('status').textContent = `Could not open the link: ${err.message}`; }
});
$('file').addEventListener('change', async e => {
  const [file] = e.target.files;
  e.target.value = '';
  if (!file) return;
  if (project) backups.snapshot('before load');
  try {
    if (/\.midi?$/i.test(file.name)) {   // a MIDI file adds a lane on a new synth for each of its tracks
      const data = ops.projectData(project), done = importMidi(data, parseMidi(await file.arrayBuffer()));
      if (!done.lanes) throw new Error('That MIDI file has no notes.');
      openProject(data, { stay: true, lane: data.song.lanes[data.song.lanes.length - done.lanes].id });
      $('status').textContent = `Added ${done.lanes} lane${done.lanes > 1 ? 's' : ''} from ${file.name} (${data.song.bpm} bpm, ${done.ticksPerBeat} ticks per beat${done.cut ? ', the end was cut off at the longest song' : ''}).`;
      return;
    }
    if (/\.mod$/i.test(file.name)) {   // a MOD file is a whole song: it replaces the project, one lane per channel
      if (!confirm('Replace the current project with this MOD file? Save first if you want to keep it.')) return;
      const mod = parseMod(await file.arrayBuffer()), data = modToProject(mod, file.name.replace(/\.mod$/i, ''));
      openProject(data);
      $('status').textContent = `Loaded ${file.name}: ${mod.channels} channels, ${data.song.length} ticks at ${data.song.bpm} bpm.`;
      return;
    }
    if (/\.xm$/i.test(file.name)) {   // an XM file too: one lane per channel, every instrument's samples
      if (!confirm('Replace the current project with this XM file? Save first if you want to keep it.')) return;
      const xm = parseXm(await file.arrayBuffer()), data = xmToProject(xm, file.name.replace(/\.xm$/i, ''));
      openProject(data);
      $('status').textContent = `Loaded ${file.name}: ${xm.channels} channels, ${xm.instruments.length} instruments, ${data.song.length} ticks at ${data.song.bpm} bpm.`;
      return;
    }
    if (/\.it$/i.test(file.name)) {   // an IT file: one lane per channel, every sample, the instruments (NNA, envelopes, filter) on the machine
      if (!confirm('Replace the current project with this IT file? Save first if you want to keep it.')) return;
      const it = parseIt(await file.arrayBuffer()), data = itToProject(it, file.name.replace(/\.it$/i, ''));
      openProject(data);
      $('status').textContent = `Loaded ${file.name}: ${data.song.lanes.length - 1} channels, ${it.samples.length} samples, ${data.song.length} ticks at ${data.song.bpm} bpm.`;
      return;
    }
    if (/\.sunvox$/i.test(file.name)) {   // a SunVox file is a whole song too: its notes and arrangement, a lane per module that plays notes
      if (!confirm('Replace the current project with this SunVox file? Save first if you want to keep it.')) return;
      const sv = parseSunvox(await file.arrayBuffer()), data = sunvoxToProject(sv, file.name.replace(/\.sunvox$/i, ''));
      openProject(data);
      $('status').textContent = `Loaded ${file.name}: ${data.song.lanes.length - 1} lanes from ${sv.patterns.length} patterns at ${data.song.bpm} bpm (notes only; the sounds are plain synths).`;
      return;
    }
    openProject(parseProject(await file.text()));
    $('status').textContent = `Loaded ${file.name}.`;
  } catch (err) {
    $('status').textContent = err.message;
  }
});

$('sample-file').addEventListener('change', e => { const files = [...e.target.files]; e.target.value = ''; loadSampleFiles(files); });
async function loadSampleFiles(files) {
  if (!engine.ctx) { projStatus('Start the engine first (press Start), then drop the files again.'); return; }
  for (const file of files) {
    try {
      // The browser decodes the file and resamples it to the audio context's rate.
      const buffer = await engine.ctx.decodeAudioData(await file.arrayBuffer());
      const sampleId = (({ data, right }) => addSample(project, file.name, buffer.sampleRate, data, right))(channelsOf(buffer));
      sampleScreen.select(sampleId);
      projStatus(`Loaded ${file.name}.`);
    } catch (err) {
      projStatus(`${file.name}: ${err.message}`);
    }
  }
  refreshProjectUi();
}

// Replace: the file's audio goes into the slot the button belongs to. The sample keeps its name, so every instrument that plays it
// is sent the new audio (and rebuilt when the sample went from mono to stereo or back).
async function replaceFromFile(file, id) {
  if (!engine.ctx) { projStatus('Start the engine first (press Start), then try again.'); return; }
  if (!id || !project.samples[id]) { projStatus('Pick a slot to replace first.'); return; }
  try {
    const buffer = await engine.ctx.decodeAudioData(await file.arrayBuffer());
    const { data, right } = channelsOf(buffer);
    const users = replaceSample(project, id, buffer.sampleRate, data, right);
    sampleScreen.history.drop(id);
    const touched = [...new Set(users.map(u => u.instrument))];
    for (const inst of touched) {
      const before = JSON.stringify((project.instruments[inst].graph?.nodes ?? []).map(n => n.stereo));
      syncSamplerStereo(project.instruments[inst], project.samples);
      if (before !== JSON.stringify((project.instruments[inst].graph?.nodes ?? []).map(n => n.stereo))) { loadInst(inst); sendSamples(inst); }
    }
    sendLoop(users);
    auditionDirty = true; waveform.invalidate(); sampleScreen.select(id); sampleScreen.setSelection(0, 0);
    refreshProjectUi();
    projStatus(`Replaced ${id} with ${file.name}${users.length ? ` (${touched.length} instrument${touched.length === 1 ? '' : 's'} follow${touched.length === 1 ? 's' : ''})` : ''}.`);
  } catch (err) { projStatus(`${file.name}: ${err.message}`); }
}
$('replace-file').addEventListener('change', e => { const [file] = e.target.files; e.target.value = ''; if (file) replaceFromFile(file, replaceTarget); replaceTarget = null; });

// The sample browser on the same screen: pick a folder once, arrow through it to hear the files, Enter adds one as a new sample.
sampleBrowser = createSampleBrowser({
  root: $('smp-browse-body'), getCtx: () => engine.ctx, limitMB: () => config.get('sampleAskMB'), say: projStatus,
  onLoad: file => loadSampleFiles([file]), onReplace: file => replaceFromFile(file, sampleScreen.selected), waveColour: () => getComputedStyle($('smp-browse-body')).color || '#cfd3da',
});

// The strip under the slots: Record or Browse, one at a time. The choice is remembered.
{
  const tabs = [...document.querySelectorAll('.sl-tabs [data-tab]')], panels = { record: $('rec-panel'), browse: $('smp-browse-body') };
  const show = name => {
    for (const t of tabs) t.setAttribute('aria-selected', String(t.dataset.tab === name));
    for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== name;
    if (name !== 'browse') sampleBrowser?.stop();
    try { localStorage.setItem('wax.sampleTab', name); } catch { /* not kept */ }
  };
  for (const t of tabs) t.addEventListener('click', () => show(t.dataset.tab));
  let first = 'browse'; try { first = localStorage.getItem('wax.sampleTab') === 'record' ? 'record' : 'browse'; } catch { /* default */ }
  show(first);
}

// Audio files can be dragged onto the sample screen. Dropping a file anywhere else would make the browser open it and
// leave the page, so the rest of the page just refuses.
{
  const pane = $('pane-samples'), hasFiles = e => [...(e.dataTransfer?.types ?? [])].includes('Files');
  document.addEventListener('dragover', e => { if (hasFiles(e)) { e.preventDefault(); if (!pane.contains(e.target)) e.dataTransfer.dropEffect = 'none'; } });
  document.addEventListener('drop', e => { if (hasFiles(e) && !pane.contains(e.target)) e.preventDefault(); });
  let depth = 0;
  const mark = on => pane.classList.toggle('dropping', on);
  pane.addEventListener('dragenter', e => { if (hasFiles(e)) { depth++; mark(true); } });
  pane.addEventListener('dragleave', e => { if (hasFiles(e) && --depth <= 0) { depth = 0; mark(false); } });
  pane.addEventListener('dragover', e => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  pane.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); depth = 0; mark(false);
    const files = [...e.dataTransfer.files], audio = files.filter(f => f.type.startsWith('audio/') || /\.(wav|aiff?|flac|mp3|ogg|oga|opus|m4a|aac|webm)$/i.test(f.name));
    if (audio.length) loadSampleFiles(audio); else projStatus('Only audio files can be dropped here.');
  });
}

// Recording a sample from another tab, the computer's audio or an input device (project/recorder.js).
{
  const btn = $('rec-take'), source = $('rec-source'), meter = $('rec-meter'), timeEl = $('rec-time'), mctx = meter.getContext('2d');
  let timer = null, peak = 0;
  const recorder = createRecorder({ getCtx: () => engine.ctx, onLevel: p => { peak = Math.max(peak, p); }, onEnd: take => finish(take) });
  const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text });
  const refreshInputs = async () => {
    const keep = source.value;
    source.replaceChildren(option('display', 'Another tab or screen (share audio)'), option('', 'Default input'));
    try { for (const d of await recorder.inputs()) if (d.id && d.id !== 'default') source.append(option(d.id, d.label)); } catch { /* no device list */ }
    if ([...source.options].some(o => o.value === keep)) source.value = keep;
  };
  const draw = () => {
    const w = meter.width, h = meter.height, db = peak > 0 ? 20 * Math.log10(peak) : -90, x = Math.max(0, Math.min(1, (db + 60) / 60)) * w;
    mctx.clearRect(0, 0, w, h);
    mctx.fillStyle = db > -1 ? '#d03040' : db > -12 ? '#d0a020' : '#30a060'; mctx.fillRect(0, 0, x, h);
    peak *= 0.8;
    timeEl.textContent = recorder.state.recording ? `${recorder.state.seconds.toFixed(1)} s` : timeEl.textContent;
  };
  let recordingLayer = null;   // while recording, Escape stops it (and keeps what was recorded): its place on the popup stack
  function finish(take) {
    recordingLayer?.release(); recordingLayer = null;
    clearInterval(timer); timer = null; peak = 0; draw();
    btn.textContent = 'Record'; btn.classList.remove('live');
    if (!take) { projStatus('Nothing was recorded.'); timeEl.textContent = ''; return; }
    const id = addSample(project, 'rec', take.rate, take.data, take.right);
    sampleScreen.select(id);
    refreshProjectUi();
    timeEl.textContent = '';
    projStatus(`Recorded ${take.seconds.toFixed(1)} s as ${id}${take.right ? ' (stereo)' : ''}.`);
  }
  btn.addEventListener('click', async () => {
    if (recorder.state.recording) return finish(recorder.stop());
    try {
      const wait = $('rec-wait').checked;
      projStatus(source.value === 'display' ? 'Pick a tab and tick "Also share tab audio"…' : 'Starting…');
      await recorder.start(source.value, { waitForSound: wait });
      btn.textContent = 'Stop'; btn.classList.add('live'); timeEl.textContent = '0.0 s';
      recordingLayer = popups.open({ name: 'recording', close: () => finish(recorder.stop()), outside: false, doc: document });
      projStatus(wait ? 'Recording: waiting for sound…' : 'Recording…');
      timer = setInterval(draw, 50);
      refreshInputs();
    } catch (err) {
      projStatus(err.name === 'NotAllowedError' ? 'Recording was not allowed.' : err.message);
    }
  });
  refreshInputs();
}

// Takes from tap nodes (audio/nodes/tap.js): the audio arrives in blocks while the song plays. At the end the sample is
// assembled, faded, written to its pool slot (and to a normal sample too, when the node asks), and every sampler that
// plays it is given the new audio.
{
  const takes = new Map();
  const concat = (parts, n) => { const out = new Float32Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
  const fade = (a, rate, msIn, msOut) => {   // a raised-cosine fade over the first msIn and the last msOut milliseconds
    const n = a.length, fi = Math.min(Math.round(msIn * rate / 1000), n >> 1), fo = Math.min(Math.round(msOut * rate / 1000), n >> 1);
    for (let i = 0; i < fi; i++) a[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / fi);
    for (let i = 0; i < fo; i++) a[n - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / fo);
  };
  const put = (id, t, data, right) => {
    const old = project.samples[id];
    project.samples[id] = { rate: t.rate, data, ...(right ? { right } : {}), ...(isPool(id) ? { pool: true, taken: true } : {}), loopStart: 0, loopEnd: data.length };
    if (old && !isPool(id)) { if (old.volume !== undefined) project.samples[id].volume = old.volume; if (old.pan !== undefined) project.samples[id].pan = old.pan; }
  };
  const refreshUsers = ids => {
    const seen = new Set();
    for (const id of ids) for (const { instrument, node } of usersOfSample(project, id)) {
      const stereo = JSON.stringify(project.instruments[instrument].graph.nodes.map(n => !!n.stereo));
      syncSamplerStereo(project.instruments[instrument], project.samples);
      const after = JSON.stringify(project.instruments[instrument].graph.nodes.map(n => !!n.stereo));
      if (stereo !== after) { if (!seen.has(instrument)) { loadInst(instrument); sendSamples(instrument); seen.add(instrument); } } else if (!seen.has(instrument)) sendSample(instrument, node);
    }
    auditionDirty = true;
  };
  const store = t => {
    const n = t.ls.reduce((a, c) => a + c.length, 0);
    if (!n) return;
    const data = concat(t.ls, n), right = t.rs.length ? concat(t.rs, n) : undefined;
    fade(data, t.rate, t.fadeIn, t.fade); if (right) fade(right, t.rate, t.fadeIn, t.fade);
    const id = poolId(t.smp), written = [id];
    sampleScreen.history.clear();
    put(id, t, data, right);
    let said = `Tap ${t.node}: ${(n / t.rate).toFixed(2)} s into ${id}`;
    if (t.copy > 0) {
      const normal = Object.keys(project.samples).filter(s => !isPool(s));
      let to = normal[t.copy - 1];
      if (to) put(to, t, data.slice(), right?.slice()); else { to = addSample(project, `take${t.copy}`, t.rate, data.slice(), right?.slice()); project.samples[to].loopStart = 0; project.samples[to].loopEnd = n; }
      written.push(to); said += ` and ${to}`;
    }
    refreshUsers(written);
    refreshProjectUi();
    projStatus(`${said}.`);
  };
  engine.onEmit = ({ instrument, node, msg }) => {
    if (msg.type === 'osc') { const [address, args] = noteMessage(msg, msg.p, instrument); osc.send(address, args); return; }
    if (msg.type === 'kal') { patcher.feedKal(instrument, node, msg); return; }
    if (msg.type === 'heads') { patcher.feedHeads(instrument, node, msg); return; }
    if (msg.type === 'ring' || msg.type === 'sym' || msg.type === 'orbit' || msg.type === 'fpro' || msg.type === 'pogue') { patcher.feedSpace(instrument, node, msg); return; }
    if (msg.type === 'cloud') { patcher.feedCloud(instrument, node, msg, engine.ctx.sampleRate); return; }
    const key = `${instrument}\u0000${node}`;
    if (msg.phase === 'start') { takes.set(key, { ...msg, node, ls: [], rs: [] }); projStatus(`Tap ${node}: recording into ${poolId(msg.smp)}…`); return; }
    const t = takes.get(key);
    if (!t || t.take !== msg.take) return;
    if (msg.phase === 'chunk') { t.ls.push(msg.l); if (msg.r) t.rs.push(msg.r); } else if (msg.phase === 'end') { takes.delete(key); if (project) store(t); }
  };
}

// A new instrument of a kind ('synth:NAME' or 'sampler') with its own lane; the sampler plays the sample picked in the box.
function makeInstrument(value, name = '', side = null) {
  try {
    const at = cursorLane();
    const [type, kind] = value.split(':');
    const id = type === 'sampler' ? addSamplerInstrument(project, name, $('new-inst-sample').value) : addSynthInstrument(project, name, kind);
    loadInst(id);
    if (type === 'sampler') sendSamples(id);
    const lane = addLaneFor(id);
    patcher.load({ instruments: project.instruments });
    patcher.show(id);
    refreshProjectUi();
    if (side) placeLane(lane.id, at, side);
    $('new-inst-name').value = '';
    projStatus(`Added ${id} with its own lane.`);
  } catch (err) {
    projStatus(err.message);
  }
}

// One box makes any new instrument: a synth from the list, a sampler on a chosen sample, or an empty graph.
{
  const kinds = $('new-inst-kind'), sample = $('new-inst-sample');
  const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text });
  const group = (label, entries) => { const g = document.createElement('optgroup'); g.label = label; g.append(...entries); return g; };
  const synths = Object.entries(synthKinds).filter(([k]) => k !== 'empty' && k !== 'modchan' && k !== 'xmchan' && k !== 'itchan' && k !== 'it3chan').map(([k, { label }]) => option(`synth:${k}`, label));
  kinds.replaceChildren(group('Samplers', [option('sampler', 'Sampler (plays a sample)'), option('synth:modchan', synthKinds.modchan.label), option('synth:xmchan', synthKinds.xmchan.label), option('synth:itchan', synthKinds.itchan.label), option('synth:it3chan', synthKinds.it3chan.label)]), group('Synths', synths), group('Blank', [option('synth:empty', synthKinds.empty.label)]));
  const showSample = () => { sample.hidden = kinds.value !== 'sampler'; };
  kinds.addEventListener('change', showSample);
  showSample();
  $('add-inst').addEventListener('click', () => makeInstrument(kinds.value, $('new-inst-name').value.trim()));
}

$('add-lane').addEventListener('click', () => {
  try {
    const lane = addLaneFor($('add-lane-inst').value || patcher.instrument);
    projStatus(`Added lane ${lane.id}.`);
  } catch (err) {
    projStatus(err.message);
  }
});
// On the instrument screen: Insert shows the machine menu; Ctrl+D duplicates and Ctrl+X or Delete removes the selected node, wherever the focus is (except in a field)
document.addEventListener('keydown', e => {
  if (tabs.active !== 'instruments' || e.defaultPrevented || !project || nodeHelp.hidden === false) return;
  const t = e.target;
  if (t.closest?.('input, select, textarea, [contenteditable], #inst-list, dialog, .insert-menu')) return;
  if (e.key === 'Insert' && !e.ctrlKey && !e.altKey && !e.metaKey) { menu.open(12, 24); e.preventDefault(); return; }
  if (t !== $('patch') && patcher.nodeKey(e)) e.preventDefault();   // the canvas does these itself
});

{
  const logo = $('logo'), go = () => { if (logo.classList.contains('idle')) $('start').click(); };   // the Wax logo is the Start button until the engine runs
  logo.addEventListener('click', go);
  logo.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
}
const splash = config.get('splash') ? createSplash({ box: $('splash'), onStart: () => $('start').click() }) : null;
document.documentElement.classList.remove('pre-splash');   // the first screen (if any) now covers the page itself
document.addEventListener('visibilitychange', () => { if (!document.hidden && started) engine.wake(); });   // coming back to the tab wakes a context the browser put to sleep
// The first screen starts the engine by itself, with no click, and a browser keeps audio suspended until the page has been clicked or a key
// pressed. So the app opens at once and sound switches on at the first interaction (this listener), whichever it is.
function unlockAudio() {
  if (engine.ctx.state === 'running') return;
  $('status').textContent = 'Click anywhere or press a key to switch the sound on.';
  const wake = async () => {
    if (!(await engine.wake())) return;
    for (const type of ['pointerdown', 'keydown']) removeEventListener(type, wake, true);
    $('status').textContent = `Running at ${engine.ctx.sampleRate} Hz, base latency ${(engine.ctx.baseLatency * 1000).toFixed(1)} ms`;
  };
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake, true);
}
$('start').addEventListener('click', async () => {
  try {
    splash?.say('checking cross-origin isolation', crossOriginIsolated ? 'ok' : 'no');
    await engine.start();
    splash?.say(`audio context  ${engine.ctx.sampleRate} Hz  latency ${(engine.ctx.baseLatency * 1000).toFixed(1)} ms`);
    splash?.say(engine.wasmModule ? 'dsp compiled  wasm' : 'dsp  javascript fallback', engine.wasmModule ? 'ok' : 'js');
    splash?.say('audio worklet  tracker-engine');
    splash?.say(`registering ${Object.keys(NODE_TYPES).length} node types`);
    {
      const el = $('loadmeter');
      let peak = 0, late = 0, avg = 0, lateAt = -1e9;
      const show = () => {
        const h = engine.health();
        const drops = h.drops ? ` drops ${h.drops}` : '';
        const chain = engine.chainDelay(), heavy = chain >= 1 ? `  chain ${chain.toFixed(0)} ms` : '';   // the slowest instrument's own delay (spectral and oversampled nodes)
        el.textContent = `cpu ${Math.round(avg * 100)}%  peak ≥${Math.round(peak * 100)}%  late ${late}${drops}  ${h.latency.toFixed(0)} ms${heavy}`;
        el.className = performance.now() - lateAt < 5000 ? 'bad' : peak > 1 ? 'warn' : '';   // red only while blocks are running late
      };
      // Pressing Play clears the readings, and the first second after it is not counted: starting a song builds voices and fills buffers, which is a cost of starting, not of playing.
      let wasPlaying = false, playSince = 0;
      engine.onLoad = d => {
        const playing = Atomics.load(engine.transport, 1) === 1;
        if (playing && !wasPlaying) { playSince = performance.now(); peak = 0; late = 0; avg = 0; lateAt = -1e9; show(); }   // each Play starts the readings afresh
        wasPlaying = playing;
        if (playing && performance.now() - playSince < 1000) return;
        avg = avg ? avg * 0.7 + d.avg * 0.3 : d.avg; peak = Math.max(peak, d.peak); if (d.late) lateAt = performance.now(); late += d.late; show();
      };
      el.addEventListener('click', () => { peak = 0; late = 0; show(); });
      const copy = $('loadcopy');
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(`${document.title} · ${project?.song?.name ?? ''} · ${el.textContent}`); copy.textContent = 'copied'; } catch { copy.textContent = 'failed'; }
        setTimeout(() => { copy.textContent = 'copy'; }, 1200);
      });
    }
    engine.onScope = d => patcher.feedScope(d.instrument, d.node, d.l, d.r, engine.ctx.sampleRate);
    engine.onFault = id => projStatus(`Instrument "${id}" produced invalid audio and was reset. If you can repeat it, note what you changed.`);
    started = true;
    // the demo song is a saved project shipped beside the code; the generated one is the fallback
    // ?demo=arp opens the arpeggiator demo, ?demo=NAME the saved project demos/NAME.wax; anything else the usual demo song
    const wanted = new URLSearchParams(location.search).get('demo') ?? '';
    let reopened = false;   // after File, Reload app the song from before comes back
    try {
      const id = sessionStorage.getItem('wax.reopen');
      if (id !== null) {
        sessionStorage.removeItem('wax.reopen');
        const text = await backups.text(/^\d+$/.test(id) ? Number(id) : id);
        if (text) { openProject(parseProject(text)); reopened = true; }
      }
    } catch (err) { console.warn(err); }
    const query = new URLSearchParams(location.search);
    if (!reopened && (query.has('gist') || query.has('src'))) {   // ?gist=ID or ?src=URL: a project from a link
      try {
        openProject(parseProject(await fetchProjectText(parseSource(query.get('gist') ?? query.get('src'), query.get('file') ?? ''))));
        reopened = true;
      } catch (err) { console.warn(err); projStatus(`Could not open the link: ${err.message}`); }
    }
    if (reopened) { /* the song is open */ }
    else if (wanted === 'arp') openProject(createArpDemoProject());
    else {
      try {
        const file = /^[a-z0-9_-]{1,40}$/i.test(wanted) ? `./project/demos/${wanted}.wax` : './project/demo.wax';
        const reply = await fetch(new URL(file, import.meta.url));
        if (!reply.ok) throw new Error(`${file}: ${reply.status}`);
        openProject(parseProject(await reply.text()));
      } catch (err) {
        console.warn(err);
        openProject(createSynthwaveProject());
      }
    }
    splash?.say(`project  ${project?.song?.name ?? 'untitled'}  ${Object.keys(project?.instruments ?? {}).length} instruments`);
    backups.start();
    startDownloads();
    navigator.storage?.persist?.();   // ask the browser not to clear the snapshots when it is short of space
    for (const id of ['start']) $(id).disabled = true;
    $('logo').classList.remove('idle'); $('logo').removeAttribute('title'); $('logo').removeAttribute('role'); $('logo').removeAttribute('tabindex');
    for (const id of ['filemenu-btn', 'play', 'pause', 'panic', 'cut', 'rec-take', 'rec-source', 'add-inst', 'add-lane', 'add-lane-inst', 'inst-voices', 'inst-notecols', 'inst-tune', 'inst-prevms', 'inst-sleep', 'inst-up', 'inst-down', 'inst-dup', 'inst-remove', 'lane-name', 'lane-rename', 'lane-left', 'lane-right', 'lane-dup', 'lane-clone', 'lane-remove', 'lane-remove-all', 'length', 'ins-n', 'ins-go', 'bpm', 'swing', 'tpb', 'bar', 'preset-name', 'preset-save', 'preset-over', 'preset-rename', 'preset-remove', 'inst-export', 'inst-import', 'lib-load', 'lib-add', 'lib-save']) $(id).disabled = false;
    $('status').textContent =
      `Running at ${engine.ctx.sampleRate} Hz, base latency ${(engine.ctx.baseLatency * 1000).toFixed(1)} ms`;
    unlockAudio();
    // Only the screen that is showing is drawn: a hidden one has nothing to measure or paint, and its work would only delay the one you are using.
    const frame = now => {
      const tab = tabs.active;
      perf.frame(now);
      const T = perf.time;
      if (vizOn && visual && !pip) T('viz', () => drawViz(now));
      T('info', () => { songInfo(); syncLaneName(); });
      if (tab === 'arrange' || !tab) T('arrange', () => seqView.draw());
      if (tab === 'patterns' || !tab) T('patterns', () => view.draw());
      if (tab === 'instruments' || !tab) T('patcher', () => patcher.draw()); else if (floatWanted) T('float', () => patcher.live());
      if (bildEditor.isOpen) T('bild', () => bildEditor.patcher?.draw());
      if (tab === 'dsp') T('dsp', () => dspView?.live());
      if (tab === 'nodeseq') T('nodeseq', () => nsView?.draw());
      if (streams.open) T('streams', () => streams.place());
      if (tab === 'samples' || !tab) T('samples', () => { rollBarSync(); sampleScreen.draw(); waveform.draw(); region.draw(); rangeStrip.draw(); waveform.playhead(auditionHead()); });
      requestAnimationFrame(frame);
    };
    frame();
    splash?.say('starting engine', 'ready');
    splash?.finish();
  } catch (err) {
    $('status').textContent = err.message;
    splash?.fail(err.message);
  }
});

// Ctrl+W closes the tab in a normal browser window and no page can stop that, so the page asks before it goes
// (the "Leave site?" box); where the key does reach the page (installed app, fullscreen) it is swallowed.
keys.bind('Mod+KeyW', () => {}, { capture: true, name: 'Close the tab (swallowed where the page gets the key)' });
let reloading = false;   // File, Reload app: leaving on purpose, so no "Leave site?" question
window.addEventListener('beforeunload', e => { if (reloading) return; e.preventDefault(); e.returnValue = ''; });
// File, Reload app: keep a snapshot of the song, drop the service worker and the caches so the newest code is fetched, and reload;
// the next start opens that snapshot instead of the demo song.
// File, Save folder...: the folder every save dialog opens in (Alt+click: forget it again)
$('save-folder').addEventListener('click', async e => {
  if (!saveFolder.canPick) { $('status').textContent = 'This browser cannot remember a folder; saves go to its download folder.'; return; }
  try {
    if (e.altKey) { await saveFolder.forget(); $('status').textContent = 'Save folder forgotten: the browser decides where the save dialogs open.'; return; }
    $('status').textContent = `Save dialogs now open in the folder "${await saveFolder.pick()}". (Alt+click the menu item to forget it.)`;
  } catch (err) { if (err?.name !== 'AbortError') $('status').textContent = `Could not use that folder: ${err.message}`; }
});
$('reload-app').addEventListener('click', async () => {
  try { if (project) await backups.snapshot('before reload'); } catch { /* the newest snapshot is used anyway */ }
  try {
    const newest = project ? (await backups.list())[0] : null;
    if (newest) sessionStorage.setItem('wax.reopen', String(newest.id));
  } catch { /* no storage: the demo song opens */ }
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch { /* none */ }
  try { for (const k of await caches.keys()) await caches.delete(k); } catch { /* none */ }
  reloading = true;
  location.reload();
});
