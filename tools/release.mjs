// Makes the copy of the site that goes online: node tools/release.mjs <new folder>. tools/deploy.ps1 runs it.
// Every script and style sheet gets a fingerprint of its content in its name (js/town.3f9a1c22d0.js) and the pages point at those names. So a browser may keep
// such a file for good, and a page can only ever load the files it was published with. The project folder itself is left alone and still runs as it is.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), out = process.argv[2], names = new Map(); if (!out) throw Error('Which folder?');
const put = (name, data) => { mkdirSync(dirname(join(out, name)), { recursive: true }); writeFileSync(join(out, name), data); };
function named(name) {
  if (!names.has(name)) { const data = readFileSync(join(root, name)), to = name.replace(/\.\w+$/, end => '.' + createHash('sha256').update(data).digest('hex').slice(0, 10) + end); names.set(name, to); put(to, data); }
  return names.get(name);
}
const pages = readdirSync(root).filter(f => f.endsWith('.html'));
for (const page of pages) put(page, readFileSync(join(root, page), 'utf8').replace(/\b(src|href)="((?:js\/)?[\w/]+\.(?:js|css))"/g, (_, at, name) => `${at}="${named(name)}"`));
put('release.txt', [...names.values()].join('\n') + '\n');   // what these pages use, so that a later deploy knows what may go
console.log(`${pages.length} pages, ${names.size} scripts and style sheets`);
