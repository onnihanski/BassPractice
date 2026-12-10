import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trainerSteps, trainerPass, trainerLength, cleanTrainer, defaultTrainer } from '../js/trainer.js';

test('steps go from start to target and always end on the target', () => {
  assert.deepEqual(trainerSteps({ start: 80, target: 92, step: 4 }), [80, 84, 88, 92]);
  assert.deepEqual(trainerSteps({ start: 80, target: 90, step: 4 }), [80, 84, 88, 90]);
  assert.deepEqual(trainerSteps({ start: 90, target: 90, step: 4 }), [90]);
});

test('50 to 100 by 10, 4 times each = 24 passes (Soundslice example)', () => {
  const s = { start: 50, target: 100, step: 10, reps: 4 };
  assert.equal(trainerLength(s, 1).passes, 24);
});

test('each tempo plays reps times, then keeps going at the target', () => {
  const s = { start: 80, target: 88, step: 4, reps: 2 };
  const seq = Array.from({ length: 8 }, (_, i) => trainerPass(s, i));
  assert.deepEqual(seq.map((p) => p.bpm), [80, 80, 84, 84, 88, 88, 88, 88]);
  assert.deepEqual(seq.map((p) => p.newTempo), [false, false, true, false, true, false, false, false]);
  assert.equal(seq[3].reached, false);
  assert.equal(seq[4].reached, true);
  assert.equal(seq[1].rep, 2);
});

test('settings are cleaned', () => {
  const fb = defaultTrainer({ tempo: { start: 80, target: 100 } });
  assert.deepEqual(fb, { start: 80, target: 100, step: 4, reps: 4, countEach: false });
  assert.deepEqual(cleanTrainer({ start: 300, target: 10, step: 0, reps: 'x' }, fb), { start: 250, target: 250, step: 1, reps: 4, countEach: false });
  assert.equal(trainerLength({ start: 60, target: 60, step: 4, reps: 2 }, 2).seconds, 16);
});
