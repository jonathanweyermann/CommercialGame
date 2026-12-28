// Grows the plants: writes tools/models/nature.forma, which tools/models.mjs then builds.   node tools/grow.mjs && node tools/models.mjs nature
// A plant is a trunk, a few limbs and many copies of one thin leafy plate modelled in Forma. Metres, Z up. Change the numbers here, not in nature.forma.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
let seed = 1; const r = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, rr = (a, b) => a + (b - a) * r();
const out = ['# Trees, bushes and grass, written by tools/grow.mjs: change the numbers there. Z up.'], f = v => String(+v.toFixed(3)), DEG = 180 / Math.PI, kinds = {}, puts = [], puffs = [];
const line = (name, body, kind) => { out.push(`${name} = ${body}`); (kinds[kind] ??= []).push(name); };
// A plate one metre long and `wide` across, bending from `rise` in the middle to `tip` at the end
const plate = (name, kind, color, wide, rise, tip, steps = 2) => {
  const at = t => [t, rise * 4 * t * (1 - t) + tip * t * t], top = [...Array(steps + 1)].map((_, i) => at(i / steps)), pts = [...top, ...[...top].reverse().map(([x, z]) => [x, z - 0.012])];
  line(name, `extrude2d([${pts.map(p => `(${p.map(f).join(',')})`).join(',')}],${f(-wide / 2)},${f(wide / 2)}) | rot(90,0,0) | color(${color.join(',')})`, kind);
};
const ringAt = (x, y, z, q, n = 8) => `(${f(z)},[${[...Array(n)].map((_, i) => { const a = i / n * 6.2832; return `(${f(x + Math.cos(a) * q * (0.9 + 0.2 * r()))},${f(y + Math.sin(a) * q * (0.9 + 0.2 * r()))})`; }).join(',')}])`;
const trunk = (name, path, color = [0.36, 0.28, 0.21], n = 8) => line(name, `loft([${path.map(p => ringAt(...p, n)).join(',')}]) | color(${color.join(',')})`, 'bark');
const limb = (name, from, to, q, color = [0.36, 0.28, 0.21]) => { const m = [0, 1, 2].map(i => (from[i] + to[i]) / 2 + (i === 2 ? 0.08 : rr(-0.05, 0.05))); line(name, `tube([${[from, m, to].map(p => `(${p.map(f).join(',')})`).join(',')}],r=${f(q)}) | color(${color.join(',')})`, 'bark'); };
const put = (part, list) => { for (let i = 0; i < list.length; i += 12) puts.push(`#@put ${part} ${list.slice(i, i + 12).map(c => c.map(f).join(' ')).join(' ; ')}`); };
const puff = (m, x, y, z, k = 0.7) => puffs.push(`#@puff ${m} ${[x, y, z, k].map(f).join(' ')}`);

