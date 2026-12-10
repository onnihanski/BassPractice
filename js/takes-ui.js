// The Takes view: list, download, delete, A/B compare of two takes, and recording settings.
import { takes, removeTake, formatDuration, currentOffset, setOffset } from './takes.js';
import { matchGains, blindOrder } from '../vendor/bassfxgen/js/ab-compare.js';
import { readJson, writeJson } from './store.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text !== undefined ? { textContent: text } : {});
let picked = [];
let blind = null; // { 1: 'A' | 'B', 2: ... }
let playing = null;

function pair() {
  return picked.map((id) => takes.find((t) => t.id === id)).filter(Boolean);
}

export function renderTakes() {
  picked = picked.filter((id) => takes.some((t) => t.id === id));
  $('takes-empty').hidden = takes.length > 0;
  $('take-list').replaceChildren(...takes.map((take) => {
    const li = el('li', 'take');
    const pick = el('input');
    pick.type = 'checkbox';
    pick.checked = picked.includes(take.id);
    pick.setAttribute('aria-label', `Compare ${take.title} take`);
    pick.addEventListener('change', () => {
      picked = pick.checked ? [...picked, take.id].slice(-2) : picked.filter((id) => id !== take.id);
      blind = null;
      renderTakes();
    });
    const info = el('div', 'take-info');
    info.append(
      el('b', '', take.title),
      el('span', 'muted small', `${take.bpm} BPM · ${take.when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · ${formatDuration(take.seconds)}`),
    );
    const audio = el('audio');
    audio.controls = true;
    audio.preload = 'none';
    audio.src = take.url;
    const dl = el('a', 'small', 'Download');
    dl.href = take.url;
    dl.download = take.name;
    const del = el('button', 'small', 'Delete');
    del.type = 'button';
    del.addEventListener('click', () => removeTake(take.id));
    li.append(pick, info, audio, dl, del);
    return li;
  }));
  const [a, b] = pair();
  $('ab-card').hidden = !(a && b);
  if (a && b) {
    const name = (t) => `${t.title}, ${t.bpm} BPM, ${t.when.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
    $('ab-blind').checked = !!blind;
    $('ab-reveal').hidden = !blind;
    $('ab-a').textContent = blind ? 'Play 1' : 'Play A';
    $('ab-b').textContent = blind ? 'Play 2' : 'Play B';
    $('ab-note').textContent = blind ? 'Which one do you like better?' : `A: ${name(a)} · B: ${name(b)}`;
  }
}

function playSide(button) {
  const [a, b] = pair();
  if (!a || !b) return;
  const side = blind ? blind[button] : (button === 1 ? 'A' : 'B');
  const take = side === 'A' ? a : b;
  const gains = matchGains(a.level, b.level);
  const top = Math.max(gains.a, gains.b);
  playing?.pause();
  playing = new Audio(take.url);
  playing.volume = (side === 'A' ? gains.a : gains.b) / top;
  playing.play().catch(() => {});
}

function fillDevices() {
  navigator.mediaDevices?.enumerateDevices?.().then((devices) => {
    const inputs = devices.filter((d) => d.kind === 'audioinput' && d.deviceId);
    const keep = readJson('settings', {}).inputDevice ?? '';
    $('input-device').replaceChildren(new Option('Default input', ''), ...inputs.map((d, i) => new Option(d.label || `Input ${i + 1}`, d.deviceId)));
    $('input-device').value = [...$('input-device').options].some((o) => o.value === keep) ? keep : '';
  }).catch(() => {});
}

function showOffset() {
  const typed = readJson('settings', {}).takeOffsetMs;
  $('take-offset').value = Number.isFinite(typed) ? typed : '';
  const { ms, from } = currentOffset(null);
  $('offset-note').textContent = from === 'set here' ? `Using ${ms} ms.` : 'Empty: the browser estimates it when you record. Typing a value replaces the estimate.';
}

export function initTakes() {
  $('ab-a').addEventListener('click', () => playSide(1));
  $('ab-b').addEventListener('click', () => playSide(2));
  $('ab-blind').addEventListener('change', (e) => { blind = e.target.checked ? blindOrder(Math.random()) : null; renderTakes(); });
  $('ab-reveal').addEventListener('click', () => {
    $('ab-note').textContent = `1 was ${blind[1]}, 2 was ${blind[2]}.`;
    $('ab-reveal').hidden = true;
  });
  $('input-device').addEventListener('focus', fillDevices);
  $('input-device').addEventListener('change', (e) => writeJson('settings', { ...readJson('settings', {}), inputDevice: e.target.value || undefined }));
  $('take-offset').addEventListener('change', (e) => { setOffset(e.target.value === '' ? NaN : Number(e.target.value)); showOffset(); });
  document.addEventListener('bp-takes', renderTakes);
  fillDevices();
  showOffset();
  renderTakes();
}
