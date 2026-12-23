/* Topout: a frozen wall above the town. Climb from hold to hold, leap the gaps, and stay above the storm.
   Here d is the height climbed: world x is across the wall, y is d and z sticks out towards the camera. */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, merge, at, box, cyl, noise, NOISE } = Kit;
  const LEN = 16, HALF = 7;
  const TUNE = { reach: 2.2, step: 0.4, leap: 10.6, side: 5.6, gravity: 17, grab: 0.8, down: 1.15, storm: [0.95, 1.75, 2.6], chain: 1.7, crumble: 1.3, scale: 5 };
  const scene = new T.Scene(), fx = Kit.particles(scene, 900);

  // ---------- the wall and its holds ----------
  // Ten stages of 32 parts, 5.1 km up. crumble, ice, swing, gap: how often each comes; fall: how much ice drops; wind: how hard gusts push; rock: colours; snow: how white; tree: how much grows
  const PER = 32, trek = Trek.make('climb', { lives: 5, map: 'wall', unit: 'wall', side: y => route(y), alt: y => y, place: y => ({ x: 0, y, z: 2.4, w: 22, h: 0, s: 0.62, bare: true, near: 14 }), stages: [
    ['Garden Slabs', 0, '', { crumble: 0.06, ice: 0, swing: 0.1, gap: 0.12, fall: 0.5, wind: 0, rock: 0, snow: 0.25, tree: 1 }],
    ['Orange Pillar', 1, '', { crumble: 0.24, ice: 0.03, swing: 0.15, gap: 0.2, fall: 0.6, wind: 0, rock: 1, snow: 0.15, tree: 0.6 }],
    ['Blue Ice', 1, 'snow 0.35', { crumble: 0.05, ice: 0.42, swing: 0.2, gap: 0.24, fall: 0.8, wind: 0, rock: 2, snow: 0.7, tree: 0.2 }],
    ['The Bells', 2, '', { crumble: 0.12, ice: 0.12, swing: 0.7, gap: 0.42, fall: 0.6, wind: 0, rock: 3, snow: 0.35, tree: 0.3 }],
    ['Windy Shoulder', 2, 'snow 0.5', { crumble: 0.16, ice: 0.18, swing: 0.4, gap: 0.36, fall: 0.8, wind: 2.2, rock: 4, snow: 0.5, tree: 0 }],
    ['Headlamp Pitch', 3, '', { crumble: 0.26, ice: 0.18, swing: 0.4, gap: 0.38, fall: 1, wind: 0, rock: 5, snow: 0.3, tree: 0.2 }],
    ['Aurora Wall', 5, 'snow 0.25', { crumble: 0.14, ice: 0.44, swing: 0.45, gap: 0.42, fall: 1.1, wind: 1.2, rock: 2, snow: 0.7, tree: 0 }],
    ['Rotten Band', 4, 'snow 0.6', { crumble: 0.56, ice: 0.12, swing: 0.4, gap: 0.42, fall: 1.4, wind: 1, rock: 1, snow: 0.35, tree: 0 }],
    ['White-out', 4, 'snow 1', { crumble: 0.3, ice: 0.36, swing: 0.55, gap: 0.46, fall: 1.5, wind: 3, rock: 4, snow: 0.85, tree: 0 }],
    ['Summit Ridge', 6, 'snow 0.2', { crumble: 0.34, ice: 0.34, swing: 0.65, gap: 0.52, fall: 1.7, wind: 2, rock: 0, snow: 0.8, tree: 0 }]
  ].map(s => [LEN * PER, ...s]) }), END = trek.len / LEN;
  let seed = 1; const parts = new Map();
  const route = y => 4.3 * (noise(y * 0.03, 7) * 2 - 1) + 1.5 * Math.sin(y * 0.117);
  function relief(x, y) { const n = noise(x * 0.2 + 40, y * 0.14), s = y / 5.6 + n * 1.3 + x * 0.03, step = s - Math.floor(s); return 1.1 * n + 0.45 * noise(x * 0.72, y * 0.6) + 0.55 * (1 - smooth(0.72, 1, step)) * step - 0.1 * Math.pow(Math.max(0, Math.abs(x) - 5.5), 1.9) - (y > trek.len + 1 ? Math.min(60, 0.5 * Math.pow(Math.max(0, y - trek.len - 2 - 2.5 * noise(x * 0.3, 2) + Math.abs(x) * 0.3), 1.8)) : 0); }
  const KIND = { rock: 0, ledge: 1, crumble: 2, ice: 3, swing: 4 };
  // One 16 m stretch: a route that always goes, with some gaps that only a leap can cross, plus spare holds around it.
  function part(i) {
    let p = parts.get(i); if (p) return p; const r = rng(seed * 6151 + (i + 7) * 389), y0 = i * LEN, hard = trek.t(y0), z = trek.stages[trek.stage(Math.max(0, y0))].p; p = { i, holds: [] };
    const add = (x, y, kind, o) => { const h = { x: clamp(x, -HALF, HALF), y, kind, ph: r() * 6, s: 0.85 + r() * 0.4, t: 0, gone: false, w: lerp(1.3, 2.3, hard), ...o }; p.holds.push(h); return h; }; if (i >= END) { if (i === END) { add(route(y0), y0 + 0.5, KIND.ledge); add(route(y0) * 0.5, y0 + 1.9, KIND.ledge); } parts.set(i, p); return p; }
    let y = y0 + 0.8, wide = false; while (y < y0 + 15.3) {
      const q = r(); let kind = q < 0.12 ? KIND.ledge : q < 0.12 + z.crumble ? KIND.crumble : q < 0.12 + z.crumble + z.ice ? KIND.ice : KIND.rock; if (wide) kind = r() < z.swing ? KIND.swing : KIND.rock; if (i < 2 && kind > 1) kind = KIND.rock;
      add(route(y) + (r() - 0.5) * 0.7, y, kind); wide = i >= 0 && y > 9 && y - y0 < 11 && r() < z.gap; y += wide ? 2.7 + r() * lerp(0.35, 0.7, hard) : 1.45 + r() * 0.35;
    }
    const top = p.holds[p.holds.length - 1]; if (y0 + 16.8 - top.y > 2) add((top.x + route(y0 + 16.8)) / 2, (top.y + y0 + 16.8) / 2, KIND.rock);
    for (let k = 0; k < Math.round(lerp(14, 7, hard)); k++) { const x = (r() - 0.5) * 2 * HALF, yy = y0 + r() * LEN, q = r(); if (p.holds.every(h => Math.hypot(h.x - x, h.y - yy) > 1.35)) add(x, yy, q < 0.2 ? KIND.ledge : q < 0.3 + z.crumble ? KIND.crumble : q < 0.4 + z.crumble + z.ice ? KIND.ice : KIND.rock); }
    parts.set(i, p); return p;
  }
  const near = d => { const i = Math.floor(d / LEN); return [...part(i - 1).holds, ...part(i).holds, ...part(i + 1).holds]; };
  const hx = (h, t) => h.kind === KIND.swing ? h.x + Math.sin(t * h.w + h.ph) * 1.25 : h.x;

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [0.55, 0.62, 0.72], trek, fogNear: 60, fogFar: 260, shadow: 24, sunSize: 0.997,
    zones: [
      { name: 'First light', top: '#3f7fd8', hor: '#ffd9c0', fog: '#f3d4d6', glow: '#fff2cc', cloud: '#fff4ee', sun: '#ffe0b8', sunI: 2.9, amb: '#a8c4ff', low: '#e6c6dc', ambI: 1.5, far: '#8fa3dc', city: '#5f6fb0', storm: '#dfe6f8', dark: '#8f9cc8', night: 0 },
      { name: 'Thin air', top: '#1668d0', hor: '#c2ecff', fog: '#cfeafa', glow: '#ffffff', cloud: '#ffffff', sun: '#fffaf0', sunI: 3.1, amb: '#a9d2ff', low: '#c9d8f0', ambI: 1.5, far: '#7fa6e0', city: '#4f7cc0', storm: '#eef5ff', dark: '#93a9d6', night: 0 },
      { name: 'Alpenglow', top: '#4a3fa8', hor: '#ff9a7e', fog: '#f0a0a0', glow: '#ffdf9a', cloud: '#ffb8a6', sun: '#ff9a68', sunI: 3, amb: '#a493f5', low: '#d890b0', ambI: 1.45, far: '#9a66b0', city: '#5a3f8c', storm: '#d9b6d6', dark: '#7a5aa0', night: 0.08 },
      { name: 'Headlamp', top: '#070a30', hor: '#2f469c', fog: '#243068', glow: '#dbe6ff', cloud: '#262e6c', sun: '#b6c6ff', sunI: 1.7, amb: '#6078e0', low: '#5a5ab0', ambI: 1.55, far: '#232c68', city: '#161a4c', storm: '#8f9ed8', dark: '#3c478c', night: 1 },
      { name: 'White-out', top: '#8fa6c8', hor: '#dfe8f4', fog: '#d6e0ee', glow: '#ffffff', cloud: '#eef3fa', sun: '#f2f6ff', sunI: 2, amb: '#c2d2ee', low: '#c8d2e6', ambI: 1.9, far: '#aebdd8', city: '#93a6c8', storm: '#eef3fb', dark: '#8d9cba', night: 0 },
      { name: 'Aurora', top: '#04101f', hor: '#174a5c', fog: '#163c50', glow: '#c8ffe8', cloud: '#123048', sun: '#a8ffe0', sunI: 1.5, amb: '#4fa0b8', low: '#3f7a90', ambI: 1.7, far: '#123448', city: '#0c2030', storm: '#6fc0c0', dark: '#1f5060', night: 1, aurora: 1 },
      { name: 'Summit', top: '#2456c8', hor: '#ffe2a0', fog: '#ffe0b4', glow: '#fff4c8', cloud: '#fff2dc', sun: '#ffdf9c', sunI: 3.4, amb: '#a9c4ff', low: '#f0cfa8', ambI: 1.5, far: '#8aa0dc', city: '#6478b8', storm: '#fff0dc', dark: '#c49a8c', night: 0 }
    ]
  });
  const mr = rng(31), jag = [...Array(90)].map(() => mr()), peak = (a, k) => { const f = a / TAU * k, i = Math.floor(f); return lerp(jag[i % k], jag[(i + 1) % k], f - i); };
  const far = Kit.backdrop(scene, A, { radius: 1300, base: -330, height: 520, n: 720, color: 'far', haze: 0.8, ridge: a => 0.35 + 0.65 * (peak(a, 34) * 0.7 + peak(a, 85) * 0.3) }), sk = rng(8), roofs = [...Array(200)].map(() => 0.1 + sk() * 0.4 + (sk() < 0.12 ? 0.5 : 0));
  const town = Kit.backdrop(scene, A, { radius: 760, base: -300, height: 170, n: 1000, color: 'city', haze: 0.75, ridge: a => roofs[Math.floor(a / TAU * 200) % 200] });

  const wallMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), solid = new T.MeshLambertMaterial({ vertexColors: true });
  const ROCK = [['#7f8fc4', '#5f6ea8'], ['#9a86bd', '#6f62a0'], ['#8b9fb8', '#5b7296'], ['#a97f98', '#7a5880']].slice(0, 0).concat([['#8f98a8', '#6a7488'], ['#d08a5c', '#a4583c'], ['#7fb4dc', '#4f86bc'], ['#a084b4', '#74588c'], ['#8c9cc0', '#5f6f98'], ['#6d76a8', '#474f82']]).map(p => p.map(c => new T.Color(c))), SNOW = new T.Color('#fbfdff'), mix = new T.Color(), tmpC = new T.Color();
  const NX = 60, NY = 32, WIDE = 19, ICICLE = merge([[new T.ConeGeometry(0.09, 1, 6), '#dff6ff', at(0, -0.5, 0, Math.PI, 0, 0)], [new T.ConeGeometry(0.06, 0.6, 5), '#c4ecff', at(0.14, -0.3, 0.02, Math.PI, 0, 0)], [new T.ConeGeometry(0.05, 0.42, 5), '#eefaff', at(-0.13, -0.21, 0.03, Math.PI, 0, 0)]]), iceMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0, emissive: '#5fa8d8', emissiveIntensity: 0.18 });
  function make() {
    const geo = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color']) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(NX * NY * 18), 3));
    const mesh = new T.Mesh(geo, wallMat); mesh.receiveShadow = mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh); const P = { sapling: Forge.props('sapling', null, 30), rocka: Forge.props('rocka', null, 16), ice: Kit.props(ICICLE, iceMat, 60) }; for (const k in P) mesh.add(P[k].mesh); return { geo, mesh, P };
  }
  const grid = new Float32Array((NX + 1) * (NY + 1) * 3), va = V(), vb = V(), vc = V(), nn = V();
  function fill(c, i) { // one flat colour per facet: rock, or snow where the facet faces up
    const { position, normal, color } = c.geo.attributes, y0 = i * LEN; c.mesh.position.y = y0; for (const k in c.P) c.P[k].clear(); const z = trek.stages[trek.stage(Math.max(0, y0))], nx = trek.stages[z.i + 1] || z, sn = trek.prop(Math.max(0, y0), 'snow'), tree = z.p.tree; let k = 0;
    for (let r = 0; r <= NY; r++) for (let q = 0; q <= NX; q++, k += 3) { const inner = r > 0 && r < NY, y = y0 + (r + (inner && q % 2 ? 0.35 : 0)) * LEN / NY, x = (q / NX * 2 - 1) * WIDE + (inner ? (noise(q * 3.1, y * 2) - 0.5) * 0.5 : 0); grid[k] = x; grid[k + 1] = y - y0; grid[k + 2] = relief(x, y); }
    let n = 0; const face = (a, b, d) => {
      va.fromArray(grid, a * 3); vb.fromArray(grid, b * 3); vc.fromArray(grid, d * 3); const x = (va.x + vb.x + vc.x) / 3, y = (va.y + vb.y + vc.y) / 3 + y0; nn.copy(vb).sub(va).cross(vc.clone().sub(va)).normalize();
      const p = ROCK[z.p.rock], q = ROCK[nx.p.rock], v = clamp((noise(x * 0.4 + 9, y * 0.4) - 0.38) * 4, 0, 1), h0 = hashed(x, y), vein = noise(x * 0.22 + 60, y * 0.9 + x * 0.5); mix.copy(p[0]).lerp(p[1], v); if (y > z.to - 60) mix.lerp(tmpC.copy(q[0]).lerp(q[1], v), smooth(z.to - 60, z.to, y)); mix.multiplyScalar(0.84 + 0.32 * h0); if (vein > 0.72) mix.lerp(SNOW, 0.22); const up = nn.y + (noise(x * 0.3, y * 0.25 + 20) - 0.5) * 0.3 * sn;
      if (up > 0.42 - 0.32 * sn + 0.08 * h0 || y > trek.len + 1) { mix.copy(SNOW); if (n % 6 === 0 && y < trek.len) { if (tree > 0 && h0 > 0.62 - tree * 0.2 && Math.abs(x) > 2.5) c.P.sapling.put(x, y - y0 - 0.1, va.z - 0.1, h0 * 20, 0.6 + h0 * 0.8); else if (h0 > 0.7 && Math.abs(x) > 6) c.P.rocka.put(x, y - y0, va.z, h0 * 30, 0.35 + h0 * 0.4, p[1]); } } else if (nn.y < -0.12 && sn > 0.28 && h0 > 0.5 - sn * 0.35) c.P.ice.put(x, y - y0, (va.z + vb.z + vc.z) / 3 + 0.04, h0 * 9, [1.2, 0.5 + h0 * 1.5 * sn, 1.2]);
      for (const e of [va, vb, vc]) { position.setXYZ(n, e.x, e.y, e.z); normal.setXYZ(n, nn.x, nn.y, nn.z); color.setXYZ(n, mix.r, mix.g, mix.b); n++; }
    };
    for (let r = 0; r < NY; r++) for (let q = 0; q < NX; q++) { const a = r * (NX + 1) + q, b = a + NX + 1; if ((r + q) % 2) { face(a, a + 1, b); face(b, a + 1, b + 1); } else { face(a, a + 1, b + 1); face(a, b + 1, b); } }
    for (const k in c.P) c.P[k].done(); position.needsUpdate = normal.needsUpdate = color.needsUpdate = true;
  }
  const hashed = (x, y) => noise(Math.round(x * 7) * 1.31, Math.round(y * 7) * 1.77);
  const world = Kit.stream({ len: LEN, behind: 1, ahead: 2, make, fill });

  const W = '#ffffff', lump = (sx, sy, sz) => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.2 * Math.abs(Math.sin(x * 5 + y * 4 + z * 7)); p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz); } return g; };
  const HOLD = [
    [merge([[lump(0.3, 0.2, 0.26), '#ffd61f', null], [cyl(0.05, 0.05, 0.06, 6), '#1d1438', at(0, 0, 0.26, Math.PI / 2, 0, 0)]]), 90],
    [merge([[box(1.35, 0.2, 0.5), '#ffd61f', at(0, 0, 0)], [box(1.42, 0.1, 0.54), W, at(0, 0.14, 0)], [box(0.1, 0.34, 0.3), '#1d1438', at(-0.5, -0.2, -0.05)], [box(0.1, 0.34, 0.3), '#1d1438', at(0.5, -0.2, -0.05)]]), 40],
    [merge([[lump(0.34, 0.17, 0.26), '#ff6a3c', null], [box(0.5, 0.03, 0.03), '#5a1f1a', at(0, 0.02, 0.25, 0, 0, 0.5)], [box(0.3, 0.03, 0.03), '#5a1f1a', at(0.06, -0.03, 0.25, 0, 0, -0.7)]]), 60],
    [merge([[lump(0.32, 0.2, 0.24), '#6fe6ff', null], ...[-0.18, 0, 0.17].map((x, i) => [new T.ConeGeometry(0.055, 0.34 + i * 0.09, 5), '#c4f7ff', at(x, -0.28 - i * 0.03, 0.08, Math.PI, 0, 0)])]), 60],
    [merge([[lump(0.27, 0.3, 0.27), '#ff5a7a', null], [cyl(0.29, 0.29, 0.08, 10), W, at(0, 0, 0)], [cyl(0.02, 0.02, 5, 5), '#1d1438', at(0, 2.7, 0)]]), 30]
  ].map(([g, n]) => { const p = Kit.props(g, solid, n); scene.add(p.mesh); return p; });
  const chunk = Kit.props(merge([[lump(0.42, 0.6, 0.42), '#c4f1ff', null], [new T.ConeGeometry(0.3, 0.9, 6), '#8fdcff', at(0, -0.6, 0, Math.PI, 0, 0)]]), solid, 6); scene.add(chunk.mesh);
  const flag = new T.Mesh(merge([[cyl(0.03, 0.03, 26, 5), '#1d1438', at(0, 0, 0, 0, 0, Math.PI / 2)], ...[...Array(24)].map((_, i) => [new T.ConeGeometry(0.2, 0.42, 3), ['#ff5a7a', '#ffd61f', '#00c2b5', '#1f6bff'][i % 4], at(-11.5 + i, -0.24, 0, Math.PI, 0, 0)])]), solid); scene.add(flag);   // a line of flags every 100 m

  // The storm: a few sheets of boiling cloud, one behind the other
  const stormU = { time: { value: 0 }, a: { value: A.now.storm }, b: { value: A.now.dark }, flash: { value: 0 } }, sheets = [0.5, 1.7, 3.2, 5].map((z, i) => {
    const m = new T.Mesh(new T.PlaneGeometry(90, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...stormU, k: { value: i } }, vertexShader: 'varying vec2 u; void main(){ u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 u; uniform float time,flash,k; uniform vec3 a,b; ' + NOISE + ` void main(){ vec2 p=u*vec2(.2,.27)+vec2(k*7.+time*(.35-.13*k),-time*.5); float f=fbm(p+fbm(p*1.7+time*.2)*1.2); float y=u.y-15.+k*1.1;
        float al=smoothstep(1.2,-2.4,y+(f-.45)*5.5)*(.62+.3*smoothstep(-1.,-6.,y)); vec3 c=mix(b,a,smoothstep(.25,.7,f)+.12*k)+flash*(.35+.5*f); gl_FragColor=vec4(c,al);
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 3 + i; m.position.z = z; scene.add(m); return m;
  });

  // ---------- the climber ----------
  const root = new T.Group(); scene.add(root);
  const R = Forge.rider(root, { top: '#ff5a7a', legs: '#2c3f8f', skin: '#d99a6c', hat: '#ffd61f', shoe: '#1d1438', head: 'cap', sleeves: false, own: ['top', 'legs', 'skin', 'hat', 'shoe'] });
  { const m = new T.Mesh(merge([[box(0.34, 0.42, 0.2), '#ffd61f', at(0, 0, 0)], [cyl(0.075, 0.075, 0.4, 8), '#00a79d', at(0, 0.25, 0, 0, 0, Math.PI / 2)]]), solid); m.castShadow = true; R.pack = m; root.add(m); }
  const lampLight = new T.PointLight('#ffe9b0', 0, 15, 1.1); scene.add(lampLight);
  const P = { air: 0, sw: 0, sx: 0, z: 1 }, H = [V(), V()], F = [V(), V()];
  function pose(G, dt, clock) {
    const m = G.mode, s = G.s, air = m === 2, slack = m === 3; P.air = damp(P.air, air ? 1 : 0, 16, dt); P.sw = damp(P.sw, air ? clamp(-G.vx * 0.11, -0.7, 0.7) : 0, air ? 8 : 5, dt); P.z = damp(P.z, relief(G.x, G.d - 0.6), 10, dt || 1);
    root.position.set(G.x, G.d, P.z); const a = P.air, sway = Math.sin(clock * (m === 0 ? 2.1 : 5)) * 0.03 + P.sw, kick = Math.sin(clock * 9) * 0.12 * (slack ? 1.6 : 0), falling = air && G.vy < -5 ? 1 : 0;
    // On a step the leading hand goes first, then the body, then the other hand
    const go = [G.lead ? 0 : 1, G.lead ? 1 : 0]; for (const i of [0, 1]) { const k = i ? 1 : -1, e = m === 1 ? smooth(go[i] ? 0 : 0.5, go[i] ? 0.4 : 0.92, s) : 0; H[i].set(k * 0.14, 0, 0.16); if (m === 1) H[i].set(lerp(G.fx, G.tx, e) - G.x + k * 0.14, lerp(G.fd, G.td, e) - G.d, 0.16 + Math.sin(e * Math.PI) * 0.18); H[i].lerp(V(k * (0.3 + falling * 0.35) + P.sw * 0.3, 0.12 - falling * 0.3 + kick, 0.5), Math.max(a, slack ? 0.7 : 0)); }
    const hip = V(sway * 0.8, -1.0 + a * 0.05 + G.squash * 0.12, 0.42 + a * 0.32), chest = V(sway * 0.35, -0.52 + a * 0.04, 0.36 + a * 0.26), hike = m === 1 ? Math.sin(s * Math.PI) : 0;
    for (const i of [0, 1]) { const k = i ? 1 : -1; F[i].set(sway * 1.4 + k * (0.3 - a * 0.12), -1.68 + (i === (G.lead ? 1 : 0) ? 0.28 + hike * 0.3 : -hike * 0.05) - a * 0.12 + a * (i ? 0.3 : 0) + G.squash * 0.15, 0.14 + a * (0.6 + (i ? 0.2 : 0)) + kick * k); }
    R.set({ hip, chest, neck: V(chest.x, chest.y + 0.19, chest.z + 0.03), hipX: V(1, 0, 0), chestX: V(1, 0, 0), feet: F, hands: H, knee: [V(-0.7, 0.35, 0.6 - a * 0.9).normalize(), V(0.7, 0.35, 0.6 - a * 0.9).normalize()], elbow: [V(-0.8, -0.35, 0.3).normalize(), V(0.8, -0.35, 0.3).normalize()], headX: 0.35 - falling * 0.8, headY: -P.sw * 0.5, footX: 0.4 });
    R.pack.position.set(chest.x, chest.y - 0.12, chest.z + 0.28); R.pack.rotation.z = -sway * 0.6; root.rotation.z = slack ? Math.sin(clock * 5) * 0.25 * G.down : 0;
  }

  // ---------- rules ----------
  let rocks = [], nextRock = 0, mine = null, from = null;
  function reset(G, title, start = 0) {
    seed = title ? 5 : Live.seed(); parts.clear(); rocks = []; nextRock = 9; from = null; const y = title ? 122 : start + 2.4; mine = near(y).filter(h => h.kind === KIND.rock || h.kind === KIND.ledge).sort((a, b) => Math.hypot(a.x - route(a.y), a.y - y) - Math.hypot(b.x - route(b.y), b.y - y))[0];
    Object.assign(G, { x: mine.x, d: mine.y, vx: 0, vy: 0, v: 0, mode: 0, s: 0, fx: 0, fd: 0, tx: 0, td: 0, lead: true, airT: 0, deaf: 0, slip: 0, squash: 0, down: 0, safe: 0, lx: mine.x, ld: mine.y, storm: title ? 104 : start - 10, top: mine.y, chain: 0, chainT: 0, score: 0, time: 0, leaps: 0, longest: 0, falls: 0, bestChain: 0, len: 0, near: false });
    world.reset(mine.y); A.reset();
  }
  const multi = G => Math.min(6, 1 + Math.floor(G.chain / 3));
  function hold(G, h) { mine = h; G.mode = 0; G.slip = 0; G.vx = G.vy = 0; if (h.kind !== KIND.crumble) { G.lx = h.x; G.ld = h.y; } }
  function drop(G, deaf, vx = 0, vy = 0) { from = mine; mine = null; Object.assign(G, { mode: 2, vx, vy, airT: 0, deaf, fx: G.x, fd: G.d }); }
  function fall(api) {
    const G = api.G; Object.assign(G, { mode: 3, down: TUNE.down, chain: 0, chainT: 0, shake: 0.8, vx: 0, vy: 0, fx: G.x, fd: G.d }); G.falls++; api.say('The rope caught you', 'bad'); api.buzz(90);
    S.tone(0, { hz: 150, to: 44, len: 0.35, vol: 0.45, type: 'sine' }); S.hiss({ len: 0.25, vol: 0.25, f: 900, type: 'bandpass' }); api.hurt('The rope gave out');
  }
  function caught(api, h) {
    const G = api.G, len = Math.hypot(hx(h, G.time) - G.fx, h.y - G.fd), rise = h.y - G.fd; hold(G, h); G.squash = 1; S.tone(0, { hz: 170, to: 80, len: 0.08, vol: 0.35, type: 'square' }); S.hiss({ len: 0.07, vol: 0.22, f: 1800 }); fx.burst(G.x, G.d - 0.1, relief(G.x, G.d) + 0.4, 9, 2, 0.16, h.kind === KIND.ice ? '#c4f7ff' : '#ffffff', 5);
    if (rise < 0.4) return; G.leaps++; G.chain++; G.chainT = TUNE.chain; G.bestChain = Math.max(G.bestChain, G.chain); G.longest = Math.max(G.longest, len); const m = multi(G), pts = Math.round((20 + len * 22 + (h.kind === KIND.swing ? 80 : 0)) * m); G.score += pts;
    S.tone(69 + Math.min(12, G.chain) * 2, { len: 0.16, vol: 0.12, type: 'triangle' }); if (len > 3 || h.kind === KIND.swing) api.say(`${h.kind === KIND.swing ? 'Swing catch' : len > 3.7 ? 'Huge leap' : 'Long leap'} +${pts.toLocaleString()}`, len > 3.7 ? 'big' : ''); api.buzz(12);
  }
  function step(dt, api) {
    const { G, I } = api, ix = I.x, iy = I.y, before = G.d; if (G.won > 0) { G.time += dt; G.mode = 0; G.vx = G.vy = 0; G.x = damp(G.x, route(trek.len) * 0.5, 2, dt); G.d = damp(G.d, trek.len + 2.2, 1.6, dt); G.storm = Math.min(G.storm, G.d - 14 - G.won * 4); return; } I.taps.length = 0; G.time += dt; G.squash = Math.max(0, G.squash - dt * 4); G.safe = Math.max(0, G.safe - dt);
    if (G.chainT > 0 && (G.chainT -= dt) <= 0) G.chain = 0;
    const gap = G.d - G.storm, ramp = trek.t(G.d), here = trek.stages[trek.stage(G.d)].p, gust = here.wind * smooth(0.1, 0.8, Math.sin(G.time * 0.62)) * (Math.floor(G.time * 0.62 / TAU) % 2 ? 1 : -1); G.storm += trek.ramp(G.d, ...TUNE.storm) * (1 + 1.5 * smooth(16, 45, gap)) * smooth(1, 14, G.time) * dt;
    if (G.mode === 0) {
      const h = mine; G.x = hx(h, G.time); G.d = h.y - G.slip; if (h.kind === KIND.ice) { G.slip += lerp(0.55, 1.15, ramp) * dt; if (Math.random() < dt * 20) fx.puff(G.x + rnd(0.2), G.d, 1.4, rnd(0.4), -1, 0.5, 0.1, 0.4, '#c4f7ff', 4); }
      if (h.kind === KIND.crumble) { h.t += dt; if (Math.random() < dt * 24) fx.puff(G.x + rnd(0.3), G.d - 0.1, 1.5, rnd(0.6), -1, 0.6, 0.13, 0.5, '#ff9a6a', 9); }
      if (h.t > lerp(1.5, 0.8, ramp) || G.slip > 1.1) { if (h.t > 0) { h.gone = true; fx.burst(G.x, G.d, 1.4, 16, 2.5, 0.22, ['#ff6a3c', '#a8432a'], 12); S.hiss({ len: 0.3, vol: 0.3, f: 500, type: 'lowpass' }); } drop(G, 0.28); }
      else if (I.take()) leap(G, ix, iy);
      else if (Math.hypot(ix, iy) > 0.4) {
        const l = Math.hypot(ix, iy), dx = ix / l, dy = iy / l; let best = null, bs = 0.42;
        for (const q of near(G.d)) { if (q === h || q.gone) continue; const ex = hx(q, G.time) - G.x, ey = q.y - G.d, r = Math.hypot(ex, ey); if (r > TUNE.reach || r < 0.2) continue; const k = (ex * dx + ey * dy) / r - Math.abs(r - 1.6) * 0.16; if (k > bs) { bs = k; best = q; } }
        if (best) { from = h; mine = best; Object.assign(G, { mode: 1, s: 0, fx: G.x, fd: G.d, lead: Math.abs(hx(best, G.time) - G.x) > 0.25 ? hx(best, G.time) > G.x : !G.lead }); }
      }
    } else if (G.mode === 1) {
      const q = mine; G.tx = hx(q, G.time); G.td = q.y; G.s = Math.min(1, G.s + dt / (TUNE.step * (0.55 + 0.27 * Math.hypot(G.tx - G.fx, G.td - G.fd)))); const e = smooth(0.12, 1, G.s); G.x = lerp(G.fx, G.tx, e); G.d = lerp(G.fd, G.td, e);
      if (G.s > 0.55 && I.take()) leap(G, ix, iy); else if (G.s >= 1) { hold(G, q); S.hiss({ len: 0.04, vol: 0.1, f: 1500 }); }
    } else if (G.mode === 2) {
      G.airT += dt; G.deaf = Math.max(0, G.deaf - dt); G.vy -= TUNE.gravity * dt; G.vx = damp(G.vx, ix * TUNE.side + gust * 1.5, 2.6, dt); G.x += G.vx * dt; G.d += G.vy * dt; if (Math.abs(G.x) > HALF + 0.4) { G.x = Math.sign(G.x) * (HALF + 0.4); G.vx *= -0.3; }
      // Holding the button flies past holds on the way up; letting go, or coming down, takes the next one
      if (G.airT > 0.15 && G.deaf <= 0 && !(I.hold && G.vy > 0.5)) { let best = null, bd = TUNE.grab; for (const q of near(G.d)) { if (q.gone || (q === from && G.airT < 0.75)) continue; const r = Math.hypot(hx(q, G.time) - G.x, q.y - G.d); if (r < bd) { bd = r; best = q; } } if (best) caught(api, best); }
      if (G.mode === 2 && G.d < G.ld - 5.5) fall(api);
    } else { // hanging on the rope, then back to the last good hold
      G.down -= dt; const e = smooth(TUNE.down * 0.55, 0, G.down); G.x = lerp(G.fx, G.lx, e); G.d = lerp(G.fd, G.ld, e) + Math.sin(G.down * 9) * 0.12 * G.down;
      if (G.down <= 0) { G.down = 0; const h = near(G.ld).filter(q => !q.gone).sort((a, b) => Math.hypot(a.x - G.lx, a.y - G.ld) - Math.hypot(b.x - G.lx, b.y - G.ld))[0]; hold(G, h); G.safe = 1; }
    }
    if (G.state !== 'play') return; if (Math.abs(gust) > 0.5 && Math.random() < dt * 60) fx.puff(G.x - Math.sign(gust) * 9, G.d + rnd(6), 2 + Math.random() * 3, gust * 7, -0.4, 0, 0.1, 1.6, '#ffffff', 0.3, 0.2); if (Math.abs(gust) > 1 && !G.gusty) { G.gusty = true; api.say(`Gust from the ${gust > 0 ? 'left' : 'right'}`, 'hint'); S.hiss({ len: 1.4, vol: 0.2, f: 700, type: 'bandpass' }); } if (Math.abs(gust) < 0.1) G.gusty = false;
    // Ice breaking off above: a little snow falls first
    if (G.d > 70 && G.time > nextRock) { nextRock = G.time + 6.2 / here.fall * (0.7 + Math.random() * 0.6); rocks.push({ x: clamp(G.x + rnd(1.6), -HALF, HALF), y: G.d + 15, v: 0, warn: 0.9, near: false }); S.tone(0, { hz: 1500, to: 700, len: 0.35, vol: 0.06, type: 'sine' }); }
    for (const o of rocks) {
      if (o.warn > 0) { o.warn -= dt; if (o.warn > 0) o.y = Math.max(o.y, G.d + 9); if (Math.random() < dt * 50) fx.puff(o.x + rnd(0.4), o.y - 1 - Math.random() * 3, 1.8, 0, -5, 0.3, 0.14, 0.8, '#ffffff', 5); continue; } o.v = Math.min(15, o.v + 14 * dt); o.y -= o.v * dt; const r = Math.hypot(o.x - G.x, o.y - (G.d - 0.6));
      if (r < 0.85 && G.mode < 3 && G.safe <= 0 && !o.hit) { o.hit = true; o.v = 4; fx.burst(o.x, o.y, 1.6, 18, 3, 0.3, ['#c4f1ff', '#ffffff'], 9); api.say('Falling ice', 'bad'); api.buzz(60); S.hiss({ len: 0.3, vol: 0.35, f: 2400 }); G.shake = 0.7; G.chain = 0; G.safe = 1.2; drop(G, 0.4, Math.sign(G.x - o.x || 1) * 2.5, 1.5); } else if (r < 1.7) o.near = true; else if (o.near && !o.hit && o.y < G.d - 2) { o.near = false; G.score += 120; api.say('Close call +120'); }
    }
    rocks = rocks.filter(o => o.y > G.d - 14);
    if (G.d > G.top) { G.score += (G.d - G.top) * TUNE.scale * multi(G); if (Math.floor(G.d / 100) > Math.floor(G.top / 100)) { api.say(`${Math.floor(G.d / 100) * 100} metres`, 'time'); S.tone(76, { vol: 0.18 }); S.tone(83, { t: 0.08, len: 0.4, vol: 0.18 }); } G.top = G.d; parts.delete(Math.floor(G.d / LEN) - 4); }
    G.v = damp(G.v, Math.abs(G.d - before) / dt, 4, dt);
    const close = gap < 7; if (close && !G.near) api.say('The storm is right below you', 'hint'); G.near = close;
    if (G.d - 1.1 < G.storm) { S.tone(57, { len: 0.7, vol: 0.2 }); S.tone(50, { t: 0.2, len: 0.9, vol: 0.2 }); S.hiss({ len: 1.2, vol: 0.4, f: 500, type: 'lowpass' }); fx.burst(G.x, G.d - 0.6, 1.8, 40, 4, 0.9, A.now.storm, 1); api.finish('The storm got you', stats(G), `${Math.round(G.top)} m up`); }
  }
  const stats = G => [['Height', Math.round(G.top).toLocaleString() + ' m'], ['Leaps', G.leaps], ['Longest leap', G.longest ? G.longest.toFixed(1) + ' m' : 'None yet'], ['Best chain', G.bestChain]];
  function leap(G, ix, iy) { const down = iy < -0.5; drop(G, 0, ix * TUNE.side, down ? 2 : TUNE.leap * (1 - 0.1 * Math.abs(ix))); if (G.mode === 2) { fx.burst(G.x, G.d - 1.5, 1.2, 6, 1.6, 0.2, '#ffffff', 5); S.tone(0, { hz: 260, to: 620, len: 0.16, vol: 0.16, type: 'sine' }); S.hiss({ len: 0.1, vol: 0.14, f: 3200 }); } }

  // ---------- drawing ----------
  const p1 = V(), p2 = V(); let flash = 0;
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title', tall = C.tall; world.update(Math.max(0, G.d)); A.set(G.d);
    HOLD.forEach(p => p.clear()); const i0 = Math.floor(G.d / LEN); for (let i = i0 - 1; i <= i0 + 1; i++) for (const h of part(i).holds) { if (h.gone || h.y < -1) continue; const x = hx(h, G.time), shake = h.t > 0 ? Math.sin(clock * 60 + h.ph) * 0.03 * h.t : 0; HOLD[h.kind].put(x + shake, h.y, relief(x, h.y) + (h.kind === KIND.swing ? 0.5 : 0.14), 0, h.kind === KIND.swing ? 1 : h.s, W, 0, h.kind === KIND.swing ? Math.cos(G.time * h.w + h.ph) * 0.18 : h.kind === KIND.ledge ? 0 : (h.ph - 3) * 0.12); } HOLD.forEach(p => p.done());
    chunk.clear(); for (const o of rocks) if (o.warn <= 0) chunk.put(o.x, o.y, relief(o.x, o.y) + 0.8, o.y * 0.7, 1, W, o.y * 0.3); chunk.done();
    const line = Math.max(1, Math.round(G.d / 100)) * 100; flag.position.set(0, line, 2.1);
    pose(G, dt, clock); root.visible = !(G.safe > 0 && Math.floor(clock * 14) % 2 && G.state === 'play'); lampLight.intensity = 9 * smooth(0.3, 0.9, A.now.night); lampLight.position.set(G.x, G.d + 0.6, 2.9);
    flash = Math.max(0, flash - dt * 3); if (!calm && Math.random() < dt * 0.35) flash = 0.7; stormU.time.value = clock; stormU.flash.value = flash; sheets.forEach((m, i) => { m.visible = !title; m.position.set(G.x * 0.5, G.storm - 15 + Math.sin(clock * 0.7 + i) * 0.3, m.position.z); });
    if (dt > 0) { const n = calm ? 0.2 : 0.8; if (Math.random() < n) fx.puff(G.x + rnd(12), G.d + 4 + Math.random() * 6, 1.5 + Math.random() * 5, 2 + rnd(1), -1.5, 0, 0.07 + Math.random() * 0.07, 2.6, '#ffffff', 0.6, 0); for (let k = 0; k < 2; k++) if (Math.random() < 0.6) fx.puff(G.x + rnd(10), G.storm - 0.6 + rnd(0.8), 2 + Math.random() * 3, rnd(2), 1.4 + Math.random() * 1.8, 0, 1 + Math.random(), 0.9, A.now.storm, 0, 1); }
    if (title) { const s = calm ? 0 : Math.sin(clock * 0.3) * 0.3; C.aim(p1.set(G.x - (tall ? 2 : 4.6) + s, G.d + 0.4, tall ? 7 : 4.6), p2.set(G.x - (tall ? 0 : 1.75), G.d + (tall ? 1.05 : -0.3), tall ? 0.4 : 1.4), tall ? 66 : 56, dt, [99, 99, 99]); }
    else if (G.state === 'over') { const q = Math.min(1, G.overT / 2.5); C.aim(p1.set(G.x * 0.5, G.d + 2 + q * 7, 11 + q * 5), p2.set(G.x * 0.7, G.d - 1 + q * 2, 0), 60, dt, [3, 3, 3], 0, clock); }
    else { const back = tall ? 14.5 : 10.6, low = 1.2 * smooth(16, 6, G.d - G.storm); C.aim(p1.set(G.x * 0.62, G.d + 0.4 - low, back), p2.set(G.x * 0.8, G.d + 1.6 - low, 0), 60, dt, [5, G.mode === 2 ? 4.5 : 5.5, 40], calm ? 0 : -G.vx * 0.004, clock); }
    far.position.set(C.cam.position.x, C.cam.position.y * 0.95, 0); town.position.set(C.cam.position.x, C.cam.position.y * 0.8, 0); A.follow(C.cam, G.x, G.d, 0, clock);
  }

  const S = Kit.sound({
    layers: { wind: ['bandpass', 600, 0.6], storm: ['lowpass', 260, 0.8] },
    music: { bpm: 122, swing: 0.08, chords: [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]], bass: 'x..x..x.x..x..x.', arp: '0.2.3.4.3.2.4.3.', lead: 'triangle', arpVol: 0.085, ring: 0.3, up: 12, kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.', melody: { on: 'x...x...x.x...x.', notes: [72, 76, 79, 81, 79, 76, 74, 71] } }
  });
  const letters = {
    every: 0.36, place: d => ({ x: clamp(route(d) + rnd(1.8), -HALF, HALF) }), pos: (o, out) => out.set(o.x, o.d, 1.9), me: G => ({ x: G.x, y: G.d - 0.9 }), perk(G) { G.storm -= 18; return 'The storm falls back 18 m'; }
  };
  const r2 = v => Math.round(v * 100) / 100;
  const live = {   // for people watching: falling ice, and which holds have broken
    pack: G => ({ _rk: rocks.slice(0, 5).map(o => [r2(o.x), r2(o.y), o.warn > 0 ? 1 : 0]), _go: near(G.d).filter(h => h.gone).slice(-8).map(h => [r2(h.x), r2(h.y)]) }),
    unpack(G, X) { if (Array.isArray(X._rk)) rocks = X._rk.slice(0, 5).map(([x, y, w]) => ({ x: +x || 0, y: +y || 0, warn: w ? 1 : 0, v: 0 })); if (Array.isArray(X._go)) for (const [x, y] of X._go) for (const h of near(y || 0)) if (Math.abs(h.x - x) < 0.02 && Math.abs(h.y - y) < 0.02) h.gone = true; }
  };
  const run = Kit.run({
    letters, live,
    id: 'climb', carry: { lead: 2.4, keys: 'storm leaps longest bestChain' }, trek, stats, stage(G) { G.storm -= 14; }, scene, fx, sound: S, reset, step, draw, meter: 'Storm', play: 'Start climbing', again: 'Climb again', action: 'Leap',
    blurb: 'A storm is climbing the wall behind you. Move from hold to hold, and leap when the next one is too far. Every fall costs a life.',
    keys: [['← ↑ →', 'Reach for the next hold'], ['Space', 'Leap, in the direction you hold'], ['Hold it', 'Fly past holds to go further'], ['Colours', 'Blue holds slip, orange ones break']], touch: 'Drag towards the next hold to reach it. Tap Leap to jump, or hold it to fly further. Blue holds slip and orange ones break.',
    intro: ['Hold ↑ to climb. Space leaps over gaps', 'Drag up to climb. Leap over the gaps'],
    hud: G => ({ mult: 'x' + multi(G), hot: G.chain > 1, speed: G.v, right: Math.max(0, Math.round(G.d)).toLocaleString() + ' m', meter: Math.max(0, Math.round(G.d - 1.1 - G.storm)) + ' m', fill: (G.d - G.storm) / 40, near: G.d - G.storm < 8 }),
    hear: (s, G) => { const on = G.state === 'play', c = 1 - clamp((G.d - G.storm) / 26, 0, 1); s.set('wind', on ? 0.05 + (G.mode === 2 ? 0.08 : 0) : 0.03, 500 + (G.mode === 2 ? Math.abs(G.vy) * 60 : 0) + 200 * Math.sin(G.time * 0.8)); s.set('storm', on ? 0.05 + c * c * 0.5 : 0.03, 200 + c * 260); s.update(on, G.chain / 6); }
  });
  return Kit.expose(run, { TUNE, KIND, near, hx, route, relief, get rocks() { return rocks; }, get mine() { return mine; }, multi });
})();
