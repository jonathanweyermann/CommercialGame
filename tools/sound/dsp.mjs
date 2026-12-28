/* Signal tools for the offline sound studio: reading and writing audio through ffmpeg, filters, resampling with a moving
   pitch, convolution, rooms, a spring tank, a plate, guitar amplifiers, compression and loudness. Plain typed arrays. */
import { execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const SR = 44100, TAU = Math.PI * 2;
export const hz = m => 440 * 2 ** ((m - 69) / 12), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const dB = d => 10 ** (d / 20), toDB = v => 20 * Math.log10(Math.max(1e-9, v)), buf = n => new Float32Array(Math.max(0, Math.ceil(n)));
export const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const gauss = r => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return (s - 3) / 0.707; };
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(s) { if (typeof s === 'number') return s; const m = /^([A-Ga-g])(#|b)?(-?\d)$/.exec(s); if (!m) throw new Error(`bad note "${s}"`); return STEP[m[1].toUpperCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; }

// ---------------------------------------------------------------- files
export const TMP = process.env.SOUND_TMP || path.join(process.env.TEMP || '/tmp', 'sendit-sound'), CACHE = path.join(TMP, 'cache');
/** Any audio file as [left, right] (or [mono]) at 44.1 kHz, kept decoded between runs. */
export function load(file, { mono = false } = {}) {
  mkdirSync(CACHE, { recursive: true }); const ch = mono ? 1 : 2, st = statSync(file), key = createHash('md5').update(`${file}|${st.size}|${ch}`).digest('hex'), raw = path.join(CACHE, key + '.f32');
  if (!existsSync(raw)) writeFileSync(raw, execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-ac', String(ch), '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }));
  const b = readFileSync(raw), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length >> 2) * 4)); if (ch === 1) return [x];
  const n = x.length >> 1, L = buf(n), R = buf(n); for (let i = 0; i < n; i++) { L[i] = x[2 * i]; R[i] = x[2 * i + 1]; } return [L, R];
}
export function wav(file, chans) {   // 24-bit, for listening tests and as the source of every encode
  const c = chans.length, n = chans[0].length, b = Buffer.alloc(44 + n * c * 3); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 3, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * c * 3, 28); b.writeUInt16LE(c * 3, 32); b.writeUInt16LE(24, 34); b.write('data', 36); b.writeUInt32LE(n * c * 3, 40);
  let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { b.writeIntLE(Math.round(clamp(chans[k][i], -1, 0.9999998) * 8388607), o, 3); o += 3; } mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, b);
}
/** MP3 through LAME, average bit rate, without tags. */
export function mp3(file, chans, kbps, lowpass = 0) {
  const tmp = file + '.tmp.wav'; wav(tmp, chans); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-abr', '1', '-b:a', `${kbps}k`, '-compression_level', '0', ...(lowpass ? ['-cutoff', String(lowpass)] : []), '-write_id3v1', '0', '-id3v2_version', '0', file]); unlinkSync(tmp); return statSync(file).size;
}

