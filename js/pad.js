/* On-screen controls for phones and tablets, shared by all eight games: a stick for the left thumb and buttons for the right.
   A game says what it needs in `pad`: { up, down } name the two small buttons, { stick: 'xy' } makes the stick work in all directions
   (the others only steer with it on the ground, and spin or flip in the air), { quick: true } makes it answer in a straight line,
   { mirror: true } keeps the pause button clear of a rear-view mirror. */
const Pad = (() => {
  const LEVELS = { Gentle: [112, 1.9], Normal: [92, 1.6], Quick: [66, 1.2] }, NAMES = Object.keys(LEVELS), store = Arcade.store;
  const thumbs = () => document.body.classList.add('thumbs');
  let level = store.get('steering', 'Normal'); if (!LEVELS[level]) level = 'Normal';
  // How far the thumb is from where it landed, as -1 to 1. Small movements do little, so the first centimetre is for fine steering.
  const bend = (v, dead, reach, power) => { const t = Math.min(1, Math.max(0, (Math.abs(v) - dead) / (reach - dead))); return Math.sign(v) * t ** power; };

  /* o: view (the canvas), pad (above), play() is a run going, air() is the player off the ground, press() the main button, tap(k) a flick: l r u d */
  function make(o) {
    const $ = id => document.getElementById(id), el = Arcade.el, want = o.pad || {}, free = want.stick === 'xy', down = new Set(), other = new Map();
    const s = { id: null, x: 0, y: 0, dx: 0, dy: 0, t: 0, far: 0 }, me = { read, clear, hold: false, ease: false }; let used = false, flicked = 0;
    const stick = el('div'), knob = el('i'); stick.id = 'stick'; stick.setAttribute('aria-hidden', 'true'); stick.append(knob); document.body.append(stick); document.body.classList.toggle('mirrored', !!want.mirror);

    // Buttons. Each follows its own finger, also when that slides off the edge
    function button(b, on, off) {
      const fingers = new Set(), end = e => { fingers.delete(e.pointerId); if (!fingers.size) { b.classList.remove('on'); off(); } }; b.tabIndex = -1;
      b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } fingers.add(e.pointerId); b.classList.add('on'); on(); });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, end); b.addEventListener('contextmenu', e => e.preventDefault());
      return () => { fingers.clear(); b.classList.remove('on'); off(); };
    }
    const resets = [], act = $('act'); if (act) resets.push(button(act, () => { me.hold = true; o.press(); }, () => { me.hold = false; }));
    for (const [k, dir] of [['up', 'u'], ['down', 'd']]) if (want[k]) { const b = el('button', 'padkey ' + k, want[k]); b.type = 'button'; document.body.append(b); resets.push(button(b, () => { used = true; down.add(k); o.tap(dir); }, () => down.delete(k))); }

    const reach = () => Math.min(LEVELS[level][0], Math.max(56, Math.min(innerWidth, innerHeight) * 0.27));
    function show() { // the ring sits where the thumb landed
      stick.classList.toggle('on', s.id !== null); if (s.id === null) { stick.style.left = stick.style.top = stick.style.bottom = ''; knob.style.transform = ''; return; }
      const r = stick.offsetWidth / 2, k = Math.min(1, r / Math.max(1, Math.hypot(s.dx, s.dy))); stick.style.left = s.x - r + 'px'; stick.style.top = s.y - r + 'px'; stick.style.bottom = 'auto'; knob.style.transform = `translate(${s.dx * k}px,${s.dy * k}px)`;
    }
    // A flick is quick: 38 pixels within an eighth of a second. Slow steering never sets one off
    function flick(f, e) {
      const now = performance.now(); f.push([now, e.clientX, e.clientY]); while (now - f[0][0] > 125) f.shift(); if (now - flicked < 220) return;
      const x = e.clientX - f[0][1], y = e.clientY - f[0][2]; if (Math.max(Math.abs(x), Math.abs(y)) < 38) return; flicked = now; f.length = 0; f.push([now, e.clientX, e.clientY]); o.tap(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : y > 0 ? 'd' : 'u');
    }
    o.view.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return; thumbs(); try { o.view.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
      const trail = [[performance.now(), e.clientX, e.clientY]]; if (s.id !== null) { other.set(e.pointerId, trail); o.press(); return; } // a second finger works like the main button
      used = true; Object.assign(s, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: performance.now(), far: 0, trail }); show();
    });
    o.view.addEventListener('pointermove', e => {
      if (other.has(e.pointerId)) return flick(other.get(e.pointerId), e); if (e.pointerId !== s.id) return;
      s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; s.far = Math.max(s.far, Math.hypot(s.dx, s.dy)); flick(s.trail, e); show();
    });
    const lift = e => {
      if (other.delete(e.pointerId) || e.pointerId !== s.id) return; const tap = e.type === 'pointerup' && s.far < 10 && performance.now() - s.t < 220 && s.x > innerWidth / 2; // only the right half, so a dab of the steering thumb is never a jump
      s.id = null; s.dx = s.dy = 0; show(); if (tap && o.play()) o.press();
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) o.view.addEventListener(n, lift);
    addEventListener('keydown', () => { used = false; });

    function read() {
      const R = reach(), p = want.quick ? 1 : LEVELS[level][1], all = free || o.air(); let x = 0, y = down.has('up') - down.has('down');
      if (s.id !== null) { x = bend(s.dx, want.quick ? 10 : 7, want.quick ? R * 0.7 : R, p); if (all) y += bend(-s.dy, want.quick ? 10 : free ? 14 : 26, want.quick ? R * 0.7 : R, p); }
      me.ease = used && !x; return [x, Math.max(-1, Math.min(1, y))]; // ease: no hand on the steering, so the games slowly straighten up
    }
    function clear() { s.id = null; s.dx = s.dy = 0; other.clear(); resets.forEach(f => f()); show(); }

    // How strongly the stick steers, on the title and pause screens
    const set = () => { for (const b of document.querySelectorAll('.steering')) { b.textContent = 'Steering: ' + level.toLowerCase(); b.setAttribute('aria-label', `Steering is ${level.toLowerCase()}. Press to change it`); } };
    for (const place of [document.querySelector('#title .touch'), $('kept')]) if (place) { const b = el('button', 'plain steering'); b.type = 'button'; b.onclick = () => { level = NAMES[(NAMES.indexOf(level) + 1) % NAMES.length]; store.set('steering', level); set(); }; place.after(b); }
    set(); if (Kit.coarse) thumbs(); return me;
  }
  return { make };
})();
