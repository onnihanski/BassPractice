// Timing for the player: how long a pass of the loop lasts, which pass is playing
// at a given time, and where the playhead is. Pure, no Web Audio.
//
// A "pass" is one time through the loop (bars from..to). The player renders each
// pass when it is near and keeps a timeline of what it scheduled:
//   [{ start, countIn, end, bpm, from, to, index }]
// with times in AudioContext seconds. countIn is the time the count-in ends (= start
// when there is none). Steps are counted from the start of the exercise.

export const barSeconds = (bpm) => (4 * 60) / bpm;

export function passSeconds(bpm, from, to) {
  return (to - from + 1) * barSeconds(bpm);
}

// Adds the next pass after the last one (or at `startAt`), with an optional count-in
// bar before it. Returns the new entry.
export function nextEntry(timeline, { bpm, from, to, countIn = false }, startAt = 0) {
  const last = timeline.at(-1);
  const begin = last ? last.end : startAt;
  const ci = countIn ? barSeconds(bpm) : 0;
  return { index: timeline.length, start: begin, countIn: begin + ci, end: begin + ci + passSeconds(bpm, from, to), bpm, from, to };
}

// Where playback is at time t: { entry, inCountIn, beat (count-in beat 1-4 or null),
// step (fractional, from the start of the exercise) }, or null before the first pass.
export function positionAt(timeline, t, stepsPerBar) {
  let entry = null;
  for (let i = timeline.length - 1; i >= 0; i--) {
    if (t >= timeline[i].start) { entry = timeline[i]; break; }
  }
  if (!entry || t >= entry.end) return entry ? { entry, inCountIn: false, beat: null, step: (entry.to + 1) * stepsPerBar - 0.001 } : null;
  if (t < entry.countIn) {
    const beat = Math.floor(((t - entry.start) / barSeconds(entry.bpm)) * 4) + 1;
    return { entry, inCountIn: true, beat, step: entry.from * stepsPerBar };
  }
  const stepSeconds = barSeconds(entry.bpm) / stepsPerBar;
  return { entry, inCountIn: false, beat: null, step: entry.from * stepsPerBar + (t - entry.countIn) / stepSeconds };
}

// Seconds of practice in a timeline up to time t (count-ins included).
export function playedSeconds(timeline, t) {
  return timeline.reduce((sum, e) => sum + Math.max(0, Math.min(t, e.end) - e.start), 0);
}
