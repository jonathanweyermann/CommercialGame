/* The heart of the town: the fountain with its water, the flower beds, the coffee kiosk, the stage at the dance floor and the pigeons. Used by town.js.
   The models are made with Forma: tools/models/plaza.forma. */
const Plaza = (() => {
  const T = THREE, { V, clamp, lerp, damp, smooth, rng, TAU } = Kit, G = Forge, hyp = Math.hypot;
  const CAFE = [-12.4, -18.8], KIOSK = [-10.4, -21], DANCE = [18, 18], BEDS = [0.4, 1.17, 1.97, 2.74, 3.54, 4.31, 5.11, 5.88];

  // A straight model bent along an arc, so a dolphin leaps instead of standing up
  function bent(k, from, by, len) {
    const g = G.geo(k).clone(), p = g.attributes.position, n = g.attributes.normal, N = new Float32Array(n.count * 3), R = len / by;
    for (let i = 0; i < p.count; i++) { const f = from + by * p.getY(i) / len, c = Math.cos(f), s = Math.sin(f), d = p.getZ(i), a = n.getY(i), b = n.getZ(i); p.setXYZ(i, p.getX(i), R * (s - Math.sin(from)) - d * s, R * (Math.cos(from) - c) + d * c); N.set([n.getX(i), a * c - b * s, a * s + b * c], i * 3); }
    g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }

  function make(scene, A, land, { coarse, calm }) {
    const R = rng(23), many = {}, stop = (x, z, r) => land.stops.push([x, z, r]), GL = '\n#include <colorspace_fragment>\n';
    const add = (k, max, mat, shadow = true) => { const p = many[k] = G.props(k, mat, max, shadow); p.mesh.receiveShadow = !mat || mat === land.leafy; scene.add(p.mesh); return p; };
    const aim = (x, z, tx = 0, tz = 0) => Math.atan2(tx - x, tz - z); // turns a front (+z here) towards a spot

    // ---------- the fountain ----------
    const time = { value: 0 }, glow = { value: 0 }, light = land.seaU.light, sky = { value: A.now.hor }, sunC = { value: A.now.glow }, sun = { value: A.sunDir };
    stop(0, 0, 5.12); const fountain = new T.Group(); scene.add(fountain); for (const k of ['pbasin', 'pstem']) G.mesh(k, null, fountain).receiveShadow = true;
    const JETS = 16, LAND = 2.98, FROM = 4.08, SURF = 0.6;
    // Four dolphins leap round the middle, one after another
    const dolphin = bent('pdolphin', -0.3, 1.95, 1.7), skin = new T.MeshPhongMaterial({ vertexColors: true, specular: '#9fd8e8', shininess: 40 });
    const leap = [0, 1, 2, 3].map(i => { const g = new T.Group(), a = i / 4 * TAU + TAU / 8; g.position.set(Math.cos(a) * 3.35, SURF - 0.04, Math.sin(a) * 3.35); g.rotation.y = -a; const m = new T.Mesh(dolphin, skin); m.scale.setScalar(1.4); m.castShadow = m.receiveShadow = true; g.add(m, new T.Mesh(G.geo('pwave'), skin)); fountain.add(g); return a; });

    const pool = new T.Mesh(new T.RingGeometry(1.3, 4.24, 72, 10), new T.ShaderMaterial({ uniforms: { t: time, l: light, glow, sky, sunC, sun }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec3 w; uniform float t,l,glow; uniform vec3 sky,sunC,sun; ${Kit.NOISE}
        float spot(vec2 p,float n,float off,float R){ float a=atan(p.y,p.x)-off, s=6.28318/n; a=mod(a+s*.5,s)-s*.5; return length(vec2(cos(a),sin(a))*length(p)-vec2(R,0.)); }
        float rip(float d,float k){ return sin(d*15.-t*7.)*exp(-d*k); }
        float hgt(vec2 p){ float r=length(p); return rip(spot(p,${JETS}.,0.,${LAND.toFixed(2)}),3.2)*.55+rip(spot(p,4.,.785+.62,3.7),2.)*.9+sin((r-2.6)*13.-t*5.)*exp(-abs(r-2.6)*2.2)*.7+vn(p*2.4+t*.5)*1.1+vn(p*5.-t*.7)*.45; }
        void main(){ vec2 p=w.xz; float r=length(p), e=.05, h=hgt(p), hx=hgt(p+vec2(e,0.))-h, hz=hgt(p+vec2(0.,e))-h; vec3 N=normalize(vec3(-hx*.5,e*4.2,-hz*.5)), V=normalize(cameraPosition-w);
          vec2 q=p-V.xz/max(V.y,.25)*.32+N.xz*.42; float a=atan(q.y,q.x), rr=length(q); vec2 g=vec2(a*rr*3.4,rr*3.4); g=vec2(a*22.,rr*3.4); vec2 id=floor(g), f=abs(fract(g)-.5); // the tiled floor, seen through the water
          float pick_=h2(id), star=step(.5,abs(fract(a*8./6.28318)-.5)*2.+(rr-2.9)*.5); vec3 c=mix(vec3(.06,.42,.66),vec3(.13,.60,.78),pick_); c=mix(c,vec3(.05,.24,.55),star*.6); c*=1.-.28*smoothstep(.40,.49,max(f.x,f.y));
          float ca=1.-abs(vn(q*3.1+t*.55)-vn(q*3.1+vec2(7.,3.)-t*.5))*3.4, cb=1.-abs(vn(q*5.3-t*.6)-vn(q*5.3+vec2(2.,9.)+t*.45))*3.6; c+=vec3(.55,.9,.85)*(pow(clamp(ca,0.,1.),5.)*.34+pow(clamp(cb,0.,1.),6.)*.2)*l; c=mix(c,vec3(.10,.62,.76),.22);
          float edge=smoothstep(4.24,3.9,r); c*=.72+.28*edge;
          float fr=.04+.96*pow(1.-max(dot(N,V),0.),5.); vec3 H=normalize(V+sun); vec3 o=mix(c*l,sky,clamp(fr,0.,.75)*.75); o+=sunC*pow(max(dot(N,H),0.),260.)*1.6*l;
          float lamp=0.; for(int i=0;i<8;i++){ float b=(float(i)+.5)*.785398; lamp+=exp(-dot(q-vec2(cos(b),sin(b))*3.5,q-vec2(cos(b),sin(b))*3.5)*1.5); } vec3 hue=mix(vec3(.10,.75,1.),vec3(.75,.35,1.),.5+.5*sin(t*.25+a)); o+=(hue*lamp*.95+vec3(.06,.3,.42))*glow*(.75+.5*clamp(ca,0.,1.));
          float n=vn(p*9.+vec2(t*1.4,-t)), foam=smoothstep(.30,.04,spot(p,${JETS}.,0.,${LAND.toFixed(2)})+(n-.5)*.22)*.8+smoothstep(.42,.05,spot(p,4.,.785+.62,3.7)+(n-.5)*.3)+smoothstep(.34,.0,abs(r-2.6)+(n-.5)*.4)*.85+smoothstep(4.12,4.24,r+(n-.5)*.1)*.35; o=mix(o,vec3(.95,1.,1.)*(l*.8+.2+glow*.25),clamp(foam,0.,.92));
          gl_FragColor=vec4(o,1.); ${GL}
        }` })); pool.rotation.x = -Math.PI / 2; pool.position.y = SURF; fountain.add(pool);
    // The two bowls are full to the brim
    const brim = new T.ShaderMaterial({ uniforms: { t: time, l: light, glow, sky }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `varying vec3 w; uniform float t,l,glow; uniform vec3 sky; ${Kit.NOISE} void main(){ float r=length(w.xz), a=vn(w.xz*3.4+t*.7), b=vn(w.xz*3.4+5.-t*.6), s=sin(r*16.-t*7.)*.5+.5; vec3 c=mix(vec3(.12,.56,.76),vec3(.55,.88,.95),pow(1.-abs(a-b),6.)*.6+s*.22); c=mix(c,sky,.22)*l+vec3(.1,.5,.7)*glow*.7; gl_FragColor=vec4(c,1.); ${GL} }` });
    for (const [r, y] of [[2.2, 2.115], [1.13, 3.335]]) { const m = new T.Mesh(new T.CircleGeometry(r, 40), brim); m.rotation.x = -Math.PI / 2; m.position.y = y; fountain.add(m); }
    // Water falling from the bowls, in a stream at every lobe
    const fall = (n, h) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: time, l: light, glow }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float t,l,glow; ${Kit.NOISE} void main(){ float v=u.y, a=u.x*${n}., lobe=abs(fract(a)-.5)*2.; float s=vn(vec2(u.x*${n * 9}.,sqrt(v+.02)*${(h * 3).toFixed(1)}-t*3.1)), s2=vn(vec2(u.x*${n * 23}.,sqrt(v+.02)*${(h * 7).toFixed(1)}-t*5.2)); float w=mix(.98,.62,v); float al=smoothstep(w,w-.42,lobe+(s-.5)*.45*v)*(.42+.5*s2)*mix(1.,.72,v)+smoothstep(.78,.92,s2)*.3; al*=smoothstep(0.,.03,v); vec3 c=mix(vec3(.60,.88,.98),vec3(1.),smoothstep(.35,.8,s2)); gl_FragColor=vec4(c*(l*.85+.15)+vec3(.15,.45,.7)*glow*(.4+v*.5),clamp(al,0.,.93)); ${GL} }` });
    for (const [r0, y0, r1, y1, n] of [[2.42, 2.09, 2.66, SURF, 16], [1.28, 3.31, 1.46, 2.12, 12]]) { const pts = []; for (let i = 0; i <= 9; i++) { const k = i / 9; pts.push(new T.Vector2(lerp(r0, r1, k), y0 - (y0 - y1) * k * k)); } const m = new T.Mesh(new T.LatheGeometry(pts, coarse ? 48 : 96), fall(n, y0 - y1)); m.renderOrder = 2; fountain.add(m); }
    { // Jets: ribbons along an arc that always face you
      const list = []; for (let i = 0; i < JETS; i++) { const a = i / JETS * TAU, c = Math.cos(a), s = Math.sin(a); list.push([c * FROM, SURF, s * FROM, c * LAND, SURF, s * LAND, 1.25, i, 1]); }
      for (const a of leap) { const c = Math.cos(a), s = Math.sin(a), tx = -s, tz = c, x = c * 3.35 + tx * 1.2, z = s * 3.35 + tz * 1.2, b = a + 0.62; list.push([x, 2.1, z, Math.cos(b) * 3.7, SURF, Math.sin(b) * 3.7, 0.22, 0, 0]); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; list.push([Math.cos(a) * 0.46, 3.4, Math.sin(a) * 0.46, Math.cos(a) * 0.98, 3.34, Math.sin(a) * 0.98, 0.3, i, 0]); }
      const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1, 1, 18); q.translate(0, 0.5, 0); g.index = q.index; g.attributes.position = q.attributes.position; g.instanceCount = list.length; for (const [n, i, k] of [['p0', 0, 3], ['p1', 3, 3], ['o', 6, 3]]) g.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(list.flatMap(v => v.slice(i, i + k))), 3));
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: time, l: light, glow }, vertexShader: `attribute vec3 p0,p1,o; uniform float t; varying vec3 v; void main(){ float s=position.y, d=o.z*(.5+.5*sin(t*.23)); float h=o.x*(1.-o.z*(.42-.42*mix(sin(t*1.1+o.y*.7854),sin(t*1.7)*cos(o.y*3.14159),d)));
          vec3 p=mix(p0,p1,s); p.y+=4.*h*s*(1.-s); vec3 g=p1-p0; g.y+=4.*h*(1.-2.*s); vec3 side=normalize(cross(g,cameraPosition-p)); p+=side*position.x*mix(.055,.2,s*s+.1); v=vec3(position.x*2.,s,o.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: `varying vec3 v; uniform float t,l,glow; ${Kit.NOISE} void main(){ float n=vn(vec2(v.x*2.6+v.z*7.,v.y*9.-t*5.)), a=(1.-smoothstep(.35,1.,abs(v.x)+(n-.5)*.9*v.y))*mix(.95,.5,v.y)*(.7+.5*n); vec3 c=mix(vec3(.66,.90,1.),vec3(1.),n)*(l*.85+.15)+vec3(.12,.42,.66)*glow; gl_FragColor=vec4(c,clamp(a,0.,1.)); ${GL} }` })); m.frustumCulled = false; m.renderOrder = 2; fountain.add(m); }

    for (let i = 0; i < 24; i++) if (i % 3) { const a = i / 24 * TAU + TAU / 4; land.perches.push([Math.cos(a) * 4.72, Math.sin(a) * 4.72, Math.atan2(-Math.cos(a), -Math.sin(a)), 0.74]); } // the rim is a bench too

    // On top, in gold: someone sending it
    const shine = (hi, mid, low, rim) => { const t = Kit.canvas(256, 256, g => { g.fillStyle = low; g.fillRect(0, 0, 256, 256); const b = (x, y, r, c, a = 'ff') => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c + a); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(0, 0, 256, 256); }; b(128, 90, 150, mid); b(200, 215, 90, rim, 'aa'); b(60, 200, 70, rim, '66'); b(92, 62, 74, hi); b(92, 60, 26, '#ffffff'); }); return new T.MeshMatcapMaterial({ matcap: t }); };
    const gold = shine('#fff3b0', '#ffc62e', '#8a4a10', '#ffe08a'), statue = new T.Group(); {
      const put = (k, p, m) => { const o = new T.Mesh(G.geo(k), gold); o.castShadow = true; p.add(o); return o; }, joint = (p, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz); p.add(g); return g; };
      const board = joint(statue, 0, 0.17, 0, 0.36); put('fdeck', board); put('fdeckart', board); const body = joint(statue, 0, 0.34, 0.02, 0, -1.2, 0.05), hip = 0.66;
      for (const [s, th, kn, out, y] of [[-1, 1.05, -1.5, 0.3, 0.1], [1, 0.62, -1.05, 0.34, -0.03]]) { const a = joint(body, s * 0.1, hip, 0, th, 0, s * out); put('fthigh', a); const b = joint(a, 0, -0.385, 0, kn, 0, 0); put('fshin', b); put('fshoe', b); put('fsole', b); }
      const up = joint(body, 0, hip, 0, -0.36, 0.5, 0); for (const k of ['fhips', 'ftorso']) put(k, up); for (const [s, r, f] of [[-1, 1.75, 0.35], [1, 1.95, 0.55]]) { const a = joint(up, s * 0.245, 0.535, 0, 0.25, 0, s * r); put('fsleeve', a); const b = joint(a, 0, -0.25, 0, 0.35, 0, s * f); put('ffore', b); } const head = joint(up, 0, 0.68, 0, 0.2, 0.68); for (const k of ['fhead', 'fcap', 'funder']) put(k, head);
      statue.position.y = 3.76; statue.scale.setScalar(1.35); fountain.add(statue); }
    const plaque = document.createElement('canvas'); plaque.width = 1024; plaque.height = 150; const plaqueT = new T.CanvasTexture(plaque); plaqueT.colorSpace = T.SRGBColorSpace; plaqueT.anisotropy = 8;
    { const m = new T.MeshBasicMaterial({ map: plaqueT }); fountain.userData.plaque = m; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + TAU / 16, g = new T.Mesh(new T.CylinderGeometry(5.0, 5.0, 0.36, 12, 1, true, a - 0.245, 0.49), m); g.position.y = 0.42; fountain.add(g); } }
    function champion(name) { const g = plaque.getContext('2d'); g.fillStyle = '#12306e'; g.fillRect(0, 0, 1024, 150); g.strokeStyle = '#ffcf4a'; g.lineWidth = 8; g.strokeRect(9, 9, 1006, 132); g.fillStyle = '#ffcf4a'; g.font = '800 92px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name ? `Top rider: ${name}` : 'Send It', 512, 80, 940); plaqueT.needsUpdate = true; } champion('');
    const under = new T.PointLight('#5fd0ff', 0, 15, 1.4); under.position.set(0, 1.5, 0); scene.add(under);

    // ---------- flower beds behind the benches, each with a cherry tree ----------
    add('pbed', 8); add('phedge', 8, land.leafy); add('pcherry', 24, land.leafy); add('ptulip', 160, land.leafy, false); add('pdaisy', 120, land.leafy, false); add('plavender', 120, land.leafy, false); const TULIP = ['#ff5a7a', '#ffd61f', '#ff8a1f', '#ffffff', '#ff7ab8', '#e8331f'], BLOSSOM = ['#ffc4dc', '#ffd9e8', '#ffb3d1', '#fff0f5'], petals = [];
    const cherry = (x, z, y, s, i) => { many.pcherry.put(x, y, z, i * 2.4, s, BLOSSOM[i % 4]); stop(x, z, 0.3); petals.push([x, y + 3 * s, z]); };
    BEDS.forEach((a, i) => {
      const c = Math.cos(a), s = Math.sin(a), ry = Math.atan2(c, s), at = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r]; many.pbed.put(0, 0, 0, ry); many.phedge.put(0, 0, 0, ry); for (const d of [-0.115, -0.04, 0.04, 0.115]) stop(...at(11.85, d), 0.86); cherry(...at(11.75, 0), 0.7, 1, i);
      const n = coarse ? 6 : 9; for (let k = 0; k < n; k++) { const d = lerp(-0.137, 0.137, k / (n - 1)), j = () => (R() - 0.5) * 0.02; many.ptulip.put(...(([x, z]) => [x, 0.33, z])(at(11.36, d + j())), R() * 6, 0.95 + R() * 0.35, TULIP[(i + (k % 3 === 1 ? 2 : 0)) % 6]); many.pdaisy.put(...(([x, z]) => [x, 0.33, z])(at(11.62, d + j())), R() * 6, 0.95 + R() * 0.3, ['#ffffff', '#ffe3f0'][i % 2]); if (Math.abs(d) > 0.02) many.plavender.put(...(([x, z]) => [x, 0.33, z])(at(11.9, d + j())), R() * 6, 0.95 + R() * 0.3); }
    });
    for (const [x, z, s] of [[25.5, 9.8, 1.15], [27, -8.6, 1.05], [9.8, 23.8, 1.05], [-25, 14.4, 1], [31, 14.6, 1.2], [13.6, -20.4, 1]]) if (Land.pathDist(x, z) > 0.4) cherry(x, z, Land.ground(x, z), s, petals.length);
    // Baskets of flowers on the lamps of the square
    add('pbasket', 18, null, false); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + TAU / 16, x = Math.cos(a) * 14.7, z = Math.sin(a) * 14.7; for (const s of [-1, 1]) many.pbasket.put(x + Math.cos(a + Math.PI / 2) * 0.42 * s, 2.72, z + Math.sin(a + Math.PI / 2) * 0.42 * s, -a - (s > 0 ? Math.PI : 0), 1, TULIP[(i + (s > 0 ? 0 : 4)) % 6]); }

    // ---------- the coffee kiosk ----------
    const [ux, uz] = CAFE, [kx, kz] = KIOSK; add('pkiosk', 1); add('pmug', 1); add('ptable', 5); add('pchair', 14); add('pparasol', 5);
    { const t = Kit.canvas(1024, 1024, g => { const c = ['#c98d5a', '#b97c4c', '#d49a66', '#c48453']; g.fillStyle = '#7d5234'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 26; i++) for (let j = -1; j < 5; j++) { g.fillStyle = c[(i * 7 + j * 3 + 12) % 4]; g.fillRect(j * 256 + (i % 2) * 128 + 2, i * 40 + 2, 252, 36); g.fillStyle = '#00000012'; g.fillRect(j * 256 + (i % 2) * 128 + 2, i * 40 + 12 + (i * 5) % 9, 252, 3); } }), top = new T.MeshLambertMaterial({ map: t }), rim = new T.MeshLambertMaterial({ color: '#f3e4c9' }), m = new T.Mesh(new T.CylinderGeometry(6.1, 6.2, 0.16, 48), [rim, top, top]); m.position.set(ux, 0.02, uz); m.receiveShadow = true; scene.add(m); }
    const kr = aim(kx, kz); many.pkiosk.put(kx, 0.08, kz, kr); land.blocks.push([kx, kz, 2, 1.3, Math.cos(kr), -Math.sin(kr), 3]); many.pmug.put(kx, 2.86, kz, kr - 0.5, 1.25);
    { const t = Kit.canvas(1024, 180, g => { g.fillStyle = '#1d1438'; g.fillRect(0, 0, 1024, 180); g.fillStyle = '#ffd61f'; g.font = 'italic 900 136px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AFTER-RUN COFFEE', 505, 98, 960); }), g = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(2.9, 0.51), new T.MeshBasicMaterial({ map: t })); m.position.set(0, 1.86, 1.06 - 0.2); m.position.set(0, 3.02, 1.36); g.add(m); g.position.set(kx, 0.08, kz); g.rotation.y = kr; scene.add(g); }
    [[-14.6, -15.3, '#ff5a7a', 2], [-16.6, -19.2, '#ffd61f', 3], [-9.2, -15.9, '#12a096', 2], [-14.9, -22.6, '#1f6bff', 2]].forEach(([x, z, c, n], i) => { many.ptable.put(x, 0.1, z, i, 1); many.pparasol.put(x, 0.1, z, i * 0.4, 1, c); stop(x, z, 0.42); for (let k = 0; k < n; k++) { const a = i * 1.3 + k / n * TAU + 0.5, cx = x + Math.cos(a) * 0.86, cz = z + Math.sin(a) * 0.86; many.pchair.put(cx, 0.1, cz, aim(cx, cz, x, z), 1, c); land.perches.push([cx, cz, aim(cx, cz, x, z) + Math.PI, 0.6]); } });
    const lantern = new T.PointLight('#ffb765', 0, 14, 1.4); scene.add(lantern); // one lamp for all the cosy corners: it burns at the one closest to you
    const CORNERS = [[kx + 0.6, 2.8, kz + 4.4], [77, 4.6, 42.5], [-14, 2.3, 48.6], [46, 2.6, 8.4], [73.5, 2.6, 8.4], [73.5, 2.6, -8.4], [36, 3, -83], [-3, 3, -76.5]].map(([x, y, z]) => [x, y + Land.ground(x, z), z]); let corner = 0, warmth = 0; lantern.position.set(...CORNERS[0]);

    // ---------- the stage at the dance floor ----------
    const [dx, dz] = DANCE, H = Math.SQRT1_2, sr = aim(1, 1), on = (f, s) => [dx + (f + s) * H, dz + (f - s) * H]; add('pdj', 1); add('pspeaker', 2); add('ptruss', 1);
    { const [x, z] = on(6.9, 0); many.pdj.put(x, 0, z, sr); land.blocks.push([x, z, 2.3, 1.3, H, -H, 1.6]); for (const s of [-1, 1]) { const [a, b] = on(6.6, s * 3.2); many.pspeaker.put(a, 0, b, sr + s * 0.25); stop(a, b, 0.75); const [p, q] = on(5.2, s * 4.6); stop(p, q, 0.35); } many.ptruss.put(...(([a, b]) => [a, 0, b])(on(5.2, 0)), sr); }
    const ball = new T.Mesh(new T.IcosahedronGeometry(0.52, 3), new T.MeshPhongMaterial({ color: '#cfd6ea', specular: '#ffffff', shininess: 90, flatShading: true, emissive: '#5a4a8c', emissiveIntensity: 0.35 })); ball.position.set(...(([a, b]) => [a, 4.05, b])(on(5.2, 0))); ball.castShadow = true; scene.add(ball); { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([ball.position.x, 4.5, ball.position.z, ball.position.x, 4.75, ball.position.z], 3)); scene.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#1d1438' }))); }
    const HUES = ['#ff5a9a', '#ffd61f', '#27e0d0', '#8a6cff'], beams = HUES.map((c, i) => { const g = new T.ConeGeometry(1.15, 7, 20, 1, true); g.translate(0, -3.5, 0); const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(c) }, k: { value: 0 } }, vertexShader: 'varying float y; varying vec3 n,v; void main(){ y=-position.y/7.; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: `varying float y; varying vec3 n,v; uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(c*k*pow(abs(dot(normalize(n),normalize(v))),1.6)*(1.-y)*(.35+.65*(1.-y)),1.); ${GL} }` })), [x, z] = on(5.1, [-3.4, -1.7, 1.7, 3.4][i]); m.position.set(x, 4.4, z); m.renderOrder = 4; scene.add(m); return m; });

    for (const k in many) many[k].done();

    // Fairy lights in the cherry trees, and fireflies over the flowers and the grass
    const twinkle = { value: 0 }; {
      const p = [], q = []; for (const [x, y, z] of petals) for (let i = 0; i < (coarse ? 12 : 26); i++) { const a = R() * TAU, r = 1.15 + R() * 0.55, h = R() * 1.5 - 0.7; p.push(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r); q.push(R() * 9, 0); }
      for (let i = 0; i < (coarse ? 40 : 110); i++) { const a = R() * TAU, r = i % 3 ? 11 + R() * 3 : 20 + R() * 16; p.push(Math.cos(a) * r, 0.7 + R() * 1.6, Math.sin(a) * r); q.push(R() * 99, 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('q', new T.Float32BufferAttribute(q, 2)); const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: time, k: glow, h: twinkle }, vertexShader: `attribute vec2 q; uniform float t,k,h; varying vec3 c; void main(){ vec3 p=position; if(q.y>.5) p+=vec3(sin(t*.31+q.x)*1.6+sin(t*.83+q.x*3.)*.4,sin(t*.57+q.x*2.)*.5,cos(t*.27+q.x*1.7)*1.6);
        vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float b=q.y>.5?pow(.5+.5*sin(t*1.3+q.x*5.),4.):.55+.45*sin(t*1.9+q.x*7.); c=(q.y>.5?vec3(.75,1.,.25):mix(vec3(1.,.72,.34),vec3(1.,.86,.62),fract(q.x)))*b*k; gl_PointSize=k<.02?0.:clamp((q.y>.5?.11:.15)*h/-v.z,1.5,26.); }`, fragmentShader: `varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*(smoothstep(.34,.12,d)*1.5+pow(max(0.,1.-d),2.)*.7),1.); ${GL} }` })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
      m.onBeforeRender = (r, s, cam) => { twinkle.value = r.domElement.height * cam.projectionMatrix.elements[5] * 0.5; };
    }

    // ---------- cats, a dog and butterflies ----------
    const PETS = [ // kind, x, z, facing, colour
      ['cat', -7.6, 13.4, 2.2, '#f0a04b'], ['cat', 47.6, 9.4, -1.9, '#5a5668'], ['cat', 68, 36.4, 0.6, '#f5efe6'], ['cat', -14.6, 15.2, 0.9, '#8c8794'], ['dog', -16.9, 23.6, -2.9, '#e0a860'], ['dog', -8.5, -70.5, 0.4, '#f7f3ee']
    ].map(([k, x, z, r, c], i) => ({ k, x, z, r, c, n: i * 1.7, y: Land.floor(x, z) }));
    const cat = add('lcat', 4), dog = add('ldog', 2), tails = [add('lcattail', 4), add('ldogtail', 2)], FLIES = calm ? 0 : coarse ? 8 : 20, wings = add('lwing', 40, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), false); wings.mesh.frustumCulled = false; tails.forEach(t => t.mesh.frustumCulled = false);
    for (const p of PETS) (p.k === 'cat' ? cat : dog).put(p.x, p.y, p.z, p.r, 1.15, p.c); cat.done(); dog.done();
    const flies = Array.from({ length: FLIES }, (_, i) => { const [x, z] = [[9, 9], [-9, 9], [-9, -9], [9, -9], [22, -12]][i % 5]; return { x, z, n: i * 2.3, c: ['#ff8a1f', '#ffffff', '#5b9bff', '#ffd61f', '#ff7ab0'][i % 5] }; });
    function life(clock, night) {
      for (const t of tails) t.clear();
      for (const p of PETS) { const isCat = p.k === 'cat', k = calm ? 0 : clock, w = isCat ? Math.sin(k * 1.4 + p.n) * 0.35 : Math.sin(k * 9 + p.n) * 0.5 * Math.max(0, Math.sin(k * 0.6 + p.n)), d = (isCat ? -0.15 : -0.42) * 1.15; tails[isCat ? 0 : 1].put(p.x + Math.sin(p.r) * d, p.y + (isCat ? 0.06 : 0.2), p.z + Math.cos(p.r) * d, p.r + w, 1.15, p.c); }
      for (const t of tails) t.done(); wings.clear();
      if (night < 0.5) for (const f of flies) { const a = clock * 0.35 + f.n, x = f.x + Math.sin(a) * 2.6 + Math.sin(clock * 1.7 + f.n) * 0.4, z = f.z + Math.cos(a * 1.3) * 2.4, y = Land.floor(f.x, f.z) + 1.1 + Math.sin(clock * 2.3 + f.n) * 0.35, r = a + Math.PI / 2, u = 0.25 + Math.abs(Math.sin(clock * 11 + f.n)) * 1.05; wings.put(x, y, z, r, 1.1, f.c, 0, u); wings.put(x, y, z, r + Math.PI, 1.1, f.c, 0, u); }
      wings.done();
    }

    // ---------- pigeons ----------
    // They peck about in small groups and take off when someone comes too close
    const FLOCK = coarse ? 10 : 22, HOMES = [[6.6, 4.4], [-6.2, 5.2], [-7.4, -3.2], [4.6, -7], [-12.4, -16.6], [16, -10.5], [-3, 20], [21, 2]], body = add('ppigeon', FLOCK), wing = add('ppigeonwing', FLOCK * 2, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), false); body.mesh.frustumCulled = wing.mesh.frustumCulled = false;
    const spot = h => { const [x, z] = HOMES[h], a = Math.random() * TAU, r = 0.4 + Math.random() * 1.7; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; }, birds = Array.from({ length: FLOCK }, (_, i) => { const h = i % HOMES.length % (coarse ? 5 : 8), [x, z] = spot(h); return { h, x, z, y: 0, r: Math.random() * 6, tx: x, tz: z, wait: Math.random() * 3, fly: 0, n: Math.random() * 9, tint: ['#ffffff', '#e6e6e6', '#ffffff', '#c9c9c9'][i % 4] }; });
    function flock(dt, clock, crowd, night) {
      for (const b of birds) {
        if (b.fly) { // from b.from to b.tx, over an arc
          b.fly = Math.min(1, b.fly + dt / b.len); const k = b.fly, e = k * k * (3 - 2 * k), px = b.x, pz = b.z, bend = Math.sin(k * Math.PI); b.x = lerp(b.fx, b.tx, e) + bend * b.side * -(b.tz - b.fz) * 0.35; b.z = lerp(b.fz, b.tz, e) + bend * b.side * (b.tx - b.fx) * 0.35; b.y = lerp(b.fy, Land.floor(b.tx, b.tz), k) + Math.sin(Math.PI * k ** 0.8) * b.high; if (hyp(b.x - px, b.z - pz) > 0.001) { const want = Math.atan2(b.x - px, b.z - pz); b.r += Math.atan2(Math.sin(want - b.r), Math.cos(want - b.r)) * Math.min(1, dt * 9); } if (k >= 1) { b.fly = 0; b.wait = 0.5 + Math.random() * 2; } continue;
        }
        b.y = Land.floor(b.x, b.z); let scare = false; for (const o of crowd) { const d = hyp(o.x - b.x, o.z - b.z); if (d < (o.v > 2 ? 2.6 : 1.1)) { scare = true; break; } }
        if (scare) { const next = Math.floor(Math.random() * HOMES.length); b.h = next; [b.fx, b.fz, b.fy] = [b.x, b.z, b.y]; [b.tx, b.tz] = spot(next); b.fly = 0.001; const l = hyp(b.tx - b.x, b.tz - b.z); b.len = 1.4 + l / 9 + Math.random() * 0.5; b.high = 2.2 + l * 0.14 + Math.random() * 1.5; b.side = Math.random() < 0.5 ? -1 : 1; b.r = Math.atan2(b.tx - b.x, b.tz - b.z); continue; }
        b.wait -= dt; const l = hyp(b.tx - b.x, b.tz - b.z); if (l > 0.06 && b.wait <= 0) { const want = Math.atan2(b.tx - b.x, b.tz - b.z), turn = Math.atan2(Math.sin(want - b.r), Math.cos(want - b.r)); b.r += turn * Math.min(1, dt * 7); if (Math.abs(turn) < 0.6) { b.x += Math.sin(b.r) * dt * 0.55; b.z += Math.cos(b.r) * dt * 0.55; } b.walk = 1; } else { b.walk = 0; if (b.wait < -0.1) { b.wait = 1 + Math.random() * 4; [b.tx, b.tz] = spot(b.h); if (hyp(b.tx, b.tz) < 5.7) [b.tx, b.tz] = [b.x, b.z]; } }
      }
      life(clock, night); body.clear(); wing.clear(); for (const b of birds) { const peck = b.fly || b.walk ? 0 : Math.max(0, Math.sin(clock * 1.3 + b.n * 5)) ** 3 * (0.5 + 0.5 * Math.sin(clock * 13 + b.n)) * 0.75, y = b.y + (b.walk ? Math.abs(Math.sin(clock * 14 + b.n)) * 0.015 : 0); body.put(b.x, y, b.z, b.r, 1.25, b.tint, peck - (b.fly ? 0.12 : 0)); if (b.fly) { const f = b.fly > 0.86 ? 0.9 : Math.sin(clock * 26 + b.n) * 0.85 + 0.15; for (const s of [0, 1]) wing.put(b.x, y + 0.26, b.z, b.r + s * Math.PI, 1.25, b.tint, 0, s ? f : f); } } body.done(); wing.done();
    }

    const crowd = [], hue = new T.Color(), petalC = ['#ffc4dc', '#ffe3ee', '#ffb3d1'];
    function update(dt, clock, night, people, fx, beat) {
      time.value = calm ? clock * 0.5 : clock; glow.value = smooth(0.05, 0.9, night); under.intensity = 26 * glow.value; { let next = corner, bd = 1e9; const m = people.all.get('me') || { x: 0, z: 0 }; CORNERS.forEach(([x, , z], i) => { const d = hyp(x - m.x, z - m.z) - (i === corner ? 3 : 0); if (d < bd) { bd = d; next = i; } }); warmth = damp(warmth, next === corner ? 1 : 0, 6, dt); if (next !== corner && warmth < 0.03) { corner = next; lantern.position.set(...CORNERS[corner]); } } lantern.intensity = (corner === 1 ? 46 : corner ? 22 : 15) * glow.value * warmth; statue.rotation.y = calm ? 0.6 : clock * 0.09; gold.color.setScalar(lerp(1, 0.82, glow.value)); fountain.userData.plaque.color.setScalar(lerp(1, 0.7, glow.value));
      crowd.length = 0; for (const o of people.all.values()) if (!o.hide && o.seat < 0) crowd.push(o); flock(dt, clock, crowd, night); ball.rotation.y = clock * 0.6;
      beams.forEach((m, i) => { m.material.uniforms.k.value = glow.value * 0.75 * (0.75 + 0.25 * Math.sin(beat * Math.PI + i)); m.visible = glow.value > 0.02; const a = calm ? i : clock * 0.5 + i * 1.7; m.lookAt(m.position.x + 0.001, m.position.y - 1, m.position.z); m.rotation.set(0.75 * -H * (0.75 + 0.3 * Math.sin(a)), 0, 0.75 * H * (0.75 + 0.3 * Math.cos(a * 1.3)), 'XYZ'); m.rotation.x *= -1; m.rotation.z *= -1; m.rotation.x = (0.45 + 0.35 * Math.sin(a)) * H; m.rotation.z = -(0.45 + 0.35 * Math.cos(a * 1.3)) * H; });
      if (dt > 0) {
        for (const [x, y, z] of petals) if (Math.random() < dt * (coarse ? 0.25 : 0.7)) fx.puff(x + (R() - 0.5) * 2.4, y + R() * 0.5, z + (R() - 0.5) * 2.4, 0.35 + R() * 0.3, -0.5, R() * 0.5 - 0.1, 0.09, 5, petalC[Math.floor(R() * 3)], 0.05, 0);
        for (let i = coarse ? 1 : 3; i > 0; i--) { const a = Math.random() * TAU, r = 2.6 + Math.random() * 0.2; fx.puff(Math.cos(a) * r, SURF + 0.05, Math.sin(a) * r, Math.cos(a) * 0.7, 0.9 + Math.random() * 0.7, Math.sin(a) * 0.7, 0.05 + Math.random() * 0.06, 0.45, night > 0.5 ? '#9fdcff' : '#f2fdff', 6, 0.3); }
        for (const [x, y, z] of land.chimneys) if (Math.random() < dt * 1.6) fx.puff(x, y, z, 0.25, 0.9, 0.1, 0.42, 3.4, night > 0.5 ? '#8f93b8' : '#ffffff', -0.12, 0.1);
        if (Math.random() < dt * 3) fx.puff(kx + 0.15, 4.25, kz + 0.2, 0.1, 0.5, 0.05, 0.2, 1.8, '#ffffff', -0.3, 0.3);
      }
    }
    return { update, champion, birds, many };
  }
  const back = 0.62, l = hyp(KIOSK[0], KIOSK[1]), STAND = { dj: [18 + 7.55 * Math.SQRT1_2, 18 + 7.55 * Math.SQRT1_2, Math.PI / 4], coffee: [KIOSK[0] * (1 + back * 0.4 / l), KIOSK[1] * (1 + back * 0.4 / l), Math.atan2(KIOSK[0], KIOSK[1])] }; // where the DJ and the barista are
  return { make, STAND, CAFE, KIOSK, BEDS, DANCE };
})();
