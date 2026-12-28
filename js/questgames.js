/* The small games that come with the quests: a tune, buckets, snowballs, a race, soup, pigeons, stars in the skate park and a boat in the dark. Used by quests.js.
   Every game has start() and update(dt), and calls win() or lose(why). `still` ones keep you on one spot and may have a camera, keys and taps of their own.
   What there is to tune is at the top of each game. */
const QuestGames = (() => {
  const T = THREE, { V, clamp, lerp, damp, smooth, rnd, merge, at, box, cyl, TAU } = Kit, hyp = Math.hypot, H = Math.SQRT1_2, any = n => Math.floor(Math.random() * n);
  // Where people and things stand, also needed by quests.js
  const SPOT = { buckets: [8.8, 95.2], pen: [-89.6, 28], mesa: [-86.2, 30.6] };

  function make(t, ui, { win, lose }) { // t: the town (see town.js), ui: the bar at the top and the buttons
    const { scene, land, people, fx, S, coarse, calm } = t, made = new Map(), has = name => !!(globalThis.MODELS || {})[name], hide = o => { if (o) o.visible = false; };
    // Copies of one model, made when first needed. A plain block stands in for a model that is not there, until it is.
    function props(key, name, n, mat) {
      let p = made.get(key); const there = has(name); if (p && (p.real || !there)) return p; if (p) p.mesh.removeFromParent();
      p = Forge.props(there ? name : merge([[box(0.5, 0.5, 0.5), '#ffffff', at(0, 0.25, 0)]]), mat || null, n, false); p.real = there; p.mesh.frustumCulled = false; scene.add(p.mesh); made.set(key, p); return p;
    }
    const off = (...keys) => { for (const k of keys) { const p = made.get(k); if (p) { p.clear(); p.done(); } } };
    const mesh = (key, build) => { let m = made.get(key); if (!m) { made.set(key, m = build()); m.visible = false; scene.add(m); } return m; };
    const gold = () => new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ff9d00', emissiveIntensity: 0.45 });
    const glow = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    // A pillar of light over the place to go to
    const pillar = () => mesh('pillar', () => { const g = new T.CylinderGeometry(1, 1.15, 8, 28, 1, true); g.translate(0, 4, 0); const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = (1 - p.getY(i) / 8) ** 1.5; c.push(k, k, k); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, glow('#ffd61f', 0.6)); m.material.vertexColors = true; m.renderOrder = 4; return m; });
    const point = ([x, z]) => { const p = pillar(); p.position.set(x, Land.floor(x, z), z); p.visible = true; };
    const burst = (x, y, z, n, color, more = '#ffffff', up = 4) => { for (let i = 0; i < n; i++) fx.puff(x + rnd(0.3), y, z + rnd(0.3), rnd(3.4), 1 + Math.random() * up, rnd(3.4), 0.13 + Math.random() * 0.14, 0.8, i % 3 ? color : more, 6, 0.2); };
    const good = (n = 72) => { S.tone(n, { len: 0.18 }); S.tone(n + 7, { t: 0.07, len: 0.26 }); }, bad = () => { S.tone(50, { len: 0.22, vol: 0.24 }); S.tone(45, { t: 0.1, len: 0.3, vol: 0.24 }); };
    const secs = s => `${Math.max(0, Math.ceil(s))} s`, hearts = n => `${'\u2665'.repeat(Math.max(0, n))}`;

    // ---------- Juno: a tune to play back ----------
    // It grows by one note at a time. A wrong note costs a heart and the tune plays again.
    const echo = (() => {
      const FROM = 2, GOAL = 7, HEARTS = 3, C = ['#ff5a9a', '#ffd61f', '#27e0d0', '#8a6cff'], NOTES = [60, 64, 67, 72], on = (f, s) => [18 + (f + s) * H, 18 + (f - s) * H], AT = [-2.05, -0.7, 0.7, 2.05].map(s => on(3.7, -s));
      let tune, step, left, st, wait, lit, litT, pads = [];
      const discs = () => mesh('discs', () => { const g = new T.Group(); AT.forEach(([x, z], i) => { const d = new T.Mesh(cyl(0.6, 0.66, 0.14, 28), new T.MeshBasicMaterial({ color: C[i] })), c = new T.CylinderGeometry(0.52, 0.52, 3, 24, 1, true); c.translate(0, 1.5, 0); const b = new T.Mesh(c, glow(C[i], 0.55)); d.position.set(x, 0.28, z); b.position.set(x, 0.32, z); b.visible = false; b.renderOrder = 4; g.add(d, b); }); return g; });
      const tell = () => ui.pills([`Notes ${tune.length} of ${GOAL}`, hearts(left)]);
      function light(k, len) { lit = k; litT = len; S.tone(NOTES[k], { len: len + 0.12, vol: 0.3, exact: true }); }
      function show() { st = 'show'; step = 0; wait = 0.75; ui.say('Watch and listen'); tell(); }
      function press(k) {
        if (st !== 'you') return; light(k, 0.24); if (k !== tune[step]) { left--; bad(); tell(); if (left <= 0) { st = 'over'; lose(`Not quite. You got to ${tune.length} notes.`); return; } st = 'wait'; wait = 0.9; ui.say('Not that one. Here it is again', true); return; }
        if (++step < tune.length) return; if (tune.length >= GOAL) { st = 'over'; win(); return; } st = 'wait'; wait = 0.55; tune.push(any(4)); good(76); ui.say('Yes! One more note');
      }
      return {
        still: true,
        start() { tune = Array.from({ length: FROM }, () => any(4)); left = HEARTS; lit = -1; litT = 0; st = 'wait'; wait = 0.2; discs().visible = true; t.stand(...on(1.2, 0), -Math.PI * 0.75); t.mine.hide = true; pads = ui.pads(C.map((c, i) => ({ text: String(i + 1), color: c, name: `Light ${i + 1}`, down: () => press(i) }))); tell(); },
        update(dt) {
          if ((litT -= dt) <= 0) lit = -1; if (st === 'wait' && (wait -= dt) <= 0) show();
          else if (st === 'show' && (wait -= dt) <= 0) { if (step < tune.length) { const gap = lerp(0.62, 0.44, (tune.length - FROM) / (GOAL - FROM)); light(tune[step++], gap * 0.62); wait = step < tune.length ? gap : gap + 0.1; } else { st = 'you'; step = 0; ui.say('Your turn'); } }
          discs().children.forEach((m, i) => { const k = i >> 1, on = lit === k; if (i % 2) m.visible = on; else { m.position.y = on ? 0.34 : 0.28; m.material.color.set(C[k]).multiplyScalar(on ? 1.25 : 0.5); } }); pads.forEach((b, i) => { if (b.classList.contains('lit') !== (lit === i)) b.classList.toggle('lit', lit === i); });
        },
        key(code) { const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code); if (k < 0) return false; press(k); return true; },
        camera(tp, tl, W, Hh) { const f = W < Hh ? -5.6 : -3.4, [x, z] = on(f, 0), [a, b] = on(3.6, 0); tp.set(x, W < Hh ? 4.4 : 3.2, z); tl.set(a, W < Hh ? 0.7 : 0.9, b); },
        end() { t.mine.hide = false; hide(made.get('discs')); }, get state() { return { st, tune, step, left }; }
      };
    })();

    // ---------- Rosa: which bucket has the star ----------
    const buckets = (() => {
      const HITS = 5, MISSES = 3, GAP = 0.62, [bx, bz] = SPOT.buckets, y = Land.floor(bx, bz), top = y + 0.81, pace = r => Math.max(0.29, 0.6 - r * 0.055), moves = r => Math.min(8, 3 + r);
      let slot, star, hits, misses, round, st, wait, a, b, k, left, up, chosen, last;
      const z = s => bz + (1 - s) * GAP;
      // The table stands there all the time, so you can see her stall from the pier
      function stage() { if (made.has('stall') || !has('gtable')) return; const p = props('stall', 'gtable', 1); p.put(bx, y, bz, 0, [0.95, 1, 1.75], '#ff5a7a'); p.done(); slot = [0, 1, 2]; up = [0, 0, 0]; draw(); }
      function draw() {
        const p = props('pails', 'gbucket', 3), s = props('prize', 'tstar', 1, gold()); p.clear(); s.clear();
        for (let i = 0; i < 3; i++) { let px = bx, pz = z(slot[i]); if (st === 'mix' && (i === a || i === b)) { const e = clamp(k, 0, 1), q = e * e * (3 - 2 * e), from = slot[i], to = slot[i === a ? b : a]; pz = lerp(z(from), z(to), q); px += Math.sin(q * Math.PI) * (i === a ? 0.3 : -0.3); } const h = up[i]; p.put(px - h * 0.12, top + 0.47 + h * 0.75, pz, 0, 1.25, ['#1f8bff', '#1f8bff', '#1f8bff'][i], Math.PI + h * 0.35); if (i === star && h > 0.04) s.put(px, top + 0.16, pz, Math.PI / 2, 0.3); }
        p.done(); s.done();
      }
      const tell = () => ui.pills([`Found ${hits} of ${HITS}`, `Misses ${misses} of ${MISSES}`]);
      function next() { round++; st = 'peek'; wait = round ? 0.95 : 1.4; star = any(3); chosen = -1; last = -1; left = moves(round); ui.say('Remember where the star is'); ui.able(false); tell(); }
      function shuffle() { const pairs = [[0, 1], [0, 2], [1, 2]]; let i; do i = any(3); while (i === last && Math.random() < 0.7); last = i; [a, b] = pairs[i]; if (Math.random() < 0.5) [a, b] = [b, a]; k = 0; st = 'mix'; S.tone(48 + any(4) * 2, { len: 0.05, vol: 0.12 }); }
      function choose(s) { if (st !== 'pick') return; chosen = slot.indexOf(s); st = 'show'; wait = 1.35; ui.able(false); if (chosen === star) { hits++; good(74 + hits); burst(bx, top + 0.3, z(s), 14, '#ffd61f'); ui.say(['There it is!', 'Again!', 'You are good at this', 'Stop blinking? You did not blink once', 'That is five!'][hits - 1] || 'Yes!'); } else { misses++; bad(); ui.say(['Not that one', 'Nope. It was right there', 'My round'][misses - 1], true); } tell(); }
      return {
        still: true, stage,
        start() { stage(); hits = misses = 0; round = -1; slot = [0, 1, 2]; up = [0, 0, 0]; star = -1; t.stand(bx + 1.75, bz, Math.PI / 2); t.mine.hide = true; ui.pads(['Left', 'Middle', 'Right'].map((n, i) => ({ text: n, fn: () => choose(i) }))); next(); },
        update(dt) {
          for (let i = 0; i < 3; i++) up[i] = damp(up[i], (st === 'peek' && i === star && wait > 0.25) || (st === 'show' && (i === chosen || (i === star && wait < 0.95))) ? 1 : 0, 13, dt);
          if (st === 'mix') { k += dt / pace(round); if (k >= 1) { [slot[a], slot[b]] = [slot[b], slot[a]]; if (--left > 0) shuffle(); else { st = 'pick'; ui.say('Where is it?'); ui.able(true); } } }
          else if (st === 'peek' && (wait -= dt) <= 0) { ui.say('Keep your eyes on it'); shuffle(); }
          else if (st === 'show' && (wait -= dt) <= 0) { if (hits >= HITS) { st = 'over'; win(); } else if (misses >= MISSES) { st = 'over'; lose('Rosa wins this time. Your eyes were on her, not on the star.'); } else next(); }
          draw();
        },
        key(code) { const s = { Digit1: 0, Digit2: 1, Digit3: 2, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 1, ArrowRight: 2 }[code]; if (s === undefined) return false; choose(s); return true; },
        down(e) { if (st !== 'pick') return; let best = -1, bd = Math.max(56, innerWidth * 0.12); for (let s = 0; s < 3; s++) { const [px, py] = t.screen(bx, top + 0.3, z(s)), d = hyp(px - e.clientX, (py - e.clientY) * 0.7); if (d < bd) { bd = d; best = s; } } if (best >= 0) choose(best); },
        camera(tp, tl, W, Hh) { const tall = W < Hh; tp.set(bx + (tall ? 2.75 : 2.3), y + (tall ? 2.5 : 2.2), bz); tl.set(bx - 0.25, y + (tall ? 0.85 : 0.8), bz); },
        end() { st = 'idle'; t.mine.hide = false; star = -1; up = [0, 0, 0]; draw(); }, get state() { return { st, hits, misses, round, at: star < 0 ? -1 : slot[star] }; }
      };
    })();

    // ---------- Per: snowmen on the frozen lake ----------
    const snow = (() => {
      const TIME = 28, GOAL = 15, WAIT = 0.3, SIZE = 0.62, ME = [-20.6, -75.4], ICE = 0.15, LANES = [7.5, 11, 14.5], SLOPE = Math.tan(0.31); // the snowmen keep to what a phone held upright can see
      let men, balls, time, hits, due, cool, cur, keys, ring;
      const ray = new T.Raycaster(), pt = new T.Vector2(), o = V(), d = V();
      function come() {
        const free = LANES.map((_, i) => i).filter(i => !men.some(m => m.lane === i && Math.abs(m.z - m.from) < 3)); if (!free.length) return; const lane = free[any(free.length)], far = LANES[lane], wide = far * SLOPE * 0.92, s = Math.random() < 0.5 ? -1 : 1, v = lerp(1.7, 3.3, 1 - time / TIME) * (0.85 + Math.random() * 0.4) * (0.75 + lane * 0.2);
        men.push({ lane, x: ME[0] - far, z: ME[1] + s * wide, from: ME[1] + s * wide, to: ME[1] - s * wide, v: -s * v, up: 0, n: Math.random() * 6 });
      }
      function draw() {
        const p = props('snowmen', 'tsnowman', 8), q = props('snowballs', 'none', 8, new T.MeshLambertMaterial({ color: '#ffffff' })); if (!q.round) { q.round = true; q.mesh.geometry = new T.SphereGeometry(0.17, 10, 8); }
        p.clear(); q.clear(); for (const m of men) p.put(m.x, ICE - 1.75 * (1 - smooth(0, 1, m.up)), m.z, Math.PI / 2, SIZE, '#ffffff', 0, Math.sin(time * 5 + m.n) * 0.07); for (const b of balls) { const e = b.t / b.len; q.put(lerp(b.x, b.tx, e), lerp(b.y, b.ty, e) + Math.sin(e * Math.PI) * b.arc, lerp(b.z, b.tz, e)); } p.done(); q.done();
      }
      const tell = () => { ui.pills([`Hits ${hits} of ${GOAL}`, secs(time)]); ui.time(time / TIME); };
      function toss(px, py) { // throws at a point on the screen. A snowman close to it gives the distance, and half of the lead
        if (cool > 0 || time <= 0) return; cool = WAIT; ray.setFromCamera(pt.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), t.cam); o.copy(ray.ray.origin); d.copy(ray.ray.direction);
        let far = d.y < -0.01 ? (ICE + 0.7 - o.y) / d.y : 60, lead = 0; far = Math.min(far, 24 / Math.max(0.2, -d.x)); let bd = 0.95; for (const m of men) { if (m.up < 0.5 || d.x > -0.05) continue; const k = (m.x - o.x) / d.x, off = Math.abs(o.z + d.z * k - m.z), hy = o.y + d.y * k; if (hy > -0.7 && hy < 2.9 && off < bd) { bd = off; far = k; lead = m.v; } }
        const tx = o.x + d.x * far, tz = o.z + d.z * far, dist = hyp(tx - ME[0], tz - ME[1]), len = 0.24 + dist * 0.016; balls.push({ x: ME[0] - 0.4, y: ICE + 1.5, z: ME[1] - 0.3, tx, ty: clamp(o.y + d.y * far, ICE + 0.2, 6), tz: tz + lead * len * 0.5, len, t: 0, arc: 0.3 + dist * 0.04 }); S.hiss({ len: 0.12, vol: 0.12, f: 1500, type: 'bandpass' });
      }
      return {
        still: true,
        start() { men = []; balls = []; time = TIME; hits = 0; due = 0; cool = 0; keys = new Set(); cur = null; t.stand(...ME, Math.PI / 2); t.mine.hide = true; ui.pads([]); ui.say(coarse ? 'Tap where you want to throw' : 'Click to throw, or arrow keys and Space'); ring = null; tell(); draw(); },
        update(dt) {
          const was = Math.ceil(time); time -= dt; cool -= dt; if ((due -= dt) <= 0 && men.length < 5) { come(); due = lerp(1.2, 0.75, 1 - time / TIME); }
          for (let i = men.length - 1; i >= 0; i--) { const m = men[i], gone = (m.to - m.z) * Math.sign(m.v) < 0.4; m.up = clamp(m.up + (gone ? -dt : dt) * 3.4, 0, 1); m.z += m.v * dt; if (gone && m.up <= 0) men.splice(i, 1); }
          for (let i = balls.length - 1; i >= 0; i--) { const b = balls[i]; b.t += dt; const e = Math.min(1, b.t / b.len), x = lerp(b.x, b.tx, e), z = lerp(b.z, b.tz, e), y = lerp(b.y, b.ty, e) + Math.sin(e * Math.PI) * b.arc; let hit = -1; if (e > 0.4) men.forEach((m, k) => { if (m.up > 0.4 && Math.abs(m.x - x) < 0.8 && Math.abs(m.z - z) < 0.85 && y < ICE + 2.1) hit = k; });
            if (hit >= 0) { const m = men[hit]; men.splice(hit, 1); balls.splice(i, 1); hits++; burst(m.x, ICE + 0.9, m.z, 22, '#ffffff', '#cfe6ff', 3); S.hiss({ len: 0.2, vol: 0.3, f: 900, type: 'lowpass' }); good(70 + hits); if (hits >= GOAL) { win(); return; } }
            else if (e >= 1) { balls.splice(i, 1); burst(x, Math.max(ICE + 0.1, y - 0.1), z, 6, '#ffffff', '#cfe6ff', 1.4); } }
          if (keys.size || cur) { cur = cur || { x: innerWidth / 2, y: innerHeight * 0.45 }; const v = Math.min(innerWidth, 900) * 0.62 * dt; if (keys.has('ArrowLeft')) cur.x -= v; if (keys.has('ArrowRight')) cur.x += v; if (keys.has('ArrowUp')) cur.y -= v; if (keys.has('ArrowDown')) cur.y += v; cur.x = clamp(cur.x, 10, innerWidth - 10); cur.y = clamp(cur.y, 60, innerHeight - 10); ui.aim(cur.x, cur.y); }
          if (Math.ceil(time) !== was) { tell(); if (time < 5 && time > 0) S.tone(79, { len: 0.06, vol: 0.1 }); } draw(); if (time <= 0) lose(hits > GOAL - 4 ? `So close: ${hits} of ${GOAL}. Aim a little ahead of the fast ones.` : `${hits} of ${GOAL}. Aim a little ahead of the ones that move.`);
        },
        key(code, on) { const k = { KeyA: 'ArrowLeft', KeyD: 'ArrowRight', KeyW: 'ArrowUp', KeyS: 'ArrowDown' }[code] || code; if (/^Arrow/.test(k)) { if (on) keys.add(k); else keys.delete(k); return true; } if (code === 'Space' || code === 'KeyE') { if (on) { cur = cur || { x: innerWidth / 2, y: innerHeight * 0.45 }; toss(cur.x, cur.y); } return true; } return false; },
        down(e) { cur = null; ui.aim(); toss(e.clientX, e.clientY); },
        camera(tp, tl, W, Hh) { const tall = W < Hh; tp.set(ME[0] + 1.2, ICE + 2.5, ME[1]); tl.set(ME[0] - 10, ICE + (tall ? 0.5 : 0.9), ME[1]); },
        end() { t.mine.hide = false; ui.aim(); off('snowmen', 'snowballs'); }, get state() { return { time, hits, men, cool }; }
      };
    })();

    // ---------- Flo: once round the ring road ----------
    const race = (() => {
      const TIME = 39, WIDE = 3.3, GATES = [[17, 40.4], [30.5, 34], [38.4, 22], [38.7, 0], [38.4, -22], [30.5, -34], [13, -44.2], [-11, -45], [-30.5, -35], [-41.5, -20], [-46, 0], [-41.5, 21], [-30, 33.5], [-14, 40.6], [0, 42]];
      let n, time; const hoop = (key, color, o) => mesh(key, () => { const m = new T.Mesh(new T.TorusGeometry(2.3, 0.13, 8, 44), new T.MeshBasicMaterial({ color, transparent: true, opacity: o, fog: false })); m.renderOrder = 3; return m; });
      function put() { for (const [key, color, o, i] of [['gate', '#ffd61f', 1, n], ['gate2', '#ffffff', 0.4, n + 1]]) { const m = hoop(key, color, o), g = GATES[i]; m.visible = !!g; if (!g) continue; const p = i ? GATES[i - 1] : [0, 42]; m.position.set(g[0], Land.floor(...g) + 1.9, g[1]); m.rotation.y = Math.atan2(g[0] - p[0], g[1] - p[1]); } ui.goal(GATES[n]); }
      const tell = () => { ui.pills([`Gates ${n} of ${GATES.length}`, secs(time)]); ui.time(time / TIME); };
      return {
        fast: true, // you run by yourself, also on a phone
        start() { n = 0; time = TIME; t.stand(0.4, 42, -Math.PI / 2 - 0.12); ui.pads([]); ui.say('Through every gate, as fast as you can'); put(); tell(); },
        update(dt) {
          const was = Math.ceil(time), m = t.mine, g = GATES[n]; time -= dt; if (!calm) hoop('gate').scale.setScalar(1 + Math.sin(time * 6) * 0.03);
          if (hyp(m.x - g[0], m.z - g[1]) < WIDE) { n++; good(64 + n); burst(g[0], Land.floor(...g) + 1.6, g[1], coarse ? 8 : 16, '#ffd61f'); if (n >= GATES.length) { win(`${(TIME - time).toFixed(1)} seconds!`); return; } ui.say(n === GATES.length - 1 ? 'Last one!' : n === Math.ceil(GATES.length / 2) ? 'Halfway round' : 'Keep going'); put(); tell(); }
          else if (Math.ceil(time) !== was) { tell(); if (time < 6 && time > 0) S.tone(79, { len: 0.06, vol: 0.12 }); } if (time <= 0) lose(`Out of time, with ${GATES.length - n} ${GATES.length - n === 1 ? 'gate' : 'gates'} to go. Cut the corners.`);
        },
        end() { hide(made.get('gate')); hide(made.get('gate2')); }, get state() { return { n, time, next: GATES[n] }; }
      };
    })();

    // ---------- Basil: soup, still hot, mostly still in the pot ----------
    // The soup swings in the pot like a pendulum. Starting, stopping, sharp turns and bumps push it over the edge. With less than LEAST percent left there is not enough for everybody.
    const soup = (() => {
      const TIME = 33, NEAR = 3.2, RIM = 0.62, SPILL = 60, LEAST = 30, SWING = 5.6, STOPS = [['juno', 'Juno', 'Finally. I have been eating records'], ['ida', 'Ida', 'Hold still, that is a lovely pot'], ['edda', 'Edda', 'The robots want some. Robots do not eat, I tell them']];
      let n, time, left, clock = 0, sx, sz, ux, uz, vx, vz, drip, to; const Y = 2.04; // on your head, where you can see it
      const pot = () => mesh('pot', () => { const m = new T.Mesh(merge([[cyl(0.33, 0.25, 0.24, 20), '#e5402c', at(0, 0, 0)], [cyl(0.31, 0.31, 0.01, 20), '#7a1f16', at(0, 0.118, 0)], [box(0.16, 0.05, 0.08), '#1d1438', at(0.4, 0.06, 0)], [box(0.16, 0.05, 0.08), '#1d1438', at(-0.4, 0.06, 0)]]), new T.MeshLambertMaterial({ vertexColors: true })), top = new T.Mesh(cyl(0.3, 0.2, 0.09, 20), new T.MeshLambertMaterial({ color: '#ffb43a', emissive: '#ff7a00', emissiveIntensity: 0.35 })); m.rotation.order = 'YXZ'; m.add(top); return m; });
      const tell = () => { ui.pills([`Soup ${Math.max(0, Math.round(left))}%`, `Bowls ${n} of ${STOPS.length}`, secs(time)]); ui.time(time / TIME); };
      function next() { const o = people.all.get(STOPS[n][0]); to = STOPS[n][0] === 'juno' ? [22.3, 22.3] : [o.x, o.z]; point(to); ui.goal(to); ui.say(`Soup for ${STOPS[n][1]}`); }
      return {
        start() { n = 0; time = TIME; left = 100; sx = sz = ux = uz = vx = vz = drip = 0; t.stand(72.5, 33.2, 1.36); t.mine.quiet = true; ui.pads([]); pot().visible = true; next(); tell(); },
        update(dt) {
          const m = t.mine, was = Math.ceil(time), had = Math.round(left); time -= dt; clock += dt; const h = Math.max(dt, 0.001), wx = m.vx || 0, wz = m.vz || 0, ax = clamp((wx - vx) / h, -70, 70), az = clamp((wz - vz) / h, -70, 70); vx = wx; vz = wz;
          for (let i = 0; i < 2; i++) { const e = dt / 2; ux += (-ax - sx * SWING * SWING - ux * 2.2) * e; uz += (-az - sz * SWING * SWING - uz * 2.2) * e; sx += ux * e; sz += uz * e; } const s = hyp(sx, sz), over = s - RIM;
          if (over > 0) { left -= Math.min(over, 0.9) * SPILL * dt; if ((drip -= dt) <= 0) { drip = 0.07; for (let i = 0; i < 3; i++) fx.puff(m.x + sx * 0.3 + rnd(0.1), (m.gy || 0) + Y + 0.15, m.z + sz * 0.3 + rnd(0.1), sx * 2 + rnd(0.6), 1.4, sz * 2 + rnd(0.6), 0.1, 0.5, '#ffb43a', 9, 0.2); S.hiss({ len: 0.06, vol: 0.1, f: 1400, type: 'bandpass' }); } }
          const p = pot(), c = Math.cos(m.r), q = Math.sin(m.r); p.position.set(m.x, (m.gy || 0) + Y + Math.abs(Math.sin(clock * 11)) * 0.03 * Math.min(1, hyp(wx, wz) / 4), m.z); const tx = clamp((sz * c + sx * q) * 0.5, -0.6, 0.6), tz = clamp(-(sx * c - sz * q) * 0.5, -0.6, 0.6); p.rotation.set(tx * 0.35, m.r, tz * 0.35); const o = p.children[0]; o.rotation.set(tx, 0, tz); o.position.y = 0.1 + s * 0.05; o.scale.setScalar(0.6 + 0.4 * left / 100); if (!calm && Math.random() < dt * 5 * (time / TIME)) fx.puff(p.position.x + rnd(0.1), p.position.y + 0.15, p.position.z + rnd(0.1), 0, 0.7, 0, 0.16, 0.9, '#ffffff', -0.4, 0.4);
          ui.hot(over > 0); if (hyp(m.x - to[0], m.z - to[1]) < NEAR) { const [id, name, line] = STOPS[n]; people.say(id, line); n++; good(67 + n * 3); burst(to[0], (m.gy || 0) + 1.4, to[1], 10, '#ffb43a'); if (n >= STOPS.length) { win(`${Math.round(left)}% of it still in the pot!`); return; } next(); tell(); }
          else if (Math.ceil(time) !== was || Math.round(left) !== had) tell(); if (left <= LEAST) lose('You are wearing most of the soup, and there is not enough left for three. Start and turn gently.'); else if (time <= 0) lose('Stone cold. Keep moving, just not so jumpy.');
        },
        end() { t.mine.quiet = false; hide(made.get('pot')); hide(made.get('pillar')); ui.hot(false); }, get state() { return { n, time, left, to, swing: hyp(sx, sz) }; }
      };
    })();

    // ---------- Hank: racing pigeons that will not fly ----------
    const pigeons = (() => {
      const TIME = 45, MANY = 5, FEAR = 3.5, FLEE = 3.5, HOME = 1.55, [px, pz] = SPOT.pen, [cx, cz] = SPOT.mesa, ROOM = 5.9;
      let time, flock = null, near = false; const TINT = ['#ffffff', '#ffe3c9', '#dfe6ff', '#ffffff', '#e8e2d0'], pen = () => mesh('pen', () => { const parts = [], y = 0; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; parts.push([cyl(0.05, 0.05, 0.5, 8), '#faf5ee', at(Math.cos(a) * 1.95, y + 0.25, Math.sin(a) * 1.95)]); } for (const h of [0.2, 0.42]) { const g = new T.TorusGeometry(1.95, 0.028, 5, 42); parts.push([g, '#ff5a7a', at(0, h, 0, Math.PI / 2)]); } parts.push([cyl(1.9, 1.9, 0.02, 32), '#f4dfae', at(0, 0.02, 0)]); const m = new T.Mesh(merge(parts), new T.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; m.position.set(px, Land.ground(px, pz) + 0.02, pz); return m; });
      const birds = away => Array.from({ length: MANY }, (_, i) => { const a = (away ? 0.2 : 0) + i * 1.02 - 0.7, r = away ? 2.6 + (i % 3) * 1.2 : 2 + i * 0.7; return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, r: Math.random() * 6, vx: 0, vz: 0, n: i * 2.1, home: false, w: 0, wx: 0, wz: 0, run: 0 }; });
      function stage() { if (flock || !has('ppigeon')) return; flock = birds(false); pen().visible = true; near = true; }
      const tell = () => { ui.pills([`Home ${flock.filter(b => b.home).length} of ${MANY}`, secs(time)]); ui.time(time / TIME); };
      function move(dt, m, game) {
        for (const b of flock) {
          let gx = 0, gz = 0; const dx = b.x - m.x, dz = b.z - m.z, d = hyp(dx, dz) || 0.01, hx = px - b.x, hz = pz - b.z, h = hyp(hx, hz) || 0.01; b.run = 0;
          if ((b.w -= dt) <= 0) { b.w = 0.8 + Math.random() * 2; const a = Math.random() * TAU, v = Math.random() < 0.4 ? 0 : 0.45; b.wx = Math.cos(a) * v; b.wz = Math.sin(a) * v; }
          if (b.home) { gx = h > 1.2 ? hx / h * 0.8 : b.wx * 0.6; gz = h > 1.2 ? hz / h * 0.8 : b.wz * 0.6; }
          else {
            gx = b.wx; gz = b.wz; const f = smooth(FEAR, FEAR * 0.45, d); if (f > 0) { b.run = f; gx += dx / d * FLEE * f; gz += dz / d * FLEE * f; }
            if (f > 0.1) { let sx = 0, sz = 0, n = 0; for (const q of flock) if (q !== b && !q.home) { sx += q.x; sz += q.z; n++; } if (n) { sx = sx / n - b.x; sz = sz / n - b.z; const l = hyp(sx, sz); if (l > 0.8) { gx += sx / l * 0.9 * f; gz += sz / l * 0.9 * f; } } } // frightened birds stay together
            if (game && h < 3.6) { const k = smooth(3.6, 1.7, h) * 2.1; gx += hx / h * k; gz += hz / h * k; } // the smell of seeds
            const ex = b.x - cx, ez = b.z - cz, e = hyp(ex, ez) || 0.01, k = smooth(ROOM - 1.2, ROOM + 0.3, e); if (k > 0) { const o = (gx * ex + gz * ez) / e; if (o > 0) { gx -= ex / e * o * k; gz -= ez / e * o * k; } if (e > ROOM) { gx -= ex / e * 1.5; gz -= ez / e * 1.5; } if (f > 0.25 && k > 0.4) { const s = Math.sign(ex * dz - ez * dx) || 1; gx += -ez / e * 1.1 * s * f; gz += ex / e * 1.1 * s * f; } }
            if (game && h < HOME) { b.home = true; good(72 + flock.filter(q => q.home).length * 2); burst(b.x, Land.ground(b.x, b.z) + 0.6, b.z, 9, '#ffd61f'); const left = flock.filter(q => !q.home).length; ui.say(left ? ['', 'One more', 'Two to go', 'Lovely, three to go', 'That is one'][left] : 'All home'); tell(); }
          }
          for (const q of flock) if (q !== b) { const ux = b.x - q.x, uz = b.z - q.z, u = hyp(ux, uz); if (u < 0.55 && u > 0.01) { gx += ux / u * 0.7; gz += uz / u * 0.7; } }
          const k = 1 - Math.exp(-dt * 7); b.vx += (gx - b.vx) * k; b.vz += (gz - b.vz) * k; b.x += b.vx * dt; b.z += b.vz * dt; const v = hyp(b.vx, b.vz); if (v > 0.15) { const want = Math.atan2(b.vx, b.vz), turn = Math.atan2(Math.sin(want - b.r), Math.cos(want - b.r)); b.r += turn * Math.min(1, dt * 11); } b.v = v; b.step = (b.step || 0) + v * dt * 9;
        }
      }
      function draw() { const p = props('racers', 'ppigeon', MANY); p.clear(); flock.forEach((b, i) => p.put(b.x, Land.ground(b.x, b.z) + Math.abs(Math.sin(b.step || 0)) * 0.05, b.z, b.r, 1.7, TINT[i], b.run > 0.3 ? 0.14 : 0, Math.sin(b.step || 0) * 0.09)); p.done(); }
      return {
        stage, start() { stage(); flock = birds(true); time = TIME; t.stand(-80.7, 31.4, Math.PI / 2 - 0.1); ui.pads([]); ui.say('Get behind them and walk them home'); point(SPOT.pen); ui.goal(SPOT.pen); tell(); },
        update(dt) { const was = Math.ceil(time); time -= dt; move(dt, t.mine, true); draw(); if (flock.every(b => b.home)) { win(`${(TIME - time).toFixed(0)} seconds. They look almost proud.`); return; } if (Math.ceil(time) !== was) { tell(); if (time < 6 && time > 0) S.tone(79, { len: 0.06, vol: 0.12 }); } if (time <= 0) lose('Time is up and they are wandering off again. Go round the far side of them, slowly.'); },
        idle(dt) { move(dt, t.mine, false); draw(); }, // they walk about when you are close by and not playing
        end() { hide(made.get('pillar')); flock.forEach(b => { if (!b.home) b.w = 0; }); }, get state() { return { time, flock, pen: SPOT.pen }; }
      };
    })();

    // ---------- Dez: stars over the skate park ----------
    const park = (() => {
      const TIME = 22, [kx, kz] = Land.SKATE, STARS = [[4.6, 5.2, 0], [-5.4, 4.2, 0], [4.6, -4.4, 0], [-4.8, -4.8, 0], [7.1, 0.3, 1], [-7.1, -0.3, 1], [0, -7.1, 1], [0, 0.1, 1]];
      let got, time, spin; const tell = () => { ui.pills([`Stars ${got.size} of ${STARS.length}`, secs(time)]); ui.time(time / TIME); };
      function draw() { const p = props('parkstars', 'tstar', STARS.length, gold()); p.clear(); STARS.forEach(([x, z, up], i) => { if (!got.has(i)) p.put(kx + x, Land.floor(kx + x, kz + z) + (up ? 2.35 : 1.05) + Math.sin(spin * 2 + i) * 0.07, kz + z, spin * 1.8 + i, up ? 0.95 : 0.8, up ? '#ffb347' : '#ffffff'); }); p.done(); }
      function aim() { const m = t.mine; let best = null, bd = 1e9; STARS.forEach(([x, z], i) => { const d = hyp(kx + x - m.x, kz + z - m.z); if (!got.has(i) && d < bd) { bd = d; best = i; } }); if (best !== null) ui.goal([kx + STARS[best][0], kz + STARS[best][1]]); }
      return {
        board: true,
        start() { got = new Set(); time = TIME; spin = 0; t.stand(kx + 0.6, kz + 8.2, 0); t.ride(); ui.pads([]); ui.say(coarse ? 'High stars: tap Ollie, or hit a ramp' : 'High stars: Space to jump, or hit a ramp'); draw(); tell(); aim(); },
        update(dt) {
          const was = Math.ceil(time), m = t.mine; time -= dt; spin += dt;
          STARS.forEach(([x, z, up], i) => { if (got.has(i)) return; const d = hyp(kx + x - m.x, kz + z - m.z); if (d < (up ? 1.55 : 1.3) && (!up || m.hop > 0)) { got.add(i); good(66 + got.size * 2); burst(kx + x, Land.floor(kx + x, kz + z) + (up ? 2 : 1), kz + z, 14, '#ffd61f'); ui.say(up ? 'Nice air!' : 'Got it'); tell(); } else if (up && d < 1.2 && !m.hop) ui.say('That one needs a jump'); });
          draw(); if (got.size >= STARS.length) { win(`${(TIME - time).toFixed(1)} seconds!`); return; } aim(); if (Math.ceil(time) !== was) { tell(); if (time < 6 && time > 0) S.tone(79, { len: 0.06, vol: 0.12 }); } if (time <= 0) lose(`${got.size} of ${STARS.length}. Ride up a ramp at full speed and it throws you at the high ones.`);
        },
        end() { off('parkstars'); }, get state() { return { time, got, stars: STARS.map(([x, z, up], i) => [kx + x, kz + z, up, got.has(i)]) }; }
      };
    })();

    // ---------- Wick: a boat in the dark ----------
    // The boat follows the light, but it is heavy: it starts late and stops late.
    const light = (() => {
      const FROM = 268, TO = 126, SPEED = 5, PULL = 1.05, PUSH = 4.2, DRAG = 0.62, LIMIT = 13.5, PLANKS = 3, ROWS = 10, GAP = 6.2, X = Land.LIGHT ? Land.LIGHT[0] : -66, SEA = -0.3, SHAKE = 1.3;
      let bx, bv, bz, sx, want, rocks, planks, safe, keys, drag, clock, waves; const up = V(0, 1, 0), way = V(), lamp = V();
      const soft = () => Kit.canvas(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffffff'); r.addColorStop(0.55, '#ffffff88'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
      const spot = () => mesh('spot', () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), glow('#ffe9a8', 0.7)); m.material.map = soft(); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; return m; }), ray = () => mesh('ray', () => { const g = new T.CylinderGeometry(0.5, 6, 1, 24, 1, true); g.translate(0, -0.5, 0); const m = new T.Mesh(g, glow('#fff3c4', 0.09)); m.renderOrder = 5; m.frustumCulled = false; return m; });
      const wake = () => mesh('wake', () => { const m = new T.Mesh(new T.SphereGeometry(0.5, 10, 8), new T.MeshBasicMaterial({ color: '#ffb43a', fog: false })); return m; });
      function lay() { rocks = []; let gap = 0; for (let i = 0; i < ROWS; i++) { const z = FROM - 20 - i * (FROM - 20 - TO - 9) / (ROWS - 1); gap = clamp(gap + (Math.random() < 0.5 ? -1 : 1) * (3.5 + Math.random() * 4.5), -8.5, 8.5); if (i && Math.abs(gap - rocks.gap) < 2.6) gap = rocks.gap > 0 ? rocks.gap - 5.5 : rocks.gap + 5.5; rocks.gap = gap; for (let x = -17; x <= 17; x += 3.7) { const q = x + rnd(0.5); if (Math.abs(q - gap) > GAP / 2 + 1.1) rocks.push({ x: q, z: z + rnd(1.3), s: 1.5 + Math.random() * 0.7, r: Math.random() * 6, row: i }); } rocks['g' + i] = [gap, z]; } }
      const tell = () => { ui.pills([`Boat ${'\u25A0'.repeat(planks)}${'\u25A1'.repeat(PLANKS - planks)}`, `${Math.max(0, Math.round(bz - TO))} m to go`]); ui.time((bz - TO) / (FROM - TO)); };
      function draw() {
        const p = props('rocks', 'trock', 90), b = props('lostboat', 'tboat', 1); p.clear(); for (const r of rocks) if (r.z < bz + 26) p.put(X + r.x, SEA - 0.25, r.z, r.r, [r.s, r.s * 1.5, r.s], '#a9a4cc'); p.done(); b.clear(); const bob = calm ? 0 : Math.sin(clock * 1.7) * 0.08; b.put(X + bx, SEA + 0.25 + bob, bz, -bv * 0.09, 1.25, safe > 0 && Math.floor(safe * 9) % 2 ? '#ff8a8a' : '#ffd61f', 0, clamp(bv * 0.03, -0.2, 0.2) + bob * 0.5); b.done();
        const s = spot(), w = 15; s.position.set(X + sx, SEA + 0.22, bz - 1); s.scale.set(w, w * 1.1, 1); const l = ray(); lamp.set(X, Land.ground(X, 59) + 13.5, 60); way.set(X + sx, SEA, bz - 1).sub(lamp); const len = way.length(); way.multiplyScalar(-1 / len); l.position.copy(lamp); l.quaternion.setFromUnitVectors(up, way); l.scale.set(1.1, len, 1.1); const k = wake(); k.position.set(X + bx, SEA + 1.7 + bob, bz + 0.6);
      }
      const set = e => { want = clamp((0.5 - e.clientX / innerWidth) * 2 * Math.tan(t.cam.fov * Math.PI / 360) * t.cam.aspect * 44, -LIMIT, LIMIT); }; // the camera looks south, so the west is on the right
      return {
        still: true, hour: 330,
        start() { lay(); bx = 0; bv = 0; bz = FROM; sx = want = 0; planks = PLANKS; safe = 0; clock = 0; keys = new Set(); drag = null; t.stand(X + 3.6, 56.4, 0); t.mine.hide = true; for (const m of [spot(), ray(), wake()]) m.visible = true; ui.pads([]); ui.say(coarse ? 'Drag to move the light. The boat follows it' : 'Left and right move the light. The boat follows it'); draw(); tell(); },
        update(dt) {
          const was = Math.ceil(bz); clock += dt; const l = keys.has('ArrowLeft') - keys.has('ArrowRight'); if (l) want = clamp(want + l * 17 * dt, -LIMIT, LIMIT); sx = damp(sx, want, 14, dt); bv += clamp((sx - bx) * PULL, -PUSH, PUSH) * dt * 1.9; bv -= bv * DRAG * dt * 1.9; bx = clamp(bx + bv * dt, -16, 16); bz -= SPEED * dt; safe -= dt;
          if (safe <= 0) for (const r of rocks) if (Math.abs(r.z - bz) < 2.3 + r.s * 0.6 && Math.abs(r.x - bx) < 1 + r.s * 0.75) { planks--; safe = SHAKE; bv = Math.sign(bx - r.x || 1) * 2.6; bad(); S.hiss({ len: 0.3, vol: 0.35, f: 500, type: 'lowpass' }); burst(X + bx, SEA + 0.8, bz, 20, '#ffffff', '#9fd8ff'); if (navigator.vibrate) navigator.vibrate(80); ui.say(['', 'Careful, one knock left', 'Rocks! Two knocks left'][planks] || '', true); tell(); break; }
          if (!calm && Math.random() < dt * 12) fx.puff(X + bx + rnd(0.7), SEA + 0.2, bz + 3, rnd(0.4), 0.5, 0.8, 0.3, 1, '#dff2ff', 1, 0.6); draw(); if (planks <= 0) { lose('The crew is swimming, and they are not happy. The boat is slow to turn, so move the light early.'); return; } if (bz <= TO) { win(planks === PLANKS ? 'Not a scratch on it!' : 'Bent, but home!'); return; } if (Math.ceil(bz) !== was) tell();
        },
        key(code, on) { const k = { KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }[code] || code; if (k !== 'ArrowLeft' && k !== 'ArrowRight') return false; if (on) keys.add(k); else keys.delete(k); return true; },
        down(e) { drag = e.pointerId; set(e); }, point(e) { if (e.pointerId === drag) set(e); }, up(e) { if (e.pointerId === drag) drag = null; },
        camera(tp, tl, W, Hh) { const tall = W < Hh; tp.set(X, tall ? 27 : 19, bz - (tall ? 41 : 38)); tl.set(X, 0, bz - (tall ? 7 : 12)); },
        end() { t.mine.hide = false; for (const k of ['spot', 'ray', 'wake']) hide(made.get(k)); off('rocks', 'lostboat'); }, get state() { return { bx, bz, bv, sx, want, planks, rocks, limit: LIMIT }; }
      };
    })();

    return { echo, buckets, snow, race, soup, pigeons, park, light };
  }
  return { make, SPOT };
})();
