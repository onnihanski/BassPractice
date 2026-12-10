// "Practise with this tone": a BassFXGen recipe link (#tone/v2/<pedal>/...) and the
// exercises that suit it. Pure, no DOM.
//
// An exercise suits a recipe when it teaches an effect type the recipe uses (`learn`,
// worth 4 each) or its own recipe shares effects or effect types with it. Shared
// effects count by how rare they are among the exercises (log N/n), so a compressor
// that half the exercises use counts for little and an octaver for a lot.
import { PEDALS } from '../vendor/bassfxgen/js/pedals.js';
import { decodeRecipe } from '../vendor/bassfxgen/js/share-link.js';

export const TONE_LINK = 'tone';

// The effect ids in a recipe link's body, without decoding it fully ("~" = off).
export function linkEffectIds(link) {
  const ids = [];
  for (const part of String(link ?? '').split('/').slice(2)) {
    const m = /^~?([a-z0-9-]+):/.exec(part);
    if (m) ids.push(m[1]);
  }
  return ids;
}

// The exercise's recipe link for a pedal, or the pedal it borrows from (same effect ids).
function exerciseLink(ex, pedalId) {
  const links = ex.recipes ?? {};
  return links[pedalId] ?? links[PEDALS[pedalId]?.borrowsFrom] ?? null;
}

// Reads `v2/<pedal>/...`. Returns { recipe, pedal } or { error } with a sentence for the user.
export function readToneLink(link, effects) {
  const pedalId = String(link ?? '').split('/')[1];
  const pedal = PEDALS[pedalId];
  if (!pedal) return { error: 'the link is not a BassFXGen recipe link' };
  if (pedal.instrument !== 'bass') return { error: `it is for the ${pedal.name}, a guitar pedal` };
  if (!effects?.[pedalId]) return { error: `the effects of the ${pedal.name} did not load` };
  const { recipe, error } = decodeRecipe(link, effects[pedalId], pedal);
  return error ? { error } : { recipe, pedal };
}

// Exercises that suit a recipe, best first: [{ exercise, score, reasons: [sentence] }].
export function matchExercises(catalog, recipe, effectsById, { limit = 6 } = {}) {
  const slots = recipe.slots.filter((s) => !s.off);
  const ids = new Set(slots.map((s) => s.effectId));
  const catOf = (id) => effectsById.get(id)?.category;
  const cats = new Set(slots.map((s) => catOf(s.effectId)).filter(Boolean));
  const all = catalog.tracks.flatMap((t) => t.exercises).map((ex) => {
    const theirs = [...new Set(linkEffectIds(exerciseLink(ex, recipe.pedal)))];
    return { ex, theirs, theirCats: [...new Set(theirs.map(catOf).filter(Boolean))] };
  });
  const count = (key, list) => all.filter((a) => a[list].includes(key)).length;
  const weight = (key, list) => Math.log((all.length + 1) / (count(key, list) + 1));
  const out = [];
  for (const { ex, theirs, theirCats } of all) {
    let score = 0;
    const reasons = [];
    const taught = (ex.learn ?? []).filter((c) => cats.has(c));
    if (taught.length) { score += 4 * taught.length; reasons.push(`Teaches ${taught.join(' and ')}`); }
    const shared = theirs.filter((id) => ids.has(id));
    for (const id of shared) score += weight(id, 'theirs');
    if (shared.length) reasons.push(`Uses ${shared.map((id) => effectsById.get(id)?.name ?? id).join(', ')}`);
    for (const c of theirCats) if (cats.has(c) && !taught.includes(c)) score += 0.5 * weight(c, 'theirCats');
    if (score > 0.05) out.push({ exercise: ex, score, reasons });
  }
  out.sort((a, b) => b.score - a.score || a.exercise.level - b.exercise.level);
  return out.slice(0, limit);
}