function conifer(m, h, w, whorls, per, color, { wide = 0.72, from = 0.1, snow = '', lean = 0.92, trunkColor } = {}) {
  plate(`${m}__bough${snow}`, 'bough', color, wide, 0.05, -0.16, 1); trunk(`${m}__trunk`, [[0, 0, -0.3, w * 0.11], [0, 0, h * 0.35, w * 0.07], [0, 0, h * 0.97, 0.012]], trunkColor);
  const list = []; for (let k = 0; k < whorls; k++) { const t = k / (whorls - 1), z = h * (from + (0.955 - from) * Math.pow(t, 0.8)), R = w * Math.pow(1 - (z / h - from) / (1.03 - from), lean), n = Math.max(3, Math.round(per * (1 - t * 0.2))); for (let i = 0; i < n; i++) { const a = (i + rr(-0.25, 0.25)) / n * 360 + k * 137.5; list.push([0, 0, z + rr(-0.5, 0.5) * h * 0.06, a, -34 + 52 * t * t + rr(-9, 9), i % 2 ? rr(-22, 22) : (r() < 0.5 ? -1 : 1) * rr(46, 74), Math.max(h * 0.055, R * rr(0.72, 1.16))]); } }
  for (let i = 0; i < 5; i++) list.push([0, 0, h * (0.86 + 0.02 * i), i * 137, 76, rr(0, 90), h * 0.075]); put(`${m}__bough${snow}`, list); puff(m, 0, 0, h * 0.3, 0.55);
}
// Leaves over a crown: each clump is [x, y, z, radius, how flat]
function crown(part, clumps, count, size, up = 0.25) {
  const list = [], all = clumps.reduce((s, c) => s + c[3] * c[3], 0); for (const [x, y, z, R, flat = 0.85] of clumps) { const n = Math.round(count * R * R / all); for (let i = 0; i < n; i++) { const v = 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - v * v), a = i * 2.39996 + r(), zz = v < -0.55 ? v * 0.6 : v, d = R - size * rr(0.55, 0.95); list.push([x + Math.cos(a) * q * d, y + Math.sin(a) * q * d, z + zz * d * flat, a * DEG + rr(-38, 38), Math.atan2(zz + up, q + 0.15) * DEG + rr(-30, 30), rr(-70, 70), size * rr(0.8, 1.2)]); } } put(part, list);
}
const GREEN = [0.13, 0.27, 0.16], LEAF = [0.30, 0.45, 0.15];

conifer('pine', 6.6, 1.95, 24, 9, GREEN, { snow: '_snowy' });
conifer('spruce', 6.85, 1.4, 26, 8, [0.12, 0.25, 0.18], { snow: '_snowy' });
conifer('sapling', 1.42, 0.66, 12, 7, [0.15, 0.30, 0.17], { snow: '_snowy', from: 0.12 });
conifer('pinefar', 6.6, 1.85, 13, 6, GREEN, { snow: '_snowy', wide: 0.95 });
conifer('fir', 9.5, 2.3, 27, 9, [0.17, 0.30, 0.15]);
conifer('firfar', 9.5, 2.2, 14, 6, [0.17, 0.30, 0.15], { wide: 0.95 });
conifer('firsnow', 9.5, 2.2, 15, 6, [0.13, 0.24, 0.17], { snow: '_snowy', wide: 0.95 });

