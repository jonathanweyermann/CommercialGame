/* Sound: recorded effects and recorded music, for every page. The files are made by tools/sound and live in audio/.
   One set of effects and one piece of music per game, plus a small set they share. Nothing is fetched until the page has
   settled, effects come first, music arrives a section at a time, and whatever has not arrived is simply not heard.

   const S = Sounds.make('skate');      // or 'town', 'ski' ...
   S.play('ollie', { vol, rate, pan })  // an effect by name: one of its takes, never the same one twice running
   S.set('roll', 0.3, 220)              // a running sound (wheels, wind, engine): its strength and its old filter pitch
   S.tone(72, { t, vol, len })          // a note on the game's own instrument; S.tone('up') plays a named sound. exact: this very pitch, for a tune to be repeated
   S.hiss({ f, len, vol })              // some rough noise of that kind
   S.update(playing, heat)              // once a frame: the music follows heat, 0..1
   S.hush(true)                         // the music almost off, while something else has to be heard */
const Sounds = (() => {
  const BASE = 'audio/', AC = window.AudioContext || window.webkitAudioContext, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = a => (Math.random() * 2 - 1) * a, dB = d => 10 ** (d / 20);
  const PRE = 0.2, SKIP = 0.06, MARK = 0.02;   // every file starts with a tiny tick at MARK, silence to SKIP, and what matters at PRE: decoders differ in how much silence they add
  const quiet = () => /[?&](watch|embed)\b/.test(location.search), idle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 400);
  const get = async (f, kind) => { for (let k = 0; ; k++) try { const r = await fetch(BASE + f, { priority: 'low' }); if (!r.ok) throw r.status; return await r[kind](); } catch (e) { if (k === 3) throw e; await new Promise(r => setTimeout(r, 1500 * 3 ** k)); } };

  function make(id, { place = false } = {}) {   // place: the music comes from somewhere in the world, so it never stops, only fades
    let ctx, master, fx, duckG, musicG, tone1, muted = false, slept = false, want = false, plan = null, asked = null; const raw = {}, banks = [], layers = {}, last = {}, busy = {}; let voices = 0, heard = 0, when = 0, side = 1;

    // ---------- loading ----------
    const decode = ab => new Promise((ok, no) => { const p = ctx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); });
    function early(b) { const x = b.getChannelData(0), n = Math.min(x.length, Math.round(0.085 * b.sampleRate)); let at = 0, top = 0; for (let i = 0; i < n; i++) { const a = Math.abs(x[i]); if (a > top) { top = a; at = i; } } return top > 0.004 ? clamp(at / b.sampleRate - MARK, 0, 0.08) : 0; }
    function fetchAll() { if (asked) return asked; return asked = (async () => { const [a, b] = await Promise.all([get(id + '.json', 'json'), get('common.json', 'json').catch(() => null)]); plan = a; const sets = [a.fx, b && b.fx, a.sting].filter(Boolean); for (const s of sets) raw[s.f] = get(s.f, 'arrayBuffer').catch(() => null); return sets; })().catch(() => { asked = null; return []; }); }
    async function load() {
      if (want || !ctx) return; want = true; const ps = await fetchAll(); if (!ps.length) { want = false; setTimeout(() => { if (ctx && !muted) load(); }, 15000); return; }
      await Promise.all(ps.map(async s => { const ab = await raw[s.f], buf = ab && await decode(ab).catch(() => null); if (!buf) return; const bank = { ...s, buf, d: early(buf) }; if (s === plan.fx) banks.unshift(bank); else banks.push(bank); for (const k in bank.loops) if (!layers[k]) loop(k, bank); }));
      if (plan.music && !(navigator.connection && navigator.connection.saveData)) M.ready();
    }
    if (AC && !quiet()) { const go = () => setTimeout(() => idle(() => { if (!muted) fetchAll(); }), 900); if (typeof Load !== 'undefined') Load.all.then(go); else if (document.readyState === 'complete') go(); else addEventListener('load', go); }   // after everything the page itself needs (load.js)

    function start() {
      slept = false; if (ctx) { sync(); return; } if (!AC) return; ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1;
      const lim = ctx.createDynamicsCompressor(), out = ctx.createGain(); lim.threshold.value = -5; lim.knee.value = 5; lim.ratio.value = 10; lim.attack.value = 0.003; lim.release.value = 0.12; out.gain.value = 0.86; master.connect(lim); lim.connect(out); out.connect(ctx.destination);
      fx = ctx.createGain(); fx.connect(master); musicG = ctx.createGain(); musicG.gain.value = 0; duckG = ctx.createGain(); tone1 = ctx.createBiquadFilter(); tone1.type = 'lowpass'; tone1.frequency.value = 16000; tone1.Q.value = 0.3; musicG.connect(tone1); tone1.connect(duckG); duckG.connect(master); if (!muted) load();
    }
    function sync() { if (!ctx) return; const p = slept || document.hidden ? ctx.suspend() : ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    document.addEventListener('visibilitychange', sync); addEventListener('pagehide', () => { if (ctx) ctx.suspend().catch(() => {}); });

    // ---------- one-off sounds ----------
    const find = name => { for (const b of banks) if (b.items[name]) return b; return null; };
    function voice(b, [at, len, g = 1], { t = 0, vol = 1, rate = 1, pan = 0, cut = 0, ring = 0, hold = 0 }) {
      if (voices > 26) return; const w = Math.max(ctx.currentTime, ctx.currentTime + t), s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = b.buf; s.playbackRate.value = rate; a.gain.value = vol * g; let end = s; s.connect(a); end = a;
      if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; end.connect(f); end = f; } if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -0.85, 0.85); end.connect(p); end = p; }
      if (hold) { a.gain.setValueAtTime(vol * g, w + hold); a.gain.setTargetAtTime(0, w + hold, ring || 0.09); } end.connect(fx); voices++; s.onended = () => { voices--; end.disconnect(); }; s.start(w, b.d + at, hold ? Math.min(len, (hold + (ring || 0.09) * 5) * rate) : len); return w;
    }
    function play(name, { vol = 1, rate = 1, pan = 0, t = 0, far = 0 } = {}) {
      if (!ctx || muted) return false; const b = find(name); if (!b) return false; const l = b.items[name], now = ctx.currentTime + t; if (now - (busy[name] || -1) < 0.03) return true; busy[name] = now;
      let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === last[name]) i = (i + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length; last[name] = i; const sting = b.stings && b.stings[name];
      if (sting) { M.duck(sting, now); voice(b, l[i], { t, vol }); return true; }
      voice(b, l[i], { t, vol: 0.8 * vol * dB(rnd(1.3)) * (1 - 0.65 * far), rate: rate * (1 + rnd(0.035)), pan, cut: far ? 9000 * (1 - far) + 700 : 0 }); if (vol > 0.55 && l[i][1] > 0.25) M.dip(now, Math.min(0.5, l[i][1])); return true;
    }
    function note(n, { t = 0, len = 0.3, vol = 0.2, exact = false } = {}) {   // the nearest recorded note of the game's instrument, in the key of its music, a little human
      const b = banks.find(q => q.notes); if (!b) return; if (b.scale && !exact) for (let k = 0; k < 3; k++) { if (b.scale.includes(((n + k) % 12 + 12) % 12)) { n += k; break; } if (b.scale.includes(((n - k) % 12 + 12) % 12)) { n -= k; break; } }
      if (b.scale && !exact && !t && n === heard && ctx.currentTime - when < 9) { side = -side; for (let k = 1; k < 5; k++) if (b.scale.includes(((n + side * k) % 12 + 12) % 12)) { n += side * k; break; } } heard = n; when = ctx.currentTime;   // the same note again and again is a beep, so every second one is its neighbour
      const lo = b.notes[0][0] - 5, hi = b.notes[b.notes.length - 1][0] + 6; while (n < lo) n += 12; while (n > hi) n -= 12; const near = b.notes.reduce((a, q) => Math.abs(q[0] - n) < Math.abs(a[0] - n) ? q : a), same = b.notes.filter(q => q[0] === near[0]), q = same[Math.floor(Math.random() * same.length)];
      voice(b, [q[1], q[2], q[3]], { t: t ? t + rnd(0.007) : 0, vol: clamp(vol / 0.16, 0.25, 1.5) * 0.4 * dB(rnd(1)), rate: 2 ** ((n - q[0]) / 12) * (1 + rnd(0.0015)), hold: Math.max(0.3, len * 1.5), ring: 0.14 });
    }
    // The old calls. A pitch becomes a note; a slide in pitch or a burst of noise becomes the real sound nearest to it.
    function tone(n, o = {}) {
      if (typeof n === 'string') return play(n, o); if (!ctx || muted) return; const { hz = 0, to = 0, len = 0.3, vol = 0.2, t = 0 } = o, v = clamp(vol / 0.3, 0.2, 1.3);
      if (hz || to) { const a = hz || 440 * 2 ** ((n - 69) / 12); if (to > a) play('whoosh', { t, vol: v, rate: clamp((a / 500) ** 0.25, 0.75, 1.4) }); else play(a <= 200 && to < 90 ? 'thud' : 'knock', { t, vol: v, rate: clamp((a / 160) ** 0.2, 0.8, 1.3) }); return; }
      if (n < 52 && len <= 0.21) { play('thud', { t, vol: v, rate: clamp(2 ** ((n - 43) / 24), 0.75, 1.35) }); return; } note(n, o);
    }
    function hiss({ t = 0, len = 0.15, vol = 0.2, f = 3000 } = {}) { play(len > 0.6 ? 'gust' : f < 800 ? 'dirt' : f < 1700 ? 'scrape' : 'brush', { t, vol: clamp(vol / 0.3, 0.15, 1.3), rate: clamp((f / 1500) ** 0.12, 0.85, 1.2) }); }

    // ---------- running sounds ----------
    function loop(k, b) {
      const L = b.loops[k], g = ctx.createGain(), f = ctx.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = L.cut ? L.cut[1] : 16000; f.Q.value = 0.4; f.connect(g); g.connect(fx);
      const src = L.parts.map(([a, e, base, lv = 1]) => { const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = b.buf; s.loop = true; s.loopStart = b.d + a; s.loopEnd = b.d + e; v.gain.value = L.parts.length > 1 ? 0 : lv; s.connect(v); v.connect(f); s.start(0, b.d + a + Math.random() * (e - a)); return { s, v, base, lv }; });
      layers[k] = { ...L, g, f, src, was: 0, hz: 0, seen: 0, up: 0, load: 1 };
    }
    /** gain and freq mean what they did for the old filtered noise; each loop knows how to turn them into level, speed and brightness. */
    function set(k, gain, freq) {
      const l = layers[k]; if (!l) return; const t = ctx.currentTime; let v = gain * l.g0; if (l.engine) { engine(l, v, freq, t); return; }
      if (Math.abs(v - l.was) > 0.02 * Math.max(v, l.was) + 0.0005) { l.was = v; l.g.gain.setTargetAtTime(v, t, 0.07); }
      if (freq && Math.abs(freq - l.hz) > 0.025 * freq) { l.hz = freq; if (l.rate) for (const q of l.src) q.s.playbackRate.setTargetAtTime(clamp((freq / l.f0) ** l.rate, 0.55, 1.8), t, 0.08); if (l.cut) l.f.frequency.setTargetAtTime(clamp(freq * l.cut[0], l.cut[1], l.cut[2]), t, 0.08); }
    }
    function engine(l, v, freq = l.hz || l.src[0].base, t) {   // several speeds of a real engine; between two of them both are heard
      if (t - l.seen < 0.024) return; const dt = Math.min(0.1, t - l.seen); l.seen = t; if (!l.hz) l.hz = freq; const drop = freq < l.hz * 0.86 && l.want && freq < l.want * 0.9; l.want = freq;
      if (drop && v > 0 && t > l.up + 0.5) { l.up = t; play('shift', { vol: 0.8 }); } const cut = t - l.up < 0.13 ? 0.3 : 1, slope = (freq - l.hz) / l.hz; l.load += (clamp(0.62 + slope * 9, 0.25, 1) - l.load) * Math.min(1, dt * 7); l.hz += (freq - l.hz) * (1 - Math.exp(-dt * (freq < l.hz ? 6.5 : 10)));
      const f = l.hz * (1 + 0.006 * Math.sin(t * 31) + 0.004 * Math.sin(t * 13.7)), P = l.src; let i = 0; while (i < P.length - 2 && f > P[i + 1].base) i++; const x = P.length > 1 ? clamp(Math.log(f / P[i].base) / Math.log(P[i + 1].base / P[i].base), 0, 1) : 0;
      P.forEach((p, k) => { const w = k === i ? Math.cos(x * Math.PI / 2) : k === i + 1 ? Math.sin(x * Math.PI / 2) : 0; p.v.gain.setTargetAtTime(w * p.lv, t, 0.03); if (w) p.s.playbackRate.setTargetAtTime(clamp(f / p.base, 0.4, 2.2), t, 0.025); });
      const g = v * cut * (0.55 + 0.45 * l.load); if (Math.abs(g - l.was) > 0.01 * g + 0.0004) { l.was = g; l.g.gain.setTargetAtTime(g, t, cut < 1 ? 0.015 : 0.05); } l.f.frequency.setTargetAtTime(700 + 6500 * l.load * l.load, t, 0.05);
    }

    // ---------- music ----------
    const M = (() => {
      let P = null, now = null, next = null, coming = -2, on = null, pos = -1, heat = 0, hush = 0, rest = 0, extra = null, low = false, was = -1; const buf = {}, got = {}, order = [];   // coming: place in the form of what follows, -1 the calm version, -2 not chosen
      const file = k => got[k] ??= get(P.secs[k].f, 'arrayBuffer').catch(() => { delete got[k]; return null; }), H = i => P.secs[P.form[i % P.form.length]].heat, name = i => i < 0 ? 'calm' : P.form[i];
      async function need(k) {   // decoded music is big, so only a few sections are kept
        if (buf[k]) return; buf[k] = 1; const ab = await file(k), b = ab && await decode(ab.slice(0)).catch(() => null); if (!b) { delete buf[k]; return; } b.d = early(b); buf[k] = b; order.push(k);
        while (order.length > 4) { const i = order.findIndex(q => q !== k && q !== 'calm' && !(now && now.k === q) && !(next && next.k === q)); if (i < 0) break; delete buf[order.splice(i, 1)[0]]; }
      }
      const have = k => buf[k] && buf[k] !== 1;
      function choose() {   // the piece in its own order, but a hot run skips the quiet parts and a cool one may skip the loudest
        const n = P.form.length; let i = (pos + 1) % n; if (heat > 0.55 && H(i) < 2) { for (let k = 1; k < 4; k++) if (H(i + k) >= 2) return (i + k) % n; } if (heat < 0.08 && H(i) > 2 && H(i + 1) <= 2 && Math.random() < 0.3) return (i + 1) % n; return i;
      }
      function sound(k, T) { const b = buf[k], s = ctx.createBufferSource(), g = ctx.createGain(), w = Math.max(ctx.currentTime + 0.01, T - (PRE - SKIP)); s.buffer = b; s.connect(g); g.connect(musicG); s.start(w, b.d + SKIP + w - (T - (PRE - SKIP))); s.onended = () => g.disconnect(); return { k, s, g, T, end: T + P.secs[k].len }; }
      function drop(x, len) { if (!x) return; const t = ctx.currentTime; x.g.gain.setTargetAtTime(0, t, len / 3); try { x.s.stop(t + len * 1.6); } catch { /* already over */ } }
      function hot(T) { if (!extra) return; if (extra.s) try { extra.s.stop(); } catch { /* already over */ } const s = ctx.createBufferSource(); s.buffer = extra.b; s.loop = true; s.loopStart = extra.b.d + PRE; s.loopEnd = s.loopStart + P.hot.len; s.connect(extra.g); s.start(T, s.loopStart); extra.s = s; }
      return {
        async ready() {
          P = plan.music; if (place) pos = Math.floor(Math.random() * P.form.length) - 1; const k = P.form[(pos + 1) % P.form.length]; await need(k); if (!place) await need('calm');
          if (P.hot) { const ab = await get(P.hot.f, 'arrayBuffer').catch(() => null), b = ab && await decode(ab).catch(() => null); if (b) { b.d = early(b); const g = ctx.createGain(); g.gain.value = 0; g.connect(musicG); extra = { b, g, lv: 0 }; if (now) hot(now.end); } }
        },
        duck(len, at) { hush = at + len; rest = at + len * 0.75; const g = duckG.gain; g.cancelScheduledValues(at); g.setTargetAtTime(0.1, at, 0.04); g.setTargetAtTime(1, at + len * 0.8, 0.45); },
        dip(at, len) { if (at < hush) return; duckG.gain.setTargetAtTime(0.76, at, 0.025); duckG.gain.setTargetAtTime(1, at + len * 0.5, 0.16); },
        update(active, h) {
          if (!P) return; const t = ctx.currentTime, play = active || place; heat += (h - heat) * 0.03;
          const lv = low ? 0.05 : active ? 1 : place ? 0.55 : 0.6; if (lv !== was) { was = lv; musicG.gain.setTargetAtTime(lv * P.level, t, 0.25); tone1.frequency.setTargetAtTime(active ? 16000 : place ? 3200 : 9000, t, 0.4); }
          if (play !== on) { on = play; drop(next, 0.2); drop(now, play ? 0.3 : 0.9); now = next = null; coming = -2; rest = play ? t : Math.max(rest, t + 1); }   // a run begins or ends: change over at once
          if (now && t >= now.end) { now = next; next = null; }
          if (!now) { if (t < rest) return; if (coming === -2) { if (play && pos >= 0) for (let k = 0; k < 4 && H(pos + 1) < 2; k++) pos++; coming = play ? choose() : -1; } const k = name(coming); if (!have(k)) { need(k); return; } now = sound(k, t + 0.16); hot(now.T); if (play) pos = coming; coming = -2; return; }
          const left = now.end - t; if (play && t > now.T + 1 && !now.ahead) { now.ahead = 1; file(name((pos + 1) % P.form.length)); }
          if (coming === -2 && !next && left < 5.5) { coming = play ? choose() : -1; need(name(coming)); }
          if (!next && left < 0.32) { const k = name(coming); if (have(k)) { next = sound(k, now.end); if (play) pos = coming; coming = -2; } else if (have(now.k)) next = sound(now.k, now.end); }   // late on a slow line: play this part again meanwhile
          if (extra && extra.s) { const lv = active && heat > 0.4 ? clamp((heat - 0.4) * 2.2, 0.35, 0.9) : 0; if (Math.abs(lv - extra.lv) > 0.04) { extra.lv = lv; extra.g.gain.setTargetAtTime(lv, t, 0.25); } }
        }, hush(q) { low = q; }, get state() { return { now: now && now.k, next: next && next.k, pos, heat, level: was }; }
      };
    })();
    function update(active, heat = 0) { if (ctx && !muted) M.update(!!active, heat || 0); }

    addEventListener('click', e => { if (ctx && e.target.closest && e.target.closest('button, a.go, summary')) play('click', { vol: 0.6 }); }, true);
    return { start, set, tone, hiss, play, update, hush: q => M.hush(q), get on() { return !!ctx; }, get ctx() { return ctx; }, get state() { return { banks: banks.length, layers: Object.keys(layers), voices, ...M.state }; }, mute(m) { muted = m; if (ctx) { master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.03); if (!m) load(); } }, sleep() { slept = true; sync(); }, wake() { slept = false; sync(); } };
  }
  return { make };
})();
