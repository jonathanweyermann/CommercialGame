/* Tools for making game sounds out of field recordings: find a hit, trim it, take the hiss out, turn a stretch into an endless loop,
   hold an engine at one speed, build a texture out of small grains. Everything is mono at 44.1 kHz. */
import path from 'node:path'; import { SR, TAU, load, filt, eq, buf, clamp, dB, toDB, rng, fft, resample, fade, peak, limitCurve, noise, pink } from './dsp.mjs'; import { LIB, use } from './library.mjs';
const mem = new Map(); export const HOP = 256;
/** A whole recording by its FSD50K number: C('d105075'). Rumble below what a phone plays is taken out. */
export function C(id, lo = 45) { const k = id + lo; if (!mem.has(k)) { const x = Float32Array.from(load(use(path.join(LIB, 'fsd50k', id + '.wav')), { mono: true })[0]); filt(x, 'hp', lo); filt(x, 'hp', lo); mem.set(k, x); } return mem.get(k); }
export const env = (x, w = 0.003) => { const k = Math.exp(-1 / (w * SR)), e = buf(x.length); let v = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); v = a > v ? a : v * k; e[i] = v; } return e; };
/** The start of the hit nearest to t: where the level first climbs to a tenth of its peak. */
export function onset(x, t, before = 0.07, after = 0.14) { const a = Math.max(0, Math.round((t - before) * SR)), b = Math.min(x.length, Math.round((t + after) * SR)); let p = 0, at = a; for (let i = a; i < b; i++) { const v = Math.abs(x[i]); if (v > p) { p = v; at = i; } } let i = at, low = 0; while (i > a && low < 0.006 * SR) { low = Math.abs(x[i]) < p * 0.1 ? low + 1 : 0; i--; } return Math.max(0, i + low - Math.round(0.003 * SR)); }
/** The n strongest separate hits of a recording, in seconds. */
export function hits(x, n, { gap = 0.3, from = 0, to = 1e9, hp = 300 } = {}) { const y = filt(Float32Array.from(x), 'hp', hp), W = Math.round(0.01 * SR), L = []; let slow = 0; for (let i = Math.round(from * SR); i + W < Math.min(y.length, to * SR); i += W) { let s = 0; for (let k = 0; k < W; k++) s += y[i + k] ** 2; s = Math.sqrt(s / W); L.push([s / (slow + 0.002) * s ** 0.5, i / SR]); slow = Math.max(s, slow * 0.86); } L.sort((a, b) => b[0] - a[0]); const out = []; for (const [, t] of L) { if (out.every(q => Math.abs(q - t) > gap)) out.push(t); if (out.length === n) break; } return out.sort((a, b) => a - b); }
/** Takes steady hiss and hum out: each band is turned down (never by more than `most` dB) while it is near its own quiet level. */
export function clean(x, most = 14, over = 2.2, pct = 0.15) {
  const N = 1024, H = 256, T = Math.ceil(x.length / H) + 4, win = buf(N).map((_, i) => Math.sin(Math.PI * (i + 0.5) / N)), re = [], im = [], B = N / 2 + 1, y = buf(x.length + N), mag = [];
  for (let t = 0; t < T; t++) { const a = new Float64Array(N), b = new Float64Array(N), s = (t - 3) * H; for (let i = 0; i < N; i++) a[i] = (x[s + i] || 0) * win[i]; fft(a, b); re.push(a); im.push(b); const m = buf(B); for (let k = 0; k < B; k++) m[k] = Math.hypot(a[k], b[k]); mag.push(m); }
  const floor = buf(B), lo = dB(-most); for (let k = 0; k < B; k++) { const v = mag.slice(3, -4).map(m => m[k]).filter(v => v > 1e-7).sort((a, b) => a - b); floor[k] = v[Math.floor(v.length * pct)] || 0; } const G = mag.map(m => { const g = buf(B); for (let k = 0; k < B; k++) g[k] = clamp(1 - (over * floor[k] / (m[k] + 1e-9)) ** 2, 0, 1); return g; }), last = buf(B);
  for (let t = 0; t < T; t++) { const g = buf(B); for (let k = 0; k < B; k++) { let s = 0, w = 0; for (let q = -2; q <= 2; q++) if (G[t][k + q] !== undefined) { s += G[t][k + q]; w++; } const v = Math.max(lo, s / w); last[k] = v > last[k] ? v * 0.8 + last[k] * 0.2 : last[k] * 0.72 + v * 0.28; g[k] = last[k]; } const a = re[t], b = im[t]; for (let k = 0; k < B; k++) { a[k] *= g[k]; b[k] *= g[k]; if (k && k < N / 2) { a[N - k] *= g[k]; b[N - k] *= g[k]; } } fft(a, b, true); const s = (t - 3) * H; for (let i = 0; i < N; i++) if (s + i >= 0 && s + i < y.length) y[s + i] += a[i] * win[i] * 0.5; }
  return y.subarray(0, x.length);
}
/** A piece from a to b seconds with soft edges; `e` is a list of filters, `rate` the speed it is played at. */
export function cut(src, a, b, { e, rate = 1, fi = 0.003, fo = 0, g = 0, pre = null } = {}) { const x = typeof src === 'string' ? C(src) : src; let y = x.slice(Math.max(0, Math.round(a * SR)), Math.round(b * SR)); if (pre) y = pre(y); if (rate !== 1) y = resample(y, rate, y.length / rate); if (e) eq([y], e); if (g) for (let i = 0; i < y.length; i++) y[i] *= dB(g); return fade(y, fi, fo || Math.min(0.25, (b - a) * 0.45)); }
/** A hit near time t, starting exactly on its attack. */
export function hit(src, t, len, o = {}) { const x = typeof src === 'string' ? C(src) : src, at = onset(x, t) / SR; return cut(x, at, at + len * (o.rate || 1), { fi: 0.0015, ...o }); }
export const many = (src, n, len, o = {}) => { const x = typeof src === 'string' ? C(src) : src; return hits(x, n, o).map(t => hit(x, t, len, o)); };
/** Several sounds on top of each other: [sound, dB, seconds later]. */
export function layer(...L) { const n = Math.max(...L.map(([x, , at = 0]) => x.length + Math.round(at * SR))), y = buf(n); for (const [x, g = 0, at = 0] of L) { const o = Math.round(at * SR), k = dB(g); for (let i = 0; i < x.length; i++) y[o + i] += x[i] * k; } return y; }
export const norm = (x, to = 0.5) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); if (p) for (let i = 0; i < x.length; i++) x[i] *= to / p; return x; };
/** Evens out slow swells, so that a loop does not pump: amt 1 is completely flat. */
export function flat(x, amt = 0.7, secs = 0.25) { const W = Math.round(secs * SR), n = Math.ceil(x.length / W) + 1, r = []; for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = Math.max(0, (i - 1) * W); k < Math.min(x.length, (i + 1) * W); k++) { s += x[k] ** 2; c++; } r.push(Math.sqrt(s / Math.max(1, c)) + 1e-6); } const m = [...r].sort((a, b) => a - b)[n >> 1], y = buf(x.length); for (let i = 0; i < x.length; i++) { const p = i / W, k = Math.min(n - 2, p | 0), f = p - k; y[i] = x[i] * (m / (r[k] * (1 - f) + r[k + 1] * f)) ** amt; } return y; }
/** An endless loop of `len` seconds: what comes after the end is blended under the beginning. */
export function seam(x, len, xf = 0.35, corr = false) {
  const N = Math.round(len * SR), F = Math.round(Math.min(xf * SR, (x.length - N) - 1)); if (F < 200) throw new Error(`loop: ${(x.length / SR).toFixed(2)}s is too short for ${len}s`); const y = x.slice(0, N);
  for (let i = 0; i < F; i++) { const t = i / F, a = corr ? t : Math.sin(t * Math.PI / 2), b = corr ? 1 - t : Math.cos(t * Math.PI / 2); y[i] = x[i] * a + x[N + i] * b; } return y;
}
/** Holds an engine at one speed: follows its pitch between lo and hi Hz, irons it flat and cuts a loop of whole turns. Returns [loop, Hz]. */
export function steady(src, a, b, lo, hi, len = 1.3) {
  const x = cut(src, a, b, { fi: 0.001, fo: 0.001 }), y = filt(filt(Float32Array.from(x), 'lp', Math.max(500, hi * 6)), 'hp', lo * 0.6), H = Math.round(0.02 * SR), W = Math.round(4.2 / lo * SR), F = []; let prev = 0;
  for (let s = 0; s + W + SR / lo < y.length; s += H) { let best = -1, bl = 0; const l0 = prev ? Math.floor(prev * 0.9) : Math.floor(SR / hi), l1 = prev ? Math.ceil(prev * 1.11) : Math.ceil(SR / lo); for (let l = l0; l <= l1; l++) { let c = 0, p = 0, q = 0; for (let i = 0; i < W; i += 2) { const u = y[s + i], v = y[s + i + l]; c += u * v; p += u * u; q += v * v; } c /= Math.sqrt(p * q + 1e-12); if (c > best + 0.004) { best = c; bl = l; } } F.push([SR / bl, best]); prev = bl; }
  const S = F.map((_, i) => { const w = F.slice(Math.max(0, i - 2), i + 3).map(f => f[0]).sort((p, q) => p - q); return w[w.length >> 1]; }), f0 = [...S].sort((p, q) => p - q)[S.length >> 1], at = i => { const p = clamp(i / H - W / H / 2, 0, S.length - 1.001), k = p | 0; return S[k] + (S[k + 1] - S[k]) * (p - k); };
  let pos = 0; const z = resample(x, () => { const r = f0 / at(pos); pos += r * 32; return r; }, x.length * 1.02), T = SR / f0, use = Math.min(z.length, Math.floor(pos ? x.length * 0.98 : z.length)), turns = Math.floor(Math.min(len * SR, use - 0.16 * SR) / T / 2) * 2; let N = Math.round(turns * T), bc = -2, bn = N; const FX = Math.round(0.12 * SR); for (let n = Math.round(N * 0.72); n <= N + Math.round(T * 0.6); n += 2) { let c = 0, p = 0, q = 0; for (let i = 0; i < FX; i += 2) { const u = z[i], v = z[n + i] || 0; c += u * v; p += u * u; q += v * v; } c /= Math.sqrt(p * q + 1e-12); if (c > bc) { bc = c; bn = n; } }
  return [seam(flat(z.subarray(0, use), 0.8, 0.12), bn / SR, 0.11, bc > 0.5), f0, F.reduce((s, f) => s + f[1], 0) / F.length, bc];
}
/** A texture made of many small overlapping pieces of recordings: snow under a ski, gravel, spray. */
export function grains(srcs, secs, { size = [0.03, 0.09], rate = [0.85, 1.2], every = 0.012, seed = 1, hp = 300, loud = 0.4 } = {}) {
  const r = rng(seed), n = Math.round(secs * SR), y = buf(n), X = srcs.map(s => typeof s === 'string' ? filt(Float32Array.from(C(s)), 'hp', hp) : s), E = X.map(x => { const W = 1024, e = []; for (let i = 0; i + W < x.length; i += W) { let s = 0; for (let k = 0; k < W; k++) s += x[i + k] ** 2; e.push(Math.sqrt(s / W)); } const q = [...e].sort((a, b) => a - b)[Math.floor(e.length * loud)]; return e.map((v, i) => [v, i * W]).filter(v => v[0] >= q); });
  for (let t = 0; t < secs; t += every * (0.4 + 1.2 * r())) { const k = Math.floor(r() * X.length), [lv, at] = E[k][Math.floor(r() * E[k].length)], d = size[0] + r() * (size[1] - size[0]), v = rate[0] * (rate[1] / rate[0]) ** r(), g = resample(X[k].subarray(at, at + Math.ceil(d * v * SR) + 40), v, d * SR), o = Math.round(t * SR), a = 0.06 / lv * (0.5 + r()) * dB((r() - 0.5) * 6); for (let i = 0; i < g.length; i++) y[(o + i) % n] += g[i] * a * Math.sin(Math.PI * i / g.length) ** 1.3; }   // wraps round, so it already loops
  return y;
}
/** Ringing metal or wood: partials [Hz, seconds, level] set off by `drive` (a hit or a scrape). */
export function ring(drive, modes, secs, seed = 1) { const n = Math.round(secs * SR), y = buf(n); for (const [f, d, g] of modes) { const R = Math.exp(-6.9 / (d * SR)), a1 = 2 * R * Math.cos(TAU * f / SR), a2 = -R * R, k = (1 - R) * g * 2; let p = 0, q = 0; for (let i = 0; i < n; i++) { const v = a1 * p + a2 * q + (drive[i] || 0) * k; q = p; p = v; y[i] += v; } } return y; }
export const shaped = (x, f) => { const y = buf(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] * f(i / SR, i / x.length); return y; };
export const bump = (p, w) => (_, u) => Math.exp(-(((u - p) / w) ** 2));
/** Loudness of the loudest 60 ms as a small speaker plays it, in dB. */
export function punch(x) { const y = filt(filt(Float32Array.from(x), 'hp', 260), 'lp', 9000), W = Math.min(y.length, Math.round(0.06 * SR)); let s = 0, m = 0; for (let i = 0; i < y.length; i++) { s += y[i] ** 2; if (i >= W) s -= y[i - W] ** 2; if (s > m) m = s; } return toDB(Math.sqrt(m / W)); }
/** Sets a sound to that loudness and holds its peak, gently, under -2 dB. */
export function level(x, want) { const g = dB(want - punch(x)); for (let i = 0; i < x.length; i++) x[i] *= g; const G = limitCurve([x], 0.8, 0.002, 0.05); for (let i = 0; i < x.length; i++) x[i] *= G[i]; return x; }
export { SR, noise, pink, rng, filt, eq, buf, dB, toDB, resample, fade, peak, clamp, TAU, limitCurve };
