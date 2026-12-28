/* What every sound effect is made of. Each game is { scale, lift, notes, items, loops }; lift makes all its single sounds louder, in dB:
   items  name: [how loud in dB, [take, take, ...]]     played by name, never the same take twice running
   loops  name: { x, at: [strength, dB], ... }          a running sound; `at` says how loud it is when the game asks for that strength
   notes  [instrument, [pitches], how it is recorded]   for S.tone(); scale is the key of that game's music
   Recordings are FSD50K clips by number (d = dev, e = eval); what is modelled says so. */
import { C, cut, hit, many, clean, layer, flat, seam, steady, grains, ring, shaped, bump, norm, noise, pink, rng, eq, filt, buf, fade, resample, SR, dB, TAU } from './cutter.mjs'; import { note, drum } from './library.mjs'; import { amp, room, wet, comp } from './dsp.mjs';
const loop = (id, a, b, len, e, { fl = 0.7, xf = 0.5, den = 0, w = 0.3 } = {}) => { let x = cut(id, a, b, { e, fi: 0.001, fo: 0.001 }); if (den) x = clean(x, den); return seam(flat(x, fl, w), len, xf); };
/** Filters a finished loop without spoiling its seam: it goes round once before it counts. */
const round = (x, e) => { const y = buf(x.length * 2); y.set(x); y.set(x, x.length); return eq([y], e)[0].slice(x.length); };
// Passing by: the pitch falls as it goes past, and it is loudest just then
const by = (x, by, mid) => { const n = Math.round(x.length * 0.94), y = buf(n); let p = 0; for (let i = 0; i < n; i++) { const u = i / n, w = (u - mid) * 9, k = 1 - by * 0.5 * w / Math.sqrt(1 + w * w), j = Math.floor(p); if (j + 1 >= x.length) break; y[i] = (x[j] + (x[j + 1] - x[j]) * (p - j)) * (1 / (1 + (w * 0.55) ** 2)) * Math.min(1, u * 8, (1 - u) * 6); p += k; } return y; };
// Overtones made from the sound itself, so that a phone speaker, which plays nothing below about 250 Hz, still lets you hear a low engine
const grit = (x, amt) => { const n = x.length, y = buf(n * 2); y.set(x); y.set(x, n); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); for (let i = 0; i < y.length; i++) { const v = y[i] / p * 3.2; y[i] = Math.tanh(v + 0.25 * v * v) * p; } filt(y, 'hp', 320); filt(y, 'hp', 320); return x.map((v, i) => v + amt * y[i + n]); };
const R = rng(77), rev = x => Float32Array.from(x).reverse();
/** Notes on a real instrument, dry enough to sit under anything. */
const notes = (inst, ps, secs, how = ch => ch, opt = {}) => ps.map((m, i) => { const q = note(inst, m, 0.72, secs, rng(100 + i), opt), ch = how(q.ch.map(x => Float32Array.from(x))), x = buf(ch[0].length); for (let k = 0; k < x.length; k++) x[k] = (ch[0][k] + (ch[1] || ch[0])[k]) / 2; let s = 0; const top = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0); while (s < x.length && Math.abs(x[s]) < top * 0.06) s++; return [m, fade(x.slice(Math.max(0, s - 60), Math.max(0, s - 60) + Math.round(secs * SR)), 0.001, secs * 0.4)]; });
const small = room({ size: [4, 3.4, 2.7], t60: 0.28, damp: 0.5 }), hall = room({ size: [14, 10, 6], t60: 0.9, damp: 0.5, seed: 9 });
const inRoom = (lv, ir = small) => ch => { const w = wet(ch, ir, lv); return ch.map((x, c) => { for (let i = 0; i < x.length; i++) x[i] += w[c][i]; return x; }); };
/** Wind that moves: a real recording, with a slow swell of its own added so that it never sits there as plain hiss. */
const wind = (id, a, len = 3.6) => { const x = loop(id, a, a + len + 1.2, len, [['hp', 140], ['pk', 420, 0.8, 3], ['lp', 3800], ['lp', 5200]], { fl: 0.5, xf: 0.9 }); for (let i = 0; i < x.length; i++) x[i] *= 1 + 0.3 * Math.sin(TAU * i / x.length) + 0.18 * Math.sin(TAU * 3 * i / x.length + 1); return x; };
const whoosh = [['d77936', 0.35, 1.2], ['d77937', 0.3, 1.1], ['d77938', 0.25, 1.05]], wh = ({ e = [], ...o } = {}) => whoosh.map(([id, a, b]) => cut(id, a, b, { fi: 0.12, fo: 0.3, e: [['hp', 240], ['hp', 240], ['hs', 1200, 0.6, 7], ...e], ...o }));
const body = (o = {}) => [hit('d346692', 0.5, 0.45, o), hit('d346694', 0.5, 0.5, o), hit('d346695', 0.65, 0.4, o)], thumps = (n, o = {}) => many('d400188', n, 0.24, { gap: 0.7, hp: 80, e: [['hp', 95], ['pk', 210, 0.8, 2], ['pk', 620, 0.7, 9], ['pk', 1900, 0.8, 6]], ...o });   // a phone cannot play the bottom of a thump, so its knock is brought forward

