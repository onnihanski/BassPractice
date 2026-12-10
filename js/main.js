// Start-up: shows one view at a time, chosen by the page address (#today, #library, ...).
import { viewFor } from './route.js';

function show() {
  const { view } = viewFor(location.hash);
  for (const el of document.querySelectorAll('main .view')) el.hidden = el.dataset.view !== view;
  for (const a of document.querySelectorAll('.sections a')) {
    if (a.dataset.view === view) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

window.addEventListener('hashchange', show);
show();
