// The exercise player view (#l1/<id>): header, tab lane and transport.
import { mountTab } from './tab-view.js';
import { createPlayer } from './player.js';
import { renderPass } from './pass-render.js';
import { MIN_BPM, MAX_BPM, LEVELS, legendFor } from './lesson.js';
import { clickBar, setLoopEnd, isWhole, tempoProgress } from './loop.js';
import { GROOVES } from '../vendor/bassfxgen/js/drum-synth.js';
import { trainerSteps, trainerPass, trainerLength, cleanTrainer, defaultTrainer } from './trainer.js';
import { exerciseSettings, saveExerciseSettings, readJson, writeJson } from './store.js';
import { showTone, updateToneTempo } from './tone-ui.js';
import { recordTime, recordClean, getProgress } from './practice-store.js';
import { playedSeconds } from './schedule.js';
import { startTake, stopTake, isRecording, formatDuration } from './takes.js';

let tab = null;
let ex = null;
const state = { bpm: 90, loop: [0, 0], demo: true, drums: true, countIn: true, trainerOn: false, trainer: null };
const $ = (id) => document.getElementById(id);

const player = createPlayer({
  nextPass(index) {
    if (!ex) return null;
    if (state.trainerOn) {
      const t = trainerPass(state.trainer, index);
      const countIn = (index === 0 && state.countIn) || (t.newTempo && state.trainer.countEach);
      return { bpm: t.bpm, from: state.loop[0], to: state.loop[1], countIn };
    }
    return { bpm: state.bpm, from: state.loop[0], to: state.loop[1], countIn: index === 0 && state.countIn };
  },
  render(pass, sampleRate) {
    return renderPass(ex, pass, sampleRate, { demo: true, drums: true });
  },
  onStop(timeline, t) { flushTime(timeline, t); showPlaying(false); if (isRecording()) finishRecording(); },
});

const clampBpm = (v) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(v)));

function setBpm(value, { fromTrainer = false } = {}) {
  if (!fromTrainer && state.trainerOn && player.playing) setTrainerOn(false);
  state.bpm = clampBpm(Number(value) || state.bpm);
  $('bpm').value = state.bpm;
  if (!fromTrainer) status(player.playing ? `${state.bpm} BPM from the next time round` : '');
  showTempo();
  updateToneTempo(state.bpm);
}

// --- Speed trainer ---
function setTrainerOn(on) {
  state.trainerOn = on;
  $('trainer-on').checked = on;
  $('trainer-fields').hidden = !on;
  $('ladder').hidden = !on;
  $('trainer-summary').hidden = !on;
  saveExerciseSettings(ex.id, { trainerOn: on });
  if (on && !player.playing) setBpm(state.trainer.start, { fromTrainer: true });
  if (!on && player.playing) status('Speed trainer off: the tempo stays where it is');
  drawLadder(null);
  showTempo();
}

function readTrainerFields() {
  state.trainer = cleanTrainer({
    start: $('tr-start').value, target: $('tr-target').value, step: $('tr-step').value,
    reps: $('tr-reps').value, countEach: $('tr-count').checked,
  }, defaultTrainer(ex));
  fillTrainerFields();
  saveExerciseSettings(ex.id, { trainer: state.trainer });
  showTempo();
  if (!player.playing) setBpm(state.trainer.start, { fromTrainer: true });
  else status('New trainer settings start with the next Play');
}

function fillTrainerFields() {
  const t = state.trainer;
  $('tr-start').value = t.start;
  $('tr-target').value = t.target;
  $('tr-step').value = t.step;
  $('tr-reps').value = t.reps;
  $('tr-count').checked = t.countEach;
  const { passes, seconds } = trainerLength(t, state.loop[1] - state.loop[0] + 1);
  const steps = trainerSteps(t).length;
  $('trainer-summary').textContent = `${steps} tempo${steps > 1 ? 's' : ''}, ${passes} times round, about ${Math.max(1, Math.round(seconds / 60))} min. Then it keeps playing at ${t.target}.`;
  drawLadder(null);
}

// One bar per tempo: done, now, still to come.
function drawLadder(stepIndex) {
  if (!state.trainer) return;
  const steps = trainerSteps(state.trainer);
  const lo = Math.min(...steps) - 10;
  const hi = Math.max(...steps);
  $('ladder').replaceChildren(...steps.map((bpm, i) => {
    const bar = document.createElement('i');
    bar.style.height = `${Math.round(25 + (75 * (bpm - lo)) / Math.max(1, hi - lo))}%`;
    if (stepIndex !== null && i < stepIndex) bar.className = 'done';
    if (i === stepIndex) bar.className = 'now';
    bar.title = `${bpm} BPM`;
    return bar;
  }));
}


function status(text) { $('t-status').textContent = text; }

function showTempo() {
  if (!ex) return;
  const tempo = state.trainerOn && state.trainer ? state.trainer : ex.tempo;
  $('tempo-range').textContent = tempo.start === tempo.target
    ? `${tempo.target} BPM` : `${tempo.start} → ${tempo.target} BPM`;
  $('tempo-meter').style.width = `${Math.round(tempoProgress(tempo, state.bpm) * 100)}%`;
}

