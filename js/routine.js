// Today's routine: a short plan of exercises for the day, the same all day,
// different tomorrow. Pure; the date and what has been practised are passed in.
import { createRng } from '../vendor/bassfxgen/js/random.js';

// The slots of a routine: which track, what for, and minutes. About 15 minutes.
export const ROUTINE = [
  { role: 'Warm-up', track: 'foundations', minutes: 3, maxLevel: 1 },
  { role: 'Technique', track: 'foundations', minutes: 5 },
  { role: 'Groove', track: 'groove', minutes: 5 },
  { role: 'Tone', track: 'tone', minutes: 2 },
];

// A date as "YYYY-MM-DD" in local time.
export function localDay(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

function daySeed(day) {
  let h = 2166136261;
  for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

// [{ role, minutes, exercise }] for `day`. Skips 5-string exercises for a 4-string bass,
// prefers exercises not practised yet, then those furthest from their target tempo,
// and never repeats one. A slot whose track has nothing playable is left out.
// progress: { [id]: { best } } (best clean BPM).
export function buildRoutine(catalog, { day, strings = 4, progress = {} }) {
  const rng = createRng(daySeed(day));
  const used = new Set();
  const out = [];
  for (const slot of ROUTINE) {
    const track = catalog.tracks.find((t) => t.id === slot.track);
    const pool = (track?.exercises ?? []).filter((e) => !used.has(e.id)
      && (strings === 5 || e.strings !== 5)
      && (!slot.maxLevel || e.level <= slot.maxLevel));
    if (!pool.length) continue;
    // How much an exercise still needs: never played = 2, else 0..1 of the tempo still to gain.
    const need = (e) => {
      const best = progress[e.id]?.best;
      if (!best) return 2;
      const span = Math.max(1, e.tempo.target - e.tempo.start);
      return Math.max(0, Math.min(1, (e.tempo.target - best) / span));
    };
    const top = Math.max(...pool.map(need));
    const candidates = pool.filter((e) => need(e) >= top - 0.25);
    const exercise = rng.pick(candidates);
    used.add(exercise.id);
    out.push({ role: slot.role, minutes: slot.minutes, exercise });
  }
  return out;
}
