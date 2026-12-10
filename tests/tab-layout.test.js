import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutTab, tabText, minBarWidth } from '../js/tab-layout.js';
import { realCatalog } from './helpers/catalog.mjs';

const ex = { title: 'T', strings: 4, steps: 4, bars: ['E0 - A2 .', 'G5^ Dx D2+G4g .', 'E0 . . .', 'E0 . . .'] };

test('strings are drawn high to low, one line per string per row', () => {
  const l = layoutTab(ex, 2000);
  assert.deepEqual(l.strings, ['G', 'D', 'A', 'E']);
  assert.equal(l.rows.length, 1);
  assert.equal(l.lines.length, 4);
});

test('a narrow lane wraps bars into even rows', () => {
  const wide = layoutTab(ex, 26 + 8 + 4 * minBarWidth(4));
  assert.equal(wide.rows.length, 1);
  const three = layoutTab(ex, 26 + 8 + 3 * minBarWidth(4)); // room for 3 a row: 2 + 2 is calmer
  assert.deepEqual(three.rows.map((r) => r.bars), [[0, 1], [2, 3]]);
  const phone = layoutTab(ex, 300);
  assert.equal(phone.rows.length, 4);
  assert.ok(phone.height > wide.height);
});

test('notes sit on their string at their step, with holds, ghosts and marks', () => {
  const l = layoutTab(ex, 2000);
  const [e0, a2, g5, dx, d2, g4] = l.notes;
  assert.equal(e0.y, l.lines.find((x) => x.string === 'E').y);
  assert.ok(a2.x > e0.x);
  assert.ok(e0.hold && e0.hold.x2 > e0.hold.x1, 'E0 rings for 2 steps');
  assert.equal(a2.hold, null);
  assert.equal(g5.accent, true);
  assert.equal(dx.text, 'x');
  assert.equal(d2.x, g4.x);
  assert.equal(g4.text, '(4)');
});

test('the playhead and loop boxes follow the bars', () => {
  const l = layoutTab(ex, 300); // one bar a row
  assert.equal(l.playhead(0).row, 0);
  assert.equal(l.playhead(5).row, 1);
  assert.ok(l.playhead(1.5).x > l.playhead(1).x);
  assert.equal(l.barBoxes(1, 2).length, 2);
  assert.equal(layoutTab(ex, 2000).barBoxes(1, 2).length, 1);
});

test('every real exercise lays out at phone and desktop width', () => {
  for (const t of realCatalog().tracks) for (const e of t.exercises) {
    for (const w of [340, 1200]) {
      const l = layoutTab(e, w);
      assert.ok(l.notes.every((n) => n.x > 0 && n.x < w && Number.isFinite(n.y)), `${e.id} at ${w}`);
    }
  }
});

test('tab as text', () => {
  assert.equal(tabText({ strings: 4, steps: 4, bars: ['E0 - A2 .'] }), [
    'G|--------|', 'D|--------|', 'A|----2---|', 'E|0-------|',
  ].join('\n'));
  assert.match(tabText({ strings: 5, steps: 4, bars: ['B12 . . .'] }), /^G/);
  assert.match(tabText({ strings: 5, steps: 4, bars: ['B12 . . .'] }), /B\|12/);
});