// ---------------------------------------------------------------- filters (RBJ), in place
export function coef(type, f, q = 0.707, g = 0) {
  const w = TAU * Math.min(f, SR * 0.48) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (g / 40); let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'ap') { b0 = 1 - al; b1 = -2 * c; b2 = 1 + al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else { const r = 2 * Math.sqrt(A) * al, k = type === 'hs' ? 1 : -1; b0 = A * ((A + 1) + k * (A - 1) * c + r); b1 = -2 * k * A * ((A - 1) + k * (A + 1) * c); b2 = A * ((A + 1) + k * (A - 1) * c - r); a0 = (A + 1) - k * (A - 1) * c + r; a1 = 2 * k * ((A - 1) - k * (A + 1) * c); a2 = (A + 1) - k * (A - 1) * c - r; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export function filt(x, type, f, q, g) { const [b0, b1, b2, a1, a2] = coef(type, f, q, g); let z1 = 0, z2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; } return x; }
/** eq(channels, [['hp', 80], ['pk', 2500, 1, -3], ...]) */
export const eq = (ch, list) => { for (const x of ch) for (const [t, f, q, g] of list) filt(x, t, f, q ?? 0.707, g); return ch; };
/** A filter whose centre moves: f(i) in Hz. State-variable, stable while moving. */
export function sweep(x, type, f, q = 0.9) { let s1 = 0, s2 = 0, g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0; for (let i = 0; i < x.length; i++) { if (!(i & 15)) { g = Math.tan(Math.PI * clamp(f(i), 20, SR * 0.46) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; } const v = x[i], v3 = v - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; x[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * k : v - k * v1 - v2; } return x; }
export const noise = (n, r) => { const x = buf(n); for (let i = 0; i < x.length; i++) x[i] = r() * 2 - 1; return x; };
export function pink(n, r) { const x = buf(n); let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) { const w = r() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; x[i] = (a + b + c + w * 0.1848) * 0.25; } return x; }

// ---------------------------------------------------------------- resampling with a moving speed
const TAPS = 16, PH = 512, SINC = (() => { const t = []; for (const cut of [1, 0.84, 0.7, 0.55, 0.42]) { const a = buf((PH + 1) * TAPS); for (let p = 0; p <= PH; p++) { let s = 0; for (let k = 0; k < TAPS; k++) { const x = k - TAPS / 2 + 1 - p / PH, w = Math.abs(x) >= TAPS / 2 ? 0 : 0.42 + 0.5 * Math.cos(TAU * x / TAPS) + 0.08 * Math.cos(2 * TAU * x / TAPS), v = (x ? Math.sin(Math.PI * x * cut) / (Math.PI * x) : cut) * w; a[p * TAPS + k] = v; s += v; } for (let k = 0; k < TAPS; k++) a[p * TAPS + k] /= s; } t.push([cut, a]); } return t; })();
/** Reads x from `from` samples at a speed of rate(i) (a number or a function sampled every 32 samples), n output samples. */
export function resample(x, rate, n, from = 0) {
  const y = buf(n), fn = typeof rate === 'function' ? rate : null; let pos = from, r = fn ? fn(0) : rate, tab = SINC[0][1];
  for (let i = 0; i < y.length; i++) {
    if (fn && !(i & 31)) r = fn(i); if (!(i & 255)) tab = (SINC.find(([c]) => c <= 1.02 / r) || SINC[4])[1];
    const ip = Math.floor(pos); if (ip >= x.length + TAPS) break; const fr = (pos - ip) * PH, p = fr | 0, f = fr - p, o = p * TAPS; let s = 0;
    for (let k = 0; k < TAPS; k++) { const j = ip + k - TAPS / 2 + 1; if (j >= 0 && j < x.length) s += x[j] * (tab[o + k] + (tab[o + TAPS + k] - tab[o + k]) * f); }
    y[i] = s; pos += r;
  }
  return y;
}

// ---------------------------------------------------------------- Fourier transform and convolution
export function fft(re, im, inv = false) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let L = 2; L <= n; L <<= 1) { const h = L >> 1, a = (inv ? TAU : -TAU) / L, wr = new Float64Array(h), wi = new Float64Array(h); for (let k = 0; k < h; k++) { wr[k] = Math.cos(a * k); wi[k] = Math.sin(a * k); } for (let i = 0; i < n; i += L) for (let k = 0; k < h; k++) { const p = i + k, q = p + h, ur = re[q] * wr[k] - im[q] * wi[k], ui = re[q] * wi[k] + im[q] * wr[k]; re[q] = re[p] - ur; im[q] = im[p] - ui; re[p] += ur; im[p] += ui; } }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
export function convolve(x, h) {
  let N = 2048; while (N < h.length * 2) N <<= 1; const B = N - h.length, y = buf(x.length + h.length), hr = new Float64Array(N), hi = new Float64Array(N); hr.set(h); fft(hr, hi);
  for (let s = 0; s < x.length; s += B * 2) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < B; i++) { re[i] = x[s + i] || 0; im[i] = x[s + B + i] || 0; } fft(re, im); for (let i = 0; i < N; i++) { const a = re[i], b = im[i]; re[i] = a * hr[i] - b * hi[i]; im[i] = a * hi[i] + b * hr[i]; } fft(re, im, true); for (let i = 0; i < N; i++) { if (s + i < y.length) y[s + i] += re[i]; if (s + B + i < y.length) y[s + B + i] += im[i]; } }
  return y;
}
/** A short minimum-phase filter with a drawn frequency curve ([[Hz, dB], ...]): speaker cabinets, bodies. */
export function curveIR(points, n = 2048) {
  const N = 8192, re = new Float64Array(N), im = new Float64Array(N), at = f => { if (f <= points[0][0]) return points[0][1]; for (let i = 1; i < points.length; i++) if (f <= points[i][0]) { const [a, x] = points[i - 1], [b, y] = points[i]; return x + (y - x) * Math.log(f / a) / Math.log(b / a); } return points[points.length - 1][1]; };
  for (let i = 0; i < N; i++) re[i] = Math.log(10) / 20 * at(Math.max(5, Math.min(i, N - i) * SR / N)); fft(re, im, true); for (let i = 1; i < N / 2; i++) { re[i] *= 2; re[N - i] = 0; } im.fill(0); fft(re, im); for (let i = 0; i < N; i++) { const m = Math.exp(re[i]), p = im[i]; re[i] = m * Math.cos(p); im[i] = m * Math.sin(p); } fft(re, im, true);
  const h = buf(n); for (let i = 0; i < n; i++) h[i] = re[i] * (i > n * 0.7 ? Math.cos((i / n - 0.7) / 0.3 * Math.PI / 2) ** 2 : 1); return h;
}

