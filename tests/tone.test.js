import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recipeFor, chainSummary, preferredPedal, bassfxgenLink, pedalHint, effectsMap } from '../js/tone.js';
import { realCatalog, readJson } from './helpers/catalog.mjs';

const b2 = effectsMap(readJson('vendor/bassfxgen/data/effects.json'));
const ms = effectsMap(readJson('vendor/bassfxgen/data/ms60bplus-effects.json'));
const effectsFor = { b2four: b2, ms60bplus: ms };

test('every exercise recipe decodes and passes the pedal rules', () => {
  for (const t of realCatalog().tracks) for (const ex of t.exercises) {
    for (const pedal of Object.keys(ex.recipes ?? {})) {
      const r = recipeFor(ex, pedal, effectsFor);
      assert.ok(r?.recipe, `${ex.id} on ${pedal}: ${r?.error}`);
    }
  }
});

test('every exercise has a B2 Four recipe', () => {
  for (const t of realCatalog().tracks) for (const ex of t.exercises) {
    assert.ok(ex.recipes?.b2four, `${ex.id} has no B2 Four recipe`);
  }
});

test('the MS-60B+ borrows the B2 Four recipe when it has the effects', () => {
  const ex = realCatalog().byId.get('octave-16ths-e');
  const r = recipeFor(ex, 'ms60bplus', effectsFor);
  assert.equal(r.borrowed, true);
  assert.match(r.link, /^v2\/ms60bplus\//);
  assert.equal(r.recipe.slots[2].values.BRIGHT, 'ON', 'values the pedal shares are kept');

  // Every exercise works on the MS-60B+ or says why not.
  for (const t of realCatalog().tracks) for (const e of t.exercises) {
    const m = recipeFor(e, 'ms60bplus', effectsFor);
    assert.ok(m.recipe || /doesn't have/.test(m.error), `${e.id}: ${m.error}`);
  }
  const missing = { recipes: { b2four: 'v2/b2four/bass-wah:50,50,0,80' } };
  assert.match(recipeFor(missing, 'ms60bplus', effectsFor).error, /BASS WAH, which the MS-60B\+ doesn't have/);
  assert.equal(recipeFor({}, 'b2four', effectsFor), null);
});

test('the chain shows names, categories and knob values', () => {
  const ex = realCatalog().byId.get('octave-16ths-e');
  const chain = chainSummary(recipeFor(ex, 'b2four', effectsFor).recipe, b2);
  assert.deepEqual(chain.map((s) => s.name), ['DYNAMIC COMPRESSOR', 'ENVELOPE FILTER', 'AG 750']);
  assert.deepEqual(chain[1].knobs.find((k) => k.name === 'MODE'), { name: 'MODE', value: 'UP' });
});

test('pedal choice, links and hints', () => {
  assert.equal(preferredPedal(null, 'ms60bplus'), 'ms60bplus');
  assert.equal(preferredPedal(null, 'g2four'), 'b2four');
  assert.equal(preferredPedal('none', 'ms60bplus'), 'none');
  assert.equal(preferredPedal('b2four', 'ms60bplus'), 'b2four');
  assert.equal(bassfxgenLink('v2/b2four/x'), 'https://onnihanski.github.io/BassFXGen/#v2/b2four/x');
  assert.equal(pedalHint({ rhythm: 'DISCO' }, 92), 'tempo 92 BPM · rhythm DISCO');
  assert.equal(pedalHint({}, 92), 'tempo 92 BPM');
});
