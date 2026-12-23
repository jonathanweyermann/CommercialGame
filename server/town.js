// The town server: who is where, who is riding, and passing live runs on to the people watching.
//   node server/town.js [--port 5200] [--crowd 12]     then open http://localhost:5200/town.html
// It also serves the site, so this one command is enough to try everything on your own computer. --crowd adds walking extras for testing.
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), attach = require("./socket.js"), { encode } = attach, { cleanName } = require("../api/names.js");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +arg("port", 5200), HOST = arg("host", "127.0.0.1"), CROWD = Math.min(48, +arg("crowd", 0)), ROOT = path.join(__dirname, ".."), SAVED = path.join(__dirname, "data", "replays.json");
const GAMES = ["ski", "skate", "moto", "surf"], ROOM = 50, EMOTES = 5, PHRASES = 12, EDGE = 60, MAX_FRAMES = 3000;

// ---------- the site ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  let url; try { url = decodeURIComponent(req.url.split("?")[0]); } catch { res.writeHead(400).end(); return; }
  if (url === "/live/status") { res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify({ ok: true, people: people.size, riding: [...runs.values()].filter(r => r.owner).length })); return; }
  if (url === "/") url = "/index.html";
  // Only pages, styles, scripts and pictures: nothing from server/, api/ or tools/
  if (!/^\/([a-z]+\.(html|css)|js\/([a-z]+\/)?[a-z]+\.js|img\/[a-z]+\.(svg|webp|jpg))$/.test(url)) { res.writeHead(404).end("Not found"); return; }
  fs.readFile(path.join(ROOT, url), (e, b) => e ? res.writeHead(404).end("Not found") : res.writeHead(200, { "content-type": TYPES[path.extname(url)], "cache-control": "no-cache", "x-content-type-options": "nosniff" }).end(b));
});

// ---------- people ----------
const people = new Map(), rooms = [], num = (v, lo, hi) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 100) / 100)) : 0;
let ids = 0;
const card = p => [p.id, p.name, p.look, p.x, p.z, p.r, p.a];
const toRoom = (room, o, but) => { const b = encode(o); for (const p of room) if (p !== but && p.c) p.c.sendRaw(b); };
function enter(p) { let room = rooms.find(r => r.size < ROOM); if (!room) rooms.push(room = new Set()); p.room = room; toRoom(room, { t: "join", p: card(p) }); room.add(p); people.set(p.id, p); }
function leave(p) { if (!p.room) return; p.room.delete(p); people.delete(p.id); toRoom(p.room, { t: "bye", id: p.id }); if (!p.room.size) rooms.splice(rooms.indexOf(p.room), 1); p.room = null; }
setInterval(() => { // everyone who moved, ten times a second
  for (const room of rooms) { const moved = []; for (const p of room) if (p.dirty) { p.dirty = false; moved.push([p.id, p.x, p.z, p.r, p.a]); } if (moved.length) toRoom(room, { t: "mv", p: moved }); }
}, 100);

