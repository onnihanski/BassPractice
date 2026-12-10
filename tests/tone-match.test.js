import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linkEffectIds, readToneLink, matchExercises } from '../js/tone-match.js';
import { effectsMap } from '../js/tone.js';
import { realCatalog, readJson } from './helpers/catalog.mjs';

const effects = {
  b2four: effectsMap(readJson('vendor/bassfxgen/data/effects.json')),
  ms60bplus: effectsMap(readJson('vendor/bassfxgen/data/ms60bplus-effects.json')),
};
const cat = realCatalog();

test('effect ids come out of a link body, off slots too', () => {
  assert.deepEqual(linkEffectIds('v2/b2four/n=X/l=80/a:1,2/~b-c:3'), ['a', 'b-c']);
  assert.deepEqual(linkEffectIds(''), []);
});

test('an exercise recipe finds its own exercise first', () => {
  for (const ex of cat.byId.values()) {
    if (!ex.learn) continue;
    const { recipe, error } = readToneLink(ex.recipes.b2four, effects);
    assert.equal(error, undefined, ex.id);
    const found = matchExercises(cat, recipe, effects.b2four);
    assert.ok(found.length > 0 && found.length <= 6);
    assert.equal(found[0].exercise.learn?.[0], ex.learn[0], `${ex.id}: best match teaches the same effect type`);
    assert.ok(found[0].reasons.length > 0);
  }
});

test('the MS-60B+ matches through the B2 recipes it borrows', () => {
  const ex = cat.byId.get('tone-octaver');
  const b2 = readToneLink(ex.recipes.b2four, effects).recipe;
  const found = matchExercises(cat, { ...b2, pedal: 'ms60bplus' }, effects.ms60bplus);
  assert.ok(found.some((f) => f.exercise.id === 'tone-octaver'));
});

test('guitar and broken links are refused with a sentence', () => {
  assert.match(readToneLink('v2/g2four/x:1', effects).error, /guitar/);
  assert.match(readToneLink('v2/nope/x:1', effects).error, /not a BassFXGen/);
  assert.ok(readToneLink('v2/b2four/no-such-effect:1', effects).error);
});

test('a common effect counts for less than the effect type an exercise teaches', () => {
  const { recipe } = readToneLink('v2/b2four/dynamic-compressor:6,1,61,68/te400smx:2,4.5,-2.5,4,14,0,67,100', effects);
  const found = matchExercises(cat, recipe, effects.b2four);
  assert.equal(found[0].exercise.id, 'tone-compressor');
});
