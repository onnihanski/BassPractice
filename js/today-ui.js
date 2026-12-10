// The Today view: the day's routine and where you stopped.
import { buildRoutine, localDay } from './routine.js';
import { lessonHash } from './route.js';
import { readJson } from './store.js';
import { bassStrings } from './library-ui.js';

const $ = (id) => document.getElementById(id);

// progress: { [id]: { best } }; done: Set of exercise ids practised today.
export function renderToday(catalog, { progress = {}, done = new Set() } = {}) {
  const now = new Date();
  $('today-date').textContent = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const routine = buildRoutine(catalog, { day: localDay(now), strings: bassStrings(), progress });
  $('routine-length').textContent = `about ${routine.reduce((s, r) => s + r.minutes, 0)} min`;
  $('routine-list').replaceChildren(...routine.map((item, i) => {
    const li = document.createElement('li');
    if (done.has(item.exercise.id)) li.className = 'done';
    const a = document.createElement('a');
    a.href = lessonHash(item.exercise.id);
    const no = Object.assign(document.createElement('span'), { className: 'no', textContent: done.has(item.exercise.id) ? '✓' : i + 1 });
    const main = document.createElement('span');
    main.className = 'ex-main';
    main.append(
      Object.assign(document.createElement('span'), { className: 'role', textContent: item.role }),
      Object.assign(document.createElement('b'), { textContent: item.exercise.title }),
    );
    const min = Object.assign(document.createElement('span'), { className: 'min', textContent: `${item.minutes} min` });
    a.append(no, main, min);
    li.append(a);
    return li;
  }));
  const last = catalog.byId.get(readJson('settings', {}).lastExercise);
  $('continue-card').hidden = !last;
  if (last) {
    const link = $('continue-link');
    link.href = lessonHash(last.id);
    link.replaceChildren(
      Object.assign(document.createElement('b'), { textContent: last.title }),
      Object.assign(document.createElement('span'), { className: 'muted small', textContent: catalog.tracks.find((t) => t.id === last.track).title }),
    );
  }
}