// ---------------------------------------------------------------- spaces
/** A room: first reflections from the walls of a box, then a dense tail that loses its highs first. Stereo impulse response. */
export function room({ size = [7, 5, 3], t60 = 0.5, damp = 0.45, src = [0.3, 0.6, 0.4], mic = [0.65, 0.4, 0.5], gap = 0.25, early = 1, tail = 1, lo = 120, seed = 3, pre = 0 } = {}) {
  const r = rng(seed), n = Math.ceil((t60 * 1.25 + pre) * SR), out = [buf(n), buf(n)], vol = size[0] * size[1] * size[2], refl = Math.exp(-6.9 * Math.cbrt(vol) / 343 / t60 * 0.8), tm = clamp(Math.sqrt(vol) / 1000 * 2.2, 0.008, 0.09);
  [0, 1].forEach(c => {
    const e = buf(n), m = mic.map((v, i) => v * size[i] + (i === 1 ? (c ? gap / 2 : -gap / 2) : 0)), s = src.map((v, i) => v * size[i]), D0 = Math.hypot(...s.map((v, i) => v - m[i]));
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (let d = -3; d <= 3; d++) { const k = Math.abs(a) + Math.abs(b) + Math.abs(d); if (!k || k > 7) continue; const im = (q, i) => q % 2 ? (q + 1) * size[i] - s[i] : q * size[i] + s[i], D = Math.hypot(im(a, 0) - m[0], im(b, 1) - m[1], im(d, 2) - m[2]), t = (D - D0) / 343 + pre + (r() - 0.5) * 0.0006, i = t * SR, g = D0 / D * refl ** k * (r() < 0.5 ? -1 : 1) * (0.8 + r() * 0.4); if (i < 2 || i > n - 40) continue; const ip = i | 0, w = Math.ceil(1 + k * 2.2); for (let q = 0; q < w * 2; q++) e[ip + q] += g * early * Math.sin(Math.PI * (q + 0.5) / (w * 2)) / w; }
    // the tail in four bands, each with its own decay
    for (const [f0, f1, q] of [[lo, 500, 1.15], [500, 1800, 1], [1800, 5200, 1 - damp * 0.55], [5200, 15000, 1 - damp]]) { const x = noise(n, r); filt(x, 'hp', f0); filt(x, 'lp', f1); const T = t60 * Math.max(0.12, q); for (let i = 0; i < n; i++) { const t = i / SR - pre; e[i] += t < 0 ? 0 : x[i] * 10 ** (-3 * t / T) * (t < tm ? (t / tm) ** 2 : 1) * tail * 0.09 * Math.sqrt(0.5 / t60); } }
    out[c].set(e);
  });
  let p = 0; for (const x of out) for (const v of x) p += v * v; p = Math.sqrt(p / 2); for (const x of out) for (let i = 0; i < n; i++) x[i] /= p; return out;
}
/** The reverberation of ch in an impulse response, level in dB relative to the dry sound, which is left out. */
export function wet(ch, ir, level = 0, { lo = 150, hi = 9000 } = {}) { const g = dB(level), n = ch[0].length; return [0, 1].map(c => { const y = Float32Array.from(ch[c % ch.length]); filt(y, 'hp', lo); filt(y, 'lp', hi); const w = convolve(y, ir[c % ir.length]).slice(0, n); for (let i = 0; i < n; i++) w[i] *= g; return w; }); }

