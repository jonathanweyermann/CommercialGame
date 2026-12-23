// Builds js/courses.js: the shapes of real places, for the games to ride on.
//   node tools/courses.mjs            (about fifteen minutes; it reads public map services slowly on purpose)
// Paths come from OpenStreetMap ways (ODbL, "(c) OpenStreetMap contributors"); heights are USGS 3DEP 10 m (public domain) through opentopodata.org.
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const sleep = ms => new Promise(r => setTimeout(r, ms)), UA = { 'user-agent': 'terrain-profile-script/1.0' };
const cache = join(tmpdir(), 'send-it-courses'); mkdirSync(cache, { recursive: true });
async function keep(name, make) { const f = join(cache, name + '.json'); if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8')); const v = await make(); writeFileSync(f, JSON.stringify(v)); return v; }

// step: metres between samples. sides: how far left (-) and right (+) of the path the ground is measured. A way id may be given as [id, id, ...] per leg;
// legs that do not touch are joined with a smooth blend.
// A leg can also be { name, find: [south, west, north, east], want: metres, tag, match }: the longest continuous line of ways with that tag inside the box.
const ski = (name, ...find) => ({ name, find, want: 4600, tag: '["piste:type"="downhill"]["area"!="yes"]', down: true }), road = (name, match, want, ...find) => ({ name, find, want, tag: `["highway"]["name"~"${match}"]` });
const PLACES = {
  summit: { step: 25, sides: [-160, -90, -50, -25, 0, 25, 50, 90, 160], legs: [
    ski('Whitefish, Montana', 48.46, -114.40, 48.51, -114.32), ski('Breckenridge, Colorado', 39.44, -106.12, 39.50, -106.03), ski('Vail, Colorado', 39.59, -106.42, 39.66, -106.30), ski('Snowmass, Colorado', 39.15, -107.00, 39.22, -106.90),
    ski('Mammoth, California', 37.61, -119.06, 37.67, -118.99), ski('Telluride, Colorado', 37.89, -107.88, 37.95, -107.80), ski('Crystal Mountain, Washington', 46.91, -121.53, 46.96, -121.45), ski('Snowbird, Utah', 40.55, -111.69, 40.60, -111.60),
    ski('Big Sky, Montana', 45.24, -111.48, 45.32, -111.36), Object.assign([1287848189, 1490029862, 1287532807, 1490029865, 318672145, 318672170, 1287838112, 318672158], { name: 'Jackson Hole, Wyoming' })] },
  slickrock: { step: 20, sides: [-120, -50, -20, 0, 20, 50, 120], legs: [
    Object.assign([142208776, 327508933], { name: 'Slickrock, Utah' }), road('Porcupine Rim, Utah', 'Porcupine Rim|Kokopelli', 11000, 38.54, -109.56, 38.68, -109.34), road('White Rim, Utah', 'White Rim|Shafer', 11000, 38.20, -110.05, 38.52, -109.72)] },
  hills: { step: 20, sides: [-90, -40, 0, 40, 90], legs: [
    Object.assign([8917611, 970235555, 917310152, 1238141408, 917310150, 215848128, 162931668, 8917609, 978912139, 528123633, 32929414, 417314590, 417314587, 514601814, 32929423, 397161355, 942903107, 27028684, 1436638187, 513696870, 27028649, 148899336, 27028650], { name: 'San Francisco, California' }),
    { line: [[37.7893, -122.4405], [37.8045, -122.4436]], name: 'San Francisco, California' },
    { ...road('Mount Washington, New Hampshire', 'Mount Washington Auto Road|Auto Road', 12500, 44.25, -71.32, 44.31, -71.21), flip: true }, { ...road('Pikes Peak, Colorado', 'Pikes Peak H|Pikes Peak T', 17000, 38.82, -105.09, 38.93, -104.98), flip: true }] }
};
const M = (a, b) => Math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * Math.cos(a[0] / 57.2958));
async function way(id) {
  return keep('way-' + id, async () => { await sleep(400); const j = await (await fetch(`https://api.openstreetmap.org/api/0.6/way/${id}/full.json`, { headers: UA })).json(), N = new Map(j.elements.filter(e => e.type === 'node').map(e => [e.id, [e.lat, e.lon]])); return j.elements.find(e => e.type === 'way').nodes.map(n => N.get(n)); });
}
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
async function search(leg) {
  const [a, b, c, d] = leg.find, q = `[out:json][timeout:60];way${leg.tag}(${a},${b},${c},${d});out geom;`;
  const ways = (await keep('find-' + leg.name.replace(/\W+/g, '-'), async () => { for (let k = 0; ; k++) { await sleep(2500); try { const r = await fetch(MIRRORS[k % MIRRORS.length], { signal: AbortSignal.timeout(70000), method: 'POST', headers: { ...UA, 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }); if (!r.ok) throw Error('map search ' + r.status); return await r.json(); } catch (e) { if (k > 10) throw e; await sleep(4000); } } })).elements.filter(e => e.geometry && e.nodes);
  // A graph of all points, then the longest walk through it that never uses a point twice, tried from many places
  const N = new Map(), E = new Map(), link = (p, r) => { if (!E.has(p)) E.set(p, []); E.get(p).push(r); }; for (const w of ways) w.nodes.forEach((n, i) => { const g = w.geometry[i]; N.set(n, [g.lat, g.lon]); if (i) { link(w.nodes[i - 1], n); if (!leg.down) link(n, w.nodes[i - 1]); } });
  let best = [], bl = 0, tries = 0; const long = g => { let l = 0; for (let i = 1; i < g.length; i++) l += M(g[i - 1], g[i]); return l; };
  const starts = [...new Set(ways.flatMap(w => [w.nodes[0], w.nodes.at(-1)]))]; let s = 1; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  while (tries++ < 60000 && bl < leg.want) { let n = starts[tries % starts.length], l = 0; const seen = new Set([n]), walk = [n]; for (;;) { const o = (E.get(n) || []).filter(q => !seen.has(q)); if (!o.length || l > leg.want) break; const q = o[Math.floor(rand() * o.length)]; l += M(N.get(n), N.get(q)); seen.add(q); walk.push(q); n = q; } if (l > bl) { bl = l; best = walk; } }
  const g = best.map(n => N.get(n)); console.log(' ', leg.name, ways.length, 'ways, longest line', Math.round(bl), 'm'); if (!g.length) throw Error('nothing found for ' + leg.name); return g;
}
async function path(leg) {
  if (leg.line) return leg.line; if (leg.want) return search(leg); let out = [];
  for (const id of leg) { let g = await way(id); if (out.length) { const e = out.at(-1); let k = 0, b = 1e9; g.forEach((p, i) => { const m = M(p, e); if (m < b) { b = m; k = i; } }); if (k === g.length - 1) { g = g.reverse(); k = 0; } g = g.slice(k); } out = out.concat(g); }
  return out;
}
function resample(g, step) { const r = [g[0]]; let acc = 0; for (let i = 1; i < g.length; i++) { const l = M(g[i - 1], g[i]); if (!l) continue; let t = step - acc; while (t <= l) { const f = t / l; r.push([g[i - 1][0] + (g[i][0] - g[i - 1][0]) * f, g[i - 1][1] + (g[i][1] - g[i - 1][1]) * f]); t += step; } acc = (acc + l) % step; } return r; }
async function heights(points) {
  const out = [];
  for (let i = 0; i < points.length; i += 100) for (let k = 0; ; k++) {
    await sleep(1150); const body = new URLSearchParams({ locations: points.slice(i, i + 100).map(p => p.map(v => v.toFixed(6)).join(',')).join('|'), interpolation: 'cubic' });
    try { const j = await (await fetch('https://api.opentopodata.org/v1/ned10m', { method: 'POST', headers: UA, body })).json(); if (j.status !== 'OK') throw Error(j.error); out.push(...j.results.map(r => r.elevation)); break; } catch (e) { if (k > 5) throw e; await sleep(4000); }
  }
  return out;
}
const blur = (a, s, n = 3) => { for (let q = 0; q < n; q++) a = a.map((v, i) => { let t = 0, w = 0; for (let j = -s; j <= s; j++) if (i + j >= 0 && i + j < a.length) { t += a[i + j]; w++; } return t / w; }); return a; };

const out = {};
for (const [name, P] of Object.entries(PLACES)) {
  const { step, sides } = P, mid = sides.indexOf(0); let turn = [], y = [], side = [], parts = [];
  for (const [li, leg] of P.legs.entries()) {
    let p = resample(await path(leg), step); if (leg.want) p = p.slice(0, Math.ceil(leg.want / step)); const id = leg.want ? leg.name.replace(/\W+/g, '-') : name + '-' + (leg.line ? 1 : 0);
    if (leg.want) { const [a, b] = (await keep(id + '-ends', () => heights([p[0], p.at(-1)]))); if (name !== 'slickrock' && a < b) p.reverse(); } const n = p.length;
    // Heading along the path, in radians, without jumps
    const xy = p.map(q => [(q[1] - p[0][1]) * 111320 * Math.cos(p[0][0] / 57.2958), (q[0] - p[0][0]) * 111320]);
    const sx = blur(xy.map(q => q[0]), 1, 2), sy = blur(xy.map(q => q[1]), 1, 2); let head = [], last = 0;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let h = Math.atan2(sx[b] - sx[a], sy[b] - sy[a]); if (i) h += Math.round((last - h) / (2 * Math.PI)) * 2 * Math.PI; head.push(last = h); }
    const grid = p.flatMap((q, i) => sides.map(o => [q[0] - Math.sin(head[i]) * o / 111320, q[1] + Math.cos(head[i]) * o / (111320 * Math.cos(q[0] / 57.2958))]));
    const e = await keep(`${id}-heights`, () => heights(grid)), W = sides.length, at = k => blur(p.map((_, i) => e[i * W + k]), 1, 2);
    const cols = sides.map((_, k) => at(k)), c = cols[mid], drop = y.length ? y.at(-1) - c[0] : -c[0];
    if (parts.at(-1)?.name !== leg.name) parts.push({ name: leg.name, at: y.length });
    c.forEach((v, i) => { const e = Math.min(1, (li ? i : 9) / 6, (n - 1 - i) / 6); y.push(v + drop); turn.push(i ? head[i] - head[i - 1] : 0); side.push(cols.map(q => (q[i] - v) * e)); });
  }
  out[name] = { step, sides, parts, y: y.map(v => Math.round(v * 10)), turn: turn.map(v => Math.round(v * 1000)), side: side.map(r => r.map(v => Math.round(v * 5))) };
  console.log(name, y.length * step + ' m long', 'from', Math.max(...y).toFixed(0), 'to', Math.min(...y).toFixed(0));
}
writeFileSync(new URL('../js/courses.js', import.meta.url), `/* Made by tools/courses.mjs: do not edit. Shapes of real places, sampled every "step" metres along a path. y: height in 0.1 m; turn: change of heading in 0.001 rad;
   side: ground height left to right of the path at the distances in "sides", in 0.2 m relative to the path.
   Paths (c) OpenStreetMap contributors, ODbL, openstreetmap.org/copyright. Heights: USGS 3DEP. */
const Courses = ${JSON.stringify(out)};
`);
