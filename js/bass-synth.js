// The demo bass: an exercise's notes as samples, made with a plucked-string model
// (Karplus-Strong), the same idea as BassFXGen's Listen loops (preview-loops.js).
// It is a sketch of the line for timing and pitch, not the sound of a real bass
// or of the pedal. Pure: returns Float32Arrays.

const midiHz = (n) => 440 * 2 ** ((n - 69) / 12);

// Seeded noise in [-1, 1), the same every time.
function noise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

// How a note is played → pluck brightness (Hz), loudness and how fast it dies (dB/s).
export function voiceFor(note) {
  let pluckHz = 900;
  let velocity = 0.85;
  if (note.accent) velocity = 1.15;
  if (note.ghost) velocity = 0.32;
  if (note.hammer || note.pull) { velocity *= 0.7; pluckHz = 500; }
  if (note.thumb) { pluckHz = 4200; velocity *= 1.05; }
  if (note.pop) { pluckHz = 6000; velocity *= 1.2; }
  return { pluckHz, velocity, fade: note.thumb || note.pop ? 14 : 9 };
}

function pluck(out, start, f0, length, sr, { pluckHz, velocity, fade }, seed) {
  const rand = noise(seed);
  const period = Math.max(2, Math.round(sr / f0 - 0.5));
  const a = Math.exp((-2 * Math.PI * pluckHz) / sr);
  const buf = new Float32Array(period);
  let lp = 0;
  for (let i = 0; i < period * 3; i++) {
    lp = (1 - a) * rand() + a * lp;
    buf[i % period] = lp;
  }
  const bright = Math.min(0.5, 0.25 + pluckHz / 20000);
  const n = Math.min(out.length - start, length);
  const mute = Math.min(n, Math.round(0.012 * sr));
  const fall = 10 ** (-fade / 20 / sr);
  let gain = velocity * 3;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const j = i % period;
    const v = buf[j];
    const env = i > n - mute ? (n - i) / mute : 1;
    // A little sine fundamental gives the low end some weight.
    const body = 0.17 * Math.sin((2 * Math.PI * f0 * i) / sr) * Math.min(1, i / (0.004 * sr));
    out[start + i] += (v + body) * gain * env;
    gain *= fall;
    buf[j] = 0.9995 * (bright * v + (1 - bright) * prev);
    prev = v;
  }
}

// A dead note: a short dull click with a hint of the string's pitch.
function deadNote(out, start, f0, sr, velocity, seed) {
  const rand = noise(seed);
  const n = Math.min(out.length - start, Math.round(0.045 * sr));
  let lp = 0;
  for (let i = 0; i < n; i++) {
    lp = 0.75 * lp + 0.25 * rand();
    const env = Math.exp(-i / (0.012 * sr));
    out[start + i] += (lp * 2.2 + 0.4 * Math.sin((2 * Math.PI * f0 * i) / sr)) * env * velocity;
  }
}

// Samples for the notes between steps `from` (inclusive) and `to` (exclusive) at `bpm`.
// `stepsPerBar` = the exercise's steps. A note still ringing at `to` is stopped there,
// so a loop ends cleanly. Peaks are scaled to `peak` (default about -6 dBFS) using the
// loudest the voice can get, so ghost notes stay soft and loops at any tempo match in level.
export function renderBass(notes, { from, to, stepsPerBar, bpm, sampleRate: sr, tailSeconds = 0 }) {
  const stepSeconds = (4 * 60) / bpm / stepsPerBar;
  const out = new Float32Array(Math.round(((to - from) * stepSeconds + tailSeconds) * sr));
  const end = Math.round((to - from) * stepSeconds * sr);
  notes.forEach((note, i) => {
    if (note.step < from || note.step >= to) return;
    const start = Math.round((note.step - from) * stepSeconds * sr);
    const f0 = midiHz(note.midi ?? STRING_PITCH[note.string]);
    const voice = voiceFor(note);
    if (note.dead) return deadNote(out, start, f0, sr, voice.velocity * 0.5, i + 1);
    const length = Math.min(end - start, Math.round(note.length * stepSeconds * sr));
    pluck(out, start, f0, length, sr, voice, i + 1);
  });
  // Soft limit so double stops never clip: almost linear below 0.5.
  for (let i = 0; i < out.length; i++) out[i] = 0.9 * Math.tanh((out[i] * 0.24) / 0.9);
  return out;
}

const STRING_PITCH = { B: 23, E: 28, A: 33, D: 38, G: 43 };
