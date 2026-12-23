/* The people in town. Everyone is drawn from a few shared shapes, so fifty people cost little more than one. */
const People = (() => {
  const T = THREE, { V, clamp, damp, lerp, TAU } = Kit, MAX = 64;
  const LOOK = {
    top: ['#ffd61f', '#1546d8', '#ff5a7a', '#00a79d', '#ff8a1f', '#8a5cff'], legs: ['#2c3f8f', '#1d1438', '#6b5b4b', '#e8e2f5', '#2f7d5a'], style: ['Cap', 'Hair', 'Beanie', 'Crown'],   // the crown is for finding every star
    hat: ['#ff5a7a', '#3a2417', '#ffcf5a', '#1d1438', '#c4522a', '#5ec8f2'], skin: ['#f2c39c', '#d99a6c', '#a86a43', '#6d4128']
  }, KEYS = Object.keys(LOOK);
  const parse = s => { const o = {}; KEYS.forEach((k, i) => { const n = parseInt(String(s)[i], 10); o[k] = (Number.isFinite(n) ? n : 0) % LOOK[k].length; }); return o; };
  const random = () => KEYS.map(k => Math.floor(Math.random() * (k === 'style' ? 3 : LOOK[k].length))).join('');

  // Modelled in Forma: tools/models/townfolk.forma. Limbs hang from their own joint at 0,0,0; everyone faces -z.
  const GEO = {}; for (const [k, name] of Object.entries({ thigh: 'fthigh', shin: 'fshin', shoe: 'fshoe', sole: 'fsole', torso: 'ftorso', hips: 'fhips', sleeve: 'fsleeve', fore: 'ffore', head: 'fhead', face: 'fface', under: 'funder', pack: 'fpack', Cap: 'fcap', Hair: 'fhair', Beanie: 'fbeanie', Crown: 'tcrown' })) GEO[k] = Forge.geo(name);
  const PAIRS = /thigh|shin|shoe|sole|sleeve|fore/, LOCKS = ['#3a2417', '#1d1420', '#8a4a26', '#d9a85a'];

  function tag(text, own) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 40px "Barlow Condensed", "Arial Narrow", sans-serif'; g.font = font; const w = Math.ceil(g.measureText(text).width) + 36; c.width = w; c.height = 58;
    g.font = font; g.fillStyle = own ? '#ffd61f' : '#1d1438'; g.fillRect(0, 0, w, 58); g.fillStyle = own ? '#1d1438' : '#fff'; g.textBaseline = 'middle'; g.fillText(text, 18, 31); return sprite(c, 0.36);
  }
  function bubble(text) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif'; g.font = font; const w = Math.ceil(g.measureText(text).width) + 48; c.width = w; c.height = 98;
    g.font = font; g.fillStyle = '#fff'; g.fillRect(0, 0, w, 74); g.beginPath(); g.moveTo(w / 2 - 16, 73); g.lineTo(w / 2 + 16, 73); g.lineTo(w / 2, 97); g.fill(); g.fillStyle = '#1d1438'; g.textBaseline = 'middle'; g.fillText(text, 24, 40); return sprite(c, 0.62);
  }
  function sprite(c, h) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, fog: false })); s.userData = { w: h * c.width / c.height, h }; s.renderOrder = 5; return s; }
  const drop = s => { if (s) { s.removeFromParent(); s.material.map.dispose(); s.material.dispose(); } };

  const make = (scene, floor) => {
    const near = matchMedia('(pointer: coarse)').matches ? 13 : 26; // how far away faces are still drawn
    const mat = new T.MeshLambertMaterial({ vertexColors: true }), parts = {}, all = new Map(), base = new T.Matrix4(), m = new T.Matrix4(), up = new T.Matrix4(), e = new T.Euler(), q = new T.Quaternion(), one = V(1, 1, 1), p = V(), dir = V(), col = new T.Color();
    for (const k in GEO) { const n = PAIRS.test(k) ? MAX * 2 : MAX, i = new T.InstancedMesh(GEO[k], mat, n); i.receiveShadow = !/face/.test(k); i.castShadow = !/face|under|sole|pack|hips/.test(k); i.frustumCulled = false; i.count = 0; scene.add(i); parts[k] = i; }
    function put(k, x, y, z, rx, ry, rz, color, from = base) {
      const i = parts[k]; if (i.count >= i.instanceMatrix.count) return; m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one).premultiply(from); i.setMatrixAt(i.count, m); i.setColorAt(i.count, col.set(color)); i.count++;
    }
    // Two jointed pieces: `len` is the length of the first, `r` turns the root joint and `f` the middle one. `ends` ride along with the second.
    const upper = new T.Matrix4(), lower = new T.Matrix4(), set = (k, mx, color) => { const i = parts[k]; if (i.count >= i.instanceMatrix.count) return; i.setMatrixAt(i.count, mx); i.setColorAt(i.count, col.set(color)); i.count++; };
    function limb(x, y, z, r, len, f, first, ends, from) { upper.compose(p.set(x, y, z), q.setFromEuler(e.set(r[0], 0, r[1])), one).premultiply(from); set(first[0], upper, first[1]); lower.compose(p.set(0, -len, 0), q.setFromEuler(e.set(f[0], 0, f[1])), one).premultiply(upper); for (const [k, c] of ends) set(k, lower, c); }
    function add(id, name, look, x, z, r, a, own) { remove(id); const o = { id, n: Math.random() * 6, name, look: parse(look), x, z, r, a, tx: x, tz: z, tr: r, v: 0, ph: Math.random() * 6, y: 0, sit: 0, act: 0, t: 0, own, tag: tag(name, own), say: null, sayT: 0 }; scene.add(o.tag); all.set(id, o); return o; }
    function remove(id) { const o = all.get(id); if (!o) return; drop(o.tag); drop(o.say); all.delete(id); }
    function rename(o, name) { if (o.name === name) return; o.name = name; drop(o.tag); o.tag = tag(name, o.own); scene.add(o.tag); }
    function say(id, text) { const o = all.get(id); if (!o) return; drop(o.say); o.say = bubble(text); o.sayT = 4.5; scene.add(o.say); }
    function draw(dt, clock, cam) {
      for (const k in parts) parts[k].count = 0;
      for (const o of all.values()) {
        if (!o.own) { // others arrive ten times a second; glide between
          const px = o.x, pz = o.z; if (Math.hypot(o.tx - o.x, o.tz - o.z) > 8) { o.x = o.tx; o.z = o.tz; } o.x = damp(o.x, o.tx, 9, dt); o.z = damp(o.z, o.tz, 9, dt); const turn = Math.atan2(Math.sin(o.tr - o.r), Math.cos(o.tr - o.r)); o.r += turn * (1 - Math.exp(-11 * dt)); if (dt > 0) o.v = damp(o.v, Math.hypot(o.x - px, o.z - pz) / dt, 12, dt);
        }
        o.t += dt; const w = clamp(o.v / 5, 0, 1.25), a = o.v > 0.8 ? 0 : o.a; o.ph += o.v * dt * 1.95; o.sit = damp(o.sit, a === 3 ? 1 : 0, 9, dt); o.act = damp(o.act, a ? 1 : 0, 10, dt);
        const c = LOOK, l = o.look, s = Math.sin(o.ph) * w, beat = clock * 7.4 + o.n, breathe = Math.sin(clock * 1.9 + o.n) * 0.012, dance = a === 2 ? o.act : 0, cheer = a === 4 ? o.act : 0;
        const run = clamp(o.v / 5 - 1, 0, 0.5) * 2, hop = Math.abs(Math.cos(o.ph)) * w * 0.05 + dance * Math.abs(Math.sin(beat)) * 0.09 + cheer * Math.max(0, Math.sin(clock * 8.5 + o.n)) * 0.3, hip = lerp(0.865, 0.3, o.sit) + hop - w * 0.035 - dance * 0.05, sway = dance * Math.sin(beat) * 0.16;
        if (!o.own) { const y = floor(o.x, o.z); o.gy = o.gy === undefined || Math.abs(y - o.gy) > 3 ? y : damp(o.gy, y, 14, dt); } const gy = o.gy || 0, shoe = c.top[(l.top + 2) % 6];
        o.tag.visible = false; cam.getWorldDirection(dir); const far = Math.hypot(o.x - cam.position.x, o.z - cam.position.z), ahead = (o.x - cam.position.x) * dir.x + (o.z - cam.position.z) * dir.z; if (o.hide || far > 150 || (ahead < -3 && far > 12)) { if (o.say) { o.say.visible = false; o.sayT -= dt; if (o.sayT <= 0) { drop(o.say); o.say = null; } } continue; } if (o.say) o.say.visible = true; const close = far < near;
        base.makeRotationY(o.r + dance * Math.sin(beat * 0.5) * 0.45).setPosition(o.x, gy, o.z);
        for (const i of [0, 1]) {
          const k = i ? 1 : -1, step = Math.cos(o.ph) * k, lift = dance * Math.max(0, k * Math.sin(beat)), air = cheer * Math.max(0, Math.sin(clock * 8.5 + o.n));
          const thigh = lerp(-s * k * (0.62 + run * 0.25) + w * 0.12, 2, o.sit) + lift * 0.75 + air * 0.35 + dance * 0.18, knee = lerp(-Math.max(0, -step) * w * (1 + run * 0.6) - 0.06 - w * 0.1, -1.6, o.sit) - lift * 1.1 - air * 0.8 - dance * 0.36;
          limb(k * 0.1 + sway * 0.4, hip, 0, [thigh, k * (0.02 + o.sit * 0.14)], 0.385, [knee, 0], ['thigh', c.legs[l.legs]], [['shin', c.legs[l.legs]], ['shoe', shoe], ...(close ? [['sole', '#ffffff']] : [])], base);
        }
        const lean = -(0.07 + run * 0.12) * w; up.makeRotationFromEuler(e.set(lean, s * 0.13, -sway)).setPosition(sway * 0.4, hip, 0).premultiply(base);
        put('hips', 0, 0, 0, 0, 0, 0, c.legs[l.legs], up); put('torso', 0, breathe, 0, 0, 0, 0, c.top[l.top], up); if (l.legs % 2) put('pack', 0, breathe, 0, 0, 0, 0, c.hat[(l.hat + 1) % 6], up);
        for (const i of [0, 1]) {
          const k = i ? 1 : -1; let rx = s * k * (0.6 + run * 0.35) + o.sit * 0.55, rz = k * (0.13 + w * 0.05), fx = 0.22 + w * 0.35 + run * 0.9 + o.sit * 0.7, fz = 0; const to = (t, a1, a2, a3, a4) => { rx = lerp(rx, a1, t); rz = lerp(rz, a2, t); fx = lerp(fx, a3, t); fz = lerp(fz, a4, t); };
          if (a === 1 && i) to(o.act, 0.2, 2.1, 0, 0.65 + Math.sin(clock * 11) * 0.5); if (dance) to(dance, 0.35, k * (1.15 + Math.sin(beat + (i ? 0 : 2.2)) * 0.7), 0.7, k * (0.7 + Math.sin(beat * 2) * 0.4)); if (cheer) to(cheer, 0.1, k * (2.5 + Math.sin(clock * 13) * 0.12), 0.1, k * 0.25); if (a === 5) to(o.act, 0.75, k * 0.12, 0.95, -k * (0.52 + Math.sin(clock * 19) * 0.22));
          limb(k * 0.245, 0.535 + breathe, 0, [rx, rz], 0.25, [fx, fz], ['sleeve', c.top[l.top]], [['fore', c.skin[l.skin]]], up);
        }
        const hy = 0.68 + breathe, nod = dance * Math.sin(beat * 2) * 0.1 - lean * 0.7, hz = sway * 0.8; for (const [k, color] of [['head', c.skin[l.skin]], ...(close ? [['face', '#ffffff']] : []), ...(l.style === 1 ? [] : [['under', LOCKS[(l.hat + l.skin) % 4]]]), [c.style[l.style], l.style === 3 ? '#ffc81f' : c.hat[l.hat]]]) put(k, 0, hy, 0, nod, 0, hz, color, up);
        const top = gy + hip + 1.3, d = cam.position.distanceTo(o.tag.position), k = clamp(d / 11, 0.75, 2.1); o.tag.position.set(o.x, top + 0.12 + 0.18 * k, o.z); o.tag.scale.set(o.tag.userData.w * k, o.tag.userData.h * k, 1); o.tag.visible = d < 45;
        if (o.say) { o.sayT -= dt; if (o.sayT <= 0) { drop(o.say); o.say = null; } else { const pop = clamp((4.5 - o.sayT) * 7, 0.01, 1) * k; o.say.position.set(o.x, top + 0.3 + 0.36 * k + 0.36 * k, o.z); o.say.scale.set(o.say.userData.w * pop, o.say.userData.h * pop, 1); } }
      }
      for (const k in parts) { parts[k].instanceMatrix.needsUpdate = true; if (parts[k].instanceColor) parts[k].instanceColor.needsUpdate = true; }
    }
    return { all, add, remove, rename, say, draw, parse, clear(but) { for (const id of [...all.keys()]) if (id !== but) remove(id); } };
  };
  return { make, LOOK, KEYS, parse, random };
})();
