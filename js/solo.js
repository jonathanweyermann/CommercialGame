/* The town without a server. Solo.open() gives something that behaves like the connection to the town server and speaks the same messages
   (server/town.js), but answers from this page: the table games run here with the same rules (rules.js), the same tables (host.js) and the
   same computer player (brain.js), and the board at the pond shows your own catches. So town.js does not need to know which one it has. */
const Solo = (() => {
  const store = Arcade.store, ME = 1, PAUSE = 350;
  // Your own best fish of each kind, heaviest first, in the shape the board at the pond wants
  const catches = () => Object.entries(store.get('fish', {})).filter(([k, kg]) => Rules.FISH[k] && +k !== Rules.BOOT && kg > 0).map(([k, kg]) => ({ name: Arcade.me.name, k: +k, kg })).sort((a, b) => b.kg - a.kg).slice(0, 5);
  // Your own paint wall, kept in this browser
  const paint = Rules.MURAL.wall(45000, store.get('mural', [])); let saving = 0; const savePaint = () => { clearTimeout(saving); if (saving) store.set('mural', paint.list); saving = 0; }; addEventListener('pagehide', savePaint);
  function open() {
    const sock = { readyState: 0, solo: true, onopen: null, onmessage: null, onclose: null }, room = new Set();
    // As text and a moment later, like the real thing, so nothing is shared by accident
    const say = o => { const data = JSON.stringify(o); setTimeout(() => { if (sock.readyState === 1 && sock.onmessage) sock.onmessage({ data }); }, 0); };
    const p = { id: ME, name: '', x: 0, z: 0, r: 0, a: 0, who: 'me', room, c: { send: say } };
    const host = Host((_, o) => { say(o); if (o.t === 'table') keep(); }, { clock: false }); room.tables = host.make(); room.add(p);
    // A game you are in the middle of is kept in the browser, so a reload does not lose it
    function keep() { if (sock.readyState !== 1) return; const f = host.find(p); store.set('table', f && f.t.st === 'play' ? host.dump(f.t) : null); }
    const place = at => { if (Array.isArray(at)) [p.x, p.z, p.r, p.a] = at; };
    // Nobody else can come, so the computer takes the other chair by itself
    const company = () => setTimeout(() => { const f = host.find(p); if (sock.readyState === 1 && f && f.t.st === 'open' && f.t.seats.filter(Boolean).length < 2) host.local(p); }, PAUSE);
    const act = {
      town(m) { p.name = m.name; place(m.at); const old = store.get('table', null); if (old) try { host.load(room, p, old); } catch { store.set('table', null); } say({ t: 'all', you: ME, p: [], tables: room.tables.map(host.view), catches: catches(), list: [], old: [] }); say({ t: 'mural', list: paint.list }); },
      me(m) { p.name = m.name; host.renamed(p); say({ t: 'catches', list: catches() }); }, at(m) { place(m.at); },
      sit(m) { host.sit(p, m.n, m.lv); company(); }, local(m) { host.local(p, m.lv); }, level(m) { host.level(p, m.lv); }, up() { host.up(p); }, go() { host.go(p); company(); }, play(m) { host.play(p, m.m); },
      paint(m) { const k = Rules.MURAL.tidy(m.k); if (!k) return; paint.add(k); if (!saving) saving = setTimeout(savePaint, 900); }, clean() { paint.clear(); if (!saving) saving = setTimeout(savePaint, 0); say({ t: 'mural', list: [] }); },
      fish() { setTimeout(() => say({ t: 'catches', list: catches() }), 0); } // the pond writes it down right after telling us
    };
    sock.send = text => { if (sock.readyState !== 1) return; const m = JSON.parse(text); if (Object.hasOwn(act, m.t)) act[m.t](m); };
    sock.close = () => { if (sock.readyState > 1) return; sock.readyState = 3; if (sock.onclose) sock.onclose(); };
    setTimeout(() => { if (sock.readyState) return; sock.readyState = 1; if (sock.onopen) sock.onopen(); }, 0); return sock;
  }
  return { open, catches };
})();
