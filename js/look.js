/* The last step of every picture: soft shadow in the creases, light that blooms, sun rays, and film-like colour.
   The scene is drawn into a high-range image first, then these passes turn it into what you see. */
const Look = (() => {
  const T = THREE, coarse = matchMedia('(pointer: coarse)').matches;
  const VS = 'varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const pass = (uniforms, fragmentShader, defines = {}) => new T.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'varying vec2 uv0;\n' + fragmentShader, defines, depthTest: false, depthWrite: false, blending: T.NoBlending });
  const u = v => ({ value: v });

  function make(renderer) {
    if (typeof Live !== 'undefined' && Live.embedded || !renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) return null;
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), stage = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; stage.add(quad);
    const target = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...o }), main = target({ depthBuffer: true, samples: coarse ? 2 : 4 }), glass = target({ depthBuffer: true, samples: 2 });
    if (!coarse) { main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); main.depthTexture.format = T.DepthFormat; }   // only the creases and sun rays need it, and phones have neither
    const ao = target({ type: T.UnsignedByteType }), ao2 = target({ type: T.UnsignedByteType }), rays = target(), down = [0, 1, 2, 3, 4].map(() => target()), up = [0, 1, 2, 3].map(() => target());
    let level = coarse ? 1 : 2, W = 4, H = 4;
    const tip = coarse ? 1 : 0;   // where the glow ends: phones leave out the last and largest step of it
    const NEAR = 'uniform sampler2D depth; uniform vec2 nf; float far(vec2 p){ float z=textureLod(depth,p,0.).x; return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); }\n';
    // Creases: how much of the surroundings of each point is closed in
    const aoM = pass({ depth: u(main.depthTexture), nf: u(new T.Vector2()), k: u(new T.Vector2()), px: u(new T.Vector2()) }, NEAR + `uniform vec2 k,px;
      vec3 at(vec2 p){ float z=far(p); return vec3((p*2.-1.)*k*z,-z); }
      void main(){ vec3 p=at(uv0); float z=-p.z; if(z>150.){ gl_FragColor=vec4(1.); return; }
        vec3 dx1=at(uv0+vec2(px.x,0.))-p, dx2=p-at(uv0-vec2(px.x,0.)), dy1=at(uv0+vec2(0.,px.y))-p, dy2=p-at(uv0-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2,abs(dy1.z)<abs(dy2.z)?dy1:dy2));
        float a=6.2832*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))), o=0., R=.55+z*.022;
        for(int i=0;i<10;i++){ float r=(float(i)+.6)/10.; vec2 e=vec2(cos(a),sin(a))*r*R/(k*z*2.); a+=2.4; vec3 v=at(uv0+e)-p; float l=dot(v,v); o+=max(0.,dot(v,n)/sqrt(l+1e-4)-.14)*smoothstep(4.,0.,l/(R*R)); }
        gl_FragColor=vec4(mix(1.,clamp(1.-o*.23,0.,1.),smoothstep(150.,40.,z)),z/300.,0.,1.); }`);
    const blurM = pass({ t: u(null), s: u(new T.Vector2()) }, 'uniform sampler2D t; uniform vec2 s; void main(){ vec4 c=texture2D(t,uv0); float w=1.,o=c.x; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 q=textureLod(t,uv0+s*float(i),0.); float e=smoothstep(.012+c.y*.1,0.,abs(q.y-c.y)); o+=q.x*e; w+=e; } gl_FragColor=vec4(o/w,c.y,0.,1.); }');
    const downM = pass({ t: u(null), px: u(new T.Vector2()), first: u(0) }, `uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(vec2 o){ return min(texture2D(t,uv0+o*px).rgb,vec3(24.)); }
      void main(){ vec3 c=g(vec2(0.))*.25+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))*.125+(g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625;
        if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.92,1.5,l)*.85+.035; } gl_FragColor=vec4(c,1.); }`);
    const upM = pass({ t: u(null), b: u(null), px: u(new T.Vector2()) }, 'uniform sampler2D t,b; uniform vec2 px; vec3 g(vec2 o){ return texture2D(t,uv0+o*px).rgb; } void main(){ vec3 c=g(vec2(0.))*.25+(g(vec2(1.,0.))+g(vec2(-1.,0.))+g(vec2(0.,1.))+g(vec2(0.,-1.)))*.125+(g(vec2(1.,1.))+g(vec2(-1.,1.))+g(vec2(1.,-1.))+g(vec2(-1.,-1.)))*.0625; gl_FragColor=vec4(texture2D(b,uv0).rgb+c,1.); }');
    const rayM = pass({ t: u(down[0].texture), depth: u(main.depthTexture), nf: aoM.uniforms.nf, sun: u(new T.Vector2()) }, 'uniform sampler2D t,depth; uniform vec2 sun; void main(){ vec2 s=(sun-uv0)/22.,p=uv0+s*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); float o=0.,w=1.; for(int i=0;i<22;i++){ float open=step(.99999,textureLod(depth,p,0.).x); o+=open*w*smoothstep(.62,0.,length(p-sun)); w*=.955; p+=s; } gl_FragColor=vec4(vec3(o/14.),1.); }');
    const endM = pass({ t: u(main.texture), ao: u(ao.texture), bloom: u(up[tip].texture), rays: u(rays.texture), depth: u(main.depthTexture), glow: u(new T.Color()), sun: u(new T.Vector3()), on: u(new T.Vector3(1, 1, 1)), time: u(0), night: u(0), rush: u(0), ratio: u(1), glare: u(1), crisp: u(new T.Vector2()) }, `uniform vec2 crisp; uniform sampler2D t,ao,bloom,rays,depth; uniform vec3 glow,sun,on; uniform float time,night,rush,ratio,glare;
      vec3 film(vec3 x){ vec3 k=max(x-.72,0.); return min(x,vec3(.72))+.28*(1.-exp(-k/.28*.8)); }
      void main(){ vec2 p=uv0-.5; vec3 c=texture2D(t,uv0).rgb;
        #ifdef CRISP
          vec2 q=crisp; vec3 a1=texture2D(t,uv0+vec2(q.x,0.)).rgb,a2=texture2D(t,uv0-vec2(q.x,0.)).rgb,a3=texture2D(t,uv0+vec2(0.,q.y)).rgb,a4=texture2D(t,uv0-vec2(0.,q.y)).rgb;   // phones draw fewer dots and make up for it with crisper edges
          c=clamp(c+(c-(a1+a2+a3+a4)*.25)*.6,min(c,min(min(a1,a2),min(a3,a4))),max(c,max(max(a1,a2),max(a3,a4))));
        #endif
        if(rush>.01){ vec2 s=p*dot(p,p)*rush*.016; for(int i=1;i<7;i++) c+=textureLod(t,uv0-s*float(i),0.).rgb; c/=7.; }   // the edges streak a little at speed
        float a=on.x>.5?texture2D(ao,uv0).x:1.; float open=step(.99999,texture2D(depth,uv0).x); a=mix(a,1.,open); c*=mix(vec3(.30,.26,.42),vec3(1.),a);
        c+=texture2D(bloom,uv0).rgb*(.20+night*.16)*glare; if(on.y>.5) c+=glow*texture2D(rays,uv0).x*sun.z*.30*glare;
        c=film(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,1.10)); c=mix(c,c*c*(3.-2.*c),.16);   // a touch more colour and contrast
        c*=1.-.30*smoothstep(.32,.95,length(p*vec2(min(1.,ratio*.75),1.))*1.25); c+=(fract(sin(dot(gl_FragCoord.xy+time*60.,vec2(12.99,78.23)))*43758.5)-.5)/190.;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`, coarse ? { CRISP: 1 } : {});
    const copyM = pass({ t: u(glass.texture) }, 'uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,uv0).rgb,1.);\n#include <colorspace_fragment>\n}');
    const go = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, flat); };
    function size(w, h) {
      W = w; H = h; main.setSize(w, h); endM.uniforms.crisp.value.set(1 / w, 1 / h); const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); if (!coarse) { ao.setSize(a, b); ao2.setSize(a, b); rays.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2)); } down.forEach((q, i) => q.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); up.forEach((q, i) => q.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1)));
    }
    const v = new T.Vector3(), s2 = new T.Vector2();
    function render(scene, cam, clock = 0, rush = 0) {
      renderer.getDrawingBufferSize(s2); if (s2.x !== W || s2.y !== H) size(s2.x, s2.y);
      const auto = renderer.autoClear, sh = renderer.shadowMap.needsUpdate; renderer.autoClear = true; renderer.setScissorTest(false); renderer.shadowMap.needsUpdate = sh; renderer.setRenderTarget(main); renderer.render(scene, cam);
      const A = scene.userData.air, E = endM.uniforms; aoM.uniforms.nf.value.set(cam.near, cam.far);
      if (level > 1) { const t = Math.tan(cam.fov * Math.PI / 360); aoM.uniforms.k.value.set(t * cam.aspect, t); aoM.uniforms.px.value.set(1 / ao.width, 1 / ao.height); go(aoM, ao); blurM.uniforms.t.value = ao.texture; blurM.uniforms.s.value.set(1 / ao.width, 0); go(blurM, ao2); blurM.uniforms.t.value = ao2.texture; blurM.uniforms.s.value.set(0, 1 / ao.height); go(blurM, ao); }
      if (level > 0) down.forEach((q, i) => { const src = i ? down[i - 1] : main; downM.uniforms.t.value = src.texture; downM.uniforms.px.value.set(1 / src.width, 1 / src.height); downM.uniforms.first.value = i ? 0 : 1; go(downM, q); });
      if (level > 0) for (let i = 3; i >= tip; i--) { const src = i === 3 ? down[4] : up[i + 1]; upM.uniforms.t.value = src.texture; upM.uniforms.b.value = down[i].texture; upM.uniforms.px.value.set(1 / src.width, 1 / src.height); go(upM, up[i]); }
      let ray = 0; if (A && level > 1) { v.copy(A.sunDir).transformDirection(cam.matrixWorldInverse); if (v.z < -0.15) { v.copy(cam.position).addScaledVector(A.sunDir, 100).project(cam); ray = Math.max(0, 1 - Math.max(0, Math.max(Math.abs(v.x), Math.abs(v.y)) - 0.9) * 1.6) * (1 - 0.75 * (A.now.night || 0)); if (ray > 0) { rayM.uniforms.sun.value.set(v.x / 2 + 0.5, v.y / 2 + 0.5); go(rayM, rays); } } E.glow.value.copy(A.now.glow); }
      E.on.value.set(level > 1 ? 1 : 0, ray > 0 ? 1 : 0, 1); E.sun.value.set(0, 0, ray); E.night.value = A ? A.now.night || 0 : 0; E.glare.value = level < 1 ? 0 : (A ? A.now.glare ?? 1 : 1) * (tip ? 1.25 : 1); E.time.value = clock % 7; E.rush.value = rush; E.ratio.value = cam.aspect; go(endM, null); renderer.autoClear = auto;
    }
    // A second view drawn over part of the screen, such as a rear-view mirror. x, y, w, h in CSS pixels from the bottom left. With fresh off, the last picture is shown again.
    function inset(scene, cam, x, y, w, h, fresh = true) { const r = renderer.getPixelRatio(); glass.setSize(Math.max(2, Math.round(w * r)), Math.max(2, Math.round(h * r))); const auto = renderer.autoClear; if (fresh) { renderer.autoClear = true; renderer.setRenderTarget(glass); renderer.render(scene, cam); } renderer.autoClear = false; renderer.setRenderTarget(null); renderer.setViewport(x, y, w, h); quad.material = copyM; renderer.render(stage, flat); renderer.setViewport(0, 0, s2.x / r, s2.y / r); renderer.autoClear = auto; }
    const warmUp = (scene, cam, say) => warm(renderer, scene, cam, say, main, [[coarse ? [downM, upM] : [aoM, blurM, downM, upM, rayM], down[0]], [[endM, copyM], null]]);
    return { render, inset, warm: warmUp, get level() { return level; }, set level(n) { level = n; } };
  }
  // Lets the graphics card prepare every material at once and beside the rest, instead of one by one in the middle of the first pictures. say(n, of) hears how far it is.
  // to: what the scene is drawn into. passes: [materials, what they are drawn into], ...
  function warm(renderer, scene, cam, say, to = null, passes = []) {
    try {
      renderer.setRenderTarget(to); renderer.compile(scene, cam); const shape = new T.PlaneGeometry(), flat = new T.OrthographicCamera();
      for (const [list, into] of passes) { const s = new T.Scene(); for (const m of list) s.add(new T.Mesh(shape, m)); renderer.setRenderTarget(into); renderer.compile(s, flat); }
    } catch (e) { console.warn(e); } renderer.setRenderTarget(null);
    const all = [...renderer.info.programs], from = performance.now();
    return new Promise(ok => { const look = () => { const n = all.filter(p => p.isReady()).length; say(n, all.length || 1); if (n < all.length && performance.now() - from < 20000) setTimeout(look, 50); else ok(); }; look(); });
  }
  // Snow, rain and blown dust around the camera. set() takes how much of each there is, 0 to 1, and the wind.
  function weather(scene) {
    const BOX = 34, N = coarse ? 900 : 2200, seed = new Float32Array(N * 3), rs = new Float32Array(N * 6), end = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const p = [Math.random() * BOX, Math.random() * BOX, Math.random() * BOX]; seed.set(p, i * 3); rs.set([...p, ...p], i * 6); end[i * 2 + 1] = 1; }
    const U = { off: u(new T.Vector3()), px: u(700), n: u(0), c: u(new T.Color('#fff')), size: u(0.05), fall: u(new T.Vector3()), n2: u(0), k2: u(new T.Color('#cfe0ff')) }, off = [0, 0, 0], box = 'vec3 q=mod(position+off,34.)-17.; vec4 m=vec4(mat3(viewMatrix)*q,1.); ';
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(seed, 3)); const flakes = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: `uniform vec3 off; uniform float px,n,size; varying float a; void main(){ ${box} float on=step(fract(position.x*7.13),n); a=on*smoothstep(17.,11.,length(q))*smoothstep(.6,2.5,-m.z); gl_Position=on>0.?projectionMatrix*m:vec4(2.,2.,2.,1.); gl_PointSize=min(size*(.6+fract(position.y*3.7))*px/max(.6,-m.z),26.); }`,
      fragmentShader: 'uniform vec3 c; varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(c,a*smoothstep(.5,.1,r)*.85);\n#include <colorspace_fragment>\n}' }));
    const h = new T.BufferGeometry(); h.setAttribute('position', new T.BufferAttribute(rs, 3)); h.setAttribute('end', new T.BufferAttribute(end, 1)); const drops = new T.LineSegments(h, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: `attribute float end; uniform vec3 off,fall; uniform float n2; varying float a; void main(){ ${box} m.xyz+=mat3(viewMatrix)*fall*end*.032; float on=step(fract(position.x*7.13),n2); a=on*(1.-end)*smoothstep(17.,9.,length(q))*smoothstep(.8,3.,-m.z); gl_Position=on>0.?projectionMatrix*m:vec4(2.,2.,2.,1.); }`,
      fragmentShader: 'uniform vec3 k2; varying float a; void main(){ gl_FragColor=vec4(k2,a*.55);\n#include <colorspace_fragment>\n}' }));
    flakes.frustumCulled = drops.frustumCulled = false; flakes.renderOrder = drops.renderOrder = 8; scene.add(flakes, drops); const was = new T.Vector3(), v = new T.Vector3(); let first = true;
    return { draw(cam, dt, w, H, dusty) { // w: { snow, rain, dust, wind }
      const n = Math.max(w.snow, w.dust); U.n.value = n; U.n2.value = w.rain; flakes.visible = n > 0.01; drops.visible = w.rain > 0.01; U.px.value = H / 1.2; const wind = w.wind || 0, dustly = w.dust > w.snow; U.size.value = dustly ? 0.045 : 0.075; if (dustly && dusty) U.c.value.copy(dusty); else U.c.value.set('#ffffff');
      if (first) { was.copy(cam.position); first = false; } v.copy(cam.position).sub(was); was.copy(cam.position); if (v.length() > 30) v.set(0, 0, 0); const f = w.rain > 0.01 ? [wind * 0.5, -21, 3] : dustly ? [wind, -0.5, 4] : [wind, -2.6, 1.5], q = [v.x, v.y, v.z]; U.fall.value.set(f[0] - (dt > 0 ? v.x / dt : 0), f[1] - (dt > 0 ? v.y / dt : 0), f[2] - (dt > 0 ? v.z / dt : 0)).multiplyScalar(dt > 0 ? 1 : 0.4); for (let i = 0; i < 3; i++) off[i] = (((off[i] + f[i] * dt - q[i]) % BOX) + BOX) % BOX; U.off.value.set(...off);
    } };
  }
  return { make, weather };
})();
