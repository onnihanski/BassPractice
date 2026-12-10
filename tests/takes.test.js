import { test } from 'node:test';
import assert from 'node:assert/strict';
import { takeName } from '../js/takes.js';

test('take file names say what, when and how fast', () => {
  assert.equal(takeName(new Date(2026, 11, 10, 18, 5), { title: 'Octave 16ths in E', bpm: 92 }),
    'basspractice-2026-12-10-1805-octave-16ths-in-e-92bpm.wav');
  assert.equal(takeName(new Date(2026, 0, 2, 9, 0), { title: 'Café shuffle!' }), 'basspractice-2026-01-02-0900-cafe-shuffle.wav');
});