// ---------- runs ----------
// A run is a first message plus small changes. `state` holds everything so far, so a late viewer can start from it.
const runs = new Map(), watchers = new Set(); let best = {}; try { best = JSON.parse(fs.readFileSync(SAVED, "utf8")); } catch { /* none saved yet */ }
const info = r => ({ run: r.id, game: r.game, name: r.name, score: Math.round(r.state.score || 0), live: !!r.owner });
const opening = r => ({ t: "run", ...info(r), seed: r.seed, ts: r.ts, s: r.state });
const viewers = r => [...watchers].filter(w => w.run === r);
function show(w, r) { w.run = r; w.c.send(r ? opening(r) : { t: "none", game: w.game }); }
// Picks what a viewer sees: the next live run in that game, otherwise a replay of its best run.
function pick(w, after) {
  const live = [...runs.values()].filter(r => r.owner && r.game === w.game && r.ts > 0), i = live.findIndex(r => r.id === after);
  show(w, live.length ? live[(i + 1) % live.length] : replay(w.game));
}
function replay(game) {
  const b = best[game]; if (!b) return null; let r = runs.get("replay-" + game); if (r) return r;
  r = { id: "replay-" + game, game, name: b.name, seed: b.seed, state: {}, ts: 0, i: 0, wait: 0 }; runs.set(r.id, r); forward(r); return r;
}
function forward(r) { const f = best[r.game].frames; for (const end = r.ts + 100; r.i < f.length && f[r.i][0] <= end;) { const [ts, s] = f[r.i++]; apply(r, ts, s); } }
function apply(r, ts, s) { r.ts = ts; Object.assign(r.state, s); const v = viewers(r); if (v.length) { const b = encode({ t: "s", run: r.id, ts, s }); for (const w of v) w.c.sendRaw(b); } }
setInterval(() => {
  for (const r of runs.values()) if (!r.owner) {
    const v = viewers(r); if (!v.length) { runs.delete(r.id); continue; }
    const f = best[r.game].frames; if (r.i < f.length) { const before = r.i; forward(r); if (r.i === before) r.ts += 100; }
    else if (++r.wait > 45) { runs.delete(r.id); const again = replay(r.game); for (const w of v) show(w, again); }
  }
}, 100);
let listed = "";
setInterval(() => { // the list of who is riding, sent to town when it changes
  const list = [...runs.values()].filter(r => r.owner && r.ts > 0).slice(0, 40).map(info), s = JSON.stringify(list); if (s === listed) return; listed = s; const b = encode({ t: "runs", list }); for (const p of people.values()) if (p.c) p.c.sendRaw(b);
}, 1000);
function endRun(p, done) {
  const r = p.riding; if (!r) return; p.riding = null; runs.delete(r.id); const score = Math.round(r.state.score || 0), v = viewers(r);
  if (done && r.rec && r.rec.length > 40 && score > (best[r.game] ? best[r.game].score : 0)) { best[r.game] = { name: r.name, seed: r.seed, score, frames: r.rec }; fs.mkdir(path.dirname(SAVED), { recursive: true }, () => fs.writeFile(SAVED, JSON.stringify(best), () => {})); }
  for (const w of v) { w.run = null; w.c.send({ t: "end", run: r.id, name: r.name, score }); clearTimeout(w.next); w.next = setTimeout(() => { if (watchers.has(w) && !w.run) pick(w); }, 5000); }
  for (const w of watchers) if (w.run && w.run.id === "replay-" + r.game && score > best[r.game]?.score) pick(w);
}
// Only plain numbers, short texts and small lists get through.
function tidy(v, deep = 0) {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0; if (typeof v === "boolean" || v === null) return v; if (typeof v === "string") return /^[a-z]{1,8}$/.test(v) ? v : ""; // no free text: names are the only words that reach other people
  if (deep > 4) return null;
  if (Array.isArray(v)) return v.slice(0, 80).map(q => tidy(q, deep + 1));
  const o = {}; for (const k of Object.keys(v).slice(0, 90)) if (/^[A-Za-z_]\w{0,15}$/.test(k) && k !== "__proto__") o[k] = tidy(v[k], deep + 1); return o;
}

