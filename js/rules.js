/* What the page and the town server have to agree on: the rules of the table games, where the tables stand, and the pond with its fish.
   Every game has: start(players), moves(state), play(state, move) for the next state or null, and end(state) for a result or null.
   A state is plain data. `t` is the player to move; names that start with _ stay on the server. */
((root, make) => { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Rules = make(); })(typeof window === 'undefined' ? this : window, () => {
  const put = (b, i, c) => b.slice(0, i) + c + b.slice(i + 1), same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const legal = (g, s, m) => Array.isArray(m) && m.length < 4 && m.every(Number.isInteger) && g.moves(s).some(q => same(q, m));

  // ---------- chess ----------
  // 64 letters from a8 to h1, capitals for White. c: who may still castle, e: the square a pawn can be taken on in passing, h: moves since a capture or pawn move
  const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]], BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ROYAL = [...ROOK, ...BISHOP], PROMO = 'QRBN';
  const mine = (p, t) => p !== '.' && (p < 'a' ? 0 : 1) === t;
  function hit(b, sq, by) { // is this square attacked by that side?
    const r = sq >> 3, c = sq & 7, is = (y, x, set) => y >= 0 && y < 8 && x >= 0 && x < 8 && mine(b[y * 8 + x], by) && set.includes(b[y * 8 + x].toUpperCase());
    const py = by ? r - 1 : r + 1; if (is(py, c - 1, 'P') || is(py, c + 1, 'P')) return true;
    for (const [y, x] of KNIGHT) if (is(r + y, c + x, 'N')) return true; for (const [y, x] of ROYAL) if (is(r + y, c + x, 'K')) return true;
    for (const [dirs, set] of [[ROOK, 'RQ'], [BISHOP, 'BQ']]) for (const [y, x] of dirs) for (let q = r + y, w = c + x; q >= 0 && q < 8 && w >= 0 && w < 8; q += y, w += x) if (b[q * 8 + w] !== '.') { if (is(q, w, set)) return true; break; }
    return false;
  }
  const king = (b, t) => b.indexOf(t ? 'k' : 'K');
  function move(b, e, [from, to, promo]) { // the board after a move, without asking if it is allowed
    const p = b[from], P = p.toUpperCase(); let n = put(put(b, from, '.'), to, promo === undefined ? p : p < 'a' ? PROMO[promo] : PROMO[promo].toLowerCase());
    if (P === 'P' && to === e) n = put(n, to + (p < 'a' ? 8 : -8), '.'); if (P === 'K' && Math.abs(to - from) === 2) { const long = to < from; n = put(put(n, long ? to - 2 : to + 1, '.'), long ? to + 1 : to - 1, p < 'a' ? 'R' : 'r'); }
    return n;
  }
  const chess = {
    name: 'Chess', min: 2, max: 2, secs: 180, sides: ['White', 'Black'],
    start: () => ({ b: 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR', t: 0, c: 'KQkq', e: -1, h: 0, last: null, chk: false, _seen: {} }),
    moves(s) {
      const { b, t, e, c: rights } = s, out = [], try_ = (f, to, promo) => { const m = promo === undefined ? [f, to] : [f, to, promo], n = move(b, e, m); if (!hit(n, king(n, t), 1 - t)) out.push(m); };
      for (let f = 0; f < 64; f++) {
        if (!mine(b[f], t)) continue; const P = b[f].toUpperCase(), r = f >> 3, c = f & 7;
        if (P === 'P') {
          const d = t ? 1 : -1, last = t ? 7 : 0, go = to => { if (to >> 3 === last) for (let k = 0; k < 4; k++) try_(f, to, k); else try_(f, to); }, up = f + d * 8;
          if (b[up] === '.') { go(up); if (r === (t ? 1 : 6) && b[up + d * 8] === '.') try_(f, up + d * 8); } for (const x of [-1, 1]) if (c + x >= 0 && c + x < 8) { const to = up + x; if (mine(b[to], 1 - t) || to === e) go(to); }
        } else {
          const far = P === 'N' || P === 'K' ? 1 : 8; for (const [y, x] of P === 'N' ? KNIGHT : P === 'R' ? ROOK : P === 'B' ? BISHOP : ROYAL) for (let k = 1; k <= far; k++) { const q = r + y * k, w = c + x * k; if (q < 0 || q > 7 || w < 0 || w > 7) break; const to = q * 8 + w; if (mine(b[to], t)) break; try_(f, to); if (b[to] !== '.') break; }
          if (P === 'K' && !hit(b, f, 1 - t)) { const [K, Q] = t ? 'kq' : 'KQ'; if (rights.includes(K) && b[f + 1] === '.' && b[f + 2] === '.' && !hit(b, f + 1, 1 - t)) try_(f, f + 2); if (rights.includes(Q) && b[f - 1] === '.' && b[f - 2] === '.' && b[f - 3] === '.' && !hit(b, f - 1, 1 - t)) try_(f, f - 2); }
        }
      }
      return out;
    },
    play(s, m) {
      if (!legal(chess, s, m)) return null; const [f, to] = m, p = s.b[f], pawn = p.toUpperCase() === 'P', b = move(s.b, s.e, m), t = 1 - s.t; let c = s.c; for (const [sq, k] of [[60, 'KQ'], [63, 'K'], [56, 'Q'], [4, 'kq'], [7, 'k'], [0, 'q']]) if (f === sq || to === sq) for (const q of k) c = c.replace(q, '');
      let e = -1; if (pawn && Math.abs(to - f) === 16) { const foe = s.t ? 'P' : 'p'; if (((to & 7) > 0 && b[to - 1] === foe) || ((to & 7) < 7 && b[to + 1] === foe)) e = (f + to) / 2; }
      const n = { b, t, c, e, h: pawn || s.b[to] !== '.' ? 0 : s.h + 1, last: [f, to], chk: hit(b, king(b, t), 1 - t) }; if (s._seen) { const k = b + t + c + e; n._seen = { ...s._seen, [k]: (s._seen[k] || 0) + 1 }; n._same = n._seen[k]; } return n;
    },
    end(s) {
      if (!chess.moves(s).length) return s.chk ? { win: [1 - s.t], why: 'mate' } : { win: [], why: 'stale' }; if (s.h >= 100) return { win: [], why: 'fifty' }; if (s._same >= 3) return { win: [], why: 'three' };
      const left = [...s.b].map((p, i) => [p.toUpperCase(), (i + (i >> 3)) % 2]).filter(([p]) => p !== '.' && p !== 'K'); return left.length < 2 && (!left.length || 'BN'.includes(left[0][0])) || left.every(([p, c]) => p === 'B' && c === left[0][1]) ? { win: [], why: 'few' } : null;
    }
  };

  // ---------- checkers ----------
  // r and w are the two sides, capitals are kings. You must take when you can, and go on taking with the same piece (k).
  const kind = p => p.toLowerCase(), RED = 'rw';
  function hops(s, f, take) {
    const p = s.b[f], out = [], r = f >> 3, c = f & 7; for (const y of p < 'a' ? [-1, 1] : p === 'r' ? [-1] : [1]) for (const x of [-1, 1]) { const q = r + y * (take ? 2 : 1), w = c + x * (take ? 2 : 1); if (q < 0 || q > 7 || w < 0 || w > 7 || s.b[q * 8 + w] !== '.') continue; if (take && kind(s.b[(r + y) * 8 + c + x]) !== RED[1 - s.t]) continue; out.push([f, q * 8 + w]); } return out;
  }
  const checkers = {
    name: 'Checkers', min: 2, max: 2, secs: 90, sides: ['Red', 'White'],
    start: () => ({ b: [...Array(64)].map((_, i) => ((i >> 3) + i) % 2 ? i < 24 ? 'w' : i > 39 ? 'r' : '.' : '.').join(''), t: 0, k: -1, h: 0, last: null }),
    moves(s) { const own = s.k >= 0 ? [s.k] : [...s.b].map((p, i) => kind(p) === RED[s.t] ? i : -1).filter(i => i >= 0), take = own.flatMap(f => hops(s, f, true)); return take.length || s.k >= 0 ? take : own.flatMap(f => hops(s, f, false)); },
    play(s, m) {
      if (!legal(checkers, s, m)) return null; const [f, to] = m, p = s.b[f], took = Math.abs((to >> 3) - (f >> 3)) === 2, crown = p > 'a' && to >> 3 === (p === 'r' ? 0 : 7); let b = put(put(s.b, f, '.'), to, crown ? p.toUpperCase() : p); if (took) b = put(b, (f + to) / 2, '.');
      const n = { b, t: s.t, k: -1, h: took || p > 'a' ? 0 : s.h + 1, last: [f, to] }; if (took && !crown && hops(n, to, true).length) n.k = to; else n.t = 1 - s.t; return n;
    },
    end: s => !checkers.moves(s).length ? { win: [1 - s.t], why: 'none' } : s.h >= 80 ? { win: [], why: 'fifty' } : null
  };

  // ---------- four in a row and tic tac toe ----------
  function rows(b, w, h, n) { for (let i = 0; i < w * h; i++) if (b[i] !== '.') for (const [x, y] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const c = i % w + x * (n - 1), r = Math.floor(i / w) + y * (n - 1); if (c < 0 || c >= w || r >= h) continue; const line = [...Array(n)].map((_, k) => i + k * (x + y * w)); if (line.every(q => b[q] === b[i])) return line; } return null; }
  const lined = (w, h, n) => s => { const l = rows(s.b, w, h, n); return l ? { win: [+s.b[l[0]]], why: 'line', line: l } : s.b.includes('.') ? null : { win: [], why: 'full' }; };
  const four = {
    name: 'Four in a row', min: 2, max: 2, secs: 45, sides: ['Yellow', 'Pink'], start: () => ({ b: '.'.repeat(42), t: 0, last: null }),
    moves: s => [0, 1, 2, 3, 4, 5, 6].filter(c => s.b[c] === '.').map(c => [c]),
    play(s, m) { if (!legal(four, s, m)) return null; let i = m[0] + 35; while (s.b[i] !== '.') i -= 7; return { b: put(s.b, i, String(s.t)), t: 1 - s.t, last: [i] }; }, end: lined(7, 6, 4)
  };
  const ttt = {
    name: 'Tic tac toe', min: 2, max: 2, secs: 30, sides: ['Crosses', 'Noughts'], start: () => ({ b: '.'.repeat(9), t: 0, last: null }),
    moves: s => [...s.b].map((c, i) => c === '.' ? [i] : null).filter(Boolean), play: (s, m) => legal(ttt, s, m) ? { b: put(s.b, m[0], String(s.t)), t: 1 - s.t, last: [m[0]] } : null, end: lined(3, 3, 3)
  };

  // ---------- dots and boxes, for two to four ----------
  // l: 60 lines, first the 30 flat ones row by row, then the 30 upright ones. o: who owns each of the 25 boxes. Closing a box gives another turn.
  const N = 5, sidesOf = i => { const r = Math.floor(i / N), c = i % N; return [r * N + c, (r + 1) * N + c, 30 + r * (N + 1) + c, 30 + r * (N + 1) + c + 1]; };
  const next = (s, t) => { for (let i = 1; i <= s.pts.length; i++) { const q = (t + i) % s.pts.length; if (!s.out.includes(q)) return q; } return t; };
  const dots = {
    name: 'Dots and boxes', min: 2, max: 4, secs: 45, sides: ['Pink', 'Blue', 'Yellow', 'Green'], start: k => ({ l: '.'.repeat(60), o: '.'.repeat(25), t: 0, pts: Array(k).fill(0), out: [], last: null }),
    moves: s => [...s.l].map((c, i) => c === '.' ? [i] : null).filter(Boolean),
    play(s, m) { if (!legal(dots, s, m)) return null; const n = { ...s, l: put(s.l, m[0], String(s.t)), pts: [...s.pts], last: [m[0]] }; let got = 0; for (let i = 0; i < 25; i++) if (n.o[i] === '.' && sidesOf(i).every(q => n.l[q] !== '.')) { n.o = put(n.o, i, String(s.t)); got++; } n.pts[s.t] += got; if (!got) n.t = next(s, s.t); return n; },
    drop(s, i) { const n = { ...s, out: [...s.out, i] }; if (n.t === i) n.t = next(n, i); return n; },
    end(s) { const inn = s.pts.map((_, i) => i).filter(i => !s.out.includes(i)); if (inn.length === 1) return { win: inn, why: 'left' }; if (s.o.includes('.')) return null; const top = Math.max(...inn.map(i => s.pts[i])), w = inn.filter(i => s.pts[i] === top); return { win: w.length === inn.length ? [] : w, why: 'boxes' }; }
  };

  // ---------- places ----------
  // The games garden, beside the way to the ski lodge. Seat 0 is on the south side.
  const GAMES = { chess, checkers, four, ttt, dots }, TABLES = [{ g: 'chess', x: 5.6, z: -18.4 }, { g: 'ttt', x: 9.6, z: -19 }, { g: 'four', x: 5.6, z: -22.6 }, { g: 'chess', x: 10, z: -23 }, { g: 'dots', x: 5.8, z: -26.8 }, { g: 'checkers', x: 14.2, z: -25.6 }];
  const seat = (n, i) => { const t = TABLES[n], a = GAMES[t.g].max > 2 ? i * Math.PI / 2 : i * Math.PI; return [t.x + Math.sin(a) * 1.02, t.z + Math.cos(a) * 1.02, a]; };

  // The pond. edge() is about how many metres you are outside the water, below 0 in it.
  const POND = { x: 58, z: -53, r: 8.5, y: 0.2 }, JETTY = [[57, 59, -52.6, -44], [54.6, 61.4, -54.4, -51.8]];
  const edge = (x, z) => { const dx = x - POND.x, dz = z - POND.z, a = Math.atan2(dz, dx); return Math.hypot(dx, dz) - (POND.r + 1.1 * Math.sin(a * 2 + 1) + 0.7 * Math.sin(a * 3)); };
  const onJetty = (x, z) => JETTY.some(([a, b, c, d]) => x > a && x < b && z > c && z < d), wet = (x, z) => Math.abs(x - POND.x) < 13 && Math.abs(z - POND.z) < 13 && !onJetty(x, z) && edge(x, z) < 0.35;
  // Name, lightest and heaviest in kilos, how common by day and by night, how hard it pulls, length in metres at the top weight, colour
  const FISH = [['Roach', 0.2, 1.2, 24, 12, 0.25, 0.4, '#c9d3dc'], ['Perch', 0.2, 2, 22, 10, 0.35, 0.45, '#8fb54a'], ['Trout', 0.5, 5, 14, 8, 0.55, 0.7, '#c98a5a'], ['Carp', 2, 16, 12, 10, 0.7, 0.9, '#c79a3a'], ['Pike', 2, 14, 8, 8, 0.9, 1.1, '#6f8f4a'], ['Eel', 0.3, 3, 1, 16, 0.6, 0.9, '#4a4a3a'], ['Catfish', 4, 30, 1, 14, 1, 1.4, '#5d5a66'], ['Golden koi', 1, 8, 1, 2, 0.8, 0.8, '#ffb020'], ['Old boot', 0.5, 0.5, 6, 6, 0.1, 0.35, '#6b4a33']]
    .map(([name, lo, hi, day, night, pull, len, color]) => ({ name, lo, hi, day, night, pull, len, color }));
  // The paint wall, west of the fountain and facing it. In metres: where it stands, which way it faces, its size and how high it starts. Paint counts in units, W by H of them.
  const MURAL = {
    x: -25.5, z: 8.5, r: 1.92, wide: 11, tall: 3.85, base: 0.45, W: 2400, H: 840, over: 80, RATE: 25, PART: 40, SIZES: [11, 26, 60],
    CANS: ['#ffffff', '#1d1438', '#e8331f', '#ff5a9e', '#ff8a1f', '#ffd61f', '#6cc820', '#00a79d', '#35b8ff', '#1f4fe0', '#8a5cff', '#8a5a3c'],
    near(x, z, reach = 6) { const dx = x - MURAL.x, dz = z - MURAL.z, s = Math.sin(MURAL.r), c = Math.cos(MURAL.r), out = dx * s + dz * c; return out > 0 && out < reach && Math.abs(dx * c - dz * s) < MURAL.wide / 2 + 0.6; },
    // A piece of spraying as it may be kept: c the colour, s the nozzle, n the seed, p the points as x, y, x, y, and j when it goes on from the piece before. null when it is anything else.
    tidy(k) {
      const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi; if (!k || typeof k !== 'object' || !whole(k.c, 0, MURAL.CANS.length - 1) || !whole(k.s, 0, 2) || !whole(k.n, 0, 4294967295) || !Array.isArray(k.p) || k.p.length < 2 || k.p.length > MURAL.PART * 2 || k.p.length % 2) return null;
      return k.p.every((v, i) => whole(v, -MURAL.over, (i % 2 ? MURAL.H : MURAL.W) + MURAL.over)) ? { c: k.c, s: k.s, n: k.n, p: k.p, ...(k.j === 1 && { j: 1 }) } : null;
    },
    // Everything on the wall, oldest first. Past `most` points the oldest paint wears off.
    wall(most, old) {
      const list = []; let n = 0; const w = { list, add(k) { list.push(k); n += k.p.length / 2; let i = 0; while (n > most) n -= list[i++].p.length / 2; if (i) list.splice(0, i); }, clear() { list.length = n = 0; } };
      if (Array.isArray(old)) for (const k of old) { const t = MURAL.tidy(k); if (t) w.add(k.by ? { ...t, by: k.by } : t); } return w;
    }
  };
  return { GAMES, TABLES, seat, MURAL, POND, JETTY, edge, onJetty, wet, FISH, BOOT: FISH.length - 1, sidesOf };
});
