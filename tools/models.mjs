// Builds js/models/*.js from the Forma sources in tools/models/*.forma.
//   node tools/models.mjs [name ...]      needs the "forma" command (https://github.com/wrong-nebula/forma) on the PATH
// In a source file, "car__roof = ..." is one piece of the model "car". Forma is Z up with +Y forward; the games are Y up with -Z forward.
// White pieces take the colour the game gives each copy. A piece with "snowy" in its name gets white on the faces that point up.
// Every piece must be watertight (--strict). Smooth normals and soft contact shadows are worked out here, once.
// Lines that start with #@ tell this tool more about the pieces (a * in a name stands for anything):
//   #@kind bark oak__trunk elm__*         what a piece is made of, one of KINDS below (js/real.js draws them). Without it the game judges by colour
//   #@put oak__spray x y z yaw pitch roll size [; ...]   copies of a piece, turned about its own origin. The piece itself is left out
//   #@rough rock__* edge depth scale      cuts a piece into triangles no longer than `edge` and dents it, for rocks and bark
//   #@puff oak 0 0 5                      the leaves of a model take the light as one round crown about this point
//   #@apart                               every model gets a file of its own, js/models/oak.js, so that each game fetches only what it uses. Without it the whole source
//                                         becomes one file, js/models/trees.js. Where two sources have a model of the same name, the file says which: surfpier.js, skatepier.js
//   #@also oak                            this model gets a file of its own as well
//   #@later oak pine                      these go into js/models/<source>later.js instead, for a page that fetches them when it is already running
// Leaves and grass are thin plates (kinds from "spray" on): X is their length and Y their width, and the picture of a twig is laid over them.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { tmpdir, cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
const run = promisify(execFile), here = fileURLToPath(new URL('.', import.meta.url)), src = join(here, 'models'), dst = join(here, '..', 'js', 'models');
mkdirSync(dst, { recursive: true }); const only = process.argv.slice(2);
// Bytes as text: base64 would make the files a third larger, and hide the repeats that compression lives on. js/forge.js turns it back.
const text = a => { let s = ''; for (const b of new Uint8Array(a.buffer)) { let c = b + 35; if (c > 91) c++; if (c > 126) c += 34; s += String.fromCharCode(c); } return s; };
const KINDS = ['auto', 'rock', 'leaf', 'needle', 'bark', 'paint', 'glass', 'cloth', 'skin', 'plaster', 'wood', 'snow', 'metal', 'rubber', 'plain', 'roof', 'spray', 'bough', 'frond', 'tuft', 'scrub', 'fern', 'reed', 'vine'], CARD = 16;

