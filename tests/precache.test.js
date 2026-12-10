// The offline copy stores exactly the files in precache.json. A file the app
// loads but the list forgets works online and breaks only offline, so these
// checks keep the list complete.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const { files } = JSON.parse(readFileSync(join(root, 'precache.json'), 'utf8'));

function walk(dir) {
  if (!existsSync(join(root, dir))) return [];
  return readdirSync(join(root, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
  });
}

// What the app needs offline: every page, its scripts, styles, data, icons and the copied
// BassFXGen files (not SOURCE.json, which only the tests read).
function appFiles() {
  const pages = readdirSync(root).filter((name) => name.endsWith('.html'));
  const folders = ['js', 'css', 'data', 'icons', 'vendor'].flatMap(walk)
    .filter((path) => !path.endsWith('/SOURCE.json'));
  const extra = ['manifest.webmanifest'].filter((f) => existsSync(join(root, f)));
  return [...pages, ...folders, ...extra];
}

test('precache.json lists every file the app needs offline', () => {
  const missing = appFiles().filter((file) => !files.includes(file));
  assert.deepEqual(missing, [], 'add these to precache.json');
});

test('precache.json lists only files that exist', () => {
  const gone = files.filter((file) => file !== './' && !existsSync(join(root, file)));
  assert.deepEqual(gone, [], 'remove these from precache.json');
});

test('precache.json has no duplicates', () => {
  assert.equal(new Set(files).size, files.length);
});