attach(server, "/live", req => !req.headers.origin || new URL(req.headers.origin).host === req.headers.host, c => {
  const p = { id: ++ids, c, name: "", look: "", x: 0, z: 0, r: 0, a: 0, budget: 60 }, w = { c, game: "", run: null };
  const refill = setInterval(() => { p.budget = Math.min(90, p.budget + 15); }, 500);
  const rename = n => { p.name = cleanName(n) || "Visitor"; };
  c.onclose = () => { clearInterval(refill); clearTimeout(w.next); watchers.delete(w); endRun(p, false); leave(p); };
  c.onmessage = m => {
    if (--p.budget < 0) { if (p.budget < -200) c.close(1008); return; }
    switch (m.t) {
      case "town": if (p.room) return; rename(m.name); p.look = /^[0-9a-z]{1,8}$/.test(m.look) ? m.look : "0"; move(p, m.at); enter(p); c.send({ t: "all", you: p.id, p: [...p.room].map(card), runs: listed ? JSON.parse(listed) : [] }); break;
      case "at": if (p.room) { move(p, m.at); p.dirty = true; } break;
      case "say": if (p.room && Number.isInteger(m.i) && m.i >= 0 && m.i < PHRASES) toRoom(p.room, { t: "say", id: p.id, i: m.i }, p); break;
      case "start": endRun(p, false); if (!GAMES.includes(m.game) || !Number.isInteger(m.seed)) return; rename(m.name); p.riding = { id: "run-" + (++ids), owner: p, game: m.game, name: p.name, seed: m.seed, state: {}, ts: 0, rec: [] }; runs.set(p.riding.id, p.riding); break;
      case "s": { const r = p.riding; if (!r || !m.s || typeof m.s !== "object" || !(m.ts > r.ts)) return; const s = tidy(m.s); if (r.rec) { if (r.rec.length < MAX_FRAMES) r.rec.push([m.ts, s]); else r.rec = null; } const first = !r.ts; apply(r, m.ts, s); if (first) for (const q of watchers) if (q.game === r.game && (!q.run || !q.run.owner)) show(q, r); break; }
      case "end": endRun(p, true); break;
      case "watch": if (!GAMES.includes(m.game)) return; clearTimeout(w.next); w.game = m.game; watchers.add(w); { const r = runs.get(m.run); if (r && r.game === m.game) show(w, r); else pick(w, m.after); } break;
    }
  };
});
function move(p, at) { if (!Array.isArray(at)) return; p.x = num(at[0], -EDGE, EDGE); p.z = num(at[1], -EDGE, EDGE); p.r = num(at[2], -10, 10); p.a = Number.isInteger(at[3]) && at[3] >= 0 && at[3] <= EMOTES ? at[3] : 0; }

// ---------- extras for testing ----------
const EXTRA = ["Ada", "Bo", "Cruz", "Dev", "Esme", "Finn", "Gus", "Hana", "Iris", "Jun", "Kai", "Lola", "Milo", "Nia", "Otto", "Pia"];
for (let i = 0; i < CROWD; i++) {
  const R = Math.random, p = { id: ++ids, c: null, name: EXTRA[i % 16] + (i > 15 ? " " + (1 + (i >> 4)) : ""), look: [6, 5, 3, 6, 4].map(n => Math.floor(R() * n)).join(""), x: (R() - 0.5) * 40, z: (R() - 0.5) * 40, r: 0, a: 0, tx: 0, tz: 0, w: R() * 5 }; enter(p);
  setInterval(() => {
    p.w -= 0.1; const dx = p.tx - p.x, dz = p.tz - p.z, l = Math.hypot(dx, dz);
    if (p.w > 0) return; if (p.a) { p.a = 0; p.dirty = true; }
    if (l < 0.5) { const near = R() < 0.5, s = [[0, -1], [1, 0], [0, 1], [-1, 0]][Math.floor(R() * 4)], q = near ? 12 + R() * 6 : 26; const a = R() * 6.3; p.tx = near && R() < 0.6 ? Math.cos(a) * q : s[0] * q + (R() - 0.5) * 9; p.tz = near ? Math.sin(a) * q : s[1] * q + (R() - 0.5) * 9; p.w = 1 + R() * 9; if (R() < 0.6) { p.a = 1 + Math.floor(R() * EMOTES); p.dirty = true; } if (R() < 0.35) toRoom(p.room, { t: "say", id: p.id, i: Math.floor(R() * PHRASES) }); return; }
    let vx = dx / l, vz = dz / l; if (Math.hypot(p.x, p.z) < 7.5) { const k = Math.hypot(p.x, p.z) || 1; vx += p.x / k * 1.1 - p.z / k * 0.7; vz += p.z / k * 1.1 + p.x / k * 0.7; const n = Math.hypot(vx, vz); vx /= n; vz /= n; }
    p.x = num(p.x + vx * 0.42, -EDGE, EDGE); p.z = num(p.z + vz * 0.42, -EDGE, EDGE); p.r = num(Math.atan2(-vx, -vz), -10, 10); p.dirty = true;
  }, 100);
}
server.listen(PORT, HOST, () => console.log(`The town is open: http://localhost:${PORT}/town.html`));
