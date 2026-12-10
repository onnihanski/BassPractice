// The exercise player view (#l1/<id>): header and tab lane.
import { mountTab } from './tab-view.js';

let tab = null;

export function showLesson(catalog, id) {
  const ex = catalog.byId.get(id);
  const track = ex && catalog.tracks.find((t) => t.id === ex.track);
  document.getElementById('lesson-missing').hidden = !!ex;
  document.querySelector('#view-lesson .lesson-head').hidden = !ex;
  tab?.destroy();
  tab = null;
  if (!ex) return;
  document.title = `${ex.title} · BassPractice`;
  document.getElementById('lesson-track').textContent = `${track.title} · ${ex.number}`;
  document.getElementById('lesson-title').textContent = ex.title;
  document.getElementById('lesson-summary').textContent = ex.summary;
  tab = mountTab(document.getElementById('tab-lane'), ex);
}

export function leaveLesson() {
  tab?.destroy();
  tab = null;
  document.title = 'BassPractice';
}
