// How the computer plays the table games. choose(game, state, level) gives a legal move. Level 0 is easy and overlooks things, 1 is medium, 2 is hard: a club player, not a champion.
// It runs inside the town server, or in the page when there is none (solo.js), so every search stops after LIMIT milliseconds.
const Brain = (() => {
const { GAMES, sidesOf } = typeof module === "undefined" ? Rules : require("./rules.js");
const LIMIT = 90, R = Math.random, SLIP = { chess: [0.4, 0.2, 0], checkers: [0.46, 0.27, 0], four: [0.24, 0.08, 0] };
// How far it looks ahead at each level, and how much luck is in the choice
const AHEAD = { chess: [1, 2, 3], checkers: [1, 3, 5], four: [2, 3, 5] }, LUCK = { chess: [120, 50, 22], checkers: [50, 16, 5], four: [24, 10, 5] },  pick = a => a[Math.floor(R() * a.length)], TIME = Symbol("time");
let stop = 0, count = 0; const tick = () => { if ((++count & 255) === 0 && Date.now() > stop) throw TIME; };
// Looks one move deeper each round and keeps the answer of the last round that finished. look(move, depth) is how good a move is.
function deepen(moves, most, look) {
  stop = Date.now() + LIMIT; let list = moves.map(m => ({ m, v: 0 })); try { for (let d = 1; d <= most; d++) { const done = []; let best = -Infinity; for (const { m } of list) { const v = look(m, d, best); if (v > best) best = v; done.push({ m, v }); } list = done.sort((a, b) => b.v - a.v); } } catch (e) { if (e !== TIME) throw e; } return list[0].m;
}

// ---------- chess: a board of 120 with a border, so a piece never walks off the edge ----------
const VALUE = { P: 100, N: 310, B: 325, R: 500, Q: 930, K: 20000 }, STEP = { N: [-21, -19, -12, -8, 8, 12, 19, 21], B: [-11, -9, 9, 11], R: [-10, -1, 1, 10], Q: [-11, -10, -9, -1, 1, 9, 10, 11], K: [-11, -10, -9, -1, 1, 9, 10, 11] };
const near = i => { const r = Math.floor(i / 10) - 2, c = i % 10 - 1; return 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)); }, white = p => p < "a";
function worth(p, i, late) { // what a piece is worth where it stands
  const P = p.toUpperCase(), r = white(p) ? 9 - Math.floor(i / 10) : Math.floor(i / 10) - 2; // rows walked
  if (P === "P") return 100 + (r - 1) * (late ? 14 : 5) + near(i) * 7; if (P === "N") return 310 + near(i) * 14 - (r ? 0 : 12); if (P === "B") return 325 + near(i) * 7 - (r ? 0 : 12); if (P === "R") return 500 + (r === 6 ? 18 : 0); if (P === "Q") return 930 + near(i) * 3; return 20000 + (late ? near(i) * 14 : -near(i) * 16 - r * 9);
}
function chess(s, lv) {
  const spread = b => { const a = Array(120).fill("#"); for (let i = 0; i < 64; i++) a[21 + (i >> 3) * 10 + (i & 7)] = b[i]; return a; };
  const late = [...s.b].filter(p => "QRBNqrbn".includes(p)).length < 7; let B;
  const score = t => { let v = 0; for (let i = 21; i < 99; i++) { const p = B[i]; if (p !== "." && p !== "#") v += white(p) ? worth(p, i, late) : -worth(p, i, late); } return t ? -v : v; };
  function moves(t, takes) {
    const out = []; for (let f = 21; f < 99; f++) {
      const p = B[f]; if (p === "." || p === "#" || white(p) === !!t) continue; const P = p.toUpperCase(), foe = q => q !== "." && q !== "#" && white(q) === !!t;
      if (P === "P") { const d = t ? 10 : -10; for (const x of [d - 1, d + 1]) if (foe(B[f + x])) out.push([f, f + x, VALUE[B[f + x].toUpperCase()] - 1]); if (!takes && B[f + d] === ".") { out.push([f, f + d, 0]); if (Math.floor(f / 10) === (t ? 3 : 8) && B[f + 2 * d] === ".") out.push([f, f + 2 * d, 0]); } }
      else for (const d of STEP[P]) for (let to = f + d; B[to] !== "#"; to += d) { if (B[to] !== ".") { if (foe(B[to])) out.push([f, to, VALUE[B[to].toUpperCase()] - VALUE[P] / 100]); break; } if (!takes) out.push([f, to, 0]); if (P === "N" || P === "K") break; }
    } return out.sort((a, b) => b[2] - a[2]);
  }
  function search(t, d, a, b, ply) {
    tick(); if (d <= 0) { const v = score(t); if (v >= b || d < -5) return v; if (v > a) a = v; } let best = d <= 0 ? a : -Infinity;
    for (const [f, to, gain] of moves(t, d <= 0)) { if (gain > 9000) return 30000 - ply; const p = B[f], q = B[to], end = Math.floor(to / 10); B[f] = "."; B[to] = p === "P" && end === 2 ? "Q" : p === "p" && end === 9 ? "q" : p; let v; try { v = -search(1 - t, d - 1, -b, -a, ply + 1); } finally { B[f] = p; B[to] = q; } if (v > best) best = v; if (v > a) a = v; if (a >= b) break; }
    return best === -Infinity ? 0 : best;
  }
  const all = GAMES.chess.moves(s).sort(() => R() - 0.5), after = new Map(all.map(m => { const n = GAMES.chess.play(s, m); return [m, { n, end: GAMES.chess.end(n), dull: n._same > 1, luck: R() * LUCK.chess[lv] }]; }));
  return deepen(all, AHEAD.chess[lv], (m, d, best) => { const { n, end, dull, luck } = after.get(m); if (end) return end.win.length ? 40000 : 0; B = spread(n.b); const v = -search(n.t, d - 1, -40000, -(best - LUCK.chess[lv] - 8), 1); return (dull && v > 0 ? v / 4 : v) + luck; });
}

