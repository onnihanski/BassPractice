// Plays an exercise with Web Audio: count-in, demo bass and drums, pass after pass.
// Each pass is rendered just before it is due, so tempo (and the speed trainer)
// can change between passes. Timing is on the AudioContext clock.
import { nextEntry, positionAt } from './schedule.js';

const LOOKAHEAD = 1.2; // seconds of audio scheduled ahead
const TICK_MS = 60;

// options.nextPass(index, timeline) → { bpm, from, to, countIn } or null to stop after the last.
// options.render(pass, sampleRate) → { demo, drums, countIn } (Float32Arrays; countIn may be null).
// options.onPass(entry) is called when a pass is scheduled.
export function createPlayer({ nextPass, render, onPass, onStop }) {
  let ctx = null;
  let master = null;
  const gains = {};
  let timeline = [];
  let sources = [];
  let timer = null;
  let stepsPerBar = 16;
  let finished = false;
  const levels = { demo: 0.9, drums: 0.8, count: 0.8, master: 1 };

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = levels.master;
    master.connect(ctx.destination);
    for (const name of ['demo', 'drums', 'count']) {
      gains[name] = ctx.createGain();
      gains[name].gain.value = levels[name];
      gains[name].connect(master);
    }
    return ctx;
  }

  function play(samples, bus, when) {
    if (!samples?.length) return;
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(samples, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(gains[bus]);
    src.start(when);
    sources.push(src);
    src.onended = () => { sources = sources.filter((s) => s !== src); };
  }

  function schedule() {
    if (!ctx || finished) return;
    while (!timeline.length || timeline.at(-1).end - ctx.currentTime < LOOKAHEAD) {
      const pass = nextPass(timeline.length, timeline);
      if (!pass) {
        finished = true;
        break;
      }
      const entry = nextEntry(timeline, pass, ctx.currentTime + 0.12);
      const audio = render(pass, ctx.sampleRate);
      if (pass.countIn) play(audio.countIn, 'count', entry.start);
      play(audio.demo, 'demo', entry.countIn);
      play(audio.drums, 'drums', entry.countIn);
      timeline.push(entry);
      onPass?.(entry);
    }
  }

  function tick() {
    schedule();
    if (finished && timeline.length && ctx.currentTime > timeline.at(-1).end + 0.05) stop();
  }

  async function start(exerciseStepsPerBar) {
    ensureContext();
    if (ctx.state !== 'running') await ctx.resume();
    stop(true);
    stepsPerBar = exerciseStepsPerBar;
    finished = false;
    timeline = [];
    schedule();
    timer = setInterval(tick, TICK_MS);
  }

  function stop(quiet = false) {
    if (timer) clearInterval(timer);
    timer = null;
    for (const s of sources) {
      try { s.stop(); } catch { /* already stopped */ }
    }
    sources = [];
    const wasPlaying = timeline.length > 0 && !quiet;
    const played = timeline;
    timeline = [];
    if (wasPlaying) onStop?.(played, ctx?.currentTime ?? 0);
  }

  // The time the listener hears now (output latency taken off), on the AudioContext clock.
  function heardTime() {
    if (!ctx) return 0;
    return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  }

  return {
    start,
    stop,
    get playing() { return timer !== null; },
    get context() { return ctx; },
    get output() { return master; },
    get timeline() { return timeline; },
    ensureContext,
    position() {
      return timer ? positionAt(timeline, heardTime(), stepsPerBar) : null;
    },
    // Connects the drums and count-in (what you play along to) to `node` as well.
    tapBacking(node) {
      ensureContext();
      gains.drums.connect(node);
      gains.count.connect(node);
    },
    untapBacking(node) {
      try { gains.drums.disconnect(node); gains.count.disconnect(node); } catch { /* not connected */ }
    },
    setLevel(name, value) {
      levels[name] = value;
      const node = name === 'master' ? master : gains[name];
      if (node) node.gain.setTargetAtTime(value, ctx.currentTime, 0.02);
    },
  };
}
