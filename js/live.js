/* Live runs. While you ride, a few numbers about ten times a second go to the town server. A page opened with ?watch
   draws somebody else's run from those numbers with the same game code, about a second behind. No video is involved. */
const Live = (() => {
  const q = new URLSearchParams(location.search), watching = q.has('watch'), embedded = q.has('embed') && window.parent !== window, town = q.has('town');
  // The town server only runs on your own computer for now. Set this to true once it is on AWS as well.
  const ONLINE = false, on = ONLINE || ['localhost', '127.0.0.1'].includes(location.hostname);
  const EVERY = 0.1, DELAY = 1100, SKIP = new Set(['overT', 'latchX', 'latchY', 'prevVy', 'bump', 'warn', 'tip', 'toldManual', 'chainT', 'flowT']);
  const LEAP = { d: 15, F: 15, av: 15, x: 6, y: 6, score: Infinity, time: Infinity };   // a bigger change than this between two updates is a jump, not a movement
  const url = () => { const u = new URL('live', location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = ''; return u.href; };
  const round = v => Math.round(v * 1000) / 1000, sharing = () => on && !watching && Arcade.store.get('share', true);
  let used = 1, forced = 0, again = 0;
  const seed = () => { used = forced || again || 1 + Math.floor(Math.random() * 1e6); again = 0; return used; };
  const reuse = n => { again = Math.min(1e6, Math.max(1, n | 0)); };   // the next run gets the same obstacles as an earlier one

  // ---------- sending ----------
  let ws = null, run = null, sent = {}, clock = 0, due = 0, retry = 0;
  const open = () => ws && ws.readyState === 1, send = o => { if (open()) ws.send(JSON.stringify(o)); };
  const hello = () => { sent = {}; if (run) send({ t: 'start', game: run.game, seed: run.seed, name: Arcade.me.name, look: Arcade.looks.mine() }); };
  function start(game) {
    if (!sharing()) { run = null; return; } run = { game, seed: used }; clock = 0; due = 0;
    if (open()) hello(); else if ((!ws || ws.readyState > 1) && performance.now() > retry) { retry = performance.now() + 15000; ws = new WebSocket(url()); ws.onopen = hello; }
  }
  function snap(G, extra) {
    const now = {}, s = {}; for (const k in G) { const v = G[k]; if (SKIP.has(k)) continue; if (typeof v === 'number') now[k] = round(v); else if (typeof v === 'boolean') now[k] = v; } Object.assign(now, extra);
    let any = false; for (const k in now) { const v = now[k], j = v !== null && typeof v === 'object' ? JSON.stringify(v) : v; if (sent[k] !== j) { sent[k] = j; s[k] = v; any = true; } }
    if (any) send({ t: 's', ts: Math.round(clock * 1000), s });
  }
  function frame(G, dt, pack) { if (!run) return; clock += dt; if (clock < due || !open()) return; due = clock + EVERY - 0.004; snap(G, pack()); }
  function end(G, pack) { if (!run) return; clock += 0.01; if (open()) { snap(G, pack()); send({ t: 'end' }); } run = null; }

  // ---------- watching ----------
  function mix(a, b, t, k) {
    if (typeof b === 'number' && typeof a === 'number') return Number.isInteger(a) && Number.isInteger(b) || Math.abs(b - a) > (LEAP[k] || 2.5) ? a : a + (b - a) * t;
    if (Array.isArray(a) && Array.isArray(b) && k[0] !== '_') return a.map((v, i) => i < b.length ? mix(v, b[i], t, Array.isArray(v) ? k : 'd') : v);
    return a === undefined ? b : a;
  }
  // The numbers come from another person's browser: only known names of the right kind get in, within sane limits.
  const safe = (k, v) => k === 'd' || k === 'F' ? Math.min(70000, Math.max(-200, v)) : Math.min(1e8, Math.max(-1e8, v));
  // o: G, reset() for a new run, unpack(G, extras), after(G, before, dt) for spray and the like
  function viewer(game, o) {
    const G = o.G, state = { name: '', score: 0, live: false, status: 'wait' }; let sock = null, now = null, full = {}, buf = [], head = 0, asked = q.get('watch') || '', bar = null, points = 0;
    document.body.classList.add('watching'); if (embedded) document.body.classList.add('embedded');
    if (!embedded) {
      bar = Arcade.el('div'); bar.id = 'watchbar'; const next = Arcade.el('button', '', 'Next rider'), back = Arcade.el('a', '', town ? 'Back to town' : 'All games'); next.onclick = () => api.next(); back.href = town ? 'town.html' : './'; bar.append(Arcade.el('p'), next, back); document.body.append(bar);
    }
    const show = () => { if (bar) bar.firstChild.textContent = { wait: 'Connecting', none: 'Nobody is riding right now', off: 'The town server cannot be reached', end: `${state.name} finished with ${state.score.toLocaleString()}`, play: `${state.live ? 'Live: ' : 'Replay: '}${state.name}` }[state.status]; };
    function connect() {
      sock = new WebSocket(url()); sock.onopen = () => sock.send(JSON.stringify({ t: 'watch', game, run: asked }));
      sock.onclose = () => { state.status = 'off'; now = null; show(); setTimeout(connect, 4000); };
      sock.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.t === 'run') { now = m.run; asked = m.run; forced = Math.min(1e6, Math.max(1, m.seed | 0)); full = { ...m.s }; buf = [{ ts: m.ts, s: full }]; head = m.ts - 200; points = +full.score || 0; Object.assign(state, { name: m.name, live: m.live, score: m.score, status: 'play' }); if (typeof Forge !== 'undefined') Forge.dress(m.look); o.reset(); apply(0); show(); }
        else if (m.t === 's' && m.run === now) { full = { ...full, ...m.s }; buf.push({ ts: m.ts, s: full }); if (buf.length > 120) buf.splice(0, 60); }
        else if (m.t === 'end' && m.run === now) { setTimeout(() => { if (now !== m.run) return; Object.assign(state, { score: m.score, status: 'end' }); show(); }, DELAY); }
        else if (m.t === 'none') { now = null; state.status = 'none'; show(); }
      };
    }
    function apply(dt) {
      const last = buf[buf.length - 1]; if (!last) return; const target = last.ts - DELAY, off = target - head;
      // Runs slightly faster or slower to stay a steady distance behind
      if (off > 3000 || off < -3000) head = target; else head += dt * 1000 * (1 + Math.max(-0.5, Math.min(0.5, off / 2500))); head = Math.min(head, last.ts);
      while (buf.length > 2 && buf[1].ts <= head) buf.shift();
      const a = buf[0], b = buf[1] || a, t = b === a ? 0 : Math.max(0, Math.min(1, (head - a.ts) / (b.ts - a.ts))), X = {}, was = { d: G.d, down: G.down, grounded: G.grounded, nextGate: G.nextGate, streak: G.streak };
      for (const k in b.s) { const v = mix(a.s[k], b.s[k], t, k); if (Object.hasOwn(G, k) && typeof G[k] === typeof v && typeof v !== 'object') G[k] = typeof v === 'number' ? safe(k, v) : v; else X[k] = v; }
      state.score = Math.round(G.score); try { o.unpack(G, X); } catch { /* an odd message: keep the last picture */ }
      if (dt > 0) o.after(G, was, dt); const gain = Math.round(G.score - points); if (gain > 0 && (gain < 40 || dt === 0)) points = G.score; else if (gain >= 40) { points = G.score; if (gain > 90) o.say(`+${gain.toLocaleString()}`, gain > 900 ? 'big' : ''); }
    }
    const api = window.Watch = { state, advance(dt) { o.advance(dt); }, next() { if (sock && sock.readyState === 1) sock.send(JSON.stringify({ t: 'watch', game, after: asked })); }, pick(run) { asked = run; if (sock && sock.readyState === 1) sock.send(JSON.stringify({ t: 'watch', game, run })); }, canvas: () => document.getElementById('view') };
    connect(); show(); return { apply, state };
  }
  return { on, watching, embedded, town, sharing, seed, reuse, get used() { return used; }, start, frame, end, viewer };
})();
