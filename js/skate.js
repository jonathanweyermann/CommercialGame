/* Hill Bomb: a skateboard, a very steep city and a clock. Tricks chain into combos; combos buy time. */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, merge, at, box, cyl, canvas } = Kit;
  const LEN = 120, FLAT = 26, GRADE = 0.27, ROAD = 6.5, WALK = 10.4, CURB = 0.14, LANE = 2.9;
  const TUNE = { gravity: 19, ollie: 6.5, top: 21, tuck: 27, pull: 6.2, push: 5, clock: 34, gain: 7.8, gainEnd: 3.6, down: 1.25, comboHold: 1.25, scale: 1.6 };
  const scene = new T.Scene(), fx = Kit.particles(scene, 700);

  // ---------- the hill: flat crossings joined by steep blocks ----------
  const TN = 480, table = new Float32Array(TN + 1);
  const grade = t => GRADE * smooth(FLAT, FLAT + 4.5, t) * (1 - smooth(LEN - 8, LEN, t));
  for (let i = 1; i <= TN; i++) table[i] = table[i - 1] - grade((i - 0.5) * LEN / TN) * LEN / TN;
  const DROP = -table[TN];
  function street(d) {
    const i = Math.floor(d / LEN), f = (d - i * LEN) / LEN * TN, k = Math.min(TN - 1, Math.floor(f));
    return -i * DROP + lerp(table[k], table[k + 1], f - k);
  }
  const inCross = d => { const t = d - Math.floor(d / LEN) * LEN; return t < FLAT - 1 && t > 2; };
  const flat = (x, d) => street(d) + (Math.abs(x) > ROAD && !inCross(d) ? CURB : 0);

  // ---------- what is on each block ----------
  let seed = 1; const blocks = new Map();
  const CAR = ['#ffffff', '#ffcf3f', '#4cc3ff', '#ff6b5e', '#8ee08a', '#b79bff', '#ff9ec4'];
  function block(i) {
    let b = blocks.get(i); if (b) return b;
    const r = rng(seed * 7919 + (i + 9) * 131), hard = clamp(i / 12, 0, 1), d0 = i * LEN; b = { i, rails: [], kicks: [], obs: [], cross: null };
    const pick = a => a[Math.floor(r() * a.length)], ob = (kind, x, t, w, l, h, o) => b.obs.push({ kind, x, d: d0 + t, w, l, h, ...o });
    const spots = (i ? [42, 68, 94] : [56, 82, 104]).map(t => t + (r() - 0.5) * 6), busy = [];
    spots.forEach((t, k) => {
      const q = i === 0 ? ['rail', 'kick', 'rail'][k] : pick(['rail', 'rail', 'ledge', 'kick', 'kick', 'works', hard > 0.3 ? 'works' : 'ledge']);
      if (q === 'rail' || q === 'ledge') {
        const x = i === 0 ? 0 : pick([-8.4, 8.4, 0, 0]), l = q === 'rail' ? 15 + r() * 8 : 11 + r() * 5;
        b.rails.push({ kind: q, x, a: d0 + t - l / 2, b: d0 + t + l / 2, h: 0.55, w: q === 'rail' ? 0.1 : 0.9 }); busy.push([x, t, l / 2 + 7]);
      } else if (q === 'kick') {
        const x = pick([0, 0, -5, 5]); b.kicks.push({ x, a: d0 + t, l: 3.4, h: 1, w: 2.6 }); busy.push([x, t + 8, 18]);
      } else {
        const s = pick([-1, 1]), x = s * 5; ob('barrier', x, t, 2.4, 0.5, 1); for (let n = 1; n < 5; n++) ob('cone', x - s * 1.2, t - n * 2.2, 0.4, 0.4, 0.55, { soft: true }); busy.push([x, t - 4, 12]);
      }
    });
    const free = (x, t, pad) => !busy.some(([bx, bt, l]) => Math.abs(bx - x) < 2.8 && Math.abs(bt - t) < l + pad);
    if (i >= 0) for (const s of [-1, 1]) {
      for (let t = 36; t < 112; t += 7.5) if (r() < 0.34 + hard * 0.12 && free(s * 5.35, t, 3)) { const van = r() < 0.22; ob(van ? 'van' : 'car', s * 5.35, t, 1.9, van ? 5 : 4.3, van ? 2.3 : 1.45, { color: pick(CAR), dir: s }); }
      for (let t = 33; t < 116; t += 20.5) if (free(s * 7.3, t, 1)) ob(r() < 0.6 ? 'tree' : 'lamp', s * 7.3, t, 0.4, 0.4, 5, { s: 0.85 + r() * 0.35, spin: r() * 6 });
      for (let n = 0; n < 2; n++) { const t = 34 + r() * 78, x = s * (9.4 + r() * 0.5); if (free(x, t, 2)) ob(pick(['bin', 'hydrant', 'bin']), x, t, 0.6, 0.6, 0.95); }
    }
    if (i >= 2 && r() < 0.3 + hard * 0.5) b.cross = { dir: pick([-1, 1]), phase: r() * 60, v: 8 + hard * 3, color: pick(CAR) };
    blocks.set(i, b); return b;
  }
  const near = d => [block(Math.floor(d / LEN)), block(Math.floor(d / LEN) - 1)];
  function kickAt(x, d) { for (const k of block(Math.floor(d / LEN)).kicks) if (d >= k.a && d <= k.a + k.l && Math.abs(x - k.x) < k.w / 2 + 0.15) return k; return null; }
  function ground(x, d) { const k = kickAt(x, d); return flat(x, d) + (k ? k.h * Math.pow((d - k.a) / k.l, 1.5) : 0); }

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [0.66, 0.5, -0.42], zoneLen: 1000, fogNear: 120, fogFar: 420, shadow: 48, sunSize: 0.9965,
    zones: [
      { name: 'Late afternoon', top: '#2f8fe0', hor: '#ffe3b8', fog: '#ffdcb8', glow: '#fff3c4', cloud: '#fff8ee', sun: '#ffe2b0', sunI: 3, amb: '#a9cfff', low: '#ffd9c0', ambI: 1.7, city: '#c79ac4', glass: '#5b7fae', night: 0 },
      { name: 'Sunset', top: '#5a57c8', hor: '#ff9d6e', fog: '#ff9f86', glow: '#ffdf8a', cloud: '#ffb59a', sun: '#ff9a5c', sunI: 2.9, amb: '#a68cf5', low: '#ffb3a0', ambI: 1.5, city: '#a45a94', glass: '#ffb45e', night: 0.05 },
      { name: 'Dusk', top: '#251c66', hor: '#d9578f', fog: '#9b4a8e', glow: '#ff9a9a', cloud: '#7d4aa0', sun: '#e07ab0', sunI: 1.7, amb: '#7a68e8', low: '#c06aa8', ambI: 1.5, city: '#4b2a74', glass: '#ffc861', night: 0.5 },
      { name: 'City lights', top: '#0a0b33', hor: '#2c3f94', fog: '#27306f', glow: '#c9d8ff', cloud: '#2b2f72', sun: '#a9b8ff', sunI: 1.3, amb: '#5a68d8', low: '#6a5ab8', ambI: 1.5, city: '#181a4e', glass: '#ffd86b', night: 1 }
    ]
  });
  const skyline = rng(77), steps = [...Array(150)].map(() => 0.18 + skyline() * 0.35 + (skyline() < 0.14 ? 0.45 : 0));
  Kit.backdrop(scene, A, { radius: 1000, base: -210, height: 400, n: 900, color: 'city', haze: 0.72, ridge: a => steps[Math.floor(a / TAU * 150) % 150] });

  const roadTex = canvas(768, 3840, (g, W, H) => {
    const S = 32, X = x => W / 2 + x * S, Y = t => H - t * S, r = rng(3), rect = (x, t, w, l, c) => { g.fillStyle = c; g.fillRect(X(x), Y(t + l), w * S, l * S); };
    rect(-12, 0, 24, LEN, '#dccdd2');                                              // pavement
    for (let t = 0; t < LEN; t += 2) for (const x of [-12, 6.5]) rect(x, t, 5.5, 0.06, 'rgba(90,60,100,.25)');
    for (const x of [-9.5, 9.5]) rect(x, 0, 0.05, LEN, 'rgba(90,60,100,.22)');
    rect(-ROAD, 0, ROAD * 2, LEN, '#77708c'); rect(-12, 2, 24, FLAT - 3, '#77708c'); // road and cross street
    for (let n = 0; n < 2600; n++) { const x = -12 + r() * 24, t = r() * LEN; if (Math.abs(x) < ROAD || (t > 2 && t < FLAT - 1)) rect(x, t, 0.05 + r() * 0.12, 0.05 + r() * 0.2, r() < 0.5 ? 'rgba(40,25,60,.16)' : 'rgba(255,255,255,.1)'); }
    for (let n = 0; n < 16; n++) rect(-5.5 + r() * 9, 28 + r() * 84, 1 + r() * 2.4, 1.2 + r() * 4, 'rgba(50,35,70,.22)');
    for (const s of [-1, 1]) { rect(s * ROAD - 0.16, FLAT - 1, 0.32, LEN - FLAT + 3, '#f3e9e4'); rect(s * ROAD - 0.16, 0, 0.32, 2, '#f3e9e4'); for (let t = 33; t < 114; t += 7.5) rect(s > 0 ? 4.3 : -6.3, t, 2, 0.1, 'rgba(255,255,255,.6)'); }
    for (const x of [-0.16, 0.08]) rect(x, FLAT + 2, 0.1, LEN - FLAT - 6, '#ffc83d');
    for (const t0 of [2.6, FLAT - 5]) for (let x = -5.9; x < 5.8; x += 1.3) rect(x, t0, 0.75, 3, '#fff8f0'); // crossings
    rect(0.4, LEN - 3.2, 5.8, 0.4, '#fff8f0'); rect(-6.2, FLAT + 1.4, 5.8, 0.4, '#fff8f0');
    for (const t of [48, 87]) { g.fillStyle = '#4e4766'; g.beginPath(); g.arc(X(1.4), Y(t), 0.42 * S, 0, 7); g.fill(); g.strokeStyle = '#a49dba'; g.lineWidth = 3; g.stroke(); }
  }, true);
  roadTex.offset.x = 0.5;
  const roadMat = new T.MeshStandardMaterial({ map: roadTex, roughness: 0.92, vertexColors: true }), lotMat = new T.MeshLambertMaterial({ vertexColors: true }), solid = new T.MeshLambertMaterial({ vertexColors: true });
  const glassMat = new T.MeshBasicMaterial({ color: '#fff' });

  // Houses come as a tinted shell plus separate glass, so windows can light up after dark.
  const W = '#ffffff', TR = '#fff6ea', RF = '#6b5a78';
  function windows(list) { return merge(list.map(([x, y, z, w, h, side]) => [side ? box(0.08, h, w) : box(w, h, 0.08), '#ffffff', at(x, y, z)])); }
  const HOUSES = [
    () => { // painted lady with a bay and a gable
      const p = [[box(9, 14, 8.6), W, at(0, 2, 0)], [box(1.4, 6.4, 3.4), W, at(-5, 4.2, 1.6)], [box(1.7, 0.35, 3.8), TR, at(-5, 7.6, 1.6)], [box(1.7, 0.3, 3.8), TR, at(-5, 4.4, 1.6)], [box(9.5, 0.45, 9), TR, at(0, 9.1, 0)], [box(0.3, 3, 1.5), '#5b3550', at(-4.5, 1.7, -2.4)], [box(1.4, 0.35, 2.2), TR, at(-4.9, 3.4, -2.4)], [box(1.6, 0.6, 2), '#cbb9c4', at(-5, 0.1, -2.4)]];
      const roof = new T.CylinderGeometry(0.01, 5.4, 3.2, 4, 1); p.push([roof, RF, new T.Matrix4().makeScale(1.1, 1, 1.12).multiply(at(0, 10.9, 0, 0, Math.PI / 4, 0))]);
      return [merge(p), windows([[-5.72, 5.9, 0.9, 1, 1.9, 1], [-5.72, 5.9, 2.3, 1, 1.9, 1], [-5.72, 2.9, 0.9, 1, 1.7, 1], [-5.72, 2.9, 2.3, 1, 1.7, 1], [-4.54, 6, -2.4, 1.4, 2, 1], [0, 6, 4.34, 1.4, 1.8, 0], [0, 6, -4.34, 1.4, 1.8, 0]])];
    },
    () => { // flat-roofed apartments with balconies
      const p = [[box(9, 19, 8.8), W, at(0, 4, 0)], [box(9.5, 0.6, 9.1), TR, at(0, 13.6, 0)], [box(2, 1.6, 2), RF, at(1, 14.6, 1)]], g = [];
      for (const y of [3.6, 6.8, 10]) { for (const z of [-2.2, 2.2]) g.push([-4.54, y + 0.9, z, 2.3, 1.7, 1]); p.push([box(1, 0.16, 3), TR, at(-4.9, y - 0.3, 2.2)], [box(0.08, 0.8, 3), '#4a3d62', at(-5.35, y + 0.15, 2.2)]); g.push([0, y + 0.9, 4.44, 2, 1.6, 0], [0, y + 0.9, -4.44, 2, 1.6, 0]); }
      p.push([box(0.3, 2.6, 1.4), '#4a3d62', at(-4.45, 1.3, 0)]); return [merge(p), windows(g)];
    },
    () => { // corner shop with an awning
      const p = [[box(9, 12, 8.8), W, at(0, 2, 0)], [box(9.4, 0.7, 9.1), TR, at(0, 8.1, 0)], [box(0.3, 1, 7.6), '#1d1438', at(-4.6, 4.1, 0)], [box(0.2, 0.4, 5), '#ffd61f', at(-4.8, 4.1, 0)]];
      for (let k = 0; k < 8; k++) p.push([box(1.7, 0.1, 0.96), k % 2 ? '#fff' : '#ff5a7a', at(-5.2, 3.2, -3.36 + k * 0.96, 0, 0, 0.35)]);
      return [merge(p), windows([[-4.54, 1.6, 1.4, 4, 2, 1], [-4.54, 1.5, -2.8, 1.4, 2.6, 1], [-4.54, 6.2, -2.2, 1.7, 1.7, 1], [-4.54, 6.2, 2.2, 1.7, 1.7, 1], [0, 6.2, 4.44, 1.7, 1.7, 0], [0, 6.2, -4.44, 1.7, 1.7, 0]])];
    }
  ].map(f => f());
  const PAINT = ['#ffb3a7', '#ffe08a', '#9fe0d0', '#a8c9ff', '#f7b7dc', '#cdb8ff', '#fff1d6', '#ff9d7a', '#b7e39a'].map(c => new T.Color(c));
  const wheels = (w, z, r) => [-1, 1].flatMap(a => [-1, 1].map(b => [cyl(r, r, 0.24, 10), '#2a1f40', at(a * w, r, b * z, 0, 0, Math.PI / 2)]));
  const GEO = {
    car: merge([[box(1.85, 0.62, 4.2), W, at(0, 0.62, 0)], [box(1.6, 0.56, 2.2), '#33415f', at(0, 1.18, 0.15)], [box(1.5, 0.1, 1.9), W, at(0, 1.48, 0.15)], [box(1.7, 0.16, 0.1), '#fff6c8', at(0, 0.72, -2.1)], [box(1.7, 0.16, 0.1), '#ff3b3b', at(0, 0.78, 2.1)], ...wheels(0.85, 1.35, 0.34)]),
    van: merge([[box(1.95, 1.75, 4.9), W, at(0, 1.3, 0)], [box(1.98, 0.6, 1.1), '#33415f', at(0, 1.65, -1.75)], [box(1.7, 0.7, 0.1), '#33415f', at(0, 1.65, -2.45)], [box(1.98, 0.3, 3), '#ff5a7a', at(0, 1.2, 0.7)], [box(1.7, 0.16, 0.1), '#fff6c8', at(0, 0.7, -2.45)], [box(1.7, 0.2, 0.1), '#ff3b3b', at(0, 0.8, 2.45)], ...wheels(0.9, 1.6, 0.36)]),
    tree: merge([[cyl(0.1, 0.16, 2.4, 6), '#7a5148', at(0, 1.1, 0)], [new T.IcosahedronGeometry(1.25, 1), '#4fa05e', at(0, 3.2, 0)], [new T.IcosahedronGeometry(0.85, 1), '#6cba62', at(0.6, 3.8, 0.3)], [new T.IcosahedronGeometry(0.8, 1), '#3f8c58', at(-0.6, 2.8, -0.4)], [box(1, 0.1, 1), '#a98f98', at(0, 0.03, 0)]]),
    lamp: merge([[cyl(0.06, 0.1, 5, 6), '#3a3358', at(0, 2.5, 0)], [box(1.6, 0.08, 0.1), '#3a3358', at(-0.7, 4.95, 0)], [box(0.6, 0.12, 0.26), '#fff2b0', at(-1.35, 4.88, 0)]]),
    bin: merge([[cyl(0.32, 0.27, 0.85, 8), '#2f7f86', at(0, 0.43, 0)], [cyl(0.36, 0.36, 0.1, 8), '#1f5960', at(0, 0.9, 0)]]),
    hydrant: merge([[cyl(0.17, 0.2, 0.6, 8), '#e5301c', at(0, 0.3, 0)], [new T.SphereGeometry(0.18, 8, 6), '#e5301c', at(0, 0.62, 0)], [box(0.55, 0.14, 0.14), '#ffd61f', at(0, 0.42, 0)]]),
    cone: merge([[new T.ConeGeometry(0.2, 0.62, 8), '#ff6a1f', at(0, 0.33, 0)], [cyl(0.125, 0.155, 0.12, 8), '#fff', at(0, 0.34, 0)], [box(0.44, 0.05, 0.44), '#ff6a1f', at(0, 0.03, 0)]]),
    barrier: merge([[box(2.4, 0.34, 0.1), '#fff', at(0, 0.82, 0)], ...[-0.9, -0.3, 0.3, 0.9].map(x => [box(0.28, 0.35, 0.12), '#ff6a1f', at(x, 0.82, 0)]), [box(2.4, 0.2, 0.1), '#fff', at(0, 0.42, 0)], [box(0.1, 1, 0.5), '#5c5780', at(-0.95, 0.5, 0)], [box(0.1, 1, 0.5), '#5c5780', at(0.95, 0.5, 0)], [box(0.16, 0.16, 0.16), '#ffb400', at(-0.95, 1.08, 0)], [box(0.16, 0.16, 0.16), '#ffb400', at(0.95, 1.08, 0)]])
  };
  const COLS_IN = [-12, -10.4, -9, -7.5, -6.55, -6.45, -4.5, -2.5, 0, 2.5, 4.5, 6.45, 6.55, 7.5, 9, 10.4, 12], COLS_OUT = s => (s < 0 ? [-90, -60, -36, -20, -12] : [12, 20, 36, 60, 90]);
  const railMat = new T.MeshStandardMaterial({ color: '#ffd61f', metalness: 0.3, roughness: 0.4 }), stoneMat = new T.MeshLambertMaterial({ color: '#efe2da' }), edgeMat = new T.MeshLambertMaterial({ color: '#7fe3f0' }), kickMat = new T.MeshLambertMaterial({ color: '#c98f5a', side: T.DoubleSide }), kickTop = new T.MeshLambertMaterial({ color: '#ff5a7a', side: T.DoubleSide });

  // A long thin block that follows the slope between two distances.
  function beam(x, a, b, y, w, h, y0, d0, mat) {
    const ya = street(a), yb = street(b), l = Math.hypot(b - a, yb - ya), m = new T.Mesh(box(w, h, l), mat); m.castShadow = true; m.receiveShadow = true;
    m.position.set(x, (ya + yb) / 2 + y - y0, d0 - (a + b) / 2); m.rotation.x = Math.atan2(yb - ya, b - a); return m;
  }
  function makeBlock() {
    const g = new T.Group(), common = { len: LEN, centre: () => 0, base: street };
    const inner = Kit.strip({ ...common, cols: COLS_IN, rows: 80, mat: roadMat, height: flat, color: (x, d, c, o) => { o[0] = o[1] = o[2] = 1; }, uv: { x: 24, d: LEN } });
    const outer = [-1, 1].map(s => Kit.strip({ ...common, cols: COLS_OUT(s), rows: 60, mat: lotMat, height: (x, d) => street(d) - (inCross(d) ? Math.max(0, Math.abs(x) - 30) * 0.12 : 0.02), color: (x, d, c, o) => { const q = inCross(d); o[0] = q ? 0.19 : 0.5; o[1] = q ? 0.165 : 0.42; o[2] = q ? 0.26 : 0.5; }, uv: { x: 10, d: 10 } }));
    const P = {}; for (const k in GEO) P[k] = Kit.props(GEO[k], solid, k === 'car' ? 26 : 14);
    const shell = HOUSES.map(h => Kit.props(h[0], solid, 26)), glass = HOUSES.map(h => Kit.props(h[1], glassMat, 26, false)), extra = new T.Group();
    g.add(inner.mesh, ...outer.map(o => o.mesh), ...Object.values(P).map(p => p.mesh), ...shell.map(p => p.mesh), ...glass.map(p => p.mesh), extra); shell.forEach(p => { p.mesh.receiveShadow = true; }); scene.add(g);
    return { g, inner, outer, P, shell, glass, extra };
  }
  function fillBlock(c, i) {
    const d0 = i * LEN, y0 = street(d0), b = block(i), r = rng(seed * 31 + i * 977); c.g.position.set(0, y0, -d0); c.inner.shape(i); c.outer.forEach(o => o.shape(i));
    const all = [...Object.values(c.P), ...c.shell, ...c.glass]; all.forEach(p => p.clear());
    for (const o of b.obs) { const tilt = o.kind === 'car' || o.kind === 'van' || o.kind === 'barrier' ? Math.atan2(street(o.d + 1) - street(o.d - 1), 2) : 0, s = o.kind === 'tree' ? o.s : 1; c.P[o.kind].put(o.x, flat(o.x, o.d) - y0, d0 - o.d, o.kind === 'lamp' ? (o.x < 0 ? Math.PI : 0) : o.dir < 0 ? Math.PI : o.spin || 0, s, o.color || W, tilt); }
    // Houses on both sides, plus a second row along the cross street
    for (const s of [-1, 1]) {
      for (let k = 0; k < 10; k++) { const t = FLAT + 4.6 + k * 9, v = k === 0 || k === 9 ? 2 : r() < 0.55 ? 0 : 1; house(v, s * (WALK + 5.7), t, s < 0 ? Math.PI : 0, street(d0 + t + 4)); }
      for (let k = 1; k < 5; k++) for (const [t, a] of [[FLAT + 4.5, -Math.PI / 2], [-4.5, Math.PI / 2]]) if (t > 0 || true) house(r() < 0.5 ? 0 : 1, s * (WALK + 5.7 + k * 9.6), t, a, street(d0 + 5) - Math.max(0, k * 9.6 - 14) * 0.12);
    }
    function house(v, x, t, a, y) { const h = 0.92 + r() * 0.2, col = PAINT[Math.floor(r() * PAINT.length)]; c.shell[v].put(x, y - y0, -t, a, [1, h, 1], col); const l = 0.45 + r() * 0.75; c.glass[v].put(x, y - y0, -t, a, [1, h, 1], new T.Color(l, l, l)); }
    all.forEach(p => p.done());
    c.extra.traverse(o => { if (o.geometry) o.geometry.dispose(); }); c.extra.clear();
    for (const q of b.rails) {
      const up = Math.abs(q.x) > ROAD ? CURB : 0;
      if (q.kind === 'rail') { c.extra.add(beam(q.x, q.a, q.b, q.h + up - 0.04, 0.09, 0.09, y0, d0, railMat)); for (let d = q.a + 0.5; d < q.b; d += 3.2) { const p = new T.Mesh(cyl(0.035, 0.035, q.h, 6), railMat); p.position.set(q.x, street(d) + up + q.h / 2 - y0, d0 - d); p.castShadow = true; c.extra.add(p); } }
      else { c.extra.add(beam(q.x, q.a, q.b, q.h / 2 + up - 0.1, q.w, q.h + 0.1, y0, d0, stoneMat)); for (const s of [-1, 1]) c.extra.add(beam(q.x + s * q.w / 2, q.a, q.b, q.h + up - 0.05, 0.08, 0.1, y0, d0, edgeMat)); }
    }
    for (const k of b.kicks) {
      const n = 7, top = [], side = [], q = (t, x, u) => { const d = k.a + t * k.l; return [k.x + x * k.w / 2, street(d) - y0 + (u ? k.h * Math.pow(t, 1.5) + 0.03 : -0.1), d0 - d]; };
      const quad = (o, a, b2, e, f) => o.push(...a, ...b2, ...e, ...b2, ...f, ...e);
      for (let j = 0; j < n; j++) { const a = j / n, e = (j + 1) / n; quad(top, q(a, -1, 1), q(a, 1, 1), q(e, -1, 1), q(e, 1, 1)); quad(side, q(a, -1, 0), q(a, -1, 1), q(e, -1, 0), q(e, -1, 1)); quad(side, q(a, 1, 1), q(a, 1, 0), q(e, 1, 1), q(e, 1, 0)); }
      quad(side, q(1, -1, 1), q(1, 1, 1), q(1, -1, 0), q(1, 1, 0));
      for (const [o, m] of [[top, kickTop], [side, kickMat]]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o, 3)); g.computeVertexNormals(); const e = new T.Mesh(g, m); e.castShadow = e.receiveShadow = true; c.extra.add(e); }
    }
  }
  const world = Kit.stream({ len: LEN, behind: 1, ahead: 4, make: makeBlock, fill: fillBlock });

  // Moving traffic
  const movers = { car: Kit.props(GEO.car, solid, 24), van: Kit.props(GEO.van, solid, 12) }; for (const k in movers) scene.add(movers[k].mesh);
  let traffic = [];
  function spawnTraffic(first) { traffic = []; for (let i = 0; i < 7; i++) traffic.push(newCar(i % 2 ? 1 : -1, first + 70 + i * 34)); }
  const newCar = (side, d) => ({ x: side * LANE, d, v: side > 0 ? 7.5 + Math.random() * 2 : -(8 + Math.random() * 3), van: Math.random() < 0.25, color: CAR[Math.floor(Math.random() * CAR.length)], done: false });
  const crossX = (c, t) => { const s = ((c.phase + t * c.v) % 100 + 100) % 100 - 50; return c.dir * s; };

  // ---------- the skater ----------
  const root = new T.Group(), body = new T.Group(); scene.add(root); root.add(body);
  const R = Kit.rider(body, { top: '#ffd61f', legs: '#2c3f8f', skin: '#c98a62', hat: '#ff5a7a', shoe: '#ffffff', head: 'cap', sleeves: false });
  const board = new T.Group(); body.add(board);
  {
    const g = new T.BoxGeometry(0.25, 0.035, 0.98, 1, 1, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = Math.abs(p.getZ(i)), u = Math.max(0, z - 0.33) / 0.16; p.setY(i, p.getY(i) + u * u * 0.09); if (z > 0.45) p.setX(i, p.getX(i) * 0.62); }
    g.computeVertexNormals(); const add = (geo, c, x, y, z, rz = 0) => { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; board.add(m); return m; };
    add(g, '#2a1f40', 0, 0.11, 0); const under = add(g.clone(), '#ff5a7a', 0, 0.098, 0); under.scale.set(0.98, 0.7, 0.99);
    for (const z of [-0.29, 0.29]) { add(box(0.2, 0.035, 0.06), '#b9b4cc', 0, 0.07, z); for (const x of [-0.1, 0.1]) add(cyl(0.045, 0.045, 0.045, 10), '#fff', x, 0.045, z, Math.PI / 2); }
  }
  const P = { crouch: 0.3, lean: 0, air: 0, arms: 0, slide: 0 };
  function pose(G, dt, clock) {
    const title = G.state === 'title', tr = G.trick, tp = tr ? clamp(tr.t / tr.len, 0, 1) : 0, hop = tr ? Math.sin(tp * Math.PI) : 0;
    const want = title ? 0.12 : clamp(0.3 + G.tuck * 0.55 + G.squash * 0.7 + (G.grind ? 0.25 : 0) + (G.grounded ? 0 : 0.25), 0, 1);
    P.crouch = damp(P.crouch, want, 13, dt); P.lean = damp(P.lean, title ? 0 : G.grounded ? G.a : G.steer * 0.3, 11, dt); P.air = damp(P.air, G.grounded || G.grind ? 0 : 1, 12, dt); P.arms = damp(P.arms, G.grind ? 1 : P.air * 0.8 + G.tuck * -0.6, 9, dt); P.slide = damp(P.slide, G.slide || 0, 10, dt);
    const cr = P.crouch, L = P.lean, sl = P.slide, right = V(0.42 + sl * 0.3, 0, 0.9).normalize(), face = V(right.z, 0, -right.x);
    R.rig.rotation.set(0, 0, 0); body.rotation.z = -L * 0.5; const lift = hop * 0.3 + P.air * 0.05;
    let push = 0; if (!title && G.grounded && G.push > 0) push = G.push;
    const cyc = push ? (clock * 1.5) % 1 : 0, sw = push ? Math.sin(cyc * Math.PI) : 0;
    const feet = [V(0.02, 0.2 + lift, -0.3), V(lerp(0, 0.2, sw), lerp(0.2 + lift, 0.06, sw), lerp(0.3, -0.1 + cyc * 0.7, sw))];
    const hip = V(face.x * (0.02 - cr * 0.12) + L * 0.08, lerp(0.98, 0.6, cr) + lift * 0.4 + Math.sin(clock * 2) * 0.008, 0.02 + cr * 0.06), bend = lerp(0.12, 0.85, cr);
    const chest = V(hip.x + face.x * Math.sin(bend) * 0.36, hip.y + Math.cos(bend) * 0.5, hip.z - Math.sin(bend) * 0.34 - 0.03), neck = V(chest.x + face.x * 0.05, chest.y + 0.2, chest.z - 0.05 - cr * 0.05);
    const chestX = V(0.62, 0, 0.78).normalize(), up = lerp(-0.34, 0.12, clamp(P.arms, 0, 1)), wob = Math.sin(clock * 9) * 0.05 * (G.grind ? 1 : 0.2);
    const hands = [-1, 1].map(s => V(chest.x + chestX.x * s * lerp(0.42, 0.66, clamp(P.arms, 0, 1)) + face.x * 0.12, chest.y + up + s * wob - L * s * 0.18 - (P.arms < 0 ? 0.12 : 0), chest.z + chestX.z * s * lerp(0.4, 0.62, clamp(P.arms, 0, 1))));
    P.grab = damp(P.grab || 0, G.grab > 0 && !G.grounded ? 1 : 0, 14, dt); P.man = damp(P.man || 0, G.manual > 0 ? 1 : 0, 12, dt); if (P.grab > 0.02) hands[0].lerp(V(0.16, 0.24 + lift, -0.02), P.grab);
    R.set({ hip, chest, neck, hipX: right, chestX, feet, hands, knee: [V(0.8, 0.1, -0.6).normalize(), V(0.9, 0.1, 0.25).normalize()], elbow: [-1, 1].map(s => V(chestX.x * s * 0.3, -0.9, chestX.z * s * 0.3 + 0.1).normalize()), footY: -Math.PI / 2 + 0.5, headX: -0.05 + cr * -0.12, headY: title ? 0.15 : -L * 0.4 });
    const spin = tr ? tp * TAU : 0, k = tr && tr.kind; board.rotation.set(0, (k === 'shove' || k === 'tre' ? spin : 0) + (G.grind && G.grind.side ? Math.PI / 2 : 0) + sl * 1.2, k === 'kick' || k === 'tre' ? -spin : k === 'heel' ? spin : 0); board.position.y = hop * 0.12 + (k ? 0.1 * hop : 0); body.rotation.x += P.man * (0.2 + 0.05 * Math.sin(clock * 11) + 0.12 * Math.min(1, G.manual / 2.3)) + P.grab * 0.25;
    if (G.tumble > 0) { board.position.set(0.8, 0.2, -1.5 + G.tumble); board.rotation.z = 2.4; } else { board.position.x = board.position.z = 0; }
  }

  // ---------- rules ----------
  const TRICK = { l: ['heel', 'Heelflip', 260, 0.42], r: ['kick', 'Kickflip', 250, 0.42], d: ['shove', 'Shove-it', 200, 0.36], u: ['tre', '360 flip', 480, 0.6] };
  function reset(G, title) {
    seed = title ? 4 : Live.seed(); blocks.clear(); const d = title ? 30.5 : 6;
    Object.assign(G, { x: title ? 1.6 : 0, d, y: ground(0, d), v: title ? 0 : 7, a: 0, move: 0, vy: 0, grounded: true, airT: 0, steer: 0, tuck: 0, slide: 0, push: 0, squash: 0, down: 0, safe: 0, tumble: 0, trick: null, grind: null, combo: null, grab: 0, manual: 0, flips: 0, score: 0, time: 0, clock: TUNE.clock, blocks: 0, falls: 0, best: 0, bestName: '', longest: 0, tricks: 0, nx: 0, ny: 1, nz: 0, slow: 0, prevVy: 0, bank: 0 });
    world.reset(d); spawnTraffic(d); A.reset();
  }
  function add(api, name, pts) {
    const G = api.G, c = G.combo || (G.combo = { pts: 0, n: 0, names: [], t: 0 }), seen = c.names.filter(n => n === name).length;
    c.pts += pts * Math.pow(0.7, seen); c.n++; c.names.push(name); c.t = TUNE.comboHold; S.tone(72 + Math.min(c.n, 9) * 2, { vol: 0.14, len: 0.18, type: 'square' });
  }
  function bank(api) {
    const G = api.G, c = G.combo; if (!c) return; G.combo = null; const p = Math.round(c.pts * (0.7 + 0.3 * Math.min(c.n, 12))); G.score += p; G.tricks += c.n;
    const extra = Math.min(3, p / 900) / (1 + G.blocks / 14); if (c.n > 1 || p > 200) { G.clock = Math.min(60, G.clock + extra); api.say(`${c.n > 1 ? c.n + ' trick combo' : c.names[0]} +${p.toLocaleString()}`, p > 1200 ? 'big' : ''); if (extra >= 1) api.say(`+${extra.toFixed(1)} s`, 'time'); }
    if (p > G.best) { G.best = p; G.bestName = c.n > 1 ? c.n + ' tricks' : c.names[0]; } G.longest = Math.max(G.longest, c.n);
    [0, 4, 7].forEach((n, i) => S.tone(72 + n + Math.min(c.n, 6), { t: i * 0.06, vol: 0.15 }));
  }
  function bail(api, why, x) {
    const G = api.G; if (G.down > 0 || G.safe > 0) return; if (x !== undefined) G.x = clamp(x, -WALK, WALK);
    Object.assign(G, { down: TUNE.down, tumble: 1, combo: null, trick: null, grind: null, grab: 0, manual: 0, shake: 1 }); G.v *= 0.3; G.falls++;
    api.say(why, 'bad'); api.buzz(80); fx.burst(G.x, G.y, -G.d, 26, 4, 0.4, ['#e9dfe6', '#ffd61f']); S.tone(0, { hz: 150, to: 38, len: 0.35, vol: 0.5, type: 'sine' }); S.hiss({ len: 0.3, vol: 0.3, f: 900, type: 'bandpass' });
  }
  function touchDown(api) {
    const G = api.G, tr = G.trick; G.grounded = true; G.squash = clamp(-G.vy / 13, 0.15, 1); S.tone(0, { hz: 120, to: 60, len: 0.1, vol: 0.4, type: 'sine' }); S.hiss({ len: 0.06, vol: 0.22, f: 2200 }); fx.burst(G.x, G.y, -G.d, 6, 2, 0.25, '#e9dfe6');
    if (tr) { if (tr.t / tr.len < 0.8) { G.trick = null; bail(api, 'Missed the catch'); return; } done(api); }
    if (G.grab > 0.25) add(api, 'Grab', 160 + G.grab * 420); G.grab = 0; if (G.airT > 1.05) add(api, 'Big air', 180); if (G.combo && api.I.hold) { G.manual = 0.001; add(api, 'Manual', 60); if (!G.toldManual) { G.toldManual = true; api.say('Manual! Let go of the button before you tip over', 'hint'); } } if (G.combo) G.combo.t = TUNE.comboHold;
  }
  function done(api) { const tr = api.G.trick; api.G.trick = null; add(api, tr.name, tr.pts); }

  function step(dt, api) {
    const { G, I } = api, ix = I.x, iy = I.y, pd = G.d; G.time += dt; G.clock -= dt; G.safe = Math.max(0, G.safe - dt); G.squash = Math.max(0, G.squash - dt * 3); G.push = 0; G.slide = damp(G.slide, 0, 8, dt);
    const taps = I.taps.splice(0), live = G.down <= 0;
    if (!live) { G.down -= dt; G.v = Math.max(2, G.v - 9 * dt); G.tumble = Math.max(0, G.tumble - dt / (TUNE.down * 0.8)); G.a = damp(G.a, 0, 6, dt); G.move = damp(G.move, 0, 6, dt); if (G.down <= 0) { G.safe = 1.2; G.v = Math.max(G.v, 9); G.tumble = 0; } }
    else {
      G.steer = damp(G.steer, ix, 11, dt); G.tuck = damp(G.tuck, G.grounded ? Math.max(0, iy) : 0.2, 8, dt);
      if (G.grind) { G.v = Math.max(9, G.v + 1.5 * dt); }
      else if (G.grounded) {
        G.a = damp(G.a, G.steer * (0.82 - 0.3 * G.tuck), lerp(9, 6, clamp(G.v / 27, 0, 1)), dt); G.move = damp(G.move, G.a, 9, dt);
        const gr = -(street(G.d + 0.5) - street(G.d - 0.5)) / GRADE, top = lerp(TUNE.top, TUNE.tuck, G.tuck); let acc = TUNE.pull * gr * 1.15 - TUNE.pull * (G.v / top) ** 2 * lerp(0.55, 1, gr);
        if (gr < 0.35 && G.v < 14) { acc += TUNE.push; G.push = 1; } if (iy < -0.1) { acc += 15 * iy; G.slide = damp(G.slide, G.a >= 0 ? 1 : -1, 14, dt); if (G.v > 8) fx.puff(G.x + rnd(0.3), G.y + 0.1, -G.d, rnd(1), 1, -2, 0.4, 0.5, '#fff', 1); }
        G.v = clamp(G.v + acc * dt, 5, 31);
      } else G.move = damp(G.move, G.steer * 0.25, 1.6, dt);
    }
    // Hold the button: a grab in the air, a manual after landing a trick
    if (live && !G.grounded && !G.grind && !G.trick && I.hold && G.airT > 0.22) G.grab += dt;
    if (G.manual > 0) {
      if (!live || !G.grounded || !G.combo || !I.hold) G.manual = 0;
      else { G.manual += dt; G.combo.pts += 230 * dt; G.combo.t = TUNE.comboHold; G.slide = 0; if (G.manual > 2.3) bail(api, 'Tipped over'); }
    }
    G.x += Math.sin(G.move) * G.v * dt; G.d += Math.cos(G.move) * G.v * dt;
    if (Math.abs(G.x) > WALK) { G.x = clamp(G.x, -WALK, WALK); G.a *= 0.6; G.move *= 0.5; }

    // Tricks start on a tap in the air
    if (live && !G.grounded && !G.grind) for (const k of taps) if (!G.trick || G.trick.t / G.trick.len > 0.8) { if (G.trick) done(api); const [kind, name, pts, len] = TRICK[k]; G.trick = { kind, name, pts, len, t: 0 }; S.hiss({ len: 0.12, vol: 0.12, f: 4000 }); break; }
    if (G.trick) { G.trick.t += dt; if (G.trick.t >= G.trick.len) done(api); }

    const h = ground(G.x, G.d);
    if (G.grind) {
      const q = G.grind; G.x = damp(G.x, q.x, 20, dt); G.move = G.a = 0; G.y = street(G.d) + q.h + (Math.abs(q.x) > ROAD ? CURB : 0); q.t += dt; G.combo.pts += 300 * dt; G.combo.t = TUNE.comboHold;
      sparks(G, dt);
      if (I.take()) { G.grind = null; G.vy = -GRADE * G.v * 0.5 + TUNE.ollie; pop(G); } else if (G.d > q.b) { G.grind = null; G.vy = -GRADE * G.v * 0.6 + 1.6; G.grounded = false; G.airT = 0.2; }
    } else if (G.grounded) {
      const vg = clamp((h - G.y) / dt, -30, 16), fell = G.vy - vg;
      if (live && I.take()) { const k = kickAt(G.x, G.d); G.vy = Math.max(vg, k ? G.vy : -99) + TUNE.ollie * (k ? 0.75 : 1); G.y += G.vy * dt; pop(G); }
      else if (fell > 2.2 && G.vy > 0.5 || (fell / dt > TUNE.gravity && G.v > 14 && !inCross(G.d))) { G.grounded = false; G.airT = 0; G.y += G.vy * dt; if (G.vy > 0.5) S.tone(0, { hz: 230, to: 480, len: 0.18, vol: 0.14, type: 'sine' }); }
      else { G.y = h; G.vy = vg; }
    } else {
      G.airT += dt; G.vy -= TUNE.gravity * dt; G.y += G.vy * dt;
      if (live && G.vy < 1.5) for (const b of near(G.d)) for (const q of b.rails) {
        const top = street(G.d) + q.h + (Math.abs(q.x) > ROAD ? CURB : 0);
        if (G.d > q.a - 0.3 && G.d < q.b - 0.8 && Math.abs(G.x - q.x) < 0.85 && G.y < top + 0.3 && G.y > top - 0.35 && (!G.trick || G.trick.t / G.trick.len > 0.55)) {
          if (G.trick) done(api); const side = Math.abs(ix) > 0.3; G.grind = { ...q, side, t: 0 }; add(api, side ? 'Boardslide' : '50-50 grind', 150); G.squash = 0.5; S.tone(0, { hz: 520, to: 300, len: 0.12, vol: 0.2, type: 'square' });
        }
      }
      if (!G.grind && G.y <= h) { G.y = h; const vg = (ground(G.x, G.d + 0.2) - h) / 0.2 * G.v, hit = G.vy; G.vy = hit - vg; touchDown(api); G.vy = vg; }
    }

    // Street furniture and parked cars
    const up = G.y - flat(G.x, G.d);
    if (live && G.safe <= 0) for (const b of near(G.d)) {
      for (const o of b.obs) if (Math.abs(G.d - o.d) < o.l / 2 + 0.3 && Math.abs(G.x - o.x) < o.w / 2 + 0.2 && up < o.h && !o.hit) {
        if (o.soft) { o.hit = true; G.v *= 0.93; S.tone(0, { hz: 300, to: 160, len: 0.1, vol: 0.2 }); fx.burst(o.x, G.y, -o.d, 8, 4, 0.25, '#ff6a1f'); } else { bail(api, { car: 'Parked car', van: 'Parked van', tree: 'Tree', lamp: 'Lamp post', bin: 'Bin', hydrant: 'Hydrant', barrier: 'Roadworks' }[o.kind], o.x + (o.x > 0 ? -1 : 1) * (o.w / 2 + 0.8)); break; }
      }
      for (const q of b.rails) if (G.grounded && G.d > q.a && G.d < q.b && Math.abs(G.x - q.x) < q.w / 2 + 0.22) { if (pd <= q.a) bail(api, 'Caught the edge', q.x + (G.x < q.x ? -1 : 1) * (q.w / 2 + 0.8)); else G.x = q.x + (G.x < q.x ? -1 : 1) * (q.w / 2 + 0.24); }
    }
    // Traffic
    traffic.forEach((c, i) => {
      const rel = c.d - G.d; c.d += c.v * dt; const now = c.d - G.d;
      if (now < -40) traffic[i] = newCar(c.x > 0 ? 1 : -1, G.d + 130 + Math.random() * 110);
      else if (Math.abs(now) < (c.van ? 2.7 : 2.3) && Math.abs(G.x - c.x) < 1.2 && up < (c.van ? 2.1 : 1.35)) { bail(api, 'Traffic', c.x + (G.x < c.x ? -1 : 1) * 2); if (c.v < 0) S.tone(62, { len: 0.4, vol: 0.15, type: 'square' }); }
      else if (rel > 0 && now <= 0 && live && G.safe <= 0) { const gap = Math.abs(G.x - c.x); if (gap < 2.1) { add(api, up > 1 && gap < 1.2 ? 'Car hop' : 'Close call', up > 1 && gap < 1.2 ? 350 : 110); S.tone(0, { hz: 900, to: 1500, len: 0.12, vol: 0.08, type: 'sine' }); } }
      else if (c.v < 0 && now > 0 && now < 26 && !c.honk && Math.abs(G.x - c.x) < 1.4 && live) { c.honk = true; S.tone(65, { len: 0.35, vol: 0.07, type: 'square' }); S.tone(69, { len: 0.35, vol: 0.06, type: 'square' }); }
    });
    for (const b of near(G.d)) if (b.cross) { const c = b.cross, cx = crossX(c, G.time), cd = b.i * LEN + (c.dir > 0 ? 9 : 17); if (Math.abs(G.d - cd) < 1.2 && Math.abs(G.x - cx) < 2.3 && up < 1.35) bail(api, 'Cross traffic', G.x); }

    // Reaching a crossing adds time
    const n = Math.floor(G.d / LEN); if (n > G.blocks) { G.blocks = n; const gain = lerp(TUNE.gain, TUNE.gainEnd, clamp(n / 18, 0, 1)); G.clock = Math.min(60, G.clock + gain); G.score += 150; api.say(`Block ${n} +${gain.toFixed(1)} s`, 'time'); S.tone(76, { vol: 0.2 }); S.tone(83, { t: 0.08, vol: 0.2, len: 0.4 }); blocks.delete(n - 4); }
    if (G.combo) { if (G.grounded && !G.grind) { G.combo.t -= dt; if (G.combo.t <= 0) bank(api); } const c = G.combo; api.combo(c ? `${c.names.slice(-3).join(' + ')}  ${Math.round(c.pts).toLocaleString()} x ${c.n}` : ''); } else api.combo('');
    G.score += (G.d - pd) * TUNE.scale;
    if (Math.ceil(G.clock) !== Math.ceil(G.clock + dt) && G.clock < 6 && G.clock > 0) S.tone(81, { len: 0.1, vol: 0.13, type: 'square' });
    if (G.clock <= 0) { if (G.combo && G.down <= 0) bank(api); S.tone(57, { len: 0.7, vol: 0.2 }); S.tone(50, { t: 0.2, len: 0.9, vol: 0.2 }); api.finish("Time's up", [['Distance', Math.round(G.d).toLocaleString() + ' m'], ['Blocks', G.blocks], ['Tricks landed', G.tricks], ['Best combo', G.best ? `${G.bestName}, ${G.best.toLocaleString()}` : 'None yet']], G.best ? `Best combo ${G.best.toLocaleString()}` : ''); }
  }
  function sparks(G, dt) { if (Math.random() < dt * 60) fx.puff(G.x, G.y + 0.03, -G.d + 0.2, rnd(1.5), 1 + Math.random() * 2, 2 + Math.random() * 3, 0.1, 0.35, Math.random() < 0.5 ? '#ffd61f' : '#ff8a1f'); }
  function pop(G) { G.grounded = false; G.airT = 0; S.tone(0, { hz: 700, to: 180, len: 0.07, vol: 0.3, type: 'square' }); S.hiss({ len: 0.05, vol: 0.3, f: 2500 }); }

  // ---------- drawing ----------
  const p1 = V(), p2 = V();
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title', e = 0.5; world.update(G.d); const zone = A.set(G.d); if (zone && G.state === 'play') api.say(zone, 'hint');
    glassMat.color.copy(A.now.glass);
    const nz = (ground(G.x, G.d + e) - ground(G.x, G.d - e)) / (2 * e); G.nz = damp(G.nz, G.grounded || G.grind ? nz : G.nz * 0.96, 14, dt || 0.016);
    Kit.plant(root, G.x, G.y + 0.01, G.d, title ? 0.5 : G.a * 0.9, 0, 1, G.nz); const t = G.tumble; body.rotation.set(t * 6, t * 3, 0); body.position.y = t > 0 ? Math.sin(t * Math.PI) * 0.7 : 0; pose(G, dt, clock);
    root.visible = !(G.safe > 0 && Math.floor(clock * 14) % 2 && G.down <= 0);
    for (const k in movers) movers[k].clear();
    const slope = d => Math.atan2(street(d + 1.5) - street(d - 1.5), 3);
    for (const c of traffic) { const m = movers[c.van ? 'van' : 'car'], s = slope(c.d); m.put(c.x, street(c.d), -c.d, c.v < 0 ? Math.PI : 0, 1, c.color, s); }
    for (const w of world.all) { const b = block(w.i), c = b.cross; if (c) movers.car.put(crossX(c, G.time), street(b.i * LEN + 9), -(b.i * LEN + (c.dir > 0 ? 9 : 17)), c.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 1, c.color); }
    for (const k in movers) movers[k].done();
    const fast = clamp(G.v / 28, 0, 1);
    if (title) { const s = calm ? 0 : Math.sin(clock * 0.35) * 0.3, tall = C.tall; C.aim(p1.set(G.x + (tall ? 0.6 : 0.2) + s, G.y + 0.2, -G.d - 3.6), p2.set(G.x + (tall ? 0 : 0.95), G.y + (tall ? 1.5 : 1.15), -G.d), tall ? 64 : 50, dt, [99, 99, 99]); }
    else if (G.state === 'over') { const q = Math.min(1, G.overT / 2.5); C.aim(p1.set(G.x * 0.5, G.y + 3 + q * 7, -G.d + 7 + q * 5), p2.set(G.x, G.y + 1, -G.d - 6), 60, dt, [3, 3, 3], 0, clock); }
    else { const back = lerp(5.6, 6.9, fast); C.aim(p1.set(G.x * 0.9 - Math.sin(G.move) * back * 0.4, Math.max(G.y + 2.7, street(G.d - back) + 1.9), -G.d + back), p2.set(G.x + Math.sin(G.move) * 4, lerp(G.y, street(G.d + 10), 0.5) + 0.9, -G.d - 9), lerp(60, calm ? 62 : 76, fast * fast), dt, [9, G.grounded ? 10 : 7, 40], -G.steer * 0.04, clock); }
    A.follow(C.cam, G.x, G.y, -G.d - 18, clock);
  }

  const S = Kit.sound({
    layers: { wind: ['bandpass', 500, 0.7], roll: ['bandpass', 260, 0.9], grind: ['bandpass', 2300, 3] },
    music: { bpm: 104, swing: 0.32, chords: [[45, 52, 55, 60, 64], [50, 57, 60, 65, 69], [43, 50, 53, 59, 62], [48, 55, 59, 64, 67]], bass: 'x..x..o...x.x.o.', bassType: 'sawtooth', arp: '.2..3...4..3.2..', lead: 'square', arpVol: 0.045, ring: 0.18, up: 12, kick: 'x.....x.x.x.....', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.xxx.', melody: { on: 'x...x.x.', notes: [76, 79, 81, 79, 84, 81, 79, 76] } }
  });
  const letters = {
    place(d) { // a clear spot on the road, half the time high enough to need an ollie
      let x = 0; for (let t = 0; t < 14; t++) { x = rnd(ROAD - 1.5); const clear = near(d).every(b => b.obs.every(o => Math.abs(o.d - d) > 9 || Math.abs(o.x - x) > o.w / 2 + 1.2) && b.rails.every(q => d < q.a - 6 || d > q.b + 6 || Math.abs(q.x - x) > 1.6)); if (clear) break; }
      return { x, h: Math.random() < 0.5 ? 1.1 : 2.9 };
    },
    pos: (o, out) => out.set(o.x, ground(o.x, o.d) + o.h, -o.d), me: G => G, perk(G) { G.clock = Math.min(60, G.clock + 8); return '+8.0 s'; }
  };
  // What people watching need besides the plain numbers in G. A car's start point stays the same for its whole life, so it is only sent once.
  const live = {
    pack: G => ({ _tr: traffic.map(c => [c.x, Math.round((c.d - c.v * G.time) * 100) / 100, Math.round(c.v * 1000) / 1000, c.van ? 1 : 0, CAR.indexOf(c.color)]), tk: G.trick ? G.trick.kind : '', tt: G.trick ? Math.round(G.trick.t * 1000) / 1000 : 0, tl: G.trick ? G.trick.len : 0, _g: G.grind ? (G.grind.side ? 2 : 1) : 0, _c: G.combo ? [G.combo.n, Math.round(G.combo.pts)] : 0 }),
    unpack(G, X) {
      if (Array.isArray(X._tr)) traffic = X._tr.slice(0, 7).map(([x, d, v, van, c]) => ({ x, d: d + v * G.time, v, van: !!van, color: CAR[c] || CAR[0] }));
      G.trick = X.tk ? { kind: X.tk, t: X.tt, len: X.tl || 0.4 } : null; G.grind = X._g ? { side: X._g === 2 } : null; G.combo = X._c ? { n: X._c[0], pts: X._c[1] } : null; run.combo(G.combo ? `${G.combo.pts.toLocaleString()} x ${G.combo.n}` : '');
    },
    after(G, was, dt) { if (G.grind) sparks(G, dt); if (G.down > 0 && !(was.down > 0)) fx.burst(G.x, G.y, -G.d, 26, 4, 0.4, ['#e9dfe6', '#ffd61f']); for (const b of near(G.d)) for (const o of b.obs) if (o.soft && !o.hit && Math.abs(G.d - o.d) < 0.8 && Math.abs(G.x - o.x) < o.w / 2 + 0.3 && G.grounded) o.hit = true; }
  };
  const run = Kit.run({
    letters, live,
    id: 'skate', scene, fx, sound: S, reset, step, draw, meter: 'Clock', play: 'Drop in', again: 'Skate again', action: 'Ollie',
    blurb: 'Bomb the hill before the clock runs out. Every block buys you seconds, and so does every trick you land.',
    keys: [['← →', 'Steer'], ['↑ ↓', 'Tuck, or slide to slow down'], ['Space', 'Ollie, or hop off a rail'], ['In the air', 'Tap an arrow to flip, hold Space to grab'], ['Landing', 'Hold Space for a manual, to link tricks']], touch: 'Drag to steer. Tap to ollie. Swipe in the air to flip the board, and land on rails to grind.',
    intro: ['Space to ollie, then tap an arrow to flip', 'Tap to ollie, then swipe to flip'],
    hud: G => ({ mult: 'x' + (G.combo ? G.combo.n : 1), hot: !!G.combo && G.combo.n > 1, speed: G.v, right: Math.round(G.d).toLocaleString() + ' m', meter: Math.max(0, G.clock).toFixed(G.clock < 10 ? 1 : 0) + ' s', fill: G.clock / 45, near: G.clock < 8 }),
    hear: (s, G) => { const on = G.state === 'play', v = clamp(G.v / 28, 0, 1); s.set('wind', on ? 0.02 + v * v * 0.2 : 0.02, 300 + v * 900); s.set('roll', on && G.grounded && !G.grind ? 0.08 + v * 0.28 : 0, 160 + v * 260); s.set('grind', on && G.grind ? 0.35 : G.slide && on ? Math.abs(G.slide) * 0.12 : 0); s.update(on, G.combo ? G.combo.n / 5 : 0); }
  });
  return Kit.expose(run, { TUNE, block, ground, street, get traffic() { return traffic; }, crossX, LEN });
})();
