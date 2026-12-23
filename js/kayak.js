/* Big Drop: a river that falls through red canyons to the sea. Thread the gates, fly off the falls, keep the boat from filling up. */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, merge, at, box, cyl, canvas, noise, NOISE } = Kit;
  const LEN = 60, SLOPE = 0.045;
  const TUNE = { flow: [10.6, 13.2, 16], paddle: 4.5, gravity: 17, hop: 5.7, turn: 2.1, down: 1.3, leak: [0.009, 0.017, 0.027], scale: 2 };
  const scene = new T.Scene(), fx = Kit.particles(scene, 1300);

  // ---------- the river ----------
  // Ten stages of 36 slots. bend: how sharply it winds, w: width, wall: height of the canyon, green: how much grows, mix: what the slots are made of, pal: colours of the rock
  const PER = 36, trek = Trek.make('kayak', { unit: 'river', side: d => centre(d), alt: d => level(d), place: d => ({ x: centre(d), y: level(d) - 0.6, z: -d, ry: -Math.atan(bend(d)), w: half(d) * 2 + 3.4, h: 7.6 }), stages: [
    ['Put-in', 0, '', { bend: 0.42, w: 1.08, wall: 0.7, green: 0.5, pal: 0, mix: 'gates gates rapid fall rocks' }],
    ['Cactus Bend', 0, '', { bend: 0.5, w: 1, wall: 1, green: 0.35, pal: 0, mix: 'fall gates rocks rapid fall log' }],
    ['Golden Gorge', 1, 'dust 0.35', { bend: 0.55, w: 0.95, wall: 1.7, green: 0.2, pal: 1, mix: 'fall big gates rocks rapid' }],
    ['Log Jam', 1, '', { bend: 0.5, w: 1.06, wall: 0.9, green: 0.6, pal: 1, mix: 'log drift log gates fall rapid' }],
    ['Palm Narrows', 2, 'rain 0.3', { bend: 0.66, w: 0.86, wall: 1.3, green: 1, pal: 3, mix: 'rocks fall gates drift rapid big' }],
    ['The Staircase', 4, '', { bend: 0.45, w: 0.95, wall: 1.6, green: 0.3, pal: 4, mix: 'fall fall big fall gates' }],
    ['Thunder Canyon', 3, 'rain 1', { bend: 0.6, w: 0.92, wall: 2.1, green: 0.25, pal: 2, mix: 'rapid rapid rocks big drift gates' }],
    ['Boulder Garden', 4, 'dust 0.5', { bend: 0.58, w: 1.05, wall: 0.8, green: 0.3, pal: 4, mix: 'rocks rocks drift gates fall rocks' }],
    ['Moonlit Pools', 5, '', { bend: 0.62, w: 0.92, wall: 1.4, green: 0.7, pal: 2, mix: 'rapid fall log gates drift big' }],
    ["Devil's Throat", 3, 'rain 0.9', { bend: 0.7, w: 0.84, wall: 2.4, green: 0.15, pal: 5, mix: 'big rocks fall rapid log drift big' }]
  ].map(s => [LEN * PER, ...s]) });
  const wide = trek.track('w'), wallAt = trek.track('wall'); const centre = trek.path({ seed: 7, wide: 170, tight: 62, calm: 30 }), bend = d => (centre(d + 1.5) - centre(d - 1.5)) / 3, half = d => (6.6 + 1.1 * Math.sin(d * 0.021 + 2)) * wide(d), END = trek.len / LEN;
  let seed = 1, slots = [];
  // Each 60 m has one theme. Slots are made in order, because every fall lowers the rest of the river.
  function slot(i) {
    if (i < 0) return { i, kind: 'calm', top: -i * LEN * SLOPE, h: 0, a: 40, rocks: [], gates: [], holes: [], log: null, drift: null };
    while (slots.length <= i) {
      const n = slots.length, r = rng(seed * 4409 + (n + 3) * 617), fix = rng(n * 733 + 91), hard = trek.t(n * LEN), p = slots[n - 1], part = trek.stages[trek.stage(n * LEN)], s = { i: n, kind: 'calm', top: p ? p.top - LEN * SLOPE - p.h : 0, h: 0, a: 34 + fix() * 8, rocks: [], gates: [], holes: [], log: null, drift: null }, d0 = n * LEN;
      // The shape of the river is the same every time, so the map is true; rocks, gates and logs move from run to run
      const list = part.p.mix.split(' '); s.kind = n < 1 || n >= END ? 'calm' : n === 1 ? 'gates' : n === 2 ? 'fall' : n % PER === 0 ? 'gates' : list[Math.floor(fix() * list.length)]; if (p && n < END && (p.kind === 'big' || p.kind === s.kind) && s.kind !== 'gates') s.kind = fix() < 0.5 ? 'gates' : 'rocks'; if (n > 9 && n < END && n % PER === PER - 1) s.kind = 'big'; if (n >= END) { slots.push(s); continue; }
      const gate = (t, x) => s.gates.push({ d: d0 + t, x: centre(d0 + t) + x, w: lerp(1.95, 1.4, hard), done: 0 }), side = r() < 0.5 ? -1 : 1, lane = t => side * 2.6 * Math.sin((t + r() * 4) * 0.075);
      const stones = (from, to, count) => { for (let k = 0; k < count; k++) { const t = lerp(from, to, (k + r() * 0.7) / count), l = lane(t), w = half(d0 + t); let x = (r() * 2 - 1) * (w - 1); const free = lerp(2.7, 2.15, hard); if (Math.abs(x - l) < free) x = l + (x > l ? 1 : -1) * (free + r()); if (Math.abs(x) < w + 0.4) s.rocks.push({ d: d0 + t, x: centre(d0 + t) + x, r: 0.8 + r() * 0.75, spin: r() * 6, near: false }); } };
      if (s.kind === 'calm') gate(44, 0); else if (s.kind === 'gates') { for (const [k, t] of [12, 30, 48].entries()) gate(t, (k % 2 ? 1 : -1) * side * (1.4 + r() * lerp(1.2, 2.3, hard))); if (hard > 0.15) stones(20, 52, Math.round(lerp(1, 4, hard))); }
      else if (s.kind === 'fall') { s.h = 3.2 + fix() * lerp(2, 4, hard); gate(16, side * r() * 2.4); if (hard > 0.3) stones(4, 14, hard > 0.7 ? 2 : 1); } else if (s.kind === 'big') { s.h = 7 + fix() * lerp(2, 8, hard); gate(14, side * r() * 2); }
      else if (s.kind === 'rocks') { stones(8, 56, Math.round(lerp(3, 11, hard))); gate(32, lane(32)); }
      else if (s.kind === 'drift') { s.drift = [18, 40].slice(0, hard > 0.45 ? 2 : 1).map((t, k) => ({ d: d0 + t + r() * 4, l: 4.2 + hard * 1.6, sp: lerp(0.7, 1.35, hard) * (k ? -1 : 1), ph: r() * 6, over: false })); gate(55, side * r() * 2); } else if (s.kind === 'log') { const full = hard > 0.3 && r() < 0.6; s.log = { d: d0 + 26, x: centre(d0 + 26) + (full ? 0 : side * 3), l: full ? 17 : 8.5, h: 0.5, over: false }; stones(38, 57, Math.round(lerp(1, 5, hard))); gate(50, lane(50)); }
      else { stones(8, 54, Math.round(lerp(1, 7, hard))); s.holes.push({ d: d0 + 34, x: centre(d0 + 34) - side * 2.6, r: 1.8 + hard * 0.9 }); gate(48, side * 1.6); }
      slots.push(s);
    }
    return slots[i];
  }
  const driftX = (o, time) => centre(o.d) + Math.sin(time * o.sp + o.ph) * (half(o.d) - 1.2);
  const slotAt = d => slot(Math.floor(d / LEN)), line = d => { const s = slotAt(d); return s.top - (d - s.i * LEN) / LEN * (LEN * SLOPE + s.h); };
  function level(d) { const s = slotAt(d), t = d - s.i * LEN; return s.top - t * SLOPE - (s.h ? s.h * smooth(s.a, s.a + 1.3, t) : 0); }
  function water(x, d, time) { const s = slotAt(d), t = d - s.i * LEN; let y = level(d); const wild = s.kind === 'rapid' ? smooth(3, 12, t) * smooth(58, 48, t) : 0; y += wild * 0.34 * Math.sin(d * 0.85 + Math.sin(x * 0.5)) + (s.h ? 0.3 * Math.sin(t * 0.9) * smooth(s.a + 2, s.a + 4, t) * smooth(s.a + 17, s.a + 8, t) : 0); return y + 0.05 * Math.sin(x * 1.1 + d * 0.6 - time * 3); }
  const lip = d => { for (const j of [0, 1]) { const s = slot(Math.floor(d / LEN) + j), e = s.i * LEN + s.a; if (s.h && e > d - 0.5) return { d: e, h: s.h }; } return null; };
  function height(x, d) { // canyon floor, banks and cliffs
    const o = Math.abs(x - centre(d)) - half(d), y = level(d), l = line(d); if (o < 0) return Math.min(y, level(d + 1.5)) - 1.6 * smooth(0, -1.6, o) - 0.1; const n = noise(x * 0.09 + 30, d * 0.05), wall = (9 + 11 * noise(d * 0.012, x > centre(d) ? 4 : 11)) * wallAt(d), ledge = Math.floor(n * 4) * 0.8;
    return lerp(Math.max(y, l) * 0.35 + y * 0.65 + 0.35 + 0.35 * n + 0.16 * o, l + wall + ledge + smooth(16, 70, o) * 9 * n, smooth(1.4 + n * 2.6, 5.5 + n * 5, o));
  }

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [-0.5, 0.72, -0.42], trek, fogNear: 90, fogFar: 380, shadow: 42,
    zones: [
      { name: 'Red canyon', top: '#1c86d6', hor: '#cdeef0', fog: '#f6d9bc', glow: '#fff6d8', cloud: '#ffffff', sun: '#fff0d0', sunI: 3.1, amb: '#b0dcff', low: '#f0a47c', ambI: 1.7, mesa: '#d0704c', deep: '#0b86a8', wave: '#2fd0cc', foam: '#ffffff', night: 0 },
      { name: 'Golden gorge', top: '#3f74d0', hor: '#ffd79a', fog: '#ffcf98', glow: '#fff0b4', cloud: '#ffe8cc', sun: '#ffcb84', sunI: 3.1, amb: '#b4c4ff', low: '#f0a070', ambI: 1.65, mesa: '#c86a50', deep: '#167a90', wave: '#5fd8b0', foam: '#fff8e8', night: 0 },
      { name: 'Mist', top: '#3f9fb4', hor: '#d8f2dc', fog: '#bfe2c8', glow: '#fffbd0', cloud: '#ffffff', sun: '#fff4cc', sunI: 2.7, amb: '#b8f0e0', low: '#7fae6a', ambI: 1.8, mesa: '#5f9a78', deep: '#0f7a78', wave: '#4fd6a4', foam: '#ffffff', night: 0 },
      { name: 'Thunder', top: '#3b4470', hor: '#9aa8c8', fog: '#8f9cc0', glow: '#e8ecff', cloud: '#5c668f', sun: '#d4dcff', sunI: 1.9, amb: '#a4b2e8', low: '#a07a90', ambI: 1.75, mesa: '#6a5a88', deep: '#1f5278', wave: '#4a90b0', foam: '#eef4ff', night: 0.15 },
      { name: 'Rose', top: '#5a4fb8', hor: '#ff9f86', fog: '#f7a892', glow: '#ffe0a0', cloud: '#ffc0b4', sun: '#ffb080', sunI: 3, amb: '#c4acff', low: '#e07a80', ambI: 1.6, mesa: '#a8506a', deep: '#2a5f98', wave: '#f0a0a8', foam: '#fff0ea', night: 0 },
      { name: 'Moonlight', top: '#070a2e', hor: '#2a4a98', fog: '#223a78', glow: '#dfeaff', cloud: '#232c68', sun: '#b8ccff', sunI: 1.7, amb: '#5f7ce8', low: '#7a5aa8', ambI: 1.6, mesa: '#262a66', deep: '#0b2f66', wave: '#1f78b0', foam: '#c4ecff', night: 1 }
    ]
  });
  const mr = rng(23), tops = [...Array(40)].map(() => mr() < 0.5 ? 0.35 + mr() * 0.65 : 0.06 + mr() * 0.14), far = Kit.backdrop(scene, A, { radius: 1100, base: -120, height: 420, n: 800, color: 'mesa', haze: 0.7, bands: 0.9, ridge: a => { const f = a / TAU * 40, i = Math.floor(f); return lerp(tops[i % 40], tops[(i + 1) % 40], smooth(0.4, 0.6, f - i)); } });
  const waterU = { time: { value: 0 }, a: { value: A.now.deep }, b: { value: A.now.wave }, foamC: { value: A.now.foam }, fog: { value: A.now.fog }, hor: { value: A.now.hor }, glow: { value: A.now.glow }, sun: { value: A.sunDir }, light: { value: 1 }, fogR: { value: new T.Vector2(90, 380) } }, waterMat = new T.ShaderMaterial({ uniforms: waterU,
    vertexShader: 'attribute vec3 color; varying vec3 w,k,n; varying vec2 q; void main(){ k=color; q=uv; n=normal; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 w,k,n; varying vec2 q; uniform float time,light; uniform vec2 fogR; uniform vec3 a,b,foamC,fog,hor,glow,sun; ' + NOISE + ` void main(){ vec3 v=cameraPosition-w; float l=length(v); v/=l; float run=q.y-time*(7.+5.*k.r); float far=1.-smoothstep(40.,190.,l);
        float f=fbm(vec2(q.x*.62+fbm(vec2(q.x*.3,run*.12))*1.6,run*.2)), g=fbm(vec2(q.x*1.5,run*.55)+4.); vec3 N=normalize(n+vec3((f-.45)*.9,0.,(g-.45)*.9)*far);
        vec3 c=mix(a,b,smoothstep(.2,.75,f)*.75+.2*k.b); c=mix(c,hor,pow(1.-max(dot(N,v),0.),3.)*.5); c+=glow*pow(max(dot(reflect(-sun,N),v),0.),60.)*.5;
        float white=smoothstep(.62-.3*k.b,.74-.2*k.b,g*.5+f*.55)*(.35+.65*k.b)+smoothstep(.35,.95,k.g+(g-.5)*1.1)*.85; float fall=smoothstep(.12,.5,k.r)*(.55+.6*smoothstep(.3,.65,fbm(vec2(q.x*2.2,run*.35)))); c=mix(c,foamC,clamp(white*.8+fall,0.,1.));
        float spark=pow(max(0.,fbm(vec2(q.x*5.,run*1.6))-.52),2.)*pow(max(dot(reflect(-sun,normalize(n+vec3(f-.45,0.,g-.45)*.5)),v),0.),5.); c+=glow*spark*18.*far; gl_FragColor=vec4(mix(c*light,fog,smoothstep(fogR.x,fogR.y,l)),1.);
        #include <colorspace_fragment>
      }` });

  const W = '#ffffff', INK = '#1d1438', solid = new T.MeshLambertMaterial({ vertexColors: true }), rockTex = canvas(256, 256, (g, w) => { const r = rng(6); g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let i = 0; i < 46; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,35,40,.1)' : 'rgba(255,235,205,.2)'; g.fillRect(r() * w, 0, 2 + r() * 9, w); } for (let i = 0; i < 500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,40,50,.14)' : 'rgba(255,255,255,.2)'; g.fillRect(r() * w, r() * w, 1 + r() * 4, 1 + r() * 2); } }, true), landMat = new T.MeshLambertMaterial({ vertexColors: true, map: rockTex });
  const stone = (() => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.8 + 0.32 * Math.abs(Math.sin(x * 6 + y * 4.3 + z * 8)); p.setXYZ(i, x * k, y * k * 0.95, z * k); } return merge([[g, W, null]]); })();
  const GEO = {
    rock: [stone, 60], foam: [new T.CircleGeometry(1, 18).rotateX(-Math.PI / 2), 22],
    boulder: ['boulder', 30], sage: ['sage', 26], juniper: ['juniper', 22], cactus: ['cactus', 16], palm: ['palm', 16], fern: ['fern', 24], jungle: ['jungle', 16], hoodoo: ['hoodoo', 5]
  };
  // A slalom gate: two striped poles hanging from a wire
  const pole = c => merge([...[0, 1, 2, 3, 4, 5].map(i => [cyl(0.07, 0.07, 0.36, 8), i % 2 ? W : c, at(0, 0.55 + i * 0.36, 0)]), [cyl(0.015, 0.015, 1.4, 4), INK, at(0, 3.3, 0)]]), poles = { green: Kit.props(pole('#16b364'), solid, 48), gold: Kit.props(pole('#ffd61f'), solid, 48), red: Kit.props(pole('#e5301c'), solid, 48) }, wires = Kit.props(box(1, 0.03, 0.03), new T.MeshBasicMaterial({ color: INK }), 24, false); for (const k in poles) scene.add(poles[k].mesh); scene.add(wires.mesh);
  const swirl = canvas(256, 256, (g, w) => { g.clearRect(0, 0, w, w); g.translate(w / 2, w / 2); g.lineCap = 'round'; for (let k = 0; k < 4; k++) { g.rotate(TAU / 4); g.beginPath(); for (let t = 0; t < 1; t += 0.04) g.lineTo(Math.cos(t * 5) * (14 + t * 104), Math.sin(t * 5) * (14 + t * 104)); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 11; g.stroke(); } g.fillStyle = 'rgba(10,40,80,.65)'; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); }), swirlMat = new T.MeshBasicMaterial({ map: swirl, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const foamMat = new T.MeshBasicMaterial({ color: W, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), logGeo = merge([[cyl(0.36, 0.42, 1, 9).rotateZ(Math.PI / 2), '#8a5a3c', null]]), stub = merge([[cyl(0.07, 0.1, 0.7, 6), '#6f452c', at(0, 0.45, 0, 0.3, 0, 0.2)]]);
  const COLS = [-85, -60, -42, -30, -22, -17, -14, -12, -10.4, -9.2, -8.2, -7.3, -6.4, -5, 5, 6.4, 7.3, 8.2, 9.2, 10.4, 12, 14, 17, 22, 30, 42, 60, 85], WCOLS = [-9.4, -8, -7, -6, -5, -3.75, -2.5, -1.25, 0, 1.25, 2.5, 3.75, 5, 6, 7, 8, 9.4];
  const STRATA = ['#c4583a', '#e07a4c', '#b04a3a', '#eb9a62', '#c9654a', '#a8433c'].map(c => new T.Color(c)), GOLD = ['#d08a4a', '#eab060', '#b87444', '#f2c880', '#d6955a', '#a8643e'].map(c => new T.Color(c)), PLUM = ['#8a5a86', '#a87498', '#74487a', '#c08ca6', '#94648c', '#6a4272'].map(c => new T.Color(c)), JADE = ['#7a8a62', '#98a870', '#667a5a', '#b4b482', '#84946a', '#5e7056'].map(c => new T.Color(c)), ROSE = ['#b8506a', '#e0808a', '#9a4060', '#f0a898', '#c8687a', '#8c3a58'].map(c => new T.Color(c)), ASH = ['#5a4a58', '#7a5a62', '#483c50', '#94605c', '#66505c', '#3c3248'].map(c => new T.Color(c)), PAL = [STRATA, GOLD, PLUM, JADE, ROSE, ASH], tone = new T.Color(), tone2 = new T.Color();
  function paint(x, d, c, out) {
    const o = Math.abs(x - centre(d)) - half(d), h = height(x, d), z = trek.stages[trek.stage(Math.max(0, d))], nx = trek.stages[z.i + 1] || z, j = ((Math.floor(h / 1.9 + noise(d * 0.03, 2) * 2) % 6) + 6) % 6; tone.copy(PAL[z.p.pal][j]).lerp(PAL[nx.p.pal][j], smooth(z.to - 300, z.to, d)); tone.multiplyScalar(0.86 + 0.26 * noise(x * 0.35, d * 0.35 + h));
    if (o < 3) tone.lerp(tone2.set('#f0cf94'), smooth(3, 1, o)); const flat = Math.abs(height(x + 0.8, d) - height(x - 0.8, d)); const green = trek.prop(Math.max(0, d), 'green'); if (flat < 1.2 && o > 1.6) tone.lerp(tone2.set(green > 0.8 ? '#5fa04a' : '#8fb45a'), 0.8 * smooth(0.95, 0.35, noise(x * 0.08 + 9, d * 0.06) + 0.6 - green * 0.75)); if (o < 0.5) tone.multiplyScalar(0.7); out[0] = tone.r; out[1] = tone.g; out[2] = tone.b;
  }
  const bridgeSign = canvas(1024, 128, (g, w, h) => { g.fillStyle = INK; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd61f'; g.font = 'italic 900 104px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BIG DROP AHEAD', w / 2, h / 2 + 7); }), signMat = new T.MeshBasicMaterial({ map: bridgeSign });
  function make() {
    const g = new T.Group(), land = Kit.strip({ len: LEN, cols: COLS, rows: 60, mat: landMat, centre, base: line, height, uv: { x: 14, d: 14 }, color: paint });
    const river = Kit.strip({ len: LEN, cols: WCOLS, rows: 90, mat: waterMat, centre, base: line, height: (x, d) => water(x, d, 0), uv: { x: 1, d: 1, follow: true }, color: (x, d, q, o) => { const s = slotAt(d), t = d - s.i * LEN; o[0] = clamp((level(d - 0.4) - level(d + 0.4)) / 0.8 - SLOPE, 0, 1); o[1] = smooth(1.5, 0, half(d) - Math.abs(q)); o[2] = s.kind === 'rapid' ? smooth(3, 12, t) * smooth(58, 48, t) : s.h ? smooth(s.a, s.a + 1, t) * smooth(s.a + 20, s.a + 5, t) : 0; } }); river.mesh.receiveShadow = false;
    const P = {}; for (const k in GEO) P[k] = typeof GEO[k][0] === 'string' ? Forge.props(GEO[k][0], null, GEO[k][1]) : Kit.props(GEO[k][0], k === 'foam' ? foamMat : solid, GEO[k][1], k !== 'foam'); const arch = new T.Mesh(Forge.geo('arch'), Forge.solid); arch.castShadow = arch.receiveShadow = true; const drifts = [0, 1].map(() => { const m = new T.Mesh(logGeo, solid); m.castShadow = true; return m; }); const log = new T.Group(), trunk = new T.Mesh(logGeo, solid), stubs = [-0.3, 0.1, 0.33].map(() => new T.Mesh(stub, solid)); trunk.castShadow = true; log.add(trunk, ...stubs); const hole = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), swirlMat); hole.renderOrder = 1;
    const bridge = new T.Group(); { const m = new T.Mesh(merge([[box(24, 0.35, 2), '#a8744a', at(0, 7, 0)], ...[-1, 1].map(s => [box(24, 0.12, 0.12), '#7a4f34', at(0, 8.1, s * 0.95)]), ...[...Array(9)].flatMap((_, i) => [-1, 1].map(s => [box(0.12, 1.1, 0.12), '#7a4f34', at(-11 + i * 2.75, 7.6, s * 0.95)])), ...[-1, 1].map(s => [box(0.6, 12, 0.6), '#7a4f34', at(s * 10.6, 1.4, 0)])]), solid); m.castShadow = true; const s = new T.Mesh(box(9.6, 1.2, 0.12), [new T.MeshBasicMaterial({ color: INK }), new T.MeshBasicMaterial({ color: INK }), new T.MeshBasicMaterial({ color: INK }), new T.MeshBasicMaterial({ color: INK }), signMat, signMat]); s.position.set(0, 6.1, 1.05); bridge.add(m, s); }
    g.add(land.mesh, river.mesh, ...Object.values(P).map(p => p.mesh), log, hole, bridge, arch, ...drifts); scene.add(g); return { arch, drifts, g, land, river, P, log, trunk, stubs, hole, bridge };
  }
  function fill(c, i) {
    const d0 = i * LEN, y0 = line(d0), s = slot(i), r = rng(seed * 61 + (i + 7) * 1409); c.g.position.set(0, y0, -d0); c.land.shape(i); c.river.shape(i); for (const k in c.P) c.P[k].clear();
    for (const q of s.rocks) { const y = water(q.x, q.d, 0) - y0; c.P.rock.put(q.x, y + q.r * 0.18, d0 - q.d, q.spin, [q.r * 1.06, q.r * 1.05, q.r], PAL[trek.stages[trek.stage(Math.max(0, d0))].p.pal][2]); c.P.foam.put(q.x, y + 0.06, d0 - q.d + 0.1, 0, [q.r * 1.45, 1, q.r * 1.5]); }
    const part = trek.stages[trek.stage(Math.max(0, d0))], green = part.p.green, stoneC = PAL[part.p.pal], shade = k => stoneC[k % 6], wet = part.p.pal === 3 || part.i === 8;
    for (let k = 0; k < 104; k++) { const d = d0 + r() * LEN, side = r() < 0.5 ? -1 : 1, near = k < 44, o = near ? 0.4 + r() * 2 : 9 + r() * 46, x = centre(d) + side * (half(d) + o), y = height(x, d) - y0, q = r(), lush = q < green, z = d0 - d, a = r() * 6; if (Math.abs(height(x + 0.7, d) - height(x - 0.7, d)) > 1.7) continue;
      if (near) { if (!lush || k % 3 === 0) c.P.rock.put(x, y + 0.1, z, a, 0.25 + r() * 0.7, shade(k)); else if (k % 3 === 1) c.P.fern.put(x, y - 0.1, z, a, 0.22 + r() * 0.25); else if (wet && o > 1.1) c.P.palm.put(x, y - 0.1, z, a, 0.6 + r() * 0.4); else c.P.sage.put(x, y, z, a, 0.5 + r() * 0.5); }
      else if (lush) { if (wet) { if (k % 2) c.P.jungle.put(x, y - 0.3, z, a, 0.8 + r() * 0.7); else c.P.palm.put(x, y - 0.2, z, a, 0.9 + r() * 0.5); } else if (k % 3) c.P.sage.put(x, y, z, a, 0.8 + r() * 0.9); else c.P.juniper.put(x, y - 0.1, z, a, 0.8 + r() * 0.7); }
      else if (q > 0.93 && o > 14) c.P.hoodoo.put(x, y - 0.4, z, a, 0.8 + r() * 0.9, shade(k)); else if (q > 0.72 && !wet) c.P.cactus.put(x, y - 0.1, z, a, 0.8 + r() * 0.6); else c.P.boulder.put(x, y + 0.2, z, a, 0.6 + r() * 1.5, shade(k + 1)); }
    c.arch.visible = i > 3 && i < END && (i * 7) % 23 === 5 && part.p.wall > 0.75; if (c.arch.visible) { const d = d0 + 24, w = half(d) / 8 * 1.05; c.arch.position.set(centre(d), level(d) - y0 - 0.5, d0 - d); c.arch.rotation.y = -Math.atan(bend(d)); c.arch.scale.set(w, 1.05, 1.4); }
    c.drifts.forEach((m, k) => { m.visible = !!(s.drift && s.drift[k]); });
    c.log.visible = !!s.log; if (s.log) { const q = s.log; c.log.position.set(q.x, water(q.x, q.d, 0) + 0.12 - y0, d0 - q.d); c.log.rotation.y = -Math.atan(bend(q.d)); c.trunk.scale.x = q.l; c.stubs.forEach((m, k) => m.position.set([-0.3, 0.12, 0.34][k] * q.l, 0, 0)); }
    c.hole.visible = !!s.holes.length; if (s.holes.length) { const q = s.holes[0]; c.hole.position.set(q.x, water(q.x, q.d, 0) + 0.16 - y0, d0 - q.d); c.hole.scale.setScalar(q.r * 1.25); }
    c.bridge.visible = s.kind === 'big'; if (c.bridge.visible) { const d = d0 + 6; c.bridge.position.set(centre(d), level(d) - y0, d0 - d); c.bridge.rotation.y = -Math.atan(bend(d)); } for (const k in c.P) c.P[k].done();
  }
  const world = Kit.stream({ len: LEN, behind: 1, ahead: 5, make, fill });

  // ---------- boat and paddler ----------
  const root = new T.Group(), tilt = new T.Group(); scene.add(root); root.add(tilt);
  { const hull = new T.SphereGeometry(1, 18, 12), p = hull.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); p.setXYZ(i, p.getX(i) * 0.4 * (1 - 0.25 * z * z), (y > 0 ? y * 0.2 : y * 0.26) + z * z * z * z * 0.24, z * 1.62); } const deck = new T.SphereGeometry(1, 14, 8, 0, TAU, 0, 1.2); deck.scale(0.27, 0.1, 0.56);
    const m = new T.Mesh(merge([[hull, '#ffd61f', at(0, 0.18, 0)], [deck, INK, at(0, 0.33, 0.16)], [box(0.5, 0.03, 0.14), '#ff5a7a', at(0, 0.39, -0.82, 0.12, 0, 0)], [box(0.42, 0.03, 0.12), '#ff5a7a', at(0, 0.42, -1.06, 0.2, 0, 0)]]), solid); m.castShadow = true; tilt.add(m); }
  const R = Forge.rider(tilt, { top: '#e5301c', legs: '#2c2152', skin: '#a86a43', hat: '#1fb0ff', shoe: '#1d1438', hand: '#120c26', head: 'cap', sleeves: true, own: ['top', 'legs', 'skin', 'hat'] }); { const v = new T.Mesh(merge([[box(0.5, 0.42, 0.36), '#1fb0ff', null], [box(0.52, 0.07, 0.38), W, at(0, -0.06, 0)]]), solid); v.castShadow = true; R.vest = v; tilt.add(v); }
  const paddle = new T.Mesh(merge([[cyl(0.022, 0.022, 2, 6).rotateZ(Math.PI / 2), INK, null], ...[-1, 1].map(s => [box(0.42, 0.2, 0.03), '#ffd61f', at(s * 1.12, 0, 0, s * 0.35, 0, 0)])]), solid); paddle.castShadow = true; tilt.add(paddle);
  const P = { ph: 0, lift: 0, lean: 0 };
  function pose(G, dt, clock) {
    const title = G.state === 'title', air = !G.grounded; P.ph += dt * (title ? 1.6 : G.down > 0 ? 9 : air ? 1 : 4.6 + G.push * 3); P.lift = damp(P.lift, air ? 1 : 0, 9, dt); P.lean = damp(P.lean, air ? 0 : G.steer, 8, dt); const s = Math.sin(P.ph) * (1 - P.lift), L = P.lean, roll = s * 0.5 + L * 0.25;
    const chest = V(L * 0.12, 0.82, 0.02 - G.push * 0.12 + P.lift * 0.06), c = V(chest.x + s * 0.05, 0.92 + P.lift * 0.42, -0.36), dirx = V(Math.cos(roll), Math.sin(roll) * -1, Math.cos(P.ph) * 0.28 * (1 - P.lift)).normalize();
    paddle.position.copy(c); paddle.quaternion.setFromUnitVectors(V(1, 0, 0), dirx); R.set({ hip: V(0, 0.34, 0.2), chest, neck: V(chest.x, chest.y + 0.2, chest.z - 0.02), hipX: V(1, 0, 0), chestX: V(1, 0, s * 0.35).normalize(), feet: [V(-0.13, 0.24, -0.62), V(0.13, 0.24, -0.62)], hands: [-1, 1].map(k => c.clone().addScaledVector(dirx, k * 0.36)), knee: [V(-0.3, 1, 0).normalize(), V(0.3, 1, 0).normalize()], elbow: [V(-0.6, -0.7, 0.3).normalize(), V(0.6, -0.7, 0.3).normalize()], headY: -L * 0.5, headX: air ? -0.2 : 0 });
    R.vest.position.set(chest.x * 0.8, chest.y - 0.18, chest.z + 0.02); R.vest.rotation.y = -s * 0.3;
  }

  // ---------- rules ----------
  let mist = 0;
  function reset(G, title, from = 0) {
    seed = title ? 3 : Live.seed(); slots = []; const d = title ? 158 : from + 5; Object.assign(G, { x: centre(d) + (title ? 0.6 : 0), d, y: 0, v: title ? 0 : 8, a: title ? 0.45 : 0, move: 0, vy: 0, grounded: true, airT: 0, pitch: 0, roll: 0, yaw: 0, spin: 0, steer: 0, push: 0, swamp: 0, down: 0, safe: 0, boof: false, fell: 0, drop: 0, chain: 0, score: 0, time: 0, gates: 0, missed: 0, falls: 0, biggest: 0, best: 0, bestName: '', warn: false, hops: 0, tip: false });
    G.y = water(G.x, d, 0); G.fell = G.y; world.reset(d); A.reset();
  }
  const multi = G => Math.min(6, 1 + Math.floor(G.chain / 4));
  function pts(api, n, name, cls) { const G = api.G; n = Math.round(n * multi(G)); G.score += n; api.say(`${name} +${n.toLocaleString()}`, cls); if (n > G.best) { G.best = n; G.bestName = name; } }
  function splash(x, y, z, n, power) { for (let i = 0; i < n; i++) fx.puff(x + rnd(0.7), y + 0.1, z + rnd(0.9), rnd(power * 0.7), (0.4 + Math.random()) * power * 0.75, rnd(power * 0.7), 0.2 + Math.random() * 0.4, 0.5 + Math.random() * 0.6, i % 3 ? A.now.foam : A.now.wave, 11, 0.8); }
  function soak(G, n) { G.swamp = clamp(G.swamp + n, 0, 1); }
  function flip(api, why, n = 0.2) {
    const G = api.G; if (G.down > 0 || G.safe > 0 || G.won > 0) return; Object.assign(G, { down: TUNE.down, chain: 0, shake: 1 }); G.falls++; G.v *= 0.35; soak(G, n); api.say(why, 'bad'); api.buzz(100); splash(G.x, G.y, -G.d, 40, 6); S.tone(0, { hz: 140, to: 40, len: 0.4, vol: 0.45, type: 'sine' }); S.hiss({ len: 0.6, vol: 0.35, f: 900, type: 'lowpass' }); api.hurt('The river won');
  }
  function land(api) {
    const G = api.G, h = G.fell - G.y, turns = Math.round(G.yaw / TAU), off = Math.abs(G.yaw - turns * TAU); G.grounded = true; G.a = G.move; G.yaw = 0; G.spin = 0; G.biggest = Math.max(G.biggest, h); splash(G.x, G.y, -G.d, Math.round(14 + clamp(h, 0, 12) * 7), 3.5 + clamp(h, 0, 12) * 0.5); S.hiss({ len: 0.3 + h * 0.04, vol: clamp(0.15 + h * 0.03, 0, 0.45), f: 1100, type: 'bandpass' }); if (h > 2) S.tone(0, { hz: 110, to: 40, len: 0.25, vol: 0.4, type: 'sine' }); G.shake = Math.max(G.shake, clamp(h / 14, 0, 0.7));
    if (off > 0.95) { flip(api, 'Landed sideways', 0.18); G.boof = false; return; }
    if (turns) { const n = Math.abs(turns); pts(api, n * 450, n > 1 ? `${n * 360} spin` : '360 spin', 'big'); S.tone(79, { vol: 0.15 }); S.tone(84, { t: 0.08, vol: 0.15, len: 0.3 }); }
    if (h < 2) return; if (G.pitch < -0.85) { soak(G, 0.1 + h * 0.012); G.v *= 0.55; G.chain = Math.max(0, G.chain - 2); api.say('Nose dive', 'bad'); }
    else { soak(G, G.boof ? -0.12 : -0.05); G.chain++; pts(api, (60 + h * 17) * (G.boof ? 1.8 : 1), G.boof ? `Boof! ${h.toFixed(0)} m drop` : `Clean landing, ${h.toFixed(0)} m`, G.boof ? 'big' : ''); if (G.boof) { G.v += 3; S.tone(72, { vol: 0.16 }); S.tone(79, { t: 0.07, vol: 0.16, len: 0.35 }); } } G.boof = false;
  }
  function step(dt, api) {
    const { G, I } = api, ix = I.x, iy = I.y, pd = G.d; I.taps.length = 0; G.time += dt; G.safe = Math.max(0, G.safe - dt); const live = G.down <= 0, s = slotAt(G.d), t = G.d - s.i * LEN; G.steer = damp(G.steer, live ? ix : 0, 9, dt); G.push = damp(G.push, live && G.grounded ? Math.max(0, iy) : 0, 6, dt);
    soak(G, trek.ramp(G.d, ...TUNE.leak) * dt);
    if (!live) { G.down -= dt; if (G.down <= 0) { G.down = 0; G.safe = 1.5; } }
    if (G.grounded) {
      const flow = trek.ramp(G.d, ...TUNE.flow) + (s.kind === 'rapid' ? 2.5 : 0) + (s.h ? 2.5 * smooth(s.a - 14, s.a, t) * (t < s.a + 1 ? 1 : 0) : 0); G.v = damp(G.v, flow + (live ? (iy > 0 ? TUNE.paddle * iy : iy * 5) : -4), 1.5, dt);
      G.a = live ? clamp(G.a + G.steer * TUNE.turn * dt, -1.25, 1.25) : damp(G.a, Math.atan(bend(G.d)), 3, dt); G.move = damp(G.move, G.a, 4.2, dt);
      if (live && I.take()) { const e = lip(G.d), near = e && e.d - G.d < 4.2 && e.d - G.d > -0.6; G.grounded = false; G.airT = 0; G.fell = G.y; G.vy = near ? 4.4 : TUNE.hop; G.boof = !!near; if (near) { G.v += 2; G.pitch = 0.18; } G.y += G.vy * dt; splash(G.x, G.y, -G.d, 10, 3); S.tone(0, { hz: near ? 300 : 230, to: near ? 760 : 460, len: 0.18, vol: 0.18, type: 'sine' }); S.hiss({ len: 0.12, vol: 0.2, f: 1500 }); }
    } else {
      G.move = clamp(G.move + G.steer * 0.4 * dt, -1.25, 1.25); const big = G.fell - level(G.d + 1.5) > 2.6 || G.boof; G.spin = damp(G.spin, big && Math.abs(ix) > 0.3 ? ix * 8.6 : 0, Math.abs(ix) > 0.3 ? 7 : 5, dt); G.yaw += G.spin * dt; if (Math.abs(ix) <= 0.3) { const n = Math.round(G.yaw / TAU) * TAU; G.yaw = damp(G.yaw, n, 3.2, dt); }
      const nose = G.boof ? -0.12 : clamp(Math.atan2(G.vy, Math.max(5, G.v)) * 1.25, -1.35, 0.5); G.pitch = damp(G.pitch, nose - iy * 0.55, G.boof ? 3 : 4.2, dt);
    }
    G.x += Math.sin(G.move) * G.v * dt; G.d += Math.cos(G.move) * G.v * dt; const c = centre(G.d), w = half(G.d) - 0.55;
    if (Math.abs(G.x - c) > w) { const k = Math.sign(G.x - c), hit = Math.max(0, Math.sin(G.move - Math.atan(bend(G.d))) * k) * G.v; G.x = c + k * w; { const along = Math.atan(bend(G.d)); if ((G.move - along) * k > 0) G.move = along; if ((G.a - along) * k > 0) G.a = along; } if (hit > 3.5 && live && G.grounded) { soak(G, 0.03); G.v *= 0.82; api.say('Scraped the bank', 'bad'); G.shake = Math.max(G.shake, 0.4); splash(G.x, G.y, -G.d, 10, 3); S.hiss({ len: 0.15, vol: 0.25, f: 500, type: 'lowpass' }); } }
    const h = water(G.x, G.d, G.time);
    if (G.grounded) { const vg = clamp((h - G.y) / dt, -30, 8); if (vg < -7) { G.grounded = false; G.airT = 0; G.fell = G.y; G.boof = false; G.vy = 0.6; } else { G.y = h; G.vy = vg; const p = Math.atan((water(G.x, G.d + 0.9, G.time) - water(G.x, G.d - 0.9, G.time)) / 1.8); G.pitch = damp(G.pitch, clamp(p, -0.7, 0.5), 9, dt); } }
    else { G.airT += dt; G.vy -= TUNE.gravity * dt; G.y += G.vy * dt; if (G.y <= h && G.airT > 0.05) { G.y = h; land(api); G.vy = 0; } }

    const up = G.y - h; for (const j of [-1, 0, 1]) { const q = slot(s.i + j);
      for (const o of q.rocks) { const e = Math.hypot(G.x - o.x, (G.d - o.d) * 0.8); if (e < o.r + 0.42 && up < o.r * 0.75 && live && G.safe <= 0) { const k = G.x >= o.x ? 1 : -1; if (Math.abs(G.x - o.x) < o.r * 0.6) { flip(api, 'Rock'); G.x += k * 0.8; } else { G.x = o.x + k * (o.r + 0.5); G.move += k * 0.35; G.v *= 0.7; soak(G, 0.06); G.safe = 0.35; G.shake = 0.5; api.say('Clipped a rock', 'bad'); splash(G.x, G.y, -G.d, 14, 3.5); S.tone(0, { hz: 180, to: 80, len: 0.12, vol: 0.35, type: 'square' }); } o.near = false; } else if (o.d > pd && o.d <= G.d && live && e < o.r + 1.2 && G.safe <= 0) { G.score += 60 * multi(G); S.tone(0, { hz: 800, to: 1300, len: 0.1, vol: 0.06, type: 'sine' }); } }
      if (q.log && !q.log.over && G.d > q.log.d - 0.6 && live) { const l = q.log; if (Math.abs(G.x - l.x) < l.l / 2 + 0.3) { if (up > 0.42) { if (G.d > l.d + 0.5) { l.over = true; G.chain++; pts(api, 160, 'Log hop'); } } else if (G.d < l.d + 0.7) { l.over = true; flip(api, 'Log'); } } else if (G.d > l.d) l.over = true; }
      if (q.drift) for (const o of q.drift) if (!o.over && G.d > o.d - 0.6 && live) { const x = driftX(o, G.time); if (Math.abs(G.x - x) < o.l / 2 + 0.3) { if (up > 0.42) { if (G.d > o.d + 0.5) { o.over = true; G.chain++; pts(api, 220, 'Log hop'); } } else if (G.d < o.d + 0.7) { o.over = true; flip(api, 'Drifting log'); } } else if (G.d > o.d) o.over = true; }
      for (const o of q.holes) { const e = Math.hypot(G.x - o.x, G.d - o.d); if (e < o.r && G.grounded && live) { soak(G, 0.3 * dt); G.v = damp(G.v, 4.5, 4, dt); G.a += dt * 3 * Math.sin(G.time * 9); if (Math.random() < 0.4) splash(G.x, G.y, -G.d, 2, 3); if (!o.told) { o.told = true; api.say('Whirlpool', 'bad'); } } }
      if (G.state !== 'play') return;
      for (const o of q.gates) if (!o.done && G.d >= o.d) { const e = Math.abs(G.x - o.x); if (e < o.w && live) { o.done = 1; G.gates++; G.chain++; soak(G, -0.055); const n = 90 * multi(G); G.score += n; api.say(`Gate +${n}`); S.tone(72 + Math.min(12, G.chain) * 2, { len: 0.16, vol: 0.14 }); api.buzz(10); } else { o.done = 2; G.missed++; if (G.chain) { G.chain = Math.max(0, G.chain - 4); S.tone(57, { len: 0.18, vol: 0.1 }); } } } }
    const e = lip(G.d); if (e && e.d - G.d < 30 && !G.tip && G.time > 2) { G.tip = true; api.say(Kit.coarse ? 'Tap Boof at the edge of the fall' : 'Press Space at the edge of the fall', 'hint'); }
    G.score += Math.max(0, G.d - pd) * TUNE.scale; if (G.swamp > 0.72 && !G.warn) { G.warn = true; api.say('The boat is filling up. Gates and clean landings empty it', 'hint'); } if (G.swamp < 0.55) G.warn = false;
    spray(G, dt);
    if (G.swamp >= 1 && !(G.won > 0)) { S.tone(57, { len: 0.7, vol: 0.2 }); S.tone(50, { t: 0.2, len: 0.9, vol: 0.2 }); splash(G.x, G.y, -G.d, 50, 6); api.finish('The boat sank', stats(G), `${Math.round(G.d)} m`); }
  }
  const stats = G => [['Distance', Math.round(G.d).toLocaleString() + ' m'], ['Gates', G.gates], ['Biggest drop', G.biggest > 2 ? G.biggest.toFixed(1) + ' m' : 'None yet'], ['Best move', G.best ? `${G.bestName.split(',')[0]}, ${G.best.toLocaleString()}` : 'None yet']];
  function spray(G, dt) {
    if (G.grounded && G.v > 4 && Math.random() < dt * (20 + G.v * 3)) { const k = Math.random() < 0.5 ? -1 : 1; fx.puff(G.x + k * 0.35, G.y + 0.12, -G.d - 0.5, k * (1 + Math.random() * 1.6), 1 + Math.random() * 1.8, 1, 0.16 + Math.random() * 0.2, 0.5, A.now.foam, 9, 0.8); }
    mist += dt * 46; while (mist > 1) { mist--; for (const j of [0, 1]) { const q = slot(Math.floor(G.d / LEN) + j); if (!q.h) continue; const d = q.i * LEN + q.a + 2.2 + Math.random() * 2; if (d < G.d - 10 || d > G.d + 95) continue; const x = centre(d) + rnd(half(d)); fx.puff(x, level(d) + 0.3, -d, rnd(1.2), 1.5 + Math.random() * 3 + q.h * 0.15, 1.2, 1 + Math.random() * 1.4, 1 + Math.random() * 0.6, A.now.foam, 2.2, 1.2); } }
  }

  // ---------- drawing ----------
  const p1 = V(), p2 = V(), lamp = new T.PointLight('#ffe9b0', 0, 30, 1.1); scene.add(lamp);
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title', tall = C.tall; world.update(G.d); A.set(G.d); waterU.fogR.value.set(scene.fog.near, scene.fog.far); waterU.time.value = clock; waterU.light.value = 1; if (title) { G.y = water(G.x, G.d, clock); G.pitch = Math.sin(clock * 1.3) * 0.05; if (dt > 0) spray(G, dt); }
    for (const k in poles) poles[k].clear(); wires.clear(); const i0 = Math.floor(G.d / LEN); for (let i = i0; i < i0 + 5; i++) for (const o of slot(i).gates) { const y = level(o.d), p = o.done === 1 ? 'gold' : o.done ? 'red' : 'green', sw = Math.sin(clock * 1.7 + o.d) * 0.05; for (const k of [-1, 1]) poles[p].put(o.x + k * (o.w + 0.25), y + 0.2, -o.d, 0, 1.15, W, 0, sw); wires.put(o.x, y + 4.6, -o.d, 0, [half(o.d) * 2 + 8, 1, 1]); } for (const k in poles) poles[k].done(); wires.done();
    for (const c of world.all) { const s = c.i >= 0 ? slot(c.i) : null; if (s && s.drift) s.drift.forEach((o, k) => { const m = c.drifts[k], x = driftX(o, G.time); m.position.set(x, water(x, o.d, clock) + 0.14 - line(c.i * LEN), c.i * LEN - o.d); m.scale.set(o.l, 1.15, 1.15); m.rotation.set(clock * o.sp, -Math.atan(bend(o.d)), 0, 'YXZ'); }); }
    const t = G.down > 0 ? 1 - G.down / TUNE.down : 0, sunk = G.state === 'over' ? Math.min(1, G.overT / 1.6) : 0; root.position.set(G.x, G.y - G.swamp * 0.14 - sunk * 1.6 - Math.sin(t * Math.PI) * 0.15, -G.d); root.rotation.set(0, -(title ? G.a + 0.2 : G.a) - G.yaw, 0); tilt.rotation.set(G.pitch + sunk * 0.6, 0, -(G.steer * 0.22 + (G.a - G.move) * 0.3) - smooth(0, 1, t) * TAU, 'YXZ'); tilt.position.y = 0.05; pose(G, dt, clock); root.visible = !(G.safe > 0 && G.down <= 0 && Math.floor(clock * 14) % 2);
    lamp.intensity = 55 * smooth(0.3, 0.9, A.now.night); lamp.position.set(G.x, G.y + 2.4, -G.d - 3);
    const fast = clamp(G.v / 22, 0, 1), k = Math.sin(G.move);
    if (title) { const s = calm ? 0 : Math.sin(clock * 0.3) * 0.3; C.aim(p1.set(G.x + (tall ? 1 : 0.4) + s, G.y + 1.15, -G.d - 4.7), p2.set(G.x + (tall ? 0 : 1.35), G.y + (tall ? 1.7 : 1), -G.d), tall ? 64 : 52, dt, [99, 99, 99]); }
    else if (G.state === 'over') { const q = Math.min(1, G.overT / 2.5); C.aim(p1.set(G.x + 2, G.y + 3 + q * 4, -G.d + 7 + q * 4), p2.set(G.x, G.y + 0.4, -G.d - 4), 60, dt, [3, 3, 3], 0, clock); }
    else { const back = lerp(6.2, 7.2, fast), cx = G.x - k * back * 0.7, e = lip(G.d), peek = e ? smooth(16, 2, e.d - G.d) * clamp(e.h / 9, 0.3, 1.1) : 0, sink = !G.grounded && G.fell - G.y > 1 ? 1 : 0; C.aim(p1.set(lerp(cx, centre(G.d - back), 0.2), Math.max(G.y + 3 + peek * 1.2, level(G.d - back) + 1.9), -G.d + back), p2.set(G.x + k * 4 + Math.sin(Math.atan(bend(G.d + 6))) * 4, G.y + 0.7 - peek * 2.6 - sink * 1.2, -G.d - 7), lerp(62, calm ? 64 : 76, fast * fast), dt, [7, G.grounded ? 7 : 5, 40], calm ? 0 : -G.steer * 0.04, clock); }
    far.position.set(C.cam.position.x, line(G.d), C.cam.position.z); A.follow(C.cam, G.x, G.y, -G.d - 14, clock);
  }

  const S = Kit.sound({
    layers: { river: ['lowpass', 700, 0.5], falls: ['bandpass', 420, 0.5], wind: ['bandpass', 900, 0.7] },
    music: { bpm: 126, swing: 0.14, chords: [[43, 50, 55, 59, 62], [48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [50, 57, 62, 66, 69]], bass: 'x..x..x.x..x.x..', arp: '0.2.4.3.2.4.3.1.', lead: 'triangle', arpVol: 0.09, ring: 0.26, up: 12, kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', melody: { on: 'x..x..x.x..x....', notes: [74, 79, 78, 74, 71, 74, 76, 74] } }
  });
  const letters = {
    place(d) { let x = 0; for (let t = 0; t < 12; t++) { x = rnd(half(d) - 2); if ([0, 1].every(j => slot(Math.floor(d / LEN) + j - 1 + 1 - j).rocks.every(o => Math.abs(o.d - d) > 6 || Math.abs(o.x - centre(d) - x) > o.r + 1))) break; } return { x: centre(d) + x }; },
    pos: (o, out) => out.set(o.x, level(o.d) + 1.3, -o.d), me: G => G, perk(G) { G.swamp = 0; G.v += 5; return 'Boat emptied'; }
  };
  const live = { pack: () => ({}), unpack() { /* the river comes from the seed, the boat from the plain numbers */ }, after(G, was, dt) { spray(G, dt); if (G.down > 0 && !(was.down > 0)) splash(G.x, G.y, -G.d, 40, 6); if (G.grounded && !was.grounded) splash(G.x, G.y, -G.d, 30, 5); for (const o of slotAt(G.d).gates) if (!o.done && G.d >= o.d) o.done = Math.abs(G.x - o.x) < o.w ? 1 : 2; } };
  const run = Kit.run({
    letters, live,
    id: 'kayak', carry: { lead: 5, keys: 'swamp gates missed biggest hops chain' }, trek, stats, stage(G) { G.swamp = Math.max(0, G.swamp - 0.5); }, coast(G) { G.swamp = damp(G.swamp, 0, 2, 0.02); G.down = 0; G.safe = 0.01; }, scene, fx, sound: S, reset, step, draw, meter: 'Afloat', play: 'Push off', again: 'Paddle again', action: 'Boof',
    blurb: 'Your boat leaks, and the river keeps dropping. Gates and clean landings empty it; rocks fill it up, and every capsize costs a life.',
    keys: [['← →', 'Steer, or spin over a big fall'], ['Space', 'Hop. At the edge of a fall, boof'], ['↑ ↓', 'Paddle hard, or hold back'], ['↓', 'In the air, lift the nose']], touch: 'Drag to steer. Tap Boof to hop, best right at the edge of a fall. Drag sideways in the air to spin.',
    intro: ['Paddle between the green poles', 'Paddle between the green poles'],
    hud: G => ({ mult: 'x' + multi(G), hot: G.chain > 1, speed: G.v, right: Math.round(G.d).toLocaleString() + ' m', meter: Math.ceil((1 - G.swamp) * 100) + '%', fill: 1 - G.swamp, near: G.swamp > 0.72 }),
    hear: (s, G) => { const on = G.state === 'play', e = lip(G.d), n = e ? 1 - clamp((e.d - G.d) / 60, 0, 1) : 0; s.set('river', on ? 0.12 + (slotAt(G.d).kind === 'rapid' ? 0.12 : 0) : 0.08, 600 + G.v * 25); s.set('falls', on ? n * n * 0.3 : 0.12); s.set('wind', on && !G.grounded ? 0.14 : 0.01, 800 + Math.abs(G.vy) * 50); s.update(on, G.chain / 8); }
  });
  return Kit.expose(run, { TUNE, slot, level, water, height, centre, half, lip, multi });
})();
