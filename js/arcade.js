/* Shared by every page: the list of games, who is playing, the scoreboard, and the screens around a run. */
const Arcade = (() => {
  // The live town: other people, and watching runs as they happen. server/town.js runs on a small machine (tools/town.yaml) that the site's CDN reaches at /live.
  // While it is away the town is a solo one (solo.js) and keeps trying to get back. Empty turns the live town off.
  const LIVE = 'live', SERVER = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'live' : LIVE;
  // How many stages are cut off the front of every game. Each has ten, and a run starts at the first one that is left. 0 brings the full games back; nothing else has to change.
  const SKIP = 2;
  const GAMES = {
    ski: { name: 'Fall Line', sport: 'Skiing', page: 'ski.html', color: '#1546d8', ink: '#ffffff', medals: [40000, 150000, 350000] },
    skate: { name: 'Hill Bomb', sport: 'Skateboarding', page: 'skate.html', color: '#ff5a7a', ink: '#1d1438', medals: [40000, 130000, 280000] },
    moto: { name: 'Holeshot', sport: 'Motocross', page: 'moto.html', color: '#ff8a1f', ink: '#1d1438', medals: [60000, 180000, 350000] },
    surf: { name: 'Closeout', sport: 'Surfing', page: 'surf.html', color: '#00a79d', ink: '#1d1438', medals: [25000, 80000, 160000] },
    climb: { name: 'Topout', sport: 'Climbing', page: 'climb.html', color: '#8a5cff', ink: '#ffffff', medals: [30000, 110000, 220000] },
    drive: { name: 'Sideways', sport: 'Driving', page: 'drive.html', color: '#ff4fa3', ink: '#1d1438', medals: [60000, 200000, 420000] },
    kayak: { name: 'Big Drop', sport: 'Kayaking', page: 'kayak.html', color: '#1fb0ff', ink: '#1d1438', medals: [60000, 200000, 400000] },
    wing: { name: 'Ground Rush', sport: 'Wingsuit', page: 'wing.html', color: '#7ed321', ink: '#1d1438', medals: [60000, 200000, 450000] }
  };
  // Games that live on a site of their own. They have a door and a card, but no part in the scoreboard or live runs.
  const GUESTS = {
    choir: { name: 'Choirbreaker', sport: 'Starfighter', page: 'choir.html', color: '#22337a', ink: '#7df0ff', clip: 'img/choir.mp4', pitch: 'Silence the star that burned the Earth. The first four sectors are free' }
  };
  const NAME_MAX = 16, MEDALS = ['Bronze', 'Silver', 'Gold'];
  // What a score earned in a game, and what comes next: {won: 'Silver' or '', next: 'Gold', at: 45000}
  function medal(game, score) { const m = GAMES[game].medals, n = m.filter(v => score >= v).length; return { won: n ? MEDALS[n - 1] : '', next: MEDALS[n] || '', at: m[n] }; }

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('sendit.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('sendit.' + k, JSON.stringify(v)); } catch { /* private mode */ } }
  };
  // Add one to start everybody's high scores over. The bests from before move to old.<game>: they are no longer shown or there to beat, but still count for your levels.
  const SEASON = 1;
  if (store.get('season', 0) < SEASON) {
    let first = 0; try { first = +localStorage.getItem('fallline.best') || 0; } catch { /* private mode */ }   // from when Fall Line was the only game
    for (const id in GAMES) {
      const s = store.get('scores', []).find(q => q.game === id), was = Math.max(store.get('old.' + id, 0), store.get('best.' + id, 0), s ? s.score : 0, id === 'ski' ? first : 0);
      if (was) { store.set('old.' + id, was); store.set('best.' + id, 0); }
    }
    store.set('scores', []); store.set('season', SEASON);
  }

  // ---------- player ----------
  const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => (b % 36).toString(36)).join('');
  let me = store.get('player', null);
  if (!me || !me.id || !me.key) { me = { id: random(10), key: random(28), name: '' }; store.set('player', me); }
  const clean = s => String(s || '').normalize('NFC').replace(/[^\p{L}\p{N} _.'!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
  // How a player looks, in the town and in every game: five digits, one for each of these.
  const LOOK = {
    top: ['#ffd61f', '#1546d8', '#ff5a7a', '#00a79d', '#ff8a1f', '#8a5cff'], legs: ['#2c3f8f', '#1d1438', '#6b5b4b', '#e8e2f5', '#2f7d5a'], style: ['Cap', 'Hair', 'Beanie', 'Crown'],   // the crown is for finding every star
    hat: ['#ff5a7a', '#3a2417', '#ffcf5a', '#1d1438', '#c4522a', '#5ec8f2'], skin: ['#f2c39c', '#d99a6c', '#a86a43', '#6d4128']
  }, LOCKS = ['#3a2417', '#1d1420', '#8a4a26', '#d9a85a'], KEYS = Object.keys(LOOK);
  const DECKS = ['#ff5a7a', '#ffd61f', '#00a79d', '#1f6bff', '#ff8a1f', '#8a5cff'];   // the skateboards in the board shop
  const looks = {
    LOOK, KEYS, DECKS,
    deck() { const n = store.get('deck', 0); return Number.isInteger(n) && n > 0 && n <= DECKS.length ? n : 0; },   // which one you own, 0 for none
    parse(s) { const o = {}; KEYS.forEach((k, i) => { const n = parseInt(String(s)[i], 10); o[k] = (Number.isFinite(n) ? n : 0) % LOOK[k].length; }); return o; },
    random: () => KEYS.map(k => Math.floor(Math.random() * (k === 'style' ? 3 : LOOK[k].length))).join(''),
    mine() { let l = store.get('look', ''); if (!/^\d{5}$/.test(l)) store.set('look', l = looks.random()); return l; },
    colors(o) { return { top: LOOK.top[o.top], legs: LOOK.legs[o.legs], skin: LOOK.skin[o.skin], hat: o.style === 3 ? '#ffc81f' : LOOK.hat[o.hat], shoe: LOOK.top[(o.top + 2) % 6], hair: LOCKS[(o.hat + o.skin) % 4], style: LOOK.style[o.style] }; }
  };
  // ---------- levels ----------
  // Your best score in each of the eight games is worth up to ten levels, and they add up. Bronze is the third level in a game, silver the fifth and gold the eighth.
  // Each quest in town gives its levels once, when it is finished. The quests themselves are in quests.js. When these change, change TOP_LEVEL in server/town.js too.
  const QUESTS = { echo: 1, buckets: 1, stars: 1, snow: 1, race: 1, soup: 1, pigeons: 1, story: 1, photos: 2, tables: 2, fish: 2, park: 2, light: 2 };
  const levels = {
    MAX: 10,
    steps(id) { const [b, s, g] = GAMES[id].medals; return [b * 0.2, b * 0.55, b, (b + s) / 2, s, s + (g - s) / 3, s + (g - s) * 2 / 3, g, g * 1.5, g * 2.25].map(v => Math.round(v / 500) * 500); },
    best(id) { const s = store.get('scores', []).find(q => q.game === id); return Math.max(store.get('old.' + id, 0), store.get('best.' + id, 0), s ? s.score : 0); },
    of: (id, score = levels.best(id)) => levels.steps(id).filter(v => score >= v).length,
    QUESTS, quests() { const q = store.get('quests', null), done = q && q.done; return Object.keys(QUESTS).reduce((n, id) => n + (done && done[id] ? QUESTS[id] : 0), 0); },
    all() { const games = Object.keys(GAMES).map(id => { const best = levels.best(id), n = levels.of(id, best); return { id, best, n, next: levels.steps(id)[n] }; }), quests = levels.quests(); return { level: 1 + quests + games.reduce((a, g) => a + g.n, 0), games, quests }; }
  };
  function setName(s) { const n = clean(s); if (!n) return false; me.name = n; store.set('player', me); return true; }

  // ---------- scoreboard ----------
  async function api(path, body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
    try {
      const r = await fetch('api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal } : { signal: stop.signal });
      const type = r.headers.get('content-type') || '';
      if (!type.includes('json')) throw new Error('offline');
      const data = await r.json();
      if (!r.ok) throw Object.assign(new Error(data.error || 'offline'), { known: !!data.error });
      return data;
    } finally { clearTimeout(timer); }
  }
  // Scores kept on this device, used when the shared board cannot be reached.
  const local = () => store.get('scores', []);
  function keepLocal(game, score) {
    const all = local(), old = all.find(s => s.game === game);
    if (!old || score > old.score) store.set('scores', [...all.filter(s => s !== old), { id: me.id, name: me.name || 'You', game, score, at: Date.now() }]);
  }
  async function top(game = 'all', limit = 25) {
    try { return { shared: true, scores: (await api(`scores?game=${game}&limit=${limit}`)).scores }; }
    catch { if (game === 'overall') { const mine = local(); return { shared: false, scores: mine.length ? [{ id: me.id, name: me.name || 'You', score: mine.reduce((n, s) => n + s.score, 0), games: mine.map(s => s.game), at: Math.max(...mine.map(s => s.at)) }] : [] }; } return { shared: false, scores: local().filter(s => game === 'all' || s.game === game).sort((a, b) => b.score - a.score) }; }
  }
  let run = null;
  // had: the saved run being carried on, which keeps its first token so the whole score counts
  function startRun(game, had) { Shell.chase(game); const r = run = { game, at: had ? had.at : Date.now(), key: null, token: had ? Promise.resolve(had.token || null) : api('runs', { game }).then(q => q.token).catch(() => null) }; r.token.then(k => { r.key = k; }); }

  // ---------- a run left halfway ----------
  // One for each game, kept on this device until it ends or a new one starts. The scoreboard takes its score for up to 30 days.
  const KEEP = 29 * 864e5, num = v => Number.isFinite(v);
  const runs = {
    get(game) { const r = store.get('run.' + game, null); return r && r.v === 1 && num(r.d) && num(r.seed) && num(r.at) && num(r.len) && r.g && num(r.g.score) && num(r.g.lives) && r.g.lives > 0 && Date.now() - r.at < KEEP ? r : null; },
    set(game, r) { store.set('run.' + game, { v: 1, at: run && run.at || Date.now(), token: run && run.game === game ? run.key : null, ...r }); },
    drop(game) { store.set('run.' + game, null); },
    // Such as "Stage 4, Thunder Canyon. 12,300 points, 3 lives left"
    // The stage a run was left in, counted from where the games start now. One left in a part that has been cut goes on from the start.
    stage: r => Math.max(1, r.stage + 1 - SKIP),
    line(r) { return `Stage ${runs.stage(r)}${r.stage < SKIP ? '' : ', ' + r.name}. ${Math.round(r.g.score).toLocaleString()} points, ${r.g.lives} ${r.g.lives === 1 ? 'life' : 'lives'} left`; }
  };
  async function submit(game, score, note) {
    keepLocal(game, score);
    const token = run && run.game === game ? await run.token : null;
    if (!token) return { shared: false, ...(await top(game, 5)) };
    try { return { shared: true, ...(await api('scores', { token, player: me.id, key: me.key, name: me.name, score, note })) }; }
    catch (e) { return { shared: false, error: e.known ? e.message : '', scores: (await top(game, 5)).scores }; }
  }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  function ago(t) {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 90) return 'just now';
    if (s < 5400) return Math.round(s / 60) + ' min ago';
    if (s < 129600) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' days ago';
  }
  // Fills a <table>. `full` adds the game and time columns.
  function fill(table, scores, { full = false, from = 1 } = {}) {
    table.textContent = '';
    if (full) {
      const h = table.createTHead().insertRow();
      for (const [t, c] of [['Rank', 'n'], ['Rider', ''], [scores[0] && scores[0].games ? 'Games' : 'Game', ''], [scores[0] && scores[0].games ? 'Total' : 'Score', 's'], ['Set', 'w']]) { const th = el('th', c, t); th.scope = 'col'; h.append(th); }
    }
    const body = table.createTBody();
    scores.forEach((s, i) => {
      const r = body.insertRow(), g = GAMES[s.game];
      if (s.id === me.id) r.className = 'me';
      r.append(el('td', 'n', String(from + i)), el('td', 'who', s.name));
      if (full && s.games) { const td = el('td', 'game'); for (const id in GAMES) { const has = s.games.includes(id), b = el('span', 'tag mini' + (has ? '' : ' off'), GAMES[id].name); if (has) { b.style.background = GAMES[id].color; b.style.color = GAMES[id].ink; } td.append(b); } r.append(td); }
      else if (full) { const td = el('td', 'game'), tag = el('span', 'tag', g ? g.name : s.game); if (g) { tag.style.background = g.color; tag.style.color = g.ink; } td.append(tag); if (g) td.append(el('small', '', g.sport)); r.append(td); }
      r.append(el('td', 's', s.score.toLocaleString()));
      if (full) r.append(el('td', 'w', ago(s.at)));
    });
  }
  return { SERVER, SKIP, looks, levels, random, GAMES, GUESTS, NAME_MAX, medal, store, me, clean, setName, top, startRun, submit, runs, fill, el };
})();

/* Title, pause and end-of-run screens plus the in-run display. The game supplies the words. */
const Shell = (() => {
  const $ = id => document.getElementById(id), { el, store, me, GAMES } = Arcade;
  let cfg, last = null;

  function build(c) {
    cfg = c; const g = GAMES[c.id]; const home = Live.town ? 'town.html' : './', back = Live.town ? 'Back to town' : 'All games';
    document.body.dataset.state = 'title'; document.body.dataset.game = c.id;
    document.body.insertAdjacentHTML('beforeend', `
<canvas id="view" aria-label="${g.sport}"></canvas>
<div id="whiteout"></div>
<div id="hud" aria-hidden="true">
  <div class="chip left"><b id="score">0</b><span id="mult">x1</span></div>
  <div id="danger"><div class="track"><i id="gapfill"></i></div><p><span id="gaplabel">${c.meter}</span> <b id="gap"></b></p><div id="mirror"></div></div>
  <div class="chip right"><b id="speed">0</b><span>km/h</span><em id="dist">0 m</em></div>
</div>
<div id="send" aria-hidden="true"><i>S</i><i>E</i><i>N</i><i>D</i></div>
<div id="pops" aria-live="polite"></div><div id="combo"></div><div id="hints" aria-live="polite"></div>
<section id="title" class="screen">
  <a class="back" href="${home}">${back}</a>
  <h1>${g.name}</h1>
  <p>${c.blurb}</p>
  <div id="carry" hidden><button class="go" type="button">Keep going</button><p></p></div>
  <button id="play" class="go">${c.play}</button>
  <p id="bestline" hidden></p>
  <dl class="keys">${c.keys.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
  <p class="touch">${c.touch}</p>
  <p id="sharing" hidden><span></span> <button class="plain" type="button"></button></p>
</section>
<section id="pause" class="screen panel" hidden>
  <h2>Paused</h2>
  <button id="resume" class="go">Keep going</button>
  <p class="links"><button id="quit" class="plain">Start over</button><a class="plain" href="${home}">${back}</a></p>
  <p id="kept">Your run is saved if you leave. Come back to ${g.name} to carry on.</p>
</section>
<section id="over" class="screen panel wide" hidden>
  <div>
    <h2 id="overhead"></h2>
    <p class="final"><b id="fscore">0</b> <span id="fbest"></span></p>
    <p id="fmedal"></p>
    <dl class="stats" id="fstats"></dl>
    <button id="again" class="go">${c.again}</button>
  </div>
  <div class="side">
    <form id="nameform" hidden><label for="nameinput">Put your name on the scoreboard</label><div><input id="nameinput" maxlength="${Arcade.NAME_MAX}" autocomplete="nickname" spellcheck="false" placeholder="Nickname"><button>Save</button></div><small>Everyone who plays can see it.</small></form>
    <h3 id="boardhead"></h3>
    <table id="miniboard" class="board"></table>
    <p id="boardnote"></p>
    <p class="links"><button id="share" class="plain" type="button">Share score</button><a class="plain" href="./#scores">Full scoreboard</a><a class="plain" href="${home}">${back}</a></p>
  </div>
</section>
<div id="tools"><button id="bmute" aria-pressed="false">Sound on</button><button id="bpause">Pause</button></div>
${c.action ? `<button id="act" aria-label="${c.action}">${c.action}</button>` : ''}`);
    $('share').addEventListener('click', async () => {
      const text = `I scored ${last.score.toLocaleString()} in ${g.name} (${g.sport.toLowerCase()}). Can you beat it?`, url = new URL(g.page, location.href).href;
      try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); $('share').textContent = 'Copied'; setTimeout(() => { $('share').textContent = 'Share score'; }, 1800); } }
      catch (e) { if (e.name !== 'AbortError') $('boardnote').textContent = `${text} ${url}`; }
    });
    $('nameform').addEventListener('submit', e => {
      e.preventDefault();
      if (!Arcade.setName($('nameinput').value)) { $('nameinput').focus(); return; }
      $('nameform').hidden = true; if (last) post();
    });
    if (Live.on && !Live.watching) {
      const draw = () => { const on = store.get('share', true); $('sharing').firstChild.textContent = on ? 'People in town can watch your runs live.' : 'Your runs are private.'; $('sharing').lastChild.textContent = on ? 'Keep them private' : 'Let people watch'; };
      $('sharing').hidden = false; $('sharing').lastChild.onclick = e => { store.set('share', !store.get('share', true)); draw(); e.currentTarget.blur(); }; draw();
    }
    showBest();
  }
  const best = () => store.get('best.' + cfg.id, 0);
  function showBest() { $('bestline').hidden = !best(); $('bestline').textContent = `Your best: ${best().toLocaleString()}`; }

  function over({ score, title, stats, note = '', win = false }) {
    score = Math.max(0, Math.round(score));
    const was = Arcade.levels.all().level, record = score > best(); if (record) store.set('best.' + cfg.id, score); const now = Arcade.levels.all().level;
    $('overhead').textContent = record && !win ? 'Best run yet' : title; $('over').classList.toggle('won', win);
    $('fscore').textContent = score.toLocaleString();
    $('fbest').textContent = record ? '' : `Best ${best().toLocaleString()}`;
    const m = Arcade.medal(cfg.id, score); $('fmedal').textContent = '';
    if (m.won) $('fmedal').append(el('span', 'medal ' + m.won.toLowerCase(), m.won + ' medal')); if (m.next) $('fmedal').append(el('span', '', `${m.next} at ${m.at.toLocaleString()}`));
    if (now > was) $('fmedal').prepend(el('span', 'medal levelup', `Level up! You are level ${now}`));
    $('fstats').textContent = '';
    for (const [k, v] of stats) { const d = el('div'); d.append(el('dt', '', k), el('dd', '', String(v))); $('fstats').append(d); }
    last = { score, note }; $('miniboard').textContent = ''; $('boardnote').textContent = ''; $('boardhead').textContent = '';
    $('nameform').hidden = !!me.name; showBest();
    if (me.name) post(); else Arcade.top(cfg.id, 5).then(r => { if (!me.name) show(r); });
  }
  function show(r) {
    $('boardhead').textContent = r.shared === false ? 'On this device' : `Top of ${GAMES[cfg.id].name}`;
    Arcade.fill($('miniboard'), r.scores.slice(0, 5));
    $('boardnote').textContent = r.rank ? `You are number ${r.rank} in ${GAMES[cfg.id].name} and number ${r.overall} across all games.`
      : r.error ? r.error : r.shared === false ? 'The shared scoreboard could not be reached, so this score is saved here only.' : r.scores.length ? '' : 'Nobody is on this board yet.';
  }
  async function post() {
    const mine = last; $('boardhead').textContent = 'Sending your score';
    const r = await Arcade.submit(cfg.id, mine.score, mine.note);
    if (mine === last) show(r);
  }

  // Calls out the people you pass on the scoreboard while you are still riding.
  let ahead = [], passed = 0;
  function chase(game) { ahead = []; passed = 0; Arcade.top(game, 50).then(r => { if (r.shared) ahead = r.scores.filter(s => s.id !== me.id).reverse(); }); }
  function tick(score, say) {
    if (!ahead.length || score <= ahead[0].score || performance.now() - passed < 3500) return;
    let who; while (ahead.length && score > ahead[0].score) who = ahead.shift(); passed = performance.now();
    say(ahead.length ? `Passed ${who.name}. Next: ${ahead[0].name}, ${ahead[0].score.toLocaleString()}` : `Passed ${who.name}. You are in first place`, 'hint rank');
  }
  // Offers the run that was left halfway; go(run) carries it on
  let waiting = null;
  function carry(k, go) {
    const r = Arcade.runs.get(cfg.id); waiting = r && Math.round(r.len) === Math.round(k.len) && r.d < k.len ? () => go(r) : null; if (!waiting) return;
    $('title').classList.add('again'); $('carry').hidden = false; $('carry').lastChild.textContent = Arcade.runs.line(r); $('carry').firstChild.onclick = () => waiting(); $('play').className = 'plain'; $('play').textContent = 'Start a new run';
  }
  return { $, build, over, chase, tick, carry, get waiting() { return waiting; } };
})();

/* A plain message instead of an empty page when the 3D library or the graphics card is not available. */
(() => {
  if (!document.querySelector('script[src*="three"]')) return;
  let gl = false; try { gl = !!document.createElement('canvas').getContext('webgl2'); } catch { /* reported below */ }
  if (window.THREE && gl) return;
  const box = Arcade.el('section', 'screen panel'), back = Arcade.el('a', 'plain', 'All games'), links = Arcade.el('p', 'links'), again = Arcade.el('a', 'plain', 'Try again'); back.href = './'; again.href = ''; links.append(again, back);
  box.append(Arcade.el('h2', '', 'This game did not load'), Arcade.el('p', '', window.THREE ? 'It needs 3D graphics, which are turned off or missing in this browser. Try turning on hardware acceleration, or use another browser.' : 'Part of it could not be downloaded. Check your connection, then try again.'), links);
  document.body.append(box);
})();