// ---------- checkers ----------
function checkers(s, lv) {
  const g = GAMES.checkers, me = s.t, side = p => p.toLowerCase() === "r" ? 0 : 1;
  const score = b => { let v = 0; for (let i = 0; i < 64; i++) { const p = b[i]; if (p === ".") continue; const r = i >> 3, w = p < "a" ? 165 + 3 * (3.5 - Math.abs(r - 3.5)) : 100 + (side(p) ? r : 7 - r) * 3 + (r === (side(p) ? 0 : 7) ? 9 : 0) + ((i & 7) % 7 ? 0 : 3); v += side(p) === me ? w : -w; } return v; };
  function search(s, d, a, b) { tick(); const list = g.moves(s); if (!list.length) return s.t === me ? -9000 - d : 9000 + d; if (d <= 0 && Math.abs((list[0][0] >> 3) - (list[0][1] >> 3)) < 2) return score(s.b); const mine = s.t === me; for (const m of list) { const v = search(g.play(s, m), d - 1, a, b); if (mine) { if (v > a) a = v; } else if (v < b) b = v; if (a >= b) break; } return mine ? a : b; }
  const list = g.moves(s); if (list.length === 1) return list[0]; const luck = new Map(list.map(m => [m, R() * LUCK.checkers[lv]])); return deepen(list, AHEAD.checkers[lv], (m, d, best) => search(g.play(s, m), d - 1, best - LUCK.checkers[lv] - 1, 1e6) + luck.get(m));
}

