/* Who recorded what: writes credits.html and prints the README's table, from the lists of source files that fx.mjs and render.mjs keep for every sound they make.
   node credits.mjs   (SOUND_TMP as for the other two) */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { TMP } from './dsp.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..'), CLIPS = JSON.parse(readFileSync(path.join(here, 'clips.json'), 'utf8')), esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const ZERO = ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'], G = 'https://github.com/sfzinstruments/';
const PACKS = {
  'karoryfer.black-and-green-guitars': ['Black And Green Guitars (Gretsch electric guitar)', 'Karoryfer Samples', G + 'karoryfer.black-and-green-guitars', ZERO], 'karoryfer.shinyguitar': ['Shinyguitar (electric guitar)', 'Karoryfer Samples', G + 'karoryfer.shinyguitar', ZERO], 'karoryfer.growlybass': ['Growlybass (bass guitar)', 'Karoryfer Samples', G + 'karoryfer.growlybass', ZERO],
  'karoryfer.pastabass': ['Pastabass (bass guitar)', 'Karoryfer Samples', G + 'karoryfer.pastabass', ZERO], 'karoryfer.big-rusty-drums': ['Big Rusty Drums (drum kit)', 'Karoryfer Samples', G + 'karoryfer.big-rusty-drums', ZERO], virtuosity_drums: ['Virtuosity Drums (drum kit)', 'Versilian Studios and Karoryfer Samples', G + 'virtuosity_drums', ZERO],
  'dsmolken.double-bass': ['Double bass', 'D. Smolken', G + 'dsmolken.double-bass', ZERO], hungarian_zither: ['Hungarian zither', 'SFZ Instruments', G + 'hungarian_zither', ZERO], ganjo: ['Ganjo (banjo guitar)', 'itsclipping', G + 'ganjo', ZERO], Osiris_Piano: ['Osiris Piano (grand piano)', 'Versilian Studios and Karoryfer Samples', G + 'Osiris_Piano', ZERO],
  'jlearman.jRhodes3c': ['Rhodes samples based on jRhodes3d by Jeffrey Learman', 'Jeffrey Learman', G + 'jlearman.jRhodes3c', ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/']], VCSL: ['Versilian Community Sample Library', 'Versilian Studios', 'https://github.com/sgossner/VCSL', ZERO], 'VSCO-2-CE': ['VSCO 2 Community Edition (orchestra)', 'Versilian Studios', 'https://github.com/sgossner/VSCO-2-CE', ZERO],
  'freepats-guitar': ['Spanish classical guitar', 'FreePats project', 'https://freepats.zenvoid.org/', ZERO], 'freepats-ukulele': ['Ukulele', 'FreePats project', 'https://freepats.zenvoid.org/', ZERO], 'freepats-accordion': ['Accordion', 'FreePats project', 'https://freepats.zenvoid.org/', ZERO]
};
const packs = new Map(), clips = new Map(); for (const f of readdirSync(path.join(TMP, 'credits'))) { const where = f.replace(/\.json$/, '').split('-').pop(); for (const p of JSON.parse(readFileSync(path.join(TMP, 'credits', f), 'utf8'))) { const k = p.split(/[\\/]/)[0], id = path.basename(p, '.wav'), m = k === 'fsd50k' ? clips : packs, key = k === 'fsd50k' ? id : k; if (!m.has(key)) m.set(key, new Set()); m.get(key).add(where); } }
for (const k of packs.keys()) if (!PACKS[k]) throw Error('no credit written for ' + k); for (const k of clips.keys()) if (!CLIPS[k]) throw Error('no credit known for clip ' + k);
const list = [...clips.keys()].map(id => ({ id, lic: CLIPS[id][0], by: CLIPS[id][1], title: CLIPS[id][2], url: 'https://freesound.org/s/' + id.slice(1) + '/' })).sort((a, b) => a.by.localeCompare(b.by) || a.title.localeCompare(b.title)), by = list.filter(c => c.lic === 'BY'), free = list.filter(c => c.lic !== 'BY'), a = (u, t) => `<a href="${esc(u)}" rel="noopener">${esc(t)}</a>`, BY3 = 'https://creativecommons.org/licenses/by/3.0/', used = Object.keys(PACKS).filter(k => packs.has(k));
const row = c => `<li>${a(c.url, c.title)} by ${esc(c.by)}</li>`;
writeFileSync(path.join(root, 'credits.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Sound credits - Send It</title>
<meta name="description" content="The people whose recordings are in Send It.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#1d1438">
<link rel="icon" href="img/icon.svg" type="image/svg+xml">
<style>
body { max-width: 760px; margin: 0 auto; padding: 24px 20px 60px; background: #1d1438; color: #fff; font: 17px/1.5 system-ui, sans-serif; }
h1, h2 { font-weight: 800; line-height: 1.1; } h1 { font-size: 38px; margin: 18px 0; } h2 { font-size: 23px; margin: 36px 0 10px; } a { color: #ffd23f; } ul { padding-left: 20px; } li { margin: 5px 0; overflow-wrap: anywhere; } summary { cursor: pointer; }
</style>
</head>
<body>
<a href="./">Back to Send It</a>
<h1>Sound credits</h1>
<p>The music was written for these games and is played on recordings of real instruments. Most effects are recordings of the real thing. All of them were cut, cleaned up, layered and mixed for the games. Thank you to everyone who recorded them.</p>
<h2>Instruments</h2>
<ul>
${used.map(k => `<li>${a(PACKS[k][2], PACKS[k][0])}${PACKS[k][0].includes(PACKS[k][1]) ? '' : ', ' + esc(PACKS[k][1])}. ${a(PACKS[k][3][1], PACKS[k][3][0])}</li>`).join('\n')}
</ul>
<h2>Recordings under Creative Commons Attribution 3.0</h2>
<p>${a(BY3, 'CC BY 3.0')}. From Freesound, by way of the ${a('https://zenodo.org/records/4060432', 'FSD50K')} collection (${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}) by Eduardo Fonseca, Xavier Favory, Jordi Pons, Frederic Font and Xavier Serra. Changed: cut, cleaned up and mixed with other sounds.</p>
<ul>
${by.map(row).join('\n')}
</ul>
<h2>Recordings given to everyone</h2>
<details><summary>${free.length} more recordings, ${a(ZERO[1], 'CC0 1.0')}, from the same collection</summary>
<ul>
${free.map(row).join('\n')}
</ul></details>
</body>
</html>
`);
console.log('instruments: ' + used.join(', ')); console.log(`clips: ${by.length} CC BY, ${free.length} CC0`); console.log(used.map(k => `| ${PACKS[k][0]} | ${PACKS[k][1]} | ${PACKS[k][3][0]} | ${[...packs.get(k)].sort().join(', ')} |`).join('\n')); console.log(by.map(c => `| ${c.title.replace(/\|/g, '/')} | ${c.by} | CC BY 3.0 | ${[...clips.get(c.id)].sort().join(', ')} |`).join('\n'));
