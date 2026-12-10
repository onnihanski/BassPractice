// The #tone/<recipe link> view: a BassFXGen recipe and the exercises that suit it.
import { readToneLink, matchExercises } from './tone-match.js';
import { chainSummary, bassfxgenLink } from './tone.js';
import { loadEffects } from './tone-ui.js';
import { exerciseRow } from './library-ui.js';

const $ = (id) => document.getElementById(id);
let shown = null;

export async function showToneLink(catalog, link) {
  shown = link;
  const note = $('tone-link-note');
  $('tone-link-chain').replaceChildren();
  $('tone-link-list').replaceChildren();
  $('tone-link-head').hidden = true;
  $('tone-link-back').hidden = true;
  note.textContent = 'Loading the tone…';
  let effects;
  try {
    effects = await loadEffects();
  } catch {
    note.textContent = 'The effect list did not load. Check the connection and try again.';
    return;
  }
  if (shown !== link) return;
  const { recipe, pedal, error } = readToneLink(link, effects);
  if (error) {
    note.textContent = `This tone can't be shown: ${error}.`;
    return;
  }
  const own = effects[pedal.id];
  for (const slot of chainSummary(recipe, own)) {
    const li = document.createElement('li');
    li.className = slot.off ? 'off' : '';
    const name = Object.assign(document.createElement('b'), { textContent: slot.name });
    const cat = Object.assign(document.createElement('span'), { className: 'cat', textContent: slot.off ? `${slot.category} · off` : slot.category });
    const knobs = Object.assign(document.createElement('span'), { className: 'knobs', textContent: slot.knobs.map((k) => `${k.name} ${k.value}`).join(' · ') });
    li.append(name, cat, knobs);
    $('tone-link-chain').append(li);
  }
  const back = $('tone-link-back');
  back.href = bassfxgenLink(link);
  back.hidden = false;
  const found = matchExercises(catalog, recipe, own);
  const title = recipe.patchName ? `“${recipe.patchName}” on the ${pedal.name}` : `A ${pedal.name} tone`;
  if (!found.length) {
    note.textContent = `${title}. No exercise uses these effects yet: try the Library.`;
    return;
  }
  note.textContent = `${title}. These exercises use the same effects or teach them:`;
  $('tone-link-head').hidden = false;
  $('tone-link-list').replaceChildren(...found.map(({ exercise, reasons }) => {
    const li = exerciseRow(exercise);
    const why = Object.assign(document.createElement('span'), { className: 'ex-why', textContent: reasons.join(' · ') });
    li.querySelector('.ex-main')?.append(why);
    return li;
  }));
}
