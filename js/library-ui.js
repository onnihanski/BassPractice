// The Library view: tracks and their exercises, with search, level and bass filters.
import { lessonHash } from './route.js';
import { LEVELS } from './lesson.js';
import { filterExercises } from './catalog.js';
import { readJson, writeJson } from './store.js';

const $ = (id) => document.getElementById(id);
let catalog = null;
let statusFor = () => '';

export function bassStrings() {
  return readJson('settings', {}).strings === 5 ? 5 : 4;
}

function setStrings(n) {
  writeJson('settings', { ...readJson('settings', {}), strings: n });
  draw();
  document.dispatchEvent(new CustomEvent('bp-settings'));
}

export function exerciseRow(ex) {
  const li = document.createElement('li');
  const a = document.createElement('a');
  a.className = 'ex-row';
  a.href = lessonHash(ex.id);
  const no = document.createElement('span');
  no.className = 'no';
  no.textContent = ex.number;
  const main = document.createElement('span');
  main.className = 'ex-main';
  const title = document.createElement('b');
  title.textContent = ex.title;
  const sum = document.createElement('span');
  sum.className = 'ex-sum';
  sum.textContent = ex.summary;
  main.append(title, sum);
  const tags = document.createElement('span');
  tags.className = 'tags';
  const tag = (text, cls = '') => Object.assign(document.createElement('span'), { className: `tag ${cls}`, textContent: text });
  tags.append(tag(LEVELS[ex.level]));
  if (ex.strings === 5) tags.append(tag('5-string', 'five'));
  tags.append(tag(`${ex.tempo.start}–${ex.tempo.target} BPM`, 'num'));
  const status = document.createElement('span');
  status.className = 'ex-status';
  status.textContent = statusFor(ex);
  a.append(no, main, tags, status);
  li.append(a);
  return li;
}

function draw() {
  if (!catalog) return;
  const strings = bassStrings();
  for (const b of document.querySelectorAll('.seg [data-strings]')) b.setAttribute('aria-checked', String(Number(b.dataset.strings) === strings));
  const level = Number($('f-level').value) || null;
  const shown = new Set(filterExercises(catalog, { level, strings, text: $('f-text').value }).map((e) => e.id));
  const sections = catalog.tracks.map((track) => {
    const list = track.exercises.filter((e) => shown.has(e.id));
    if (!list.length && (shown.size || track.exercises.length)) return null;
    const section = document.createElement('section');
    section.className = 'track';
    const h = document.createElement('h2');
    h.textContent = track.title;
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = track.summary;
    const ol = document.createElement('ol');
    ol.className = 'ex-list';
    ol.append(...list.map(exerciseRow));
    if (!track.exercises.length) ol.append(Object.assign(document.createElement('li'), { className: 'muted', textContent: 'Coming soon.' }));
    section.append(h, p, ol);
    return section;
  }).filter(Boolean);
  $('library-list').replaceChildren(...sections);
  $('library-empty').hidden = shown.size > 0;
}

export function renderLibrary(cat, { status } = {}) {
  catalog = cat;
  if (status) statusFor = status;
  const levels = $('f-level');
  if (levels.options.length === 1) for (const [n, name] of Object.entries(LEVELS)) levels.append(new Option(name, n));
  draw();
}

export const redrawLibrary = draw;

$('f-text').addEventListener('input', draw);
$('f-level').addEventListener('change', draw);
$('f-clear').addEventListener('click', () => { $('f-text').value = ''; $('f-level').value = ''; draw(); });
for (const b of document.querySelectorAll('.seg [data-strings]')) b.addEventListener('click', () => setStrings(Number(b.dataset.strings)));