function triangles(buf) { // position triples and the flat colour of one exported piece
  const jl = buf.readUInt32LE(12), j = JSON.parse(buf.subarray(20, 20 + jl)), o = 28 + jl, T = { 5125: Uint32Array, 5123: Uint16Array, 5126: Float32Array }, D = { SCALAR: 1, VEC3: 3 }, out = []; let color = [1, 1, 1];
  const get = id => { const a = j.accessors[id], v = j.bufferViews[a.bufferView], C = T[a.componentType], s = buf.byteOffset + o + (v.byteOffset || 0) + (a.byteOffset || 0); return new C(buf.buffer.slice(s, s + a.count * D[a.type] * C.BYTES_PER_ELEMENT)); };
  for (const n of j.scenes[j.scene ?? 0].nodes) for (const p of j.meshes[j.nodes[n].mesh].primitives) { color = j.materials[p.material].pbrMetallicRoughness.baseColorFactor.slice(0, 3); const P = get(p.attributes.POSITION); for (const i of get(p.indices)) out.push(P[3 * i], P[3 * i + 2], -P[3 * i + 1]); }
  return { tri: out, color };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function normals(tri, crease) { // edges sharper than the crease angle stay sharp
  const n = tri.length / 9, at = new Map(), P = i => tri.slice(i, i + 3), key = i => tri.slice(i, i + 3).map(v => Math.round(v * 5e3)).join(), fn = [], area = [];
  for (let t = 0; t < n; t++) { const a = P(t * 9), c = cross(sub(P(t * 9 + 3), a), sub(P(t * 9 + 6), a)); area.push(Math.hypot(...c)); fn.push(unit(c)); for (let v = 0; v < 3; v++) { const k = key(t * 9 + v * 3); (at.get(k) || at.set(k, []).get(k)).push([t, v]); } }
  const cos = Math.cos(crease * Math.PI / 180), nor = new Array(n * 9);
  for (const list of at.values()) for (const [t, v] of list) { const s = [0, 0, 0]; for (const [u] of list) if (dot(fn[t], fn[u]) >= cos) for (let q = 0; q < 3; q++) s[q] += fn[u][q] * area[u]; const l = unit(s); for (let q = 0; q < 3; q++) nor[t * 9 + v * 3 + q] = l[q]; }
  return { nor, fn };
}
const hash3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise3(x, y, z) { const i = [x, y, z].map(Math.floor), f = [x, y, z].map((v, q) => { const t = v - i[q]; return t * t * (3 - 2 * t); }); let s = 0; for (let c = 0; c < 8; c++) { const o = [c & 1, c >> 1 & 1, c >> 2 & 1]; s += hash3(i[0] + o[0], i[1] + o[1], i[2] + o[2]) * o.reduce((w, b, q) => w * (b ? f[q] : 1 - f[q]), 1); } return s; }
function rough(tri, edge, depth, scale, seed) { // splits the long edges, rounds the corners a little and pushes the surface in and out
  let T = tri; for (let go = 0; go < 9; go++) {
    const out = []; let split = false; for (let t = 0; t < T.length; t += 9) {
      const p = [0, 3, 6].map(k => T.slice(t + k, t + k + 3)), l = [0, 1, 2].map(k => Math.hypot(...sub(p[k], p[(k + 1) % 3]))), long = l.map(v => v > edge), mid = [0, 1, 2].map(k => p[k].map((v, q) => (v + p[(k + 1) % 3][q]) / 2)), n = long.filter(Boolean).length, add = (...c) => out.push(...c.flat());
      if (!n) { add(...p); continue; } split = true; // each edge is judged alone, so that neighbours always agree
      if (n === 3) add(p[0], mid[0], mid[2], mid[0], p[1], mid[1], mid[2], mid[1], p[2], mid[0], mid[1], mid[2]);
      else if (n === 1) { const k = long.indexOf(true), a = p[k], b = p[(k + 1) % 3], c = p[(k + 2) % 3]; add(a, mid[k], c, mid[k], b, c); }
      else { const k = long.indexOf(false), a = p[k], b = p[(k + 1) % 3], c = p[(k + 2) % 3], m1 = mid[(k + 1) % 3], m2 = mid[(k + 2) % 3]; add(a, b, m1, a, m1, m2, m2, m1, c); }
    }
    T = out; if (!split) break;
  }
  const { nor } = normals(T, 180), out = T.slice(); for (let i = 0; i < T.length; i += 3) { const [x, y, z] = [T[i] * scale + seed, T[i + 1] * scale * 1.5, T[i + 2] * scale], h = (noise3(x, y, z) - 0.5) + (noise3(x * 2.3, y * 2.3, z * 2.3) - 0.5) * 0.55 + (0.35 - Math.abs(noise3(x * 1.4 + 9, y * 0.7, z * 1.4) * 2 - 1)) * 0.5; for (let q = 0; q < 3; q++) out[i + q] += nor[i + q] * h * depth; }
  return out;
}
// Turns a piece about its own origin (Forma's axes: Z up), then moves it
function place(tri, [x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1]) {
  const R = Math.PI / 180, [cy, sy, cp, sp, cr, sr] = [yaw, pitch, roll].flatMap(a => [Math.cos(a * R), Math.sin(a * R)]), out = new Array(tri.length);
  for (let i = 0; i < tri.length; i += 3) { let a = tri[i] * s, b = -tri[i + 2] * s, c = tri[i + 1] * s; [b, c] = [b * cr - c * sr, b * sr + c * cr]; [a, c] = [a * cp - c * sp, a * sp + c * cp]; [a, b] = [a * cy - b * sy, a * sy + b * cy]; out[i] = a + x; out[i + 1] = c + z; out[i + 2] = -(b + y); }
  return out;
}
const DIRS = [...Array(40)].map((_, i) => { const y = 1 - 2 * (i + 0.5) / 40, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
function shade(M) { // how open to the sky each corner is, 0..1
  const T = M.tri, n = T.length / 9, seen = new Map(), out = [], box = [0, 1, 2].map(q => { let a = 1e9, b = -1e9; for (let i = q; i < T.length; i += 3) { a = Math.min(a, T[i]); b = Math.max(b, T[i]); } return b - a; }), reach = Math.min(2.2, Math.max(...box) * 0.35);
  const E = []; for (let t = 0; t < n; t++) { const a = T.slice(t * 9, t * 9 + 3), e1 = sub(T.slice(t * 9 + 3, t * 9 + 6), a), e2 = sub(T.slice(t * 9 + 6, t * 9 + 9), a), c = [0, 1, 2].map(q => (T[t * 9 + q] + T[t * 9 + 3 + q] + T[t * 9 + 6 + q]) / 3); E.push([a, e1, e2, c, Math.max(...[0, 3, 6].map(k => Math.hypot(...sub(T.slice(t * 9 + k, t * 9 + k + 3), c))))]); }
  const NEAR = new Float64Array(n * 9);
  for (let i = 0; i < T.length; i += 3) {
    const N = M.nor.slice(i, i + 3), t0 = Math.floor(i / 9), c = E[t0][3], o = [0, 1, 2].map(q => T[i + q] * 0.94 + c[q] * 0.06 + N[q] * 0.012), k = o.concat(N).map(v => Math.round(v * 50)).join(); let s = seen.get(k);
    if (s === undefined) {
      const [ox, oy, oz] = o; let m = 0, hit = 0, all = 0; // plain numbers in here: this runs millions of times
      for (const [a, p, q, c, r] of E) { const x = c[0] - ox, y = c[1] - oy, z = c[2] - oz, l = reach + r; if (x * x + y * y + z * z < l * l) { NEAR[m] = ox - a[0]; NEAR[m + 1] = oy - a[1]; NEAR[m + 2] = oz - a[2]; NEAR[m + 3] = p[0]; NEAR[m + 4] = p[1]; NEAR[m + 5] = p[2]; NEAR[m + 6] = q[0]; NEAR[m + 7] = q[1]; NEAR[m + 8] = q[2]; m += 9; } }
      for (const d of DIRS) {
        const w = dot(d, N); if (w < 0.08) continue; all += w; let best = reach; const [dx, dy, dz] = d;
        for (let k = 0; k < m; k += 9) {
          const ax = NEAR[k + 3], ay = NEAR[k + 4], az = NEAR[k + 5], bx = NEAR[k + 6], by = NEAR[k + 7], bz = NEAR[k + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (det < 1e-9 && det > -1e-9) continue;
          const tx = NEAR[k], ty = NEAR[k + 1], tz = NEAR[k + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
          const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue; const l = (bx * qx + by * qy + bz * qz) / det; if (l > 0.004 && l < best) best = l;
        }
        hit += w * (1 - best / reach);
      }
      s = 1 - hit / (all || 1); seen.set(k, s);
    }
    out.push(s);
  }
  return out;
}
const lin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
function pack(M) { // welds equal corners, then stores 16-bit positions, 8-bit normals and colours, and 16-bit indices
  const n = M.tri.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], M.tri[i * 3 + q]); hi[q] = Math.max(hi[q], M.tri[i * 3 + q]); }
  const size = hi.map((v, q) => v - lo[q] || 1), seen = new Map(), P = [], N = [], C = [], I = [], K = [], W = [], leafy = M.kind.some(k => k >= CARD);
  for (let i = 0; i < n; i++) {
    const p = [0, 1, 2].map(q => Math.round((M.tri[i * 3 + q] - lo[q]) / size[q] * 65535)), m = [0, 1, 2].map(q => Math.round(M.nor[i * 3 + q] * 127)), c = [0, 1, 2].map(q => Math.round(Math.min(1, lin(M.col[i * 3 + q]) * (0.42 + 0.58 * M.ao[i])) ** (1 / 2.2) * 255)), w = [M.uv[i * 2], M.uv[i * 2 + 1]].map(v => Math.round(v * 255)), k = p.concat(m, c, M.kind[i], w).join(); let id = seen.get(k);
    if (id === undefined) { id = P.length / 3; seen.set(k, id); P.push(...p); N.push(...m); C.push(...c); K.push(M.kind[i]); W.push(...w); } I.push(id);
  }
  if (P.length / 3 > 65535) throw Error('too many corners'); const b = text; let top = 0;
  const back = I.map(i => { const d = top - i; if (!d) top++; return d; }); // indices count back from the newest corner, low bytes first, then the high ones
  return { lo: lo.map(v => +v.toFixed(4)), size: size.map(v => +v.toFixed(4)), p: b(new Uint16Array(P)), n: b(new Int8Array(N)), c: b(new Uint8Array(C)), i: b(Uint8Array.from([...back.map(d => d & 255), ...back.map(d => d >> 8)])), ...(K.some(Boolean) ? { k: b(new Uint8Array(K)) } : {}), ...(leafy ? { w: b(new Uint8Array(W)) } : {}) };
}

// Writes the models of one source: a file each after #@apart, otherwise one file for all, or two with #@later
const APART = /^#@apart\b/m, modelsIn = s => new Set([...s.matchAll(/^([a-z]\w*?)__\w+ =/gm)].map(m => m[1])), owners = {};
for (const f of readdirSync(src).filter(f => f.endsWith('.forma'))) { const s = readFileSync(join(src, f), 'utf8'); if (APART.test(s)) for (const m of modelsIn(s)) owners[m] = (owners[m] || 0) + 1; }
function save(name, source, out) {
  const apart = APART.test(source), named = verb => [...source.matchAll(new RegExp(`^#@${verb} (.*?)\\r?$`, 'gm'))].flatMap(m => m[1].trim().split(/\s+/)), also = named('also'), later = named('later'); let size = 0;
  const put = (file, code) => { const s = `/* Made by tools/models.mjs from tools/models/${name}.forma: do not edit. */\n${code}\n`; size += s.length; writeFileSync(join(dst, file + '.js'), s); };
  const some = on => `Object.assign(globalThis.MODELS ??= {}, ${JSON.stringify(Object.fromEntries(Object.entries(out).filter(([k]) => later.includes(k) === on)))});`;
  if (!apart) put(name, some(false)); if (later.length) put(name + 'later', some(true));
  for (const k of apart ? Object.keys(out) : also) put(owners[k] > 1 ? name + k : k, `(globalThis.MODELS ??= {}).${k} = ${JSON.stringify(out[k])};`);
  return size;
}

for (const f of readdirSync(src).filter(f => f.endsWith('.forma') && (!only.length || only.includes(basename(f, '.forma'))))) {
  const name = basename(f, '.forma'), file = join(src, f), parts = [...readFileSync(file, 'utf8').matchAll(/^([a-z]\w*?)__(\w+) =/gm)].map(m => [m[1], m[0].slice(0, -2).trim()]), tmp = mkdtempSync(join(tmpdir(), 'forma-')), models = {}, got = {};
  // When every line is a piece of its own, each run gets just its line: Forma works out the whole file otherwise, every time
  const say = {}, like = (g, part) => new RegExp('^' + g.replace(/\*/g, '.*') + '$').test(part); for (const [, verb, rest] of readFileSync(file, 'utf8').matchAll(/^#@(\w+) (.*?)\r?$/gm)) (say[verb] ??= []).push(rest.trim().split(/\s+/));
  const kindOf = part => KINDS.indexOf(say.kind?.findLast(([, ...g]) => g.some(q => like(q, part)))?.[0] ?? 'auto'), puts = {}; for (const [part, ...n] of say.put || []) (puts[part] ??= []).push(...n.join(' ').split(';').map(c => c.trim().split(/\s+/).map(Number)).filter(c => c.length > 2));
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l.trim() && l[0] !== '#'), alone = lines.length === parts.length && lines.every(l => l.match(/[a-z]\w*?__\w+/g)?.length === 1);
  try {
    const bad = [], queue = [...parts]; await Promise.all(cpus().slice(0, 10).map(async () => { for (let q; (q = queue.shift());) { const out = join(tmp, q[1] + '.glb'), from = alone ? join(tmp, q[1] + '.forma') : file; if (alone) writeFileSync(from, lines.find(l => l.startsWith(q[1] + ' ')) + '\n'); await run('forma', ['eval', '--strict', '--part', q[1], '--out', out, from], { maxBuffer: 1e8 }).then(() => { got[q[1]] = triangles(readFileSync(out)); }, e => bad.push(`${f} ${q[1]}: ${(e.stdout || '') + (e.stderr || e.message)}`.slice(0, 400))); } }));
    if (bad.length) throw Error(bad.join('\n'));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  for (const [m, part] of parts) {
    let { tri, color } = got[part], kind = kindOf(part), n = 0; const M = models[m] ??= { tri: [], nor: [], col: [], kind: [], uv: [], leaf: [] }, snowy = /snowy/.test(part), grain = say.rough?.findLast(([g]) => like(g, part)), card = kind >= CARD, mx = Math.max(...color), mn = Math.min(...color); if (kind < 0) throw Error('unknown kind for ' + part);
    if (KINDS[kind] === 'paint' && mx < 0.2) kind = KINDS.indexOf('rubber'); else if (KINDS[kind] === 'paint' && mx - mn < 0.06 && mx < 0.8 && mx > 0.3) kind = KINDS.indexOf('metal');
    if (card) { const flat = []; for (let t = 0; t < tri.length; t += 9) { const c = unit(cross(sub(tri.slice(t + 3, t + 6), tri.slice(t, t + 3)), sub(tri.slice(t + 6, t + 9), tri.slice(t, t + 3)))); if (Math.abs(c[1]) > 0.25) flat.push(...tri.slice(t, t + 9)); } tri = flat; } // the thin edges of a plate are left out
    const box = [0, 2].map(q => { let a = 1e9, b = -1e9; for (let i = q; i < tri.length; i += 3) { a = Math.min(a, tri[i]); b = Math.max(b, tri[i]); } return [a, b - a || 1]; }), uv = []; for (let i = 0; i < tri.length; i += 3) uv.push(...(card ? [(tri[i] - box[0][0]) / box[0][1], 1 - (tri[i + 2] - box[1][0]) / box[1][1]] : [0, 0]));
    if (grain) tri = rough(tri, +grain[1], +grain[2], +grain[3], (part.length * 7 + part.charCodeAt(part.length - 1)) % 50);
    for (const at of puts[part] || [null]) {
      const T = at ? place(tri, at) : tri, { nor, fn } = normals(T, /flat/.test(part) && !grain ? 5 : grain ? 60 : 42), v = at ? 0.86 + 0.28 * hash3(n++, 5, part.length) : 1;
      for (let i = 0; i < T.length; i += 3) { M.tri.push(T[i], T[i + 1], T[i + 2]); M.nor.push(nor[i], nor[i + 1], nor[i + 2]); M.col.push(...(snowy && card ? (fn[Math.floor(i / 9)][1] > 0.35 && hash3(n, 9, 1) < 0.72 ? color.map((c, q) => c * 0.32 + [0.96, 0.98, 1][q] * 0.68) : color) : snowy && grain ? color.map((c, q) => { const w = Math.max(0, Math.min(1, (nor[i + 1] - 0.52) / 0.24)); return c + ([0.95, 0.97, 1][q] - c) * w; }) : snowy && fn[Math.floor(i / 9)][1] > 0.5 ? [0.96, 0.98, 1] : at && mx < 0.999 ? color.map(c => Math.min(1, c * v)) : color)); M.kind.push(kind); M.uv.push(uv[i / 3 * 2 % uv.length] ?? 0, uv[i / 3 * 2 % uv.length + 1] ?? 0); M.leaf.push(card); }
    }
  }
  for (const [m, ...c] of say.puff || []) { const M = models[m], [cx, cy, cz, k = 0.75] = c.map(Number); for (let i = 0; i < M.leaf.length; i++) if (M.leaf[i]) { const p = M.tri.slice(i * 3, i * 3 + 3), o = unit([p[0] - cx, p[1] - cz, p[2] + cy]), l = unit(o.map((v, q) => v * k + M.nor[i * 3 + q] * (1 - k))); for (let q = 0; q < 3; q++) M.nor[i * 3 + q] = l[q]; } }
  if (process.env.PARTS) console.log(parts.map(([, p]) => `${p} ${got[p].tri.length / 9}`).join('\n'));
  const out = {}; let total = 0; for (const [k, M] of Object.entries(models)) { M.ao = shade(M); out[k] = pack(M); total += M.tri.length / 9; }
  const size = save(name, readFileSync(file, 'utf8'), out);
  console.log(name + ':', Object.entries(models).map(([k, M]) => `${k} ${M.tri.length / 9}`).join(', '), `= ${total} triangles, ${Math.round(size / 1024)} KB`);
}
