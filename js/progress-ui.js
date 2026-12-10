// Practice figures on Today and the Progress view: time, goal, streak (opt-in),
// best clean tempos, settings and the backup file.
import { getLog, getProgress, getSettings, goalMinutes, streakOn, saveSetting } from './practice-store.js';
import { streak, goalDaysThisMonth, lastDays, totalSeconds, formatMinutes, GOALS, makeBackup, mergeBackup } from './log.js';
import { localDay } from './routine.js';
import { lessonHash } from './route.js';
import { readJson, writeJson } from './store.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text !== undefined ? { textContent: text } : {});

function dayCells(host, days) {
  host.replaceChildren(...days.map((d) => {
    const i = el('i');
    i.className = d.met ? 'l3' : d.share > 0.5 ? 'l2' : d.share > 0 ? 'l1' : '';
    i.title = `${new Date(`${d.day}T12:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}: ${formatMinutes(d.seconds)}`;
    return i;
  }));
}

export function renderPracticeCard() {
  const log = getLog();
  const today = localDay();
  const goal = goalMinutes();
  const seconds = log.days[today] ?? 0;
  $('today-minutes').textContent = formatMinutes(seconds);
  $('today-goal').textContent = `${goal} min`;
  $('today-meter').style.width = `${Math.round(Math.min(1, seconds / (goal * 60)) * 100)}%`;
  dayCells($('today-days'), lastDays(log, today, 14, goal));
  const parts = [`${goalDaysThisMonth(log, today, goal)} goal days this month`, `${formatMinutes(totalSeconds(log))} in all`];
  if (streakOn()) parts.unshift(`Streak ${streak(log, today, goal)} days`);
  $('today-summary').textContent = parts.join(' · ');
}

export function renderProgress(catalog) {
  const log = getLog();
  const progress = getProgress();
  const today = localDay();
  const goal = goalMinutes();
  const figures = [
    ['Today', formatMinutes(log.days[today] ?? 0), `goal ${goal} min`],
    ['Goal days this month', String(goalDaysThisMonth(log, today, goal)), ''],
    ['All practice', formatMinutes(totalSeconds(log)), 'never resets'],
  ];
  if (streakOn()) figures.splice(1, 0, ['Streak', `${streak(log, today, goal)} days`, 'in a row']);
  $('figures').replaceChildren(...figures.map(([label, value, note]) => {
    const f = el('div', 'figure');
    f.append(el('span', 'label', label), el('b', '', value), el('span', 'note', note));
    return f;
  }));
  const days = lastDays(log, today, 30, goal);
  dayCells($('progress-days'), days);
  $('month-note').textContent = `${days.filter((d) => d.met).length} of 30 days met the goal`;

  const rows = [...catalog.byId.values()].filter((e) => progress[e.id]).sort((a, b) => (progress[b.id].lastDay ?? '').localeCompare(progress[a.id].lastDay ?? ''));
  $('prog-empty').hidden = rows.length > 0;
  $('prog-list').replaceChildren(...rows.map((ex) => {
    const p = progress[ex.id];
    const li = el('li');
    const a = el('a', 'prog-row');
    a.href = lessonHash(ex.id);
    const share = p.best ? Math.min(1, Math.max(0, (p.best - ex.tempo.start) / Math.max(1, ex.tempo.target - ex.tempo.start))) : 0;
    const bar = el('span', 'meter');
    const fill = el('i');
    fill.style.width = `${Math.round(share * 100)}%`;
    bar.append(fill);
    a.append(
      el('b', 'title', ex.title),
      el('span', 'num', p.best ? `${p.best} / ${ex.tempo.target} BPM` : `– / ${ex.tempo.target} BPM`),
      bar,
      el('span', 'muted small', `${formatMinutes(p.seconds ?? 0)} · ${p.lastDay ? new Date(`${p.lastDay}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '–'}`),
    );
    a.append(p.history?.length > 1 ? sparkline(p.history, ex.tempo) : el('span'));
    li.append(a);
    return li;
  }));

  const goalSel = $('goal');
  if (!goalSel.options.length) for (const g of GOALS) goalSel.append(new Option(`${g} min a day`, g));
  goalSel.value = goal;
  $('streak-on').checked = streakOn();
}

// Best clean tempo by day, as a small stepped line between start and target tempo.
function sparkline(history, tempo) {
  const W = 120;
  const H = 28;
  const lo = Math.min(tempo.start, ...history.map((h) => h[1]));
  const hi = Math.max(tempo.target, ...history.map((h) => h[1]));
  const y = (v) => H - 3 - ((v - lo) / Math.max(1, hi - lo)) * (H - 6);
  const x = (i) => 2 + (i / (history.length - 1)) * (W - 4);
  let d = `M${x(0)},${y(history[0][1])}`;
  history.forEach(([, v], i) => { if (i) d += `H${x(i)}V${y(v)}`; });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'spark');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<line x1="0" x2="${W}" y1="${y(tempo.target)}" y2="${y(tempo.target)}" class="spark-target"/><path d="${d}" class="spark-line"/>`;
  return svg;
}

// --- Settings and backup ---
$('goal').addEventListener('change', (e) => saveSetting('goal', Number(e.target.value)));
$('streak-on').addEventListener('change', (e) => saveSetting('streak', e.target.checked));

$('backup-save').addEventListener('click', () => {
  const backup = makeBackup({
    settings: getSettings(), exercises: readJson('exercises', {}), log: getLog(), progress: getProgress(),
  }, new Date().toISOString());
  const blob = new Blob([`${JSON.stringify(backup, null, 1)}\n`], { type: 'application/json' });
  const a = el('a');
  a.href = URL.createObjectURL(blob);
  a.download = `basspractice-backup-${localDay()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  $('backup-status').textContent = 'Backup downloaded.';
});

$('backup-load').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    $('backup-status').textContent = "That file isn't JSON, so it can't be a backup.";
    return;
  }
  const current = { settings: getSettings(), exercises: readJson('exercises', {}), log: getLog(), progress: getProgress() };
  const { data, error } = mergeBackup(current, parsed);
  if (error) {
    $('backup-status').textContent = error;
    return;
  }
  const ok = ['settings', 'exercises', 'log', 'progress'].every((k) => writeJson(k, data[k]));
  $('backup-status').textContent = ok ? `Restored and merged the backup from ${parsed.savedAt?.slice(0, 10) ?? 'the file'}.` : 'The browser refused to save (storage full or blocked).';
  document.dispatchEvent(new CustomEvent('bp-log'));
});
