/* Hill Bomb: a skateboard, a very steep city and a clock. Tricks chain into combos; combos buy time.
   The street follows real ones from js/courses.js: hills of San Francisco, then the roads down Mount Washington and Pikes Peak.
   x is measured from the middle of the street; the street itself winds, so drawing adds mid(d). */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, merge, at, box, cyl, canvas } = Kit;
  const LEN = 120, FLAT = 26, GRADE = 0.27, ROAD = 6.5, WALK = 10.4, CURB = 0.14, LANE = 2.9;
  const TUNE = { gravity: 19, ollie: 6.5, top: 21, tuck: 27, pull: 6.2, push: 5, clock: 36, gain: [8.2, 6.7, 5.7], down: 1.25, comboHold: 1.25, turn: [2.4, 1.7], scale: 1.6 };
  const scene = new T.Scene(), fx = Kit.particles(scene, 700);

  // ---------- the hill ----------
  // The long flats and most of the one climb are left out.
  const way = Course.make(Course.trim(Courses.hills, [[0, 10], [142, 155], [200, 215]]), { grade: g => clamp(0.055 + g * 1.3, -0.07, 0.33), head: 0.42, gain: 0.85, leak: 0.84, tilt: () => 0.5, fade: 5 });
  const LAP = Math.floor(way.len / LEN), mid = way.centre, turnAt = d => -Math.atan(way.bend(d)), WX = G => G.x + mid(G.d), wrap = i => ((i % LAP) + LAP) % LAP;
  // Ten districts of 22 blocks. areas: what the blocks look like, in order; cross: how many have a cross street; g: colour of the open ground; cars: how many drive about; rocks: fallen stones on the road; grip: how well the wheels hold
  const PER = 22, trek = Trek.make('skate', { lives: 5, unit: 'hill', side: d => mid(d), alt: d => street(d), place: d => ({ x: mid(d), y: street(d), z: -d, ry: turnAt(d), w: 14.4, h: 8.2 }), stages: [
    ['Lookout Road', 4, '', { areas: ['top', 'hill', 'hill'], cross: 0, g: 0, cars: 3, rocks: 0, grip: 1 }],
    ['Garden Terrace', 0, '', { areas: ['terrace', 'terrace', 'crest'], cross: 0.35, g: 0, cars: 5, rocks: 0, grip: 1 }],
    ['Market Street', 0, '', { areas: ['shops'], cross: 0.6, g: 0, cars: 7, rocks: 0, grip: 1 }],
    ['Cedar Pass', 7, '', { areas: ['hill', 'top', 'hill'], cross: 0, g: 3, cars: 6, rocks: 0.35, grip: 1 }],
    ['The Big Drop', 1, '', { areas: ['crest', 'steep', 'steep'], cross: 0.45, g: 1, cars: 9, rocks: 0, grip: 1 }],
    ['Foggy Wharf', 5, 'fog 0.8', { areas: ['steep', 'bay', 'bay'], cross: 0.5, g: 0, cars: 9, rocks: 0, grip: 0.95 }],
    ['Rain Quarter', 6, 'rain 1', { areas: ['terrace', 'shops', 'shops'], cross: 0.7, g: 0, cars: 10, rocks: 0, grip: 0.8 }],
    ['Summit Road', 8, 'snow 0.8', { areas: ['top', 'hill', 'hill'], cross: 0, g: 2, cars: 9, rocks: 0.6, grip: 0.86 }],
    ['Downtown', 3, '', { areas: ['tower'], cross: 0.75, g: 0, cars: 13, rocks: 0, grip: 1 }],
    ['Harbour Run', 1, '', { areas: ['tower', 'steep', 'bay'], cross: 0.8, g: 1, cars: 15, rocks: 0, grip: 1 }]
  ].map(s => [LEN * PER, ...s]) }), zoneOf = i => trek.stages[clamp(Math.floor(i / PER), 0, 9)].p, gripAt = trek.track('grip');
  // Parts of town, by block. Windy blocks have no cross street.
  const AREA = i => { const a = zoneOf(i).areas; return a[Math.min(a.length - 1, Math.floor((((i % PER) + PER) % PER) / PER * a.length))]; };
  const windy = [...Array(400)].map((_, i) => { const a = AREA(i); return a === 'top' || a === 'hill' || rng(i * 7919 + 13)() >= zoneOf(i).cross; }), wind = i => windy[clamp(i, 0, 399)];
  // Height along one lap: real slopes, levelled out at each cross street
  const TN = 480, table = new Float64Array(TN * LAP + 1), secs = [];
  const level = (i, t) => wind(i) ? 1 : smooth(FLAT, FLAT + 4.5, t) * (1 - smooth(LEN - 8, LEN, t));
  for (let i = 0; i < LAP; i++) { let s = 0; for (let k = 0; k < TN; k++) { const t = (k + 0.5) * LEN / TN, g = way.grade(i * LEN + t) * level(i, t); table[i * TN + k + 1] = table[i * TN + k] - g * LEN / TN; s += LEN / TN / clamp(13 + g * 42, 11, 25); } secs.push(s); }
  const DROP = -table[TN * LAP];
  function street(d) {
    const l = Math.floor(d / LEN / LAP), f = (d / LEN - l * LAP) * TN, k = Math.min(TN * LAP - 1, Math.floor(f));
    return -l * DROP + lerp(table[k], table[k + 1], f - k);
  }
  const steep = d => street(d - 0.5) - street(d + 0.5);
  const inCross = d => { const i = Math.floor(d / LEN), t = d - i * LEN; return t < FLAT - 1 && t > 2 && !wind(i); };
  const flat = (x, d) => street(d) + (Math.abs(x) > ROAD && !inCross(d) ? CURB : 0);

  // ---------- what is on each block ----------
  let seed = 1; const blocks = new Map();
  const CAR = ['#ffffff', '#ffcf3f', '#4cc3ff', '#ff6b5e', '#8ee08a', '#b79bff', '#ff9ec4'];
  function block(i) {
    let b = blocks.get(i); if (b) return b;
    const r = rng(seed * 7919 + (i + 9) * 131), d0 = i * LEN, hard = trek.t(d0), z = zoneOf(i); b = { i, rails: [], kicks: [], obs: [], cross: null };
    const pick = a => a[Math.floor(r() * a.length)], ob = (kind, x, t, w, l, h, o) => b.obs.push({ kind, x, d: d0 + t, w, l, h, ...o });
    const spots = (i ? [42, 68, 94] : [56, 82, 104]).map(t => t + (r() - 0.5) * 6), busy = [];
    spots.forEach((t, k) => {
      const q = i === 0 ? ['rail', 'kick', 'rail'][k] : pick(['rail', 'rail', 'ledge', 'kick', 'kick', hard > 0.12 ? 'works' : 'rail', hard > 0.5 ? 'works' : 'ledge']);
      if (q === 'rail' || q === 'ledge') {
        const x = i === 0 ? 0 : pick([-8.4, 8.4, 0, 0]), l = q === 'rail' ? 15 + r() * 8 : 11 + r() * 5;
        b.rails.push({ kind: q, x, a: d0 + t - l / 2, b: d0 + t + l / 2, h: 0.55, w: q === 'rail' ? 0.1 : 0.9 }); busy.push([x, t, l / 2 + 7]);
      } else if (q === 'kick') {
        const x = pick([0, 0, -5, 5]); b.kicks.push({ x, a: d0 + t, l: 3.4, h: 1, w: 2.6 }); busy.push([x, t + 8, 18]);
      } else {
        const s = pick([-1, 1]), x = hard > 0.4 && r() < 0.4 ? s * 1.6 : s * 5; ob('barrier', x, t, 2.4, 0.5, 1); for (let n = 1; n < 5; n++) ob('cone', x - s * 1.2, t - n * 2.2, 0.4, 0.4, 0.55, { soft: true }); busy.push([x, t - 4, 12]);
      }
    });
    const free = (x, t, pad) => !busy.some(([bx, bt, l]) => Math.abs(bx - x) < 2.8 && Math.abs(bt - t) < l + pad);
    if (i >= 2 && !wind(i) && r() < 0.35 + hard * 0.6) b.cross = { dir: pick([-1, 1]), phase: r() * 60, v: 8 + hard * 4, color: pick(CAR) };
    if (i > 0 && d0 < trek.len && r() < z.rocks) { const t = 34 + r() * 78, x = rnd(ROAD - 1.4); if (free(x, t, 5)) ob('rocka', x, t, 1.5, 1.4, 0.95, { spin: r() * 6 }); }
    if (i >= 0) for (const s of [-1, 1]) {
      for (let t = 36; t < 112; t += 7.5) if (r() < (AREA(i) === 'top' ? 0.1 : AREA(i) === 'hill' ? 0.16 : 0.34 + hard * 0.12) && free(s * 5.35, t, 3)) { const q = r(), van = q < 0.2; ob(van ? 'van' : q < 0.55 ? 'hatch' : 'car', s * 5.35, t, 1.9, van ? 5 : 4.3, van ? 2.3 : 1.45, { color: pick(CAR), dir: s }); }
      for (let t = 33; t < 116; t += 20.5) if (free(s * 7.3, t, 1)) { const kind = r() < 0.6 ? (/bay|tower/.test(AREA(i)) ? 'palm' : z.g === 2 ? 'spruce' : 'tree') : 'lamp'; ob(kind, s * 7.3, t, 0.4, 0.4, 5, { s: 0.85 + r() * 0.35, spin: r() * 6 }); }
      for (let n = 0; n < 2; n++) { const t = 34 + r() * 78, x = s * (9.4 + r() * 0.5); if (free(x, t, 2)) ob(pick(['bin', 'hydrant', 'bench']), x, t, 0.6, 0.6, 0.95, { face: s }); }
      if (!wind(i) && !b.cross) for (const t of [6, 13.5, 21]) ob('planter', s * 11.3, t, 0.9, 2, 1.2, { edge: true });
    }
    blocks.set(i, b); return b;
  }
  const near = d => [block(Math.floor(d / LEN)), block(Math.floor(d / LEN) - 1)];
  function kickAt(x, d) { for (const k of block(Math.floor(d / LEN)).kicks) if (d >= k.a && d <= k.a + k.l && Math.abs(x - k.x) < k.w / 2 + 0.15) return k; return null; }
  function ground(x, d) { const k = kickAt(x, d); return flat(x, d) + (k ? k.h * Math.pow((d - k.a) / k.l, 1.5) : 0); }

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [0.66, 0.5, -0.42], trek, fogNear: 130, fogFar: 560, shadow: 48, sunSize: 0.9965,
    zones: [
      { name: 'Late afternoon', top: '#2f8fe0', hor: '#ffe3b8', fog: '#ffdcb8', glow: '#fff3c4', cloud: '#fff8ee', sun: '#ffe2b0', sunI: 3, amb: '#a9cfff', low: '#ffd9c0', ambI: 1.7, city: '#c79ac4', glass: '#5b7fae', night: 0, bay: '#5fa8dc' },
      { name: 'Sunset', top: '#5a57c8', hor: '#ff9d6e', fog: '#ff9f86', glow: '#ffdf8a', cloud: '#ffb59a', sun: '#ff9a5c', sunI: 2.9, amb: '#a68cf5', low: '#ffb3a0', ambI: 1.5, city: '#a45a94', glass: '#ffb45e', night: 0.05, bay: '#c07aa8' },
      { name: 'Dusk', top: '#251c66', hor: '#d9578f', fog: '#9b4a8e', glow: '#ff9a9a', cloud: '#7d4aa0', sun: '#e07ab0', sunI: 1.7, amb: '#7a68e8', low: '#c06aa8', ambI: 1.5, city: '#4b2a74', glass: '#ffc861', night: 0.5, bay: '#5a3f9a' },
      { name: 'City lights', top: '#0a0b33', hor: '#2c3f94', fog: '#27306f', glow: '#c9d8ff', cloud: '#2b2f72', sun: '#a9b8ff', sunI: 1.3, amb: '#5a68d8', low: '#6a5ab8', ambI: 1.5, city: '#181a4e', glass: '#ffd86b', night: 1, bay: '#1b2766' },
      { name: 'Morning', top: '#2486dc', hor: '#d4f0f8', fog: '#d8ecf4', glow: '#fffbe6', cloud: '#ffffff', sun: '#fff4da', sunI: 3.1, amb: '#a8d2ff', low: '#e4e0d0', ambI: 1.7, city: '#9cb8dc', glass: '#6a94c0', night: 0, bay: '#4aa4dc' },
      { name: 'Sea fog', top: '#8fa4c0', hor: '#e6e6e8', fog: '#dcdfe4', glow: '#fffaf0', cloud: '#f4f4f6', sun: '#fff2e0', sunI: 2, amb: '#c4d0e4', low: '#d4ccd0', ambI: 1.8, city: '#b4bccc', glass: '#ffe0a0', night: 0.1, bay: '#8fa8bc' },
      { name: 'Downpour', top: '#2f3a5e', hor: '#8a90ac', fog: '#767c9a', glow: '#e4e8f8', cloud: '#4c5680', sun: '#c8d0ec', sunI: 1.7, amb: '#8c98cc', low: '#8a7c98', ambI: 1.7, city: '#4a5078', glass: '#ffd27a', night: 0.4, bay: '#4c6284' },
      { name: 'High country', top: '#1f78d4', hor: '#ffe9c8', fog: '#f4e2cc', glow: '#fff8dc', cloud: '#fffaf2', sun: '#ffeabc', sunI: 3.1, amb: '#a4ccff', low: '#e4d0a8', ambI: 1.6, city: '#a8b0cc', glass: '#6a8cb4', night: 0, bay: '#5a9ccc' },
      { name: 'Snow light', top: '#5f86c4', hor: '#e2ecf6', fog: '#d6e2f0', glow: '#ffffff', cloud: '#eef4fa', sun: '#f2f2ee', sunI: 2.2, amb: '#b4ccf0', low: '#ccd4e4', ambI: 1.8, city: '#98a8c8', glass: '#ffe2a4', night: 0.1, bay: '#7f9cbc' }
    ]
  });
  const skyline = rng(77), steps = [...Array(150)].map(() => 0.18 + skyline() * 0.35 + (skyline() < 0.14 ? 0.45 : 0));
  const city = Kit.backdrop(scene, A, { radius: 1100, base: -96, height: 300, n: 900, color: 'city', haze: 0.72, ridge: a => steps[Math.floor(a / TAU * 150) % 150] });

  // The bay below town and its red bridge. Like the skyline they travel with the camera.
  const bay = new T.Mesh(new T.RingGeometry(260, 1090, 72, 1), new T.ShaderMaterial({
    depthWrite: false, uniforms: { c: { value: A.now.bay }, fog: { value: A.now.fog }, time: { value: 0 } },
    vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 c,fog; uniform float time; ${Kit.NOISE} void main(){ float r=length(v.xy), w=vn(v.xy*vec2(.02,.09)+time*.12); vec3 k=c*(.86+.24*w)+step(.93,vn(v.xy*vec2(.05,.22)+time*.3))*.12; gl_FragColor=vec4(mix(fog,k,smoothstep(300.,560.,r)*.85),1.);
      #include <colorspace_fragment>
    }` }));
  bay.rotation.x = -Math.PI / 2; bay.renderOrder = -2.5; bay.frustumCulled = false; scene.add(bay);
  const bridgeMat = new T.MeshBasicMaterial({ color: '#e5301c', fog: false, depthWrite: false }), bridge = new T.Mesh(Forge.geo('bridge'), bridgeMat), RED = new T.Color('#e8432c'); bridge.scale.setScalar(150); bridge.renderOrder = -1.5; bridge.frustumCulled = false; scene.add(bridge);

  const makeRoad = winding => canvas(768, 3840, (g, W, H) => {
    const S = 32, X = x => W / 2 + x * S, Y = t => H - t * S, r = rng(3), rect = (x, t, w, l, c) => { g.fillStyle = c; g.fillRect(X(x), Y(t + l), w * S, l * S); };
    rect(-12, 0, 24, LEN, '#dccdd2');                                              // pavement
    for (let t = 0; t < LEN; t += 2) for (const x of [-12, 6.5]) rect(x, t, 5.5, 0.06, 'rgba(90,60,100,.25)');
    for (const x of [-9.5, 9.5]) rect(x, 0, 0.05, LEN, 'rgba(90,60,100,.22)');
    rect(-ROAD, 0, ROAD * 2, LEN, '#77708c'); if (!winding) rect(-12, 2, 24, FLAT - 3, '#77708c'); // road and cross street
    for (let n = 0; n < 2600; n++) { const x = -12 + r() * 24, t = r() * LEN; if (Math.abs(x) < ROAD || (!winding && t > 2 && t < FLAT - 1)) rect(x, t, 0.05 + r() * 0.12, 0.05 + r() * 0.2, r() < 0.5 ? 'rgba(40,25,60,.16)' : 'rgba(255,255,255,.1)'); }
    for (let n = 0; n < 16; n++) rect(-5.5 + r() * 9, 28 + r() * 84, 1 + r() * 2.4, 1.2 + r() * 4, 'rgba(50,35,70,.22)');
    if (winding) { // double line down the middle, edge lines, tar seams
      for (const x of [-0.17, 0.07]) rect(x, 0, 0.1, LEN, '#ffc83d'); for (const s of [-1, 1]) { rect(s * ROAD - 0.16, 0, 0.32, LEN, '#f3e9e4'); rect(s * 4.15 - 0.05, 0, 0.1, LEN, 'rgba(255,255,255,.75)'); }
      for (let n = 0; n < 26; n++) { let x = -5 + r() * 10, t = r() * LEN; g.strokeStyle = 'rgba(45,32,66,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(x), Y(t)); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 1.2; t += r() * 1.6; g.lineTo(X(x), Y(t)); } g.stroke(); }
      return;
    }
    for (const s of [-1, 1]) { rect(s * ROAD - 0.16, FLAT - 1, 0.32, LEN - FLAT + 3, '#f3e9e4'); rect(s * ROAD - 0.16, 0, 0.32, 2, '#f3e9e4'); for (let t = 33; t < 114; t += 7.5) rect(s > 0 ? 4.3 : -6.3, t, 2, 0.1, 'rgba(255,255,255,.6)'); }
    for (const x of [-0.16, 0.08]) rect(x, FLAT + 2, 0.1, LEN - FLAT - 6, '#ffc83d');
    for (const t0 of [2.6, FLAT - 5]) for (let x = -5.9; x < 5.8; x += 1.3) rect(x, t0, 0.75, 3, '#fff8f0'); // crossings
    rect(0.4, LEN - 3.2, 5.8, 0.4, '#fff8f0'); rect(-6.2, FLAT + 1.4, 5.8, 0.4, '#fff8f0');
    for (const t of [48, 87]) { g.fillStyle = '#4e4766'; g.beginPath(); g.arc(X(1.4), Y(t), 0.42 * S, 0, 7); g.fill(); g.strokeStyle = '#a49dba'; g.lineWidth = 3; g.stroke(); }
  }, true);
  const roadMats = [false, true].map(w => { const map = makeRoad(w); map.offset.x = 0.5; return new T.MeshStandardMaterial({ map, roughness: 0.92, vertexColors: true }); });
  const lotMat = Kit.meadow(new T.MeshLambertMaterial({ vertexColors: true })), solid = Forge.solid;
  const glassMat = new T.MeshBasicMaterial({ color: '#fff' });

  // Houses come as a tinted shell plus separate glass, so windows can light up after dark. All were made in Forma.
  const W = '#ffffff', HOUSES = ['lady', 'flats', 'shop', 'cube', 'mansion', 'pier', 'high', 'block'];
  // Downtown towers: a shell with ledges, and bands of glass that light up at night
  const gr = rng(71), paneMat = new T.MeshBasicMaterial({ vertexColors: true }); paneMat.color = glassMat.color;
  const tower = (w, h, crown) => { const f = [], g = []; for (let y = 5; y < h - 2; y += 3.4) { f.push([box(w + 0.35, 0.28, w + 0.35), '#f4ecf4', at(0, y - 0.6, 0)]); for (let k = -1; k < 2; k++) for (const e of [0, 1]) { const q = (w - 1.2) / 3, on = gr(), c = on < 0.42 ? '#3a4a78' : on < 0.72 ? '#ffffff' : on < 0.86 ? '#d4e4ff' : '#ffd0b0'; g.push([e ? box(w + 0.12, 2, q - 0.35) : box(q - 0.35, 2, w + 0.12), c, e ? at(0, y + 1, k * q) : at(k * q, y + 1, 0)]); } }
    f.push([box(w, h, w), W, at(0, h / 2, 0)], [box(w + 0.9, 0.4, w + 0.9), '#33294f', at(0, 3.7, 0)], [box(w * 0.62, 3, w * 0.62), '#e8dfee', at(0, h + 1.5, 0)]); if (crown) f.push([box(w * 0.36, 4, w * 0.36), W, at(0, h + 5, 0)], [cyl(0.08, 0.2, 9, 6), '#33294f', at(0, h + 11, 0)]); g.push([box(w + 0.1, 2.7, w - 0.9), W, at(0, 1.9, 0)], [box(w - 0.9, 2.7, w + 0.1), W, at(0, 1.9, 0)]); return [merge(f), merge(g)]; };
  const TOWERS = { high: tower(8.6, 46, true), block: tower(8.8, 25, false) }, neonMat = new T.MeshBasicMaterial({ color: '#fff' }), NEON = ['#ff4fa3', '#4cf0ff', '#ffd61f', '#8cff6a', '#ff6a3c', '#b07aff'].map(c => new T.Color(c));
  const shellOf = (k, n) => TOWERS[k] ? Kit.props(TOWERS[k][0], solid, n) : Forge.props(k, null, n), glassOf = (k, n) => TOWERS[k] ? Kit.props(TOWERS[k][1], paneMat, n, false) : Forge.props(k + 'glass', glassMat, n, false);
  const PAINT = ['#ffb3a7', '#ffe08a', '#9fe0d0', '#a8c9ff', '#f7b7dc', '#cdb8ff', '#fff1d6', '#ff9d7a', '#b7e39a'].map(c => new T.Color(c));
  const STUFF = { car: 14, hatch: 14, van: 10, tree: 26, palm: 16, lamp: 14, bin: 6, bench: 6, hydrant: 6, cone: 26, barrier: 8, planter: 8, signal: 4, cypress: 40, shrub: 60, guard: 50, stone: 50, sail: 5, spruce: 44, rocka: 14 };
  const COLS_IN = [-12, -10.4, -9, -7.5, -6.55, -6.45, -4.5, -2.5, 0, 2.5, 4.5, 6.45, 6.55, 7.5, 9, 10.4, 12], COLS_OUT = s => (s < 0 ? [-170, -120, -84, -58, -40, -28, -20, -15, -12] : [12, 15, 20, 28, 40, 58, 84, 120, 170]);
  const railMat = new T.MeshStandardMaterial({ color: '#ffd61f', metalness: 0.3, roughness: 0.4 }), stoneMat = new T.MeshLambertMaterial({ color: '#efe2da' }), edgeMat = new T.MeshLambertMaterial({ color: '#7fe3f0' }), kickMat = new T.MeshLambertMaterial({ color: '#c98f5a', side: T.DoubleSide }), kickTop = new T.MeshLambertMaterial({ color: '#ff5a7a', side: T.DoubleSide });

  // A long thin block that follows the street between two distances.
  function beam(x, a, b, y, w, h, y0, d0, mat) {
    const n = Math.max(2, Math.ceil((b - a) / 1.6)), pos = [], P = (k, sx, sy) => { const d = lerp(a, b, k / n); return [x + mid(d) + sx * w / 2, street(d) + y + sy * h / 2 - y0, d0 - d]; };
    const quad = (p, q, r, s) => pos.push(...p, ...q, ...r, ...q, ...s, ...r);
    for (let k = 0; k < n; k++) for (const [s, t, u, v] of [[-1, 1, 1, 1], [1, 1, 1, -1], [-1, -1, -1, 1]]) quad(P(k, s, t), P(k, u, v), P(k + 1, s, t), P(k + 1, u, v));
    quad(P(0, -1, -1), P(0, 1, -1), P(0, -1, 1), P(0, 1, 1)); quad(P(n, 1, -1), P(n, -1, -1), P(n, 1, 1), P(n, -1, 1));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
  // Land beside the street: lawns and hillside where nothing is built, lots behind the houses elsewhere, water at the bay
  const wild = i => { const a = AREA(i); return a === 'top' || a === 'hill' ? 1 : 0; }, wet = i => AREA(i) === 'bay' ? 1 : 0;
  const part = (f, d) => { const q = d / LEN - 0.5, i = Math.floor(q), t = smooth(0.35, 0.65, q - i); return lerp(f(i), f(i + 1), t); };
  function land(o, d) {
    const a = Math.abs(o), w = part(wild, d), b = part(wet, d), hill = way.side(o, d) * smooth(13, 44, a), q = inCross(d);
    return street(d) + lerp(q ? -Math.max(0, a - 30) * 0.12 : -0.02, hill + 0.1 + (Kit.noise(o * 0.09, d * 0.06) - 0.5) * 1.6 * smooth(14, 26, a), w) - b * 3.2 * smooth(24, 30, a) + (1 - w) * (1 - b) * way.side(o, d) * 0.35 * smooth(40, 90, a);
  }
  const GROUND = [['#7fb765', '#cdb878'], ['#b8b060', '#d8a868'], ['#f2f6fc', '#b4b8c8'], ['#a8a452', '#d88f4a']].map(p => p.map(c => new T.Color(c))), g1 = new T.Color(), g2 = new T.Color(), LOT = new T.Color(0.5, 0.42, 0.5), TAR = new T.Color(0.19, 0.165, 0.26), SEA = new T.Color(), shadeOf = new T.Color();
  function paintLand(o, d, out) {
    const w = part(wild, d), b = part(wet, d) * smooth(23, 27, Math.abs(o)), n = Kit.noise(o * 0.05 + 9, d * 0.05); shadeOf.copy(inCross(d) ? TAR : LOT); if (w > 0) { const q = d / LEN - 0.5, i = Math.floor(q), a = GROUND[zoneOf(i).g], c = GROUND[zoneOf(i + 1).g], m = smooth(0.35, 0.7, n); g1.copy(a[0]).lerp(a[1], m); if (a !== c) g1.lerp(g2.copy(c[0]).lerp(c[1], m), smooth(0.35, 0.65, q - i)); shadeOf.lerp(g1, w); }
    if (b > 0) shadeOf.lerp(SEA.set('#3d86bd'), b); const k = 0.9 + n * 0.2; out[0] = shadeOf.r * k; out[1] = shadeOf.g * k; out[2] = shadeOf.b * k;
  }
  function makeBlock() {
    const g = new T.Group(), common = { len: LEN, centre: mid, base: street };
    const inner = Kit.strip({ ...common, cols: COLS_IN, rows: 80, mat: roadMats[0], height: (x, d) => flat(x - mid(d), d), color: (x, d, c, o) => { o[0] = o[1] = o[2] = 1; }, uv: { x: 24, d: LEN, follow: true } });
    const outer = [-1, 1].map(s => Kit.strip({ ...common, cols: COLS_OUT(s), rows: 40, mat: lotMat, height: (x, d) => land(x - mid(d), d), color: (x, d, c, o) => paintLand(c, d, o), uv: { x: 10, d: 10 } }));
    const P = {}; for (const k in STUFF) P[k] = Forge.props(k, null, STUFF[k]);
    const shell = {}, glass = {}; for (const k of HOUSES) { shell[k] = shellOf(k, 30); shell[k].mesh.receiveShadow = true; glass[k] = glassOf(k, 30); } P.neon = Kit.props(box(0.3, 3, 1.2), neonMat, 26, false);
    const extra = new T.Group(); g.add(inner.mesh, ...outer.map(o => o.mesh), ...[P, shell, glass].flatMap(o => Object.values(o).map(p => p.mesh)), extra); scene.add(g);
    return { g, inner, outer, P, shell, glass, extra };
  }
  // Puts a model on the street at o metres from the middle, turned with the road and tilted with the slope when it has wheels or runs along the kerb.
  const LIES = new Set(['car', 'hatch', 'van', 'taxi', 'bus', 'barrier', 'guard', 'stone', 'planter']);
  function stand(set, kind, o, d, y, d0, ry = 0, s = 1, color = W) {
    const tilt = LIES.has(kind) ? Math.atan(-steep(d)) * Math.cos(ry) : 0; set[kind].put(o + mid(d), y, d0 - d, ry + turnAt(d), s, color, tilt);
  }
  function fillBlock(c, i) {
    const d0 = i * LEN, y0 = street(d0), b = block(i), r = rng(seed * 31 + i * 977); c.g.position.set(0, y0, -d0); c.inner.shape(i); c.outer.forEach(o => o.shape(i));
    const all = [c.P, c.shell, c.glass].flatMap(o => Object.values(o)), area = AREA(i), open = wind(i); all.forEach(p => p.clear()); c.inner.mesh.material = roadMats[open ? 1 : 0];
    for (const o of b.obs) stand(c.P, o.kind, o.x, o.d, flat(o.x, o.d) - y0, d0, o.kind === 'lamp' ? (o.x < 0 ? Math.PI : 0) : o.kind === 'bench' ? (o.face < 0 ? Math.PI : 0) : o.dir < 0 ? Math.PI : LIES.has(o.kind) ? 0 : o.spin || 0, o.kind === 'tree' || o.kind === 'palm' ? o.s : o.kind === 'spruce' ? 0.7 : o.kind === 'rocka' ? 0.62 : 1, o.color || W);
    const edge = (kind, s, from = 2.5, to = LEN) => { for (let t = from; t < to; t += 5) stand(c.P, kind, s * 11.15, d0 + t, street(d0 + t) - y0 + CURB, d0, s < 0 ? Math.PI : 0, 1); };
    const plants = (n, near, far) => { for (let k = 0; k < n; k++) { const s = r() < 0.5 ? -1 : 1, o = s * (near + Math.pow(r(), 1.6) * (far - near)), d = d0 + r() * LEN, q = r(), kind = zoneOf(i).g === 2 ? (q < 0.8 ? 'spruce' : 'shrub') : zoneOf(i).g === 3 && q < 0.3 ? 'spruce' : q < 0.42 ? 'cypress' : q < 0.55 ? 'tree' : 'shrub', z = kind === 'shrub' ? 0.8 + r() * 1.6 : 0.8 + r() * 0.8, l = 0.85 + r() * 0.25; c.P[kind].put(o + mid(d), land(o, d) - y0 - 0.1, d0 - d, r() * 6.28, z, new T.Color(l, l, l)); } };
    const row = pick => { const from = open ? 4.6 : FLAT + 4.6, n = open ? 13 : 10, gap = open ? LEN / 13 : 9; for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const t = from + k * gap; house(pick(k, n), s * (WALK + 5.75), t, s < 0 ? Math.PI : 0, street(d0 + Math.min(LEN, t + 4))); } };
    if (area === 'top') { edge('stone', -1); edge('stone', 1); plants(38, 14, 90); }
    else if (area === 'hill') {
      // Houses on the uphill side, a guard rail and the view on the other
      const up = way.side(40, d0 + 60) > way.side(-40, d0 + 60) ? 1 : -1; edge('guard', -up); edge('stone', up); plants(52, 14, 80);
      for (let k = 0; k < 4; k++) if (r() < 0.7) { const t = 14 + k * 30 + r() * 6, o = up * (22 + r() * 5), d = d0 + t; house(r() < 0.7 ? 'cube' : 'mansion', o, t, up < 0 ? Math.PI : 0, land(o, d) + 1.2); }
    } else if (area === 'bay') {
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const t = (open ? 12 : FLAT + 11) + k * 24; if (t < LEN - 4) house('pier', s * (WALK + 9.6), t, s < 0 ? Math.PI : 0, street(d0 + t)); }
      for (let k = 0; k < 5; k++) { const s = r() < 0.5 ? -1 : 1, d = d0 + r() * LEN, o = s * (42 + r() * 90); c.P.sail.put(o + mid(d), street(d) - 3.1 - y0, d0 - d, r() * 6.28, 1 + r() * 0.5, W); } edge('stone', -1, open ? 2.5 : FLAT + 2.5); edge('stone', 1, open ? 2.5 : FLAT + 2.5);
    } else row((k, n) => { const q = r(), end = !open && (k === 0 || k === n - 1); return area === 'tower' ? (q < 0.4 ? 'high' : q < 0.85 ? 'block' : 'shop') : area === 'terrace' ? (q < 0.45 ? 'lady' : q < 0.75 ? 'cube' : 'flats') : area === 'shops' ? (end || q < 0.5 ? 'shop' : q < 0.85 ? 'flats' : 'lady') : area === 'crest' ? (q < 0.55 ? 'mansion' : 'lady') : q < 0.62 ? 'lady' : q < 0.82 ? 'mansion' : 'flats'; });
    if (area === 'tower') for (const s of [-1, 1]) for (let k = 0; k < 11; k++) { const t = (open ? 5 : FLAT + 5) + k * (open ? 10.5 : 8.3), d = d0 + t; if (r() < 0.8) c.P.neon.put(s * (WALK + 0.75) + mid(d), street(d) - y0 + 5.5 + r() * 7, -t, turnAt(d), [1, 0.5 + r() * 1.3, 0.7 + r() * 0.8], NEON[Math.floor(r() * 6)]); }
    // A second row along the cross street, and traffic lights
    if (!open) {
      if (area !== 'bay') for (const s of [-1, 1]) for (let k = 1; k < 5; k++) for (const [t, a] of [[FLAT + 4.5, -Math.PI / 2], [-4.5, Math.PI / 2]]) house(area === 'tower' ? (r() < 0.5 ? 'high' : 'block') : r() < 0.5 ? 'lady' : 'flats', s * (WALK + 5.7 + k * 9.6), t, a, street(d0 + 5) - Math.max(0, k * 9.6 - 14) * 0.12);
      if (b.cross) { stand(c.P, 'signal', 7.4, d0 + FLAT - 0.6, street(d0 + FLAT) - y0, d0); stand(c.P, 'signal', -7.4, d0 + 1.6, street(d0 + 1.6) - y0, d0, Math.PI); }
    }
    function house(v, o, t, a, y) { const h = v === 'pier' ? 1 : 0.94 + r() * 0.16, col = PAINT[Math.floor(r() * PAINT.length)], x = o + mid(d0 + t), ry = a + turnAt(d0 + t); c.shell[v].put(x, y - y0, -t, ry, [1, h, 1], col); const l = 0.45 + r() * 0.75; c.glass[v].put(x, y - y0, -t, ry, [1, h, 1], new T.Color(l, l, l)); }
    all.forEach(p => p.done());
    c.extra.traverse(o => { if (o.geometry) o.geometry.dispose(); }); c.extra.clear();
    for (const q of b.rails) {
      const up = Math.abs(q.x) > ROAD ? CURB : 0;
      if (q.kind === 'rail') { c.extra.add(beam(q.x, q.a, q.b, q.h + up - 0.04, 0.09, 0.09, y0, d0, railMat)); for (let d = q.a + 0.5; d < q.b; d += 3.2) { const p = new T.Mesh(cyl(0.035, 0.035, q.h, 6), railMat); p.position.set(q.x + mid(d), street(d) + up + q.h / 2 - y0, d0 - d); p.castShadow = true; c.extra.add(p); } }
      else { c.extra.add(beam(q.x, q.a, q.b, q.h / 2 + up - 0.1, q.w, q.h + 0.1, y0, d0, stoneMat)); for (const s of [-1, 1]) c.extra.add(beam(q.x + s * q.w / 2, q.a, q.b, q.h + up - 0.05, 0.08, 0.1, y0, d0, edgeMat)); }
    }
    for (const k of b.kicks) {
      const n = 7, top = [], side = [], q = (t, x, u) => { const d = k.a + t * k.l; return [k.x + mid(d) + x * k.w / 2, street(d) - y0 + (u ? k.h * Math.pow(t, 1.5) + 0.03 : -0.1), d0 - d]; };
      const quad = (o, a, b2, e, f) => o.push(...a, ...b2, ...e, ...b2, ...f, ...e);
      for (let j = 0; j < n; j++) { const a = j / n, e = (j + 1) / n; quad(top, q(a, -1, 1), q(a, 1, 1), q(e, -1, 1), q(e, 1, 1)); quad(side, q(a, -1, 0), q(a, -1, 1), q(e, -1, 0), q(e, -1, 1)); quad(side, q(a, 1, 1), q(a, 1, 0), q(e, 1, 1), q(e, 1, 0)); }
      quad(side, q(1, -1, 1), q(1, 1, 1), q(1, -1, 0), q(1, 1, 0));
      for (const [o, m] of [[top, kickTop], [side, kickMat]]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o, 3)); g.computeVertexNormals(); const e = new T.Mesh(g, m); e.castShadow = e.receiveShadow = true; c.extra.add(e); }
    }
  }
  const world = Kit.stream({ len: LEN, behind: 1, ahead: 4, make: makeBlock, fill: fillBlock });

  // Moving traffic
  const movers = { car: Forge.props('car', null, 24), van: Forge.props('van', null, 12), taxi: Forge.props('taxi', null, 12), bus: Forge.props('bus', null, 6) }; for (const k in movers) scene.add(movers[k].mesh);
  let traffic = [];
  function spawnTraffic(first) { traffic = []; const n = zoneOf(Math.floor(first / LEN)).cars; for (let i = 0; i < n; i++) traffic.push(newCar(i % 2 ? 1 : -1, first + 70 + i * 34)); }
  const newCar = (side, d) => ({ x: side * LANE, d, v: side > 0 ? 7.5 + Math.random() * 2 : -(8 + Math.random() * 3), van: Math.random() < 0.25 ? 1 : Math.random() < 0.1 ? 2 : 0, color: CAR[Math.floor(Math.random() * CAR.length)], done: false });
  const crossX = (c, t) => { const s = ((c.phase + t * c.v) % 100 + 100) % 100 - 50; return c.dir * s; };

  // ---------- the skater ----------
  const root = new T.Group(), body = new T.Group(); scene.add(root); root.add(body);
  const R = Forge.rider(body, { top: '#ffd61f', legs: '#2c3f8f', skin: '#c98a62', hat: '#ff5a7a', shoe: '#ffffff', head: 'cap', sleeves: false, own: ['top', 'legs', 'skin', 'hat', 'shoe'] });
  const board = new T.Group(); body.add(board);
  { const n = Live.watching ? 0 : Arcade.looks.deck(); if (n) { Forge.mesh('fdeck', null, board); Forge.mesh('fdeckart', Arcade.looks.DECKS[n - 1], board); } else Forge.mesh('deck', null, board); } // the one from the board shop, once you have it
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
  function reset(G, title, from = 0) {
    seed = title ? 4 : Live.seed(); blocks.clear(); const d = title ? (4 * PER + 9) * LEN + 34 : from + 6;
    Object.assign(G, { x: title ? 1.6 : 0, d, y: ground(0, d), v: title ? 0 : from ? 13 : 7, a: 0, move: 0, vy: 0, grounded: true, popped: true, airT: 0, steer: 0, tuck: 0, slide: 0, push: 0, squash: 0, down: 0, safe: 0, tumble: 0, trick: null, grind: null, combo: null, grab: 0, manual: 0, flips: 0, score: 0, time: 0, clock: TUNE.clock, blocks: Math.floor(d / LEN), falls: 0, best: 0, bestName: '', longest: 0, tricks: 0, nx: 0, ny: 1, nz: 0, slow: 0, prevVy: 0, bank: 0 });
    world.reset(d); spawnTraffic(d); A.reset();
  }
  function add(api, name, pts) {
    const G = api.G, c = G.combo || (G.combo = { pts: 0, n: 0, names: [], t: 0 }), seen = c.names.filter(n => n === name).length;
    c.pts += pts * Math.pow(0.7, seen); c.n++; c.names.push(name); c.t = TUNE.comboHold; S.tone(72 + Math.min(c.n, 9) * 2, { vol: 0.14, len: 0.18, type: 'square' });
  }
  function bank(api) {
    const G = api.G, c = G.combo; if (!c) return; G.combo = null; const p = Math.round(c.pts * (0.7 + 0.3 * Math.min(c.n, 12))); G.score += p; G.tricks += c.n;
    const extra = Math.min(3, p / 900) / (1 + trek.t(G.d) * 1.5); if (c.n > 1 || p > 200) { G.clock = Math.min(60, G.clock + extra); api.say(`${c.n > 1 ? c.n + ' trick combo' : c.names[0]} +${p.toLocaleString()}`, p > 1200 ? 'big' : ''); if (extra >= 1) api.say(`+${extra.toFixed(1)} s`, 'time'); }
    if (p > G.best) { G.best = p; G.bestName = c.n > 1 ? c.n + ' tricks' : c.names[0]; } G.longest = Math.max(G.longest, c.n);
    [0, 4, 7].forEach((n, i) => S.tone(72 + n + Math.min(c.n, 6), { t: i * 0.06, vol: 0.15 }));
  }
  function bail(api, why, x) {
    const G = api.G; if (G.down > 0 || G.safe > 0 || G.won > 0) return; if (x !== undefined) G.x = clamp(x, -WALK, WALK);
    Object.assign(G, { down: TUNE.down, tumble: 1, combo: null, trick: null, grind: null, grab: 0, manual: 0, shake: 1 }); G.v *= 0.3; G.falls++;
    api.say(why, 'bad'); api.buzz(80); fx.burst(WX(G), G.y, -G.d, 26, 4, 0.4, ['#e9dfe6', '#ffd61f']); S.tone(0, { hz: 150, to: 38, len: 0.35, vol: 0.5, type: 'sine' }); S.hiss({ len: 0.3, vol: 0.3, f: 900, type: 'bandpass' }); api.combo(''); api.hurt('Slammed out');
  }
  const stats = G => [['Distance', Math.round(G.d).toLocaleString() + ' m'], ['Blocks', G.blocks], ['Tricks landed', G.tricks], ['Best combo', G.best ? `${G.bestName}, ${G.best.toLocaleString()}` : 'None yet']];
  function touchDown(api) {
    const G = api.G, tr = G.trick; G.grounded = true; G.squash = clamp(-G.vy / 13, 0.15, 1); S.tone(0, { hz: 120, to: 60, len: 0.1, vol: 0.4, type: 'sine' }); S.hiss({ len: 0.06, vol: 0.22, f: 2200 }); fx.burst(WX(G), G.y, -G.d, 6, 2, 0.25, '#e9dfe6');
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
        const grip = gripAt(G.d); G.a = clamp(G.a + (G.steer * lerp(...TUNE.turn, clamp(G.v / 27, 0, 1)) * (1 - 0.3 * G.tuck) - way.curve(G.d) * G.v) * dt, -1.1, 1.1);   // the board keeps its line, so a bend has to be steered
        G.move = damp(G.move, G.a, 9 * grip ** 4, dt); if (grip < 0.9 && !G.wet) { G.wet = true; api.say('Slippery. Turn early', 'hint'); } if (grip > 0.97) G.wet = false;
        const gr = steep(G.d) / GRADE, top = lerp(TUNE.top, TUNE.tuck, G.tuck); let acc = TUNE.pull * gr * 1.15 - TUNE.pull * (G.v / top) ** 2 * lerp(0.55, 1, gr);
        if (gr < 0.5 && G.v < 16) { acc += TUNE.push; G.push = 1; } if (iy < -0.1) { acc += 15 * iy; G.slide = damp(G.slide, G.a >= 0 ? 1 : -1, 14, dt); if (G.v > 8) fx.puff(WX(G) + rnd(0.3), G.y + 0.1, -G.d, rnd(1), 1, -2, 0.4, 0.5, '#fff', 1); }
        G.v = clamp(G.v + acc * dt, 5, 31);
      } else G.move = clamp(G.move + (G.steer * 0.35 - way.curve(G.d) * G.v) * dt, -1, 1);
    }
    // Hold the button: a grab in the air, a manual after landing a trick
    if (live && !G.grounded && !G.grind && !G.trick && I.hold && G.airT > 0.22) G.grab += dt;
    if (G.manual > 0) {
      if (!live || !G.grounded || !G.combo || !I.hold) G.manual = 0;
      else { G.manual += dt; G.combo.pts += 230 * dt; G.combo.t = TUNE.comboHold; G.slide = 0; if (G.manual > 2.3) bail(api, 'Tipped over'); }
    }
    G.x += Math.sin(G.move) * G.v * dt; G.d += Math.cos(G.move) * G.v * dt;
    if (Math.abs(G.x) > WALK) { // along the house fronts, walls and rails: a scrape, and you slide along until you steer away
      const s = Math.sign(G.x), hit = Math.sin(G.move) * s * G.v; G.x = s * WALK; if (hit > 1) { G.v *= 0.93; G.shake = Math.max(G.shake, 0.25); S.hiss({ len: 0.12, vol: 0.2, f: 1400, type: 'bandpass' }); fx.burst(WX(G) + s * 0.4, G.y + 0.5, -G.d, 6, 2, 0.2, '#efe2da'); }
      if (G.move * s > 0) G.move = 0; if (G.a * s > 0) G.a = 0;
    }

    // Tricks start on a tap in the air
    if (live && !G.grounded && !G.grind) for (const k of taps) if ((!G.trick || G.trick.t / G.trick.len > 0.8) && (G.popped || airLeft(G) > TRICK[k][3] + 0.05)) { if (G.trick) done(api); const [kind, name, pts, len] = TRICK[k]; G.trick = { kind, name, pts, len, t: 0 }; S.hiss({ len: 0.12, vol: 0.12, f: 4000 }); break; }
    if (G.trick) { G.trick.t += dt; if (G.trick.t >= G.trick.len) done(api); }

    const h = ground(G.x, G.d);
    if (G.grind) {
      const q = G.grind; G.x = damp(G.x, q.x, 20, dt); G.move = G.a = 0; G.y = street(G.d) + q.h + (Math.abs(q.x) > ROAD ? CURB : 0); q.t += dt; G.combo.pts += 300 * dt; G.combo.t = TUNE.comboHold;
      sparks(G, dt);
      if (I.take()) { G.grind = null; G.vy = -steep(G.d) * G.v * 0.5 + TUNE.ollie; pop(G); } else if (G.d > q.b) { G.grind = null; G.vy = -steep(G.d) * G.v * 0.6 + 1.6; G.popped = false; G.grounded = false; G.airT = 0.2; }
    } else if (G.grounded) {
      const vg = clamp((h - G.y) / dt, -30, 16), fell = G.vy - vg;
      if (live && I.take()) { const k = kickAt(G.x, G.d); G.vy = Math.max(vg, k ? G.vy : -99) + TUNE.ollie * (k ? 0.75 : 1); G.y += G.vy * dt; pop(G); }
      else if (fell > 2.2 && G.vy > 0.5 || (fell / dt > TUNE.gravity && G.v > 14 && !inCross(G.d))) { G.popped = false; G.grounded = false; G.airT = 0; G.y += G.vy * dt; if (G.vy > 0.5) S.tone(0, { hz: 230, to: 480, len: 0.18, vol: 0.14, type: 'sine' }); }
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
        if (o.soft) { o.hit = true; G.v *= 0.93; S.tone(0, { hz: 300, to: 160, len: 0.1, vol: 0.2 }); fx.burst(o.x + mid(o.d), G.y, -o.d, 8, 4, 0.25, '#ff6a1f'); } else { bail(api, { car: 'Parked car', van: 'Parked van', tree: 'Tree', lamp: 'Lamp post', bin: 'Bin', hydrant: 'Hydrant', barrier: 'Roadworks', hatch: 'Parked car', palm: 'Palm tree', bench: 'Bench', planter: 'Flower box', spruce: 'Tree', rocka: 'Fallen rock' }[o.kind], o.x + (o.x > 0 ? -1 : 1) * (o.w / 2 + 0.8)); break; }
      }
      for (const q of b.rails) if (G.grounded && G.d > q.a && G.d < q.b && Math.abs(G.x - q.x) < q.w / 2 + 0.22) { if (pd <= q.a) bail(api, 'Caught the edge', q.x + (G.x < q.x ? -1 : 1) * (q.w / 2 + 0.8)); else G.x = q.x + (G.x < q.x ? -1 : 1) * (q.w / 2 + 0.24); }
    }
    // Traffic
    traffic.forEach((c, i) => {
      const rel = c.d - G.d; c.d += c.v * dt; const now = c.d - G.d;
      if (now < -40) traffic[i] = traffic.length > zoneOf(Math.floor(G.d / LEN)).cars ? null : newCar(c.x > 0 ? 1 : -1, G.d + 130 + Math.random() * 110);
      else if (Math.abs(now) < [2.3, 2.7, 5.6][c.van] && Math.abs(G.x - c.x) < 1.2 && up < [1.35, 2.1, 2.9][c.van]) { bail(api, 'Traffic', c.x + (G.x < c.x ? -1 : 1) * 2); if (c.v < 0) S.tone(62, { len: 0.4, vol: 0.15, type: 'square' }); }
      else if (rel > 0 && now <= 0 && live && G.safe <= 0) { const gap = Math.abs(G.x - c.x); if (gap < 2.1) { add(api, up > 1 && gap < 1.2 ? 'Car hop' : 'Close call', up > 1 && gap < 1.2 ? 350 : 110); S.tone(0, { hz: 900, to: 1500, len: 0.12, vol: 0.08, type: 'sine' }); } }
      else if (c.v < 0 && now > 0 && now < 26 && !c.honk && Math.abs(G.x - c.x) < 1.4 && live) { c.honk = true; S.tone(65, { len: 0.35, vol: 0.07, type: 'square' }); S.tone(69, { len: 0.35, vol: 0.06, type: 'square' }); }
    });
    traffic = traffic.filter(Boolean); if (traffic.length < zoneOf(Math.floor(G.d / LEN)).cars) traffic.push(newCar(Math.random() < 0.5 ? 1 : -1, G.d + 150 + Math.random() * 120));
    if (G.state !== 'play') return;
    for (const b of near(G.d)) if (b.cross) { const c = b.cross, cx = crossX(c, G.time), cd = b.i * LEN + (c.dir > 0 ? 9 : 17); if (Math.abs(G.d - cd) < 1.2 && Math.abs(G.x - cx) < 2.3 && up < 1.35) bail(api, 'Cross traffic', G.x); }

    // Reaching a crossing adds time
    if (G.state !== 'play') return; const n = Math.floor(G.d / LEN); if (n > G.blocks) { G.blocks = n; const gain = trek.ramp(G.d, ...TUNE.gain) * secs[wrap(n)] / 6; // flat blocks take longer, so they pay more
      G.clock = Math.min(60, G.clock + gain); G.score += 150; api.say(`Block ${n} +${gain.toFixed(1)} s`, 'time'); S.tone(76, { vol: 0.2 }); S.tone(83, { t: 0.08, vol: 0.2, len: 0.4 }); blocks.delete(n - 4); }
    if (G.combo) { if (G.grounded && !G.grind) { G.combo.t -= dt; if (G.combo.t <= 0) bank(api); } const c = G.combo; api.combo(c ? `${c.names.slice(-3).join(' + ')}  ${Math.round(c.pts).toLocaleString()} x ${c.n}` : ''); } else api.combo('');
    G.score += (G.d - pd) * TUNE.scale;
    if (Math.ceil(G.clock) !== Math.ceil(G.clock + dt) && G.clock < 6 && G.clock > 0) S.tone(81, { len: 0.1, vol: 0.13, type: 'square' });
    if (G.clock <= 0) { if (G.combo && G.down <= 0) bank(api); S.tone(57, { len: 0.7, vol: 0.2 }); S.tone(50, { t: 0.2, len: 0.9, vol: 0.2 }); api.say("Time's up", 'bad'); if (!api.hurt("Time's up")) { G.clock = 20; api.say('+20 s', 'time'); } }
  }
  function sparks(G, dt) { if (Math.random() < dt * 60) fx.puff(WX(G), G.y + 0.03, -G.d + 0.2, rnd(1.5), 1 + Math.random() * 2, 2 + Math.random() * 3, 0.1, 0.35, Math.random() < 0.5 ? '#ffd61f' : '#ff8a1f'); }
  // Rolling off a crest is not a jump: there, an arrow only flips the board when there is time to land it
  function airLeft(G) { for (let t = 0.05; t < 1.2; t += 0.05) if (G.y + G.vy * t - TUNE.gravity * t * t / 2 <= ground(G.x, G.d + G.v * t)) return t; return 1.2; }
  function pop(G) { G.popped = true; G.grounded = false; G.airT = 0; S.tone(0, { hz: 700, to: 180, len: 0.07, vol: 0.3, type: 'square' }); S.hiss({ len: 0.05, vol: 0.3, f: 2500 }); }

  // ---------- drawing ----------
  const p1 = V(), p2 = V();
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title', e = 0.5; world.update(G.d); A.set(title ? 0 : G.d); neonMat.color.setScalar(0.75 + A.now.night * 1.1);
    glassMat.color.copy(A.now.glass);
    const nz = (ground(G.x, G.d + e) - ground(G.x, G.d - e)) / (2 * e); G.nz = damp(G.nz, G.grounded || G.grind ? nz : G.nz * 0.96, 14, dt || 0.016);
    const gx = WX(G), lean = title ? 0 : Math.atan(way.bend(G.d)); Kit.plant(root, gx, G.y + 0.01, G.d, title ? 0.5 : G.a * 0.9 + lean, 0, 1, G.nz); const t = G.tumble; body.rotation.set(t * 6, t * 3, 0); body.position.y = t > 0 ? Math.sin(t * Math.PI) * 0.7 : 0; pose(G, dt, clock);
    root.visible = !(G.safe > 0 && Math.floor(clock * 14) % 2 && G.down <= 0);
    for (const k in movers) movers[k].clear();
    for (const c of traffic) stand(movers, c.van === 2 ? 'bus' : c.van ? 'van' : c.x > 0 && c.color === CAR[1] ? 'taxi' : 'car', c.x, c.d, street(c.d), 0, c.v < 0 ? Math.PI : 0, 1, c.color === CAR[1] ? W : c.color);
    for (const w of world.all) { const b = block(w.i), c = b.cross; if (c) { const d = b.i * LEN + (c.dir > 0 ? 9 : 17); movers.car.put(crossX(c, G.time) + mid(d), street(b.i * LEN + 9), -d, c.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 1, c.color); } }
    for (const k in movers) movers[k].done();
    const fast = clamp(G.v / 28, 0, 1);
    if (title) { const s = calm ? 0 : Math.sin(clock * 0.35) * 0.3, tall = C.tall; C.aim(p1.set(gx + (tall ? 0.6 : 0.2) + s, G.y + 0.2, -G.d - 3.6), p2.set(gx + (tall ? 0 : 0.95), G.y + (tall ? 1.5 : 1.15), -G.d), tall ? 64 : 50, dt, [99, 99, 99]); }
    else if (G.state === 'over') { const q = Math.min(1, G.overT / 2.5); C.aim(p1.set(gx - G.x * 0.5, G.y + 3 + q * 7, -G.d + 7 + q * 5), p2.set(gx, G.y + 1, -G.d - 6), 60, dt, [3, 3, 3], 0, clock); }
    else { const back = lerp(5.6, 6.9, fast); C.aim(p1.set(G.x * 0.9 + mid(G.d - back) - Math.sin(G.move) * back * 0.4, Math.max(G.y + 2.7, street(G.d - back) + 1.9), -G.d + back), p2.set(G.x + mid(G.d + 9) + Math.sin(G.move) * 4, lerp(G.y, street(G.d + 10), 0.5) + 0.9, -G.d - 9), lerp(60, calm ? 62 : 76, fast * fast), dt, [9, G.grounded ? 10 : 7, 40], -G.steer * 0.04, clock); }
    A.follow(C.cam, gx, G.y, -G.d - 18, clock); const q = C.cam.position; city.position.copy(q); bay.position.set(q.x, q.y - 88, q.z); bay.material.uniforms.time.value = clock;
    bridge.position.set(q.x + 330, q.y - 89, q.z - 930); bridge.rotation.y = -0.35; bridgeMat.color.copy(RED).lerp(A.now.fog, 0.42 + A.now.night * 0.2);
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
    pos: (o, out) => out.set(o.x + mid(o.d), ground(o.x, o.d) + o.h, -o.d), me: G => ({ x: WX(G), y: G.y }), perk(G) { G.clock = Math.min(60, G.clock + 8); return '+8.0 s'; }
  };
  // What people watching need besides the plain numbers in G. A car's start point stays the same for its whole life, so it is only sent once.
  const live = {
    pack: G => ({ _tr: traffic.map(c => [c.x, Math.round((c.d - c.v * G.time) * 100) / 100, Math.round(c.v * 1000) / 1000, c.van, CAR.indexOf(c.color)]), tk: G.trick ? G.trick.kind : '', tt: G.trick ? Math.round(G.trick.t * 1000) / 1000 : 0, tl: G.trick ? G.trick.len : 0, _g: G.grind ? (G.grind.side ? 2 : 1) : 0, _c: G.combo ? [G.combo.n, Math.round(G.combo.pts)] : 0 }),
    unpack(G, X) {
      if (Array.isArray(X._tr)) traffic = X._tr.slice(0, 16).map(([x, d, v, van, c]) => ({ x, d: d + v * G.time, v, van: van === 1 || van === 2 ? van : 0, color: CAR[c] || CAR[0] }));
      G.trick = X.tk ? { kind: X.tk, t: X.tt, len: X.tl || 0.4 } : null; G.grind = X._g ? { side: X._g === 2 } : null; G.combo = X._c ? { n: X._c[0], pts: X._c[1] } : null; run.combo(G.combo ? `${G.combo.pts.toLocaleString()} x ${G.combo.n}` : '');
    },
    after(G, was, dt) { if (G.grind) sparks(G, dt); if (G.down > 0 && !(was.down > 0)) fx.burst(WX(G), G.y, -G.d, 26, 4, 0.4, ['#e9dfe6', '#ffd61f']); for (const b of near(G.d)) for (const o of b.obs) if (o.soft && !o.hit && Math.abs(G.d - o.d) < 0.8 && Math.abs(G.x - o.x) < o.w / 2 + 0.3 && G.grounded) o.hit = true; }
  };
  const run = Kit.run({
    letters, live,
    id: 'skate', carry: { lead: 6, keys: 'clock tricks longest' }, trek, stats, coast(G) { G.safe = 1; G.clock = Math.max(G.clock, 10); }, scene, fx, sound: S, reset, step, draw, meter: 'Clock', play: 'Drop in', again: 'Skate again', action: 'Ollie',
    blurb: 'Bomb the hill before the clock runs out. Every block buys you seconds, and so does every trick you land. Each slam costs a life.',
    keys: [['← →', 'Steer'], ['↑ ↓', 'Tuck, or slide to slow down'], ['Space', 'Ollie, or hop off a rail'], ['In the air', 'Tap an arrow to flip, hold Space to grab'], ['Landing', 'Hold Space for a manual, to link tricks']], touch: 'Drag to steer. Tap to ollie. Swipe in the air to flip the board, and land on rails to grind.',
    intro: ['Space to ollie, then tap an arrow to flip', 'Tap to ollie, then swipe to flip'],
    hud: G => ({ mult: 'x' + (G.combo ? G.combo.n : 1), hot: !!G.combo && G.combo.n > 1, speed: G.v, right: Math.round(G.d).toLocaleString() + ' m', meter: Math.max(0, G.clock).toFixed(G.clock < 10 ? 1 : 0) + ' s', fill: G.clock / 45, near: G.clock < 8 }),
    hear: (s, G) => { const on = G.state === 'play', v = clamp(G.v / 28, 0, 1); s.set('wind', on ? 0.02 + v * v * 0.2 : 0.02, 300 + v * 900); s.set('roll', on && G.grounded && !G.grind ? 0.08 + v * 0.28 : 0, 160 + v * 260); s.set('grind', on && G.grind ? 0.35 : G.slide && on ? Math.abs(G.slide) * 0.12 : 0); s.update(on, G.combo ? G.combo.n / 5 : 0); }
  });
  return Kit.expose(run, { TUNE, block, ground, street, way, mid, AREA, LAP, secs, get traffic() { return traffic; }, crossX, LEN });
})();
