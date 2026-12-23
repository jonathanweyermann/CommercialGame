/* Snow spray, falling flakes, ski tracks and the avalanche. */
const Effects = (() => {
  const T = THREE, { scene, now, lerp, snowHeight, centre } = World;

  // ---------- spray ----------
  const N = 1000, pos = new Float32Array(N * 3), info = new Float32Array(N * 2), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), size = new Float32Array(N);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('info', new T.BufferAttribute(info, 2));
  const tint = { value: new T.Color('#fff') }, px = { value: 800 };
  const puffFrag = `uniform vec3 tint; varying float a; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(tint,a*smoothstep(.5,.12,r));
    #include <colorspace_fragment>
  }`;
  const spray = new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tint, px },
    vertexShader: 'attribute vec2 info; uniform float px; varying float a; void main(){ a=info.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(info.x*px/max(.6,-m.z),px*.5); }',
    fragmentShader: puffFrag
  }));
  spray.frustumCulled = false; scene.add(spray);
  let head = 0;
  function puff(x, y, z, vx, vy, vz, s, t) {
    const i = head; head = (head + 1) % N;
    pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); life[i] = max[i] = t; size[i] = s;
  }
  const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
  function burst(x, y, z, n, power, s = 0.5) {
    for (let i = 0; i < n; i++) puff(x + rnd(0.5), y + 0.2, z + rnd(0.5), rnd(power), Math.random() * power, rnd(power), s * (0.5 + Math.random()), 0.5 + Math.random() * 0.7);
  }

  // ---------- falling snow (wraps around the camera) ----------
  const F = 650, fp = new Float32Array(F * 3);
  for (let i = 0; i < F * 3; i++) fp[i] = Math.random() * 44;
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3));
  const fu = { tint, px, cam: { value: new T.Vector3() }, drift: { value: new T.Vector3() } };
  const flakes = new T.Points(fg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: fu,
    vertexShader: 'uniform vec3 cam,drift; uniform float px; varying float a; void main(){ vec3 p=mod(position+drift-cam,44.)-22.; vec4 m=viewMatrix*vec4(p+cam,1.); a=.8*smoothstep(22.,12.,length(p))*smoothstep(1.,4.,length(p)); gl_Position=projectionMatrix*m; gl_PointSize=.075*px/max(1.,-m.z); }',
    fragmentShader: puffFrag
  }));
  flakes.frustumCulled = false; scene.add(flakes);

  // ---------- tracks ----------
  const K = 220, tp = new Float32Array(K * 4 * 3), ta = new Float32Array(K * 4), ti = [], pts = [];
  for (let i = 0; i < K - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o; ti.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
  const tg = new T.BufferGeometry();
  tg.setAttribute('position', new T.BufferAttribute(tp, 3)); tg.setAttribute('al', new T.BufferAttribute(ta, 1)); tg.setIndex(ti);
  const trackCol = { value: new T.Color() };
  const tracks = new T.Mesh(tg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { c: trackCol },
    vertexShader: 'attribute float al; varying float a; void main(){ a=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 c; varying float a; void main(){ gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
    }`
  }));
  tracks.frustumCulled = false; scene.add(tracks);
  function track(x, d, heading, edge, on) {
    const last = pts[pts.length - 1];
    if (last && Math.hypot(last.x - x, last.d - d) < 0.45) return;
    pts.push({ x, d, c: Math.cos(heading), s: Math.sin(heading), w: 0.06 + edge * 0.17, on: on ? 0.42 + edge * 0.3 : 0 });
    if (pts.length > K) pts.shift();
    const o = pts[pts.length - 1];
    tracks.position.set(o.x, -World.SLOPE * o.d, -o.d);
    for (let i = 0; i < K; i++) {
      const q = pts[Math.min(i, pts.length - 1)];
      [-0.19 - q.w, -0.19 + q.w, 0.19 - q.w, 0.19 + q.w].forEach((e, j) => {
        const wx = q.x + e * q.c, wd = q.d - e * q.s, v = i * 4 + j;
        tp[v * 3] = wx - o.x; tp[v * 3 + 1] = snowHeight(wx, wd) + 0.05 - tracks.position.y; tp[v * 3 + 2] = o.d - wd;
        ta[v] = q.on * Math.min(1, i / 40);
      });
    }
    tg.attributes.position.needsUpdate = true; tg.attributes.al.needsUpdate = true;
  }

  // ---------- avalanche ----------
  const B = 240, seeds = [], ball = new T.SphereGeometry(1, 18, 12), bp = ball.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), k = 0.94 + 0.07 * Math.sin(x * 4 + 1) * Math.sin(y * 5) * Math.cos(z * 4) + 0.03 * Math.sin(x * 9 + z * 8);
    bp.setXYZ(i, x * k, y * k, z * k);
  }
  // Round normals keep the billows soft
  for (let i = 0; i < bp.count; i++) { const v = new T.Vector3().fromBufferAttribute(bp, i).normalize(); ball.attributes.normal.setXYZ(i, v.x, v.y, v.z); }
  const cloud = new T.InstancedMesh(ball, new T.MeshLambertMaterial({ color: '#f3f8ff', emissive: '#9db8e8', emissiveIntensity: 0.12 }), B);
  cloud.frustumCulled = false; scene.add(cloud);
  for (let i = 0; i < B; i++) {
    const back = Math.pow(Math.random(), 1.3);
    seeds.push({ o: rnd(40), b: back * 34, r: 1.2 + Math.random() * 1.9 + back * 5, h: Math.random() * (1.5 + back * 8), p: Math.random() * 6.28, v: 1 + Math.random() * 2 });
  }
  const dm = new T.Object3D();
  function avalanche(front, time, rolling) {
    for (let i = 0; i < B; i++) {
      const s = seeds[i], w = time * s.v * rolling, d = front - s.b - 3.2 - Math.abs(s.o) * 0.16 + Math.sin(w * 1.7 + s.p) * 1.8 * rolling;
      const x = centre(d) + s.o, r = s.r * (1 + 0.15 * Math.sin(w * 2 + s.p));
      dm.position.set(x, snowHeight(x, d) + s.h + Math.abs(Math.sin(w * 1.6 + s.p)) * 1.6 * rolling, -d);
      dm.rotation.set(-w * 1.4 + s.p, s.p, 0); dm.scale.setScalar(r); dm.updateMatrix(); cloud.setMatrixAt(i, dm.matrix);
    }
    cloud.instanceMatrix.needsUpdate = true;
  }
  function powder(front, n) {
    for (let i = 0; i < n; i++) {
      const d = front + rnd(3), x = centre(d) + rnd(34);
      puff(x, snowHeight(x, d) + Math.random() * 5, -d, rnd(4), 2 + Math.random() * 6, -20 - Math.random() * 14, 2 + Math.random() * 3.5, 0.6 + Math.random() * 0.8);
    }
  }

  function update(dt, cam, time, height) {
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) { info[i * 2 + 1] = 0; continue; }
      life[i] -= dt; const k = i * 3, t = Math.max(0, life[i] / max[i]);
      vel[k + 1] -= 9 * dt; const drag = 1 - 1.6 * dt;
      for (let j = 0; j < 3; j++) { vel[k + j] *= drag; pos[k + j] += vel[k + j] * dt; }
      info[i * 2] = size[i] * (1.7 - t); info[i * 2 + 1] = t * 0.8;
    }
    g.attributes.position.needsUpdate = true; g.attributes.info.needsUpdate = true;
    px.value = height / (2 * Math.tan(cam.fov * Math.PI / 360));
    fu.cam.value.copy(cam.position); fu.drift.value.set(time * 1.2, -time * 2.4, 0);
    tint.value.set('#ffffff').lerp(now.fog, 0.3 + now.night * 0.35);
    trackCol.value.copy(now.shade).lerp(now.amb, 0.45);
  }
  function clear() {
    life.fill(0); pts.length = 0; ta.fill(0); tg.attributes.al.needsUpdate = true;
  }
  return { puff, burst, track, avalanche, powder, update, clear, rnd };
})();
