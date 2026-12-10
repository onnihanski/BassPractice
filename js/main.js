// Start-up: loads the lessons, then shows one view at a time, chosen by the
// page address (#today, #library, #l1/<exercise>, ...).
import { viewFor } from './route.js';
import { loadCatalog } from './catalog.js';
import { renderLibrary } from './library-ui.js';
import { showLesson, leaveLesson } from './player-ui.js';
import { renderToday } from './today-ui.js';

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
  const tabView = route.view === 'lesson' ? 'library' : route.view;
  for (const a of document.querySelectorAll('.sections a')) {
    if (a.dataset.view === tabView) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (current === 'lesson' && route.view !== 'lesson') leaveLesson();
  if (route.view === 'lesson') showLesson(catalog, route.id);
  if (route.view === 'today') renderToday(catalog);
  if (route.view !== 'lesson') window.scrollTo(0, 0);
  current = route.view;
}

catalog = await loadCatalog(fetchJson);
renderLibrary(catalog);
window.addEventListener('hashchange', show);
document.addEventListener('bp-settings', () => { if (current === 'today') renderToday(catalog); });
show();