{ // street tree, and one whose leaves take the colour of the season
  for (const [m, color, h, R] of [['tree', LEAF, 3.4, 1.15], ['maple', [1, 1, 1], 3.6, 1.2]]) {
    seed = 7; plate(`${m}__leaves`, 'spray', color, 0.95, 0.06, -0.14); trunk(`${m}__trunk`, [[0, 0, -0.25, 0.19], [0.02, 0.01, 0.5, 0.13], [0.06, 0.03, 1.5, 0.11], [0.04, 0.05, 2.5, 0.085], [0.1, 0.02, h, 0.03]]);
    const tips = [[0.75, 0.3, h - 0.45], [-0.7, 0.35, h - 0.25], [0.1, -0.75, h - 0.35], [-0.35, -0.5, h + 0.45], [0.3, 0.4, h + 0.55]]; tips.forEach((t, i) => limb(`${m}__limb${i}`, [0.05, 0.03, 1.6 + i * 0.22], t, 0.045)); crown(`${m}__leaves`, tips.map((t, i) => [...t, R * [0.86, 0.9, 0.82, 0.8, 0.84][i]]), 210, 0.74); puff(m, 0.05, 0, h - 0.5);
  }
}
for (const [m, count, size, leaf] of [['jungle', 230, 1.05, [0.20, 0.38, 0.13]], ['junglefar', 74, 1.75, [0.20, 0.38, 0.13]], ['maplefar', 74, 1.75, [1, 1, 1]]]) { // a big spreading tree, and lighter ones for whole forests
  seed = 31; plate(`${m}__leaves`, 'spray', leaf, 0.95, 0.06, -0.2); trunk(`${m}__trunk`, [[0, 0, -0.4, 0.42], [0.03, 0, 0.6, 0.25], [0.12, 0.05, 2.2, 0.2], [0.05, 0, 3.6, 0.14], [0, 0, 4.6, 0.05]]);
  const tips = [[1.35, 0.4, 3.9], [-1.4, 0.5, 4.2], [0.2, -1.3, 4.0], [-0.6, -0.8, 5.1], [0.5, 0.8, 5.2], [0, 0, 5.3]]; tips.slice(0, 5).forEach((t, i) => limb(`${m}__limb${i}`, [0.08, 0.02, 2.4 + i * 0.25], t, 0.075)); crown(`${m}__leaves`, tips.map(t => [...t, 1.25, 0.8]), count, size); puff(m, 0, 0, 3.6);
}
{ const m = 'cypress'; plate(`${m}__leaves`, 'scrub', [0.13, 0.24, 0.11], 0.7, 0.03, 0.05); trunk(`${m}__trunk`, [[0, 0, -0.4, 0.16], [0, 0, 1.2, 0.1], [0, 0, 6, 0.03]]); const list = []; for (let i = 0; i < 170; i++) { const t = i / 169, z = 0.25 + 5.7 * t, R = 0.60 * Math.pow(Math.sin(Math.min(1, t * 1.7 + 0.22) * 1.571), 0.7) * Math.pow(1 - t * 0.93, 0.62), a = i * 137.5; list.push([Math.cos(a / DEG) * R * 0.55, Math.sin(a / DEG) * R * 0.55, z, a + rr(-25, 25), 68 + rr(-14, 12), rr(-80, 80), rr(0.85, 1.15)]); } put(`${m}__leaves`, list); puff(m, 0, 0, 2.5, 0.8); }
// bushes: a dome of plates on the ground
function bush(m, part, kind, color, n, R, high, size, wide = 0.9, pale = '') {
  plate(`${m}__${part}`, kind, color, wide, 0.05, -0.12); const list = []; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 137.5, q = Math.sqrt(t), d = R - size * 0.7; list.push([Math.cos(a / DEG) * q * d, Math.sin(a / DEG) * q * d, Math.max(-0.05, high * (1 - q * q) - size * 0.55), a + rr(-30, 30), 82 - 62 * t + rr(-16, 16), rr(-70, 70), size * rr(0.8, 1.2)]); } put(`${m}__${part}`, list); puff(m, 0, 0, -0.3);
}
bush('shrub', 'leaves', 'scrub', [0.26, 0.40, 0.15], 80, 1.05, 0.95, 0.72);
bush('bloom', 'leaves', 'vine', [0.24, 0.40, 0.14], 64, 1.0, 0.9, 0.75);
bush('sage', 'leaves', 'scrub', [0.50, 0.56, 0.40], 64, 0.95, 0.7, 0.62); 
bush('heath', 'leaves', 'reed', [0.72, 0.62, 0.38], 14, 0.5, 0.3, 0.62, 0.7);
bush('tuft', 'leaves', 'tuft', [0.34, 0.44, 0.16], 9, 0.34, 0.12, 0.52, 0.8);
bush('fern', 'leaves', 'fern', [0.18, 0.36, 0.12], 15, 0.9, 0.35, 1.35, 0.62);
{ // juniper: a twisted trunk with clumps of scrub at the ends
  const m = 'juniper'; plate(`${m}__leaves`, 'scrub', [0.27, 0.36, 0.20], 0.9, 0.04, -0.08); trunk(`${m}__trunk`, [[0, 0, -0.25, 0.26], [0.1, 0.06, 0.5, 0.17], [-0.06, 0.12, 1.2, 0.14], [0.12, 0, 2, 0.09], [0.1, 0, 2.7, 0.03]], [0.42, 0.35, 0.29]);
  const tips = [[0.85, 0.25, 1.75], [-0.8, 0.2, 2.0], [0.05, -0.55, 2.35], [0.25, 0.3, 2.75]]; tips.forEach((t, i) => limb(`${m}__limb${i}`, [0.02, 0.08, 0.8 + i * 0.3], t, 0.055, [0.42, 0.35, 0.29])); crown(`${m}__leaves`, tips.map(t => [...t, 0.8, 0.75]), 150, 0.62); puff(m, 0, 0, 1.6);
}
function palm(m, path, n, length, color) {
  plate(`${m}__frond`, 'frond', color, 0.42, 0.13, -0.42, 5); plate(`${m}__old`, 'frond', [0.46, 0.34, 0.18], 0.36, 0.05, -0.3, 2); trunk(`${m}__trunk`, path, [0.46, 0.39, 0.32], 9); const [x, y, z] = path.at(-1), list = [], old = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1); list.push([x, y, z, i * 137.5 + rr(-8, 8), 74 - 88 * Math.pow(t, 0.8) + rr(-6, 6), rr(-16, 16), length * rr(0.88, 1.08) * (0.8 + 0.2 * t)]); } for (let i = 0; i < 7; i++) old.push([x, y, z - 0.1, i * 51 + rr(-9, 9), -66 + rr(-10, 10), rr(-20, 20), length * rr(0.45, 0.62)]); put(`${m}__frond`, list); put(`${m}__old`, old); puff(m, x, y, z - 1.2, 0.45);
  line(`${m}__nuts`, `sphere(0.13) | add(sphere(0.12) | move(0.2,0.08,0.02)) | add(sphere(0.12) | move(-0.06,0.19,-0.03)) | move(${f(x)},${f(y)},${f(z - 0.16)}) | color(0.34,0.26,0.14)`, 'wood');
}
palm('palm', [[0, 0, -0.3, 0.24], [0.05, 0.02, 0.5, 0.17], [0.12, 0.05, 2, 0.145], [0.05, 0.1, 4.4, 0.13], [0.3, 0.1, 6.8, 0.115]], 21, 2.75, [0.27, 0.40, 0.13]);
palm('palmtall', [[0, 0, -0.3, 0.27], [0.06, 0, 0.6, 0.18], [0.35, 0, 3, 0.15], [0.7, 0, 6.2, 0.135], [0.95, 0, 8.7, 0.12]], 23, 2.85, [0.25, 0.39, 0.13]);
{ // saguaro: ribbed columns with bent arms
  const m = 'cactus', col = (x, y, z0, z1, R) => { const k = 26, ring = (z, q) => `(${f(z)},[${[...Array(k)].map((_, i) => { const a = i / k * 6.2832, d = q * (i % 2 ? 0.86 : 1); return `(${f(x + Math.cos(a) * d)},${f(y + Math.sin(a) * d)})`; }).join(',')}])`; return `loft([${[[z0, R * 0.85], [z0 + (z1 - z0) * 0.3, R], [z1 - R * 1.3, R * 0.96], [z1 - R * 0.5, R * 0.78], [z1, R * 0.2]].map(q => ring(...q)).join(',')}])`; };
  line(`${m}__stem`, `${col(0, 0, -0.2, 4.2, 0.34)} | color(0.25,0.38,0.2)`, 'plain'); for (const [k, s, z, top] of [['a', 1, 1.7, 3.4], ['b', -1, 2.2, 3.7]]) { line(`${m}__bend${k}`, `tube([(0,0,${z}),(${f(s * 0.55)},0,${z}),(${f(s * 0.88)},0,${f(z + 0.1)}),(${f(s)},0,${f(z + 0.4)})],r=0.19) | color(0.25,0.38,0.2)`, 'plain'); line(`${m}__arm${k}`, `${col(s, 0, z + 0.25, top, 0.21)} | color(0.27,0.40,0.21)`, 'plain'); }
}
writeFileSync(fileURLToPath(new URL('./models/nature.forma', import.meta.url)), ['#@apart', ...Object.entries(kinds).map(([k, l]) => `#@kind ${k} ${l.join(' ')}`), ...puffs, ...puts, ...out].join('\n') + '\n');
