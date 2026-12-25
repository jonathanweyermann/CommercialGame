/* The paint wall: anyone can spray on it, and the paint stays. Used by town.js. Where it stands, the cans and what counts as paint are in rules.js.
   What is kept and sent is how the can moved, not a picture: colour, nozzle, a seed for the specks, and 25 points a second. Every page sprays the same wall from it. */
const Mural = (() => {
  const T = THREE, { V, clamp, lerp, damp, merge, at, box, cyl } = Kit, { MURAL } = Rules, { el } = Arcade, $ = id => document.getElementById(id), hyp = Math.hypot;
  const { W, H, wide, tall, base, SIZES, CANS, RATE, PART } = MURAL, NAMES = ['White', 'Black', 'Red', 'Pink', 'Orange', 'Yellow', 'Green', 'Teal', 'Sky blue', 'Blue', 'Purple', 'Brown'];
  const seeded = n => () => { n = n + 0x6d2b79f5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---------- paint on a canvas ----------
  function painter(g, q) { // q: canvas pixels for each unit of the wall
    const stamps = new Map(), drips = [];
    // One puff of the can: a soft middle with grains round it. Four of each, so it never looks stamped.
    function stamp(c, s, v) {
      const id = c * 100 + s * 10 + v; let e = stamps.get(id); if (e) return e; const R = SIZES[s], S = Math.ceil(R * 3.2 * q) + 2, r = seeded(id + 1), k = (e = document.createElement('canvas')).getContext('2d'), m = S / 2; e.width = e.height = S; k.fillStyle = CANS[c];
      const soft = k.createRadialGradient(m, m, 0, m, m, R * q), hex = CANS[c]; [[0, '8c'], [0.45, '70'], [0.75, '2a'], [1, '00']].forEach(([t, a]) => soft.addColorStop(t, hex + a)); k.fillStyle = soft; k.fillRect(0, 0, S, S); k.fillStyle = hex;
      for (let i = 0; i < 14 + R * 1.3; i++) { const d = R * (0.35 + 1.2 * r() * r()), a = r() * 6.283; k.globalAlpha = 0.25 + r() * 0.5; k.beginPath(); k.arc(m + Math.cos(a) * d * q, m + Math.sin(a) * d * q, Math.max(0.5, (0.5 + r() * 1.3) * q), 0, 7); k.fill(); }
      stamps.set(id, e); return e;
    }
    function run(d, to) { g.globalAlpha = 0.95; g.strokeStyle = CANS[d.c]; g.lineCap = 'round'; g.lineWidth = d.w * (1 - 0.35 * to / d.len); g.beginPath(); g.moveTo(d.x, d.y + d.at); g.lineTo(d.x, d.y + to); g.stroke(); d.at = to; if (to >= d.len) { g.fillStyle = CANS[d.c]; g.beginPath(); g.arc(d.x, d.y + d.len, d.w * 0.62, 0, 7); g.fill(); } }
    // Follows one can. The specks and drips come from the seed, in the same order everywhere.
    function pen(k, live) {
      const r = seeded(k.n), R = SIZES[k.s]; let px = 0, py = 0, first = true, wet = 0;
      return (x, y) => {
        if (first) { first = false; px = x; py = y; if (k.j) return; } const d = hyp(x - px, y - py), n = Math.min(80, Math.max(1, Math.ceil(d / (R * 0.3)))), z = R * 1.6 + 1 / q;
        for (let i = 1; i <= n; i++) { const t = i / n; g.globalAlpha = clamp(3.2 / n, 0.5, 1); g.drawImage(stamp(k.c, k.s, Math.floor(r() * 4)), lerp(px, x, t) - z, lerp(py, y, t) - z, z * 2, z * 2); }
        g.fillStyle = CANS[k.c]; for (let i = 0; i < 5; i++) if (r() < 0.55) { const a = r() * 6.283, f = R * (1 + 2 * r() * r()) + 34 * r() * r(), t = r(); g.globalAlpha = 0.85; g.beginPath(); g.arc(lerp(px, x, t) + Math.cos(a) * f, lerp(py, y, t) + Math.sin(a) * f, 0.9 + r() ** 3 * (2.5 + R * 0.09), 0, 7); g.fill(); }
        wet = d < R * 0.35 ? wet + 1 : wet * 0.7; if (wet > 11) { wet -= 6; const e = { c: k.c, x: x + (r() - 0.5) * R * 1.1, y: y + R * 0.3, len: 40 + r() * r() * 300, w: 3 + r() * (2 + R * 0.07), at: 0 }; if (live) drips.push(e); else run(e, e.len); }
        px = x; py = y;
      };
    }
    function drip(dt) { for (let i = drips.length - 1; i >= 0; i--) { const d = drips[i]; run(d, Math.min(d.len, d.at + dt * (30 + (d.len - d.at) * 1.1))); if (d.at >= d.len) drips.splice(i, 1); } return drips.length > 0; }
    return { pen, drip, dry() { drips.length = 0; } };
  }

  function make(scene, A, land, { coarse, calm, fx, S, send, menu }) {
    const q = coarse ? 0.5 : 1, sheet = document.createElement('canvas'), g = sheet.getContext('2d'); sheet.width = W * q; sheet.height = H * q; g.scale(q, q);
    const tex = new T.CanvasTexture(sheet); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const can = painter(g, q);
    function plain() {
      can.dry(); g.globalAlpha = 1; g.fillStyle = '#efe8dc'; g.fillRect(0, 0, W, H); g.fillStyle = '#dccfbd'; g.fillRect(0, H - 46, W, 46);
      g.save(); g.translate(W / 2, H * 0.5); g.fillStyle = '#d5c8b6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 270px "Barlow Condensed", "Arial Narrow", sans-serif'; g.fillText('Grab a can', 0, 0, W * 0.8); g.restore(); dirty = true;
    }
    let dirty = true, drawn = -1, ready = false, title = null, whole = null; // whole: the wall as it came, until someone paints on it
    const F = [Math.sin(MURAL.r), Math.cos(MURAL.r)], X = [Math.cos(MURAL.r), -Math.sin(MURAL.r)], floor = Land.ground(MURAL.x, MURAL.z);

    // ---------- the wall itself ----------
    const G = new T.Group(); G.position.set(MURAL.x, floor, MURAL.z); G.rotation.y = MURAL.r; scene.add(G);
    { const c = '#8d86a3', d = '#1d1438', top = base + tall, parts = [[box(wide + 0.5, base, 0.7), c, at(0, base / 2 - 0.02, -0.2)], [box(wide + 0.3, tall + 0.1, 0.34), d, at(0, base + tall / 2, -0.2)], [box(wide + 0.7, 0.2, 0.62), c, at(0, top + 0.1, -0.2)]];
      for (const s of [-1, 1]) parts.push([box(0.42, top, 0.62), c, at(s * (wide / 2 + 0.22), top / 2, -0.2)], [box(0.5, top * 0.55, 0.9), c, at(s * wide * 0.27, top * 0.27, -0.7, 0.22)]);
      // A crate and some cans at its foot
      const spray = (x, z, h, k, lie) => { const m = lie ? at(x, h + 0.09, z, Math.PI / 2, 0, lie) : at(x, h, z), put = (geo, col, y) => parts.push([geo, col, m.clone().multiply(at(0, y, 0))]); put(cyl(0.09, 0.09, 0.3, 14), CANS[k], lie ? 0 : 0.15); put(cyl(0.05, 0.085, 0.05, 14), '#c9ccd6', lie ? 0.17 : 0.325); put(cyl(0.035, 0.035, 0.07, 10), '#ffffff', lie ? 0.23 : 0.385); };
      const bx = -wide / 2 + 0.8, bz = 0.75; parts.push([box(0.95, 0.5, 0.62), '#b57a45', at(bx, 0.25, bz)], [box(0.99, 0.09, 0.66), '#9a6236', at(bx, 0.38, bz)], [box(0.99, 0.09, 0.66), '#9a6236', at(bx, 0.13, bz)]);
      [[-0.32, -0.13, 2], [-0.1, 0.1, 5], [0.12, -0.12, 8], [0.33, 0.08, 3]].forEach(([x, z, k]) => spray(bx + x, bz + z, 0.5, k)); [[0.95, 0.2, 7], [1.2, -0.1, 4]].forEach(([x, z, k]) => spray(bx + x, bz + z, 0, k)); spray(bx + 1.6, bz + 0.25, 0, 10, 0.7); spray(wide / 2 - 1.2, 0.9, 0, 6, -0.5); spray(wide / 2 - 0.7, 0.6, 0, 9);
      const m = new T.Mesh(merge(parts), new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; G.add(m);
      const sign = new T.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 1024, height: 170 })), k = sign.image.getContext('2d'); title = () => { k.fillStyle = '#ffd61f'; k.beginPath(); k.moveTo(34, 6); k.lineTo(1018, 6); k.lineTo(990, 164); k.lineTo(6, 164); k.fill(); k.fillStyle = d; k.font = 'italic 900 132px "Barlow Condensed", "Arial Narrow", sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('The paint wall', 512, 92); sign.needsUpdate = true; }; title(); sign.colorSpace = T.SRGBColorSpace; sign.anisotropy = 8;
      const s = new T.Mesh(new T.PlaneGeometry(4.6, 0.764), new T.MeshLambertMaterial({ map: sign, transparent: true, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.3, side: T.DoubleSide })); s.position.set(0, top + 0.6, -0.05); G.add(s); }
    const skin = new T.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.2 });
    skin.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 b=vMapUv*vec2(32.,22.); b.x+=.5*mod(floor(b.y),2.); vec2 f=abs(fract(b)-.5), w=fwidth(b); float gap=max(smoothstep(.485-w.x,.485+w.x,f.x),smoothstep(.465-w.y,.465+w.y,f.y))*(1.-smoothstep(.2,.7,max(w.x,w.y))), t=fract(sin(dot(floor(b),vec2(12.9898,78.233)))*43758.5); diffuseColor.rgb*=(.965+.05*t)*(1.-.17*gap); }`); };
    const face = new T.Mesh(new T.PlaneGeometry(wide, tall), skin); face.position.set(0, base + tall / 2, 0); face.receiveShadow = true; G.add(face);
    land.blocks.push([MURAL.x - F[0] * 0.25, MURAL.z - F[1] * 0.25, wide / 2 + 0.45, 0.45, X[0], X[1], base + tall + 0.3]); { const x = -wide / 2 + 1.1, z = 0.75; land.stops.push([MURAL.x + X[0] * x + F[0] * z, MURAL.z + X[1] * x + F[1] * z, 0.62]); }

    // The can in your hand
    const tin = new T.MeshLambertMaterial({ color: CANS[3] }), hand = new T.Group(); hand.add(new T.Mesh(cyl(0.085, 0.085, 0.3, 18), tin), new T.Mesh(merge([[cyl(0.045, 0.085, 0.05, 18), '#c9ccd6', at(0, 0.175, 0)], [cyl(0.034, 0.034, 0.06, 12), '#ffffff', at(0, 0.23, 0)], [box(0.02, 0.02, 0.03), '#1d1438', at(0, 0.235, -0.035)], [cyl(0.087, 0.087, 0.035, 18), '#ffffff', at(0, -0.09, 0)]]), new T.MeshLambertMaterial({ vertexColors: true }))); hand.visible = false; hand.scale.setScalar(1.25); G.add(hand);

    // ---------- the wall as it is kept ----------
    let queue = [], early = [], playing = []; // still to draw, came in while waiting, and other people spraying right now
    const draws = k => { const p = can.pen(k); for (let i = 0; i < k.p.length; i += 2) p(k.p[i], k.p[i + 1]); };
    function load(list, upto = 0) { plain(); playing = []; queue = list.slice(); whole = list.slice(); for (const [k, i] of early) if (i > upto) queue.push(k); early = []; ready = true; }
    function add(k, i = 0) { whole = null; if (!ready) early.push([k, i]); else if (queue.length) queue.push(k); else playing.push({ k, i: 0, t: 0, pen: can.pen(k, true) }); }
    const mist = (x, y, c, n = 1) => { const a = (x / W - 0.5) * wide, b = base + tall * (1 - y / H); for (let i = 0; i < n; i++) { const u = a + Kit.rnd(0.05), f = 0.03 + Math.random() * 0.2; fx.puff(MURAL.x + X[0] * u + F[0] * f, floor + b + Kit.rnd(0.05), MURAL.z + X[1] * u + F[1] * f, F[0] * 0.5 + Kit.rnd(0.5), 0.1 + Kit.rnd(0.4), F[1] * 0.5 + Kit.rnd(0.5), 0.05 + Math.random() * 0.09, 0.35 + Math.random() * 0.3, CANS[c], 0.4, 1.6); } };

    // ---------- your own spraying ----------
    const box_ = $('paint'), keys = new Set(), ray = new T.Raycaster(), pt = new T.Vector2(), plane = new T.Plane(), hit = V(); let me = null, c = 3, s = 1, sure = 0;
    const swatches = CANS.map((v, i) => { const b = el('button'); b.style.setProperty('--sw', v); b.setAttribute('aria-label', NAMES[i]); b.title = NAMES[i]; b.onclick = () => { pick(i); b.blur(); }; $('pcans').append(b); return b; });
    const nozzles = SIZES.map((v, i) => { const b = el('button'); b.append(el('i')); b.firstChild.style.width = b.firstChild.style.height = [7, 14, 25][i] + 'px'; b.setAttribute('aria-label', ['Thin', 'Medium', 'Fat'][i] + ' nozzle'); b.title = ['Thin', 'Medium', 'Fat'][i]; b.onclick = () => { size(i); b.blur(); }; $('pcaps').append(b); return b; });
    function show() { swatches.forEach((b, i) => b.setAttribute('aria-pressed', i === c)); nozzles.forEach((b, i) => b.setAttribute('aria-pressed', i === s)); tin.color.set(CANS[c]); }
    const rattle = () => { for (let i = 0; i < 5; i++) { S.hiss({ t: i * 0.075, len: 0.03, vol: 0.12, f: 3800, type: 'bandpass', q: 3 }); S.tone(98 + i % 2 * 5, { t: i * 0.075, len: 0.03, vol: 0.03 }); } };
    function pick(i) { flush(); c = (i + CANS.length) % CANS.length; if (me) { me.shake = 0.4; rattle(); } show(); } function size(i) { flush(); s = i; show(); }
    function start(o) { if (!ready || me) return false; me = { o, x: W / 2, y: H * 0.45, down: false, id: null, trail: [], t: 0, k: null, pan: 0, to: 0, reach: 0, shake: 0.4 }; const u = (o.x - MURAL.x) * X[0] + (o.z - MURAL.z) * X[1]; me.to = me.pan = clamp(u, -wide / 2, wide / 2); me.x = clamp((u / wide + 0.5) * W, 150, W - 150); hand.visible = true; box_.hidden = false; document.body.classList.add('painting'); rattle(); show(); quiet(); return true; }
    function stop() { if (!me) return; lift(); me = null; wash(false); hand.visible = false; box_.hidden = true; document.body.classList.remove('painting'); keys.clear(); S.set('spray', 0); }
    function quiet() { sure = 0; $('pclean').textContent = 'Clean wall'; }
    $('pclean').onclick = () => { if (!sure) { sure = 1; $('pclean').textContent = 'Clean it all?'; setTimeout(quiet, 4000); return; } quiet(); flush(); send(document.body.classList.contains('solo') ? { t: 'clean' } : { t: 'wash', at: 'all' }); };
    // For the keeper of a shared town: the next tap on the wall takes off everything by whoever painted there
    let washing = false; const wash = on => { washing = on; $('pwash').setAttribute('aria-pressed', on); }; $('pwash').onclick = () => { wash(!washing); $('pwash').blur(); };
    for (const [id, d] of [['pleft', -1], ['pright', 1]]) $(id).onclick = () => { if (me) me.to = clamp(me.to + d * Math.max(1.6, me.half * 1.2), -me.reach, me.reach); };
    // A long stroke goes out in parts, each starting where the last one ended
    function flush() { const k = me && me.k; if (k && k.p.length > (k.j ? 2 : 0)) send({ t: 'paint', k }); if (me) { me.last = k ? k.p.slice(-2) : null; me.k = null; } }
    function begin(joined) { me.k = { c, s, n: Math.floor(Math.random() * 4294967296), p: [] }; if (joined) me.k.j = 1; me.pen = can.pen(me.k, true); if (joined) dot(...me.last); }
    function dot(x, y) { whole = null; me.k.p.push(x, y); me.pen(x, y); dirty = true; }
    function lift() { if (!me) return; if (me.down && me.trail.length) spray(me.trail.length); me.down = false; me.id = null; me.trail = []; if (me.k) flush(); }
    function spray(n) { // n moments of paint, spread over the way the can went since the last one
      const way = me.trail.length ? me.trail : [[me.x, me.y]]; n = Math.min(n, 12); for (let i = 1; i <= n; i++) { const [x, y] = way[Math.min(way.length - 1, Math.ceil(i / n * way.length) - 1)]; if (!me.k) begin(false); else if (me.k.p.length >= PART * 2) { flush(); begin(true); } dot(clamp(Math.round(x), -MURAL.over, W + MURAL.over), clamp(Math.round(y), -MURAL.over, H + MURAL.over)); } me.trail = [];
    }
    function aim(e, cam) { ray.setFromCamera(pt.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); plane.setFromNormalAndCoplanarPoint(hit.set(F[0], 0, F[1]), G.position); if (!ray.ray.intersectPlane(plane, hit)) return null; const u = (hit.x - MURAL.x) * X[0] + (hit.z - MURAL.z) * X[1]; return [(u / wide + 0.5) * W, (1 - (hit.y - floor - base) / tall) * H]; }
    function point(e, cam) { if (!me || (me.id !== null && e.pointerId !== me.id)) return; for (const f of me.down && e.getCoalescedEvents ? [...e.getCoalescedEvents(), e] : [e]) { const a = aim(f, cam); if (!a) continue; [me.x, me.y] = a; if (me.down) me.trail.push(a); } }
    function down(e, cam) { if (!me || me.id !== null || e.button > 0) return; point(e, cam); if (washing) { wash(false); send({ t: 'wash', at: [Math.round(me.x), Math.round(me.y)] }); return; } me.id = e.pointerId; me.down = true; me.trail = []; me.t = 1 / RATE; }
    function up(e) { if (me && e.pointerId === me.id) lift(); }
    const MOVES = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
    function key(code, on, again) { // true when the key was for the wall
      if (!me) return false; if (!on) { keys.delete(code); if (code === 'Space' && me.id === null) lift(); return false; }
      if (MOVES[code]) { keys.add(code); return true; } if (code === 'Space') { if (!again) { me.down = true; me.trail = []; me.t = 1 / RATE; } return true; } if (again) return false;
      if (code === 'KeyC') pick(c + 1); else if (code === 'KeyX') pick(c - 1); else if (/^Digit[1-3]$/.test(code)) size(+code[5] - 1); else return false; return true;
    }
    function camera(cam, w, h, tp, tl) { // straight in front, the whole wall if it fits and a piece of it if not
      const v = Math.tan(cam.fov * Math.PI / 360), u = v * w / h, d = clamp((wide / 2 + 0.45) / u, 2.75 / v, 8), low = h > w ? 0.95 : h < 480 ? 0.42 : 0.62; me.half = d * u; me.reach = Math.max(0, wide / 2 + 0.4 - me.half); $('pleft').hidden = $('pright').hidden = me.reach < 0.3; me.to = clamp(me.to, -me.reach, me.reach); $('pleft').disabled = me.to <= -me.reach + 0.01; $('pright').disabled = me.to >= me.reach - 0.01;
      const x = MURAL.x + X[0] * me.pan, z = MURAL.z + X[1] * me.pan, y = floor + base + tall / 2 - low; tp.set(x + F[0] * d, y + 0.1, z + F[1] * d); tl.set(x, y, z);
    }
    function update(dt) {
      if (!me) return; let mx = 0, my = 0; for (const k of keys) { mx += MOVES[k][0]; my += MOVES[k][1]; } if (mx || my) { const v = (me.down ? 560 : 820) * dt; me.x = clamp(me.x + mx * v, 0, W); me.y = clamp(me.y + my * v, 0, H); if (me.down) me.trail.push([me.x, me.y]); const u = (me.x / W - 0.5) * wide; if (Math.abs(u - me.to) > me.half * 0.7) me.to = u; }
      me.to = clamp(me.to, -me.reach, me.reach); me.pan = damp(me.pan, me.to, 7, dt); if (me.down) { me.t += dt; const n = Math.floor(me.t * RATE); if (n > 0) { me.t -= n / RATE; spray(Math.max(n, Math.min(me.trail.length, 5))); mist(me.x, me.y, c, calm ? 1 : 3); } }
      S.set('spray', me.down ? 0.13 : 0, [6200, 4600, 3200][s]); me.shake = Math.max(0, me.shake - dt);
      const hx = (me.x / W - 0.5) * wide, hy = base + tall * (1 - me.y / H), j = me.shake > 0 && !calm ? Math.sin(me.shake * 70) * 0.05 : 0; hand.position.set(hx, hy - 0.29 + j, 0.42 - (me.down ? 0.03 : 0)); hand.rotation.set(-0.16, 0, j * 1.5);
    }
    function draw(dt, now, night) {
      if (queue.length) { const end = performance.now() + (coarse ? 7 : 10); let i = 0; while (i < queue.length && performance.now() < end) draws(queue[i++]); queue.splice(0, i); dirty = true; }
      for (let i = playing.length - 1; i >= 0; i--) { const r = playing[i]; r.t += dt * RATE * (playing.length > 6 ? 4 : 1.15); while (r.i < r.t && r.i * 2 < r.k.p.length) { r.pen(r.k.p[r.i * 2], r.k.p[r.i * 2 + 1]); if (r.i % 2) mist(r.k.p[r.i * 2], r.k.p[r.i * 2 + 1], r.k.c); r.i++; dirty = true; } if (r.i * 2 >= r.k.p.length) playing.splice(i, 1); }
      if (can.drip(dt)) dirty = true; if (dirty && (now - drawn > (coarse ? 0.08 : 0.04) || now < drawn)) { tex.needsUpdate = true; dirty = false; drawn = now; } skin.emissiveIntensity = 0.2 + night * 0.06;
    }
    plain(); if (document.fonts) document.fonts.load('italic 900 40px "Barlow Condensed"').then(() => { title(); if (!ready) plain(); else if (whole) { plain(); queue = whole.slice(); } }).catch(() => {});
    return { load, add, wait() { ready = false; early = []; }, start, stop, down, up, point, key, camera, update, draw, sheet, get on() { return !!me; }, get ready() { return ready; }, get busy() { return queue.length + playing.length; }, get state() { return me; }, near: MURAL.near };
  }
  return { make };
})();
