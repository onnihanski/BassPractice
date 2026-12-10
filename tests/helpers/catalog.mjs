// Loads the real catalogue and the ids that exercises may refer to, for the tests.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCatalog } from '../../js/catalog.js';
import { GROOVES } from '../../vendor/bassfxgen/js/drum-synth.js';
import { RHYTHM_PATTERNS } from '../../vendor/bassfxgen/js/practice-tempo.js';
import { PEDALS } from '../../vendor/bassfxgen/js/pedals.js';

export const root = new URL('../..', import.meta.url).pathname;
export const readJson = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));

export function realCatalog() {
  const { tracks } = readJson('data/tracks.json');
  return buildCatalog(tracks, tracks.map((t) => readJson(`data/lessons/${t.id}.json`)));
}

export function knownIds() {
  const styles = readJson('vendor/bassfxgen/data/styles.json');
  return {
    tracks: readJson('data/tracks.json').tracks.map((t) => t.id),
    grooves: GROOVES.map((g) => g.id),
    rhythms: RHYTHM_PATTERNS,
    genres: styles.genres.map((g) => g.id),
    learn: Object.keys(readJson('vendor/bassfxgen/data/learn.json').categories),
    pedals: Object.values(PEDALS).filter((p) => p.instrument === 'bass').map((p) => p.id),
  };
}
