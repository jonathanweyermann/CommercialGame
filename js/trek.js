/* The long way: every game is one course of ten or so stages, about twenty minutes from start to finish.
   This file knows how far along you are, how hard it should be there, how many lives are left, and how to draw the map. */
const Trek = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const { el, store } = Arcade, $ = id => document.getElementById(id), LIVES = 3, MOST = 5;

  /* o: stages: [[metres, name], ...]; side(d): metres left or right, for the bends on the map; alt(d): height;
        map: 'down' (a run that winds down the page), 'wall' (straight up) or 'isle' (round an island, 'left' or 'right' = where the land is);
        place(d): where to put the stage gates: {x, y, z, ry, w}; unit: what the player does it on, such as 'run' or 'river' */
  function make(id, o) {
    let from = 0; const stages = o.stages.map(([len, name, sky = i, wx = '', p = {}], i) => { const [k, n] = wx.split(' '), s = { i, name, len, sky, p, wx: { snow: 0, rain: 0, dust: 0, fog: 0, [k || 'fog']: +n || 0 }, from, to: from + len }; from += len; return s; }), len = from;
    const stage = d => { let i = 0; while (i < stages.length - 1 && d >= stages[i].to) i++; return i; };
    const t = d => clamp(d / len, 0, 1);
    // The stages cut off the front (Arcade.SKIP). The course itself stays whole, so distances, difficulty and saved runs keep their meaning: only the start, the numbers and the map move.
    const skip = clamp(Arcade.SKIP, 0, stages.length - 1), start = stages[skip].from;
    // The sky and weather at d: two numbered skies and how far between them, changing over the last part of each stage
    const mix = { a: 0, b: 0, t: 0, snow: 0, rain: 0, dust: 0, fog: 0, wind: 0 };
    function sky(d) { const s = stages[stage(d)], n = stages[Math.min(s.i + 1, stages.length - 1)], q = clamp((d - s.from) / s.len, 0, 1), e = clamp((q - 0.78) / 0.22, 0, 1), k = e * e * (3 - 2 * e); mix.a = s.sky; mix.b = n.sky; mix.t = k; for (const w of ['snow', 'rain', 'dust', 'fog']) mix[w] = lerp(s.wx[w], n.wx[w], k) * (s.i ? 1 : clamp(d / 300, 0, 1)); mix.wind = 3 * Math.sin(d * 0.004) + 2 * Math.sin(d * 0.013); mix.fog = Math.max(mix.fog, mix.snow * 0.6, mix.rain * 0.45, mix.dust * 0.55); return mix; }
    // A number that each stage sets for itself, eased across the last 160 m before the next stage
    function prop(d, key) { const s = stages[stage(d)], a = s.p[key], n = stages[s.i + 1]; if (!n || d < s.to - 160) return a; const q = clamp((d - s.to + 160) / 160, 0, 1); return lerp(a, n.p[key], q * q * (3 - 2 * q)); }
    // The same number looked up from a table, for code that asks millions of times
    function track(key, gap = 10) { const n = Math.ceil(len / gap) + 2, T = Float32Array.from({ length: n }, (_, i) => prop(Math.min(len - 1, i * gap), key)); return d => { const q = d <= 0 ? 0 : d >= len ? n - 2 : d / gap, i = Math.floor(q); return T[i] + (T[i + 1] - T[i]) * (q - i); }; }
    // The centre line of a made-up course: smooth bends that never repeat. bend: sharpest slope for each stage (key), long: metres in a wide bend
    function path({ seed, key = 'bend', wide = 210, tight = 74, calm = 60 }) {
      const N = Math.ceil(len) + 2600, X = new Float64Array(N + 1), r = i => { const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; }, n = q => { const i = Math.floor(q), f = q - i; return lerp(r(i), r(i + 1), f * f * f * (f * (f * 6 - 15) + 10)); };
      for (let i = 0; i < N; i++) { const e = clamp((i - calm) / 120, 0, 1) * clamp((len + 60 - i) / 200, 0, 1); X[i + 1] = X[i] + Math.tanh(1.25 * (0.72 * n(i / wide) + 0.5 * n(i / tight + 500))) * prop(Math.min(i, len), key) * e; }
      return d => { if (d <= 0) return 0; if (d >= N - 1) return X[N]; const i = Math.floor(d), f = d - i; return X[i] + (X[i + 1] - X[i]) * f; };
    }
    return {
      id, o, stages, len, stage, t, sky, prop, track, path, skip, start, shown: stages.slice(skip),
      no: i => Math.max(1, i + 1 - skip),   // the number a stage goes by
      done: d => clamp((d - start) / (len - start), 0, 1), far: d => Math.round(d < start ? d : d - start),   // how much of what is left you have done, and the metres
      // Three values: at the start, just before halfway, and at the finish
      ramp(d, a, b, c) { const q = t(d); return q < 0.45 ? lerp(a, b, q / 0.45) : lerp(b, c, (q - 0.45) / 0.55); },
      get reached() { return clamp(store.get('reach.' + id, 0), skip, stages.length - 1); }, set reached(i) { if (i > this.reached) store.set('reach.' + id, i); },
      get beaten() { return store.get('beat.' + id, false); }, set beaten(v) { if (!Live.watching && !Live.embedded) store.set('beat.' + id, v); }
    };
  }

  // ---------- the map ----------
  const hash = (x, y) => { const s = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return s - Math.floor(s); };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
  const LOOK = {
    ski: { land: ['#ffffff', '#c9dcf5'], line: '#8fb0dd', sea: '#5d9be0' }, skate: { land: ['#fff3e2', '#f3cdb6'], line: '#d99a86', sea: '#7cc4dd' }, moto: { land: ['#ffe2b8', '#e79a62'], line: '#b9623a', sea: '#6cc2d8' },
    surf: { land: ['#ffeebc', '#5fb97c'], line: '#2f8c62', sea: '#19a5b8' }, climb: { land: ['#e9ecff', '#a79fd8'], line: '#7468bb', sea: '#6b8fe0' }, drive: { land: ['#f8e2c4', '#a9c97e'], line: '#8a9d5f', sea: '#2f8fc4' },
    kayak: { land: ['#ffd9ac', '#d67c54'], line: '#a94e37', sea: '#23a4c9' }, wing: { land: ['#f3f8ea', '#92bd6d'], line: '#5f9150', sea: '#5aa6dc' }
  };
  function anchors(kind, n, turn) {
    const p = []; for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (kind === 'wall') p.push([0.5 + 0.16 * Math.sin(i * 1.9), 0.93 - t * 0.84]);
      else if (kind === 'isle') { const a = (turn === 'right' ? 1 : -1) * (t * 5.75 + 0.26) + Math.PI / 2; p.push([0.5 + Math.cos(a) * (0.33 + 0.035 * Math.sin(i * 2.3)), 0.5 + Math.sin(a) * (0.36 + 0.03 * Math.cos(i * 1.7))]); }
      else { const rows = 3, q = t * rows * 0.9999, r = Math.floor(q), f = q - r, e = 0.5 - Math.cos(f * Math.PI) / 2, x = lerp(f, e, 0.35); p.push([0.1 + 0.8 * (r % 2 ? 1 - x : x), 0.14 + (r + f * 0.62 + (f > 0.86 ? (f - 0.86) * 1.6 : 0)) * 0.255]); }
    }
    return p;
  }
  function outline(k, W, H) { // the course as points on the page, 26 for each stage
    const { o, skip, shown: stages } = k, A = anchors(o.map || 'down', stages.length, o.land), g = i => A[clamp(i, 0, A.length - 1)], N = 26, out = [];
    const at = (i, t, c) => { const a = g(i - 1)[c], b = g(i)[c], d = g(i + 1)[c], e = g(i + 2)[c]; return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); };
    for (const s of stages) {
      const v = []; for (let j = 0; j <= N; j++) v.push(o.side ? o.side(lerp(s.from, s.to, j / N)) : 0); let big = 1; const off = v.map((q, j) => { const e = q - lerp(v[0], v[N], j / N); big = Math.max(big, Math.abs(e)); return e; });
      for (let j = 0; j < N; j++) { const t = j / N, n = s.i - skip, x = at(n, t, 0) * W, y = at(n, t, 1) * H, dx = at(n, t + 0.02, 0) * W - x, dy = at(n, t + 0.02, 1) * H - y, l = Math.hypot(dx, dy) || 1, m = off[j] / big * Math.min(W, H) * (o.map === 'wall' ? 0.02 : 0.036); out.push([x - dy / l * m, y + dx / l * m]); }
    }
    out.push([g(stages.length)[0] * W, g(stages.length)[1] * H]); return { pts: out, N, spot(d) { const f = clamp(d, k.start, k.len), s = k.stages[k.stage(f)], q = Math.min(out.length - 1.001, (s.i - skip + clamp((f - s.from) / s.len, 0, 1)) * N), i = Math.floor(q), t = q - i; return [lerp(out[i][0], out[i + 1][0], t), lerp(out[i][1], out[i + 1][1], t)]; } };
  }
  const papers = {};
  function paper(k, W, H, line) { // land, contour lines and water, worked out once
    const key = k.id + W + 'x' + H; if (papers[key]) return papers[key]; const c = document.createElement('canvas'), w = c.width = Math.round(W / 2), h = c.height = Math.round(H / 2), g = c.getContext('2d'), im = g.createImageData(w, h), L = LOOK[k.id], rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
    const [lo, hi] = L.land.map(rgb), ln = rgb(L.line), sea = rgb(L.sea), isle = k.o.map === 'isle', wall = k.o.map === 'wall', pts = line.pts.map(p => [p[0] / 2, p[1] / 2]);
    let inside = null; if (isle) { const m = document.createElement('canvas'); m.width = w; m.height = h; const q = m.getContext('2d'); q.beginPath(); pts.forEach((p, i) => q[i ? 'lineTo' : 'moveTo'](p[0], p[1])); q.closePath(); q.fill(); q.lineWidth = k.id === 'surf' ? 0.1 : 15; q.lineJoin = 'round'; q.stroke(); if (k.id === 'surf') { q.globalCompositeOperation = 'destination-out'; q.lineWidth = 13; q.stroke(); } inside = q.getImageData(0, 0, w, h).data; }
    const S = 0.021, f = (x, y) => wall ? noise(x * 0.05, y * 0.012 + 3) * 0.7 + noise(x * 0.12, y * 0.05) * 0.3 : noise(x * S, y * S * 1.3) * 0.62 + noise(x * S * 2.6 + 9, y * S * 3) * 0.28 + noise(x * S * 6, y * S * 6 + 4) * 0.1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const v = f(x, y), light = clamp(0.5 + (f(x - 1.5, y - 1.5) - v) * 7, 0, 1), q = v * 11, e = Math.abs(q - Math.round(q)), wet = inside && inside[i + 3] < 128; let r;
      if (wet) { const b = 0.9 + 0.1 * noise(x * 0.05, y * 0.16); r = sea.map(s => s * b + 14 * (noise(x * 0.02, y * 0.03) > 0.55)); } else { r = [0, 1, 2].map(j => lerp(lo[j], hi[j], v) * (0.84 + 0.22 * light)); if (e < 0.07) r = r.map((s, j) => lerp(s, ln[j], 0.45)); }
      im.data.set([r[0], r[1], r[2], 255], i);
    }
    g.putImageData(im, 0, 0); return papers[key] = c;
  }
  const HEAT = ['#16a34a', '#84b816', '#f2b705', '#f2780c', '#e5301c', '#8f0f2d'], heat = t => HEAT[Math.min(HEAT.length - 1, Math.floor(t * HEAT.length))];
  function draw(canvas, k, d = -1, small = false) {
    const r = canvas.getBoundingClientRect(), W = Math.round(r.width || canvas.width), H = Math.round(r.height || canvas.height), z = Math.min(2, devicePixelRatio || 1); if (W < 20 || H < 20) return; canvas.width = W * z; canvas.height = H * z; const g = canvas.getContext('2d'); g.scale(z, z);
    const P = small ? 0 : Math.round(H * 0.19), hh = H - P, line = outline(k, W, hh); g.imageSmoothingQuality = 'high'; g.drawImage(paper(k, W, hh, line), 0, 0, W, hh);
    const run = (a, b) => { g.beginPath(); for (let i = a; i <= b; i++) g[i > a ? 'lineTo' : 'moveTo'](line.pts[i][0], line.pts[i][1]); }, n = line.pts.length - 1; g.lineJoin = g.lineCap = 'round';
    const big = clamp(W / 760, 0.62, 1.1); if (k.id === 'kayak') { run(0, n); g.strokeStyle = '#8c3f2c'; g.lineWidth = 19 * big; g.stroke(); run(0, n); g.strokeStyle = LOOK.kayak.sea; g.lineWidth = 16 * big; g.stroke(); } run(0, n); g.strokeStyle = 'rgba(29,20,56,.9)'; g.lineWidth = 9 * big; g.stroke(); run(0, n); g.strokeStyle = '#fff'; g.lineWidth = 6.4 * big; g.stroke();
    for (const s of k.shown) { run((s.i - k.skip) * line.N, (s.i - k.skip + 1) * line.N); g.strokeStyle = heat(s.i / k.stages.length); g.lineWidth = 4.2 * big; g.stroke(); }
    g.textBaseline = 'middle'; const font = (px, w = 700) => { g.font = `${w} ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`; }, wall = k.o.map === 'wall';
    for (const s of k.shown) { // numbered flags, with the name beside each
      const [x, y] = line.pts[(s.i - k.skip) * line.N], R = 10.5 * big; g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = s.i <= k.reached ? '#1d1438' : '#8d88a6'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; font(14 * big, 800); g.fillText(k.no(s.i), x, y + 1);
      if (small && W < 420) continue; font(15 * big); const [a] = s.name.split(','), w = g.measureText(a).width, left = wall ? s.i % 2 : x + R + w + 8 > W - 6, tx = left ? x - R - 5 - w : x + R + 5, ty = y + (wall ? 0 : (s.i % 2 ? 17 : -17) * big); g.textAlign = 'left'; g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.88)'; g.strokeText(a, clamp(tx, 5, W - w - 5), ty); g.fillStyle = '#1d1438'; g.fillText(a, clamp(tx, 5, W - w - 5), ty);
    }
    { const [x, y] = line.pts[n], q = 5 * big; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#1d1438'; g.fillRect(x + i * q, y - 22 * big + j * q, q, q); } g.fillStyle = '#1d1438'; g.fillRect(x - 2, y - 22 * big, 2.5, 23 * big); }
    if (P) { // the ups and downs, from start to finish
      g.fillStyle = '#1d1438'; g.fillRect(0, hh, W, P); const alt = k.o.alt || (q => -q), v = [], M = 220; let lo = 1e9, hi = -1e9; for (let i = 0; i <= M; i++) { const q = alt(lerp(k.start, k.len, i / M)); v.push(q); lo = Math.min(lo, q); hi = Math.max(hi, q); } const Y = q => hh + P - 16 - (q - lo) / (hi - lo || 1) * (P - 26);
      for (const s of k.shown) { const a = Math.round(k.done(s.from) * M), b = Math.round(k.done(s.to) * M); g.beginPath(); g.moveTo(a / M * W, hh + P - 13); for (let i = a; i <= b; i++) g.lineTo(i / M * W, Y(v[i])); g.lineTo(b / M * W, hh + P - 13); g.fillStyle = heat(s.i / k.stages.length); g.fill(); font(11, 600); g.fillStyle = '#fff'; g.textAlign = 'center'; if (W > 420 || s.i % 2 === 0) g.fillText(`${(k.far(s.to) / 1000).toFixed(1)} km`, Math.min(W - 18, k.done(s.to) * W), hh + P - 6); }
      if (d >= 0) { const x = k.done(d) * W; g.fillStyle = '#ffd61f'; g.fillRect(x - 1.5, hh, 3, P - 13); }
    }
    if (d >= 0) { const [x, y] = line.spot(d), R = 9 * big; g.beginPath(); g.arc(x, y, R * 1.9, 0, 7); g.fillStyle = 'rgba(255,214,31,.45)'; g.fill(); g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = '#ffd61f'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#1d1438'; g.stroke(); }
  }

  // ---------- on screen ----------
  let now = null, go = null;
  const km = m => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km';
  // Adds the map to the title, pause and end screens, and the progress line and lives to the ones shown while playing. start(d) begins a run there.
  function mount(k, start) {
    now = k; go = start; const u = k.o.unit || 'run';
    document.body.insertAdjacentHTML('beforeend', `<div id="way" aria-hidden="true"><p><b id="wayname"></b><span id="wayleft"></span></p><div class="line">${k.shown.map(s => `<i style="left:${k.done(s.from) * 100}%;width:${(k.done(s.to) - k.done(s.from)) * 100}%;background:${heat(s.i / k.stages.length)}"></i>`).join('')}<u id="wayme"></u></div></div>
<section id="map" class="screen panel wide" hidden><div><h2>The ${u}</h2><canvas id="mapview" aria-label="Map of the ${u}, with ${k.shown.length} stages"></canvas></div><ol id="maplist"></ol><p class="links"><button id="mapclose" class="plain" type="button">Close map</button></p></section>`);
    $('mult').insertAdjacentHTML('afterend', '<span id="lives"></span>');
    const open = el('button', 'plain mapopen', `Map of the ${u}`); open.type = 'button'; open.onclick = show; $('play').after(open); $('title').querySelector('.mapopen').insertAdjacentHTML('afterend', `<p class="long">${k.shown.length} stages, ${km(k.len - k.start)}. Reach the end and you beat the game.</p>`);
    const p = el('canvas'); p.id = 'pausemap'; $('pause').querySelector('h2').after(p); $('pause').classList.add('mapped'); const e = el('canvas'); e.id = 'overmap'; $('fstats').before(e); const c = el('button', 'plain'); c.id = 'goon'; c.type = 'button'; $('again').after(c); $('mapclose').onclick = hide;
    addEventListener('keydown', q => { if (q.code === 'Escape' && !$('map').hidden) { hide(); q.stopImmediatePropagation(); } }, true); addEventListener('resize', () => { if (!$('map').hidden) draw($('mapview'), k); });
  }
  function show() {
    const list = $('maplist'); list.textContent = ''; $('map').hidden = false; for (const s of now.shown) { const li = el('li', s.i <= now.reached ? '' : 'locked'), b = el('b', '', s.name); b.style.borderColor = heat(s.i / now.stages.length); li.append(b, el('span', '', km(s.len))); if (s.i > now.skip && s.i <= now.reached) { const q = el('button', 'plain', 'Start here'); q.type = 'button'; q.onclick = () => { hide(); go(s.from); }; li.append(q); } list.append(li); }
    draw($('mapview'), now); (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { if (!$('map').hidden) draw($('mapview'), now); }); $('mapclose').focus();
  }
  function hide() { $('map').hidden = true; if (document.activeElement) document.activeElement.blur(); }
  const paused = d => draw($('pausemap'), now, d);
  function ended(d, win) { requestAnimationFrame(() => draw($('overmap'), now, d, true)); const i = now.stage(d), b = $('goon'); b.hidden = win || i <= now.skip; b.textContent = `Go on from stage ${now.no(i)}`; b.onclick = () => go(now.stages[i].from); }
  let shown = '';
  function hud(G) {
    if (!now) return; const s = now.stages[now.stage(G.d)], a = `${s.i}|${G.lives}|${Math.round(now.t(G.d) * 1000)}|${G.won > 0}`; if (a === shown) return; shown = a; $('wayme').style.left = now.done(G.d) * 100 + '%'; $('wayname').textContent = G.won > 0 ? 'Finished' : `${now.no(s.i)}. ${s.name}`; const left = s.to - G.d; $('wayleft').textContent = G.won > 0 ? '' : `${s.i === now.stages.length - 1 ? 'finish' : 'next stage'} in ${left > 1000 ? (left / 1000).toFixed(1) + ' km' : Math.ceil(left / 50) * 50 + ' m'}`;
    const n = Math.max(0, G.lives || 0); if ($('lives').childElementCount !== n) { $('lives').textContent = ''; for (let i = 0; i < n; i++) $('lives').append(el('i')); $('lives').classList.toggle('last', n === 1); }
  }

  // ---------- rules shared by every game ----------
  // Call begin() when a run is reset, and step() every step. Returns 'won' once the roll-out after the finish is over.
  function begin(k, G, d = 0) { G.lives = k.o.lives || LIVES; G.won = 0; G.stage = k.stage(d + 30); G.from = Math.max(0, G.stage - k.skip); if (d > 0) G.safe = 3; shown = ''; }   // only the very start of a course is kept clear, so anywhere else you get three seconds to look around
  function step(k, G, dt, say, tone) {
    if (G.won > 0) { G.won += dt; return G.won > 6.5 ? 'won' : ''; }
    if (G.d >= k.len) { G.won = 0.001; G.score += 25000; k.beaten = true; say('Finish! +25,000', 'big'); if (k.id === 'skate' && Arcade.store.get('mission', '') === 'skate' && !Arcade.looks.deck()) say('Dez has a board for you in town', 'time'); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(64 + n, { t: i * 0.11, len: 0.6, vol: 0.18 })); return ''; }
    const i = k.stage(G.d); if (i > G.stage) {
      G.stage = i; k.reached = i; const more = G.lives < Math.max(MOST, k.o.lives || 0); if (more) G.lives++; const n = 1000 * i; G.score += n; say(k.stages[i].name, 'stage'); say(`Stage ${k.no(i)} +${n.toLocaleString()}${more ? ' and a life' : ''}`, 'time'); [0, 5, 9, 12].forEach((q, j) => tone(67 + q, { t: j * 0.09, len: 0.4, vol: 0.17 }));
    }
    return '';
  }
  // What a run needs to be carried on later: where you were, and the numbers in G that the game lists as worth keeping
  const KEYS = ['score', 'lives', 'time', 'stage', 'from', 'best', 'bestName', 'falls'], plain = v => Number.isFinite(v) || typeof v === 'boolean' || typeof v === 'string';
  function stash(k, G, keys, more = {}) {
    if (Live.watching || Live.embedded || G.state !== 'play' && G.state !== 'pause' || G.won > 0 || !(G.lives > 0) || !(G.time > 3)) return;
    const g = {}; for (const q of [...KEYS, ...keys]) if (plain(G[q])) g[q] = typeof G[q] === 'number' ? Math.round(G[q] * 1000) / 1000 : G[q];
    Arcade.runs.set(k.id, { d: Math.round(G.d * 10) / 10, len: k.len, seed: Live.used, stage: k.stage(G.d), name: k.stages[k.stage(G.d)].name, g, ...more });
  }
  // Only known names of the right kind come back, since the saved run sits in the browser where anything could have changed it
  function unstash(G, r, keys) { for (const q of [...KEYS, ...keys]) if (plain(r.g[q]) && (G[q] === undefined || typeof G[q] === typeof r.g[q])) G[q] = r.g[q]; G.stage = clamp(Math.floor(G.stage), now.skip, now.stages.length - 1); G.lives = clamp(Math.floor(G.lives), 1, Math.max(MOST, now.o.lives || 0)); G.safe = 2.5; shown = ''; }

  // Takes a life. True when it was the last one.
  function hurt(G, say) { if (G.won > 0) return false; G.lives = Math.max(0, G.lives - 1); if (G.lives === 1) say('Last life', 'bad'); return G.lives <= 0; }

  // A gate over the course at the next stage line, and at the finish
  function gates(scene, k) {
    const T = THREE, c = document.createElement('canvas'); c.width = 1024; c.height = 128; const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    const g = new T.Group(), ink = new T.MeshLambertMaterial({ color: '#1d1438' }), face = new T.MeshBasicMaterial({ map: tex }), cloth = new T.Mesh(new T.BoxGeometry(1, 2.3, 0.35), [ink, ink, ink, ink, face, face]), legs = [-1, 1].map(s => { const m = new T.Mesh(new T.CylinderGeometry(0.28, 0.34, 1, 10), new T.MeshLambertMaterial({ color: '#ffd61f' })); m.userData.s = s; m.castShadow = true; g.add(m); return m; }); cloth.castShadow = true; g.add(cloth); g.visible = false; scene.add(g); let at = -1;
    function paint(i) { const q = c.getContext('2d'), end = i >= k.stages.length; q.fillStyle = end ? '#ffffff' : '#ffd61f'; q.fillRect(0, 0, 1024, 128); for (const x of [0, 1024 - 128]) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { q.fillStyle = (a + b) % 2 ? '#1d1438' : '#ffffff'; q.fillRect(x + a * 32, b * 32, 32, 32); } q.fillStyle = '#1d1438'; q.font = 'italic 900 92px "Barlow Condensed", "Arial Narrow", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(end ? 'FINISH' : `${k.no(i)}  ${k.stages[i].name.split(',')[0].toUpperCase()}`, 512, 70, 740); tex.needsUpdate = true; }
    return d => { let i = k.stage(Math.max(0, d - 25)) + 1; const line = i >= k.stages.length ? k.len : k.stages[i].from; g.visible = line - d < 900 && line - d > -60; if (!g.visible) return; if (at !== i) { at = i; paint(i); } const p = k.o.place(line), w = p.w || 14, h = p.h || 8; g.position.set(p.x, p.y, p.z); g.rotation.y = p.ry || 0; g.scale.setScalar(p.s || 1); cloth.scale.x = w; cloth.position.y = h; for (const m of legs) { m.visible = !p.bare; m.scale.y = h + 6; m.position.set(m.userData.s * w / 2, h / 2 - 2, 0); } };
  }
  const COLORS = ['#ff5a7a', '#ffd61f', '#4cc3ff', '#8ee08a', '#ffffff', '#b79bff'];
  function confetti(fx, x, y, z, dt) { for (let i = 0; i < 3; i++) if (Math.random() < dt * 60) fx.puff(x + (Math.random() - 0.5) * 16, y + 5 + Math.random() * 4, z - 4 - Math.random() * 14, (Math.random() - 0.5) * 3, 1, (Math.random() - 0.5) * 3, 0.24, 2.2, COLORS[Math.floor(Math.random() * 6)], 2.4, 0); }
  return { make, mount, draw, paused, ended, hud, begin, step, stash, unstash, hurt, gates, confetti, LIVES };
})();
