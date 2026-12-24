/* The pond: its water, reeds and jetty, the fish in it, everyone's rods and floats, and your own fishing. Used by town.js.
   Where the water is and which fish there are is in rules.js. The models are made with Forma: tools/models/garden.forma. */
const Pond = (() => {
  const T = THREE, { V, clamp, lerp, damp, smooth, rng, canvas, TAU } = Kit, { store, el } = Arcade, { POND, FISH, BOOT } = Rules, G = Forge, hyp = Math.hypot, $ = id => document.getElementById(id);
  const F = (n, w = 700, i = '') => `${i}${w} ${n}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  // Where a cast lands: as far out as the water allows in the direction someone faces. Everybody works it out the same way, so nothing has to be sent.
  function cast(x, z, r) { for (let d = 5.6; d > 1.4; d -= 0.4) { const a = x - Math.sin(r) * d, b = z - Math.cos(r) * d; if (Rules.edge(a, b) < -1 && !Rules.onJetty(a, b)) return [a, b, d]; } return null; }
  function aim(x, z, r) { const mid = Math.atan2(x - POND.x, z - POND.z); for (const from of [r, mid]) for (let i = 0; i < 16; i++) { const a = from + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.2, c = cast(x, z, a); if (c && c[2] > 3) return a; } return null; }
  const weight = kg => `${kg.toFixed(1)} kg`, log = () => { const l = store.get('fish', {}); return l && typeof l === 'object' ? l : {}; };

  function make(scene, A, land, { calm, coarse, fx, tone, say, people, lucky }) {
    const add = (k, n, shadow = true) => { const p = G.props(k, null, n, shadow); p.mesh.receiveShadow = true; scene.add(p.mesh); return p; }, R = rng(77), Y = POND.y;
    // ---------- the water ----------
    const time = { value: 0 }, water = new T.Mesh(new T.CircleGeometry(12, 96), new T.ShaderMaterial({ transparent: true, uniforms: { t: time, l: land.seaU.light, sky: { value: A.now.hor }, top: { value: A.now.top }, sunC: { value: A.now.glow }, sun: { value: A.sunDir } }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `varying vec3 w; uniform float t,l; uniform vec3 sky,top,sunC,sun; ${Kit.NOISE}
        float hgt(vec2 p){ return vn(p*.7+vec2(t*.16,-t*.12))+.34*vn(p*1.9-vec2(t*.24,t*.16))+.1*vn(p*5.+vec2(t*.4,-t*.5)); }
        void main(){ vec2 p=w.xz-vec2(${POND.x.toFixed(1)},${POND.z.toFixed(1)}); float a=atan(p.y,p.x), d=-(length(p)-(${POND.r.toFixed(1)}+1.1*sin(a*2.+1.)+.7*sin(a*3.))); if(d<-.9) discard;
          vec3 V=cameraPosition-w; float far=length(V); V/=far; float e=.07, k=.3*(1.-smoothstep(12.,60.,far)), h=hgt(p); vec3 N=normalize(vec3((h-hgt(p+vec2(e,0.)))*k,e*2.,(h-hgt(p+vec2(0.,e)))*k));
          float deep=smoothstep(-.2,4.5,d+(h-.8)*.6); vec3 c=mix(vec3(.20,.42,.33),vec3(.05,.20,.24),deep); float ca=1.-abs(vn(p*1.7+t*.3)-vn(p*1.7+vec2(5.,3.)-t*.27))*3.2; c+=vec3(.35,.5,.3)*pow(clamp(ca,0.,1.),5.)*.24*(1.-deep*.7);
          float fr=.04+.96*pow(1.-max(dot(N,V),0.),5.); vec3 re=mix(sky,top,clamp(reflect(-V,N).y*1.3,0.,1.)); vec3 o=mix(c*l,re,clamp(fr,0.,.82)); vec3 H=normalize(V+sun); o+=sunC*(pow(max(dot(N,H),0.),320.)*1.7+pow(max(dot(N,H),0.),30.)*.06)*l;
          float rim=smoothstep(.55,.0,abs(d+.25+sin(t*.8+a*7.)*.07)+(vn(p*5.+t*.3)-.5)*.4); o=mix(o,vec3(.85,.93,.88)*l,rim*.32);
          gl_FragColor=vec4(o,mix(.55,.93,max(deep,fr))*smoothstep(-.9,-.2,d));
          #include <colorspace_fragment>
        }` })); water.rotation.x = -Math.PI / 2; water.position.set(POND.x, Y, POND.z); water.renderOrder = 1; scene.add(water);

    // ---------- what stands in it and round it ----------
    { const planks = add('gplank', 14); for (let i = 0; i < 7; i++) planks.put(58, 0.62, -44.5 - i * 1.17, 0, [1, 1, 0.95]); for (let i = 0; i < 5; i++) planks.put(58 + (i - 2) * 1.36, 0.625, -53.1, Math.PI / 2, [1.3, 1, 1.09]); planks.done();
      const reeds = add('gcattail', 60), pads = add('glily', 26, false), blooms = add('gbloom', 12, false); let n = 0; for (let i = 0; i < 400 && n < 58; i++) { const a = R() * TAU, r = 6 + R() * 5, x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r, e = Rules.edge(x, z), clump = Math.sin(a * 5 + 1) > 0.1; if (e < -1.1 || e > 0.35 || !clump || (z > -46.4 && Math.abs(x - 58) < 6) || Math.abs(x - 58) < 2.2 || hyp(x - 58, z + 53) < 5) continue; reeds.put(x, Math.min(Y, Land.ground(x, z) + 0.35), z, R() * 6, 0.85 + R() * 0.55, R() < 0.5 ? '#ffffff' : '#e8f2c8'); n++; } reeds.done();
      let m = 0, b = 0; for (let i = 0; i < 300 && m < 24; i++) { const a = R() * TAU, r = 5 + R() * 4, x = POND.x + Math.cos(a) * r, z = POND.z + Math.sin(a) * r, e = Rules.edge(x, z); if (e > -0.9 || e < -3 || Math.sin(a * 3 + 2.6) < 0.25 || Rules.onJetty(x, z) || Math.abs(x - 58) < 2.4) continue; const s = 0.8 + R() * 0.6; pads.put(x, Y + 0.015, z, R() * 6, [s, 1, s]); m++; if (b < 11 && R() < 0.5) { blooms.put(x + 0.1, Y + 0.03, z, R() * 6, 0.9 + R() * 0.4, ['#ffd3e2', '#ffffff', '#ffb0cf'][b % 3]); b++; } } pads.done(); blooms.done();
      const pails = add('gbucket', 2); pails.put(Land.GIL[0] - 0.75, Land.ground(Land.GIL[0] - 0.75, Land.GIL[1]), Land.GIL[1] + 0.1, 0.5, 1.15, '#1f8bff'); pails.done(); }

    // ---------- the board with the heaviest fish ----------
    const [rx, rz] = Land.RECORDS, ry = 0.35, stand = add('gstand', 1); stand.put(rx, Land.ground(rx, rz), rz, ry, 1.2, '#1fb0ff'); stand.done(); land.stops.push([rx, rz, 0.55]);
    const sheet = document.createElement('canvas'); sheet.width = 560; sheet.height = 700; const sheetT = new T.CanvasTexture(sheet); sheetT.colorSpace = T.SRGBColorSpace; sheetT.anisotropy = 8; { const m = new T.Mesh(new T.PlaneGeometry(1.32, 1.65), new T.MeshLambertMaterial({ map: sheetT, emissive: '#ffffff', emissiveMap: sheetT, emissiveIntensity: 0.22 })); m.position.set(rx + Math.sin(ry) * 0.05, Land.ground(rx, rz) + 1.92, rz + Math.cos(ry) * 0.05); m.rotation.y = ry; scene.add(m); }
    function records(list, own) {
      const g = sheet.getContext('2d'); g.fillStyle = '#1d1438'; g.fillRect(0, 0, 560, 700); g.textBaseline = 'middle'; g.fillStyle = '#1fb0ff'; g.beginPath(); g.moveTo(24, 12); g.lineTo(552, 12); g.lineTo(534, 92); g.lineTo(8, 92); g.fill(); g.fillStyle = '#fff'; g.font = F(60, 900, 'italic '); g.textAlign = 'center'; g.fillText(own ? 'Your best catches' : 'Heaviest catches', 280, 54, 490);
      if (!list || !list.length) { g.font = F(44); g.fillText('No catches yet', 280, 330); g.fillStyle = '#ffd61f'; g.fillText(own ? 'Try the end of the jetty' : 'Yours could be the first', 280, 392); }
      else list.slice(0, 5).forEach((c, i) => { const f = FISH[c.k], y = 152 + i * 112; if (!f) return; g.fillStyle = i % 2 ? '#2a1f4d' : '#241a43'; g.fillRect(16, y - 48, 528, 98); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = F(44); g.fillText(c.name, 34, y - 18, 330); g.fillStyle = f.color === '#4a4a3a' || f.color === '#5d5a66' ? '#b8abe6' : f.color; g.font = F(36, 600); g.fillText(f.name, 34, y + 24, 330); g.textAlign = 'right'; g.fillStyle = '#ffd61f'; g.font = F(54, 900, 'italic '); g.fillText(weight(c.kg), 530, y + 2); }); sheetT.needsUpdate = true;
    }
    records([]);

    // ---------- fish, rods and floats ----------
    const school = add('gfish', 24, false), boots = add('gboot', 4), rods = add('grod', 24), tops = add('gfloat', 24, false), swim = [...Array(coarse ? 5 : 9)].map((_, i) => ({ a: i * 1.7, r: 2.6 + (i * 1.37) % 4, w: (i % 2 ? 1 : -1) * (0.1 + (i % 4) * 0.03), s: 0.9 + (i % 3) * 0.45, c: ['#ff8a3d', '#dfe6ea', '#8aa05a', '#ffb020', '#7c8a9a'][i % 5], jump: 0 })); rods.mesh.frustumCulled = false;
    const SEG = 10, lines = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 })), LP = new Float32Array(24 * SEG * 6); lines.geometry.setAttribute('position', new T.BufferAttribute(LP, 3)); lines.frustumCulled = false; scene.add(lines);
    const ring = new T.RingGeometry(0.86, 1, 40); ring.rotateX(-Math.PI / 2); const rings = G.props(ring, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }), 60, false); scene.add(rings.mesh); const waves = [], flying = [], tip = V(), rod = new T.Matrix4(), eul = new T.Euler(0, 0, 0, 'YXZ'), at = V();
    const wave = (x, z, s = 1) => { if (waves.length < 50) waves.push({ x, z, s, t: 0 }); }, splash = (x, z, n = 12) => { for (let i = 0; i < n; i++) fx.puff(x + Kit.rnd(0.2), Y + 0.05, z + Kit.rnd(0.2), Kit.rnd(1.6), 1.4 + Math.random() * 2, Kit.rnd(1.6), 0.09 + Math.random() * 0.08, 0.6, '#eafcff', 7, 0.3); wave(x, z, 1.4); };
    let clock = 0;
    function draw(dt, now) {
      clock = now; time.value = calm ? now * 0.5 : now; const see = hyp((people.all.get('me') || { x: 0 }).x - POND.x, ((people.all.get('me') || { z: 0 }).z || 0) - POND.z) < 80; school.clear(); boots.clear(); rods.clear(); tops.clear(); rings.clear(); let n = 0;
      if (see) for (const f of swim) {
        f.a += f.w * dt * (calm ? 0.6 : 1); const wob = f.r + Math.sin(f.a * 3 + f.r) * 0.9, x = POND.x + Math.cos(f.a) * wob * 1.05, z = POND.z + Math.sin(f.a) * wob, dir = f.w > 0 ? -f.a + Math.PI : -f.a, r = dir + Math.sin(now * 5 + f.r * 9) * 0.12;
        if (f.jump) { f.jump += dt; const k = f.jump / 0.9; if (k >= 1) { splash(x, z, 8); f.jump = 0; } else { school.put(x, Y - 0.1 + Math.sin(k * Math.PI) * 0.95, z, r, f.s, f.c, Math.cos(k * Math.PI) * 1.1); continue; } } else if (dt > 0 && !calm && Math.random() < dt * 0.012 && Rules.edge(x, z) < -1.6 && !Rules.JETTY.some(([a, b, c, d]) => x > a - 1 && x < b + 1 && z > c - 1 && z < d + 1)) { f.jump = 0.01; splash(x, z, 8); }
        school.put(x, Y - 0.24, z, r, f.s, f.c);
      }
      for (const o of people.all.values()) {
        if (o.a !== 6 || o.hide || !o.hand || n >= 24) { o.cast = 0; continue; } const own = o.id === 'me' && me, c = own ? me.at : cast(o.npc ? o.x : o.tx, o.npc ? o.z : o.tz, o.npc ? o.r : o.tr); if (!c) continue; o.cast = Math.min(1, (o.cast || 0) + dt * 1.5); if (o.cast < 1) o.wet = false; else if (!o.wet) { o.wet = true; splash(c[0], c[1], 6); }
        const pull = own ? me.pull : 0, swing = o.cast < 1 ? Math.sin(o.cast * Math.PI) * 1.1 : 0, tilt = 0.5 + swing + pull * 0.35 + Math.sin(now * 1.3 + o.n) * 0.02; rods.put(o.hand.x, o.hand.y, o.hand.z, o.r, 1, '#fff', tilt); rod.makeRotationFromEuler(eul.set(tilt, o.r, 0)); tip.set(0, -0.06, -2.35).applyMatrix4(rod).add(o.hand);
        const k = smooth(0.25, 1, o.cast), dip = own ? me.dip : Math.max(0, Math.sin(now * 0.7 + o.n * 5) ** 21) * 0.12, bob = Math.sin(now * 2.2 + o.n) * 0.018, fxx = lerp(tip.x, own ? me.fx : c[0], k), fzz = lerp(tip.z, own ? me.fz : c[1], k), fy = lerp(tip.y, Y + 0.03, k * k) + (k < 1 ? Math.sin(k * Math.PI) * 1.1 : bob - dip); tops.put(fxx, fy, fzz, 0, 1, '#fff', 0, Math.sin(now * 1.6 + o.n) * 0.12); if (o.cast >= 1 && !calm && Math.random() < dt * 0.45) wave(fxx, fzz, 0.5);
        const sag = (1 - Math.min(1, pull * 1.6)) * 0.55 * k; for (let i = 0; i < SEG; i++) for (const e of [0, 1]) { const u = (i + e) / SEG, q = (n * SEG + i) * 6 + e * 3; LP[q] = lerp(tip.x, fxx, u); LP[q + 1] = lerp(tip.y, fy + 0.12, u) - Math.sin(u * Math.PI) * sag; LP[q + 2] = lerp(tip.z, fzz, u); } n++;
      }
      for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i], o = people.all.get(f.id); f.t += dt; if (!o || f.t > 3.2) { flying.splice(i, 1); continue; } const k = smooth(0, 0.85, f.t), s = FISH[f.k], big = f.k === BOOT ? 1 : clamp(s.len * Math.cbrt(f.kg / s.hi) / 0.86, 0.35, 1.7), fw = 0.62, hx = o.x - Math.sin(o.r) * fw, hz = o.z - Math.cos(o.r) * fw, hy = (o.gy || 0) + 1.22; at.set(lerp(f.x, hx, k), lerp(Y, hy, k) + Math.sin(k * Math.PI) * 1.5, lerp(f.z, hz, k)); (f.k === BOOT ? boots : school).put(at.x, at.y, at.z, o.r + Math.PI / 2 + (1 - k) * 5, big, s.color, (1 - k) * 4 + Math.sin(f.t * 17) * 0.13 * (f.k === BOOT ? 0 : 1)); }
      for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; if (w.t > 1.5) { waves.splice(i, 1); continue; } const s = w.s * (0.12 + w.t * 0.75); rings.put(w.x, Y + 0.02, w.z, 0, s); } // thin rings that spread and go
      for (const p of [school, boots, rods, tops, rings]) p.done(); lines.geometry.setDrawRange(0, n * SEG * 2); lines.geometry.attributes.position.needsUpdate = true; lines.visible = n > 0;
    }
    function landed(id, k, kg) { const o = people.all.get(id); if (!o || !FISH[k]) return; const c = id === 'me' && me ? [me.fx, me.fz] : cast(o.tx, o.tz, o.tr) || [POND.x, POND.z]; flying.push({ id, k, kg, t: 0, x: c[0], z: c[1] }); splash(c[0], c[1], 18); people.say(id, k === BOOT ? 'An old boot!' : `${FISH[k].name}, ${weight(kg)}!`); }

    // ---------- your own fishing ----------
    // Cast, wait for the float to go under, strike, then bring it in: hold to reel, let go when the fish runs, or the line breaks
    let me = null; const box = $('fish'), btn = $('fmain'), held = { key: false, touch: false }, bars = { line: $('fline').firstElementChild, reel: $('freel').firstElementChild };
    function ui() {
      box.hidden = !me; document.body.classList.toggle('fishing', !!me); if (!me) return; const s = me.st; box.dataset.st = s; $('fsay').textContent = { cast: 'Casting', wait: me.note || 'Wait for the float to go under', bite: 'A bite! Pull now', reel: me.run ? 'It is running! Let go' : 'Hold to reel it in', done: me.note }[s]; $('fbars').hidden = s !== 'reel'; btn.hidden = s === 'cast'; btn.firstChild.textContent = { wait: 'Pull ', bite: 'Pull ', reel: 'Reel ', done: 'Cast again ' }[s] || ''; btn.classList.toggle('hot', s === 'bite'); box.classList.toggle('run', s === 'reel' && me.run);
    }
    function start(mine) { const r = aim(mine.x, mine.z, mine.r); if (r === null) return false; mine.r = r; me = { o: mine, st: 'cast', t: 0, at: cast(mine.x, mine.z, r), dip: 0, pull: 0, note: '' }; [me.fx, me.fz] = me.at; mine.cast = 0; tone(64, { len: 0.16, to: 880, vol: 0.08 }); ui(); return true; }
    function again() { me.st = 'cast'; me.t = 0; me.note = ''; me.dip = me.pull = 0; [me.fx, me.fz] = me.at; me.o.cast = 0; held.key = held.touch = false; tone(64, { len: 0.16, to: 880, vol: 0.08 }); ui(); }
    function stop() { me = null; held.key = held.touch = false; ui(); }
    // Without Gil's lucky lure only the first three kinds bite, and not the heaviest of them
    function pickFish() { const night = A.now.night > 0.45, best = lucky(), odds = FISH.map((f, k) => !best && k > 2 && k !== BOOT ? 0 : night ? f.night : f.day); let n = Math.random() * odds.reduce((a, b) => a + b, 0), k = 0; while ((n -= odds[k]) > 0 && k < FISH.length - 1) k++; const f = FISH[k]; return { k, kg: Math.round((f.lo + (f.hi - f.lo) * Math.random() ** 2.1 * (best || k === BOOT ? 1 : 0.6)) * 10) / 10 }; }
    function done(note) { me.st = 'done'; me.t = 0; me.note = note; me.pull = me.dip = 0; held.key = held.touch = false; ui(); }
    function pull() { // the button or the key goes down
      if (!me) return; const s = me.st; if (s === 'done') { if (me.t > 0.5) again(); return; } if (s === 'wait') { if (me.t < 0.4) return; me.note = 'Too soon. Wait for the float to go under'; me.next = me.t + 2.5 + Math.random() * 5; me.dip = 0; splash(me.fx, me.fz, 5); ui(); return; }
      if (s === 'bite') { Object.assign(me, pickFish()); const f = FISH[me.k]; Object.assign(me, { st: 'reel', t: 0, line: 0.35, got: 0.12, slack: 0, run: false, flip: 0.9 + Math.random(), hard: clamp(f.pull * (0.6 + 0.4 * me.kg / f.hi), 0.1, 1) }); splash(me.fx, me.fz, 14); tone(57, { len: 0.2, vol: 0.2 }); ui(); }
    }
    function update(dt, send) {
      if (!me) return; me.t += dt; const s = me.st, down = held.key || held.touch;
      if (s === 'cast' && me.t > 0.8) { me.st = 'wait'; me.t = 0; me.next = 2.8 + Math.random() * 6; me.nib = 1 + Math.random() * 2; tone(79, { len: 0.06, vol: 0.1 }); ui(); }
      else if (s === 'wait') { if (me.t > me.next) { me.st = 'bite'; me.t = 0; splash(me.fx, me.fz, 9); tone(84, { len: 0.12 }); tone(88, { t: 0.1, len: 0.18 }); if (navigator.vibrate) navigator.vibrate(60); ui(); } else { const k = me.t % me.nib; me.dip = damp(me.dip, k < 0.14 && me.t > 1 ? 0.07 : 0, 18, dt); if (k < dt && me.t > 1) wave(me.fx, me.fz, 0.6); } }
      else if (s === 'bite') { me.dip = 0.24 + Math.sin(clock * 22) * 0.05; if (me.t > 1.5) { me.st = 'wait'; me.t = 0; me.next = 3 + Math.random() * 6; me.nib = 1 + Math.random() * 2; me.note = 'It got away with the bait. Pull sooner'; me.dip = 0; ui(); } }
      else if (s === 'reel') {
        me.flip -= dt; if (me.flip <= 0) { me.run = !me.run; me.flip = me.run ? 0.5 + me.hard * 1.1 * Math.random() + 0.25 : 1 + Math.random() * 1.7; if (me.run) { splash(me.fx, me.fz, 9); tone(52, { len: 0.12, vol: 0.18 }); } ui(); }
        if (down) { me.line += (me.run ? 0.38 + me.hard * 0.6 : 0.1 + me.hard * 0.15) * dt; me.got += (me.run ? 0.04 : 0.3 - me.hard * 0.16) * dt; if (!calm && Math.random() < dt * 9) tone(90, { len: 0.03, vol: 0.05 }); } else { me.line -= 0.75 * dt; me.got -= (me.run ? 0.07 + me.hard * 0.06 : 0.025) * dt; }
        me.line = clamp(me.line, 0, 1); me.got = clamp(me.got, 0, 1); me.slack = me.line <= 0.001 ? me.slack + dt : 0; me.pull = damp(me.pull, 0.3 + me.line * 0.8, 8, dt); me.dip = 0.12; const w = me.run ? Math.sin(clock * 3.1) * 0.9 : Math.sin(clock * 1.4) * 0.4, k = me.got * 0.72, [ax, az] = me.at, px = -Math.cos(me.o.r), pz = Math.sin(me.o.r); me.fx = damp(me.fx, lerp(ax, me.o.x, k) + px * w, 5, dt); me.fz = damp(me.fz, lerp(az, me.o.z, k) + pz * w, 5, dt); if (Math.random() < dt * (me.run ? 9 : 3)) wave(me.fx, me.fz, 0.7);
        bars.line.style.transform = `scaleX(${me.line})`; bars.line.style.background = me.line > 0.72 ? '#ff3b5c' : me.line > 0.45 ? '#ffb020' : '#2fb86a'; bars.reel.style.transform = `scaleX(${me.got})`;
        if (me.line >= 1) { tone(40, { len: 0.2, vol: 0.3 }); done('The line broke! Let go when it runs'); } else if (me.slack > 2.4) done('It slipped off the hook. Keep the line tight');
        else if (me.got >= 1) {
          const { k, kg } = me, l = log(), was = l[k]; send({ t: 'fish', k, kg }); landed('me', k, kg); store.set('fish', { ...l, [k]: Math.max(was || 0, kg), n: (l.n || 0) + 1 }); [72, 76, 79].concat(k === BOOT ? [] : was === undefined ? [84, 88] : []).forEach((q, i) => tone(q, { t: i * 0.08, len: 0.3 }));
          done(k === BOOT ? 'An old boot. Someone is walking home wet' : `${FISH[k].name}, ${weight(kg)}. ${was === undefined ? 'That is a new one for you!' : kg > was ? 'Your heaviest yet!' : `Your best is ${weight(was)}`}`);
        }
      }
    }
    btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.setPointerCapture(e.pointerId); held.touch = true; pull(); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(k, () => { held.touch = false; }); btn.addEventListener('contextmenu', e => e.preventDefault()); btn.addEventListener('keydown', e => { if ((e.code === 'Enter') && !e.repeat) { e.preventDefault(); held.key = true; pull(); } }); btn.addEventListener('keyup', e => { if (e.code === 'Enter') held.key = false; }); addEventListener('blur', () => { held.key = held.touch = false; });
    ui();
    return { draw, update, landed, records, start, stop, key(on) { if (on && !held.key) { held.key = true; pull(); } else if (!on) held.key = false; }, get on() { return !!me; }, get state() { return me; }, near: (x, z, r) => (Rules.onJetty(x, z) || Rules.edge(x, z) < 2.6) && Rules.edge(x, z) < 3 && aim(x, z, r) !== null };
  }
  const kinds = () => FISH.slice(0, BOOT).map((f, k) => ({ ...f, k, best: log()[k] }));
  return { make, kinds, weight, cast, aim };
})();
