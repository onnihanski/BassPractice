// Where everything goes in the tab lane: rows of bars, string lines, notes, marks
// and the playhead. Pure (numbers only); js/tab-view.js draws it as SVG.
import { readNotes, barTokens, TUNINGS } from './lesson.js';

export const STRING_GAP = 26; // px between string lines
const TOP = 30; // room for technique marks above the top string
const BOTTOM = 26; // room for bar numbers
const LEFT = 26; // string names
const RIGHT = 8;
const ROW_GAP = 14;

// The narrowest a bar may be before the lane wraps to more rows.
export const minBarWidth = (steps) => Math.max(180, steps * 24);

const MARK_TEXT = { hammer: 'h', pull: 'p', slide: '/', thumb: 'T', pop: 'P' };

// Layout for an exercise at a given width. Returns:
// { width, height, rows: [{ y, bars: [index...] }], strings: ['G', 'D', ...] (top to bottom),
//   lines: [{ x1, x2, y }], barLines: [...], beatLines: [...], labels: [...],
//   notes: [{ x, y, text, ghost, accent, dead, hold: { x1, x2 } | null, mark }], stepX(step) }
export function layoutTab(exercise, width) {
  const steps = exercise.steps ?? 16;
  const strings = [...TUNINGS[exercise.strings] ?? TUNINGS[4]].reverse();
  const barCount = exercise.bars.length;
  const usable = Math.max(1, width - LEFT - RIGHT);
  const perRow = Math.max(1, Math.min(barCount, Math.floor(usable / minBarWidth(steps)) || 1));
  // Even rows look calmer: 4 bars at 3 a row would leave 1 alone, so use 2 + 2.
  const rowsNeeded = Math.ceil(barCount / perRow);
  const balanced = Math.ceil(barCount / rowsNeeded);
  const barWidth = usable / balanced;
  const stepWidth = barWidth / steps;
  const staffHeight = (strings.length - 1) * STRING_GAP;
  const rowHeight = TOP + staffHeight + BOTTOM;

  const rows = [];
  for (let r = 0; r < rowsNeeded; r++) {
    const bars = [];
    for (let b = r * balanced; b < Math.min(barCount, (r + 1) * balanced); b++) bars.push(b);
    rows.push({ y: r * (rowHeight + ROW_GAP), bars });
  }
  const rowOf = (bar) => Math.floor(bar / balanced);
  const stringY = (row, string) => rows[row].y + TOP + strings.indexOf(string) * STRING_GAP;
  const barX = (bar) => LEFT + (bar % balanced) * barWidth;

  const lines = [];
  const barLines = [];
  const beatLines = [];
  const labels = [];
  const beatEvery = steps / 4; // every step count (4, 8, 12, 16) is 4 beats
  for (const row of rows) {
    const x2 = LEFT + row.bars.length * barWidth;
    for (const s of strings) lines.push({ x1: LEFT, x2, y: row.y + TOP + strings.indexOf(s) * STRING_GAP, string: s });
    for (const s of strings) labels.push({ x: 4, y: row.y + TOP + strings.indexOf(s) * STRING_GAP, text: s, kind: 'string' });
    for (const bar of row.bars) {
      const x = barX(bar);
      barLines.push({ x, y1: row.y + TOP, y2: row.y + TOP + staffHeight, bar });
      labels.push({ x: x + 4, y: row.y + TOP + staffHeight + 18, text: String(bar + 1), kind: 'bar', bar });
      for (let q = beatEvery; q < steps; q += beatEvery) {
        beatLines.push({ x: x + q * stepWidth, y1: row.y + TOP, y2: row.y + TOP + staffHeight });
      }
    }
    barLines.push({ x: x2, y1: row.y + TOP, y2: row.y + TOP + staffHeight, end: true });
  }

  const stepX = (step) => {
    const bar = Math.min(barCount - 1, Math.floor(step / steps));
    return barX(bar) + (step - bar * steps + 0.5) * stepWidth;
  };

  const notes = readNotes(exercise).map((n) => {
    const bar = Math.floor(n.step / steps);
    const row = rowOf(bar);
    const x = stepX(n.step);
    const y = stringY(row, n.string);
    let text = n.dead ? 'x' : String(n.fret);
    if (n.ghost) text = `(${text})`;
    // A hold line shows how long a note rings, within its row.
    const endStep = n.step + n.length - 0.5;
    const endBar = Math.min(rows[row].bars.at(-1), Math.floor(Math.max(n.step, endStep - 0.01) / steps));
    const hold = n.length > 1
      ? { x1: x + 9, x2: Math.min(stepX(Math.min(endStep, (endBar + 1) * steps - 0.5)), barX(endBar) + barWidth) - 2 }
      : null;
    const mark = Object.keys(MARK_TEXT).filter((k) => n[k]).map((k) => MARK_TEXT[k]).join('');
    return { x, y, row, bar, step: n.step, text, ghost: !!n.ghost, accent: !!n.accent, dead: !!n.dead, hold, mark, markY: rows[row].y + 12 };
  });

  return {
    width,
    height: rows.length * rowHeight + (rows.length - 1) * ROW_GAP,
    rowHeight,
    rows,
    strings,
    lines,
    barLines,
    beatLines,
    labels,
    notes,
    steps,
    totalSteps: barCount * steps,
    stepWidth,
    barWidth,
    // The playhead (step may be fractional): { x, y1, y2 } in its row.
    playhead(step) {
      const s = Math.max(0, Math.min(barCount * steps - 0.001, step));
      const bar = Math.floor(s / steps);
      const row = rows[rowOf(bar)];
      return { x: barX(bar) + (s - bar * steps) * stepWidth, y1: row.y + TOP - 16, y2: row.y + TOP + staffHeight + 8, row: rowOf(bar) };
    },
    // The box of bars from..to (inclusive), one box per row they touch.
    barBoxes(from, to) {
      const boxes = [];
      for (const row of rows) {
        const inRow = row.bars.filter((b) => b >= from && b <= to);
        if (!inRow.length) continue;
        boxes.push({ x: barX(inRow[0]), width: inRow.length * barWidth, y: row.y + TOP - 18, height: staffHeight + 30 });
      }
      return boxes;
    },
  };
}

// Plain-text tab (for "Copy as text"), one row of bars per line group.
export function tabText(exercise) {
  const steps = exercise.steps ?? 16;
  const strings = [...TUNINGS[exercise.strings] ?? TUNINGS[4]].reverse();
  const cells = strings.map(() => []);
  exercise.bars.forEach((bar) => {
    for (const row of cells) row.push('|');
    barTokens(bar).forEach((token) => {
      const parts = token === '-' || token === '.' ? [] : token.split('+');
      const width = Math.max(2, ...parts.map((p) => p.replace(/^[BEADG]/, '').replace(/[\^ghpsTP]/g, '').length + 1));
      strings.forEach((s, i) => {
        const part = parts.find((p) => p[0] === s);
        const text = part ? part.slice(1).replace(/[\^ghpsTP]/g, '') : '';
        cells[i].push(text.padEnd(width, '-'));
      });
    });
  });
  return strings.map((s, i) => `${s}${cells[i].join('')}|`).join('\n');
}
