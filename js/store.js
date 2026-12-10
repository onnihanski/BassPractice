// localStorage, safely: private modes and full storage throw, and the page must
// still work. Every key starts with "bpractice." because BassFXGen shares the origin.
export const PREFIX = 'bpractice.';

export function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// Per-exercise settings ({ [id]: { trainer, ... } }), kept in one key.
export function exerciseSettings(id) {
  return readJson('exercises', {})[id] ?? {};
}

export function saveExerciseSettings(id, patch) {
  const all = readJson('exercises', {});
  all[id] = { ...all[id], ...patch };
  return writeJson('exercises', all);
}
