// The practice log in localStorage (bpractice.log, bpractice.progress) and the
// settings it needs. Fires a "bp-log" event on document after each change.
import { readJson, writeJson } from './store.js';
import { addTime, markClean, emptyLog, DEFAULT_GOAL, GOALS } from './log.js';
import { localDay } from './routine.js';

export const getLog = () => {
  const log = readJson('log', null);
  return log && typeof log.days === 'object' ? log : emptyLog();
};
export const getProgress = () => readJson('progress', {}) ?? {};
export const getSettings = () => readJson('settings', {}) ?? {};
export const goalMinutes = () => (GOALS.includes(getSettings().goal) ? getSettings().goal : DEFAULT_GOAL);
export const streakOn = () => getSettings().streak === true;

export function saveSetting(key, value) {
  writeJson('settings', { ...getSettings(), [key]: value });
  changed();
}

function changed() {
  document.dispatchEvent(new CustomEvent('bp-log'));
}

export function recordTime(exerciseId, seconds) {
  if (!(seconds >= 1)) return;
  const { log, progress } = addTime(getLog(), getProgress(), { day: localDay(), seconds, exerciseId });
  writeJson('log', log);
  writeJson('progress', progress);
  changed();
}

export function recordClean(exerciseId, bpm) {
  const progress = markClean(getProgress(), { exerciseId, day: localDay(), bpm });
  const ok = writeJson('progress', progress);
  changed();
  return ok ? progress[exerciseId] : null;
}
