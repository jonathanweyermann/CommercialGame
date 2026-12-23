/* Rules, controls, camera and screens. */
const Game = (() => {
  const T = THREE, { clamp, lerp, ground, snowHeight, centre } = World;
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Tuning. Speeds are in metres per second.
  const TUNE = {
    pull: 7.5, topUpright: 24, topTuck: 33, brake: 15, minSpeed: 5, gravity: 21, hop: 6.2, pop: 3.8,
    gateBoost: 2.2, spinRate: 7.2, avStart: 19.5, avMax: 30.5, avRamp: 340, gapStart: 75, gapMax: 105, downTime: 1.35
  };

  const store = Arcade.store;
  let muted = store.get('muted', false), hinted = false;

  // ---------- controls ----------
  const keys = new Set(), touch = { id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0 };
  let wantJump = 0, padHeld = false;
  const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
  function readPad() {
    const p = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
    if (!p) return [0, 0];
    const b = i => p.buttons[i] && p.buttons[i].pressed, held = b(0) || b(9);
    if (held && !padHeld) press();
    padHeld = held;
    const dz = v => Math.abs(v) < 0.18 ? 0 : v;
    return [dz(p.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), -dz(p.axes[1] || 0) + (b(12) || b(7) ? 1 : 0) - (b(13) || b(6) ? 1 : 0)];
  }
  function axes() {
    const [px, py] = readPad();
    let x = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + px, y = (keys.has('u') ? 1 : 0) - (keys.has('d') ? 1 : 0) + py;
    if (touch.id !== null) {
      x += clamp(touch.dx / 70, -1, 1);
      const v = -touch.dy; if (Math.abs(v) > 34) y += clamp((v - Math.sign(v) * 34) / 40, -1, 1);
    }
    return [clamp(x, -1, 1), clamp(y, -1, 1)];
  }
  function press() { // the one action button
    if (Live.watching) return; if (G.state === 'play') wantJump = 0.14;
    else if (G.state === 'title' || (G.state === 'over' && G.overT > 1.5)) begin();
    else if (G.state === 'pause') pause(false);
  }

  // ---------- state ----------
  const G = { state: 'title' };
  const fresh = () => ({
    x: 0, d: 0, y: ground(0, 0), v: 0, a: 0, move: 0, vy: 0, vg: 0, grounded: true, big: false, airT: 0, spin: 0, flip: 0, latchX: false, latchY: false,
    down: 0, safe: 0, squash: 0, av: -TUNE.gapStart, gap: TUNE.gapStart, score: 0, mult: 1, streak: 0, bestStreak: 0, gates: 0, nextGate: 0,
    trickPts: 0, trickName: '', time: 0, overT: 0, shake: 0, steer: 0, tuck: 0, tumble: 0, edge: 0, nx: 0, ny: 1, nz: -World.SLOPE
  });
  Object.assign(G, fresh());

  const pops = $('pops');
  function say(text, cls = '') {
    const e = document.createElement('div'); e.className = cls; e.textContent = text;
    const box = cls.includes('hint') ? $('hints') : pops;
    box.append(e); while (box.children.length > (box === pops ? 3 : 1)) box.firstChild.remove();
    setTimeout(() => e.remove(), cls.includes('hint') ? 3600 : 1150);
  }
  function points(n, label, cls) {
    const p = Math.round(n * G.mult); G.score += p;
    if (label) say(`${label} +${p}`, cls);
    return p;
  }

  function setState(s) {
    G.state = s; document.body.dataset.state = s;
    $('pause').hidden = s !== 'pause'; $('over').hidden = s !== 'over';
  }
  const letters = Letters(World.scene, {
    place: d => ({ x: World.line(d) + (Math.random() - 0.5) * 5 }), pos: (o, out) => out.set(o.x, World.snowHeight(o.x, o.d) + 1.3, -o.d), me: g => g,
    perk(g) { g.av -= 35; return 'Avalanche pushed back 35 m'; }, say, tone: (n, o) => Sound.note(n, o)
  });
  function begin() {
    if (Live.watching) return; World.reset(Live.seed()); Live.start('ski'); Effects.clear();
    Object.assign(G, fresh()); letters.reset(G.d); G.v = 9; wantJump = 0; pops.textContent = $('hints').textContent = '';
    camBlend = G.state === 'title' ? 0 : 1; camReady = false;
    Sound.start(); Arcade.startRun('ski'); setState('play'); if (document.activeElement) document.activeElement.blur();
  }
  function pause(on) {
    if (Live.watching) return; if (on && G.state === 'play') { setState('pause'); Sound.sleep(); $('resume').focus(); }
    else if (!on && G.state === 'pause') { setState('play'); Sound.wake(); keys.clear(); document.activeElement.blur(); }
  }

  // ---------- rules ----------
  function crash(why, side = 0) {
    if (G.down > 0 || G.safe > 0) return;
    G.down = TUNE.downTime; G.v *= 0.32; G.mult = 1; G.streak = 0; G.shake = 1; G.tumble = 1;
    G.spin = G.flip = 0; G.big = false; if (side) G.x += side * 1.3;
    Effects.burst(G.x, G.y, -G.d, 90, 8, 0.8); Sound.crash(); say(why, 'bad');
  }

  function land() {
    const TAU = Math.PI * 2, was = G.big;
    G.grounded = true; G.squash = clamp((G.vg - G.vy) / 16, 0, 1);
    Effects.burst(G.x, G.y, -G.d, was ? 40 : 12, was ? 5 : 3, 0.55); Sound.land();
    if (!was) return;
    G.big = false;
    const s = Math.round(Math.abs(G.spin) / TAU), f = Math.round(Math.abs(G.flip) / TAU);
    const off = Math.max(Math.abs(Math.abs(G.spin) - s * TAU), Math.abs(Math.abs(G.flip) - f * TAU));
    const back = G.flip > 0;
    G.spin = G.flip = 0;
    if (off > 1.05) { crash('Bad landing'); return; }
    if (s || f) {
      const names = [], many = ['', '', 'Double ', 'Triple ', 'Quad '];
      if (f) names.push((many[f] || '') + (back ? 'backflip' : 'frontflip'));
      if (s) names.push(String(s * 360));
      const label = names.join(' '), raw = (s * 350 + f * 450) * (s && f ? 1.5 : 1) * (s + f > 1 ? 1.4 : 1);
      const p = points(raw, label[0].toUpperCase() + label.slice(1), 'big');
      if (p > G.trickPts) { G.trickPts = p; G.trickName = label[0].toUpperCase() + label.slice(1); }
      G.v = Math.min(36, G.v + 3); Sound.trick();
    } else if (G.airT > 0.9) points(80, 'Big air');
  }

  function step(dt) {
    const [ix, iy] = axes(), g = G;
    g.time += dt; wantJump = Math.max(0, wantJump - dt); g.safe = Math.max(0, g.safe - dt);
    g.squash = Math.max(0, g.squash - dt * 2.6); g.shake = Math.max(0, g.shake - dt * 1.8);
    const prevD = g.d;

    if (g.down > 0) {
      g.down -= dt; g.v = Math.max(3, g.v - 7 * dt); g.tumble = Math.max(0, g.tumble - dt / (TUNE.downTime * 0.7));
      g.steer = lerp(g.steer, 0, dt * 8); g.a = lerp(g.a, 0, dt * 4); g.tuck = 0;
      if (g.down <= 0) { g.safe = 1.3; g.v = 11; g.tumble = 0; }
    } else {
      const big = !g.grounded && g.big;
      g.steer = lerp(g.steer, big ? 0 : ix, 1 - Math.exp(-dt * 10));
      g.tuck = lerp(g.tuck, big ? 0.35 : Math.max(0, iy), 1 - Math.exp(-dt * 8));
      if (g.grounded) {
        g.a = lerp(g.a, g.steer * (0.98 - 0.36 * g.tuck), 1 - Math.exp(-dt * lerp(6.2, 4, clamp(g.v / 34, 0, 1))));
        g.move = lerp(g.move, g.a, 1 - Math.exp(-dt * 6.5)); // skis lead, momentum follows
        const top = lerp(TUNE.topUpright, TUNE.topTuck, g.tuck), off = Math.abs(g.x - centre(g.d)) - World.HALF;
        let acc = TUNE.pull * Math.cos(g.move) - TUNE.pull * (g.v / top) ** 2 - Math.abs(g.a - g.move) * g.v * 0.32;
        if (iy < -0.1) acc += TUNE.brake * iy;
        if (off > 0) acc -= Math.min(9, off * 0.9) * (g.v / 20);
        g.v = clamp(g.v + acc * dt, TUNE.minSpeed, 38);
      } else if (big) {
        if (Math.abs(ix) < 0.2) g.latchX = false;
        if (Math.abs(iy) < 0.2) g.latchY = false;
        const turn = (val, input) => {
          if (Math.abs(input) > 0.2) return val + input * TUNE.spinRate * dt;
          const goal = Math.round(val / (Math.PI * 2)) * Math.PI * 2, m = 8.5 * dt; // let go to level out
          return val + clamp(goal - val, -m, m);
        };
        g.spin = turn(g.spin, g.latchX ? 0 : ix); g.flip = turn(g.flip, g.latchY ? 0 : -iy);
      } else { g.a = lerp(g.a, g.steer * 0.7, dt * 3); g.move = lerp(g.move, g.a, dt * 2); }
    }

    g.x += Math.sin(g.move) * g.v * dt; g.d += Math.cos(g.move) * g.v * dt;
    const c = centre(g.d), lim = World.HALF + 22;
    g.x = clamp(g.x, c - lim, c + lim);

    // Height, take-off and landing
    const h = ground(g.x, g.d), onRamp = World.rampAt(g.d) && Math.abs(g.x - World.rampAt(g.d).g.x) < 3.2;
    if (g.grounded) {
      const vg = clamp((h - g.y) / dt, -30, 14);
      if (g.wasRamp && !onRamp && g.vg - vg > 3) { // off the lip
        g.grounded = false; g.big = g.down <= 0; g.airT = 0; g.vy = Math.max(3, g.vg) + (wantJump ? TUNE.pop : 0); wantJump = 0;
        g.latchX = Math.abs(ix) > 0.2; g.latchY = Math.abs(iy) > 0.2; g.y += g.vy * dt; Sound.jump();
        if (!hinted && g.big) { hinted = true; say(matchMedia('(pointer: coarse)').matches ? 'Drag to spin or flip, let go to land' : 'Arrows spin and flip, let go to land', 'hint'); }
      } else if (wantJump && g.down <= 0 && !onRamp) {
        g.grounded = false; g.big = false; g.airT = 0; g.vy = vg + TUNE.hop; g.y += g.vy * dt; wantJump = 0; Sound.jump();
      } else { g.y = h; g.vg = g.vg * 0.5 + vg * 0.5; }
    } else {
      g.airT += dt; g.vy -= TUNE.gravity * dt; g.y += g.vy * dt;
      if (g.y <= h) { g.y = h; g.vg = -World.SLOPE * g.v; land(); }
    }
    g.wasRamp = onRamp;

    // Obstacles, checked as they are crossed
    for (const ch of new Set([World.chunkAt(prevD), World.chunkAt(g.d)])) if (ch) for (const o of ch.obs) if (o.d > prevD && o.d <= g.d) {
      const dx = g.x - o.x, gapX = Math.abs(dx) - o.r, up = g.y - snowHeight(g.x, g.d);
      if (gapX < 0.28 && up < o.h) crash(o.h > 3 ? 'Tree!' : 'Rock!', dx < 0 ? -1 : 1);
      else if (gapX < 1.4 && g.v > 15 && g.down <= 0 && g.safe <= 0) { points(50, 'Close call'); Sound.near(); }
    }

    // Gates
    const gt = World.gate(g.nextGate);
    if (g.d >= gt.d) {
      g.nextGate++;
      if (Math.abs(g.x - gt.x) < gt.half + 0.25 && g.down <= 0) {
        gt.state = 1; g.gates++; g.streak++; g.bestStreak = Math.max(g.bestStreak, g.streak);
        const up = Math.min(8, 1 + Math.floor(g.streak / 2)); points(100, 'Gate');
        if (up > g.mult) g.mult = up;
        g.v = Math.min(36, g.v + TUNE.gateBoost); Sound.gate(g.streak);
      } else {
        gt.state = -1; if (g.streak > 1) say('Streak lost', 'bad');
        g.streak = 0; g.mult = 1; Sound.miss();
      }
      World.paintGate(gt);
    }

    g.score += (g.d - prevD);

    // Avalanche: speeds up with distance, eases off while you are on the ground
    const as = Math.min(TUNE.avMax, TUNE.avStart + g.d / TUNE.avRamp) * (g.down > 0 ? 0.85 : 1);
    g.av = Math.max(g.av + as * dt, g.d - TUNE.gapMax); g.gap = g.d - g.av;
    if (g.gap < 2.5) finish(); else if (g.down <= 0) letters.step(g);

    const edge = Math.min(1, Math.abs(g.a) * 0.9 + (iy < -0.1 ? 0.7 : 0));
    g.edge = edge; snow(dt);
  }

  function snow(dt) { // off the edges
    const g = G, edge = g.edge;
    if (g.grounded && g.down <= 0) {
      const n = edge * g.v * dt * 7 + g.v * dt * 0.5, side = g.a > 0 ? -1 : 1;
      for (let i = 0; i < n || Math.random() < n - i; i++) Effects.puff(g.x + Effects.rnd(0.3), g.y + 0.1, -g.d + 0.5 + Effects.rnd(0.6), side * (1 + Math.random() * 6) * edge + Effects.rnd(0.8), 0.8 + Math.random() * 3.6 * edge, -g.v * 0.45, 0.22 + Math.random() * 0.42 * (0.5 + edge), 0.35 + Math.random() * 0.5);
    } else if (g.down > 0.4) Effects.burst(g.x, g.y, -g.d, 2, 4, 0.7);
    Effects.track(g.x, g.d, g.a, edge, g.grounded);
    if (g.gap < 60 && Math.random() < dt * 90 * (1 - g.gap / 60)) Effects.powder(g.av, 2);
  }

  const pack = () => ({ _L: letters.pack() });
  function finish() {
    Live.end(G, pack); G.overT = 0; G.v = 0; G.gap = 0; G.shake = 1;
    const trick = G.trickName ? `${G.trickName}, ${G.trickPts.toLocaleString()}` : 'None yet';
    Shell.over({ score: G.score, title: 'Buried', stats: [['Distance', `${Math.round(G.d).toLocaleString()} m`], ['Gates', G.gates], ['Longest streak', G.bestStreak], ['Best trick', trick]], note: G.trickName });
    Effects.powder(G.av + 4, 60); Sound.over(); setState('over'); $('over').hidden = true;
  }

  // ---------- drawing ----------
  const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
  const cam = new T.PerspectiveCamera(60, 1, 0.2, 2000), rear = new T.PerspectiveCamera(42, 3, 0.5, 2000);
  const pos = new T.Vector3(), look = new T.Vector3(), tp = new T.Vector3(), tl = new T.Vector3();
  let W = 1, H = 1, ratio = Live.embedded ? 1 : Math.min(devicePixelRatio || 1, 2), camBlend = 0, camReady = false, slow = 0;
  function resize() {
    W = innerWidth || 1; H = innerHeight || 1;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); cam.aspect = W / H;
  }
  addEventListener('resize', resize); resize();

  function camera(dt, clock) {
    const tall = cam.aspect < 1, fast = clamp(G.v / 34, 0, 1);
    let fov = lerp(58, calm ? 60 : 74, fast * fast);
    if (G.state === 'title') {
      // From below, looking back up at the skier with the slide hanging above
      const sway = calm ? 0 : Math.sin(clock * 0.35) * 0.25;
      const cx = tall ? -1.3 : -1.0, cd = 4.4;
      tp.set(cx + sway, ground(cx, cd) + 1.15, -cd);
      tl.set(tall ? -0.1 : 1.25, G.y + (tall ? 1.5 : 1.25), 0); fov = tall ? 62 : 50;
    } else if (G.state === 'over') {
      const t = Math.min(1, G.overT / 2.2);
      tp.set(G.x + 5, G.y + 5 + t * 13, -G.d - 16 - t * 14); tl.set(G.x, G.y + 2, -G.d + 6);
    } else {
      const back = lerp(6.4, 7.6, fast), cx = G.x - Math.sin(G.move) * back * 0.55, cd = G.d - back;
      tp.set(cx, Math.max(G.y + 3.5 + World.SLOPE * back * 0.55, snowHeight(cx, cd) + 1.6), -cd);
      tl.set(G.x + Math.sin(G.move) * 5, G.y + 0.9 - World.SLOPE * 7, -G.d - 9);
    }
    if (cam.aspect < 0.8) fov = Math.min(88, fov * 1.2);
    if (!camReady) { if (G.state === 'title' || camBlend === 1) { pos.copy(tp); look.copy(tl); } camReady = true; }
    camBlend = Math.min(1, camBlend + dt / 1.3);
    if (G.state === 'play') {
      const k = camBlend < 1 ? 1 - Math.exp(-dt * lerp(2, 14, camBlend)) : 1;
      // Follow sideways and up/down softly; stay locked on distance so speed never opens a gap
      const kx = 1 - Math.exp(-dt * 9), ky = 1 - Math.exp(-dt * (G.grounded ? 12 : 7));
      pos.set(lerp(pos.x, tp.x, kx), lerp(pos.y, tp.y, camBlend < 1 ? k : ky), lerp(pos.z, tp.z, k));
      look.set(lerp(look.x, tl.x, kx), lerp(look.y, tl.y, camBlend < 1 ? k : ky), lerp(look.z, tl.z, k));
    } else { const k = 1 - Math.exp(-dt * 3); pos.lerp(tp, G.state === 'title' ? 1 : k); look.lerp(tl, G.state === 'title' ? 1 : k); }
    cam.position.copy(pos);
    if (!calm && G.state !== 'title') {
      const s = G.shake * 0.35 + (G.state === 'play' ? clamp(1 - G.gap / 45, 0, 1) * 0.16 : 0);
      cam.position.x += Math.sin(clock * 47) * s; cam.position.y += Math.sin(clock * 61) * s;
    }
    cam.lookAt(look); if (!calm && G.state === 'play') cam.rotateZ(-G.steer * 0.05);
    cam.fov = G.state === 'title' ? fov : lerp(cam.fov, fov, 1 - Math.exp(-dt * 4)); cam.updateProjectionMatrix();
  }

  const hud = { score: $('score'), mult: $('mult'), speed: $('speed'), dist: $('dist'), gap: $('gap'), fill: $('gapfill'), danger: $('danger'), mirror: $('mirror') };
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  function drawHud() {
    Shell.tick(G.score, say); put(hud.score, Math.round(G.score).toLocaleString()); put(hud.mult, 'x' + G.mult); hud.mult.className = G.mult > 1 ? 'hot' : '';
    put(hud.speed, String(Math.round(G.v * 3.6))); put(hud.dist, Math.round(G.d).toLocaleString() + ' m');
    put(hud.gap, Math.max(0, Math.round(G.gap)) + ' m'); hud.fill.style.transform = `scaleX(${clamp(G.gap / TUNE.gapMax, 0, 1)})`;
    hud.danger.className = G.gap < 45 ? 'near' : '';
  }

  function render(dt, clock) {
    const playing = G.state === 'play' || G.state === 'pause';
    // Skier
    const e = 0.6, nx = -(ground(G.x + e, G.d) - ground(G.x - e, G.d)) / (2 * e), nz = (ground(G.x, G.d + e) - ground(G.x, G.d - e)) / (2 * e), k = 1 - Math.exp(-dt * (G.grounded ? 16 : 2));
    G.nx = lerp(G.nx, nx, k); G.nz = lerp(G.nz, nz, k);
    const title = G.state === 'title';
    Skier.place(G.x, G.y + 0.02, G.d, title ? -0.25 : G.a, G.nx, 1, G.nz);
    const t = G.tumble;
    Skier.trick.rotation.set(G.flip - t * 7, -G.spin + t * 5, t * 2.4, 'YXZ');
    Skier.trick.position.y = 0.9 - Math.sin(Math.min(1, t * 1.4) * Math.PI / 2) * 0.35;
    Skier.pose({
      crouch: title ? 0.16 : clamp(0.32 + G.tuck * 0.62 + G.squash * 0.6 + (G.grounded ? 0 : G.big ? 0.25 : 0.1), 0, 1),
      lean: title ? 0 : G.grounded ? G.a * 1.05 : G.steer * 0.3, air: G.grounded ? 0 : 1, wind: title ? 0.35 : clamp(G.v / 22, 0, 1), idle: title ? 1 : 0
    }, dt, clock);
    Skier.root.visible = G.state !== 'over';

    Effects.avalanche(title ? -74 : G.av, clock, title ? 0.12 : 1);
    camera(dt, clock);
    const zone = World.atmosphere(G.d);
    if (zone && G.state === 'play') say(zone, 'hint');
    World.update(cam, G.x, G.y, G.d, clock);
    letters.draw(clock); Effects.update(dt, cam, clock, H * ratio);

    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
    renderer.shadowMap.needsUpdate = true; renderer.clear(); renderer.render(World.scene, cam);

    // Rear view while the slide is close
    const show = playing && G.gap < 80 && G.d > 30;
    hud.mirror.classList.toggle('on', show);
    if (show) {
      const r = hud.mirror.getBoundingClientRect(), b = 4, x = r.left + b, y = H - r.bottom + b, w = r.width - 2 * b, h = r.height - 2 * b;
      rear.position.set(G.x, snowHeight(G.x, G.d) + 3, -G.d - 1); rear.lookAt(lerp(G.x, centre(G.d - 40), 0.5), snowHeight(G.x, G.d - 40) + 4, -G.d + 40);
      Skier.root.visible = false;
      renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true); renderer.clear(); renderer.render(World.scene, rear);
      Skier.root.visible = true;
    }
    $('whiteout').style.opacity = G.state === 'over' ? clamp(1 - G.overT / 0.9, 0, 1) : playing ? clamp(1 - G.gap / 14, 0, 0.85) : 0;
    if (playing) drawHud();
  }

  let last = 0, clock = 0;
  function advance(dt) { // one drawn frame, simulated in small steps
    if (view2) { clock += dt; if (G.state === 'play') { G.shake = Math.max(0, G.shake - dt * 1.8); view2.apply(dt); } render(dt, clock); return; }
    if (G.state !== 'pause') clock += dt;
    if (G.state === 'play') for (let left = dt; left > 1e-5 && G.state === 'play';) { const s = Math.min(left, 1 / 90); step(s); left -= s; }
    if (G.state === 'play') Live.frame(G, dt, pack);
    else if (G.state === 'over') {
      const before = G.overT; G.overT += dt; G.av += 24 * dt * Math.max(0, 1 - G.overT / 4);
      if (before < 1 && G.overT >= 1) { $('over').hidden = false; ($('nameform').hidden || matchMedia('(pointer: coarse)').matches ? $('again') : $('nameinput')).focus(); }
    }
    render(G.state === 'pause' ? 0 : dt, clock);
    Sound.update({ active: G.state === 'play', speed: G.v, grounded: G.grounded && G.down <= 0, edge: G.edge || 0, gap: G.gap, mult: G.mult });
  }
  function frame(t) {
    requestAnimationFrame(frame);
    const raw = (t - last) / 1000; last = t;
    // Drop resolution on machines that cannot keep up
    if (raw > 0.024 && raw < 0.2) slow++; else slow = Math.max(0, slow - 0.5);
    if (slow > 70 && ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); slow = 0; resize(); }
    advance(clamp(raw, 0, 0.05));
  }

  // ---------- wiring ----------
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = KEY[e.code];
    if (k) { keys.add(k); e.preventDefault(); }
    else if (e.code === 'Space' || e.code === 'Enter') { if (/^(BUTTON|A)$/.test(e.target.tagName) && G.state !== 'play') return; e.preventDefault(); if (!e.repeat) press(); }
    else if (e.repeat) return;
    else if (e.code === 'Escape' || e.code === 'KeyP') pause(G.state === 'play');
    else if (e.code === 'KeyM') toggleMute();
    else if (e.code === 'KeyR' && G.state !== 'title') begin();
  });
  addEventListener('keyup', e => { if (KEY[e.code]) keys.delete(KEY[e.code]); });
  addEventListener('blur', () => { keys.clear(); pause(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  const view = $('view');
  view.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { if (G.state === 'play') press(); return; }
    if (touch.id !== null) { press(); return; } // second finger jumps
    Object.assign(touch, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now() }); view.setPointerCapture(e.pointerId);
  });
  view.addEventListener('pointermove', e => { if (e.pointerId === touch.id) { touch.dx = e.clientX - touch.x; touch.dy = e.clientY - touch.y; } });
  const lift = e => {
    if (e.pointerId !== touch.id) return;
    if (e.type === 'pointerup' && performance.now() - touch.t < 220 && Math.hypot(touch.dx, touch.dy) < 14 && G.state === 'play') press();
    touch.id = null; touch.dx = touch.dy = 0;
  };
  view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
  function toggleMute() { muted = !muted; store.set('muted', muted); showMute(); }
  function showMute() { Sound.mute(muted); $('bmute').textContent = muted ? 'Sound off' : 'Sound on'; $('bmute').setAttribute('aria-pressed', muted); }
  $('bmute').onclick = e => { toggleMute(); e.currentTarget.blur(); };
  $('bpause').onclick = () => pause(true); $('play').onclick = begin; $('again').onclick = begin; $('quit').onclick = begin; $('resume').onclick = () => pause(false);

  showMute();
  World.reset(20); Object.assign(G, fresh());
  $('act').addEventListener('pointerdown', e => { e.preventDefault(); press(); });
  // Watching: the same drawing code, fed by somebody else's run
  const view2 = Live.watching ? Live.viewer('ski', {
    G, say, advance, reset() { World.reset(Live.seed()); Effects.clear(); Object.assign(G, fresh()); letters.reset(0); camBlend = 1; camReady = false; setState('play'); },
    unpack(g, X) { if (X._L) letters.unpack(X._L); },
    after(g, was, dt) {
      if (Math.abs(g.d - was.d) > 40) { camReady = false; Effects.clear(); } else snow(dt);
      if (g.down > 0 && !(was.down > 0)) { g.shake = 1; Effects.burst(g.x, g.y, -g.d, 90, 8, 0.8); } else if (g.grounded && !was.grounded) Effects.burst(g.x, g.y, -g.d, 24, 4, 0.55);
      if (g.nextGate === was.nextGate + 1) { const gt = World.gate(was.nextGate); gt.state = g.streak > was.streak ? 1 : -1; World.paintGate(gt); }
    }
  }) : null;
  if (!window.HOLD && !Live.embedded) requestAnimationFrame(t => { last = t; frame(t); });
  return { G, TUNE, keys, step, advance, begin, press };
})();