/** A spring tank: chirping, dispersive echoes that bounce up and down the coils. Returns the wet sound only, stereo. */
export function spring(x, { decay = 0.62, seed = 5, tone = 4200 } = {}) {
  const r = rng(seed), out = [buf(x.length), buf(x.length)];
  for (const [td, pan, a] of [[0.0373, -0.7, 0.62], [0.0431, 0.7, 0.6], [0.0492, 0.1, 0.64]]) {
    const D = Math.round(td * SR), line = buf(D + 64), M = 90, K = 5, z = buf(M * K), zo = buf(M * K), idx = new Int32Array(M), cut = 1 - Math.exp(-TAU * tone / SR), mod = r() * 9, len = line.length, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4); let w = 0, lp = 0, lp2 = 0, dc = 0;
    for (let i = 0; i < x.length; i++) {
      const d = D + Math.sin(i / SR * 2.1 + mod) * 3, rp = (w - d + len * 2) % len, ip = rp | 0, fr = rp - ip, back = line[ip] * (1 - fr) + line[(ip + 1) % len] * fr;
      let v = x[i] - back * decay;   // stretched all-passes smear each echo into a chirp
      for (let m = 0; m < M; m++) { const j = m * K + idx[m], y = a * v + z[j] - a * zo[j]; z[j] = v; zo[j] = y; idx[m] = idx[m] + 1 === K ? 0 : idx[m] + 1; v = y; }
      lp += cut * (v - lp); lp2 += cut * (lp - lp2); dc += 0.012 * (lp2 - dc); const s = lp2 - dc; line[w] = s; w = w + 1 === len ? 0 : w + 1; out[0][i] += s * gl * 0.6; out[1][i] += s * gr * 0.6;
    }
  }
  return out;
}
/** A steel plate (Dattorro's tank): smooth, bright, no room to it. Wet sound only. */
export function plate(ch, { decay = 0.55, damp = 0.35, pre = 0.012, lo = 180, hi = 8000 } = {}) {
  const N = ch[0].length, x = buf(N); for (let i = 0; i < N; i++) x[i] = (ch[0][i] + ch[ch.length - 1][i]) * 0.5; filt(x, 'hp', lo); filt(x, 'lp', hi);
  const S = SR / 29761, D = n => { const b = buf(Math.round(n * S) + 40); return { b, w: 0, n: Math.round(n * S) }; }, rd = (d, n) => { let j = d.w - n; if (j < 0) j += d.b.length; return d.b[j]; }, wr = (d, v) => { d.b[d.w] = v; d.w = d.w + 1 === d.b.length ? 0 : d.w + 1; }, ap = (d, v, g) => { const o = rd(d, d.n), y = v - g * o; wr(d, y); return o + g * y; };
  const p = D(pre * 29761), a = [142, 107, 379, 277].map(D), m1 = D(672), d1 = D(4453), a1 = D(1800), e1 = D(3720), m2 = D(908), d2 = D(4217), a2 = D(2656), e2 = D(3163), L = buf(N), R = buf(N), q = n => Math.round(n * S), t = [266, 2974, 1913, 1996, 1990, 187, 1066, 353, 3627, 1228, 2673, 2111, 335, 121].map(q); let l1 = 0, l2 = 0, f1 = 0, f2 = 0;
  for (let i = 0; i < N; i++) {
    wr(p, x[i]); let v = rd(p, p.n); v = ap(a[0], v, 0.75); v = ap(a[1], v, 0.75); v = ap(a[2], v, 0.625); v = ap(a[3], v, 0.625);
    let y = ap(m1, v + f2 * decay, -0.7); wr(d1, y); y = rd(d1, d1.n); l1 += (1 - damp) * (y - l1); y = ap(a1, l1 * decay, 0.5); wr(e1, y);
    let u = ap(m2, v + f1 * decay, -0.7); wr(d2, u); u = rd(d2, d2.n); l2 += (1 - damp) * (u - l2); u = ap(a2, l2 * decay, 0.5); wr(e2, u); f1 = rd(e1, e1.n); f2 = rd(e2, e2.n);
    L[i] = 0.6 * (rd(d2, t[0]) + rd(d2, t[1]) - rd(a2, t[2]) + rd(e2, t[3]) - rd(d1, t[4]) - rd(a1, t[5]) - rd(e1, t[6])); R[i] = 0.6 * (rd(d1, t[7]) + rd(d1, t[8]) - rd(a1, t[9]) + rd(e1, t[10]) - rd(d2, t[11]) - rd(a2, t[12]) - rd(e2, t[13]));
  }
  return [L, R];
}
/** Tape echo, wet sound only, swapping sides at each repeat. */
export function echo(ch, { time = 0.3, back = 0.35, tone = 2800, wow = 0.4 } = {}) { const len = Math.round(time * SR) + 200, N = ch[0].length, out = [buf(N), buf(N)], k = 1 - Math.exp(-TAU * tone / SR), l = [0, 1].map(() => ({ b: buf(len), lp: 0, hp: 0 })); let w = 0; for (let i = 0; i < N; i++) { const o = l.map((s, c) => { const d = time * SR + Math.sin(i / SR * 3.7 + c) * wow * 12, rp = (w - d + len * 2) % len, ip = rp | 0, f = rp - ip, v = s.b[ip] * (1 - f) + s.b[(ip + 1) % len] * f; s.lp += k * (v - s.lp); s.hp += 0.02 * (s.lp - s.hp); return s.lp - s.hp; }); for (const c of [0, 1]) { l[c].b[w] = Math.tanh((ch[c % ch.length][i]) + o[1 - c] * back); out[c][i] = o[c]; } w = (w + 1) % len; } return out; }