function setLoop(loop) {
  state.loop = loop;
  $('loop-from').value = loop[0];
  $('loop-to').value = loop[1];
  $('loop-all').disabled = isWhole(loop, ex.bars.length);
  tab?.setLoop(isWhole(loop, ex.bars.length) ? null : loop[0], loop[1]);
  if (state.trainer) fillTrainerFields();
  if (player.playing) status(isWhole(loop, ex.bars.length) ? 'Whole exercise from the next time round' : `Looping bars ${loop[0] + 1}–${loop[1] + 1} from the next time round`);
}

// The effect types an exercise teaches, explained with BassFXGen's learn.json texts.
let learnData = null;
async function showLearn(exercise) {
  const box = $('about-learn');
  box.hidden = true;
  if (!exercise.learn?.length) return;
  try {
    learnData ??= await (await fetch('vendor/bassfxgen/data/learn.json')).json();
  } catch { return; }
  if (exercise !== ex) return;
  const parts = exercise.learn.filter((c) => learnData.categories?.[c]).flatMap((c) => [
    Object.assign(document.createElement('h4'), { textContent: c }),
    Object.assign(document.createElement('p'), { textContent: learnData.categories[c].text }),
  ]);
  box.replaceChildren(...parts);
  box.hidden = parts.length === 0;
}

