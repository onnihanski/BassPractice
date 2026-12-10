// The tone panel: an exercise's recipe for the player's pedal, as a chain to show
// and a link into BassFXGen. Pure, no DOM; effects data is passed in.
import { decodeRecipe, encodeRecipe } from '../vendor/bassfxgen/js/share-link.js';
import { PEDALS } from '../vendor/bassfxgen/js/pedals.js';
import { fitValues } from '../vendor/bassfxgen/js/pedal-data.js';

export const BASSFXGEN_URL = 'https://onnihanski.github.io/BassFXGen/';

// The bass pedals the app knows, in menu order.
export const BASS_PEDALS = Object.values(PEDALS).filter((p) => p.instrument === 'bass');

// Which pedal to show: the one picked here, else the one last used in BassFXGen
// (same origin, read only), else the B2 Four.
export function preferredPedal(ownChoice, bassfxgenChoice) {
  const ok = (id) => BASS_PEDALS.some((p) => p.id === id);
  if (ownChoice === 'none' || ok(ownChoice)) return ownChoice;
  if (ok(bassfxgenChoice)) return bassfxgenChoice;
  return 'b2four';
}

// The exercise's recipe for `pedalId`: { recipe, link, borrowed } or { error } or null
// (no recipe at all). effects = { [pedal id]: Map of that pedal's effects }.
// A pedal that runs another pedal's effect models (the MS-60B+ borrows from the B2 Four)
// uses that pedal's recipe when it has every effect in it; knob values are fitted to its
// own versions of the effects, as BassFXGen does for its "Sounds like" presets.
export function recipeFor(exercise, pedalId, effects) {
  const links = exercise.recipes ?? {};
  if (!Object.keys(links).length) return null;
  const pedal = PEDALS[pedalId];
  const own = effects?.[pedalId];
  if (!pedal || !own) return null;
  if (links[pedalId]) {
    const { recipe, error } = decodeRecipe(links[pedalId], own, pedal);
    return error ? { error: `the recipe link is broken: ${error}` } : { recipe, link: links[pedalId], borrowed: false };
  }
  const from = pedal.borrowsFrom;
  if (!from || !links[from] || !effects[from]) return { error: `no recipe for the ${pedal.name} yet` };
  const { recipe: original, error } = decodeRecipe(links[from], effects[from], PEDALS[from]);
  if (error) return { error: `the recipe link is broken: ${error}` };
  const missing = original.slots.filter((s) => !own.has(s.effectId));
  if (missing.length) {
    const names = missing.map((s) => effects[from].get(s.effectId).name).join(', ');
    return { error: `the recipe uses ${names}, which the ${pedal.name} doesn't have` };
  }
  const fitted = {
    ...original,
    pedal: pedalId,
    slots: original.slots.map((s) => ({ ...s, values: fitValues(own.get(s.effectId), s.values) })),
  };
  const link = encodeRecipe(fitted, own, pedal);
  const checked = decodeRecipe(link, own, pedal);
  if (checked.error) return { error: `the recipe doesn't fit the ${pedal.name}: ${checked.error}` };
  return { recipe: checked.recipe, link, borrowed: true };
}

// Slots as shown in the panel: [{ name, category, off, knobs: [{ name, value }] }].
export function chainSummary(recipe, effectsById) {
  return recipe.slots.map((slot) => {
    const effect = effectsById.get(slot.effectId);
    return {
      id: effect.id,
      name: effect.name,
      category: effect.category,
      off: !!slot.off,
      knobs: effect.params.map((p) => ({ name: p.name, value: slot.values[p.name] })),
    };
  });
}

export const bassfxgenLink = (link) => `${BASSFXGEN_URL}#${link}`;

// "tempo 92 BPM · rhythm DISCO" for setting the pedal's own drum machine by hand.
export function pedalHint(exercise, bpm) {
  return [`tempo ${bpm} BPM`, exercise.rhythm ? `rhythm ${exercise.rhythm}` : ''].filter(Boolean).join(' · ');
}

// effects.json → Map by id.
export const effectsMap = (data) => new Map((data.effects ?? data).map((e) => [e.id, e]));
