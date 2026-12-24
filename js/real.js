/* What things are made of. Every lit material in the games goes through here and gains real texture, bumps, gloss and reflections of the sky.
   Load it after three.js and before look.js. Models say what each piece is made of in a "kind" number per corner; anything without one is judged by its colour.
   Ground is judged by colour and slope: grass, soil, sand, rock or snow. */
const Real = (() => {
  const T = THREE, coarse = matchMedia('(pointer: coarse)').matches, u = value => ({ value });
  const KINDS = ['auto', 'rock', 'leaf', 'needle', 'bark', 'paint', 'glass', 'cloth', 'skin', 'plaster', 'wood', 'snow', 'metal', 'rubber', 'plain', 'roof', 'spray', 'bough', 'frond', 'tuft', 'scrub', 'fern', 'reed', 'vine'], kind = Object.fromEntries(KINDS.map((k, i) => [k, i]));

  // ---------- two small tiling pictures that everything is textured with ----------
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
  const texture = data => { const t = new T.DataTexture(data, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = coarse ? 2 : 8; t.needsUpdate = true; return t; };
  // Red and green: which way the surface leans. Blue: its height, broken by cracks. Alpha: cloudy patches.
  const mean = [0, 0, 0, 0];   // the average of that picture, which stands in for it far away
  function grain() {
    const H = new Float32Array(N * N), soft = new Float32Array(N * N), D = new Uint8Array(N * N * 4), L = [4, 8, 16, 32, 64, 128].map((c, i) => layer(c, i + 1)), R = [[7, 61, 1], [17, 71, 0.6]].map(([c, s, a]) => [split(c, s), layer(5, s + 1), a]);
    const bx = layer(6, 41), by = layer(6, 42), cx = layer(20, 43), cy = layer(20, 44), M = N - 1; // the layers are bent, so that no grid shows
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, q = (y + (by[i] - 0.5) * 60 + (cy[i] - 0.5) * 16 & M) * N + (x + (bx[i] - 0.5) * 60 + (cx[i] - 0.5) * 16 & M), qk = (y + (cy[i] - 0.5) * 11 & M) * N + (x + (cx[i] - 0.5) * 11 & M); let h = 0, a = 0.5; for (let l = 0; l < 6; l++) { h += L[l][l > 4 ? i : q] * a; a *= 0.56; }
      let k = 0; for (const [l, m, w] of R) k += Math.pow(Math.max(0, 1 - l[qk] * 10), 2) * Math.max(0, m[i] * 2.6 - 1.15) * w; soft[i] = h / 1.1; H[i] = h / 1.1 - k * 0.13;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]; D[i * 4] = Math.max(0, Math.min(255, 127.5 + dx * 900)); D[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + dy * 900)); D[i * 4 + 2] = Math.max(0, Math.min(255, H[i] * 330)); D[i * 4 + 3] = Math.max(0, Math.min(255, (soft[i] - 0.25) * 510)); }
    for (let i = 0; i < D.length; i++) mean[i & 3] += D[i] / 255 / N / N;
    return texture(D);
  }
  // Red: how light each leaf is, green: 0 in the gaps between leaves. Blue and alpha: the same for needles and blades of grass.
  function growth() {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), D = new Uint8Array(N * N * 4); c.width = c.height = N; let n = 0; const r = () => hash(n++, 7, 99);
    const wrap = (x, y, s, f) => { for (const ox of [0, x < s ? N : x > N - s ? -N : 0]) for (const oy of [0, y < s ? N : y > N - s ? -N : 0]) { if (ox && oy || ox || oy || true) { g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } if (!oy && !(y < s || y > N - s)) break; } };
    const paint = (count, one, k) => { g.fillStyle = '#000'; g.fillRect(0, 0, N, N); for (let i = 0; i < count; i++) one(i / count); const q = g.getImageData(0, 0, N, N).data; for (let i = 0; i < N * N; i++) { D[i * 4 + k] = q[i * 4]; D[i * 4 + k + 1] = q[i * 4 + 1]; } };
    paint(1500, t => { const a = r() * 7, l = 15 + r() * 13, w = l * (0.3 + r() * 0.16), v = Math.round(60 + 150 * t * (0.6 + 0.4 * r()) + r() * 40); wrap(r() * N, r() * N, l, () => { g.rotate(a); g.fillStyle = `rgb(${v * 0.55 | 0},${70 + 185 * t | 0},0)`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w * 1.6, l, 0); g.quadraticCurveTo(0, w * 1.6, -l, 0); g.fill(); g.fillStyle = `rgb(${v},${70 + 185 * t | 0},0)`; g.beginPath(); g.moveTo(-l * 0.94, 0); g.quadraticCurveTo(0, -w * 1.35, l * 0.94, 0); g.lineTo(-l * 0.94, 0); g.fill(); g.fillStyle = `rgb(${v * 0.8 | 0},${70 + 185 * t | 0},0)`; g.beginPath(); g.moveTo(-l * 0.94, 0); g.quadraticCurveTo(0, w * 1.35, l * 0.94, 0); g.lineTo(-l * 0.94, 0); g.fill(); }); }, 0);
    paint(3800, t => { const l = 24 + r() * 34, v = Math.round(45 + 165 * t * (0.5 + 0.5 * r()) + r() * 40), a = Math.PI / 2 + (r() - 0.5) * 1.25; wrap(r() * N, r() * N, l, () => { g.rotate(a); g.fillStyle = `rgb(${v},${70 + 185 * t | 0},0)`; g.beginPath(); g.moveTo(-l, -2.1); g.quadraticCurveTo(l * 0.2, -2.4 + (r() - 0.5) * 8, l, 0); g.quadraticCurveTo(l * 0.2, 2.4 + (r() - 0.5) * 6, -l, 2.1); g.fill(); }); }, 2);
    return texture(D);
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
    const t = new T.DataTexture(D, M, M, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = coarse ? 2 : 8; t.needsUpdate = true; return t;
  }
  // Eight pictures on one sheet for leaves and grass: a twig of leaves, a fir bough, a palm frond, a tuft of grass, scrub, a fern, dry reeds and a flowering vine.
  // Each grows from the left edge to the right. Red: how light it is, green: bark, blue: petals, alpha: where there is anything at all.
  function twigs() {
    const S = 512, W = S * 4, H = S * 2, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; let n = 0; const r = () => hash(n++, 3, 57), rr = (a, b) => a + (b - a) * r();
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
    const t = new T.DataTexture(D, W, H, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = coarse ? 2 : 4; t.needsUpdate = true; return t;
  }

  const light = { rTop: u(new T.Color('#3a78c8')), rHor: u(new T.Color('#c8dcec')), rGlow: u(new T.Color('#fff2d8')), rLow: u(new T.Color('#b0a898')), rSunC: u(new T.Color('#fff')), rSun: u(new T.Vector3(0.4, 0.8, 0.4)), rSunI: u(3), rNight: u(0), rGlare: u(1), rWet: u(0), rTime: u(0), rPane: u(new T.Color('#000')) };
  // Lamps that are off, or too far away to reach a spot, are skipped there. The picture stays the same and it is a good deal quicker.
  const C = T.ShaderChunk, LIT = {
    point: ['getPointLightInfo( pointLight, geometryPosition, directLight );', '(pointLight.color.r+pointLight.color.g+pointLight.color.b)>0.&&(pointLight.distance==0.||distance(pointLight.position,geometryPosition)<pointLight.distance)'],
    spot: ['getSpotLightInfo( spotLight, geometryPosition, directLight );', '(spotLight.color.r+spotLight.color.g+spotLight.color.b)>0.&&(spotLight.distance==0.||distance(spotLight.position,geometryPosition)<spotLight.distance)'] };
  C.lights_fragment_begin = C.lights_fragment_begin.split('#pragma unroll_loop_end').map(s => { for (const [call, near] of Object.values(LIT)) if (s.includes(call)) return s.replace(call, `if(${near}){ ${call}`).replace(/(RE_Direct\([^;]*;)(\s*\}\s*)$/, '$1 }$2'); return s; }).join('#pragma unroll_loop_end');
  // Phones look the shadow up in 4 places instead of 16, in a picture with larger dots, which keeps the edges about as soft
  if (coarse) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(/(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/, `$1
      vec2 one=1./shadowMapSize, at=shadowCoord.xy*shadowMapSize-.5, f=fract(at), uv=(floor(at)+.5)*one;
      shadow=mix(mix(texture2DCompare(shadowMap,uv,shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(one.x,0.),shadowCoord.z),f.x),mix(texture2DCompare(shadowMap,uv+vec2(0.,one.y),shadowCoord.z),texture2DCompare(shadowMap,uv+one,shadowCoord.z),f.x),f.y);
    $2`);
  let maps = null; const shared = () => maps ??= { rA: u(grain()), rB: u(growth()), rC: u(twigs()), ...light };

  // For the games' own water: wS is the slope of the ripples at a place in metres, wL lacy foam, wC the finished colour. Needs `v`-style vectors that point at the eye.
  const WATER = `uniform sampler2D rA,rW; uniform vec3 rTop,rHor,rGlow,rLow,rSunC,rSun; uniform float rSunI,rNight,rGlare;
    vec3 rSky(vec3 d,float soft){ float h=d.y; vec3 c=mix(rLow*.4,rHor,smoothstep(-.12-soft*.5,.04+soft*.35,h)); c=mix(c,rTop,smoothstep(.02,.62+soft*.4,h)); return c+rGlow*pow(max(dot(d,rSun),0.),7.)*.3*(1.-rNight*.7)*rGlare; }
    vec2 wS(vec2 p,float t){ return (texture2D(rW,p*.027+t*vec2(.007,.009)).rg-.5)+(texture2D(rW,p.yx*.083+t*vec2(-.019,.013)).gr-.5)*.8+(texture2D(rW,p*.29+t*vec2(.045,-.05)).rg-.5)*.55; }
    float wL(vec2 p){ vec2 q=p+(vec2(texture2D(rA,p*.05).a,texture2D(rA,p.yx*.05+.4).a)-.5)*1.7; float a=texture2D(rW,q*.045).b, b=texture2D(rW,q*.13+.3).b, c=texture2D(rW,q*.4+.6).b; return clamp((1.-smoothstep(.0,.20,a))*.55+(1.-smoothstep(.0,.24,b))*.5+(1.-smoothstep(.05,.35,c))*.3-.15,0.,1.); }
    vec3 wC(vec3 body,vec3 N,vec3 v,float dist,float foam,vec3 white){ float nv=max(dot(N,v),0.), fr=.02+.8*pow(1.-nv,5.); vec3 R=reflect(-v,N); R.y=abs(R.y)+.02; R=normalize(R); vec3 c=mix(body,rSky(R,.15),fr*(1.-foam)); float s=max(dot(R,rSun),0.); c+=rSunC*rSunI*(pow(s,700.)*5.+pow(s,90.)*.22)*rGlare*(1.-foam)*(1.-rNight*.5); float l=.5+.5*max(dot(N,rSun),0.); return mix(c,white*l*mix(vec3(1.),rSunC,.35),foam); }
  `;
  let wave = null; const water = extra => Object.assign(extra, { rA: shared().rA, rW: wave ??= u(ripples()) }, light);

  const PARS = `uniform sampler2D rA,rB,rC; varying vec2 rQ; uniform vec3 rTop,rHor,rGlow,rLow,rSunC,rSun; uniform float rSunI,rNight,rGlare,rWet; uniform vec3 rPane; varying vec3 rP,rN,rW; varying float rV; varying vec2 rK; flat varying mat3 rM;
    float rGloss=0.,rF0=0.,rThin=0.,rWrap=0.,rOcc=1.,rSheen=0.; vec3 rAlb=vec3(1.),rThru=vec3(1.);
    vec3 rX,rY; // how the place changes from one pixel to the next: passing it on lets the graphics card really skip the kinds of surface that a pixel is not
    #ifdef REAL_LITE
    // Phones: one sharpness worked out per spot instead of six slopes per look-up, and the fine layer is left out where it is too far away to see
    float rL=0.; float lod(float s){ return rL+log2(s); } float lod(vec3 s){ return rL+log2(max(s.x,max(s.y,s.z))); }
    #define T2(t,p,s) textureLod(t,p,lod(s))
    vec4 r3(sampler2D t,vec3 p,vec3 s,vec3 w){ float l=lod(s); vec4 a=vec4(0.); if(w.x>0.) a+=textureLod(t,p.zy,l)*w.x; if(w.y>0.) a+=textureLod(t,p.xz,l)*w.y; if(w.z>0.) a+=textureLod(t,p.xy,l)*w.z; return a; }
    vec4 r3n(vec3 p,vec3 s,vec3 w,out vec3 g){ float l=lod(s); vec4 o=vec4(0.),a; g=vec3(0.); if(w.x>0.){ a=textureLod(rA,p.zy,l); o+=a*w.x; g+=vec3(0.,a.y-.5,a.x-.5)*w.x; } if(w.y>0.){ a=textureLod(rA,p.xz,l); o+=a*w.y; g+=vec3(a.x-.5,0.,a.y-.5)*w.y; } if(w.z>0.){ a=textureLod(rA,p.xy,l); o+=a*w.z; g+=vec3(a.xy-.5,0.)*w.z; } return o; }
    vec4 r3f(vec3 p,vec3 s,vec3 w,float d,float lim,out vec3 g){ g=vec3(0.); float f=smoothstep(lim,lim*.7,d); if(f<=0.) return REAL_AVG; vec4 a=r3n(p,s,w,g); return mix(REAL_AVG,a,f); }
    #else
    #define T2(t,p,s) texture2D(t,p)
    #define r3f(p,s,w,d,lim,g) r3n(p,s,w,g)
    vec4 r3(sampler2D t,vec3 p,vec3 s,vec3 w){ vec3 X=rX*s,Y=rY*s; vec4 a=vec4(0.); if(w.x>.03) a+=textureGrad(t,p.zy,X.zy,Y.zy)*w.x; if(w.y>.03) a+=textureGrad(t,p.xz,X.xz,Y.xz)*w.y; if(w.z>.03) a+=textureGrad(t,p.xy,X.xy,Y.xy)*w.z; return a; }
    vec4 r3n(vec3 p,vec3 s,vec3 w,out vec3 g){ vec3 X=rX*s,Y=rY*s; vec4 o=vec4(0.),a; g=vec3(0.); if(w.x>.03){ a=textureGrad(rA,p.zy,X.zy,Y.zy); o+=a*w.x; g+=vec3(0.,a.y-.5,a.x-.5)*w.x; } if(w.y>.03){ a=textureGrad(rA,p.xz,X.xz,Y.xz); o+=a*w.y; g+=vec3(a.x-.5,0.,a.y-.5)*w.y; } if(w.z>.03){ a=textureGrad(rA,p.xy,X.xy,Y.xy); o+=a*w.z; g+=vec3(a.xy-.5,0.)*w.z; } return o; }
    #endif
    vec3 rSky(vec3 d,float soft){ float h=d.y; vec3 c=mix(rLow*.4,rHor,smoothstep(-.12-soft*.5,.04+soft*.35,h)); c=mix(c,rTop,smoothstep(.02,.62+soft*.4,h)); return c+rGlow*pow(max(dot(d,rSun),0.),7.)*.3*(1.-rNight*.7)*rGlare; }
    #define RK(n) (rKind==n)
  `;
  // Runs once the plain colour and direction of the surface are known, and before the light falls on it
  const BODY = `
  { vec3 k=diffuseColor.rgb, n0=normalize(rN), bw=pow(abs(n0),vec3(5.)); bw/=bw.x+bw.y+bw.z; rX=dFdx(rP); rY=dFdy(rP);
    #ifdef REAL_LITE
      bw=max(bw-.12,0.); { float a=dot(rX,rX), b=dot(rY,rY); rL=9.+max(.25*log2(max(a*b,1e-20)),.5*log2(max(max(a,b),1e-10))-1.); }
    #else
      bw*=step(.03,bw);
    #endif
    bw/=bw.x+bw.y+bw.z; float dist=length(vViewPosition), near=smoothstep(REAL_FAR,REAL_FAR*.12,dist), close=smoothstep(26.,5.,dist); vec3 g=vec3(0.),g2=vec3(0.); float bump=0.;
    float mx=max(k.r,max(k.g,k.b)), mn=min(k.r,min(k.g,k.b)), sat=(mx-mn)/max(mx,.001), green=smoothstep(.0,.12,(k.g-max(k.r,k.b))/max(mx,.001));
    #ifdef REAL_GROUND
      vec3 p=rP; float up=REAL_UP, wall=smoothstep(.80,.58,up+(T2(rA,p.xz*.0625,.0625).a-.5)*.25), snow=0.; if(mn>.2&&sat<.38) snow=smoothstep(SNOW_AT-.07,SNOW_AT+.07,mn+((T2(rA,(p.xz+p.yy*vec2(.9,.4))*.21,.21).b-.5)*.42+(T2(rA,(p.xz+p.yy*vec2(.3,1.))*.83,.83).a-.5)*SNOW_EDGE))*smoothstep(.38,.18,sat); k*=mix(1.,min(1.,.34/max(mn,.001)),smoothstep(.34,.2,sat)); vec3 lw=wall>.01?bw:vec3(0.,1.,0.);
      vec4 a=r3n(p*.125,vec3(.125),lw,g), b=r3f(p*.5,vec3(.5),lw,dist,REAL_FAR,g2); float patches=T2(rA,p.xz*.015625,.015625).a;
      float grass=green*(1.-wall)*(1.-snow); vec4 bl=vec4(.5), bl2=bl;
      #ifdef REAL_LITE
        if(grass>.01&&near>0.){ bl2=T2(rB,p.zx*.171875+.37,.171875); if(close>0.) bl=T2(rB,p.xz*.5,.5); }
      #else
        bl=texture2D(rB,p.xz*.5); bl2=texture2D(rB,p.zx*.171875+.37);
      #endif
      float blade=mix(bl2.b,bl.b,close);
      vec3 turf=k*mix(vec3(.62,.60,.5),vec3(1.18,1.12,.82),patches)*(.42+1.05*mix(.5,blade,near)); turf=mix(turf,turf.grr*vec3(1.05,.92,.6),smoothstep(.55,.85,patches+a.a*.35-.1)*.45);
      vec3 soil=k*(.62+.62*mix(.55,a.b,near))*(.86+.28*b.a); soil*=mix(vec3(1.),vec3(.84,.8,.78),smoothstep(.4,.75,patches)); float peb=smoothstep(.62,.72,b.b)*close*(1.-snow); soil=mix(soil,soil*1.35,peb);
      float lay=.5; if(wall>.01||REAL_FULL) lay=T2(rA,vec2(p.y*.09+patches*.12,(p.x+p.z)*.011),.09).a; vec3 stone=mix(k,vec3(dot(k,vec3(.33))),.25)*(.42+.95*a.b)*mix(.72,1.18,smoothstep(.3,.7,lay));
      k=mix(soil,turf,grass); k=mix(k,stone,wall*(1.-snow)); vec3 ice=mix(diffuseColor.rgb*max(1.,.6/max(mx,.001)),vec3(max(mx,.6)),.35)*(.86+.2*a.a+.06*b.a); k=mix(k,ice,snow*(1.-wall*.6));
      float tar=smoothstep(.13,.09,mx)*smoothstep(.45,.3,sat)*(1.-wall); k=mix(k,diffuseColor.rgb*(.82+.2*patches+.3*(b.a-.5)*near),tar); // laid asphalt
      bump=mix(1.5,mix(.55,2.1,wall),1.-grass)*(1.-tar*.8)*(1.-snow*.72); g=g*(1.+wall)+g2*mix(.55,1.,wall)*close; g+=vec3(bl.b-.5,0.,bl.a-.5)*grass*.5*close; rGloss=mix(.12,.45,snow)+rWet*.5*(1.-grass)*smoothstep(.5,.2,a.a); rF0=mix(.02,.035,snow)+rWet*.03; rOcc=mix(1.,.55+.6*a.b,near*(1.-snow)); rWrap=snow*.3; rThin=grass*.35; rThru=vec3(.9,1.1,.35);
    #else
      int rKind=int(rK.x+.5); if(rKind==0) rKind= mn>.62&&sat<.12?9:14;
      vec3 p=rP; float v=rV; vec2 lX=dFdx(LEAF), lY=dFdy(LEAF);
      if(rKind>15){ vec4 c=textureGrad(rC,LEAF,lX,lY); if(c.a<mix(.42,.16,smoothstep(12.,70.,dist))) discard; // a leafy plate
        float tone=fract(v*7.3); k*=mix(vec3(1.),vec3(1.14,1.02,.72),tone*.6); k*=.16+1.62*c.r*mix(1.,.8,smoothstep(90.,20.,dist)); k=mix(k,vec3(.17,.12,.08)*(.4+c.r),c.g*.8); vec3 petal=tone<.4?vec3(.82,.16,.38):tone<.7?vec3(.9,.88,.84):vec3(.86,.42,.12); k=mix(k,petal*c.r,c.b);
        rGloss=.3; rF0=.028; rThin=.85; rThru=vec3(1.1,1.2,.38); rOcc=.55+.7*c.r; g=vec3(c.r-.5,0.,.5-c.r)*.35; bump=1.; }
      else if(RK(1)){ vec4 a=r3n(p*.23+v,vec3(.23),bw,g), b=r3f(p*.9+v,vec3(.9),bw,dist,REAL_FAR,g2); float top=smoothstep(.35,.9,n0.y), lay=textureGrad(rA,vec2(p.y*.16+a.a*.1,(p.x+p.z)*.03+v),vec2(rX.y*.16,(rX.x+rX.z)*.03),vec2(rY.y*.16,(rY.x+rY.z)*.03)).a; k=mix(k,vec3(dot(k,vec3(.33))),.22); k*=(.38+1.0*a.b)*(.74+.52*b.a)*mix(.78,1.16,lay); k=mix(k,k*1.3+.012,top*.45*b.a); float moss=smoothstep(.6,.78,a.a+top*.12)*.35; k=mix(k,k*vec3(1.12,1.08,.72),moss); g=g*2.+g2*1.1*near; bump=2.2; rOcc=.5+.7*a.b; rGloss=.16+rWet*.5; rF0=.03; }
      else if(RK(2)){ vec4 l=r3(rB,p*.62+v,vec3(.62),bw), m=r3(rB,p*.27+v*.7,vec3(.27),bw); float leaf=mix(m.r,l.r,near), gap=mix(m.g,l.g,near), rim=abs(dot(normalize(vViewPosition),normal));
        if(dist<REAL_FAR*1.6){ if(gap<mix(.74,.30,smoothstep(.0,.55,rim))) discard; }
        float deep=smoothstep(.25,.75,gap); k=mix(k,k*vec3(1.25,1.02,.55),smoothstep(.4,.9,fract(v*7.3+m.r*.8))*.5); k*=mix(.28,1.,deep)*(.5+.95*leaf); g=vec3(l.r-.5,l.g-.5,m.r-.5)*1.3; bump=1.1; rGloss=.34; rF0=.03; rThin=.75*deep; rThru=vec3(1.05,1.2,.32); rOcc=mix(.5,1.,deep); }
      else if(RK(3)){ vec4 l=r3(rB,vec3(p.x,p.y*.7,p.z)*.8+v,vec3(.8,.56,.8),bw); float rim=abs(dot(normalize(vViewPosition),normal)), needle=mix(.5,l.b,near); if(dist<REAL_FAR&&l.a<mix(.72,.12,smoothstep(.0,.5,rim))) discard; k*=.35+1.15*needle; g=vec3(l.b-.5,(l.a-.5)*.6,l.b-.5)*1.4; bump=1.2; rGloss=.2; rF0=.025; rThin=.4; rThru=vec3(.9,1.1,.4); rOcc=.45+.6*l.a; }
      else if(RK(4)){ vec4 a=r3n(vec3(p.x*1.6,p.y*.34,p.z*1.6)+v,vec3(1.6,.34,1.6),bw,g); k*=(.36+1.05*a.b)*mix(vec3(.9,.96,1.02),vec3(1.12,1.,.88),a.a); bump=2.6; rOcc=.45+.8*a.b; rGloss=.1; rF0=.025; }
      else if(RK(5)){ vec4 a=r3(rA,p*.5+v,vec3(.5),bw); rGloss=.93; rF0=.055; float dust=smoothstep(.55,.0,p.y)*.22*a.a; k*=1.-dust; rGloss-=dust*1.4; }
      else if(RK(6)){
        #ifdef REAL_PANE
          totalEmissiveRadiance+=k*rPane*smoothstep(.04,.5,rNight)*1.15; vec4 a=textureGrad(rA,p.xy*.11+p.zy*.09+v,rX.xy*.11+rX.zy*.09,rY.xy*.11+rY.zy*.09); k=k*k*.10*smoothstep(.35,.6,a.a)+vec3(.012,.016,.02);
        #else
          k=k*.45+vec3(.006,.008,.012);
        #endif
        rGloss=.97; rF0=.16; }
      else if(RK(7)){ vec4 a=r3n(vec3(p.x,p.y*.45,p.z)*.8+v,vec3(.8,.36,.8),bw,g), b=r3f(p*9.,vec3(9.),bw,dist,26.,g2); k=mix(vec3(dot(k,vec3(.3,.6,.1))),k,.8)*(.80+.32*a.a)*(.93+.14*b.b); g=g*.75+g2*.35*close; bump=.8; rGloss=.08; rF0=.02; rSheen=.45; rOcc=.72+.4*a.b; }
      else if(RK(8)){ vec4 a=r3n(p*3.,vec3(3.),bw,g); k*=.93+.14*a.a; k=mix(k,k*vec3(1.1,.84,.8),smoothstep(.5,.75,a.a)*.3); bump=.25; rGloss=.38; rF0=.03; rWrap=.35; }
      else if(RK(9)){ vec4 a=r3n(p*.25+v,vec3(.25),bw,g), b=r3f(p*1.4+v,vec3(1.4),bw,dist,REAL_FAR,g2); float side=1.-abs(n0.y), drip=textureGrad(rA,vec2((p.x+p.z)*.55,p.y*.05),vec2((rX.x+rX.z)*.55,rX.y*.05),vec2((rY.x+rY.z)*.55,rY.y*.05)).a; k*=(.8+.3*a.a)*(.92+.14*b.b); k*=1.-side*.16*smoothstep(.5,.8,drip); g=g*.35+g2*.75*near; bump=.8; rGloss=.1; rF0=.025; rOcc=.8+.25*b.b; }
      else if(RK(10)){ float ax=abs(n0.y)>.6?p.x:p.y; float pl=ax*5., seam=smoothstep(.0,.07,abs(fract(pl)-.5)*2.-.0)*1.; seam=smoothstep(.02,.1,min(fract(pl),1.-fract(pl))); vec4 a=r3n(vec3(p.x*.3,p.y*2.2,p.z*.3)+floor(pl)*.37+v,vec3(.3,2.2,.3),bw,g); k*=(.6+.6*a.b)*(.86+.28*fract(sin(floor(pl)*12.9+v*9.)*43.))*mix(.45,1.,mix(1.,seam,near)); bump=.9; rGloss=.16; rF0=.03; }
      else if(RK(11)){ vec4 a=r3n(p*.3+v,vec3(.3),bw,g), b=r3f(p*2.2,vec3(2.2),bw,dist,REAL_FAR,g2); k=mix(k,vec3(dot(k,vec3(.33))),.3)*(.88+.18*a.a); g=g*.5+g2*.3*near; bump=.7; rGloss=.4; rF0=.03; rWrap=.35; }
      else if(RK(12)){ vec4 a=r3n(p*1.2+v,vec3(1.2),bw,g); k*=.55+.3*a.a; rGloss=.74-.3*a.a; rF0=.32; bump=.25; }
      else if(RK(13)){ vec4 a=r3n(p*2.4,vec3(2.4),bw,g); k=mix(k,vec3(dot(k,vec3(.33))),.8)*(.7+.5*a.a); bump=.8; rGloss=.3; rF0=.035; }
      else if(RK(15)){ float row=p.y*2.6, col=(abs(n0.x)>abs(n0.z)?p.z:p.x)*2.2+floor(row)*.5; float s=fract(sin(dot(vec2(floor(row),floor(col)),vec2(12.9,78.2)))*43.7), lip=smoothstep(.0,.16,fract(row)), gap=smoothstep(.0,.05,min(fract(col),1.-fract(col))); vec4 a=r3n(p*.7+v,vec3(.7),bw,g); k*=(.68+.42*s)*mix(1.,mix(.5,1.,lip*gap),near)*(.8+.35*a.a); bump=.9; rGloss=.18; rF0=.03; }
      else { vec4 a=r3n(p*.8+v,vec3(.8),bw,g); k*=.86+.24*a.a; bump=.35; rGloss=.36; rF0=.035; }
    #endif
    diffuseColor.rgb=max(k,vec3(0.)); g-=n0*dot(g,n0); normal=normalize(normal-rM*g*bump*mix(.25,1.,near)*float(gl_FrontFacing?1:-1)); rAlb=diffuseColor.rgb; }
  `;
  // Runs once the light has been added up: reflections, a sheen on cloth, light through leaves and snow
  const SHINE = `
  { mat3 rv=mat3(viewMatrix); vec3 V=normalize(vViewPosition), Nw=normalize(normal*rv), Vw=normalize(V*rv); float nv=max(dot(Nw,Vw),0.), nl=dot(Nw,rSun); vec3 dif=reflectedLight.directDiffuse;
    float lit=clamp(dot(dif,vec3(1.))/max(dot(diffuseColor.rgb*rSunC,vec3(1.))*.3183*max(nl,.04)*rSunI,1e-4),0.,1.); if(nl<=0.) lit=0.;
    float rough=1.-rGloss, fr=rF0+(max(rGloss*.8,rF0)-rF0)*pow(1.-nv,5.); vec3 R=reflect(-Vw,Nw); outgoingLight*=1.; outgoingLight+=reflectedLight.indirectDiffuse*(rOcc-1.);
    vec3 mir=rSky(R,rough); if(rGloss>.95){ vec2 q=normalize(R.xz+.001)*3.; float roofs=.10+.34*textureLod(rA,floor(q*7.)/7.*.13,2.).a; mir=mix(mir*vec3(.16,.17,.19),mir*1.25,smoothstep(roofs-.012,roofs+.012,R.y)); } // panes mirror the houses across the street
    outgoingLight=mix(outgoingLight,mir*mix(1.,.55,rough),fr*rOcc*(1.-rough*rough*.6));
    float a2=max(rough*rough,.02); a2*=a2; vec3 H=normalize(rSun+Vw); float nh=max(dot(Nw,H),0.), d=nh*nh*(a2-1.)+1.; outgoingLight+=rSunC*rSunI*lit*max(nl,0.)*min(a2/(3.1416*d*d),24.)*(rF0+(1.-rF0)*pow(1.-max(dot(H,Vw),0.),5.))*.25*REAL_SPEC;
    outgoingLight+=rAlb*rSunC*rSunI*.3183*rThru*rThin*(.12+.5*pow(max(dot(-Vw,rSun),0.),3.))*smoothstep(-.9,.4,nl)*.8;
    outgoingLight+=rAlb*rSunC*rSunI*.3183*rWrap*smoothstep(-.6,.5,nl)*(1.-max(nl,0.))*.5; outgoingLight+=rAlb*rHor*rSheen*pow(1.-nv,3.)*.5; }
  `;
  // Haze that thickens with distance and takes on the colour of the sun when you look towards it, the same way the sky does
  const FOG = `#ifdef USE_FOG
    float rf=smoothstep(fogNear,fogFar,vFogDepth), rh=1.-exp(-vFogDepth/fogFar*.62); rf=1.-(1.-rf)*(1.-rh*.8); vec3 rd=normalize(rW-cameraPosition), rc=fogColor+rGlow*pow(max(dot(rd,rSun),0.),7.)*.3*(1.-rNight*.7)*rGlare;
    gl_FragColor.rgb=mix(gl_FragColor.rgb,rc,rf);
  #endif`;

  function upgrade(m, s) {
    Object.assign(s.uniforms, shared()); if (m.userData.pane) s.uniforms.rPane = { value: m.userData.pane }; const o = m.userData.real || {}, ground = !!o.ground, std = !!m.isMeshStandardMaterial;
    s.vertexShader = `attribute float kind; attribute vec2 card; uniform float rTime; varying vec2 rQ; varying vec3 rP,rN,rW; varying float rV; varying vec2 rK; flat varying mat3 rM;\n` + s.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
      { mat4 rm=modelMatrix; mat3 ri=mat3(1.);
      #ifdef USE_INSTANCING
        rm=modelMatrix*instanceMatrix; ri=mat3(instanceMatrix);
      #endif
        vec3 rs=vec3(length(rm[0].xyz),length(rm[1].xyz),length(rm[2].xyz)); rW=(rm*vec4(position,1.)).xyz; rV=fract(sin(dot(floor(rm[3].xz*3.),vec2(12.9898,78.233)))*437.58)*REAL_VARY; rK=vec2(${o.kind ? kind[o.kind].toFixed(1) : 'kind'},0.); rQ=card;
      ${ground ? 'rP=mat3(modelMatrix)*position+mod(modelMatrix[3].xyz,64.); rN=mat3(modelMatrix)*normal; rM=mat3(viewMatrix);' : 'rP=position*rs; rN=normal/rs; rM=normalMatrix*mat3(ri[0]/length(ri[0]),ri[1]/length(ri[1]),ri[2]/length(ri[2]));'} }`).replace('#include <begin_vertex>', `#include <begin_vertex>
      if(kind>15.5){ vec3 at=modelMatrix[3].xyz;
      #ifdef USE_INSTANCING
        at+=instanceMatrix[3].xyz;
      #endif
        float h=max(position.y,0.), w=rTime*1.7+at.x*.13+at.z*.11; transformed+=vec3(sin(w)+sin(w*2.3+position.y),sin(w*3.1+position.x*2.)*.4,cos(w*.9))*min(h*.007+.004,.09)*(.4+card.x); }`).replace('void main() {', `#define REAL_VARY ${o.still ? '0.' : '1.'}\nvoid main() {`);
    const up = m.flatShading ? 'abs(dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)))' : 'n0.y';
    s.fragmentShader = `${coarse ? `#define REAL_LITE\n#define REAL_FULL false\n#define REAL_AVG vec4(${mean.map(n => n.toFixed(3))})\n` : '#define REAL_FULL true\n'}#define LEAF ${LEAF}\n#define REAL_FAR ${(o.far || (ground ? 120 : 70)).toFixed(1)}\n#define REAL_SPEC ${std ? '0.' : '1.'}\n#define REAL_UP ${up}\n${ground ? `#define REAL_GROUND\n#define SNOW_AT ${(o.snowAt || 0.38).toFixed(2)}\n#define SNOW_EDGE ${o.snowAt ? '.5' : '.12'}\n` : ''}${o.pane ? '#define REAL_PANE\n' : ''}` + s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BODY).replace('#include <opaque_fragment>', SHINE + '\n#include <opaque_fragment>').replace('#include <fog_fragment>', FOG);
  }
  // Works for every lit material, with whatever a game changes in it on top
  for (const M of [T.MeshLambertMaterial, T.MeshStandardMaterial]) {
    Object.defineProperty(M.prototype, 'onBeforeCompile', { configurable: true, get() { const own = this.realHook, f = function (s, r) { if (this.realHook) this.realHook(s, r); if (!(this.userData.real && this.userData.real.off)) upgrade(this, s); }; f.own = own; return f; }, set(f) { this.realHook = f && 'own' in f ? f.own : f; } }); // handing one material's hook to another passes on only the game's part
    M.prototype.customProgramCacheKey = function () { return 'real' + JSON.stringify(this.userData.real || 0) + (this.realHook ? this.realHook.toString() : ''); };
  }
  // Leafy models need their gaps in the shadow too
  const LEAF = '(vec2(mod(rK.x+.5-mod(rK.x+.5,1.),4.),floor((rK.x-15.5)*.25))+clamp(rQ,.012,.988))*vec2(.25,.5)', holes = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  holes.onBeforeCompile = s => {
    Object.assign(s.uniforms, { rC: shared().rC }); s.vertexShader = 'attribute float kind; attribute vec2 card; varying vec2 rQ,rK;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrQ=card; rK=vec2(kind,0.);');
    s.fragmentShader = `uniform sampler2D rC; varying vec2 rQ,rK;\n#define LEAF ${LEAF}\n` + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(rK.x>15.5&&texture2D(rC,LEAF).a<.3) discard;');
  };
  const leafy = m => { if (m.geometry.attributes.card) m.customDepthMaterial = holes; return m; };
  // Says what a material is: { ground: true }, { kind: 'metal' } or { off: true }
  const as = (m, o) => { m.userData.real = { ...m.userData.real, ...o }; return m; };
  // Window panes: they mirror the sky by day and light up in `color` after dark
  const pane = color => { const m = as(new T.MeshLambertMaterial({ vertexColors: true }), { kind: 'glass', pane: 1 }); m.userData.pane = color; return m; };
  // Hooks the reflections up to a game's own sky
  function sky(A, amb) { const n = A.now; light.rTop.value = n.top; light.rHor.value = n.hor; light.rGlow.value = n.glow; light.rLow.value = n.low; light.rSunC.value = n.sun; light.rSun.value = A.sunDir; }
  const smoke = { rA: null }, haze = () => { smoke.rA = shared().rA; return smoke; };
  const update = (now, sunI, wet) => { light.rSunI.value = sunI; light.rNight.value = now.night || 0; light.rGlare.value = now.glare ?? 1; light.rWet.value = wet; light.rTime.value = performance.now() / 1000 % 3600; };
  return { WATER, water, pane, haze, twigs, kind, KINDS, leafy, as, sky, update, shared, light };
})();
