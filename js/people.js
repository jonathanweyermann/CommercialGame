/* The people in town. Everyone is drawn from a few shared shapes, so fifty people cost little more than one. */
const People = (() => {
  const T = THREE, { V, clamp, damp, lerp, smooth, TAU } = Kit, MAX = 64;
  const { LOOK, KEYS, DECKS, parse, random, colors } = Arcade.looks;

  // Modelled in Forma: tools/models/townfolk.forma. Limbs hang from their own joint at 0,0,0; everyone faces -z.
  const GEO = {}; for (const [k, name] of Object.entries({ thigh: 'fthigh', shin: 'fshin', shoe: 'fshoe', sole: 'fsole', torso: 'ftorso', hips: 'fhips', sleeve: 'fsleeve', fore: 'ffore', head: 'fhead', face: 'fface', under: 'funder', pack: 'fpack', deck: 'fdeck', deckart: 'fdeckart', Cap: 'fcap', Hair: 'fhair', Beanie: 'fbeanie', Crown: 'tcrown' })) GEO[k] = Forge.geo(name);
  const PAIRS = /thigh|shin|shoe|sole|sleeve|fore/;

  // A name, with the player's level in a box of the other colour in front of it
  function tag(text, own, lv) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 40px "Barlow Condensed", "Arial Narrow", sans-serif'; g.font = font; const b = lv ? Math.max(50, Math.ceil(g.measureText(lv).width) + 24) : 0, w = b + Math.ceil(g.measureText(text).width) + 36; c.width = w; c.height = 58;
    g.font = font; g.fillStyle = own ? '#ffd61f' : '#1d1438'; g.fillRect(0, 0, w, 58); g.fillStyle = own ? '#1d1438' : '#fff'; g.textBaseline = 'middle'; g.fillText(text, b + 18, 31); if (lv) { g.fillRect(4, 4, b - 4, 50); g.fillStyle = own ? '#ffd61f' : '#1d1438'; g.textAlign = 'center'; g.fillText(lv, b / 2 + 2, 31); } return sprite(c, 0.36);
  }
  function bubble(text) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif'; g.font = font; const w = Math.ceil(g.measureText(text).width) + 48; c.width = w; c.height = 98;
    g.font = font; g.fillStyle = '#fff'; g.fillRect(0, 0, w, 74); g.beginPath(); g.moveTo(w / 2 - 16, 73); g.lineTo(w / 2 + 16, 73); g.lineTo(w / 2, 97); g.fill(); g.fillStyle = '#1d1438'; g.textBaseline = 'middle'; g.fillText(text, 24, 40); return sprite(c, 0.62);
  }
  function sprite(c, h) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, fog: false })); s.userData = { w: h * c.width / c.height, h }; s.renderOrder = 5; return s; }
  const drop = s => { if (s) { s.removeFromParent(); s.material.map.dispose(); s.material.dispose(); } };

  const make = (scene, floor, perch = () => null) => {
    const near = matchMedia('(pointer: coarse)').matches ? 13 : 26; // how far away faces are still drawn
    const mat = new T.MeshLambertMaterial({ vertexColors: true }), parts = {}, all = new Map(), base = new T.Matrix4(), m = new T.Matrix4(), up = new T.Matrix4(), e = new T.Euler(), q = new T.Quaternion(), one = V(1, 1, 1), p = V(), dir = V(), col = new T.Color();
    for (const k in GEO) { const n = PAIRS.test(k) ? MAX * 2 : MAX, i = new T.InstancedMesh(GEO[k], mat, n); i.receiveShadow = !/face/.test(k); i.castShadow = !/face|under|sole|pack|hips/.test(k); i.frustumCulled = false; i.count = 0; scene.add(i); parts[k] = i; }
    function put(k, x, y, z, rx, ry, rz, color, from = base) {
      const i = parts[k]; if (i.count >= i.instanceMatrix.count) return; m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one).premultiply(from); i.setMatrixAt(i.count, m); i.setColorAt(i.count, col.set(color)); i.count++;
    }
    // Two jointed pieces: `len` is the length of the first, `r` turns the root joint and `f` the middle one. `ends` ride along with the second.
    const upper = new T.Matrix4(), lower = new T.Matrix4(), set = (k, mx, color) => { const i = parts[k]; if (i.count >= i.instanceMatrix.count) return; i.setMatrixAt(i.count, mx); i.setColorAt(i.count, col.set(color)); i.count++; };
    function limb(x, y, z, r, len, f, first, ends, from) { upper.compose(p.set(x, y, z), q.setFromEuler(e.set(r[0], 0, r[1])), one).premultiply(from); set(first[0], upper, first[1]); lower.compose(p.set(0, -len, 0), q.setFromEuler(e.set(f[0], 0, f[1])), one).premultiply(upper); for (const [k, c] of ends) set(k, lower, c); }
    function add(id, name, look, x, z, r, a, own, lv = 0) { remove(id); const o = { id, n: Math.random() * 6, name, look: parse(look), x, z, r, a: 0, b: 0, st: 0, hop: 0, lean: 0, push: 0, kick: 0, seat: -1, on: 0, tx: x, tz: z, tr: r, v: 0, ph: Math.random() * 6, y: 0, sit: 0, act: 0, t: 0, own, lv, tag: tag(name, own, lv), say: null, sayT: 0 }; pose(o, a); scene.add(o.tag); all.set(id, o); return o; }
    // What someone is doing travels as one number: an emote, or from 10 up a seat on a ride (24 of them, in steps of 30 for each emote).
    function pose(o, n) { const seat = n >= 10 ? (n - 10) % 30 : -1; o.a = seat < 0 ? n : Math.floor((n - 10) / 30); if (seat !== o.seat) { o.seat = seat; o.on = 0; o.from = [o.x, o.gy, o.z]; if (seat < 0) o.gy = undefined; } }
    // A skateboard is a number too: 1 to 6 carried on your back, from 11 riding it, from 21 in the air. The last digit is which board.
    function deck(o, b) { b = b | 0; if (b > 20 && o.b < 21) o.hop = 0.001; o.b = b; }
    const board = new T.Matrix4(), turnY = new T.Matrix4();
    const doing = o => o.seat < 0 ? o.a : 10 + o.a * 30 + o.seat;
    function ride(dt, seats) { // puts everyone on a ride where their seat is now; people sharing a cabin or a chair spread out
      const full = new Map(); for (const o of all.values()) if (o.seat >= 0) { if (!full.has(o.seat)) full.set(o.seat, []); full.get(o.seat).push(o); }
      for (const [seat, list] of full) { const c = seats[seat]; if (!c) continue; list.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0).forEach((o, i) => { const n = Math.min(4, list.length), a = i % n / n * TAU, r = n > 1 ? 0.42 : 0, sx = c.chair ? Math.cos(c.r) * ((i % n) - (n - 1) / 2) * Math.min(0.8, 1.5 / n) : Math.cos(a) * r, sz = c.chair ? -Math.sin(c.r) * ((i % n) - (n - 1) / 2) * Math.min(0.8, 1.5 / n) : Math.sin(a) * r; if (c.chair) o.r = c.r; o.chair = c.chair; o.on = Math.min(1, o.on + dt * 2.2); const k = o.on * o.on * (3 - 2 * o.on), [fx, fy, fz] = o.from; o.x = lerp(fx, c.x + sx, k); o.gy = lerp(fy === undefined ? c.y : fy, c.y, k); o.z = lerp(fz, c.z + sz, k); o.v = 0; }); }
    }
    function remove(id) { const o = all.get(id); if (!o) return; drop(o.tag); drop(o.say); all.delete(id); }
    function rename(o, name, lv = o.lv) { if (o.name === name && o.lv === lv) return; o.name = name; o.lv = lv; drop(o.tag); o.tag = tag(name, o.own, lv); scene.add(o.tag); }
    function say(id, text) { const o = all.get(id); if (!o) return; drop(o.say); o.say = bubble(text); o.sayT = 4.5; scene.add(o.say); }
    function draw(dt, clock, cam) {
      for (const k in parts) parts[k].count = 0;
      for (const o of all.values()) {
        if (!o.own && o.seat >= 0) o.r += o.chair ? 0 : Math.atan2(Math.sin(o.tr - o.r), Math.cos(o.tr - o.r)) * (1 - Math.exp(-11 * dt)); else if (!o.own) { // others arrive ten times a second; glide between
          const px = o.x, pz = o.z; if (Math.hypot(o.tx - o.x, o.tz - o.z) > 8) { o.x = o.tx; o.z = o.tz; } o.x = damp(o.x, o.tx, 9, dt); o.z = damp(o.z, o.tz, 9, dt); const turn = Math.atan2(Math.sin(o.tr - o.r), Math.cos(o.tr - o.r)); o.r += turn * (1 - Math.exp(-11 * dt)); if (dt > 0) o.v = damp(o.v, Math.hypot(o.x - px, o.z - pz) / dt, 12, dt);
        }
        o.t += dt; const aboard = o.seat >= 0, skating = o.b > 10 && !aboard, moving = clamp(o.v / 5, 0, 1.25); o.st = damp(o.st, skating ? 1 : 0, 11, dt); const st = o.st < 0.01 ? 0 : o.st, w = moving * (1 - st), a = o.v > 0.8 && !skating ? 0 : o.a; o.ph += o.v * dt * 1.95 * (1 - st);
        if (dt > 0) { const dv = (o.v - (o.v0 || 0)) / dt, dr = Math.atan2(Math.sin(o.r - (o.r0 ?? o.r)), Math.cos(o.r - (o.r0 ?? o.r))) / dt; o.v0 = o.v; o.r0 = o.r; o.lean = damp(o.lean, clamp(dr * o.v * 0.022, -0.34, 0.34) * st, 8, dt); o.push = damp(o.push, st > 0.5 && dv > 0.35 && !o.hop ? 1 : 0, 6, dt); o.kick = (o.kick + dt * 1.15) % 1; if (o.hop) { o.hop += dt; if (o.hop > 0.62) o.hop = 0; } }
        const fly = o.hop ? Math.sin(o.hop / 0.62 * Math.PI) : 0, lift = st * 0.19 + fly * 0.8, foot = o.push * smooth(0, 0.6, Math.sin(o.kick * TAU)), sweep = Math.cos(o.kick * TAU); if (a === 3 && !aboard) { const p = perch(o.x, o.z, 0.3); o.rest = p ? p[3] : 0; } else if (o.sit < 0.05) o.rest = 0; const chair = aboard ? o.chair : o.rest > 0; o.sit = damp(o.sit, a === 3 || aboard ? 1 : 0, 9, dt); o.act = damp(o.act, a ? 1 : 0, 10, dt);
        const c = LOOK, l = o.look, s = Math.sin(o.ph) * w, beat = clock * 7.4 + o.n, breathe = Math.sin(clock * 1.9 + o.n) * 0.012, dance = a === 2 ? o.act : 0, cheer = a === 4 ? o.act : 0;
        const run = clamp(o.v / 5 - 1, 0, 0.5) * 2, hop = Math.abs(Math.cos(o.ph)) * w * 0.05 + dance * Math.abs(Math.sin(beat)) * 0.09 + cheer * Math.max(0, Math.sin(clock * 8.5 + o.n)) * (aboard ? 0.04 : 0.3), hip = lerp(0.865, o.rest ? o.rest + 0.13 : 0.3, o.sit) + hop - w * 0.035 - dance * 0.05 - st * (0.15 + fly * 0.1) - foot * 0.13, sway = dance * Math.sin(beat) * 0.16;
        if (!o.own && !aboard) { const y = floor(o.x, o.z) + (o.lift || 0); o.gy = o.gy === undefined || Math.abs(y - o.gy) > 3 ? y : damp(o.gy, y, 14, dt); } const gy = o.gy || 0, wear = colors(l), shoe = wear.shoe;
        o.tag.visible = false; cam.getWorldDirection(dir); const far = Math.hypot(o.x - cam.position.x, o.z - cam.position.z), ahead = (o.x - cam.position.x) * dir.x + (o.z - cam.position.z) * dir.z; if (o.hide || far > 150 || (ahead < -3 && far > 12)) { if (o.say) { o.say.visible = false; o.sayT -= dt; if (o.sayT <= 0) { drop(o.say); o.say = null; } } continue; } if (o.say) o.say.visible = true; const close = far < near;
        if (st) { // on the board: it follows the slope and leans into bends, and you stand on it sideways
          const fx = -Math.sin(o.r) * 0.45, fz = -Math.cos(o.r) * 0.45, slope = Math.atan2(floor(o.x + fx, o.z + fz) - floor(o.x - fx, o.z - fz), 0.9), nose = o.hop ? Math.sin(o.hop / 0.62 * TAU) * 0.45 : 0;
          base.makeRotationFromEuler(e.set(0, o.r, o.lean, 'YXZ')).multiply(turnY.makeRotationY(-1.2 * st)).setPosition(o.x, gy + lift, o.z); if (skating) { board.makeRotationFromEuler(e.set(slope * (1 - fly) + nose, o.r, o.lean * 0.6, 'YXZ')).setPosition(o.x, gy + fly * 0.8, o.z); set('deck', board, '#ffffff'); set('deckart', board, DECKS[o.b % 10 - 1] || DECKS[0]); } e.order = 'XYZ';
        } else base.makeRotationY(o.r + dance * Math.sin(beat * 0.5) * 0.45).setPosition(o.x, gy, o.z);
        for (const i of [0, 1]) {
          const k = i ? 1 : -1, step = Math.cos(o.ph) * k, lift = dance * Math.max(0, k * Math.sin(beat)), air = cheer * Math.max(0, Math.sin(clock * 8.5 + o.n));
          const thigh = lerp(-s * k * (0.62 + run * 0.25) + w * 0.12, chair ? 1.45 : 2, o.sit) + lift * 0.75 + air * 0.35 + dance * 0.18, knee = lerp(-Math.max(0, -step) * w * (1 + run * 0.6) - 0.06 - w * 0.1, chair ? -1.25 + Math.sin(clock * 2.1 + o.n + k) * 0.16 : -1.6, o.sit) - lift * 1.1 - air * 0.8 - dance * 0.36;
          const kick = i ? foot : 0, bend = st * (1 + fly * 0.35);
          limb(k * 0.1 + sway * 0.4, hip, 0, [thigh + bend * 0.62 + (i ? -0.17 : 0.24) * foot, k * (0.02 + o.sit * 0.14 + st * 0.25) - kick * (0.22 + sweep * 0.5)], 0.385, [knee - bend * 1.12 + (i ? 1.04 : -0.45) * foot, 0], ['thigh', c.legs[l.legs]], [['shin', c.legs[l.legs]], ['shoe', shoe], ...(close ? [['sole', '#ffffff']] : [])], base);
        }
        const lean = -(0.07 + run * 0.12) * w - st * (0.26 + fly * 0.14 + foot * 0.12); up.makeRotationFromEuler(e.set(lean, s * 0.13 + st * 0.5, -sway)).setPosition(sway * 0.4, hip, 0).premultiply(base);
        put('hips', 0, 0, 0, 0, 0, 0, c.legs[l.legs], up); put('torso', 0, breathe, 0, 0, 0, 0, c.top[l.top], up); if (l.legs % 2) put('pack', 0, breathe, 0, 0, 0, 0, c.hat[(l.hat + 1) % 6], up);
        if (o.b && !skating) for (const k of ['deck', 'deckart']) put(k, 0, 0.36 + breathe, l.legs % 2 ? 0.535 : 0.335, -Math.PI / 2, 0.5, 0, k === 'deck' ? '#ffffff' : DECKS[o.b % 10 - 1] || DECKS[0], up);
        for (const i of [0, 1]) {
          const k = i ? 1 : -1; let rx = s * k * (0.6 + run * 0.35) + o.sit * 0.55, rz = k * (0.13 + w * 0.05 + st * (0.5 + fly * 0.7 + Math.abs(o.lean) * 0.8)), fx = 0.22 + w * 0.35 + run * 0.9 + o.sit * 0.7, fz = 0; const to = (t, a1, a2, a3, a4) => { rx = lerp(rx, a1, t); rz = lerp(rz, a2, t); fx = lerp(fx, a3, t); fz = lerp(fz, a4, t); };
          if (a === 1 && i) to(o.act, 0.2, 2.1, 0, 0.65 + Math.sin(clock * 11) * 0.5); if (dance) to(dance, 0.35, k * (1.15 + Math.sin(beat + (i ? 0 : 2.2)) * 0.7), 0.7, k * (0.7 + Math.sin(beat * 2) * 0.4)); if (cheer) to(cheer, 0.1, k * (2.5 + Math.sin(clock * 13) * 0.12), 0.1, k * 0.25); if (a === 6) to(o.act, i ? 0.62 : 0.85, i ? -0.12 : -0.5, i ? 0.95 : 0.75, i ? -0.25 : 0.1); if (a === 7 && i) to(o.act, 1.75 + Math.sin(clock * 2.3 + o.n) * 0.3, 0.15 + Math.sin(clock * 1.7 + o.n) * 0.35, 0.25, 0); if (a === 5) to(o.act, 0.75, k * 0.12, 0.95, -k * (0.52 + Math.sin(clock * 19) * 0.22));
          limb(k * 0.245, 0.535 + breathe, 0, [rx, rz], 0.25, [fx, fz], ['sleeve', c.top[l.top]], [['fore', c.skin[l.skin]]], up); if (a === 6 && i) (o.hand = o.hand || V()).set(0, -0.25, -0.03).applyMatrix4(lower); // where the rod goes
        }
        const hy = 0.68 + breathe, nod = dance * Math.sin(beat * 2) * 0.1 - lean * 0.7, hz = sway * 0.8; for (const [k, color] of [['head', c.skin[l.skin]], ...(close ? [['face', '#ffffff']] : []), ...(l.style === 1 ? [] : [['under', wear.hair]]), [c.style[l.style], wear.hat]]) put(k, 0, hy, 0, nod, st * 0.68, hz, color, up);
        const top = gy + lift + hip + (aboard && !o.chair ? 2 : 1.3), d = cam.position.distanceTo(o.tag.position), k = clamp(d / 11, 0.75, 2.1); o.tag.position.set(o.x, top + 0.12 + 0.18 * k, o.z); o.tag.scale.set(o.tag.userData.w * k, o.tag.userData.h * k, 1); o.tag.visible = d < 45 && !o.quiet;
        if (o.say) { o.sayT -= dt; if (o.sayT <= 0) { drop(o.say); o.say = null; } else { const pop = clamp((4.5 - o.sayT) * 7, 0.01, 1) * k; o.say.position.set(o.x, top + 0.3 + 0.36 * k + 0.36 * k, o.z); o.say.scale.set(o.say.userData.w * pop, o.say.userData.h * pop, 1); } }
      }
      for (const k in parts) { parts[k].instanceMatrix.needsUpdate = true; if (parts[k].instanceColor) parts[k].instanceColor.needsUpdate = true; }
    }
    return { all, add, remove, rename, say, draw, pose, deck, doing, ride, parse, clear(but) { for (const [id, o] of [...all]) if (id !== but && !o.npc) remove(id); } };
  };
  return { make, LOOK, KEYS, parse, random };
})();
