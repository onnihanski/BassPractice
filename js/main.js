// Start-up: loads the lessons, then shows one view at a time, chosen by the
// page address (#today, #library, #l1/<exercise>, ...).
import { viewFor } from './route.js';
import { loadCatalog } from './catalog.js';
import { renderLibrary } from './library-ui.js';
import { showLesson, leaveLesson } from './player-ui.js';
import { renderToday } from './today-ui.js';
import { renderPracticeCard, renderProgress } from './progress-ui.js';
import { getProgress } from './practice-store.js';
import { practisedOn } from './log.js';
import { initTakes } from './takes-ui.js';
import { localDay } from './routine.js';
import { showToneLink } from './tone-link-ui.js';

const fetchJson = async (path) => {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
};

let catalog = null;
let current = null;

function show() {
  const route = viewFor(location.hash);
  for (const el of document.querySelectorAll('main .view')) el.hidden = el.dataset.view !== route.view;
  const tabView = route.view === 'lesson' || route.view === 'tone' ? 'library' : route.view;
  for (const a of document.querySelectorAll('.sections a')) {
    if (a.dataset.view === tabView) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (current === 'lesson' && route.view !== 'lesson') leaveLesson();
  if (route.view === 'lesson') showLesson(catalog, route.id);
  if (route.view === 'tone') showToneLink(catalog, route.link);
  if (route.view === 'today') drawToday();
  if (route.view === 'progress') renderProgress(catalog);
  if (route.view === 'library') renderLibrary(catalog, { status: libraryStatus });
  if (route.view !== 'lesson') window.scrollTo(0, 0);
  current = route.view;
}

function drawToday() {
  const progress = getProgress();
  renderToday(catalog, { progress, done: practisedOn(progress, localDay()) });
  renderPracticeCard();
}

// The Library row's status: best clean tempo, or a tick at the target.
function libraryStatus(ex) {
  const best = getProgress()[ex.id]?.best;
  if (!best) return '';
  return best >= ex.tempo.target ? '✓ target' : `${best} BPM`;
}

initTakes();
catalog = await loadCatalog(fetchJson);
renderLibrary(catalog, { status: libraryStatus });
window.addEventListener('hashchange', show);
document.addEventListener('bp-settings', () => { if (current === 'today') drawToday(); });
document.addEventListener('bp-log', () => {
  if (current === 'today') drawToday();
  if (current === 'progress') renderProgress(catalog);
  if (current === 'library') renderLibrary(catalog, { status: libraryStatus });
});
show();
