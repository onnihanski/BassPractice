import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewFor } from '../js/route.js';

test('an empty or unknown address shows Today', () => {
  assert.equal(viewFor('').view, 'today');
  assert.equal(viewFor('#').view, 'today');
  assert.equal(viewFor('#nonsense').view, 'today');
});

test('a section address shows that section', () => {
  assert.equal(viewFor('#library').view, 'library');
  assert.equal(viewFor('#progress').view, 'progress');
  assert.equal(viewFor('takes').view, 'takes');
});

test('a lesson link opens the player on that exercise', () => {
  assert.deepEqual(viewFor('#l1/octave-16ths-e'), { view: 'lesson', id: 'octave-16ths-e' });
  assert.equal(viewFor('#l1/').view, 'today');
  assert.equal(viewFor('#l1/Bad Id').view, 'today');
});
