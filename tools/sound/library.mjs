/* The recorded instruments. Each is a set of zones cut from real recordings; every zone is measured once (where the note
   starts, how far off pitch it is, how loud it is) so that notes line up and match, and takes of the same note alternate.
   The recordings live outside the project, in SOUND_LIB; what is used from them is written down for the credits. */
import { readdirSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import path from 'node:path';
import { SR, TMP, load, midi, hz, clamp, dB, toDB, buf, rng, resample, pitchOf, rms, peak, filt, fade } from './dsp.mjs';
export const LIB = process.env.SOUND_LIB || path.join(TMP, 'downloads'), used = new Map();   // file -> count
export const use = f => { const k = path.relative(LIB, f).replace(/\\/g, '/'); used.set(k, (used.get(k) || 0) + 1); return f; };
const NOTE = String.raw`([A-Ga-g](?:#|b)?-?\d)`, files = (dir, re) => { const d = path.join(LIB, dir); return readdirSync(d).map(f => [f, re.exec(f)]).filter(([, m]) => m).map(([f, m]) => ({ file: path.join(d, f), m })); };
const V = 'VCSL/', O = 'VSCO-2-CE/', G = 'karoryfer.black-and-green-guitars/Samples/';
// zones: [folder, pattern whose first group is the note, options]. oct: octaves to add to the name. vel: layer name -> 0..1. art: articulation.
const INST = {
  gretsch: { range: 13, rel: 0.05, zones: [[G + 'green/ord', new RegExp(`^twang_${NOTE}_(mf|f)_rr`), { oct: -1, vel: { mf: 0.45, f: 0.85 } }], [G + 'green/stac', new RegExp(`^staccato_${NOTE}_rr`), { oct: -1, art: 'm' }]] },
  hofner: { range: 13, rel: 0.05, zones: [[G + 'black/ord', new RegExp(`^twang_${NOTE}_f_rr`), { oct: -1 }], [G + 'black/stac', new RegExp(`^staccato_${NOTE}_rr`), { oct: -1, art: 'm' }]] },
  bass: { range: 11, rel: 0.05, zones: [['karoryfer.growlybass/sustain', new RegExp(`^${NOTE}_(p|f)_rr`), { oct: -1, vel: { p: 0.4, f: 0.85 } }], ['karoryfer.growlybass/staccato', new RegExp(`^${NOTE}_staccato_rr`), { oct: -1, art: 'm' }]] },
  bass6: { range: 12, rel: 0.04, zones: [['karoryfer.pastabass/samples/tagliatelle', new RegExp(`^${NOTE}_vl(2|3)_rr`), { oct: -1, vel: { 2: 0.5, 3: 0.85 } }]] },
  upright: { range: 12, rel: 0.09, zones: [['dsmolken.double-bass/pizz', new RegExp(`^pizz_${NOTE}_(m|f)`), { vel: { m: 0.5, f: 0.9 } }], ['dsmolken.double-bass/arco', new RegExp(`^arco_${NOTE}_`), { art: 'arco' }]] },
  archtop: { range: 14, rel: 0.07, zones: [['karoryfer.shinyguitar/Samples/acoustic', new RegExp(`^${NOTE}_vl3_rr`), {}]] },
  nylon: { range: 14, rel: 0.09, zones: [['freepats-guitar/SpanishClassicalGuitar-SFZ+FLAC-20190618/samples', new RegExp(`^${NOTE}\\.flac`), {}]] },
  uke: { range: 13, rel: 0.05, zones: [['freepats-ukulele/Ukulele SFZ+FLAC-20260811/samples', new RegExp(`^${NOTE}\\.flac`), {}]] },
  banjo: { range: 12, rel: 0.05, zones: [['ganjo/Common', new RegExp(`^Banjo_Common - ${NOTE}`), { oct: -1 }]] },
  strum: { range: 12, rel: 0.08, zones: [[V + 'Chordophones/Composite Chordophones/Strumstick/Finger', new RegExp(`Main_${NOTE}_vl2`), { oct: 1 }]] },
  zither: { range: 14, rel: 0.35, zones: [['hungarian_zither/Samples/mel', new RegExp(`^prime_zither_${NOTE}_mel`), {}]] },
  rhodes: { range: 14, rel: 0.12, zones: [['jlearman.jRhodes3c/jRhodes3c-looped-flac-sfz', new RegExp(`^As_\\d+__${NOTE}_(\\d+)-stereo`), { velNum: true }]] },
  piano: { range: 18, rel: 0.16, zones: [['Osiris_Piano/UC-Sus/A', new RegExp(`MicA_${NOTE}_vl(1|2)`), { oct: 1, vel: { 1: 0.4, 2: 0.85 } }]] },
  violin: { range: 12, rel: 0.13, bowed: 1, zones: [[O + 'Strings/Solo Violin/Arco Vib', new RegExp(`ArcoVib_${NOTE}_f`), {}], [O + 'Strings/Solo Violin/spic', new RegExp(`spic_${NOTE}_v(1|2)_rr1`), { art: 's', vel: { 1: 0.4, 2: 0.85 } }]] },
  violins: { range: 14, rel: 0.28, bowed: 1, zones: [[O + 'Strings/Violin Section/susVib', new RegExp(`susVib_${NOTE}_v2`), { oct: 1 }], [O + 'Strings/Violin Section/Spic', new RegExp(`Spic_${NOTE}_v(1|2)_rr1`), { art: 's', oct: 1, vel: { 1: 0.4, 2: 0.85 } }]] },
  cellos: { range: 14, rel: 0.3, bowed: 1, zones: [[O + 'Strings/Cello Section/susvib', new RegExp(`susvib_${NOTE}_v3`), { oct: 1 }], [O + 'Strings/Cello Section/spic', new RegExp(`${NOTE}_v(\\d)`), { art: 's', oct: 1 }]] },
  horn: { range: 14, rel: 0.2, bowed: 1, zones: [[O + 'Brass/F Horn/sus', new RegExp(`sus_${NOTE}_v2`), { oct: 1 }], [O + 'Brass/F Horn/stac', new RegExp(`stac_${NOTE}_v(1|2)`), { art: 's', oct: 1, vel: { 1: 0.4, 2: 0.85 } }]] },
  trumpet: { range: 13, rel: 0.1, bowed: 1, zones: [[O + 'Brass/Trumpet/susvib', new RegExp(`susvib_${NOTE}_v2`), { oct: 1 }], [O + 'Brass/Trumpet/stac', new RegExp(`stac_${NOTE}_v3`), { art: 's', oct: 1 }]] },
  trombone: { range: 13, rel: 0.12, bowed: 1, zones: [[O + 'Brass/Tenor Trombone/sus', new RegExp(`sus_${NOTE}_v2`), { oct: 1 }], [O + 'Brass/Tenor Trombone/stac', new RegExp(`stac_${NOTE}_v(1|2|3)`), { art: 's', oct: 1, vel: { 1: 0.3, 2: 0.6, 3: 0.9 } }]] },
  sax: { range: 13, rel: 0.09, bowed: 1, zones: [[V + 'Aerophones/Reed Aerophones/Tenor Saxophone/Vibrato', new RegExp(`Main_${NOTE}_var`), { oct: 1, art: 'v' }], [V + 'Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato', new RegExp(`Main_${NOTE}_vl2`), { oct: 1 }], [V + 'Aerophones/Reed Aerophones/Tenor Saxophone/Staccato', new RegExp(`Main_${NOTE}_vl2`), { oct: 1, art: 's' }]] },
  harmonica: { range: 12, rel: 0.09, bowed: 1, zones: [[V + 'Aerophones/Free Aerophones/Harmonica-Hohner-Special20-C/Sustains/Vib', new RegExp(`Vib_${NOTE}`), { oct: 1 }]] },
  accordion: { range: 9, rel: 0.07, bowed: 1, zones: [['freepats-accordion/Button Accordion HN SFZ+FLAC-20240329', new RegExp(`HN ${NOTE}\\.flac`), {}]] },
  vibes: { range: 14, rel: 0.5, zones: [[V + 'Idiophones/Struck Idiophones/Vibraphone/Soft Mallets', new RegExp(`soft_${NOTE}_v2`), { oct: 1 }]] },
  bowedvibes: { range: 10, rel: 0.8, bowed: 1, zones: [[V + 'Idiophones/Struck Idiophones/Vibraphone/Bowed', new RegExp(`bowed_${NOTE}_`), { oct: 1 }]] },
};
const FACTS = path.join(TMP, 'zones.json'); let facts = existsSync(FACTS) ? JSON.parse(readFileSync(FACTS)) : {}, dirty = false;
const cache = new Map(), sets = {};
function measure(z, bowed) {   // onset, tuning and loudness of one recording
  if (facts[z.file]) return facts[z.file]; const c = load(z.file), x = c[0], p = peak(c), n = x.length; let on = 0; const thr = p * (bowed ? 0.1 : 0.06); while (on < n && Math.max(Math.abs(c[0][on]), Math.abs(c[1][on])) < thr) on++;
  if (!bowed) { const e = on; while (on > 0 && on > e - 400 && Math.max(Math.abs(x[on]), Math.abs(c[1][on])) > p * 0.012) on--; }
  const at = bowed ? 0.5 : 0.1, seg = x.subarray(on), m = z.note, [f, q] = pitchOf(seg, m, at, bowed ? 0.5 : 0.25), cents = q > 0.55 && Math.abs(f - m) < 0.75 ? f - m : 0;
  let swell = 0; if (bowed) { const w = Math.round(0.01 * SR); let hi = 0; for (let i = 0; i < Math.min(seg.length - w, SR * 1.2); i += w) hi = Math.max(hi, rms(seg, i, i + w)); for (let i = 0; i < seg.length - w; i += w) if (rms(seg, i, i + w) > hi * 0.5) { swell = i / SR; break; } }
  const a = on, b = Math.min(n, on + Math.round((bowed ? 1.2 : 0.45) * SR)), loud = toDB(Math.sqrt((rms(c[0], a, b) ** 2 + rms(c[1], a, b) ** 2) / 2)); let hi = 0, mid = 0; for (let i = a + 1; i < b; i++) { hi += (x[i] - x[i - 1]) ** 2; mid += x[i] ** 2; }
  dirty = true; return facts[z.file] = { on, cents: +cents.toFixed(3), q: +q.toFixed(2), loud: +loud.toFixed(1), swell: +swell.toFixed(3), secs: +((n - on) / SR).toFixed(2), bright: Math.round(Math.sqrt(hi / (mid || 1)) * SR / 2 / Math.PI) };
}
export function instrument(name) {
  if (sets[name]) return sets[name]; const def = INST[name]; if (!def) throw new Error('no instrument ' + name); const zones = [];
  for (const [dir, re, o] of def.zones) { let list; try { list = files(dir, re); } catch { list = []; } for (const { file, m } of list) { const z = { file, note: midi(m[1]) + 12 * (o.oct || 0), art: o.art || '', vel: o.vel ? o.vel[m[2]] ?? 0.7 : 0.7, num: o.velNum ? +m[2] : 0 }; Object.assign(z, { ...measure(z, def.bowed && z.art !== 's') }); zones.push(z); } }
  if (def.zones.some(z => z[2].velNum)) { const by = {}; for (const z of zones) (by[z.note] ??= []).push(z); for (const l of Object.values(by)) { l.sort((a, b) => a.num - b.num); l.forEach((z, i) => { z.vel = (i + 0.5) / l.length; }); } }
  const good = zones.filter(z => z.q > 0.9).map(z => z.cents).sort((a, b) => a - b), mid = good[good.length >> 1] || 0; for (const z of zones) if (z.q < 0.85) z.cents = mid;   // too noisy to read: tune it like its neighbours
  // even out the loudness from note to note, but keep three tenths of the difference, as on any real instrument
  for (const art of new Set(zones.map(z => z.art))) { const l = zones.filter(z => z.art === art), mean = l.reduce((a, z) => a + z.loud, 0) / l.length; for (const z of l) z.fix = dB(-24 - z.loud + clamp((z.loud - mean) * 0.3, -3, 3)); }
  if (dirty) { mkdirSync(TMP, { recursive: true }); writeFileSync(FACTS, JSON.stringify(facts)); dirty = false; } return sets[name] = { name, def, zones, last: new Map() };
}
const audio = z => { let c = cache.get(z.file); if (!c) { c = load(z.file); cache.set(z.file, c); } return c; };
/** One played note. m: MIDI pitch, vel 0..1, secs until it is let go. o.art picks an articulation; o.bend(t) moves the pitch in semitones;
    o.legato skips the attack. Returns { ch: [left, right], lead } where lead is how many seconds before the beat it starts. */
export function note(name, m, vel, secs, r, o = {}) {
  const I = instrument(name), D = I.def; let l = I.zones.filter(z => z.art === (o.art || '')); if (!l.length) l = I.zones.filter(z => !z.art); if (!l.length) throw new Error(`${name}: no recordings`);
  const near = Math.min(...l.map(z => Math.abs(z.note + z.cents - m))); l = l.filter(z => Math.abs(z.note + z.cents - m) <= near + 0.6); const vd = Math.min(...l.map(z => Math.abs(z.vel - vel))); l = l.filter(z => Math.abs(z.vel - vel) <= vd + 0.04);
  const key = `${l[0].note}|${o.art || ''}`, was = I.last.get(key); if (l.length > 1) l = l.filter(z => z.file !== was); const z = l[Math.floor(r() * l.length)]; I.last.set(key, z.file); use(z.file);
  const c = audio(z), rate = 2 ** ((m - z.note - z.cents + (o.detune || 0)) / 12), bowed = D.bowed && z.art !== 's', skip = o.legato ? Math.round((z.swell + 0.09) * SR) : 0, from = z.on - (bowed ? 0 : Math.min(z.on, 40)) + skip + (o.start || 0) * SR, rel = o.rel ?? D.rel, n = Math.ceil((secs + rel * 3 + 0.02) * SR);
  const g = z.fix * dB(-(1 - vel) * D.range) * (o.gain || 1), bend = o.bend, mono = c[0].length && o.mono, src = mono ? [c[0].map((v, i) => (v + c[1][i]) / 2)] : c, out = src.map(x => resample(x, bend ? i => rate * 2 ** (bend(i / SR) / 12) : rate, n, from)); if (out.length === 1) out.push(out[0]);
  const rs = secs * SR, k = Math.exp(-1 / (rel * 0.45 * SR)); for (const x of new Set(out)) { let e = g; for (let i = 0; i < n; i++) { if (i > rs) e *= k; x[i] *= e; } fade(x, o.legato ? 0.035 : bowed ? 0.004 : 0.0006, 0.01); if (vel < 0.55 && !D.zones.some(q => q[2].vel || q[2].velNum)) filt(x, 'hs', 2200, 0.7, -(0.55 - vel) * 14); }
  return { ch: out, lead: bowed && !skip ? Math.min(0.09, z.swell * 0.8) : 0.0009, file: z.file };
}

// ---------------------------------------------------------------- drums: whole hits as recorded, by strength, several microphones together
const RD = 'karoryfer.big-rusty-drums/Samples/', VD = 'virtuosity_drums/Samples/', RUST = (dir, mics) => ({ mics: mics.map(([m, g]) => [RD + dir + '/' + m, g]), re: /vl(\d+)_rr(\d+)/ }), VIRT = (dir, stem) => ({ mics: [[VD + dir, 1]], re: new RegExp(`^${stem}_vl(\\d+)(?:_rr(\\d+))?\\.`) });
const KITS = {
  rust: { K: RUST('kick_24/kick', [['kick', 0.9], ['oh', 0.55]]), S: RUST('snare_14/center', [['top', 0.75], ['oh', 0.7]]), R: RUST('snare_14/rimshot', [['top', 0.7], ['oh', 0.7]]), X: RUST('snare_14/sidestick', [['top', 0.8], ['oh', 0.6]]), G: RUST('snare_14/bdig', [['top', 0.8], ['oh', 0.7]]), H: RUST('hihat_14/cl', [['oh', 0.85]]), L: RUST('hihat_14/lc', [['oh', 0.8]]), Q: RUST('hihat_14/qo', [['oh', 0.75]]), O: RUST('hihat_14/open', [['oh', 0.7]]), P: RUST('hihat_14/chik', [['oh', 0.8]]), W: RUST('hihat_14/cl_brush', [['oh', 1]]), C: RUST('crash_17/cr', [['oh', 0.75]]), D: RUST('ride_22/rd', [['oh', 0.8]]), B: RUST('ride_22/bl', [['oh', 0.7]]), 1: RUST('tom_14/center', [['oh', 1]]), 2: RUST('tom_15/center', [['oh', 1]]), 3: RUST('tom_18/center', [['oh', 1]]) },
  live: { K: VIRT('mid/kick', 'mid_kick_snoff'), S: VIRT('mid/snare', 'mid_snare_center'), X: VIRT('mid/snare', 'mid_snare_crossstick'), F: VIRT('mid/snare', 'mid_snare_flam'), H: VIRT('mid/hh', 'mid_hh_closed'), L: VIRT('mid/hh', 'mid_hh_half'), P: VIRT('mid/hh', 'mid_hh_pedal'), D: VIRT('mid/ride', 'mid_ride_ride'), B: VIRT('mid/ride', 'mid_ride_bell'), C: VIRT('mid/crash', 'mid_crash_crash'), 1: VIRT('mid/htom', 'mid_htom_center'), 3: VIRT('mid/ltom', 'mid_ltom_center') },
};
const FD = V + 'Membranophones/Struck Membranophones/Frame Drum', CL = V + 'Idiophones/Struck Idiophones/Claps', SB = V + 'Idiophones/Struck Idiophones/Sleigh Bells';
const PERC = { M: [FD, /^HDrumL_Hit_v(\d)_rr(\d)/], m: [FD, /^HDrumL_HitMuted_v(\d)_rr(\d)/], N: [FD, /^HDrumS_Hit_v(\d)_rr(\d)/], n: [FD, /^HDrumS_HitMuted_v(\d)_rr(\d)/], c: [CL, /^Clap_rr(\d)/], k: [CL, /^SoloClap_vl(\d)/], j: [SB, /^(?:Sleighbells_Hit_rr|sleighbell2_hit_)(\w+)/], s: [VD + 'perc/mid/shaker', /^LShaker_Shake1D_rr(\d+)/], z: [VD + 'perc/mid/shaker', /^LShaker_Shake1U_rr(\d+)/], t: [VD + 'perc/mid/tambourine', /^Tamb1_Shake_rr(\d+)/], y: [VD + 'perc/mid/cabasa', /^Cabasa1_\w+_v(\d)_rr(\d)/], w: [VD + 'perc/mid/cowbell', /^Cowbell1_Normal_v(\d)_rr(\d)/] };
const kits = {};
function pieces(kit, p) {
  const id = kit + p; if (kits[id]) return kits[id]; let hits = [];
  if (kit === 'perc') { const [dir, re] = PERC[p] || []; if (!dir) throw new Error('no percussion ' + p); hits = files(dir, re).map(({ file, m }) => ({ mics: [[file, 1]], lay: m.length > 2 && m[2] ? +m[1] : 1 })); }
  else { const def = KITS[kit][p]; if (!def) throw new Error(`no ${p} in ${kit}`); const [[d0, g0], ...rest] = def.mics; hits = files(d0, def.re).map(({ file, m }) => ({ mics: [[file, g0], ...rest.map(([d, g]) => [path.join(LIB, d, path.basename(file)), g]).filter(([f]) => existsSync(f))], lay: +m[1] })); }
  for (const h of hits) { h.ch = null; h.file = h.mics[0][0]; }
  return kits[id] = { hits: hits.sort((a, b) => a.lay - b.lay || (a.file < b.file ? -1 : 1)), last: '' };
}
function hitAudio(h) {   // microphones added up, silence before the stroke removed for all of them alike
  if (h.ch) return h; const cs = h.mics.map(([f]) => load(f)), n = Math.max(...cs.map(c => c[0].length)), out = [buf(n), buf(n)]; cs.forEach((c, k) => { const g = h.mics[k][1]; for (let q = 0; q < 2; q++) for (let i = 0; i < c[q].length; i++) out[q][i] += c[q][i] * g; });
  const p = peak(out); let on = 0; while (on < n && Math.max(Math.abs(out[0][on]), Math.abs(out[1][on])) < p * 0.08) on++; h.on = Math.max(0, on - 30); h.ch = out; h.loud = toDB(peak(out)); return h;
}
/** One drum stroke: the recording nearest in strength, never the same one twice running, set to the exact strength asked for. */
export function drum(kit, p, vel, r, { tune = 0, secs = 0 } = {}) {
  const P = pieces(kit, p); if (!P.hits.length) throw new Error(`${kit} ${p}: no recordings`); const lays = [...new Set(P.hits.map(h => h.lay))], want = lays[Math.round(clamp(vel, 0, 1) * (lays.length - 1))]; let l = P.hits.filter(h => h.lay === want); if (l.length < 3) { const i = lays.indexOf(want); l = P.hits.filter(h => Math.abs(lays.indexOf(h.lay) - i) <= 1); } if (l.length > 1) l = l.filter(h => h.file !== P.last);
  const h = hitAudio(l[Math.floor(r() * l.length)]); P.last = h.file; h.mics.forEach(([f]) => use(f)); P.top ??= Math.max(...P.hits.filter(q => q.lay === lays[lays.length - 1]).slice(0, 2).map(q => hitAudio(q).loud));
  const want_dB = P.top - (1 - vel) * 25, g = dB(clamp(want_dB - h.loud, -9, 9) - P.top - 6), rate = 2 ** ((tune + (r() - 0.5) * 0.12) / 12), n = Math.ceil(Math.min((h.ch[0].length - h.on) / rate, secs ? secs * SR : 1e9)), ch = h.ch.map(x => { const y = resample(x, rate, n, h.on); for (let i = 0; i < n; i++) y[i] *= g; return fade(y, 0, Math.min(0.06, n / SR / 4)); });
  return { ch, lead: 0.0007 };
}
export const credits = () => [...used.entries()].sort();
