import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyLog, addTime, markClean, streak, goalDaysThisMonth, lastDays, totalSeconds, practisedOn,
  formatMinutes, addDays, makeBackup, mergeBackup,
} from '../js/log.js';

test('time adds up per day and per exercise', () => {
  let s = { log: emptyLog(), progress: {} };
  s = addTime(s.log, s.progress, { day: '2026-12-10', seconds: 125.4, exerciseId: 'a' });
  s = addTime(s.log, s.progress, { day: '2026-12-10', seconds: 60, exerciseId: 'b' });
  s = addTime(s.log, s.progress, { day: '2026-12-10', seconds: 0, exerciseId: 'c' });
  assert.deepEqual(s.log.days, { '2026-12-10': 185 });
  assert.equal(s.progress.a.seconds, 125);
  assert.equal(s.progress.c, undefined);
  assert.equal(totalSeconds(s.log), 185);
  assert.deepEqual([...practisedOn(s.progress, '2026-12-10')], ['a', 'b']);
});

test('a clean tempo raises the best and keeps one history entry a day', () => {
  let p = markClean({}, { exerciseId: 'a', day: '2026-12-09', bpm: 80 });
  p = markClean(p, { exerciseId: 'a', day: '2026-12-10', bpm: 88 });
  p = markClean(p, { exerciseId: 'a', day: '2026-12-10', bpm: 84 });
  assert.equal(p.a.best, 88);
  assert.equal(p.a.last, 84);
  assert.deepEqual(p.a.history, [['2026-12-09', 80], ['2026-12-10', 88]]);
});

test('streak counts goal days in a row, today or up to yesterday', () => {
  const log = { days: { '2026-12-07': 600, '2026-12-08': 900, '2026-12-09': 700, '2026-12-10': 100 } };
  assert.equal(streak(log, '2026-12-10', 10), 3, 'today not done yet: streak to yesterday stays');
  assert.equal(streak(log, '2026-12-11', 10), 0, 'a missed day ends it');
  assert.equal(streak({ days: { ...log.days, '2026-12-10': 600 } }, '2026-12-10', 10), 4);
  assert.equal(goalDaysThisMonth(log, '2026-12-10', 10), 3);
  assert.equal(goalDaysThisMonth(log, '2026-12-10', 15), 1);
});

test('days across month ends and daylight saving', () => {
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  const days = lastDays({ days: { '2026-12-10': 300 } }, '2026-12-10', 3, 10);
  assert.deepEqual(days.map((d) => [d.day, d.share]), [['2026-12-08', 0], ['2026-12-09', 0], ['2026-12-10', 0.5]]);
});

test('minutes read well', () => {
  assert.equal(formatMinutes(29), '0 min');
  assert.equal(formatMinutes(12 * 60), '12 min');
  assert.equal(formatMinutes(65 * 60), '1 h 5 min');
  assert.equal(formatMinutes(120 * 60), '2 h');
});

test('a backup merges without counting a day twice', () => {
  const here = {
    settings: { goal: 15 }, exercises: { a: { trainerOn: true } },
    log: { days: { '2026-12-09': 600, '2026-12-10': 300 } },
    progress: { a: { seconds: 300, best: 80, lastDay: '2026-12-10', history: [['2026-12-10', 80]] } },
  };
  const there = makeBackup({
    settings: { goal: 5, pedal: 'ms60bplus' }, exercises: { a: { trainerOn: false }, b: { trainerOn: true } },
    log: { days: { '2026-12-10': 400, '2026-12-11': 60 } },
    progress: { a: { seconds: 100, best: 92, lastDay: '2026-12-11', history: [['2026-12-11', 92]] } },
  }, '2026-12-11T10:00:00Z');
  const { data } = mergeBackup(here, JSON.parse(JSON.stringify(there)));
  assert.deepEqual(data.log.days, { '2026-12-09': 600, '2026-12-10': 400, '2026-12-11': 60 });
  assert.equal(data.progress.a.best, 92);
  assert.equal(data.progress.a.seconds, 300);
  assert.equal(data.progress.a.lastDay, '2026-12-11');
  assert.deepEqual(data.progress.a.history, [['2026-12-10', 80], ['2026-12-11', 92]]);
  assert.deepEqual(data.settings, { goal: 15, pedal: 'ms60bplus' }, 'settings here win, missing ones are filled');
  assert.equal(data.exercises.a.trainerOn, true);
  assert.equal(data.exercises.b.trainerOn, true);
  assert.match(mergeBackup(here, { format: 'other' }).error, /isn't a BassPractice backup/);
  assert.match(mergeBackup(here, { format: 'bpractice.backup', version: 9 }).error, /newer/);
});
