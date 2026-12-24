// The game tables in town. Whoever hosts the town holds every game and checks each move: the server (server/town.js), or the page itself when you
// are there alone (solo.js). A page can only ask. Everyone in the room gets every table, so anyone can watch.
// A player can ask for a computer opponent. It gives its seat, and its side of a running game, to the first real person who wants it.
const Host = (() => {
const node = typeof module !== "undefined", { GAMES, TABLES, seat: chair } = node ? require("./rules.js") : Rules, { choose } = node ? require("./brain.js") : Brain;
const AWAY = 40e3, AGAIN = 60e3, IDLE = 10 * 60e3; // how long a seat waits for someone who lost the connection, for a second game, and for an opponent

// clock: false gives everyone all the time they want
return (toRoom, { clock = true } = {}) => {
  const make = () => TABLES.map((t, n) => ({ n, g: t.g, st: "open", seats: Array(GAMES[t.g].max).fill(null), order: [], names: [], s: null, res: null, lv: 0, by: 0, eyes: new Set() }));
  const plain = s => s && Object.fromEntries(Object.entries(s).filter(([k]) => k[0] !== "_"));
  // For each table: its number, "open", "play" or "over", the seats, which seat each player has, the board, the result, time left, how many are watching, and how strong the computer is: 0 easy, 1 medium, 2 hard
  const view = t => ({ n: t.n, st: t.st, seats: t.seats.map(q => q && [q.p.id, q.p.name, q.gone ? 1 : 0, q.ready ? 1 : 0, q.bot ? 1 : 0]), order: t.order, names: t.names, s: plain(t.s), res: t.res, left: clock ? Math.max(0, t.by - Date.now()) : -1, eyes: t.eyes.size, lv: t.lv }), grade = v => v === 1 || v === 2 ? v : 0;
  const send = (room, t) => toRoom(room, { t: "table", b: view(t) }), taken = t => t.seats.filter(Boolean).length, real = t => t.seats.filter(q => q && !q.bot).length;
  // The computer thinks for a moment, so its moves can be followed
  const wake = (room, t) => { const s = t.s, on = () => t.st === "play" && t.s === s && (t.seats[t.order[s.t]] || {}).bot; if (s && on()) setTimeout(() => { if (on()) advance(room, t, GAMES[t.g].play(s, choose(t.g, s, t.lv))); }, t.g === "dots" ? 500 + Math.random() * 500 : 800 + Math.random() * 1100); };
  const find = p => { for (const t of p.room ? p.room.tables : []) { const i = t.seats.findIndex(q => q && q.p === p); if (i >= 0) return { t, i, q: t.seats[i] }; } return null; };

  function begin(room, t) {
    const now = t.seats.map((q, i) => q ? i : -1).filter(i => i >= 0), again = now.length === t.order.length && now.every(i => t.order.includes(i));
    t.order = again ? [...t.order.slice(1), t.order[0]] : now.map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]); // somebody else starts the second game
    t.names = t.order.map(i => t.seats[i].p.name); t.st = "play"; t.res = null; t.s = GAMES[t.g].start(t.order.length); t.by = Date.now() + GAMES[t.g].secs * 1e3; for (const q of t.seats) if (q) q.ready = false; send(room, t); wake(room, t);
  }
  function open(t) { if (!real(t)) t.seats.fill(null); t.st = "open"; t.s = t.res = null; t.order = []; t.names = []; t.by = 0; for (const q of t.seats) if (q) { q.ready = false; q.since = Date.now(); } }
  function over(room, t, res) { t.st = "over"; t.res = res; t.by = Date.now() + AGAIN; for (const q of t.seats) if (q && q.bot) q.ready = true; if (!taken(t)) open(t); send(room, t); }
  // A player leaves, or runs out of time. With two or more others left, those play on.
  function lose(room, t, i, why, stand) {
    const k = t.order.indexOf(i), g = GAMES[t.g]; if (stand) t.seats[i] = null; if (!real(t)) { open(t); send(room, t); return; } if (t.st !== "play" || k < 0 || (t.s.out || []).includes(k)) { if (t.st === "open" || !taken(t)) open(t); send(room, t); return; }
    if (g.drop) { t.s = g.drop(t.s, k); const e = g.end(t.s); if (e) over(room, t, { ...e, why, who: k }); else { t.by = Date.now() + g.secs * 1e3; send(room, t); wake(room, t); } } else over(room, t, { win: [1 - k], why, who: k });
  }

  function sit(p, n, lv) {
    const t = p.room && p.room.tables[n]; if (!t || find(p) || Math.hypot(p.x - TABLES[n].x, p.z - TABLES[n].z) > 5) return; let i = t.st === "play" ? -1 : t.seats.indexOf(null); if (i < 0) i = t.seats.findIndex(q => q && q.bot); if (i < 0) return;
    if (t.st === "over") open(t); if (!real(t)) t.lv = grade(lv); look(p, -1); t.seats[i] = { p, who: p.who, gone: 0, ready: false, since: Date.now() };
    // Taking over from the computer: the game plays on from here
    if (t.st === "play") { const k = t.order.indexOf(i); t.names[k] = p.name; if (t.s.t === k) t.by = Date.now() + GAMES[t.g].secs * 1e3; send(p.room, t); return; }
    if (taken(t) === GAMES[t.g].max) begin(p.room, t); else send(p.room, t);
  }
  function level(p, lv) { const f = find(p); if (f) { f.t.lv = grade(lv); send(p.room, f.t); } }
  function local(p, lv) { // the computer sits down opposite
    const f = find(p); if (!f || f.t.st === "play") return; const { t } = f; if (lv !== undefined) t.lv = grade(lv); if (t.st === "over") { if (taken(t) > 1) return; open(t); } const i = t.seats.indexOf(null); if (i < 0) return;
    const n = t.seats.filter(q => q && q.bot).length; t.seats[i] = robot(t, i, n); if (taken(t) === GAMES[t.g].max) begin(p.room, t); else send(p.room, t);
  }
  const robot = (t, i, n) => ({ p: { id: -(t.n * 10 + i + 1), name: n ? `Computer ${n + 1}` : "Computer" }, bot: true, gone: 0, ready: false, since: Date.now() });
  function up(p, why = "left") { const f = find(p); if (f) lose(p.room, f.t, f.i, why, true); }
  function go(p) { // start with fewer than the most players, or play again
    const f = find(p); if (!f) return; const { t, q } = f, g = GAMES[t.g]; if (t.st === "open" && taken(t) >= g.min) return begin(p.room, t);
    if (t.st === "over") { q.ready = true; if (taken(t) < g.min) open(t); else if (t.seats.every(s => !s || s.ready)) return begin(p.room, t); send(p.room, t); }
  }
  function play(p, m) {
    const f = find(p); if (!f || f.t.st !== "play") return; const { t, i } = f, g = GAMES[t.g], s = t.order[t.s.t] === i && g.play(t.s, m); if (!s) { p.c.send({ t: "table", b: view(t) }); return; } advance(p.room, t, s);
  }
  function advance(room, t, s) { t.s = s; const e = GAMES[t.g].end(s); if (e) over(room, t, e); else { t.by = Date.now() + GAMES[t.g].secs * 1e3; send(room, t); wake(room, t); } }
  function look(p, n) { for (const t of p.room ? p.room.tables : []) if (t.n === n ? !t.eyes.has(p) : t.eyes.has(p)) { if (t.n === n) t.eyes.add(p); else t.eyes.delete(p); send(p.room, t); } }
  // The connection broke: a seat in a running game is kept for a while, any other seat is free again
  function gone(p) { look(p, -1); const f = find(p); if (!f) return; if (f.t.st === "play") { f.q.gone = Date.now(); send(p.room, f.t); } else lose(p.room, f.t, f.i, "left", true); }
  const kept = (room, who) => room.tables.some(t => t.seats.some(q => q && q.gone && (!who || q.who === who)));
  function back(p) { for (const t of p.room.tables) for (const q of t.seats) if (q && q.gone && q.who === p.who) { q.p = p; q.gone = 0; const i = t.seats.indexOf(q), [x, z, r] = chair(t.n, i); Object.assign(p, { x, z, r, a: 3 }); send(p.room, t); return; } }
  function tick(room) {
    const now = Date.now(); for (const t of room.tables) {
      if (t.st === "play" && now > t.by) lose(room, t, t.order[t.s.t], "time", false);
      if (t.st === "over" && now > t.by) { if (real(t) > 1) t.seats.forEach((q, i) => { if (q && (q.bot || !q.ready)) t.seats[i] = null; }); else t.seats.forEach((q, i) => { if (q && q.bot) t.seats[i] = null; }); open(t); send(room, t); }
      t.seats.forEach((q, i) => { if (q && !q.bot && (q.gone && now - q.gone > AWAY || t.st === "open" && now - q.since > IDLE)) lose(room, t, i, "left", true); });
    }
  }
  // One running game as plain data, and back again for the one person `p` who was in it
  const dump = t => ({ n: t.n, seats: t.seats.map(q => q ? q.bot ? 2 : 1 : 0), order: t.order, s: t.s, lv: t.lv });
  function load(room, p, d) {
    const t = room.tables[d.n], g = GAMES[t.g], i = d.seats.indexOf(1), used = d.seats.filter(Boolean).length; if (d.seats.length !== g.max || i < 0 || d.seats.lastIndexOf(1) !== i || d.order.length !== used || !d.order.every(k => d.seats[k]) || new Set(d.order).size !== used || g.end(d.s) || !g.moves(d.s).length) throw new Error("not a game");
    let n = 0; t.seats = d.seats.map((v, k) => v === 1 ? { p, who: p.who, gone: 0, ready: false, since: Date.now() } : v ? robot(t, k, n++) : null); t.order = d.order; t.names = t.order.map(k => t.seats[k].p.name); t.s = d.s; t.lv = grade(d.lv); t.st = "play"; t.by = Date.now() + g.secs * 1e3; const [x, z, r] = chair(t.n, i); Object.assign(p, { x, z, r, a: 3 }); wake(room, t);
  }
  return { make, dump, load, view, sit, local, level, up, go, play, look, gone, back, kept, tick, find, renamed(p) { const f = find(p); if (f) { const k = f.t.order.indexOf(f.i); if (k >= 0) f.t.names[k] = p.name; send(p.room, f.t); } } };
};
})();
if (typeof module !== "undefined") module.exports = Host;
