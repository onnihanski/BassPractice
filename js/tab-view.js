// Draws a tab layout (js/tab-layout.js) as SVG and moves the playhead and loop box.
import { layoutTab } from './tab-layout.js';

const NS = 'http://www.w3.org/2000/svg';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Draws `exercise` into `host` (a block element) and redraws when it is resized.
// Returns { setPlayhead(step | null), setLoop(from, to) | setLoop(null), destroy() }.
// options.onBar(barIndex, event): a bar number was clicked.
export function mountTab(host, exercise, { onBar } = {}) {
  let layout = null;
  let playStep = null;
  let loop = null;
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('tab-svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Tab of ${exercise.title}, ${exercise.bars.length} bars`);
  host.replaceChildren(svg);

  function draw() {
    const width = Math.round(host.clientWidth);
    if (!width) return;
    layout = layoutTab(exercise, width);
    let out = '<g class="loop-boxes"></g>';
    for (const l of layout.lines) out += `<line class="t-string" x1="${l.x1}" x2="${l.x2}" y1="${l.y}" y2="${l.y}"/>`;
    for (const l of layout.beatLines) out += `<line class="t-beat" x1="${l.x}" x2="${l.x}" y1="${l.y1}" y2="${l.y2}"/>`;
    for (const l of layout.barLines) out += `<line class="t-bar${l.end ? ' end' : ''}" x1="${l.x}" x2="${l.x}" y1="${l.y1}" y2="${l.y2}"/>`;
    for (const l of layout.labels) {
      out += l.kind === 'bar'
        ? `<text class="t-barno" data-bar="${l.bar}" x="${l.x}" y="${l.y}">${esc(l.text)}</text>`
        : `<text class="t-name" x="${l.x}" y="${l.y + 4}">${esc(l.text)}</text>`;
    }
    for (const n of layout.notes) {
      if (n.hold) out += `<line class="t-hold" x1="${n.hold.x1}" x2="${n.hold.x2}" y1="${n.y}" y2="${n.y}"/>`;
    }
    for (const n of layout.notes) {
      const w = Math.max(16, n.text.length * 8 + 6);
      const cls = ['t-note', n.ghost && 'ghost', n.dead && 'dead', n.accent && 'accent'].filter(Boolean).join(' ');
      out += `<g class="${cls}" data-step="${n.step}"><rect x="${n.x - w / 2}" y="${n.y - 10}" width="${w}" height="20" rx="4"/>`
        + `<text x="${n.x}" y="${n.y + 5}">${esc(n.text)}</text></g>`;
      if (n.accent) out += `<text class="t-mark accent" x="${n.x}" y="${n.markY}">&gt;</text>`;
      if (n.mark) out += `<text class="t-mark" x="${n.x}" y="${n.markY + (n.accent ? -11 : 0)}">${esc(n.mark)}</text>`;
    }
    out += '<g class="playhead" visibility="hidden"><rect class="ph-step"/><line class="ph-line"/></g>';
    svg.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
    svg.setAttribute('width', layout.width);
    svg.setAttribute('height', layout.height);
    svg.innerHTML = out;
    drawLoop();
    drawPlayhead();
  }

  function drawLoop() {
    const g = svg.querySelector('.loop-boxes');
    if (!g || !layout) return;
    g.innerHTML = loop
      ? layout.barBoxes(loop[0], loop[1]).map((b) => `<rect class="loop-box" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="6"/>`).join('')
      : '';
  }

  function drawPlayhead() {
    const g = svg.querySelector('.playhead');
    if (!g || !layout) return;
    if (playStep === null) return g.setAttribute('visibility', 'hidden');
    const p = layout.playhead(playStep);
    const cur = Math.floor(playStep);
    const box = layout.playhead(cur);
    g.setAttribute('visibility', 'visible');
    const line = g.querySelector('.ph-line');
    line.setAttribute('x1', p.x); line.setAttribute('x2', p.x);
    line.setAttribute('y1', p.y1); line.setAttribute('y2', p.y2);
    const rect = g.querySelector('.ph-step');
    rect.setAttribute('x', box.x); rect.setAttribute('width', layout.stepWidth);
    rect.setAttribute('y', box.y1); rect.setAttribute('height', box.y2 - box.y1);
    for (const n of svg.querySelectorAll('.t-note.now')) n.classList.remove('now');
    for (const n of svg.querySelectorAll(`.t-note[data-step="${cur}"]`)) n.classList.add('now');
  }

  svg.addEventListener('click', (e) => {
    const bar = e.target.closest?.('[data-bar]')?.dataset.bar;
    if (bar !== undefined && onBar) onBar(Number(bar), e);
  });

  const resize = new ResizeObserver(draw);
  resize.observe(host);
  draw();

  return {
    setPlayhead(step) { playStep = step; drawPlayhead(); },
    setLoop(from, to) { loop = from === null || from === undefined ? null : [from, to ?? from]; drawLoop(); },
    // Scrolls the playhead's row into view inside a scrolling host (phones).
    get layout() { return layout; },
    destroy() { resize.disconnect(); host.replaceChildren(); },
  };
}
