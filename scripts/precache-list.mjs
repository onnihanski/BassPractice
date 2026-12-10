// Prints the file list for precache.json (run after adding or removing files):
//   node scripts/precache-list.mjs > precache.json
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const walk = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)).flatMap((name) => {
  const path = `${dir}/${name}`;
  return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
}) : []);
const pages = readdirSync(root).filter((name) => name.endsWith('.html'));
const files = ['./', ...pages, ...['js', 'css', 'data', 'icons', 'vendor'].flatMap(walk).filter((p) => !p.endsWith('/SOURCE.json')),
  ...['manifest.webmanifest'].filter((f) => existsSync(join(root, f)))].sort((a, b) => (a === './' ? -1 : b === './' ? 1 : a.localeCompare(b)));
console.log(JSON.stringify({ files }, null, 2));
