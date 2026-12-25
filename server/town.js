// The town server: who is where, who is riding, and passing live runs on to the people watching.
//   node server/town.js [--port 5200] [--crowd 12]     then open http://localhost:5200/town.html
// When the site itself is somewhere else, name it: --host 0.0.0.0 --site https://example.com, and give this server's address in js/arcade.js (SERVER).
// --data names the folder to keep things in, --max how many connections it takes. TOWN_KEEPER in the environment is the password for washing the wall.
// It also serves the site, so this one command is enough to try everything on your own computer. --crowd adds walking extras for testing.
const http = require("node:http"), fs = require("node:fs"), zlib = require("node:zlib"), path = require("node:path"), attach = require("./socket.js"), { encode } = attach, { cleanName } = require("../api/names.js"), Rules = require("../js/rules.js"), { createHash, timingSafeEqual } = require("node:crypto"), hash = s => createHash("sha256").update(s).digest(), tag = who => who ? hash(who).toString("hex").slice(0, 12) : "";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +arg("port", 5200), HOST = arg("host", "127.0.0.1"), CROWD = Math.min(48, +arg("crowd", 0)), SITE = arg("site", ""), HOMES = new Set([SITE, "https://sendittown.com"]), ROOT = path.join(__dirname, ".."), DATA = arg("data", path.join(__dirname, "data")), SAVED = path.join(DATA, "replays-2.json"), CATCHES = path.join(DATA, "catches.json"), MURAL = path.join(DATA, "mural.json");
const MOST = +arg("max", 250), EACH = 40, KEEPER = process.env.TOWN_KEEPER || ""; // connections in all and from one address: someone in town also has one for each screen they watch
const GAMES = ["ski", "skate", "moto", "surf", "climb", "drive", "kayak", "wing"], ROOM = 50, EMOTES = 5, FISHING = 6, PAINTING = 7, TOP_LEVEL = 81, SEATS = 24, PHRASES = 14, EDGE = 110, MAX_FRAMES = 6000;

// ---------- the site ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp4": "video/mp4", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  let url; try { url = decodeURIComponent(req.url.split("?")[0]); } catch { res.writeHead(400).end(); return; }
  if (url === "/live/status") { res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store", ...(SITE && { "access-control-allow-origin": SITE }) }).end(JSON.stringify({ ok: true, people: people.size, riding: [...runs.values()].filter(r => r.owner).length })); return; }
  if (url === "/live/mural") { res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store", "content-encoding": "gzip", ...(SITE && { "access-control-allow-origin": SITE }) }).end(zlib.gzipSync(JSON.stringify({ i: painted, list: wall.list.map(({ by, ...k }) => k) }), { level: 4 })); return; }
  if (url === "/") url = "/index.html";
  // Only pages, styles, scripts and pictures: nothing from server/, api/ or tools/
  if (!/^\/([a-z]+\.(html|css)|js\/([a-z]+\/)?[a-z]+\.js|img\/[a-z]+\.(svg|webp|jpg|mp4))$/.test(url)) { res.writeHead(404).end("Not found"); return; }
  fs.readFile(path.join(ROOT, url), (e, b) => {
    if (e) { res.writeHead(404).end("Not found"); return; }
    const head = { "content-type": TYPES[path.extname(url)], "cache-control": "no-cache", "x-content-type-options": "nosniff", "accept-ranges": "bytes" }, part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || ""); // Safari asks for video in parts
    if (!part) { res.writeHead(200, head).end(b); return; }
    const from = +part[1], to = Math.min(part[2] ? +part[2] : b.length - 1, b.length - 1); if (from > to) { res.writeHead(416, { "content-range": `bytes */${b.length}` }).end(); return; }
    res.writeHead(206, { ...head, "content-range": `bytes ${from}-${to}/${b.length}` }).end(b.subarray(from, to + 1));
  });
});

// ---------- people ----------
const people = new Map(), rooms = [], homes = new Map(), // homes: which visitor each browser's secret belongs to, so nobody is in town twice
   num = (v, lo, hi) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 100) / 100)) : 0;
