// The practice log: time per day, best clean tempo per exercise, the daily goal and
// an optional streak, and the backup file. Pure: the stored objects are passed in and
// new ones returned. Days are local dates "YYYY-MM-DD" (js/routine.js localDay).
//
// log      = { days: { [day]: seconds } }
// progress = { [exercise id]: { seconds, lastDay, best, last, history: [[day, bpm], ...] } }
//   best = the fastest tempo the player said they played it clean at; history keeps
//   each day's best (one entry a day, at most HISTORY_DAYS of them).

export const HISTORY_DAYS = 120;
export const GOALS = [5, 10, 15, 20, 30]; // minutes a day
export const DEFAULT_GOAL = 10;

export const emptyLog = () => ({ days: {} });

export function addTime(log, progress, { day, seconds, exerciseId }) {
  const s = Math.max(0, Math.round(seconds));
  if (!s) return { log, progress };
  const days = { ...log.days, [day]: (log.days[day] ?? 0) + s };
  const nextProgress = { ...progress };
  if (exerciseId) {
    const p = progress[exerciseId] ?? {};
    nextProgress[exerciseId] = { ...p, seconds: (p.seconds ?? 0) + s, lastDay: day };
  }
  return { log: { ...log, days }, progress: nextProgress };
}

// "I played it clean at bpm": best and the day's history entry go up, never down.
export function markClean(progress, { exerciseId, day, bpm }) {
  const p = progress[exerciseId] ?? {};
  const history = [...(p.history ?? [])];
  const today = history.findIndex(([d]) => d === day);
  if (today >= 0) history[today] = [day, Math.max(history[today][1], bpm)];
  else history.push([day, bpm]);
  history.sort((a, b) => a[0].localeCompare(b[0]));
  return {
    ...progress,
    [exerciseId]: { ...p, best: Math.max(p.best ?? 0, bpm), last: bpm, lastDay: day, history: history.slice(-HISTORY_DAYS) },
  };
}

// Days as Date objects in local time (noon, so daylight saving never shifts the date).
const toDate = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const fromDate = (date) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
};
export const addDays = (day, n) => { const d = toDate(day); d.setDate(d.getDate() + n); return fromDate(d); };

const metGoal = (log, day, goalMinutes) => (log.days[day] ?? 0) >= goalMinutes * 60;

// Days in a row that met the goal, ending today (or yesterday, if today isn't done yet).
export function streak(log, today, goalMinutes) {
  let day = metGoal(log, today, goalMinutes) ? today : addDays(today, -1);
  let n = 0;
  while (metGoal(log, day, goalMinutes)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

// Days of the month of `today` that met the goal.
export function goalDaysThisMonth(log, today, goalMinutes) {
  const month = today.slice(0, 7);
  return Object.keys(log.days).filter((d) => d.startsWith(month) && metGoal(log, d, goalMinutes)).length;
}

// The last n days, oldest first: [{ day, seconds, share (of the goal, 0..1), met }].
export function lastDays(log, today, n, goalMinutes) {
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(today, i - n + 1);
    const seconds = log.days[day] ?? 0;
    return { day, seconds, share: Math.min(1, seconds / (goalMinutes * 60)), met: seconds >= goalMinutes * 60 };
  });
}

export const totalSeconds = (log) => Object.values(log.days).reduce((s, v) => s + v, 0);

// Exercises practised on `day`.
export const practisedOn = (progress, day) => new Set(Object.keys(progress).filter((id) => progress[id].lastDay === day));

// "12 min", "1 h 5 min".
export function formatMinutes(seconds) {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

// --- Backup file ---
export const BACKUP_FORMAT = 'bpractice.backup';
export const BACKUP_VERSION = 1;

export function makeBackup({ settings, exercises, log, progress }, savedAt) {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, savedAt, data: { settings, exercises, log, progress } };
}

// Merges a backup into what is stored: time per day and per exercise takes the larger
// of the two (the same day saved on two devices isn't counted twice), bests the higher,
// histories are joined. Exercise settings and app settings from the file fill only what
// is missing here. Returns { data } or { error }.
export function mergeBackup(current, file) {
  if (file?.format !== BACKUP_FORMAT) return { error: "This isn't a BassPractice backup file." };
  if (file.version > BACKUP_VERSION) return { error: 'This backup was made by a newer version of BassPractice.' };
  const d = file.data ?? {};
  const days = { ...current.log.days };
  for (const [day, s] of Object.entries(d.log?.days ?? {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(s)) days[day] = Math.max(days[day] ?? 0, s);
  }
  const progress = { ...current.progress };
  for (const [id, p] of Object.entries(d.progress ?? {})) {
    const mine = progress[id] ?? {};
    const history = new Map(mine.history ?? []);
    for (const [day, bpm] of p.history ?? []) history.set(day, Math.max(history.get(day) ?? 0, bpm));
    const lastDay = [mine.lastDay, p.lastDay].filter(Boolean).sort().at(-1);
    progress[id] = {
      ...p,
      ...mine,
      seconds: Math.max(mine.seconds ?? 0, p.seconds ?? 0),
      best: Math.max(mine.best ?? 0, p.best ?? 0) || undefined,
      lastDay,
      history: [...history].sort((a, b) => a[0].localeCompare(b[0])).slice(-HISTORY_DAYS),
    };
  }
  return {
    data: {
      settings: { ...(d.settings ?? {}), ...current.settings },
      exercises: { ...(d.exercises ?? {}), ...current.exercises },
      log: { ...current.log, days },
      progress,
    },
  };
}
