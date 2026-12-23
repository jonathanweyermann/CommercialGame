/* The town: where all the sports meet. Walk around, see the others, watch live runs, step through a door to play. The land itself is in land.js. */
const Town = (() => {
  const T = THREE, { V, clamp, lerp, damp, smooth, rng, rnd, merge, at, box, cyl, canvas, TAU, calm, coarse } = Kit, { GAMES, store, me, el } = Arcade, $ = id => document.getElementById(id);
  const scene = new T.Scene(), solid = new T.MeshLambertMaterial({ vertexColors: true }), q0 = new URLSearchParams(location.search);
  const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const cam = new T.PerspectiveCamera(60, 1, 0.1, 2400); let W = 1, H = 1, ratio = Math.min(devicePixelRatio || 1, 2), slow = 0;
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
  const K = Math.SQRT1_2, PLACES = Object.entries({ ski: [0, -1, 30], skate: [1, 0, 30], surf: [0, 1, 30], moto: [-1, 0, 30], climb: [K, -K, 56], drive: [K, K, 52], kayak: [-K, K, 52], wing: [-K, -K, 56] }).filter(([id]) => GAMES[id]).map(([id, [nx, nz, f]]) => ({ id, nx, nz, f, ry: Math.atan2(-nx, -nz), g: GAMES[id], live: 0, open: f === 30 }));
  const SW = 12.6, SH = SW * 9 / 16, SY = 8.05, glowing = [], marquee = new T.MeshBasicMaterial({ color: '#fff3cf' });
  const slant = (g, x, y, w, h, k = h * 0.18) => { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w, y); g.lineTo(x + w - k, y + h); g.lineTo(x, y + h); g.closePath(); g.fill(); };
  const F = (n, w = 900, i = 'italic ') => `${i}${w} ${n}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const flat = (tex, o) => new T.MeshBasicMaterial({ map: tex, fog: false, ...o });
  function buildPlace(p) {
    const G = new T.Group(), c = p.g.color, dark = '#1d1438'; G.position.set(p.nx * p.f, 0, p.nz * p.f); G.rotation.y = p.ry; scene.add(G); p.group = G;
    const bright = new T.MeshLambertMaterial({ vertexColors: true, color: c, emissive: c, emissiveIntensity: 0.24 }), shell = Forge.mesh('tcinema', null, G), trim = Forge.mesh('tcinematrim', null, G); shell.material = bright; shell.receiveShadow = trim.receiveShadow = true;
    const bulbs = Forge.props(new T.SphereGeometry(0.09, 6, 4), marquee, 44, false); for (let i = 0; i < 13; i++) bulbs.put(lerp(-2.45, 2.45, i / 12), 4.12, 1.74); for (const s of [-1, 1]) for (let i = 1; i < 5; i++) bulbs.put(s * lerp(2.5, 3.05, i / 5), 4.12, lerp(1.7, 0, i / 5)); for (let i = 0; i < 19; i++) bulbs.put(lerp(-8.6, 8.6, i / 18), 12.75, 0.56); bulbs.done(); G.add(bulbs.mesh);
    // Doorway: a glowing picture of the game
    new T.TextureLoader().load(`img/${p.id}.webp`, t => {
      t.colorSpace = T.SRGBColorSpace; const a = t.image.width / t.image.height, dw = 4.2 / 3.95; if (a > dw) { t.repeat.x = dw / a; t.offset.x = (1 - dw / a) / 2; } else { t.repeat.y = a / dw; t.offset.y = (1 - a / dw) / 2; }
      const d = new T.Mesh(new T.PlaneGeometry(4.2, 3.95), flat(t)); d.position.set(0, 1.98, -1); G.add(d);
      const still = canvas(1280, 720, g => { const k = Math.max(1280 / t.image.width, 720 / t.image.height), iw = t.image.width * k, ih = t.image.height * k; g.drawImage(t.image, (1280 - iw) / 2, (720 - ih) * 0.45, iw, ih); g.fillStyle = '#1d1438'; slant(g, 330, 560, 620, 104); g.fillStyle = '#fff'; g.font = F(58, 700, ''); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Be the first to ride today', 640, 615); });
      p.open = true; p.still = still; if (!p.live) p.screen.material.map = still; p.screen.material.needsUpdate = true;
    }, undefined, () => { // no picture yet
      p.still = canvas(1280, 720, g => { g.fillStyle = dark; g.fillRect(0, 0, 1280, 720); g.fillStyle = c; slant(g, 120, 210, 1040, 300, 60); g.fillStyle = p.g.ink; g.font = F(170); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Opening soon', 630, 370, 900); }); p.screen.material.map = p.still; p.screen.material.needsUpdate = true;
      const d = new T.Mesh(box(4.2, 3.95, 0.2), new T.MeshLambertMaterial({ color: '#4a3d78' })); d.position.set(0, 1.98, -0.3); G.add(d);
    });
    for (const s of [-1, 1]) { const side = new T.Mesh(box(0.05, 3.95, 1), new T.MeshBasicMaterial({ color: dark })); side.position.set(s * 2.1, 1.98, -0.45); G.add(side); }
    p.screen = new T.Mesh(new T.PlaneGeometry(SW, SH), flat(null, { color: '#ffffff' })); p.screen.position.set(0, SY, 0.4); p.screen.userData.place = p; G.add(p.screen);
    const name = canvas(1400, 260, g => { g.fillStyle = '#ffd61f'; slant(g, 10, 10, 1380, 240, 60); g.fillStyle = dark; g.font = F(236); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.g.name, 690, 142); });
    const sign = new T.Mesh(new T.PlaneGeometry(12.4, 2.3), flat(name, { transparent: true })); sign.position.set(0, 15.1, -0.6); const back = sign.clone(); back.position.set(0, 15.1, -0.8); back.rotation.y = Math.PI; const rear = sign.clone(); rear.position.set(0, 7.6, -5.45); rear.rotation.y = Math.PI; rear.scale.setScalar(1.1); G.add(sign, back, rear);
    const sport = canvas(620, 150, g => { g.fillStyle = p.g.ink; g.font = F(104, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.g.sport, 310, 80, 600); }); for (const s of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(5, 1.21), new T.MeshBasicMaterial({ map: sport, transparent: true })); m.position.set(s * 5.35, 2.35, 0.05); G.add(m); }
    p.cap = document.createElement('canvas'); p.cap.width = 1260; p.cap.height = 84; p.capTex = new T.CanvasTexture(p.cap); p.capTex.colorSpace = T.SRGBColorSpace; const strip = new T.Mesh(new T.PlaneGeometry(SW, 0.84), flat(p.capTex, { transparent: true })); strip.position.set(0, SY + SH / 2 - 0.42, 0.43); G.add(strip); p.strip = strip; strip.visible = false;
  }
  function caption(p, text, live) {
    const key = text + live; if (p.said === key) return; p.said = key; const g = p.cap.getContext('2d'); g.clearRect(0, 0, 1260, 84); g.fillStyle = '#1d1438e0'; g.fillRect(0, 0, 1260, 84); g.textBaseline = 'middle';
    g.fillStyle = live ? '#ffd61f' : '#4a3d78'; const w = live ? 120 : 172; g.fillRect(0, 0, w, 84); g.fillStyle = live ? '#1d1438' : '#fff'; g.font = F(52, 800); g.textAlign = 'center'; g.fillText(live ? 'Live' : 'Replay', w / 2, 45); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = F(52, 700, ''); g.fillText(text, w + 24, 45, 1060 - w); p.capTex.needsUpdate = true;
  }

  // ---------- scenery ----------
  const land = Land.make(scene, A, PLACES, { coarse, calm }), stop = (x, z, r) => land.stops.push([x, z, r]); land.found = store.get('stars', 0) | 0;

  // Fountain with the letters from the games
  const fountain = new T.Group(); scene.add(fountain); stop(0, 0, 4.9);
  { const rim = Forge.mesh('tfountain', null, fountain); rim.receiveShadow = true; }
  const poolU = { value: 0 }, pool = new T.Mesh(new T.CircleGeometry(4.32, 40), new T.ShaderMaterial({ uniforms: { t: poolU, l: land.seaU.light }, vertexShader: 'varying vec2 u; void main(){ u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float t,l; void main(){ float r=length(u); float w=sin(r*5.-t*3.)*.5+.5; vec3 c=mix(vec3(.05,.42,.62),vec3(.16,.68,.8),w*.5+.2); c+=.3*smoothstep(.9,1.,sin(u.x*4.+t)*sin(u.y*4.3-t*1.2)); gl_FragColor=vec4(c*l,1.);
    #include <colorspace_fragment>
  }` })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.66; fountain.add(pool);
  const cube = new T.Group(); cube.position.y = 3.4; fountain.add(cube);
  function letters() { const faces = [...'SEND'].map(ch => flat(canvas(256, 256, g => { g.fillStyle = '#1d1438'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#ffd61f'; g.fillRect(14, 14, 228, 228); g.fillStyle = '#1d1438'; g.font = F(236); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 122, 142); }), { fog: true })), cap = new T.MeshBasicMaterial({ color: '#1d1438' }), m = new T.Mesh(box(1.9, 1.9, 1.9), [faces[0], faces[2], cap, cap, faces[1], faces[3]]); m.castShadow = true; cube.add(m); }

  // Scoreboard wall, dance floor and campfire, one in each corner of the square
  const wall = new T.Group(); wall.position.set(25, 0, -15.5); wall.rotation.y = Math.atan2(-25, 15.5); scene.add(wall); for (const l of [-4, -2, 0, 2, 4]) stop(25 + l * 0.527, -15.5 + l * 0.85, 0.95);
  { const m = new T.Mesh(merge([[box(10.4, 6.9, 0.5), '#1d1438', at(0, 4.4, -0.3)], [box(0.5, 1.4, 0.5), '#1d1438', at(-4, 0.6, -0.3)], [box(0.5, 1.4, 0.5), '#1d1438', at(4, 0.6, -0.3)]]), solid); m.castShadow = true; wall.add(m); }
  const boardC = document.createElement('canvas'); boardC.width = 1500; boardC.height = 975; const boardT = new T.CanvasTexture(boardC); boardT.colorSpace = T.SRGBColorSpace; boardT.anisotropy = 8; { const m = new T.Mesh(new T.PlaneGeometry(10, 6.5), flat(boardT)); m.position.set(0, 4.4, 0); wall.add(m); }
  async function scores() {
    const r = await Arcade.top('all', 8), g = boardC.getContext('2d'); g.fillStyle = '#1d1438'; g.fillRect(0, 0, 1500, 975); g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = F(130); g.textAlign = 'left'; g.fillText('Scoreboard', 50, 92); if (r.shared === false) { g.font = F(44, 700, ''); g.textAlign = 'right'; g.fillStyle = '#b8abe6'; g.fillText('This computer only', 1450, 100); }
    if (!r.scores.length) { g.textAlign = 'left'; g.font = F(64, 700, ''); g.fillStyle = '#ffd61f'; g.fillText('No scores yet. Walk through a door and set one.', 50, 260, 1400); }
    r.scores.slice(0, 8).forEach((s, i) => { const y = 212 + i * 98, q = GAMES[s.game]; if (!q) return; if (s.id === me.id) { g.fillStyle = '#ffd61f'; g.fillRect(28, y - 46, 1444, 92); } const ink = s.id === me.id ? '#1d1438' : '#fff'; g.fillStyle = ink; g.textAlign = 'left'; g.font = F(60, 700, ''); g.fillText(String(i + 1), 50, y + 3); g.fillText(s.name, 130, y + 3, 560); g.fillStyle = q.color; slant(g, 730, y - 34, 330, 68); g.fillStyle = q.ink; g.font = F(50, 800); g.textAlign = 'center'; g.fillText(q.name, 895, y + 3, 290); g.textAlign = 'right'; g.fillStyle = ink; g.font = F(68); g.fillText(s.score.toLocaleString(), 1450, y + 3); });
    boardT.needsUpdate = true;
  }
  const floor = Kit.props(box(1.02, 0.16, 1.02), new T.MeshBasicMaterial(), 49, false), FX = 18, FZ = 18, NEON = ['#ff5a7a', '#ffd61f', '#00c2b5', '#1f6bff', '#8a5cff', '#ff8a1f'].map(c => new T.Color(c)), tone = new T.Color(), deep = new T.Color('#1d1438'); scene.add(floor.mesh); { const m = new T.Mesh(box(8.2, 0.14, 8.2), new T.MeshLambertMaterial({ color: '#1d1438' })); m.position.set(FX, 0.07, FZ); m.rotation.y = Math.PI / 4; m.receiveShadow = true; scene.add(m); }
  const fire = new T.PointLight('#ff9a3c', 0, 18, 1.5); fire.position.set(-18, 1.3, 18); scene.add(fire); const square = new T.PointLight('#ffe2a6', 0, 40, 1.2); square.position.set(0, 7, 0); scene.add(square); glowing.push([square, 70]); const door = new T.PointLight('#ffffff', 0, 28, 1.3); scene.add(door); glowing.push([door, 80]); const camp = new T.PointLight('#ff9a3c', 0, 18, 1.5), campAt = [Land.CAMP[0] + 3.4, 0, Land.CAMP[1] + 1]; campAt[1] = Land.ground(campAt[0], campAt[2]); camp.position.set(campAt[0], campAt[1] + 1.3, campAt[2]); scene.add(camp);
  const fx = Kit.particles(scene, 700);

  // ---------- walking ----------
  const people = People.make(scene, Land.floor), saved = (() => { try { return JSON.parse(sessionStorage.town || 'null'); } catch { return null; } })(), MINE = 'me';
  let mine = null, yaw = 0, pitch = 0.16, away = 0, armed = false, leaving = false, big = null, clock = 0;
  const held = new Set(), stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, drag = { id: null, x: 0, y: 0, moved: 0 }, KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ShiftLeft: 'run', ShiftRight: 'run' };
  const along = (p, x, z) => x * p.nx + z * p.nz, across = (p, x, z) => -x * p.nz + z * p.nx;
  function free(o, radius = 0.35) { // slides a point out of anything solid
    land.free(o, radius);
    for (const p of PLACES) { const a = along(p, o.x, o.z), c = across(p, o.x, o.z), W2 = 9.05 + radius; if (Math.abs(c) >= W2 || a < p.f - 0.15 - radius || a > p.f + 5.5 + radius) continue; if (Math.abs(c) < 1.75 && a < p.f + 0.7) continue; const f = a - (p.f - 0.15 - radius), b = p.f + 5.5 + radius - a, s = W2 - Math.abs(c); if (Math.abs(c) < 1.75 && a < p.f + 1.6) { o.x -= p.nx * (a - p.f - 0.7); o.z -= p.nz * (a - p.f - 0.7); } else if (s < f && s < b) { const k = s * Math.sign(c); o.x -= p.nz * k; o.z += p.nx * k; } else { const k = f < b ? -f : b; o.x += p.nx * k; o.z += p.nz * k; } }
  }
  const nearest = () => { let best = null, bd = 18; for (const p of PLACES) { if (!p.open || along(p, mine.x, mine.z) > p.f + 1) continue; const d = Math.hypot(mine.x - p.nx * p.f, mine.z - p.nz * p.f); if (d < bd) { bd = d; best = p; } } return best; };
  function walk(dt) {
    let x = held.has('r') - held.has('l'), y = held.has('u') - held.has('d'); if (stick.id !== null) { x += stick.dx / 46; y -= stick.dy / 46; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    const go = Math.hypot(x, y), ice = Land.onIce(mine.x, mine.z); let gx = 0, gz = 0; if (go > 0.12) {
      const a = yaw - Math.atan2(x, y), sp = (held.has('run') ? 8.6 : 5.6) * Math.min(1, go), turn = Math.atan2(Math.sin(a - mine.r), Math.cos(a - mine.r)); mine.r += turn * (1 - Math.exp(-13 * dt)); gx = -Math.sin(mine.r) * sp; gz = -Math.cos(mine.r) * sp; if (drag.id === null) yaw -= x * dt * (calm ? 0.7 : 1.25); if (mine.a) emote(0);
    }
    // Ice keeps you sliding
    { const k = 1 - Math.exp(-dt * (ice ? 0.9 : 12)); mine.vx = (mine.vx || 0) + (gx - (mine.vx || 0)) * k; mine.vz = (mine.vz || 0) + (gz - (mine.vz || 0)) * k; const v = Math.hypot(mine.vx, mine.vz); mine.v = ice && go < 0.12 ? 0 : v;
      if (v > 0.05) { let dx = mine.vx * dt, dz = mine.vz * dt; if (!land.passable(mine.x, mine.z, dx, dz)) { if (dx && land.passable(mine.x, mine.z, dx, 0)) dz = mine.vz = 0; else if (dz && land.passable(mine.x, mine.z, 0, dz)) dx = mine.vx = 0; else dx = dz = mine.vx = mine.vz = 0; } const ox = mine.x, oz = mine.z; mine.x += dx; mine.z += dz; free(mine); if (Math.abs(Land.floor(mine.x, mine.z) - Land.floor(ox, oz)) > 0.9) { mine.x = ox; mine.z = oz; } if (ice && v > 3 && Math.random() < 0.4) fx.puff(mine.x, mine.gy + 0.1, mine.z, -mine.vx * 0.2, 0.8, -mine.vz * 0.2, 0.2, 0.5, '#ffffff', 4, 0.5); } else free(mine); }
    if (mine.a && mine.a !== 2 && mine.a !== 3 && (away -= dt) <= 0) emote(0);
    // Through a door
    let inside = null; for (const p of PLACES) { const a = along(p, mine.x, mine.z); if (p.open && a > p.f + 0.15 && a < p.f + 2 && Math.abs(across(p, mine.x, mine.z)) < 2) inside = p; } if (!inside) armed = true; else if (armed && !leaving) play(inside);
  }
  function play(p) { if (leaving) return; leaving = true; sessionStorage.town = JSON.stringify({ x: p.nx * (p.f - 5.5), z: p.nz * (p.f - 5.5), r: Math.atan2(p.nx, p.nz) }); S.tone(72, { len: 0.2 }); S.tone(79, { t: 0.08, len: 0.4 }); document.body.classList.add('arriving'); setTimeout(() => { location.href = p.g.page + '?town'; }, 160); }
  function emote(n) { if (!mine) return; mine.a = mine.a === n ? 0 : n; away = 3.2; tell(true); }

  const pos = V(), look = V(), tp = V(), tl = V(), test = { x: 0, z: 0 }; let snapCam = true;
  function camera(dt) {
    if (!mine) { const a = clock * (calm ? 0 : 0.04) + 0.6; tp.set(Math.sin(a) * 17, 6.4, Math.cos(a) * 17); tl.set(-Math.sin(a) * 14 - Math.cos(a) * 5, 5.6, -Math.cos(a) * 14 + Math.sin(a) * 5); }
    else {
      let d = W < H ? 7.4 : 6.6; const cp = Math.cos(pitch); for (; d > 1.6; d -= 0.4) { test.x = mine.x + Math.sin(yaw) * d * cp; test.z = mine.z + Math.cos(yaw) * d * cp; let ok = true; for (const p of PLACES) { const a = along(p, test.x, test.z); if (Math.abs(across(p, test.x, test.z)) < 9.6 && a > p.f - 0.7 && a < p.f + 6.5) ok = false; } if (land.hides(test.x, mine.gy + 1.5 + Math.sin(pitch) * d, test.z)) ok = false; for (const [x, z, r] of land.stops) if (r > 0.6 && r < 4 && Math.hypot(test.x - x, test.z - z) < r + 0.55) ok = false; if (ok) break; }
      // Looks up at a screen as you walk towards it
      let lift = 0; for (const p of PLACES) { const f = -Math.sin(yaw) * p.nx - Math.cos(yaw) * p.nz, a = p.f - along(p, mine.x, mine.z); if (a > -1 && a < 26 && f > 0.5 && Math.abs(across(p, mine.x, mine.z)) < 13) lift = Math.max(lift, smooth(0.5, 0.95, f) * (1 - smooth(9, 25, a)) * smooth(-1, 5, a)); }
      tp.set(mine.x + Math.sin(yaw) * d * cp, 1.55 + Math.sin(pitch) * d + 0.75 - lift * 0.9, mine.z + Math.cos(yaw) * d * cp); tp.y = Math.max(Land.floor(tp.x, tp.z) + 0.5, mine.gy + tp.y); tl.set(mine.x - Math.sin(yaw) * 3, mine.gy + 1.75 + lift * 3.7, mine.z - Math.cos(yaw) * 3);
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
  const showing = id => runs.some(r => r.game === id) || old.includes(id);
  function screens(dt) {
    if (big) { const f = feeds.get(big), w = f && f.w; if (w) { w.advance(dt); const s = w.state; $('watch').firstChild.textContent = { play: `${s.live ? 'Live: ' : 'Replay: '}${s.name}`, end: `${s.name} finished with ${s.score.toLocaleString()}`, wait: 'Connecting' }[s.status] || 'Nobody is riding right now'; } return; }
    if (clock > looked && mine) { // which screens are worth running
      looked = clock + 0.4; const fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (const p of PLACES) { const dx = p.nx * p.f - cam.position.x, dz = p.nz * p.f - cam.position.z, d = Math.hypot(dx, dz); p.see = (dx * fx + dz * fz) / d > 0.45 && d < 46 && along(p, cam.position.x, cam.position.z) < p.f && p.open && showing(p.id) ? 60 - d : 0; }
      const best = PLACES.filter(p => p.see).sort((a, b) => b.see - a.see).slice(0, POOL); if (best[0] && !feeds.has(best[0].id)) feed(best[0].id); else if (best[1] && !feeds.has(best[1].id) && slow < 20) feed(best[1].id);
    }
    const on = [...feeds.values()].filter(f => PLACES.find(p => p.id === f.id).see); for (const f of on) { f.acc += dt; f.used = clock; } if (!on.length) return;
    const f = on[turn++ % on.length]; if (f.acc < RATE) return; const w = f.w, p = PLACES.find(q => q.id === f.id), step = Math.min(f.acc, 0.1); f.acc = 0; if (!w) return; const s = w.state, live = s.status === 'play' || s.status === 'end'; w.advance(step);
    if (live) { const c = w.canvas(); if (c.width !== 640 || c.height !== 360) return; if (!f.tex) { f.tex = new T.Texture(c); f.tex.colorSpace = T.SRGBColorSpace; f.tex.generateMipmaps = false; f.tex.minFilter = T.LinearFilter; } f.tex.needsUpdate = true; renderer.initTexture(f.tex); }
    if (!live !== !p.live || (live && p.screen.material.map !== f.tex)) { p.live = live ? 1 : 0; p.screen.material.map = live ? f.tex : p.still; p.screen.material.needsUpdate = true; p.strip.visible = live; } if (live) caption(p, s.status === 'end' ? `${s.name} finished with ${s.score.toLocaleString()}` : `${s.name}   ${(Math.floor(s.score / 50) * 50).toLocaleString()}`, s.live);
  }
  function watch(id, run = '') { if (big === id) return; const had = feeds.has(id), f = feed(id, run); if (had && run && f.w) f.w.pick(run); big = id; f.e.classList.add('big'); $('watch').hidden = false; $('watch').firstChild.textContent = 'Connecting'; document.body.classList.add('arriving'); held.clear(); $('wclose').focus(); }
  function unwatch() { if (!big) return; const f = feeds.get(big); if (f) f.e.classList.remove('big'); big = null; $('watch').hidden = true; document.body.classList.remove('arriving'); document.activeElement.blur(); }

  // ---------- the other people ----------
  let ws = null, told = '', sendAt = 0, count = 0; const SAY = ['Hi!', 'Nice run!', 'Want to watch a run?', "Let's ski", "Let's skate", "Let's race", "Let's surf", 'Good game', 'Check the scoreboard', 'Back in a minute', 'Thanks!', 'Ha ha', 'Follow me', 'Look at this!'], EMOTES = ['Wave', 'Dance', 'Sit', 'Cheer', 'Clap'];
  const crowned = () => land.found === (1 << Land.STARS.length) - 1, countStars = () => { let n = 0; for (let b = land.found; b; b >>= 1) n += b & 1; return n; };
  function showStars() { const n = countStars(); $('stars').hidden = !mine; $('stars').textContent = `Stars ${n}/${Land.STARS.length}`; }
  function star(i) {
    land.take(i); store.set('stars', land.found); const n = countStars(), [x, z] = Land.STARS[i], y = Land.floor(x, z) + 1.2; for (let k = 0; k < 40; k++) fx.puff(x, y, z, rnd(4), 1 + Math.random() * 4, rnd(4), 0.16 + Math.random() * 0.16, 0.9, k % 3 ? '#ffd61f' : '#ffffff', 6, 0.2); [76, 81, 88].forEach((q, k) => S.tone(q, { t: k * 0.09, len: 0.4, vol: 0.16 })); showStars();
    if (crowned()) { store.set('look', looks().slice(0, 2) + '32' + looks().slice(4)); mine.look = People.parse(looks()); send({ t: 'me', name: me.name, look: looks() }); drawLooks(); hint('That is every star. The gold crown is yours.', 9); } else hint(n === 1 ? `You found a star. There are ${Land.STARS.length} around town, and a crown for finding them all.` : `Star ${n} of ${Land.STARS.length}`, n === 1 ? 7 : 3);
  }
  let odd = false; // phones redraw the shadows every second frame
  let here = 'The square', hereT = 0; function areas(dt) { hereT -= dt; const n = Land.area(mine.x, mine.z); if (n && n !== here) { here = n; const a = $('area'); a.textContent = n; a.classList.remove('show'); void a.offsetWidth; a.classList.add('show'); } else if (!n && here && hereT <= 0) { here = ''; } if (n) hereT = 1.5; }
  const looks = () => { let l = store.get('look', ''); if (!/^\d{5}$/.test(l)) store.set('look', l = People.random()); return l; };
  const send = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }, place = () => [+mine.x.toFixed(2), +mine.z.toFixed(2), +Math.atan2(Math.sin(mine.r), Math.cos(mine.r)).toFixed(2), mine.a];
  function tell(now) { if (!mine || (!now && clock < sendAt)) return; sendAt = clock + 0.1; const a = place(), s = a.join(); if (s !== told) { told = s; send({ t: 'at', at: a }); } }
  function status() { count = people.all.size; $('here').textContent = ws && ws.readyState === 1 ? count === 1 ? 'Just you here' : `${count} people here` : 'The town server is not running, so you are here alone'; }
  function connect() {
    const u = new URL('live', location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = ''; ws = new WebSocket(u.href); let mineId = 0;
    ws.onopen = () => send({ t: 'town', name: me.name, look: looks(), at: place() }); addEventListener('pagehide', () => ws.close(), { once: true }); ws.onclose = () => { people.clear(MINE); runs = []; riding(); status(); setTimeout(connect, 4000); };
    ws.onmessage = e => {
      const m = JSON.parse(e.data), put = p => { if (p[0] !== mineId) people.add(p[0], p[1], p[2], p[3], p[4], p[5], p[6], false); };
      if (m.t === 'all') { mineId = m.you; people.clear(MINE); m.p.forEach(put); runs = m.list; old = m.old; riding(); status(); }
      else if (m.t === 'mv') for (const [id, x, z, r, a] of m.p) { const o = people.all.get(id); if (o) { o.tx = x; o.tz = z; o.tr = r; o.a = a; } }
      else if (m.t === 'join') { put(m.p); status(); } else if (m.t === 'bye') { people.remove(m.id); status(); } else if (m.t === 'say') people.say(m.id, SAY[m.i] || '');
      else if (m.t === 'me') { const o = people.all.get(m.id); if (o) { people.rename(o, m.name); o.look = People.parse(m.look); } } else if (m.t === 'runs') { runs = m.list; old = m.old; riding(); }
    };
  }
  function riding() {
    const box = $('riding').lastElementChild, keep = runs.filter(r => GAMES[r.game]).slice(0, W < 700 ? 2 : 4); $('riding').hidden = !keep.length; const have = new Map([...box.children].map(b => [b.dataset.run, b]));
    for (const r of keep) { let b = have.get(r.run); have.delete(r.run); if (!b) { b = el('button'); b.dataset.run = r.run; b.append(el('span', '', r.name), el('i', '', GAMES[r.game].name)); b.lastChild.style.background = GAMES[r.game].color; b.lastChild.style.color = GAMES[r.game].ink; b.title = 'Watch ' + r.name; b.onclick = () => watch(r.game, r.run); } box.append(b); } for (const b of have.values()) b.remove();
  }

  // ---------- controls ----------
  function menu(id) { for (const b of $('bar').querySelectorAll('[data-open]')) { const on = b.dataset.open === id && $(id).hidden; b.setAttribute('aria-expanded', on); $(b.dataset.open).hidden = !on; } }
  EMOTES.forEach((n, i) => { const b = el('button', '', n); b.onclick = () => { emote(i + 1); menu(); b.blur(); }; $('emotes').append(b); }); SAY.forEach((t, i) => { const b = el('button', '', t); b.onclick = () => { say(i); menu(); b.blur(); }; $('phrases').append(b); });
  function say(i) { people.say(MINE, SAY[i]); send({ t: 'say', i }); S.tone(81, { len: 0.12, vol: 0.12 }); }
  function drawLooks() {
    const names = { top: 'Top', legs: 'Trousers', style: 'Hat', hat: 'Colour', skin: 'Skin' }, now = looks(), pop = $('looks'); pop.textContent = '';
    People.KEYS.forEach((k, i) => { const row = el('div'); row.append(el('span', '', names[k])); People.LOOK[k].forEach((v, n) => { if (v === 'Crown' && !crowned()) return; const b = el('button', 'sw' + (k === 'style' ? ' word' : ''), k === 'style' ? v : ''); if (k !== 'style') { b.style.setProperty('--sw', v); b.setAttribute('aria-label', `${names[k]} ${n + 1}`); } b.setAttribute('aria-pressed', +now[i] === n); b.onclick = () => { store.set('look', now.slice(0, i) + n + now.slice(i + 1)); mine.look = People.parse(looks()); send({ t: 'me', name: me.name, look: looks() }); drawLooks(); }; row.append(b); }); pop.append(row); });
    const b = el('button', '', `Change name (${me.name})`); b.onclick = () => { menu(); welcome(); }; pop.append(b);
  }
  for (const b of $('bar').querySelectorAll('[data-open]')) b.onclick = () => { menu(b.dataset.open); if (!coarse) b.blur(); };
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return; S.start(); if (big) { if (e.code === 'Escape') unwatch(); return; } if (!mine) return; const k = KEY[e.code];
    if (k) { held.add(k); if (k !== 'run') { e.preventDefault(); if ($('looks').hidden) menu(); } } else if (e.repeat) return; else if (/^Digit[1-5]$/.test(e.code)) emote(+e.code[5]); else if (e.code === 'KeyE' && near) play(near); else if (e.code === 'KeyF' && near) watch(near.id); else if (e.code === 'KeyT') menu('phrases'); else if (e.code === 'KeyM') mute(); else if (e.code === 'Escape') menu();
  });
  addEventListener('keyup', e => held.delete(KEY[e.code])); addEventListener('blur', () => held.clear());
  const view = $('view'), ray = new T.Raycaster(), pt = new T.Vector2();
  view.addEventListener('contextmenu', e => e.preventDefault());
  view.addEventListener('pointerdown', e => {
    S.start(); menu(); if (!mine) return; view.setPointerCapture(e.pointerId);
    if (e.pointerType !== 'mouse' && e.clientX < W * 0.5 && stick.id === null) { Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); const s = $('stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstChild.style.transform = ''; }
    else if (drag.id === null) Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 });
  });
  view.addEventListener('pointermove', e => {
    if (e.pointerId === stick.id) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy); if (l > 46) { dx *= 46 / l; dy *= 46 / l; } stick.dx = dx; stick.dy = dy; $('stick').firstChild.style.transform = `translate(${dx}px, ${dy}px)`; }
    else if (e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy); yaw -= dx * 0.0055; pitch = clamp(pitch + dy * 0.004, -0.12, 0.9); }
  });
  const lift = e => {
    if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; $('stick').hidden = true; } if (e.pointerId !== drag.id) return; drag.id = null;
    if (e.type === 'pointerup' && drag.moved < 7) { ray.setFromCamera(pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam); const hit = ray.intersectObjects(PLACES.filter(p => p.open).map(p => p.screen))[0]; if (hit && hit.distance < 40) watch(hit.object.userData.place.id); }
  };
  view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
  let near = null; $('nplay').onclick = () => near && play(near); $('nwatch').onclick = () => near && watch(near.id); $('wclose').onclick = unwatch; $('wnext').onclick = () => { const f = feeds.get(big); if (f && f.w) f.w.next(); }; $('wplay').onclick = () => { const p = PLACES.find(q => q.id === big); if (p) play(p); };
  function hint(t, s = 6) { $('hint').textContent = t; clearTimeout(hint.t); hint.t = setTimeout(() => { $('hint').textContent = ''; }, s * 1000); }

  const S = Kit.sound({ layers: { water: ['bandpass', 1500, 0.5], sea: ['lowpass', 420, 0.6], fire: ['bandpass', 700, 0.8] }, music: { bpm: 92, swing: 0.24, chords: [[48, 55, 59, 64, 67], [45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [43, 50, 55, 59, 65]], bass: 'x.....o.x.......', arp: '0..2..3...4.3...', lead: 'triangle', arpVol: 0.09, ring: 0.5, up: 12, kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.' } });
  let muted = store.get('muted', false); function showMute() { S.mute(muted); $('bmute').textContent = muted ? 'Sound off' : 'Sound on'; $('bmute').setAttribute('aria-pressed', muted); } function mute() { muted = !muted; store.set('muted', muted); showMute(); } $('bmute').onclick = e => { S.start(); mute(); e.currentTarget.blur(); }; showMute();

  // ---------- every frame ----------
  function draw(dt) {
    A.set(hour()); const night = A.now.night; poolU.value = clock; const flick = 0.85 + 0.15 * Math.sin(clock * 13) * Math.sin(clock * 7.3); for (const [l, n] of glowing) l.intensity = n * smooth(0.05, 0.9, night); fire.intensity = camp.intensity = (14 + 34 * night) * flick; { let b = PLACES[0], bd = 1e9; const m = mine || { x: 0, z: 0 }; for (const p of PLACES) { const d = Math.hypot(m.x - p.nx * p.f, m.z - p.nz * p.f); if (d < bd) { bd = d; b = p; } } door.position.set(b.nx * (b.f - 4), 5, b.nz * (b.f - 4)); door.color.set(b.g.color); }
    const got = land.update(clock, night, mine); if (got >= 0) star(got);
    cube.rotation.y = clock * (calm ? 0.1 : 0.45); cube.position.y = 3.45 + Math.sin(clock * 1.2) * 0.12;
    if (dt > 0) { for (let i = 0; i < 3; i++) { const a = Math.random() * TAU; fx.puff(Math.cos(a) * 1.9, 1.95, Math.sin(a) * 1.9, Math.cos(a) * (1.4 + Math.random()), 2.2 + Math.random() * 1.6, Math.sin(a) * (1.4 + Math.random()), 0.13 + Math.random() * 0.12, 0.85, night > 0.5 ? '#a9c4ff' : '#e6fbff', 7, 0.3); } if (Math.random() < dt * 34) { const [a, b, c] = mine && mine.x < -45 ? campAt : [-18, 0, 18]; fx.puff(a + rnd(0.3), b + 0.55, c + rnd(0.3), rnd(0.25), 1.1 + Math.random() * 1.3, rnd(0.25), 0.5 + Math.random() * 0.4, 0.7, Math.random() < 0.55 ? '#ff9a3c' : '#ffd61f', -1.2, -0.6); }
      const m = mine || { x: 0, z: 0, gy: 0 }, snowy = m.z < -34 && -m.z > Math.abs(m.x) * 0.9; if (snowy && Math.random() < dt * (coarse ? 20 : 45)) fx.puff(m.x + rnd(13), (m.gy || 0) + 5 + Math.random() * 3, m.z + rnd(13), rnd(0.5), -1.4, rnd(0.5), 0.1 + Math.random() * 0.08, 4, '#ffffff', 0, 0);
      if (night > 0.4 && !snowy && Math.random() < dt * 7) fx.puff(m.x + rnd(14), Land.ground(m.x, m.z) + 0.5 + Math.random() * 1.6, m.z + rnd(14), rnd(0.5), 0.25, rnd(0.5), 0.13, 2.6, '#e8ff8a', 0, 0); }
    floor.clear(); const beat = Math.floor(clock * 1.9), co = Math.SQRT1_2; for (let i = 0; i < 49; i++) { const a = (i % 7 - 3) * 1.12, b = (Math.floor(i / 7) - 3) * 1.12, h = Math.abs(Math.sin((i * 37 + beat * 53) * 12.9898) * 43758.5) % 1; tone.copy(deep).lerp(NEON[Math.floor(h * 6)], h > 0.2 ? lerp(0.95, 0.6, (clock * 1.9) % 1) : 0.3); floor.put(FX + (a + b) * co, 0.13, FZ + (b - a) * co, Math.PI / 4, 1, tone); } floor.done();
    if (mine) mine.gy = damp(mine.gy ?? Land.floor(mine.x, mine.z), Land.floor(mine.x, mine.z), 16, dt || 0.016); camera(dt || 0.016); if (--sort < 0) { sort = 90; Kit.twins(scene); } people.draw(dt, clock, cam); fx.update(dt, cam, H * ratio); const f = mine || { x: 0, z: 0 }; if (coarse) { renderer.shadowMap.autoUpdate = false; if (odd = !odd) renderer.shadowMap.needsUpdate = true; } A.follow(cam, f.x - Math.sin(yaw) * 14, f.gy || 0, f.z - Math.cos(yaw) * 14, clock); if (lens) lens.render(scene, cam, clock, 0); else renderer.render(scene, cam);
  }
  function advance(dt) {
    clock += dt; screens(dt); if (big) { tell(); return; } if (mine) { if (!leaving) walk(dt); areas(dt); tell(); }
    const n = mine && !leaving ? nearest() : null; if (n !== near) { near = n; $('near').hidden = !n; if (n) { $('near').firstChild.textContent = n.g.name; $('near').style.setProperty('--c', n.g.color); $('near').style.setProperty('--i', n.g.ink); } }
    draw(dt); if (S.on) { const m = mine || { x: 0, z: 0 }, by = (x, z, r) => Math.max(0, 1 - Math.hypot(m.x - x, m.z - z) / r) ** 2; S.set('water', 0.1 * by(0, 0, 18)); S.set('sea', 0.02 + 0.3 * Math.max(by(m.x, 62, 46), 0), 380 + Math.sin(clock * 0.7) * 160); S.set('fire', 0.14 * Math.max(by(-18, 18, 9), by(campAt[0], campAt[2], 9)) * (0.6 + 0.4 * Math.random())); S.update(by(FX, FZ, 13) > 0.02, 0); }
  }
  let last = 0, sort = 0, lens = Look.make(renderer); function frame(t) { requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (raw > 0.024 && raw < 0.2) slow++; else slow = Math.max(0, slow - 0.5); if (slow > 80 && !big && lens) { slow = 0; if (lens.level > 1) lens.level = 1; else lens = null; } else if (slow > 80 && ratio > 0.8 && !big) { ratio = Math.max(0.75, ratio * 0.8); slow = 0; resize(); } advance(clamp(raw, 0, 0.05)); }

  function enter() {
    document.body.classList.remove('arriving'); $('welcome').hidden = true; const first = !mine; if (first) { const s = saved && Number.isFinite(saved.x) && Number.isFinite(saved.z) ? saved : { x: rnd(2.5), z: 12 + rnd(1), r: 0 }; mine = people.add(MINE, me.name, looks(), s.x, s.z, s.r || 0, 0, true); free(mine); yaw = mine.r; snapCam = true; status(); connect(); }
    else { people.rename(mine, me.name); send({ t: 'me', name: me.name, look: looks() }); } drawLooks(); showStars(); if (first) hint(coarse ? 'Drag on the left to walk, on the right to look around' : 'Arrow keys to walk, Shift to run, drag to look around'); view.focus();
  }
  function welcome() { document.body.classList.add('arriving'); $('welcome').hidden = false; $('wname').value = me.name; $('wname').focus(); }
  $('welcome').querySelector('form').onsubmit = e => { e.preventDefault(); if (!Arcade.setName($('wname').value)) { $('wname').focus(); return; } S.start(); enter(); };
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  (async () => {
    try { await Promise.race([Promise.all([F(40), F(40, 700, ''), F(40, 800)].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]); } catch { /* the fallback font will do */ }
    letters(); PLACES.forEach(buildPlace); scores(); setInterval(() => { if (!document.hidden) scores(); }, 60000); if (me.name) enter(); else { status(); $('here').textContent = 'Welcome'; welcome(); } if (!window.HOLD) requestAnimationFrame(t => { last = t; frame(t); }); window.READY = 1;
  })();
  return { land, scene, free, advance, watch, unwatch, play, people, PLACES, feeds, renderer, cam, held, get mine() { return mine; }, get runs() { return runs; }, set yaw(v) { yaw = v; }, get yaw() { return yaw; }, set pitch(v) { pitch = v; }, cut() { snapCam = true; } };
})();