let ids = 0;
const card = p => [p.id, p.name, p.look, p.x, p.z, p.r, p.a, p.b || 0, p.lv || 1], level = v => Number.isInteger(v) ? Math.min(TOP_LEVEL, Math.max(1, v)) : 1;
const toRoom = (room, o, but) => { const b = encode(o); for (const p of room) if (p !== but && p.c) p.c.sendRaw(b); };
const tables = require("../js/host.js")(toRoom);
// Someone who lost the connection in the middle of a table game goes back to the room where their seat is kept
function enter(p) { let room = (p.who && rooms.find(r => tables.kept(r, p.who))) || rooms.find(r => r.size < ROOM); if (!room) { rooms.push(room = new Set()); room.tables = tables.make(); } p.room = room; toRoom(room, { t: "join", p: card(p) }); room.add(p); people.set(p.id, p); if (p.who) tables.back(p); }
function leave(p) { if (!p.room) return; tables.gone(p); p.room.delete(p); people.delete(p.id); toRoom(p.room, { t: "bye", id: p.id }); tidyRoom(p.room); p.room = null; }
function tidyRoom(room) { if (!room.size && !tables.kept(room)) rooms.splice(rooms.indexOf(room), 1); }
setInterval(() => { for (const room of [...rooms]) { tables.tick(room); tidyRoom(room); } }, 1000);
setInterval(() => { // everyone who moved, ten times a second
  for (const room of rooms) { const moved = []; for (const p of room) if (p.dirty) { p.dirty = false; moved.push([p.id, p.x, p.z, p.r, p.a, p.b || 0]); } if (moved.length) toRoom(room, { t: "mv", p: moved }); }
}, 100);

// ---------- the pond ----------
// The heaviest fish of the best five anglers, for the board beside the water. `by` tells them apart and stays here.
let catches = []; try { catches = JSON.parse(fs.readFileSync(CATCHES, "utf8")); } catch { /* none yet */ }
const board = () => catches.map(({ name, k, kg }) => ({ name, k, kg }));
function caught(p, k, kg) {
  const f = Rules.FISH[k], now = Date.now(); if (!f || p.a !== FISHING || !(kg >= f.lo && kg <= f.hi) || now - (p.fished || 0) < 4000 || Rules.edge(p.x, p.z) > 6) return; p.fished = now; kg = Math.round(kg * 10) / 10; toRoom(p.room, { t: "fish", id: p.id, k, kg });
  if (k === Rules.BOOT || (catches.length > 4 && kg <= catches[4].kg)) return; const by = tag(p.who), mine = catches.find(q => q.by === by); if (mine && mine.kg >= kg) return;
  catches = [...catches.filter(q => q !== mine), { name: p.name, k, kg, by }].sort((a, b) => b.kg - a.kg).slice(0, 5); for (const room of rooms) toRoom(room, { t: "catches", list: board() }); fs.mkdir(path.dirname(CATCHES), { recursive: true }, () => fs.writeFile(CATCHES, JSON.stringify(catches), () => {}));
}

// ---------- the paint wall ----------
// One wall for the whole town. `by` says who sprayed what, the same way as with the fish, so that someone's paint can be taken off again. It stays here.
let oldPaint = []; try { oldPaint = JSON.parse(fs.readFileSync(MURAL, "utf8")); } catch { /* a clean wall */ }
const wall = Rules.MURAL.wall(120000, oldPaint); let painted = 0, drying = 0; oldPaint = null;
const banned = new Map(); // painters who were washed off, and until when
function saveWall() { drying = 0; fs.mkdir(path.dirname(MURAL), { recursive: true }, () => fs.writeFile(MURAL + ".new", JSON.stringify(wall.list), e => { if (!e) fs.rename(MURAL + ".new", MURAL, () => {}); })); }
function spray(p, raw) {
  const k = Rules.MURAL.tidy(raw), now = Date.now(); if (!k || p.a !== PAINTING || !Rules.MURAL.near(p.x, p.z, 8) || !p.who || banned.get(tag(p.who)) > now) return; const n = k.p.length / 2, had = Math.min(160, (p.paint ?? 160) + (now - (p.painted || now)) / 1000 * Rules.MURAL.RATE * 1.6); p.painted = now; p.paint = had; if (n > had) return; p.paint = had - n;
  wall.add({ ...k, by: tag(p.who) }); const b = encode({ t: "paint", i: ++painted, k }); for (const o of people.values()) if (o !== p && o.c) o.c.sendRaw(b); if (!drying) drying = setTimeout(saveWall, 2000);
}

