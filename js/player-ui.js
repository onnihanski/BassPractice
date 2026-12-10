// The exercise player view (#l1/<id>): header, tab lane and transport.
import { mountTab } from './tab-view.js';
import { createPlayer } from './player.js';
import { renderPass } from './pass-render.js';
import { MIN_BPM, MAX_BPM, LEVELS, legendFor } from './lesson.js';
import { clickBar, setLoopEnd, isWhole, tempoProgress } from './loop.js';
import { GROOVES } from '../vendor/bassfxgen/js/drum-synth.js';

let tab = null;
let ex = null;
const state = { bpm: 90, loop: [0, 0], demo: true, drums: true, countIn: true };
const $ = (id) => document.getElementById(id);

const player = createPlayer({
  nextPass(index) {
    if (!ex) return null;
    return { bpm: state.bpm, from: state.loop[0], to: state.loop[1], countIn: index === 0 && state.countIn };
  },
  render(pass, sampleRate) {
    return renderPass(ex, pass, sampleRate, { demo: true, drums: true });
  },
  onStop() { showPlaying(false); },
});

const clampBpm = (v) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(v)));

function setBpm(value) {
  state.bpm = clampBpm(Number(value) || state.bpm);
  $('bpm').value = state.bpm;
  status(player.playing ? `${state.bpm} BPM from the next time round` : '');
  showTempo();
}

function status(text) { $('t-status').textContent = text; }

function showTempo() {
  if (!ex) return;
  $('tempo-range').textContent = ex.tempo.start === ex.tempo.target
    ? `${ex.tempo.target} BPM` : `${ex.tempo.start} → ${ex.tempo.target} BPM`;
  $('tempo-meter').style.width = `${Math.round(tempoProgress(ex.tempo, state.bpm) * 100)}%`;
}

function setLoop(loop) {
  state.loop = loop;
  $('loop-from').value = loop[0];
  $('loop-to').value = loop[1];
  $('loop-all').disabled = isWhole(loop, ex.bars.length);
  tab?.setLoop(isWhole(loop, ex.bars.length) ? null : loop[0], loop[1]);
  if (player.playing) status(isWhole(loop, ex.bars.length) ? 'Whole exercise from the next time round' : `Looping bars ${loop[0] + 1}–${loop[1] + 1} from the next time round`);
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
}

async function togglePlay() {
  if (!ex) return;
  if (player.playing) return player.stop();
  try {
    await player.start(ex.steps ?? 16);
    showPlaying(true);
    requestAnimationFrame(follow);
  } catch (err) {
    status(`Sound didn't start: ${err.message}`);
  }
}

function follow() {
  if (!player.playing) return;
  const pos = player.position();
  if (pos) {
    tab?.setPlayhead(pos.inCountIn ? null : pos.step);
    if (pos.inCountIn) status(`Count-in ${pos.beat}`);
    else if ($('t-status').textContent.startsWith('Count-in')) status('');
  }
  requestAnimationFrame(follow);
}

function bind() {
  $('play').addEventListener('click', togglePlay);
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
  $('lesson-track').textContent = `${track.title} · ${ex.number}`;
  $('lesson-title').textContent = ex.title;
  $('lesson-summary').textContent = ex.summary;
  $('inspector').hidden = false;
  fillAbout();
  setBpm(ex.tempo.start);
  $('drums-on').disabled = !ex.drums;
  tab = mountTab($('tab-lane'), ex, {
    onBar: (bar, e) => setLoop(clickBar(state.loop, bar, ex.bars.length, e.shiftKey)),
  });
  setLoop([0, ex.bars.length - 1]);
}

export function leaveLesson() {
  player.stop(true);
  showPlaying(false);
  tab?.destroy();
  tab = null;
  ex = null;
  document.title = 'BassPractice';
}
