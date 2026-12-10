// Exercises: the written format, reading it into notes, and checking it.
// Pure, no DOM, so the tests can check every exercise in data/lessons/.
//
// An exercise is tab written in steps. A bar has `steps` tokens (16 = sixteenths, 4 = quarters,
// 12 = eighth-note triplets, 8 = eighths), separated by spaces; '|' may be added
// between beats for reading and is ignored.
//
//   E3      string E, fret 3          (strings B E A D G; B only on a 5-string)
//   -       the note before keeps ringing for one more step
//   .       silence (the note before is muted)
//   Ex      dead note on string E     (muted, percussive)
//   E0+D2   two notes at once (octaves, double stops)
// After the fret, marks (any order):
//   ^ accent   g ghost (soft)   h hammer-on   p pull-off   s slide into the note
//   T thumb (slap)   P pop
//
// Example bar (16 steps): "E0 - Ex E0 | D2 . E0 - | A0 - Ax A0 | G2 . A0 ."

export const STRING_MIDI = { B: 23, E: 28, A: 33, D: 38, G: 43 };
export const TUNINGS = { 4: ['E', 'A', 'D', 'G'], 5: ['B', 'E', 'A', 'D', 'G'] };
export const STEP_COUNTS = [4, 8, 12, 16];
export const LEVELS = { 1: 'Beginner', 2: 'Improver', 3: 'Intermediate' };
export const SOURCES = ['original', 'traditional'];
export const MAX_FRET = 24;
export const MIN_BPM = 40; // the pedal's tempo range (B2 FOUR Operation Manual)
export const MAX_BPM = 250;

const MARKS = { '^': 'accent', g: 'ghost', h: 'hammer', p: 'pull', s: 'slide', T: 'thumb', P: 'pop' };
const NOTE = /^([BEADG])(x|\d{1,2})([\^ghpsTP]*)$/;

// The tokens of one bar, without the '|' beat marks.
export function barTokens(bar) {
  return String(bar).split(/\s+/).filter((t) => t && t !== '|');
}

// One token as a list of notes ([] for '-' and '.'), or { error }.
export function readToken(token) {
  if (token === '-' || token === '.') return { notes: [] };
  const notes = [];
  for (const part of token.split('+')) {
    const m = NOTE.exec(part);
    if (!m) return { error: `"${token}" is not a note` };
    const [, string, fret, marks] = m;
    const note = { string, dead: fret === 'x' };
    if (!note.dead) note.fret = Number(fret);
    for (const mark of marks) note[MARKS[mark]] = true;
    notes.push(note);
  }
  return { notes };
}

// The exercise as notes in time: [{ step, length, string, fret?, midi?, dead, accent, ... }],
// where step counts from the start of bar 1 and length is in steps. A note rings until
// the next note on any string, a '.', or the end of its '-' run.
export function readNotes(exercise) {
  const steps = exercise.steps ?? 16;
  const notes = [];
  let ringing = [];
  exercise.bars.forEach((bar, b) => {
    barTokens(bar).forEach((token, i) => {
      const step = b * steps + i;
      if (token === '-') {
        for (const n of ringing) n.length += 1;
        return;
      }
      ringing = [];
      if (token === '.') return;
      const { notes: read = [] } = readToken(token);
      for (const n of read) {
        const note = { step, length: 1, ...n };
        if (!n.dead) note.midi = STRING_MIDI[n.string] + n.fret;
        notes.push(note);
        if (!n.dead) ringing.push(note);
      }
    });
  });
  return notes;
}

export const totalSteps = (exercise) => exercise.bars.length * (exercise.steps ?? 16);