function fillAbout() {
  $('about-level').textContent = LEVELS[ex.level];
  $('about-strings').textContent = ex.strings === 5 ? '5-string' : '4- or 5-string';
  $('about-focus').textContent = (ex.focus ?? []).join(', ') || '–';
  $('about-tips').replaceChildren(...(ex.tips ?? []).map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('about-legend').replaceChildren(...legendFor(ex).flatMap((l) => [
    Object.assign(document.createElement('dt'), { textContent: l.sign }),
    Object.assign(document.createElement('dd'), { textContent: l.text }),
  ]));
  showLearn(ex);
  $('drum-name').textContent = GROOVES.find((g) => g.id === ex.drums)?.label ?? 'none';
  const options = ex.bars.map((_, i) => Object.assign(document.createElement('option'), { value: i, textContent: i + 1 }));
  $('loop-from').replaceChildren(...options.map((o) => o.cloneNode(true)));
  $('loop-to').replaceChildren(...options);
}

function selectPanel(id) {
  for (const t of document.querySelectorAll('.insp-tabs [role=tab]')) t.setAttribute('aria-selected', String(t.id === id));
  $('inspector').dataset.panel = id.replace('tab-', '');
}

function showPlaying(on) {
  $('play').textContent = on ? 'Stop' : 'Play';
  $('play').classList.toggle('on', on);
  if (!on) tab?.setPlayhead(null);
  if (!on) status('');
  if (!on) { ladderShown = null; drawLadder(null); clearInterval(flushTimer); }
}

async function togglePlay() {
  if (!ex) return;
  if (player.playing) return player.stop();
  if (state.trainerOn) setBpm(state.trainer.start, { fromTrainer: true });
  try {
    flushed = 0;
    await player.start(ex.steps ?? 16);
    showPlaying(true);
    clearInterval(flushTimer);
    flushTimer = setInterval(() => flushTime(), 15000);
    requestAnimationFrame(follow);
  } catch (err) {
    status(`Sound didn't start: ${err.message}`);
  }
}

// Practice time goes into the log every 15 s while playing and when it stops,
// so closing the tab loses at most a few seconds.
let flushed = 0;
let flushTimer = null;
function flushTime(timeline = player.timeline, t = player.context?.currentTime ?? 0) {
  if (!ex || !timeline.length) return;
  const total = playedSeconds(timeline, t);
  recordTime(ex.id, total - flushed);
  flushed = total;
}

function showBest() {
  const best = ex ? getProgress()[ex.id]?.best : null;
  $('best-clean').textContent = best ? `${best} BPM` : '–';
}

function markCleanNow() {
  if (!ex) return;
  const p = recordClean(ex.id, state.bpm);
  showBest();
  if (!p) return status('Could not save (the browser blocks storage).');
  const reached = state.bpm >= ex.tempo.target;
  status(reached ? `Clean at ${state.bpm} BPM: target reached!` : `Saved: clean at ${state.bpm} BPM (best ${p.best}).`);
}

// --- Takes ---
function showRecording(on) {
  $('rec').setAttribute('aria-pressed', String(on));
  $('rec').textContent = on ? '■ Stop rec' : '● Rec';
}

async function toggleRecord() {
  if (!ex) return;
  if (isRecording()) return finishRecording();
  const problem = await startTake(player, { exerciseId: ex.id, title: ex.title, bpm: state.bpm });
  if (problem) return status(problem);
  showRecording(true);
  if (!player.playing) await togglePlay();
  status('Recording your input with the drums…');
}

async function finishRecording() {
  showRecording(false);
  const take = await stopTake();
  if (player.playing) player.stop();
  status(take ? `Take saved (${formatDuration(take.seconds)}): see Takes. Download it to keep it.` : 'The take was too short to keep.');
}

let ladderShown = null;
function drawLadderOnce(i) {
  if (ladderShown === i) return;
  ladderShown = i;
  drawLadder(i);
}

function follow() {
  if (!player.playing) return;
  const pos = player.position();
  if (pos) {
    if (pos.entry.bpm !== state.bpm) setBpm(pos.entry.bpm, { fromTrainer: true });
    if (state.trainerOn) {
      const t = trainerPass(state.trainer, pos.entry.index);
      drawLadderOnce(t.stepIndex);
      if (!pos.inCountIn) status(t.reached ? `Target reached: ${t.bpm} BPM` : `${t.bpm} BPM · time ${t.rep} of ${state.trainer.reps}`);
    }
    tab?.setPlayhead(pos.inCountIn ? null : pos.step);
    if (pos.inCountIn) status(`Count-in ${pos.beat}`);
    else if ($('t-status').textContent.startsWith('Count-in')) status('');
  }
  requestAnimationFrame(follow);
}

function bind() {
  $('play').addEventListener('click', togglePlay);
  $('clean').addEventListener('click', markCleanNow);
  $('rec').addEventListener('click', toggleRecord);
  window.addEventListener('pagehide', () => { if (player.playing) flushTime(); });
  $('slower').addEventListener('click', () => setBpm(state.bpm - 2));
  $('faster').addEventListener('click', () => setBpm(state.bpm + 2));
  $('bpm').addEventListener('change', (e) => setBpm(e.target.value));
  $('demo-on').addEventListener('change', (e) => { state.demo = e.target.checked; if (player.context) player.setLevel('demo', state.demo ? 0.9 : 0); });
  $('drums-on').addEventListener('change', (e) => { state.drums = e.target.checked; if (player.context) player.setLevel('drums', state.drums ? 0.8 : 0); });
  $('countin-on').addEventListener('change', (e) => { state.countIn = e.target.checked; });
  $('loop-from').addEventListener('change', (e) => setLoop(setLoopEnd(state.loop, 'from', Number(e.target.value))));
  $('loop-to').addEventListener('change', (e) => setLoop(setLoopEnd(state.loop, 'to', Number(e.target.value))));
  $('loop-all').addEventListener('click', () => setLoop([0, ex.bars.length - 1]));
  for (const t of document.querySelectorAll('.insp-tabs [role=tab]')) t.addEventListener('click', () => selectPanel(t.id));
  $('trainer-on').addEventListener('change', (e) => setTrainerOn(e.target.checked));
  for (const id of ['tr-start', 'tr-target', 'tr-step', 'tr-reps', 'tr-count']) $(id).addEventListener('change', readTrainerFields);
  document.addEventListener('keydown', (e) => {
    if (!ex || $('view-lesson').hidden) return;
    if (e.target.closest('input, select, textarea') && e.key !== 'Escape') return;
    if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    if (e.key === '[') setBpm(state.bpm - 2);
    if (e.key === ']') setBpm(state.bpm + 2);
    if (e.key === 'l' || e.key === 'L') setLoop([0, ex.bars.length - 1]);
  });
}
bind();
selectPanel('tab-practice');

export function showLesson(catalog, id) {
  if (isRecording()) finishRecording();
  player.stop(true);
  showPlaying(false);
  ex = catalog.byId.get(id) ?? null;
  const track = ex && catalog.tracks.find((t) => t.id === ex.track);
  $('lesson-missing').hidden = !!ex;
  document.querySelector('#view-lesson .lesson-head').hidden = !ex;
  $('transport').hidden = !ex;
  $('inspector').hidden = !ex;
  tab?.destroy();
  tab = null;
  if (!ex) return;
  document.title = `${ex.title} · BassPractice`;
  writeJson('settings', { ...readJson('settings', {}), lastExercise: ex.id });
  $('lesson-track').textContent = `${track.title} · ${ex.number}`;
  $('lesson-title').textContent = ex.title;
  $('lesson-summary').textContent = ex.summary;
  $('inspector').hidden = false;
  fillAbout();
  const saved = exerciseSettings(ex.id);
  state.trainer = cleanTrainer(saved.trainer, defaultTrainer(ex));
  setBpm(ex.tempo.start);
  $('drums-on').disabled = !ex.drums;
  tab = mountTab($('tab-lane'), ex, {
    onBar: (bar, e) => setLoop(clickBar(state.loop, bar, ex.bars.length, e.shiftKey)),
  });
  setLoop([0, ex.bars.length - 1]);
  fillTrainerFields();
  setTrainerOn(!!saved.trainerOn);
  showTone(ex, state.bpm);
  showBest();
}

export function leaveLesson() {
  if (isRecording()) finishRecording();
  player.stop(true);
  showPlaying(false);
  tab?.destroy();
  tab = null;
  ex = null;
  document.title = 'BassPractice';
}
