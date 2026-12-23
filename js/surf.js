/* Closeout: one endless wave. The curl chases you along the face; stay in front of it, or tuck inside and get barrelled. */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, merge, at, box, cyl } = Kit;
  const TUNE = { push: 11.5, drag: 0.0205, curlStart: 14.6, curlMax: 23.4, curlRamp: 330, gravity: 19, boards: 3, scale: 1.4 };
  const scene = new T.Scene(), fx = Kit.particles(scene, 1500);

  // ---------- the shape of the wave ----------
  // Four cross-sections (x, y), each running from flat sea, up the face, out along the lip and down the back.
  const KEYS = {
    shoulder: [[70, 0], [30, 0], [14, 0], [6, 0.05], [2, 0.45], [-2, 1.2], [-5, 1.9], [-7, 2.3], [-8.4, 2.5], [-8.5, 2.52], [-8.6, 2.54], [-8.8, 2.56], [-9.2, 2.56], [-11.5, 2.4], [-23, 1], [-80, -0.1]],
    steep: [[70, 0], [28, 0], [11, -0.1], [4.2, -0.05], [1, 0.75], [-1.5, 2.1], [-3.1, 3.5], [-3.9, 4.5], [-4.1, 5.05], [-3.9, 5.15], [-3.7, 5.2], [-3.9, 5.3], [-4.6, 5.35], [-7.6, 4.9], [-21, 1.8], [-80, -0.1]],
    barrel: [[70, 0], [26, 0], [10, -0.15], [3.4, -0.12], [-0.6, 0.65], [-2.8, 2.2], [-3.3, 3.9], [-2.4, 5.3], [-0.2, 6], [2.3, 5.2], [3.9, 2.9], [4.7, 0.4], [4.6, 3.6], [2.6, 6.2], [-2.2, 6.9], [-80, -0.1]],
    foam: [[70, 0], [26, 0], [13, 0.05], [9, 0.25], [7.4, 1.1], [5.6, 1.9], [3.6, 2.4], [1.6, 2.6], [0.4, 2.65], [-0.2, 2.62], [-0.8, 2.6], [-1.4, 2.55], [-3, 2.4], [-6, 2], [-18, 0.8], [-80, -0.1]]
  };
  const M = 49, U0 = 3 / 15, U1 = 8 / 15;   // trough and lip line, as fractions along a section
  for (const k in KEYS) { // evenly sampled Catmull-Rom
    const p = KEYS[k], out = new Float32Array(M * 2), g = i => p[clamp(i, 0, p.length - 1)];
    for (let i = 0; i < M; i++) { const f = i / (M - 1) * (p.length - 1), n = Math.min(p.length - 2, Math.floor(f)), t = f - n; for (const c of [0, 1]) { const a = g(n - 1)[c], b = g(n)[c], d = g(n + 1)[c], e = g(n + 2)[c]; out[i * 2 + c] = b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); } }
    KEYS[k] = out;
  }
  let F = 0, tube = 8, swell = 1;   // curl position, barrel length, wave size
  const size = d => swell * (1 + 0.1 * Math.sin(d * 0.011 + 1) + 0.05 * Math.sin(d * 0.029));
  // Which two sections to blend at distance r ahead of the curl.
  function mix(r) {
    if (r >= 14) return [KEYS.steep, KEYS.shoulder, Math.pow(smooth(4, 125, r), 1.3)]; if (r >= 0) return [KEYS.barrel, KEYS.steep, Math.pow(r / 14, 0.8)];
    if (r >= -tube) return [KEYS.barrel, KEYS.barrel, 0]; return [KEYS.barrel, KEYS.foam, smooth(-tube, -tube - 9, r)];
  }
  function point(u, d, out) { const [a, b, t] = mix(d - F), f = clamp(u, 0, 1) * (M - 1), i = Math.min(M - 2, Math.floor(f)), k = f - i, h = size(d), q = c => lerp(lerp(a[i * 2 + c], a[i * 2 + 2 + c], k), lerp(b[i * 2 + c], b[i * 2 + 2 + c], k), t); return out.set(q(0) * lerp(1, h, 0.5), q(1) * h, -d); }
  const face = (s, d, out) => point(lerp(U0, U1, s), d, out), FACE = 9.5;

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [-0.42, 0.42, -0.8], zoneLen: 1000, fogNear: 110, fogFar: 520, shadow: 40, sunSize: 0.9968,
    zones: [
      { name: 'Morning glass', top: '#1a86d8', hor: '#c9f4ee', fog: '#c4f1ea', glow: '#fffbe0', cloud: '#ffffff', sun: '#fff4d6', sunI: 2.9, amb: '#a8e4ff', low: '#b9dccb', ambI: 2.1, deep: '#027a94', face: '#10b5b0', thin: '#8ff7cf', foam: '#ffffff', land: '#2f9a6a', sand: '#ffe9b8', night: 0 },
      { name: 'Trade winds', top: '#0f6fd0', hor: '#a9e6ff', fog: '#b4e6f8', glow: '#ffffff', cloud: '#ffffff', sun: '#ffffff', sunI: 3, amb: '#9ccfff', low: '#b4d2dc', ambI: 2.1, deep: '#0459a8', face: '#0f8fd8', thin: '#7ff0ee', foam: '#ffffff', land: '#268a5c', sand: '#ffeec4', night: 0 },
      { name: 'Last light', top: '#46379e', hor: '#ff9a6a', fog: '#ffab84', glow: '#ffe794', cloud: '#ff9f8a', sun: '#ffa060', sunI: 2.8, amb: '#a98cf5', low: '#c96a90', ambI: 1.9, deep: '#4a2f86', face: '#a04a96', thin: '#ffb27a', foam: '#ffe9dc', land: '#5a3470', sand: '#ffb58a', night: 0.05 },
      { name: 'Glowing tide', top: '#050a2c', hor: '#1f4f8c', fog: '#163a6e', glow: '#d4e6ff', cloud: '#1c2c66', sun: '#b0ccff', sunI: 1.6, amb: '#4a78d8', low: '#1a6a9a', ambI: 1.8, deep: '#041f4a', face: '#0a3f78', thin: '#2ff5e0', foam: '#a4fff0', land: '#0c2348', sand: '#4a6aa0', night: 1 }
    ]
  });
  const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ return vn(p)*.55+vn(p*2.03+4.)*.28+vn(p*4.1+9.)*.17; }`;
  const waterU = {}; for (const k of ['deep', 'face', 'thin', 'foam', 'fog', 'hor', 'glow']) waterU[k + 'C'] = { value: A.now[k] }; Object.assign(waterU, { sun: { value: A.sunDir }, time: { value: 0 }, night: { value: 0 }, near: { value: 110 }, far: { value: 520 }, F: { value: 0 }, tube: { value: 8 }, me: { value: V() } });
  const waterMat = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: waterU,
    vertexShader: 'attribute vec2 st; varying vec3 w,n; varying vec2 q; void main(){ q=st; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; n=normal; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w,n; varying vec2 q; uniform vec3 deepC,faceC,thinC,foamC,fogC,horC,glowC,sun,me; uniform float time,night,near,far,F,tube; ${NOISE}
      void main(){
        vec3 v=cameraPosition-w; float dist=length(v); v/=dist;
        // The lip thins out where it would cover the camera.
        if(q.x>.55&&q.x<.9&&-w.z-F<17.&&-w.z-F>-tube+2.){ float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); if(g>smoothstep(1.5,5.,dist)) discard; } vec3 N=normalize(n); float back=gl_FrontFacing?1.:-1.;
        float d=-w.z, r=d-F, u=q.x, on=smoothstep(.17,.3,u)*(1.-smoothstep(.72,.95,u));
        // Water is drawn up the face, so the pattern climbs with it.
        vec2 flow=vec2(d*.5, q.y*.55-time*2.6); float a=fbm(flow), b=fbm(flow*vec2(2.6,.5)+7.);
        N=normalize(N+vec3((a-.5)*.7,0.,(b-.5)*.7)*(1.-smoothstep(60.,220.,dist))); if(dot(N,v)<0.) N=-N;
        float up=smoothstep(.2,.56,u)*(1.-smoothstep(.78,1.,u)), lit=max(dot(N,sun),0.);
        vec3 c=mix(deepC,faceC,.25+.75*up*(.6+.4*a)+lit*.25);
        float glowT=smoothstep(.36,.6,u)*(1.-smoothstep(.8,.92,u))*(1.-smoothstep(20.,80.,r)); c=mix(c,thinC,glowT*(.45+.4*a));
        c+=thinC*pow(max(dot(-v,sun),0.),3.)*up*.35;
        float fr=pow(1.-max(dot(N,v),0.),4.); c=mix(c,horC,fr*.55*(1.-up*.5));
        c+=glowC*pow(max(dot(reflect(-sun,N),v),0.),90.)*(.9-night*.4);
        float streak=smoothstep(.56,.72,fbm(vec2(d*1.5+a*1.5,q.y*.22-time*1.1)))*on*(1.-smoothstep(26.,90.,r))*.55;
        float lace=smoothstep(.5,.62,fbm(vec2(d*.55,q.y*.6-time*1.5)+a))*on*(1.-smoothstep(2.,24.,r))*.5;
        float lip=smoothstep(.56,.72,u)*(1.-smoothstep(.76,.86,u))*(1.-smoothstep(8.,26.,r))*smoothstep(.25,.6,b+.25*(1.-smoothstep(0.,16.,r)));
        float white=(1.-smoothstep(-tube-7.,-tube+1.,r))*smoothstep(.08,.24,u)*(1.-smoothstep(.86,1.,u))*(.62+.5*b);
        float wash=(1.-smoothstep(-4.,6.,r))*smoothstep(.06,.2,u)*(1.-smoothstep(.2,.3,u))*smoothstep(.35,.6,a);
        float chop=smoothstep(.66,.74,fbm(w.xz*.22+time*.12))*(1.-up)*.22*(1.-smoothstep(40.,160.,dist));
        float f=clamp(streak+lace+lip+white+wash+chop,0.,1.);
        vec3 fo=foamC*(.72+.34*max(dot(N,vec3(0.,1.,0.)),0.)+.12*lit); fo=mix(fo,thinC*1.1,night*.45+.4*step(.45,u)*step(u,.735)*(1.-night*.45)); c=mix(c,fo,f);
        c*=mix(1.,.72,step(back,0.)*step(.5,u)*(1.-f));
        c=mix(c,fogC,smoothstep(near,far,dist)); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  // Rows sit close together near the surfer and spread out further away.
  const ROWS = 130, offs = [...Array(ROWS)].map((_, i) => { const t = i / (ROWS - 1) * 2 - 0.62; return t < 0 ? -46 * Math.pow(-t / 0.62, 1.5) : 300 * Math.pow(t / 1.38, 2.1) + 34 * t; });
  const wg = new T.BufferGeometry(), wp = new Float32Array(ROWS * M * 3), wn = new Float32Array(ROWS * M * 3), ws = new Float32Array(ROWS * M * 2), wi = [];
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < M - 1; c++) { const a = r * M + c, b = a + M; wi.push(a, b, a + 1, b, b + 1, a + 1); }
  wg.setAttribute('position', new T.BufferAttribute(wp, 3)); wg.setAttribute('normal', new T.BufferAttribute(wn, 3)); wg.setAttribute('st', new T.BufferAttribute(ws, 2)); wg.setIndex(wi);
  const wave = new T.Mesh(wg, waterMat); wave.frustumCulled = false; scene.add(wave);
  function shapeWave(d0) {
    const base = Math.max(d0 - 2, F - 30); wave.position.z = -base; let k = 0;
    for (let r = 0; r < ROWS; r++) { const d = base + offs[r], [a, b, t] = mix(d - F), h = size(d), hx = lerp(1, h, 0.5); let arc = 0, px = 0, py = 0;
      for (let c = 0; c < M; c++, k++) { const x = lerp(a[c * 2], b[c * 2], t) * hx, y = lerp(a[c * 2 + 1], b[c * 2 + 1], t) * h; if (c) arc += Math.hypot(x - px, y - py); px = x; py = y; wp[k * 3] = x; wp[k * 3 + 1] = y; wp[k * 3 + 2] = -(d - base); ws[k * 2] = c / (M - 1); ws[k * 2 + 1] = arc - 64; } }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < M; c++) {
      const i = (r * M + c) * 3, l = (r * M + Math.max(0, c - 1)) * 3, q = (r * M + Math.min(M - 1, c + 1)) * 3, o = (Math.max(0, r - 1) * M + c) * 3, e = (Math.min(ROWS - 1, r + 1) * M + c) * 3;
      const ax = wp[q] - wp[l], ay = wp[q + 1] - wp[l + 1], bx = wp[e] - wp[o], by = wp[e + 1] - wp[o + 1], bz = wp[e + 2] - wp[o + 2]; let nx = by * 0 - bz * ay, ny = bz * ax, nz = bx * ay - by * ax; const s = Math.hypot(nx, ny, nz) || 1; wn[i] = nx / s; wn[i + 1] = ny / s; wn[i + 2] = nz / s;
    }
    for (const a of ['position', 'normal', 'st']) wg.attributes[a].needsUpdate = true;
  }
  const seaG = new T.PlaneGeometry(3000, 3000, 1, 1); seaG.rotateX(-Math.PI / 2); seaG.setAttribute('st', new T.BufferAttribute(new Float32Array(8), 2)); const sea = new T.Mesh(seaG, waterMat); sea.position.y = -0.35; sea.frustumCulled = false; scene.add(sea);

  // Whitewater: soft rolling billows behind the curl
  const B = 210, ball = new T.SphereGeometry(1, 14, 10), foamMat = new T.MeshLambertMaterial({ color: '#fff', emissive: '#9fd8e0', emissiveIntensity: 0.25 }), cloud = new T.InstancedMesh(ball, foamMat, B), dm = new T.Object3D(); cloud.frustumCulled = false; scene.add(cloud);
  const bits = [...Array(B)].map((_, i) => { const k = Math.pow(Math.random(), 1.4); return { b: k * 52, x: -2 + Math.random() * 11, r: 0.35 + Math.random() * 0.95, h: Math.random(), p: Math.random() * TAU, v: 1.5 + Math.random() * 2, edge: i < 60 }; });
  function whitewater(time) {
    bits.forEach((q, i) => { const w = time * q.v, d = F - tube - 2 - (q.edge ? q.b * 0.1 : q.b) + Math.sin(w + q.p) * 0.7, t = q.x / 9, top = 2.5 * Math.sqrt(Math.max(0.05, 1 - Math.pow((q.x - 2) / 7.4, 2))) + (q.edge ? 1.6 * q.h : 0); dm.position.set(q.x + Math.sin(w * 0.8 + q.p) * 0.5, top * (0.72 + 0.32 * q.h) + Math.abs(Math.sin(w + q.p)) * 0.5 - t * 0.2, -d); dm.scale.setScalar(q.r * (0.9 + 0.2 * Math.sin(w * 1.6))); dm.updateMatrix(); cloud.setMatrixAt(i, dm.matrix); }); cloud.instanceMatrix.needsUpdate = true;
  }

  // ---------- the island on the right ----------
  const solid = new T.MeshLambertMaterial({ vertexColors: true }), sandMat = new T.MeshLambertMaterial({ color: '#fff' }), hillMat = new T.MeshLambertMaterial({ color: '#fff', flatShading: true });
  const GEO = {
    palm: (() => { const p = []; for (let i = 0; i < 6; i++) p.push([cyl(0.2 - i * 0.012, 0.23 - i * 0.012, 1.5, 6), i % 2 ? '#9a6b4a' : '#86593e', at(Math.pow(i, 1.6) * 0.12, 0.7 + i * 1.4, 0, 0, 0, -0.05 * i)]); const tx = Math.pow(5.6, 1.6) * 0.12, ty = 8.9; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; for (const [l, o, dr] of [[1.7, 0.8, 0.1], [1.6, 2.2, -0.5]]) p.push([new T.ConeGeometry(0.42, l, 4), k % 2 ? '#2f9a5a' : '#48b468', new T.Matrix4().makeRotationY(a).multiply(at(o, dr, 0, 0, 0, -Math.PI / 2 - 0.25 + dr * 0.6)).premultiply(new T.Matrix4().makeTranslation(tx, ty, 0))]); } return merge(p); })(),
    hut: merge([[box(5, 2.4, 4), '#d9a06a', at(0, 1.9, 0)], [new T.ConeGeometry(4.6, 2.6, 4), '#c9b06a', at(0, 4.3, 0, 0, Math.PI / 4, 0)], [box(5.1, 1, 1.4), '#5b3a4a', at(0, 1.8, 0.4)], ...[-2, 2].flatMap(x => [-1.6, 1.6].map(z => [cyl(0.12, 0.12, 1.4, 5), '#8a5a3a', at(x, 0.3, z)]))]),
    buoy: merge([[cyl(0.42, 0.5, 0.5, 10), '#e5301c', at(0, 0.15, 0)], [new T.ConeGeometry(0.36, 1, 10), '#e5301c', at(0, 0.9, 0)], [cyl(0.26, 0.3, 0.22, 10), '#fff', at(0, 0.85, 0)], [new T.SphereGeometry(0.13, 8, 6), '#ffd61f', at(0, 1.5, 0)]]),
    paddler: merge([[new T.CapsuleGeometry(0.24, 1.9, 3, 8), '#fff6e0', new T.Matrix4().makeScale(1, 0.3, 1).multiply(at(0, 0.2, 0, Math.PI / 2, 0, 0))], [new T.CapsuleGeometry(0.17, 0.7, 3, 8), '#ff5a7a', at(0, 0.3, 0.05, Math.PI / 2 - 0.12, 0, 0)], [new T.SphereGeometry(0.15, 8, 6), '#c98a62', at(0, 0.5, -0.55)], [new T.SphereGeometry(0.155, 8, 6), '#3a2418', at(0, 0.54, -0.52)], [cyl(0.06, 0.06, 0.7, 5), '#c98a62', at(0.35, 0.2, -0.4, 0.7, 0, 1)], [cyl(0.06, 0.06, 0.7, 5), '#c98a62', at(-0.35, 0.2, -0.4, 0.7, 0, -1)]]),
    gull: merge([[new T.CapsuleGeometry(0.09, 0.4, 2, 6), '#ffffff', at(0, 0, 0, Math.PI / 2, 0, 0)], [box(0.7, 0.03, 0.22), '#ffffff', at(0.36, 0.09, 0, 0, 0, 0.3)], [box(0.7, 0.03, 0.22), '#ffffff', at(-0.36, 0.09, 0, 0, 0, -0.3)], [box(0.3, 0.03, 0.16), '#4a5570', at(0.8, 0.16, 0.03, 0, 0, -0.1)], [box(0.3, 0.03, 0.16), '#4a5570', at(-0.8, 0.16, 0.03, 0, 0, 0.1)]]),
    dolphin: (() => { const g = new T.SphereGeometry(0.4, 12, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / 0.4; p.setXYZ(i, p.getX(i) * (1 - 0.35 * z * z), p.getY(i) * (1 - 0.3 * z * z) - z * z * 0.2, z * 1.25); } g.computeVertexNormals(); return merge([[g, '#6f8fae', null], [new T.ConeGeometry(0.1, 0.5, 6), '#6f8fae', at(0, -0.24, -1.35, -Math.PI / 2, 0, 0)], [new T.ConeGeometry(0.16, 0.5, 4), '#5d7c9c', at(0, 0.42, 0.1, 0.5, 0, 0)], [box(0.9, 0.05, 0.28), '#5d7c9c', at(0, -0.25, 1.35)]]); })(),
    star: (() => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.2 : 0.46; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new T.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 }).translate(0, 0, -0.06); })()
  };
  const COAST = 160, SHORE = 92;
  function makeCoast() {
    const g = new T.Group(), sand = new T.Mesh(new T.PlaneGeometry(1, 1), sandMat), P = { palm: Kit.props(GEO.palm, solid, 26), hut: Kit.props(GEO.hut, solid, 2) }; sand.rotation.x = -Math.PI / 2; const hills = [0, 1, 2, 3].map(() => { const m = new T.Mesh(new T.ConeGeometry(1, 1, 9, 3), hillMat); g.add(m); return m; }); g.add(sand, P.palm.mesh, P.hut.mesh); scene.add(g); return { g, sand, P, hills };
  }
  function fillCoast(c, i) {
    const r = rng(seed * 17 + (i + 5) * 771); c.g.position.set(0, 0, -i * COAST); c.sand.scale.set(90, COAST + 1, 1); c.sand.position.set(SHORE + 45, 0.25, -COAST / 2); c.P.palm.clear(); c.P.hut.clear();
    for (let k = 0; k < 24; k++) c.P.palm.put(SHORE + 7 + Math.pow(r(), 1.5) * 40, 0.1, -r() * COAST, r() * 6, 0.9 + r() * 0.7); if (r() < 0.7) c.P.hut.put(SHORE + 10, 0.2, -30 - r() * 90, 1.2 + r(), 1);
    c.hills.forEach((h, k) => { const w = 40 + r() * 46, t = 26 + r() * 62; h.scale.set(w, t, w); h.position.set(SHORE + 74 + r() * 46, t * 0.42, -(k + r() * 0.8) * COAST / 4); h.rotation.y = r() * 6; }); c.P.palm.done(); c.P.hut.done();
  }
  let seed = 1; const coast = Kit.stream({ len: COAST, behind: 1, ahead: 4, make: makeCoast, fill: fillCoast });
  const br = rng(21), hs = [...Array(24)].map(() => br()); Kit.backdrop(scene, A, { radius: 1100, base: -30, height: 260, n: 360, color: 'land', haze: 0.55, ridge: a => { const f = a / TAU * 24, i = Math.floor(f), side = smooth(0.15, 0.5, a) * (1 - smooth(2.6, 3.4, a)); return 0.02 + side * lerp(hs[i % 24], hs[(i + 1) % 24], smooth(0, 1, f - i)); } });

  // ---------- things in the water ----------
  const buoys = Kit.props(GEO.buoy, solid, 14), paddlers = Kit.props(GEO.paddler, solid, 14), gulls = Kit.props(GEO.gull, solid, 14), dolphins = Kit.props(GEO.dolphin, solid, 6), stars = Kit.props(GEO.star, new T.MeshLambertMaterial({ color: '#ffd61f', emissive: '#a86a00' }), 60);
  for (const p of [buoys, paddlers, gulls, dolphins, stars]) scene.add(p.mesh);
  let things = [], nextD = 0;
  function spawn(G) {
    while (nextD < G.d + 260) {
      const hard = clamp(nextD / 3000, 0, 1), q = Math.random(); nextD += lerp(46, 27, hard) * (0.8 + Math.random() * 0.5);
      if (q < 0.4 || nextD < 190) { // a line of stars that rises to the lip, to show the way up
        const base = 0.15 + Math.random() * 0.25, high = 0.8 + Math.random() * 0.35; for (let i = 0; i < 6; i++) things.push({ k: 'star', d: nextD + i * 2.6, s: lerp(base, high, i / 5) }); nextD += 16;
      } else { const two = Math.random() < hard * 0.5; const s = 0.16 + Math.random() * 0.62; things.push({ k: Math.random() < 0.55 ? 'buoy' : 'paddler', d: nextD, s, ry: Math.random() * 6 }); if (two) things.push({ k: 'buoy', d: nextD + 4, s: s > 0.45 ? s - 0.4 : s + 0.4, ry: 0 }); }
    }
    things = things.filter(o => o.d > G.d - 14 && !o.gone);
  }
  // Still water moves up a passing wave, so floating things climb the face as you reach them.
  const liftS = (o, G) => o.k === 'star' ? o.s : clamp(o.s - clamp((o.d - G.d) / 90, 0, 1) * 0.3, 0.02, 1);

  // ---------- the surfer ----------
  const root = new T.Group(), trickG = new T.Group(), man = new T.Group(); root.add(trickG); scene.add(root);
  { const g = new T.SphereGeometry(1, 20, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nose = Math.max(0, -z), w = 0.25 * (1 - 0.35 * nose * nose - 0.18 * Math.max(0, z)); p.setXYZ(i, x * w, y * 0.045 + Math.pow(nose, 3) * 0.17, z * 1.02); } g.computeVertexNormals();
    const board = new T.Mesh(g, new T.MeshLambertMaterial({ color: '#fff8ea' })); board.position.y = 0.06; board.castShadow = true; trickG.add(board); const line = new T.Mesh(box(0.05, 0.012, 1.7), new T.MeshLambertMaterial({ color: '#ff5a7a' })); line.position.set(0, 0.105, 0.1); trickG.add(line);
    for (const [x, z] of [[-0.12, 0.62], [0.12, 0.62], [0, 0.8]]) { const f = new T.Mesh(box(0.015, 0.14, 0.13), new T.MeshLambertMaterial({ color: '#ff5a7a' })); f.position.set(x, -0.04, z); trickG.add(f); } }
  trickG.add(man); const R = Kit.rider(man, { top: '#1d2f6f', legs: '#ff5a7a', skin: '#d99a6c', hat: '#ffcf5a', shoe: '#d99a6c', shorts: true, sleeves: true, head: 'hair' });
  const P = { c: 0.4, l: 0, air: 0, t: 0 };
  function pose(G, dt, clock) {
    const title = G.state === 'title', inT = G.inTube && !title; P.c = damp(P.c, title ? 0.42 : clamp(0.42 + G.tuck * 0.35 + G.squash * 0.5 + (inT ? 0.35 : 0) + (G.grounded ? 0 : 0.35), 0, 1), 9, dt); P.l = damp(P.l, title ? 0.25 : G.lean, 8, dt); P.air = damp(P.air, G.grounded ? 0 : 1, 9, dt); P.t = damp(P.t, inT ? 1 : 0, 6, dt);
    const c = P.c, L = P.l, sway = Math.sin(clock * 2.4) * 0.04, right = V(-0.42, 0, -0.9).normalize(), f = V(right.z, 0, -right.x);   // front foot is the right one, facing the wave
    const hip = V(f.x * (0.02 - c * 0.14) - L * 0.2, lerp(0.98, 0.52, c), 0.12 + c * 0.05), bend = lerp(0.15, 0.95, c), chest = V(hip.x + f.x * Math.sin(bend) * 0.38 - L * 0.14, hip.y + Math.cos(bend) * 0.5, hip.z - 0.06 - Math.sin(bend) * 0.16), neck = V(chest.x + f.x * 0.06 - L * 0.04, chest.y + 0.16, chest.z - 0.05), cx = V(-0.5, 0, -0.86).normalize();
    const hands = [-1, 1].map(s => V(chest.x + cx.x * s * 0.55 + f.x * (0.16 + (s < 0 ? P.t * 0.28 : 0)) + L * s * 0.1, chest.y + (s > 0 ? 0.02 + sway : 0.08 - sway) + P.air * 0.12 + L * s * 0.25, chest.z + cx.z * s * 0.55)); if (P.air > 0.3) hands[0].lerp(V(-0.2, 0.16, 0.15), Math.min(1, P.air) * 0.8);
    R.set({ hip, chest, neck, hipX: right, chestX: cx, feet: [V(0.01, 0.17, 0.42), V(0, 0.17, -0.3)], hands, knee: [V(-0.8, 0.1, 0.25).normalize(), V(-0.8, 0.1, -0.5).normalize()], elbow: [-1, 1].map(s => V(cx.x * s * 0.3, -0.9, cx.z * s * 0.3).normalize()), footY: Math.PI / 2 - 0.4, headY: title ? -0.5 : 0.35, headZ: -L * 0.2 });
  }

  // ---------- rules ----------
  const pt = V(), pa = V(), pb = V();
  function reset(G, title) {
    seed = title ? 3 : Live.seed(); F = 0; tube = 9; swell = 1; wake.length = 0; things = []; nextD = 70;
    Object.assign(G, { d: title ? 15 : 26, s: title ? 0.42 : 0.62, v: title ? 0 : 19, phi: 0, steer: 0, tuck: 0, lean: 0, grounded: true, hgt: 0, vy: 0, airT: 0, spin: 0, flip: 0, latchX: false, latchY: false, squash: 0, down: 0, safe: 0, tumble: 0, boards: TUNE.boards, score: 0, flow: 0, flowT: 0, mult: 1, tubeT: 0, inTube: false, longTube: 0, best: 0, bestName: '', time: 0, peak: 0, topS: 0, lowS: 1, moves: 0, stars: 0, chain: 0, chainT: 0, sect: 0, set: 0, sets: 0, px: 0, py: 0 });
    coast.reset(G.d); A.reset(); if (!title) spawn(G);
  }
  function move(api, n, name, cls, flow = 1) { const G = api.G, p = Math.round(n * G.mult * (G.set > 0 ? 2 : 1)); G.score += p; G.moves++; api.say(`${name} +${p.toLocaleString()}`, cls); if (p > G.best) { G.best = p; G.bestName = name; } G.flow = Math.min(9, G.flow + flow); G.flowT = 5; const m = 1 + Math.floor(G.flow / 1.5); if (m > G.mult) S.tone(74 + m * 2, { vol: 0.12, t: 0.05 }); G.mult = m; }
  function wipe(api, why) {
    const G = api.G; if (G.down > 0 || G.safe > 0) return; G.boards--; Object.assign(G, { down: 1.9, tumble: 1, shake: 1, flow: 0, mult: 1, inTube: false, tubeT: 0, spin: 0, flip: 0, grounded: true, hgt: 0 }); api.say(why, 'bad'); api.buzz(100); face(G.s, G.d, pt); fx.burst(pt.x, pt.y, pt.z, 90, 9, 0.9, A.now.foam, 12);
    S.hiss({ len: 1.2, vol: 0.5, f: 600, type: 'lowpass' }); S.tone(0, { hz: 120, to: 32, len: 0.5, vol: 0.5, type: 'sine' });
    if (G.boards <= 0) { [62, 58, 55, 50].forEach((n, i) => S.tone(n, { t: i * 0.17, len: 0.7, vol: 0.2 })); api.finish('Out of boards', [['Distance', Math.round(G.d - 26).toLocaleString() + ' m'], ['Longest barrel', G.longTube ? G.longTube.toFixed(1) + ' s' : 'None yet'], ['Moves', G.moves], ['Best move', G.best ? `${G.bestName}, ${G.best.toLocaleString()}` : 'None yet']], G.longTube ? `${G.longTube.toFixed(1)} s barrel` : ''); }
    else api.say(`${G.boards} ${G.boards === 1 ? 'board' : 'boards'} left`);
  }
  function land(api) {
    const G = api.G, s = Math.round(Math.abs(G.spin) / TAU), f = Math.round(Math.abs(G.flip) / TAU), off = Math.max(Math.abs(Math.abs(G.spin) - s * TAU), Math.abs(Math.abs(G.flip) - f * TAU)); G.grounded = true; G.hgt = 0; const back = G.flip > 0; G.spin = G.flip = 0; G.phi = -0.55; G.squash = 1; G.peak = -0.55;
    face(G.s, G.d, pt); fx.burst(pt.x, pt.y, pt.z, 26, 5, 0.5, A.now.foam, 11); S.hiss({ len: 0.35, vol: 0.35, f: 1200, type: 'bandpass' }); if (off > 1.05) { wipe(api, 'Bad landing'); return; }
    if (s || f) { const names = []; if (f) names.push((f > 1 ? 'double ' : '') + (back ? 'backflip' : 'frontflip')); if (s) names.push(String(s * 360)); const t = names.join(' '); move(api, (s * 420 + f * 560) * (s + f > 1 ? 1.5 : 1), t[0].toUpperCase() + t.slice(1), 'big', 2); [0, 4, 7, 12].forEach((n, i) => S.tone(74 + n, { t: i * 0.06, len: 0.35, vol: 0.15 })); G.v += 2; }
    else if (G.airT > 0.55) move(api, 180, 'Air', '', 1);
  }
  function step(dt, api) {
    const { G, I } = api, ix = I.x, iy = I.y, pd = G.d; I.taps.length = 0; G.time += dt; G.safe = Math.max(0, G.safe - dt); G.squash = Math.max(0, G.squash - dt * 2.6); G.flowT -= dt; if (G.flowT <= 0 && G.flow > 0) { G.flow = Math.max(0, G.flow - dt * 1.4); G.mult = 1 + Math.floor(G.flow / 1.5); } G.chainT -= dt; if (G.chainT <= 0) G.chain = 0;
    // The curl: faster with distance, in surges, and the barrel opens and closes
    const sect = Math.sin(G.time * 0.42 + seed); const c = Math.min(TUNE.curlMax, TUNE.curlStart + G.d / TUNE.curlRamp) * (1 + 0.09 * Math.sin(G.time * 0.63)); F += c * dt * (G.down > 0 ? 0.55 : 1); F = Math.max(F, G.d - 78); tube = 8.5 + 4.5 * sect; G.set = Math.max(0, G.set - dt); swell = damp(swell, Math.min(1.35, 1.05 + G.d / 7000) + (G.set > 0 ? 0.42 : 0), 0.7, dt);
    if (G.d > 500 + G.sets * 800) { G.sets++; G.set = 14; api.say('Big set: double points', 'hint'); [50, 57, 62].forEach((n, i) => S.tone(n, { t: i * 0.12, len: 0.9, vol: 0.2 })); }
    if (G.down > 0) {
      G.down -= dt; G.tumble = Math.max(0, G.tumble - dt / 1.9); G.v = damp(G.v, 9, 3, dt); G.d += G.v * dt; G.s = damp(G.s, 0.2, 1.5, dt); if (Math.random() < 0.5) { face(G.s, G.d, pt); fx.burst(pt.x, pt.y, pt.z, 2, 6, 0.8, A.now.foam, 11); }
      if (G.down <= 0) { Object.assign(G, { safe: 2.2, tumble: 0, v: c + 3, s: 0.55, phi: 0, d: Math.max(G.d, F + 28) }); things = things.filter(o => o.d > G.d + 22 || o.d < G.d - 5); }
      return;
    }
    const r = G.d - F, steepness = 0.2 + 0.8 * (1 - smooth(24, 74, r));
    G.steer = damp(G.steer, G.grounded ? ix : 0, 10, dt); G.tuck = damp(G.tuck, G.grounded ? Math.max(0, iy) : 0.4, 8, dt);
    if (G.grounded) {
      const want = -G.steer * (1.12 - 0.35 * G.tuck) - (Math.abs(ix) < 0.15 ? (G.s - 0.5) * 0.35 : 0); const before = G.phi; G.phi = damp(G.phi, want, lerp(5.2, 3.8, clamp(G.v / 26, 0, 1)), dt); G.lean = damp(G.lean, clamp((G.phi - before) / dt * 0.16, -1, 1), 9, dt);
      const slope = smooth(0, 0.35, G.s) * steepness; let acc = TUNE.push * steepness * lerp(0.35, 1, smooth(0.02, 0.4, G.s)) * lerp(1, 0.86, smooth(0.8, 1, G.s)) - Math.sin(G.phi) * 9.5 * slope - TUNE.drag * G.v * G.v * lerp(1, 0.86, G.tuck) - Math.abs(G.phi - before) / dt * 0.55; if (iy < -0.2) acc += iy * 13; G.v = clamp(G.v + acc * dt, 7, 34);
      const vs = Math.sin(G.phi) * G.v / FACE; G.s += vs * dt; G.d += Math.cos(G.phi) * G.v * dt; const inside = r < 0 && r > -tube;
      // Turning points: off the top and off the bottom
      if (Math.sign(G.phi) !== Math.sign(G.peak) && Math.abs(G.phi) > 0.3) { if (G.peak > 0.62 && G.topS > 0.66 && G.v > 13 && !inside) { move(api, G.topS > 0.86 ? 220 : 130, G.topS > 0.86 ? 'Off the lip' : 'Cutback'); face(G.s, G.d, pt); fx.burst(pt.x, pt.y, pt.z, 22, 6, 0.5, A.now.foam, 10); S.hiss({ len: 0.3, vol: 0.28, f: 2200, type: 'bandpass' }); } else if (G.peak < -0.62 && G.lowS < 0.3 && G.v > 15 && !inside) { G.score += 40 * G.mult; G.flowT = Math.max(G.flowT, 3); G.v += 1.4; } G.peak = G.phi; G.topS = 0; G.lowS = 1; }
      if (Math.abs(G.phi) > Math.abs(G.peak)) G.peak = G.phi; G.topS = Math.max(G.topS, G.s); G.lowS = Math.min(G.lowS, G.s);
      const hop = I.take(), lipUp = Math.sin(G.phi) * G.v;
      if (!inside && (G.s >= 1 && lipUp > 6.5 && r < 60 || hop)) { const top = G.s > 0.82; G.grounded = false; G.airT = 0; G.vy = top ? clamp(lipUp * 0.72, 0, 11) + (hop ? 3 : 1.5) : 5.4; G.big = top && G.vy > 6; G.hgt = 0.02; G.latchX = Math.abs(ix) > 0.2; G.latchY = Math.abs(iy) > 0.2; S.tone(0, { hz: 240, to: 540, len: 0.2, vol: 0.13, type: 'sine' }); face(Math.min(1, G.s), G.d, pt); fx.burst(pt.x, pt.y, pt.z, 24, 6, 0.45, A.now.foam, 10); if (G.big && !G.tip) { G.tip = true; api.say(Kit.coarse ? 'Drag to spin or flip, let go to land' : 'Arrows spin and flip, let go to land', 'hint'); } }
      if (G.s > 1) { G.s = 1; if (G.grounded) { G.phi = Math.min(G.phi, 0.1); G.v -= 6 * dt; } } if (G.s < 0) { G.s = 0; G.phi = Math.max(G.phi, -0.05); G.v -= 5 * dt; }
    } else {
      G.airT += dt; G.vy -= TUNE.gravity * dt; G.hgt += G.vy * dt; G.d += G.v * 0.96 * dt; G.s = damp(G.s, 0.72, 1.3, dt);
      if (G.big) { if (Math.abs(ix) < 0.2) G.latchX = false; if (Math.abs(iy) < 0.2) G.latchY = false; const turn = (val, inp) => Math.abs(inp) > 0.2 ? val + inp * 7.6 * dt : val + clamp(Math.round(val / TAU) * TAU - val, -9 * dt, 9 * dt); G.spin = turn(G.spin, G.latchX ? 0 : ix); G.flip = turn(G.flip, G.latchY ? 0 : -iy); }
      if (G.hgt <= 0) land(api); if (G.down > 0) return;
    }
    // Inside the barrel, or caught by it
    const q = G.d - F; G.gap = q; const was = G.inTube; G.inTube = q < 0 && q > -tube && G.grounded;
    if (G.safe <= 0) { if (q <= -tube) { wipe(api, was ? 'The barrel shut' : 'Caught by the curl'); return; } if (q < -0.5 && q > -tube) { if (G.s < 0.1) { wipe(api, 'Hit by the lip'); return; } if (G.s > 0.88) { wipe(api, 'Over the falls'); return; } } }
    if (G.inTube) { G.tubeT += dt; G.score += (180 + 160 * G.tubeT) * G.mult * (G.set > 0 ? 2 : 1) * dt; G.flowT = 4; if (!was) { api.say(G.longTube ? 'In the barrel' : 'In the barrel! Hold the middle', 'hint'); S.tone(62, { len: 0.8, vol: 0.12 }); } }
    else if (was) { if (G.tubeT > 0.5) { G.longTube = Math.max(G.longTube, G.tubeT); move(api, 250 + G.tubeT * 320, `${G.tubeT.toFixed(1)} s barrel`, 'big', 2); [0, 7, 12, 16].forEach((n, i) => S.tone(69 + n, { t: i * 0.07, len: 0.5, vol: 0.15 })); } G.tubeT = 0; }
    if (!G.inTube && q < 14 && q > 0 && G.grounded) G.score += 35 * G.mult * dt;
    G.score += (G.d - pd) * TUNE.scale;
    // Stars and things to miss
    spawn(G); for (const o of things) if (Math.abs(o.d - G.d) < 1.5) {
      const s = liftS(o, G), ds = Math.abs(G.s - s) * FACE; if (o.k === 'star') { if (ds < 1.7 && G.hgt < 2.6 || (o.s > 0.8 && !G.grounded && Math.abs(o.d - G.d) < 1.2)) { o.gone = true; G.stars++; G.chain++; G.chainT = 2; const p = 25 * G.chain * G.mult; G.score += p; S.tone(76 + [0, 2, 4, 7, 9, 12][Math.min(5, G.chain - 1)], { vol: 0.13, len: 0.2 }); if (G.chain === 6) { move(api, 200, 'Full line'); G.chain = 0; } face(s, o.d, pt); fx.burst(pt.x, pt.y + 0.5, pt.z, 6, 3, 0.2, '#ffd61f', 4); } }
      else if (ds < 0.95 && G.hgt < 1.1 && Math.abs(o.d - G.d) < 1 && G.safe <= 0) { wipe(api, o.k === 'buoy' ? 'Buoy' : 'Paddler'); return; } else if (!o.near && o.d < G.d && ds < 2 && G.safe <= 0) { o.near = true; move(api, 60, 'Close call', '', 0.5); }
    }
    rail(G, dt, iy < -0.2 ? 0.5 : 0);
  }

  function rail(G, dt, extra) { // spray from the rail
    const edge = Math.abs(G.lean) + extra; if (G.grounded) { face(G.s, G.d - 0.6, pt); const n = edge * edge * 90 * dt, luck = Math.random(); for (let i = 0; i < Math.floor(n + luck); i++) fx.puff(pt.x + rnd(0.2), pt.y + 0.1, pt.z + rnd(0.3), rnd(1) - G.lean * 3 * (G.steer < 0 ? -1 : 1), 1.5 + Math.random() * (2 + edge * 5), 3 + Math.random() * 3, 0.16 + Math.random() * 0.26 * (0.6 + edge), 0.4 + Math.random() * 0.4, A.now.foam, 11); }
  }

  // The wake: a foam ribbon laid on the face, which the water carries upwards as it fades.
  const WK = 46, wake = [], kg = new T.BufferGeometry(), kp = new Float32Array(WK * 6), ka = new Float32Array(WK * 2), kd = new Float32Array(WK * 2).map((_, i) => i % 2 ? 1 : -1), ki = []; for (let i = 0; i < WK - 1; i++) { const a = i * 2; ki.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  kg.setAttribute('position', new T.BufferAttribute(kp, 3)); kg.setAttribute('al', new T.BufferAttribute(ka, 1)); kg.setAttribute('sd', new T.BufferAttribute(kd, 1)); kg.setIndex(ki);
  const wakeC = { value: A.now.foam }, trail = new T.Mesh(kg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { c: wakeC },
    vertexShader: 'attribute float al,sd; varying float a,e; varying vec3 w; void main(){ a=al; e=sd; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 c; varying float a,e; varying vec3 w; ${NOISE} void main(){ float n=fbm(vec2(w.z*1.7,(w.x+w.y)*2.6)); gl_FragColor=vec4(c,min(.9,a*1.2)*smoothstep(.3,.62,n+a*.3-e*e*.42)*smoothstep(2.,5.,length(cameraPosition-w)));
      #include <colorspace_fragment>
    }` })); trail.frustumCulled = false; scene.add(trail);
  function layWake(G, dt) {
    const on = G.grounded && G.down <= 0 && G.state === 'play', l = wake[wake.length - 1]; if (dt > 0) for (const q of wake) { q.t += dt; q.s += dt * 0.05; }
    if (on && (!l || Math.hypot((G.s - l.s) * FACE, G.d - l.d) > 0.7)) wake.push({ s: G.s, d: G.d, t: 0, e: 0.85 + Math.abs(G.lean) * 0.5, on: 1 }); else if (!on && l && l.on) wake.push({ ...l, on: 0 }); while (wake.length > WK - 1) wake.shift();
    for (let i = 0; i < WK; i++) { const live = i < wake.length, q = live ? wake[i] : { s: G.s, d: G.d, t: 0, e: 0.4, on: on ? 1 : 0 }, w = 0.12 + Math.min(1, q.t) * 0.4; for (const k of [0, 1]) { face(clamp(q.s + (k ? w : -w) / FACE, 0, 1), q.d - 0.7, pt); kp.set([pt.x + 0.05, pt.y + 0.05, pt.z], (i * 2 + k) * 3); ka[i * 2 + k] = q.on * q.e * Math.pow(Math.max(0, 1 - q.t / 1.3), 1.4) * Math.min(1, i / 6); } }
    kg.attributes.position.needsUpdate = true; kg.attributes.al.needsUpdate = true;
  }

  // ---------- drawing ----------
  const p1 = V(), p2 = V(), X = V(), Y = V(), Z = V(), mat4 = new T.Matrix4(), qa = new T.Quaternion(), UP = V(0, 1, 0);
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title', over = G.state === 'over'; if (title) { F = 0; G.d = 15 + (calm ? 0 : Math.sin(clock * 0.5) * 0.8); G.s = 0.42; } if (over) F += 12 * dt * Math.max(0, 1 - G.overT / 3);
    coast.update(G.d); const zone = A.set(G.d); if (zone && G.state === 'play') api.say(zone, 'hint'); sandMat.color.copy(A.now.sand); hillMat.color.copy(A.now.land); foamMat.color.copy(A.now.foam); foamMat.emissive.copy(A.now.thin);
    Object.assign(waterU.time, { value: clock }); waterU.F.value = F; waterU.tube.value = tube; waterU.night.value = A.now.night; shapeWave(G.d); sea.position.z = -G.d; whitewater(clock); layWake(G, dt);
    // Lip spray and the splash where it lands
    if (dt > 0) { const n = title ? 1 : 3; for (let i = 0; i < n; i++) { const d = F + Math.random() * 13; point(lerp(0.6, 0.7, Math.random()), d, pt); fx.puff(pt.x, pt.y + 0.1, pt.z, -1 - Math.random() * 3, 1 + Math.random() * 2.5, 2, 0.14 + Math.random() * 0.3, 0.4 + Math.random() * 0.5, A.now.foam, 5, 1.6); const e = F - Math.random() * tube; fx.puff(4.6 + rnd(0.6), 0.3, -e, 1 + Math.random() * 4, 2 + Math.random() * 5, rnd(2), 0.3 + Math.random() * 0.6, 0.5 + Math.random() * 0.4, A.now.foam, 10, 1.2); } }
    // Surfer on the face: board follows the water, body stays closer to upright
    const s = clamp(G.s, 0, 1); face(s, G.d, pt); face(Math.min(1, s + 0.04), G.d, pa); face(s, G.d + 0.6, pb); const Tu = pa.sub(pt); if (Tu.lengthSq() < 1e-4) Tu.set(-1, 0.2, 0); Tu.normalize(); const Td = pb.sub(pt).normalize(); Y.crossVectors(Td, Tu).normalize(); const air = clamp(G.hgt / 1.4, 0, 1); Y.lerp(UP, air * 0.8).normalize();
    Z.copy(Td).multiplyScalar(Math.cos(G.phi)).addScaledVector(Tu, Math.sin(G.phi) * (1 - air * 0.6)).negate(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); mat4.makeBasis(X, Y, Z); qa.setFromRotationMatrix(mat4); root.quaternion.slerp(qa, 1 - Math.exp(-(dt || 0.016) * 16)); if (title) root.quaternion.copy(qa);
    root.position.copy(pt).addScaledVector(Y, 0.03); root.position.y += G.hgt; G.px = pt.x; G.py = pt.y + G.hgt; const lean = Math.acos(clamp(Y.y, -1, 1)); man.rotation.z = lean * lerp(0.5, 0.66, P.t) * Math.cos(G.phi) + G.lean * 0.25; man.rotation.x = -Math.sin(G.phi) * 0.25;
    const t = G.tumble; trickG.rotation.set(G.flip - t * 8, -G.spin + t * 6, 0, 'YXZ'); trickG.position.y = G.big && !G.grounded ? 0.3 : 0; root.visible = !over && !(G.safe > 0 && Math.floor(clock * 12) % 2); pose(G, dt, clock);
    // Floating things, birds and dolphins
    for (const p of [buoys, paddlers, gulls, dolphins, stars]) p.clear();
    if (!title) for (const o of things) { const q = liftS(o, G); face(q, o.d, pa); if (o.k === 'star') { const high = Math.max(0, o.s - 1) * 6; stars.put(pa.x + 0.7, pa.y + 0.75 + high + Math.sin(clock * 3 + o.d) * 0.08, pa.z, clock * 3 + o.d, 0.9); } else (o.k === 'buoy' ? buoys : paddlers).put(pa.x, pa.y + Math.sin(clock * 2 + o.d) * 0.05, pa.z, o.k === 'buoy' ? 0 : -Math.PI / 2, 1, '#fff', 0, o.k === 'buoy' ? -0.5 * smooth(0.2, 0.8, q) : 0); }
    for (let i = 0; i < 9; i++) { const a = clock * 0.35 + i * 0.7, d = G.d + 55 + (i % 3) * 26 + Math.sin(a) * 16; gulls.put(10 + (i % 4) * 7 + Math.cos(a) * 12, 13 + (i % 3) * 3 + Math.sin(a * 1.7), -d, Math.cos(a) > 0 ? 0.5 : -0.5, 1 + 0.2 * Math.sin(clock * 7 + i), '#fff', 0, Math.sin(clock * 6 + i) * 0.18); }
    for (let i = 0; i < 3; i++) { const cyc = (clock * 0.32 + i * 0.09) % 1.6, d = G.d + 34 + i * 4.5; if (cyc < 0.42) { const k = cyc / 0.42; dolphins.put(13 + i * 1.6, -0.6 + Math.sin(k * Math.PI) * 2.5, -(d + k * 6), 0, 1, '#fff', (0.5 - k) * 1.9); if (k < 0.08 && dt > 0) fx.burst(13 + i * 1.6, 0.1, -d, 2, 3, 0.4, A.now.foam, 10); } }
    for (const p of [buoys, paddlers, gulls, dolphins, stars]) p.done();
    // Camera: outside on the shoulder side, sliding in behind the surfer when the lip comes over
    const q = title ? 15 : G.gap === undefined ? 30 : G.gap, inside = 1 - smooth(5, 15, q), fast = clamp((G.v - 10) / 18, 0, 1), x = pt.x, y = pt.y + G.hgt;
    if (title) { const w = calm ? 0 : Math.sin(clock * 0.3) * 0.4, tall = C.tall; C.aim(p1.set(x + (tall ? 3.6 : 3.4), y + 0.3 + w * 0.3, -G.d - 4.6), p2.set(x + (tall ? 0.2 : 1.5), y + (tall ? 1.6 : 0.95), -G.d + 0.4), tall ? 66 : 56, dt, [99, 99, 99]); }
    else if (over) { const k = Math.min(1, G.overT / 2.5); C.aim(p1.set(x + 11 + k * 6, y + 3 + k * 5, -G.d - 8 + k * 6), p2.set(x - 1, 2.4, -G.d + 8), 62, dt, [2.5, 2.5, 2.5], 0, clock); }
    else { const tall = C.tall ? 0.45 : 1, bk = Math.min(lerp(6.6, 3.7, inside), Math.max(3, q + tube - 0.6)); point(0.735, G.d - bk, pa); const out = Math.max(x * lerp(1, 0.8, tall) + 3.1 * tall, q < 26 ? pa.x + 1.7 : -99); C.aim(p1.set(lerp(out, x * 0.8 + 1.5, inside), lerp(Math.max(y * 0.86 + 1.35, 1.5), Math.max(y + 0.55, 1.15), inside), -G.d + bk), p2.set(lerp(x * lerp(1, 0.8, tall) - 0.6 * tall, x + 0.9, inside), lerp(y + 0.9, y + 0.55, inside), -G.d - 9), lerp(62, inside > 0.5 ? 84 : 76, Math.max(inside, fast * fast) * (calm ? 0.3 : 1)), dt, [6, 7, 40], G.lean * 0.05, clock); }
    A.follow(C.cam, x + 4, 1, -G.d - 12, clock);
  }

  const S = Kit.sound({
    layers: { roar: ['lowpass', 220, 0.8], wash: ['bandpass', 900, 0.5], carve: ['highpass', 2400, 0.4] },
    music: { bpm: 112, swing: 0.12, chords: [[45, 52, 57, 61, 64], [50, 57, 62, 66, 69], [52, 59, 64, 68, 71], [50, 57, 62, 66, 69]], bass: 'x..x..x...x.x...', arp: '0.2.4.3.5.4.2.3.', lead: 'triangle', arpVol: 0.1, ring: 0.3, up: 12, kick: 'x.......x.x.....', snare: '....x.......x.x.', hat: 'x.xxx.xxx.xxx.xx', melody: { on: 'x..x..x.', notes: [73, 76, 81, 80, 76, 78, 81, 85] } }
  });
  // Shows the curl once it is close enough to matter
  function rear(G, cam) {
    if (G.inTube || G.down > 0 || !(G.gap < 46)) return false;
    cam.position.set(G.px + 2.6, G.py + 2.2, -G.d - 1); cam.lookAt(1.2, 2.4, -F + 4); return true;
  }
  const letters = {
    place: () => ({ s: 0.18 + Math.random() * 0.72 }), pos: (o, out) => { face(o.s, o.d, out); out.x += 0.75; out.y += 0.95; return out; },
    me: G => { face(clamp(G.s, 0, 1), G.d, pa); return { x: pa.x + 0.7, y: pa.y + G.hgt * 0.5 }; }, perk(G) { if (G.boards < 3) { G.boards++; return 'Extra board'; } G.score += 1500; return 'All boards left, +1,500'; }
  };
  const KINDS = ['star', 'buoy', 'paddler'], r2 = v => Math.round(v * 100) / 100;
  const live = { // the wave and what floats on it, for people watching
    pack: () => ({ F: r2(F), tb: r2(tube), sw: Math.round(swell * 1000) / 1000, _th: things.filter(o => !o.gone).map(o => [KINDS.indexOf(o.k), r2(o.d), r2(o.s)]) }),
    unpack(G, X) { const n = (v, lo, hi, d) => Number.isFinite(v) ? clamp(v, lo, hi) : d; F = n(X.F, -100, 60000, F); tube = n(X.tb, 1, 20, tube); swell = n(X.sw, 0.5, 2, swell); if (Array.isArray(X._th)) things = X._th.map(([k, d, s]) => ({ k: KINDS[k] || 'star', d, s })); },
    after(G, was, dt) { if (G.grounded && G.down <= 0) rail(G, dt, 0); if (G.down > 0 && !(was.down > 0) || G.grounded && !was.grounded) { face(clamp(G.s, 0, 1), G.d, pt); fx.burst(pt.x, pt.y, pt.z, G.down > 0 ? 90 : 26, G.down > 0 ? 9 : 5, 0.7, A.now.foam, 11); } }
  };
  const run = Kit.run({
    rear, letters, live,
    id: 'surf', scene, fx, sound: S, reset, step, draw, meter: 'Curl', play: 'Paddle in', again: 'Surf again', action: 'Hop',
    blurb: 'The wave is breaking right behind you. Outrun the curl, launch off the lip, or slip inside the barrel for the big points.',
    keys: [['← →', 'Carve up or down the face, or spin'], ['↑', 'Crouch for speed'], ['↓', 'Stall, to let the barrel catch you'], ['Space', 'Hop']], touch: 'Drag to carve up or down the face. Drag up for speed, down to stall. Tap to hop.',
    intro: ['Carve left up the wave and launch off the top', 'Drag left to carve up and launch off the top'],
    hud: G => ({ mult: 'x' + G.mult * (G.set > 0 ? 2 : 1), hot: G.mult > 1 || G.set > 0, speed: G.v, right: `${G.boards} ${G.boards === 1 ? 'board' : 'boards'}`, meter: G.inTube ? `${G.tubeT.toFixed(1)} s inside` : Math.max(0, Math.round(G.gap || 0)) + ' m', fill: (G.gap + 10) / 70, near: G.gap < 7 && !G.inTube }),
    hear: (s, G) => { const on = G.state === 'play', q = clamp(1 - (G.gap || 40) / 60, 0, 1); s.set('roar', on ? 0.12 + q * q * 0.9 : 0.12, G.inTube ? 420 : 160 + q * 120); s.set('wash', on ? 0.03 + G.v / 34 * 0.07 : 0.03); s.set('carve', on && G.grounded && G.down <= 0 ? 0.015 + Math.abs(G.lean) * 0.16 : 0); s.update(on, G.inTube ? 1 : (G.mult - 1) / 5); }
  });
  return Kit.expose(run, { TUNE, face, get F() { return F; }, set F(v) { F = v; }, get tube() { return tube; }, get things() { return things; }, liftS });
})();