// The keeper of the town knows the password. They can clear the wall, or take off everything by whoever painted at a spot, who then cannot paint for a day.
let guesses = 0; setInterval(() => { guesses = 0; }, 3600e3);
function keeper(p, key) { const ok = !!KEEPER && guesses < 20 && typeof key === "string" && timingSafeEqual(hash(key), hash(KEEPER)); if (!ok) guesses++; p.keeper = ok; p.c.send({ t: "keeper", ok }); }
function wash(p, at) {
  if (!p.keeper) return; let keep = [];
  if (at !== "all") { // the newest paint there
    if (!Array.isArray(at) || !at.every(Number.isFinite)) return; const [x, y] = at, hit = wall.list.findLast(k => { for (let i = 0; i < k.p.length; i += 2) if (Math.hypot(k.p[i] - x, k.p[i + 1] - y) < Rules.MURAL.SIZES[k.s] * 1.6 + 6) return true; return false; }); if (!hit) return;
    keep = wall.list.filter(k => hit.by ? k.by !== hit.by : k !== hit); if (hit.by && hit.by !== tag(p.who)) banned.set(hit.by, Date.now() + 864e5);
  }
  wall.clear(); keep.forEach(wall.add); saveWall(); for (const room of rooms) toRoom(room, { t: "washed" });
}