export const COMMON = { items: () => ({
  click: [-25, many('d202909', 3, 0.05, { gap: 0.6, hp: 900 }).map(x => layer([x], [hit('d414763', 0.1, 0.07), -10]))],
  thud: [-17, thumps(3)],
  knock: [-18, ['d406271', 'd406274', 'd406276'].map(id => cut(id, 0, 0.22, { e: [['hp', 120]], fo: 0.12 }))],
  whoosh: [-23, wh({ rate: 1.5, })],
  brush: [-24, many('d208689', 3, 0.22, { gap: 1.2, from: 3, hp: 800, e: [['hp', 700], ['lp', 9000]] })],
  scrape: [-22, [cut('d169547', 0.35, 0.72, { e: [['hp', 300]] }), cut('d169547', 1.45, 1.85, { e: [['hp', 300]] }), cut('d169547', 2.5, 2.9, { e: [['hp', 300]] })]],
  dirt: [-20, many('d398778', 3, 0.3, { gap: 0.6, hp: 400, e: [['hp', 160], ['pk', 700, 0.8, 3], ['lp', 7000]] })],
  gust: [-23, [cut('d182920', 1.6, 3.9, { rate: 1.5, fi: 0.35, fo: 0.8, e: [['hp', 200], ['lp', 3600]] })]],
  cheer: [-22, [cut('d221568', 1.0, 3.2, { fi: 0.12, fo: 1.2, e: [['hp', 220], ['hs', 5000, 0.7, -3]] })]],
}) };

