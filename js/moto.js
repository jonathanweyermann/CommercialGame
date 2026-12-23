/* Holeshot: a motocross knockout. Eight riders, a gate every few hundred metres, and the last one through is out.
   The hills and bends are a real slickrock trail from js/courses.js; jumps are built on top of it. */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, box, canvas } = Kit;
  const LEN = 70, HALF = 7, GATE = 420, HEAT = GATE * 7;
  const TUNE = { gravity: 21, top: 25, turbo: 33, accel: 10, heatUp: 0.3, cool: 0.13, stall: 2.3, down: 1.5, rival: [21.2, 23.5, 25.9], rivalGate: 0.12, turn: [2.4, 1.6], air: 0.5, scale: 2 };
  const scene = new T.Scene(), fx = Kit.particles(scene, 1100);

  // ---------- the track ----------
  // Three real trails near Moab, joined end to end: Slickrock, Porcupine Rim and White Rim.
  const way = Course.make(Courses.slickrock, { grade: g => clamp(g * 1.12, -0.26, 0.26), head: 0.5, gain: 0.95, leak: 0.86, tilt: o => o < 30 ? 0.3 : 0.55 });
  const { centre, bend } = way, roll = way.y, WALL = HALF + 9.5;
  // Ten heats of seven gates. a, b: dark and light stone; t: colour of the track; grow: how much of cactus, sage, juniper, spruce, dead trees; mud, rocks: how often; arch: one every so many stretches; grip: how well the tyres hold
  const trek = Trek.make('moto', { lives: 5, unit: 'trail', side: d => centre(d), alt: d => roll(d), place: d => ({ x: centre(d), y: roll(d), z: -d, ry: -Math.atan(bend(d)), w: 17.5, h: 8.4 }), stages: [
    ['Slickrock', 0, '', { a: [.60, .21, .09], b: [.93, .50, .25], t: [1, 1, 1], grow: [.1, .3, .12, 0, 0], mud: 0.15, rocks: 0, arch: 11, grip: 1 }],
    ['Cactus Flats', 4, '', { a: [.68, .30, .12], b: [.98, .66, .34], t: [1.12, 1.14, 1.05], grow: [.34, .2, .02, 0, 0], mud: 0.25, rocks: 0, arch: 9, grip: 1 }],
    ['Sandstorm', 1, 'dust 1', { a: [.66, .30, .13], b: [.95, .62, .34], t: [1.1, 1.05, .95], grow: [.08, .34, 0, 0, .1], mud: 0.2, rocks: 0.05, arch: 12, grip: 0.95 }],
    ['Porcupine Rim', 4, '', { a: [.52, .22, .14], b: [.86, .50, .32], t: [.95, .95, 1], grow: [0, .2, .36, 0, .04], mud: 0.35, rocks: 0.12, arch: 11, grip: 1 }],
    ['Arch Country', 2, '', { a: [.62, .17, .10], b: [.98, .46, .22], t: [1.05, .9, .9], grow: [.05, .3, .1, 0, .04], mud: 0.35, rocks: 0.16, arch: 3, grip: 1 }],
    ['La Sal Pass', 5, 'snow 0.7', { a: [.34, .32, .36], b: [.95, .97, 1.04], t: [.92, 1.1, 1.5], grow: [0, .04, .06, .42, .06], mud: 0.4, rocks: 0.2, arch: 99, grip: 0.9 }],
    ['Flash Flood', 6, 'rain 1', { a: [.38, .15, .10], b: [.66, .34, .22], t: [.68, .66, .75], grow: [.02, .28, .2, 0, .08], mud: 0.95, rocks: 0.2, arch: 10, grip: 0.84 }],
    ['White Rim', 0, '', { a: [.66, .48, .36], b: [1.05, .95, .80], t: [1.15, 1.35, 1.55], grow: [.04, .3, .1, 0, .06], mud: 0.3, rocks: 0.3, arch: 8, grip: 1 }],
    ['Canyon Night', 3, '', { a: [.52, .20, .16], b: [.88, .46, .34], t: [1, 1, 1.1], grow: [.12, .26, .1, 0, .06], mud: 0.45, rocks: 0.32, arch: 6, grip: 0.97 }],
    ['The Final', 2, 'dust 0.3', { a: [.56, .14, .10], b: [1, .54, .24], t: [1.05, .95, .9], grow: [.16, .26, .08, 0, .02], mud: 0.5, rocks: 0.36, arch: 5, grip: 1 }]
  ].map(s => [HEAT, ...s]) }), stageAt = d => trek.stages[trek.stage(Math.max(0, d))].p, gripAt = trek.track('grip');
  // How far out you can ride: up to the rocks, or up to the fences where the crowd stands
  const wallAt = d => { const g = Math.max(14, Math.round(d / GATE) * GATE), u = d - g; return WALL - 6.4 * smooth(-26, -17, u) * (1 - smooth(10, 19, u)); };
  let seed = 1; const slots = new Map();
  const bump = (u, l, h) => u < 0 || u > l ? 0 : h * (1 - Math.cos(u / l * TAU)) / 2, up = (u, l, h) => h * Math.pow(clamp(u / l, 0, 1), 1.55), fall = (u, l, h) => h * (1 - smooth(0, l, u));
  const SHAPES = {
    table: { len: 30, name: 'Tabletop', f: u => u < 8 ? up(u, 8, 2.3) : u < 17 ? 2.3 : fall(u - 17, 12, 2.3) },
    double: { len: 33, name: 'Double', f: u => u < 8 ? up(u, 8, 2.5) : u < 9 ? 2.5 * (9 - u) : u < 17 ? 0 : u < 21 ? 2.2 * smooth(17, 21, u) : fall(u - 21, 11, 2.2) },
    triple: { len: 46, name: 'Triple', f: u => u < 9 ? up(u, 9, 3.2) : u < 10 ? 3.2 * (10 - u) : u < 27 ? bump(u - 14, 9, 1.1) : u < 32 ? 2.6 * smooth(27, 32, u) : fall(u - 32, 14, 2.6) },
    whoops: { len: 34, name: 'Whoops', f: u => bump(u % 5.6, 5.6, 0.62) },
    rollers: { len: 42, name: 'Rollers', f: u => bump(u % 14, 14, 1.5) },
    step: { len: 48, name: 'Step-up', f: u => u < 9 ? up(u, 9, 2.6) : u < 34 ? 2.6 : fall(u - 34, 13, 2.6) },
    drop: { len: 44, name: 'Drop-off', f: u => u < 24 ? 2.7 * smooth(0, 23, u) : fall(u - 24, 6, 2.7) },
    camel: { len: 52, name: 'Camel humps', f: u => u < 26 ? bump(u, 26, 1.7) : bump(u - 26, 24, 2.5) },
    mega: { len: 60, name: 'The big one', f: u => u < 13 ? up(u, 13, 4.1) : u < 36 ? 4.1 - 0.5 * smooth(13, 20, u) : fall(u - 36, 20, 3.6) },
    ford: { len: 14, name: 'Creek', f: u => -0.45 * smooth(0, 3, u) * (1 - smooth(11, 14, u)) },
    flat: { len: 0, name: '', f: () => 0 }
  };
  // One feature per 70 m stretch, plus loose mud and bales.
  function slot(i) {
    let s = slots.get(i); if (s) return s; const r = rng(seed * 6007 + (i + 11) * 911), d0 = i * LEN, hard = trek.t(d0), z = stageAt(d0), a0 = d0 + 8 + r() * 6;
    const gate = Math.ceil(d0 / GATE) * GATE, clash = gate >= d0 && gate < d0 + LEN, list = hard < 0.07 ? ['table', 'drop', 'rollers', 'step', 'ford', 'table', 'whoops'] : ['table', 'drop', 'double', 'rollers', 'whoops', 'step', 'ford', 'camel', hard > 0.7 ? 'mega' : 'step', hard > 0.1 ? 'mega' : 'drop', hard > 0.15 ? 'triple' : 'table', hard > 0.3 ? 'triple' : 'rollers'];
    let kind = i < 1 ? 'flat' : i === 1 ? 'table' : i === 2 ? 'ford' : i === 3 ? 'double' : list[Math.floor(r() * list.length)]; if (clash && gate > 0) kind = r() < 0.5 ? 'whoops' : 'flat';
    let a = a0; if (clash && gate > 0) a = gate - d0 > 40 ? d0 + 2 : gate + 10; if (clash && a + SHAPES[kind].len > d0 + LEN) kind = 'flat';
    if (kind === 'ford' && Math.abs(way.grade(a + 7)) > 0.05) kind = 'drop';   // water needs level ground
    if (a + SHAPES[kind].len > d0 + LEN - 1) kind = 'table';
    s = { i, kind, a, shape: SHAPES[kind], b: a + SHAPES[kind].len, obs: [], mud: null };
    if (i > 2 && kind !== 'flat' && r() < z.mud) { const e = s.b + 5; if (e < d0 + LEN - 4) s.mud = { d: e, x: centre(e) + (r() - 0.5) * 8, r: 2 + r() * 0.8 }; }
    if (i > 4 && r() < 0.18 + hard * 0.5) { const d = s.b + 9 + r() * 6; if (d < d0 + LEN - 3 && !(clash && Math.abs(d - gate) < 8)) { const side = r() < 0.5 ? -1 : 1; for (let k = 0; k < 2; k++) s.obs.push({ kind: 'bale', x: centre(d) + side * (HALF - 1.2 - k * 1.7), d, w: 1.6, l: 0.9, h: 0.95 }); } }
    if (d0 < trek.len && r() < z.rocks) { const d = d0 + 4 + r() * (LEN - 8); if ((d < s.a - 6 || d > s.b + 8) && s.obs.every(o => Math.abs(o.d - d) > 14) && !(clash && Math.abs(d - gate) < 12)) s.obs.push({ kind: 'rock', x: centre(d) + (r() - 0.5) * 9, d, w: 1.6, l: 1.2, h: 0.9 }); }
    slots.set(i, s); return s;
  }
  const slotAt = d => slot(Math.floor(d / LEN));
  function height(x, d) {
    const o = Math.abs(x - centre(d)), s = slotAt(d), u = d - s.a; let h = roll(d); if (u > 0 && u < s.shape.len) h += s.shape.f(u) * (1 - smooth(HALF + 0.4, HALF + 3, o));
    if (o > HALF) { // a berm, a sandy verge that climbs to a rock ledge, then open desert on the real hillsides
      const q = o - HALF, t = x - centre(d), far = smooth(10, 34, q);
      h += 0.8 * smooth(0, 3, q) - 0.45 * smooth(4, 7, q) + 1.5 * smooth(6, 10.5, q) + way.side(t, d) * smooth(6, 30, q) + far * (4.2 * Kit.noise(t * 0.045 + 40, d * 0.045) - 1.2 + 1.2 * Kit.noise(t * 0.16, d * 0.16)) + smooth(60, 120, q) * 9 * Kit.noise(t * 0.03, d * 0.021);
    }
    return h;
  }

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [-0.6, 0.55, -0.45], trek, fogNear: 130, fogFar: 600, shadow: 52,
    zones: [
      { name: 'High noon', top: '#0f86c9', hor: '#bdeef2', fog: '#ffe0b0', glow: '#fff7d6', cloud: '#ffffff', sun: '#fff0cf', sunI: 3.1, amb: '#a4dcff', low: '#ffc489', ambI: 1.5, mesa: '#d1603a', far: '#c98a86', dust: '#e8b27a', night: 0 },
      { name: 'Dust storm', top: '#c97a3c', hor: '#ffc777', fog: '#f0a860', glow: '#ffe9b0', cloud: '#ffcf94', sun: '#ffc26b', sunI: 2.4, amb: '#ffcf9c', low: '#e88f55', ambI: 1.7, mesa: '#b0502e', far: '#c77a50', dust: '#f0b070', night: 0 },
      { name: 'Sundown', top: '#3a2f8f', hor: '#ff7a4f', fog: '#ff8f63', glow: '#ffe08a', cloud: '#ff9a7a', sun: '#ff8a4f', sunI: 2.9, amb: '#9a86ff', low: '#ff9a7a', ambI: 1.35, mesa: '#8a2f4a', far: '#a8486a', dust: '#ff9f70', night: 0.1 },
      { name: 'Night race', top: '#070a2b', hor: '#2f3f9a', fog: '#2a2f6b', glow: '#dfe8ff', cloud: '#262c66', sun: '#c4d2ff', sunI: 2, amb: '#5f73e0', low: '#8a6ab0', ambI: 1.4, mesa: '#241f55', far: '#2b2d70', dust: '#8a7fb8', night: 1 },
      { name: 'Early light', top: '#2f7fd0', hor: '#ffe2c0', fog: '#ffdcc0', glow: '#fff6d8', cloud: '#fff4ea', sun: '#ffe0ae', sunI: 3.1, amb: '#a8ccff', low: '#ffc8a0', ambI: 1.5, mesa: '#c8704c', far: '#b48aa0', dust: '#ecc090', night: 0 },
      { name: 'Snow line', top: '#5a86c4', hor: '#dfeaf4', fog: '#d4e0ec', glow: '#ffffff', cloud: '#f2f7fc', sun: '#f4f2ea', sunI: 2.3, amb: '#b4ccf0', low: '#c4c8d8', ambI: 1.6, mesa: '#7f8cae', far: '#a4b4d0', dust: '#e4e8f0', night: 0 },
      { name: 'Downpour', top: '#3a4466', hor: '#a49cac', fog: '#8c8494', glow: '#f0ecf4', cloud: '#5c6484', sun: '#d8d4e0', sunI: 1.8, amb: '#94a0cc', low: '#9c7c78', ambI: 1.6, mesa: '#6c4654', far: '#746c8a', dust: '#7a5446', night: 0.15 }
    ]
  });
  const mr = rng(12), mesaH = [...Array(46)].map(() => mr() < 0.45 ? 0.3 + mr() * 0.7 : 0.08 + mr() * 0.12), mesa = (a, k, w) => { const f = a / TAU * k, i = Math.floor(f), t = f - i; return lerp(mesaH[i % 46 % k], mesaH[(i + 1) % k % 46], smooth(0.5 - w, 0.5 + w, t)); };
  const far = [Kit.backdrop(scene, A, { radius: 1250, base: -90, height: 330, n: 700, color: 'far', haze: 0.6, bands: 0.7, ridge: a => mesa(a, 30, 0.08) }),
    Kit.backdrop(scene, A, { radius: 900, base: -70, height: 230, n: 900, color: 'mesa', haze: 0.92, bands: 1, ridge: a => mesa((a + 1.3) % TAU, 46, 0.1) })];

  const dirt = canvas(512, 512, (g, w) => {
    const r = rng(8); g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); const blob = (x, y, a, b, c) => { g.fillStyle = c; for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { g.beginPath(); g.ellipse(x + ox, y + oy, a, b, 0, 0, 7); g.fill(); } };
    for (let i = 0; i < 260; i++) blob(r() * w, r() * w, 6 + r() * 26, 10 + r() * 50, r() < 0.5 ? 'rgba(110,50,30,.07)' : 'rgba(255,240,210,.12)');
    for (let i = 0; i < 34; i++) { const x = r() * w; g.strokeStyle = r() < 0.6 ? 'rgba(90,35,25,.2)' : 'rgba(255,235,200,.2)'; g.lineWidth = 3 + r() * 5; g.beginPath(); for (let y = 0; y <= w; y += 16) g.lineTo(x + Math.sin(y / w * TAU + i) * 9, y); g.stroke(); }
    for (let i = 0; i < 1500; i++) blob(r() * w, r() * w, 0.8 + r() * 1.6, 0.8 + r() * 1.6, r() < 0.6 ? 'rgba(80,30,25,.3)' : 'rgba(255,245,220,.4)');
  }, true);
  const dirtMat = new T.MeshStandardMaterial({ map: dirt, vertexColors: true, roughness: 0.95 }), solid = Forge.solid;
  // Bands of sandstone beside the track, ruts and damp patches on it
  const each = k => ({ value: trek.stages.map(s => new T.Vector3(...s.p[k])) });
  dirtMat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { stA: each('a'), stB: each('b'), stT: each('t') });
    s.vertexShader = 'varying vec3 vAt, vUp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vUp=normal; vAt=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vAt, vUp; uniform vec3 stA[10], stB[10], stT[10];\n' + Kit.NOISE + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float o=abs(vMapUv.x)*9., rock=smoothstep(7.4,10.5,o+vn(vAt.xz*.4)*2.-1.), n=fbm(vAt.xz*.07);
      float lay=vAt.y*1.15+n*3.2+vn(vAt.xz*.6)*.25, b=fract(lay), band=smoothstep(0.,.12,b)*smoothstep(1.,.75,b), fine=vn(vec2(lay*7.,n*9.));
      float sd=clamp(-vAt.z/2940.,0.,9.99); int si=int(sd), sj=min(si+1,9); float sm=smoothstep(.93,1.,fract(sd)+(vn(vAt.xz*.05)-.5)*.03);
      vec3 sA=mix(stA[si],stA[sj],sm), sB=mix(stB[si],stB[sj],sm), sT=mix(stT[si],stT[sj],sm);
      vec3 stone=mix(sA,sB,band*.65+fine*.35); stone=mix(stone,mix(sB,vec3(1.,.86,.66),.3),smoothstep(.55,.75,vn(vAt.xz*.09+7.))*.55); diffuseColor.rgb*=sT; diffuseColor.rgb*=.86+.28*vn(vAt.xz*2.3)*vn(vAt.xz*7.1+3.)*1.6;
      stone*=mix(.78,1.,smoothstep(.72,.93,normalize(vUp).y)); diffuseColor.rgb=mix(diffuseColor.rgb,stone,rock);
      float rut=smoothstep(.35,.0,abs(fract(vMapUv.x*3.6+vn(vec2(vMapUv.y*.9,3.))*.5)-.5))*(1.-rock); diffuseColor.rgb*=1.-.22*rut*smoothstep(.35,.7,vn(vMapUv*vec2(3.,1.1)));`);
  };
  const W = '#ffffff';
  const COLS = [-190, -145, -110, -82, -62, -47, -36, -27, -20.5, -17, -14, -11, -9.4, -8.2, -7.3, -6.6, -4.5, -2.2, 0, 2.2, 4.5, 6.6, 7.3, 8.2, 9.4, 11, 14, 17, 20.5, 27, 36, 47, 62, 82, 110, 145, 190];
  const water = new T.MeshStandardMaterial({ color: '#3aa8ff', emissive: '#0a4a78', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.85 }), mudMat = new T.MeshStandardMaterial({ color: '#5e3222', roughness: 0.55, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
  const sign = text => new T.MeshBasicMaterial({ map: canvas(1024, 128, (g, w, h) => { g.fillStyle = '#1d1438'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#ffd61f' : '#1d1438'; for (const x of [0, w - 108]) { g.beginPath(); g.moveTo(x + i * 18 - 60, h); g.lineTo(x + i * 18 - 42, h); g.lineTo(x + i * 18 - 2, 0); g.lineTo(x + i * 18 - 20, 0); g.fill(); } } g.fillStyle = '#1d1438'; g.fillRect(110, 0, w - 220, h); g.fillStyle = '#fff'; g.font = 'italic 900 100px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 6); }) });
  const edge = new T.MeshBasicMaterial({ color: '#1d1438' }), faced = m => [edge, edge, edge, edge, m, m], signs = { start: faced(sign('START')), knock: faced(sign('KNOCKOUT')) };
  const MANY = { cactus: 14, sage: 34, juniper: 12, boulder: 46, slab: 42, butte: 3, hoodoo: 5, ledge: 34, bale: 8, tyres: 30, fan: 60, fence: 16, floodlight: 3, feather: 12, tent: 3, truck: 3, arch: 1, spruce: 36, snag: 12 };

  function make() {
    const g = new T.Group(), land = Kit.strip({ len: LEN, cols: COLS, rows: 90, mat: dirtMat, centre, base: roll, height, uv: { x: 9, d: 9, follow: true }, color: (x, d, c, o) => { const q = Math.abs(c), t = 1 - smooth(HALF - 0.2, HALF + 1.8, q), s = slotAt(d), j = d > s.a && d < s.b && s.kind !== 'ford' ? 0.07 : 0; o[0] = lerp(0.93, 0.56 + j, t); o[1] = lerp(0.47, 0.235 + j, t); o[2] = lerp(0.2, 0.12 + j * 0.6, t); } });
    const P = {}; for (const k in MANY) P[k] = Forge.props(k, null, MANY[k]); const extra = new T.Group();
    const pool = new T.Mesh(new T.PlaneGeometry(26, 11), water); pool.rotation.x = -Math.PI / 2; pool.receiveShadow = true; const mud = new T.Mesh(new T.CircleGeometry(1, 26).toNonIndexed(), mudMat); mud.receiveShadow = true;
    g.add(land.mesh, ...Object.values(P).map(p => p.mesh), pool, mud, extra); scene.add(g); return { g, land, P, pool, mud, extra };
  }
  const SHIRTS = ['#ff5a7a', '#ffd61f', '#4cc3ff', '#ffffff', '#8ee08a', '#b79bff'], tone = new T.Color();
  function fill(c, i) {
    const d0 = i * LEN, y0 = roll(d0), r = rng(seed * 53 + (i + 7) * 1777), s = slot(i); c.g.position.set(0, y0, -d0); c.land.shape(i); for (const k in c.P) c.P[k].clear();
    const put = (k, x, d, ...a) => c.P[k].put(x, height(x, d) - y0, d0 - d, ...a);
    // Rock ledges line the whole track: this far and no further
    const pitch = (x, d) => Math.atan((height(x + (centre(d + 2) - centre(d)), d + 2) - height(x - (centre(d) - centre(d - 2)), d - 2)) / 4), turn = d => -Math.atan(bend(d));
    for (const e of [-1, 1]) for (let k = 0; k < 14; k++) { const d = d0 + k * 5 + 2.5, x = centre(d) + e * (WALL + 1 + r() * 0.5), q = r(); tone.setScalar(0.85 + r() * 0.25);
      c.P.ledge.put(x, height(x, d) - y0 - 0.35, d0 - d, turn(d) + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.16, [1 + r() * 0.5, 0.45 + r() * r() * 1.3, 1.06], tone, 0, (r() - 0.5) * 0.1); if (q < 0.45) put(q < 0.25 ? 'slab' : 'boulder', x + e * 0.4, d + (r() - 0.5) * 3, r() * 6, 0.8 + r() * 0.8, tone); }
    const z = stageAt(d0), GROW = ['cactus', 'sage', 'juniper', 'spruce', 'snag'], arch = i > 3 && i % z.arch === 2 && s.kind !== 'ford' && (Math.floor((d0 + 46) / HEAT) * HEAT + 14 < d0); if (arch) { const d = d0 + 46; c.P.arch.put(centre(d), roll(d) - y0 + 0.4, d0 - d, turn(d), [1.22, 1.15, 1.5]); }
    for (let k = 0; k < 74; k++) {
      const d = d0 + r() * LEN, e = r() < 0.5 ? -1 : 1, far = Math.pow(r(), 1.5), x = centre(d) + e * (WALL + 3.5 + far * 105), q = r(); tone.setScalar(0.82 + r() * 0.3); if (arch && Math.abs(d - d0 - 46) < 7 && far < 0.12) continue;
      let g = 0, sum = z.grow[0]; while (g < 5 && q > sum) sum += z.grow[++g] || 0;
      if (g < 5) put(GROW[g], x, d, r() * 6, g === 1 ? 0.7 + r() * 0.9 : 0.8 + r() * 0.7, tone); else if (q < 0.8) put('boulder', x + e * 1.5, d, r() * 6, 0.5 + Math.pow(r(), 3) * 3.4, tone); else if (q < 0.97) put('slab', x + e * 2, d, r() * 6, 0.7 + r() * 2.4, tone); else put('hoodoo', x + e * 4, d, r() * 6, 0.9 + r() * 0.8, tone);
    }
    if (r() < 0.55) { const d = d0 + r() * LEN, e = r() < 0.5 ? -1 : 1, x = centre(d) + e * (68 + r() * 70); put('butte', x, d, r() * 6, 1 + r() * 1.1, tone.setScalar(0.9 + r() * 0.15)); }
    for (let d = d0 + 3; d < d0 + LEN; d += 9) for (const e of [-1, 1]) if (Math.abs(bend(d)) > 0.22 && Math.sign(bend(d + 12) - bend(d - 12)) !== e) for (let n = 0; n < 2; n++) put('tyres', centre(d + n * 1.25) + e * (HALF + 1.6), d + n * 1.25, 0, 0.95);
    for (const o of s.obs) if (o.kind === 'rock') put('boulder', o.x, o.d, o.d, 0.75, tone.setScalar(0.8)); else put('bale', o.x, o.d, 0);
    if (i % 3 === 0) put('floodlight', centre(d0 + 10) + HALF + 5.5, d0 + 10, turn(d0 + 10));
    if (s.kind !== 'flat' && s.kind !== 'ford') for (const e of [-1, 1]) put('feather', centre(s.a) + e * (WALL - 0.2), s.a, turn(s.a) + (e < 0 ? 0 : Math.PI), 1, SHIRTS[i % 6]);
    c.pool.visible = s.kind === 'ford'; if (c.pool.visible) { const m = s.a + 7; c.pool.position.set(centre(m), roll(m) - 0.2 - y0, d0 - m); c.pool.rotation.z = -Math.atan(bend(m)); }
    c.mud.visible = !!s.mud; if (s.mud) { // a puddle of mud that hugs the ground
      const m = s.mud, N = 26, pos = [], at = (k, q) => { const a = k / N * TAU, z = q * (0.82 + 0.2 * Math.sin(k * 2.6 + i) * Math.sin(k * 1.1)), x = m.x + Math.cos(a) * m.r * z, d = m.d + Math.sin(a) * m.r * 1.4 * z; return [x, height(x, d) - y0 + 0.05, d0 - d]; };
      for (let k = 0; k < N; k++) { const e = (k + 1) % N, a = at(k, 0.5), b = at(e, 0.5); pos.push(...at(0, 0), ...a, ...b, ...a, ...at(k, 1), ...b, ...b, ...at(k, 1), ...at(e, 1)); }
      c.mud.geometry.dispose(); c.mud.geometry = new T.BufferGeometry(); c.mud.geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); c.mud.geometry.computeVertexNormals();
    }
    c.extra.traverse(o => { if (o.geometry && o.geometry !== Forge.geo('truss')) o.geometry.dispose(); }); c.extra.clear();
    const gd = i === 0 ? 14 : Math.ceil(d0 / GATE) * GATE; if (gd >= d0 && gd < d0 + LEN && gd > 0) {
      const cx = centre(gd), y = roll(gd) - y0, a = -Math.atan(bend(gd)), grp = new T.Group(); grp.position.set(cx, y, d0 - gd); grp.rotation.y = a;
      const add = (geo, m, x, yy, z = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, yy, z); q.castShadow = true; grp.add(q); }; for (const e of [-1, 1]) { const t = new T.Mesh(Forge.geo('truss'), solid); t.castShadow = true; if (e > 0 && gd % HEAT) grp.add(t); } if (gd % HEAT) add(box(HALF * 2 + 1.2, 1.75, 0.2), signs[i ? 'knock' : 'start'], 0, 6.55, 0.5); c.extra.add(grp);
      put('tent', cx - HALF - 13.5, gd + 7, a, 1.1, SHIRTS[i % 5]); put('truck', cx + HALF + 14.5, gd + 6, a + 0.4, 1, W); put('tent', cx + HALF + 14, gd - 7, a, 1.1, SHIRTS[(i + 2) % 5]);
      for (const e of [-1, 1]) { for (let k = 0; k < 6; k++) { const d = gd - 16 + k * 5; if (d > d0) put('fence', centre(d) + e * (HALF + 3.4), d, -Math.atan(bend(d)), 1, k % 2 ? '#ffd61f' : '#ff5a7a'); } for (let k = 0; k < 28; k++) { const d = gd - 18 + r() * 30; if (d > d0 && d < d0 + LEN) put('fan', centre(d) + e * (HALF + 4.2 + r() * 4), d, r() * 6, 0.9 + r() * 0.25, SHIRTS[Math.floor(r() * 6)]); } }
    }
    for (const k in c.P) c.P[k].done();
  }
  const world = Kit.stream({ len: LEN, behind: 1, ahead: 8, make, fill });

  // ---------- bikes ----------
  const TEAMS = [['Vega', '#1546d8', '#ffffff'], ['Moose', '#8ee04a', '#1d1438'], ['Ito', '#e5301c', '#ffffff'], ['Dune', '#ffd61f', '#1d1438'], ['Koda', '#00a79d', '#ffd61f'], ['Rook', '#8a5cff', '#ffffff'], ['Pepper', '#ff5a7a', '#1d1438']];
  function machine(color, trim, own) {
    const root = new T.Group(), tilt = new T.Group(), g = new T.Group(); root.add(tilt); tilt.add(g); tilt.position.y = 0.45; g.position.y = -0.45; scene.add(root);
    Forge.mesh('bike', color, g); const wheels = [-0.86, 0.72].map(z => { const m = Forge.mesh('mxwheel', null, g); m.position.set(0, 0.37, z); return m; });
    const R = Forge.rider(g, { top: color, legs: own ? '#fffffe' : trim, skin: '#c98a62', hat: trim, trim, shoe: '#1d1438', hand: '#1d1438', head: 'moto', sleeves: true, own }); return { root, tilt, g, wheels, R, spin: 0, c: 0.4, l: 0 };
  }
  function poseBike(m, s, dt) { // s: x, y, d, heading, pitch, roll, yaw, crouch, sit, v
    m.root.position.set(s.x, s.y, -s.d); m.root.rotation.set(0, -s.heading - (s.yaw || 0), 0); m.tilt.rotation.set(s.pitch, 0, -s.roll, 'YXZ'); m.spin -= s.v * dt / 0.37; m.wheels.forEach(w => { w.rotation.x = m.spin; });
    m.c = damp(m.c, s.crouch, 10, dt); m.l = damp(m.l, s.roll, 9, dt); const c = m.c, L = m.l, st = s.back || 0;
    const hip = V(-L * 0.1, lerp(1.42, 1.08, c), 0.36 + c * 0.12 + st * 0.2), chest = V(-L * 0.18, hip.y + lerp(0.42, 0.24, c), -0.02 - c * 0.02 + st * 0.18);
    m.R.set({ hip, chest, neck: V(chest.x, chest.y + 0.15, chest.z - 0.1), hipX: V(1, 0, 0), chestX: V(1, 0, 0), feet: [V(-0.22, 0.47, 0.12), V(0.22, 0.47, 0.12)], hands: [V(-0.4, 1.14, -0.44), V(0.4, 1.14, -0.44)], knee: [V(-0.45, 0.2, -0.9).normalize(), V(0.45, 0.2, -0.9).normalize()], elbow: [V(-0.9, 0.3, 0.1).normalize(), V(0.9, 0.3, 0.1).normalize()], headX: -s.pitch * 0.5 - 0.05, headZ: L * 0.4 });
  }
  const mine = machine('#ff8a1f', '#ffffff', ['top', 'legs', 'hat']), pack = TEAMS.map(t => ({ ...machine(t[1], t[2]), name: t[0], color: t[1] }));

  // ---------- rules ----------
  const slopeAt = (x, d) => Math.atan((height(x, d + 0.7) - height(x, d - 0.7)) / 1.4), place = G => 1 + G.rivals.filter(q => !q.out && q.d > G.d).length, alive = G => 1 + G.rivals.filter(q => !q.out).length;
  function lineUp(G, from, grid) {
    const order = [0, 1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5);
    G.rivals = pack.map((m, i) => { const k = order[i], lane = !grid ? rnd(5) : [-6.2, -4.5, -2.8, -1, 2.7, 4.4, 6.1][k]; m.root.visible = true; return { m, name: m.name, lane, x: centre(from + 6) + lane, d: grid ? from + 6 : from + 8 + k * 7, y: 0, vy: 0, v: grid ? 0 : 20, skill: 0.95 + k * 0.016 + rnd(0.008), grounded: true, pitch: 0, roll: 0, down: 0, out: false, w: Math.random() * 9 }; });
  }
  function reset(G, title, from = 0) {
    seed = title ? 6 : Live.seed(); slots.clear(); const d = title ? 118 : from + 6, heat = Math.round(from / HEAT);
    Object.assign(G, { x: centre(d) + (title ? 0 : 0.9), d, y: 0, v: 0, a: 0, move: 0, vy: 0, grounded: true, airT: 0, pitch: 0, spin: 0, yaw: 0, whip: 0, steer: 0, squash: 0, down: 0, safe: 0, tumble: 0, heat: 0, stall: 0, turbo: false, score: 0, time: 0, go: title ? 0 : 1.6, gate: heat * 7 + 1, round: heat + 1, best: 0, bestName: '', passes: 0, outs: 0, hole: from > 0, falls: 0, last: false, ps: 0, off: false, place: 8, field: 8 });
    G.y = height(G.x, G.d); world.reset(d); A.reset(); lineUp(G, title ? 0 : from, true); if (title) G.rivals.forEach((q, i) => { q.d = d + 9 + i * 5; q.x = centre(q.d) + rnd(4); q.y = height(q.x, q.d); });
  }
  function pts(api, n, name, cls) { const G = api.G; n = Math.round(n * 1.4 * (1 + (G.round - 1) * 0.12)); G.score += n; api.say(`${name} +${n.toLocaleString()}`, cls); if (n > G.best) { G.best = n; G.bestName = name; } }
  function crash(api, why) {
    const G = api.G; if (G.down > 0 || G.safe > 0 || G.won > 0) return; Object.assign(G, { down: TUNE.down, tumble: 1, shake: 1, yaw: 0, turbo: false }); G.falls++; G.v *= 0.35; api.say(why, 'bad'); api.buzz(90);
    fx.burst(G.x, G.y, -G.d, 46, 6, 0.8, A.now.dust, 5); S.tone(0, { hz: 140, to: 34, len: 0.4, vol: 0.55, type: 'sine' }); S.hiss({ len: 0.4, vol: 0.3, f: 700, type: 'bandpass' }); api.hurt('The bike is wrecked');
  }
  function land(api, slope) {
    const G = api.G, turns = Math.round((G.pitch - slope) / TAU), off = Math.abs(G.pitch - slope - turns * TAU), impact = clamp(-G.vy / 16, 0, 1); G.grounded = true; G.pitch -= turns * TAU; G.spin = 0; G.squash = clamp(impact + 0.2, 0, 1);
    fx.burst(G.x, G.y, -G.d, 10 + impact * 20, 4, 0.7, A.now.dust, 4); S.tone(0, { hz: 100, to: 42, len: 0.16, vol: 0.45, type: 'sine' });
    if (off > 1.0 || Math.abs(G.yaw) > 0.95) { crash(api, 'Bad landing'); return; }
    if (turns) { const n = Math.abs(turns); pts(api, (n > 1 ? 2600 : 1000) * (turns > 0 ? 1 : 1.2), (n > 1 ? 'Double ' : '') + (turns > 0 ? (n > 1 ? 'backflip' : 'Backflip') : (n > 1 ? 'frontflip' : 'Frontflip')), 'big'); S.tone(76, { vol: 0.15 }); S.tone(83, { t: 0.07, vol: 0.15 }); }
    if (G.whip > 0.7 && Math.abs(G.yaw) < 0.45 && G.airT > 0.5) pts(api, 200 + G.whip * 150, 'Whip');
    if (G.airT > 0.45) { if (off < 0.24) { G.v = Math.min(36, G.v + 2.2); G.heat = Math.max(0, G.heat - 0.2); G.perfect = (G.perfect || 0) + 1; pts(api, 90 + G.airT * 80, 'Smooth landing'); S.tone(79, { vol: 0.1, len: 0.15 }); } else if (off > 0.55) { G.v *= 0.72; api.say('Heavy landing', 'bad'); } else G.v *= 1 - off * 0.22; }
  }
  function rival(q, G, dt) {
    if (q.out) return; q.w += dt; const h0 = height(q.x, q.d);
    if (q.down > 0) { q.down -= dt; q.v = damp(q.v, q.down > 0.5 ? 0 : 12, 4, dt); q.roll = damp(q.roll, q.down > 0.4 ? 1.4 : 0, 8, dt); }
    else {
      const gap = q.d - G.d, band = gap > 45 ? -0.1 * smooth(45, 140, gap) : gap < -12 ? 0.17 * smooth(12, 75, -gap) : 0;
      const want = (trek.ramp(q.d, ...TUNE.rival) + ((G.gate - 1) % 7) * TUNE.rivalGate + way.grade(q.d) * 19) * (1 - (1 - gripAt(q.d)) * 0.5) * (q.skill + band + 0.035 * Math.sin(q.w * 0.7 + q.lane)); if (G.go <= 0) q.v = damp(q.v, q.grounded ? want : q.v, 0.75, dt);
      let tx = q.lane; for (const o of G.rivals) if (o !== q && !o.out && o.d > q.d && o.d - q.d < 7 && Math.abs(o.x - q.x) < 1.4) tx += q.x >= o.x ? 2 : -2; if (Math.abs(G.d - q.d - 3) < 4 && Math.abs(G.x - q.x) < 1.4) tx += q.x > G.x ? 2 : -2;
      for (const o of slotAt(q.d + 12).obs) if (o.d > q.d && Math.abs(o.x - centre(o.d) - tx) < 2) tx -= Math.sign(o.x - centre(o.d)) * 3;
      const goal = centre(q.d + 4) + clamp(tx, -5.8, 5.8), side = clamp((goal - q.x) * 1.6, -11, 11) * (q.grounded ? 1 : 0.4); q.side = damp(q.side || 0, G.go > 0 ? 0 : side, 6, dt); q.x += q.side * dt; q.roll = damp(q.roll, clamp(q.side * 0.045 + bend(q.d + 6) * 0.5 - bend(q.d) * 0.3, -0.6, 0.6), 6, dt);
    }
    q.d += q.v * dt; const h = height(q.x, q.d);
    if (q.grounded) { const vg = (h - h0) / dt; if ((q.vy - vg) / dt > TUNE.gravity && q.v > 12 && q.vy > 1) { q.grounded = false; q.vy = Math.min(q.vy, 11); q.y += q.vy * dt; } else { q.vy = vg; q.y = h; q.pitch = damp(q.pitch, slopeAt(q.x, q.d), 14, dt); } }
    else { q.vy -= TUNE.gravity * dt; q.y += q.vy * dt; q.pitch = damp(q.pitch, Math.atan2(q.vy, q.v) * 0.7, 3, dt); if (q.y <= h) { q.y = h; q.grounded = true; q.vy = 0; if (Math.abs(q.d - G.d) < 40) fx.burst(q.x, q.y, -q.d, 5, 2, 0.6, A.now.dust, 3); if (Math.random() < 0.012 && Math.abs(q.d - G.d) < 90) { q.down = 1.8; fx.burst(q.x, q.y, -q.d, 20, 4, 0.7, A.now.dust, 4); } } }
  }
  function step(dt, api) {
    const { G, I } = api, ix = I.x, iy = I.y, pd = G.d; I.taps.length = 0; G.time += dt; G.safe = Math.max(0, G.safe - dt); G.squash = Math.max(0, G.squash - dt * 3); G.stall = Math.max(0, G.stall - dt);
    if (G.go > 0) { const n = Math.ceil(G.go / 0.5); G.go -= dt; if (Math.ceil(G.go / 0.5) !== n) S.tone(G.go <= 0 ? 81 : 69, { len: G.go <= 0 ? 0.5 : 0.14, vol: 0.18, type: 'square' }); if (G.go <= 0) api.say('Go!', 'big'); }
    const live = G.down <= 0 && G.go <= 0;
    G.turbo = live && I.hold && G.stall <= 0 && G.v > 2; I.buffer = 0;
    if (G.turbo) { G.heat += TUNE.heatUp * dt; if (G.heat >= 1) { G.heat = 1; G.stall = TUNE.stall; api.say('Engine overheated', 'bad'); S.tone(50, { len: 0.8, vol: 0.2, type: 'sawtooth', to: 40 }); } } else G.heat = Math.max(0, G.heat - (G.stall > 0 ? 0.42 : TUNE.cool) * dt);
    if (G.down > 0) { G.down -= dt; G.v = Math.max(1, G.v - 11 * dt); G.tumble = Math.max(0, G.tumble - dt / (TUNE.down * 0.8)); G.a = damp(G.a, bend(G.d), 4, dt); G.move = G.a; if (G.down <= 0) { G.safe = 1.4; G.v = 13; G.tumble = 0; G.pitch = slopeAt(G.x, G.d); const c = centre(G.d); G.x = clamp(G.x, c - HALF + 1.5, c + HALF - 1.5); } }
    else if (live) {
      G.steer = damp(G.steer, ix, 10, dt); const o = Math.abs(G.x - centre(G.d)) - HALF; G.off = o > 0.3;
      if (G.grounded) {
        G.a = clamp(G.a + G.steer * lerp(...TUNE.turn, clamp(G.v / 32, 0, 1)) * dt, -1.15, 1.15);   // the bike goes where you point it
        G.move = damp(G.move, G.a, (G.v > 26 ? 5 : 7) * gripAt(G.d) ** 2, dt);
        const top = G.stall > 0 ? 12 : G.turbo ? TUNE.turbo : TUNE.top; let acc = TUNE.accel * (G.turbo ? 1.7 : 1) * (1 - G.v / top); if (G.v > top) acc = -(G.v - top) * 0.9; acc += way.grade(G.d) * 9; if (iy < -0.2) acc += iy * 17; if (G.off) acc -= Math.min(16, 4 + o * 3) * clamp((G.v - 9) / 10, 0, 1); acc -= Math.abs(G.a - G.move) * G.v * 0.35;
        const sl = slotAt(G.d); if (sl.kind === 'whoops' && G.d > sl.a && G.d < sl.b && iy < 0.3 && G.v > 19) acc -= 7;   // lean forward to skim the whoops
        if (sl.mud && Math.hypot(G.x - sl.mud.x, (G.d - sl.mud.d) / 1.4) < sl.mud.r) { acc -= 14 * clamp((G.v - 10) / 10, 0, 1); if (Math.random() < 0.5) fx.puff(G.x + rnd(0.3), G.y + 0.2, -G.d, rnd(3), 2 + Math.random() * 3, 3, 0.25, 0.6, '#6b3a2a', 12); }
        if (sl.kind === 'ford' && G.d > sl.a + 2 && G.d < sl.b - 2) { G.heat = Math.max(0, G.heat - 1.6 * dt); acc -= 3; for (let k = 0; k < 2; k++) fx.puff(G.x + rnd(0.5), G.y + 0.2, -G.d + rnd(0.6), (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 4), 2 + Math.random() * 4, 2, 0.3, 0.6, '#d8fbff', 12); if (!sl.wet) { sl.wet = true; if (G.heat > 0.02) api.say('Engine cooled'); S.hiss({ len: 0.5, vol: 0.3, f: 1200, type: 'bandpass' }); } }
        G.v = clamp(G.v + acc * dt, 0, 37); G.yaw = damp(G.yaw, 0, 9, dt);
      } else {
        G.spin = damp(G.spin, Math.abs(iy) > 0.2 ? -iy * 6.2 : 0, Math.abs(iy) > 0.2 ? 3.2 : 9, dt); G.pitch += G.spin * dt; if (Math.abs(iy) <= 0.2) { const t = Math.atan2(G.vy, Math.max(8, G.v)) * 0.6, n = Math.round((G.pitch - t) / TAU) * TAU; G.pitch = damp(G.pitch, t + n, 1.3, dt); }
        G.yaw = damp(G.yaw, ix * 1.15, Math.abs(ix) > 0.2 ? 3.4 : 8, dt); G.whip = Math.max(G.whip, Math.abs(G.yaw)); G.move = clamp(G.move + ix * TUNE.air * dt, -1.15, 1.15); G.a = clamp(G.a + ix * TUNE.air * dt, -1.15, 1.15);
      }
    }
    G.x += Math.sin(G.move) * G.v * dt; G.d += Math.cos(G.move) * G.v * dt; const c = centre(G.d);
    const edge = wallAt(G.d); if (Math.abs(G.x - c) > edge) { // the rock ledge or the fence
      const s = Math.sign(G.x - c), hit = (Math.sin(G.move) - bend(G.d) * Math.cos(G.move)) * s * G.v; G.x = c + s * (edge - 0.05); { const along = Math.atan(bend(G.d)); if ((G.move - along) * s > 0) G.move = along; if ((G.a - along) * s > 0) G.a = along; }
      if (hit > 11) crash(api, edge < WALL - 2 ? 'Into the fence' : 'Into the rocks'); else if (hit > 1.5) { G.v *= 0.78; G.shake = Math.max(G.shake, 0.4); fx.burst(G.x, G.y, -G.d, 16, 4, 0.6, A.now.dust, 4); S.tone(0, { hz: 170, to: 80, len: 0.14, vol: 0.35, type: 'square' }); }
    }
    const h = height(G.x, G.d);
    if (G.grounded) {
      const vg = clamp((h - G.y) / dt, -26, 13.5);
      if (G.down <= 0 && (G.vy - vg) / dt > TUNE.gravity && G.v > 12 && G.vy > 0.8) { G.grounded = false; G.airT = 0; G.whip = 0; G.spin = 0; G.vy = Math.min(13, G.vy); G.y += G.vy * dt; if (G.vy > 5 && !G.tip) { G.tip = true; api.say(Kit.coarse ? 'Drag up or down to match the landing' : 'Lean with ↑ ↓ to match the landing', 'hint'); } }
      else { G.y = h; G.vy = G.vy * 0.4 + vg * 0.6; if (G.down <= 0) G.pitch = damp(G.pitch, slopeAt(G.x, G.d) + (G.turbo ? 0.07 : 0), 18, dt); }
    } else { G.airT += dt; G.vy -= TUNE.gravity * dt; G.y += G.vy * dt; if (G.y <= h) { G.y = h; land(api, slopeAt(G.x, G.d + 0.4)); G.vy = 0; } }

    // Bales, then the other riders
    if (live) for (const s of [slotAt(G.d), slotAt(G.d - 5)]) for (const o of s.obs) if (Math.abs(G.d - o.d) < 0.9 && Math.abs(G.x - o.x) < 1.05 && G.y - h < 0.9 && !o.hit) { o.hit = true; crash(api, o.kind === 'rock' ? 'Hit a rock' : 'Hay bale'); }
    if (G.state !== 'play') return;
    for (const q of G.rivals) {
      const before = q.d - pd; rival(q, G, dt); if (q.out) continue; const gap = q.d - G.d, dx = G.x - q.x, dy = G.y - q.y;
      if (before > 0 && gap <= 0 && live && q.down <= 0 && G.d > 30) { G.passes++; if (Math.abs(dx) < 1.7 && dy < 1) pts(api, 150, 'Tight pass'); else G.score += 60; S.tone(0, { hz: 700, to: 1200, len: 0.12, vol: 0.07, type: 'sine' }); }
      if (live && G.safe <= 0 && Math.abs(gap) < 1.7 && Math.abs(dx) < 0.85) {
        if (dy > 0.5 && dy < 1.6 && G.vy < 0 && !G.grounded) { q.down = 2; G.vy = 6; pts(api, 400, 'Stomped ' + q.name, 'big'); }
        else if (Math.abs(dy) < 0.6 && q.down <= 0) { const s = dx >= 0 ? 1 : -1; G.x += s * 2.6 * dt; q.x -= s * 3.5 * dt; G.move += s * 0.5 * dt; q.side = (q.side || 0) - s * 14 * dt; if (gap > 0.6) G.v = Math.min(G.v, q.v + 1); if (!G.bump || G.time - G.bump > 0.4) { G.bump = G.time; S.tone(0, { hz: 200, to: 110, len: 0.08, vol: 0.25, type: 'square' }); G.shake = Math.max(G.shake, 0.25); } }
      }
    }
    G.place = place(G); G.field = alive(G);
    if (!G.hole && G.d > 150) { G.hole = true; if (G.place === 1) pts(api, 800, 'Holeshot', 'big'); }

    // The knockout gate: once everyone but one is through, that one is out.
    // Being that one costs a life, and the slowest of the others goes in your place.
    const line = G.gate * GATE, behind = G.rivals.filter(q => !q.out && q.d < line), late = G.d < line;
    if (behind.length + (late ? 1 : 0) <= 1 && !(G.won > 0) && G.round <= 10) {
      if (late) { S.tone(57, { len: 0.7, vol: 0.2 }); S.tone(50, { t: 0.2, len: 0.9, vol: 0.2 }); api.say('Last through the gate', 'bad'); G.shake = 0.6; if (api.hurt(`Out in ${G.field === 2 ? '2nd' : G.field === 3 ? '3rd' : G.field + 'th'}`)) return; G.v = Math.max(G.v, 20); G.heat = 0; }
      const q = late ? G.rivals.filter(q => !q.out).sort((a, b) => a.d - b.d)[0] : behind[0]; if (q) { q.out = true; q.m.root.visible = false; fx.burst(q.x, q.y, -q.d, 20, 4, 0.8, A.now.dust, 3); api.say(`${q.name} is out`); }
      G.gate++; G.outs++; if (!late) pts(api, 250 + (G.field - G.place) * 70, G.place === 1 ? 'Gate, in the lead' : 'Gate'); S.tone(76, { vol: 0.18 }); S.tone(83, { t: 0.08, len: 0.4, vol: 0.18 });
      if (alive(G) === 1) { if (late) api.say(`Heat ${G.round} lost`, 'bad'); else pts(api, 3000, `Heat ${G.round} won`, 'big'); G.round++; if (G.round > 10) return; [0, 4, 7, 12, 16].forEach((n, i) => S.tone(69 + n, { t: i * 0.09, len: 0.4, vol: 0.18 })); lineUp(G, G.d); G.gate = (G.round - 1) * 7 + 1; }
    }
    const last = G.place === G.field, left = line - G.d; if (last && left < 230 && left > 0 && !G.warn) { G.warn = true; api.say('You are last. Pass someone before the gate!', 'hint'); } if (!last) G.warn = false; G.last = last;
    G.score += (G.d - pd) * TUNE.scale;
    dust(G, dt);
  }
  function dust(G, dt) {
    if (G.grounded && G.down <= 0 && G.v > 5) { const n = G.v * dt * (G.turbo ? 1.5 : 0.7) + Math.abs(G.a - G.move) * 2, luck = Math.random(); for (let i = 0; i < Math.floor(n + luck); i++) fx.puff(G.x + rnd(0.2), G.y + 0.15, -G.d + 0.8, rnd(1.4) - Math.sin(G.a) * 2, 1 + Math.random() * 2.6, 2 + Math.random() * 3, 0.3 + Math.random() * 0.45, 0.45 + Math.random() * 0.5, A.now.dust, 1.5, 2); }
    if (G.turbo && Math.random() < dt * 60) fx.puff(G.x + 0.2, G.y + 0.75, -G.d + 1, rnd(0.4), 0.4, 3, 0.22, 0.2, Math.random() < 0.5 ? '#ffd61f' : '#ff6a1f', 0); if (G.stall > 0 && Math.random() < dt * 30) fx.puff(G.x, G.y + 0.8, -G.d, rnd(0.5), 2, 1, 0.5, 0.9, '#5c5780', -1, 2);
    for (const q of G.rivals) if (!q.out && q.grounded && q.v > 8 && Math.abs(q.d - G.d) < 60 && Math.random() < dt * 26) fx.puff(q.x + rnd(0.2), q.y + 0.15, -q.d + 0.8, rnd(1), 1 + Math.random() * 2, 2, 0.5, 0.7, A.now.dust, 1.5, 2);
  }
  const stats = G => [['Distance', Math.round(G.d).toLocaleString() + ' m'], ['Riders outlasted', G.outs], ['Overtakes', G.passes], ['Best move', G.best ? `${G.bestName}, ${G.best.toLocaleString()}` : 'None yet']];

  // ---------- drawing ----------
  const p1 = V(), p2 = V();
  // Headlight, for the night stretch
  const lamp = new T.SpotLight('#ffe9b0', 0, 70, 0.5, 0.7, 1); lamp.castShadow = false; scene.add(lamp, lamp.target);
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title'; world.update(G.d); A.set(G.d);
    lamp.intensity = 160 * smooth(0.25, 0.9, A.now.night); lamp.position.set(G.x, G.y + 1.4, -G.d - 1); lamp.target.position.set(centre(G.d + 16) * 0.5 + (G.x + bend(G.d) * 16) * 0.5, height(G.x, G.d + 16), -G.d - 16);
    if (title) { G.y = height(G.x, G.d); G.pitch = slopeAt(G.x, G.d); }
    const t = G.tumble, air = !G.grounded; mine.root.visible = !(G.safe > 0 && G.down <= 0 && Math.floor(clock * 14) % 2);
    poseBike(mine, { x: G.x, y: G.y + (t > 0 ? Math.sin(t * Math.PI) * 0.8 : 0), d: G.d, heading: title ? 0.25 : G.a, yaw: G.yaw, pitch: G.pitch + t * 4, roll: (title ? 0.1 : air ? G.yaw * 0.7 + G.steer * 0.15 : G.a * 0.62 + G.steer * 0.12) + t * 1.5, v: G.v, crouch: clamp(0.35 + G.squash * 0.6 + (G.turbo ? 0.3 : 0) - (air ? 0.25 : 0), 0, 1), back: air ? clamp(G.pitch, -0.6, 0.8) : api.I.y < 0 ? 0.5 : -api.I.y * 0.3 }, dt);
    for (const q of G.rivals) if (!q.out) { q.m.root.visible = Math.abs(q.d - G.d) < 260; if (q.m.root.visible) poseBike(q.m, { x: q.x, y: q.y, d: q.d, heading: Math.atan(bend(q.d)) * 0.8, pitch: q.pitch, roll: q.roll, v: q.v, crouch: q.grounded ? 0.4 : 0.15 }, dt); }
    const fast = clamp(G.v / 33, 0, 1);
    if (title) { const s = calm ? 0 : Math.sin(clock * 0.3) * 0.4, tall = C.tall; C.aim(p1.set(G.x + (tall ? 1 : 0.5) + s, G.y + 0.6, -G.d - 4.4), p2.set(G.x + (tall ? 0 : 1.25), G.y + (tall ? 1.6 : 1.15), -G.d), tall ? 62 : 50, dt, [99, 99, 99]); }
    else if (G.state === 'over') { const q = Math.min(1, G.overT / 2.5); C.aim(p1.set(G.x + 4, G.y + 2.4 + q * 5, -G.d + 7 + q * 4), p2.set(G.x, G.y + 1, -G.d - 8), 60, dt, [3, 3, 3], 0, clock); }
    else { const back = lerp(5.6, 6.9, fast), k = Math.sin(G.move); C.aim(p1.set(G.x - k * back * 0.75, Math.max(G.y + 2.6, height(G.x - k * back * 0.75, G.d - back) + 1.8), -G.d + back), p2.set(G.x + k * 7, lerp(G.y, roll(G.d + 12), 0.5) + 1.1, -G.d - 9), lerp(60, calm ? 62 : G.turbo ? 82 : 74, fast * fast), dt, [8, G.grounded ? 9 : 5, 40], -G.steer * 0.05, clock); }
    A.follow(C.cam, G.x, G.y, -G.d - 20, clock); for (const m of far) m.position.copy(C.cam.position); heatBar(G);
  }
  let bar = null; function heatBar(G) { if (!bar) { bar = Arcade.el('div'); bar.id = 'heat'; bar.append(Arcade.el('span', '', 'Engine'), Arcade.el('i')); document.body.append(bar); } bar.lastChild.style.setProperty('--h', G.heat.toFixed(3)); const c = G.stall > 0 ? 'out' : G.heat > 0.72 ? 'hot' : ''; if (bar.className !== c) bar.className = c; }

  const S = Kit.sound({
    layers: { engine: ['engine', 70, 1], wind: ['bandpass', 500, 0.7], dirt: ['lowpass', 420, 0.8] },
    music: { bpm: 148, chords: [[40, 47, 52, 55, 59], [40, 47, 52, 55, 59], [43, 50, 55, 59, 62], [45, 52, 57, 60, 64]], bass: 'x.xxx.xxx.xxx.xo', bassType: 'sawtooth', arp: '0.2.4.2.3.4.2.1.', lead: 'sawtooth', arpVol: 0.035, ring: 0.14, up: 12, kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'xxx.xxx.xxx.xxxx', melody: { on: 'x.x...x.x...x...', notes: [71, 74, 76, 79, 76, 74, 71, 67] } }
  });
  const letters = {
    place(d) { let x = 0; for (let t = 0; t < 10; t++) { x = rnd(HALF - 2); if (slotAt(d).obs.every(o => Math.abs(o.d - d) > 8 || Math.abs(o.x - centre(d) - x) > 2.4)) break; } return { x: centre(d) + x }; },
    pos: (o, out) => out.set(o.x, height(o.x, o.d) + 1.4, -o.d), me: G => G, perk(G) { G.heat = 0; G.stall = 0; G.v = Math.max(G.v, TUNE.turbo); return 'Engine cooled, full speed'; }
  };
  const r2 = v => Math.round(v * 100) / 100;
  const live = { // the other riders, for people watching
    pack: G => ({ rv: G.rivals.map(q => [r2(q.x), r2(q.d), r2(q.y), r2(q.v), r2(q.pitch), r2(q.roll)]), _rs: G.rivals.map(q => q.out ? 2 : q.grounded ? 1 : 0) }),
    unpack(G, X) { if (X.rv && X._rs) G.rivals.forEach((q, i) => { const v = X.rv[i]; if (!v) return; [q.x, q.d, q.y, q.v, q.pitch, q.roll] = v; q.out = X._rs[i] === 2; q.grounded = X._rs[i] === 1; q.m.root.visible = !q.out; }); },
    after(G, was, dt) { dust(G, dt); if (G.down > 0 && !(was.down > 0)) fx.burst(G.x, G.y, -G.d, 46, 6, 0.8, A.now.dust, 5); if (G.grounded && !was.grounded) fx.burst(G.x, G.y, -G.d, 18, 4, 0.7, A.now.dust, 4); }
  };
  const run = Kit.run({
    letters, live,
    id: 'moto', carry: { lead: 6, keys: 'v gate round passes outs hole last place field heat', pack: G => live.pack(G), unpack(G, X) { G.go = 0; if (X && Array.isArray(X.rv) && Array.isArray(X._rs)) live.unpack(G, X); } }, trek, stats, coast(G) { G.safe = 1; }, scene, fx, sound: S, reset, step, draw, meter: 'Knockout in', play: 'Start engine', again: 'Race again', action: 'Turbo',
    blurb: 'Eight riders, one track. Whoever is last through each gate is out, so do not let it be you. Crashes and lost gates both cost a life.',
    keys: [['← →', 'Steer, or whip in the air'], ['Space', 'Hold for turbo, but watch the heat'], ['↑ ↓', 'Lean in the air to match the landing'], ['↓', 'Brake on the ground']], touch: 'Drag to steer. Hold Turbo to go faster, but watch the heat. Drag up or down in the air to match the landing.',
    intro: ['Hold Space for turbo', 'Hold Turbo to go faster'],
    hud: G => ({ mult: `P${G.place}/${G.field}`, hot: G.place === 1, speed: G.v, right: Math.round(G.d).toLocaleString() + ' m', meter: G.d < G.gate * GATE ? Math.round(G.gate * GATE - G.d) + ' m' : 'You are safe', fill: (G.gate * GATE - G.d) / GATE, near: G.last }),
    hear: (s, G) => { const on = G.state === 'play', gear = G.v < 9 ? G.v / 9 : G.v < 18 ? 0.45 + (G.v - 9) / 18 : 0.5 + (G.v - 18) / 30, rev = 62 + gear * 95 + (G.turbo ? 26 : 0) + (G.grounded ? 0 : 30); s.set('engine', on && G.down <= 0 ? (G.stall > 0 ? 0.03 : 0.075 + (G.turbo ? 0.035 : 0)) : 0, G.stall > 0 ? 45 : rev); s.set('wind', on ? 0.02 + (G.v / 34) ** 2 * 0.14 : 0.01, 300 + G.v * 26); s.set('dirt', on && G.grounded ? G.v / 34 * 0.25 : 0); s.update(on, G.turbo ? 0.8 : G.place === 1 ? 0.6 : 0.2); }
  });
  return Kit.expose(run, { TUNE, gripAt, centre, slot, slotAt, height, bend, way, WALL, HALF, GATE });
})();