// ---------------------------------------------------------------- distortion at four times the rate, so nothing folds back down
const FIR = (() => { const n = 95, h = buf(n), c = 47; let s = 0; for (let i = 0; i < n; i++) { const x = i - c, w = 0.42 - 0.5 * Math.cos(TAU * i / 94) + 0.08 * Math.cos(2 * TAU * i / 94); h[i] = (x ? Math.sin(Math.PI * x * 0.235) / (Math.PI * x) : 0.235) * w; s += h[i]; } return h.map(v => v / s); })();
export function shape(x, f) {
  const O = 4, H = 95, y = buf(x.length), hist = buf(H), nb = 24, inb = buf(nb); let p = 0, ip = 0;
  for (let i = 0; i < x.length; i++) { inb[ip] = x[i]; ip = ip + 1 === nb ? 0 : ip + 1; for (let o = 0; o < O; o++) { let v = 0; for (let k = o, q = ip - 1; k < H; k += O) { if (q < 0) q += nb; v += FIR[k] * inb[q]; q--; } hist[p] = f(v * O); p = p + 1 === H ? 0 : p + 1; } let s = 0; for (let k = 0, q = p - 1; k < H; k++, q--) { if (q < 0) q += H; s += FIR[k] * hist[q]; } y[i] = s; }
  return y;
}
/** Guitar and bass speakers, drawn after measured curves of well-known kinds. */
export const CAB = {
  twin: curveIR([[60, -14], [100, -2], [150, 1], [400, -1], [800, -2.5], [1600, 0], [2600, 4], [3600, 3], [4800, -4], [6000, -14], [9000, -34], [16000, -60]]),
  brit: curveIR([[50, -20], [85, -3], [120, 2.5], [200, 0.5], [420, -3], [800, -1], [1500, 1.5], [2400, 5], [3300, 4], [4200, -1], [5200, -13], [7000, -28], [12000, -55]]),
  bass: curveIR([[30, -12], [55, 0], [90, 2], [200, 0], [500, -2], [900, 0], [1800, -1], [2800, -6], [4000, -14], [7000, -30], [12000, -50]]),
};
/** drive 0..1; `clean` is a loud American combo just starting to give, `crunch` a British half stack, `lead` the same turned right up. */
export function amp(src, kind = 'clean', { drive = 0.5, cab, bright = 0, mid = 0 } = {}) {
  const x = Float32Array.from(src); let y;
  if (kind === 'clean') { filt(x, 'hp', 70); filt(x, 'pk', 600, 0.6, -3); filt(x, 'hs', 2600, 0.7, 2.5 + bright); const g = 1 + drive * 5; y = shape(x, v => { v = v * g + 0.06; return v > 0 ? Math.tanh(v) : 0.9 * Math.tanh(v * 1.08); }); filt(y, 'hp', 40); return convolve(y, CAB[cab || 'twin']).slice(0, x.length); }
  const hot = kind === 'lead'; filt(x, 'hp', hot ? 130 : 105); filt(x, 'pk', 750, 0.7, 5); filt(x, 'lp', 7500); const g1 = (hot ? 14 : 5) * (0.4 + drive * 1.2), g2 = hot ? 3.4 : 2.2; y = shape(x, v => { v = v * g1 + 0.12; return v > 0 ? 1 - Math.exp(-v) : Math.tanh(v * 0.8); }); filt(y, 'hp', 55); filt(y, 'lp', 6500); let sag = 0; for (let i = 0; i < y.length; i++) { const a = Math.abs(y[i]); sag += (a > sag ? 0.0009 : 0.00006) * (a - sag); y[i] *= 1 - sag * 0.35; } y = shape(y, v => Math.tanh(v * g2 + 0.05)); filt(y, 'hp', 65); filt(y, 'pk', 480, 0.8, -3 + mid); filt(y, 'hs', 2200, 0.7, 1.5 + bright); return convolve(y, CAB[cab || 'brit']).slice(0, x.length);
}