// Problems with one exercise as sentences ([] when it is fine). `known` gives the
// ids that must exist elsewhere: { grooves, rhythms, genres, tracks, pedals }.
export function checkExercise(ex, known = {}) {
  const errors = [];
  const where = ex?.id ? `${ex.id}: ` : '';
  const err = (text) => errors.push(where + text);
  if (!ex || typeof ex !== 'object') return ['not an object'];

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(ex.id ?? '')) err('id must be lower-case words joined by hyphens');
  if (typeof ex.title !== 'string' || !ex.title.trim() || ex.title.length > 60) err('title must be 1-60 characters');
  if (typeof ex.summary !== 'string' || !ex.summary.trim()) err('summary is missing');
  if (!LEVELS[ex.level]) err(`level must be one of ${Object.keys(LEVELS).join(', ')}`);
  if (!SOURCES.includes(ex.source)) err(`source must be one of ${SOURCES.join(', ')}`);
  if (typeof ex.author !== 'string' || !ex.author.trim()) err('author is missing');
  if (ex.instrument !== 'bass') err('instrument must be "bass"');
  if (!TUNINGS[ex.strings]) err('strings must be 4 or 5');
  if (known.tracks && !known.tracks.includes(ex.track)) err(`unknown track ${ex.track}`);

  const steps = ex.steps ?? 16;
  if (!STEP_COUNTS.includes(steps)) err(`steps must be one of ${STEP_COUNTS.join(', ')}`);
  if (!Array.isArray(ex.bars) || ex.bars.length < 1 || ex.bars.length > 12) {
    err('bars must be a list of 1-12 bars');
  } else {
    const strings = TUNINGS[ex.strings] ?? TUNINGS[5];
    let anyNote = false;
    ex.bars.forEach((bar, b) => {
      const tokens = barTokens(bar);
      if (tokens.length !== steps) err(`bar ${b + 1} has ${tokens.length} steps, not ${steps}`);
      tokens.forEach((token, i) => {
        const read = readToken(token);
        if (read.error) return err(`bar ${b + 1} step ${i + 1}: ${read.error}`);
        if (token === '-' && !anyNote) err(`bar ${b + 1} step ${i + 1}: "-" before any note`);
        for (const n of read.notes) {
          anyNote = true;
          if (!strings.includes(n.string)) err(`bar ${b + 1} step ${i + 1}: no ${n.string} string on a ${ex.strings}-string bass`);
          if (!n.dead && n.fret > MAX_FRET) err(`bar ${b + 1} step ${i + 1}: fret ${n.fret} is above ${MAX_FRET}`);
        }
        const used = read.notes.map((n) => n.string);
        if (new Set(used).size !== used.length) err(`bar ${b + 1} step ${i + 1}: two notes on one string`);
      });
    });
    if (!anyNote) err('there are no notes');
  }

  const t = ex.tempo ?? {};
  const inRange = (v) => Number.isInteger(v) && v >= MIN_BPM && v <= MAX_BPM;
  if (!inRange(t.start) || !inRange(t.target) || t.start > t.target) {
    err(`tempo needs whole start <= target between ${MIN_BPM} and ${MAX_BPM}`);
  }
  if (t.trainer) {
    const { step, reps } = t.trainer;
    if (!Number.isInteger(step) || step < 1 || step > 20) err('tempo.trainer.step must be 1-20 BPM');
    if (!Number.isInteger(reps) || reps < 1 || reps > 16) err('tempo.trainer.reps must be 1-16');
  }
  if (known.grooves && !known.grooves.includes(ex.drums)) err(`unknown drum groove ${ex.drums}`);
  if (ex.rhythm !== undefined && known.rhythms && !known.rhythms.includes(ex.rhythm)) err(`unknown pedal rhythm ${ex.rhythm}`);
  if (ex.genre !== undefined && known.genres && !known.genres.includes(ex.genre)) err(`unknown genre ${ex.genre}`);
  if (ex.recipes !== undefined) {
    if (typeof ex.recipes !== 'object' || Array.isArray(ex.recipes)) err('recipes must map a pedal id to a link');
    else for (const [pedal, link] of Object.entries(ex.recipes)) {
      if (known.pedals && !known.pedals.includes(pedal)) err(`recipes: unknown pedal ${pedal}`);
      if (typeof link !== 'string' || !link.startsWith(`v2/${pedal}/`)) err(`recipes.${pedal} must be a v2 link for ${pedal}`);
    }
  }
  if (ex.learn !== undefined) {
    if (!Array.isArray(ex.learn)) err('learn must be a list of effect categories');
    else if (known.learn) for (const c of ex.learn) if (!known.learn.includes(c)) err(`learn: unknown effect category ${c}`);
  }
  for (const key of ['focus', 'tips']) {
    if (ex[key] !== undefined && (!Array.isArray(ex[key]) || ex[key].some((s) => typeof s !== 'string' || !s.trim()))) {
      err(`${key} must be a list of sentences`);
    }
  }
  return errors;
}

// The lowest string an exercise uses: 'B' means it needs a 5-string bass.
export function needsFiveString(exercise) {
  return readNotes(exercise).some((n) => n.string === 'B');
}

// What the signs in the tab mean, for the legend under an exercise.
export const LEGEND = [
  { key: 'hold', sign: '—', text: 'the note rings this long' },
  { key: 'dead', sign: 'x', text: 'dead note: fretting fingers rest on the string, pluck for a click' },
  { key: 'ghost', sign: '(3)', text: 'ghost note: very soft' },
  { key: 'accent', sign: '>', text: 'accent: play it louder' },
  { key: 'hammer', sign: 'h', text: 'hammer-on: sound the note with the fretting finger only' },
  { key: 'pull', sign: 'p', text: 'pull-off: pull the finger off to sound the lower note' },
  { key: 'slide', sign: '/', text: 'slide into the note' },
  { key: 'thumb', sign: 'T', text: 'slap with the side of the thumb' },
  { key: 'pop', sign: 'P', text: 'pop: pull the string up with a finger so it snaps' },
];

// The legend entries an exercise needs.
export function legendFor(exercise) {
  const notes = readNotes(exercise);
  return LEGEND.filter(({ key }) => (key === 'hold' ? notes.some((n) => n.length > 1) : notes.some((n) => n[key])));
}
