import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoutine, localDay } from '../js/routine.js';
import { buildCatalog } from '../js/catalog.js';
import { realCatalog } from './helpers/catalog.mjs';

const ex = (id, track, extra = {}) => ({ id, title: id, level: 1, strings: 4, tempo: { start: 60, target: 100 }, ...extra });
const catalog = buildCatalog(
  [{ id: 'foundations' }, { id: 'groove' }, { id: 'tone' }],
  [
    { exercises: [ex('f1'), ex('f2'), ex('f3', null, { level: 2 }), ex('f5', null, { strings: 5 })] },
    { exercises: [ex('g1'), ex('g2')] },
    { exercises: [] },
  ],
);

test('a routine is the same all day and has no repeats', () => {
  const a = buildRoutine(catalog, { day: '2026-12-10' });
  const b = buildRoutine(catalog, { day: '2026-12-10' });
  assert.deepEqual(a.map((r) => r.exercise.id), b.map((r) => r.exercise.id));
  const ids = a.map((r) => r.exercise.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(a.map((r) => r.role), ['Warm-up', 'Technique', 'Groove'], 'an empty track is left out');
  assert.equal(a[0].exercise.level, 1);
});

test('a 4-string routine has no 5-string exercises', () => {
  for (let d = 1; d <= 28; d++) {
    const r = buildRoutine(catalog, { day: `2026-02-${String(d).padStart(2, '0')}`, strings: 4 });
    assert.ok(r.every((x) => x.exercise.strings !== 5));
  }
});

test('exercises never played come first, then those far from the target', () => {
  const progress = { f1: { best: 100 }, f2: { best: 100 }, g1: { best: 62 }, g2: { best: 98 } };
  const r = buildRoutine(catalog, { day: '2026-12-10', progress, strings: 5 });
  assert.equal(r[1].exercise.id === 'f3' || r[1].exercise.id === 'f5', true);
  assert.equal(r[2].exercise.id, 'g1');
});

test('the real catalogue gives a routine', () => {
  assert.ok(buildRoutine(realCatalog(), { day: '2026-12-10' }).length >= 2);
});

test('local day', () => {
  assert.equal(localDay(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
});
