/* The town: where all the sports meet. Walk around, see the others, watch live runs, step through a door to play. The land itself is in land.js. */
const Town = (() => {
  const T = THREE, { V, clamp, lerp, damp, smooth, rng, rnd, merge, at, box, cyl, canvas, TAU, calm, coarse } = Kit, { GAMES, GUESTS, store, me, el } = Arcade, $ = id => document.getElementById(id);
  const scene = new T.Scene(), solid = new T.MeshLambertMaterial({ vertexColors: true }), q0 = new URLSearchParams(location.search);
  const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: !coarse, powerPreference: 'high-performance' }); renderer.debug.checkShaderErrors = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const cam = new T.PerspectiveCamera(60, 1, 0.1, 2400); let W = 1, H = 1, ratio = Math.min(devicePixelRatio || 1, Kit.SHARP);
  function resize() { W = innerWidth || 1; H = innerHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 72 : 58; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();

  // ---------- light: everyone in town shares the same time of day, a full day takes 24 minutes ----------
  const A = Kit.atmos(scene, {
    sunDir: [0.42, 0.62, 0.5], fogNear: 110, fogFar: 640, shadow: 44, zoneLen: 100, zones: [
      { name: 'Morning', top: '#2f8fe8', hor: '#cdeeff', fog: '#d6eefb', glow: '#fff6d8', cloud: '#ffffff', sun: '#fff1d2', sunI: 3, amb: '#bfe0ff', low: '#d9d2c4', ambI: 1.75, far: '#86a6d6', night: 0 },
      { name: 'Afternoon', top: '#2f86dc', hor: '#ffe9c4', fog: '#fbe3c6', glow: '#fff0bc', cloud: '#fff8ee', sun: '#ffe2ae', sunI: 3.1, amb: '#b4d2ff', low: '#e2cdb4', ambI: 1.65, far: '#9aa0d4', night: 0 },
      { name: 'Sunset', top: '#574fc0', hor: '#ff9c72', fog: '#f7a184', glow: '#ffdc8c', cloud: '#ffb8a0', sun: '#ff9e62', sunI: 2.7, amb: '#a992f2', low: '#e0a298', ambI: 1.5, far: '#8a5a9c', night: 0.12 },
      { name: 'Night', top: '#0b0d3a', hor: '#33469c', fog: '#2c3674', glow: '#d5e0ff', cloud: '#2e3478', sun: '#a9baff', sunI: 1.1, amb: '#6674e0', low: '#5a4ea0', ambI: 1.5, far: '#232a62', night: 1 }
    ]
  });
  const hour = q0.has('hour') ? () => +q0.get('hour') * 100 : () => (Date.now() / 1000 % 1440) / 1440 * 400;
  const ridges = rng(5), peaks = [...Array(64)].map(() => ridges()); Kit.backdrop(scene, A, { radius: 1000, base: -20, height: 190, n: 512, color: 'far', haze: 0.7, ridge: a => { const f = a / TAU * 64, i = Math.floor(f), s = 1 - smooth(Math.PI * 0.72, Math.PI * 0.8, a) * (1 - smooth(Math.PI * 1.2, Math.PI * 1.28, a)); return 0.04 + s * lerp(peaks[i % 64], peaks[(i + 1) % 64], f - i) * (0.5 + 0.5 * Math.cos(a)) + s * 0.1; } });

  // ---------- the entrances: four on the square, four further out ----------
  // A game without its picture is still being built, so its door stays shut.
  const K = Math.SQRT1_2, PLACES = Object.entries({ ski: [0, -1, 30], skate: [1, 0, 30], surf: [0, 1, 30], moto: [-1, 0, 30], climb: [K, -K, 56], drive: [K, K, 52], kayak: [-K, K, 52], wing: [-K, -K, 56], choir: [-0.9628, -0.2704, 59.2] }).filter(([id]) => GAMES[id] || GUESTS[id]).map(([id, [nx, nz, f]]) => ({ id, nx, nz, f, ry: Math.atan2(-nx, -nz), g: GAMES[id] || GUESTS[id], live: 0, open: f === 30 }));
  const SW = 12.6, SH = SW * 9 / 16, SY = 8.05, glowing = [], marquee = new T.MeshBasicMaterial({ color: '#fff3cf' });
  const slant = (g, x, y, w, h, k = h * 0.18) => { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w, y); g.lineTo(x + w - k, y + h); g.lineTo(x, y + h); g.closePath(); g.fill(); };
  const F = (n, w = 900, i = 'italic ') => `${i}${w} ${n}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const flat = (tex, o) => new T.MeshBasicMaterial({ map: tex, fog: false, ...o });
  // What all entrances have in common is drawn for all of them at once
  const trims = Forge.props('tcinematrim', null, 12), bulbs = Forge.props(new T.SphereGeometry(0.09, 6, 4), marquee, 480, false), sides = Forge.props(Kit.box(0.05, 3.95, 1), new T.MeshBasicMaterial({ color: '#1d1438' }), 24, false); trims.mesh.receiveShadow = true; scene.add(trims.mesh, bulbs.mesh, sides.mesh);
  function buildPlace(p) {
    const co = Math.cos(p.ry), si = Math.sin(p.ry), set = (many, x, y, z, ry = 0, s = 1) => many.put(p.nx * p.f + x * co + z * si, y, p.nz * p.f - x * si + z * co, p.ry + ry, s);
    const G = new T.Group(), c = p.g.color, dark = '#1d1438'; G.position.set(p.nx * p.f, 0, p.nz * p.f); G.rotation.y = p.ry; scene.add(G); p.group = G;
    const bright = new T.MeshLambertMaterial({ vertexColors: true, color: c, emissive: c, emissiveIntensity: 0.24 }), shell = Forge.mesh('tcinema', null, G); shell.material = bright; shell.receiveShadow = true; set(trims, 0, 0, 0);
    for (let i = 0; i < 13; i++) set(bulbs, lerp(-2.45, 2.45, i / 12), 4.12, 1.74); for (const s of [-1, 1]) for (let i = 1; i < 5; i++) set(bulbs, s * lerp(2.5, 3.05, i / 5), 4.12, lerp(1.7, 0, i / 5)); for (let i = 0; i < 19; i++) set(bulbs, lerp(-8.6, 8.6, i / 18), 12.75, 0.56);
    // Doorway: a glowing picture of the game, which lets the models go first
    Load.files.then(() => new T.TextureLoader().load(`img/${p.id}.webp`, t => {
      t.colorSpace = T.SRGBColorSpace; const a = t.image.width / t.image.height, dw = 4.2 / 3.95; if (a > dw) { t.repeat.x = dw / a; t.offset.x = (1 - dw / a) / 2; } else { t.repeat.y = a / dw; t.offset.y = (1 - a / dw) / 2; }
      const d = new T.Mesh(new T.PlaneGeometry(4.2, 3.95), flat(t)); d.position.set(0, 1.98, -1); G.add(d);
      const still = canvas(1280, 720, g => { const k = Math.max(1280 / t.image.width, 720 / t.image.height), iw = t.image.width * k, ih = t.image.height * k; g.drawImage(t.image, (1280 - iw) / 2, (720 - ih) * 0.45, iw, ih); g.fillStyle = '#1d1438'; slant(g, 330, 560, 620, 104); g.fillStyle = '#fff'; g.font = F(58, 700, ''); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.g.clip ? 'Silence the star' : Live.on ? 'Be the first to ride today' : Arcade.levels.best(p.id) ? `Your best: ${Arcade.levels.best(p.id).toLocaleString()}` : 'Step inside to play', 640, 615); });
      p.open = true; p.still = still; if (!p.live) p.screen.material.map = still; p.screen.material.needsUpdate = true;
    }, undefined, () => { // no picture yet
      p.still = canvas(1280, 720, g => { g.fillStyle = dark; g.fillRect(0, 0, 1280, 720); g.fillStyle = c; slant(g, 120, 210, 1040, 300, 60); g.fillStyle = p.g.ink; g.font = F(170); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Opening soon', 630, 370, 900); }); p.screen.material.map = p.still; p.screen.material.needsUpdate = true;
      const d = new T.Mesh(box(4.2, 3.95, 0.2), new T.MeshLambertMaterial({ color: '#4a3d78' })); d.position.set(0, 1.98, -0.3); G.add(d);
    }));
    for (const s of [-1, 1]) set(sides, s * 2.1, 1.98, -0.45);
    p.screen = new T.Mesh(new T.PlaneGeometry(SW, SH), flat(canvas(4, 4, g => { g.fillStyle = dark; g.fillRect(0, 0, 4, 4); }), { color: '#ffffff' })); p.screen.position.set(0, SY, 0.4); p.screen.userData.place = p; G.add(p.screen);
    const name = canvas(1400, 260, g => { g.fillStyle = '#ffd61f'; slant(g, 10, 10, 1380, 240, 60); g.fillStyle = dark; g.font = F(236); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.g.name, 690, 142); });
    G.add(new T.Mesh(Kit.cards([[12.4, 2.3, at(0, 15.1, -0.6)], [12.4, 2.3, at(0, 15.1, -0.8, 0, Math.PI)], [13.64, 2.53, at(0, 7.6, -5.45, 0, Math.PI)]]), flat(name, { transparent: true })));   // above the door, behind that, and on the back wall
    const sport = canvas(620, 150, g => { g.fillStyle = p.g.ink; g.font = F(104, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.g.sport, 310, 80, 600); }); G.add(new T.Mesh(Kit.cards([-1, 1].map(s => [5, 1.21, at(s * 4.95, 2.35, 0.05)])), new T.MeshBasicMaterial({ map: sport, transparent: true })));
    p.cap = document.createElement('canvas'); p.cap.width = 1260; p.cap.height = 84; p.capTex = new T.CanvasTexture(p.cap); p.capTex.colorSpace = T.SRGBColorSpace; const strip = new T.Mesh(new T.PlaneGeometry(SW, 0.84), flat(p.capTex, { transparent: true })); strip.position.set(0, SY + SH / 2 - 0.42, 0.43); G.add(strip); p.strip = strip; strip.visible = false;
    const things = Forge.props('e' + p.id, null, 2); things.mesh.receiveShadow = true; scene.add(things.mesh); // from the game, beside its door
    for (const s of [-1, 1]) {
      const x = s * 7.75, z = 1.75, a = co, b = si; set(things, x, 0, z, -s * 0.22, 1.12);
      for (const q of [x - 0.75, x + 0.75]) stop(p.nx * p.f + q * a + z * b, p.nz * p.f - q * b + z * a, 0.75);
    }
    things.done();
  }
  // A guest's screen plays a clip while somebody can see it
  function clip(p) {
    const dx = p.nx * p.f - cam.position.x, dz = p.nz * p.f - cam.position.z, d = Math.hypot(dx, dz), on = p.open && d < 60 && (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / d > 0.3 && !big && !calm;
    if (on && !p.video) { const v = p.video = document.createElement('video'); Object.assign(v, { src: p.g.clip, muted: true, loop: true, playsInline: true }); v.addEventListener('playing', () => { const t = new T.VideoTexture(v); t.colorSpace = T.SRGBColorSpace; p.screen.material.map = t; p.screen.material.needsUpdate = true; }, { once: true }); }
    if (p.video && on === p.video.paused) { if (on) p.video.play().catch(() => {}); else p.video.pause(); }
  }
  function caption(p, text, live) {
    const key = text + live; if (p.said === key) return; p.said = key; const g = p.cap.getContext('2d'); g.clearRect(0, 0, 1260, 84); g.fillStyle = '#1d1438e0'; g.fillRect(0, 0, 1260, 84); g.textBaseline = 'middle';
    g.fillStyle = live ? '#ffd61f' : '#4a3d78'; const w = live ? 120 : 172; g.fillRect(0, 0, w, 84); g.fillStyle = live ? '#1d1438' : '#fff'; g.font = F(52, 800); g.textAlign = 'center'; g.fillText(live ? 'Live' : 'Replay', w / 2, 45); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = F(52, 700, ''); g.fillText(text, w + 24, 45, 1060 - w); p.capTex.needsUpdate = true;
  }

  // ---------- scenery ----------
  const land = Land.make(scene, A, PLACES, { coarse, calm }), stop = (x, z, r) => land.stops.push([x, z, r]); land.found = store.get('stars', 0) | 0;

  // The fountain, the flower beds, the coffee kiosk, the stage and the pigeons
  const plaza = Plaza.make(scene, A, land, { coarse, calm });

  // Scoreboard wall, dance floor and campfire, one in each corner of the square
  const wall = new T.Group(); wall.position.set(25, 0, -15.5); wall.rotation.y = Math.atan2(-25, 15.5); scene.add(wall); for (const l of [-4, -2, 0, 2, 4]) stop(25 + l * 0.527, -15.5 + l * 0.85, 0.95);
  { const m = new T.Mesh(merge([[box(10.4, 6.9, 0.5), '#1d1438', at(0, 4.4, -0.3)], [box(0.5, 1.4, 0.5), '#1d1438', at(-4, 0.6, -0.3)], [box(0.5, 1.4, 0.5), '#1d1438', at(4, 0.6, -0.3)]]), solid); m.castShadow = true; wall.add(m); }
  const boardC = document.createElement('canvas'); boardC.width = 1500; boardC.height = 975; const boardT = new T.CanvasTexture(boardC); boardT.colorSpace = T.SRGBColorSpace; boardT.anisotropy = 8; { const m = new T.Mesh(new T.PlaneGeometry(10, 6.5), flat(boardT)); m.position.set(0, 4.4, 0); wall.add(m); }
  async function scores() {
    const r = await Arcade.top('all', 8); plaza.champion(r.scores.length ? r.scores[0].name : ''); const g = boardC.getContext('2d'); g.fillStyle = '#1d1438'; g.fillRect(0, 0, 1500, 975); g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = F(130); g.textAlign = 'left'; g.fillText('Scoreboard', 50, 92); if (r.shared === false) { g.font = F(44, 700, ''); g.textAlign = 'right'; g.fillStyle = '#b8abe6'; g.fillText('This computer only', 1450, 100); }
    if (!r.scores.length) { g.textAlign = 'left'; g.font = F(64, 700, ''); g.fillStyle = '#ffd61f'; g.fillText('No scores yet. Walk through a door and set one.', 50, 236, 1400); Object.values(GAMES).slice(0, 8).forEach((q, i) => { const x = 60 + (i % 2) * 710, y = 330 + (i >> 1) * 152; g.fillStyle = q.color; slant(g, x, y, 660, 124); g.fillStyle = q.ink; g.font = F(84, 800); g.textAlign = 'center'; g.fillText(q.name, x + 330, y + 66, 580); }); }
    r.scores.slice(0, 8).forEach((s, i) => { const y = 212 + i * 98, q = GAMES[s.game]; if (!q) return; if (s.id === me.id) { g.fillStyle = '#ffd61f'; g.fillRect(28, y - 46, 1444, 92); } const ink = s.id === me.id ? '#1d1438' : '#fff'; g.fillStyle = ink; g.textAlign = 'left'; g.font = F(60, 700, ''); g.fillText(String(i + 1), 50, y + 3); g.fillText(s.name, 130, y + 3, 560); g.fillStyle = q.color; slant(g, 730, y - 34, 330, 68); g.fillStyle = q.ink; g.font = F(50, 800); g.textAlign = 'center'; g.fillText(q.name, 895, y + 3, 290); g.textAlign = 'right'; g.fillStyle = ink; g.font = F(68); g.fillText(s.score.toLocaleString(), 1450, y + 3); });
    boardT.needsUpdate = true;
  }
  const floor = Kit.props(box(1.02, 0.16, 1.02), new T.MeshBasicMaterial(), 49, false), FX = 18, FZ = 18, NEON = ['#ff5a7a', '#ffd61f', '#00c2b5', '#1f6bff', '#8a5cff', '#ff8a1f'].map(c => new T.Color(c)), tone = new T.Color(), deep = new T.Color('#1d1438'); scene.add(floor.mesh); { const m = new T.Mesh(box(8.2, 0.14, 8.2), new T.MeshLambertMaterial({ color: '#1d1438' })); m.position.set(FX, 0.07, FZ); m.rotation.y = Math.PI / 4; m.receiveShadow = true; scene.add(m); }
  // Choirbreaker's fighter hovers over its door
  const wingman = new T.Group(); { Forge.mesh('cship', null, wingman).castShadow = true; Forge.mesh('cshipglow', null, wingman).material = new T.MeshBasicMaterial({ vertexColors: true }); wingman.scale.setScalar(1.75); wingman.rotation.order = 'YXZ'; scene.add(wingman); }
  function hover() { const p = PLACES.find(q => q.id === 'choir'), k = calm ? 0 : clock; wingman.position.set(p.nx * (p.f + 1), 20.4 + Math.sin(k * 0.9) * 0.45, p.nz * (p.f + 1)); wingman.rotation.set(0.34 + Math.sin(k * 0.7) * 0.03, p.ry, Math.sin(k * 0.55) * 0.12); if (!calm && Math.random() < 0.35) for (const s of [-1, 1]) { const v = wingman.localToWorld(new T.Vector3(s * 0.82, 0, -2.3)); fx.puff(v.x, v.y, v.z, p.nx * 5, 0, p.nz * 5, 0.42, 0.5, '#66ccff', 0, 0.3); } }

  const [FIX, FIZ] = Land.FIRE, FIY = Land.ground(FIX, FIZ), fire = new T.PointLight('#ff8a30', 0, 46, 1.35); fire.position.set(FIX, FIY + 3.6, FIZ); scene.add(fire); const square = new T.PointLight('#ffe2a6', 0, 40, 1.2); square.position.set(0, 7, 0); scene.add(square); glowing.push([square, 34]); const door = new T.PointLight('#ffffff', 0, 28, 1.3); scene.add(door); glowing.push([door, 80]); const camp = new T.PointLight('#ff9a3c', 0, 18, 1.5), campAt = [Land.CAMP[0] + 3.4, 0, Land.CAMP[1] + 1]; campAt[1] = Land.ground(campAt[0], campAt[2]); camp.position.set(campAt[0], campAt[1] + 1.3, campAt[2]); scene.add(camp);
  const fx = Kit.particles(scene, 800);
  // Flames: a few upright cards that always face you, with the fire drawn on them by a small shader. [x, y, z, width, height, seed]
  const flames = (() => {
    const list = [[FIX, FIY, FIZ, 7.4, 12, 0.1], [FIX - 0.9, FIY, FIZ + 0.7, 5, 8.4, 0.45], [FIX + 1, FIY, FIZ - 0.5, 4.8, 7.4, 0.8], [...campAt, 1.7, 2.3, 0.3]], g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); q.translate(0, 0.5, 0); g.index = q.index; g.attributes.position = q.attributes.position; g.instanceCount = list.length;
    g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(list.flatMap(a => a.slice(0, 3))), 3)); g.setAttribute('size', new T.InstancedBufferAttribute(new Float32Array(list.flatMap(a => a.slice(3))), 3));
    const u = { t: { value: 0 }, flare: { value: 0 }, c0: { value: new T.Color('#e02a12') }, c1: { value: new T.Color('#ff7414') }, c2: { value: new T.Color('#ffc21f') }, c3: { value: new T.Color('#fff6c2') } };
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: u,
      vertexShader: 'attribute vec3 at, size; uniform float flare; varying vec3 v; void main(){ v=vec3(position.x*2.,position.y,size.z); vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); vec3 p=at+r*position.x*size.x+vec3(0.,position.y*size.y*(1.+flare),0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `uniform float t; uniform vec3 c0,c1,c2,c3; varying vec3 v;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float y=v.y, s=v.z*37., T=mod(t,600.); float big=n(vec2(v.x*1.3+s,y*2.2-T*1.5)), mid=n(vec2(v.x*3.2-s,y*4.6-T*2.7)), low=n(vec2(v.x*7.+s,y*9.-T*4.4));
          float x=v.x+(big-.5)*1.15*y; float w=.74*pow(max(0.,1.-y),.75)*smoothstep(-.16,.17,y); float f=w-abs(x)+((mid-.5)*.62+(low-.5)*.26)*(.3+y*1.05)-y*y*.1;
          float a=smoothstep(0.,.05,f)*smoothstep(0.,.05,y)*smoothstep(1.,.86,y); if(a<.01) discard; float k=f*1.75-y*.28+(low-.5)*.12;
          vec3 c=mix(c0,c1,smoothstep(.02,.12,k)); c=mix(c,c2,smoothstep(.26,.4,k)); c=mix(c,c3,smoothstep(.62,.85,k)); gl_FragColor=vec4(c,a*.94);
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
    // Its light on the ground and in the air
    const soft = canvas(128, 128, g2 => { const r = g2.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffffffff'); r.addColorStop(0.35, '#ffffff66'); r.addColorStop(1, '#ffffff00'); g2.fillStyle = r; g2.fillRect(0, 0, 128, 128); }), air = new T.Sprite(new T.SpriteMaterial({ map: soft, color: '#ff8426', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); air.position.set(FIX, FIY + 3.6, FIZ); air.scale.set(20, 20, 1); scene.add(air);
    return (clock, night, flick, flare) => { u.t.value = calm ? clock * 0.35 : clock; u.flare.value = flare * 0.28; air.material.opacity = (0.1 + 0.34 * night) * flick * (1 + flare * 0.5); };
  })();

  // ---------- walking ----------
  const people = People.make(scene, Land.floor, land.perch), saved = (() => { try { return JSON.parse(sessionStorage.town || 'null') || store.get('spot', null); } catch { return null; } })(), MINE = 'me';
  let quests = null, mine = null, yaw = 0, pitch = 0.16, away = 0, armed = false, leaving = false, big = null, clock = 0;
  const held = new Set(), stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, drag = { id: null, x: 0, y: 0, moved: 0 }, KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'run', ShiftRight: 'run' };
  const along = (p, x, z) => x * p.nx + z * p.nz, across = (p, x, z) => -x * p.nz + z * p.nx;
  function free(o, radius = 0.35) { // slides a point out of anything solid
    land.free(o, radius);
    for (const p of PLACES) { const a = along(p, o.x, o.z), c = across(p, o.x, o.z), W2 = 9.05 + radius; if (Math.abs(c) >= W2 || a < p.f - 0.15 - radius || a > p.f + 5.5 + radius) continue; if (Math.abs(c) < 1.75 && a < p.f + 0.7) continue; const f = a - (p.f - 0.15 - radius), b = p.f + 5.5 + radius - a, s = W2 - Math.abs(c); if (Math.abs(c) < 1.75 && a < p.f + 1.6) { o.x -= p.nx * (a - p.f - 0.7); o.z -= p.nz * (a - p.f - 0.7); } else if (s < f && s < b) { const k = s * Math.sign(c); o.x -= p.nz * k; o.z += p.nx * k; } else { const k = f < b ? -f : b; o.x += p.nx * k; o.z += p.nz * k; } }
  }
  // The two rides. You get the cabin or chair that is nearest the ground there, and keep it until you hop off.
  const DEZ = { talk: true, g: { name: 'Dez', color: '#ff5a7a', ink: '#1d1438' } }, GIL = { talk: true, g: { name: 'Gil', color: '#1fb0ff', ink: '#1d1438' } }, WALL = { paint: true, g: { name: 'The paint wall', color: '#ff5a9e', ink: '#1d1438' } }, WATER = { fish: true, g: { name: 'The pond', color: '#1fb0ff', ink: '#1d1438' } }, RIDES = [{ first: 0, n: 10, name: 'Ferris wheel', color: '#1546d8', at: Land.WHEEL, near: (x, z) => Math.abs(x) < 6.5 && Math.abs(z) < 5.6 && Land.floor(mine.x, mine.z) > 1 }, { first: 10, n: 14, name: 'Chairlift', color: '#e8331f', at: Land.LIFTS, near: (x, z) => Math.hypot(x, z) < 5 }].map(r => ({ ...r, ride: true, g: { name: r.name, color: r.color, ink: '#fff' } })); let off = null, facing = 0;
  const riding = () => !!mine && mine.seat >= 0, rideHere = () => RIDES.find(r => riding() ? mine.seat >= r.first && mine.seat < r.first + r.n : r.near(mine.x - r.at[0], mine.z - r.at[1]));
  function hop() {
    if (!mine || leaving || tables.seat || busy()) return; held.clear(); if (skating()) setDeck(deckNow()); mine.vx = mine.vz = mine.v = 0;
    if (riding()) {
      // From the wheel you step back onto the pier. From the lift you drop into the snow below, or below the last spot you could walk to.
      const c = land.seats[mine.seat]; if (c.chair) { off = { x: c.x, z: c.z }; if (c.z < -103) { off.x = -20 + 8 * 56 / 71 + (c.x > -20 + 8 * (-47 - c.z) / 71 ? 1.9 : -1.9); off.z = -103; } } else { yaw = off.yaw; pitch = 0.16; }
      people.pose(mine, 0); Object.assign(mine, { x: off.x, z: off.z, r: yaw }); free(mine); mine.gy = Land.floor(mine.x, mine.z); snapCam = calm || !c.chair; if (c.chair) for (let i = 0; i < 26; i++) fx.puff(mine.x + rnd(0.5), mine.gy + 0.2, mine.z + rnd(0.5), rnd(2.4), 1 + Math.random() * 2.4, rnd(2.4), 0.3, 0.7, '#ffffff', 6, 0.8); S.tone(67, { len: 0.25 });
    }
    else { const r = rideHere(); if (!r) return; let low = r.first; for (let i = r.first; i < r.first + r.n; i++) if (land.seats[i].y < land.seats[low].y - 0.001 || (r.first && land.seats[i].y < land.seats[low].y + 0.001 && Math.random() < 0.5)) low = i; off = { x: mine.x, z: mine.z, yaw }; people.pose(mine, 10 + low); store.set('rode', true); facing = land.seats[low].r; if (r.first) yaw = facing; hint(coarse ? 'Drag on the right to look around' : 'Drag or use the arrow keys to look around'); [72, 76, 79].forEach((n, i) => S.tone(n, { t: i * 0.09, len: 0.3 })); }
    tell(true);
  }
  const nearest = () => { const r = rideHere(); if (r) return r; if (Math.hypot(mine.x - Land.DEZ[0], mine.z - Land.DEZ[1]) < 3.4) return DEZ; if (Math.hypot(mine.x - Land.GIL[0], mine.z - Land.GIL[1]) < 2.4) return GIL; const giver = quests.near(mine.x, mine.z); if (giver) return giver; const t = tables.near(mine.x, mine.z); if (t) return t.near = t.near || { table: t, get key() { return tables.free(t); }, g: { name: t.def.name, color: tables.colors(t)[0], ink: tables.colors(t)[1] } }; if (pond.near(mine.x, mine.z, mine.r)) return WATER; if (mural.near(mine.x, mine.z)) return WALL; let best = null, bd = 18; for (const p of PLACES) { if (!p.open || along(p, mine.x, mine.z) > p.f + 1) continue; const d = Math.hypot(mine.x - p.nx * p.f, mine.z - p.nz * p.f); if (d < bd) { bd = d; best = p; } } return best; };
  let going = 0; // a moment to turn round in, so nobody leaves town by brushing past a door
  function walk(dt) {
    let x = held.has('r') - held.has('l'), y = held.has('u') - held.has('d'); if (stick.id !== null) { x += stick.dx / 46; y -= stick.dy / 46; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    if (mine.a && riding() && (away -= dt) <= 0) emote(0); if (riding()) { yaw -= x * dt * 1.6; pitch = clamp(pitch + y * dt * 0.7, -0.12, 0.9); mine.r += Math.atan2(Math.sin(yaw - mine.r), Math.cos(yaw - mine.r)) * (1 - Math.exp(-5 * dt)); return; }
    if (tables.seat) { mine.v = 0; yaw -= x * dt * 1.6; pitch = clamp(pitch + y * dt * 0.7, -0.12, 0.9); return; } if (mural.on || quests.still) { mine.v = 0; return; } if (pond.on) { mine.v = 0; if (l > 0.3 && pond.state.st !== 'reel') packUp(); else return; }
    if (skating()) roll(dt, x, y); else {
    const go = Math.hypot(x, y), ice = Land.onIce(mine.x, mine.z); let gx = 0, gz = 0; if (go > 0.12) {
      const a = yaw - Math.atan2(x, y), sp = (held.has('run') || quests.fast ? 8.6 : 5.6) * Math.min(1, go), turn = Math.atan2(Math.sin(a - mine.r), Math.cos(a - mine.r)); mine.r += turn * (1 - Math.exp(-13 * dt)); gx = -Math.sin(mine.r) * sp; gz = -Math.cos(mine.r) * sp; if (drag.id === null) yaw -= x * dt * (calm ? 0.7 : 1.25); if (mine.a) emote(0);
    }
    if (!sitTold && !mine.a && land.perch(mine.x, mine.z, 1.7)) { sitTold = true; hint(coarse ? 'Tap Emotes, then Sit, to sit down here' : 'Press 3 to sit down here', 5); }
    // Ice keeps you sliding
    { const k = 1 - Math.exp(-dt * (ice ? 0.9 : 12)); mine.vx = (mine.vx || 0) + (gx - (mine.vx || 0)) * k; mine.vz = (mine.vz || 0) + (gz - (mine.vz || 0)) * k; const v = Math.hypot(mine.vx, mine.vz); mine.v = ice && go < 0.12 ? 0 : v;
      if (v > 0.05) { let dx = mine.vx * dt, dz = mine.vz * dt; if (!land.passable(mine.x, mine.z, dx, dz)) { if (dx && land.passable(mine.x, mine.z, dx, 0)) dz = mine.vz = 0; else if (dz && land.passable(mine.x, mine.z, 0, dz)) dx = mine.vx = 0; else dx = dz = mine.vx = mine.vz = 0; } const ox = mine.x, oz = mine.z; mine.x += dx; mine.z += dz; free(mine); if (Math.abs(Land.floor(mine.x, mine.z) - Land.floor(ox, oz)) > 0.9) { mine.x = ox; mine.z = oz; } if (ice && v > 3 && Math.random() < 0.4) fx.puff(mine.x, mine.gy + 0.1, mine.z, -mine.vx * 0.2, 0.8, -mine.vz * 0.2, 0.2, 0.5, '#ffffff', 4, 0.5); } else if (mine.a !== 3 || !land.perch(mine.x, mine.z, 0.1)) free(mine); } }
    if (mine.a && mine.a !== 2 && mine.a !== 3 && (away -= dt) <= 0) emote(0);
    // Through a door
    let inside = null; for (const p of PLACES) { const a = along(p, mine.x, mine.z); if (p.open && !quests.on && a > p.f + 0.15 && a < p.f + 2 && Math.abs(across(p, mine.x, mine.z)) < 2) inside = p; } if (!inside) { armed = true; if (going > 0) hint(''); going = 0; } else if (armed && !leaving) { if (!going) hint(`Going into ${inside.g.name}. Step back to stay in town.`, 2); going += dt; if (going > 1.1) play(inside); }
  }
  // ---------- your skateboard ----------
  // Up pushes, left and right carve, down brakes. Hills speed you up; grass, sand and snow slow you to a crawl.
  const deckNow = () => Arcade.looks.deck() || (quests ? quests.lent : 0), skating = () => !!mine && mine.b > 10; let speed = 0, thud = 0;
  function setDeck(b) { if (!mine) return; people.deck(mine, b); showDeck(); tell(true); }
  function showDeck() { $('deck').hidden = !mine || !deckNow(); $('bdeck').firstChild.textContent = skating() ? 'Carry board ' : 'Skate '; $('bollie').hidden = !skating(); }
  function toggleDeck() {
    const n = deckNow(); if (!n || !mine || leaving || big || tables.seat || busy()) return; if (riding()) { hint('Hop off first'); return; }
    if (skating()) { setDeck(n); S.play('board', { vol: 0.8 }); } else { if (mine.a === 2 || mine.a === 3) emote(0); speed = Math.min(7, mine.v || 0); setDeck(10 + n); S.play('board'); if (!store.get('rolled', false)) { store.set('rolled', true); hint(coarse ? 'Push the stick up to go, sideways to turn, down to brake' : 'Up to push, left and right to turn, down to brake, Space to ollie', 9); } }
  }
  function ollie() { if (!skating() || mine.hop) return; setDeck(20 + deckNow()); S.play('pop'); }
  function roll(dt, x, y) {
    const smoothGround = Land.paved(mine.x, mine.z), fx = -Math.sin(mine.r), fz = -Math.cos(mine.r), slope = (Land.floor(mine.x + fx * 0.6, mine.z + fz * 0.6) - Land.floor(mine.x - fx * 0.6, mine.z - fz * 0.6)) / 1.2, top = held.has('run') ? 11.5 : 9;
    if (mine.b > 20 && !mine.hop) { setDeck(10 + deckNow()); S.play('board'); for (let i = 0; i < 5; i++) fx2(0.6); }
    if (!mine.hop) { if (y > 0.12 && speed < top) speed += y * 6.5 * (1 - speed / top * 0.8) * dt; if (y < -0.3) speed -= 13 * dt; speed -= slope * 12 * dt + (0.2 + speed * speed * 0.004) * dt; if (!smoothGround && speed > 2.8) speed -= (speed - 2.8) * 5 * dt; }
    speed = clamp(speed, 0, 17); mine.r -= x * dt * (speed < 0.4 ? 2 : 2.9 - speed * 0.075); if (drag.id === null) yaw += Math.atan2(Math.sin(mine.r - yaw), Math.cos(mine.r - yaw)) * (1 - Math.exp(-dt * (calm ? 2 : 3.2)));
    const steps = speed > 8 ? 2 : 1, ox = mine.x, oz = mine.z; for (let i = 0; i < steps; i++) { const dx = -Math.sin(mine.r) * speed * dt / steps, dz = -Math.cos(mine.r) * speed * dt / steps, px = mine.x, pz = mine.z; if (land.passable(px, pz, dx, dz)) { mine.x += dx; mine.z += dz; } free(mine); if (Math.abs(Land.floor(mine.x, mine.z) - Land.floor(px, pz)) > 0.9) { mine.x = px; mine.z = pz; } }
    const went = Math.hypot(mine.x - ox, mine.z - oz) / Math.max(dt, 0.001); thud -= dt; mine.vx = -Math.sin(mine.r) * speed; mine.vz = -Math.cos(mine.r) * speed;
    if (speed > 1 && went < speed * 0.55) {
      const px = mine.x - Land.SKATE[0], pz = mine.z - Land.SKATE[1]; if (speed > 3.5 && Math.hypot(px, pz) < 10 && (Math.abs(px) > 5.6 || pz < -5.6)) { // up a ramp in the skate park, turn round in the air and come back down
        const nx = Math.abs(px) > -pz ? Math.sign(px) : 0, nz = nx ? 0 : -1, vx = -Math.sin(mine.r), vz = -Math.cos(mine.r), k = 2 * (vx * nx + vz * nz); if (k > 0) { mine.r = Math.atan2(-(vx - k * nx), -(vz - k * nz)); mine.hop = 0; setDeck(10 + deckNow()); ollie(); for (let i = 0; i < 12; i++) fx2(1); [72, 79].forEach((n, i) => S.tone(n, { t: i * 0.08, len: 0.2 })); } }
      else { if (thud <= 0 && speed > 4) { S.play('thud', { vol: 0.8 }); thud = 0.4; } speed = Math.min(speed, went); }
    }
    mine.v = speed; if (!smoothGround && speed > 1.5 && Math.random() < dt * 14) fx2(0.7);
  }
  const fx2 = k => fx.puff(mine.x + rnd(0.3), (mine.gy || 0) + 0.08, mine.z + rnd(0.3), rnd(1) * k, 0.8 * k, rnd(1) * k, 0.12, 0.45, '#e9e0d2', 3, 0.5);

  // ---------- Dez and the mission ----------
  // Boards are not sold for money: you earn yours by finishing Hill Bomb.
  for (const [id, name, look, x, z, r, a, up] of [['juno', 'DJ Juno', '52413', ...Plaza.STAND.dj, 2, 0.3], ['bean', 'Bean', '14052', ...Plaza.STAND.coffee, 0, 0], ['coco', 'Coco', '35120', -14, 50.2, 0, 0, 0]]) { const o = people.add(id, name, look, x, z, r, a, false); o.npc = true; o.lift = up; }
  const dez = people.add('dez', 'Dez', '31230', ...Land.DEZ, Math.PI, 0, false); dez.npc = true; people.deck(dez, 2); const gil = people.add('gil', 'Gil', '20041', ...Land.GIL, -0.1, 6, false); gil.npc = true;
  const mark = new T.Sprite(new T.SpriteMaterial({ map: canvas(96, 128, g => { g.fillStyle = '#ffd61f'; g.strokeStyle = '#1d1438'; g.lineWidth = 14; g.lineJoin = 'round'; g.font = '900 124px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('!', 48, 68); g.fillText('!', 48, 68); }), transparent: true, fog: false })); mark.renderOrder = 5; scene.add(mark); const mark2 = mark.clone(); scene.add(mark2);
  const beaten = () => store.get('beat.skate', false) === true, champs = () => Object.keys(GAMES).filter(id => store.get('beat.' + id, false) === true), hasRod = () => store.get('lure', '') === 'got', talking = () => !$('talk').hidden;
  let host = dez;
  function talk(p = DEZ) { // the quests first. What Dez and Gil say otherwise comes after this
    if (!mine || leaving) return; host = p.who ? people.all.get(p.who) : p === GIL ? gil : dez; if (skating()) setDeck(deckNow()); held.clear(); menu(); mine.vx = mine.vz = mine.v = 0; mine.r = Math.atan2(mine.x - host.x, mine.z - host.z); yaw = mine.r - 0.75; pitch = 0.12; if (!quests.talk(host.id)) usual(p);
  }
  function usual(p = DEZ) {
    if (!mine || leaving) return; host = p === GIL ? gil : dez; if (skating()) setDeck(deckNow()); held.clear(); menu(); mine.vx = mine.vz = mine.v = 0; mine.r = Math.atan2(mine.x - host.x, mine.z - host.z); yaw = mine.r - 0.75; pitch = 0.12; if (p === GIL) { rodTalk(); return; } const n = deckNow(), on = store.get('mission', '') === 'skate', kept = Arcade.runs.get('skate');
    const done = ['See you', hush], ride = [kept ? `Keep going, stage ${Arcade.runs.stage(kept)}` : 'Go to Hill Bomb', () => { hush(); play(PLACES.find(p => p.id === 'skate')); }];
    if (n) speak('Good to see that board on your back. Fancy another colour? Swap it any time.', [done], pick);
    else if (beaten()) speak('You made it all the way down Hill Bomb! You earned this. Pick your board.', [['Let me think', hush]], pick);
    else if (on) speak(kept ? `You are on stage ${Arcade.runs.stage(kept)} of ${10 - Arcade.SKIP}. Get to the bottom of Hill Bomb and a board is yours.` : `Still waiting on you! Get to the bottom of Hill Bomb, all ${10 - Arcade.SKIP} stages, and a board is yours.`, [ride, ['Later', hush]]);
    else speak(`I'm Dez. I don't sell boards for money, I give them to people who can ride. Finish Hill Bomb, all ${10 - Arcade.SKIP} stages, and any board here is yours.`, [["I'll do it", () => { store.set('mission', 'skate'); [67, 72, 76].forEach((q, i) => S.tone(q, { t: i * 0.08, len: 0.3 })); speak('That is what I like to hear. The door is just down the street, on the square. If you fall, you can go on from the stage you reached.', [ride, ['Later', hush]]); }], ['Not now', hush]]);
  }
  // ---------- Gil and the fishing rod ----------
  // Anyone can fish for the small ones with an old rod. The big and rare fish take a proper one, and Gil gives you that at level 5. A game you finished counts too.
  const ROD = 5, rodReady = () => level >= ROD || champs().length > 0;
  function rodTalk() {
    const bye = ['See you', hush], need = ROD - level, close = () => Arcade.levels.all().games.filter(g => g.next).sort((a, b) => a.next / GAMES[a.id].medals[0] - b.next / GAMES[b.id].medals[0]).slice(0, 5);
    const pickGame = () => speak('These are your quickest. Each score is worth one more level.', close().map(g => [`${GAMES[g.id].name}, ${g.next.toLocaleString()} points`, () => { hush(); play(PLACES.find(p => p.id === g.id)); }]).concat([['Later', hush]]));
    if (hasRod()) { const all = Pond.kinds(), got = all.filter(f => f.best !== undefined), top = got.sort((a, b) => b.best - a.best)[0]; speak(!got.length ? 'You have a proper rod, now find a quiet spot. The end of the jetty is good. Pull when the float goes under, and let go when a big one runs.' : got.length === all.length ? `Every kind of fish in this pond, even the golden koi! Your heaviest is a ${top.name.toLowerCase()} of ${Pond.weight(top.best)}.` : `You have caught ${got.length} of the ${all.length} kinds in here. Your heaviest is a ${top.name.toLowerCase()} of ${Pond.weight(top.best)}. ${got.some(f => f.name === 'Eel') ? 'There is a golden koi too, if you are patient.' : 'Come back after dark for eels and catfish.'}`, [bye]); }
    else if (rodReady()) speak(`${level >= ROD ? `Level ${level}` : 'You finished a whole game'}! Then this is yours: a proper fishing rod. There are fish in here as long as your arm.`, [['Take the rod', takeRod]]);
    else if (store.get('lure', '') === 'asked') speak(`You are level ${level}. ${need === 1 ? 'One more level' : `${need} more levels`} and the rod is yours. A small score in a game you have not tried is the quickest.`, [['Pick a game', pickGame], ['Later', hush]]);
    else speak(`I'm Gil. Borrow an old rod any time, the small ones will bite. For the big ones, and the golden koi, you need a proper fishing rod. Reach level ${ROD} and I will give you one. You are level ${level} now.`, [["I'll do it", () => { store.set('lure', 'asked'); [67, 72, 76].forEach((q, i) => S.tone(q, { t: i * 0.08, len: 0.3 })); pickGame(); }], ['Not now', hush]]);
  }
  function takeRod() { store.set('lure', 'got'); hush(); drawLevels(); for (let k = 0; k < 30; k++) fx.puff(mine.x, (mine.gy || 0) + 1.2, mine.z, rnd(4), 1 + Math.random() * 4, rnd(4), 0.16 + Math.random() * 0.16, 0.9, k % 3 ? '#1fb0ff' : '#ffffff', 6, 0.2); [72, 76, 79, 84].forEach((q, i) => S.tone(q, { t: i * 0.08, len: 0.35 })); people.say('gil', 'Try the end of the jetty'); hint(coarse ? 'You have a proper fishing rod. Go to the water and tap Fish' : 'You have a proper fishing rod. Go to the water and press E to fish', 9); }
  function fish() {
    if (!mine || leaving || busy()) return; if (skating()) setDeck(deckNow()); held.clear(); menu(); mine.vx = mine.vz = mine.v = 0; if (!pond.start(mine)) { hint('There is no open water to cast into from here'); return; }
    people.pose(mine, 6); mine.tx = mine.x; mine.tz = mine.z; mine.tr = mine.r; yaw = mine.r - 0.35; pitch = 0.2; tell(true); if (!store.get('fished', false)) { store.set('fished', true); hint(coarse ? 'When the float goes under, tap Pull. Then hold Reel, and let go when the fish runs.' : 'When the float goes under, press E. Then hold E to reel, and let go when the fish runs.', 10); }
  }
  // ---------- ideas for newcomers ----------
  // One thing to try at a time, with an arrow that points to it. They go away once done, or when hidden.
  const IDEAS = [
    ['Do a quest for someone', () => quests.count() > 0, () => quests.first()],
    ['Spray the paint wall', () => store.get('painted', false), () => [Rules.MURAL.x + Math.sin(Rules.MURAL.r) * 3, Rules.MURAL.z + Math.cos(Rules.MURAL.r) * 3]],
    ['Play a table game', () => store.get('tabled', false), () => [9.6, -22.8]],
    ['Go fishing', () => store.get('fished', false), () => [58, -43.8]],
    ['Find a gold star', () => land.found > 0, () => Land.STARS.reduce((a, b) => Math.hypot(b[0] - mine.x, b[1] - mine.z) < Math.hypot(a[0] - mine.x, a[1] - mine.z) ? b : a)],
    ['Ride the wheel or the chairlift', () => store.get('rode', false), () => Math.hypot(mine.x - Land.WHEEL[0], mine.z - Land.WHEEL[1]) < Math.hypot(mine.x - Land.LIFTS[0], mine.z - Land.LIFTS[1]) ? Land.WHEEL : Land.LIFTS],
    ['Play one of the eight games', () => Object.keys(GAMES).some(id => Arcade.levels.best(id) > 0), () => { const p = PLACES.reduce((a, b) => Math.hypot(b.nx * b.f - mine.x, b.nz * b.f - mine.z) < Math.hypot(a.nx * a.f - mine.x, a.nz * a.f - mine.z) ? b : a); return [p.nx * (p.f - 1), p.nz * (p.f - 1)]; }]
  ];
  let idea = 0, ideaT = 0;
  function ideas(dt) {
    if ((ideaT -= dt) > 0) return; ideaT = 0.1; const box = $('todo'), quest = quests.guide(), todo = quest || store.get('ideas', true) && IDEAS.some(i => !i[1]()); box.hidden = !todo || big || riding() || quests.on; if (box.hidden) return;
    while (!quest && IDEAS[idea][1]()) idea = (idea + 1) % IDEAS.length; const [name, , at] = quest || IDEAS[idea], [x, z] = at(), dx = x - mine.x, dz = z - mine.z, d = Math.hypot(dx, dz), [i, p] = box.children; $('tnext').hidden = !!quest || IDEAS.filter(q => !q[1]()).length < 2;
    if (p.firstChild.textContent !== name) p.firstChild.textContent = name; const far = d < 5 ? 'Right here' : `${Math.round(d)} m`; if (p.lastChild.textContent !== far) p.lastChild.textContent = far; i.style.transform = `rotate(${Math.atan2(dx * Math.cos(yaw) - dz * Math.sin(yaw), -dx * Math.sin(yaw) - dz * Math.cos(yaw))}rad)`;
  }
  $('tnext').onclick = e => { idea = (idea + 1) % IDEAS.length; ideaT = 0; e.currentTarget.blur(); }; $('thide').onclick = () => { if (quests.guide()) quests.unfollow(); else store.set('ideas', false); ideaT = 0; view.focus(); };

  // ---------- the paint wall ----------
  function paint() {
    if (!mine || leaving || busy()) return; if (!mural.start(mine)) { hint('One moment, the paint is still drying'); return; } if (skating()) setDeck(deckNow()); held.clear(); menu(); mine.vx = mine.vz = mine.v = 0; mine.r = Rules.MURAL.r; mine.hide = true; people.pose(mine, 7); tell(true);
    if (!store.get('painted', false)) { store.set('painted', true); hint(coarse ? 'Drag on the wall to spray. Hold still and it drips.' : 'Drag on the wall to spray, or use the arrow keys and Space. Hold still and it drips.', 7); } else hint('');
  }
  function packUp() { if (mural.on) { mural.stop(); if (mine) { mine.hide = false; if (mine.a === 7) people.pose(mine, 0); tell(true); } yaw = Rules.MURAL.r; view.focus(); return; } if (!pond.on) return; pond.stop(); if (mine && mine.a === 6) { people.pose(mine, 0); tell(true); } view.focus(); }
  function speak(text, buttons, choose) {
    const t = $('talk'), [h, p, decks, row] = t.children; h.textContent = host.name; h.style.background = host.hue || ''; p.textContent = text; decks.textContent = row.textContent = ''; t.hidden = false; document.body.classList.add('talking');
    if (choose) Arcade.looks.DECKS.forEach((c, i) => { const b = el('button'); b.style.setProperty('--sw', c); b.setAttribute('aria-label', `${['Pink', 'Yellow', 'Teal', 'Blue', 'Orange', 'Purple'][i]} board`); b.setAttribute('aria-pressed', deckNow() === i + 1); b.onclick = () => choose(i + 1); decks.append(b); });
    for (const [label, fn] of buttons.concat(quests.more(host))) { const b = el('button', '', label); b.onclick = fn; row.append(b); } (choose ? decks : row).firstChild.focus();
  }
  function hush() { if (!talking()) return; $('talk').hidden = true; document.body.classList.remove('talking'); view.focus(); }
  function pick(n) {
    if (!beaten() && !deckNow()) return; const first = !deckNow(); store.set('deck', n); setDeck(n); hush(); for (let k = 0; k < 30; k++) fx.puff(mine.x, (mine.gy || 0) + 1.2, mine.z, rnd(4), 1 + Math.random() * 4, rnd(4), 0.16 + Math.random() * 0.16, 0.9, k % 3 ? Arcade.looks.DECKS[n - 1] : '#ffffff', 6, 0.2); [72, 76, 79, 84].forEach((q, i) => S.tone(q, { t: i * 0.08, len: 0.35 }));
    if (first) { store.set('mission', 'done'); people.say('dez', 'Go try the skate park!'); } hint(coarse ? 'Tap Skate to ride it, tap again to put it on your back' : 'Press B to ride it, and B again to put it on your back', 9);
  }
  function minding(dt) { // Dez and Gil watch you come and go. Gil goes back to his fishing when you leave.
    const m = mine || { x: 0, z: 0 };
    for (const [o, sign, face, rest, near, wants] of [[dez, mark, Math.PI, 0, 7, () => !deckNow() && (beaten() || store.get('mission', '') !== 'skate')], [gil, mark2, -0.1, 6, 4.5, () => !hasRod() && (rodReady() || store.get('lure', '') !== 'asked')]]) {
      const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz), close = d < near && !(o === gil && pond.on); o.tr = close ? Math.atan2(-dx, -dz) : face; if (close !== !!o.greeted) { o.greeted = close; people.pose(o, close ? 1 : rest); o.wave = 2.4; } if (close && o.a && (o.wave -= dt) <= 0) people.pose(o, 0); if (!close && o.a === 1 && (o.wave -= dt) <= 0) people.pose(o, rest); if (talking() && host === o && d > 4.6) hush();
      sign.visible = !!mine && d < 90 && !quests.on && (wants() || quests.wants(o.id)); const k = clamp(cam.position.distanceTo(sign.position) / 14, 0.8, 2.4); sign.position.set(o.x, (o.gy || 0) + 2.75 + k * 0.35 + Math.abs(Math.sin(clock * 3)) * 0.18, o.z); sign.scale.set(0.62 * k, 0.83 * k, 1);
    }
  }
  function play(p) { if (leaving) return; leaving = true; const spot = { x: p.nx * (p.f - 5.5), z: p.nz * (p.f - 5.5), r: Math.atan2(p.nx, p.nz) }; sessionStorage.town = JSON.stringify(spot); store.set('spot', spot); S.play('bell'); S.tone(72, { len: 0.2 }); S.tone(79, { t: 0.08, len: 0.4 }); document.body.classList.add('arriving'); setTimeout(() => { location.href = p.g.page + '?town'; }, 160); }
  let sitTold = store.get('sat', false); // benches, café chairs and the rim of the fountain
  function emote(n) { if (!mine || tables.seat || busy() || ((riding() || skating()) && (n === 2 || n === 3))) return; mine.a = mine.a === n ? 0 : n;
    if (mine.a === 3) { const p = land.perch(mine.x, mine.z, 2.1); if (p && ![...people.all.values()].some(o => o !== mine && o.a === 3 && Math.hypot(o.x - p[0], o.z - p[1]) < 0.35)) { [mine.x, mine.z, mine.r] = p; mine.vx = mine.vz = mine.v = 0; store.set('sat', true); } }
    away = 3.2; tell(true); }

  const pos = V(), look = V(), tp = V(), tl = V(), test = { x: 0, z: 0 }; let snapCam = true;
  let fixed = null; // a camera that stays put, for taking pictures: Town.view = [x, y, z, lookx, looky, lookz]
  function clear(x, y, z) { // can the camera stand here?
    test.x = x; test.z = z; for (const p of PLACES) { const a = along(p, x, z); if (Math.abs(across(p, x, z)) < 9.6 && a > p.f - 0.7 && a < p.f + 6.5) return false; } if (land.hides(x, y, z)) return false; for (const [a, b, r] of land.stops) if (r > 0.6 && r < 4 && Math.hypot(x - a, z - b) < r + 0.55) return false; return true;
  }
  function camera(dt) {
    if (fixed) { cam.position.set(...fixed.slice(0, 3)); cam.lookAt(...fixed.slice(3)); return; }
    if (!mine) { const a = clock * (calm ? 0 : 0.04) + 0.6; tp.set(Math.sin(a) * 17, 6.4, Math.cos(a) * 17); tl.set(-Math.sin(a) * 14 - Math.cos(a) * 5, 5.6, -Math.cos(a) * 14 + Math.sin(a) * 5); }
    else if (mural.on) mural.camera(cam, W, H, tp, tl); else if (quests.view) quests.camera(tp, tl, W, H);
    else if (tables.seat) { // round the table, which is moved aside to make room for the board
      const t = tables.list[tables.seat.n], cp = Math.cos(pitch), wide = W > 700; let d = 5.2; for (; d > 2; d -= 0.4) if (clear(t.x + Math.sin(yaw) * d + (wide ? Math.cos(yaw) * 1.3 : 0), t.y + 1 + Math.sin(pitch) * d, t.z + Math.cos(yaw) * d - (wide ? Math.sin(yaw) * 1.3 : 0))) break; tp.set(t.x + Math.sin(yaw) * d * cp, t.y + 1 + Math.sin(pitch) * d, t.z + Math.cos(yaw) * d * cp); tl.set(t.x + (wide ? Math.cos(yaw) * 1.3 : 0), t.y + (wide ? 0.9 : -0.9), t.z - (wide ? Math.sin(yaw) * 1.3 : 0)); tp.x += tl.x - t.x; tp.z += tl.z - t.z;
    } else {
      let d = W < H ? 7.4 : 6.6; const cp = Math.cos(pitch); for (; d > 1.6; d -= 0.4) { if (clear(mine.x + Math.sin(yaw) * d * cp, mine.gy + 1.5 + Math.sin(pitch) * d, mine.z + Math.cos(yaw) * d * cp)) break; }
      // Looks up at a screen as you walk towards it
      let lift = 0; if (!mural.near(mine.x, mine.z, 11)) for (const p of PLACES) { const f = -Math.sin(yaw) * p.nx - Math.cos(yaw) * p.nz, a = p.f - along(p, mine.x, mine.z); if (a > -1 && a < 26 && f > 0.5 && Math.abs(across(p, mine.x, mine.z)) < 13) lift = Math.max(lift, smooth(0.5, 0.95, f) * (1 - smooth(9, 25, a)) * smooth(-1, 5, a)); }
      tp.set(mine.x + Math.sin(yaw) * d * cp, 1.55 + Math.sin(pitch) * d + 0.75 - lift * 0.9, mine.z + Math.cos(yaw) * d * cp); tp.y = Math.max(Land.floor(tp.x, tp.z) + 0.5, mine.gy + tp.y); tl.set(mine.x - Math.sin(yaw) * 3, mine.gy + (pond.on ? 0.55 : 1.75 + lift * 3.7), mine.z - Math.cos(yaw) * 3);
    }
    if (snapCam) { pos.copy(tp); look.copy(tl); snapCam = false; } else { const k = 1 - Math.exp(-dt * 11); pos.lerp(tp, k); look.lerp(tl, k); } cam.position.copy(pos); cam.lookAt(look);
  }

  // ---------- the live screens ----------
  // Each one is the game itself on a hidden page of 640 x 360, copied onto the wall. Only the screens in view are kept running.
  const feeds = new Map(), POOL = coarse ? 1 : 2, RATE = coarse ? 1 / 20 : 1 / 30; let runs = [], old = [], due = 0, turn = 0, looked = 0, wantRun = '';
  function feed(id, run = '') {
    let f = feeds.get(id); if (f) { f.used = clock; return f; } while (feeds.size >= POOL) { const [k, o] = [...feeds].sort((a, b) => a[1].used - b[1].used)[0]; dropFeed(k, o); }
    const e = document.createElement('iframe'); e.className = 'feed'; e.tabIndex = -1; e.title = GAMES[id].name + ' live'; e.src = `${GAMES[id].page}?embed&watch=${encodeURIComponent(run)}`; document.body.append(e); f = { e, id, used: clock, tex: null, acc: 0, get w() { try { return e.contentWindow.Watch; } catch { return null; } } }; feeds.set(id, f); return f;
  }
  function dropFeed(k, f) { f.e.remove(); if (f.tex) f.tex.dispose(); feeds.delete(k); const p = PLACES.find(q => q.id === k); if (p.live) { p.live = 0; p.screen.material.map = p.still; p.strip.visible = false; } }
  const canWatch = id => !!GUESTS[id] || !!ws && !ws.solo;
  const showing = id => runs.some(r => r.game === id) || old.includes(id);
  function screens(dt) {
    if (reel) return; if (big) { const f = feeds.get(big), w = f && f.w; if (w) { w.advance(dt); const s = w.state; $('watch').firstChild.textContent = { play: `${s.live ? 'Live: ' : 'Replay: '}${s.name}`, end: `${s.name} finished with ${s.score.toLocaleString()}`, wait: 'Connecting' }[s.status] || 'Nobody is riding right now'; } return; }
    if (clock > looked && mine) { // which screens are worth running
      looked = clock + 0.4; for (const p of PLACES) if (p.g.clip) clip(p); const fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (const p of PLACES) { const dx = p.nx * p.f - cam.position.x, dz = p.nz * p.f - cam.position.z, d = Math.hypot(dx, dz); p.see = (dx * fx + dz * fz) / d > 0.45 && d < 46 && along(p, cam.position.x, cam.position.z) < p.f && p.open && showing(p.id) ? 60 - d : 0; }
      const best = PLACES.filter(p => p.see).sort((a, b) => b.see - a.see).slice(0, POOL); if (best[0] && !feeds.has(best[0].id)) feed(best[0].id); else if (best[1] && !feeds.has(best[1].id) && pace.slow < 20) feed(best[1].id);
    }
    const on = [...feeds.values()].filter(f => PLACES.find(p => p.id === f.id).see); for (const f of on) { f.acc += dt; f.used = clock; } if (!on.length) return;
    const f = on[turn++ % on.length]; if (f.acc < RATE) return; const w = f.w, p = PLACES.find(q => q.id === f.id), step = Math.min(f.acc, 0.1); f.acc = 0; if (!w) return; const s = w.state, live = s.status === 'play' || s.status === 'end'; w.advance(step);
    if (live) { const c = w.canvas(); if (c.width !== 640 || c.height !== 360) return; if (!f.tex) { f.tex = new T.Texture(c); f.tex.colorSpace = T.SRGBColorSpace; f.tex.generateMipmaps = false; f.tex.minFilter = T.LinearFilter; } f.tex.needsUpdate = true; renderer.initTexture(f.tex); }
    if (!live !== !p.live || (live && p.screen.material.map !== f.tex)) { p.live = live ? 1 : 0; p.screen.material.map = live ? f.tex : p.still; p.screen.material.needsUpdate = true; p.strip.visible = live; } if (live) caption(p, s.status === 'end' ? `${s.name} finished with ${s.score.toLocaleString()}` : `${s.name}   ${(Math.floor(s.score / 50) * 50).toLocaleString()}`, s.live);
  }
  function watch(id, run = '') {
    if (big === id || !canWatch(id)) return; const guest = GUESTS[id]; if (guest) { if (big) return; const v = document.createElement('video'); v.className = 'feed big'; Object.assign(v, { src: guest.clip, loop: true, playsInline: true }); document.body.append(v); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); reel = v; big = id; $('watch').hidden = false; $('watch').firstChild.textContent = guest.name; $('wnext').hidden = true; document.body.classList.add('arriving'); held.clear(); $('wclose').focus(); return; }
    const had = feeds.has(id), f = feed(id, run); if (had && run && f.w) f.w.pick(run); big = id; f.e.classList.add('big'); $('watch').hidden = false; $('watch').firstChild.textContent = 'Connecting'; document.body.classList.add('arriving'); held.clear(); $('wclose').focus(); }
  let reel = null; function unwatch() { if (!big) return; if (reel) { reel.pause(); reel.remove(); reel = null; $('wnext').hidden = false; } const f = feeds.get(big); if (f) f.e.classList.remove('big'); big = null; $('watch').hidden = true; document.body.classList.remove('arriving'); document.activeElement.blur(); }

  // ---------- the other people ----------
  let ws = null, told = '', sendAt = 0, count = 0; const SAY = ['Hi!', 'Nice run!', 'Want to watch a run?', "Let's ski", "Let's skate", "Let's race", "Let's surf", 'Good game', 'Check the scoreboard', 'Back in a minute', 'Thanks!', 'Ha ha', 'Follow me', 'Look at this!'], EMOTES = ['Wave', 'Dance', 'Sit', 'Cheer', 'Clap'];
  const crowned = () => land.found === (1 << Land.STARS.length) - 1, countStars = () => { let n = 0; for (let b = land.found; b; b >>= 1) n += b & 1; return n; };
  function showStars() { const n = countStars(); $('stars').hidden = !mine; $('stars').textContent = `Stars ${n}/${Land.STARS.length}`; }
  function star(i) {
    land.take(i); store.set('stars', land.found); const n = countStars(), [x, z] = Land.STARS[i], y = Land.floor(x, z) + 1.2; for (let k = 0; k < 40; k++) fx.puff(x, y, z, rnd(4), 1 + Math.random() * 4, rnd(4), 0.16 + Math.random() * 0.16, 0.9, k % 3 ? '#ffd61f' : '#ffffff', 6, 0.2); [76, 81, 88].forEach((q, k) => S.tone(q, { t: k * 0.09, len: 0.4, vol: 0.16 })); showStars();
    if (crowned()) { store.set('look', looks().slice(0, 2) + '32' + looks().slice(4)); mine.look = People.parse(looks()); send({ t: 'me', name: me.name, look: looks(), lv: level }); drawLooks(); hint('That is every star. The gold crown is yours.', 9); } else hint(n === 1 ? `You found a star. There are ${Land.STARS.length} around town, and a crown for finding them all.` : `Star ${n} of ${Land.STARS.length}`, n === 1 ? 7 : 3);
  }
  let odd = false; // phones redraw the shadows every second frame
  let here = 'The square', hereT = 0; function areas(dt) { hereT -= dt; const n = Land.area(mine.x, mine.z); if (n && n !== here) { here = n; const a = $('area'); a.textContent = n; a.classList.remove('show'); void a.offsetWidth; a.classList.add('show'); } else if (!n && here && hereT <= 0) { here = ''; } if (n) hereT = 1.5; }
  const looks = Arcade.looks.mine;
  const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }, place = () => { const at = riding() ? off : mine; return [+at.x.toFixed(2), +at.z.toFixed(2), +Math.atan2(Math.sin(mine.r), Math.cos(mine.r)).toFixed(2), people.doing(mine), mine.b]; };
  function tell(now) { if (!mine || (!now && clock < sendAt)) return; sendAt = clock + 0.1; const a = place(), s = a.join(); if (s !== told) { told = s; send({ t: 'at', at: a }); } }
  function status() { count = [...people.all.values()].filter(o => !o.npc).length; $('here').textContent = !ws ? 'Reconnecting' : ws.solo ? 'You have the town to yourself' : count === 1 ? 'Just you here' : `${count} people here`; }
  // The town knows a browser by a secret of its own, so coming back never leaves a second you behind. It is not the scoreboard's id, which everyone can see.
  let who = store.get('who', ''); if (!/^[a-z0-9]{28}$/.test(who)) store.set('who', who = Arcade.random(28)); let elsewhere = false;
  function keepSpot() { if (!mine || leaving || elsewhere) return; const [x, z, r] = place(); store.set('spot', { x, z, r }); }
  addEventListener('pagehide', keepSpot); document.addEventListener('visibilitychange', () => { if (document.hidden) keepSpot(); }); setInterval(keepSpot, 2000);
  addEventListener('pagehide', () => { if (ws) ws.close(); }); $('moved').querySelector('button').onclick = () => { elsewhere = false; $('moved').hidden = true; connect(); };
  // The town server if there is one, otherwise a town of your own that runs in this page (solo.js). Both speak the same messages.
  const AGAIN = 1500, LATER = 20000; let calling = 0;
  function connect() {
    clearTimeout(calling); if (!Live.on) { alone(); return; } const s = new WebSocket(Live.url());
    // A game against the computer is finished first
    s.onopen = function join() { if (s.readyState !== 1) return; if (ws && ws.solo && tables.playing) { setTimeout(join, 1000); return; } move(s); };
    s.onclose = () => {
      if (elsewhere) { move(null); $('here').textContent = 'Away'; held.clear(); $('moved').hidden = false; $('moved').querySelector('button').focus(); return; }
      if (ws === s) { move(null); calling = setTimeout(connect, AGAIN); } else { if (!ws) alone(); calling = setTimeout(connect, LATER); }
    };
  }
  function alone() { const s = Solo.open(); s.onopen = () => { if (!ws) move(s); }; }
  function move(s) { // from one town to the other, or out of both
    const was = ws; ws = s; if (was && was !== s) { was.onclose = null; was.close(); } people.clear(MINE); runs = []; old = []; listRuns(); tables.lost(); document.body.classList.toggle('solo', !!s && !!s.solo); near = null; status(); if (!s) return; let mineId = 0;
    send({ t: 'town', who, name: me.name, look: looks(), lv: level, at: place() });
    s.onmessage = e => {
      const m = JSON.parse(e.data), put = p => { if (p[0] !== mineId) people.deck(people.add(p[0], p[1], p[2], p[3], p[4], p[5], p[6], false, p[8]), p[7]); };
      if (m.t === 'moved') { keepSpot(); elsewhere = true; } else if (m.t === 'all') { mineId = m.you; people.clear(MINE); m.p.forEach(put); runs = m.list; old = m.old; listRuns(); status(); tables.all(mineId, m.tables); pond.records(m.catches, ws.solo); if (!ws.solo) { wholeWall(s); keeper(); } }
      else if (m.t === 'washed') wholeWall(s); else if (m.t === 'keeper') { document.body.classList.toggle('keeper', m.ok); if (!m.ok) { store.set('keeper', ''); alert('That is not the password'); } }
      else if (m.t === 'mural') mural.load(m.list); else if (m.t === 'paint') mural.add(m.k, m.i); else if (m.t === 'table') tables.got(m.b); else if (m.t === 'catches') pond.records(m.list, ws.solo); else if (m.t === 'fish') { if (m.id !== mineId) pond.landed(m.id, m.k, m.kg); }
      else if (m.t === 'mv') for (const [id, x, z, r, a, b] of m.p) { const o = people.all.get(id); if (o) { o.tx = x; o.tz = z; o.tr = r; people.pose(o, a); people.deck(o, b); } }
      else if (m.t === 'join') { put(m.p); status(); } else if (m.t === 'bye') { people.remove(m.id); status(); } else if (m.t === 'say') people.say(m.id, SAY[m.i] || '');
      else if (m.t === 'me') { const o = people.all.get(m.id); if (o) { people.rename(o, m.name, m.lv); o.look = People.parse(m.look); } } else if (m.t === 'runs') { runs = m.list; old = m.old; listRuns(); }
    };
  }
  // town.html?keeper asks for the password that lets you wash the shared wall. This browser remembers it.
  function keeper() { if (!store.get('keeper', '') && new URLSearchParams(location.search).has('keeper')) store.set('keeper', (prompt('Password for looking after the town') || '').trim()); const key = store.get('keeper', ''); if (key) send({ t: 'keeper', key }); }
  // All the paint on the shared wall is too much for a message, so it comes as a file
  function wholeWall(s, tries = 3) { mural.wait(); fetch(Live.url().replace(/^ws/, 'http') + '/mural').then(r => r.json()).then(d => { if (ws === s) mural.load(d.list, d.i); }).catch(() => { if (ws === s && tries) setTimeout(() => { if (ws === s) wholeWall(s, tries - 1); }, 3000); }); }
  function listRuns() {
    const box = $('riding').lastElementChild, keep = runs.filter(r => GAMES[r.game]).slice(0, W < 700 ? 2 : 4); $('riding').hidden = !keep.length; const have = new Map([...box.children].map(b => [b.dataset.run, b]));
    for (const r of keep) { let b = have.get(r.run); have.delete(r.run); if (!b) { b = el('button'); b.dataset.run = r.run; b.append(el('span', '', r.name), el('i', '', GAMES[r.game].name)); b.lastChild.style.background = GAMES[r.game].color; b.lastChild.style.color = GAMES[r.game].ink; b.title = 'Watch ' + r.name; b.onclick = () => watch(r.game, r.run); } box.append(b); } for (const b of have.values()) b.remove();
  }

  // ---------- controls ----------
  function menu(id) { for (const b of document.querySelectorAll('[data-open]')) { const on = b.dataset.open === id && $(id).hidden; b.setAttribute('aria-expanded', on); $(b.dataset.open).hidden = !on; } }
  EMOTES.forEach((n, i) => { const b = el('button', '', n); b.onclick = () => { emote(i + 1); menu(); b.blur(); }; $('emotes').append(b); }); SAY.forEach((t, i) => { const b = el('button', '', t); b.onclick = () => { say(i); menu(); b.blur(); }; $('phrases').append(b); });
  function say(i) { people.say(MINE, SAY[i]); send({ t: 'say', i }); S.tone(81, { len: 0.12, vol: 0.12 }); }
  // Your level: up to ten for your best score in each of the eight games, and what the quests gave you
  let level = Arcade.levels.all().level;
  function relevel() { level = Arcade.levels.all().level; people.rename(mine, me.name, level); send({ t: 'me', name: me.name, look: looks(), lv: level }); drawLevels(); }
  function drawLevels() {
    const pop = $('levels'); pop.textContent = ''; pop.append(el('h2', '', `You are level ${level}`)); $('rank').textContent = `Level ${level}`; $('rank').hidden = false;
    for (const g of Arcade.levels.all().games) { const q = GAMES[g.id], row = el('div'), bar = el('span', 'steps'); row.append(el('b', '', q.name)); for (let i = 0; i < Arcade.levels.MAX; i++) { const s = el('i'); if (i < g.n) s.style.background = q.color; bar.append(s); } bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', `${g.n} of ${Arcade.levels.MAX} levels`); row.append(bar, el('small', '', g.next ? g.best ? `Best ${g.best.toLocaleString()}, next at ${g.next.toLocaleString()}` : `First level at ${g.next.toLocaleString()}` : `Best ${g.best.toLocaleString()}. All ten levels`)); pop.append(row); }
    pop.append(quests.row(), el('p', '', 'A better best score in a game gives you more levels, and so does every quest in town. Yours is next to your name in town.' + (hasRod() ? '' : level >= ROD ? ' Gil at the pond has a fishing rod for you.' : ` At level ${ROD}, Gil at the pond gives you a proper fishing rod.`)));
  }
  function drawLooks() {
    const names = { top: 'Top', legs: 'Trousers', style: 'Hat', hat: 'Colour', skin: 'Skin' }, now = looks(), pop = $('looks'); pop.textContent = '';
    People.KEYS.forEach((k, i) => { const row = el('div'); row.append(el('span', '', names[k])); People.LOOK[k].forEach((v, n) => { if (v === 'Crown' && !crowned()) return; const b = el('button', 'sw' + (k === 'style' ? ' word' : ''), k === 'style' ? v : ''); if (k !== 'style') { b.style.setProperty('--sw', v); b.setAttribute('aria-label', `${names[k]} ${n + 1}`); } b.setAttribute('aria-pressed', +now[i] === n); b.onclick = () => { store.set('look', now.slice(0, i) + n + now.slice(i + 1)); mine.look = People.parse(looks()); send({ t: 'me', name: me.name, look: looks(), lv: level }); drawLooks(); }; row.append(b); }); pop.append(row); });
    const b = el('button', '', `Change name (${me.name})`); b.onclick = () => { menu(); welcome(); }; pop.append(b);
  }
  for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { menu(b.dataset.open); if (!coarse) b.blur(); };
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return; S.start(); if (big) { if (e.code === 'Escape') unwatch(); return; } if (!mine || elsewhere) return; const k = KEY[e.code]; if (quests.down(e, k)) return; if (mural.on && !(e.code === 'Space' && e.target.tagName === 'BUTTON')) { if (mural.key(e.code, true, e.repeat)) e.preventDefault(); else if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyE')) packUp(); else if (e.code === 'KeyM') mute(); return; } if (pond.on && (e.code === 'KeyE' || e.code === 'Space')) { e.preventDefault(); if (!e.repeat) pond.key(true); return; }
    if (k) { held.add(k); if (k !== 'run') { e.preventDefault(); if ($('looks').hidden) menu(); } } else if (e.repeat) return; else if (/^Digit[1-5]$/.test(e.code)) emote(+e.code[5]); else if (e.code === 'KeyE' && near) use(near); else if (e.code === 'KeyB') toggleDeck(); else if (e.code === 'Space' && e.target.tagName !== 'BUTTON' && skating()) { e.preventDefault(); ollie(); } else if (e.code === 'KeyF' && near && near.table) lookAt(near.table); else if (e.code === 'KeyF' && near && near.id) watch(near.id); else if (e.code === 'KeyT') { if (ws && !ws.solo) menu('phrases'); } else if (e.code === 'KeyM') mute(); else if (e.code === 'Escape') { if (talking()) hush(); else if (pond.on) packUp(); else if (tables.open >= 0 && !tables.seat) tables.close(); else menu(); }
  });
  addEventListener('keyup', e => { held.delete(KEY[e.code]); mural.key(e.code, false); quests.release(e); if (e.code === 'KeyE' || e.code === 'Space') pond.key(false); }); addEventListener('blur', () => held.clear());
  const view = $('view'), ray = new T.Raycaster(), pt = new T.Vector2();
  view.addEventListener('contextmenu', e => e.preventDefault());
  view.addEventListener('pointerdown', e => {
    S.start(); menu(); if (!mine) return; view.setPointerCapture(e.pointerId); if (mural.on) { mural.down(e, cam); return; } if (quests.tap('down', e)) return;
    if (e.pointerType !== 'mouse' && e.clientX < W * 0.5 && stick.id === null) { Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstChild.style.transform = ''; }
    else if (drag.id === null) Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 });
  });
  view.addEventListener('pointermove', e => {
    if (mural.on) { mural.point(e, cam); return; } if (quests.tap('point', e)) return;
    if (e.pointerId === stick.id) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy); if (l > 46) { dx *= 46 / l; dy *= 46 / l; } stick.dx = dx; stick.dy = dy; $('stick').firstChild.style.transform = `translate(${dx}px, ${dy}px)`; }
    else if (e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); yaw -= dx * 0.0055; pitch = clamp(pitch + dy * 0.004, -0.12, 0.9); }
  });
  const lift = e => {
    mural.up(e); quests.tap('up', e);
    if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; $('stick').hidden = true; } if (e.pointerId !== drag.id) return; drag.id = null;
    if (e.type === 'pointerup' && drag.moved < 7 && !quests.on) { ray.setFromCamera(pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam); const hit = ray.intersectObjects(PLACES.filter(p => p.open).map(p => p.screen))[0]; if (hit && hit.distance < 40) watch(hit.object.userData.place.id); }
  };
  view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
  let near = null, wasOn = false; const use = p => p.ride ? hop() : p.talk ? talking() ? hush() : talk(p) : p.fish ? fish() : p.paint ? paint() : p.table ? tables.free(p.table) ? sitAt(p.table) : lookAt(p.table) : play(p), lookAt = t => { if (tables.open === t.n) tables.close(); else tables.watch(t.n); }; $('bdeck').onclick = e => { S.start(); toggleDeck(); e.currentTarget.blur(); }; $('bollie').onclick = e => { ollie(); e.currentTarget.blur(); }; $('nplay').onclick = e => { if (near) use(near); e.currentTarget.blur(); }; $('nwatch').onclick = e => { if (near && near.table) lookAt(near.table); else if (near) watch(near.id); e.currentTarget.blur(); }; $('fstop').onclick = $('pstop').onclick = packUp; $('wclose').onclick = unwatch; $('wnext').onclick = () => { const f = feeds.get(big); if (f && f.w) f.w.next(); }; $('wplay').onclick = () => { const p = PLACES.find(q => q.id === big); if (p) play(p); };
  function hint(t, s = 6) { $('hint').textContent = t; clearTimeout(hint.t); hint.t = setTimeout(() => { $('hint').textContent = ''; }, s * 1000); }

  const S = Kit.sound({ id: 'town', place: true });
  let muted = store.get('muted', false); function showMute() { S.mute(muted); $('bmute').textContent = muted ? 'Sound off' : 'Sound on'; $('bmute').setAttribute('aria-pressed', muted); } function mute() { muted = !muted; store.set('muted', muted); showMute(); } $('bmute').onclick = e => { S.start(); mute(); e.currentTarget.blur(); }; showMute();

  // Your footsteps, by what is under them, and the birds
  let stride = 0, foot = 1, call = 5;
  function outside(dt, m) {
    if (mine && !skating() && !riding() && !tables.seat && mine.v > 0.6) { stride += mine.v * dt; if (stride > 1.05 + mine.v * 0.09) { stride = 0; foot = -foot; const x = m.x, z = m.z, sand = z > 49 && z > Math.abs(x) * 0.5, snowy = z < -34 && -z > Math.abs(x) * 0.9, wood = Land.onPier(x, z) || Rules.onJetty(x, z) || Math.hypot(x + 12.4, z + 18.8) < 6.1 || Math.hypot(x - Land.HILL[0], z - Land.HILL[1]) < 3.5; S.play(Land.onIce(x, z) || wood ? 'stepwood' : Land.paved(x, z) ? 'stepstone' : snowy ? 'stepsnow' : sand || x < -45 ? 'stepsand' : 'stepgrass', { pan: foot * 0.12, vol: 0.75 + mine.v * 0.04 }); } } else stride = 0.7;
    if ((call -= dt) < 0) { call = 7 + Math.random() * 13; const sea = m.z > 34, pan = rnd(0.8); if (sea) S.play('gull', { pan, far: Math.random() * 0.6 }); else if (A.now.night < 0.4 && m.x > -45) S.play('birds', { pan, far: Math.random() * 0.4 }); }
  }

  // ---------- the games garden and the pond ----------
  function sitAt(t) { if (!ws || ws.readyState !== 1) return; if (skating()) setDeck(deckNow()); tell(true); tables.sit(t.n); }
  let shown = false, before = null; // the seat you were given, and the way you looked before
  const tables = Tables.make(scene, land, { send, coarse, tone: (n, o) => S.tone(n, o), changed(at, what) {
    if (!mine) return; if (what === 'won') { quests.won(tables.list[tables.open].g); for (let k = 0; k < 40; k++) fx.puff(mine.x, (mine.gy || 0) + 1.4, mine.z, rnd(4), 1 + Math.random() * 4, rnd(4), 0.14 + Math.random() * 0.16, 1, NEON[k % 6].getStyle(), 6, 0.2); return; } view.focus();
    mine.quiet = what === 'sit'; if (what === 'sit') { store.set('tabled', true); packUp(); hush(); menu(); held.clear(); if (skating()) people.deck(mine, deckNow()); if (big) unwatch(); if (riding()) people.pose(mine, 0); [mine.x, mine.z, mine.r] = at; mine.vx = mine.vz = mine.v = 0; people.pose(mine, 3); mine.gy = Land.floor(mine.x, mine.z); yaw = Math.cos(mine.r) > -0.5 ? mine.r + 0.5 : 0.85; pitch = 0.42; tell(true); }
    else if (what === 'up' && at) { people.pose(mine, 0); mine.x = at[0] + Math.sin(at[2]) * 0.55; mine.z = at[1] + Math.cos(at[2]) * 0.55; free(mine); tell(true); }
  } });
  const pond = Pond.make(scene, A, land, { calm, coarse, fx, people, tone: (n, o) => S.tone(n, o), lucky: hasRod });

  const mural = Mural.make(scene, A, land, { coarse, calm, fx, S, send }), busy = () => pond.on || mural.on || quests.on;

  // ---------- the quests ----------
  quests = Quests.make({
    world: { scene, land, people, fx, S, cam, coarse, calm }, land, people, fx, S, coarse, calm, mark, hint, hush, talking, menu, relevel, busy, hasRod, get mine() { return mine; }, get yaw() { return yaw; }, get level() { return level; },
    hour, away: ride => leaving || !!big || !!tables.seat || (!ride && riding()), boardWaits: () => !deckNow() && beaten(), usual: id => usual(id === 'gil' ? GIL : DEZ), cut() { snapCam = true; }, look(a) { yaw = a; }, free, cheer() { if (!riding() && !skating() && !tables.seat && !busy() && mine.a !== 3) { mine.a = 0; emote(4); } },
    say(o, text, buttons) { host = o; speak(text, buttons); }, sit(x, z) { mine.x = x; mine.z = z; mine.a = 0; emote(3); }, ride() { speed = 0; setDeck(10 + deckNow()); },
    stand(x, z, r) { packUp(); held.clear(); people.deck(mine, deckNow()); showDeck(); people.pose(mine, 0); Object.assign(mine, { x, z, r, vx: 0, vz: 0, v: 0, gy: Land.floor(x, z) }); yaw = r; pitch = 0.16; snapCam = true; tell(true); },
    screen(x, y, z) { spotOn.set(x, y, z).project(cam); return [(spotOn.x + 1) / 2 * W, (1 - spotOn.y) / 2 * H]; }
  }); const spotOn = V();

  // ---------- every frame ----------
  let drawn = 0, spread = null;
  function draw(dt) {
    A.set(quests.hour ?? hour()); const night = A.now.night; const flick = 0.85 + 0.15 * Math.sin(clock * 13) * Math.sin(clock * 7.3); for (const [l, n] of glowing) l.intensity = n * smooth(0.05, 0.9, night); const flare = Math.max(0, Math.sin(clock * 0.41) ** 9) * (calm ? 0.3 : 1); camp.intensity = (14 + 34 * night) * flick; fire.intensity = (30 + 42 * night) * flick * (1 + flare * 0.5); flames(clock, night, flick, flare); { let b = PLACES[0], bd = 1e9; const m = mine || { x: 0, z: 0 }; for (const p of PLACES) { const d = Math.hypot(m.x - p.nx * p.f, m.z - p.nz * p.f); if (d < bd) { bd = d; b = p; } } door.position.set(b.nx * (b.f - 4), 5, b.nz * (b.f - 4)); door.color.set(b.g.color); }
    const got = land.update(clock, night, mine); if (got >= 0) star(got);
    plaza.update(dt, clock, night, people, fx, clock * 1.55); pond.draw(dt, clock); mural.draw(dt, clock, night);
    if (dt > 0) { // Sparks climb from the bonfire, more when it flares up
      for (let i = Math.floor(dt * (coarse ? 22 : 42) * (1 + flare * 3) * (calm ? 0.3 : 1) + Math.random()); i > 0; i--) { const a = Math.random() * TAU, r = Math.random() * 1.3; fx.puff(FIX + Math.cos(a) * r, FIY + 1.5 + Math.random() * 3.5, FIZ + Math.sin(a) * r, rnd(1.6), 2.5 + Math.random() * 3, rnd(1.6), 0.07 + Math.random() * 0.1, 1.6 + Math.random() * 1.8, Math.random() < 0.6 ? '#ffb02e' : '#ff6a1a', -4 - Math.random() * 3, -0.5); }
      if (mine && mine.x < -45 && Math.random() < dt * 7) fx.puff(campAt[0] + rnd(0.3), campAt[1] + 1, campAt[2] + rnd(0.3), rnd(0.5), 1.5 + Math.random(), rnd(0.5), 0.07, 1.2, '#ffb02e', -2.5, -0.4);
      const m = mine || { x: 0, z: 0, gy: 0 }, snowy = m.z < -34 && -m.z > Math.abs(m.x) * 0.9; if (snowy && Math.random() < dt * (coarse ? 20 : 45)) fx.puff(m.x + rnd(13), (m.gy || 0) + 5 + Math.random() * 3, m.z + rnd(13), rnd(0.5), -1.4, rnd(0.5), 0.1 + Math.random() * 0.08, 4, '#ffffff', 0, 0);
      if (night > 0.4 && !snowy && Math.random() < dt * 7) fx.puff(m.x + rnd(14), Land.ground(m.x, m.z) + 0.5 + Math.random() * 1.6, m.z + rnd(14), rnd(0.5), 0.25, rnd(0.5), 0.13, 2.6, '#e8ff8a', 0, 0); }
    floor.clear(); const beat = Math.floor(clock * 1.9), co = Math.SQRT1_2; for (let i = 0; i < 49; i++) { const a = (i % 7 - 3) * 1.12, b = (Math.floor(i / 7) - 3) * 1.12, h = Math.abs(Math.sin((i * 37 + beat * 53) * 12.9898) * 43758.5) % 1; tone.copy(deep).lerp(NEON[Math.floor(h * 6)], h > 0.2 ? lerp(0.95, 0.6, (clock * 1.9) % 1) : 0.3); floor.put(FX + (a + b) * co, 0.13, FZ + (b - a) * co, Math.PI / 4, 1, tone); } floor.done();
    people.ride(dt, land.seats); if (riding() && mine.chair) { const r = land.seats[mine.seat].r; yaw += Math.atan2(Math.sin(r - facing), Math.cos(r - facing)); facing = r; } if (mine && !riding()) mine.gy = damp(mine.gy ?? Land.floor(mine.x, mine.z), Land.floor(mine.x, mine.z), 16, dt || 0.016); camera(dt || 0.016); if (++drawn === 20) spread = Forge.spread(scene, coarse ? 0.007 : 0.004, scene.userData.air.sunDir); if (spread) spread(cam); if (--sort < 0) { sort = 90; Kit.twins(scene); } people.draw(dt, clock, cam); fx.update(dt, cam, H * ratio); const f = mine || { x: 0, z: 0 }; if (coarse) { renderer.shadowMap.autoUpdate = false; if (odd = !odd) renderer.shadowMap.needsUpdate = true; } A.follow(cam, f.x - Math.sin(yaw) * 14, f.gy || 0, f.z - Math.cos(yaw) * 14, clock); quests.marks(clock); if (lens) lens.render(scene, cam, clock, 0); else renderer.render(scene, cam); quests.drawn();
  }
  function advance(dt) {
    clock += dt; hover(); screens(dt); if (big) { tell(); return; } if (mine) { if (!leaving) walk(dt); areas(dt); ideas(dt); pond.update(dt, send); mural.update(dt); quests.update(dt); if (tables.open >= 0 && !tables.seat) { const t = tables.list[tables.open]; if (Math.hypot(mine.x - t.x, mine.z - t.z) > 7) tables.close(); } tell(); } minding(dt);
    const n = mine && !leaving && !tables.seat && !busy() ? nearest() : null, can = !!n && !!n.key; if (n !== near || wasOn !== riding() || shown !== can) { near = n; wasOn = riding(); shown = can; $('near').hidden = !n; if (n) { const kept = n.id && Arcade.runs.get(n.id); $('nwatch').hidden = !(n.id && canWatch(n.id)) && !(n.table && can); $('nwatch').firstChild.textContent = 'Watch '; $('near').firstChild.textContent = n.g.name; $('nplay').firstChild.textContent = n.ride ? wasOn ? 'Hop off ' : 'Ride ' : n.talk ? 'Talk ' : n.fish ? 'Fish ' : n.paint ? 'Paint ' : n.table ? can ? 'Sit down ' : 'Watch ' : kept ? `Keep going, stage ${kept.stage + 1} ` : 'Play ';  $('near').style.setProperty('--c', n.g.color); $('near').style.setProperty('--i', n.g.ink); } }
    draw(dt); if (S.on) { const m = mine || { x: 0, z: 0 }, by = (x, z, r) => Math.max(0, 1 - Math.hypot(m.x - x, m.z - z) / r) ** 2; S.set('water', 0.1 * by(0, 0, 18)); S.set('sea', 0.02 + 0.3 * Math.max(by(m.x, 62, 46), 0), 380 + Math.sin(clock * 0.7) * 160); S.set('fire', Math.max(0.3 * by(FIX, FIZ, 24), 0.14 * by(campAt[0], campAt[2], 9))); S.set('roll', skating() && !mine.hop ? Math.min(0.2, speed * 0.018) : 0, 260 + speed * 45); S.hush(!!quests.quiet); S.update(by(FX, FZ, 13) > 0.02, 0); outside(dt, m); }
  }
  let last = 0, sort = 0, lens = Look.make(renderer); const film = lens;
  // On a slow machine the effects go down and then off, and last of all the sharpness. A big screen hides the town, so nothing is judged while one is open.
  const pace = Kit.pacer(film ? film.level : 0, 0, ratio, (l, r) => { lens = l || coarse ? film : null; if (lens) lens.level = l; if (r !== ratio) { ratio = r; resize(); } }, 80, 'town');
  function frame(t) { requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (!big) pace.tick(raw); advance(clamp(raw, 0, 0.05)); }

  function enter() {
    document.body.classList.remove('arriving'); $('welcome').hidden = true; const first = !mine; if (first) { const s = saved && Number.isFinite(saved.x) && Number.isFinite(saved.z) ? saved : { x: rnd(2.5), z: 12 + rnd(1), r: 0 }; mine = people.add(MINE, me.name, looks(), s.x, s.z, s.r || 0, 0, true, level); free(mine); yaw = mine.r; snapCam = true; people.deck(mine, deckNow()); showDeck(); status(); connect(); }
    else { people.rename(mine, me.name); send({ t: 'me', name: me.name, look: looks(), lv: level }); } drawLooks(); drawLevels(); showStars(); if (first) hint(coarse ? 'Drag on the left to walk, on the right to look around' : 'Arrow keys to walk, Shift to run, drag to look around'); view.focus();
  }
  if (Live.on) { $('welcome').querySelector('p').textContent = 'Hang out with other players, explore from the ski lodge to the pier, watch live runs on the big screens, and walk through a door to play.'; $('welcome').querySelector('small').textContent = 'Everyone in town can see it.'; }
  function welcome() { document.body.classList.add('arriving'); $('welcome').hidden = false; $('wname').value = me.name; $('wname').focus(); }
  $('welcome').querySelector('form').onsubmit = e => { e.preventDefault(); if (!Arcade.setName($('wname').value)) { $('wname').focus(); return; } S.start(); enter(); };
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  (async () => {
    await Promise.race([Load.fonts, new Promise(r => setTimeout(r, 1500))]);   // after that the fallback font will do
    PLACES.forEach(buildPlace); for (const many of [trims, bulbs, sides]) many.done();
    // Never seen, but this way the shaders of the joined things and of a playing clip are ready before they are needed
    const reel = new T.VideoTexture(document.createElement('video')); reel.colorSpace = T.SRGBColorSpace; for (const m of [Forge.joined, flat(reel)]) { const o = new T.Mesh(new T.PlaneGeometry(1, 1), m); o.receiveShadow = m === Forge.joined; o.visible = false; scene.add(o); }
    Load.all.then(() => Forge.join(scene)); A.set(hour()); await Load.ready(lens, renderer, scene, cam); scores(); setInterval(() => { if (!document.hidden) scores(); }, 60000); if (me.name) enter(); else { status(); $('here').textContent = 'Welcome'; welcome(); } if (!window.HOLD) requestAnimationFrame(t => { last = t; frame(t); }); Load.done(); window.READY = 1;
  })();
  return { quests, tables, pond, mural, paint, fish, packUp, use, get near() { return near; }, land, plaza, scene, free, hop, talk, toggleDeck, ollie, get speed() { return speed; }, set speed(v) { speed = v; }, advance, watch, unwatch, play, people, PLACES, feeds, renderer, cam, held, get mine() { return mine; }, get runs() { return runs; }, set yaw(v) { yaw = v; }, get yaw() { return yaw; }, set pitch(v) { pitch = v; }, cut() { snapCam = true; }, set view(v) { fixed = v; } };
})();
