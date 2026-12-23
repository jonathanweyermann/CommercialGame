/* The town's land: its shape, paths and scenery, and what you can stand on or bump into. Used by town.js.
   The north is snow, the east the city, the south the beach and the west the desert. Heights come from ground(x, z), so every page agrees on them. */
const Land = (() => {
  const T = THREE, { clamp, lerp, smooth, noise, rng, TAU } = Kit, hyp = Math.hypot, EDGE = 106, WATER = -0.35;

  // ---------- places ----------
  const LAKE = [-31, -76, 13], HILL = [36, -83], LODGE = [-3, -84], MESA = [-86, 31], RAMP = [[-64, 13], [-77, 27]], LIGHT = [-66, 59], PIER = { x: 18, z0: 50, z1: 91, w: 2.05, end: [5, 31, 91, 102] }, WHEEL = [18, 97], FIRE = [-18.5, 18.5], MILL = [-88, -27], CAMP = [-74, -31], SKATE = [77, -41], FOOD = [77, 41], TOP = [103, 0];
  // Each path: half its width, then its corners.
  const ring = [...Array(33)].map((_, i) => { const a = i / 32 * TAU, s = Math.exp(-(((a - Math.PI) / 0.5) ** 2)), r = 46.5 - 4.5 * s; return [Math.sin(a) * r, -Math.cos(a) * r]; });
  const PATHS = [
    [2.6, [0, 0], [0, -30]], [2.6, [0, 0], [30, 0]], [2.6, [0, 0], [0, 30]], [2.6, [0, 0], [-30, 0]],
    [1.9, [9, -9], [17, -25], [27, -35], [39, -39]], [1.9, [9, 9], [24, 14.5], [31, 23], [36, 36]], [1.9, [-9, 9], [-14.5, 24], [-23, 31], [-36, 36]], [1.9, [-9, -9], [-24, -14.5], [-31, -23], [-39, -39]],
    [1.7, ...ring],
    [1.6, [0, -46], [-1, -60], [-3, -74]], [1.5, [-1, -60], [-10, -66], [-18, -72]], [1.6, [0, -50], [12, -60], [20, -72], [28, -79], [36, -83]],
    [1.9, [18, 38], [18, 52]], [1.5, [-41, 22], [-57, 34], [-64, 48], [-65, 55]], [1.6, [-46, 0], [-58, 1], [-66, 0], [-76, -8], [-84, -21]], [1.6, [-58, 1], ...RAMP, MESA], [1.4, [-76, -8], [-74, -24]],
    [1.7, [36, 32], [52, 38], [66, 41]], [1.7, [39, -35], [54, -39], [66, -41]]
  ];
  const seg = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return [hyp(x - ax - dx * t, z - az - dz * t), t]; };
  function pathDist(x, z) { let d = 99; for (const [w, ...p] of PATHS) for (let i = 1; i < p.length; i++) { const e = seg(x, z, p[i - 1], p[i])[0] - w; if (e < d) d = e; } return d; }

  // ---------- heights ----------
  const shore = x => 51 + 0.018 * Math.max(0, Math.abs(x) - 44) ** 1.9, dome = t => t >= 1 ? 0 : (1 - t * t) ** 2;
  const flats = [[...LAKE.slice(0, 2), 14, 0.15], [...LODGE, 11, 1], [...MILL, 7, 1.2], [...CAMP, 8, 0.9], [40, -40, 15, 0], [38, 38, 15, 0], [-38, 38, 15, 0], [-40, -40, 15, 0]];
  function ground(x, z) {
    const r = hyp(x, z), ax = Math.abs(x), az = Math.abs(z); let h = 0;
    if (r > 40) {
      const n = noise(x * 0.055 + 40, z * 0.055 + 40), side = smooth(-7, 7, az - ax), up = smooth(44, 66, r);
      h = up * lerp(x > 0 ? 7 * smooth(48, 100, x) : 4.6 * n * n, z < 0 ? 5 * n * n + 0.6 * n : 0.5 * n, side);
      const d = z - shore(x), land = 1 - smooth(-14, 2, d); if (d > -14) h *= land; h += land * smooth(102, 128, r) * 24;
      for (const [fx, fz, fr, fh] of flats) { const e = hyp(x - fx, z - fz); if (e < fr + 9) h = lerp(fh, h, smooth(fr, fr + 9, e)); }
      { const e = hyp(x - HILL[0], z - HILL[1]); if (e < 27) h = lerp(h, 10.5, dome(Math.max(0, e - 5) / 22)); }
      if (d > 0) h -= Math.min(7, d * 0.075 + d * d * 0.0011);
      { const e = hyp(x - LIGHT[0], z - LIGHT[1]) + (n - 0.5) * 3; if (e < 17) h = lerp(3.4, h, smooth(8.5, 15, e)); }
      { const e = hyp(x - MESA[0], z - MESA[1]) + (n - 0.5) * 2.4, [q, t] = seg(x, z, ...RAMP), top = 7.4; h = Math.max(lerp(h, top, 1 - smooth(10, 13.4, e)), t > 0 && q < 5 ? lerp(h, lerp(0.8, top, t), 1 - smooth(2.4, 4.6, q)) : -9); }
    }
    return h;
  }
  const onPier = (x, z) => (Math.abs(x - PIER.x) < PIER.w && z > PIER.z0 && z <= PIER.z1) || (x > PIER.end[0] && x < PIER.end[1] && z > PIER.end[2] && z < PIER.end[3]);
  function floor(x, z) { // what your feet are on
    const h = ground(x, z); if (z > PIER.z0 - 0.1 && onPier(x, z)) return Math.max(h, 1.22 * smooth(PIER.z0, PIER.z0 + 5, z)); if (hyp(x - HILL[0], z - HILL[1]) < 3.5) return h + 0.32; return h;
  }
  const onIce = (x, z) => hyp(x - LAKE[0], z - LAKE[1]) < LAKE[2] - 0.6;
  const AREAS = [[0, 0, 15, 'The square'], [...LAKE, 'The frozen lake'], [...HILL, 8, 'The lookout'], [LODGE[0], LODGE[1] + 6, 9, 'The lodge'], [77, 0, 24, 'Bomb Hill'], [...SKATE, 13, 'The skate park'], [...FOOD, 12, 'The food court'], [18, 46, 7, 'The beach'], [-14, 49, 9, 'The beach bar'], [18, 97, 12, 'The pier'], [...LIGHT, 10, 'The lighthouse'], [-66, 0, 7, 'The arch'], [...MESA, 9, 'The mesa'], [...MILL, 9, 'The windmill'], [...CAMP, 9, 'The camp']];
  const area = (x, z) => { for (const [ax, az, r, n] of AREAS) if (hyp(x - ax, z - az) < r) return n; return ''; };
  const STARS = [[36, -83], [-31, -76], [-3, -93.5], [84, 18.5], [79.5, -46.5], [71, 47], [28.5, 100], [-66, 66.8], [-66, 0], [-91, 34], [-84.5, -32], [100, -7]];

  function make(scene, A, places, opt) {
    const { coarse, calm } = opt, R = rng(11), wind = { value: 0 }, G = Forge;
    // ---------- ground, painted by position so it stays sharp at any distance ----------
    const N = 640, SPAN = 264, map = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i / (N - 1) - 0.5) * SPAN, z = (j / (N - 1) - 0.5) * SPAN, k = (j * N + i) * 4; map[k] = clamp(128 + pathDist(x, z) * 24, 0, 255); map[k + 1] = clamp(128 + (hyp(x - LAKE[0], z - LAKE[1]) - LAKE[2] + (noise(x * 0.3, z * 0.3) - 0.5) * 2.4) * 24, 0, 255); map[k + 2] = clamp(128 + Math.min(hyp(x - SKATE[0], z - SKATE[1]) - 11.5, hyp(x - TOP[0], z - TOP[1]) - 9) * 12, 0, 255); map[k + 3] = clamp(128 + (hyp(x - FOOD[0], z - FOOD[1]) - 11) * 12, 0, 255); }
    const plan = new T.DataTexture(map, N, N); plan.magFilter = plan.minFilter = T.LinearFilter; plan.needsUpdate = true;
    {
      const U = { plan: { value: plan } }, C = { snow: '#f6faff', shade: '#c3d8f3', rock: '#8d97b4', sand: '#f4dfae', wet: '#cfae76', road: '#6f6a88', walk: '#d3ccdf', grass: '#7cc368', lawn: '#5fae5c', dirt: '#dd9459', rut: '#bd7443', cliff: '#c8653a', band: '#ea9a62', plaza: '#f3e7d6', tile: '#dfc9b2', line: '#b39a88', yellow: '#ffd61f', ice: '#bfe4f5', deep: '#7fbfe0' }; for (const k in C) U['c_' + k] = { value: new T.Color(C[k]) };
      const m = new T.MeshLambertMaterial(); m.onBeforeCompile = s => {
        Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; vN=normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vP; varying vec3 vN; uniform sampler2D plan; uniform vec3 ${Object.keys(C).map(k => 'c_' + k).join(',')}; ${Kit.NOISE}
          float edge(float d){ float w=fwidth(d)+.001; return smoothstep(-w,w,d); }
          float joint(float v,float w){ float f=abs(fract(v)-.5), a=fwidth(v); return smoothstep(.5-w-a,.5-w+a,f)*(1.-smoothstep(.15,.6,a)); }`)
          .replace('#include <color_fragment>', `
          vec2 p=vP.xz; float r=length(p), n1=vn(p*.22), n2=vn(p*1.3), n3=vn(p*5.), near=1.-smoothstep(20.,70.,length(vViewPosition)), steep=1.-smoothstep(.72,.86,normalize(vN).y+(n2-.5)*.1);
          vec4 M=(texture2D(plan,p/${SPAN.toFixed(1)}+.5)*255.-128.)/vec4(24.,24.,12.,12.); if(max(abs(p.x),abs(p.y))>131.) M=vec4(9.);
          vec2 q=p+(vec2(vn(p*.45),vn(p*.45+9.))-.5)*4.5+(vec2(n2,vn(p*1.3+4.))-.5)*.9; float ax=abs(q.x), az=abs(q.y);
          vec3 snow=mix(c_snow,c_shade,smoothstep(.4,.8,n1*.65+n2*.35)*.8); snow=mix(snow,c_shade*.93,.5*joint((p.x+p.y*.3)*.55+n1*2.,.04)*smoothstep(.55,.7,n1)); snow+=near*.05*step(.93,h2(floor(p*22.))); snow=mix(snow,c_rock*(.8+.4*n2),steep);
          vec3 sand=mix(c_sand,c_wet,smoothstep(-.1,-.3,vP.y+n1*.12)*.95+.2*smoothstep(.5,.78,n2)*(1.-near*.4)); sand*=1.-near*.07*joint(p.y*1.7+n1*3.+sin(p.x*.5)*.5,.12);
          vec3 dirt=mix(c_dirt,c_rut,.55*smoothstep(.45,.75,vn(vec2(p.x*.12,p.y*1.6)))+.2*n3); dirt=mix(dirt,mix(c_cliff,c_band,smoothstep(.35,.65,fract(vP.y*.42+n1*.5)))*(.86+.25*n2),steep); dirt*=1.-near*.16*step(.9,h2(floor(p*6.)));
          vec3 grass=mix(c_grass,c_lawn,smoothstep(.35,.7,n1*.6+n2*.4)); grass*=1.+near*(n3-.5)*.22;
          float ez=abs(p.y), cross_=max(abs(p.x-72.)-4.6,ez-36.), street=min(max(max(ez-6.2,38.5-p.x),p.x-105.),cross_); vec3 city=mix(grass,c_walk*(1.-.14*max(joint(p.x*.5,.02),joint(p.y*.5,.02))),edge(-(street-2.7)));
          vec3 road=c_road*(.93+.1*n3); road=mix(road,c_yellow,edge(.1-abs(ez-.0))*edge(p.x-40.)*step(.4,fract(p.x*.2))*step(4.9,abs(p.x-72.))); road=mix(road,vec3(.93),edge(5.-ez)*edge(.9-abs(abs(p.x-72.)-6.4))*step(.5,fract(p.y*.8))); road*=1.-.35*edge(.05-abs(abs(p.y)-.75))*edge(p.x-40.); city=mix(city,road,edge(-street));
          vec3 pad=c_walk*(.97+.06*n3)*(1.-.16*max(joint(p.x*.3,.012),joint(p.y*.3,.012))); city=mix(city,pad,edge(-M.b)); vec2 fb=p*.8; fb.x+=.5*floor(fb.y); city=mix(city,mix(c_tile,c_plaza,h2(floor(fb+.5)))*(1.-.2*max(joint(fb.x,.03),joint(p.y*.8,.03))),edge(-M.a));
          vec3 c=mix(mix(sand,snow,step(q.y,0.)),mix(dirt,city,step(0.,q.x)),edge(ax-az));
          float beach=smoothstep(.5,-.4,vP.y+n1*.5)*smoothstep(44.,58.,p.y); c=mix(c,sand,beach);
          vec3 ice=mix(c_ice,c_deep,.6*smoothstep(.3,.8,vn(p*.16+3.))); ice+=.22*smoothstep(.035,.0,abs(vn(p*.4)-.5))+.12*smoothstep(.03,.0,abs(vn(p*1.1+7.)-.5)); c=mix(c,ice,edge(-M.g)); c=mix(c,c_snow,edge(-M.g)*smoothstep(-1.6,-.2,M.g)*.8);
          float path=max(M.r,-(r-9.)); vec2 b=p*.62; b.x+=.5*floor(b.y); float slab=max(joint(b.x,.025),joint(p.y*.62,.025)); vec3 paved=mix(mix(c_plaza,c_tile,.8*h2(floor(b+.5)*1.7)),c_line,slab*.55); paved=mix(paved,paved*mix(vec3(1.),c*1.35,.45),smoothstep(38.,58.,r));
          float roadHere=edge(-street)*step(0.,q.x)*edge(ax-az); path+=roadHere*9.; float rough=(n2-.5)*.7*smoothstep(38.,58.,r); c=mix(c,c*.84,(1.-smoothstep(0.,1.1,path+rough))*step(14.,r)); c=mix(c,paved,edge(-path-rough)); c=mix(c,c_line*1.08,edge(.24-abs(path+.1))*step(14.,r)*(1.-smoothstep(38.,50.,r)));
          float ang=atan(p.y,p.x)/6.28318, rg=floor(r/1.7), k=6.*(rg+1.); float disc=max(joint(r/1.7,.018),joint(ang*k+rg*.37,.018*k/(r*3.7+1.))); vec3 plaza=mix(mix(c_plaza,c_tile,.85*h2(vec2(floor(ang*k+rg*.37+.5),rg))),c_line,disc*.55);
          plaza=mix(plaza,mix(vec3(.12,.36,.86),vec3(1.,.42,.5),step(0.,sin(ang*6.28318*4.))),edge(.42-abs(r-7.1))*.85); c=mix(c,plaza,edge(14.-r)); c=mix(c,c_line*1.08,edge(.22-abs(r-14.)));
          diffuseColor.rgb*=c;`);
      };
      const ticks = [], inner = coarse ? 132 : 180; for (let i = -9; i < 0; i++) ticks.push(-132 - 290 * (i / 9) ** 2); for (let i = 0; i <= inner; i++) ticks.push((i / inner - 0.5) * SPAN); for (let i = 1; i <= 9; i++) ticks.push(132 + 290 * (i / 9) ** 2);
      const n = ticks.length, P = new Float32Array(n * n * 3), idx = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.set([ticks[i], ground(ticks[i], ticks[j]), ticks[j]], (j * n + i) * 3); for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
    }
    // ---------- the sea ----------
    const seaU = { t: wind, a: { value: new T.Color('#3fd0c4') }, b: { value: new T.Color('#0f6fae') }, foam: { value: new T.Color('#ffffff') }, fog: { value: A.now.fog }, hor: { value: A.now.hor }, glow: { value: A.now.glow }, sun: { value: A.sunDir }, light: { value: 1 } };
    { const g = new T.PlaneGeometry(1700, 1100, 1, 1); g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, uniforms: seaU, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec3 w; uniform float t,light; uniform vec3 a,b,foam,fog,hor,glow,sun; ${Kit.NOISE}
        float wv(vec2 p){ return vn(p*.32+vec2(t*.22,-t*.35))+.5*vn(p*.8+vec2(-t*.5,-t*.4))+.22*vn(p*2.1+vec2(t*.6,-t*.9)); }
        void main(){ float ax=max(0.,abs(w.x)-44.), d=w.z-51.-.018*pow(ax,1.9)-3.9; if(d<-3.) discard; vec3 V=cameraPosition-w; float far=length(V); V/=far; float calm=1.-smoothstep(30.,240.,far), e=.12, h=wv(w.xz);
          vec3 N=normalize(vec3((h-wv(w.xz+vec2(e,0.)))*.75*calm/e*.4,1.,(h-wv(w.xz+vec2(0.,e)))*.75*calm/e*.4));
          vec3 c=mix(a,b,smoothstep(0.,46.,d+(h-.8)*9.)); float fr=pow(1.-max(dot(N,V),0.),4.); c=mix(c*light,hor,fr*.6); vec3 H=normalize(V+sun); c+=glow*(pow(max(dot(N,H),0.),220.)*1.4+pow(max(dot(N,H),0.),24.)*.1);
          float edge_=d+sin(t*.6+w.x*.05)*1.1+(vn(vec2(w.x*.3,t*.25))-.5)*2.6; float wave=smoothstep(.9,1.,sin(d*.38+t*.9+vn(vec2(w.x*.06,3.))*5.))*smoothstep(30.,5.,d)*smoothstep(.25,.6,vn(vec2(w.x*.5,d+t))); c=mix(c,foam*light,max(wave*.85,smoothstep(1.5,.2,edge_)*smoothstep(.3,.55,vn(w.xz*1.7+t*.2)+.25)));
          gl_FragColor=vec4(mix(c,fog,smoothstep(140.,640.,far)),smoothstep(-.4,.9,edge_)*mix(.78,1.,smoothstep(0.,12.,d)));
          #include <colorspace_fragment>
        }` })); m.position.set(0, WATER, 590); m.renderOrder = 1; scene.add(m); }

    // ---------- materials ----------
    const leafy = new T.MeshLambertMaterial({ vertexColors: true }); leafy.onBeforeCompile = s => { s.uniforms.wind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 o=vec3(instanceMatrix[3].xz,0.); float k=max(0.,position.y-.5); transformed.x+=sin(wind*1.3+o.x*.35+o.y*.2+position.y*.6)*.014*k*k/(1.+k*.35); transformed.z+=sin(wind*1.7+o.y*.4+position.x*1.5)*.01*k; }`); };
    const cloth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); cloth.onBeforeCompile = s => { s.uniforms.wind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(position.x*6.-wind*5.+instanceMatrix[3].x)*.13*max(0.,position.x);'); };
    const panes = new T.MeshBasicMaterial({ vertexColors: true }), globes = new T.MeshBasicMaterial({ vertexColors: true });
    const many = {}, order = [], add = (k, max, o = {}) => { many[k] = G.props(o.geo || k, o.mat, max, o.shadow !== false); if (o.shadow !== false) many[k].mesh.receiveShadow = !o.mat || o.mat === leafy; scene.add(many[k].mesh); order.push(k); return many[k]; };
    const stops = [], blocks = [], stop = (x, z, r) => stops.push([x, z, r]);
    const block = (x, z, w, d, ry = 0, tall = 6) => blocks.push([x, z, w / 2, d / 2, Math.cos(ry), Math.sin(ry), tall]);
    const put = (k, x, z, ry = 0, s = 1, c, dy = 0) => many[k].put(x, ground(x, z) + dy, z, ry, s, c);
    const PASTEL = ['#ffb09c', '#8fd8c4', '#ffd483', '#b7a4f2', '#f6a3c6', '#9cc8f5'], BRIGHT = ['#ff5a7a', '#ffd61f', '#00a79d', '#1f6bff', '#ff8a1f', '#8a5cff'], pick = a => a[Math.floor(R() * a.length)];
    // Free ground: away from paths, places and anything already standing there
    const keep = [[...LAKE], [...HILL, 5], [...LODGE, 11], [...SKATE, 13], [...FOOD, 12.5], [...TOP, 9], [...MILL, 6], [...CAMP, 8], [...MESA, 9], [...LIGHT, 7], ...places.map(p => [p.nx * (p.f + 2.5), p.nz * (p.f + 2.5), 11]), ...places.map(p => [p.nx * (p.f - 6), p.nz * (p.f - 6), 7])];
    const clear = (x, z, r) => { if (hyp(x, z) < 24 + r || pathDist(x, z) < r + 0.5) return false; for (const [a, b, c] of keep) if (hyp(x - a, z - b) < c + r) return false; for (const [a, b, c] of stops) if (hyp(x - a, z - b) < c + r) return false; for (const [a, b, w, d] of blocks) if (hyp(x - a, z - b) < Math.max(w, d) + r) return false; return true; };
    const side = (x, z) => Math.abs(z) > Math.abs(x) ? z < 0 ? 'n' : 's' : x > 0 ? 'e' : 'w';
    function scatter(n, where, r, lo, hi, fn) { for (let i = 0, t = 0; i < n && t < n * 14; t++) { const a = R() * TAU, d = Math.sqrt(lerp(lo * lo, hi * hi, R())), x = Math.sin(a) * d, z = -Math.cos(a) * d; if (side(x, z) !== where || (where === 's' && z > shore(x) - 2) || (where === 'e' && (Math.abs(z) < 19 + r || Math.abs(x - 72) < 8 + r && Math.abs(z) < 38)) || (z > 20 && z > shore(x) - 6) || !clear(x, z, r)) continue; fn(x, z, i); i++; } }

    // ---------- trees and rocks ----------
    const few = coarse ? 0.6 : 1; add('tpine', 230, { mat: leafy }); add('ttree', 70, { mat: leafy }); add('tpalm', 34, { mat: leafy }); add('tcactus', 44); add('tagave', 60, { shadow: false }); add('tbush', 90, { mat: leafy, shadow: false }); add('tflowers', 170, { mat: leafy, shadow: false }); add('trock', 40); add('tredrock', 60); add('tpeak', 14, { shadow: false }); add('tmesa', 10, { shadow: false });
    scatter(46, 'n', 1.2, 38, 104, (x, z) => { put('tpine', x, z, R() * 6, 0.8 + R() * 0.85, pick(['#ffffff', '#e2f5ec', '#cfeadd'])); stop(x, z, 0.45); });
    scatter(80 * few, 'n', 1.1, 66, 118, (x, z) => { put('tpine', x, z, R() * 6, 1 + R() * 0.9, pick(['#ffffff', '#e2f5ec', '#cfeadd'])); stop(x, z, 0.5); });
    scatter(20, 'n', 1.3, 40, 102, (x, z) => { const s = 0.5 + R() * 1.1; put('trock', x, z, R() * 6, s); stop(x, z, s * 0.85); }); [[12.6, -27.5], [-12.6, -27.5]].forEach(([x, z]) => { put('tpine', x, z, R() * 6, 1); stop(x, z, 0.5); });
    scatter(26, 'w', 1, 42, 102, (x, z) => { put('tcactus', x, z, R() * 6, 0.75 + R() * 0.6); stop(x, z, 0.45); }); scatter(34, 'w', 1.3, 42, 104, (x, z) => { const s = 0.4 + R() ** 2 * 2; put('tredrock', x, z, R() * 6, [s, s * (0.6 + R() * 0.6), s]); stop(x, z, s * 0.85); }); scatter(44 * few, 'w', 0.5, 36, 102, (x, z) => put('tagave', x, z, R() * 6, 0.5 + R() * 0.7, pick(['#ffffff', '#e8e0b8']))); [[-25.5, -11], [-25.5, 11]].forEach(([x, z]) => { put('tcactus', x, z, R() * 6, 1); stop(x, z, 0.5); });
    scatter(40, 'e', 1.5, 46, 104, (x, z) => { put('ttree', x, z, R() * 6, 0.9 + R() * 0.7, pick(['#ffffff', '#fff3c4', '#e6ffd9', '#ffd9b0'])); stop(x, z, 0.4); }); scatter(46 * few, 'e', 0.7, 38, 102, (x, z) => put('tbush', x, z, R() * 6, 0.6 + R() * 0.6)); scatter(70 * few, 'e', 0.4, 34, 100, (x, z) => put('tflowers', x, z, R() * 6, 0.9 + R() * 0.6, pick(BRIGHT)));
    scatter(16, 's', 0.6, 38, 60, (x, z) => { put('tpalm', x, z, R() * 6, 0.9 + R() * 0.45); stop(x, z, 0.35); }); [[11.8, 28.5], [-11.8, 28.5], [31, 49], [-33, 49], [26, 47.5]].forEach(([x, z]) => { put('tpalm', x, z, R() * 6, 1.15); stop(x, z, 0.4); }); [[-59, 52], [-73, 55], [-60, 65], [-71, 66], [-57, 59]].forEach(([x, z]) => { const s = 1 + R(); put('trock', x, z, R() * 6, s, '#c9b8a8'); stop(x, z, s * 0.85); });
    [[-8, -178, 92, 92], [52, -190, 84, 76], [-74, -196, 98, 84], [104, -214, 92, 62], [-138, -232, 100, 70], [14, -262, 120, 128], [-46, -270, 90, 108], [84, -280, 110, 118]].forEach(([x, z, r, h]) => many.tpeak.put(x, -3, z, R() * 6, [r, h, r]));
    [[-190, -34, 46, 58], [-214, 40, 56, 72], [-168, 66, 30, 40], [-196, -104, 44, 46], [-158, -76, 22, 30], [-250, 6, 70, 90]].forEach(([x, z, r, h]) => many.tmesa.put(x, -1, z, R() * 6, [r, h, r]));

    // ---------- the square ----------
    add('tlamp', 44); add('tglobe', 44, { mat: globes, shadow: false }); add('tbench', 20); add('tplanter', 18); add('tflag', 40, { mat: cloth }); add('ttyre', 60); add('tpicnic', 8); const lamps = [];
    const lamp = (x, z) => { put('tlamp', x, z); put('tglobe', x, z, 0, 1, '#ffffff', 4.05); stop(x, z, 0.28); lamps.push([x, ground(x, z), z]); }, bench = (x, z, face) => { put('tbench', x, z, face); stop(x, z, 0.85); };
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + TAU / 16; lamp(Math.cos(a) * 14.7, Math.sin(a) * 14.7); }
    for (const a of [0.4, 1.17, 1.97, 2.74, 3.54, 4.31, 5.11, 5.88]) { const x = Math.cos(a) * 9.3, z = Math.sin(a) * 9.3; bench(x, z, Math.atan2(-x, -z)); }
    for (const a of [0.24, 1.33, 1.81, 2.9, 3.38, 4.47, 4.95, 6.04]) { const x = Math.cos(a) * 19.5, z = Math.sin(a) * 19.5; if (pathDist(x, z) < 1.4) continue; put('tplanter', x, z); put('ttree', x, z, a * 3, 0.82, '#ffffff', 0.45); for (let i = 0; i < 3; i++) { const b = i * 2.1 + a; many.tflowers.put(x + Math.cos(b) * 0.62, 0.5, z + Math.sin(b) * 0.62, b, 0.8, BRIGHT[(i + Math.round(a)) % 6]); } stop(x, z, 1.25); }
    for (const p of places) for (const s of [-1, 1]) { const l = s * 12.2, r = p.f - 1.2, x = p.nx * r - p.nz * l, z = p.nz * r + p.nx * l; put('tflag', x, z, p.ry + (s > 0 ? Math.PI : 0), 1, p.g.color); stop(x, z, 0.2); lamp(p.nx * (p.f - 1.4) - p.nz * s * 9.8, p.nz * (p.f - 1.4) + p.nx * s * 9.8); }
    put('tpicnic', -18, -18, 0.8); stop(-18, -18, 1.35);
    // Festoon lights from lamp to lamp
    { const n = 9, bulbs = G.props(new T.SphereGeometry(0.07, 7, 5), new T.MeshBasicMaterial(), n * 8, false), pts = []; for (let i = 0; i < 8; i++) { const [ax, , az] = lamps[i], [bx, , bz] = lamps[(i + 1) % 8]; let last = null; for (let k = 0; k <= n; k++) { const t = k / n, p = [lerp(ax, bx, t), 4.5 - Math.sin(t * Math.PI) * 0.75, lerp(az, bz, t)]; if (last) pts.push(...last, ...p); last = p; if (k < n) bulbs.put(p[0], p[1] - 0.1, p[2], 0, 1, ['#ffd61f', '#ff7a94', '#7fe8dd', '#ffffff', '#b59cff'][(i * n + k) % 5]); } } bulbs.done(); scene.add(bulbs.mesh); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#1d1438' }))); }

    // ---------- north: the lodge, the frozen lake, the lookout and the lift ----------
    for (const k of ['tlodge', 'tgazebo']) add(k, 1); add('tscope', 5); add('tcabin', 9); add('tsnowman', 4); add('tpylon', 7); add('tchair', 16); add('tlodgewin', 1, { mat: panes, shadow: false }); add('tcabinwin', 9, { mat: panes, shadow: false });
    put('tlodge', ...LODGE); put('tlodgewin', ...LODGE); block(LODGE[0], LODGE[1] + 1.4, 13, 12.4); lamp(LODGE[0] + 8, LODGE[1] + 9); lamp(LODGE[0] - 8, LODGE[1] + 9); bench(LODGE[0] + 5, LODGE[1] + 10.5, Math.PI);
    many.tgazebo.put(HILL[0], ground(...HILL) + 0.05, HILL[1]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; if (i !== 2 && i !== 3) stop(HILL[0] + Math.cos(a) * 3.2, HILL[1] + Math.sin(a) * 3.2, 0.2); } [[41, -79], [31.5, -87]].forEach(([x, z]) => { put('tscope', x, z, Math.atan2(-x, -z) + Math.PI); stop(x, z, 0.3); }); bench(38, -77.5, 0);
    [[13, -70, 0.5], [22, -56, -0.7], [-14, -96, 0.4], [12, -94, -0.4], [-50, -74, 0.9], [-46, -90, 0.6], [-62, -66, 1], [58, -66, -0.8]].forEach(([x, z, a], i) => { if (pathDist(x, z) < 3) return; put('tcabin', x, z, a, 1, ['#c65a4a', '#5b86c9', '#e0a24e', '#6fa58a'][i % 4]); put('tcabinwin', x, z, a); block(x, z, 5, 4.6, -a); });
    [[-15, -64.5, 0.6], [-18.5, -84, 1.6], [8, -52, -0.4]].forEach(([x, z, a]) => { put('tsnowman', x, z, a, 0.95 + R() * 0.2); stop(x, z, 0.6); }); [[-17, -70], [-31, -61.5], [-46, -76]].forEach(([x, z]) => bench(x, z, Math.atan2(LAKE[0] - x, LAKE[1] - z)));
    const LIFT = [[-20, -47], [-12, -118]], lift = t => { const x = lerp(LIFT[0][0], LIFT[1][0], t), z = lerp(LIFT[0][1], LIFT[1][1], t); return [x, lerp(9.2, 38, t * t * 0.6 + t * 0.4) - 6 * (1 - smooth(0, 0.2, t)), z]; };
    // Once round the lift, u from 0 to 1: up one side, round the top post, down the other side and round the bottom one
    const LEG = hyp(LIFT[1][0] - LIFT[0][0], LIFT[1][1] - LIFT[0][1]), TURN = Math.PI * 1.9, LAP = 2 * (LEG + TURN);
    function loop(u) { let d = (u % 1) * LAP, end = 0, s = 1; if (d >= LEG + TURN) { d -= LEG + TURN; end = 1; s = -1; } if (d < LEG) { const [x, y, z] = lift(end ? 1 - d / LEG : d / LEG); return [x + s * 1.9, y, z, 0.1 + end * Math.PI]; } const a = (d - LEG) / TURN * Math.PI, [x, y, z] = lift(1 - end); return [x + s * 1.9 * Math.cos(a), y, z - s * 1.9 * Math.sin(a), 0.1 + end * Math.PI + a]; } for (let i = 0; i < 6; i++) { const [x, y, z] = lift(i / 5); many.tpylon.put(x, y - 8.8, z, 0.1, 1); stop(x, z, 0.5); } { const pts = []; for (let i = 0; i < 120; i++) pts.push(...loop(i / 120).slice(0, 3), ...loop((i + 1) / 120).slice(0, 3)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#33305e' }))); }

    // ---------- east: the street, the cable car, the skate park and the food court ----------
    add('thouse', 34); add('thousewin', 34, { mat: panes, shadow: false }); add('tshop', 10); add('tshopwin', 10, { mat: panes, shadow: false }); add('tcar', 12); add('thydrant', 6); add('ttruck', 2); add('tramp', 6); add('trail', 4); add('thoop', 2); add('tcable', 1);
    const warm = () => pick(['#ffffff', '#fff2cf', '#ffe2b0', '#8f8aa8', '#ffffff']), home = (k, x, z, a, i) => { put(k, x, z, a, [1, k === 'thouse' ? 1 + (i * 7 % 4) * 0.09 : 1, 1], PASTEL[(i * 5 + (z > 0 ? 2 : 0)) % 6]); put(k + 'win', x, z, a, [1, k === 'thouse' ? 1 + (i * 7 % 4) * 0.09 : 1, 1], warm()); block(x, z, 7, 7.6); };
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const x = 45 + i * 7.1 + (i > 2 ? 3 : 0); if (Math.abs(x - 72) < 8) continue; home(i === 0 || i === 4 ? 'tshop' : 'thouse', x, s * 13, s > 0 ? Math.PI : 0, i); }
    [[61, -25.5, Math.PI / 2], [61, 25.5, Math.PI / 2], [84, -26, -Math.PI / 2], [84, 26, -Math.PI / 2]].forEach(([x, z, a], i) => home('thouse', x, z, a, i + 3)); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = 58 + i * 7.4, z = s * (i % 2 ? 66 : 60) * (1 + i * 0.02); if (side(x, z) === 'e' && clear(x, z, 5)) home('thouse', x, z, s > 0 ? Math.PI : 0, i); }
    [[50, 5.1, 0], [58, -5.1, 1], [85, 5.1, 2], [92, -5.1, 4], [76, 24, 3], [68, -22, 5]].forEach(([x, z, i]) => { const turned = Math.abs(z) > 10; put('tcar', x, z, turned ? (z > 0 ? 0 : Math.PI) : z > 0 ? Math.PI / 2 : -Math.PI / 2, 1, PASTEL[i]); block(x, z, turned ? 2 : 4.2, turned ? 4.2 : 2, 0, 1); }); [[55, 7.6], [88, -7.6], [65.5, 7.6]].forEach(([x, z]) => { put('thydrant', x, z, z > 0 ? Math.PI : 0); stop(x, z, 0.25); });
    for (const x of [42, 52, 62, 82, 92]) for (const s of [-1, 1]) lamp(x + s, s * 7.4); for (const s of [-1, 1]) { lamp(66, s * 32); bench(TOP[0] + 2.5, s * 4.5, -Math.PI / 2); } put('tscope', 109, 0, Math.PI / 2 + Math.PI); stop(109, 0, 0.3);
    const [kx, kz] = SKATE; [[8.5, 0, 0], [-8.5, 0, Math.PI], [0, -8.5, Math.PI / 2]].forEach(([x, z, a]) => { put('tramp', kx + x, kz + z, a, [1, 1, 1.35]); block(kx + x * 1.12, kz + z * 1.12, Math.abs(z) > 1 ? 6.6 : 2, Math.abs(z) > 1 ? 2 : 6.6, 0, 1.6); }); [[0, 1.5, 0.3], [-1, 5.5, 0]].forEach(([x, z, a]) => { put('trail', kx + x, kz + z, a); stop(kx + x, kz + z, 0.3); }); put('thoop', kx + 12.5, kz + 8, -Math.PI / 2 - 0.4); stop(kx + 12.5, kz + 8, 0.2); lamp(kx - 11, kz + 9); lamp(kx + 10, kz + 10); bench(kx - 6, kz + 10.5, Math.PI);
    const [fx, fz] = FOOD; put('ttruck', fx + 6.5, fz + 1, Math.PI); block(fx + 6.5, fz + 0.4, 2.8, 7.4); put('ttruck', fx - 2, fz + 9.5, Math.PI / 2, 1, '#ffffff'); block(fx - 2.4, fz + 9.5, 7.4, 2.8); [[0, 0], [-5, 2.5], [-2, -5], [1.5, 4.5]].forEach(([x, z], i) => { put('tpicnic', fx + x, fz + z, i * 1.3); stop(fx + x, fz + z, 1.3); }); lamp(fx - 9, fz - 5); lamp(fx + 2, fz - 9);

    // ---------- south: the beach, the bar, the pier and the lighthouse ----------
    for (const k of ['tbar', 'tnet', 'tcastle', 'twheel', 'twheelleg', 'tlight']) add(k, 1); add('tshade', 16); add('tlounger', 18); add('tboard', 14); add('tpier', 14); add('tdeck', 24); add('tgondola', 10); add('tboat', 8);
    put('tbar', -14, 50, Math.PI); block(-14, 50, 5, 4.6); for (let i = 0; i < 3; i++) stop(-15.5 + i * 1.5, 47.4, 0.2); put('tnet', 5, 48.5, 0.15); stop(0.9, 49.1, 0.1); stop(9.2, 47.9, 0.1); put('tcastle', -3.5, 52); stop(-3.5, 52, 1);
    [[-24, 47.5], [-29, 50.5], [-5, 46], [27.5, 51.5], [34, 45.5], [12, 52], [-20, 53]].forEach(([x, z], i) => { put('tshade', x, z, i, 1, BRIGHT[i % 6]); stop(x, z, 0.12); for (const s of [-1, 1]) { put('tlounger', x + s * 1.1, z + 0.3, Math.PI + s * 0.1, 1, i % 2 ? '#ffffff' : '#fff0c9'); stop(x + s * 1.1, z + 0.3, 0.55); } }); [[9.9, 27.6], [10.9, 27.2], [-9.9, 27.6], [-10.9, 27.2], [-17.6, 51.4], [-18.4, 50.6], [-17.9, 49.7]].forEach(([x, z], i) => { put('tboard', x, z, 0.3 * (i - 3), 1, PASTEL[i % 6]); stop(x, z, 0.3); });
    { const L = 3.72, a = -Math.atan2(1.2, 5); many.tpier.put(PIER.x, -0.62, PIER.z0 + 2.6, 0, [1, 1, 1.42], '#fff', a); for (let z = PIER.z0 + 7; z < PIER.z1 + 1; z += L) many.tpier.put(PIER.x, 0, z, 0); const [x0, x1, z0, z1] = PIER.end; for (let x = x0 + 2.2; x < x1; x += 4.35) for (let z = z0 + 1.9; z < z1; z += L) many.tdeck.put(x, 0, z, 0, [1, 1, 1]); for (const [x, z, w, d] of [[x0, 96.5, 0.12, 11], [x1, 96.5, 0.12, 11], [18, z1, 26, 0.12], [10.4, z0, 10.8, 0.12], [25.6, z0, 10.8, 0.12]]) for (const y of [2.1, 1.65]) { const m = new T.Mesh(new T.BoxGeometry(w, 0.1, d), new T.MeshLambertMaterial({ color: '#faf5ee' })); m.position.set(x, y, z); m.castShadow = true; scene.add(m); } for (const z of [60, 71, 82]) for (const s of [-1, 1]) { many.tlamp.put(PIER.x + s * 2.05, 1.15, z, 0, 0.75); many.tglobe.put(PIER.x + s * 2.05, 1.15 + 3.04, z, 0, 0.75); lamps.push([PIER.x + s * 2.05, 1.18, z]); } }
    many.twheelleg.put(WHEEL[0], 1.22, WHEEL[1], 0, [1, 10.5 / 9.5, 1]); block(...WHEEL, 10, 4.4, 0, 0.5); [[8, 100, 0.5], [28, 94, -0.6]].forEach(([x, z, a]) => { many.tbench.put(x, 1.22, z, a + Math.PI); stop(x, z, 0.8); });
    put('tlight', ...LIGHT, 2.6); stop(...LIGHT, 2.35); stop(LIGHT[0] - 3, LIGHT[1] + 2, 2.3); [[-60, 57, 1], [-70, 52, 2]].forEach(([x, z, a]) => bench(x, z, a)); [[-30, 56.4, 0.5], [-34, 55, 0.2], [34, 56.5, -0.4]].forEach(([x, z, a], i) => { put('tboat', x, z, a, 1, BRIGHT[i + 2], 0.25); stop(x, z, 1.4); });

    // ---------- west: the arch, the mesa, the windmill and the camp ----------
    for (const k of ['tarch', 'tmill', 'tblades', 'ttrailer']) add(k, 1); add('ttrailerwin', 1, { mat: panes, shadow: false }); add('ttent', 4); add('tfire', 1); add('tlog', 9);
    many.tarch.put(-66, ground(-66, 0) - 0.3, 0, Math.PI / 2, 1.05); for (const s of [-1, 1]) { stop(-66, s * 6.7, 2.2); stop(-66, s * 5.4, 1.5); } put('tscope', MESA[0] - 6, MESA[1] + 2, -Math.PI / 2 + Math.PI); stop(MESA[0] - 6, MESA[1] + 2, 0.3); bench(MESA[0] - 2, MESA[1] + 6.5, Math.PI);
    put('tmill', ...MILL); stop(...MILL, 1.7); stop(MILL[0] + 3.6, MILL[1] - 0.4, 1.9); put('ttrailer', CAMP[0] - 3, CAMP[1] - 2, 0.5); put('ttrailerwin', CAMP[0] - 3, CAMP[1] - 2, 0.5); block(CAMP[0] - 3, CAMP[1] - 2, 2.6, 7, -0.5, 3); put('tfire', CAMP[0] + 3.4, CAMP[1] + 1); stop(CAMP[0] + 3.4, CAMP[1] + 1, 1); [[5, -4.6, 0.6, '#ff8a1f'], [8, -0.5, 1.4, '#00a79d'], [7, 5, 2.2, '#ffd61f']].forEach(([x, z, a, c]) => { put('ttent', CAMP[0] + x, CAMP[1] + z, a + Math.PI * 1.5, 1, c); stop(CAMP[0] + x, CAMP[1] + z, 1.5); });
    add('tbonfire', 1).put(...[FIRE[0], ground(...FIRE), FIRE[1]]); stop(...FIRE, 2.7); [0.75, 1.75, 2.75, 3.75, 4.75].forEach(a => put('tlog', FIRE[0] + Math.cos(a) * 5, FIRE[1] + Math.sin(a) * 5, Math.PI / 2 - a, 1.15)); [0.4, 2.5].forEach(a => put('tlog', CAMP[0] + 3.4 + Math.cos(a) * 2.6, CAMP[1] + 1 + Math.sin(a) * 2.6, Math.PI / 2 - a, 0.9));
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) for (let y = 0; y < 2; y++) { const x = -49.5 - i * 2.1, z = s * (4.2 + Math.sin(i) * 0.5); put('ttyre', x, z, i, 1, (i + y) % 2 ? '#ffffff' : '#e5402c', y * 0.34); if (!y) stop(x, z, 0.55); }

    // Tufts of grass, out of the way of everything
    { const g = new T.BufferGeometry(), v = [], c = []; for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.1, w = 0.035; v.push(x - Math.sin(a) * w, 0, z + Math.cos(a) * w, x + Math.sin(a) * w, 0, z - Math.cos(a) * w, x * 2.6, 0.3 + (i % 3) * 0.07, z * 2.6); c.push(0.55, 0.6, 0.5, 0.55, 0.6, 0.5, 1, 1, 1); } g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
      const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); m.onBeforeCompile = leafy.onBeforeCompile; const n = coarse ? 700 : 2200; add('tuft', n, { geo: g, mat: m, shadow: false }); scatter(n * 0.8, 'e', 0.1, 32, 106, (x, z) => put('tuft', x, z, R() * 6, 0.8 + R(), pick(['#8fd070', '#6fbf62', '#a5da78']))); scatter(n * 0.1, 'w', 0.1, 34, 104, (x, z) => put('tuft', x, z, R() * 6, 0.9 + R(), '#d9b76a')); scatter(n * 0.07, 's', 0.1, 30, 58, (x, z) => put('tuft', x, z, R() * 6, 1 + R(), '#b9c27a')); }

    // ---------- signposts ----------
    add('tpost', 9);
    function sign(x, z, list) {
      const y = ground(x, z); put('tpost', x, z); stop(x, z, 0.2); list.forEach(([text, tx, tz, c, ink], i) => {
        const g = new T.Group(), m = G.mesh('tarrow', c, g), t = Kit.canvas(512, 110, k => { k.fillStyle = ink || '#1d1438'; k.font = '800 74px "Barlow Condensed", "Arial Narrow", sans-serif'; k.textBaseline = 'middle'; k.fillText(text, 26, 60, 470); }), pm = new T.MeshBasicMaterial({ map: t, transparent: true }); m.position.set(0, 0, 0);
        for (const s of [1, -1]) { const q = new T.Mesh(new T.PlaneGeometry(1.76, 0.378), pm); q.position.set(0.9, 0, s * 0.047); if (s < 0) q.rotation.y = Math.PI; g.add(q); } g.position.set(x, y + 2.95 - i * 0.46, z); g.rotation.y = Math.atan2(-(tz - z), tx - x); scene.add(g);
      });
    }
    sign(-3.8, -15.5, [['Frozen lake', ...LAKE, '#ffffff'], ['Lodge', ...LODGE, '#1546d8', '#fff'], ['Lookout', ...HILL, '#ffd61f']]); sign(15.5, 3.8, [['Bomb Hill', 103, 0, '#ff5a7a'], ['Skate park', ...SKATE, '#ffffff'], ['Food court', ...FOOD, '#ffd61f']]); sign(3.8, 15.5, [['Pier', 18, 90, '#00a79d'], ['Beach bar', -14, 50, '#ffd61f'], ['Lighthouse', ...LIGHT, '#ffffff']]); sign(-15.5, -3.8, [['Arch', -66, 0, '#ff8a1f'], ['Mesa', ...MESA, '#ffd61f'], ['Camp', ...CAMP, '#ffffff'], ['Windmill', ...MILL, '#8fd8c4']]);
    sign(2.6, -49.5, [['Lodge', ...LODGE, '#1546d8', '#fff'], ['Lookout', ...HILL, '#ffd61f'], ['The square', 0, 0, '#ffffff']]); sign(-55, 4.4, [['Mesa', ...MESA, '#ffd61f'], ['Arch', -66, 0, '#ff8a1f'], ['The square', 0, 0, '#ffffff']]); sign(21.5, 45, [['Pier', 18, 90, '#00a79d'], ['Beach bar', -14, 50, '#ffd61f'], ['The square', 0, 0, '#ffffff']]); sign(66, 8.6, [['Skate park', ...SKATE, '#ffffff'], ['Food court', ...FOOD, '#ffd61f'], ['The square', 0, 0, '#ff5a7a']]);

    // ---------- pools of lamp light and halos, only at night ----------
    const halo = Kit.canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffffffff'); r.addColorStop(0.25, '#ffffff77'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    const poolMat = new T.MeshBasicMaterial({ map: halo, color: '#ffcf80', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), disc = new T.PlaneGeometry(1, 1); disc.rotateX(-Math.PI / 2); const pools = G.props(disc, poolMat, lamps.length, false);
    for (const [x, y, z] of lamps) { const e = 1.5, nx = ground(x + e, z) - ground(x - e, z), nz = ground(x, z + e) - ground(x, z - e), deck = Math.abs(y - 1.18) < 0.001; pools.put(x, y + 0.08, z, 0, 8.5, '#fff', deck ? 0 : Math.atan(nz / 3), deck ? 0 : -Math.atan(nx / 3)); } pools.done(); scene.add(pools.mesh);
    const glowG = new T.BufferGeometry(); glowG.setAttribute('position', new T.Float32BufferAttribute(lamps.flatMap(([x, y, z]) => [x, y + (Math.abs(y - 1.18) < 0.001 ? 3.25 : 4.32), z]), 3)); const glowM = new T.PointsMaterial({ map: halo, color: '#ffd992', size: 2.6, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }), glows = new T.Points(glowG, glowM); glows.frustumCulled = false; scene.add(glows);
    // The lighthouse beam
    const beam = new T.Group(), beamM = new T.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }); { const g = new T.ConeGeometry(5, 70, 16, 1, true); g.translate(0, -35, 0); g.rotateZ(Math.PI / 2); for (const s of [0, Math.PI]) { const m = new T.Mesh(g, beamM); m.rotation.y = s; beam.add(m); } const b = new T.Mesh(new T.SphereGeometry(0.55, 12, 8), globes); beam.add(b); beam.position.set(LIGHT[0], ground(...LIGHT) + 11.7, LIGHT[1]); scene.add(beam); }

    // ---------- things that move ----------
    const balloons = add('tballoon', 4, { shadow: false }), birds = add('tbird', 10, { shadow: false }), wings = add('tbirdwing', 20, { shadow: false, mat: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }) }), stars = add('tstar', STARS.length, { mat: new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ff9d00', emissiveIntensity: 0.35 }) });
    const moving = new Set(['tballoon', 'tbird', 'tbirdwing', 'tstar', 'tchair', 'tcable', 'twheel', 'tgondola', 'tblades']); for (const k of order) if (!moving.has(k)) many[k].done(); for (const k of moving) { many[k].mesh.frustumCulled = false; many[k].done = () => { const m = many[k].mesh; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }; }
    const cable = { x: 60 }, seats = Array.from({ length: 24 }, (_, i) => i < 10 ? { x: WHEEL[0], y: 1.6, z: WHEEL[1] } : { x: LIFT[0][0], y: 1, z: LIFT[0][1], r: 0, u: 0, chair: true }); // where people sit: ten cabins on the wheel, then fourteen chairs on the lift
    let found = 0; const taken = i => found >> i & 1;
    function update(clock, night, me) {
      const now = Date.now() / 1000; wind.value = clock; const lit = smooth(0.05, 0.8, night); seaU.light.value = lerp(1, 0.36, night); panes.color.set('#5b76b8').lerp(tint.set('#ffd88c'), lit); globes.color.set('#fbf4e2').lerp(tint.set('#ffe2a0'), lit); poolMat.opacity = 0.42 * lit; glowM.opacity = 0.75 * lit; pools.mesh.visible = glows.visible = lit > 0.01; beamM.opacity = 0.1 * lit; beam.rotation.y = now * 0.45 % TAU; beam.children[0].visible = beam.children[1].visible = lit > 0.01;
      const P = many, wheel = now * 0.11 % TAU, wy = 1.22 + 10.5; P.twheel.clear(); P.twheel.put(WHEEL[0], wy, WHEEL[1], 0, 1, '#fff', 0, wheel); P.twheel.done(); P.tgondola.clear(); for (let i = 0; i < 10; i++) { const a = wheel + i / 10 * TAU + Math.PI / 2; const x = WHEEL[0] + Math.cos(a) * 8, y = wy + Math.sin(a) * 8 - 0.1, sway = calm ? 0 : Math.sin(now * 1.1 + i) * 0.05; P.tgondola.put(x, y, WHEEL[1], 0, 1, BRIGHT[i % 6], 0, sway); const c = seats[i]; c.x = x + Math.sin(sway) * 1.75; c.y = y - Math.cos(sway) * 1.75; c.z = WHEEL[1]; } P.tgondola.done();
      P.tblades.clear(); P.tblades.put(MILL[0], ground(...MILL) + 8.3, MILL[1] + 0.5, 0, 1, '#fff', 0, now * 0.9 % TAU); P.tblades.done();
      P.tchair.clear(); for (let i = 0; i < 14; i++) { const u = (now * 0.012 + i / 14) % 1, [x, y, z, r] = loop(u); P.tchair.put(x, y, z, r, 1); Object.assign(seats[10 + i], { x, y: y - 2.25, z, r, u }); } P.tchair.done();
      // The cable car climbs the street, waits at the top, and rolls back down
      { const k = now * 0.012 % 1 * 2, t = smooth(0.06, 0.94, k < 1 ? k : 2 - k), x = lerp(44, 98, t), z = 0, s = Math.atan2(ground(x + 2.5, z) - ground(x - 2.5, z), 5); cable.x = x; P.tcable.clear(); P.tcable.put(x, ground(x, z) + 0.02, z, -Math.PI / 2, 1, '#fff', s, 0); P.tcable.done(); }
      balloons.clear(); [[-70, 44, -60, 0], [60, 52, -90, 2], [-130, 60, 40, 4]].forEach(([x, y, z, c], i) => { const a = now * 0.006 + i * 2; balloons.put(x + Math.cos(a) * 22, y + Math.sin(now * 0.25 + i * 2) * 2.5, z + Math.sin(a) * 22, a, 1.5, BRIGHT[c]); }); balloons.done();
      birds.clear(); wings.clear(); for (let i = 0; i < 9; i++) { const c = i % 3, a = now * (0.16 + i * 0.012) * (i % 2 ? 1 : -1) + i * 2.1, r = 9 + i * 2.2, x = [18, -62, -14][c] + Math.cos(a) * r, z = [82, 58, 66][c] + Math.sin(a) * r, y = 9 + i * 0.9 + Math.sin(now * 0.5 + i) * 1.4, h = -a + (i % 2 ? Math.PI : 0), flap = Math.sin(now * 7 + i * 2) * (Math.sin(now * 0.5 + i) > -0.2 ? 0.5 : 0.08); birds.put(x, y, z, h, 1.3); wings.put(x, y + 0.05, z, h, 1.3, '#fff', 0, flap); wings.put(x, y + 0.05, z, h + Math.PI, 1.3, '#fff', 0, flap); } birds.done(); wings.done();
      stars.clear(); let got = -1; STARS.forEach(([x, z], i) => { if (taken(i)) return; const y = floor(x, z); stars.put(x, y + 1.25 + Math.sin(clock * 2 + i) * 0.12, z, clock * 1.6 + i, 1.15); if (me && hyp(me.x - x, me.z - z) < 1.3) got = i; }); stars.done(); return got;
    }
    const tint = new T.Color();

    // ---------- bumping into things ----------
    function free(o, radius = 0.35) {
      for (const [x, z, r] of stops) { const dx = o.x - x, dz = o.z - z, m = r + radius; if (dx < m && dx > -m && dz < m && dz > -m) { const l = hyp(dx, dz) || 0.01; if (l < m) { o.x = x + dx / l * m; o.z = z + dz / l * m; } } }
      const box = (x, z, w, d, c, s) => { const dx = o.x - x, dz = o.z - z, u = dx * c + dz * s, v = dz * c - dx * s, a = w + radius - Math.abs(u), b = d + radius - Math.abs(v); if (a <= 0 || b <= 0) return; let pu = 0, pv = 0; if (a < b) pu = a * Math.sign(u || 1); else pv = b * Math.sign(v || 1); o.x += pu * c - pv * s; o.z += pu * s + pv * c; };
      for (const [x, z, w, d, c, s] of blocks) box(x, z, w, d, c, s); if (Math.abs(o.z) < 6) box(cable.x, 0, 3.3, 1.15, 1, 0);
      const l = hyp(o.x, o.z); if (l > EDGE) { o.x *= EDGE / l; o.z *= EDGE / l; }
    }
    // Can you step from here to there? Not up cliffs, off the pier or into deep water.
    function passable(x, z, dx, dz) { const l = hyp(dx, dz) || 1, nx = x + dx / l * 0.6, nz = z + dz / l * 0.6, a = floor(x, z), b = floor(nx, nz); return b - a < 0.8 && b - a > -0.95 && b > -1.05; }
    const hides = (x, y, z) => { for (const [a, b, w, d, c, s, tall] of blocks) { const dx = x - a, dz = z - b; if (Math.abs(dx * c + dz * s) < w + 0.3 && Math.abs(dz * c - dx * s) < d + 0.3 && y < ground(a, b) + tall) return true; } return false; };
    return { seats, loop, update, free, passable, hides, stops, blocks, many, lamps, take(i) { found |= 1 << i; }, get found() { return found; }, set found(v) { found = v; }, seaU, wind };
  }
  return { make, ground, floor, onIce, area, pathDist, STARS, PIER, WHEEL, LIFTS: [-20, -47], FIRE, EDGE, HILL, LAKE, MESA, CAMP };
})();
