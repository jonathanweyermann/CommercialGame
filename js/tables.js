/* The games garden: chess, checkers, four in a row, tic tac toe, and dots and boxes. The rules are in rules.js and the town server keeps every game,
   so this file only draws the boards and asks for moves. A table's seats are locked while a game is on; anyone else can watch.
   The computer plays too when asked (brain.js), as a robot on the chair, and gives its seat to anyone who wants it. Used by town.js. */
const Tables = (() => {
  const T = THREE, { canvas, clamp } = Kit, { el } = Arcade, { GAMES, TABLES } = Rules, $ = id => document.getElementById(id), INK = '#1d1438';
  const COLORS = { chess: '#1fb0ff', checkers: '#ff5a7a', four: '#ffd61f', ttt: '#27c9b8', dots: '#8a5cff' }, DARKS = { chess: '#fff', checkers: INK, four: INK, ttt: INK, dots: '#fff' };
  const SIDES = { chess: ['#fffaf0', '#2b2146'], checkers: ['#e8344e', '#fffaf0'], four: ['#ffd61f', '#ff5a9a'], ttt: ['#ff5a7a', '#1f6bff'], dots: ['#ff5a9a', '#1f8bff', '#ffc400', '#2fb86a'] };
  const F = (n, w = 700, i = '') => `${i}${w} ${n}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const WHY = { mate: 'Checkmate', stale: 'Stalemate', fifty: 'No progress for too long', three: 'The same position came up three times', few: 'Too few pieces left to win', none: 'No moves left', line: '', full: 'The board is full', boxes: '' };

  // ---------- chess pieces, drawn in a square of 100 ----------
  const base = 'M24 88 L76 88 Q78 80 70 77 L30 77 Q22 80 24 88 Z ', PIECES = Object.fromEntries(Object.entries({
    p: base + 'M34 77 Q44 66 43 52 L36 52 Q35 46 42 44 A15 15 0 1 1 58 44 Q65 46 64 52 L57 52 Q56 66 66 77 Z',
    r: base + 'M31 77 L36 68 L37 42 L29 36 L29 18 L39 18 L39 25 L45 25 L45 18 L55 18 L55 25 L61 25 L61 18 L71 18 L71 36 L63 42 L64 68 L69 77 Z',
    n: base + 'M31 77 Q32 62 46 51 Q38 52 34 58 Q26 60 22 53 Q24 40 34 31 L36 15 L45 23 Q66 24 71 46 Q74 62 69 77 Z M41 33 a3 3 0 1 0 .1 0 Z',
    b: base + 'M32 77 Q43 70 42 60 L36 58 Q36 53 40 51 Q30 38 46 21 A6 6 0 1 1 54 21 Q70 38 60 51 Q64 53 64 58 L58 60 Q57 70 68 77 Z M52 30 L46 44 L50 46 L56 32 Z',
    q: base + 'M31 77 Q39 64 36 54 L22 30 L36 40 L36 18 L46 38 L50 14 L54 38 L64 18 L64 40 L78 30 L64 54 Q61 64 69 77 Z M50 6 a5 5 0 1 0 .1 0 Z',
    k: base + 'M32 77 Q40 66 37 56 Q18 44 27 32 Q37 24 47 37 L47 26 L40 26 L40 19 L47 19 L47 11 L53 11 L53 19 L60 19 L60 26 L53 26 L53 37 Q63 24 73 32 Q82 44 63 56 Q60 66 68 77 Z'
  }).map(([k, d]) => [k, new Path2D(d)]));
  function piece(g, p, x, y, s) { const white = p < 'a', path = PIECES[p.toLowerCase()]; g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = white ? '#2b2146' : '#fff3d6'; g.stroke(path); g.fillStyle = white ? '#fffaf0' : '#2b2146'; g.fill(path, 'evenodd'); g.restore(); }
  function disc(g, x, y, r, c, king) { g.fillStyle = '#0003'; g.beginPath(); g.arc(x, y + r * 0.12, r, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#0000003a'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(x, y, r * 0.7, 0, 7); g.stroke(); if (king) { g.fillStyle = '#ffd61f'; g.strokeStyle = INK; g.lineWidth = r * 0.1; g.lineJoin = 'round'; g.beginPath(); [[-0.5, 0.35], [-0.55, -0.3], [-0.22, 0], [0, -0.45], [0.22, 0], [0.55, -0.3], [0.5, 0.35]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r)); g.closePath(); g.stroke(); g.fill(); } }

  // ---------- the boards ----------
  // All boards are drawn in a square of 800. o: turned round, the square picked up, the moves it has, the keyboard's square
  const dot = i => 60 + i * 136;
  function board(g, id, s, o = {}) {
    const mark = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }; g.save();
    if (id === 'chess' || id === 'checkers') {
      const at = i => { const c = i & 7, r = i >> 3; return o.flip ? [700 - c * 100, 700 - r * 100] : [c * 100, r * 100]; }; for (let i = 0; i < 64; i++) mark(...at(i), 100, 100, ((i >> 3) + i) % 2 ? id === 'chess' ? '#7d6bb8' : '#3f8f6d' : '#efe6d3');
      if (s && s.last) for (const i of s.last) mark(...at(i), 100, 100, '#ffd61f73'); if (o.sel >= 0) mark(...at(o.sel), 100, 100, '#ffd61f'); if (s && s.chk) mark(...at(s.b.indexOf(s.t ? 'k' : 'K')), 100, 100, '#ff3b5ccc');
      const b = (s || GAMES[id].start(2)).b; for (let i = 0; i < 64; i++) if (b[i] !== '.') { const [x, y] = at(i); if (id === 'chess') piece(g, b[i], x + 4, y + 4, 92); else disc(g, x + 50, y + 48, 38, SIDES.checkers[b[i].toLowerCase() === 'r' ? 0 : 1], b[i] < 'a'); }
      if (o.from) for (const i of o.from) if (i !== o.sel) { const [x, y] = at(i); g.strokeStyle = '#ffd61f'; g.lineWidth = 7; g.strokeRect(x + 5, y + 5, 90, 90); }
      if (o.to) for (const i of o.to) { const [x, y] = at(i); g.fillStyle = '#ffd61f'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); if (b[i] === '.') { g.arc(x + 50, y + 50, 15, 0, 7); g.fill(); g.stroke(); } else { g.arc(x + 50, y + 50, 45, 0, 7); g.lineWidth = 9; g.strokeStyle = '#ffd61f'; g.stroke(); } }
      if (o.cur >= 0) { const [x, y] = at(o.cur); g.strokeStyle = '#ff5a7a'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, 92, 92); }
    } else if (id === 'four') {
      mark(0, 0, 800, 800, '#dfeaf8'); g.fillStyle = '#1f6bff'; g.fillRect(16, 82, 768, 672); g.fillStyle = '#1546b8'; g.fillRect(0, 754, 800, 30); const b = s ? s.b : '.'.repeat(42), line = (o.res && o.res.line) || [];
      for (let i = 0; i < 42; i++) { const x = 70 + (i % 7) * 110, y = 138 + Math.floor(i / 7) * 112; if (b[i] === '.') { g.fillStyle = '#0f3a9e'; g.beginPath(); g.arc(x, y, 43, 0, 7); g.fill(); } else disc(g, x, y, 43, SIDES.four[+b[i]]); if (line.includes(i) || (s && s.last && s.last[0] === i)) { g.strokeStyle = '#fff'; g.lineWidth = line.includes(i) ? 12 : 6; g.beginPath(); g.arc(x, y, 43, 0, 7); g.stroke(); } }
      const c = o.cur >= 0 ? o.cur : -1; if (c >= 0 && o.can) disc(g, 70 + c * 110, 40, 34, SIDES.four[s.t]);
    } else if (id === 'ttt') {
      mark(0, 0, 800, 800, '#fff7e8'); g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = 'round'; for (const k of [278, 522]) { g.beginPath(); g.moveTo(k, 50); g.lineTo(k, 750); g.moveTo(50, k); g.lineTo(750, k); g.stroke(); } const line = (o.res && o.res.line) || []; for (const i of line) mark(44 + (i % 3) * 244, 44 + Math.floor(i / 3) * 244, 224, 224, '#ffd61f'); if (o.cur >= 0) mark(44 + (o.cur % 3) * 244, 44 + Math.floor(o.cur / 3) * 244, 224, 224, '#ffd61f66');
      if (s) for (let i = 0; i < 9; i++) if (s.b[i] !== '.') { const x = 156 + (i % 3) * 244, y = 156 + Math.floor(i / 3) * 244; g.lineWidth = 34; g.strokeStyle = SIDES.ttt[+s.b[i]]; g.beginPath(); if (s.b[i] === '0') { g.moveTo(x - 62, y - 62); g.lineTo(x + 62, y + 62); g.moveTo(x + 62, y - 62); g.lineTo(x - 62, y + 62); } else g.arc(x, y, 68, 0, 7); g.stroke(); }
    } else {
      mark(0, 0, 800, 800, '#fff7e8'); const l = s ? s.l : '.'.repeat(60), c = SIDES.dots; g.lineCap = 'round';
      for (let i = 0; i < 25; i++) if (s && s.o[i] !== '.') { g.globalAlpha = 0.42; mark(dot(i % 5), dot(Math.floor(i / 5)), 136, 136, c[+s.o[i]]); g.globalAlpha = 1; }
      for (let i = 0; i < 60; i++) { const [x0, y0, x1, y1] = ends(i), on = l[i] !== '.', cur = o.cur === i; g.strokeStyle = on ? c[+l[i]] : cur ? c[s ? s.t : 0] : '#d9d0ea'; g.globalAlpha = cur && !on ? 0.6 : 1; g.lineWidth = on || cur ? 20 : 7; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); if (on && s.last && s.last[0] === i) { g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); } } g.globalAlpha = 1;
      g.fillStyle = INK; for (let i = 0; i < 36; i++) { g.beginPath(); g.arc(dot(i % 6), dot(Math.floor(i / 6)), 13, 0, 7); g.fill(); }
    }
    g.restore();
  }
  function ends(i) { if (i < 30) { const r = Math.floor(i / 5), c = i % 5; return [dot(c), dot(r), dot(c + 1), dot(r)]; } const r = Math.floor((i - 30) / 6), c = (i - 30) % 6; return [dot(c), dot(r), dot(c), dot(r + 1)]; }
  // Which square, column or line a point on the board belongs to
  function hit(id, x, y, flip) {
    if (x < 0 || y < 0 || x > 800 || y > 800) return -1; if (id === 'chess' || id === 'checkers') { const c = clamp(Math.floor(x / 100), 0, 7), r = clamp(Math.floor(y / 100), 0, 7), i = r * 8 + c; return flip ? 63 - i : i; }
    if (id === 'four') return clamp(Math.floor((x - 15) / 110), 0, 6); if (id === 'ttt') return clamp(Math.floor((y - 34) / 244), 0, 2) * 3 + clamp(Math.floor((x - 34) / 244), 0, 2);
    let best = -1, bd = 60; for (let i = 0; i < 60; i++) { const [a, b, c, d] = ends(i), dd = Math.hypot(x - (a + c) / 2, y - (b + d) / 2) * 0.9, e = i < 30 ? Math.abs(y - b) + Math.max(0, a - x, x - c) : Math.abs(x - a) + Math.max(0, b - y, y - d); if (Math.min(dd, e) < bd) { bd = Math.min(dd, e); best = i; } } return best;
  }

  // ---------- in the town ----------
  function make(scene, land, { send, tone, changed, coarse }) {
    const G = Forge, ground = Land.ground, stop = (x, z, r) => land.stops.push([x, z, r]), props = (k, n) => { const p = G.props(k, null, n); p.mesh.receiveShadow = true; scene.add(p.mesh); return p; };
    const tops = props('gtable', 8), chairs = props('pchair', 16), stands = props('gstand', 8), kings = props('gking', 4), rooks = props('grook', 4), list = TABLES.map((t, n) => ({ n, ...t, def: GAMES[t.g], y: ground(t.x, t.z), b: null, deadline: 0 }));
    const bots = {}, here = b => b ? b.seats.filter(Boolean).length : 0, side = (t, k) => t.b.names[k] || '', robot = b => !!b && b.seats.some(q => q && q[4]), free = t => !!t.b && (t.b.st !== 'play' && t.b.seats.includes(null) || robot(t.b)), opts = (t, more) => ({ res: t.b && t.b.res, ...more });
    { // the terrace: two sorts of stone, laid like a chess board
      const [x0, x1, z0, z1] = [2.8, 16.6, -29, -16.2], nx = 28, nz = 26, g = new T.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)) + 0.045); g.computeVertexNormals();
      const R = Kit.rng(41), tex = canvas(1104, 1024, q => { for (let i = 0; i < 14; i++) for (let j = 0; j < 13; j++) { const v = R() * 12 - 6, d = (i + j) % 2, c = d ? [188, 176, 206] : [240, 229, 212]; q.fillStyle = `rgb(${c.map(k => k + v).join()})`; q.fillRect(i * 78.9, j * 78.8, 79, 79); for (let k = 0; k < 40; k++) { q.fillStyle = R() < 0.5 ? '#ffffff14' : '#00000012'; q.fillRect(i * 78.9 + R() * 76, j * 78.8 + R() * 76, 2 + R() * 5, 2 + R() * 3); } } q.strokeStyle = '#8f83a8'; q.lineWidth = 3; for (let i = 0; i <= 14; i++) { q.beginPath(); q.moveTo(i * 78.9, 0); q.lineTo(i * 78.9, 1024); q.stroke(); } for (let j = 0; j <= 13; j++) { q.beginPath(); q.moveTo(0, j * 78.8); q.lineTo(1104, j * 78.8); q.stroke(); } }); tex.anisotropy = 8;
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: tex })); m.receiveShadow = true; scene.add(m);
    }
    for (const t of list) {
      const c = COLORS[t.g]; tops.put(t.x, t.y, t.z, 0, 1, c); stop(t.x, t.z, 0.6); t.def.sides.forEach((_, i) => { if (i >= t.def.max) return; const [x, z, r] = Rules.seat(t.n, i); chairs.put(x, ground(x, z), z, r + Math.PI, 1, c); land.perches.push([x, z, r, 0.49]); });
      t.sx = t.x + 1.75; t.sz = t.z - 0.75; stands.put(t.sx, ground(t.sx, t.sz), t.sz, -0.5, 1, c); stop(t.sx, t.sz, 0.45);
      // One picture serves both the upright board and the table top: 560 x 700, the game itself in the square at the bottom
      t.cv = document.createElement('canvas'); t.cv.width = 560; t.cv.height = 700; t.tex = new T.CanvasTexture(t.cv); t.tex.colorSpace = T.SRGBColorSpace; t.tex.anisotropy = 8; const mat = new T.MeshLambertMaterial({ map: t.tex, emissive: '#ffffff', emissiveMap: t.tex, emissiveIntensity: 0.22 });
      const face = new T.Mesh(new T.PlaneGeometry(1.1, 1.375), mat); face.position.set(t.sx + Math.sin(-0.5) * 0.045, ground(t.sx, t.sz) + 1.6, t.sz + Math.cos(-0.5) * 0.045); face.rotation.y = -0.5; scene.add(face);
      const flat = new T.PlaneGeometry(1.02, 1.02), uv = flat.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, 0.02 + uv.getX(i) * 0.96, (12 + uv.getY(i) * 537.6) / 700); flat.rotateX(-Math.PI / 2); t.top = new T.Mesh(flat, mat); t.top.position.set(t.x, t.y + 0.804, t.z); t.top.receiveShadow = true; scene.add(t.top); picture(t);
    }
    kings.put(3.5, ground(3.5, -20.4), -20.4, 0.4, 0.8, '#fff6e4'); stop(3.5, -20.4, 0.4); kings.put(15.9, ground(15.9, -20.6), -20.6, 0, 0.8, '#4b3a78'); stop(15.9, -20.6, 0.4); rooks.put(3.5, ground(3.5, -28.4), -28.4, 0.2, 0.85, '#4b3a78'); stop(3.5, -28.4, 0.4); rooks.put(15.9, ground(15.9, -28.4), -28.4, 0, 0.85, '#fff6e4'); stop(15.9, -28.4, 0.4);
    for (const p of [tops, chairs, stands, kings, rooks]) p.done();

    function line(t) { // what is going on, in a few words, for people passing by
      const b = t.b; if (!b || b.st === 'open') return here(b) ? `${b.seats.find(q => q && !q[4])[1]} is waiting to play` : 'Sit down to play'; if (b.st === 'play') return b.order.length > 2 ? `${side(t, b.s.t)} to move` : `${side(t, 0)} v ${side(t, 1)}`; return result(t);
    }
    function result(t) { const r = t.b.res, w = r.win.map(k => side(t, k)); return w.length ? `${w.join(' and ')} won` : 'A draw'; }
    function picture(t) {
      const g = t.cv.getContext('2d'); g.fillStyle = INK; g.fillRect(0, 0, 560, 700); g.fillStyle = COLORS[t.g]; g.beginPath(); g.moveTo(24, 10); g.lineTo(554, 10); g.lineTo(538, 76); g.lineTo(8, 76); g.fill(); g.fillStyle = DARKS[t.g]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F(56, 900, 'italic '); g.fillText(t.def.name, 280, 45, 490); g.fillStyle = '#fff'; g.font = F(42); g.fillText(line(t), 280, 109, 536);
      g.save(); g.translate(11.2, 150.4); g.scale(537.6 / 800, 537.6 / 800); board(g, t.g, t.b && t.b.s, opts(t)); g.restore(); robots(t); t.tex.needsUpdate = true; t.top.rotation.y = t.b && t.b.order[0] === 1 && t.def.max === 2 ? Math.PI : 0;
    }

    // The robots on the chairs
    function robots(t) { for (let i = 0; i < t.def.max; i++) { const key = t.n + '.' + i, on = !!t.b && !!t.b.seats[i] && !!t.b.seats[i][4]; if (on && !bots[key]) { const [x, z, r] = Rules.seat(t.n, i), m = bots[key] = G.mesh('gbot', COLORS[t.g], scene); m.position.set(x, ground(x, z), z); m.rotation.y = r + Math.PI; } if (bots[key]) bots[key].visible = on; } }

    // ---------- the panel ----------
    // Shown to whoever sits at a table or watches one
    const cpu = () => Arcade.store.get('cpu', 0), strong = ['Easy', 'Medium', 'Hard'].map((n, i) => { const q = el('button', '', n); q.type = 'button'; q.onclick = () => { Arcade.store.set('cpu', i); send({ t: 'level', lv: i }); }; $('tlevel').append(q); return q; });
    const box = $('table'), cv = $('tboard'), gx = cv.getContext('2d'); let open = -1, mineId = 0, seat = null, sel = -1, cur = -1, keys = false, sure = false, asked = '';
    const mySeat = t => t.b ? t.b.seats.findIndex(q => q && q[0] === mineId) : -1, playing = t => seat && seat.n === t.n && t.b.st === 'play' && t.b.order.includes(seat.i) && !(t.b.s.out || []).includes(t.b.order.indexOf(seat.i)), myTurn = t => playing(t) && t.b.order[t.b.s.t] === seat.i, flipped = t => !!t.b && t.b.order.length === 2 && !!seat && seat.n === t.n && t.b.order[1] === seat.i && t.g === 'chess' || !!t.b && !!seat && seat.n === t.n && t.b.order[1] === seat.i && t.g === 'checkers';
    const moves = t => myTurn(t) ? t.def.moves(t.b.s) : [];
    function paint() {
      const t = list[open]; if (!t) return; const m = moves(t), two = t.g === 'chess' || t.g === 'checkers'; if (two && myTurn(t) && t.g === 'checkers' && t.b.s.k >= 0) sel = t.b.s.k;
      board(gx, t.g, t.b && t.b.s, opts(t, { flip: flipped(t), can: myTurn(t), sel: two ? sel : -1, cur: myTurn(t) && (keys || !two) ? cur : -1, from: t.g === 'checkers' && sel < 0 ? new Set(m.map(q => q[0])) : null, to: two && sel >= 0 ? new Set(m.filter(q => q[0] === sel).map(q => q[1])) : null }));
    }
    function words(t) {
      const b = t.b; if (!b) return 'One moment'; const mine = seat && seat.n === t.n;
      if (b.st === 'open') { const k = here(b), need = t.def.min - k; if (!mine) return k ? `${line(t)}. Sit down to join.` : 'Nobody is playing yet'; return t.def.max > 2 && need <= 0 ? `${k} of ${t.def.max} seats taken` : 'Waiting for someone to sit down'; }
      if (b.st === 'play') { const k = b.s.t, away = (b.seats[b.order[k]] || [])[2]; return myTurn(t) ? b.s.chk ? 'Check! Your turn' : t.g === 'checkers' && moves(t).some(([f, to]) => Math.abs((f >> 3) - (to >> 3)) === 2) ? 'Your turn. You have to take.' : 'Your turn' : away ? `${side(t, k)} lost the connection. Holding the seat.` : `${side(t, k)} is thinking`; }
      const r = b.res, me = mine ? b.order.indexOf(seat.i) : -1, how = r.why === 'time' ? `${r.who === me ? 'You' : side(t, r.who)} ran out of time.` : r.why === 'left' ? `${r.who === me ? 'You' : side(t, r.who)} left.` : WHY[r.why] ? WHY[r.why] + '.' : ''; return `${me >= 0 && r.win.includes(me) ? 'You won!' : result(t) + '.'} ${how}`.trim();
    }
    function show() {
      const t = list[open]; box.hidden = !t; document.body.classList.toggle('attable', !!t); if (!t) return; const b = t.b, mine = !!seat && seat.n === t.n; box.style.setProperty('--c', COLORS[t.g]); box.style.setProperty('--i', DARKS[t.g]); $('tableh').textContent = t.def.name; $('tsay').textContent = (t.note ? t.note + ' ' : '') + words(t); $('teyes').textContent = b && b.eyes ? `${b.eyes} watching` : '';
      const row = $('tplayers'); row.textContent = ''; if (b) (b.st === 'open' ? b.seats.map((q, i) => q ? i : -1).filter(i => i >= 0) : b.order).forEach((s, k) => { const q = b.seats[s], on = b.st === 'play' && b.s.t === k, e = el('span', on ? 'on' : '', b.st === 'open' ? q[1] : b.names[k]); if (b.st !== 'open') { const i = el('i'); i.style.background = SIDES[t.g][k]; i.title = t.def.sides[k]; e.prepend(i); } if (b.s && b.s.pts) e.append(el('b', '', b.s.pts[k])); if (on) { const c = el('em'); c.id = 'tclock'; e.append(c); } if (b.st === 'over' && q && q[3]) e.append(el('em', '', 'ready')); row.append(e); });
      $('tlevel').hidden = !mine || !robot(b); strong.forEach((q, i) => q.setAttribute('aria-pressed', !!b && b.lv === i));
      const acts = $('tacts'), said = document.activeElement && acts.contains(document.activeElement); acts.textContent = ''; const add = (text, fn, main) => { const q = el('button', main ? 'main' : '', text); q.type = 'button'; q.onclick = fn; acts.append(q); return q; };
      if (asked) { for (const [i, n] of ['Queen', 'Rook', 'Bishop', 'Knight'].entries()) add(n, () => { const m = asked; asked = ''; go([...m, i]); }, !i); }
      else if (mine) { if (b.st === 'open' && t.def.max > 2 && here(b) >= t.def.min) add(`Start with ${here(b)}`, () => send({ t: 'go' }), true); if (b.seats.includes(null) && (b.st === 'open' || b.st === 'over' && here(b) < 2)) add(t.def.max > 2 ? 'Add a computer' : 'Play the computer', () => send({ t: 'local', lv: cpu() }), here(b) < t.def.min); if (b.st === 'over') { const q = b.seats[seat.i]; if (q && !q[3] && here(b) > 1) add('Play again', () => send({ t: 'go' }), true); } if (playing(t)) add(sure ? 'Yes, give up' : 'Give up', () => { if (sure) send({ t: 'up' }); else { sure = true; show(); } }); else add('Stand up', () => send({ t: 'up' })); if (sure) add('Keep playing', () => { sure = false; show(); }, true); }
      else { if (free(t)) add(b.st === 'play' ? 'Replace the computer' : 'Sit down', () => sit(t.n), true); add('Stop watching', () => close()); }
      if (said && acts.firstChild) acts.firstChild.focus(); clock(); paint();
    }
    const due = b => b.left < 0 ? 0 : performance.now() + b.left; // no hurry in a town of your own
    function clock() { const c = $('tclock'), t = list[open]; if (c && t && !t.deadline) c.textContent = ''; else if (c && t) { const s = Math.max(0, Math.ceil((t.deadline - performance.now()) / 1000)); c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; c.classList.toggle('late', s <= 10); } }
    setInterval(clock, 500);
    function go(m) { sel = -1; asked = ''; send({ t: 'play', m }); show(); }
    function press(i) { // a click on the board, or Enter on the keyboard's square
      const t = list[open]; if (!t || i < 0 || !myTurn(t)) return; const m = moves(t); if (t.g !== 'chess' && t.g !== 'checkers') { if (m.some(q => q[0] === i)) go([i]); return; }
      const hits = m.filter(q => q[0] === sel && q[1] === i); if (sel >= 0 && hits.length) { if (hits.length > 1) { asked = [sel, i]; $('tsay').textContent = 'What should your pawn become?'; show(); $('tsay').textContent = 'What should your pawn become?'; $('tacts').firstChild.focus(); } else go(hits[0]); return; }
      asked = ''; sel = m.some(q => q[0] === i) ? i === sel ? -1 : i : -1; if (sel >= 0) tone(74, { len: 0.06, vol: 0.1 }); show();
    }
    const spot = e => { const r = cv.getBoundingClientRect(), t = list[open]; return hit(t.g, (e.clientX - r.left) / r.width * 800, (e.clientY - r.top) / r.height * 800, flipped(t)); };
    cv.addEventListener('pointermove', e => { if (open < 0 || e.pointerType === 'touch') return; const i = spot(e); if (i !== cur || keys) { cur = i; keys = false; paint(); } }); cv.addEventListener('pointerleave', () => { if (!keys) { cur = -1; paint(); } });
    cv.addEventListener('click', e => { if (open < 0) return; keys = false; press(spot(e)); });
    cv.addEventListener('keydown', e => {
      const t = list[open], d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (!t) return; if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); press(cur); return; } if (!d || !playing(t)) return; e.preventDefault(); e.stopPropagation(); keys = true; const f = flipped(t) ? -1 : 1, two = t.g === 'chess' || t.g === 'checkers';
      if (cur < 0) cur = two ? 52 : t.g === 'four' ? 3 : t.g === 'ttt' ? 4 : 12; else if (t.g === 'four') cur = clamp(cur + d[0], 0, 6); else if (t.g === 'dots') { const [a, b, c, q] = ends(cur), x = (a + c) / 2 + d[0] * 136, y = (b + q) / 2 + d[1] * 68; let best = cur, bd = 1e9; for (let i = 0; i < 60; i++) { if (i === cur) continue; const [k, l, m, n] = ends(i), u = (k + m) / 2 - (a + c) / 2, v = (l + n) / 2 - (b + q) / 2; if (u * d[0] + v * d[1] < 30) continue; const w = Math.hypot((k + m) / 2 - x, (l + n) / 2 - y); if (w < bd) { bd = w; best = i; } } cur = best; } else { const n = two ? 8 : 3; cur = clamp(Math.floor(cur / n) + d[1] * f, 0, n - 1) * n + clamp(cur % n + d[0] * f, 0, n - 1); } paint();
    });

    function sit(n) { send({ t: 'sit', n, lv: cpu() }); }
    function watch(n) { open = n; sel = -1; cur = -1; sure = false; asked = ''; send({ t: 'look', n }); show(); if (!coarse) cv.focus(); }
    function close() { if (seat || open < 0) return; open = -1; send({ t: 'look', n: -1 }); show(); changed(null, 'close'); }
    function settle() { // finds out from the server whether this player has a seat
      let now = null; for (const t of list) { const i = mySeat(t); if (i >= 0) now = { n: t.n, i }; } const was = seat; if ((was && was.n) === (now && now.n) && (was && was.i) === (now && now.i)) return; seat = now; sel = -1; cur = -1; sure = false; asked = '';
      if (now) { open = now.n; changed(Rules.seat(now.n, now.i), 'sit'); show(); if (!coarse) cv.focus(); } else { open = -1; show(); changed(was && Rules.seat(was.n, was.i), 'up'); }
    }
    function got(b) {
      const t = list[b.n], old = t.b; t.b = b; t.deadline = due(b); settle(); picture(t);
      const i = old && old.st === 'play' && b.st === 'play' ? b.seats.findIndex((q, k) => q && !q[4] && old.seats[k] && old.seats[k][4]) : -1; if (i >= 0) t.note = `${b.seats[i][0] === mineId ? 'You' : b.seats[i][1]} took over from the computer.`; else if (!old || !b.s || !old.s || JSON.stringify(b.s.last) !== JSON.stringify(old.s.last)) t.note = '';
      if (open !== b.n) return; if (!old || b.st !== old.st || (b.s && old.s && b.s.t !== old.s.t)) { sel = -1; asked = ''; sure = false; }
      if (b.st === 'play' && (!old || old.st !== 'play')) [67, 72].forEach((k, i) => tone(k, { t: i * 0.1, len: 0.2 })); else if (b.st === 'play' && old.s && JSON.stringify(old.s.last) !== JSON.stringify(b.s.last)) tone(myTurn(t) ? 69 : 62, { len: 0.09, vol: 0.18 });
      if (b.st === 'over' && old && old.st === 'play') { const won = seat && b.res.win.includes(b.order.indexOf(seat.i)); (won ? [72, 76, 79, 84] : b.res.win.length ? [67, 64] : [67, 67]).forEach((k, i) => tone(k, { t: i * 0.1, len: 0.3 })); if (won) changed(null, 'won'); } show();
    }
    show();
    return {
      list, got, watch, close, sit, all(id, tables) { mineId = id; if (!tables) return; for (const b of tables) { list[b.n].b = b; list[b.n].deadline = due(b); } settle(); list.forEach(picture); if (open >= 0 && !seat) send({ t: 'look', n: open }); show(); },
      lost() { for (const t of list) t.b = null; settle(); list.forEach(picture); show(); }, get seat() { return seat; }, get open() { return open; }, get playing() { return !!seat && list[seat.n].b.st === 'play'; }, press, get turn() { const t = list[open]; return !!t && myTurn(t); },
      near(x, z) { let best = null, bd = 2.5; for (const t of list) { const d = Math.min(Math.hypot(x - t.x, z - t.z), Math.hypot(x - t.sx, z - t.sz) + 0.6); if (d < bd) { bd = d; best = t; } } return best; }, colors: t => [COLORS[t.g], DARKS[t.g]], free
    };
  }
  return { make, board };
})();