// ---------- runs ----------
// A run is a first message plus small changes. `state` holds everything so far, so a late viewer can start from it.
const runs = new Map(), watchers = new Set(); let best = {}; try { best = JSON.parse(fs.readFileSync(SAVED, "utf8")); } catch { /* none saved yet */ }
const info = r => ({ run: r.id, game: r.game, name: r.name, score: Math.round(r.state.score || 0), live: !!r.owner });
const opening = r => ({ t: "run", ...info(r), look: r.look, seed: r.seed, ts: r.ts, s: r.state });
const viewers = r => [...watchers].filter(w => w.run === r);
function show(w, r) { w.run = r; w.c.send(r ? opening(r) : { t: "none", game: w.game }); }
// Picks what a viewer sees: the next live run in that game, otherwise a replay of its best run.
function pick(w, after) {
  const live = [...runs.values()].filter(r => r.owner && r.game === w.game && r.ts > 0), i = live.findIndex(r => r.id === after);
  show(w, live.length ? live[(i + 1) % live.length] : replay(w.game));
}
function replay(game) {
  const b = best[game]; if (!b) return null; let r = runs.get("replay-" + game); if (r) return r;
  r = { id: "replay-" + game, game, name: b.name, look: b.look || "", seed: b.seed, state: {}, ts: 0, i: 0, wait: 0 }; runs.set(r.id, r); forward(r); return r;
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
  const now = { list: [...runs.values()].filter(r => r.owner && r.ts > 0).slice(0, 40).map(info), old: Object.keys(best) }, s = JSON.stringify(now); if (s === listed) return; listed = s; const b = encode({ t: "runs", ...now }); for (const p of people.values()) if (p.c) p.c.sendRaw(b);
}, 1000);
function endRun(p, done) {
  const r = p.riding; if (!r) return; p.riding = null; runs.delete(r.id); const score = Math.round(r.state.score || 0), v = viewers(r);
  if (done && r.rec && r.rec.length > 40 && score > (best[r.game] ? best[r.game].score : 0)) { best[r.game] = { name: r.name, look: r.look, seed: r.seed, score, frames: r.rec }; fs.mkdir(path.dirname(SAVED), { recursive: true }, () => fs.writeFile(SAVED, JSON.stringify(best), () => {})); }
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

const live = attach(server, "/live", (req, all) => { if (all.size >= MOST) return false; const ip = (req.headers["x-forwarded-for"] || "").split(",").pop().trim(); if (ip) { let n = 0; for (const c of all) if (c.ip === ip) n++; if (n >= EACH) return false; } const from = req.headers.origin; if (!from || HOMES.has(from)) return true; try { return new URL(from).host === req.headers.host; } catch { return false; } }, c => {
  const p = { id: ++ids, c, name: "", look: "", x: 0, z: 0, r: 0, a: 0, b: 0, budget: 60 }, w = { c, game: "", run: null };
  const refill = setInterval(() => { p.budget = Math.min(90, p.budget + 15); }, 500);
  const rename = n => { p.name = cleanName(n) || "Visitor"; };
  c.onclose = () => { clearInterval(refill); clearTimeout(w.next); watchers.delete(w); endRun(p, false); leave(p); if (homes.get(p.who) === p) homes.delete(p.who); };
  c.onmessage = m => {
    if (--p.budget < 0) { if (p.budget < -200) c.close(1008); return; }
    switch (m.t) {
      case "town": if (p.room) return; if (/^[a-z0-9]{28}$/.test(m.who)) { const old = homes.get(p.who = m.who); homes.set(p.who, p); if (old) { old.c.send({ t: "moved" }); leave(old); old.c.close(4001); } } rename(m.name); p.look = /^[0-9a-z]{1,8}$/.test(m.look) ? m.look : "0"; p.lv = level(m.lv); move(p, m.at); enter(p); c.send({ t: "all", you: p.id, p: [...p.room].map(card), tables: p.room.tables.map(tables.view), catches: board(), ...(listed ? JSON.parse(listed) : { list: [], old: Object.keys(best) }) }); break;
      case "me": if (p.room) { rename(m.name); if (/^[0-9a-z]{1,8}$/.test(m.look)) p.look = m.look; p.lv = level(m.lv); toRoom(p.room, { t: "me", id: p.id, name: p.name, look: p.look, lv: p.lv }); tables.renamed(p); } break;
      case "at": if (p.room) { move(p, m.at); p.dirty = true; } break;
      case "say": if (p.room && Number.isInteger(m.i) && m.i >= 0 && m.i < PHRASES) toRoom(p.room, { t: "say", id: p.id, i: m.i }, p); break;
      case "sit": if (p.room) tables.sit(p, m.n, m.lv); break;
      case "local": if (p.room) tables.local(p, m.lv); break;
      case "level": if (p.room) tables.level(p, m.lv); break;
      case "up": if (p.room) tables.up(p); break;
      case "go": if (p.room) tables.go(p); break;
      case "play": if (p.room) tables.play(p, m.m); break;
      case "look": if (p.room) tables.look(p, m.n); break;
      case "fish": if (p.room) caught(p, m.k, m.kg); break;
      case "paint": if (p.room) spray(p, m.k); break;
      case "keeper": if (p.room) keeper(p, m.key); break;
      case "wash": if (p.room) wash(p, m.at); break;
      case "start": endRun(p, false); if (!GAMES.includes(m.game) || !Number.isInteger(m.seed)) return; rename(m.name); p.riding = { id: "run-" + (++ids), owner: p, game: m.game, name: p.name, look: /^[0-9]{5}$/.test(m.look) ? m.look : "", seed: m.seed, state: {}, ts: 0, rec: [] }; runs.set(p.riding.id, p.riding); break;
      case "s": { const r = p.riding; if (!r || !m.s || typeof m.s !== "object" || !(m.ts > r.ts)) return; const s = tidy(m.s); if (r.rec.length < MAX_FRAMES) r.rec.push([m.ts, s]); const first = !r.ts; apply(r, m.ts, s); if (first) for (const q of watchers) if (q.game === r.game && (!q.run || !q.run.owner)) show(q, r); break; }
      case "end": endRun(p, true); break;
      case "watch": if (!GAMES.includes(m.game)) return; clearTimeout(w.next); w.game = m.game; watchers.add(w); { const r = runs.get(m.run); if (r && r.game === m.game) show(w, r); else pick(w, m.after); } break;
    }
  };
});
// What someone is doing: an emote, 6 for fishing, 7 for painting, or 10 and up for a seat on a ride, in steps of 30 for each emote in it
// The last number is a skateboard: which of the six, plus 10 when riding it and 20 in the air
function move(p, at) { if (!Array.isArray(at)) return; p.b = Number.isInteger(at[4]) && at[4] > 0 && at[4] < 27 && at[4] % 10 > 0 && at[4] % 10 < 7 ? at[4] : 0; p.x = num(at[0], -EDGE, EDGE); p.z = num(at[1], -EDGE, EDGE); p.r = num(at[2], -10, 10); p.a = Number.isInteger(at[3]) && ((at[3] >= 0 && at[3] <= PAINTING) || (at[3] >= 10 && at[3] < 10 + 30 * (EMOTES + 1) && (at[3] - 10) % 30 < SEATS)) ? at[3] : 0; }

// ---------- extras for testing ----------
const EXTRA = ["Ada", "Bo", "Cruz", "Dev", "Esme", "Finn", "Gus", "Hana", "Iris", "Jun", "Kai", "Lola", "Milo", "Nia", "Otto", "Pia"];
// They walk from one of these spots to another along the paths of the town: [x, z, how far to spread out, neighbours]
const SPOTS = [[0, -12, 1.5, [1, 3, 4]], [12, 0, 1.5, [0, 2, 5]], [0, 12, 1.5, [1, 3, 6]], [-12, 0, 1.5, [0, 2, 7]], [0, -23, 3, [0]], [23, 0, 3, [1]], [0, 23, 3, [2]], [-23, 0, 3, [3]],
  [11, -14, 1, [0, 1, 9]], [18, -26, 1, [8, 10]], [30, -36, 1.2, [9, 11]], [20, -42, 1, [10, 12]], [2, -47, 1, [11, 13, 14]], [-1, -60, 1, [12, 15]], [12, -60, 0.8, [12, 16]], [-3, -72, 1.5, [13]], [28, -79, 1, [14]],
  [22, 13.5, 0.8, [1, 18]], [30, 22, 0.8, [17, 19]], [34, 33, 1, [18, 20, 23]], [18, 42, 1.5, [19, 21]], [18, 54, 0.8, [20, 22]], [18, 86, 1, [21]], [54, 38, 0.8, [19]], [-12, 13, 1, [2, 3, 25]], [-15, 24, 0.8, [24, 26]], [-24, 32, 0.8, [25, 27]], [-34, 34, 1, [26]], [44, 0, 2, [29]], [66, 0, 3, [28]]];
SPOTS[0][3].push(8); SPOTS[1][3].push(8, 17); SPOTS[2][3].push(24); SPOTS[3][3].push(24);
for (let i = 0; i < CROWD; i++) {
  const R = Math.random, pick = a => a[Math.floor(R() * a.length)]; let at = Math.floor(R() * (i % 3 ? 8 : SPOTS.length)); const near = k => { const [x, z, s] = SPOTS[k]; return [x + (R() - 0.5) * 2 * s, z + (R() - 0.5) * 2 * s]; }, [x, z] = near(at);
  const p = { id: ++ids, c: null, name: EXTRA[i % 16] + (i > 15 ? " " + (1 + (i >> 4)) : ""), look: [6, 5, 3, 6, 4].map(n => Math.floor(R() * n)).join(""), x, z, r: R() * 6, a: 0, lv: 1 + Math.floor(R() ** 2 * 40), tx: x, tz: z, w: R() * 5 }; enter(p);
  setInterval(() => {
    p.w -= 0.1; const dx = p.tx - p.x, dz = p.tz - p.z, l = Math.hypot(dx, dz);
    if (p.w > 0) return; if (p.a) { p.a = 0; p.dirty = true; }
    if (l < 0.5) { at = pick(SPOTS[at][3]); [p.tx, p.tz] = near(at); if (R() < 0.5) return; p.w = 1 + R() * 9; if (R() < 0.6) { p.a = 1 + Math.floor(R() * EMOTES); p.dirty = true; } if (R() < 0.35) toRoom(p.room, { t: "say", id: p.id, i: Math.floor(R() * PHRASES) }); return; }
    let vx = dx / l, vz = dz / l; const k = Math.hypot(p.x, p.z); if (k < 10.6 && k > 0.1) { vx += p.x / k * 1.1 - p.z / k * 0.7; vz += p.z / k * 1.1 + p.x / k * 0.7; const n = Math.hypot(vx, vz); vx /= n; vz /= n; }
    p.x = num(p.x + vx * 0.42, -EDGE, EDGE); p.z = num(p.z + vz * 0.42, -EDGE, EDGE); p.r = num(Math.atan2(-vx, -vz), -10, 10); p.dirty = true;
  }, 100);
}
// Asked to stop, for an update or a restart: keep the wall and let everyone know, so their pages come back by themselves
for (const s of ["SIGTERM", "SIGINT"]) process.once(s, () => { if (drying) try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(MURAL, JSON.stringify(wall.list)); } catch (e) { console.error("wall", e); } for (const c of [...live]) c.close(1012); setTimeout(() => process.exit(0), 300); });
server.listen(PORT, HOST, () => console.log(`The town is open: http://localhost:${PORT}/town.html`));
