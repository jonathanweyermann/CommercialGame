/* The pictures that every surface is textured with: grain, leaves, twigs and ripples, made up from numbers. Drawing them takes a phone more than a second, so workers
   do it, and this file comes first in the page so that they are done by the time the rest has arrived. js/real.js puts them on the materials. */
const Pictures = (() => {
  // This function also runs on its own in the worker, so it uses nothing from outside. Each picture comes out as plain bytes.
  const DRAW = () => {
  const sheet = (w, h) => typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const N = 512, hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function layer(cells, seed) { // smooth noise that repeats after `cells` squares
    const g = new Float32Array(cells * cells), out = new Float32Array(N * N); for (let i = 0; i < g.length; i++) g[i] = hash(i % cells, i / cells | 0, seed);
    const at = new Int32Array(N), to = new Int32Array(N), f = new Float32Array(N); for (let i = 0; i < N; i++) { const q = i / N * cells, k = Math.floor(q), t = q - k; at[i] = k; to[i] = (k + 1) % cells; f[i] = t * t * t * (t * (t * 6 - 15) + 10); }
    for (let y = 0; y < N; y++) { const a = at[y] * cells, b = to[y] * cells, v = f[y]; for (let x = 0; x < N; x++) { const w = f[x], p = g[a + at[x]], q = g[a + to[x]], r = g[b + at[x]], s = g[b + to[x]]; out[y * N + x] = (p + (q - p) * w) * (1 - v) + (r + (s - r) * w) * v; } } return out;
  }
  function split(cells, seed) { // distance to the nearest edge between random cells: straight cracks that meet at corners
    const out = new Float32Array(N * N), px = [], py = []; for (let i = 0; i < cells * cells; i++) { px.push(hash(i, 1, seed)); py.push(hash(i, 2, seed)); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * cells, v = y / N * cells, iu = Math.floor(u), iv = Math.floor(v); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (iv + j + cells) % cells * cells + (iu + i + cells) % cells, dx = iu + i + px[k] - u, dy = iv + j + py[k] - v, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } out[y * N + x] = b - a; } return out;
  }
  // Red and green: which way the surface leans. Blue: its height, broken by cracks. Alpha: cloudy patches.
  function grain() {
    const H = new Float32Array(N * N), soft = new Float32Array(N * N), D = new Uint8Array(N * N * 4), L = [4, 8, 16, 32, 64, 128].map((c, i) => layer(c, i + 1)), R = [[7, 61, 1], [17, 71, 0.6]].map(([c, s, a]) => [split(c, s), layer(5, s + 1), a]);
    const bx = layer(6, 41), by = layer(6, 42), cx = layer(20, 43), cy = layer(20, 44), M = N - 1; // the layers are bent, so that no grid shows
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, q = (y + (by[i] - 0.5) * 60 + (cy[i] - 0.5) * 16 & M) * N + (x + (bx[i] - 0.5) * 60 + (cx[i] - 0.5) * 16 & M), qk = (y + (cy[i] - 0.5) * 11 & M) * N + (x + (cx[i] - 0.5) * 11 & M); let h = 0, a = 0.5; for (let l = 0; l < 6; l++) { h += L[l][l > 4 ? i : q] * a; a *= 0.56; }
      let k = 0; for (const [l, m, w] of R) k += Math.pow(Math.max(0, 1 - l[qk] * 10), 2) * Math.max(0, m[i] * 2.6 - 1.15) * w; soft[i] = h / 1.1; H[i] = h / 1.1 - k * 0.13;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]; D[i * 4] = Math.max(0, Math.min(255, 127.5 + dx * 900)); D[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + dy * 900)); D[i * 4 + 2] = Math.max(0, Math.min(255, H[i] * 330)); D[i * 4 + 3] = Math.max(0, Math.min(255, (soft[i] - 0.25) * 510)); }
    return D;
  }
  // Red: how light each leaf is, green: 0 in the gaps between leaves. Blue and alpha: the same for needles and blades of grass.
  function growth() {
    const g = sheet(N, N).getContext('2d', { willReadFrequently: true }), D = new Uint8Array(N * N * 4); let n = 0; const r = () => hash(n++, 7, 99);
    const wrap = (x, y, s, f) => { for (const ox of [0, x < s ? N : x > N - s ? -N : 0]) for (const oy of [0, y < s ? N : y > N - s ? -N : 0]) { if (ox && oy || ox || oy || true) { g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } if (!oy && !(y < s || y > N - s)) break; } };
    const paint = (count, one, k) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (let i = 0; i < count; i++) one(i / count); const q = g.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) { D[i * 4 + k] = q[i * 4]; D[i * 4 + k + 1] = q[i * 4 + 1]; } };
    paint(1500, t => { const a = r() * 7, l = 15 + r() * 13, w = l * (0.3 + r() * 0.16), v = Math.round(60 + 150 * t * (0.6 + 0.4 * r()) + r() * 40); wrap(r() * N, r() * N, l, () => { g.rotate(a); g.fillStyle = `rgb(${v * 0.55 | 0},${70 + 185 * t | 0},0)`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 1.6, l, 0); g.quadraticCurveTo(0, w * 1.6, -l, 0); g.fill(); g.fillStyle = `rgb(${v},${70 + 185 * t | 0},0)`; g.beginPath(); g.moveTo(-l * 0.94, 0); g.quadraticCurveTo(0, -w * 1.35, l * 0.94, 0); g.lineTo(-l * 0.94, 0); g.fill(); g.fillStyle = `rgb(${v * 0.8 | 0},${70 + 185 * t | 0},0)`; g.beginPath(); g.moveTo(-l * 0.94, 0); g.quadraticCurveTo(0, w * 1.35, l * 0.94, 0); g.lineTo(-l * 0.94, 0); g.fill(); }); }, 0);
    paint(3800, t => { const l = 24 + r() * 34, v = Math.round(45 + 165 * t * (0.5 + 0.5 * r()) + r() * 40), a = Math.PI / 2 + (r() - 0.5) * 1.25; wrap(r() * N, r() * N, l, () => { g.rotate(a); g.fillStyle = `rgb(${v},${70 + 185 * t | 0},0)`; g.beginPath(); g.moveTo(-l, -2.1); g.quadraticCurveTo(l * 0.2, -2.4 + (r() - 0.5) * 8, l, 0); g.quadraticCurveTo(l * 0.2, 2.4 + (r() - 0.5) * 6, -l, 2.1); g.fill(); }); }, 2);
    return D;
  }

  // Water. Red and green: the slope of the ripples, blue: distance to the nearest edge of a net of foam, alpha: height
  function ripples() {
    const M = 256, D = new Uint8Array(M * M * 4), W = [], sin = new Float32Array(4096).map((_, i) => Math.sin(i / 4096 * 6.283185)); let n = 0; const r = () => hash(n++, 11, 31);
    for (let i = 0; i < 26; i++) { const f = 2 + Math.floor(Math.pow(r(), 1.7) * 22), a = (r() - 0.5) * 2.6; W.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), Math.floor(r() * 4096), 1 / Math.pow(f, 1.05)]); }
    const C = 15, px = [], py = []; for (let i = 0; i < C * C; i++) { px.push(r()); py.push(r()); }
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      let sx = 0, sy = 0, h = 0; for (const [a, b, p, w] of W) { const t = (a * x + b * y) * 16 + p, c = sin[t + 1024 & 4095], s = sin[t & 4095], k = w * (1 + 0.8 * s); sx += c * a * k; sy += c * b * k; h += s * w; }
      const u = x / M * C, v = y / M * C, cx = Math.floor(u), cy = Math.floor(v); let d1 = 9, d2 = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = ((cy + j + C) % C) * C + (cx + i + C) % C, d = Math.hypot(cx + i + px[q] - u, cy + j + py[q] - v); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      const i = (y * M + x) * 4; D[i] = Math.max(0, Math.min(255, 127.5 + sx * 20)); D[i + 1] = Math.max(0, Math.min(255, 127.5 + sy * 20)); D[i + 2] = Math.min(255, (d2 - d1) * 255); D[i + 3] = Math.max(0, Math.min(255, 127.5 + h * 60));
    }
    return D;
  }
  // Eight pictures on one sheet for leaves and grass: a twig of leaves, a fir bough, a palm frond, a tuft of grass, scrub, a fern, dry reeds and a flowering vine.
  // Each grows from the left edge to the right. Red: how light it is, green: bark, blue: petals, alpha: where there is anything at all.
  function twigs() {
    const S = 512, W = S * 4, H = S * 2, g = sheet(W, H).getContext('2d', { willReadFrequently: true }); let n = 0; const r = () => hash(n++, 3, 57), rr = (a, b) => a + (b - a) * r();
    const line = (pts, w, v, wood) => { g.strokeStyle = `rgb(${v | 0},${wood},0)`; g.lineCap = 'round'; for (let i = 1; i < pts.length; i++) { g.lineWidth = Math.max(1.4, w * (1 - (i - 1) / pts.length * 0.75)); g.beginPath(); g.moveTo(...pts[i - 1]); g.lineTo(...pts[i]); g.stroke(); } };
    const leaf = (x, y, a, l, w, v, petal = 0) => { g.save(); g.translate(x, y); g.rotate(a); for (const s of [-1, 1]) { g.fillStyle = `rgb(${Math.min(255, v * (s > 0 ? 0.78 : 1.08)) | 0},0,${petal})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.42, w * 1.15 * s, l, 0); g.quadraticCurveTo(l * 0.5, -w * 0.12 * s, 0, 0); g.fill(); } g.restore(); };
    const tile = (i, draw) => { g.save(); g.translate((i % 4) * S, (i / 4 | 0) * S); g.beginPath(); g.rect(4, 4, S - 8, S - 8); g.clip(); draw(); g.restore(); };
    const along = (x, y, a, l, bend, k = 9) => { const p = [[x, y]]; for (let i = 0; i < k; i++) { a += bend / k; x += Math.cos(a) * l / k; y += Math.sin(a) * l / k; p.push([x, y]); } p.end = a; return p; };
    const twig = (size, wide, every, count) => { // two passes: the shaded leaves behind, then the lit ones in front
      const stem = along(0, S / 2, rr(-0.1, 0.1), S * 0.84, rr(-0.3, 0.3)), arms = [stem]; for (let i = 1; i < 9; i += 1) { const s = i % 2 ? 1 : -1, q = stem[i], l = S * (0.42 - Math.abs(i - 3.4) * 0.035) * rr(0.85, 1.1), arm = along(q[0], q[1], s * rr(0.65, 1.05), l, -s * rr(0.1, 0.6)); arms.push(arm); if (count > 1) for (const k of [3, 6]) arms.push(along(arm[k][0], arm[k][1], s * rr(0.6, 1) + (k > 4 ? -s * 1.5 : 0.1), l * 0.45, 0.2)); }
      for (const pass of [0, 1]) { if (pass) arms.forEach((p, i) => line(p, i ? 4 : 8, 105, 255)); for (const p of arms) for (let i = 1; i < p.length; i += every) { const a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]), h = i % 2 ? 1 : -1; for (let k = 0; k < count; k++) leaf(p[i][0] + rr(-5, 5), p[i][1] + rr(-5, 5), a + (k % 2 ? -h : h) * rr(0.35, 1.15) + (pass ? 0 : rr(-0.6, 0.6)), size * rr(0.7, 1.15), size * wide * rr(0.8, 1.15), pass ? rr(125, 235) : rr(55, 105)); } }
    };
    tile(0, () => twig(46, 0.36, 1, 1)); tile(4, () => twig(19, 0.40, 1, 3));
    tile(1, () => { const stem = along(0, S / 2, 0, S * 0.95, 0.08, 40); for (const pass of [0, 1]) for (let i = 1; i < 39; i += 3.1) for (const s of [-1, 1]) { const q = stem[Math.min(39, Math.floor(i) + (s > 0 ? 1 : 0))], l = S * 0.50 * Math.pow(1 - i / 42, 0.8) * Math.min(1, 0.5 + i / 14) * rr(0.5, 1.12), main = along(q[0], q[1], s * rr(0.6, 0.95), l, -s * 0.4, 12); for (const arm of [main, along(main[5][0], main[5][1], s * 0.12, l * 0.34, 0.1, 12)]) { const len = Math.hypot(arm[12][0] - arm[0][0], arm[12][1] - arm[0][1]); if (pass) line(arm, 3.5, 80, 200); const m = Math.max(5, len / 4.6); for (let k = 0; k < m; k++) { const t = k / m * 11.99, u = Math.floor(t), a = arm[u], b = arm[u + 1], x = a[0] + (b[0] - a[0]) * (t - u), y = a[1] + (b[1] - a[1]) * (t - u), d = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const h of [-1, 1]) leaf(x, y, d + h * rr(0.35, 0.75), rr(14, 25), 2.0, pass ? rr(115, 240) : rr(45, 95)); } } } line(stem, 8, 90, 255); });
    tile(2, () => { const stem = along(0, S / 2, 0, S * 0.98, 0.05, 48); for (const pass of [0, 1]) for (let i = 2; i < 48; i += 1.45) for (const s of [-1, 1]) { const q = stem[Math.floor(i)], t = i / 48, l = S * 0.49 * Math.pow(Math.sin(Math.min(1, t * 1.25 + 0.16) * Math.PI * 0.5), 0.8) * Math.pow(1 - t, 0.35) * rr(0.8, 1.05); leaf(q[0] + (i % 1) * 10, q[1], s * (1.02 - t * 0.5 + rr(-0.12, 0.12) + (pass ? 0 : 0.14)), l, 5.4 * (1 - t * 0.35), pass ? rr(125, 235) : rr(60, 110)); } line(stem, 9, 200, 60); });
    const blades = (count, w, lo, hi, seedy) => { for (let i = 0; i < count; i++) { const t = i / count, y = S / 2 + rr(-1, 1) * S * 0.2, l = S * rr(0.45, 0.97) * (1 - Math.abs(y - S / 2) / S * 0.7), p = along(rr(0, 8), y, (y - S / 2) / S * 1.5 + rr(-0.22, 0.22), l, rr(-0.55, 0.55), 12), v = lo + (hi - lo) * t * rr(0.6, 1.1); for (let k = 1; k < p.length; k++) { g.strokeStyle = `rgb(${v * (0.55 + 0.5 * k / 12) | 0},0,0)`; g.lineWidth = Math.max(1.5, w * (1 - k / 13)); g.lineCap = 'round'; g.beginPath(); g.moveTo(...p[k - 1]); g.lineTo(...p[k]); g.stroke(); } if (seedy && r() < 0.6) for (let k = 0; k < 16; k++) { const q = p[12 - (k >> 2)]; leaf(q[0] + rr(-4, 4), q[1] + rr(-4, 4), p.end + rr(-0.7, 0.7), 15, 3.6, rr(150, 235)); } } };
    tile(3, () => blades(95, 8, 70, 240)); tile(6, () => blades(46, 5, 90, 235, true));
    tile(5, () => { const stem = along(0, S / 2, 0, S * 0.96, 0.12, 30); for (let i = 1; i < 30; i += 1.6) for (const s of [-1, 1]) { const q = stem[Math.floor(i)], t = i / 30, l = S * 0.46 * Math.pow(1 - t, 0.7) * Math.min(1, 0.55 + t * 3), arm = along(q[0], q[1], s * (1.2 - t * 0.4), l, -s * 0.3, 10); line(arm, 2.5, 120, 0); const m = Math.max(4, l / 11); for (let k = 0; k < m; k++) { const a = arm[Math.min(10, Math.floor(k / m * 11))]; for (const h of [-1, 1]) leaf(a[0], a[1], s * 1.05 + h * rr(0.8, 1.1), 17 * (1 - k / m * 0.65), 4.4, rr(110, 235)); } } line(stem, 6, 110, 120); });
    tile(7, () => { twig(32, 0.42, 1, 2); for (let i = 0; i < 70; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * S * 0.4, x = S * 0.5 + Math.cos(a) * d, y = S * 0.5 + Math.sin(a) * d, q = rr(8, 14), v = rr(170, 255); for (let k = 0; k < 5; k++) leaf(x, y, k * 1.257 + a, q, q * 0.5, v, 255); } });
    const q = g.getImageData(0, 0, W, H).data, D = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, a = q[i + 3]; D[i] = a > 40 ? q[i] : 120; D[i + 1] = a > 40 ? q[i + 1] : 0; D[i + 2] = a > 40 ? q[i + 2] : 0; D[i + 3] = a; }
    return D;
  }
  return { grain, growth, twigs, ripples };
  };

  const made = new Map(); let url = '', here = null;
  if (window.Worker && typeof OffscreenCanvas !== 'undefined') url = URL.createObjectURL(new Blob([`const d=(${DRAW})()[name]();postMessage(d,[d.buffer]);close();`], { type: 'text/javascript' }));
  function draw(name, ok) {
    const alone = () => setTimeout(() => ok((here ??= DRAW())[name]())); if (!url) return alone();   // an older browser draws them on the page itself
    try { const w = new Worker(url, { name }); w.onmessage = e => ok(e.data); w.onerror = e => { e.preventDefault(); alone(); }; } catch { alone(); }
  }
  // A worker for each, so that they are drawn side by side
  const get = name => { if (!made.has(name)) made.set(name, new Promise(ok => draw(name, ok))); return made.get(name); };
  for (const name of ['grain', 'growth', 'twigs']) get(name);
  return { get };
})();
