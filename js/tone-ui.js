// The Tone panel in the player: the exercise's recipe for the player's pedal.
import { recipeFor, chainSummary, preferredPedal, bassfxgenLink, pedalHint, effectsMap, BASS_PEDALS } from './tone.js';
import { readJson, writeJson } from './store.js';
import { explainEffect } from '../vendor/bassfxgen/js/learn.js';

const $ = (id) => document.getElementById(id);
let effects = null;
let learn = null;
let current = null;
let bpmNow = 0;

// Every bass pedal's effects as Maps, keyed by pedal id (loaded once).
export async function loadEffects() {
  await loadData();
  return effects;
}

async function loadData() {
  if (effects) return;
  const get = async (path) => (await fetch(path)).json();
  const entries = await Promise.all(BASS_PEDALS.map(async (p) => [p.id, effectsMap(await get(`vendor/bassfxgen/${p.effectsPath}`))]));
  effects = Object.fromEntries(entries);
  learn = await get('vendor/bassfxgen/data/learn.json').catch(() => null);
}

function bassfxgenPedal() {
  try { return localStorage.getItem('bassfxgen.pedal'); } catch { return null; }
}

export function currentPedal() {
  return preferredPedal(readJson('settings', {}).pedal ?? null, bassfxgenPedal());
}

function fillPicker() {
  const pick = $('pedal-pick');
  if (pick.options.length) return;
  for (const p of BASS_PEDALS) pick.append(new Option(p.name, p.id));
  pick.append(new Option('No pedal', 'none'));
  pick.addEventListener('change', () => {
    writeJson('settings', { ...readJson('settings', {}), pedal: pick.value });
    if (current) render(current);
  });
}

function render(ex) {
  const pedalId = currentPedal();
  $('pedal-pick').value = pedalId;
  const chain = $('tone-chain');
  const note = $('tone-note');
  const open = $('tone-open');
  chain.replaceChildren();
  note.textContent = '';
  open.hidden = true;
  $('tone-hint').textContent = pedalHint(ex, bpmNow);
  if (pedalId === 'none') {
    note.textContent = 'Pick your pedal to see a tone for this exercise.';
    return;
  }
  const result = recipeFor(ex, pedalId, effects);
  if (!result) {
    note.textContent = 'This exercise has no tone recipe: play it clean.';
    return;
  }
  if (result.error) {
    note.textContent = `No tone for this pedal: ${result.error}.`;
    return;
  }
  for (const slot of chainSummary(result.recipe, effects[pedalId])) {
    const li = document.createElement('li');
    li.className = slot.off ? 'off' : '';
    const name = document.createElement('b');
    name.textContent = slot.name;
    const cat = document.createElement('span');
    cat.className = 'cat';
    cat.textContent = slot.off ? `${slot.category} · off` : slot.category;
    const knobs = document.createElement('span');
    knobs.className = 'knobs';
    knobs.textContent = slot.knobs.map((k) => `${k.name} ${k.value}`).join(' · ');
    li.append(name, cat, knobs);
    const help = explainEffect(learn, effects[pedalId].get(slot.id));
    if (help) li.title = help.text;
    chain.append(li);
  }
  const level = result.recipe.level !== undefined ? `Patch level ${result.recipe.level}. ` : '';
  note.textContent = level + (result.borrowed
    ? 'Made from the B2 Four recipe. Knobs only your pedal has start in the middle (a guess).'
    : 'Dial it in by hand, or open it in BassFXGen to hear a preview or send it to the pedal.');
  open.href = bassfxgenLink(result.link);
  open.hidden = false;
}

export async function showTone(ex, bpm) {
  current = ex;
  bpmNow = bpm;
  fillPicker();
  $('tone-chain').replaceChildren();
  $('tone-note').textContent = 'Loading the tone…';
  try {
    await loadData();
  } catch {
    $('tone-note').textContent = 'The effect list did not load. Check the connection and open the exercise again.';
    return;
  }
  if (current === ex) render(ex);
}

export function updateToneTempo(bpm) {
  bpmNow = bpm;
  if (current) $('tone-hint').textContent = pedalHint(current, bpm);
}