// ---------- four in a row ----------
const FOURS = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [x, y] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (c + 3 * x >= 0 && c + 3 * x < 7 && r + 3 * y < 6) FOURS.push([0, 1, 2, 3].map(k => (r + k * y) * 7 + c + k * x)); const THROUGH = [...Array(42)].map((_, i) => FOURS.filter(l => l.includes(i)));
function four(s, lv) {
  const b = [...s.b].map(c => c === "." ? 0 : c === String(s.t) ? 1 : -1), drop = c => { let i = c + 35; while (i >= 0 && b[i]) i -= 7; return i; }, won = i => THROUGH[i].some(l => l.every(q => b[q] === b[i]));
  const score = who => { let v = 0; for (const l of FOURS) { const n = b[l[0]] + b[l[1]] + b[l[2]] + b[l[3]]; let full = 0; for (const q of l) if (b[q]) full++; if (Math.abs(n) === full) v += Math.sign(n) * [0, 1, 5, 20, 0][full]; } return v * who; };
  function search(who, d, a, z) { tick(); if (!d) return score(who); let any = false; for (const c of [3, 2, 4, 1, 5, 0, 6]) { const i = drop(c); if (i < 0) continue; any = true; b[i] = who; let v; try { v = won(i) ? 1000 + d : -search(-who, d - 1, -z, -a); } finally { b[i] = 0; } if (v > a) a = v; if (a >= z) break; } return any ? a : 0; }
  const luck = [...Array(7)].map(() => R() * LUCK.four[lv]); return deepen(GAMES.four.moves(s), AHEAD.four[lv], ([c], d) => { const i = drop(c); b[i] = 1; try { return (won(i) ? 1000 + d : -search(-1, d - 1, -1e6, 1e6)) + luck[c]; } finally { b[i] = 0; } });
}

// ---------- tic tac toe: takes a win and stops one, and now and then misses a trap, even on hard, or nobody could ever beat it ----------
function ttt(s, lv) {
  const g = GAMES.ttt, list = g.moves(s), wins = t => list.find(m => { const e = g.end(g.play({ ...s, t }, m)); return e && e.win.length; }), now = wins(s.t) || R() > [0.4, 0.05, 0][lv] && wins(1 - s.t); if (now) return now; if (R() < [0.75, 0.3, 0.1][lv]) return pick(list); if (list.length > 7) return s.b[4] === "." ? pick([[4], [4], ...list.filter(([i]) => i !== 4 && i % 2 === 0)]) : pick(list.filter(([i]) => i % 2 === 0));
  const value = s => { const e = g.end(s); if (e) return e.win.length ? -1 : 0; let best = -1; for (const m of g.moves(s)) { const v = -value(g.play(s, m)); if (v > best) best = v; if (best === 1) break; } return best; }, all = list.map(m => [m, -value(g.play(s, m))]), top = Math.max(...all.map(a => a[1])); return pick(all.filter(a => a[1] === top))[0];
}

// ---------- dots and boxes: closes what it can, gives nothing away, and when it has to, gives away as little as possible ----------
const BESIDE = [...Array(60)].map(() => []); for (let i = 0; i < 25; i++) for (const q of sidesOf(i)) BESIDE[q].push(i);
function dots(s, lv) {
  const list = GAMES.dots.moves(s).map(m => m[0]), l = [...s.l], sides = i => sidesOf(i).filter(q => l[q] !== ".").length, close = list.filter(q => BESIDE[q].some(i => sides(i) === 3)); if (R() < [0.3, 0.08, 0][lv]) return [pick(list)]; if (close.length) return [close.find(q => BESIDE[q].filter(i => sides(i) === 3).length === 2) ?? pick(close)];
  const safe = list.filter(q => BESIDE[q].every(i => sides(i) < 2)); if (safe.length) return [pick(safe)];
  const cost = q => { const put = [q]; l[q] = "x"; let n = 0; for (let on = true; on;) { on = false; for (let i = 0; i < 25; i++) if (sides(i) === 3) { const e = sidesOf(i).find(k => l[k] === "."); l[e] = "x"; put.push(e); n += BESIDE[e].filter(k => sides(k) === 4).length; on = true; } } for (const k of put) l[k] = "."; return n; }, all = list.map(q => [q, cost(q)]), low = Math.min(...all.map(a => a[1])); return [pick(all.filter(a => a[1] === low))[0]];
}

const PLAY = { chess, checkers, four, ttt, dots };
return { choose(id, s, lv = 2) { const list = GAMES[id].moves(s); if (list.length < 2) return list[0]; if (SLIP[id] && R() < SLIP[id][lv]) return list.find(q => { const e = GAMES[id].end(GAMES[id].play(s, q)); return e && e.win.length; }) || pick(list); const m = PLAY[id](s, lv); return list.some(q => q.length === m.length && q.every((v, i) => v === m[i])) ? m : pick(list); } };
})();
if (typeof module !== "undefined") module.exports = Brain;
