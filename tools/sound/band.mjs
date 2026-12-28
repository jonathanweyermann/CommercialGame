/* Turns written music into a performance. A Song has tracks (players), sections, stingers, a calm version and a loop of extra
   percussion for heated moments. Players have their own timing, touch and phrasing; every section is rendered with its own
   ringing tail, so the game can put sections in any order without a seam. Time is written in sixteenth notes. */
import { SR, midi, clamp, dB, buf, rng, gauss, eq, comp, limitCurve, mul, gain, lufs, mixInto, fade, filt } from './dsp.mjs';
import { note, drum } from './library.mjs';
export const TUNE = { gtr: [40, 45, 50, 55, 59, 64], uke: [67, 60, 64, 69], banjo: [67, 50, 55, 59, 62], drop: [38, 45, 50, 55, 59, 64] };
const TOK = /^([A-G](?:#|b)?-?\d(?:\+[A-G](?:#|b)?-?\d)*|\.|_|x)(?::([\d.]+))?([^:]*)$/, DYN = { pp: 0.32, p: 0.44, mp: 0.56, mf: 0.67, f: 0.79, ff: 0.9 };
export const PRE = 0.2;   // seconds of lead-in in every file: a tick at 0.02 that tells the player where the sound really starts, then room for notes ahead of the beat
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

class Part {   // what a section's writer sees
  constructor(song, id, steps, seed) { this.song = song; this.id = id; this.steps = steps; this.ev = []; this.r = rng(seed); this.drift = {}; }
  feel(tr) { const T = this.song.tracks[tr], f = T.feel || {}, loose = f.loose ?? 7; let d = this.drift[tr] ?? gauss(this.r) * loose * 0.5; d = d * 0.88 + gauss(this.r) * loose * 0.35; this.drift[tr] = d; return clamp((f.late || 0) + d + gauss(this.r) * loose * 0.5, -28, 34) / 1000; }
  swing(t) { const s = this.song, w = s.swing || 0, i = Math.round(t * 1000) / 1000; if (!w) return 0; if (s.swing8) { const x = ((i % 4) + 4) % 4; return x < 2 ? x * w : (4 - x) * w; } const x = ((i % 2) + 2) % 2; return x < 1 ? x * w : (2 - x) * w; }
  accent(t) { const B = this.song.bar, b = ((t % B) + B) % B; if (B === 12) return b === 0 ? 0.05 : b === 6 ? 0.03 : b % 2 === 0 ? 0 : -0.04; return b === 0 ? 0.05 : b === 8 ? 0.03 : b % 4 === 0 ? 0.02 : b % 2 === 0 ? 0 : -0.04; }
  add(tr, t, e) { const s = this.song, T = s.tracks[tr]; if (!T) throw new Error('no track ' + tr); this.ev.push({ tr, ...e, at: (t + this.swing(t)) * s.step + this.feel(tr) + (e.dt || 0), vel: clamp(e.vel + (T.touch || 0) + gauss(this.r) * (T.feel?.uneven ?? 0.045), 0.05, 1) }); }
  /** A melody or bass line. 'E2:4 G2:2! .:2 (mf) A2b' - pitch:sixteenths, then marks:
      ! accent  , ghost  ' short  m damped  s slid into  S slid from the last note  b bent up a tone  B a semitone  h no new attack  v vibrato  t tremolo picking  f falls off  l legato  + chord */
  line(tr, text, { t = 0, up = 0, vel = 0.67, gate = 0.97, times = 1, art = '', arc = 0.07 } = {}) {
    const toks = Array(times).fill(text).join(' ').replace(/\|/g, ' | ').trim().split(/\s+/), T = this.song.tracks[tr], bar = this.song.bar; let at = t, dur = 4, dyn = vel, old = null, prev = null, n = 0; const out = [];
    for (const k of toks) {
      n++; if (k === '|') { const x = (at - t) % bar; if (Math.abs(x) > 0.02 && Math.abs(x - bar) > 0.02) throw new Error(`${this.song.id} ${this.id} ${tr}: bar line at ${at - t} sixteenths, after "${toks.slice(Math.max(0, n - 9), n - 1).join(' ')}"`); continue; }
      const d = /^\((\w+)\)$/.exec(k); if (d) { dyn = DYN[d[1]] ?? +d[1]; continue; } const m = TOK.exec(k); if (!m) throw new Error(`${this.song.id} ${this.id} ${tr}: cannot read "${k}"`); if (m[2]) dur = +m[2];
      if (m[1] === '_') { if (old) old.dur += dur; } else if (m[1] !== '.') { old = { t: at, dur, p: m[1] === 'x' ? null : m[1].split('+').map(q => midi(q) + up), marks: m[3] || '', dyn }; out.push(old); } else old = null; at += dur;
    }
    if (at - t > this.steps - t + 0.02) throw new Error(`${this.song.id} ${this.id} ${tr}: ${at} sixteenths, the section has ${this.steps}`);
    // phrases: a rest of a beat or two bars of notes ends one; each swells a little and lets go
    let a = 0; for (let i = 1; i <= out.length; i++) if (i === out.length || out[i].t - (out[i - 1].t + out[i - 1].dur) >= 3 || out[i].t - out[a].t >= 32) { const t0 = out[a].t, t1 = out[i - 1].t, top = Math.max(...out.slice(a, i).map(q => q.p ? Math.max(...q.p) : 0)); for (let j = a; j < i; j++) { const u = t1 > t0 ? (out[j].t - t0) / (t1 - t0) : 0.5; out[j].arc = arc * (Math.sin(Math.PI * Math.min(1, u * 1.15)) - 0.4) + (out[j].p && Math.max(...out[j].p) === top ? 0.03 : 0) - (j === i - 1 && i - a > 3 ? 0.05 : 0); } a = i; }
    for (const q of out) {
      const M = q.marks, v = q.dyn + q.arc + this.accent(q.t) + (M.includes('!') ? 0.17 : 0) - (M.includes(',') ? 0.27 : 0), secs = q.dur * this.song.step * (M.includes("'") ? 0.42 : gate), p0 = prev;
      if (!q.p) { this.add(tr, q.t, { m: [prev ?? 40], vel: v * 0.8, secs: 0.05, art: 'm', dead: 1 }); continue; }
      let from = 0, over = 1, wait = 0; if (M.includes('s')) { from = -2; over = 0.075; } if (M.includes('S') && p0 != null) { from = clamp(p0 - q.p[0], -7, 7); over = 0.07 + Math.abs(from) * 0.008; } if (M.includes('b')) { from = -2; over = 0.13; wait = 0.05; } if (M.includes('B')) { from = -1; over = 0.11; wait = 0.04; } if (M.includes('l') && p0 != null && T.glide) { from = clamp(p0 - q.p[0], -2, 2); over = T.glide; }
      const vib = M.includes('v'), rate = 5 + this.r() * 0.7, dep = (T.vib ?? 0.28) * (0.8 + this.r() * 0.4), fall = M.includes('f'), bend = from || vib || fall ? x => (from ? from * (1 - ease((x - wait) / over)) : 0) + (vib && x > 0.2 ? dep * ease((x - 0.2) / 0.35) * (1 - Math.cos((x - 0.2) * rate * 6.283)) / 2 : 0) - (fall ? 4 * ease((x - secs + 0.14) / 0.16) : 0) : null;
      const base = { bend, secs, art: M.includes('m') ? 'm' : M.includes("'") && T.shortArt ? T.shortArt : art, legato: M.includes('l') || M.includes('h'), vel: v, gain: M.includes('h') ? 0.75 : 1 };
      if (M.includes('t')) { const k = Math.max(2, Math.round(q.dur * (T.trem || 1))), w = q.dur / k; for (let i = 0; i < k; i++) this.add(tr, q.t + i * w, { ...base, m: q.p, secs: w * this.song.step * 1.05, vel: v + (i % 2 ? -0.09 : 0) + (i ? -0.04 : 0.06) + 0.05 * Math.sin(Math.PI * i / k), dt: gauss(this.r) * 0.004 }); }
      else this.add(tr, q.t, { ...base, m: q.p, spread: q.p.length > 1 ? T.spread ?? 0.012 : 0 });
      prev = q.p[q.p.length - 1];
    }
    return at;
  }
  shape(tr, name) { const T = this.song.tracks[tr], c = this.song.chords[name]; if (!c) throw new Error(`${this.song.id}: no chord ${name}`); const tune = TUNE[T.tune || 'gtr']; return [...c].map((f, i) => f === 'x' ? null : tune[i] + parseInt(f, 16) + (T.capo || 0)); }
  chordsAt(chords, steps) { const l = chords.trim().split(/\s+/).filter(k => k !== '|').map(k => { const [n, d] = k.split(':'); return [n, +(d || this.song.bar)]; }), out = []; let at = 0, i = 0; while (at < steps) { const [n, d] = l[i++ % l.length]; out.push({ n, t: at, end: Math.min(steps, at + d) }); at += d; } return x => out.find(c => x >= c.t - 0.001 && x < c.end - 0.001) || out[out.length - 1]; }
  /** Strummed chords. One character per sixteenth: D U full strokes, d u light ones, x a damped scratch, m palm-muted, b the two lowest strings, - let ring, . silence */
  strum(tr, chords, pattern, { t = 0, steps = this.steps - t, vel = 0.66, strings = 6 } = {}) {
    const T = this.song.tracks[tr], P = pattern.replace(/[\s|]/g, ''), at = this.chordsAt(chords, steps);
    for (let i = 0; i < steps; i++) {
      const c = P[i % P.length]; if (c === '-' || c === '.') continue; if (!/[DUduxmb]/.test(c)) throw new Error(`strum mark ${c}`); let k = i + 1; while (k < steps && P[k % P.length] === '-') k++; const S = this.shape(tr, at(i).n), up = /[Uu]/.test(c), soft = /[du]/.test(c), hits = S.filter(m => m != null); let on = hits;
      if (c === 'b') on = hits.slice(0, 2); else if (up) on = hits.slice(-(2 + Math.floor(this.r() * 2.4))).reverse(); else if (soft) on = hits.slice(0, Math.max(3, hits.length - (this.r() < 0.4 ? 1 : 0))); else if (c === 'm') on = hits.slice(0, 3);
      const speed = (T.rake ?? 0.011) * (soft ? 1.25 : 1) * (0.75 + this.r() * 0.6), secs = c === 'x' ? 0.045 : c === 'm' ? 0.12 : (k - i) * this.song.step * 0.99, v = vel + (T.touch || 0) + this.accent(t + i) + (soft ? -0.16 : 0) + (up ? -0.07 : 0) + (c === 'x' ? -0.12 : 0), dt0 = this.feel(tr);
      on.slice(0, strings).forEach((m, q) => this.ev.push({ tr, at: (t + i + this.swing(t + i)) * this.song.step + dt0 + q * speed + gauss(this.r) * 0.0012, m: [m], vel: clamp(v - q * 0.012 + gauss(this.r) * 0.05, 0.08, 1), secs: Math.max(0.03, secs - q * speed), art: c === 'x' || c === 'm' ? 'm' : '', dead: c === 'x' ? 1 : 0 }));
    }
  }
  /** Finger picking: one character per sixteenth, a string number counted from the highest (1), [15] two together, . none. Strings ring until played again or the chord changes. */
  pick(tr, chords, pattern, { t = 0, steps = this.steps - t, vel = 0.62, ring = 1 } = {}) {
    const P = pattern.match(/\[\d+\]|[\d.]/g), at = this.chordsAt(chords, steps), hits = []; for (let i = 0; i < steps; i++) { const c = P[i % P.length]; if (c === '.') continue; const C = at(i), S = this.shape(tr, C.n); for (const d of c.replace(/[[\]]/g, '')) { const s = S.length - +d; if (S[s] != null) hits.push({ i, s, m: S[s], end: C.end }); } }
    hits.forEach((h, k) => { const nx = hits.slice(k + 1).find(q => q.s === h.s), end = Math.min(nx ? nx.i : 1e9, ring ? h.end + (this.r() < 0.3 ? 1 : 0) : h.i + 1); this.add(tr, t + h.i, { m: [h.m], vel: vel + this.accent(t + h.i) * 1.5 + (h.s <= 1 ? 0.03 : 0), secs: Math.max(0.06, (end - h.i) * this.song.step * 0.98) }); });
  }
  /** Drums: { K: 'x...', S: '....X...', H: 'x-x-' }, repeated to fill; bars: { 8: {...} } replaces whole bars (counted from 1, or back from the end).
      X hard, x normal, - lighter, o ghost, f flam, r a buzz of soft strokes */
  drums(tr, pat, { t = 0, steps = this.steps - t, bars = {}, vel = 0 } = {}) {
    const B = this.song.bar, V = { X: 0.93, x: 0.74, '-': 0.52, o: 0.27, f: 0.86, r: 0.36 }, n = Math.ceil(steps / B);
    for (let b = 0; b < n; b++) { const src = bars[b + 1] || bars[b - n] || pat, own = src === pat; for (const p in src) { const s = src[p].replace(/[\s|]/g, ''), off = own ? b * B : 0; for (let i = 0; i < B; i++) { const c = s[(off + i) % s.length]; if (c === '.' || b * B + i >= steps) continue; const T = t + b * B + i, v = V[c] + vel + this.accent(T) * (/[HLQWsD]/.test(p) ? 2.2 : 0.6); if (V[c] == null) throw new Error(`drum mark ${c}`); if (c === 'f') this.add(tr, T, { p, vel: v * 0.45, dt: -0.024 - this.r() * 0.008 }); if (c === 'r') { for (let q = 0; q < 4; q++) this.add(tr, T + q * 0.25, { p, vel: v + q * 0.04 }); continue; } this.add(tr, T, { p, vel: v }); } } }
  }
}

// The finished record's tone: a little less thickness, more air. First renders were 4 to 5 dB duller above 4 kHz than records are, and a phone makes that worse.
const TONE = [['hp', 32], ['pk', 185, 0.7, -2], ['hs', 5200, 0.6, 4], ['hs', 9500, 0.7, 1.5]];
export class Song {
  constructor(id, o) { Object.assign(this, { id, bpm: 120, bar: 16, seed: 1, swing: 0, chords: {}, tracks: {}, buses: {}, secs: [], stings: [], loud: -16.5 }, o); this.step = 60 / this.bpm / 4; }
  track(id, o) { this.tracks[id] = o; return this; }
  sec(id, bars, heat, write) { this.secs.push({ id, bars, heat, write }); return this; }
  calm(bars, write) { this.calmly = { id: 'calm', bars, heat: 0, write }; return this; }
  heat(bars, write) { this.hot = { id: 'heat', bars, write }; return this; }
  sting(id, steps, write, tail = 1.6) { this.stings.push({ id, steps, write, tail }); return this; }

  /** Sets every player to the same loudness on their busiest section, so that `level` is a true balance. */
  calibrate() {
    if (this.set) return; this.set = true; const count = {}, all = [...this.secs, ...(this.calmly ? [this.calmly] : []), ...this.stings, ...(this.hot ? [this.hot] : [])]; for (const s of all) { const P = new Part(this, s.id, s.steps || s.bars * this.bar, 1); s.write(P); for (const e of P.ev) { const c = count[e.tr] ??= {}; c[s.id] = (c[s.id] || 0) + (e.m ? e.m.length : 1); } }
    for (const id in this.tracks) { const c = count[id]; if (!c) continue; const s = all.find(q => q.id === Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]), T = this.tracks[id], keep = [T.level, T.send, T.pan]; Object.assign(T, { level: 0, send: null, pan: 0, cal: 0 }); const L = lufs(this.play(s, { only: [id] }).ch); [T.level, T.send, T.pan] = keep; T.cal = L > -90 ? -20 - L : 0; }
  }
  /** Plays one section: all tracks, their amplifiers and effects, the rooms. Returns stereo with PRE seconds in front. */
  play(sec, { tail = this.tail || 1.9, only = null } = {}) {
    const steps = sec.steps || sec.bars * this.bar, len = steps * this.step, n = Math.ceil((PRE + len + tail) * SR), P = new Part(this, sec.id, steps, this.seed * 7919 + [...sec.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)); sec.write(P);
    const out = [buf(n), buf(n)], sends = {}, r = rng(this.seed + sec.id.length * 97 + sec.id.charCodeAt(0)); P.ev.sort((a, b) => a.at - b.at);
    for (const id in this.tracks) {
      const T = this.tracks[id], ev = P.ev.filter(e => e.tr === id); if (!ev.length || (only && !only.includes(id))) continue; let dry = [buf(n), buf(n)];
      for (const e of ev) { const at = Math.max(0, PRE + e.at);
        if (e.p) { const h = drum(T.kit, e.p, e.vel, r, { tune: T.tuning || 0 }), choke = 'HLQOPW'.includes(e.p) && T.kit !== 'perc' && ev.find(q => q !== e && q.at > e.at + 0.01 && 'HLQPW'.includes(q.p)); if (choke) for (const x of h.ch) { const k = Math.round((choke.at - e.at + 0.012) * SR); for (let i = 0; k + i < x.length; i++) x[k + i] *= i < 700 ? 1 - i / 700 : 0; } mixInto(dry, h.ch, Math.round((at - h.lead) * SR), dB(T.parts?.[e.p] || 0)); continue; }
        e.m.forEach((m, i) => { const h = note(T.inst, m, e.vel, Math.max(0.02, e.secs), r, { art: e.art, bend: e.bend, legato: e.legato, detune: gauss(r) * (T.detune ?? 0.03), gain: e.gain, mono: T.mono }); if (e.dead) for (const x of new Set(h.ch)) { filt(x, 'hp', 260); fade(x, 0, Math.min(0.06, x.length / SR)); } mixInto(dry, h.ch, Math.round((at + i * (e.spread || 0) * (0.7 + r() * 0.6) - h.lead) * SR)); }); }
      if (T.chain) dry = T.chain(dry, { r, step: this.step, n, sec }); if (dry.length === 1) dry.push(Float32Array.from(dry[0])); gain(dry, dB((T.level || 0) + (T.cal || 0))); mixInto(out, dry, 0, 1, T.pan || 0);
      for (const s in T.send || {}) { sends[s] ??= [buf(n), buf(n)]; mixInto(sends[s], dry, 0, dB(T.send[s]), (T.pan || 0) * 0.6); }
    }
    for (const s in sends) mixInto(out, this.buses[s](sends[s]), 0, 1); return { ch: out, len, n };
  }
  /** Everything, balanced as one record: the glue and the limiter are worked out over the whole piece in order. */
  render({ log = () => {} } = {}) {
    this.calibrate();
    const all = [...this.secs, ...(this.calmly ? [this.calmly] : [])].map(s => { const t = Date.now(), p = this.play(s); log(`  ${s.id} ${p.len.toFixed(2)}s (${((Date.now() - t) / 1000).toFixed(1)}s)`); return { ...s, ...p, main: s !== this.calmly }; });
    const pre = Math.round(PRE * SR); let at = pre; for (const s of all) if (s.main) { s.at = at; at += Math.round(s.len * SR); } const total = at + Math.round(3 * SR), sum = [buf(total), buf(total)], G = { thr: -19, ratio: 1.9, att: 0.018, rel: 0.16, knee: 8, hp: 90, ...(this.glue || {}) }; for (const s of all) { eq(s.ch, this.tone || TONE); if (s.main) mixInto(sum, s.ch, s.at - pre); }
    const g0 = dB(-20 - lufs(sum)); gain(sum, g0); for (const s of all) gain(s.ch, g0);   // the glue works at a known level
    const glue = comp(sum, G), up = dB(this.loud - lufs(sum)); gain(sum, up); for (const s of all) { if (s.main) mul(s.ch, glue, s.at - pre); else comp(s.ch, G); gain(s.ch, up); }
    const lim = limitCurve(sum, 0.86); mul(sum, lim); for (const s of all) { if (s.main) mul(s.ch, lim, s.at - pre); mul(s.ch, limitCurve(s.ch, 0.86)); for (const x of s.ch) fade(x, 0.002, 0.25); }
    const stings = this.stings.map(q => { const p = this.play(q, { tail: q.tail }); eq(p.ch, this.tone || TONE); gain(p.ch, dB(this.loud + 1.5 - lufs(p.ch))); mul(p.ch, limitCurve(p.ch, 0.86)); for (const x of p.ch) fade(x, 0.001, Math.min(0.5, q.tail * 0.5)); return { id: q.id, ch: p.ch, len: p.len }; });
    let hot = null; if (this.hot) { const p = this.play(this.hot, { tail: 1.2 }), L = Math.round(p.len * SR), x = p.ch.map(c => { const y = c.slice(pre, pre + L); for (let i = 0; i < c.length - pre - L; i++) y[i] += c[pre + L + i]; for (let i = 0; i < pre; i++) y[L - pre + i] += c[i]; return y; }); eq(x, this.tone || TONE); gain(x, dB(this.loud - 5 - lufs(x))); mul(x, limitCurve(x, 0.6)); hot = { ch: x, len: p.len }; }
    return { all, sum, stings, hot };
  }
}
