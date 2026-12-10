// vendor/bassfxgen/ holds files copied unchanged from BassFXGen. An edit here
// would split the two apps quietly, so the copies must match SOURCE.json, and
// every file they import must be copied too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, normalize } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const vendor = join(root, 'vendor/bassfxgen');
const source = JSON.parse(readFileSync(join(vendor, 'SOURCE.json'), 'utf8'));
const { files } = JSON.parse(readFileSync(join(root, 'scripts/vendor-files.json'), 'utf8'));

function walk(dir) {
  return readdirSync(join(vendor, dir)).flatMap((name) => {
    const path = dir ? `${dir}/${name}` : name;
    return statSync(join(vendor, path)).isDirectory() ? walk(path) : [path];
  });
}

test('the copied files are exactly the listed ones', () => {
  const present = walk('').filter((f) => f !== 'SOURCE.json').sort();
  assert.deepEqual(present, [...files].sort());
  assert.deepEqual(Object.keys(source.files).sort(), [...files].sort());
});

test('no copied file was edited here (change it in BassFXGen and copy again)', () => {
  for (const file of files) {
    const hash = createHash('sha256').update(readFileSync(join(vendor, file))).digest('hex');
    assert.equal(hash, source.files[file], `${file} differs from BassFXGen ${source.commit.slice(0, 7)}`);
  }
});

test('every import of a copied file is copied too', () => {
  for (const file of files.filter((f) => f.endsWith('.js'))) {
    const text = readFileSync(join(vendor, file), 'utf8');
    for (const [, spec] of text.matchAll(/from '(\.[^']+)'/g)) {
      const target = normalize(join(dirname(file), spec));
      assert.ok(files.includes(target), `${file} imports ${spec}, which is not in scripts/vendor-files.json`);
    }
  }
});
