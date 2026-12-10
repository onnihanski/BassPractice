// Copies the BassFXGen files that BassPractice uses into vendor/bassfxgen/,
// unchanged, and writes vendor/bassfxgen/SOURCE.json with the commit they came
// from and a SHA-256 of each file. tests/vendor.test.js fails if a copied file
// is edited here: change it in BassFXGen and copy again.
//
// Usage: node scripts/vendor-bassfxgen.mjs <path to a BassFXGen checkout>
// The checkout should be at a merged commit of main (or a tag), with no local changes.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';

const source = process.argv[2];
if (!source) {
  console.error('Usage: node scripts/vendor-bassfxgen.mjs <path to a BassFXGen checkout>');
  process.exit(1);
}
const root = new URL('..', import.meta.url).pathname;
const { files } = JSON.parse(readFileSync(join(root, 'scripts/vendor-files.json'), 'utf8'));
const git = (...args) => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8' }).trim();

if (git('status', '--porcelain', '--', ...files)) {
  console.error('The BassFXGen checkout has local changes in these files: commit or stash them first.');
  process.exit(1);
}
const commit = git('rev-parse', 'HEAD');
const target = join(root, 'vendor/bassfxgen');
rmSync(target, { recursive: true, force: true });

const hashes = {};
for (const file of files) {
  const to = join(target, file);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(join(source, file), to);
  hashes[file] = createHash('sha256').update(readFileSync(to)).digest('hex');
}
writeFileSync(join(target, 'SOURCE.json'), `${JSON.stringify({
  repo: 'https://github.com/onnihanski/BassFXGen',
  commit,
  licence: 'MIT, Copyright (c) 2026 Onni Hanski',
  files: hashes,
}, null, 2)}\n`);
console.log(`Copied ${files.length} files from BassFXGen ${commit.slice(0, 7)}.`);
