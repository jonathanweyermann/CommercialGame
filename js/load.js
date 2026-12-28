/* The loading screen. What you see of it is a small piece at the top of every game page, put there by tools/loading.mjs, so that it shows before any file has
   arrived. This file counts what comes in, says so when something goes wrong, and takes the screen away once the game has drawn its first pictures.
   A page lists its code with "defer". The models have type="text/model" and are fetched as soon as all code is here, so that they do not hold it up;
   those with type="text/later" follow when the game is already running. */
const Load = (() => {
  const box = document.getElementById('loading'), find = s => box.querySelector(s), bar = find('.bar'), alarm = find('[role=alert]');
  const code = new Set(), want = new Set(), came = new Set(), ran = new Set(), heard = []; let over = false, asked = false, seen = 0, part = 0, moved = performance.now(), filesIn, allIn;
  const files = new Promise(ok => { filesIn = ok; }), all = new Promise(ok => { allIn = ok; });

  function show() {
    let n = 0; for (const src of want) if (came.has(src)) n++; moved = performance.now(); box.classList.remove('slow'); if (!box.classList.contains('bad')) alarm.textContent = '';
    seen = Math.max(seen, (want.size ? 0.7 * n / want.size : 0) + 0.3 * part); bar.firstElementChild.style.transform = `scaleX(${seen})`; bar.setAttribute('aria-valuenow', Math.round(seen * 100));
    find('.say').textContent = !want.size ? 'Loading' : n < want.size ? `Loading ${n} of ${want.size}` : 'Setting up';
  }
  function fail(text) { if (over || box.classList.contains('bad')) return; box.classList.remove('slow'); box.classList.add('bad'); alarm.textContent = text; }
  const LOST = 'Part of it could not be downloaded. Check your connection, then try again.';

  const landed = src => { came.add(src); ran.add(src); for (const fn of heard) fn(); show(); if (ran.size === want.size) filesIn(); };
  const get = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  // A model may come at any moment, so a lost one is asked for again. The code has to run in order and gets no second chance.
  const model = src => get(src).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => get(src))), list = type => [...document.querySelectorAll(`script[type="text/${type}"]`)].map(s => s.src);
  function fetchModels() { if (asked) return; asked = true; for (const src of list('model')) model(src).then(() => landed(src), () => fail(LOST)); }
  const allCode = () => { for (const src of code) if (!came.has(src)) return; if (code.size) fetchModels(); };
  document.addEventListener('readystatechange', () => { if (code.size) return; for (const s of document.querySelectorAll('script[defer]')) { code.add(s.src); want.add(s.src); } for (const src of list('model')) want.add(src); show(); allCode(); });
  document.addEventListener('DOMContentLoaded', fetchModels);
  document.addEventListener('load', e => { if (code.has(e.target.src)) landed(e.target.src); }, true);
  addEventListener('error', e => {
    if (e.target === window) fail(/webgl/i.test(e.message) ? 'It needs 3D graphics, which are turned off or missing in this browser. Try turning on hardware acceleration, or use another browser.' : 'Something went wrong while it was starting.');
    else if (code.has(e.target.src)) fail(LOST);
  }, true);
  addEventListener('unhandledrejection', () => fail('Something went wrong while it was starting.'));
  // A file counts as soon as it is here, also while an earlier one still holds up its turn
  try { new PerformanceObserver(l => { let more = false; for (const { name } of l.getEntries()) if (!came.has(name)) { came.add(name); more ||= want.has(name); } if (more && !over) { show(); allCode(); } }).observe({ type: 'resource', buffered: true }); } catch { /* then they count when they run */ }
  const watch = setInterval(() => { if (document.hidden) moved = performance.now(); if (performance.now() - moved > 20000 && !box.classList.contains('bad')) { box.classList.add('slow'); alarm.textContent ||= 'This is taking longer than it should. You can wait, or try again.'; } }, 1000);
  // The game behind the screen is already listening, so nothing may reach it yet
  for (const k of ['keydown', 'pointerdown', 'mousedown', 'touchstart', 'click']) addEventListener(k, e => { if (over || box.contains(e.target)) return; e.stopImmediatePropagation(); if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); }, { capture: true, passive: false });

  function end() {
    over = true; clearInterval(watch); box.classList.add('gone'); setTimeout(() => box.remove(), 300);
    files.then(() => Promise.all(list('later').map(src => model(src).then(() => { for (const fn of heard) fn(); }, () => console.warn('Not loaded: ' + src))))).then(allIn);
  }
  if (new URLSearchParams(location.search).has('embed') && window.parent !== window) end();   // a screen in the town
  // The fonts, for signs that are painted once and keep whatever font was there
  const sheet = document.querySelector('link[media=print]'), fonts = new Promise(ok => { if (sheet) { sheet.addEventListener('load', ok); sheet.addEventListener('error', ok); } else ok(); }).then(() => Promise.all(['600', '700', 'italic 800', 'italic 900'].map(f => document.fonts.load(f + ' 20px "Barlow Condensed"')))).catch(() => {});
  return {
    files, all, fonts, end,   // files: all that the start needs is in; all: the late ones too
    onfile(fn) { heard.push(fn); },
    get over() { return over; },
    // For a game that has built its scene: waits for the files, the pictures and the graphics card
    async ready(lens, renderer, scene, cam) { const step = (n, of) => { part = n / of; show(); }; await Promise.all([files, Real.ready, lens ? lens.warm(scene, cam, step) : Look.warm(renderer, scene, cam, step)]); },
    // Call it when the drawing has begun. The first pictures still hand everything to the graphics card, so they stay behind the screen.
    done(frames = 3) { if (over) return; if (frames) requestAnimationFrame(() => this.done(frames - 1)); else end(); }
  };
})();
