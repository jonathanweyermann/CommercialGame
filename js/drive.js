/* Sideways: a coast road between the city and the beach. Hold the car in a slide through the bends, and find fuel before the tank is empty.
   Here d is metres along the road and u is metres across it; at(d) turns that into a place in the world. */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, merge, at: mat, box, cyl, canvas, noise, NOISE } = Kit;
  const LEN = 40, EDGE = 6.6, SEA = -13, STATION = 700, PAD = 80;
  const TUNE = { top: 43, slide: 39, boost: 57, accel: 13, brake: 24, grip: 23, down: 1.3, tank: [30, 24, 19], can: 0.08, station: 0.33, chain: 2.6, scale: 0.8 };
  const scene = new T.Scene(), fx = Kit.particles(scene, 900);

  // Ten stages of 5 km. tight: how sharp the bends are, hill: how much the road rolls, homes: how built-up, plant: what grows, g: ground colours, cars, works: how many, grip: how the road holds
  const PER = 126, trek = Trek.make('drive', { lives: 5, map: 'isle', land: 'left', unit: 'road', side: d => at(d).x, alt: d => rise(d), place: d => { const p = at(d); return { x: p.x, y: p.y, z: p.z, ry: -p.th, w: 16.8, h: 8.8 }; }, stages: [
    ['Palm Parade', 0, '', { tight: 0, hill: 0.8, homes: 0.9, plant: 'palm', g: 0, cars: 2, works: 0, grip: 1 }],
    ['Lighthouse Bay', 3, '', { tight: 0.2, hill: 1, homes: 0.6, plant: 'palm', g: 0, cars: 3, works: 0.05, grip: 1 }],
    ['Cypress Hills', 0, '', { tight: 0.32, hill: 1.7, homes: 0.35, plant: 'cypress', g: 1, cars: 4, works: 0.06, grip: 1 }],
    ['The Hairpins', 3, '', { tight: 0.75, hill: 1.5, homes: 0.08, plant: 'juniper', g: 2, cars: 5, works: 0.04, grip: 1 }],
    ['Cloud Road', 4, 'fog 0.8', { tight: 0.55, hill: 1.3, homes: 0.12, plant: 'tree', g: 3, cars: 6, works: 0.08, grip: 0.95 }],
    ['Sunset Mile', 1, '', { tight: 0.4, hill: 1, homes: 0.8, plant: 'palm', g: 0, cars: 7, works: 0.12, grip: 1 }],
    ['Neon Harbour', 2, '', { tight: 0.5, hill: 0.6, homes: 1.15, plant: 'palm', g: 1, cars: 8, works: 0.14, grip: 1 }],
    ['Storm Coast', 5, 'rain 1', { tight: 0.65, hill: 1.4, homes: 0.3, plant: 'cypress', g: 3, cars: 7, works: 0.12, grip: 0.78 }],
    ['Midnight Cliffs', 2, 'rain 0.4', { tight: 0.95, hill: 1.6, homes: 0.15, plant: 'juniper', g: 2, cars: 8, works: 0.16, grip: 0.88 }],
    ['Sunrise Home', 1, '', { tight: 0.85, hill: 1.2, homes: 1, plant: 'palm', g: 0, cars: 10, works: 0.2, grip: 0.96 }]
  ].map(s => [LEN * PER, ...s]) }), HIGH = [0, 0, 8, 46, 88, 70, 14, 2, 10, 34, 2], here0 = d => trek.stages[trek.stage(Math.max(0, d))].p, hillAt = trek.track('hill', 20), gripAt = trek.track('grip');
  // ---------- the road: straights and bends, laid one metre at a time ----------
  let seed = 1, road = null; const cells = new Map();
  function lay() { road = { r: rng(90210), th: [], k: [], x: [], z: [], n: 0, left: 150, len: 150, kmax: 0, turn: 0, side: 1, bends: [], px: 0, pz: PAD, heading: 0 }; }
  function extend(n) {
    const R = road; while (R.n <= n) {
      if (R.left <= 0) {
        const hard = trek.prop(clamp(R.n - PAD, 0, trek.len - 1), 'tight');
        if (R.turn) { R.turn = 0; R.left = R.len = lerp(48, 16, hard) + R.r() * lerp(45, 24, hard); R.kmax = 0; }
        else { R.side = Math.abs(R.heading) > 0.25 ? -Math.sign(R.heading) : R.r() < 0.5 ? -1 : 1; const goal = R.side * (0.4 + R.r() * 0.8), turn = goal - R.heading, radius = lerp(88, 50, hard) * (0.85 + R.r() * 0.5); R.len = R.left = Math.max(30, Math.abs(turn) * radius); R.turn = 1; R.kmax = turn / (R.len * 0.75); R.bends.push({ a: R.n - PAD, b: R.n - PAD + R.len, side: R.side, tight: Math.abs(R.kmax) > 0.0165 }); }
      }
      const f = 1 - R.left / R.len, k = R.turn ? R.kmax * Math.min(1, f / 0.25, (1 - f) / 0.25) : 0; R.heading += k; R.px += Math.sin(R.heading); R.pz -= Math.cos(R.heading); R.th.push(R.heading); R.k.push(k); R.x.push(R.px); R.z.push(R.pz); R.n++; R.left--;
    }
  }
  const rise = d => { const q = clamp(d / trek.len, 0, 0.99999) * 10, i = Math.floor(q); return lerp(HIGH[i], HIGH[i + 1], smooth(0, 1, q - i)) + (4 * Math.sin(d * 0.0062) + 2.4 * Math.sin(d * 0.0141 + 1)) * hillAt(d); };
  function at(d) { const f = Math.max(0, d + PAD), i = Math.floor(f), t = f - i; extend(i + 1); const R = road, g = a => a[i] + (a[i + 1] - a[i]) * t; return { x: g(R.x), z: g(R.z), th: g(R.th), k: g(R.k), y: rise(d) }; }
  const bendAt = d => { extend(Math.ceil(d + PAD + 120)); return road.bends.find(b => b.b > d); };
  // Height across the road: a wall and hillside on the left, a drop to the sea on the right
  function lift(u, d, k) {
    if (Math.abs(u) <= 7.7) return -clamp(k * 5, -0.11, 0.11) * u; const tilt = -clamp(k * 5, -0.11, 0.11) * Math.sign(u) * 7.7;
    if (u < 0) { const q = -u - 7.7; return tilt * Math.max(0, 1 - q / 5) + 1.5 * smooth(0, 0.25, q) + 0.1 * q + smooth(6, 34, q) * (14 + 9 * noise(d * 0.013, 3)); }
    const q = u - 7.7; return tilt * Math.max(0, 1 - q / 3) - 0.25 * smooth(0, 1, q) - (SEA * -1 + 9) * smooth(1, 24, q + 5 * noise(d * 0.05, 8) * smooth(1, 5, q));
  }
  function spot(u, d, out) { const p = at(d), lim = 0.82 / Math.max(0.001, Math.abs(p.k)); if (u * p.k > 0 && Math.abs(u) > lim) u = Math.sign(u) * lim; return out.set(p.x + Math.cos(p.th) * u, p.y + lift(u, d, p.k), p.z + Math.sin(p.th) * u); }

  // What is on each 40 m of road: fuel, traffic cones and roadside scenery
  function cell(i) {
    let c = cells.get(i); if (c) return c; const r = rng(seed * 9176 + (i + 5) * 733), d0 = i * LEN, hard = trek.t(d0), z = here0(d0); c = { i, cans: [], works: [] };
    if (i > 2 && i % 2 === 1) { const d = d0 + 8 + r() * 24, b = bendAt(d - 12), inBend = b && d > b.a; c.cans.push({ d, u: inBend ? b.side * (r() < 0.6 ? 4.6 : -4.4) : (r() - 0.5) * 9, got: false }); }
    if (i > 14 && d0 < trek.len && r() < z.works && Math.abs(at(d0 + 20).k) < 0.004) { const s = r() < 0.5 ? -1 : 1; for (let n = 0; n < 5; n++) c.works.push({ kind: n === 4 ? 'barrier' : 'cone', d: d0 + 8 + n * 3.6, u: s * (6.2 - n * 0.75), hit: false }); }
    cells.set(i, c); return c;
  }

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [0.72, 0.4, -0.52], trek, fogNear: 130, fogFar: 560, shadow: 50, sunSize: 0.9955,
    zones: [
      { name: 'Golden hour', top: '#3c7fdc', hor: '#ffd29a', fog: '#ffd0a8', glow: '#fff0b8', cloud: '#ffe9d2', sun: '#ffd08c', sunI: 3.1, amb: '#a8c2ff', low: '#f0b8a0', ambI: 1.95, far: '#a78bc4', city: '#c08ab8', sea: '#1f8fb8', deep: '#1c5fa0', glass: '#6a86b8', night: 0 },
      { name: 'Pink sky', top: '#5a3fc0', hor: '#ff7ea0', fog: '#ff93a4', glow: '#ffdc90', cloud: '#ffa8b4', sun: '#ff8a70', sunI: 2.8, amb: '#a88cf5', low: '#f08cb0', ambI: 1.90, far: '#8a4f9c', city: '#8a3f88', sea: '#a0509c', deep: '#4f3a98', glass: '#ffc06a', night: 0.12 },
      { name: 'Neon night', top: '#080830', hor: '#4a2f90', fog: '#2f2668', glow: '#e0d4ff', cloud: '#2e2468', sun: '#b0b8ff', sunI: 1.15, amb: '#6a68e8', low: '#8a4fb8', ambI: 1.85, far: '#1e1a52', city: '#241658', sea: '#1a2f78', deep: '#0c1444', glass: '#ffd86b', night: 1 },
      { name: 'Clear morning', top: '#1f86e0', hor: '#c6f0f6', fog: '#cdeef2', glow: '#fffbe4', cloud: '#ffffff', sun: '#fff2d4', sunI: 3.1, amb: '#aadcff', low: '#d0dcc8', ambI: 2.00, far: '#7fb0d0', city: '#8fb4d8', sea: '#12b0b8', deep: '#0f7fb8', glass: '#6f9ac8', night: 0 },
      { name: 'Cloud', top: '#7f9cc4', hor: '#e4ecf2', fog: '#dbe4ec', glow: '#fffdf2', cloud: '#f6fafc', sun: '#fbf6e8', sunI: 2.1, amb: '#c4d4ec', low: '#c4ccc4', ambI: 2.1, far: '#a4b6cc', city: '#a8b8cc', sea: '#5f94ac', deep: '#4a7896', glass: '#ffe6a8', night: 0 },
      { name: 'Storm', top: '#2f3a5c', hor: '#7f8cae', fog: '#74809f', glow: '#dfe6fa', cloud: '#49547a', sun: '#c4ceec', sunI: 1.7, amb: '#8c9cd0', low: '#70789a', ambI: 1.9, far: '#4c5880', city: '#4a5078', sea: '#2f5a78', deep: '#1c3a58', glass: '#ffd98a', night: 0.35 }
    ]
  });
  const mr = rng(17), hills = [...Array(40)].map(() => mr()), land = a => smooth(Math.PI * 1.02, Math.PI * 1.2, a) * (1 - smooth(TAU * 0.985, TAU, a)); const far = Kit.backdrop(scene, A, { radius: 1500, base: -30, height: 330, n: 500, color: 'far', haze: 0.7, ridge: a => { const f = a / TAU * 40, i = Math.floor(f), t = f - i; return land(a) * (0.25 + 0.75 * lerp(hills[i % 40], hills[(i + 1) % 40], t * t * (3 - 2 * t))); } });
  const sr = rng(5), towers = [...Array(260)].map(() => 0.12 + sr() * 0.34 + (sr() < 0.16 ? 0.5 * sr() : 0)), city = Kit.backdrop(scene, A, { radius: 1150, base: -24, height: 250, n: 1560, color: 'city', haze: 0.85, ridge: a => { const w = Math.min(a, TAU - a); return towers[Math.floor(a / TAU * 260) % 260] * (1 - smooth(0.35, 0.75, w)) + (a > Math.PI ? 0.1 : 0); } });
  const seaU = { t: { value: 0 }, a: { value: A.now.sea }, b: { value: A.now.deep }, fog: { value: A.now.fog }, glow: { value: A.now.glow }, sun: { value: A.sunDir } }, sea = new T.Mesh(new T.PlaneGeometry(3600, 3600), new T.ShaderMaterial({ uniforms: seaU, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 w; uniform float t; uniform vec3 a,b,fog,glow,sun; ' + NOISE + ` void main(){ vec3 v=cameraPosition-w; float l=length(v); v/=l; float k=1.-smoothstep(60.,700.,l); vec2 p=w.xz*.09+t*.12; float f=fbm(p+fbm(p*.6-t*.1)); vec3 N=normalize(vec3((f-.45)*.7*k,1.,(fbm(p+5.)-.45)*.7*k));
      vec3 c=mix(b,a,smoothstep(.2,.8,f)*.7+.15); c=mix(c,fog,pow(1.-max(dot(N,v),0.),5.)*.6); float rr=max(dot(reflect(-sun,N),v),0.); c+=glow*pow(rr,40.)*.55; c+=glow*pow(rr,9.)*smoothstep(.62,.7,fbm(w.xz*.55+t*.5))*k*1.6; c+=.16*smoothstep(.66,.74,f)*k; gl_FragColor=vec4(mix(c,fog,smoothstep(300.,1500.,l)),1.);
      #include <colorspace_fragment>
    }` })); sea.rotation.x = -Math.PI / 2; sea.frustumCulled = false; scene.add(sea);

  const W = '#ffffff', INK = '#1d1438', solid = new T.MeshLambertMaterial({ vertexColors: true }), glassMat = new T.MeshBasicMaterial({ color: '#fff' }), neonMat = new T.MeshBasicMaterial({ vertexColors: true });
  const asphalt = canvas(512, 1024, (g, w, h) => { // 15.4 m across, 20 m along
    const S = w / 15.4, r = rng(4), rect = (u, d, a, l, c) => { g.fillStyle = c; g.fillRect((u + 7.7) * S, h - (d + l) * h / 20, a * S, l * h / 20); };
    rect(-7.7, 0, 15.4, 20, '#6f6a86'); for (let i = 0; i < 1500; i++) rect(-7.5 + r() * 15, r() * 20, 0.04 + r() * 0.1, 0.05 + r() * 0.2, r() < 0.5 ? 'rgba(30,20,55,.1)' : 'rgba(255,255,255,.05)');
    for (const u of [-3.4, 3.2]) for (let i = 0; i < 5; i++) rect(u - 1.1 + r() * 2, 0, 0.28, 20, 'rgba(35,25,60,.1)');
    for (const u of [-0.17, 0.07]) rect(u, 0, 0.1, 20, '#ffd61f'); for (const u of [-6.35, 6.2]) rect(u, 0, 0.15, 20, '#ffffff');
    for (let i = 0; i < 10; i++) for (const u of [-7.7, 6.75]) rect(u, i * 2, 0.95, 2, i % 2 ? '#ffffff' : '#ff3b5c');
  }, true);
  const roadMat = new T.MeshStandardMaterial({ map: asphalt, roughness: 0.82, envMapIntensity: 0 }), landMat = Kit.meadow(new T.MeshLambertMaterial({ vertexColors: true }), 0.35), railMat = new T.MeshLambertMaterial({ color: '#f1ecff', side: T.DoubleSide });
  const win = list => merge(list.map(([x, y, z, w, h, side]) => [side ? box(0.1, h, w) : box(w, h, 0.1), W, mat(x, y, z)]));
  const HOUSES = [ // villa with a flat roof, tower block, beach house; the road is on their +z side
    [merge([[box(9, 13, 7), W, mat(0, -1, 0)], [box(9.8, 0.4, 7.8), '#fff6ea', mat(0, 5.6, 0)], [box(9.4, 0.18, 2.2), '#fff6ea', mat(0, 2.6, 4.3)], ...[-4, 0, 4].map(x => [box(0.14, 0.9, 0.14), INK, mat(x, 3.1, 5.2)]), [box(9.2, 0.1, 0.1), INK, mat(0, 3.5, 5.2)]]), win([[-2.7, 4, 3.55, 2.4, 1.8], [1.5, 4, 3.55, 4, 1.8], [-2.5, 1, 3.55, 2.8, 1.6], [2.5, 1, 3.55, 2.8, 1.6], [4.55, 4, 0, 3, 1.6, 1], [-4.55, 4, 0, 3, 1.6, 1]])],
    [merge([[box(8, 28, 8), W, mat(0, 6, 0)], [box(8.6, 0.5, 8.6), '#fff6ea', mat(0, 20.2, 0)], ...[3, 7, 11, 15].map(y => [box(8.5, 0.18, 1.6), '#fff6ea', mat(0, y, 4.5)])]), win([3, 7, 11, 15].flatMap(y => [[-2, y + 1.6, 4.05, 2.6, 2], [2, y + 1.6, 4.05, 2.6, 2], [4.05, y + 1.6, 0, 4, 1.7, 1], [-4.05, y + 1.6, 0, 4, 1.7, 1]]))],
    [merge([[box(7, 9, 6), W, mat(0, -1, 0)], [new T.CylinderGeometry(0.01, 5.6, 2.6, 4, 1), '#e8694a', mat(0, 4.8, 0, 0, Math.PI / 4, 0)], [box(1.2, 2.2, 0.2), '#3f8fa8', mat(2, 1, 3.05)]]), win([[-1.4, 1.6, 3.05, 2.6, 1.6], [3.55, 1.6, 0, 2.6, 1.6, 1], [-3.55, 1.6, 0, 2.6, 1.6, 1]])]
  ], PAINT = ['#ffb59e', '#ffe08f', '#a6e3d2', '#b6cdfd', '#f8bcdd', '#ffffff', '#ffc98a'];
  const wheels = (w, z, r) => [-1, 1].flatMap(a => [-1, 1].map(b => [cyl(r, r, 0.26, 12), '#2a1f40', mat(a * w, r, b * z, 0, 0, Math.PI / 2)]));
  const GEO = {
    palm: merge([[cyl(0.13, 0.22, 3.2, 7), '#a77a52', mat(0.1, 1.6, 0, 0, 0, -0.07)], [cyl(0.1, 0.13, 3, 7), '#b78a5e', mat(0.5, 4.6, 0, 0, 0, -0.18)], ...[0, 1, 2, 3, 4, 5, 6].map(i => [box(2.6, 0.05, 0.55), i % 2 ? '#2f9e63' : '#3bb673', new T.Matrix4().multiplyMatrices(mat(0.78, 6.1, 0, 0, i / 7 * TAU, 0), mat(1.15, -0.25, 0, 0, 0, -0.42))])]),
    bush: merge([[new T.IcosahedronGeometry(1.1, 0), '#4aa564', mat(0, 0.6, 0)], [new T.IcosahedronGeometry(0.7, 0), '#6cc472', mat(0.9, 0.5, 0.3)], [new T.IcosahedronGeometry(0.35, 0), '#ff6fae', mat(-0.4, 1.3, 0.5)]]),
    lamp: merge([[cyl(0.08, 0.12, 6.4, 6), INK, mat(0, 3.2, 0)], [box(2, 0.1, 0.14), INK, mat(0.9, 6.35, 0)]]),
    car: merge([[box(1.85, 0.62, 4.2), W, mat(0, 0.62, 0)], [box(1.6, 0.56, 2.2), '#33415f', mat(0, 1.18, 0.15)], [box(1.5, 0.1, 1.9), W, mat(0, 1.48, 0.15)], [box(1.7, 0.16, 0.1), '#fff6c8', mat(0, 0.72, -2.1)], [box(1.7, 0.16, 0.1), '#ff3b3b', mat(0, 0.78, 2.1)], ...wheels(0.85, 1.35, 0.34)]),
    van: merge([[box(1.95, 1.75, 4.9), W, mat(0, 1.3, 0)], [box(1.98, 0.6, 1.1), '#33415f', mat(0, 1.65, -1.75)], [box(1.7, 0.7, 0.1), '#33415f', mat(0, 1.65, -2.45)], [box(0.3, 0.1, 2.4), '#ffd61f', mat(-0.5, 2.3, 0.4)], [box(0.3, 0.1, 2.4), '#ff5a7a', mat(0.2, 2.3, 0.4)], [box(1.7, 0.16, 0.1), '#fff6c8', mat(0, 0.7, -2.45)], [box(1.7, 0.2, 0.1), '#ff3b3b', mat(0, 0.8, 2.45)], ...wheels(0.9, 1.6, 0.36)]),
    cone: merge([[new T.ConeGeometry(0.22, 0.68, 8), '#ff6a1f', mat(0, 0.36, 0)], [cyl(0.135, 0.165, 0.13, 8), W, mat(0, 0.36, 0)], [box(0.48, 0.05, 0.48), '#ff6a1f', mat(0, 0.03, 0)]]),
    barrier: merge([[box(2.4, 0.36, 0.12), W, mat(0, 0.85, 0)], ...[-0.9, -0.3, 0.3, 0.9].map(x => [box(0.28, 0.37, 0.14), '#ff6a1f', mat(x, 0.85, 0)]), [box(0.1, 1, 0.5), '#5c5780', mat(-0.95, 0.5, 0)], [box(0.1, 1, 0.5), '#5c5780', mat(0.95, 0.5, 0)]])
  };
  // Chevrons for the outside of bends: `s` is the way they point
  const chevron = s => merge([[box(2.3, 1.2, 0.1), INK, mat(0, 1.55, 0)], [box(0.12, 1.2, 0.12), INK, mat(-0.8, 0.5, 0)], [box(0.12, 1.2, 0.12), INK, mat(0.8, 0.5, 0)], ...[-0.55, 0.15, 0.85].flatMap(x => [[box(0.2, 0.62, 0.04), '#ff4fa3', mat(s * x - s * 0.15, 1.77, 0.07, 0, 0, s * 0.72)], [box(0.2, 0.62, 0.04), '#ff4fa3', mat(s * x - s * 0.15, 1.33, 0.07, 0, 0, -s * 0.72)]])]);
  const COLS = [-42, -34, -26, -19, -13.5, -10, -7.96, -7.7, 7.7, 8.7, 10.5, 13.5, 18, 24, 32], ROAD = [-7.7, -3.8, 0, 3.8, 7.7], ROWS = 20, GRASS = [['#8fc46a', '#6fae62', '#e8c98c', '#c99d70'], ['#c8c868', '#94a84e', '#d8b478', '#a8845c'], ['#c99a70', '#a8744e', '#b8845c', '#8a5c44'], ['#6fae6a', '#4f8a5c', '#9aa88c', '#6f7f70']].map(p => p.map(q => new T.Color(q)));

  const e1 = V(), e2 = V(), e3 = V(), tone = new T.Color(), tone3 = new T.Color();
  function ribbon(cols, material, uv, paint) {
    const nc = cols.length, n = nc * (ROWS + 1), g = new T.BufferGeometry(), idx = []; for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s));
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < nc - 1; c++) { if (!uv && cols[c] === -7.7) continue; const a = r * nc + c, b = a + nc; idx.push(a, a + 1, b, b, a + 1, b + 1); } g.setIndex(idx); const mesh = new T.Mesh(g, material); mesh.receiveShadow = true; mesh.frustumCulled = false;
    return { mesh, shape(i, o) { const { position, normal, uv: t, color } = g.attributes; let k = 0; for (let r = 0; r <= ROWS; r++) { const d = i * LEN + r * LEN / ROWS; for (const u of cols) { spot(u, d, e1); spot(u + (u === -7.7 && !uv ? -0.02 : 0.3), d, e2).sub(e1); spot(u, d + 0.5, e3).sub(e1); e2.cross(e3).normalize(); position.setXYZ(k, e1.x - o.x, e1.y - o.y, e1.z - o.z); normal.setXYZ(k, e2.x, e2.y, e2.z); t.setXY(k, (u + 7.7) / 15.4, d / 20); if (paint) { paint(u, d, tone); color.setXYZ(k, tone.r, tone.g, tone.b); } k++; } } for (const q of [position, normal, t, color]) q.needsUpdate = true; } };
  }
  // One material per kind of object: sharing one between shadowed, tinted and plain objects makes three.js rebuild its settings all the time
  const houseMat = solid.clone(), carMat = solid.clone(), postMat = railMat.clone(), bulbMat = glassMat.clone(); bulbMat.color = glassMat.color;
  function make() {
    const g = new T.Group(), tar = ribbon(ROAD, roadMat, true), side = ribbon(COLS, landMat, false, (u, d, o) => {
      const z = trek.stages[trek.stage(Math.max(0, d))], nx = trek.stages[z.i + 1] || z, q = u > 7.7 ? 2 : 0; if (Math.abs(u) > 7.7 && (u > 0 || u < -9)) { const n = noise(u * 0.3, d * 0.15) * 0.7 + noise(u * 1.7, d * 1.3) * 0.3; o.copy(GRASS[z.p.g][q]).lerp(GRASS[z.p.g][q + 1], n); if (d > z.to - 260) o.lerp(tone3.copy(GRASS[nx.p.g][q]).lerp(GRASS[nx.p.g][q + 1], n), smooth(z.to - 260, z.to, d)); if (u > 20) o.multiplyScalar(0.8); } else o.set('#e9d9d0'); });
    const rail = [0.45, 0.85].map(() => { const q = new T.Mesh(new T.BufferGeometry(), railMat); q.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array((ROWS + 1) * 6), 3)); q.geometry.setAttribute('normal', new T.BufferAttribute(new Float32Array((ROWS + 1) * 6), 3)); const idx = []; for (let r = 0; r < ROWS; r++) idx.push(r * 2, r * 2 + 1, r * 2 + 2, r * 2 + 2, r * 2 + 1, r * 2 + 3); q.geometry.setIndex(idx); q.frustumCulled = false; q.castShadow = true; return q; });
    const P = {}; for (const [k, n, m, s] of [['bush', 24], ['lamp', 3], ['cone', 10], ['barrier', 3]]) P[k] = Kit.props(GEO[k], m || solid, n, s); for (const [k, n] of [['palm', 14], ['palmtall', 6], ['cypress', 22], ['juniper', 16], ['tree', 18], ['boulder', 14], ['shrub', 20], ['lighthouse', 1], ['sail', 3]]) P[k] = Forge.props(k, null, n); P.post = Kit.props(box(0.12, 1, 0.12), postMat, 14); P.bulb = Kit.props(box(0.7, 0.1, 0.3), bulbMat, 3, false); P.left = Kit.props(chevron(-1), neonMat, 6); P.right = Kit.props(chevron(1), neonMat, 6);
    const shell = HOUSES.map(h => Kit.props(h[0], houseMat, 8)), glass = HOUSES.map(h => Kit.props(h[1], glassMat, 8, false)); shell.forEach(s => { s.mesh.receiveShadow = true; });
    g.add(tar.mesh, side.mesh, ...rail, ...Object.values(P).map(p => p.mesh), ...shell.map(p => p.mesh), ...glass.map(p => p.mesh)); scene.add(g); return { g, tar, side, rail, P, shell, glass };
  }
  function fill(c, i) {
    const d0 = i * LEN, o = spot(0, d0, V()), r = rng(41 + (i + 9) * 557), z = here0(d0), all = [...Object.values(c.P), ...c.shell, ...c.glass]; c.g.position.copy(o); c.tar.shape(i, o); c.side.shape(i, o); all.forEach(p => p.clear());
    c.rail.forEach((m, j) => { const h = j ? 0.8 : 0.42, { position, normal } = m.geometry.attributes; for (let q = 0; q <= ROWS; q++) { spot(7.65, d0 + q * LEN / ROWS, e1).sub(o); position.setXYZ(q * 2, e1.x, e1.y + h, e1.z); position.setXYZ(q * 2 + 1, e1.x, e1.y + h + 0.2, e1.z); const th = at(d0 + q * LEN / ROWS).th; normal.setXYZ(q * 2, -Math.cos(th), 0.3, -Math.sin(th)); normal.setXYZ(q * 2 + 1, -Math.cos(th), 0.3, -Math.sin(th)); } position.needsUpdate = normal.needsUpdate = true; });
    const put = (p, u, d, turn = 0, s = 1, color) => { spot(u, d, e1).sub(o); p.put(e1.x, e1.y, e1.z, -at(d).th + turn, s, color); };
    for (let q = 0; q < 10; q++) put(c.P.post, 7.7, d0 + q * 4, 0); put(c.P.lamp, -8.3, d0 + 20); spot(-8.3, d0 + 20, e1).sub(o); { const th = at(d0 + 20).th; c.P.bulb.put(e1.x + Math.cos(th) * 1.7, e1.y + 6.25, e1.z + Math.sin(th) * 1.7, -th); }
    for (let q = 0; q < 3; q++) { const d = d0 + 6 + q * 13 + r() * 3, bend = at(d).k; if (r() < z.homes) { const v = r() < 0.45 ? 0 : r() < 0.5 ? 1 : 2, u = -15.5 - r() * 3, l = 0.5 + r() * 0.6; if (bend > -0.017) { const col = PAINT[Math.floor(r() * PAINT.length)]; put(c.shell[v], u, d, Math.PI / 2, 1, col); put(c.glass[v], u, d, Math.PI / 2, 1, new T.Color(l, l, l)); } } if (bend > -0.012 && r() < z.homes * 0.7) { const v = r() < 0.5 ? 1 : 0, col = PAINT[Math.floor(r() * PAINT.length)], u = -29 - r() * 5; put(c.shell[v], u, d + 5, Math.PI / 2, 1.1, col); put(c.glass[v], u, d + 5, Math.PI / 2, 1.1, new T.Color(0.7, 0.7, 0.7)); } }
    const PLANT = c.P[z.plant]; for (let q = 0; q < 4; q++) if (r() < 0.75) put(PLANT, 9.4 + r() * 1.5, d0 + q * 10 + r() * 5, r() * 6, z.plant === 'tree' ? 0.8 + r() * 0.4 : 0.85 + r() * 0.4); if (z.plant === 'palm') for (let q = 0; q < 3; q++) if (r() < 0.4) put(c.P.palmtall, -10.2, d0 + q * 13 + 3, r() * 6, 0.9 + r() * 0.3);
    for (let q = 0; q < Math.round(13 * (1.25 - z.homes)); q++) put(PLANT, -13 - r() * 24, d0 + r() * LEN, r() * 6, 0.8 + r() * 0.8); if (z.g > 1) for (let q = 0; q < 10; q++) put(c.P.boulder, r() < 0.5 ? -10.4 - r() * 12 : 9.6 + r() * 8, d0 + r() * LEN, r() * 6, 0.4 + r() * 1.1, z.g === 2 ? '#c08a64' : '#9aa49c');
    if (i > 0 && (i * 11) % 37 === 6) { const p = spot(21, d0 + 20, e1).sub(o); c.P.lighthouse.put(p.x, p.y - 0.5, p.z, 0.4, 0.9); } if (i > 0 && HIGH[trek.stage(d0)] < 20) for (let q = 0; q < 2; q++) if (r() < 0.3) { const p = spot(60 + r() * 130, d0 + r() * LEN, e1); c.P.sail.put(p.x - o.x, SEA - o.y, p.z - o.z, r() * 6, 0.9 + r() * 0.4, PAINT[Math.floor(r() * 7)]); }
    for (let q = 0; q < 14; q++) put(q % 2 ? c.P.shrub : c.P.bush, r() < 0.6 ? -9.3 - r() * 2.4 : 9.6 + r() * 5, d0 + r() * LEN, r() * 6, 0.5 + r() * 0.6);
    for (const w of cell(i).works) put(c.P[w.kind], w.u, w.d);
    extend(d0 + LEN + PAD); for (const b of road.bends) if (b.b > d0 && b.a < d0 + LEN) for (let q = 0; q < 4; q++) { const d = lerp(b.a, b.b, 0.3 + q * 0.15); if (d >= d0 && d < d0 + LEN) put(b.side > 0 ? c.P.right : c.P.left, b.side > 0 ? -8.05 : 8.1, d, b.side > 0 ? 0.5 : -0.5, b.side > 0 ? 1 : 1); }
    all.forEach(p => { p.done(); p.mesh.visible = p.mesh.count > 0; });
  }
  const world = Kit.stream({ len: LEN, behind: 2, ahead: 11, make, fill });
  // Fuel cans and the filling-station arch
  const cans = Kit.props(merge([[box(0.62, 0.8, 0.34), '#ff3b5c', mat(0, 0.4, 0)], [box(0.44, 0.1, 0.36), W, mat(0, 0.42, 0, 0, 0, 0.7)], [box(0.44, 0.1, 0.36), W, mat(0, 0.42, 0, 0, 0, -0.7)], [box(0.4, 0.09, 0.14), INK, mat(-0.05, 0.92, 0)], [cyl(0.08, 0.08, 0.24, 8), '#ffd61f', mat(0.24, 0.9, 0, 0, 0, -0.5)]]), solid, 16), ring = Kit.props(new T.TorusGeometry(0.8, 0.07, 6, 24), new T.MeshBasicMaterial({ color: '#ffd61f' }), 16, false); scene.add(cans.mesh, ring.mesh);
  const arch = new T.Group(); scene.add(arch); { const sign = canvas(1024, 160, (g, w, h) => { g.fillStyle = '#ffd61f'; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.font = 'italic 900 138px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FUEL', w / 2, h / 2 + 8); for (const x of [120, 260, 764, 904]) { g.beginPath(); g.moveTo(x - 26, h); g.lineTo(x + 8, h); g.lineTo(x + 38, 0); g.lineTo(x + 4, 0); g.fill(); } }), face = new T.MeshBasicMaterial({ map: sign }), edge = new T.MeshBasicMaterial({ color: INK }); const m = new T.Mesh(box(15.4, 2.2, 0.5), [edge, edge, edge, edge, face, face]); m.position.y = 6.6; const legs = new T.Mesh(merge([[box(0.7, 7.8, 0.9), '#ff4fa3', mat(-8, 3.9, 0)], [box(0.7, 7.8, 0.9), '#ff4fa3', mat(8, 3.9, 0)]]), solid); legs.castShadow = m.castShadow = true; arch.add(m, legs); }

  // ---------- traffic ----------
  const movers = { car: Forge.props('car', null, 8), hatch: Forge.props('hatch', null, 8), taxi: Forge.props('taxi', null, 6), van: Forge.props('van', null, 8), bus: Forge.props('bus', null, 5) }, KINDS = ['car', 'van', 'hatch', 'taxi', 'bus']; for (const k in movers) scene.add(movers[k].mesh);
  const CAR = ['#ffffff', '#ffcf3f', '#4cc3ff', '#ff6b5e', '#8ee08a', '#b79bff']; let traffic = [];
  const newCar = (side, d) => ({ u: side * 3.3, d, v: side > 0 ? 17 + Math.random() * 5 : -(14 + Math.random() * 6), van: [0, 0, 0, 2, 2, 2, 3, 1, 1, 4][Math.floor(Math.random() * 10)], color: CAR[Math.floor(Math.random() * 6)], hit: 0 });

  // ---------- the car ----------
  const root = new T.Group(), body = new T.Group(); scene.add(root); root.add(body); const PINK = '#ff4fa3', brakeMat = new T.MeshBasicMaterial({ color: '#ff3b3b' });
  { // The body and the cabin are side views pushed out to full width, with rounded edges
    const side = (draw, w, r) => { const p = new T.Shape(); draw(p); const g = new T.ExtrudeGeometry(p, { depth: w - 2 * r, bevelThickness: r, bevelSize: r * 0.8, bevelSegments: 2, curveSegments: 9, steps: 1 }); g.translate(0, 0, r - w / 2); g.rotateY(-Math.PI / 2); return g; };
    const shell = side(p => { p.moveTo(2.08, 0.34); p.lineTo(2.14, 0.6); p.lineTo(2.02, 0.84); p.lineTo(1.3, 0.88); p.lineTo(-0.7, 0.82); p.lineTo(-1.75, 0.68); p.lineTo(-2.08, 0.54); p.lineTo(-2.12, 0.34); p.lineTo(-1.8, 0.34); p.absarc(-1.32, 0.35, 0.47, Math.PI, 0, true); p.lineTo(0.85, 0.34); p.absarc(1.32, 0.35, 0.47, Math.PI, 0, true); p.lineTo(2.08, 0.34); }, 1.84, 0.1);
    const flare = new T.TorusGeometry(0.5, 0.075, 6, 14, Math.PI), DEEP = '#d92f82', post = (x, z0, y0, z1, y1, w) => { const l = Math.hypot(z1 - z0, y1 - y0); return [box(0.07, 0.05, l), PINK, mat(x, (y0 + y1) / 2, (z0 + z1) / 2, -Math.atan2(y1 - y0, z1 - z0), 0, w)]; };
    const m = new T.Mesh(merge([[shell, PINK, mat(0, 0, 0)], [box(1.44, 0.07, 1.42), '#1d1438', mat(0, 0.87, 0.4)], [box(1.34, 0.05, 0.05), PINK, mat(0, 1.24, -0.2)], [box(1.3, 0.1, 0.2), INK, mat(0, 0.93, -0.36, 0.2, 0, 0)], ...[-1, 1].flatMap(s => [post(s * 0.68, -0.76, 0.85, -0.2, 1.24, s * 0.1), [box(0.08, 0.1, 1.5), PINK, mat(s * 0.75, 0.9, 0.42)], [box(0.5, 0.42, 0.13), DEEP, mat(s * 0.36, 1.05, 0.8, 0.16, 0, 0)], [box(0.26, 0.15, 0.1), DEEP, mat(s * 0.36, 1.33, 0.85, 0.16, 0, 0)]]), [box(1.5, 0.08, 0.34), PINK, mat(0, 0.92, 1.2)], [new T.TorusGeometry(0.15, 0.022, 6, 16), INK, mat(-0.36, 1.06, -0.16, -0.5, 0, 0)],
      ...[-0.27, 0.27].flatMap(x => [[box(0.3, 0.025, 1.12), W, mat(x, 0.845, -1.24, -0.135, 0, 0)], [box(0.3, 0.025, 0.4), W, mat(x, 0.965, 1.86, 0.06, 0, 0)]]),
      [box(1.98, 0.09, 0.42), INK, mat(0, 0.25, -2.06)], [box(1.5, 0.12, 0.08), INK, mat(0, 0.44, -2.21)], [box(1.86, 0.2, 0.34), INK, mat(0, 0.32, 2.12)], ...[-0.45, -0.15, 0.15, 0.45].map(x => [box(0.05, 0.16, 0.3), '#120c26', mat(x, 0.24, 2.28)]), ...[-1, 1].flatMap(s => [[box(0.12, 0.13, 1.66), INK, mat(s * 0.93, 0.3, 0)], [box(0.44, 0.11, 0.08), '#fff6c8', mat(s * 0.6, 0.6, -2.17, 0.25, 0, 0)], [box(0.2, 0.13, 0.14), PINK, mat(s * 0.98, 0.98, -0.42)], [box(0.03, 0.06, 0.34), INK, mat(s * 0.935, 0.72, 0.55)], [box(0.03, 0.42, 0.02), DEEP, mat(s * 0.932, 0.6, 0.72)], ...[-1.32, 1.32].map(z => [flare, DEEP, mat(s * 0.92, 0.35, z, 0, Math.PI / 2, 0)])]),
      [box(1.86, 0.06, 0.46), PINK, mat(0, 1.33, 2.02, 0.16, 0, 0)], ...[-1, 1].flatMap(s => [[box(0.05, 0.28, 0.54), DEEP, mat(s * 0.94, 1.32, 2.02)], [box(0.07, 0.46, 0.2), INK, mat(s * 0.55, 1.1, 1.96, -0.12, 0, 0)]]), [box(0.46, 0.14, 0.04), '#ffe9a8', mat(0, 0.52, 2.27)], ...[-0.5, 0.5].map(x => [cyl(0.075, 0.075, 0.3, 10), '#cfc7dc', mat(x, 0.34, 2.3, Math.PI / 2, 0, 0)])]), solid); m.castShadow = true; body.add(m);
    for (const x of [-0.6, 0.6]) { const t = new T.Mesh(box(0.5, 0.12, 0.06), brakeMat); t.position.set(x, 0.7, 2.24); body.add(t); } }
  // Whoever is driving, at the wheel; the windscreen in front of them
  const pilot = Forge.rider(body, { top: '#ffd61f', legs: '#2c3f8f', skin: '#c98a62', hat: '#ff5a7a', shoe: '#ffffff', head: 'cap', sleeves: false, own: ['top', 'legs', 'skin', 'hat', 'shoe'] }); { const m = new T.Mesh(new T.PlaneGeometry(1.32, 0.66), new T.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false })); m.position.set(0, 1.04, -0.47); m.rotation.x = -0.96; body.add(m); }
  function sit(turn, lean) { const x = -0.36, a = turn * 0.9, h = s => V(x + s * 0.15 * Math.cos(a), 1.07 + s * 0.13 * Math.sin(-a), -0.17), c = V(x + lean * 0.05, 1.22, 0.42); pilot.set({ hip: V(x, 0.8, 0.5), chest: c, neck: V(c.x + lean * 0.03, 1.37, 0.38), hipX: V(1, 0, 0), chestX: V(1, 0, 0), feet: [V(x - 0.12, 0.45, -0.25), V(x + 0.12, 0.45, -0.25)], hands: [h(-1), h(1)], knee: [V(0, 0.3, -1).normalize(), V(0, 0.3, -1).normalize()], elbow: [V(-0.8, -0.5, 0.2).normalize(), V(0.8, -0.5, 0.2).normalize()], headY: -turn * 0.35, headZ: -lean * 0.12 }); }
  const tyre = merge([[cyl(0.36, 0.36, 0.28, 22), '#241a3c', mat(0, 0, 0, 0, 0, Math.PI / 2)], [cyl(0.25, 0.25, 0.292, 18), '#5a4620', mat(0, 0, 0, 0, 0, Math.PI / 2)], [cyl(0.06, 0.06, 0.32, 8), '#fff3c0', mat(0, 0, 0, 0, 0, Math.PI / 2)], ...[0, 1, 2, 3, 4].map(i => { const r = i / 5 * TAU; return [box(0.31, 0.21, 0.075), '#ffd61f', mat(0, Math.cos(r) * 0.13, Math.sin(r) * 0.13, r, 0, 0)]; })]), tyres = [[-0.82, -1.32], [0.82, -1.32], [-0.82, 1.32], [0.82, 1.32]].map(([x, z]) => { const h = new T.Group(), m = new T.Mesh(tyre, solid); m.castShadow = true; h.position.set(x, 0.36, z); h.add(m); root.add(h); return h; });
  const beam = new T.SpotLight('#ffeab8', 0, 85, 0.55, 0.7, 1); scene.add(beam, beam.target);
  // Tyre marks: a loop of short dark strips
  const MARKS = 260, marks = new T.InstancedMesh(new T.PlaneGeometry(0.26, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#2a1f40', transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), MARKS); marks.frustumCulled = false; marks.count = 0; scene.add(marks); let mark = 0; const prev = [null, null], dm = new T.Object3D();
  function skid(on) { for (const i of [0, 1]) { const p = V(i ? 0.88 : -0.88, 0.03, 1.32).applyMatrix4(root.matrixWorld); if (on && prev[i]) { const l = p.distanceTo(prev[i]); if (l < 0.35) continue; if (l < 4) { dm.position.addVectors(p, prev[i]).multiplyScalar(0.5); dm.position.y += 0.015; dm.scale.set(1, 1, l * 1.05); dm.lookAt(p.x, p.y + 0.015, p.z); dm.updateMatrix(); marks.setMatrixAt(mark, dm.matrix); mark = (mark + 1) % MARKS; marks.count = Math.min(MARKS, marks.count + 1); marks.instanceMatrix.needsUpdate = true; } } prev[i] = on ? p : null; } }

  // ---------- rules ----------
  function reset(G, title, from = 0) {
    seed = title ? 9 : Live.seed(); lay(); cells.clear(); const d = title ? 262 : from + 6;
    Object.assign(G, { d, u: title ? -1 : 2, v: title ? 0 : 12, a: title ? 0.5 : 0, move: 0, steer: 0, drift: 0, slip: 0, held: 0, pot: 0, links: 0, linkT: 0, boost: 0, fuel: 1, dry: 0, down: 0, safe: 0, spin: 0, bump: 0, score: 0, time: 0, stop: Math.floor(d / STATION) + 1, cans: 0, falls: 0, best: 0, longest: 0, warn: false, y: 0, cam: 0, tip: false });
    world.reset(d); A.reset(); marks.count = 0; mark = 0; prev[0] = prev[1] = null; traffic = []; for (let i = 0; i < (title ? 0 : here0(d).cars); i++) traffic.push(newCar(i % 2 ? 1 : -1, d + 130 + i * 60)); G.cam = at(d).th;
  }
  function crash(api, why) {
    const G = api.G; if (G.down > 0 || G.safe > 0 || G.won > 0) return; Object.assign(G, { down: TUNE.down, spin: 1, drift: 0, slip: 0, pot: 0, links: 0, linkT: 0, boost: 0, held: 0, shake: 1 }); G.v *= 0.35; G.falls++; G.fuel = Math.max(0, G.fuel - 0.04); api.say(why, 'bad'); api.combo(''); api.buzz(110); const p = spot(G.u, G.d, e1); fx.burst(p.x, p.y + 0.5, p.z, 34, 6, 0.4, ['#ffd61f', '#ffffff', PINK], 9);
    S.tone(0, { hz: 130, to: 34, len: 0.4, vol: 0.55, type: 'sine' }); S.hiss({ len: 0.5, vol: 0.4, f: 1400, type: 'bandpass' }); api.hurt('The car is wrecked');
  }
  function bank(api) {
    const G = api.G, n = Math.min(6, G.links), p = Math.round(G.pot * n); G.pot = 0; G.links = 0; G.linkT = 0; api.combo(''); if (p < 60) return; G.score += p; if (p > G.best) G.best = p; api.say(`${n > 1 ? n + ' linked slides' : 'Slide'} +${p.toLocaleString()}`, p > 1500 ? 'big' : ''); [0, 4, 7].forEach((q, i) => S.tone(72 + q + n, { t: i * 0.06, vol: 0.14 }));
  }
  function endSlide(api) { const G = api.G, level = G.held > 2.3 ? 3 : G.held > 1.25 ? 2 : G.held > 0.55 ? 1 : 0; G.drift = 0; G.longest = Math.max(G.longest, G.held); if (level) { G.boost = Math.max(G.boost, 0.35 + level * 0.45); G.linkT = TUNE.chain; S.tone(0, { hz: 260, to: 900 + level * 250, len: 0.3, vol: 0.12, type: 'sawtooth' }); S.hiss({ len: 0.35, vol: 0.18, f: 1800 }); } G.held = 0; }
  const extra = (api, name, pts) => { api.G.score += pts; api.say(`${name} +${pts}`); S.tone(0, { hz: 900, to: 1500, len: 0.12, vol: 0.08, type: 'sine' }); };
  function step(dt, api) {
    const { G, I } = api, ix = I.x, pd = G.d, r = at(G.d), hard = trek.t(G.d), grip = gripAt(G.d); I.taps.length = 0; I.buffer = 0; G.time += dt; G.safe = Math.max(0, G.safe - dt); G.boost = Math.max(0, G.boost - dt); G.bump = Math.max(0, G.bump - dt * 4);
    const live = G.down <= 0, dry = G.fuel <= 0; if (live) G.fuel = Math.max(0, G.fuel - dt / trek.ramp(G.d, ...TUNE.tank)); G.steer = damp(G.steer, live ? ix : 0, 11, dt);
    if (!live) { G.down -= dt; G.spin = Math.max(0, G.spin - dt / (TUNE.down * 0.85)); G.v = Math.max(3, G.v - 16 * dt); G.move = damp(G.move, 0, 6, dt); G.a = damp(G.a, 0, 6, dt); G.u = damp(G.u, clamp(G.u, -4, 4), 3, dt); if (G.down <= 0) { G.down = 0; G.spin = 0; G.safe = 1.4; G.v = Math.max(G.v, 14); } }
    else if (G.drift) { // sliding: steer into it to tighten, away to widen
      const s = G.drift, into = ix * s; G.held += dt; G.slip = damp(G.slip, s * (0.5 + 0.2 * into), 6, dt); G.move += (s * (0.72 + 0.62 * into) * lerp(0.75, 1, smooth(0.7, 1, grip)) - r.k * G.v * Math.cos(G.move)) * dt; const top = G.boost > 0 ? TUNE.boost : TUNE.slide; G.v += (dry ? -8 : (top - G.v) * (G.v > top ? 0.7 : 0.5)) * dt;
      G.pot += Math.abs(G.slip) * G.v * 11 * dt; const tail = 7.1 - Math.abs(G.u); if (tail < 1.5 && G.u * s < 0) { G.pot += 260 * dt; if (!G.kiss) { G.kiss = true; api.say('Wall ride'); } } else G.kiss = false;
      if (!I.hold || G.v < 11) endSlide(api);
    } else {
      G.slip = damp(G.slip, 0, 7, dt); const max = Math.min(1.5, TUNE.grip * grip / Math.max(8, G.v)), turn = ix * max; G.move += (turn - r.k * G.v * Math.cos(G.move)) * dt;
      const top = G.boost > 0 ? TUNE.boost : TUNE.top; G.v += (dry ? -7 : I.y < -0.2 ? TUNE.brake * I.y : G.v > top ? (top - G.v) * 0.9 : TUNE.accel * (G.boost > 0 ? 2.2 : 1) * (1 - (G.v / top) ** 2 * 0.98)) * dt; G.v = Math.max(0, G.v);
      if (I.hold && G.v > 13 && Math.abs(ix) > 0.25) { G.drift = Math.sign(ix); G.held = 0; G.links++; G.kiss = false; S.hiss({ len: 0.2, vol: 0.2, f: 2600, type: 'bandpass' }); if (G.links > 1) S.tone(74 + G.links * 2, { len: 0.14, vol: 0.1, type: 'square' }); }
      if (G.linkT > 0 && !G.drift && (G.linkT -= dt) <= 0) bank(api); else if (!G.drift && G.links && G.linkT <= 0) bank(api);
    }
    G.move = clamp(G.move, -1.25, 1.25); G.a = damp(G.a, G.move + G.slip, 16, dt); G.u += Math.sin(G.move) * G.v * dt; G.d += Math.cos(G.move) * G.v * dt / Math.max(0.5, 1 - G.u * r.k); G.y = spot(G.u, G.d, e1).y;
    // Walls: a glancing touch costs speed, a straight hit ends the slide
    if (Math.abs(G.u) > EDGE) { const s = Math.sign(G.u), hit = Math.sin(G.move) * s * G.v; G.u = s * EDGE; if (hit > lerp(18, 13, hard) && live) crash(api, s > 0 ? 'Into the rail' : 'Into the wall'); else if (hit > 0) { G.move = 0; if (hit > 2.5) { G.v *= 1 - hit * 0.018; if (G.bump <= 0) { G.fuel = Math.max(0, G.fuel - 0.025); S.hiss({ len: 0.18, vol: 0.25, f: 1100, type: 'bandpass' }); api.buzz(20); } G.bump = 1; G.shake = Math.max(G.shake, 0.3); } fx.puff(e1.x + s * Math.cos(r.th), e1.y + 0.5, e1.z, rnd(2), 2 + Math.random() * 2, rnd(2), 0.12, 0.4, '#ffd61f'); } }

    for (const i of [Math.floor(G.d / LEN), Math.floor(pd / LEN)]) { const c = cell(i);
      for (const q of c.cans) if (!q.got && Math.abs(q.d - G.d) < 1.8 && Math.abs(q.u - G.u) < 1.75) { q.got = true; G.fuel = Math.min(1, G.fuel + TUNE.can); G.cans++; G.score += 100; api.say('Fuel', 'time'); S.tone(79, { len: 0.12, vol: 0.18 }); S.tone(84, { t: 0.07, len: 0.25, vol: 0.18 }); }
      for (const w of c.works) if (!w.hit && Math.abs(w.d - G.d) < 1.7 && Math.abs(w.u - G.u) < (w.kind === 'cone' ? 1.1 : 1.9)) { w.hit = true; if (w.kind === 'cone') { G.v *= 0.95; S.tone(0, { hz: 300, to: 160, len: 0.1, vol: 0.2 }); fx.burst(e1.x, e1.y, e1.z, 8, 5, 0.3, '#ff6a1f'); } else crash(api, 'Roadworks'); } }
    if (G.state !== 'play') return; if (grip < 0.85 && !G.wet) { G.wet = true; api.say('Wet road. Turn in early', 'hint'); } if (grip > 0.98) G.wet = false;
    traffic.forEach((c, i) => {
      const was = c.d - G.d; c.d += c.v * dt; const now = c.d - G.d; if (c.hit > 0) c.hit -= dt;
      if (now < -50) { traffic[i] = newCar(Math.random() < 0.5 ? 1 : -1, G.d + 230 + Math.random() * lerp(260, 120, hard)); return; }
      if (Math.abs(now) < (c.van === 4 ? 6 : c.van ? 4.1 : 3.7) && Math.abs(G.u - c.u) < 1.75 && live && G.safe <= 0 && c.hit <= 0 && G.v - c.v < 10) { c.hit = 1.2; G.v = Math.max(4, c.v * 0.85); c.v += 3; G.fuel = Math.max(0, G.fuel - 0.03); G.shake = 0.4; S.hiss({ len: 0.16, vol: 0.3, f: 900, type: 'bandpass' }); api.say('Bumped', 'bad'); }
      else if (Math.abs(now) < (c.van === 4 ? 6 : c.van ? 4.1 : 3.7) && Math.abs(G.u - c.u) < 1.75 && live && G.safe <= 0 && c.hit <= 0) { c.hit = 3; c.v = Math.abs(c.v) * 0.5; crash(api, ['Traffic', 'Hit a van', 'Traffic', 'Hit a taxi', 'Hit a bus'][c.van]); }
      else if (was > 0 && now <= 0 && live && G.safe <= 0 && c.hit <= 0) { if (Math.abs(G.u - c.u) < 2.5) extra(api, G.drift ? 'Sideways pass' : 'Close pass', G.drift ? 400 : 80); }
      else if (c.v < 0 && now > 0 && now < 40 && !c.honk && Math.abs(G.u - c.u) < 1.6 && live) { c.honk = true; S.tone(65, { len: 0.35, vol: 0.07, type: 'square' }); S.tone(69, { len: 0.35, vol: 0.06, type: 'square' }); }
    });
    if (G.state !== 'play') return; if (traffic.length < here0(G.d).cars) traffic.push(newCar(Math.random() < 0.5 ? 1 : -1, G.d + 260 + Math.random() * 80));
    const line = G.stop * STATION; if (G.d >= line) { G.stop++; G.fuel = Math.min(1, G.fuel + TUNE.station); G.score += 500; cells.delete(Math.floor(G.d / LEN) - 4); api.say('Filling station +500', 'time'); S.tone(76, { vol: 0.2 }); S.tone(83, { t: 0.08, vol: 0.2, len: 0.4 }); }
    if (G.drift || G.linkT > 0) api.combo(`${Math.round(G.pot).toLocaleString()} x ${Math.min(6, G.links)}`);
    G.score += Math.max(0, G.d - pd) * TUNE.scale; if (G.fuel < 0.2 && !G.warn && live) { G.warn = true; api.say('Low on fuel. Grab the red cans', 'hint'); } if (G.fuel > 0.3) G.warn = false;
    if (!G.tip && G.time > 6 && !G.links && !G.best) { const b = bendAt(G.d); if (b && b.a - G.d < 30) { G.tip = true; api.say(Kit.coarse ? 'Hold Slide while you steer into the bend' : 'Hold Space while you steer into the bend', 'hint'); } }
    if (dry && live && (G.dry += dt) > 0.4 && G.v < 4) { if (G.pot > 0) bank(api); S.tone(57, { len: 0.7, vol: 0.2 }); S.tone(50, { t: 0.2, len: 0.9, vol: 0.2 }); api.finish('Out of fuel', stats(G), `${Math.round(G.d)} m`); } else if (!dry) G.dry = 0;
    smoke(G, dt);
  }
  const stats = G => [['Distance', Math.round(G.d).toLocaleString() + ' m'], ['Longest slide', G.longest ? G.longest.toFixed(1) + ' s' : 'None yet'], ['Best chain', G.best ? G.best.toLocaleString() : 'None yet'], ['Fuel cans', G.cans]];
  function smoke(G, dt) {
    const p = spot(G.u, G.d, e2), th = at(G.d).th + G.a, bx = p.x - Math.sin(th) * 1.5, bz = p.z + Math.cos(th) * 1.5;
    if (G.drift || G.down > 0) for (const s of [-1, 1]) if (Math.random() < dt * 48) fx.puff(bx + Math.cos(th) * s * 0.9, p.y + 0.2, bz + Math.sin(th) * s * 0.9, rnd(1.4), 0.8 + Math.random() * 1.4, rnd(1.4), 0.6 + Math.random() * 0.5, 0.7 + Math.random() * 0.4, G.held > 2.3 ? '#ffb3dc' : G.held > 1.25 ? '#ffe7a0' : '#ffffff', -0.6, 1.8);
    if (G.boost > 0) for (const s of [-0.5, 0.5]) if (Math.random() < dt * 60) fx.puff(bx - Math.sin(th) * 0.8 + Math.cos(th) * s, p.y + 0.36, bz + Math.cos(th) * 0.8 + Math.sin(th) * s, rnd(0.6), 0.3, rnd(0.6), 0.42, 0.22, Math.random() < 0.5 ? '#ffd61f' : '#4cc3ff', 0, -0.5);
  }

  // ---------- drawing ----------
  const p1 = V(), p2 = V(), here = V(); let roll = 0, spun = 0;
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title', tall = C.tall; world.update(G.d); A.set(G.d); glassMat.color.copy(A.now.glass).lerp(tone.set('#ffffff'), 0.1); seaU.t.value = clock;
    const r = at(G.d), night = A.now.night; spot(G.u, G.d, here); const slope = Math.atan(rise(G.d + 1) - rise(G.d - 1)) / 2, t = G.spin; root.position.copy(here); root.rotation.set(slope, -(r.th + G.a) - t * t * TAU * 1.5, -clamp(r.k * 5, -0.11, 0.11), 'YXZ');
    roll = damp(roll, clamp(-G.slip * 0.12 - G.steer * 0.05, -0.12, 0.12), 8, dt); body.rotation.set(G.boost > 0 ? 0.025 : api.I.y < -0.2 ? -0.03 : 0, 0, roll); body.position.y = G.v > 3 ? Math.sin(clock * 38) * 0.006 : 0; spun -= G.v * dt / 0.35; sit(title ? 0.5 : clamp(G.steer + G.slip * 0.8, -1, 1), clamp(G.slip * 1.4 + G.steer * 0.4, -1, 1)); tyres.forEach((h, i) => { h.rotation.y = i < 2 ? clamp(-G.slip * 0.8 - (G.drift ? 0 : G.steer * 0.35), -0.6, 0.6) + (title ? 0.35 : 0) : 0; h.children[0].rotation.x = spun; }); root.updateMatrixWorld();
    root.visible = !(G.safe > 0 && G.down <= 0 && Math.floor(clock * 14) % 2); brakeMat.color.set(api.I.y < -0.2 && G.state === 'play' ? '#ff8080' : night > 0.4 ? '#ff2b2b' : '#c8203a'); skid(!!G.drift && G.state === 'play');
    const th = r.th + G.a; beam.intensity = 300 * smooth(0.2, 0.8, night); beam.position.set(here.x + Math.sin(th) * 1.8, here.y + 0.8, here.z - Math.cos(th) * 1.8); beam.target.position.set(here.x + Math.sin(th) * 24, here.y - 0.4, here.z - Math.cos(th) * 24);
    cans.clear(); ring.clear(); const i0 = Math.floor(G.d / LEN); for (let i = i0; i < i0 + 8; i++) for (const q of cell(i).cans) if (!q.got) { spot(q.u, q.d, p1); const y = p1.y + 0.35 + Math.sin(clock * 3 + q.d) * 0.1; cans.put(p1.x, y, p1.z, clock * 2 + q.d, 1.25); ring.put(p1.x, y + 0.5, p1.z, -at(q.d).th, 1.15); } cans.done(); ring.done();
    for (const k in movers) movers[k].clear(); for (const c of traffic) if (c.d > G.d - 60 && c.d < G.d + 420) { spot(c.u, c.d, p1); const q = at(c.d); movers[KINDS[c.van] || 'car'].put(p1.x, p1.y, p1.z, -q.th + (c.v < 0 ? Math.PI : 0) + (c.hit > 0 ? c.hit * 2 : 0), 1, c.color); } for (const k in movers) movers[k].done();
    const g = Math.max(1, G.d - 30 < (G.stop - 1) * STATION ? G.stop - 1 : G.stop) * STATION; spot(0, g, p1); arch.position.copy(p1); arch.rotation.y = -at(g).th;
    const fast = clamp(G.v / TUNE.boost, 0, 1);
    if (title) { const a = r.th + 2.62 + (calm ? 0 : Math.sin(clock * 0.3) * 0.08), l = tall ? 7.5 : 5.6; p1.set(here.x - Math.sin(a) * l, here.y + 1.25, here.z + Math.cos(a) * l); const f = tall ? 0 : 1.7; p2.set(here.x + Math.cos(a) * -f, here.y + (tall ? 1.9 : 0.95), here.z + Math.sin(a) * -f); C.aim(p1, p2, tall ? 62 : 50, dt, [99, 99, 99]); }
    else {
      const look = r.th + G.move * 0.55 + r.k * 9; if (!Number.isFinite(G.cam)) G.cam = look; G.cam = damp(G.cam, look, 6.5, dt); const q = G.state === 'over' ? Math.min(1, G.overT / 2.5) : 0, back = lerp(6.4, 7.6, fast) + q * 7, a = G.cam + q * 0.5, sx = Math.sin(a), cz = Math.cos(a);
      p1.set(here.x - sx * back, here.y + 2.55 + q * 4, here.z + cz * back); p2.set(here.x + sx * 8, here.y + 1.05 + (rise(G.d + 12) - rise(G.d)) * 0.5, here.z - cz * 8); C.aim(p1, p2, lerp(58, calm ? 62 : G.boost > 0 ? 82 : 74, fast * fast), dt, q ? [4, 4, 4] : [60, 14, 60], calm ? 0 : G.slip * 0.05, clock);
    }
    sea.position.set(here.x, SEA, here.z); for (const m of [far, city]) m.position.set(C.cam.position.x, 0, C.cam.position.z); A.follow(C.cam, here.x + Math.sin(r.th) * 20, here.y, here.z - Math.cos(r.th) * 20, clock);
  }

  const S = Kit.sound({
    layers: { engine: ['engine', 60, 1], wind: ['bandpass', 520, 0.7], tyres: ['bandpass', 1900, 5] },
    music: { bpm: 116, chords: [[45, 52, 57, 60, 67], [41, 48, 53, 60, 64], [48, 55, 60, 64, 71], [43, 50, 55, 62, 65]], bass: 'x.x.x.x.x.x.x.xo', bassType: 'sawtooth', arp: '0.3.2.4.1.3.2.4.', lead: 'sawtooth', arpVol: 0.035, ring: 0.22, up: 12, kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx', melody: { on: 'x..x..x...x.x...', notes: [76, 79, 84, 83, 79, 76, 74, 72] } }
  });
  const letters = {
    place: d => ({ u: (at(d).k > 0 ? 1 : -1) * (1 + Math.random() * 3.5) }), pos(o, out) { spot(o.u, o.d, out); out.y += 1.35; return out; }, me: G => spot(G.u, G.d, V()), turn: o => -at(o.d).th, perk(G) { G.fuel = 1; G.boost = 2.5; return 'Full tank'; }
  };
  const r2 = v => Math.round(v * 100) / 100;
  const live = {   // traffic, and which cans are gone
    pack: G => ({ _tr: traffic.map(c => [c.u, r2(c.d - c.v * G.time), r2(c.v), c.van, CAR.indexOf(c.color)]), _cn: [-1, 0, 1].flatMap(j => cell(Math.max(0, Math.floor(G.d / LEN) + j)).cans.filter(q => q.got).map(q => Math.round(q.d))) }),
    unpack(G, X) { if (Array.isArray(X._tr)) traffic = X._tr.slice(0, 18).map(([u, d, v, van, c]) => ({ u: +u || 0, d: d + v * G.time, v, van: van >= 0 && van < 5 ? Math.floor(van) : 0, color: CAR[c] || CAR[0], hit: 0 })); if (Array.isArray(X._cn)) for (const d of X._cn) if (d > 0 && d < 60000) for (const q of cell(Math.floor(d / LEN)).cans) if (Math.abs(q.d - d) < 1) q.got = true; },
    after(G, was, dt) { smoke(G, dt); if (G.down > 0 && !(was.down > 0)) { const p = spot(G.u, G.d, e1); fx.burst(p.x, p.y + 0.5, p.z, 34, 6, 0.4, ['#ffd61f', '#ffffff', PINK], 9); } }
  };
  const run = Kit.run({
    letters, live,
    id: 'drive', carry: { lead: 6, keys: 'fuel cans longest stop' }, trek, stats, stage(G) { G.fuel = 1; }, coast(G) { G.fuel = 1; }, scene, fx, sound: S, reset, step, draw, meter: 'Fuel', play: 'Start driving', again: 'Drive again', action: 'Slide',
    blurb: 'Slide through every bend of the coast road. Link the slides together for points, and grab fuel to keep going. Every crash costs a life.',
    keys: [['← →', 'Steer'], ['Space', 'Hold in a bend to slide'], ['Let go', 'Speed boost; longer slides give more'], ['↓', 'Brake']], touch: 'Drag to steer. Hold Slide in a bend, then let go for a speed boost. Drive through the red cans for fuel.',
    intro: ['Steer into the bend and hold Space to slide', 'Steer into the bend and hold Slide'],
    hud: G => ({ mult: 'x' + Math.max(1, Math.min(6, G.links)), hot: G.links > 1, speed: G.v, right: Math.round(G.d).toLocaleString() + ' m', meter: Math.ceil(G.fuel * 100) + '%', fill: G.fuel, near: G.fuel < 0.2 }),
    hear: (s, G) => { const on = G.state === 'play', gear = G.v < 12 ? G.v / 12 : G.v < 24 ? 0.4 + (G.v - 12) / 20 : G.v < 36 ? 0.45 + (G.v - 24) / 22 : 0.5 + (G.v - 36) / 34; s.set('engine', on && G.down <= 0 && G.fuel > 0 ? 0.065 + (G.boost > 0 ? 0.03 : 0) : 0, 48 + gear * 82 + (G.drift ? 24 : 0)); s.set('wind', on ? 0.02 + (G.v / 50) ** 2 * 0.16 : 0.02, 300 + G.v * 18); s.set('tyres', on && (G.drift || G.down > 0) ? 0.09 + Math.abs(G.slip) * 0.12 : 0, 1500 + Math.abs(G.slip) * 900); s.update(on, G.links / 5 + (G.boost > 0 ? 0.3 : 0)); }
  });
  return Kit.expose(run, { TUNE, at, spot, cell, bendAt, get traffic() { return traffic; } });
})();
