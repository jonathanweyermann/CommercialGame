/* Closeout: one wave that breaks past ten shores. The curl chases you along the face; stay in front of it, or tuck inside and get barrelled. */
const Game = (() => {
  const { T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm } = Kit;
  const TUNE = { push: 11.5, drag: 0.0205, gravity: 19, scale: 1.4 };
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
  // Ten breaks in a row, 2,720 m each. Each has its own wave and its own shore.
  // size: height; long: how far the wall runs ahead of the curl; hollow: how early it throws; tube: barrel length; fast: curl speed in m/s;
  // fat: softer or steeper wall; rough: how much that changes as you go; shore, beach, cliff, hill: the land in metres; dark: black sand; cold: grey rock and snow
  const SPOTS = [
    { name: 'Palm Beach', kind: 'palm', sky: 0, wx: '', size: 0.95, long: 130, hollow: 14, tube: 1, fast: 14.4, fat: 0.02, rough: 0.4, shore: 88, beach: 26, cliff: 0, hill: 46, dark: 0, cold: 0 },
    { name: 'Pier Town', kind: 'town', sky: 1, wx: '', size: 0.9, long: 115, hollow: 12, tube: 0.9, fast: 15.3, fat: 0.12, rough: 0.6, shore: 98, beach: 34, cliff: 0, hill: 16, dark: 0, cold: 0 },
    { name: 'Jungle Bay', kind: 'jungle', sky: 0, wx: 'rain 0.25', size: 1, long: 120, hollow: 13, tube: 0.95, fast: 16.2, fat: 0.08, rough: 0.8, shore: 84, beach: 9, cliff: 0, hill: 105, dark: 0.1, cold: 0 },
    { name: 'The Point', kind: 'point', sky: 2, wx: '', size: 1.12, long: 150, hollow: 12, tube: 0.85, fast: 17.1, fat: -0.04, rough: 0.55, shore: 62, beach: 3, cliff: 17, hill: 26, dark: 0, cold: 0 },
    { name: 'The Reef', kind: 'reef', sky: 1, wx: '', size: 1.06, long: 112, hollow: 21, tube: 1.4, fast: 17.9, fat: -0.12, rough: 0.4, shore: 92, beach: 12, cliff: 0, hill: 62, dark: 0, cold: 0 },
    { name: 'Fire Coast', kind: 'fire', sky: 6, wx: 'dust 0.35', size: 1.14, long: 130, hollow: 16, tube: 1.1, fast: 18.7, fat: -0.02, rough: 0.85, shore: 80, beach: 10, cliff: 7, hill: 150, dark: 1, cold: 0 },
    { name: 'The Fjord', kind: 'fjord', sky: 5, wx: 'snow 0.5', size: 1.18, long: 150, hollow: 14, tube: 1, fast: 19.4, fat: 0, rough: 0.6, shore: 76, beach: 4, cliff: 26, hill: 170, dark: 0.7, cold: 1 },
    { name: 'Storm Cliffs', kind: 'cliff', sky: 4, wx: 'rain 1', size: 1.36, long: 165, hollow: 16, tube: 1.1, fast: 20.1, fat: -0.06, rough: 0.7, shore: 70, beach: 0, cliff: 46, hill: 26, dark: 0.5, cold: 0.25 },
    { name: 'Glow Bay', kind: 'night', sky: 3, wx: '', size: 1.16, long: 115, hollow: 20, tube: 1.3, fast: 20.8, fat: -0.1, rough: 0.75, shore: 90, beach: 14, cliff: 0, hill: 70, dark: 0, cold: 0 },
    { name: 'The Giant', kind: 'giant', sky: 7, wx: 'rain 0.2', size: 1.56, long: 185, hollow: 18, tube: 1.2, fast: 21.5, fat: -0.08, rough: 0.6, shore: 74, beach: 0, cliff: 62, hill: 40, dark: 0.3, cold: 0 }
  ];
  let LOOP = 0; for (const s of SPOTS) { s.len = 2720; s.from = LOOP; LOOP += s.len; } const NUM = Object.keys(SPOTS[0]).filter(k => typeof SPOTS[0][k] === 'number' && k !== 'len' && k !== 'from' && k !== 'sky');
  const bay = d => spot(d).shore + 24 * (Kit.noise(d * 0.0022, 31) - 0.5), trek = Trek.make('surf', { map: 'isle', land: 'right', unit: 'coast', side: d => 90 * Kit.noise(d * 0.0016, 12) - bay(d), alt: d => size(d) * 6, place: d => ({ x: 13, y: -0.5, z: -d, w: 42, h: 18 }), stages: SPOTS.map(s => [s.len, s.name, s.sky, s.wx, {}]) });
  const spotAt = d => { const m = clamp(d, 0, LOOP - 1); let i = SPOTS.length - 1; while (SPOTS[i].from > m) i--; return i; }, memo = {}; let memoD = NaN;
  function spot(d) { // the break at d, easing into the next one over its last stretch
    if (d === memoD) return memo; memoD = d; const i = spotAt(d), a = SPOTS[i], b = SPOTS[Math.min(i + 1, SPOTS.length - 1)], t = smooth(a.len - 150, a.len, d - a.from); for (const k of NUM) memo[k] = lerp(a[k], b[k], t); return memo;
  }
  const pierAt = d => { const a = SPOTS[1].from + 400; return a + clamp(Math.round((d - a) / 640), 0, 3) * 640; }, PIER = 25;
  // Above zero the wall goes soft and slow, below zero it stands up steep and fast
  const soft = d => { const q = spot(d); return q.fat + q.rough * (0.3 * Math.sin(d * 0.036 + 1) + 0.24 * Math.sin(d * 0.0171 + 2)); };
  let F = 0, tube = 8, swell = 1;   // curl position, barrel length, wave size
  const size = d => { const q = spot(d); return Math.min(2.5, swell * q.size * (1 + 0.1 * Math.sin(d * 0.011 + 1) + 0.05 * Math.sin(d * 0.029) + 0.06 * q.rough * Math.sin(d * 0.062))); };
  // Which two sections to blend at distance r ahead of the curl.
  function mix(r, d) {
    const w = spot(d).hollow, l = spot(d).long; if (r >= w) return [KEYS.steep, KEYS.shoulder, clamp(Math.pow(smooth(w - 10, l, r), 1.3) + soft(d) * smooth(w, w + 24, r), 0, 1)]; if (r >= 0) return [KEYS.barrel, KEYS.steep, Math.pow(r / w, 0.8)];
    if (r >= -tube) return [KEYS.barrel, KEYS.barrel, 0]; return [KEYS.barrel, KEYS.foam, smooth(-tube, -tube - 9, r)];
  }
  function point(u, d, out) { const [a, b, t] = mix(d - F, d), f = clamp(u, 0, 1) * (M - 1), i = Math.min(M - 2, Math.floor(f)), k = f - i, h = size(d), q = c => lerp(lerp(a[i * 2 + c], a[i * 2 + 2 + c], k), lerp(b[i * 2 + c], b[i * 2 + 2 + c], k), t); return out.set(q(0) * lerp(1, h, 0.5), q(1) * h, -d); }
  const FACE = 9.5, tall = d => FACE * Math.sqrt(size(d) / 1.1);   // metres from the trough to the lip
  // Below s = 0 you are out on the flat water in front of the wave, and it goes on all the way to the shore.
  const face = (s, d, out) => { point(lerp(U0, U1, Math.max(0, s)), d, out); if (s < 0) { out.x -= s * tall(d); out.y *= Math.max(0, 1 + s * 2); } return out; };

  // ---------- look ----------
  const A = Kit.atmos(scene, {
    sunDir: [-0.42, 0.42, -0.8], trek, fogNear: 140, fogFar: 680, shadow: 46, sunSize: 0.9968,
    zones: [
      { name: 'Morning glass', glare: 0.3, top: '#1677c4', hor: '#a3dcdc', fog: '#a0d8d4', glow: '#fff0c4', cloud: '#dce8ec', sun: '#fff4d6', sunI: 2.9, amb: '#a8e4ff', low: '#b9dccb', ambI: 2.1, deep: '#027a94', face: '#10b5b0', thin: '#6fe0b8', foam: '#e6f2f0', land: '#2f9a6a', sand: '#ffe9b8', night: 0 },
      { name: 'Trade winds', glare: 0.3, top: '#0d63bc', hor: '#8fcdea', fog: '#98cde4', glow: '#fff6e0', cloud: '#dbe6f0', sun: '#ffffff', sunI: 3, amb: '#9ccfff', low: '#b4d2dc', ambI: 2.1, deep: '#0459a8', face: '#0f8fd8', thin: '#66d8dc', foam: '#e6f0f4', land: '#268a5c', sand: '#ffeec4', night: 0 },
      { name: 'Last light', top: '#46379e', hor: '#ff9a6a', fog: '#ffab84', glow: '#ffe794', cloud: '#ff9f8a', sun: '#ffa060', sunI: 2.8, amb: '#a98cf5', low: '#c96a90', ambI: 1.9, deep: '#4a2f86', face: '#a04a96', thin: '#ffb27a', foam: '#ffe9dc', land: '#5a3470', sand: '#ffb58a', night: 0.05 },
      { name: 'Glowing tide', top: '#050a2c', hor: '#1f4f8c', fog: '#163a6e', glow: '#d4e6ff', cloud: '#1c2c66', sun: '#b0ccff', sunI: 1.6, amb: '#4a78d8', low: '#1a6a9a', ambI: 1.8, deep: '#041f4a', face: '#0a3f78', thin: '#2ff5e0', foam: '#a4fff0', land: '#0c2348', sand: '#4a6aa0', night: 1 },
      { name: 'Storm', top: '#2c3f5e', hor: '#8fa6b8', fog: '#8298aa', glow: '#eef6ff', cloud: '#566a84', sun: '#d8e6f4', sunI: 1.9, amb: '#8ca8c8', low: '#6c8a94', ambI: 1.9, deep: '#17435a', face: '#2a7280', thin: '#8ed8c4', foam: '#f4faff', land: '#3c5a5c', sand: '#8a8f90', night: 0.15 },
      { name: 'North light', top: '#14305e', hor: '#7fb8c8', fog: '#7aacc4', glow: '#e8fbff', cloud: '#5f86ac', sun: '#d4ecff', sunI: 2, amb: '#7fa6e0', low: '#7ea2b4', ambI: 2, deep: '#0c3f5e', face: '#1f7f94', thin: '#8ff2e0', foam: '#f6fdff', land: '#4a6a84', sand: '#9aa6b0', night: 0.35, aurora: 1 },
      { name: 'Ember sky', top: '#4a2848', hor: '#ff8a4c', fog: '#d9805c', glow: '#ffd890', cloud: '#a85a58', sun: '#ffa868', sunI: 2.7, amb: '#b48ac8', low: '#a4584c', ambI: 1.9, deep: '#1d4a62', face: '#2a8a8c', thin: '#ffcf8c', foam: '#fff2e4', land: '#4a3040', sand: '#5a4444', night: 0.1 },
      { name: 'Red dawn', glare: 0.7, top: '#2f4a9c', hor: '#ffb48a', fog: '#f0a894', glow: '#fff0b0', cloud: '#ffb0a0', sun: '#ffc48a', sunI: 3, amb: '#9aa6f0', low: '#c08a94', ambI: 2, deep: '#0f4a78', face: '#1f86a0', thin: '#ffe0a0', foam: '#fff8f0', land: '#5a4a60', sand: '#c89a80', night: 0 }
    ]
  });
  // Noise for the water: each texel holds the four corners of one cell, so a lookup costs one read instead of four hashes.
  const NT = 256, noiseT = { value: (() => { const r = rng(5), v = new Uint8Array(NT * NT).map(() => r() * 256), o = new Uint8Array(NT * NT * 4), m = NT - 1; for (let y = 0, k = 0; y < NT; y++) for (let x = 0; x < NT; x++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) o[k++] = v[(y + b & m) * NT + (x + a & m)]; const t = new T.DataTexture(o, NT, NT); t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t; })() };
  const NOISE = `uniform sampler2D noiseT;
    #if __VERSION__ >= 300
    #define CELL(i) texelFetch(noiseT,ivec2(i)&255,0)
    #else
    #define CELL(i) texture2D(noiseT,(i+.5)/256.)
    #endif
    float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec4 c=CELL(i); return mix(mix(c.r,c.g,f.x),mix(c.b,c.a,f.x),f.y); }
    float fbm(vec2 p){ return vn(p)*.55+vn(p*2.03+4.)*.28+vn(p*4.1+9.)*.17; }`;
  const waterU = {}; for (const k of ['deep', 'face', 'thin', 'foam', 'fog', 'hor', 'glow']) waterU[k + 'C'] = { value: A.now[k] }; Object.assign(waterU, Real.water({}), { noiseT, sun: { value: A.sunDir }, time: { value: 0 }, glare: { value: 1 }, night: { value: 0 }, near: { value: 140 }, far: { value: 680 }, shA: { value: 90 }, shB: { value: 90 }, zA: { value: 0 }, F: { value: 0 }, tube: { value: 8 }, me: { value: V() } });
  const waterMat = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: waterU,
    vertexShader: 'attribute vec2 st; varying vec3 w,n; varying vec2 q; void main(){ q=st; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 w,n; varying vec2 q; uniform vec3 deepC,faceC,thinC,foamC,fogC,horC,glowC,sun,me; uniform float time,night,near,far,F,tube,shA,shB,zA,glare; ${NOISE} ${Real.WATER}
      void main(){
        vec3 v=cameraPosition-w; float dist=length(v); v/=dist;
        // The lip thins out where it would cover the camera.
        if(q.x>.55&&q.x<.9&&-w.z-F<17.&&-w.z-F>-tube+2.){ float g=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); if(g>smoothstep(1.5,5.,dist)) discard; } vec3 N=normalize(n); float back=gl_FrontFacing?1.:-1.;
        float d=-w.z, r=d-F, u=q.x, on=smoothstep(.17,.3,u)*(1.-smoothstep(.72,.95,u));
        // Water is drawn up the face, so the pattern climbs with it.
        vec2 P=q.y==0.?w.zx*vec2(-1.,1.):vec2(d,q.y-time*4.4*smoothstep(.1,.3,u)), flow=P*vec2(.5,.55), O=w.zx*vec2(-1.,1.); float join=q.y==0.?0.:smoothstep(.04,.24,u); float a=fbm(flow), b=fbm(flow*vec2(2.6,.5)+7.); if(join>0.&&join<1.||q.y!=0.&&join==0.){ vec2 o=O*vec2(.5,.55); a=mix(fbm(o),a,join); b=mix(fbm(o*vec2(2.6,.5)+7.),b,join); } if(q.y!=0.&&back>0.) N=normalize(mix(vec3(0.,1.,0.),N,smoothstep(.0,.16,u)));
        float up=smoothstep(.2,.56,u)*(1.-smoothstep(.78,1.,u)), calmN=1.-smoothstep(140.,520.,dist); vec2 s=mix(wS(O,time),wS(P,time),join); vec3 side=normalize(vec3(0.,0.,-1.)-N*dot(N,vec3(0.,0.,-1.))), high=cross(side,N); if(high.y<0.&&u<.5) high=-high; side=normalize(mix(vec3(0.,0.,-1.),side,join)); high=normalize(mix(vec3(1.,0.,0.),high,join));
        N=normalize(N-(side*s.x+high*s.y)*mix(.62,.40,up)*calmN); if(dot(N,v)<0.) N=normalize(N-v*dot(N,v)*1.02); float lit=max(dot(N,sun),0.);
        vec3 c=mix(deepC*.55,faceC*.62,.12+.62*up*(.75+.25*a)+lit*.14+s.y*.25);
        float glowT=smoothstep(.36,.62,u)*(1.-smoothstep(.8,.92,u))*(1.-smoothstep(20.,90.,r)); c=mix(c,thinC*.72,glowT*(.34+.3*a)); // light comes through where the wall is thin
        c+=thinC*pow(max(dot(-v,sun),0.),3.)*up*.42*glare;
        float veins=wL(P*vec2(.8,.42)+vec2(0.,time*.3)), net=wL(P*vec2(1.7,1.1)+9.), streak=0.,lace=0.,chop=0.,line=0.;   // each kind of foam is only worked out where it can show
        if(on>0.&&r<110.) streak=veins*smoothstep(.40,.72,a+.32*(1.-smoothstep(0.,60.,r)))*on*(1.-smoothstep(30.,110.,r))*.75;
        if(on>0.&&r<30.) lace=max(veins,net*.8)*on*(1.-smoothstep(4.,30.,r))*.95;
        float lip=smoothstep(.56,.72,u)*(1.-smoothstep(.76,.86,u))*(1.-smoothstep(8.,34.,r))*smoothstep(.15,.6,b*.6+net*.6+.25*(1.-smoothstep(0.,16.,r)));
        float white=(1.-smoothstep(-tube-7.,-tube+1.,r))*smoothstep(.08,.24,u)*(1.-smoothstep(.86,1.,u))*(.6+.5*max(b,net));
        float wash=(1.-smoothstep(-6.,8.,r))*smoothstep(.04,.2,u)*(1.-smoothstep(.2,.32,u))*max(smoothstep(.45,.7,a),net);
        if(up<1.&&dist<260.) chop=net*smoothstep(.60,.76,fbm(P*.11+time*.05))*(1.-up)*.5*(1.-smoothstep(90.,260.,dist));
        // Shallows, and small lines of surf that roll up the shore
        float bed=mix(shA,shB,clamp((d-zA)/240.,0.,1.))-w.x; if(u<=.2&&bed<46.){ float shal=1.-smoothstep(4.,46.,bed); c=mix(c,mix(thinC,faceC,.35)*.8,shal*.7);
        float roll=fract(bed*.075+time*.085+vn(vec2(d*.045,3.))*.9); line=smoothstep(.0,.05,roll)*smoothstep(.34,.08,roll)*smoothstep(38.,20.,bed)*smoothstep(.2,.5,vn(vec2(d*.09,floor(bed*.075+time*.085)))+.15);
        line=max(line*max(net,smoothstep(.3,.02,roll)),smoothstep(3.5+a*4.,1.,bed)*.9); }
        float f=clamp(streak+lace+lip+white+wash+chop+line,0.,1.);
        vec3 fo=foamC*(.80+.26*b); fo=mix(fo,thinC*1.1,night*.45+.25*step(.45,u)*step(u,.735)*(1.-night*.45)); c=wC(c,N,v,dist,f,fo);
        c*=mix(1.,.72,step(back,0.)*step(.5,u)*(1.-f));
        c=mix(c,fogC,smoothstep(near,far,dist)); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  // Rows sit close together near the surfer and spread out further away.
  const ROWS = 130, offs = [...Array(ROWS)].map((_, i) => { const t = i / (ROWS - 1) * 2 - 0.62; return t < 0 ? -46 * Math.pow(-t / 0.62, 1.5) : 300 * Math.pow(t / 1.38, 2.1) + 34 * t; });
  const wg = new T.BufferGeometry(), wp = new Float32Array(ROWS * M * 3), wn = new Float32Array(ROWS * M * 3), ws = new Float32Array(ROWS * M * 2), wi = [];
  for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < M - 1; c++) { const a = r * M + c, b = a + M; wi.push(a, b, a + 1, b, b + 1, a + 1); }
  wg.setAttribute('position', new T.BufferAttribute(wp, 3)); wg.setAttribute('normal', new T.BufferAttribute(wn, 3)); wg.setAttribute('st', new T.BufferAttribute(ws, 2)); Kit.live(...Object.values(wg.attributes)); wg.setIndex(wi);
  const wave = new T.Mesh(wg, waterMat); wave.frustumCulled = false; A.sky.renderOrder = 2;   // the open sea, then the sky, come last: most of both is hidden, and hidden parts cost nothing
  scene.add(wave);
  function shapeWave(d0) {
    const base = Math.max(d0 - 2, F - 30); wave.position.z = -base; let k = 0;
    for (let r = 0; r < ROWS; r++) { const d = base + offs[r], [a, b, t] = mix(d - F, d), h = size(d), hx = lerp(1, h, 0.5); let arc = 0, px = 0, py = 0;
      for (let c = 0; c < M; c++, k++) { const x = lerp(a[c * 2], b[c * 2], t) * hx, y = lerp(a[c * 2 + 1], b[c * 2 + 1], t) * h; if (c) arc += Math.hypot(x - px, y - py); px = x; py = y; wp[k * 3] = x; wp[k * 3 + 1] = y; wp[k * 3 + 2] = -(d - base); ws[k * 2] = c / (M - 1); ws[k * 2 + 1] = arc - 64; } }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < M; c++) {
      const i = (r * M + c) * 3, l = (r * M + Math.max(0, c - 1)) * 3, q = (r * M + Math.min(M - 1, c + 1)) * 3, o = (Math.max(0, r - 1) * M + c) * 3, e = (Math.min(ROWS - 1, r + 1) * M + c) * 3;
      const ax = wp[q] - wp[l], ay = wp[q + 1] - wp[l + 1], bx = wp[e] - wp[o], by = wp[e + 1] - wp[o + 1], bz = wp[e + 2] - wp[o + 2]; let nx = by * 0 - bz * ay, ny = bz * ax, nz = bx * ay - by * ax; const s = Math.hypot(nx, ny, nz) || 1; wn[i] = nx / s; wn[i + 1] = ny / s; wn[i + 2] = nz / s;
    }
    for (const a of ['position', 'normal', 'st']) wg.attributes[a].needsUpdate = true;
  }
  function seaLine(d) { waterU.shA.value = bay(d); waterU.shB.value = bay(d + 240); waterU.zA.value = d; }
  const seaG = new T.PlaneGeometry(3000, 3000, 1, 1); seaG.rotateX(-Math.PI / 2); seaG.setAttribute('st', new T.BufferAttribute(new Float32Array(8).fill(0), 2)); const sea = new T.Mesh(seaG, waterMat); sea.position.y = -0.35; sea.renderOrder = 1; sea.frustumCulled = false; scene.add(sea);

  // Whitewater: soft rolling billows behind the curl
  const B = 210, ball = new T.SphereGeometry(1, 14, 10), foamMat = new T.MeshLambertMaterial({ color: '#fff', emissive: '#9fd8e0', emissiveIntensity: 0.25 }), cloud = new T.InstancedMesh(ball, foamMat, B), dm = new T.Object3D(); cloud.frustumCulled = false; Kit.live(cloud.instanceMatrix); scene.add(cloud);
  const bits = [...Array(B)].map((_, i) => { const k = Math.pow(Math.random(), 1.4); return { b: k * 52, x: -2 + Math.random() * 11, r: 0.35 + Math.random() * 0.95, h: Math.random(), p: Math.random() * TAU, v: 1.5 + Math.random() * 2, edge: i < 60 }; });
  function whitewater(time) {
    bits.forEach((q, i) => { const w = time * q.v, d = F - tube - 2 - (q.edge ? q.b * 0.1 : q.b) + Math.sin(w + q.p) * 0.7, t = q.x / 9, top = 2.5 * Math.sqrt(Math.max(0.05, 1 - Math.pow((q.x - 2) / 7.4, 2))) + (q.edge ? 1.6 * q.h : 0); dm.position.set(q.x + Math.sin(w * 0.8 + q.p) * 0.5, top * (0.72 + 0.32 * q.h) + Math.abs(Math.sin(w + q.p)) * 0.5 - t * 0.2, -d); dm.scale.setScalar(q.r * (0.9 + 0.2 * Math.sin(w * 1.6))); dm.updateMatrix(); cloud.setMatrixAt(i, dm.matrix); }); cloud.instanceMatrix.needsUpdate = true;
  }

  // ---------- the coast on the right ----------
  const solid = Forge.solid, landMat = Kit.meadow(new T.MeshLambertMaterial({ vertexColors: true }), 1), COAST = 160, tone = new T.Color(), n2 = Kit.noise;
  const shore = d => bay(d) + 14 * (n2(d * 0.013, 5) - 0.5);
  function hills(x, d) {
    const u = x - shore(d), q = spot(d); if (u < 0) return Math.max(-3, u * 0.16); const t = Math.max(0, u - q.beach), wide = smooth(0, 120, t);
    return 0.05 + Math.min(u, q.beach) * 0.065 + q.cliff * (0.75 + 0.5 * n2(d * 0.03, 9)) * smooth(0, 7 + 5 * n2(d * 0.08, 2), t) + q.hill * (0.55 + 0.9 * n2(d * 0.0034, 17)) * wide * (0.35 + 1.3 * n2(x * 0.013 + 7, d * 0.0105)) + smooth(2, 26, t) * (3.6 * n2(x * 0.055, d * 0.055) + 1.1 * n2(x * 0.17, d * 0.17));
  }
  function shade(x, d, c, o) { // sand, then rock where it is steep and green where it is not
    const q = spot(d), t = c - q.beach, st = Math.abs(hills(x + 1.5, d) - hills(x - 1.5, d)) / 3, g = smooth(-3, 5, t + 5 * (n2(x * 0.12, d * 0.12) - 0.5)), k = smooth(0.75, 1.25, st + 0.3 * n2(x * 0.2, d * 0.2)), m = n2(x * 0.05 + 3, d * 0.05), wet = 1 - smooth(0.5, 5, c), l = 0.85 + 0.3 * n2(x * 0.4, hills(x, d) * 0.8);
    const D = q.dark, W = q.cold, up = W * smooth(26, 60, hills(x, d) + 16 * m) * (1 - k * 0.7), sand = [lerp(0.93, 0.16, D) - 0.3 * wet * (1 - D), lerp(0.76, 0.15, D) - 0.27 * wet * (1 - D), lerp(0.48, 0.17, D) - 0.2 * wet * (1 - D)], grass = [lerp(lerp(0.09, 0.3, m), 0.16, W), lerp(lerp(0.33, 0.5, m), 0.27, W), lerp(0.13, 0.2, W)], rock = [lerp(lerp(0.4, 0.17, D), 0.32, W) * l, lerp(lerp(0.29, 0.13, D), 0.34, W) * l, lerp(lerp(0.22, 0.14, D), 0.38, W) * l];
    if (D > 0.9 && W < 0.1) { const v = Math.abs(n2(x * 0.016 + 3, d * 0.024) - 0.5), hot = (1 - smooth(0.012, 0.03, v)) * smooth(4, 18, t); if (hot > 0.02) { for (let i = 0; i < 3; i++) o[i] = lerp(rock[i], [3.2, 0.62, 0.06][i], hot); return; } for (let i = 0; i < 3; i++) grass[i] = lerp(grass[i], rock[i] * 1.1, smooth(0.35, 0.6, m)); }
    if (up > 0) for (let i = 0; i < 3; i++) { grass[i] = lerp(grass[i], [0.86, 0.91, 0.98][i], up); rock[i] = lerp(rock[i], [0.8, 0.86, 0.95][i], up * 0.6); } for (let i = 0; i < 3; i++) o[i] = lerp(lerp(sand[i], grass[i], g), rock[i], Math.max(k * g, q.cliff > 8 && c < 4 ? 1 - wet * 0.4 : 0));
  }
  const MANY = { palm: 40, palmtall: 18, jungle: 78, fern: 30, hut: 3, tower: 2, parasol: 18, villa: 12, hotel: 5, lighthouse: 1, stack: 6, reef: 40, sail: 3, fisher: 2, pier: 14, pavilion: 1, spruce: 60, chalet: 5, rocka: 26, snag: 14 };
  const BRIGHT = ['#ff5a7a', '#ffd61f', '#4cc3ff', '#8ee08a', '#ff9a3c', '#b79bff'], WALLS = ['#fff4e0', '#ffd9b8', '#bfe8e4', '#ffe58a', '#ffc4c9', '#ffffff'];
  const ice = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, flatShading: true, emissive: '#2f7fa8', emissiveIntensity: 0.35 }), chunk = (r, x, y, z, sy, c) => { const g = new T.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 0.78 + 0.44 * Kit.noise(p.getX(i) * 1.7 + x, p.getZ(i) * 1.7 + p.getY(i)); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sy, p.getZ(i) * f); } g.computeVertexNormals(); return [g, c, Kit.at(x, y, z)]; };
  const BERG = Kit.merge([chunk(3.4, 0, 1.4, 0, 1.5, '#eefaff'), chunk(2.4, 2.8, 0.8, 1.4, 1, '#cdeefb'), chunk(1.8, -2.6, 0.4, 1, 0.9, '#ddf5ff')]);
  function makeCoast() {
    const g = new T.Group(), P = {}, ground = Kit.strip({ len: COAST, cols: [-14, -3, 0, 2, 5, 9, 14, 20, 26, 31, 35, 40, 47, 58, 74, 96, 124, 160, 205, 260, 330], rows: 26, mat: landMat, centre: shore, base: () => 0, height: hills, uv: { x: 9, d: 9 }, color: shade });
    g.add(ground.mesh); for (const k in MANY) { P[k] = Forge.props(k, null, MANY[k]); g.add(P[k].mesh); } P.berg = Kit.props(BERG, ice, 7); g.add(P.berg.mesh); scene.add(g); return { g, P, ground };
  }
  // Builds one stretch in small steps, so that a new one never holds up a frame. It stays hidden until it is ready.
  function* build(c, i) {
    const r = rng(seed * 17 + (i + 5) * 771), P = c.P, d0 = i * COAST, s = SPOTS[spotAt(d0 + COAST / 2)], q = s.kind; c.g.visible = false; c.g.position.set(0, 0, -d0); for (let k = 0; k < 27; k += 3) { c.ground.part(i, k, Math.min(26, k + 2)); yield; } for (const k in P) P[k].clear();
    // back: metres behind the end of the beach, or from the waterline when 'wet'
    const put = (k, n, lo, hi, size, wet, col) => { for (let j = 0; j < n; j++) { const d = d0 + r() * COAST, f = r(), x = shore(d) + (wet ? 0 : spot(d).beach) + lerp(lo, hi, f * f); if (Math.abs(d - pierAt(d)) < 9 && x < shore(d) + 30) continue; P[k].put(x, wet === 'sea' ? -0.3 : hills(x, d) - 0.12, d0 - d, r() * 6, size * (0.75 + r() * 0.6), col ? col[Math.floor(r() * 6)] : tone.setScalar(0.84 + r() * 0.28)); } };
    const row = (k, n, lo, hi, size, col) => { for (let j = 0; j < n; j++) { const d = d0 + (j + 0.25 + r() * 0.5) * COAST / n, x = shore(d) + spot(d).beach + lerp(lo, hi, r()); if (Math.abs(d - pierAt(d)) < 11 && k !== 'hotel') continue; P[k].put(x, Math.min(hills(x, d), hills(x - 3, d), hills(x + 3, d)) - 0.1, d0 - d, (r() - 0.5) * 0.3, size, col ? col[Math.floor(r() * 6)] : '#fff'); } };
    const out = (k, n, lo, hi, size, col) => { for (let j = 0; j < n; j++) { const d = d0 + (j + 0.2 + r() * 0.6) * COAST / n; P[k].put(lerp(lo, hi, r()), -0.25, d0 - d, r() * 6, size * (0.8 + r() * 0.5), col ? col[Math.floor(r() * 6)] : tone.setScalar(0.85 + r() * 0.25)); } };
    if (q === 'palm') { put('palm', 26, -9, 30, 1); put('palmtall', 9, -4, 30, 1); put('jungle', 40, 18, 150, 1.8); put('fern', 18, 0, 26, 1.1); row('hut', 2, -7, -2, 1.1, BRIGHT); row('tower', 1, -17, -14, 1.05); put('parasol', 12, 9, 20, 1.1, true, BRIGHT); row('villa', 2, 14, 34, 1, WALLS); out('sail', 1, 46, 62, 1, BRIGHT); }
    if (q === 'point') { put('jungle', 48, 12, 130, 1.6); put('palm', 8, 9, 40, 1); put('fern', 14, 8, 30, 1.2); put('reef', 26, -7, 5, 1.7, 'sea'); out('stack', 2, 44, 50, 0.9); if (i % 7 === 3) { const d = d0 + 80, x = shore(d) + 18; P.lighthouse.put(x, hills(x, d) - 0.4, -80, 0, 1.5); } }
    if (q === 'town') { row('hotel', 4, 34, 48, 1, WALLS); row('villa', 9, 6, 18, 1, WALLS); put('palmtall', 16, -5, 3, 0.9); put('jungle', 22, 40, 150, 1.1); put('parasol', 17, 8, 26, 1.1, true, BRIGHT); row('tower', 2, -23, -19, 1.05); out('sail', 2, 42, 66, 0.9, BRIGHT); out('fisher', 1, 40, 60, 1); }
    if (q === 'reef') { put('reef', 30, -34, 4, 1.3, 'sea'); put('palm', 22, -5, 26, 1); put('jungle', 48, 10, 150, 1.8); put('fern', 14, 0, 20, 1.1); out('stack', 1, 54, 66, 0.8); row('hut', 1, -3, 1, 1.1, BRIGHT); }
    if (q === 'cliff') { put('reef', 34, -9, 3, 2, 'sea'); out('stack', 5, 44, 56, 1.5); put('jungle', 48, 14, 140, 1.6); put('fern', 16, 12, 36, 1.3); }
    if (q === 'jungle') { put('jungle', 78, 2, 150, 1.8); put('palm', 24, -6, 14, 1.1); put('palmtall', 14, 0, 50, 1.1); put('fern', 28, -2, 18, 1.3); row('hut', 2, -3, 3, 1, BRIGHT); out('fisher', 1, 40, 58, 1); out('reef', 5, 50, 74, 1.2); }
    if (q === 'fire') { put('rocka', 24, -4, 60, 1.1, false, ['#5a4a52', '#6a5250', '#4a4450', '#5a4a4a', '#70565a', '#4c4650']); put('reef', 26, -8, 3, 1.6, 'sea'); put('snag', 10, 6, 60, 1); put('palm', 7, 0, 20, 0.9); put('jungle', 12, 30, 130, 1.3); out('stack', 3, 46, 60, 1.1); }
    if (q === 'fjord') { put('spruce', 58, 3, 110, 1.15); put('rocka', 12, -4, 14, 1); row('chalet', i % 3 ? 1 : 4, 3, 12, 0.9); for (let j = 0; j < 6; j++) P.berg.put(lerp(36, 62, r()), -0.4, -(j + r()) * COAST / 6, r() * 6, 0.35 + r() * 1.1); put('reef', 14, -7, 2, 1.5, 'sea'); }
    if (q === 'night') { put('palm', 24, -7, 26, 1); put('palmtall', 10, -2, 30, 1); put('jungle', 44, 12, 150, 1.7); put('fern', 14, 0, 20, 1.1); row('hut', 3, -6, 1, 1.1, BRIGHT); put('reef', 20, -28, 2, 1.2, 'sea'); out('sail', 2, 44, 66, 1, BRIGHT); }
    if (q === 'giant') { put('reef', 34, -9, 3, 2.4, 'sea'); out('stack', 7, 46, 62, 2); put('jungle', 34, 14, 140, 1.5); put('fern', 16, 12, 36, 1.3); if (i % 8 === 2) { const d = d0 + 80, x = shore(d) + 20; P.lighthouse.put(x, hills(x, d) - 0.4, -80, 0, 1.6); } }
    const pd = pierAt(d0 + COAST / 2); if (pd >= d0 && pd < d0 + COAST) { P.pavilion.put(PIER + 4.5, 0, d0 - pd); for (let x = PIER + 13; x < shore(pd) + 20; x += 8) P.pier.put(x, 0, d0 - pd); }
    for (const k in P) { const m = P[k].mesh; P[k].done(); m.visible = m.count > 0; m.boundingSphere = null; m.frustumCulled = true; } c.g.visible = true;
  }
  const jobs = []; let here = 0;
  function fillCoast(c, i) { const j = jobs.findIndex(q => q.c === c); if (j >= 0) jobs.splice(j, 1); const job = build(c, i); if (i * COAST - here > 380) jobs.push({ c, job }); else while (!job.next().done); }   // straight away if it is close enough to be seen clearly
  const buildCoast = () => { if (jobs.length && jobs[0].job.next().done) jobs.shift(); };
  let seed = 1; const coast = Kit.stream({ len: COAST, behind: 1, ahead: 4, make: makeCoast, fill: fillCoast });
  const br = rng(21), hs = [...Array(24)].map(() => br()), far = Kit.backdrop(scene, A, { radius: 1100, base: -30, height: 260, n: 360, color: 'land', haze: 0.55, ridge: a => { const f = a / TAU * 24, i = Math.floor(f), side = smooth(0.15, 0.5, a) * (1 - smooth(2.6, 3.4, a)); return 0.02 + side * lerp(hs[i % 24], hs[(i + 1) % 24], smooth(0, 1, f - i)); } });

  // ---------- things in the water ----------
  const fins = Kit.props(Kit.merge([[new T.ConeGeometry(0.42, 1.15, 4, 1).scale(0.22, 1, 1).rotateY(0), '#33465e', Kit.at(0, 0.5, 0.1, -0.35, 0, 0)], [new T.SphereGeometry(1, 10, 7).scale(0.42, 0.3, 1.7), '#4a6078', Kit.at(0, -0.12, 0)], [new T.ConeGeometry(0.3, 0.7, 4, 1).scale(0.2, 1, 1), '#33465e', Kit.at(0, 0.25, 1.75, 0.5, 0, 0)]]), new T.MeshLambertMaterial({ vertexColors: true }), 10), bergs = Kit.props(BERG, ice, 14), buoys = Forge.props('buoy', null, 14), paddlers = Forge.props('paddler', null, 14), gulls = Forge.props('gull', null, 14), dolphins = Forge.props('dolphin', null, 6), rocks = Forge.props('reef', null, 24), stars = Forge.props('star', new T.MeshLambertMaterial({ color: '#ffd61f', emissive: '#a86a00' }), 60);
  const FLOAT = [buoys, paddlers, gulls, dolphins, rocks, stars, fins, bergs]; for (const p of FLOAT) { p.mesh.setColorAt(0, new T.Color()); Kit.live(p.mesh.instanceMatrix, p.mesh.instanceColor); scene.add(p.mesh); }
  let things = [], nextD = 0, rockD = 0;
  function spawn(G) {
    while (nextD < G.d + 260) {
      const hard = trek.t(nextD), q = Math.random(); nextD += lerp(50, 24, hard) * (0.8 + Math.random() * 0.5); if (nextD > trek.len - 20) { nextD = 1e9; break; }
      if (q < lerp(0.5, 0.28, hard) || nextD < G.from0 + 190) { // a line of stars that rises to the lip, to show the way up
        const base = 0.15 + Math.random() * 0.25, high = 0.8 + Math.random() * 0.35; for (let i = 0; i < 6; i++) things.push({ k: 'star', d: nextD + i * 2.6, s: lerp(base, high, i / 5) }); nextD += 16;
      } else if (hard > 0.15 && Math.random() < 0.1 + hard * 0.28) things.push({ k: 'shark', d: nextD, s: 0.5, ry: Math.random() * 6 });
      else { const two = Math.random() < hard * 0.5; const s = 0.16 + Math.random() * 0.62; things.push({ k: Math.random() < 0.55 ? 'buoy' : 'paddler', d: nextD, s, ry: Math.random() * 6 }); if (two) things.push({ k: 'buoy', d: nextD + 4, s: s > 0.45 ? s - 0.4 : s + 0.4, ry: 0 }); }
    }
    while (rockD < G.d + 260) { rockD += 9 + Math.random() * 22; const kind = SPOTS[spotAt(rockD)].kind; if (/reef|point|cliff|fire|fjord|night|giant/.test(kind)) things.push({ k: kind === 'fjord' ? 'ice' : 'rock', d: rockD, s: -0.55 - Math.random() * 2.6, ry: Math.random() * 6 }); }   // out on the flat
    things = things.filter(o => o.d > G.d - 14 && !o.gone);
  }
  // Still water moves up a passing wave, so floating things climb the face as you reach them.
  const liftS = (o, G) => o.k === 'star' || o.k === 'rock' || o.k === 'ice' ? o.s : o.k === 'shark' ? 0.48 + 0.36 * Math.sin((G.time || 0) * 1.25 + o.ry) : clamp(o.s - clamp((o.d - G.d) / 90, 0, 1) * 0.3, 0.02, 1);

  // ---------- the surfer ----------
  const root = new T.Group(), trickG = new T.Group(), man = new T.Group(); root.add(trickG); scene.add(root);
  Forge.mesh('board', '#fff8ea', trickG);
  trickG.add(man); const R = Forge.rider(man, { top: '#1d2f6f', legs: '#ff5a7a', skin: '#d99a6c', hat: '#ffcf5a', shoe: '#d99a6c', shorts: true, sleeves: true, head: 'hair', own: ['top', 'legs', 'skin', 'hat'] });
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
  function reset(G, title, from = 0) {
    seed = title ? 3 : Live.seed(); F = from; tube = 9; swell = 1; wake.length = 0; things = []; nextD = rockD = from + 70; G.from0 = from;
    Object.assign(G, { d: title ? 15 : from + 26, s: title ? 0.42 : 0.62, v: title ? 0 : spot(from).fast + 4.2, phi: 0, steer: 0, tuck: 0, lean: 0, grounded: true, hgt: 0, vy: 0, airT: 0, spin: 0, flip: 0, latchX: false, latchY: false, squash: 0, down: 0, safe: 0, tumble: 0, score: 0, flow: 0, flowT: 0, mult: 1, tubeT: 0, inTube: false, longTube: 0, best: 0, bestName: '', time: 0, peak: 0, topS: 0, lowS: 1, moves: 0, stars: 0, chain: 0, chainT: 0, sect: 0, spot: 0, gap: 30, set: 0, sets: Math.max(0, Math.ceil((from - 500) / 800)), px: 0, py: 0 });
    here = Infinity; coast.reset(G.d); A.reset(); if (!title) spawn(G);
  }
  function move(api, n, name, cls, flow = 1) { const G = api.G, p = Math.round(n * G.mult * (G.set > 0 ? 2 : 1)); G.score += p; G.moves++; api.say(`${name} +${p.toLocaleString()}`, cls); if (p > G.best) { G.best = p; G.bestName = name; } G.flow = Math.min(9, G.flow + flow); G.flowT = 5; const m = 1 + Math.floor(G.flow / 1.5); if (m > G.mult) S.tone(74 + m * 2, { vol: 0.12, t: 0.05 }); G.mult = m; }
  function wipe(api, why) {
    const G = api.G; if (G.down > 0 || G.safe > 0 || G.won > 0) return; Object.assign(G, { down: 1.9, tumble: 1, shake: 1, flow: 0, mult: 1, inTube: false, tubeT: 0, spin: 0, flip: 0, grounded: true, hgt: 0 }); api.say(why, 'bad'); api.buzz(100); face(G.s, G.d, pt); fx.burst(pt.x, pt.y, pt.z, 90, 9, 0.9, A.now.foam, 12);
    S.hiss({ len: 1.2, vol: 0.5, f: 600, type: 'lowpass' }); S.tone(0, { hz: 120, to: 32, len: 0.5, vol: 0.5, type: 'sine' });
    if (!api.hurt('Out of boards') && G.lives > 1) api.say(`${G.lives} boards left`);
  }
  const stats = G => [['Distance', Math.round(G.d).toLocaleString() + ' m'], ['Longest barrel', G.longTube ? G.longTube.toFixed(1) + ' s' : 'None yet'], ['Moves', G.moves], ['Best move', G.best ? `${G.bestName}, ${G.best.toLocaleString()}` : 'None yet']];
  function land(api) {
    const G = api.G, s = Math.round(Math.abs(G.spin) / TAU), f = Math.round(Math.abs(G.flip) / TAU), off = Math.max(Math.abs(Math.abs(G.spin) - s * TAU), Math.abs(Math.abs(G.flip) - f * TAU)); G.grounded = true; G.hgt = 0; const back = G.flip > 0; G.spin = G.flip = 0; G.phi = -0.55; G.squash = 1; G.peak = -0.55;
    face(G.s, G.d, pt); fx.burst(pt.x, pt.y, pt.z, 26, 5, 0.5, A.now.foam, 11); S.hiss({ len: 0.35, vol: 0.35, f: 1200, type: 'bandpass' }); if (off > 1.05) { wipe(api, 'Bad landing'); return; }
    if (s || f) { const names = []; if (f) names.push((f > 1 ? 'double ' : '') + (back ? 'backflip' : 'frontflip')); if (s) names.push(String(s * 360)); const t = names.join(' '); move(api, (s * 420 + f * 560) * (s + f > 1 ? 1.5 : 1), t[0].toUpperCase() + t.slice(1), 'big', 2); [0, 4, 7, 12].forEach((n, i) => S.tone(74 + n, { t: i * 0.06, len: 0.35, vol: 0.15 })); G.v += 2; }
    else if (G.airT > 0.55) move(api, 180, 'Air', '', 1);
  }
  function step(dt, api) {
    const { G, I } = api, ix = I.x, iy = I.y, pd = G.d; I.taps.length = 0; G.time += dt; G.safe = Math.max(0, G.safe - dt); G.squash = Math.max(0, G.squash - dt * 2.6); G.flowT -= dt; if (G.flowT <= 0 && G.flow > 0) { G.flow = Math.max(0, G.flow - dt * 1.4); G.mult = 1 + Math.floor(G.flow / 1.5); } G.chainT -= dt; if (G.chainT <= 0) G.chain = 0;
    // The curl: faster with distance, in surges, and the barrel opens and closes
    const sect = Math.sin(G.time * 0.42 + seed); const c = spot(F).fast * (1 + 0.09 * Math.sin(G.time * 0.63)); F += c * dt * (G.down > 0 ? 0.55 : 1); F = Math.max(F, G.d - 78); tube = (8.5 + 4.5 * sect) * spot(F).tube; { const k = spotAt(G.d); if (k !== G.spot) { G.spot = k; } } G.set = Math.max(0, G.set - dt); swell = damp(swell, 1 + 0.16 * trek.t(G.d) + (G.set > 0 ? 0.42 : 0), 0.7, dt);
    if (G.d > 500 + G.sets * 800 && !(G.won > 0)) { G.sets++; G.set = 14; api.say('Big set: double points', 'hint'); [50, 57, 62].forEach((n, i) => S.tone(n, { t: i * 0.12, len: 0.9, vol: 0.2 })); }
    if (G.down > 0) {
      G.down -= dt; G.tumble = Math.max(0, G.tumble - dt / 1.9); G.v = damp(G.v, 9, 3, dt); G.d += G.v * dt; G.s = damp(G.s, 0.2, 1.5, dt); if (Math.random() < 0.5) { face(G.s, G.d, pt); fx.burst(pt.x, pt.y, pt.z, 2, 6, 0.8, A.now.foam, 11); }
      if (G.down <= 0) { Object.assign(G, { safe: 2.2, tumble: 0, v: c + 3, s: 0.55, phi: 0, d: Math.max(G.d, F + 28) }); things = things.filter(o => o.d > G.d + 22 || o.d < G.d - 5); }
      return;
    }
    const r = G.d - F, steepness = (0.2 + 0.8 * (1 - smooth(24, 74, r))) * (1 - 0.42 * soft(G.d) * smooth(14, 38, r)), climb = (size(G.d + 1) - size(G.d - 1)) * 1.5 * Math.max(0, G.s);
    G.steer = damp(G.steer, G.grounded ? ix : 0, 10, dt); G.tuck = damp(G.tuck, G.grounded ? Math.max(0, iy) : 0.4, 8, dt);
    if (G.grounded) {
      const want = -G.steer * (1.12 - 0.35 * G.tuck); const before = G.phi; G.phi = damp(G.phi, want, lerp(5.2, 3.8, clamp(G.v / 26, 0, 1)), dt); G.lean = damp(G.lean, clamp((G.phi - before) / dt * 0.16, -1, 1), 9, dt);
      const slope = smooth(0, 0.35, G.s) * steepness; let acc = TUNE.push * steepness * lerp(0.35, 1, smooth(0.02, 0.4, G.s)) * (1 - smooth(0, 1.3, -G.s)) * lerp(1, 0.86, smooth(0.8, 1, G.s)) - Math.sin(G.phi) * 9.5 * slope - climb * 9.5 - TUNE.drag * G.v * G.v * lerp(1, 0.86, G.tuck) - Math.abs(G.phi - before) / dt * 0.55; if (iy < -0.2) acc += iy * 13; G.v = clamp(G.v + acc * dt, lerp(5, 7, smooth(-1, 0, G.s)), 34);
      const vs = Math.sin(G.phi) * G.v / tall(G.d); G.s += vs * dt; G.d += Math.cos(G.phi) * G.v * dt; const inside = r < 0 && r > -tube;
      // Turning points: off the top and off the bottom
      if (Math.sign(G.phi) !== Math.sign(G.peak) && Math.abs(G.phi) > 0.3) { if (G.peak > 0.62 && G.topS > 0.66 && G.v > 13 && !inside) { move(api, G.topS > 0.86 ? 220 : 130, G.topS > 0.86 ? 'Off the lip' : 'Cutback'); face(G.s, G.d, pt); fx.burst(pt.x, pt.y, pt.z, 22, 6, 0.5, A.now.foam, 10); S.hiss({ len: 0.3, vol: 0.28, f: 2200, type: 'bandpass' }); } else if (G.peak < -0.62 && G.lowS < 0.3 && G.v > 15 && !inside) { G.score += 40 * G.mult; G.flowT = Math.max(G.flowT, 3); G.v += 1.4; } G.peak = G.phi; G.topS = 0; G.lowS = 1; }
      if (Math.abs(G.phi) > Math.abs(G.peak)) G.peak = G.phi; G.topS = Math.max(G.topS, G.s); G.lowS = Math.min(G.lowS, G.s);
      const hop = I.take(), lipUp = Math.sin(G.phi) * G.v;
      if (!inside && (G.s >= 1 && lipUp > 6.5 || hop)) { const top = G.s > 0.82; G.grounded = false; G.airT = 0; G.vy = top ? clamp(lipUp * 0.72, 0, 11) + (hop ? 3 : 1.5) : 5.4; G.big = top && G.vy > 6; G.hgt = 0.02; G.latchX = Math.abs(ix) > 0.2; G.latchY = Math.abs(iy) > 0.2; S.tone(0, { hz: 240, to: 540, len: 0.2, vol: 0.13, type: 'sine' }); face(Math.min(1, G.s), G.d, pt); fx.burst(pt.x, pt.y, pt.z, 24, 6, 0.45, A.now.foam, 10); if (G.big && !G.tip) { G.tip = true; api.say(Kit.coarse ? 'Push the stick to spin or flip, let go to land' : 'Arrows spin and flip, let go to land', 'hint'); } }
      if (G.s > 1) { G.s = 1; if (G.grounded) { G.phi = Math.min(G.phi, 0.1); G.v -= 6 * dt; } }
      if (G.s < -1) { // far out in front: the pier, and in the end the beach
        face(G.s, G.d, pt); if (pt.x > PIER && Math.abs(G.d - pierAt(G.d)) < 3.6) { wipe(api, 'Into the pier'); G.s = 0; return; } if (pt.x > shore(G.d) - 3) { wipe(api, SPOTS[G.spot].cliff > 8 ? 'On the rocks' : 'Washed up on the beach'); G.s = 0; return; }
      }
    } else {
      G.airT += dt; G.vy -= TUNE.gravity * dt; G.hgt += G.vy * dt; G.d += G.v * 0.96 * dt; G.s = damp(G.s, 0.72, 1.3, dt);
      if (G.big) { if (Math.abs(ix) < 0.2) G.latchX = false; if (Math.abs(iy) < 0.2) G.latchY = false; const turn = (val, inp) => Math.abs(inp) > 0.2 ? val + inp * 7.6 * dt : val + clamp(Math.round(val / TAU) * TAU - val, -9 * dt, 9 * dt); G.spin = turn(G.spin, G.latchX ? 0 : ix); G.flip = turn(G.flip, G.latchY ? 0 : -iy); }
      if (G.hgt <= 0) land(api); if (G.down > 0) return;
    }
    // Inside the barrel, or caught by it
    const q = G.d - F; G.gap = q; const was = G.inTube; G.inTube = q < 0 && q > -tube && G.grounded && G.s > -0.45;
    if (G.safe <= 0) { if (q <= -tube) { wipe(api, was ? 'The barrel shut' : G.s < -0.45 ? 'Caught by the whitewater' : 'Caught by the curl'); return; } if (q < -0.5 && q > -tube) { if (G.s < 0.1 && G.s > -0.45) { wipe(api, 'Hit by the lip'); return; } if (G.s > 0.88) { wipe(api, 'Over the falls'); return; } } }
    if (G.inTube) { G.tubeT += dt; G.score += (180 + 160 * G.tubeT) * G.mult * (G.set > 0 ? 2 : 1) * dt; G.flowT = 4; if (!was) { api.say(G.longTube ? 'In the barrel' : 'In the barrel! Hold the middle', 'hint'); S.tone(62, { len: 0.8, vol: 0.12 }); } }
    else if (was) { if (G.tubeT > 0.5) { G.longTube = Math.max(G.longTube, G.tubeT); move(api, 250 + G.tubeT * 320, `${G.tubeT.toFixed(1)} s barrel`, 'big', 2); [0, 7, 12, 16].forEach((n, i) => S.tone(69 + n, { t: i * 0.07, len: 0.5, vol: 0.15 })); } G.tubeT = 0; }
    if (!G.inTube && q < 14 && q > 0 && G.grounded) G.score += 35 * G.mult * dt;
    G.score += (G.d - pd) * TUNE.scale;
    // Stars and things to miss
    spawn(G); for (const o of things) if (Math.abs(o.d - G.d) < 1.5) {
      const s = liftS(o, G), ds = Math.abs(G.s - s) * tall(G.d); if (o.k === 'star') { if (ds < 1.7 && G.hgt < 2.6 || (o.s > 0.8 && !G.grounded && Math.abs(o.d - G.d) < 1.2)) { o.gone = true; G.stars++; G.chain++; G.chainT = 2; const p = 25 * G.chain * G.mult; G.score += p; S.tone(76 + [0, 2, 4, 7, 9, 12][Math.min(5, G.chain - 1)], { vol: 0.13, len: 0.2 }); if (G.chain === 6) { move(api, 200, 'Full line'); G.chain = 0; } face(s, o.d, pt); fx.burst(pt.x, pt.y + 0.5, pt.z, 6, 3, 0.2, '#ffd61f', 4); } }
      else if (ds < (o.k === 'rock' || o.k === 'ice' ? 1.5 : 0.95) && G.hgt < 1.1 && Math.abs(o.d - G.d) < 1 && G.safe <= 0) { wipe(api, { buoy: 'Buoy', paddler: 'Paddler', rock: 'Hit the reef', ice: 'Hit the ice', shark: 'Shark!' }[o.k]); return; } else if (!o.near && o.d < G.d && ds < 2 && G.safe <= 0) { o.near = true; move(api, 60, 'Close call', '', 0.5); }
    }
    rail(G, dt, iy < -0.2 ? 0.5 : 0);
  }

  function rail(G, dt, extra) { // spray from the rail
    const edge = Math.abs(G.lean) + extra; if (G.grounded) { face(G.s, G.d - 0.6, pt); const n = edge * edge * 90 * dt, luck = Math.random(); for (let i = 0; i < Math.floor(n + luck); i++) fx.puff(pt.x + rnd(0.2), pt.y + 0.1, pt.z + rnd(0.3), rnd(1) - G.lean * 3 * (G.steer < 0 ? -1 : 1), 1.5 + Math.random() * (2 + edge * 5), 3 + Math.random() * 3, 0.06 + Math.random() * 0.14 * (0.6 + edge), 0.4 + Math.random() * 0.4, A.now.foam, 11); }
  }

  // The wake: a foam ribbon laid on the face, which the water carries upwards as it fades.
  const WK = 46, wake = [], kg = new T.BufferGeometry(), kp = new Float32Array(WK * 6), ka = new Float32Array(WK * 2), kd = new Float32Array(WK * 2).map((_, i) => i % 2 ? 1 : -1), ki = []; for (let i = 0; i < WK - 1; i++) { const a = i * 2; ki.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  kg.setAttribute('position', new T.BufferAttribute(kp, 3)); kg.setAttribute('al', new T.BufferAttribute(ka, 1)); kg.setAttribute('sd', new T.BufferAttribute(kd, 1)); Kit.live(kg.attributes.position, kg.attributes.al); kg.setIndex(ki);
  const wakeC = { value: A.now.foam }, trail = new T.Mesh(kg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { c: wakeC, noiseT },
    vertexShader: 'attribute float al,sd; varying float a,e; varying vec3 w; void main(){ a=al; e=sd; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 c; varying float a,e; varying vec3 w; ${NOISE} void main(){ float n=fbm(vec2(w.z*1.3+e*.8,e*1.9+w.z*.35)); float ed=abs(e)+(n-.5)*.7, m=fbm(vec2(w.z*3.3-e,e*4.6+w.z*.7)+3.); gl_FragColor=vec4(c*(.82+.25*m),min(.8,a*1.05)*smoothstep(.34,.60,n*.5+m*.6+a*.26-.25+.12*e*e)*(1.-smoothstep(.62,.95,ed))*smoothstep(2.,5.,length(cameraPosition-w)));
      #include <colorspace_fragment>
    }` })); trail.frustumCulled = false; scene.add(trail);
  function layWake(G, dt) {
    const on = G.grounded && G.down <= 0 && G.state === 'play', l = wake[wake.length - 1]; if (dt > 0) for (const q of wake) { q.t += dt; q.s += dt * 0.05; }
    if (on && (!l || Math.hypot((G.s - l.s) * tall(G.d), G.d - l.d) > 0.7)) wake.push({ s: G.s, d: G.d, t: 0, e: 0.85 + Math.abs(G.lean) * 0.5, on: 1 }); else if (!on && l && l.on) wake.push({ ...l, on: 0 }); while (wake.length > WK - 1) wake.shift();
    for (let i = 0; i < WK; i++) { const live = i < wake.length, q = live ? wake[i] : { s: G.s, d: G.d, t: 0, e: 0.4, on: on ? 1 : 0 }, w = 0.16 + Math.min(1.2, q.t) * 0.75; for (const k of [0, 1]) { face(clamp(q.s + (k ? w : -w) / FACE, -9, 1), q.d - 0.7, pt); kp.set([pt.x + 0.05, pt.y + 0.05, pt.z], (i * 2 + k) * 3); ka[i * 2 + k] = q.on * q.e * Math.pow(Math.max(0, 1 - q.t / 1.3), 1.4) * Math.min(1, i / 6); } }
    kg.attributes.position.needsUpdate = true; kg.attributes.al.needsUpdate = true;
  }

  // ---------- drawing ----------
  const p1 = V(), p2 = V(), X = V(), Y = V(), Z = V(), mat4 = new T.Matrix4(), qa = new T.Quaternion(), UP = V(0, 1, 0);
  function draw(dt, clock, api) {
    const G = api.G, C = api.camera, title = G.state === 'title', over = G.state === 'over'; if (title) { F = 0; G.d = 15 + (calm ? 0 : Math.sin(clock * 0.5) * 0.8); G.s = 0.42; } if (over) F += 12 * dt * Math.max(0, 1 - G.overT / 3);
    here = G.d; coast.update(G.d); buildCoast(); A.set(G.d); foamMat.color.copy(A.now.foam); foamMat.emissive.copy(A.now.thin);
    Object.assign(waterU.time, { value: clock }); waterU.F.value = F; waterU.tube.value = tube; waterU.night.value = A.now.night; waterU.glare.value = A.now.glare; seaLine(G.d - 20); shapeWave(G.d); sea.position.z = -G.d; whitewater(clock); layWake(G, dt);
    // Lip spray and the splash where it lands
    if (dt > 0) { const n = title ? 1 : 3; for (let i = 0; i < n; i++) { const d = F + Math.random() * 13; point(lerp(0.6, 0.7, Math.random()), d, pt); fx.puff(pt.x, pt.y + 0.1, pt.z, -1 - Math.random() * 3, 1 + Math.random() * 2.5, 2, 0.14 + Math.random() * 0.3, 0.4 + Math.random() * 0.5, A.now.foam, 5, 1.6); const e = F - Math.random() * tube; fx.puff(4.6 + rnd(0.6), 0.3, -e, 1 + Math.random() * 4, 2 + Math.random() * 5, rnd(2), 0.3 + Math.random() * 0.6, 0.5 + Math.random() * 0.4, A.now.foam, 10, 1.2); } }
    // Surfer on the face: board follows the water, body stays closer to upright
    const s = clamp(G.s, -9, 1); face(s, G.d, pt); face(Math.min(1, s + 0.04), G.d, pa); face(s, G.d + 0.6, pb); const Tu = pa.sub(pt); if (Tu.lengthSq() < 1e-4) Tu.set(-1, 0.2, 0); Tu.normalize(); const Td = pb.sub(pt).normalize(); Y.crossVectors(Td, Tu).normalize(); const air = clamp(G.hgt / 1.4, 0, 1); Y.lerp(UP, air * 0.8).normalize();
    Z.copy(Td).multiplyScalar(Math.cos(G.phi)).addScaledVector(Tu, Math.sin(G.phi) * (1 - air * 0.6)).negate(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); mat4.makeBasis(X, Y, Z); qa.setFromRotationMatrix(mat4); root.quaternion.slerp(qa, 1 - Math.exp(-(dt || 0.016) * 16)); if (title) root.quaternion.copy(qa);
    root.position.copy(pt).addScaledVector(Y, 0.03); root.position.y += G.hgt; G.px = pt.x; G.py = pt.y + G.hgt; const lean = Math.acos(clamp(Y.y, -1, 1)); man.rotation.z = lean * lerp(0.5, 0.66, P.t) * Math.cos(G.phi) + G.lean * 0.25; man.rotation.x = -Math.sin(G.phi) * 0.25;
    const t = G.tumble; trickG.rotation.set(G.flip - t * 8, -G.spin + t * 6, 0, 'YXZ'); trickG.position.y = G.big && !G.grounded ? 0.3 : 0; root.visible = !over && !(G.safe > 0 && Math.floor(clock * 12) % 2); pose(G, dt, clock);
    // Floating things, birds and dolphins
    for (const p of FLOAT) p.clear();
    if (!title) for (const o of things) { const q = liftS(o, G); face(q, o.d, pa); if (o.k === 'star') { const high = Math.max(0, o.s - 1) * 6; stars.put(pa.x + 0.7, pa.y + 0.75 + high + Math.sin(clock * 3 + o.d) * 0.08, pa.z, clock * 3 + o.d, 0.9); } else if (o.k === 'rock') rocks.put(pa.x, -0.1, pa.z, o.ry || o.d, 1.15); else if (o.k === 'ice') bergs.put(pa.x, -0.3, pa.z, o.ry || o.d, 0.42); else if (o.k === 'shark') { const w = Math.cos((G.time || 0) * 1.25 + (o.ry || 0)); fins.put(pa.x + 0.2, pa.y + 0.12, pa.z, w > 0 ? 1.1 : -1.1, 1.15, '#fff', 0, -0.6 * smooth(0.2, 0.8, q)); if (dt > 0 && Math.random() < 0.35) fx.puff(pa.x, pa.y + 0.2, pa.z, rnd(0.8), 0.8, rnd(0.8), 0.2, 0.5, A.now.foam, 5); } else (o.k === 'buoy' ? buoys : paddlers).put(pa.x, pa.y + Math.sin(clock * 2 + o.d) * 0.05, pa.z, o.k === 'buoy' ? 0 : -Math.PI / 2, 1, '#fff', 0, o.k === 'buoy' ? -0.5 * smooth(0.2, 0.8, q) : 0); }
    for (let i = 0; i < 9; i++) { const a = clock * 0.35 + i * 0.7, d = G.d + 55 + (i % 3) * 26 + Math.sin(a) * 16; gulls.put(10 + (i % 4) * 7 + Math.cos(a) * 12, 13 + (i % 3) * 3 + Math.sin(a * 1.7), -d, Math.cos(a) > 0 ? 0.5 : -0.5, 1 + 0.2 * Math.sin(clock * 7 + i), '#fff', 0, Math.sin(clock * 6 + i) * 0.18); }
    for (let i = 0; i < 3; i++) { const cyc = (clock * 0.32 + i * 0.09) % 1.6, d = G.d + 34 + i * 4.5; if (cyc < 0.42) { const k = cyc / 0.42; dolphins.put(13 + i * 1.6, -0.6 + Math.sin(k * Math.PI) * 2.5, -(d + k * 6), 0, 1, '#fff', (0.5 - k) * 1.9); if (k < 0.08 && dt > 0) fx.burst(13 + i * 1.6, 0.1, -d, 2, 3, 0.4, A.now.foam, 10); } }
    for (const p of FLOAT) { p.done(); p.mesh.visible = p.mesh.count > 0; }
    // Camera: outside on the shoulder side, sliding in behind the surfer when the lip comes over
    const q = title ? 15 : G.gap, inside = 1 - smooth(5, 15, q), fast = clamp((G.v - 10) / 18, 0, 1), x = pt.x, y = pt.y + G.hgt;
    if (title) { const w = calm ? 0 : Math.sin(clock * 0.3) * 0.4, tall = C.tall; C.aim(p1.set(x + (tall ? 3.6 : 3.4), y + 0.3 + w * 0.3, -G.d - 4.6), p2.set(x + (tall ? 0.2 : 1.5), y + (tall ? 1.6 : 0.95), -G.d + 0.4), tall ? 66 : 56, dt, [99, 99, 99]); }
    else if (over) { const k = Math.min(1, G.overT / 2.5); C.aim(p1.set(x + 11 + k * 6, y + 3 + k * 5, -G.d - 8 + k * 6), p2.set(x - 1, 2.4, -G.d + 8), 62, dt, [2.5, 2.5, 2.5], 0, clock); }
    else { const tall = C.tall ? 0.45 : 1, bk = Math.min(lerp(6.6, 3.7, inside), Math.max(3, q + tube - 0.6)); point(0.735, G.d - bk, pa); const out = Math.max(x * lerp(1, 0.8, tall) + 3.1 * tall, q < 26 ? pa.x + 1.7 : -99); C.aim(p1.set(lerp(out, x * 0.8 + 1.5, inside), lerp(Math.max(y * 0.86 + 1.35, 1.5), Math.max(y + 0.55, 1.15), inside), -G.d + bk), p2.set(lerp(x * lerp(1, 0.8, tall) - 0.6 * tall, x + 0.9, inside), lerp(y + 0.9, y + 0.55, inside), -G.d - 9), lerp(62, inside > 0.5 ? 84 : 76, Math.max(inside, fast * fast) * (calm ? 0.3 : 1)), dt, [6, 7, 40], G.lean * 0.05, clock); }
    A.follow(C.cam, x + 4, 1, -G.d - 12, clock); far.position.copy(C.cam.position);
  }

  const S = Kit.sound({
    layers: { roar: ['lowpass', 220, 0.8, 0.05], wash: ['bandpass', 900, 0.5], carve: ['bandpass', 1300, 0.6] },
    music: { bpm: 112, swing: 0.12, chords: [[45, 52, 57, 61, 64], [50, 57, 62, 66, 69], [52, 59, 64, 68, 71], [50, 57, 62, 66, 69]], bass: 'x..x..x...x.x...', arp: '0.2.4.3.5.4.2.3.', lead: 'triangle', arpVol: 0.1, ring: 0.3, up: 12, kick: 'x.......x.x.....', snare: '....x.......x.x.', hat: 'x.xxx.xxx.xxx.xx', melody: { on: 'x..x..x.', notes: [73, 76, 81, 80, 76, 78, 81, 85] } }
  });
  // Shows the curl once it is close enough to matter
  function rear(G, cam) {
    if (G.inTube || G.down > 0 || !(G.gap < 46)) return false;
    cam.position.set(G.px + 2.6, G.py + 2.2, -G.d - 1); cam.lookAt(1.2, 2.4, -F + 4); return true;
  }
  const letters = {
    place: () => ({ s: 0.18 + Math.random() * 0.72 }), pos: (o, out) => { face(o.s, o.d, out); out.x += 0.75; out.y += 0.95; return out; },
    me: G => { face(clamp(G.s, -9, 1), G.d, pa); return { x: pa.x + 0.7, y: pa.y + G.hgt * 0.5 }; }, perk(G) { if (G.lives < 5) { G.lives++; return 'Extra board'; } G.score += 1500; return 'All boards left, +1,500'; }
  };
  const KINDS = ['star', 'buoy', 'paddler', 'rock', 'ice', 'shark'], r2 = v => Math.round(v * 100) / 100;
  const live = { // the wave and what floats on it, for people watching
    pack: () => ({ F: r2(F), tb: r2(tube), sw: Math.round(swell * 1000) / 1000, _th: things.filter(o => !o.gone).map(o => [KINDS.indexOf(o.k), r2(o.d), r2(o.s), r2(o.ry || 0)]) }),
    unpack(G, X) { const n = (v, lo, hi, d) => Number.isFinite(v) ? clamp(v, lo, hi) : d; F = n(X.F, -100, 60000, F); tube = n(X.tb, 1, 20, tube); swell = n(X.sw, 0.5, 2, swell); if (Array.isArray(X._th)) things = X._th.map(([k, d, s, ry]) => ({ k: KINDS[k] || 'star', d, s, ry: +ry || 0 })); },
    after(G, was, dt) { if (G.grounded && G.down <= 0) rail(G, dt, 0); if (G.down > 0 && !(was.down > 0) || G.grounded && !was.grounded) { face(clamp(G.s, -9, 1), G.d, pt); fx.burst(pt.x, pt.y, pt.z, G.down > 0 ? 90 : 26, G.down > 0 ? 9 : 5, 0.7, A.now.foam, 11); } }
  };
  const run = Kit.run({
    rear, rearEvery: 2, letters, live,
    id: 'surf', carry: { lead: 26, keys: 'flow flowT mult longTube moves stars' }, trek, stats, coast(G) { G.safe = 1; F = Math.min(F, G.d - 24); }, scene, fx, sound: S, reset, step, draw, meter: 'Curl', play: 'Paddle in', again: 'Surf again', action: 'Hop', pad: { up: 'Speed', down: 'Stall', mirror: true },
    blurb: 'The wave is breaking right behind you. Outrun the curl, launch off the lip, or slip inside the barrel for the big points. Every wipeout costs a board.',
    keys: [['← →', 'Carve up or down the face, or spin'], ['↑', 'Crouch for speed'], ['↓', 'Stall, to let the barrel catch you'], ['Space', 'Hop']], touch: 'Carve up or down the face with your left thumb. The buttons are for speed, stalling and a hop. In the air, push the stick to spin or flip.',
    intro: ['Carve left up the wave and launch off the top', 'Push the stick left to carve up and launch off the top'],
    hud: G => ({ mult: 'x' + G.mult * (G.set > 0 ? 2 : 1), hot: G.mult > 1 || G.set > 0, speed: G.v, right: Math.round(G.d).toLocaleString() + ' m', meter: G.inTube ? `${G.tubeT.toFixed(1)} s inside` : Math.max(0, Math.round(G.gap || 0)) + ' m', fill: (G.gap + 10) / 70, near: G.gap < 7 && !G.inTube }),
    hear: (s, G) => { const on = G.state === 'play', q = clamp(1 - (G.gap || 40) / 60, 0, 1); s.set('roar', on ? 0.12 + q * q * 0.9 : 0.12, G.inTube ? 420 : 160 + q * 120); s.set('wash', on ? 0.03 + G.v / 34 * 0.07 : 0.03); s.set('carve', on && G.grounded && G.down <= 0 ? 0.015 + Math.abs(G.lean) * 0.16 : 0); s.update(on, G.inTube ? 1 : (G.mult - 1) / 5); }
  });
  return Kit.expose(run, { TUNE, SPOTS, spot, spotAt, face, tall, shore, hills, get F() { return F; }, set F(v) { F = v; }, get tube() { return tube; }, get things() { return things; }, liftS });
})();
