// Makes a recipe link for an exercise from readable JSON, and checks it the way
// BassFXGen does (effects, knob values on the pedal's steps, chain rules).
//   node scripts/recipe-link.mjs '{"pedal":"b2four","name":"Clean","level":80,
//     "slots":[["dynamic-compressor",{"SENSE":5,"ATTACK":"FAST","TONE":50,"VOL":80}]]}'
// Prints the link (v2/...), or the problem.
import { readFileSync } from 'node:fs';
import { encodeRecipe, decodeRecipe } from '../vendor/bassfxgen/js/share-link.js';
import { PEDALS } from '../vendor/bassfxgen/js/pedals.js';

const root = new URL('..', import.meta.url).pathname;
const spec = JSON.parse(process.argv[2]);
const pedal = PEDALS[spec.pedal];
const data = JSON.parse(readFileSync(`${root}vendor/bassfxgen/${pedal.effectsPath}`, 'utf8'));
const byId = new Map(data.effects.map((e) => [e.id, e]));
const slots = spec.slots.map(([id, values]) => {
  const effect = byId.get(id);
  if (!effect) throw new Error(`unknown effect ${id}`);
  const missing = effect.params.filter((p) => values[p.name] === undefined).map((p) => p.name);
  if (missing.length) throw new Error(`${id}: give ${missing.join(', ')}`);
  return { effectId: id, values };
});
const link = encodeRecipe({ pedal: pedal.id, seed: null, edited: true, slots, patchName: spec.name, level: spec.level }, byId, pedal);
const { error } = decodeRecipe(link, byId, pedal);
if (error) {
  console.error(`Not valid: ${error}`);
  process.exit(1);
}
console.log(link);