// ---------------------------------------------------------------- level control
/** A compressor on linked channels; side is an optional other signal that drives it. Returns the gain curve. */
export function comp(ch, { thr = -18, ratio = 3, att = 0.01, rel = 0.15, knee = 6, make = 0, side = null, hp = 0 } = {}) {
  const n = ch[0].length, key = (side || ch).map(x => hp ? filt(Float32Array.from(x), 'hp', hp) : x), ka = Math.exp(-1 / (att * SR)), kr = Math.exp(-1 / (rel * SR)), G = buf(n), mk = dB(make); let g = 0, e = 0;
  for (let i = 0; i < n; i++) { let a = 0; for (const x of key) a = Math.max(a, Math.abs(x[i] || 0)); e = Math.max(a, e * 0.9995); const l = toDB(e) - thr, over = l < -knee / 2 ? 0 : l > knee / 2 ? l : (l + knee / 2) ** 2 / (2 * knee), want = -over * (1 - 1 / ratio); g = want < g ? ka * g + (1 - ka) * want : kr * g + (1 - kr) * want; G[i] = dB(g) * mk; }
  for (const x of ch) for (let i = 0; i < n; i++) x[i] *= G[i]; return G;
}
/** Look-ahead limiter: the gain curve that keeps the peaks of ch under `top`, those between samples included. */
export function limitCurve(ch, top = 0.89, look = 0.004, rel = 0.09) {
  const n = ch[0].length, L = Math.round(look * SR), need = buf(n).fill(1); for (const x of ch) for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(x[i]), Math.abs((x[i] + (x[i + 1] || 0)) * 0.625 - ((x[i - 1] || 0) + (x[i + 2] || 0)) * 0.125)); if (p > top) need[i] = Math.min(need[i], top / p); }
  const min = buf(n), dq = new Int32Array(n); let h = 0, t = 0; for (let i = 0; i < n + L; i++) { if (i < n) { while (t > h && need[dq[t - 1]] >= need[i]) t--; dq[t++] = i; } const c = i - L; if (c >= 0) { while (dq[h] < c - L) h++; min[c] = need[dq[h]]; } }
  const kr = Math.exp(-1 / (rel * SR)); let g = 1; for (let i = 0; i < n; i++) { g = min[i] < g ? min[i] : kr * g + (1 - kr) * min[i]; min[i] = g; }
  const out = buf(n); let s = L * min[0]; for (let i = 0; i < n + L; i++) { s += min[Math.min(i, n - 1)] - min[Math.max(0, i - L)]; const c = i - (L >> 1); if (c >= 0 && c < n) out[c] = s / L; } return out;
}
export const mul = (ch, G, at = 0) => { for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= G[clamp(i + at, 0, G.length - 1)]; return ch; };
export const gain = (ch, g) => { for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= g; return ch; };
export const peak = ch => { let p = 0; for (const x of ch) for (const v of x) { const a = v < 0 ? -v : v; if (a > p) p = a; } return p; };
export const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
/** Integrated loudness (ITU BS.1770) in LUFS, gated. */
export function lufs(ch) {
  const k = ch.map(x => filt(filt(Float32Array.from(x), 'hs', 1681.97, 0.7072, 4), 'hp', 38.13, 0.5003)), B = Math.round(0.4 * SR), H = B >> 2, bl = []; for (let s = 0; s + B <= k[0].length; s += H) { let p = 0; for (const x of k) for (let i = s; i < s + B; i++) p += x[i] * x[i]; bl.push(p / B * (ch.length === 1 ? 2 : 1)); }
  const L = p => -0.691 + 10 * Math.log10(p + 1e-12), mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length); let g = bl.filter(p => L(p) > -70); if (!g.length) return -99; const cut = L(mean(g)) - 10; g = g.filter(p => L(p) > cut); return L(mean(g));
}
/** Adds ch into a stereo pair at sample `at`. Pan lowers the far side, so a stereo recording keeps its picture. */
export function mixInto(out, ch, at, g = 1, pan = 0) { const gl = g * Math.cos(clamp(pan, 0, 1) * Math.PI / 2), gr = g * Math.cos(clamp(-pan, 0, 1) * Math.PI / 2), a = ch[0], b = ch[1] || ch[0], L = out[0], R = out[1] || null, s = Math.max(0, -at), e = Math.min(a.length, L.length - at); for (let i = s; i < e; i++) { L[at + i] += a[i] * gl; if (R) R[at + i] += b[i] * gr; } }
export const fade = (x, a = 0, b = 0) => { const na = Math.min(x.length, Math.round(a * SR)), nb = Math.min(x.length, Math.round(b * SR)); for (let i = 0; i < na; i++) x[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / na); for (let i = 0; i < nb; i++) x[x.length - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / nb); return x; };
/** Pitch of a sound in MIDI notes, near `want` if given, and how periodic it is: normalised autocorrelation over a steady stretch. */
export function pitchOf(x, want = 0, at = 0.12, span = 0.3) {
  const s = Math.min(Math.round(at * SR), Math.max(0, x.length - 8000)), y = filt(x.slice(s, s + Math.round((span + 0.07) * SR)), 'lp', want ? Math.max(700, hz(want) * 3) : 1800), n = Math.min(y.length - 1700, Math.round(span * SR)); if (n < 1000) return [0, 0]; const lo = want ? SR / hz(want + 1.3) : 20, hi = want ? SR / hz(want - 1.3) : 1500, mem = {}, C = l => mem[l] ??= (() => { let a = 0, b = 0, d = 0; for (let i = 0; i < n; i++) { const u = y[i], v = y[i + l]; a += u * v; b += u * u; d += v * v; } return a / Math.sqrt(b * d + 1e-20); })(); let best = -2, bl = 0;
  for (let l = Math.floor(lo); l <= Math.ceil(hi) && l < y.length - n; l++) if (C(l) > best + (want ? 0 : 0.012)) { best = C(l); bl = l; } if (!bl) return [0, 0];
  let k = 1; while (bl * (k + 1) + 2 < y.length - n && k < 12) k++; let bk = bl * k, bb = -2; for (let q = 2; q <= k; q++) { const g = Math.round(bk / k * q); bb = -2; let w = g; for (let l = g - 2; l <= g + 2; l++) if (C(l) > bb) { bb = C(l); w = l; } bk = w / q * k; } if (k === 1) bk = bl; bk = Math.round(bk); const a = C(bk - 1), b = C(bk), d = C(bk + 1), off = clamp((a - d) / (2 * (a - 2 * b + d) || 1), -1, 1); return [69 + 12 * Math.log2(SR * k / (bk + off) / 440), best];
}
