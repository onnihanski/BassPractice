// Speed trainer: play the loop a few times at each tempo, then step up, from a
// start tempo to a target (Soundslice's "speed training" settings, in BPM). Pure.
import { MIN_BPM, MAX_BPM } from './lesson.js';

// The tempos in order, e.g. { start: 80, target: 92, step: 4 } → [80, 84, 88, 92].
// The last step is shortened so the target is always reached.
export function trainerSteps({ start, target, step }) {
  const out = [];
  for (let bpm = start; bpm < target; bpm += step) out.push(bpm);
  out.push(target);
  return out;
}

// Settings for an exercise: its own trainer values, else 4 BPM, 4 times each.
export function defaultTrainer(exercise) {
  return {
    start: exercise.tempo.start,
    target: exercise.tempo.target,
    step: exercise.tempo.trainer?.step ?? 4,
    reps: exercise.tempo.trainer?.reps ?? 4,
    countEach: false,
  };
}

// Settings made safe: whole numbers in range, start <= target.
export function cleanTrainer(t, fallback) {
  const whole = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : d);
  const start = whole(t?.start, MIN_BPM, MAX_BPM, fallback.start);
  const target = Math.max(start, whole(t?.target, MIN_BPM, MAX_BPM, fallback.target));
  return {
    start,
    target,
    step: whole(t?.step, 1, 20, fallback.step),
    reps: whole(t?.reps, 1, 16, fallback.reps),
    countEach: !!t?.countEach,
  };
}

// Pass number `pass` (0 = first) under the trainer: { bpm, stepIndex, rep, newTempo, reached }.
// After the last step it keeps playing at the target (reached = true).
export function trainerPass(settings, pass) {
  const steps = trainerSteps(settings);
  const stepIndex = Math.min(steps.length - 1, Math.floor(pass / settings.reps));
  const reached = pass >= (steps.length - 1) * settings.reps;
  return {
    bpm: steps[stepIndex],
    stepIndex,
    rep: reached ? null : (pass % settings.reps) + 1,
    newTempo: pass > 0 && pass % settings.reps === 0 && pass <= (steps.length - 1) * settings.reps,
    reached,
  };
}

// Total passes until the target has been played `reps` times, and their length in seconds
// for a loop of `bars` bars.
export function trainerLength(settings, bars) {
  const steps = trainerSteps(settings);
  const seconds = steps.reduce((sum, bpm) => sum + settings.reps * bars * (240 / bpm), 0);
  return { passes: steps.length * settings.reps, seconds };
}
