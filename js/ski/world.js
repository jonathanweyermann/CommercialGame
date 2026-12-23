/* The mountain: slope shape, course layout, scenery, sky and time of day.
   Coordinates: x is across the slope, d is metres downhill (world z = -d). */
const World = (() => {
  const T = THREE;
  const SLOPE = 0.3, HALF = 20, CHUNK = 60, BEHIND = 2, AHEAD = 6;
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

  function centre(d) {
    const f = clamp(d / 300, 0, 1);
    return f * (26 * Math.sin(d * 0.0063) + 10 * Math.sin(d * 0.0151 + 2));
  }
  function snowHeight(x, d) {
    const o = Math.abs(x - centre(d)) - HALF;
    let h = -SLOPE * d + 1.1 * Math.sin(d * 0.052) + 0.5 * Math.sin(d * 0.121 + 1.3) + 0.5 * Math.sin(x * 0.09 + d * 0.03);
    if (o > 0) h += 0.7 * o * o / (o + 25);
    return h;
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
        x = c + side * (2 + r() * lerp(6, 11, clamp(d / 2500, 0, 1)));
      }
      const ramp = n > 1 && !(prev && prev.ramp) && (n === 3 || r() < 0.27);
      gates.push({ i: n, d, x, half: lerp(4.6, 3.3, clamp(d / 4000, 0, 1)), ramp, state: 0 });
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

  // ---------- geometry helpers ----------
  function merge(parts) {
    const pos = [], col = [], v = new T.Vector3(), c = new T.Color();
    for (const [geo, color, m] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
      c.set(color);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        if (m) v.applyMatrix4(m);
        pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b);
      }
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.computeVertexNormals();
    return out;
  }
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) =>
    new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);

  function treeGeometry() {
    const parts = [[new T.CylinderGeometry(0.22, 0.32, 1.4, 6), '#5a3a2e', at(0, 0.5, 0)]];
    [[1.95, 2.7, 1.0], [1.5, 2.4, 2.5], [1.0, 2.2, 3.9]].forEach(([r, h, y], k) => {
      parts.push([new T.ConeGeometry(r, h, 8), ['#12544a', '#176556', '#1d7561'][k], at(0, y + h / 2, 0, 0, k * 0.5, 0)]);
      // Snow sits on the upper part of each tier, a little off centre.
      parts.push([new T.ConeGeometry(r * 0.68, h * 0.62, 8), '#f4f9ff', at(0.07, y + h * 0.71, 0.05, 0, k * 0.5 + 0.35, 0)]);
    });
    return merge(parts);
  }
  function rockGeometry() {
    const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, col = [];
    const v = new T.Vector3(), rock = new T.Color('#6d6688'), snow = new T.Color('#f4f9ff');
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 0.82 + 0.3 * Math.abs(Math.sin(v.x * 7.1 + v.y * 5.3 + v.z * 9.7));
      p.setXYZ(i, v.x * k * 1.25, v.y * k * 0.85, v.z * k);
    }
    for (let i = 0; i < p.count; i += 3) {
      const c = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 > 0.42 ? snow : rock;
      for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }
  function cabinGeometry() {
    const roof = new T.CylinderGeometry(3.6, 3.6, 8.4, 3, 1);
    return merge([
      [new T.BoxGeometry(5.2, 3.6, 7), '#8a4a34', at(0, 1.4, 0)],
      [new T.BoxGeometry(5.3, 0.5, 7.1), '#5c2f26', at(0, 0.2, 0)],
      [roof, '#f6faff', new T.Matrix4().makeScale(1.05, 0.62, 1).multiply(at(0, 6.8, 0, -Math.PI / 2, 0, 0))],
      [new T.BoxGeometry(0.8, 2.2, 0.8), '#6d6688', at(1.4, 5.6, 1.6)],
      [new T.BoxGeometry(5.36, 0.95, 1.1), '#ffd873', at(0, 1.9, 1.7)],
      [new T.BoxGeometry(5.36, 0.95, 1.1), '#ffd873', at(0, 1.9, -1.7)],
      [new T.BoxGeometry(1.2, 2.1, 7.2), '#3c2030', at(0, 1.0, 0)]
    ]);
  }
  function pylonGeometry() {
    return merge([
      [new T.CylinderGeometry(0.22, 0.42, 13, 7), '#4a5a86', at(0, 5.5, 0)],
      [new T.BoxGeometry(5.6, 0.3, 0.45), '#4a5a86', at(0, 11.8, 0)],
      [new T.BoxGeometry(0.5, 0.35, 1.8), '#e5301c', at(-2.6, 11.6, 0)],
      [new T.BoxGeometry(0.5, 0.35, 1.8), '#e5301c', at(2.6, 11.6, 0)]
    ]);
  }
  function chairGeometry() {
    return merge([
      [new T.BoxGeometry(0.09, 2.3, 0.09), '#39436b', at(0, -1.15, 0)],
      [new T.BoxGeometry(1.9, 0.12, 0.6), '#e5301c', at(0, -2.4, 0)],
      [new T.BoxGeometry(1.9, 0.75, 0.1), '#e5301c', at(0, -2.0, 0.32)]
    ]);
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
    for (let x = 0; x < S; x += 16) { g.fillStyle = 'rgba(140,165,225,.17)'; g.fillRect(x, 0, 6, S); }
    for (let i = 0; i < 1100; i++) { g.fillStyle = 'rgba(120,145,215,.2)'; g.fillRect(r() * S, r() * S, 1.5, 2); }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  // ---------- time of day ----------
  const ZONES = [
    { name: 'Summit morning', top: '#1668dc', hor: '#a9dcfb', fog: '#cbe8fa', glow: '#fff6dc', sun: '#fff0d2', sunI: 2.9, amb: '#7fb2ff', low: '#dcecff', ambI: 1.5, lit: '#ffffff', shade: '#6f97dc', night: 0 },
    { name: 'Golden hour', top: '#3b78c9', hor: '#ffd08c', fog: '#ffdcae', glow: '#fff0b8', sun: '#ffb765', sunI: 2.8, amb: '#b9b8ff', low: '#ffeeda', ambI: 1.5, lit: '#ffe2b4', shade: '#9a83c8', night: 0 },
    { name: 'Alpenglow', top: '#43339c', hor: '#ff8a86', fog: '#ee9cab', glow: '#ffc79a', sun: '#ff8468', sunI: 2.6, amb: '#8878ee', low: '#ffb9c4', ambI: 1.3, lit: '#ff9f8c', shade: '#6a49a4', night: 0.25 },
    { name: 'Moonlight', top: '#0a1136', hor: '#3963b3', fog: '#2f4f94', glow: '#a9c8ff', sun: '#b5d0ff', sunI: 1.7, amb: '#4f74dd', low: '#6f8fe0', ambI: 1.25, lit: '#90b2f2', shade: '#223a7c', night: 1 }
  ];
  const ZONE_LEN = 800;
  const COLORS = ['top', 'hor', 'fog', 'glow', 'sun', 'amb', 'low', 'lit', 'shade'];
  ZONES.forEach(z => COLORS.forEach(k => { z[k] = new T.Color(z[k]); }));
  const now = { sunI: 0, ambI: 0, night: 0 };
  COLORS.forEach(k => { now[k] = new T.Color(); });

  // ---------- scene ----------
  const scene = new T.Scene();
  scene.fog = new T.Fog('#ffffff', 90, 300);
  const sunDir = new T.Vector3(-0.72, 0.56, -0.3).normalize();
  const sun = new T.DirectionalLight('#fff', 2.5);
  const amb = new T.HemisphereLight('#fff', '#fff', 1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 70, bottom: -60, near: 1, far: 260 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target, amb);

  const skyU = { top: { value: now.top }, hor: { value: now.hor }, fog: { value: now.fog }, glow: { value: now.glow }, sun: { value: sunDir }, night: { value: 0 }, time: { value: 0 } };
  const sky = new T.Mesh(new T.SphereGeometry(1500, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 top,hor,fog,glow,sun; uniform float night,time;
      float hash(vec3 p){ return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5); }
      void main(){
        vec3 d=normalize(v); float h=d.y;
        vec3 c=mix(fog,hor,smoothstep(-.06,.06,h));
        c=mix(c,top,smoothstep(.02,.55,h));
        float s=max(dot(d,sun),0.);
        c+=glow*(pow(s,9.)*.28*(1.-night*.6));
        c=mix(c,glow,smoothstep(.9982,.9988,s));
        if(night>.01){
          vec3 q=floor(d*170.); float st=step(.9975,hash(q))*smoothstep(.05,.3,h);
          c+=st*night*(.5+.5*hash(q+3.));
          float a=h-.24-.05*sin(d.x*5.+time*.15)-.025*sin(d.x*13.-time*.3);
          float band=smoothstep(0.,.03,a)*smoothstep(.3,.02,a)*(.6+.4*sin(d.x*46.+time*.8+sin(d.x*9.)*3.));
          c+=vec3(.12,.85,.6)*band*night*night*.42;
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }));
  sky.frustumCulled = false; sky.renderOrder = -3;
  scene.add(sky);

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
  const snowMat = new T.MeshStandardMaterial({ map: snowTexture(), vertexColors: true, roughness: 0.88 });
  const solid = new T.MeshLambertMaterial({ vertexColors: true });
  const lineMat = new T.LineBasicMaterial({ color: '#39436b' });
  const GEO = { tree: treeGeometry(), rock: rockGeometry(), cabin: cabinGeometry(), pylon: pylonGeometry(), chair: chairGeometry() };
  const COLS = [];
  for (let i = -30; i <= 30; i++) { const u = i / 30; COLS.push(Math.sign(u) * (Math.abs(u) * 34 + 56 * Math.pow(Math.abs(u), 3))); }
  const ROWS = 30, NC = COLS.length, NT = 110, NR = 14;

  const cloth = {
    red: new T.MeshLambertMaterial({ color: '#e5301c', emissive: '#6a1208', side: T.DoubleSide }),
    blue: new T.MeshLambertMaterial({ color: '#1546d8', emissive: '#0a2c9c', side: T.DoubleSide }),
    done: new T.MeshLambertMaterial({ color: '#ffd61f', emissive: '#7a5c00', side: T.DoubleSide }),
    miss: new T.MeshLambertMaterial({ color: '#8d88a6', side: T.DoubleSide })
  };
  const poleGeo = new T.CylinderGeometry(0.055, 0.055, 2.5, 6), flagGeo = new T.PlaneGeometry(1.35, 0.95), dyeGeo = new T.PlaneGeometry(1, 0.35);
  const dye = {
    red: new T.MeshBasicMaterial({ color: '#e5301c', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }),
    blue: new T.MeshBasicMaterial({ color: '#1546d8', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })
  };

  const liftX = d => centre(d) + HALF + 13;
  const chunks = [];
  const dummy = new T.Object3D(), tint = new T.Color();

  function makeChunk() {
    const g = new T.Group(), geo = new T.BufferGeometry(), n = NC * (ROWS + 1), idx = [];
    for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s));
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < NC - 1; c++) {
      const a = r * NC + c, b = a + NC;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    geo.setIndex(idx);
    const land = new T.Mesh(geo, snowMat);
    const trees = new T.InstancedMesh(GEO.tree, solid, NT), rocks = new T.InstancedMesh(GEO.rock, solid, NR);
    const cabin = new T.Mesh(GEO.cabin, solid), pylon = new T.Mesh(GEO.pylon, solid);
    const cableGeo = new T.BufferGeometry();
    cableGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(4 * 8 * 3), 3));
    const cable = new T.LineSegments(cableGeo, lineMat);
    const chairs = [0, 1, 2, 3].map(() => new T.Mesh(GEO.chair, solid));
    land.receiveShadow = true;
    [trees, rocks, cabin, pylon, ...chairs].forEach(m => { m.castShadow = true; });
    [land, trees, rocks, cable].forEach(m => { m.frustumCulled = false; });
    const extra = new T.Group();
    g.add(land, trees, rocks, cabin, pylon, cable, ...chairs, extra);
    scene.add(g);
    return { g, geo, trees, rocks, cabin, pylon, cable, chairs, extra, obs: [], i: null };
  }

  function addGate(ch, gt, y0) {
    const grp = new T.Group(), color = gt.i % 2 ? 'blue' : 'red', flags = [];
    for (const s of [-1, 1]) {
      const m = new T.Group(), x = gt.x + s * gt.half;
      for (const p of [0, s * 1.3]) {
        const pole = new T.Mesh(poleGeo, cloth[color]); pole.position.set(p, 1.05, 0); pole.castShadow = true; m.add(pole);
      }
      const f = new T.Mesh(flagGeo, cloth[color]); f.position.set(s * 0.65, 1.65, 0); f.castShadow = true; m.add(f); flags.push(f);
      m.position.set(x, snowHeight(x + s * 0.6, gt.d) - y0, -(gt.d - ch.i * CHUNK));
      grp.add(m);
    }
    const strip = new T.Mesh(dyeGeo, dye[color]);
    strip.scale.x = gt.half * 2;
    strip.rotation.set(-Math.PI / 2 - Math.atan(SLOPE), 0, 0);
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
    const N = 8, pos = [], col = [], snow = new T.Color('#e9f2ff'), red = new T.Color('#e5301c'), side = new T.Color('#5b8ff0');
    const P = (sx, t, top) => {
      const x = gt.x + sx * RAMP_HALF, d = gt.d + RAMP_AT + t * RAMP_LEN;
      return [x, snowHeight(x, d) - y0 + (top ? RAMP_H * t * t + 0.05 : -0.4), -(d - ch.i * CHUNK)];
    };
    const quad = (a, b, c, e, k) => { pos.push(...a, ...b, ...c, ...b, ...e, ...c); for (let i = 0; i < 6; i++) col.push(k.r, k.g, k.b); };
    for (let i = 0; i < N; i++) {
      const a = i / N, b = (i + 1) / N;
      const k = i === N - 1 || i === 3 ? red : snow;
      quad(P(-1, a, 1), P(1, a, 1), P(-1, b, 1), P(1, b, 1), k);
      quad(P(-1, a, 0), P(-1, a, 1), P(-1, b, 0), P(-1, b, 1), side);
      quad(P(1, a, 1), P(1, a, 0), P(1, b, 1), P(1, b, 0), side);
    }
    quad(P(-1, 1, 1), P(1, 1, 1), P(-1, 1, 0), P(1, 1, 0), side);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, solid); m.castShadow = m.receiveShadow = true; m.userData.own = true;
    ch.extra.add(m);
  }

  function fillChunk(ch, i) {
    ch.i = i; ch.obs.length = 0;
    const d0 = i * CHUNK, y0 = -SLOPE * d0, r = rng(seed * 104729 + (i + 50) * 7717);
    ch.g.position.set(0, y0, -d0);
    ch.extra.children.forEach(m => { if (m.userData.own) m.geometry.dispose(); });
    ch.extra.clear();

    // Snow surface, following the piste
    const A = ch.geo.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, U = A.uv.array;
    let k = 0;
    for (let row = 0; row <= ROWS; row++) {
      const d = d0 + row * CHUNK / ROWS, c = centre(d);
      for (let q = 0; q < NC; q++, k++) {
        const x = c + COLS[q], h = snowHeight(x, d), e = 0.5;
        const nx = -(snowHeight(x + e, d) - snowHeight(x - e, d)), nz = (snowHeight(x, d + e) - snowHeight(x, d - e)), l = Math.hypot(nx, 1, nz);
        P[k * 3] = x; P[k * 3 + 1] = h - y0; P[k * 3 + 2] = -(d - d0);
        N[k * 3] = nx / l; N[k * 3 + 1] = 1 / l; N[k * 3 + 2] = nz / l;
        const off = clamp((Math.abs(COLS[q]) - HALF + 2) / 5, 0, 1);
        C[k * 3] = 1 - 0.1 * off; C[k * 3 + 1] = 1 - 0.055 * off; C[k * 3 + 2] = 1;
        U[k * 2] = x / 7.5; U[k * 2 + 1] = d / 7.5;
      }
    }
    for (const a of ['position', 'normal', 'color', 'uv']) A[a].needsUpdate = true;

    // Trees and rocks
    let nt = 0, nr = 0;
    const put = (mesh, n, x, d, s, sy, sink) => {
      dummy.position.set(x, snowHeight(x, d) - y0 - sink, -(d - d0));
      dummy.rotation.set((r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.1);
      dummy.scale.set(s, sy, s); dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      const b = 0.86 + r() * 0.2; mesh.setColorAt(n, tint.setRGB(b, b, b));
    };
    const hasCabin = i > 0 && i % 4 === 2, cabD = d0 + 30, cabX = centre(cabD) - HALF - 12;
    for (let t = 0; t < 150 && nt < NT - 12; t++) {
      const d = d0 + r() * CHUNK, side = r() < 0.5 ? -1 : 1, off = HALF + 2.5 + Math.pow(r(), 1.3) * 50, x = centre(d) + side * off;
      if (side > 0 && Math.abs(x - liftX(d)) < 5.5) continue;
      if (hasCabin && Math.hypot(x - cabX, d - cabD) < 9) continue;
      const s = 0.8 + r() * 0.95;
      put(ch.trees, nt++, x, d, s, s * (0.9 + r() * 0.35), 0.2);
      ch.obs.push({ x, d, r: 0.5 * s + 0.15, h: 5 });
    }
    const hard = clamp(d0 / 3200, 0, 1);
    if (d0 >= 60) for (let t = 0, want = 3 + hard * 8 + r() * 2; t < want; t++) {
      const d = d0 + r() * CHUNK, x = centre(d) + (r() * 2 - 1) * (HALF - 1), gi = Math.floor((d - GATE0) / GATE_GAP);
      const afterRamp = gi >= 0 && gate(gi).ramp;
      if (Math.abs(x - line(d)) < (afterRamp ? 6.5 : 5 - hard * 0.8)) continue;
      if (gi >= -1 && [gi, gi + 1].some(q => q >= 0 && Math.abs(d - gateD(q)) < 6)) continue;
      if (r() < 0.62) {
        const s = 0.6 + r() * 0.5;
        put(ch.trees, nt++, x, d, s, s, 0.2);
        ch.obs.push({ x, d, r: 0.5 * s + 0.2, h: 4 });
      } else if (nr < NR) {
        const s = 0.8 + r() * 0.7;
        put(ch.rocks, nr++, x, d, s, s, 0.15);
        ch.obs.push({ x, d, r: 1.05 * s, h: 0.75 * s });
      }
    }
    for (let t = 0; t < 4 && nr < NR; t++) {
      const d = d0 + r() * CHUNK, x = centre(d) - HALF - 4 - r() * 24, s = 1 + r() * 1.8;
      if (hasCabin && Math.hypot(x - cabX, d - cabD) < 10) continue;
      put(ch.rocks, nr++, x, d, s, s, 0.2); ch.obs.push({ x, d, r: 1.1 * s, h: 0.8 * s });
    }
    ch.trees.count = nt; ch.rocks.count = nr;
    for (const m of [ch.trees, ch.rocks]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

    ch.cabin.visible = hasCabin;
    if (hasCabin) {
      ch.cabin.position.set(cabX, snowHeight(cabX, cabD) - y0, -30); ch.cabin.rotation.y = 0.5;
      ch.obs.push({ x: cabX, d: cabD, r: 4, h: 6 });
    }

    // Chairlift
    const x0 = liftX(d0), x1 = liftX(d0 + CHUNK), h0 = snowHeight(x0, d0) - y0, h1 = snowHeight(x1, d0 + CHUNK) - y0;
    ch.pylon.position.set(x0, h0, 0);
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

  function stream(d) {
    const from = Math.floor(d / CHUNK) - BEHIND, to = from + chunks.length - 1;
    const have = new Set(chunks.filter(c => c.i !== null && c.i >= from && c.i <= to).map(c => c.i));
    for (let i = from; i <= to; i++) if (!have.has(i)) fillChunk(chunks.find(c => c.i === null || c.i < from || c.i > to), i);
  }
  function reset(s) {
    seed = s; gates = [];
    chunks.forEach(c => { c.i = null; });
    stream(0);
  }
  const chunkAt = d => chunks.find(c => c.i === Math.floor(d / CHUNK));

  let zone = 0;
  function atmosphere(d) {
    const f = Math.max(0, d) / ZONE_LEN, i = Math.floor(f), t = clamp((f - i - 0.72) / 0.28, 0, 1);
    const a = ZONES[i % 4], b = ZONES[(i + 1) % 4], e = t * t * (3 - 2 * t);
    COLORS.forEach(k => now[k].lerpColors(a[k], b[k], e));
    for (const k of ['sunI', 'ambI', 'night']) now[k] = lerp(a[k], b[k], e);
    sun.color.copy(now.sun); sun.intensity = now.sunI;
    amb.color.copy(now.amb); amb.groundColor.copy(now.low); amb.intensity = now.ambI;
    scene.fog.color.copy(now.fog); skyU.night.value = now.night;
    const z = Math.floor(f + 0.14), changed = z !== zone;
    zone = z;
    return changed ? ZONES[z % 4].name : null;
  }

  function update(cam, px, py, pd, time) {
    stream(pd);
    sky.position.copy(cam.position); peaks.position.copy(cam.position);
    skyU.time.value = time;
    // Snap the shadow camera so tree shadows do not shimmer as it follows.
    const sx = Math.round(px / 2) * 2, sz = Math.round((-pd - 22) / 2) * 2, sy = Math.round(-SLOPE * -sz / 2) * 2;
    sun.target.position.set(sx, sy, sz);
    sun.position.set(sx, sy, sz).addScaledVector(sunDir, 120);
    const move = time * 2.2 / CHUNK;
    for (const c of chunks) c.chairs.forEach((m, k) => {
      const s = k < 2 ? -1 : 1, t = ((k % 2) * 0.5 + (s < 0 ? move : 1000 - move)) % 1;
      m.position.set(...liftPoint(c.lift, s, t));
    });
  }

  return { scene, now, ground, snowHeight, centre, gate, gateD, paintGate, rampAt, line, reset, update, atmosphere, chunkAt, rng, clamp, lerp, merge, at, SLOPE, HALF, GATE0, GATE_GAP };
})();
