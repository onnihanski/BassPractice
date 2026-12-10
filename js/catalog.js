// The lesson catalogue: tracks and their exercises, read from data/. Pure apart
// from the `load` helper, which takes a fetch-like function.

// Loads data/tracks.json and every track's exercises. `fetchJson(path)` returns parsed JSON.
export async function loadCatalog(fetchJson) {
  const { tracks } = await fetchJson('data/tracks.json');
  const lists = await Promise.all(tracks.map((t) => fetchJson(`data/lessons/${t.id}.json`)));
  return buildCatalog(tracks, lists);
}

// { tracks: [{ ...track, exercises }], byId: Map }. Each exercise gets its track id
// and its position in the track (1-based).
export function buildCatalog(tracks, lists) {
  const byId = new Map();
  const out = tracks.map((track, i) => {
    const exercises = (lists[i]?.exercises ?? []).map((ex, n) => ({ ...ex, track: track.id, number: n + 1 }));
    for (const ex of exercises) byId.set(ex.id, ex);
    return { ...track, exercises };
  });
  return { tracks: out, byId };
}

// Exercises that match a filter: { level, strings, text } (all optional).
// strings: 4 shows only exercises playable on a 4-string; 5 shows all.
export function filterExercises(catalog, { level = null, strings = null, text = '' } = {}) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return catalog.tracks.flatMap((t) => t.exercises).filter((ex) => {
    if (level && ex.level !== level) return false;
    if (strings === 4 && ex.strings === 5) return false;
    if (words.length) {
      const hay = [ex.title, ex.summary, ...(ex.focus ?? [])].join(' ').toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}
