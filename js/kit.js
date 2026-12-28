/* The engine shared by every game except Fall Line: maths, models, sky, particles, sound, controls and the run loop.
   Coordinates everywhere: x is across, d is metres travelled (world z = -d). */
const Kit = (() => {
  const T = THREE, TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Smooth value noise, 0..1, the same for everyone; NOISE is the shader version.
  const hash = (x, y) => { const s = Math.sin(x * 12.99 + y * 78.23) * 43758.5; return s - Math.floor(s); };
  // The corners of a square come up again and again, and working them out is most of the cost of building ground, so the last few thousand squares are kept
  const CELLS = 4096, cells = new Float64Array(CELLS * 6).fill(NaN);
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), k = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 20, q = k * 6; let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    if (cells[q] !== i || cells[q + 1] !== j) { cells[q] = i; cells[q + 1] = j; cells[q + 2] = hash(i, j); cells[q + 3] = hash(i + 1, j); cells[q + 4] = hash(i, j + 1); cells[q + 5] = hash(i + 1, j + 1); }
    return lerp(lerp(cells[q + 2], cells[q + 3], u), lerp(cells[q + 4], cells[q + 5], u), v);
  }
  const NOISE = `float h2(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ return vn(p)*.55+vn(p*2.03+4.)*.28+vn(p*4.1+9.)*.17; }`;

  // Three.js checks a material's shader again each time it goes from a single model to a repeated one, which is slow with
  // hundreds of models. twins() gives repeated models their own copy, which follows every change made to the original.
  const kinds = new WeakMap(), copies = new WeakSet(), depths = [0, 1].map(() => new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })); let twinId = 1e6;
  Object.defineProperty(T.InstancedMesh.prototype, 'customDepthMaterial', { configurable: true, get() { return depths[this.instanceColor ? 1 : 0]; }, set(v) { Object.defineProperty(this, 'customDepthMaterial', { value: v, writable: true, configurable: true }); } });
  function twins(scene) {
    scene.traverse(o => {
      if (!o.isInstancedMesh || Array.isArray(o.material)) return; const base = copies.has(o.material) ? Object.getPrototypeOf(o.material) : o.material, k = o.instanceColor ? 1 : 0; let t = kinds.get(base); if (!t) kinds.set(base, t = []);
      if (!t[k]) { t[k] = Object.create(base, { id: { value: twinId++ }, uuid: { value: base.uuid + k }, _listeners: { value: undefined, writable: true } }); copies.add(t[k]); } if (o.material !== t[k]) o.material = t[k];
    });
  }

  // Adds detail close to the ground, so that speed shows: soft patches everywhere, blades and flowers in grass, layers in rock (0..1)
  function meadow(mat, layers = 0) {
    mat.customProgramCacheKey = () => 'meadow' + layers + JSON.stringify(mat.userData.real || 0);
    mat.onBeforeCompile = s => {
      s.vertexShader = 'varying vec2 vU; varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 mw=modelMatrix*vec4(position,1.); vH=mw.y; vU=vec2(mw.x,position.z+mod(modelMatrix[3].z,4096.));');
      s.fragmentShader = 'varying vec2 vU; varying float vH;\n' + NOISE + '\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 k=diffuseColor.rgb; float far=vViewPosition.z, near=smoothstep(95.,12.,far); vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); float up=abs(dot(fn,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz))), wall=smoothstep(.82,.62,up);
        k*=.84+.32*fbm(vU*.16); k*=mix(1.,.8+.4*(vn(vU*2.3)*.6+vn(vU*6.1)*.4),near*.8);
        float green=smoothstep(.02,.12,k.g-max(k.r,k.b))*(1.-wall); float tuft=smoothstep(.55,.8,vn(vU*1.15+20.)); k=mix(k,k*vec3(.72,.82,.66),tuft*green*.6);
        float q=abs(fract(vH*.19+vn(vU*.11)*.7)-.5); k*=1.-${layers.toFixed(2)}*wall*.17*smoothstep(.3,.46,q); k*=1.+${layers.toFixed(2)}*wall*.14*(vn(vec2(vU.x*.3,vH*1.7))-.5); diffuseColor.rgb=k; }`);
    }; return mat;
  }

  // ---------- models ----------
  // Joins [geometry, colour, matrix] parts into one flat-shaded, vertex-coloured mesh.
  function merge(parts) {
    const pos = [], col = [], kinds = [], v = V(), c = new T.Color(); // the fourth thing in a part says what it is made of (see real.js)
    for (const [geo, color, m, kind] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
      c.set(color);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); kinds.push(Real.kind[kind] || 0); }
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    if (kinds.some(Boolean)) out.setAttribute('kind', new T.BufferAttribute(new Uint8Array(kinds), 1));
    out.computeVertexNormals();
    return out;
  }
  const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 8) => new T.CylinderGeometry(a, b, h, n);
  function canvas(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }

  // ---------- jointed rider ----------
  const UP = V(0, 1, 0), dir = V();
  function bone(m, a, b, w = 1) {
    dir.subVectors(b, a); const l = dir.length() || 0.001;
    m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, dir.divideScalar(l)); m.scale.set(w, l, 1);
  }
  function joint(a, b, len, hint) {
    const half = a.distanceTo(b) / 2;
    return V().addVectors(a, b).multiplyScalar(0.5).addScaledVector(hint, Math.sqrt(Math.max(0, len * len - half * half)));
  }
  function rider(parent, c) {
    const rig = new T.Group(); parent.add(rig);
    const mat = (color, o) => new T.MeshLambertMaterial({ color, ...o });
    const M = { top: mat(c.top), legs: mat(c.legs), skin: mat(c.skin || '#f2b48c'), hat: mat(c.hat), trim: mat(c.trim || c.top), shoe: mat(c.shoe), hand: mat(c.hand || c.skin || '#f2b48c'), dark: mat('#1d1438') };
    const add = (geo, m, p = rig) => { const o = new T.Mesh(geo, m); o.castShadow = true; p.add(o); return o; };
    const limb = (r, m) => add(new T.CapsuleGeometry(r, 1, 3, 8), m), two = f => [0, 1].map(f);
    const thighs = two(() => limb(0.115, M.legs)), shins = two(() => limb(0.09, c.shorts ? M.skin : M.legs));
    const torso = limb(0.21, M.top), hips = add(new T.SphereGeometry(0.2, 12, 8), M.legs);
    const uppers = two(() => limb(0.08, c.bare ? M.skin : M.top)), fores = two(() => limb(0.066, c.sleeves ? M.top : M.skin));
    const hands = two(() => add(new T.SphereGeometry(0.085, 8, 6), M.hand)), shoes = two(() => add(box(0.13, 0.12, 0.32), M.shoe));
    const throat = limb(0.075, M.skin), head = new T.Group(); rig.add(head);
    if (c.head === 'moto') {
      add(new T.SphereGeometry(0.22, 14, 10), M.hat, head);
      add(box(0.24, 0.13, 0.2), M.hat, head).position.set(0, -0.12, -0.17);
      add(box(0.27, 0.13, 0.1), M.dark, head).position.set(0, 0.02, -0.18);
      const peak = add(box(0.26, 0.03, 0.24), M.trim, head); peak.position.set(0, 0.13, -0.27); peak.rotation.x = -0.12;
      add(box(0.07, 0.02, 0.4), M.trim, head).position.y = 0.215;
    } else {
      add(new T.SphereGeometry(0.17, 14, 10), M.skin, head);
      for (const s of [-1, 1]) { add(new T.SphereGeometry(0.021, 6, 4), M.dark, head).position.set(s * 0.06, 0.0, -0.16); add(new T.SphereGeometry(0.04, 6, 4), M.skin, head).position.set(s * 0.17, -0.02, 0); }
      add(new T.SphereGeometry(0.03, 6, 4), M.skin, head).position.set(0, -0.045, -0.172); add(box(0.08, 0.014, 0.02), M.dark, head).position.set(0, -0.1, -0.142);
      if (c.head === 'cap') {
        add(new T.SphereGeometry(0.185, 14, 8, 0, TAU, 0, 1.45), M.hat, head).position.y = 0.02;
        const b = add(box(0.22, 0.025, 0.2), M.hat, head); b.position.set(0, 0.03, 0.22);   // worn backwards
      } else {   // loose hair
        add(new T.SphereGeometry(0.19, 14, 10, 0, TAU, 0, 1.75), M.hat, head).position.set(0, 0.02, 0.03);
        for (let i = 0; i < 5; i++) { const h = add(new T.SphereGeometry(0.085, 8, 6), M.hat, head); h.position.set((i - 2) * 0.06, -0.08 - (i % 2) * 0.05, 0.15); }
      }
    }
    // Joints in rig space: hip, chest, neck, hipX, chestX (unit vectors pointing to the figure's right), feet, hands, knee and elbow directions.
    function set(p) {
      hips.position.copy(p.hip); bone(torso, p.hip, p.chest, 1.12);
      for (const i of [0, 1]) {
        const s = i ? 1 : -1, hj = V().copy(p.hip).addScaledVector(p.hipX, s * 0.12), sh = V().copy(p.chest).addScaledVector(p.chestX, s * 0.24);
        const kn = joint(hj, p.feet[i], 0.45, p.knee[i]), eb = joint(sh, p.hands[i], 0.31, p.elbow[i]);
        bone(thighs[i], hj, kn); bone(shins[i], kn, p.feet[i]); bone(uppers[i], sh, eb); bone(fores[i], eb, p.hands[i]);
        hands[i].position.copy(p.hands[i]);
        shoes[i].position.copy(p.feet[i]); shoes[i].position.y -= 0.03; shoes[i].rotation.set(p.footX || 0, p.footY || 0, 0);
      }
      head.position.copy(p.neck); head.position.y += 0.1; bone(throat, p.chest, head.position); head.rotation.set(p.headX || 0, p.headY || 0, p.headZ || 0, 'YXZ');
    }
    return { rig, set, M, head };
  }

  // Places a group on a slope: heading 0 faces downhill (-z); n is the ground normal.
  const bx = V(), by = V(), bz = V(), basis = new T.Matrix4();
  function plant(o, x, y, d, heading, nx, ny, nz) {
    o.position.set(x, y, -d); by.set(nx, ny, nz).normalize(); bz.set(-Math.sin(heading), 0, Math.cos(heading));
    bx.crossVectors(by, bz).normalize(); bz.crossVectors(bx, by); o.quaternion.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
  }

  // ---------- sky, light and time of day ----------
  // Real air and light are less colourful than paint: skies keep most of their colour, the light in the shade keeps about half
  const KEEP = { top: 0.74, hor: 0.72, fog: 0.62, glow: 0.8, cloud: 0.55, sun: 0.82, amb: 0.5, low: 0.42 }, hsl = {};
  // and their hues stay where nature has them: blue to teal water and high sky, warm or blue horizons, never violet
  const HUE = { deep: [0.49, 0.58], face: [0.46, 0.56], sea: [0.48, 0.57], bay: [0.5, 0.58], wave: [0.45, 0.56], thin: [0.4, 0.5], top: [0.54, 0.62], amb: [0.55, 0.62], far: [0.54, 0.62], near: [0.02, 0.62], city: [0.55, 0.62] }, FREE = { glass: 1, foam: 1 };
  function natural(c, k) {
    c.getHSL(hsl, T.SRGBColorSpace); let { h, s, l } = hsl; const [a, b] = HUE[k] || [0, 1];
    if (HUE[k]) { if (h < a || h > b) { h = Math.abs(h - a) < Math.abs(h - b) ? a : b; s *= 0.8; } } else if (!FREE[k] && h > 0.62) { if (h > 0.8) h = h > 0.92 ? (h - 0.92) * 0.5 : 0.98; else h = 0.61; h %= 1; s *= 0.8; }
    return c.setHSL(h, s * (KEEP[k] ?? 0.7), l, T.SRGBColorSpace);
  }
  function atmos(scene, o) {
    const now = {}, zones = o.zones.map(z => { const q = { ...z }; for (const k in q) if (typeof q[k] === 'string' && q[k][0] === '#') q[k] = natural(new T.Color(q[k]), k); q.aurora = q.aurora || 0; q.glare = q.glare ?? 1; return q; });   // glare: how much the sun lights up the air and clouds around it
    for (const k in zones[0]) now[k] = zones[0][k].isColor ? new T.Color() : zones[0][k];
    const sunDir = V(...o.sunDir).normalize(), SUN = 1.18, SHADE = 0.8; Real.sky({ now, sunDir });
    scene.fog = new T.Fog('#fff', o.fogNear || 80, o.fogFar || 300);
    const sun = new T.DirectionalLight('#fff', 2.5), amb = new T.HemisphereLight('#fff', '#fff', 1.4), B = o.shadow || 55;
    sun.castShadow = true; sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -B, right: B, top: B, bottom: -B, near: 1, far: 280 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; scene.add(sun, sun.target, amb);
    const U = { top: { value: now.top }, hor: { value: now.hor }, fog: { value: now.fog }, glow: { value: now.glow }, cloud: { value: now.cloud }, sun: { value: sunDir }, night: { value: 0 }, veil: { value: 0 }, aurora: { value: 0 }, glare: { value: 1 }, time: { value: 0 }, size: { value: 0.99993 }, rA: Real.shared().rA };
    const sky = new T.Mesh(new T.SphereGeometry(1500, 32, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: U,
      vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 top,hor,fog,glow,cloud,sun; uniform float night,time,size,veil,aurora,glare;
        uniform sampler2D rA;
        float h2(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
        float puff(vec2 q){ return texture2D(rA,q*.043).a*.58+texture2D(rA,q*.131+.31).a*.27+texture2D(rA,q*.41+.7).a*.15; }
        void main(){
          vec3 d=normalize(v); float h=d.y;
          vec3 c=mix(fog,hor,smoothstep(-.05,.07,h)); c=mix(c,top,smoothstep(.02,.62,h)); c=mix(c,top*.82,smoothstep(.5,1.,h));
          float s=max(dot(d,sun),0.); c+=glow*pow(s,7.)*.3*(1.-night*.7)*glare;
          if(night>.01&&h>.0){ vec3 a=abs(d); vec2 sp=a.y>a.x&&a.y>a.z?d.xz/d.y:a.x>a.z?d.yz/d.x:d.xy/d.z; vec2 g=sp*95.,id=floor(g); float r=h2(id+a.xy*0.),q=length(fract(g)-.2-.6*vec2(h2(id+3.),h2(id+9.))); c+=step(.965,r)*smoothstep(.10,.0,q)*night*smoothstep(.02,.3,h)*(.25+1.3*fract(r*917.))*mix(vec3(1.,.86,.7),vec3(.75,.86,1.),fract(r*373.)); }
          if(aurora>.01&&h>.02){ vec2 q=d.xz/(h+.3); float w=vn(q*1.1+vec2(time*.04,0.))*2.2+vn(q*2.6-time*.03)*.5, b=abs(fract(q.x*.5+q.y*.22+w)-.5)*2.; float s1=pow(1.-b,5.)*(.55+.45*vn(vec2(q.x*14.+w*6.,time*.3))); c+=mix(vec3(.08,.95,.55),vec3(.5,.25,.95),smoothstep(.12,.55,h))*s1*aurora*smoothstep(.02,.14,h)*smoothstep(.95,.35,h)*.55; }
          float disc=smoothstep(size,size+.00006,s);
          c=mix(c,fog,veil*.55*(1.-smoothstep(.1,.9,h))); c+=glow*(pow(s,900.)*.55+pow(s,120.)*.16)*glare; c=mix(c,glow*mix(9.,1.35,night),disc*(1.-veil*.8));
          if(h>.012){ // heaps of cloud: thick where the noise is high, bright on the side that faces the sun
            vec2 q=d.xz/(h+.10)*1.15+vec2(time*.006,time*.002); q+=(vec2(texture2D(rA,q*.09).a,texture2D(rA,q*.09+.5).a)-.5)*.5;
            float f=puff(q), lo=.53-veil*.25, k=smoothstep(lo,lo+.17,f); vec2 to=normalize(sun.xz-d.xz*.6+.0001)*.17; float o=0.; for(int i=1;i<4;i++) o+=max(0.,puff(q+to*float(i))-lo+.03);
            float lit=exp(-o*4.2), edge=k*(1.-k)*4.; vec3 dark=mix(mix(top,hor,.55)*.62,cloud*.52,.5), bright=cloud*mix(1.08,.8,night)+glow*.14*glare;
            vec3 cl=mix(dark,bright,lit*(1.-.35*smoothstep(lo+.1,lo+.42,f))); cl+=glow*edge*(pow(s,6.)*.55+pow(s,40.)*1.1)*(1.-night*.6)*glare;
            float hi=smoothstep(.55,.85,texture2D(rA,vec2(q.x*.05+q.y*.012,q.y*.017)+.2).a)*.32*smoothstep(.08,.35,h); c=mix(c,mix(cloud,hor,.35),hi*(1.-night*.6));
            c=mix(c,mix(fog,cl,smoothstep(.0,.22,h)),k*smoothstep(.012,.11,h)*.96);
          }
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }` }));
    sky.frustumCulled = false; sky.renderOrder = o.skyFirst ? -3 : 2; scene.add(sky);   // the sky comes last: most of it is hidden, and hidden parts cost nothing
    let zone = 0; scene.userData.air = { now, sunDir }; const wet = typeof Look !== 'undefined' && o.trek ? Look.weather(scene) : null, fogN = scene.fog.near, fogF = scene.fog.far; let wx = null;
    // Returns the zone's name when a new one begins. With a trek, each stage names its own sky and weather instead.
    function set(d) {
      if (o.trek) {
        wx = o.trek.sky(d); const a = zones[wx.a % zones.length], b = zones[wx.b % zones.length]; for (const k in now) { if (now[k].isColor) now[k].lerpColors(a[k], b[k], wx.t); else if (typeof now[k] === 'number') now[k] = lerp(a[k], b[k], wx.t); }
        const dull = Math.max(wx.rain * 0.4, wx.snow * 0.3, wx.dust * 0.25); sun.color.copy(now.sun); sun.intensity = now.sunI * SUN * (1 - dull); Real.update(now, sun.intensity, Math.min(1, wx.rain * 1.3)); amb.color.copy(now.amb); amb.groundColor.copy(now.low); amb.intensity = now.ambI * SHADE * (1 + dull * 0.3); scene.fog.color.copy(now.fog); scene.fog.near = fogN * (1 - wx.fog * 0.75); scene.fog.far = fogF * (1 - wx.fog * 0.5); U.night.value = now.night; U.aurora.value = now.aurora; U.glare.value = now.glare; U.veil.value = wx.fog; return null;
      }
      const n = zones.length, f = Math.max(0, d) / o.zoneLen, i = Math.floor(f), t = smooth(0.7, 1, f - i), a = zones[i % n], b = zones[(i + 1) % n];
      for (const k in now) { if (now[k].isColor) now[k].lerpColors(a[k], b[k], t); else if (typeof now[k] === 'number') now[k] = lerp(a[k], b[k], t); }
      sun.color.copy(now.sun); sun.intensity = now.sunI * SUN; amb.color.copy(now.amb); amb.groundColor.copy(now.low); amb.intensity = now.ambI * SHADE; Real.update(now, sun.intensity, 0);
      scene.fog.color.copy(now.fog); U.night.value = now.night; U.aurora.value = now.aurora; U.glare.value = now.glare;
      const z = Math.floor(f + 0.15), changed = z !== zone && d > 1; zone = z; return changed ? zones[z % n].name : null;
    }
    function follow(cam, x, y, z, time) {
      sky.position.copy(cam.position); if (wet && wx) wet.draw(cam, clamp(time - U.time.value, 0, 0.1), wx, innerHeight, now.dust || now.fog); U.time.value = time;
      const q = v => Math.round(v / 2) * 2; sun.target.position.set(q(x), q(y), q(z)); sun.position.copy(sun.target.position).addScaledVector(sunDir, 130);
    }
    return { now, sun, sunDir, sky, set, follow, reset() { zone = 0; } };
  }

  // A distant skyline that travels with the camera. `ridge(angle)` gives heights 0..1.
  function backdrop(scene, A, o) {
    const N = o.n || 240, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const a = i / N * TAU, h = o.ridge(a); for (const y of [0, h]) pos.push(Math.sin(a) * o.radius, o.base + y * o.height, -Math.cos(a) * o.radius); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: { c: { value: A.now[o.color] }, fog: { value: A.now.fog }, lo: { value: o.base }, hi: { value: o.base + o.height }, haze: { value: o.haze }, bands: { value: o.bands || 0 }, snow: { value: o.snow || 0 }, town: { value: o.town ? 1 : 0 }, R: { value: o.radius }, sun: { value: A.sunDir }, sunC: { value: A.now.sun }, night: Real.light.rNight, rA: Real.shared().rA },
      vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 c,fog,sun,sunC; uniform float lo,hi,haze,bands,snow,town,R,night; uniform sampler2D rA;
        float h2(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
        void main(){ float t=(v.y-lo)/(hi-lo), a=atan(v.x,-v.z)*R; vec3 k=c, out3=normalize(vec3(-v.x,0.,-v.z)), side=vec3(-out3.z,0.,out3.x);
          if(town>.5){ // a real skyline: blocks of different greys with rows of windows
            float b=floor(a/17.), s=h2(vec2(b,3.)), f=fract(a/17.); vec2 w=vec2(a/(1.9+s),v.y/(2.7+s)); float win=step(.28,fract(w.x))*step(.34,fract(w.y)); k*=.72+.5*s; k*=mix(1.,.62,smoothstep(.45,.55,f)); k=mix(k,k*.66,win*(1.-night)*.7); k+=vec3(1.,.76,.42)*win*night*step(.62,h2(floor(w)+b))*.8;
          } else { // gullies and ridges lit from the side, layers where there are bands, snow on top where it lies
            vec4 g=texture2D(rA,vec2(a/520.,v.y/900.)), m=texture2D(rA,vec2(a/150.,v.y/300.)), z=texture2D(rA,vec2(a/46.,v.y/70.)); vec2 n=(g.rg-.5)*1.5+(m.rg-.5)*1.1+(z.rg-.5)*.6; vec3 N=normalize(out3*.75+vec3(0.,.5,0.)-side*n.x*2.4-vec3(0.,n.y*1.6,0.)); float l=max(dot(N,sun),0.);
            float lay=texture2D(rA,vec2(a/2600.,v.y/95.)).a; k*=1.-bands*.38*smoothstep(.4,.62,lay)+bands*.12; k*=(.62+.4*g.a)*(.7+.42*z.b); float cap=snow*smoothstep(-.06,.10,t-.52+(m.a-.5)*.36+(z.a-.5)*.14)*smoothstep(-.5,.35,N.y-abs(n.x)*.7); k=mix(k,vec3(.93,.96,1.),cap); k*=.5+.95*l*mix(vec3(1.),sunC,.6);
          }
        gl_FragColor=vec4(mix(fog,k,smoothstep(.0,.6,t)*haze),1.);
        #include <colorspace_fragment>
      }` }));
    m.frustumCulled = false; m.renderOrder = A.sky.renderOrder > 0 ? 1.5 : -2; scene.add(m); return m;
  }

  // Far mountains as a real height field round the camera: sharp crests with spurs, rock where it is steep, snow where it lies, woods lower down
  function range(o) {
    const N = 720, R = 44, { radius, height, base, teeth, seed: s = 1 } = o, deep = o.deep || height * 1.6, pos = [], idx = [], K = teeth / radius, fold = (x, y) => 1 - Math.abs(noise(x + 200, y + 200) * 2 - 1);
    const peak = (x, z) => { const wx = x + (noise(x * 1.7 + 60, z * 1.7 + 9) - 0.5) * 0.55, wz = z + (noise(x * 1.7 + 7, z * 1.7 + 80) - 0.5) * 0.55; let h = 0, w = 1, a = 0.62, f = 1; for (let k = 0; k < 6; k++) { let n = fold(wx * f + s + k * 17, wz * f + s * 2 + k * 5); n *= n; h += n * a * w; w = Math.min(1, 0.25 + n * 1.1); a *= 0.46; f *= 2.13; } return h; };
    const table = (x, z) => { const wx = x + (noise(x * 3 + 5, z * 3) - 0.5) * 0.3 + (noise(x * 9, z * 9 + 5) - 0.5) * 0.09, wz = z + (noise(x * 3 + 50, z * 3 + 7) - 0.5) * 0.3 + (noise(x * 9 + 31, z * 9) - 0.5) * 0.09, n = noise(wx + s * 3 + 100, wz + s + 100), top = 0.5 + 0.5 * noise(x * 0.8 + s + 60, z * 0.8 + 70); return smooth(0.3, 0.57, n) * 0.26 + (smooth(0.57, 0.605, n) * 0.45 + smooth(0.66, 0.69, n) * 0.29) * top + 0.025 * noise(x * 6 + 40, z * 6 + 40); }; // flat tops, sheer walls and a skirt of rubble
    for (let i = 0; i <= N; i++) for (let j = 0; j <= R; j++) {
      const a = (i % N) / N * TAU, t = j / R, rad = radius - (1 - t) * deep, x = Math.sin(a) * rad, z = -Math.cos(a) * rad, e = Math.min(1, t / 0.8), env = e * e * (3 - 2 * e);
      pos.push(x, base + height * env * (o.bands ? 0.06 + table(x * K, z * K) : 0.2 + 1.05 * peak(x * K, z * K)), z);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const white = new T.Color('#ffffff');
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { lit: { value: o.lit || white }, shade: { value: o.shade }, fog: { value: o.fog }, sun: { value: o.sun }, sunC: { value: o.sunC || white }, self: { value: o.lit ? 0 : 1 }, wood: { value: o.wood || 0 }, bands: { value: o.bands || 0 }, lo: { value: base + height * 0.12 }, hi: { value: base + height * 0.85 }, haze: { value: o.haze }, R: { value: radius }, night: Real.light.rNight, rA: Real.shared().rA },
      vertexShader: 'varying vec3 v,n; void main(){ v=position; n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 v,n; uniform vec3 lit,shade,fog,sun,sunC; uniform float lo,hi,haze,R,self,wood,night,bands; uniform sampler2D rA;
        void main(){
          float a=atan(v.x,-v.z)*R; vec3 N=normalize(n); if(dot(N,-v)<0.) N=-N; vec4 g=texture2D(rA,vec2(a,v.y)/210.), m=texture2D(rA,vec2(a,v.y*1.4)/64.); vec3 side=normalize(vec3(-v.z,0.,v.x)); N=normalize(N-side*((g.r-.5)*1.1+(m.r-.5)*.7)-vec3(0.,(g.g-.5)*.8+(m.g-.5)*.5,0.));
          float l=smoothstep(-.15,.8,dot(N,normalize(sun*vec3(1.,.7,1.)))), rock=smoothstep(.60,.34,N.y+(g.a-.5)*.5+(m.a-.5)*.3)*.9;
          vec3 li=mix(lit,mix(vec3(1.),sunC,.55)*mix(1.,.24,night),self), sh=shade; float dry=self*smoothstep(.02,.22,(shade.r-shade.b)/max(shade.r,.001)); dry=max(dry,step(.01,bands)); // red country has bare rock, not snow
          vec3 c=mix(sh*.86,li,l), st=mix(sh*.30,mix(sh,li,.4)*.52,l)*(.7+.6*m.b); c=mix(c,sh*mix(vec3(1.),sunC,.4*(1.-night))*(.42+1.05*l),dry); st=mix(st,c*(.72+.5*m.b),step(.01,bands)); { float lay=texture2D(rA,vec2(a/1900.,v.y/80.)).a, fine=texture2D(rA,vec2(a/900.,v.y/21.)).a; float q=(1.-bands*.42*smoothstep(.42,.6,lay)+bands*.16*smoothstep(.55,.4,lay))*(1.-bands*.22*smoothstep(.45,.6,fine)); c*=q; st*=q; } c=mix(c*(.93+.1*g.a),st,rock);
          float t=(v.y-lo)/(hi-lo), w=wood*(1.-dry)*smoothstep(.62,.46,t+(g.a-.5)*.5+(m.a-.5)*.25); c=mix(c,mix(vec3(.035,.06,.05),vec3(.10,.15,.08),l)*(.6+.8*m.b)*mix(1.,.3,night),w);
          gl_FragColor=vec4(mix(fog,c,smoothstep(lo,hi,v.y)*haze),1.);
          #include <colorspace_fragment>
        }` });
    // Cut like a cake, so that only the slices in view are drawn
    const all = new T.Group(), CUTS = 12; for (let k = 0; k < CUTS; k++) { const q = new T.BufferGeometry(), per = N / CUTS * R * 6, part = idx.slice(k * per, (k + 1) * per), box = new T.Box3(), v = V(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(part); for (const i of part) box.expandByPoint(v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new T.Sphere()); const m = new T.Mesh(q, mat); m.renderOrder = 1.5; all.add(m); }
    return all;
  }

  // Tells the graphics card that these numbers change every frame, which makes sending them much cheaper
  const live = (...list) => { for (const a of list) if (a) a.setUsage(T.DynamicDrawUsage); };

  // ---------- particles ----------
  function particles(scene, N = 900) {
    const pos = new Float32Array(N * 3), info = new Float32Array(N * 2), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), size = new Float32Array(N), grav = new Float32Array(N), grow = new Float32Array(N);
    const g = new T.BufferGeometry(), px = { value: 800 }, c = new T.Color();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('info', new T.BufferAttribute(info, 2)); g.setAttribute('tint', new T.BufferAttribute(col, 3)); live(...Object.values(g.attributes));
    const pts = new T.Points(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { px, ...Real.haze() },
      vertexShader: 'attribute vec2 info; attribute vec3 tint; uniform float px; varying float a, big; varying vec2 cut; varying vec3 k; void main(){ k=tint; big=smoothstep(.22,.7,info.x); cut=fract(vec2(tint.r*3.1+float(gl_VertexID)*.377,float(gl_VertexID)*.619)); vec4 m=modelViewMatrix*vec4(position,1.); a=info.y*smoothstep(.7,4.,-m.z); gl_Position=projectionMatrix*m; gl_PointSize=min(info.x*px/max(.6,-m.z),px*.45); }',
      fragmentShader: `uniform sampler2D rA; varying float a, big; varying vec2 cut; varying vec3 k; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q); if(r>.5) discard;
        vec4 n=texture2D(rA,q*.22+cut), n2=texture2D(rA,q*.6+cut.yx); float puff=smoothstep(.5,.0,r+(.5-n.a)*.42+(.5-n2.a)*.16); // big ones are torn clouds, small ones are drops
        gl_FragColor=vec4(k*mix(1.,.80+.34*n2.a-q.y*.28,big),a*mix(smoothstep(.5,.2,r),puff*.62,big));
        #include <colorspace_fragment>
      }` }));
    pts.frustumCulled = false; scene.add(pts); let head = 0;
    function puff(x, y, z, vx, vy, vz, s, t, color = '#fff', gr = 9, gw = 0.7) {
      const i = head; head = (head + 1) % N; pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); life[i] = max[i] = t; size[i] = s; grav[i] = gr; grow[i] = gw;
      if (color.isColor) c.copy(color); else c.set(color); col.set([c.r, c.g, c.b], i * 3);
    }
    function burst(x, y, z, n, power, s, color, gr) { for (let i = 0; i < n; i++) puff(x + rnd(0.4), y + 0.15, z + rnd(0.4), rnd(power), Math.random() * power, rnd(power), s * (0.5 + Math.random()), 0.45 + Math.random() * 0.6, Array.isArray(color) ? color[i % color.length] : color, gr); }
    function update(dt, cam, h) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) { info[i * 2 + 1] = 0; continue; }
        life[i] -= dt; const k = i * 3, t = Math.max(0, life[i] / max[i]), drag = Math.max(0, 1 - 1.5 * dt); vel[k + 1] -= grav[i] * dt;
        for (let j = 0; j < 3; j++) { vel[k + j] *= drag; pos[k + j] += vel[k + j] * dt; }
        info[i * 2] = size[i] * (1 + (1 - t) * grow[i]); info[i * 2 + 1] = Math.min(1, t * 1.6) * 0.85;
      }
      for (const a of ['position', 'info', 'tint']) g.attributes[a].needsUpdate = true;
      px.value = h / (2 * Math.tan(cam.fov * Math.PI / 360));
    }
    return { puff, burst, update, clear() { life.fill(0); } };
  }

  // ---------- recycled stretches of world ----------
  function stream({ len, behind, ahead, make, fill }) {
    const all = [...Array(behind + ahead + 1)].map(() => Object.assign(make(), { i: null }));
    function update(d) {
      const from = Math.floor(d / len) - behind, to = from + all.length - 1, have = new Set(all.map(c => c.i));
      for (let i = from; i <= to; i++) if (!have.has(i)) { const c = all.find(q => q.i === null || q.i < from || q.i > to); c.i = i; fill(c, i); }
    }
    return { all, update, reset(d = 0) { all.forEach(c => { c.i = null; }); update(d); }, at: d => all.find(c => c.i === Math.floor(d / len)) };
  }
  // Ground mesh whose columns follow the course. Call shape(i) to refill it, or part(i, from, to) to do some of its rows.
  function strip({ cols, rows, len, mat, centre, height, color, uv, base }) {
    const nc = cols.length, n = nc * (rows + 1), geo = new T.BufferGeometry(), idx = [];
    for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s));
    for (let r = 0; r < rows; r++) for (let c = 0; c < nc - 1; c++) { const a = r * nc + c, b = a + nc; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    geo.setIndex(idx); if (mat.isMeshLambertMaterial || mat.isMeshStandardMaterial) Real.as(mat, { ground: true }); const mesh = new T.Mesh(geo, mat); mesh.receiveShadow = true; mesh.frustumCulled = false;
    const out = [1, 1, 1];
    function part(i, from, to) {
      const A = geo.attributes, P = A.position.array, N = A.normal.array, C = A.color.array, W = A.uv.array, d0 = i * len, y0 = base(d0); let k = from * nc;
      for (let r = from; r <= to; r++) {
        const d = d0 + r * len / rows, c = centre(d);
        for (let q = 0; q < nc; q++, k++) {
          const x = c + cols[q], e = 0.35, h = height(x, d), nx = height(x - e, d) - height(x + e, d), nz = height(x, d + e) - height(x, d - e), l = Math.hypot(nx, 2 * e, nz);
          P[k * 3] = x; P[k * 3 + 1] = h - y0; P[k * 3 + 2] = d0 - d; N[k * 3] = nx / l; N[k * 3 + 1] = 2 * e / l; N[k * 3 + 2] = nz / l;
          color(x, d, cols[q], out); C[k * 3] = out[0]; C[k * 3 + 1] = out[1]; C[k * 3 + 2] = out[2]; W[k * 2] = (uv.follow ? cols[q] : x) / uv.x; W[k * 2 + 1] = d / uv.d;
        }
      }
      for (const a of ['position', 'normal', 'color', 'uv']) A[a].needsUpdate = true;
    }
    return { mesh, part, shape: i => part(i, 0, rows) };
  }
  const dummy = new T.Object3D(), tint = new T.Color();
  // Instanced props: put(...) while filling, then done(). A group that is empty or out of view is not drawn.
  function props(geo, mat, max, shadow = true) {
    const m = Real.leafy(new T.InstancedMesh(geo, mat, max)); m.castShadow = shadow; m.receiveShadow = false; m.count = 0; m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    return {
      mesh: m, clear() { m.count = 0; },
      put(x, y, z, ry = 0, s = 1, color = '#fff', rx = 0, rz = 0) {
        if (m.count >= max) return; const q = Array.isArray(s) ? s : [s, s, s];
        dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(...q); dummy.updateMatrix(); m.setMatrixAt(m.count, dummy.matrix);
        m.setColorAt(m.count, color.isColor ? color : tint.set(color)); m.count++;
      },
      done() { m.visible = m.count > 0; if (m.count) m.computeBoundingSphere(); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
    };
  }

  // ---------- sound (all synthesised) ----------
  function sound(cfg) {
    let ctx, master, music, noise, muted = false, next = 0, step = 0; const layers = {};
    const NOTE = n => 440 * Math.pow(2, (n - 69) / 12), M = cfg.music, AIR = 0.12;   // wind, water and dirt stay far below the music: at full strength they are just static
    function start() {
      if (ctx) { ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
      const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const b = noise.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
      for (const k in cfg.layers) {
        const [type, f, q, level = type === 'engine' ? 1 : AIR] = cfg.layers[k], fl = ctx.createBiquadFilter(), g = ctx.createGain(); g.gain.value = 0; let src;
        if (type === 'engine') {   // two detuned saws through a low-pass
          fl.type = 'lowpass'; fl.frequency.value = 900; fl.Q.value = 2; src = [1, 1.007, 0.5].map(m => { const s = ctx.createOscillator(); s.type = m === 0.5 ? 'square' : 'sawtooth'; s.frequency.value = f * m; s.connect(fl); s.start(); return [s, m]; });
        } else { fl.type = type; fl.frequency.value = f; fl.Q.value = q; const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = Math.max(900, f * 1.2); s.connect(soft); soft.connect(fl); s.start(0, Math.random() * 2); }
        fl.connect(g); g.connect(master); layers[k] = { g, fl, src, level };
      }
      music = ctx.createGain(); music.gain.value = 0; music.connect(master); next = ctx.currentTime + 0.1;
    }
    const time = () => ctx ? ctx.currentTime : 0;
    function set(k, gain, freq) {
      const l = layers[k]; if (!l) return; const t = ctx.currentTime; l.g.gain.setTargetAtTime(gain * l.level, t, 0.07);
      if (freq) { if (l.src) { l.src.forEach(([s, m]) => s.frequency.setTargetAtTime(freq * m, t, 0.05)); l.fl.frequency.setTargetAtTime(500 + freq * 7, t, 0.05); } else l.fl.frequency.setTargetAtTime(freq, t, 0.07); }
    }
    function tone(n, { t = 0, len = 0.3, vol = 0.2, type = 'triangle', to = 0, out = master, hz = 0, abs = 0 } = {}) {
      if (!ctx) return; const w = abs || time() + t, o = ctx.createOscillator(), g = ctx.createGain(), f = hz || NOTE(n);
      o.type = type; o.frequency.setValueAtTime(f, w); if (to) o.frequency.exponentialRampToValueAtTime(to, w + len);
      g.gain.setValueAtTime(0.0001, w); g.gain.exponentialRampToValueAtTime(vol, w + 0.007); g.gain.exponentialRampToValueAtTime(0.0001, w + len);
      o.connect(g); g.connect(out); o.start(w); o.stop(w + len + 0.02);
    }
    function hiss({ t = 0, len = 0.15, vol = 0.2, f = 3000, type = 'highpass', out = master, abs = 0, q = 0.7 } = {}) {
      if (!ctx) return; const w = abs || time() + t, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(vol, w); g.gain.exponentialRampToValueAtTime(0.0001, w + len);
      s.connect(fl); fl.connect(g); g.connect(out); s.start(w, Math.random() * 2, len + 0.05);
    }
    function update(active, heat = 0) {   // heat 0..1 adds the lead line
      if (!ctx) return; const t = ctx.currentTime; music.gain.setTargetAtTime(active ? 0.5 : 0.2, t, 0.2); if (next < t) next = t + 0.05;
      const beat = 60 / M.bpm / 4, on = (p, i) => p && p[i % p.length] !== '.';
      while (next < t + 0.18) {
        const i = step % 16, bar = Math.floor(step / 16), c = M.chords[bar % M.chords.length], o = { abs: next + (i % 2 ? (M.swing || 0) * beat : 0), out: music };
        if (on(M.bass, i)) tone(c[0] - 12 + (M.bass[i] === 'o' ? 12 : 0), { ...o, len: beat * 1.8, vol: 0.22, type: M.bassType || 'triangle' });
        const n = M.arp[(step) % M.arp.length]; if (n !== '.') tone(c[+n % c.length] + 12 * Math.floor(+n / c.length) + (M.up || 12), { ...o, len: M.ring || 0.24, vol: M.arpVol || 0.08, type: M.lead });
        if (active) {
          if (on(M.kick, i)) tone(0, { ...o, hz: 140, to: 42, len: 0.14, vol: 0.38, type: 'sine' });
          if (on(M.snare, i)) hiss({ ...o, len: 0.13, vol: 0.16, f: 1700, type: 'bandpass' });
          if (on(M.hat, i)) hiss({ ...o, len: 0.04, vol: 0.05, f: 7500 });
          if (heat > 0.45 && on(M.melody && M.melody.on, step % (M.melody ? M.melody.on.length : 1))) { const m = M.melody.notes, k = Math.floor(step / 2) % m.length; tone(m[k], { ...o, len: 0.22, vol: 0.06, type: 'square' }); }
        }
        step++; next += beat;
      }
    }
    return { start, set, tone, hiss, update, get on() { return !!ctx; }, mute(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.03); }, sleep() { if (ctx) ctx.suspend(); }, wake() { if (ctx) ctx.resume(); } };
  }

  // ---------- the run loop ----------
  function run(game) {
    Shell.build(game); const $ = Shell.$, G = { state: 'title', overT: 0, shake: 0 }, S = game.sound, id = game.id, trek = game.trek; if (trek) Trek.mount(trek, d => begin(d));
    let muted = Arcade.store.get('muted', false);

    // Controls: a stick (keys, Pad's on-screen one or gamepad), one action button that can be held, and quick taps for tricks.
    const held = new Set(), I = { x: 0, y: 0, hold: false, ease: false, buffer: 0, taps: [] };
    const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
    let padHeld = false, padDir = '', padAct = false, actHeld = false, keyHeld = false;
    const tap = k => { if (G.state === 'play') { I.taps.push(k); if (I.taps.length > 3) I.taps.shift(); } };
    function press() {
      if (Live.watching) return; if (G.state === 'play') I.buffer = 0.14; else if (G.state === 'title' && Shell.waiting) Shell.waiting(); else if (G.state === 'title' || (G.state === 'over' && G.overT > 1.5)) begin(); else if (G.state === 'pause') pause(false);
    }
    const thumbs = Pad.make({ view: $('view'), pad: game.pad, press, tap, play: () => G.state === 'play', air: () => G.grounded === false });
    function pad() {
      const p = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!p) { padAct = false; return [0, 0]; }
      const b = i => !!(p.buttons[i] && p.buttons[i].pressed), dz = v => Math.abs(v) < 0.18 ? 0 : v; padAct = b(0) || b(7);
      if ((padAct || b(9)) && !padHeld) press(); padHeld = padAct || b(9);
      const x = dz(p.axes[0] || 0) + b(15) - b(14), y = -dz(p.axes[1] || 0) + b(12) - b(13), k = b(2) ? 'l' : b(1) ? 'r' : b(3) ? 'u' : Math.abs(x) > 0.6 ? (x > 0 ? 'r' : 'l') : Math.abs(y) > 0.6 ? (y > 0 ? 'u' : 'd') : '';
      if (k && k !== padDir) tap(k); padDir = k; return [x, y];
    }
    function read() {
      const [px, py] = pad(); let x = held.has('r') - held.has('l') + px, y = held.has('u') - held.has('d') + py;
      const [tx, ty] = thumbs.read(); x += tx; y += ty; I.ease = thumbs.ease && !x;
      I.x = clamp(x, -1, 1); I.y = clamp(y, -1, 1); I.hold = keyHeld || padAct || actHeld || thumbs.hold;
    }
    I.take = () => { const b = I.buffer > 0; I.buffer = 0; return b; };

    function say(text, cls = '') {
      const e = Arcade.el('div', cls, text), hint = cls.includes('hint'), b = hint ? $('hints') : $('pops'); b.append(e);
      while (b.children.length > (hint ? 1 : 3)) b.firstChild.remove(); setTimeout(() => e.remove(), hint ? 3600 : 1150);
    }
    function combo(text) { const e = $('combo'); if (e.textContent !== text) e.textContent = text; }
    function buzz(ms) { if (coarse && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* not allowed */ } }
    function setState(s) { G.state = s; document.body.dataset.state = s; $('pause').hidden = s !== 'pause'; $('over').hidden = true; }
    const carry = trek && game.carry, keep = carry ? carry.keys.split(' ') : [];
    function stash() { if (carry) Trek.stash(trek, G, keep, { got: letters ? letters.got.map(Number) : 0, x: carry.pack ? carry.pack(G) : 0 }); }
    // d: where to start, in metres. had: a saved run to carry on from
    function begin(d, had) {
      if (Live.watching) return; if (!(had && had.g)) { had = null; Arcade.runs.drop(id); } else Live.reuse(had.seed); d = had ? Math.max(0, had.d - carry.lead) : typeof d === 'number' ? d : 0; game.reset(G, false, d); if (trek) Trek.begin(trek, G, d); if (had) { Trek.unstash(G, had, keep); if (carry.unpack && had.x) carry.unpack(G, had.x); } Live.start(id); if (letters) { letters.reset(G.d); if (had && Array.isArray(had.got)) letters.unpack([had.got, null]); } G.overT = 0; G.shake = 0; I.buffer = 0; I.taps.length = 0; $('pops').textContent = $('hints').textContent = ''; combo(''); FX.clear(); cut = true;
      S.start(); Arcade.startRun(id, had); setState('play'); if (document.activeElement) document.activeElement.blur(); if (game.intro) say(coarse ? game.intro[1] : game.intro[0], 'hint');
    }
    function pause(on) {
      if (Live.watching) return; if (on && G.state === 'play') { setState('pause'); stash(); S.sleep(); $('resume').focus(); if (trek) Trek.paused(G.d); }
      else if (!on && G.state === 'pause') { setState('play'); S.wake(); held.clear(); keyHeld = actHeld = false; thumbs.clear(); document.activeElement.blur(); }
    }
    const pack = () => ({ ...(game.live ? game.live.pack(G) : {}), ...(letters ? { _L: letters.pack() } : {}) });
    function finish(title, stats, note, win = false) { if (G.state !== 'play' || G.won > 0 && !win) return; Arcade.runs.drop(id); Live.end(G, pack); G.overT = 0; setState('over'); $('hints').textContent = ''; combo(''); buzz(120); Shell.over({ score: G.score, title, stats, note, win }); if (trek) Trek.ended(G.d, win); }
    // A crash that costs a life; the last one ends the run
    function hurt(title) { if (!trek || !Trek.hurt(G, say)) return false; [62, 58, 55, 50].forEach((n, i) => S.tone(n, { t: i * 0.17, len: 0.7, vol: 0.2 })); finish(title || 'Out of lives', game.stats(G), `Reached stage ${G.stage + 1}`); return true; }

    const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: !coarse || typeof Look === 'undefined', powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    const cam = new T.PerspectiveCamera(60, 1, 0.2, 2400), scene = game.scene, FX = game.fx, pos = V(), look = V(); let W = 1, H = 1, ratio = Live.embedded ? 1 : Math.min(devicePixelRatio || 1, SHARP), cut = true;
    function resize() { W = innerWidth || 1; H = innerHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); cam.aspect = W / H; }
    addEventListener('resize', resize); resize();
    // Camera helper: eases towards a position and target; k is stiffness for [sideways, up, along].
    const C = {
      cam, get tall() { return cam.aspect < 1; }, cut() { cut = true; },
      aim(p, l, fov, dt, k = [9, 9, 60], roll = 0, clock = 0) {
        if (cut) { pos.copy(p); look.copy(l); cam.fov = fov; cut = false; }
        else { ['x', 'y', 'z'].forEach((a, i) => { pos[a] = damp(pos[a], p[a], k[i], dt); look[a] = damp(look[a], l[a], k[i], dt); }); }
        cam.position.copy(pos); if (!calm && G.shake > 0) { const s = G.shake * 0.3; cam.position.x += Math.sin(clock * 47) * s; cam.position.y += Math.sin(clock * 61) * s; }
        cam.lookAt(look); if (!calm) cam.rotateZ(roll);
        if (cam.aspect < 0.8) fov = Math.min(92, fov * 1.2); cam.fov = damp(cam.fov, fov, 4, dt); cam.updateProjectionMatrix();
      }
    };
    const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, hud = {}; ['score', 'mult', 'speed', 'dist', 'gap', 'gapfill', 'danger'].forEach(k => { hud[k] = $(k); });
    function drawHud() {
      Shell.tick(G.score, say); if (trek) Trek.hud(G); const h = game.hud(G); put(hud.score, Math.round(G.score).toLocaleString()); put(hud.mult, h.mult); hud.mult.className = h.hot ? 'hot' : ''; put(hud.speed, String(Math.round(h.speed * 3.6))); put(hud.dist, h.right);
      put(hud.gap, h.meter); hud.gapfill.style.transform = `scaleX(${clamp(h.fill, 0, 1)})`; const cl = h.near ? 'near' : ''; if (hud.danger.className !== cl) hud.danger.className = cl;
    }
    let last = 0, clock = 0, sort = 0; const lens = typeof Look !== 'undefined' ? Look.make(renderer) : null, gate = trek && trek.o.place ? Trek.gates(scene, trek) : null, rear = game.rear && new T.PerspectiveCamera(66, 3, 0.1, 4000), glass = $('mirror'); let seen = 0;
    const api = { G, I, say, combo, finish, hurt, buzz, camera: C, held, $, trek };
    const letters = game.letters ? Letters(scene, { ...game.letters, say, tone: S.tone }) : null; api.letters = letters;
    function step(dt) { read(); I.buffer = Math.max(0, I.buffer - dt); G.shake = Math.max(0, G.shake - dt * 1.8); game.step(dt, api); if (trek && G.state === 'play') { const was = G.stage, r = Trek.step(trek, G, dt, say, S.tone); if (G.stage !== was && game.stage) game.stage(G, api); if (G.won > 0 && game.coast) game.coast(G, dt); if (r) finish(`You beat ${Arcade.GAMES[id].name}`, game.stats(G), G.from ? '' : 'Finished', true); } if (letters && G.state === 'play' && !(G.down > 0)) letters.step(G); }
    function render(dt) {
      game.draw(dt, clock, api); if (--sort < 0) { sort = 90; twins(scene); } if (sort % 8 === 0) Forge.level(cam); if (gate) gate(G.d); if (trek && G.won > 0 && dt > 0) { const p = trek.o.place(G.d); Trek.confetti(FX, cam.position.x * 0.5 + p.x * 0.5, p.y, p.z + (p.near || 0), dt); } if (letters) letters.draw(clock); FX.update(dt, cam, H * ratio); renderer.shadowMap.needsUpdate = true; renderer.setViewport(0, 0, W, H); renderer.setScissorTest(false); if (lens) lens.render(scene, cam, clock, calm || G.state !== 'play' ? 0 : clamp((G.v - 18) / 30, 0, 1)); else renderer.render(scene, cam);
      if (rear) { // a rear-view mirror drawn into the frame that the page provides
        const show = (G.state === 'play' || G.state === 'pause') && game.rear(G, rear); glass.classList.toggle('on', show); if (!show) seen = 0;
        if (show) { const r = glass.getBoundingClientRect(), b = 4, x = r.left + b, y = H - r.bottom + b, w = r.width - 2 * b, h = r.height - 2 * b; if (lens) lens.inset(scene, rear, x, y, w, h, seen++ % (game.rearEvery || 1) === 0); else { renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true); renderer.render(scene, rear); renderer.setScissorTest(false); } }
      }
      if (G.state === 'play') drawHud();
    }
    function advance(dt) {
      if (view2) { clock += dt; if (G.state === 'play') { G.shake = Math.max(0, G.shake - dt * 1.8); view2.apply(dt); } render(dt); return; }
      if (G.state !== 'pause') clock += dt;
      if (G.state === 'play') for (let left = dt; left > 1e-5 && G.state === 'play';) { const s = Math.min(left, 1 / 90); step(s); left -= s; }
      if (G.state === 'play') Live.frame(G, dt, pack);
      else if (G.state === 'over') { const b = G.overT; G.overT += dt; G.shake = Math.max(0, G.shake - dt * 1.8); if (b < 1.3 && G.overT >= 1.3) { $('over').hidden = false; ($('nameform').hidden || coarse ? $('again') : $('nameinput')).focus(); } }
      render(G.state === 'pause' ? 0 : dt); if (S.on && G.state !== 'pause') game.hear(S, G);
    }
    const pace = pacer(lens ? lens.level : 1, coarse ? 0 : 1, ratio, (l, r) => { if (lens) lens.level = l; if (r !== ratio) { ratio = r; resize(); } }, 70, id);
    function frame(t) {
      requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t;
      pace.tick(raw);
      advance(clamp(raw, 0, 0.05));
    }

    const typing = e => e.target.tagName === 'INPUT';
    addEventListener('keydown', e => {
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEY[e.code];
      if (k) { if (!e.repeat) { held.add(k); tap(k); } e.preventDefault(); }
      else if (e.code === 'Space' || e.code === 'Enter') { if (/^(BUTTON|A)$/.test(e.target.tagName) && G.state !== 'play') return; e.preventDefault(); if (!e.repeat) { press(); keyHeld = true; } }
      else if (e.repeat) return;
      else if (e.code === 'Escape' || e.code === 'KeyP') pause(G.state === 'play');
      else if (e.code === 'KeyM') toggleMute();
      else if (e.code === 'KeyR' && G.state !== 'title') begin();
    });
    addEventListener('keyup', e => { if (KEY[e.code]) held.delete(KEY[e.code]); if (e.code === 'Space' || e.code === 'Enter') keyHeld = false; });
    addEventListener('blur', () => { held.clear(); keyHeld = actHeld = false; thumbs.clear(); pause(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); }); addEventListener('pagehide', stash);
    const view = $('view');
    view.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && G.state === 'play') { press(); actHeld = true; } }); addEventListener('mouseup', () => { actHeld = false; });
    function toggleMute() { muted = !muted; Arcade.store.set('muted', muted); showMute(); }
    function showMute() { S.mute(muted); $('bmute').textContent = muted ? 'Sound off' : 'Sound on'; $('bmute').setAttribute('aria-pressed', muted); }
    $('bmute').onclick = e => { toggleMute(); e.currentTarget.blur(); }; $('bpause').onclick = () => pause(true); $('play').onclick = $('again').onclick = $('quit').onclick = () => begin(); $('resume').onclick = () => pause(false);
    showMute(); game.reset(G, true); if (carry && !Live.watching) Shell.carry(trek, r => begin(0, r));
    // Watching: the same drawing code, fed by somebody else's run
    const view2 = Live.watching ? Live.viewer(id, {
      G, say, advance, reset() { game.reset(G, false, 0); if (trek) Trek.begin(trek, G); if (letters) letters.reset(G.d); FX.clear(); cut = true; setState('play'); },
      unpack(g, X) { if (game.live) game.live.unpack(g, X); if (letters && X._L) letters.unpack(X._L); }, after(g, was, dt) { if (g.down > 0 && !(was.down > 0)) g.shake = 1; if (Math.abs(g.d - was.d) > 40) cut = true; if (game.live && game.live.after) game.live.after(g, was, dt); }
    }) : null;
    if (!Live.embedded) Load.ready(lens, renderer, scene, cam).then(() => { if (!window.HOLD) requestAnimationFrame(t => { last = t; frame(t); }); Load.done(); });   // HOLD lets a test drive the frames itself; the town drives its screens
    return Object.assign(api, { step, advance, begin, press, pause, renderer, scene, cam, lens });
  }

  // Picture quality follows the frame rate: a slow spell takes it down a step, and a smooth one brings it back up.
  // Effects go first, from level top to low, then sharpness from ratio down. show(level, ratio) puts a step on screen.
  // A step up that turns out too heavy is undone quickly, and the next try waits three times as long, so it never keeps switching.
  // Phones give up a little sharpness first and the glow later, decide sooner, and remember under `key` what suited them last time.
  const SHARP = coarse ? 1.5 : 2;
  function pacer(top, low, ratio, show, limit = 70, key = '') {
    const steps = []; if (coarse) { for (const f of [1, 0.86, 0.73]) steps.push([top, ratio * f]); for (const f of [0.73, 0.6, 0.48]) steps.push([low, Math.max(0.75, ratio * f)]); limit = 40; }
    else { for (let l = top; l >= low; l--) steps.push([l, ratio]); for (let r = ratio; r > 0.8;) { r = Math.max(0.75, r * 0.8); steps.push([low, r]); } }
    const keep = coarse && key ? 'pace.' + key : ''; let k = 0, slow = 0, easy = 0, wait = 12, trial = 0, warm = coarse ? 2.5 : 0, first = !!keep; const go = n => { k = n; show(...steps[k]); if (keep) Arcade.store.set(keep, k); };
    return {
      get slow() { return slow; },
      tick(raw) {
        if (first) { first = false; const n = Math.min(steps.length - 1, Arcade.store.get(keep, 0) | 0); if (n > 0) { k = n; show(...steps[k]); } }
        if (!(raw > 0 && raw < 0.2)) return; if (warm > 0) { warm -= raw; return; } trial = Math.max(0, trial - raw); if (raw > 0.024) { slow++; easy = Math.max(0, easy - 0.5); } else { slow = Math.max(0, slow - 0.5); easy += raw; }
        if (slow > (trial > 0 ? 30 : limit) && k < steps.length - 1) { if (trial > 0) wait = Math.min(300, wait * 3); slow = easy = trial = 0; go(k + 1); }
        else if (easy > wait && k > 0) { slow = easy = 0; trial = 15; go(k - 1); }
      }
    };
  }

  // Adds live values (getters included) to the object a game exposes.
  const expose = (o, more) => Object.defineProperties(o, Object.getOwnPropertyDescriptors(more));

  return { live, pacer, SHARP, twins, meadow, expose, noise, NOISE, T, TAU, clamp, lerp, damp, smooth, rnd, rng, V, calm, coarse, merge, at, box, cyl, canvas, rider, joint, bone, plant, atmos, backdrop, range, particles, stream, strip, props, sound, run };
})();
