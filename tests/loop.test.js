import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clickBar, setLoopEnd, isWhole, tempoProgress } from '../js/loop.js';

test('clicking a bar loops it, clicking it again loops everything', () => {
  assert.deepEqual(clickBar([0, 3], 2, 4), [2, 2]);
  assert.deepEqual(clickBar([2, 2], 2, 4), [0, 3]);
});

test('Shift-click stretches the loop', () => {
  assert.deepEqual(clickBar([1, 1], 3, 4, true), [1, 3]);
  assert.deepEqual(clickBar([2, 3], 0, 4, true), [0, 3]);
});

test('menus keep from <= to', () => {
  assert.deepEqual(setLoopEnd([0, 1], 'from', 3), [3, 3]);
  assert.deepEqual(setLoopEnd([2, 3], 'to', 1), [1, 1]);
  assert.equal(isWhole([0, 3], 4), true);
  assert.equal(isWhole([0, 2], 4), false);
});

test('tempo progress', () => {
  assert.equal(tempoProgress({ start: 80, target: 100 }, 90), 0.5);
  assert.equal(tempoProgress({ start: 80, target: 100 }, 70), 0);
  assert.equal(tempoProgress({ start: 80, target: 80 }, 80), 1);
});
