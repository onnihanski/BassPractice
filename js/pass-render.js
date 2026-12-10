// The audio of one pass: demo bass, drums and the count-in. Pure (Float32Arrays).
import { readNotes } from './lesson.js';
import { renderBass } from './bass-synth.js';
import { renderDrums, renderCountIn } from '../vendor/bassfxgen/js/drum-synth.js';

const notesCache = new WeakMap();

// pass = { bpm, from, to, countIn } (bars, inclusive). options: { demo, drums } (booleans).
export function renderPass(exercise, pass, sampleRate, { demo = true, drums = true } = {}) {
  if (!notesCache.has(exercise)) notesCache.set(exercise, readNotes(exercise));
  const steps = exercise.steps ?? 16;
  const bars = pass.to - pass.from + 1;
  return {
    demo: demo ? renderBass(notesCache.get(exercise), {
      from: pass.from * steps, to: (pass.to + 1) * steps, stepsPerBar: steps, bpm: pass.bpm, sampleRate,
    }) : null,
    drums: drums && exercise.drums ? renderDrums(exercise.drums, sampleRate, pass.bpm, bars) : null,
    countIn: pass.countIn ? renderCountIn(sampleRate, pass.bpm) : null,
  };
}
