import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barSeconds, passSeconds, nextEntry, positionAt, playedSeconds } from '../js/schedule.js';
import { renderBass, voiceFor } from '../js/bass-synth.js';
import { renderPass } from '../js/pass-render.js';
import { readNotes } from '../js/lesson.js';
import { realCatalog } from './helpers/catalog.mjs';

test('a bar at 120 BPM lasts 2 seconds', () => {
  assert.equal(barSeconds(120), 2);
  assert.equal(passSeconds(120, 1, 2), 4);
});

test('passes follow each other, with a count-in bar where asked', () => {
  const t = [];
  t.push(nextEntry(t, { bpm: 120, from: 0, to: 1, countIn: true }, 10));
  t.push(nextEntry(t, { bpm: 60, from: 0, to: 1 }));
  assert.deepEqual(t.map((e) => [e.start, e.countIn, e.end]), [[10, 12, 16], [16, 16, 24]]);
});

test('the playhead position follows the timeline', () => {
  const t = [];
  t.push(nextEntry(t, { bpm: 120, from: 2, to: 3, countIn: true }, 0));
  assert.equal(positionAt(t, -1, 16), null);
  const ci = positionAt(t, 1.1, 16);
  assert.equal(ci.inCountIn, true);
  assert.equal(ci.beat, 3);
  assert.equal(positionAt(t, 2, 16).step, 32); // bar 3 starts at step 32
  assert.equal(positionAt(t, 3, 16).step, 40); // half a bar later
  t.push(nextEntry(t, { bpm: 60, from: 2, to: 3 }));
  assert.equal(positionAt(t, 6 + 2, 16).step, 40); // 2 s at 60 BPM = half a bar
  assert.equal(playedSeconds(t, 7), 7);
});

test('the demo bass is as long as the steps, silent where there are no notes', () => {
  const ex = { steps: 4, bars: ['E0 . . .', 'A0 - - -'] };
  const sr = 8000;
  const out = renderBass(readNotes(ex), { from: 0, to: 8, stepsPerBar: 4, bpm: 120, sampleRate: sr });
  assert.equal(out.length, 4 * sr);
  const energy = (a, b) => out.slice(a * sr, b * sr).reduce((s, v) => s + v * v, 0);
  assert.ok(energy(0, 0.4) > 0.1, 'note in step 1');
  assert.ok(energy(1.2, 1.9) < 1e-6, 'silent rest');
  assert.ok(energy(2, 3) > 0.1, 'held note');
});

test('the demo never clips and ghost notes are softer than accents', () => {
  assert.ok(voiceFor({ ghost: true }).velocity < voiceFor({}).velocity);
  assert.ok(voiceFor({ accent: true }).velocity > voiceFor({}).velocity);
  for (const t of realCatalog().tracks) for (const ex of t.exercises) {
    const pass = { bpm: ex.tempo.target, from: 0, to: ex.bars.length - 1, countIn: true };
    const a = renderPass(ex, pass, 8000);
    let peak = 0;
    for (const v of a.demo) peak = Math.max(peak, Math.abs(v));
    assert.ok(peak > 0.05 && peak < 0.95, `${ex.id} demo peak ${peak}`);
    assert.equal(a.drums.length, a.demo.length, `${ex.id}: drums and demo have the same length`);
    assert.ok(a.countIn.length > 0);
  }
});

test('a loop renders only its bars', () => {
  const ex = realCatalog().byId.get('root-fifth-octave');
  const one = renderPass(ex, { bpm: 120, from: 1, to: 1 }, 8000, { drums: false });
  assert.equal(one.demo.length, 2 * 8000);
  assert.equal(one.drums, null);
  assert.equal(one.countIn, null);
});
