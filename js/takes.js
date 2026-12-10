// Recording takes: your input (a microphone, or the pedal's USB audio) while the
// player plays drums, lined up by the latency offset, saved as WAV. The worklet,
// WAV encoding and alignment are BassFXGen's (vendor/bassfxgen/js/take-recorder*.js).
import { joinChunks, encodeWav, formatDuration, MAX_TAKE_SECONDS, alignAndMix, chooseOffset } from '../vendor/bassfxgen/js/take-recorder.js';
import { rms } from '../vendor/bassfxgen/js/ab-compare.js';
import { readJson, writeJson } from './store.js';

export const takes = []; // newest first: { id, url, name, seconds, bpm, exerciseId, title, when, level }
let nextId = 1;
let workletReady = null;
let current = null;

const settings = () => readJson('settings', {}) ?? {};

// The offset to line up input and drums: typed in the Takes view, else the browser's estimate.
export function currentOffset(ctx, stream = null) {
  const typed = settings().takeOffsetMs;
  const track = stream?.getAudioTracks?.()[0];
  const inputLatency = track?.getSettings?.().latency ?? 0;
  const estimate = ctx ? ((ctx.outputLatency || ctx.baseLatency || 0) + inputLatency) * 1000 : null;
  return chooseOffset({ manualMs: Number.isFinite(typed) ? typed : null, estimateMs: estimate });
}

export function setOffset(ms) {
  writeJson('settings', { ...settings(), takeOffsetMs: Number.isFinite(ms) && ms >= 0 ? ms : undefined });
}

export function takeName(date, { title, bpm }) {
  const pad = (n) => String(n).padStart(2, '0');
  const slug = String(title ?? '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
  return ['basspractice', stamp, slug, bpm ? `${bpm}bpm` : ''].filter(Boolean).join('-') + '.wav';
}

export const isRecording = () => current !== null;

// Starts recording. player: js/player.js. info: { exerciseId, title, bpm }.
// Returns '' when it started, else a sentence saying why not.
export async function startTake(player, info) {
  const ctx = player.ensureContext();
  if (ctx.state !== 'running') await ctx.resume();
  if (!ctx.audioWorklet) return "This browser can't record here (no AudioWorklet).";
  workletReady ??= ctx.audioWorklet.addModule(new URL('../vendor/bassfxgen/js/take-recorder-worklet.js', import.meta.url)).then(() => true, () => false);
  if (!(await workletReady)) return "This browser can't record here (the recorder didn't load).";
  let stream;
  try {
    const device = settings().inputDevice;
    stream = await navigator.mediaDevices.getUserMedia({ audio: {
      deviceId: device ? { ideal: device } : undefined,
      echoCancellation: false, noiseSuppression: false, autoGainControl: false,
    } });
  } catch (err) {
    return err?.name === 'NotAllowedError'
      ? 'The input was not allowed. Allow the microphone or audio interface for this page and try again.'
      : `The input didn't start: ${err?.message ?? err}`;
  }
  const node = new AudioWorkletNode(ctx, 'take-recorder', {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit',
  });
  const mono = () => Object.assign(ctx.createGain(), { channelCount: 1, channelCountMode: 'explicit' });
  const mute = ctx.createGain();
  mute.gain.value = 0;
  node.connect(mute).connect(ctx.destination);
  // Input on channel 0, drums and count-in on channel 1, side by side.
  const source = ctx.createMediaStreamSource(stream);
  const merger = ctx.createChannelMerger(2);
  const inputMono = mono();
  const backing = mono();
  source.connect(inputMono).connect(merger, 0, 0);
  backing.connect(merger, 0, 1);
  merger.connect(node);
  player.tapBacking(backing);
  const take = { ...info, ctx, node, mute, source, merger, inputMono, backing, stream, chunks: [], offset: currentOffset(ctx, stream), player };
  take.done = new Promise((resolve) => {
    node.port.onmessage = (event) => {
      if (event.data.chunk) take.chunks.push(event.data.chunk);
      if (event.data.done) resolve(finish(take));
    };
  });
  node.port.postMessage('start');
  take.timer = setTimeout(() => stopTake(), MAX_TAKE_SECONDS * 1000);
  current = take;
  return '';
}

// Stops recording; resolves to the new take (or null).
export function stopTake() {
  const take = current;
  if (!take) return Promise.resolve(null);
  current = null;
  clearTimeout(take.timer);
  take.node.port.postMessage('stop');
  take.stream.getTracks().forEach((t) => t.stop());
  return take.done;
}

function finish(take) {
  take.player.untapBacking(take.backing);
  for (const n of [take.node, take.mute, take.merger, take.inputMono, take.backing, take.source]) n.disconnect();
  const sr = take.ctx.sampleRate;
  const [input, backing] = joinChunks(take.chunks, 2);
  const channels = alignAndMix(input, backing, (take.offset.ms / 1000) * sr, { drumGain: 0.55 });
  if (channels[0].length < sr * 0.5) return null;
  const url = URL.createObjectURL(new Blob([encodeWav(channels, sr)], { type: 'audio/wav' }));
  const when = new Date();
  const saved = {
    id: nextId++, url, name: takeName(when, take), seconds: channels[0].length / sr,
    bpm: take.bpm, exerciseId: take.exerciseId, title: take.title, when, level: rms([channels[0]]),
    offset: take.offset,
  };
  takes.unshift(saved);
  document.dispatchEvent(new CustomEvent('bp-takes'));
  return saved;
}

export function removeTake(id) {
  const i = takes.findIndex((t) => t.id === id);
  if (i < 0) return;
  URL.revokeObjectURL(takes[i].url);
  takes.splice(i, 1);
  document.dispatchEvent(new CustomEvent('bp-takes'));
}

export { formatDuration };