export const GAMES = {
  skate: { scale: [4, 7, 9, 11, 2], items: () => ({
    ollie: [-14, [hit('d105073', 2.55, 0.26), hit('d105077', 0.5, 0.26), hit('d105054', 0.55, 0.28), hit('d105064', 0.25, 0.26)].map(x => eq([x], [['hp', 150], ['pk', 2200, 0.8, 3]])[0])],
    land: [-15, [hit('d196705', 0.8, 0.36), hit('d105068', 0.6, 0.3), hit('d105067', 0.42, 0.3), hit('d196703', 6.2, 0.34)].map((x, i) => layer([eq([x], [['hp', 90], ['pk', 450, 0.8, 2]])[0]], [thumps(4)[i], -9]))],
    bail: [-14, [layer([body()[0]], [hit('d196703', 11.4, 0.9), -5, 0.1]), layer([body()[2]], [hit('d196703', 3.0, 1.0), -6, 0.06])]],
    clack: [-16, [hit('d196703', 9.0, 0.24), hit('e348326', 3.2, 0.24), hit('e348326', 6.95, 0.24)].map(x => eq([x], [['hp', 250], ['pk', 3000, 0.8, 3]])[0])],
    scuff: [-24, [cut('d105069', 0, 0.42, { e: [['hp', 400]] }), cut('d105082', 0, 0.45, { e: [['hp', 400]] })]],
    flick: [-20, [hit('d105078', 0.05, 0.16), hit('d105076', 0.3, 0.16)].map(x => eq([x], [['hp', 500]])[0])],
    cone: [-17, many('d340611', 2, 0.3, { gap: 0.4, e: [['hp', 140], ['pk', 900, 0.8, 3]] })],
    horn: [-20, [cut('d331540', 1.85, 2.3, { fo: 0.1, e: [['hp', 250], ['lp', 5000]] }), cut('d331542', 2.62, 3.05, { fo: 0.1, e: [['hp', 250], ['lp', 5000]] })]],
    passing: [-23, [cut('d254508', 6.2, 8.6, { rate: 1.6, fi: 0.4, fo: 0.6, e: [['hp', 160], ['lp', 5000]] })]],
  }), loops: () => ({
    roll: { x: loop('d322458', 2.0, 4.6, 1.9, [['hp', 160], ['pk', 700, 0.7, 3], ['lp', 6500]], { fl: 0.95, w: 0.03 }), at: [0.36, -31], rate: 0.32, f0: 300, cut: [9, 1500, 9000] },
    grind: { x: (() => { const g = loop('d105081', 0.05, 1.85, 1.3, [['hp', 500]], { fl: 0.9, w: 0.05, xf: 0.3 }), n = noise(1.9 * SR, R), d = buf(n.length); for (let i = 0; i < n.length; i++) d[i] = n[i] * (R() < 0.02 ? 1 : 0.12); const m = ring(d, [[640, 0.09, 1], [1490, 0.07, 0.8], [2310, 0.06, 0.8], [3720, 0.05, 0.6], [5150, 0.04, 0.35]], 1.9); return layer([norm(g, 0.4), 0], [norm(seam(flat(m, 0.8, 0.08), 1.3, 0.3), 0.4), -5]).subarray(0, g.length); })(), at: [0.35, -25] },   // the board's own scrape over a modelled steel rail
    wind: { x: wind('e344887', 2), at: [0.3, -37], cut: [2.2, 700, 4000] },
  }), notes: () => notes('gretsch', [64, 71, 78, 82], 0.95, ch => { const y = amp(ch[0], 'crunch', { drive: 0.35 }); return inRoom(-10)([y, Float32Array.from(y)]); }) },

  moto: { lift: 2.5, scale: [2, 5, 7, 9, 0], items: () => ({
    shift: [-24, [cut('d200974', 0.25, 0.36), cut('d200974', 0.86, 0.98), hit('d386209', 0.3, 0.09)].map(x => layer([eq([x], [['hp', 250], ['lp', 5500]])[0]], [thumps(1)[0].slice(0, 4000), -14]))],
    land: [-14, thumps(3).map((x, i) => layer([x], [many('d398778', 3, 0.34, { gap: 0.6, hp: 400, e: [['hp', 220]] })[i], -6, 0.015], [hit('d405043', [4.4, 5.6, 6.1][i], 0.2), -14, 0.02]))],
    crash: [-13, [layer([hit('d187136', 0.45, 0.8)], [cut('d346300', 3.62, 4.7, { e: [['hp', 120]] }), -7], [cut('d169547', 0.5, 1.7), -8, 0.15]), layer([body()[1]], [cut('d346299', 3.6, 4.7, { e: [['hp', 200]] }), -8, 0.03], [cut('d169547', 1.6, 2.9), -8, 0.2])]],
    splash: [-17, [hit('d404829', 0.1, 0.8), cut('d164595', 0.88, 1.7)].map(x => eq([x], [['hp', 200]])[0])],
    rough: [-18, [cut('d152657', 1.0, 1.7, { fi: 0.03, e: [['hp', 200], ['lp', 7000]] }), cut('d152657', 1.5, 2.2, { fi: 0.03, e: [['hp', 200], ['lp', 7000]] })]],
    clash: [-17, [layer([hit('d405043', 24.4, 0.3), 0], [thumps(2)[1], -10]), layer([hit('e138961', 3.8, 0.3), 0], [thumps(2)[0], -10])]],
    steam: [-26, [cut('d340251', 0.1, 1.8, { fi: 0.05, fo: 0.9, e: [['hp', 900], ['lp', 8000]] })]],
    gate: [-17, [layer([hit('d386209', 0.3, 0.2)], [hit('d405043', 5.6, 0.4), -2, 0.03], [thumps(1)[0], -10, 0.03])]],
    pass: [-20, [cut('e148854', 11.0, 13.2, { rate: 1.25, fi: 0.4, fo: 0.7, e: [['hp', 150]] })]],
  }), loops: () => ({
    engine: { engine: 1, parts: [['e148855', 19.7, 21.2, 32, 44, -1], ['e148855', 17.3, 19.3, 48, 84, 0], ['e148855', 15.3, 17, 76, 140, 0], ['d192395', 2.05, 3.95, 115, 160, 0]].map(([id, a, b, lo, hi, g], k) => { const [x, f] = steady(id, a, b, lo, hi, 1.1); return { x: round(x, [['hp', 70], ['pk', 220, 0.8, k < 3 ? 2 : 4], ['pk', 2800, 0.8, k < 3 ? 1 : -3], ['lp', 7500]]), base: f / 0.66, g }; }), at: [0.1, -27.5] },
    dirt: { x: loop('d218301', 4, 7.2, 2.4, [['hp', 200], ['pk', 900, 0.8, 3], ['lp', 6500]], { fl: 0.8, w: 0.1 }), at: [0.3, -35], rate: 0.25, f0: 400, cut: [8, 1200, 7000] },
    wind: { x: wind('e344887', 8), at: [0.3, -40], cut: [2.2, 700, 4000] },
  }), notes: () => notes('gretsch', [57, 64, 69, 76], 0.95, ch => { const y = amp(ch[0], 'lead', { drive: 0.4 }); return inRoom(-11)([y, Float32Array.from(y)]); }) },

  surf: { scale: [9, 0, 2, 4, 7], items: () => ({
    splash: [-18, [cut('d164595', 0.88, 1.75), hit('d404829', 0.1, 0.85), cut('d316579', 0.02, 0.9)].map(x => eq([x], [['hp', 160]])[0])],
    wipeout: [-13, [layer([cut('e196676', 2.75, 5.2, { fi: 0.02, fo: 1.4, e: [['hp', 90]] })], [cut('d411761', 9.6, 11.4, { e: [['lp', 1400]], fi: 0.3 }), -6, 0.7])]],
    cutback: [-19, [cut('d425873', 1.0, 1.9, { fi: 0.12, fo: 0.5, e: [['hp', 350]] }), cut('d425873', 4.0, 4.9, { fi: 0.12, fo: 0.5, e: [['hp', 350]] }), cut('d316582', 0.1, 1.0, { fi: 0.08, fo: 0.5, e: [['hp', 300]] })]],
    bigset: [-19, [cut('d376799', 18.9, 21.6, { fi: 0.7, fo: 1.2, e: [['hp', 70], ['pk', 300, 0.7, 4]] })]],
    slap: [-15, [layer([cut('d199453', 0.25, 0.7)], [cut('d316593', 0.03, 0.6), -4])]],
  }), loops: () => ({
    roar: { x: loop('e222468', 2, 7.2, 4, [['hp', 80], ['pk', 260, 0.7, 2], ['lp', 5200]], { fl: 0.4, xf: 1 }), at: [1, -30], cut: [5, 700, 6500] },
    wash: { x: loop('d425072', 9.4, 11.6, 1.7, [['hp', 500], ['lp', 8000]], { fl: 0.8, xf: 0.45 }), at: [0.3, -39], cut: [3, 1500, 9000] },
    carve: { x: loop('d425873', 1.0, 4.6, 2.6, [['hp', 420], ['lp', 9000]], { fl: 0.7, w: 0.12, xf: 0.6 }), at: [0.3, -30], cut: [3, 1500, 9000] },
  }), notes: () => notes('gretsch', [57, 64, 69, 76, 81], 0.95, ch => { const y = amp(ch[0], 'clean', { drive: 0.25, bright: 3 }); return inRoom(-8)([y, Float32Array.from(y)]); }) },

  climb: { lift: -1.5, scale: [2, 5, 7, 9, 0], items: () => ({
    hold: [-19, many('d430599', 5, 0.2, { gap: 0.3, e: [['hp', 140], ['pk', 1400, 0.8, 4], ['lp', 8000]] })],
    ice: [-18, [hit('e342546', 0.55, 0.3), hit('e342546', 2.5, 0.3), hit('e342546', 4.1, 0.34), hit('e342546', 0.55, 0.34, { rate: 0.8 }), hit('d28658', 13.6, 0.3)].map(x => eq([x], [['hp', 200]])[0])],
    warn: [-15, [0, 1].map(i => { const n = noise(0.75 * SR, R), y = buf(n.length); let p = 0, q = 0; for (let k = 0; k < n.length; k++) { const u = k / n.length, f = (i ? 2100 : 1900) * 2 ** (-1.25 * u) * (1 + 0.012 * Math.sin(k / SR * 60)), r = 0.992, v = 2 * r * Math.cos(TAU * f / SR) * p - r * r * q + n[k]; q = p; p = v; y[k] = v * Math.min(1, u * 7) * (1 - u) ** 1.6 * (0.75 + 0.25 * Math.sin(k / SR * 47 + 2 * Math.sin(k / SR * 19))); } return layer([eq([hit('e342546', i ? 4.1 : 0.55, 0.3)], [['hp', 200]])[0], 0], [norm(y, 0.3), 1, 0.05]); })],   // falling ice: a real crack high up, then the air it whistles through (modelled)
    crumble: [-17, [cut('d169547', 0.4, 1.4), cut('d169547', 1.5, 2.6)].map((x, i) => layer([eq([x], [['hp', 200]])[0]], [many('e369981', 2, 0.35, { gap: 2, hp: 100 })[i], -4, 0.12 + i * 0.1]))],
    rock: [-15, many('e369981', 3, 0.5, { gap: 2, hp: 100, e: [['hp', 60], ['pk', 500, 0.7, 4], ['pk', 1800, 0.7, 4]] })],
    fall: [-15, [layer([wh({ rate: 0.8 })[0]], [body()[0], 0, 0.75], [cut('d169547', 0.4, 1.2), -8, 0.8])]],
    clip: [-24, [hit('e138961', 3.8, 0.25), hit('e138961', 10.2, 0.25), hit('d405043', 5.6, 0.22)].map(x => eq([x], [['hp', 700]])[0])],
    chalk: [-28, [cut('d208689', 4.3, 4.6), cut('d208689', 8.1, 8.4)].map((x, i) => layer([eq([x], [['hp', 1500], ['lp', 8000]])[0]], [eq([many('d430599', 5, 0.12, { gap: 0.3 })[i]], [['hp', 300], ['lp', 3000]])[0], -4, 0.06]))],
    thunder: [-16, [cut('e347855', 0.3, 2.5, { fi: 0.01, fo: 1.4, e: [['hp', 60], ['pk', 350, 0.7, 5]] }), cut('d38246', 3.9, 6.0, { fi: 0.2, fo: 1.2, e: [['hp', 60], ['pk', 350, 0.7, 5]] })]],
  }), loops: () => ({
    wind: { x: loop('d145230', 7, 13.0, 4.4, [['hp', 160], ['lp', 4500]], { fl: 0.35, xf: 1.6, w: 0.8 }), at: [0.13, -38], cut: [4, 1100, 5000] },
    storm: { x: loop('e344887', 1, 6.4, 4, [['hp', 90], ['pk', 350, 0.7, 3], ['lp', 3500]], { fl: 0.3, xf: 1.2 }), at: [0.55, -30], cut: [6, 700, 4000] },
  }), notes: () => notes('zither', [69, 74, 81, 86], 1.3, inRoom(-7, hall)) },

  drive: { scale: [2, 5, 7, 9, 0], items: () => ({
    shift: [-25, [cut('d200974', 0.25, 0.36), hit('e126043', 1.0, 0.1), hit('e126043', 1.5, 0.12)].map(x => layer([eq([x], [['hp', 200], ['lp', 4500]])[0]], [thumps(1)[0].slice(0, 4000), -13]))],
    crash: [-12, [cut('d346299', 3.58, 4.98, { fo: 0.8, e: [['hp', 70], ['pk', 500, 0.7, 2]] }), layer([cut('d346300', 3.58, 4.8, { fo: 0.7, e: [['hp', 70]] })], [hit('d369106', 0.03, 0.5), -8, 0.02])]],
    bump: [-17, thumps(3).map((x, i) => layer([x], [hit('e126043', 1.5, 0.15), -8], [hit('d340611', [1.3, 2.6, 4.1][i], 0.2), -8]))],
    scrape: [-18, [layer([ring(shaped(noise(0.8 * SR, R), (t, u) => (R() < 0.02 + 0.06 * Math.abs(Math.sin(t * 23 + 3 * Math.sin(t * 11))) ? 1 : 0.06) * Math.sin(Math.PI * u) ** 0.6 * (0.3 + 0.7 * Math.sin(t * 31 + 4 * Math.sin(t * 13)) ** 2)), [[820, 0.12, 1], [1730, 0.1, 0.9], [2950, 0.08, 0.7], [4300, 0.06, 0.5]], 0.8), 6], [cut('d169547', 0.5, 1.3, { e: [['hp', 500]] }), -2])]],   // modelled steel over real gravel
    skid: [-20, [cut('d71737', 5.85, 6.6, { fi: 0.03, fo: 0.3, e: [['hp', 300]] }), cut('d71738', 6.2, 6.9, { fi: 0.03, fo: 0.3, e: [['hp', 300]] })]],
    can: [-17, [layer([hit('d340611', 0.45, 0.3)], [cut('d411761', 1.0, 1.7, { rate: 0.9, fo: 0.3 }), -4, 0.08])]],
    cone: [-17, many('d340611', 2, 0.28, { gap: 0.4, from: 3, e: [['hp', 160], ['pk', 1000, 0.8, 3]] })],
    horn: [-19, [cut('d331540', 1.85, 2.35, { fo: 0.1, e: [['hp', 220], ['lp', 5000]] }), cut('d331542', 4.32, 4.78, { fo: 0.12, e: [['hp', 220], ['lp', 5000]] }), cut('d431841', 1.95, 2.45, { fo: 0.1, e: [['hp', 220], ['lp', 5000]] })]],
    near: [-20, [by(cut('d254508', 6.2, 8.6, { rate: 1.9, e: [['hp', 160], ['pk', 1300, 0.7, 4], ['lp', 6500]] }), 0.13, 0.42), layer([by(cut('d254508', 4.6, 6.6, { rate: 2.2, e: [['hp', 200], ['pk', 1600, 0.7, 4], ['lp', 6500]] }), 0.15, 0.4)], [wh({ rate: 1.1 })[1], -7])]],
    boost: [-18, [layer([cut('d127981', 0.75, 1.75, { fi: 0.04, fo: 0.5, e: [['hp', 80]] })], [cut('d182920', 2.2, 3.4, { fi: 0.2, fo: 0.6, e: [['hp', 500]] }), -8])]],
    bell: [-23, [cut('d192761', 0.05, 0.85, { fo: 0.4 })]],
    stall: [-19, [cut('d401554', 0.05, 0.85, { fo: 0.25, e: [['hp', 80]], g: 6 })]],
  }), loops: () => ({
    engine: { engine: 1, parts: [['d401552', 0, 3.1, 24, 32, -2], ['d90404', 2.9, 4, 50, 70, 0], ['d90404', 4.8, 6.15, 100, 145, 0]].map(([id, a, b, lo, hi, g], k) => { const [x, f] = steady(id, a, b, lo, hi, 1.2); return { x: round(grit(x, 0.55), [['hp', 60], ['pk', 260, 0.8, k ? 2 : 6], ['pk', 1100, 0.7, 5], ['lp', 6000]]), base: f / 0.82, g }; }), at: [0.09, -28.5] },
    tyres: { x: loop('d71739', 4, 8, 3, [['hp', 350], ['pk', 1100, 0.8, -3], ['lp', 5000]], { fl: 0.6, xf: 0.7 }), at: [0.3, -30], cut: [5, 1500, 6000] },
    wind: { x: wind('e344887', 11), at: [0.3, -40], cut: [2.2, 700, 4000] },
  }), notes: () => notes('rhodes', [62, 67, 72, 77], 1.1, inRoom(-13)) },

  kayak: { lift: 2, scale: [7, 9, 11, 2, 4], items: () => ({
    paddle: [-22, ['d316593', 'd316596', 'd316595', 'd316581', 'd316589'].map(id => cut(id, 0.03, 0.65, { fi: 0.02, fo: 0.35, e: [['hp', 220]] }))],
    splash: [-16, [cut('d164595', 0.88, 1.75), hit('d404829', 0.1, 0.85), cut('d316574', 0.1, 1.1)].map(x => eq([x], [['hp', 120]])[0])],
    boof: [-14, [hit('d340611', 0.45, 0.4), hit('d340611', 3.2, 0.4)].map((x, i) => layer([eq([x], [['pk', 180, 0.8, 5]])[0]], [i ? hit('d404829', 0.1, 0.85) : cut('d316579', 0.02, 1), -3, 0.04]))],
    rock: [-15, [hit('d369106', 0.03, 0.4), hit('d340611', 2.2, 0.32), hit('d340611', 5.2, 0.32)].map((x, i) => layer([eq([x], [['hp', 110], ['pk', 1100, 0.8, 3]])[0]], [cut('d169547', 0.4 + i, 0.75 + i, { e: [['hp', 500]] }), -9]))],
    gurgle: [-23, [cut('d411761', 5.55, 6.1), cut('d411761', 15.0, 15.8)]],
    flip: [-15, [layer([cut('d199453', 0.25, 1.2)], [cut('d411761', 9.6, 11.2, { fi: 0.2, fo: 0.7, e: [['lp', 1800]] }), -3, 0.35])]],
    gate: [-20, [cut('d406273', 0, 0.25), cut('d406270', 0, 0.25)]],
  }), loops: () => ({
    river: { x: loop('d349071', 4, 8.4, 3, [['hp', 160], ['pk', 700, 0.7, 2], ['lp', 6000]], { fl: 0.5, xf: 1 }), at: [0.3, -35], cut: [6, 1500, 7000] },
    babble: { x: round(grains(['d411761'], 3.4, { size: [0.07, 0.19], every: 0.045, rate: [0.75, 1.7], seed: 12, hp: 250, loud: 0.8 }), [['hp', 250], ['lp', 5500]]), at: [0.3, -39] },   // bubbles of one recording, scattered: in order they glug like a bottle
    falls: { x: loop('e352902', 5, 9.4, 3.2, [['hp', 90], ['pk', 300, 0.7, 2], ['lp', 5500]], { fl: 0.6, xf: 1 }), at: [0.5, -28], cut: [7, 900, 6500] },
    wind: { x: wind('e344887', 5, 2.6), at: [0.3, -41], cut: [2.2, 700, 4000] },
  }), notes: () => notes('banjo', [62, 67, 71], 0.8, inRoom(-14)) },

  wing: { scale: [2, 4, 6, 9, 11], items: () => ({
    near: [-18, wh()],
    skim: [-20, [cut('d335176', 2.6, 3.3), cut('d335176', 3.9, 4.6)].map((x, i) => layer([eq([clean(x, 16)], [['hp', 700]])[0], 0], [many('d398778', 2, 0.3, { gap: 0.7 })[i], -8], [wh({ rate: 1.4 })[i], -6]))],
    arch: [-18, [layer([wh({ rate: 0.75, fo: 0.6 })[0]], [cut('d182920', 2.0, 3.6, { fi: 0.3, fo: 0.8 }), -8])]],
    cable: [-17, [layer([hit('d77936', 0.75, 0.4), -8], [ring(shaped(noise(0.03 * SR, R), (_, u) => 1 - u), [[118, 1.4, 1], [239, 1.2, 0.9], [366, 1, 0.8], [505, 0.9, 0.7], [655, 0.7, 0.6], [1240, 0.5, 0.4], [2110, 0.3, 0.3]], 1.3), 14])]],   // modelled steel cable
    crash: [-13, [layer([body()[1]], [hit('d187136', 0.45, 0.7), -3, 0.05], [cut('d169547', 0.5, 1.8), -6, 0.15])]],
    chute: [-14, [layer([hit('e244976', 0.12, 0.7)], [cut('e389170', 0.1, 0.6), 2, 0.12], [hit('e244978', 0.12, 0.4), -3, 0.3], [thumps(1)[0], -3, 0.12], [cut('d182920', 2.1, 4.2, { fi: 0.2, fo: 1.2, e: [['hp', 200], ['lp', 3000]] }), -10, 0.1])]],   // cloth, a harness jolt and wind: no free recording of a parachute exists
    tuck: [-20, [cut('e389170', 0.08, 0.6), hit('d208689', 11.4, 0.4, { e: [['hp', 250]] })]],
  }), loops: () => ({
    wind: { x: loop('e382591', 6, 12, 4.4, [['hp', 170], ['pk', 550, 0.7, 4], ['lp', 3600], ['lp', 6500]], { fl: 0.5, xf: 1.2 }), at: [0.4, -24], cut: [3.4, 900, 5500] },
    rush: { x: loop('d182920', 2.1, 3.9, 1.3, [['hp', 250], ['lp', 6000]], { fl: 0.7, xf: 0.4 }), at: [0.4, -25], cut: [4, 1200, 7000] },
    flap: { x: loop('d280205', 1.0, 5.2, 3, [['hp', 90], ['pk', 260, 0.8, 5], ['pk', 1600, 0.8, 4], ['lp', 6000]], { fl: 0.6, xf: 0.8, w: 0.3 }), at: [0.3, -28], rate: 0.5, f0: 300 },
  }), notes: () => notes('hofner', [66, 73, 80], 1.2, inRoom(-9, hall)) },

  ski: { scale: [2, 4, 6, 9, 11], items: () => ({
    turn: [-21, [0, 1, 2, 3].map(i => shaped(grains(['d379212', 'e422630', 'd262699'], 0.5, { size: [0.015, 0.05], every: 0.004, seed: 20 + i, hp: 500 }), (t, u) => Math.sin(Math.PI * Math.min(1, u * 1.15) ** 0.55) ** 1.5))],
    land: [-15, [hit('d262699', 1.2, 0.4), hit('d262699', 2.5, 0.4), hit('e422630', 2.6, 0.42)].map((x, i) => layer([eq([x], [['hp', 80], ['lp', 8000]])[0]], [thumps(3, { e: [['lp', 1500]] })[i], -4]))],
    crash: [-14, [layer([body()[0]], [grains(['d379212', 'e422630'], 1.3, { size: [0.02, 0.08], every: 0.006, seed: 40 }).map((v, i, a) => v * Math.exp(-3 * i / a.length)), 2, 0.02], [cut('d406273', 0, 0.3), -10, 0.12], [cut('d406271', 0, 0.3), -12, 0.33])]],
    pole: [-17, [hit('d340611', 0.45, 0.22), hit('d340611', 3.6, 0.22), hit('d369106', 0.03, 0.22)].map(x => eq([x], [['hp', 300], ['pk', 1700, 0.8, 4]])[0])],
    jump: [-21, wh({ rate: 1.2 }).slice(0, 2).map((x, i) => layer([x], [hit('d262699', [1.2, 3.1][i], 0.25), -6]))],
    near: [-20, wh({ rate: 1.7 })],
    grab: [-22, [hit('d208689', 6.3, 0.3, { e: [['hp', 400]] }), hit('d208689', 14.0, 0.3, { e: [['hp', 400]] })]],
  }), loops: () => ({
    glide: { x: (() => { const g = grains(['d379212', 'd420552', 'd379207'], 3, { size: [0.02, 0.06], every: 0.0035, seed: 5, hp: 600, loud: 0.3 }); return round(g, [['lp', 7500], ['pk', 1300, 0.7, 3]]); })(), at: [1, -38], rate: 0.35, f0: 1000, cut: [4, 1500, 9000] },   // hundreds of tiny pieces of real snow, overlapped
    carve: { x: (() => { const g = grains(['e422630', 'd262699', 'd379212'], 2.6, { size: [0.02, 0.09], every: 0.005, seed: 6, hp: 280, loud: 0.6 }); return round(g, [['pk', 480, 0.7, 5], ['lp', 6500]]); })(), at: [1, -28], rate: 0.3, f0: 1000, cut: [4, 1500, 9000] },
    slide: { x: (() => { const w = loop('d44880', 2, 6.6, 3.2, [['hp', 80], ['pk', 320, 0.7, 5], ['lp', 1500]], { fl: 0.4, xf: 1 }), g = round(grains(['e422630', 'd262699'], 3.2, { size: [0.05, 0.16], every: 0.02, seed: 8, hp: 150, rate: [0.45, 0.7] }), [['lp', 2200]]), y = buf(w.length); norm(w, 0.4); norm(g, 0.4); for (let i = 0; i < y.length; i++) y[i] = w[i] + 0.7 * (g[i] || 0); return y; })(), at: [1, -29.5] },   // the avalanche: a big waterfall with lumps of snow, slowed down, tumbling in it
    wind: { x: wind('e344887', 14, 2.8), at: [1, -37], cut: [2.6, 700, 4500] },
  }), notes: () => notes('piano', [69, 76, 83, 90], 1, inRoom(-12)) },

  town: { lift: 1.5, scale: [5, 7, 9, 0, 2], items: () => ({
    stepstone: [-26, [hit('d422756', 0.04, 0.16), hit('d422756', 0.5, 0.16), hit('d422762', 0.05, 0.16), hit('d422762', 0.36, 0.16)].map(x => eq([x], [['hp', 130], ['lp', 7000]])[0])],
    stepgrass: [-28, many('d362249', 4, 0.2, { gap: 0.3, e: [['hp', 300], ['lp', 7000]] }).map(x => clean(x, 10))],
    stepwood: [-25, many('d275252', 4, 0.22, { gap: 0.5, hp: 120, e: [['hp', 90], ['pk', 700, 0.7, 5]] })],
    stepsand: [-29, [0.15, 0.75, 1.45].map(t => cut('d321841', t, t + 0.27, { fi: 0.04, fo: 0.18, e: [['hp', 450], ['lp', 7000]] }))],
    stepsnow: [-26, [many('d379212', 4, 0.26, { gap: 0.6, hp: 500, e: [['hp', 350], ['lp', 8500]] })].flat()],
    gull: [-25, [cut('d174892', 3.6, 4.35), cut('d174892', 1.35, 1.95)].map(x => eq([clean(filt(filt(x, 'hp', 1100), 'hp', 1100), 16)], [['lp', 6500]])[0])],
    board: [-19, [hit('d196703', 9.0, 0.26), hit('d105068', 0.95, 0.24), hit('d105075', 0.45, 0.26)].map(x => eq([x], [['hp', 140]])[0])],
    pop: [-16, [hit('d105073', 2.55, 0.24), hit('d105077', 0.5, 0.24)].map(x => eq([x], [['hp', 150], ['pk', 2200, 0.8, 3]])[0])],
    splash: [-22, [cut('e17751', 0.28, 0.9), cut('d398038', 0.05, 0.5)].map(x => eq([x], [['hp', 200]])[0])],
    reel: [-24, [cut('d252015', 7.0, 7.4), cut('d252015', 15.6, 16.0)].map(x => eq([x], [['hp', 800], ['lp', 8000]])[0])],
    cast: [-21, [cut('d59995', 0, 0.3, { e: [['hp', 200]] }), cut('d60013', 0, 0.35, { e: [['hp', 200]] })]],
    fishrun: [-22, [cut('d7054', 0.05, 0.65, { e: [['hp', 300]] })]],
    piece: [-19, ['d406271', 'd406278', 'd406277', 'd406275'].map(id => cut(id, 0, 0.16, { rate: 1.25, fo: 0.1, e: [['hp', 200]] }))],
    can: [-24, [cut('e118075', 1.0, 1.5), cut('e118075', 2.6, 3.1)].map(x => eq([x], [['hp', 500]])[0])],
    bell: [-24, [cut('d383594', 0.02, 0.9, { fo: 0.6, e: [['lp', 7000]] })]],
    birds: [-31, [cut('e154835', 2.4, 3.8, { e: [['hp', 2600], ['hp', 2600]] }), cut('e154835', 15.7, 16.9, { e: [['hp', 2600], ['hp', 2600]] })].map(x => fade(clean(x, 24, 3), 0.05, 0.2))],
  }), loops: () => ({
    water: { x: loop('d156969', 9, 12.8, 2.6, [['hp', 280], ['pk', 1600, 0.6, 3], ['lp', 8000]], { fl: 0.5, xf: 1 }), at: [0.1, -33] },
    sea: { x: loop('d78922', 2.5, 7.9, 3.8, [['hp', 120], ['pk', 500, 0.7, 5], ['lp', 4500]], { fl: 0.1, xf: 1.5 }), at: [0.32, -36], cut: [5, 900, 4500] },
    fire: { x: (() => { const b = loop('e400900', 6, 9.8, 2.8, [['hp', 90], ['lp', 3000]], { fl: 0.4, xf: 1 }), r = rng(3), y = Float32Array.from(norm(b, 0.3)), k = [hit('d422851', 0.67, 0.05), hit('d422851', 0.78, 0.07), hit('d422851', 0.7, 0.04)]; for (let i = 0; i < 21; i++) { const c = norm(resample(k[i % 3], 0.7 + r() * 0.8, k[i % 3].length), 0.12 + 0.5 * r() ** 3), o = Math.floor(r() * y.length); for (let q = 0; q < c.length; q++) y[(o + q) % y.length] += c[q]; } return y; })(), at: [0.3, -27] },   // a real fire, with more of its own crackles
    roll: { x: loop('d322458', 2.0, 4.6, 1.9, [['hp', 160], ['pk', 700, 0.7, 3], ['lp', 6500]], { fl: 0.95, w: 0.03 }), at: [0.2, -32], rate: 0.32, f0: 420, cut: [9, 1500, 9000] },
    spray: { x: loop('d340255', 0.1, 1.9, 1.2, [['hp', 1500], ['pk', 3500, 0.7, 3], ['lp', 9500]], { fl: 0.8, xf: 0.5 }), at: [0.1, -33] },
  }), notes: () => notes('uke', [65, 72, 79], 0.8, inRoom(-13)) },
};
