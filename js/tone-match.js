// "Practise with this tone": a BassFXGen recipe link (#tone/v2/<pedal>/...) and the
// exercises that suit it. Pure, no DOM.
//
// An exercise suits a recipe when it teaches an effect type the recipe uses (`learn`,
// worth 3) or its own recipe shares effects (2 each) or effect types (1 each) with it.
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
  const cats = new Set(slots.map((s) => effectsById.get(s.effectId)?.category).filter(Boolean));
  const out = [];
  for (const ex of catalog.tracks.flatMap((t) => t.exercises)) {
    let score = 0;
    const reasons = [];
    const taught = (ex.learn ?? []).filter((c) => cats.has(c));
    if (taught.length) { score += 3 * taught.length; reasons.push(`Teaches ${taught.join(' and ')}`); }
    const theirs = linkEffectIds(exerciseLink(ex, recipe.pedal));
    const shared = [...new Set(theirs.filter((id) => ids.has(id)))];
    if (shared.length) {
      score += 2 * shared.length;
      reasons.push(`Uses ${shared.map((id) => effectsById.get(id)?.name ?? id).join(', ')}`);
    }
    const theirCats = new Set(theirs.map((id) => effectsById.get(id)?.category).filter(Boolean));
    const sameType = [...theirCats].filter((c) => cats.has(c) && !taught.includes(c));
    score += sameType.length;
    if (score > 0) out.push({ exercise: ex, score, reasons });
  }
  out.sort((a, b) => b.score - a.score || a.exercise.level - b.exercise.level);
  return out.slice(0, limit);
}
