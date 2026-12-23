/* The mountain: slope shape, course layout, scenery, sky and time of day.
   Ten real resorts from js/courses.js, summit to valley, one after the other.
   Coordinates: x is across the slope, d is metres downhill (world z = -d). */
const World = (() => {
  const T = THREE;
  const HALF = 20, CHUNK = 60, BEHIND = 2, AHEAD = 10, NEAR = 3;
  const GATE0 = 110, GATE_GAP = 55, RAMP_AT = 14, RAMP_LEN = 8, RAMP_H = 1.9, RAMP_HALF = 3.2;

  // ---------- random + shape ----------
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // Real slopes from 0 to 54%, lifted a little so that the flats still slide
  const run = Course.make(Courses.summit, { grade: g => clamp(0.055 + g * 1.05, 0.06, 0.62), head: 0.36, gain: 0.8, leak: 0.86, tilt: o => o < 20 ? 0.09 : o < 45 ? 0.32 : 0.6 });
  const { centre, grade } = run, END = 45000;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // One stage per resort. wood: how much forest; ice: how many slick patches; cats: how often a snow groomer comes up the piste; rocks: how stony the piste is
  const LOOKS = [
    [0, '', { wood: 0.7, ice: 0, cats: 0, rocks: 0.8 }], [4, '', { wood: 0.4, ice: 0, cats: 0, rocks: 1 }], [5, 'snow 0.5', { wood: 1, ice: 0.1, cats: 0.15, rocks: 0.8 }], [1, '', { wood: 0.85, ice: 0.25, cats: 0.3, rocks: 0.9 }], [4, 'snow 0.12', { wood: 0.15, ice: 0.2, cats: 0.3, rocks: 1.35 }],
    [2, '', { wood: 0.75, ice: 0.4, cats: 0.5, rocks: 1 }], [5, 'snow 1 fog 0.8', { wood: 0.8, ice: 0.3, cats: 0.5, rocks: 0.95 }], [3, '', { wood: 0.55, ice: 0.5, cats: 0.7, rocks: 1 }], [6, 'snow 1', { wood: 0.25, ice: 0.75, cats: 0.8, rocks: 1.15 }], [7, '', { wood: 0.5, ice: 0.65, cats: 1, rocks: 1.15 }]
  ], parts = Courses.summit.parts;
  const trek = Trek.make('ski', { lives: 5, unit: 'mountain', side: d => centre(d), alt: d => run.y(d), place: d => ({ x: centre(d), y: snowHeight(centre(d), d), z: -d, ry: -Math.atan(run.bend(d)), w: 22, h: 5.4, s: 2 }), stages: LOOKS.map((l, i) => [(parts[i + 1] ? parts[i + 1].at * Courses.summit.step : END) - parts[i].at * Courses.summit.step, parts[i].name, ...l]) }), stageAt = d => trek.stages[trek.stage(Math.max(0, d))];
  // Rolls in the piste: a slow rise and a quick drop that throws a fast skier into the air
  const LIP_AT = 34, LIP_UP = 17, LIP_DOWN = 9;
  function lip(d) {
    const i = Math.floor((d - GATE0) / GATE_GAP); if (i < 0) return 0; const g = gate(i); if (!g.lip) return 0;
    const t = d - g.d - LIP_AT; return g.lip * (t < 0 ? smooth(-LIP_UP, 0, t) : 1 - smooth(0, LIP_DOWN, t));
  }
  // Off the piste the snow banks up, then follows the real hillside
  function snowHeight(x, d) {
    const o = x - centre(d), off = Math.abs(o) - HALF, wide = smooth(0, 60, off);
    let h = run.y(d) + run.side(o, d) + 0.5 * Math.sin(d * 0.121 + 1.3) + 0.4 * Math.sin(x * 0.09 + d * 0.03) + lip(d) * (1 - smooth(-2, 10, off));
    if (off > 0) h += 5.5 * smooth(0, 24, off) + wide * (3.2 * Math.sin(o * 0.071 + d * 0.023) * Math.sin(d * 0.041 + o * 0.017) + 1.4 * Math.sin(o * 0.19 + d * 0.13));
    return h - Math.max(0, off - 125) * 0.9;
  }

  // ---------- course ----------
  let seed = 1, gates = [];
  const gateD = i => GATE0 + i * GATE_GAP;
  function gate(i) {
    while (gates.length <= i) {
      const n = gates.length, r = rng(seed * 7919 + n * 131), d = gateD(n), c = centre(d), prev = gates[n - 1];
      let x;
      if (prev && prev.ramp) x = clamp(prev.x, c - 14, c + 14);
      else {
        const side = n % 2 ? 1 : -1;
        x = c + side * (2 + r() * lerp(5.5, 12, trek.t(d)));
      }
      const ramp = n > 1 && !(prev && prev.ramp) && (n === 3 || r() < 0.27);
      const roll = n > 1 && !ramp && !(prev && (prev.ramp || prev.lip)) && r() < 0.3 ? 1.1 + r() * 0.9 : 0;
      gates.push({ i: n, d, x, half: lerp(4.8, 3, trek.t(d)), ramp, lip: roll, state: 0 });
    }
    return gates[i];
  }
  // Ideal line between gates; obstacles are kept off it so a run is always possible.
  function line(d) {
    const f = (d - GATE0) / GATE_GAP;
    if (f <= 0) return lerp(0, gate(0).x, clamp(d / GATE0, 0, 1));
    const i = Math.floor(f), t = f - i, a = gate(i).x, b = gate(i + 1).x;
    return lerp(a, b, t * t * (3 - 2 * t));
  }
  function rampAt(d) {
    const i = Math.floor((d - GATE0) / GATE_GAP);
    if (i < 0) return null;
    const g = gate(i), t = (d - g.d - RAMP_AT) / RAMP_LEN;
    return g.ramp && t >= 0 && t <= 1 ? { g, t } : null;
  }
  function ground(x, d) {
    const r = rampAt(d);
    let h = snowHeight(x, d);
    if (r && Math.abs(x - r.g.x) < RAMP_HALF) h += RAMP_H * r.t * r.t;
    return h;
  }

  // Groomed snow: soft mottling plus faint combed ridges, so speed reads on the ground.
  function snowTexture() {
    const S = 512, c = document.createElement('canvas'), g = c.getContext('2d'), r = rng(5);
    c.width = c.height = S;
    g.fillStyle = '#fbfcff'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 240; i++) {
      const x = r() * S, y = r() * S, w = 12 + r() * 46;
      g.fillStyle = r() < 0.5 ? 'rgba(170,190,235,.10)' : 'rgba(255,255,255,.35)';
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        g.beginPath(); g.ellipse(x + ox, y + oy, w * 0.5, w, 0, 0, 7); g.fill();
      }
    }
    for (let x = 0; x < S; x += 16) { g.fillStyle = 'rgba(140,165,225,.13)'; g.fillRect(x, 0, 6, S); }
    for (let i = 0; i < 1100; i++) { g.fillStyle = 'rgba(120,145,215,.2)'; g.fillRect(r() * S, r() * S, 1.5, 2); }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  // ---------- sky and weather ----------
  const scene = new T.Scene(), A = Kit.atmos(scene, {
    sunDir: [-0.72, 0.56, -0.3], trek, fogNear: 130, fogFar: 545, shadow: 62,
    zones: [
      { name: 'Summit morning', top: '#1668dc', hor: '#a9dcfb', fog: '#cbe8fa', glow: '#fff6dc', cloud: '#ffffff', sun: '#fff0d2', sunI: 2.7, amb: '#7fb2ff', low: '#dcecff', ambI: 1.35, lit: '#ffffff', shade: '#6f97dc', night: 0 },
      { name: 'Golden hour', top: '#3b78c9', hor: '#ffd08c', fog: '#ffdcae', glow: '#fff0b8', cloud: '#fff0dc', sun: '#ffb765', sunI: 2.7, amb: '#b0b4ff', low: '#ffeeda', ambI: 1.3, lit: '#ffe2b4', shade: '#9a83c8', night: 0 },
      { name: 'Alpenglow', top: '#43339c', hor: '#ff8a86', fog: '#ee9cab', glow: '#ffc79a', cloud: '#ff9c94', sun: '#ff8468', sunI: 2.6, amb: '#8f8cf4', low: '#ffc4cc', ambI: 1.3, lit: '#ffb49c', shade: '#6d5cb4', night: 0.25 },
      { name: 'Northern lights', top: '#0a1136', hor: '#2f5aa8', fog: '#2f4f94', glow: '#a9c8ff', cloud: '#22366e', sun: '#b5d0ff', sunI: 1.7, amb: '#4f74dd', low: '#6f8fe0', ambI: 1.25, lit: '#90b2f2', shade: '#223a7c', night: 1, aurora: 1 },
      { name: 'Bluebird', top: '#0f50c4', hor: '#8fd0f8', fog: '#bfe2f8', glow: '#ffffff', cloud: '#ffffff', sun: '#fff8ea', sunI: 2.9, amb: '#6fa8ff', low: '#d4e6ff', ambI: 1.25, lit: '#ffffff', shade: '#5f8cdc', night: 0 },
      { name: 'Snowfall', top: '#7f9cc4', hor: '#dfe8f0', fog: '#d6e0ea', glow: '#ffffff', cloud: '#eef3f8', sun: '#f4f1ea', sunI: 1.7, amb: '#b4c8e8', low: '#d4dce8', ambI: 1.5, lit: '#eef3fa', shade: '#8fa4c8', night: 0 },
      { name: 'Blizzard', top: '#33436e', hor: '#8896b8', fog: '#7a88ac', glow: '#dfe6fa', cloud: '#5a6890', sun: '#ccd6f0', sunI: 1.6, amb: '#8496d0', low: '#8c98bc', ambI: 1.4, lit: '#b4c0e0', shade: '#4a5888', night: 0.3 },
      { name: 'First light', top: '#2f5fc0', hor: '#ffc09c', fog: '#ffc8b0', glow: '#fff0c0', cloud: '#ffd0c0', sun: '#ffcf94', sunI: 2.9, amb: '#94a8f8', low: '#ffd8cc', ambI: 1.25, lit: '#ffdcc0', shade: '#7f78c4', night: 0 }
    ]
  }), { now, sunDir } = A;

  // Two rings of peaks that dissolve into valley mist.
  const peaks = new T.Group();
  function ring(radius, height, base, teeth, s, haze) {
    const N = 168, R = 7, r = rng(s), pos = [], idx = [], phase = [...Array(5)].map(() => r() * 6.28);
    const ridge = a => {
      let h = 0;
      [1, 2.1, 4.3].forEach((f, k) => { h += (1 - Math.abs(Math.sin(a * teeth * f * 0.5 + phase[k]))) / (k + 1); });
      return 0.28 + 0.44 * h;
    };
    for (let i = 0; i < N; i++) for (let j = 0; j <= R; j++) {
      const a = i / N * Math.PI * 2, t = j / R, jag = j && j < R ? (r() - 0.5) : 0;
      const rad = radius + (1 - t) * -height * 0.9 + jag * height * 0.22;
      pos.push(Math.sin(a + jag * 0.02) * rad, base + ridge(a) * height * Math.pow(t, 1.15), -Math.cos(a + jag * 0.02) * rad);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) {
      const a = i * (R + 1) + j, b = ((i + 1) % N) * (R + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { lit: { value: now.lit }, shade: { value: now.shade }, fog: { value: now.fog }, sun: { value: sunDir }, lo: { value: base + height * 0.12 }, hi: { value: base + height * 0.85 }, haze: { value: haze } },
      vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 lit,shade,fog,sun; uniform float lo,hi,haze;
        void main(){
          vec3 n=normalize(cross(dFdx(v),dFdy(v))); if(dot(n,-v)<0.) n=-n;
          float l=smoothstep(-.1,.75,dot(n,normalize(sun*vec3(1.,.6,1.)))*.6+n.y*.45);
          vec3 c=mix(shade,lit,l);
          gl_FragColor=vec4(mix(fog,c,smoothstep(lo,hi,v.y)*haze),1.);
          #include <colorspace_fragment>
        }` }));
    m.frustumCulled = false; m.renderOrder = -2;
    peaks.add(m);
  }
  ring(1150, 420, -170, 9, 11, 0.62);
  ring(820, 250, -150, 13, 42, 0.92);
  scene.add(peaks);

  // ---------- chunks ----------
  // Groomed on the piste, smooth powder beside it, bare rock where it is too steep for snow to lie, and glitter up close
  const snowMat = new T.MeshStandardMaterial({ map: snowTexture(), roughness: 0.88 }), glint = { value: 1 };
  snowMat.onBeforeCompile = s => {
    s.uniforms.glint = glint;
    s.vertexShader = 'attribute float off; varying float vOff; varying vec3 vAt, vUp; varying vec2 vLo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOff=off; vUp=normal; vLo=position.xz; vAt=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = `varying float vOff; varying vec3 vAt, vUp; varying vec2 vLo; uniform float glint;
      float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }\n` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float drift=vn(vAt.xz*.16+vec2(vAt.y*.1,0.))*.6+vn(vAt.xz*.5)*.4;
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.80,.87,.98),vec3(.97,.985,1.),drift),vOff*.85);
        float bare=vn(vAt.xz*.3+vAt.y*.35)*.6+vn(vAt.zy*1.3+vAt.x)*.4, up=normalize(vUp).y;
        float rock=smoothstep(.02,.1,(.80-up)+(bare-.5)*.24)*vOff;
        vec3 stone=mix(vec3(.10,.09,.15),vec3(.24,.21,.30),vn(vec2(vAt.y*1.7,(vAt.x+vAt.z)*.35)));
        diffuseColor.rgb=mix(diffuseColor.rgb,stone,rock);
        float far=length(vAt-cameraPosition), g=h2(floor(vLo*55.)); vec3 eye=normalize(vAt-cameraPosition);
        diffuseColor.rgb+=glint*(1.-rock)*step(.99,g)*smoothstep(.55,1.,sin(g*4000.+dot(eye,vec3(60.,40.,60.)))*.5+.5)*smoothstep(22.,4.,far)*.8;`);
  };
  const solid = Forge.solid;
  const lineMat = new T.LineBasicMaterial({ color: '#39436b' });
  const COLS = [];
  for (let i = -28; i <= 28; i++) { const u = i / 28; COLS.push(Math.sign(u) * (Math.abs(u) * 33 + 135 * Math.pow(Math.abs(u), 3.1))); }
  const ROWS = 30, NC = COLS.length, NT = 120;

  const cloth = { red: Forge.paint('#e5301c'), blue: Forge.paint('#1546d8'), done: Forge.paint('#ffd61f'), miss: Forge.paint('#8d88a6') };
  const dyeGeo = new T.PlaneGeometry(1, 0.35);
  const dye = {
    red: new T.MeshBasicMaterial({ color: '#e5301c', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
    blue: new T.MeshBasicMaterial({ color: '#1546d8', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  };

  const NET = 13, netAt = (s, d) => { const o = s * HALF, c = centre(d); return d > 20 && (run.side(s * (HALF + 40), d) - run.side(o, d) < -9 || run.bend(d) * s < -0.2); };
  const grid = new Float64Array((ROWS + 3) * NC);
  // Full trees near the skier, simple ones further off
  function detail(ch, d) { const close = ch.i * CHUNK - d < NEAR * CHUNK; if (close === ch.close) return; ch.close = close; for (const k of ['pine', 'spruce']) ch.set[k].mesh.visible = close && ch.set[k].mesh.count > 0; ch.set.pinefar.mesh.visible = !close && ch.set.pinefar.mesh.count > 0; }
  const liftX = d => centre(d) + HALF + 17;
  const chunks = [];
  const tint = new T.Color();
  // Every resort starts in an open summit bowl, runs down through forest and ends in its village
  const forest = d => { const s = stageAt(d), t = (d - s.from) / s.len; return s.p.wood * smooth(0.05, 0.2, t) * (1 - 0.35 * smooth(0.8, 0.86, t)); }, village = d => { const s = stageAt(d); return d > s.to - 760 && d < s.to - 70; };
  // Slick patches, laid over the snow
  const iceMat = new T.MeshStandardMaterial({ color: '#7cc8f2', emissive: '#1f6fa8', emissiveIntensity: 0.18, roughness: 0.1, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  function addIce(ch, q, y0) {
    const pos = [], N = 22, at = (k, f) => { const a = k / N * Math.PI * 2, z = f * (0.84 + 0.12 * Math.sin(a * 3 + q.d) + 0.08 * Math.sin(a * 5 + q.x)), x = q.x + Math.cos(a) * q.r * z, d = q.d + Math.sin(a) * q.r * 1.8 * z; return [x, snowHeight(x, d) - y0 + 0.05, -(d - ch.i * CHUNK)]; };
    for (let j = 0; j < 4; j++) for (let k = 0; k < N; k++) { const a = at(k, j / 4), b = at(k + 1, j / 4), c = at(k, (j + 1) / 4), e = at(k + 1, (j + 1) / 4); pos.push(...a, ...b, ...c, ...b, ...e, ...c); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, iceMat); m.receiveShadow = true; m.userData.own = true; ch.extra.add(m);
  }
  const icy = (x, d) => { const c = chunkAt(d); return !!c && c.ice.some(q => ((x - q.x) / q.r) ** 2 + ((d - q.d) / q.r / 1.8) ** 2 < 0.8); };

  function makeChunk() {
    const g = new T.Group(), geo = new T.BufferGeometry(), n = NC * (ROWS + 1), idx = [];
    for (const [k, s] of [['position', 3], ['normal', 3], ['off', 1], ['uv', 2]]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s));
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < NC - 1; c++) {
      const a = r * NC + c, b = a + NC;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    geo.setIndex(idx);
    const land = new T.Mesh(geo, snowMat);
    const many = { pine: NT, spruce: NT, pinefar: NT, sapling: 24, snag: 8, rocka: 12, rockb: 12, cliff: 5, marker: 8, net: 26, chalet: 5 }, set = {};
    for (const [k, max] of Object.entries(many)) { set[k] = Forge.props(k, null, max, k !== 'pinefar'); g.add(set[k].mesh); }
    const one = {}; for (const k of ['tower', 'patrol', 'groomer', 'gun', 'sign']) { one[k] = new T.Mesh(Forge.geo(k), solid); one[k].castShadow = true; g.add(one[k]); }
    const cableGeo = new T.BufferGeometry();
    cableGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(4 * 8 * 3), 3));
    const cable = new T.LineSegments(cableGeo, lineMat);
    const chairs = [0, 1, 2, 3].map(k => { const m = new T.Mesh(Forge.geo('chair'), solid); m.castShadow = true; if (k > 1) { const p = new T.Mesh(Forge.geo('riders'), solid); p.castShadow = true; m.add(p); } return m; });
    land.receiveShadow = true; land.frustumCulled = cable.frustumCulled = false;
    const extra = new T.Group();
    g.add(land, cable, ...chairs, extra);
    scene.add(g);
    return { g, geo, set, one, cable, chairs, extra, obs: [], ice: [], i: null };
  }

  function addGate(ch, gt, y0) {
    const grp = new T.Group(), color = gt.i % 2 ? 'blue' : 'red', flags = [];
    for (const s of [-1, 1]) {
      const m = new T.Mesh(Forge.geo('gate'), cloth[color]), x = gt.x + s * gt.half; m.castShadow = true;
      if (s < 0) m.rotation.y = Math.PI; m.position.set(x, snowHeight(x + s * 0.6, gt.d) - y0, -(gt.d - ch.i * CHUNK));
      grp.add(m); flags.push(m);
    }
    const strip = new T.Mesh(dyeGeo, dye[color]);
    strip.scale.x = gt.half * 2;
    strip.rotation.set(-Math.PI / 2 - Math.atan(snowHeight(gt.x, gt.d - 0.5) - snowHeight(gt.x, gt.d + 0.5)), 0, 0);
    strip.position.set(gt.x, snowHeight(gt.x, gt.d) - y0 + 0.07, -(gt.d - ch.i * CHUNK));
    grp.add(strip);
    gt.flags = flags;
    ch.extra.add(grp);
    if (gt.state) paintGate(gt);
  }
  function paintGate(gt) {
    if (gt.flags) gt.flags.forEach(f => { f.material = gt.state > 0 ? cloth.done : cloth.miss; });
  }

  function addRamp(ch, gt, y0) {
    // A shaped kicker: banked snow sides, blue dye lines, a red lip, and a flag at each corner
    const N = 14, pos = [], col = [], C = h => new T.Color(h), snow = C('#f1f6ff'), dye = C('#2f7be8'), red = C('#e5301c'), bank = C('#cfdefa'), pole = C('#ffd61f'), zero = -ch.i * CHUNK;
    const up = t => RAMP_H * t * t, P = (sx, t, h = 0) => { const x = gt.x + sx * RAMP_HALF, d = gt.d + RAMP_AT + t * RAMP_LEN; return [x, snowHeight(x, d) - y0 + up(t) + 0.05 + h, -(d + zero)]; }, foot = (s, t) => { const x = gt.x + s * (RAMP_HALF + 0.5 + up(t) * 0.75), d = gt.d + RAMP_AT + t * RAMP_LEN + (t === 1 ? 0.7 : 0); return [x, snowHeight(x, d) - y0 - 0.25, -(d + zero)]; };
    const quad = (a, b, c, e, k) => { pos.push(...a, ...b, ...c, ...b, ...e, ...c); for (let i = 0; i < 6; i++) col.push(k.r, k.g, k.b); }, wide = [-1, -0.93, -0.87, 0.87, 0.93, 1];
    for (let i = 0; i < N; i++) {
      const a = i / N, b = (i + 1) / N;
      for (let j = 0; j < 5; j++) quad(P(wide[j], a), P(wide[j + 1], a), P(wide[j], b), P(wide[j + 1], b), i === N - 1 ? red : j === 1 || j === 3 || i === 4 || i === 9 ? dye : snow);
      quad(foot(-1, a), P(-1, a), foot(-1, b), P(-1, b), bank); quad(P(1, a), foot(1, a), P(1, b), foot(1, b), bank);
    }
    quad(P(-1, 1), P(1, 1), foot(-1, 1), foot(1, 1), bank);
    for (const s of [-1, 1]) { const f = s * 1.1, q = 0.018, both = (a, b, c, e, k) => { quad(a, b, c, e, k); quad(b, a, e, c, k); }; both(P(f - q, 0.97, -0.6), P(f + q, 0.97, -0.6), P(f - q, 0.97, 1.9), P(f + q, 0.97, 1.9), pole); both(P(f, 0.97, 1.35), P(f + s * 0.26, 0.97, 1.42), P(f, 0.97, 1.9), P(f + s * 0.26, 0.97, 1.75), red); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, solid); m.castShadow = m.receiveShadow = true; m.userData.own = true;
    ch.extra.add(m);
  }

  function fillChunk(ch, i) {
    ch.i = i; ch.obs.length = 0; ch.ice.length = 0;
    const d0 = i * CHUNK, y0 = run.y(d0), r = rng(seed * 104729 + (i + 50) * 7717);
    ch.g.position.set(0, y0, -d0);
    ch.extra.children.forEach(m => { if (m.userData.own) m.geometry.dispose(); });
    ch.extra.clear();

    // Snow surface, following the piste. One row more than is drawn on each side gives smooth joins.
    const A = ch.geo.attributes, P = A.position.array, N = A.normal.array, F = A.off.array, U = A.uv.array, gap = CHUNK / ROWS;
    for (let row = -1; row <= ROWS + 1; row++) { const d = d0 + row * gap, c = centre(d); for (let q = 0; q < NC; q++) grid[(row + 1) * NC + q] = snowHeight(c + COLS[q], d); }
    for (let row = 0, k = 0; row <= ROWS; row++) {
      const d = d0 + row * gap, c = centre(d), b = run.bend(d);
      for (let q = 0; q < NC; q++, k++) {
        const j = (row + 1) * NC + q, l = q ? q - 1 : q, m = q < NC - 1 ? q + 1 : q, sx = (grid[j - q + m] - grid[j - q + l]) / (COLS[m] - COLS[l]), sd = (grid[j + NC] - grid[j - NC]) / (2 * gap) - sx * b, len = Math.hypot(sx, 1, sd);
        P[k * 3] = c + COLS[q]; P[k * 3 + 1] = grid[j] - y0; P[k * 3 + 2] = -(d - d0);
        N[k * 3] = -sx / len; N[k * 3 + 1] = 1 / len; N[k * 3 + 2] = sd / len;
        F[k] = clamp((Math.abs(COLS[q]) - HALF + 1.5) / 4, 0, 1); U[k * 2] = COLS[q] / 7.5; U[k * 2 + 1] = d / 7.5;
      }
    }
    for (const a of ['position', 'normal', 'off', 'uv']) A[a].needsUpdate = true;

    const S = ch.set; for (const k in S) S[k].clear();
    const put = (kind, x, d, s, sy = s, sink = 0.2, ry = r() * 6.28, lean = 0.1) => {
      const b = 0.84 + r() * 0.22, y = snowHeight(x, d) - y0 - sink, rx = (r() - 0.5) * lean, rz = (r() - 0.5) * lean; tint.setRGB(b, b, b);
      S[kind].put(x, y, -(d - d0), ry, [s, sy, s], tint, rx, rz); if (kind === 'pine' || kind === 'spruce') S.pinefar.put(x, y, -(d - d0), ry, [s * (kind === 'pine' ? 1 : 0.72), sy, s * (kind === 'pine' ? 1 : 0.72)], tint, rx, rz);
    };
    // Buildings: huts in the forest now and then, a whole village near the bottom, the ski patrol at the top
    const homes = [], town = village(d0 + 30);
    const house = (o, d, ry) => { const x = centre(d) + o; homes.push([x, d]); put('chalet', x, d, 1, 1, 0.5, ry, 0); ch.obs.push({ x, d, r: 4, h: 7 }); };
    if (town) { house(-HALF - 14 - r() * 5, d0 + 12, 0.5 + r()); house(-HALF - 17 - r() * 9, d0 + 40, 0.2 + r()); house(HALF + 27 + r() * 6, d0 + 26, -0.5 - r()); if (r() < 0.6) house(-HALF - 38 - r() * 12, d0 + 28, r()); }
    else if (i > 0 && i % 6 === 2 && forest(d0) > 0.4) house(-HALF - 13, d0 + 30, 0.5);
    const clear = (x, d, gap) => homes.every(h => Math.hypot(x - h[0], d - h[1]) > gap), one = (k, on, o, d, ry, rad) => { const m = ch.one[k]; m.visible = on; if (!on) return; const x = centre(d) + o; m.position.set(x, snowHeight(x, d) - y0, -(d - d0)); m.rotation.y = ry; homes.push([x, d]); if (rad) ch.obs.push({ x, d, r: rad, h: 3 }); };
    one('patrol', i >= 0 && trek.stages.some(q => q.from > d0 - 30 && q.from <= d0 + 30), -HALF - 7, d0 + 26, 2.4, 2.6); one('groomer', i % 13 === 7, -HALF - 6, d0 + 20, 0.3, 2.2);
    one('gun', i > 0 && i % 5 === 3, -HALF - 3.5, d0 + 44, -1, 0.7); one('sign', i > 0 && i % 7 === 1, HALF + 3, d0 + 8, -0.25 + Math.PI, 0.9);

    // Safety nets where the hillside drops away or the piste bends hard
    for (const s of [-1, 1]) for (let q = 0; q < 12; q++) {
      const d = d0 + q * 5 + 2.5, o = s * (HALF + NET); if (!netAt(s, d)) continue;
      const x = centre(d) + o; S.net.put(x, snowHeight(x, d) - y0 - 0.1, -(d - d0), -Math.atan(run.bend(d)), 1, '#fff', -Math.atan((snowHeight(centre(d + 2) + o, d + 2) - snowHeight(centre(d - 2) + o, d - 2)) / 4) * -1);
    }
    for (const s of [-1, 1]) for (let q = 0; q < 2; q++) { const d = d0 + 10 + q * 30, x = centre(d) + s * (HALF + 0.8); put('marker', x, d, 1, 1, 0.1, 0, 0.12); }

    // Trees and rocks
    const wood = forest(d0 + 30); let nt = 0;
    for (let t = 0; t < 40 + 130 * wood && nt < NT - 12; t++) {
      const d = d0 + r() * CHUNK, side = r() < 0.5 ? -1 : 1, o = HALF + 2.8 + Math.pow(r(), 1.45) * 105, x = centre(d) + side * o, roll = r();
      if (roll > 0.12 + wood * 0.88 || side > 0 && Math.abs(x - liftX(d)) < 6 || !clear(x, d, 8) || o > HALF + NET - 1.5 && o < HALF + NET + 1.5) continue;
      if (o < HALF + 45 && Math.abs(snowHeight(x + 1, d) - snowHeight(x - 1, d)) > 1.7) continue;
      const s = (0.72 + r() * 0.85) * (0.75 + 0.25 * wood), kind = roll < 0.05 ? 'snag' : roll < 0.14 ? 'sapling' : Math.sin(x * 0.05 + d * 0.013) + r() * 1.4 > 0.5 ? 'pine' : 'spruce';
      if (kind === 'pine' || kind === 'spruce') nt++;
      put(kind, x, d, s, s * (0.9 + r() * 0.35)); if (kind !== 'sapling') ch.obs.push({ x, d, r: 0.45 * s + 0.12, h: 5 });
    }
    const hard = trek.t(d0), feel = stageAt(d0).p;
    if (d0 >= 60 && d0 < trek.len) for (let t = 0; t < 4; t++) if (r() < feel.ice) { const d = d0 + 8 + r() * (CHUNK - 16), x = centre(d) + (r() * 2 - 1) * (HALF - 5), q = { x, d, r: 3 + r() * 2.6 }; ch.ice.push(q); addIce(ch, q, y0); }
    if (d0 >= 60 && d0 < trek.len) for (let t = 0, want = (2.5 + hard * 12) * feel.rocks + r() * 2; t < want; t++) {
      const d = d0 + r() * CHUNK, x = centre(d) + (r() * 2 - 1) * (HALF - 1), gi = Math.floor((d - GATE0) / GATE_GAP);
      const flies = gi >= 0 && (gate(gi).ramp || gate(gi).lip);
      if (Math.abs(x - line(d)) < (flies ? 6.5 : 5.4 - hard * 1.7)) continue;
      if (gi >= -1 && [gi, gi + 1].some(q => q >= 0 && Math.abs(d - gateD(q)) < 6)) continue;
      if (r() < 0.25 + 0.4 * wood) {
        const s = 0.6 + r() * 0.5; nt++;
        put('pine', x, d, s); ch.obs.push({ x, d, r: 0.5 * s + 0.2, h: 4 });
      } else {
        const s = 0.7 + r() * 0.55, tall = r() < 0.3; // Rocks to go round, or hop
        put(tall ? 'rockb' : 'rocka', x, d, s, s, 0.15); ch.obs.push({ x, d, r: 1.15 * s, h: (tall ? 1.9 : 0.95) * s });
      }
    }
    for (let t = 0, want = 3 + (1 - wood) * 9; t < want; t++) {
      const d = d0 + r() * CHUNK, side = r() < 0.6 ? -1 : 1, o = HALF + 5 + Math.pow(r(), 1.3) * 80, x = centre(d) + side * o, s = 1 + r() * 1.8;
      if (!clear(x, d, 9) || side > 0 && Math.abs(x - liftX(d)) < 7 || Math.abs(o - HALF - NET) < 3) continue;
      put(r() < 0.5 ? 'rocka' : 'rockb', x, d, s, s, 0.3); ch.obs.push({ x, d, r: 1.2 * s, h: 1.1 * s });
    }
    for (let t = 0; t < 2 + (1 - wood) * 3; t++) { const d = d0 + r() * CHUNK, side = r() < 0.5 ? -1 : 1, x = centre(d) + side * (HALF + 42 + r() * 75); if (clear(x, d, 14)) put('cliff', x, d, 1.1 + r() * 1.3, 1 + r() * 1.4, 1.2); }
    for (const k in S) S[k].done(); ch.close = null; detail(ch, here);

    // Chairlift
    const x0 = liftX(d0), x1 = liftX(d0 + CHUNK), h0 = snowHeight(x0, d0) - y0, h1 = snowHeight(x1, d0 + CHUNK) - y0;
    ch.one.tower.position.set(x0, h0, 0);
    ch.obs.push({ x: x0, d: d0 + 0.01, r: 0.55, h: 12 });
    ch.lift = { x0, x1, h0, h1 };
    const cp = ch.cable.geometry.attributes.position; let n = 0;
    for (const s of [-1, 1]) for (let q = 0; q < 8; q++) for (const t of [q / 8, (q + 1) / 8]) { const p = liftPoint(ch.lift, s, t); cp.setXYZ(n++, p[0], p[1], p[2]); }
    cp.needsUpdate = true;

    // Gates and ramps whose start lies in this chunk
    const g0 = Math.max(0, Math.ceil((d0 - GATE0) / GATE_GAP));
    for (let q = g0; gateD(q) < d0 + CHUNK; q++) { const gt = gate(q); addGate(ch, gt, y0); if (gt.ramp) addRamp(ch, gt, y0); }
  }
  function liftPoint(l, s, t) {
    return [lerp(l.x0, l.x1, t) + s * 2.6, lerp(l.h0, l.h1, t) + 11.4 - 5.2 * t * (1 - t), -t * CHUNK];
  }

  for (let i = 0; i < BEHIND + AHEAD + 1; i++) chunks.push(makeChunk());

  let here = 0;
  function stream(d) {
    here = d; const from = Math.floor(d / CHUNK) - BEHIND, to = from + chunks.length - 1;
    const have = new Set(chunks.filter(c => c.i !== null && c.i >= from && c.i <= to).map(c => c.i));
    for (let i = from; i <= to; i++) if (!have.has(i)) fillChunk(chunks.find(c => c.i === null || c.i < from || c.i > to), i);
    for (const c of chunks) detail(c, d);
  }
  function reset(s, d = 0) {
    seed = s; gates = [];
    chunks.forEach(c => { c.i = null; });
    stream(d);
  }
  const chunkAt = d => chunks.find(c => c.i === Math.floor(d / CHUNK));

  const atmosphere = d => A.set(d);

  function update(cam, px, py, pd, time) {
    stream(pd);
    peaks.position.copy(cam.position); glint.value = 1 - now.night * 0.6;
    A.follow(cam, px, run.y(pd + 22), -pd - 22, time);
    const move = time * 2.2 / CHUNK;
    for (const c of chunks) c.chairs.forEach((m, k) => {
      const s = k < 2 ? -1 : 1, t = ((k % 2) * 0.5 + (s < 0 ? move : 1000 - move)) % 1;
      m.position.set(...liftPoint(c.lift, s, t));
    });
  }

  return { scene, now, trek, stageAt, icy, ground, snowHeight, centre, gate, gateD, paintGate, rampAt, line, reset, update, atmosphere, chunkAt, rng, clamp, lerp, grade, height: run.y, bend: run.bend, lap: run.lap, netAt, NET, HALF, GATE0, GATE_GAP };
})();
