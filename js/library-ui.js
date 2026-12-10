// The Library view: tracks and their exercises.
import { lessonHash } from './route.js';
import { LEVELS } from './lesson.js';

export function renderLibrary(catalog) {
  const host = document.getElementById('library-list');
  host.replaceChildren(...catalog.tracks.map((track) => {
    const section = document.createElement('section');
    section.className = 'track';
    const h = document.createElement('h2');
    h.textContent = track.title;
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = track.summary;
    const list = document.createElement('ol');
    list.className = 'ex-list';
    for (const ex of track.exercises) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = lessonHash(ex.id);
      a.textContent = ex.title;
      const meta = document.createElement('span');
      meta.className = 'muted small';
      meta.textContent = ` ${LEVELS[ex.level]}${ex.strings === 5 ? ' · 5-string' : ''}`;
      li.append(a, meta);
      list.append(li);
    }
    if (!track.exercises.length) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'Coming soon.';
      list.append(li);
    }
    section.append(h, p, list);
    return section;
  }));
}
