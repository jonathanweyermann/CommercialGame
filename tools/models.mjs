// Builds js/models/*.js from the Forma sources in tools/models/*.forma.
//   node tools/models.mjs [name ...]      needs the "forma" command (https://github.com/wrong-nebula/forma) on the PATH
// In a source file, "car__roof = ..." is one piece of the model "car". Forma is Z up with +Y forward; the games are Y up with -Z forward.
// White pieces take the colour the game gives each copy. A piece with "snowy" in its name gets white on the faces that point up.
// Every piece must be watertight (--strict). Smooth normals and soft contact shadows are worked out here, once.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';
import { tmpdir, cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
const run = promisify(execFile), here = fileURLToPath(new URL('.', import.meta.url)), src = join(here, 'models'), dst = join(here, '..', 'js', 'models');
mkdirSync(dst, { recursive: true }); const only = process.argv.slice(2);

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
  const size = hi.map((v, q) => v - lo[q] || 1), seen = new Map(), P = [], N = [], C = [], I = [];
  for (let i = 0; i < n; i++) {
    const p = [0, 1, 2].map(q => Math.round((M.tri[i * 3 + q] - lo[q]) / size[q] * 65535)), m = [0, 1, 2].map(q => Math.round(M.nor[i * 3 + q] * 127)), c = [0, 1, 2].map(q => Math.round(Math.min(1, lin(M.col[i * 3 + q]) * (0.42 + 0.58 * M.ao[i])) ** (1 / 2.2) * 255)), k = p.concat(m, c).join(); let id = seen.get(k);
    if (id === undefined) { id = P.length / 3; seen.set(k, id); P.push(...p); N.push(...m); C.push(...c); } I.push(id);
  }
  if (P.length / 3 > 65535) throw Error('too many corners'); const b = a => Buffer.from(a.buffer).toString('base64');
  return { lo: lo.map(v => +v.toFixed(4)), size: size.map(v => +v.toFixed(4)), p: b(new Uint16Array(P)), n: b(new Int8Array(N)), c: b(new Uint8Array(C)), i: b(new Uint16Array(I)) };
}

for (const f of readdirSync(src).filter(f => f.endsWith('.forma') && (!only.length || only.includes(basename(f, '.forma'))))) {
  const name = basename(f, '.forma'), file = join(src, f), parts = [...readFileSync(file, 'utf8').matchAll(/^([a-z]\w*?)__(\w+) =/gm)].map(m => [m[1], m[0].slice(0, -2).trim()]), tmp = mkdtempSync(join(tmpdir(), 'forma-')), models = {}, got = {};
  // When every line is a piece of its own, each run gets just its line: Forma works out the whole file otherwise, every time
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l.trim() && l[0] !== '#'), alone = lines.length === parts.length && lines.every(l => l.match(/[a-z]\w*?__\w+/g)?.length === 1);
  try {
    const bad = [], queue = [...parts]; await Promise.all(cpus().slice(0, 10).map(async () => { for (let q; (q = queue.shift());) { const out = join(tmp, q[1] + '.glb'), from = alone ? join(tmp, q[1] + '.forma') : file; if (alone) writeFileSync(from, lines.find(l => l.startsWith(q[1] + ' ')) + '\n'); await run('forma', ['eval', '--strict', '--part', q[1], '--out', out, from], { maxBuffer: 1e8 }).then(() => { got[q[1]] = triangles(readFileSync(out)); }, e => bad.push(`${f} ${q[1]}: ${(e.stdout || '') + (e.stderr || e.message)}`.slice(0, 400))); } }));
    if (bad.length) throw Error(bad.join('\n'));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  for (const [m, part] of parts) {
    const { tri, color } = got[part], M = models[m] ??= { tri: [], nor: [], col: [] }, { nor, fn } = normals(tri, /flat/.test(part) ? 5 : 42), snowy = /snowy/.test(part);
    for (let i = 0; i < tri.length; i += 3) { M.tri.push(tri[i], tri[i + 1], tri[i + 2]); M.nor.push(nor[i], nor[i + 1], nor[i + 2]); M.col.push(...(snowy && fn[Math.floor(i / 9)][1] > 0.5 ? [0.96, 0.98, 1] : color)); }
  }
  if (process.env.PARTS) console.log(parts.map(([, p]) => `${p} ${got[p].tri.length / 9}`).join('\n'));
  const out = {}; let total = 0; for (const [k, M] of Object.entries(models)) { M.ao = shade(M); out[k] = pack(M); total += M.tri.length / 9; }
  const text = `/* Made by tools/models.mjs from tools/models/${f}: do not edit. */\nObject.assign(globalThis.MODELS ??= {}, ${JSON.stringify(out)});\n`; writeFileSync(join(dst, name + '.js'), text);
  console.log(name + ':', Object.entries(models).map(([k, M]) => `${k} ${M.tri.length / 9}`).join(', '), `= ${total} triangles, ${Math.round(text.length / 1024)} KB`);
}
