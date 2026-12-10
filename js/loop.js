// Choosing which bars loop. Pure. A loop is [from, to], bar indexes, inclusive.

// A click on bar number `bar`: loop just that bar, or with `extend` (Shift) stretch the
// loop to reach it. Clicking the only looped bar again loops the whole exercise.
export function clickBar(loop, bar, barCount, extend = false) {
  const [from, to] = loop;
  if (extend) return [Math.min(from, bar), Math.max(to, bar)];
  if (from === bar && to === bar) return [0, barCount - 1];
  return [bar, bar];
}

// From/to picked in two menus: keeps from <= to by moving the other end.
export function setLoopEnd(loop, which, bar) {
  const [from, to] = loop;
  if (which === 'from') return [bar, Math.max(bar, to)];
  return [Math.min(from, bar), bar];
}

export const isWhole = (loop, barCount) => loop[0] === 0 && loop[1] === barCount - 1;

// How far bpm is from start to target, 0..1, for the tempo meter.
export function tempoProgress(tempo, bpm) {
  if (tempo.target <= tempo.start) return bpm >= tempo.target ? 1 : 0;
  return Math.min(1, Math.max(0, (bpm - tempo.start) / (tempo.target - tempo.start)));
}
