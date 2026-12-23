/* Ground Rush: a wingsuit, a mountain and no height to spare. Flying close to the ground fills the rush; when it runs out, the parachute opens. */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, merge, at, box, cyl, noise } = Kit;
  const LEN = 120, PER = 50, FALL = 0.5;
  const TUNE = { drag: 0.00385, pull: 18, turn: 1.15, near: 12, fill: 0.23, drain: [0.062, 0.1, 0.148], down: 1.5, skim: 10, scale: 0.5 };
  const scene = new T.Scene(), fx = Kit.particles(scene, 900);

  // ---------- the mountain ----------
  // Ten stages of 6 km. k: canyon or open slope, w: width, wall: height of the sides, bend: how it winds, pal: ground colours, grow: which trees and how many, tower, arch and wire: how often
  const trek = Trek.make('wing', { lives: 4, unit: 'flight', side: d => centre(d), alt: d => line(d), place: d => ({ x: centre(d), y: height(centre(d), d) - 2, z: -d, ry: -Math.atan(bend(d)), w: 60, h: 40 }), stages: [
    ['Snowfields', 0, '', { k: 0, w: 1.1, wall: 1, bend: 0.3, pal: 0, grow: 'snowy', trees: 14, tower: 0.4, arch: 0.2, wire: 0 }],
    ['Pine Line', 1, '', { k: 0.1, w: 1, wall: 1, bend: 0.36, pal: 1, grow: 'pine', trees: 46, tower: 0.4, arch: 0.15, wire: 0 }],
    ['Red Canyon', 2, 'dust 0.25', { k: 1, w: 1, wall: 1.15, bend: 0.4, pal: 2, grow: 'pine', trees: 0, tower: 4, arch: 0.3, wire: 0 }],
    ['Cable Valley', 1, '', { k: 0.4, w: 1, wall: 0.9, bend: 0.36, pal: 4, grow: 'autumn', trees: 34, tower: 0.6, arch: 0.05, wire: 0.5 }],
    ['Starlight', 3, '', { k: 0.2, w: 1, wall: 1.1, bend: 0.42, pal: 3, grow: 'snowy', trees: 26, tower: 1.6, arch: 0.2, wire: 0.1 }],
    ['Cloud Forest', 5, 'rain 0.35', { k: 0.6, w: 0.92, wall: 1.3, bend: 0.46, pal: 5, grow: 'jungle', trees: 56, tower: 1.4, arch: 0.15, wire: 0.1 }],
    ['Blue Glacier', 0, 'snow 0.6', { k: 0.85, w: 0.88, wall: 1.2, bend: 0.46, pal: 6, grow: 'snowy', trees: 6, tower: 4.5, arch: 0.35, wire: 0 }],
    ['Burnt Mountain', 6, 'dust 0.7', { k: 0.7, w: 0.86, wall: 1.3, bend: 0.5, pal: 7, grow: 'burnt', trees: 40, tower: 3, arch: 0.25, wire: 0.2 }],
    ['Aurora Pass', 4, 'snow 0.3', { k: 0.6, w: 0.82, wall: 1.4, bend: 0.52, pal: 3, grow: 'snowy', trees: 40, tower: 3, arch: 0.3, wire: 0.35 }],
    ['The Needle', 2, 'dust 0.4', { k: 1, w: 0.72, wall: 1.7, bend: 0.56, pal: 2, grow: 'pine', trees: 4, tower: 6.5, arch: 0.4, wire: 0.3 }]
  ].map(s => [LEN * PER, ...s]) }), END = trek.len / LEN, stageOf = d => trek.stages[trek.stage(Math.max(0, d))];
  const centre = trek.path({ seed: 3, wide: 620, tight: 230, calm: 80 }), bend = d => (centre(d + 2) - centre(d - 2)) / 4, tight = trek.track('k'), wideAt = trek.track('w'), wallAt = trek.track('wall');
  const line = d => -FALL * d + 15 * Math.sin(d * 0.0105 + 2) + 6 * Math.sin(d * 0.0271);
  function height(x, d) {
    const k = tight(d), o = Math.abs(x - centre(d)), w = lerp(26, 15, k) * wideAt(d) + 9 * noise(d * 0.006, x > centre(d) ? 3 : 8); let h = line(d) + 9 * noise(x * 0.028 + 50, d * 0.028) + 2.6 * noise(x * 0.1, d * 0.1);
    h += smooth(w, w + lerp(75, 26, k), o) * (lerp(62, 74, k) + 34 * noise(x * 0.012, d * 0.009 + 7)) * wallAt(d); h += k * Math.floor(smooth(w, w + 26, o) * 4) * 2; const ridge = noise(d * 0.013 + 3, 1.5); if (ridge > 0.62) h += (ridge - 0.62) * 46 * (1 - smooth(5, 15, Math.abs(x - centre(d) - 15 * Math.sin(d * 0.004)))); return h;
  }

  // Trees, rock towers, arches and hoops in each 120 m
  let seed = 1; const cells = new Map(), PINE = 0, TOWER = 1;
  function cell(i) {
    let c = cells.get(i); if (c) return c; const r = rng(seed * 5179 + (i + 5) * 947), d0 = i * LEN, hard = trek.t(d0), z = stageOf(d0 + 60).p; c = { i, posts: [], hoops: [], arch: null, wire: null }; if (i >= END) { cells.set(i, c); return c; }
    const count = i < 1 ? 0 : z.trees; const path = d => centre(d) + 9 * Math.sin(d * 0.021 + seed % 7);
    for (let k = 0; k < count; k++) { const d = d0 + r() * LEN, near = r() < 0.4, x = centre(d) + (r() < 0.5 ? -1 : 1) * (near ? r() * 24 : 20 + r() * 80); if (Math.abs(x - path(d)) < lerp(10, 5.6, hard)) continue; const s = 0.85 + r() * 0.75; c.posts.push({ kind: PINE, x, d, s, r: 1.5 * s, h: 10.5 * s, spin: r() * 6 }); }
    if (i > 2) for (let k = 0; k < Math.floor(z.tower + r()); k++) { const d = d0 + r() * LEN, x = centre(d) + (r() - 0.5) * 60; if (Math.abs(x - path(d)) < lerp(9.5, 7.4, hard)) continue; const s = 0.75 + r() * 0.6; c.posts.push({ kind: TOWER, x, d, s, r: 3 * s, h: 26 * s, spin: r() * 6 }); }
    if (i > 1 && i % PER && r() < z.arch) { const d = d0 + 60, x = path(d); c.arch = { x, d, w: 9.5, h: 15, done: false }; c.posts = c.posts.filter(q => Math.abs(q.d - d) > 26 || Math.abs(q.x - x) > 16); }
    if (i > 1 && !c.arch && i % PER && r() < z.wire) { const d = d0 + 58, x = path(d); c.wire = { x, d, y: height(x, d) + lerp(15, 9.5, hard) + r() * 3, done: false }; }
    if (i > 0) for (const t of c.arch ? [18] : [26, 88]) { const d = d0 + t + r() * 12, x = path(d) + (r() - 0.5) * 6; c.hoops.push({ x, d, y: height(x, d) + lerp(8, 6, hard), r: 5, done: 0 }); }
    cells.set(i, c); return c;
  }

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [0.36, 0.8, -0.44], trek, fogNear: 220, fogFar: 880, shadow: 60, sunSize: 0.9968,
    zones: [
      { name: 'Snowfields', top: '#1a6fd6', hor: '#cdeeff', fog: '#d2ebfa', glow: '#fffdf0', cloud: '#ffffff', sun: '#fff6e2', sunI: 3, amb: '#a9d0ff', low: '#a9c4ea', ambI: 1.15, far: '#86ade6', near: '#a9c8f0', night: 0 },
      { name: 'Pine line', top: '#2a78d0', hor: '#ffe8bc', fog: '#f0e4c8', glow: '#fff2c0', cloud: '#fff8ea', sun: '#ffe4ac', sunI: 3.1, amb: '#b0d2ff', low: '#cfd8a8', ambI: 1.55, far: '#7f9cc8', near: '#7fae98', night: 0 },
      { name: 'Red canyon', top: '#4a48b8', hor: '#ffab74', fog: '#ffb48a', glow: '#ffe49a', cloud: '#ffbd9a', sun: '#ffb070', sunI: 3.1, amb: '#b09cf5', low: '#f09a78', ambI: 1.6, far: '#a8608a', near: '#c86a58', night: 0.03 },
      { name: 'Starlight', top: '#060a30', hor: '#2f4fa8', fog: '#22357c', glow: '#e4edff', cloud: '#232e70', sun: '#c0d0ff', sunI: 1.9, amb: '#6480ea', low: '#5f68c0', ambI: 1.6, far: '#22306e', near: '#2f4288', night: 1 },
      { name: 'Aurora', top: '#03101e', hor: '#1c5a66', fog: '#17424e', glow: '#d0ffe8', cloud: '#143444', sun: '#b0ffe0', sunI: 1.8, amb: '#4fa8b0', low: '#4a8a98', ambI: 1.6, far: '#12343e', near: '#1c4c58', night: 1, aurora: 1 },
      { name: 'Cloud forest', top: '#4a90a8', hor: '#dcf0e0', fog: '#c4e0d0', glow: '#fffbe0', cloud: '#f4fbf6', sun: '#f6ffe0', sunI: 2.4, amb: '#b4e4d8', low: '#8fb880', ambI: 1.7, far: '#7fae9c', near: '#5f9a7c', night: 0 },
      { name: 'Embers', top: '#3a2440', hor: '#ff7a4a', fog: '#c86a50', glow: '#ffc070', cloud: '#6a3f50', sun: '#ff9a60', sunI: 2.9, amb: '#9a70b0', low: '#c05a48', ambI: 1.5, far: '#6a3048', near: '#4a2438', night: 0.25 }
    ]
  });
  const mr = rng(41), jag = [...Array(90)].map(() => mr()), peak = (a, k) => { const f = ((a % TAU) + TAU) % TAU / TAU * k, i = Math.floor(f); return lerp(jag[i % k], jag[(i + 1) % k], f - i); };
  const far = Kit.backdrop(scene, A, { radius: 1450, base: -420, height: 620, n: 720, color: 'far', haze: 0.75, ridge: a => 0.42 + 0.58 * (peak(a, 40) * 0.7 + peak(a, 88) * 0.3) }), nearer = Kit.backdrop(scene, A, { radius: 1180, base: -420, height: 450, n: 720, color: 'near', haze: 0.6, ridge: a => 0.3 + 0.7 * (peak(a + 1, 28) * 0.7 + peak(a + 2, 72) * 0.3) });
  const landMat = Kit.meadow(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }), 1);
  const solid = new T.MeshLambertMaterial({ vertexColors: true }), W = '#ffffff', INK = '#1d1438';
  const PAL = [{ flat: '#d3e2f4', dip: '#b4cdec', rock: '#7f92c0', crag: '#61739f' }, { flat: '#9fce62', dip: '#6fae58', rock: '#a89a86', crag: '#7d7468' }, { flat: '#f0a868', dip: '#dc8250', rock: '#cc5f3e', crag: '#a6463a' }, { flat: '#d5dff6', dip: '#aebfe8', rock: '#7c86bc', crag: '#565f98' }, { flat: '#d8b04a', dip: '#b8843a', rock: '#9c8a78', crag: '#776a62' }, { flat: '#5fae52', dip: '#3f8a4c', rock: '#7d8a70', crag: '#566650' }, { flat: '#d8f0fb', dip: '#9fd4f0', rock: '#5aa4d8', crag: '#3a7cb8' }, { flat: '#5a4a54', dip: '#7a4a48', rock: '#3c3444', crag: '#2a2434' }].map(p => { const o = {}; for (const k in p) o[k] = new T.Color(p[k]); return o; }), c1 = new T.Color(), c2 = new T.Color();
  function shade(p, x, d, steep, out) { const n = noise(x * 0.05 + 9, d * 0.05); out.copy(p.flat).lerp(p.dip, smooth(0.4, 0.75, n)); const band = noise(height(x, d) * 0.16 + 4, x * 0.01); return out.lerp(band > 0.5 ? p.rock : p.crag, smooth(0.75, 1.15, steep + 0.35 * (n - 0.5))); }
  function paint(x, d, c, out) { const s = Math.hypot(height(x + 2, d) - height(x - 2, d), height(x, d + 2) - height(x, d - 2) + 4 * FALL) / 4, z = stageOf(d), nx = trek.stages[z.i + 1] || z, t = smooth(z.to - 700, z.to, d + 160 * (noise(x * 0.03, d * 0.03) - 0.5)); shade(PAL[z.p.pal], x, d, s, c1); if (t > 0) c1.lerp(shade(PAL[nx.p.pal], x, d, s, c2), t); if (z.p.pal === 7 && s < 0.7) { const v = Math.abs(noise(x * 0.045 + 3, d * 0.045) - 0.5); if (v < 0.03) c1.setRGB(2.6, 0.55, 0.08); } out[0] = c1.r; out[1] = c1.g; out[2] = c1.b; }
  const cone = (r, h, n = 7) => new T.ConeGeometry(r, h, n), rough = (g, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 - k + 2 * k * Math.abs(Math.sin(x * 2.1 + y * 0.9 + z * 3.3)); p.setX(i, x * q); p.setZ(i, z * q); } return g; };
  const tree = (tip, a = '#1f6b52', b = '#237a5a', c = '#2b8c66') => merge([[cyl(0.28, 0.42, 2.4, 6), '#6b4a3a', at(0, 0.8, 0)], [rough(cone(2.6, 3.4, 9), 0.16), a, at(0, 3.1, 0)], [rough(cone(2.2, 3.1, 9), 0.16), b, at(0.05, 4.9, 0, 0, 0.7, 0)], [rough(cone(1.7, 2.9, 8), 0.16), a, at(0, 6.6, 0.04, 0, 1.4, 0)], [rough(cone(1.2, 2.6, 8), 0.16), c, at(0, 8.2, 0, 0, 2.1, 0)], [cone(0.75, 1.9, 7), tip, at(0, 9.6, 0)]]);
  const leafy = (cs, h = 5.4) => merge([[cyl(0.3, 0.5, h, 6), '#6b4f42', at(0, h / 2 - 0.4, 0)], ...[[0, h + 1.6, 0, 2.5], [1.5, h + 0.4, 0.5, 1.7], [-1.4, h + 0.7, -0.4, 1.8], [0.2, h + 3, -0.3, 1.6], [-0.3, h + 0.2, 1.4, 1.5]].map(([x, y, z, s], i) => [rough(new T.IcosahedronGeometry(s, 1), 0.08), cs[i % 3], at(x, y, z)])]);
  const bare = merge([[cyl(0.12, 0.42, 8.4, 6), '#2a2028', at(0, 3.8, 0)], ...[[3.2, 0.9], [4.6, -0.8], [5.8, 0.7], [6.8, -0.6]].map(([y, s], i) => [cyl(0.04, 0.13, 2.3, 5), i % 2 ? '#3a2a30' : '#2a2028', at(s * 0.95, y + 0.6, (i % 2 ? 1 : -1) * 0.3, 0, 0, -s)])]);
  const tower = cs => merge([[rough(cyl(2.4, 3.3, 11, 8), 0.12), cs[0], at(0, 4, 0)], [rough(cyl(2.2, 2.4, 5, 8), 0.1), cs[1], at(0, 12, 0)], [rough(cyl(1.7, 2.3, 7, 8), 0.12), cs[0], at(0, 18, 0)], [rough(cyl(2.1, 1.6, 4, 8), 0.1), cs[2], at(0, 23.5, 0)]]);
  const arched = cs => { const parts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI, x = Math.cos(a) * 12.5, y = Math.sin(a) * 17; parts.push([new T.DodecahedronGeometry(3.2 + 0.7 * Math.abs(Math.sin(i * 2.3)), 0), cs[i % 3], at(x, y, Math.sin(i * 1.7) * 0.6, i, i * 2, 0)]); } for (const s of [-1, 1]) parts.push([rough(cyl(3.2, 4.6, 14, 7), 0.12), cs[1], at(s * 12.8, -5, 0)]); return merge(parts); };
  const RED = ['#cc5f3e', '#e58a58', '#b04a3a'], GREY = ['#7f92c0', '#a9bde4', '#61739f'], GEO = { pine: [tree('#2f9a70'), 60], snowy: [tree(W, '#28606a', '#dfeafa', '#2f7078'), 46], autumn: [leafy(['#e58a2c', '#d8622c', '#f0b03c']), 46], jungle: [leafy(['#2f8a4c', '#4aa858', '#237048'], 6.4), 70], burnt: [bare, 50], red: [tower(RED), 10], grey: [tower(GREY), 10], wire: [merge([[cyl(0.16, 0.16, 170, 6).rotateZ(Math.PI / 2), INK, null], ...[...Array(13)].map((_, i) => [new T.SphereGeometry(1.05, 10, 8), i % 2 ? W : '#ff3b3b', at((i - 6) * 9, 0, 0)])]), 1], redArch: [arched(RED), 1], greyArch: [arched(GREY), 1] };
  const COLS = [-300, -240, -190, -150, -122, -100, -84, -70, -59, -50, -42, -35, -29, -24, -19.5, -15.5, -12, -8.5, -5, -1.7, 1.7, 5, 8.5, 12, 15.5, 19.5, 24, 29, 35, 42, 50, 59, 70, 84, 100, 122, 150, 190, 240, 300];
  function make() { const g = new T.Group(), land = Kit.strip({ len: LEN, cols: COLS, rows: 34, mat: landMat, centre, base: line, height, uv: { x: 10, d: 10 }, color: paint }), P = {}; for (const k in GEO) { P[k] = Kit.props(GEO[k][0], solid, GEO[k][1]); g.add(P[k].mesh); } g.add(land.mesh); scene.add(g); return { g, land, P }; }
  function fill(c, i) {
    const d0 = i * LEN, y0 = line(d0), q = cell(Math.max(0, i)), z = stageOf(d0 + 60).p, red = z.pal === 2 || z.pal === 7 || z.pal === 4; c.g.position.set(0, y0, -d0); c.land.shape(i); for (const k in c.P) c.P[k].clear(); if (i >= 0) {
      for (const o of q.posts) c.P[o.kind === PINE ? z.grow : red ? 'red' : 'grey'].put(o.x, height(o.x, o.d) - y0 - (o.kind === PINE ? 0.3 : 2), d0 - o.d, o.spin, o.s); if (q.arch) c.P[red ? 'redArch' : 'greyArch'].put(q.arch.x, height(q.arch.x, q.arch.d) - y0, d0 - q.arch.d, -Math.atan(bend(q.arch.d)), 1); if (q.wire) c.P.wire.put(q.wire.x, q.wire.y - y0, d0 - q.wire.d); } for (const k in c.P) c.P[k].done();
  }
  const world = Kit.stream({ len: LEN, behind: 1, ahead: 7, make, fill });
  const hoops = { gold: Kit.props(new T.TorusGeometry(5, 0.28, 8, 36), new T.MeshBasicMaterial({ color: '#ffd61f' }), 20, false), done: Kit.props(new T.TorusGeometry(5, 0.2, 8, 36), new T.MeshBasicMaterial({ color: '#7ed321' }), 12, false) }; for (const k in hoops) scene.add(hoops[k].mesh);

  // ---------- the pilot ----------
  const root = new T.Group(), tilt = new T.Group(); scene.add(root); root.add(tilt); const LIME = '#7ed321';
  const R = Forge.rider(tilt, { top: LIME, legs: '#7ed320', skin: '#d99a6c', hat: '#ff5a7a', trim: '#ffd61f', shoe: INK, hand: INK, head: 'moto', sleeves: true, own: ['top', 'legs', 'hat'] });
  const wingGeo = new T.BufferGeometry(), wingPos = new Float32Array(3 * 3 * 8); wingGeo.setAttribute('position', new T.BufferAttribute(wingPos, 3)); wingGeo.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(72), 3)); Forge.wear(w => { const c = new T.Color(), at = wingGeo.attributes.color; for (let i = 0; i < 8; i++) { const stripe = i % 4 === 1; c.set(stripe ? (w.legs === '#e8e2f5' ? '#1d1438' : '#fff6e0') : w.top).multiplyScalar([0.72, 1, 1.1, 0.72][i % 4]); for (let k = 0; k < 3; k++) at.setXYZ(i * 3 + k, c.r, c.g, c.b); } at.needsUpdate = true; });
  const wing = new T.Mesh(wingGeo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); wing.castShadow = true; wing.frustumCulled = false; tilt.add(wing); { const m = new T.Mesh(box(0.36, 0.2, 0.5), new T.MeshLambertMaterial({ color: '#ff5a7a' })); m.position.set(0, 0.24, -0.24); m.castShadow = true; tilt.add(m); }
  const chute = new T.Group(); { const g = new T.SphereGeometry(3.4, 20, 8, 0, TAU, 0, 1.15), p = g.attributes.position, col = [], c = new T.Color(); for (let i = 0; i < p.count; i++) { c.set(Math.floor((Math.atan2(p.getZ(i), p.getX(i)) / TAU + 0.5) * 10) % 2 ? '#ffd61f' : '#ff5a7a'); col.push(c.r, c.g, c.b); } g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); m.position.y = 4.2; m.scale.y = 0.75; m.castShadow = true; chute.add(m); const line = new T.MeshBasicMaterial({ color: INK }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, l = new T.Mesh(cyl(0.012, 0.012, 1, 4), line); Kit.bone(l, V(0, 0.3, 0), V(Math.cos(a) * 3.05, 5.2, Math.sin(a) * 3.05)); chute.add(l); } } chute.visible = false; scene.add(chute);
  const P = { bank: 0, tuck: 0, flare: 0 };
  function pose(G, dt, clock) {
    const over = G.state === 'over' && G.rush <= 0; P.tuck = damp(P.tuck, G.dive, 7, dt); P.flare = damp(P.flare, over ? 0 : G.flare, 7, dt); const f = Math.sin(clock * 31) * 0.018 * clamp(G.v / 45, 0, 1.4), t = P.tuck, s = lerp(0.8, 0.52, t), arm = lerp(-0.12, 0.24, t);
    const hip = V(0, 0, 0.12), chest = V(0, 0.05 + P.flare * 0.05, -0.36), feet = [-1, 1].map(k => V(k * lerp(0.34, 0.14, t), -0.05 - P.flare * 0.12 + f * k, 1)), hands = [-1, 1].map(k => V(k * s, 0.02 - P.flare * 0.12 - f * k, chest.z + arm));
    R.set({ hip, chest, neck: V(0, 0.06, -0.62), hipX: V(1, 0, 0), chestX: V(1, 0, 0), feet, hands, knee: [V(-0.2, -1, 0).normalize(), V(0.2, -1, 0).normalize()], elbow: [V(-0.3, 0, 0.9).normalize(), V(0.3, 0, 0.9).normalize()], headX: 0.1, headZ: 0, footX: 1.2 });
    let n = 0; const tri = (a, b, c) => { for (const q of [a, b, c]) { wingPos[n++] = q.x; wingPos[n++] = q.y; wingPos[n++] = q.z; } }; for (const k of [0, 1]) { const e = k ? 1 : -1, sh = V(e * 0.2, 0.06, chest.z - 0.04), h = hands[k], mid = V(e * lerp(0.86, 0.36, t), -0.03 + f, 0.42), hp = V(e * 0.16, 0, 0.55); tri(sh, h, mid); tri(sh, mid, hp); tri(hp, V(0, -0.03, 0.3), feet[k]); tri(V(0, -0.03, 0.3), feet[k], V(0, -0.04 + f, 0.95)); } wingGeo.attributes.position.needsUpdate = true; wingGeo.computeVertexNormals();
  }

  // ---------- rules ----------
  function reset(G, title, from = 0) {
    seed = title ? 4 : Live.seed(); cells.clear(); const d = title ? 8840 : from + 4; Object.assign(G, { x: centre(d), d, y: 0, v: title ? 0 : 34, g: -0.35, a: Math.atan(bend(d)), steer: 0, bank: 0, dive: 0, flare: 0, roll: 0, rolling: 0, rush: 1, low: 0, away: 0, up: 0, down: 0, safe: 0, score: 0, time: 0, falls: 0, hoops: 0, skims: 0, lowest: 0, bestLow: 0, best: 0, bestName: '', streak: 0, warn: false, tip: false, passT: 0 });
    G.y = height(G.x, d) + (title ? 62 : 15); G.up = 15; world.reset(d); A.reset(); chute.visible = false;
  }
  const multi = G => Math.min(5, 1 + Math.floor(G.low / 5));
  function pts(api, n, name, cls) { const G = api.G; n = Math.round(n * multi(G)); G.score += n; api.say(`${name} +${n.toLocaleString()}`, cls); if (n > G.best) { G.best = n; G.bestName = name; } }
  const dust = G => { return ['#ffffff', '#c8dc9a', '#f0a878', '#e4ecff', '#e8d08a', '#b8e0b0', '#eafaff', '#a08890'][stageOf(G.d).p.pal]; };
  function crash(api, why) {
    const G = api.G; if (G.down > 0 || G.safe > 0 || G.won > 0) return; Object.assign(G, { down: TUNE.down, low: 0, streak: 0, shake: 1, rolling: 0, roll: 0 }); G.falls++; G.rush = Math.max(0.25, G.rush - 0.15); G.v = Math.min(G.v, 40) * 0.5; api.say(why, 'bad'); api.combo(''); api.buzz(120); fx.burst(G.x, G.y, -G.d, 46, 8, 0.9, dust(G), 6); S.tone(0, { hz: 130, to: 32, len: 0.45, vol: 0.55, type: 'sine' }); S.hiss({ len: 0.5, vol: 0.35, f: 700, type: 'bandpass' }); if (G.lives === 1) { G.rush = 0; G.down = 0; G.y += 9; } api.hurt('The parachute opened');
  }
  function step(dt, api) {
    const { G, I } = api, ix = I.x, iy = I.y, pd = G.d; I.taps.length = 0; G.time += dt; G.safe = Math.max(0, G.safe - dt); const live = G.down <= 0;
    if (!live) { G.down -= dt; G.v = damp(G.v, 9, 2, dt); G.d += G.v * dt; G.x = damp(G.x, centre(G.d), 0.8, dt); G.y = damp(G.y, height(G.x, G.d) + 0.8 + 3 * Math.abs(Math.sin(G.down * 4)) * G.down, 14, dt); if (G.down <= 0) { let x = centre(G.d); G.down = 0; for (const q of [0, 8, -8, 14, -14]) if (clear(centre(G.d + 40) + q, G.d + 40)) { x = centre(G.d) + q; break; } Object.assign(G, { x, y: height(x, G.d) + 19, v: 36, g: -0.4, a: Math.atan(bend(G.d)), safe: 1.8 }); fx.burst(G.x, G.y, -G.d, 16, 4, 0.7, W, 0); } }
    else {
      G.steer = damp(G.steer, ix, 8, dt); G.dive = damp(G.dive, Math.max(0, iy), 7, dt); G.flare = damp(G.flare, Math.max(0, -iy), 7, dt); const lift = clamp((G.v - 25) / 15, 0, 1), goal = iy > 0 ? -0.47 - 0.45 * iy : -0.47 + lerp(-0.2, 0.62, lift) * -iy; G.g = damp(G.g, goal, 2.8, dt);
      G.v = clamp(G.v + (-TUNE.pull * Math.sin(G.g) - TUNE.drag * G.v * G.v) * dt, 16, 82); G.a = clamp(G.a + G.steer * TUNE.turn * dt, -1.1, 1.1); G.bank = damp(G.bank, G.steer * 0.95, 7, dt);
      if (I.take() && !G.rolling) { G.rolling = Math.abs(ix) > 0.2 ? Math.sign(ix) : G.steer >= 0 ? 1 : -1; G.roll = 0; S.hiss({ len: 0.4, vol: 0.2, f: 2200, type: 'bandpass' }); }
      if (G.rolling) { G.roll += dt / 0.6; G.x += G.rolling * 13 * Math.sin(Math.min(1, G.roll) * Math.PI) * dt; if (G.roll >= 1) { if (G.up < 12) { G.rush = Math.min(1, G.rush + 0.05); pts(api, 160, 'Low roll'); } G.rolling = 0; G.roll = 0; } }
      const f = Math.cos(G.g) * G.v; G.x += Math.sin(G.a) * f * dt; G.d += Math.cos(G.a) * f * dt; G.y += Math.sin(G.g) * G.v * dt; const c = centre(G.d); if (Math.abs(G.x - c) > 150) G.x = c + Math.sign(G.x - c) * 150;
    }
    const h = height(G.x, G.d); G.up = Math.max(0, G.y - h); const side = Math.max(height(G.x - 4, G.d), height(G.x + 4, G.d)); let prox = Math.max(0, Math.min(G.up, G.y - side + 1.5));
    if (live) {
      // The ground: a shallow touch skims, anything else is a crash
      if (G.y < h + 0.75) { const sl = Math.atan((height(G.x, G.d + 2) - height(G.x, G.d - 2)) / 4), cross = Math.abs(height(G.x + 1.5, G.d) - height(G.x - 1.5, G.d)) / 3, hit = (sl - G.g) * G.v; if (G.safe > 0 || (hit < TUNE.skim && cross < 1.1)) { G.y = h + 0.8; G.g = sl + 0.1; G.v *= 0.94; if (G.safe <= 0 && G.time - G.passT > 0.8) { G.passT = G.time; G.skims++; pts(api, 260, 'Skimmed it', 'big'); G.rush = Math.min(1, G.rush + 0.06); G.shake = 0.5; fx.burst(G.x, G.y, -G.d, 18, 5, 0.7, dust(G), 5); S.hiss({ len: 0.25, vol: 0.3, f: 900, type: 'bandpass' }); api.buzz(25); } } else crash(api, 'Hit the ground'); }
      const i = Math.floor(G.d / LEN); for (const j of [i, i - 1]) { if (j < 0) continue; const q = cell(j);
        for (const o of q.posts) if (o.d > pd - 6 && o.d < G.d + 6) { const e = Math.hypot(G.x - o.x, G.d - o.d), rel = G.y - height(o.x, o.d), taper = o.kind === PINE ? clamp(1.15 - rel / o.h, 0.15, 1) : 1; if (rel > o.h + 0.4) continue; if (e < o.r * taper + 0.55) { crash(api, o.kind === PINE ? 'Tree' : 'Rock tower'); break; } prox = Math.min(prox, e - o.r); if (pd <= o.d && G.d > o.d && e < o.r + 2.6 && G.safe <= 0) { G.rush = Math.min(1, G.rush + 0.05); pts(api, 130, 'Close'); S.tone(0, { hz: 900, to: 1600, len: 0.12, vol: 0.08, type: 'sine' }); } }
        if (q.arch && pd <= q.arch.d && G.d > q.arch.d) { const o = q.arch, dx = Math.abs(G.x - o.x), rel = G.y - height(o.x, o.d), roof = 13.6 * Math.sqrt(Math.max(0, 1 - (dx / 9.4) ** 2)); if (dx < 9.4 && rel < roof) { o.done = true; G.rush = Math.min(1, G.rush + 0.15); pts(api, 400, 'Through the arch', 'big'); S.tone(76, { vol: 0.16 }); S.tone(83, { t: 0.07, vol: 0.16, len: 0.4 }); } else if (dx < 16.5 && rel < 20.5) crash(api, 'Hit the arch'); }
        if (q.wire && pd <= q.wire.d && G.d > q.wire.d) { const e = Math.abs(G.y - q.wire.y); if (e < 1.5) crash(api, 'Hit the cable'); else if (G.y < q.wire.y && e < 14) { G.rush = Math.min(1, G.rush + 0.12); pts(api, 300, 'Under the cable', 'big'); S.tone(79, { vol: 0.15 }); } }
        if (G.state !== 'play') return;
        for (const o of q.hoops) if (!o.done && G.d >= o.d) { if (Math.hypot(G.x - o.x, G.y - o.y) < o.r + 0.4 && G.down <= 0) { o.done = 1; G.hoops++; G.streak++; G.rush = Math.min(1, G.rush + 0.06); const n = 60 + 10 * Math.min(8, G.streak); pts(api, n, 'Hoop'); S.tone(72 + Math.min(12, G.streak) * 2, { len: 0.2, vol: 0.14 }); api.buzz(10); } else { o.done = 2; G.streak = 0; } } }
    }
    if (G.down <= 0) {
      const near = clamp(1 - (prox - 1.5) / TUNE.near, 0, 1); G.rush = clamp(G.rush + (near * TUNE.fill - trek.ramp(G.d, ...TUNE.drain) * lerp(0.4, 1, smooth(0, 16, G.time))) * dt, 0, 1); if (near > 0.3) { G.low += dt; G.away = 0; } else if ((G.away += dt) > 1) G.low = Math.max(0, G.low - dt * 4);
      G.lowest = near > 0.3 ? G.lowest + dt : 0; G.bestLow = Math.max(G.bestLow, G.lowest); G.score += ((G.d - pd) * TUNE.scale + near * near * G.v * 1.3 * dt) * multi(G); api.combo(G.up < 16 ? `${Math.max(1, Math.round(G.up))} m up` : '');
      if (G.rush < 0.25 && !G.warn) { G.warn = true; api.say('Get closer to the ground', 'hint'); } if (G.rush > 0.45) G.warn = false; trail(G, near, dt);
    }
    if (!G.tip && G.time > 5) { G.tip = true; api.say(Kit.coarse ? 'Drag up to dive, down to climb' : 'Press ↑ to dive and ↓ to pull up', 'hint'); }
    if (G.rush <= 0 && G.down <= 0) { S.tone(57, { len: 0.7, vol: 0.2 }); S.tone(50, { t: 0.2, len: 0.9, vol: 0.2 }); S.hiss({ len: 0.7, vol: 0.4, f: 700, type: 'lowpass' }); G.y = Math.max(G.y, h + 9); api.finish('The parachute opened', stats(G), `${Math.round(G.d)} m`); }
  }
  const stats = G => [['Distance', Math.round(G.d).toLocaleString() + ' m'], ['Hoops', G.hoops], ['Longest low flight', G.bestLow.toFixed(1) + ' s'], ['Best move', G.best ? `${G.bestName}, ${G.best.toLocaleString()}` : 'None yet']];
  const clear = (x, d) => [0, 1].every(j => cell(Math.max(0, Math.floor(d / LEN) + j)).posts.every(o => Math.abs(o.d - d) > 45 || Math.abs(o.x - x) > o.r + 4));
  function trail(G, near, dt) {
    if (Math.random() < dt * 55) fx.puff(G.x + rnd(0.2), G.y - 0.1, -G.d + 1.4, rnd(0.4), rnd(0.4), G.v ? -G.v * 0.3 : 9, 0.5, 0.9, LIME, 0, 2.4);
    if (G.up < 6 && Math.random() < dt * 120 * (1 - G.up / 6)) { const x = G.x + rnd(1.5); fx.puff(x, height(x, G.d - 2) + 0.2, -G.d + 2, rnd(3), 2 + Math.random() * 4, -G.v * 0.3, 0.6 + Math.random() * 0.8, 0.8, dust(G), 4, 1.6); }
    if (near > 0.1 && Math.random() < dt * 40) { const a = Math.random() * TAU, r = 3 + Math.random() * 5; fx.puff(G.x + Math.cos(a) * r, G.y + Math.abs(Math.sin(a)) * r * 0.7, -G.d - 18, 0, 0, 14, 0.09, 0.5, W, 0, 0); }
  }

  // ---------- drawing ----------
  const p1 = V(), p2 = V(), lamp = new T.SpotLight('#ffe9b0', 0, 130, 0.6, 0.8, 0.9); scene.add(lamp, lamp.target);
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title', over = G.state === 'over', tall = C.tall; world.update(G.d); A.set(G.d);
    for (const k in hoops) hoops[k].clear(); const i0 = Math.max(0, Math.floor(G.d / LEN)); for (let i = i0; i < i0 + 7; i++) for (const o of cell(i).hoops) if (o.done !== 2) hoops[o.done ? 'done' : 'gold'].put(o.x, o.y, -o.d, -Math.atan(bend(o.d)), o.done ? 1 : 1 + 0.03 * Math.sin(clock * 4 + o.d)); for (const k in hoops) hoops[k].done();
    const open = over && G.rush <= 0 ? smooth(0, 0.7, G.overT) : 0, t = G.down > 0 ? 1 - G.down / TUNE.down : 0, float = over ? G.overT : 0, gx = G.x + Math.sin(G.a) * 9 * (1 - Math.exp(-float)), gd = G.d + 14 * (1 - Math.exp(-float * 0.9)), gy = over ? Math.max(height(gx, gd) + 1.2, G.y - float * 2.2) : G.y + (title ? Math.sin(clock * 1.1) * 0.25 : 0);
    root.position.set(gx, gy, -gd); root.rotation.y = -(title ? 0.35 : G.a); const roll = G.rolling ? smooth(0, 1, G.roll) * TAU * G.rolling : 0; tilt.rotation.set((title ? 0.05 : G.g * 0.75 + 0.12) * (1 - open) + open * 1.25 + t * TAU * 1.5, 0, -(title ? 0.62 + Math.sin(clock * 0.8) * 0.14 : G.bank) * (1 - open) - roll, 'YXZ'); pose(G, dt, clock); root.visible = !(G.safe > 0 && Math.floor(clock * 14) % 2 && G.state === 'play');
    chute.visible = open > 0.02; if (chute.visible) { chute.position.set(gx, gy + 0.2, -gd); chute.scale.set(open, 0.4 + 0.6 * open, open); chute.rotation.z = Math.sin(clock * 1.4) * 0.07; }
    lamp.intensity = 260 * smooth(0.25, 0.9, A.now.night); lamp.position.set(gx, gy + 0.5, -gd - 1); lamp.target.position.set(gx + Math.sin(G.a) * 30, gy - 16, -gd - 30);
    const fast = clamp((G.v - 25) / 45, 0, 1);
    if (title) { if (dt > 0) trail(G, 0, dt); const s = calm ? 0 : Math.sin(clock * 0.3) * 0.35; const w = tall ? 0 : 1; C.aim(p1.set(gx + 2.6, gy + 0.55 + s * 0.4, -gd - 2.4 + s), p2.set(gx + 0.75 * w, gy + (tall ? 0.8 : 0.1), -gd + 0.8 * w), tall ? 66 : 54, dt, [99, 99, 99]); }
    else if (over) C.aim(p1.set(gx + 5, Math.max(gy + 3.2, height(gx + 5, gd - 13) + 3), -gd + 13), p2.set(gx, gy + 2.2, -gd), 60, dt, [2.4, 2.4, 2.4], 0, clock);
    else { const back = lerp(6.4, 7.4, fast), k = Math.sin(G.a), up = -Math.sin(G.g) * back * 0.72; p1.set(gx - k * back * 0.8, gy + 2 + up, -gd + back); p1.y = Math.max(p1.y, height(p1.x, gd - back) + 1.6); p2.set(gx + k * 12, gy + 0.9 + Math.sin(G.g) * 11, -gd - 14); C.aim(p1, p2, lerp(64, calm ? 66 : 88, fast), dt, [9, 11, 60], calm ? 0 : -G.bank * 0.16, clock); }
    for (const m of [far, nearer]) m.position.set(C.cam.position.x, line(G.d), C.cam.position.z); A.follow(C.cam, gx, gy - 6, -gd - 26, clock);
  }

  const S = Kit.sound({
    layers: { wind: ['bandpass', 700, 0.5], flap: ['bandpass', 190, 1.4], rush: ['highpass', 3200, 0.5] },
    music: { bpm: 138, chords: [[40, 47, 52, 55, 59], [36, 43, 48, 52, 55], [43, 50, 55, 59, 62], [38, 45, 50, 54, 57]], bass: 'x.x.xx.xx.x.xx.o', bassType: 'sawtooth', arp: '0.4.2.3.4.2.3.1.', lead: 'sawtooth', arpVol: 0.032, ring: 0.26, up: 24, kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', melody: { on: 'x...x...x.x.x...', notes: [76, 79, 83, 81, 79, 74, 76, 71] } }
  });
  const letters = {
    every: 2.2, size: 2.4, place(d) { let x = centre(d); for (let t = 0; t < 10; t++) { x = centre(d) + rnd(14); if (clear(x, d)) break; } return { x, y: height(x, d) + 5 }; }, pos: (o, out) => out.set(o.x, o.y, -o.d), me: G => ({ x: G.x, y: G.y - 0.9 }), perk(G) { G.rush = 1; G.low += 5; return 'Full rush'; }
  };
  const live = { pack: () => ({}), unpack() { /* everything comes from the seed and the plain numbers */ }, after(G, was, dt) { if (G.down <= 0) trail(G, clamp(1 - G.up / 14, 0, 1), dt); if (G.down > 0 && !(was.down > 0)) fx.burst(G.x, G.y, -G.d, 46, 8, 0.9, dust(G), 6); const i = Math.floor(G.d / LEN); if (i >= 0) for (const o of cell(i).hoops) if (!o.done && G.d >= o.d) o.done = Math.hypot(G.x - o.x, G.y - o.y) < o.r + 0.8 ? 1 : 2; } };
  const run = Kit.run({
    letters, live,
    id: 'wing', carry: { lead: 4, keys: 'rush hoops skims lowest bestLow low streak' }, trek, stats, stage(G) { G.rush = 1; }, coast(G) { G.rush = G.won > 6.4 ? 0 : 1; }, scene, fx, sound: S, reset, step, draw, meter: 'Rush', play: 'Jump', again: 'Jump again', action: 'Roll',
    blurb: 'Fly as low as you dare. Skimming the mountain keeps the rush up, and when it runs out, the parachute opens. Every crash costs a life.',
    keys: [['← →', 'Bank left and right'], ['↑', 'Dive and gain speed'], ['↓', 'Pull up, while you have the speed'], ['Space', 'Barrel roll']], touch: 'Drag sideways to bank, up to dive and down to pull up. Tap Roll for a barrel roll.',
    intro: ['Stay close to the ground and fly through the hoops', 'Stay close to the ground and fly through the hoops'],
    hud: G => ({ mult: 'x' + multi(G), hot: multi(G) > 1, speed: G.v, right: Math.round(G.d).toLocaleString() + ' m', meter: Math.ceil(G.rush * 100) + '%', fill: G.rush, near: G.rush < 0.25 }),
    hear: (s, G) => { const on = G.state === 'play', v = clamp(G.v / 75, 0, 1), n = clamp(1 - G.up / 16, 0, 1); s.set('wind', on ? 0.06 + v * v * 0.34 : 0.05, 320 + v * 1100); s.set('flap', on ? 0.05 + v * 0.16 + G.flare * 0.1 : 0.02, 150 + v * 130); s.set('rush', on ? n * v * 0.12 : 0); s.update(on, multi(G) / 5); }
  });
  return Kit.expose(run, { TUNE, height, cell, centre, line, multi });
})();
