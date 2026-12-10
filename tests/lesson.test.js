import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readToken, readNotes, checkExercise, needsFiveString, totalSteps } from '../js/lesson.js';
import { filterExercises } from '../js/catalog.js';
import { realCatalog, knownIds, readJson, root } from './helpers/catalog.mjs';

const base = {
  id: 'test-ex', title: 'Test', summary: 'A test.', level: 1, source: 'original', author: 'Claude',
  instrument: 'bass', strings: 4, steps: 4, bars: ['E0 - A2 .'], tempo: { start: 60, target: 80 },
  drums: 'click',
};

test('a token reads as notes with their marks', () => {
  assert.deepEqual(readToken('E3').notes, [{ string: 'E', dead: false, fret: 3 }]);
  assert.deepEqual(readToken('Ax').notes, [{ string: 'A', dead: true }]);
  assert.deepEqual(readToken('G12^g').notes, [{ string: 'G', dead: false, fret: 12, accent: true, ghost: true }]);
  assert.deepEqual(readToken('E0T+D2P').notes.map((n) => [n.string, n.thumb, n.pop]), [['E', true, undefined], ['D', undefined, true]]);
  assert.deepEqual(readToken('-').notes, []);
  assert.ok(readToken('X3').error);
  assert.ok(readToken('E3q').error);
});

test('notes ring through "-" and stop at "." or the next note', () => {
  const notes = readNotes({ steps: 4, bars: ['E0 - - .', 'A2 Dx - G0'] });
  assert.deepEqual(notes.map((n) => [n.step, n.length, n.string, n.midi]), [
    [0, 3, 'E', 28], [4, 1, 'A', 35], [5, 1, 'D', undefined], [7, 1, 'G', 43],
  ]);
  assert.equal(notes[2].dead, true);
  assert.equal(totalSteps({ steps: 4, bars: ['', ''] }), 8);
});

test('a hold carries over the bar line', () => {
  const notes = readNotes({ steps: 4, bars: ['. . . E0', '- - . .'] });
  assert.deepEqual(notes.map((n) => [n.step, n.length]), [[3, 3]]);
});

test('the low B string is MIDI 23 and needs a 5-string', () => {
  const five = { ...base, strings: 5, bars: ['B0 B5 E0 .'] };
  assert.deepEqual(readNotes(five).map((n) => n.midi), [23, 28, 28]);
  assert.equal(needsFiveString(five), true);
  assert.equal(needsFiveString(base), false);
  assert.deepEqual(checkExercise(five), []);
  assert.match(checkExercise({ ...five, strings: 4 }).join(), /no B string on a 4-string/);
});

test('checkExercise finds what is wrong', () => {
  assert.deepEqual(checkExercise(base, knownIds()).filter((e) => !e.includes('track')), []);
  const bad = (patch) => checkExercise({ ...base, ...patch }).join('\n');
  assert.match(bad({ bars: ['E0 - A2'] }), /bar 1 has 3 steps, not 4/);
  assert.match(bad({ bars: ['- E0 . .'] }), /"-" before any note/);
  assert.match(bad({ bars: ['E25 . . .'] }), /fret 25/);
  assert.match(bad({ bars: ['E0+E2 . . .'] }), /two notes on one string/);
  assert.match(bad({ bars: ['. . . .'] }), /no notes/);
  assert.match(bad({ tempo: { start: 90, target: 80 } }), /tempo/);
  assert.match(bad({ tempo: { start: 30, target: 80 } }), /tempo/);
  assert.match(bad({ source: 'transcribed' }), /source/);
  assert.match(bad({ id: 'Bad Id' }), /id/);
  assert.match(bad({ steps: 10 }), /steps must be/);
  assert.match(bad({ recipes: { b2four: 'v1/b2four/x' } }), /v2 link/);
  assert.match(checkExercise({ ...base, drums: 'polka' }, knownIds()).join(), /unknown drum groove polka/);
});

test('every exercise in data/lessons is valid', () => {
  const known = knownIds();
  const errors = realCatalog().tracks.flatMap((t) => t.exercises.flatMap((ex) => checkExercise(ex, known)));
  assert.deepEqual(errors, []);
});

test('every track has its lesson file and no file is left over', () => {
  const { tracks } = readJson('data/tracks.json');
  const files = readdirSync(join(root, 'data/lessons')).sort();
  assert.deepEqual(files, tracks.map((t) => `${t.id}.json`).sort());
  for (const t of tracks) assert.equal(readJson(`data/lessons/${t.id}.json`).track, t.id);
});

test('exercise ids are unique and never removed (links and logs use them)', () => {
  const ids = realCatalog().tracks.flatMap((t) => t.exercises.map((e) => e.id));
  assert.equal(new Set(ids).size, ids.length, 'duplicate exercise id');
  const locked = readJson('tests/fixtures/lesson-ids.json').ids;
  assert.deepEqual(locked.filter((id) => !ids.includes(id)), [], 'an exercise id was removed or renamed');
  assert.deepEqual(ids.filter((id) => !locked.includes(id)), [], 'add new exercise ids to tests/fixtures/lesson-ids.json');
});

test('filters: level, 4-string only, words', () => {
  const cat = realCatalog();
  assert.ok(filterExercises(cat, { strings: 4 }).every((e) => e.strings === 4));
  assert.ok(filterExercises(cat, { strings: 5 }).some((e) => e.strings === 5));
  assert.ok(filterExercises(cat, { level: 1 }).every((e) => e.level === 1));
  assert.deepEqual(filterExercises(cat, { text: 'one drop' }).map((e) => e.id), ['one-drop-reggae']);
});

import { legendFor } from '../js/lesson.js';

test('the legend lists only the signs an exercise uses', () => {
  assert.deepEqual(legendFor({ steps: 4, bars: ['E0 - Ex G2g'] }).map((l) => l.key), ['hold', 'dead', 'ghost']);
  assert.deepEqual(legendFor({ steps: 4, bars: ['E0T . D2P^ .'] }).map((l) => l.key), ['accent', 'thumb', 'pop']);
});
