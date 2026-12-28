/* The quests in town: who gives them, what they say, the list, the way there and the levels you get. The small games themselves are in questgames.js.
   To add one: give it an entry in LIST below and its levels in QUESTS in arcade.js, put somebody in FOLK to hand it out, and raise TOP_LEVEL in server/town.js by its levels.
   Everything runs in your own browser, so two people can do the same quest at once. Progress is kept under the key `quests`. */
const Quests = (() => {
  const { store, el, levels } = Arcade, { clamp, rnd } = Kit, T = THREE, hyp = Math.hypot, $ = id => document.getElementById(id), WORTH = levels.QUESTS;
  // ---------- the people: [name, look, x, z, way they face, where that is, colour, how close to talk, pose] ----------
  // Juno, Dez and Gil were here already. They only get a place and a colour.
  const FOLK = {
    ida: ['Ida', '23102', 3.6, 13.3, 0.9, 'The square', '#ff9ac0', 3], juno: [null, null, 23.34, 23.34, 0, 'The stage', '#a98bff', 4.6], edda: ['Edda', '30141', 2.2, -24.4, -1.5, 'The games garden', '#3ecb8f', 2.5],
    flo: ['Flo', '41052', -2.4, 43.9, -0.5, 'The ring road, by the beach', '#2ad3c4', 3.2], rosa: ['Rosa', '20213', 7.35, 95.2, -Math.PI / 2, 'The end of the pier', '#ff5a7a', 3.7], basil: ['Basil', '43201', 80.6, 43.3, 1.3, 'The food court', '#ff9a2e', 3],
    per: ['Per', '12220', -17, -78.4, 0.9, 'The frozen lake', '#7db4ff', 3.4], sol: ['Sol', '51233', 36.9, -82.2, -2.6, 'The lookout', '#ffd61f', 2.8], tom: ['Tom', '34251', -72.6, -30.4, -1.5, 'The camp', '#c3a5ff', 3],
    hank: ['Hank', '02043', -82.4, 35.4, 0.5, 'On top of the mesa', '#e8a25a', 3.2], wick: ['Wick', '13230', -64.2, 55.3, -0.5, 'The lighthouse', '#ffe08a', 3], dez: [null, null, 47.4, -7.2, 0, 'The board shop', '#ff5a7a', 3.4], gil: [null, null, 55.7, -43.6, 0, 'The pond', '#1fb0ff', 2.4]
  };
  // ---------- the quests, easiest first ----------
  // `game` is played on the spot (see questgames.js), `goal` is counted. `need` is a quest that comes first, `level` the level it takes.
  // `back` is where you stand after the game. The words: ask, go (the button), done (when you come back later), won (called after you).
  const LIST = [
    { id: 'echo', who: 'juno', name: 'Play it back', what: "Repeat Juno's tune, up to seven notes", hard: 'Easy', game: true, back: [21, 21, -2.36], ask: 'The floor lights up and plays a tune, and you play it back. Get to seven notes and you are my new drummer. We have no drums.', go: "Let's hear it", done: 'My drummer! We still have no drums. Another tune?', won: 'You are hired!' },
    { id: 'buckets', who: 'rosa', name: 'Three buckets', what: 'Find the star five times before you miss three', hard: 'Easy', game: true, back: [10.6, 95.2, 2.3], ask: 'Three buckets, one star. I move them, you point. Five right before three wrong and you win. My hands are quick and I have no shame.', go: 'Watch me', done: 'You again. I have been practising. Another go?', won: 'You must have cheated. I know I did' },
    { id: 'stars', who: 'sol', name: 'Fallen stars', what: 'Find 6 of the 12 gold stars around town', hard: 'Easy', goal: 6, ask: 'I study stars. Twelve of them fell on this town, which is embarrassing for everyone. Find six and I will call it science.', go: "I'll look", on: 'Try the tops of things. Stars land on tops, mostly.', done: 'Six stars, one happy scientist. The rest are still out there, if you like crowns.' },
    { id: 'photos', who: 'ida', name: 'Six postcards', what: 'Take a picture at 6 places around town', hard: 'Medium', goal: 6, ask: 'I paint postcards, but my feet hurt. Bring me six pictures: the lookout, the mesa, the windmill, the lighthouse, and the view from the top of both rides.', go: 'Lend me the camera', on: 'Go and stand somewhere good, and the camera does the rest. On the rides, wait until you are right at the top.', done: 'I have painted all six. The windmill came out as a horse, but a lovely horse.' },
    { id: 'snow', who: 'per', name: 'Rude snowmen', what: 'Hit 15 snowmen in 28 seconds', hard: 'Medium', game: true, back: [-19.4, -76.6, -2.2], ask: 'Those snowmen slide around on my lake all day, and one of them winked at me. Knock down fifteen in 28 seconds.', go: 'Give me a snowball', done: 'They came back. They always come back. Again?', won: 'That one was the winker!' },
    { id: 'race', who: 'flo', name: 'Round the town', what: 'Run through 15 gates in 39 seconds', hard: 'Medium', game: true, back: [-0.6, 42.4, 2.4], ask: 'Once around the whole town, through fifteen gates, on foot. I would race you, but I have won so much already that it is getting sad.', go: 'On your marks', done: 'Still fast? Prove it. I will hold the watch.', won: 'Faster than my old record. Do not tell anyone' },
    { id: 'soup', who: 'basil', name: 'Hot soup', what: 'Carry soup to three people before it is cold', hard: 'Medium', game: true, back: [79, 42.6, -1.9], ask: 'My soup is the best in town and nobody has ever had it hot. Carry it on your head to Juno, Ida and Edda. It slops over when you start, stop or turn too sharply.', go: 'Hand me the pot', done: 'They all want more. Another round?', won: 'Hot soup! At last!' },
    { id: 'pigeons', who: 'hank', name: 'Walk the pigeons', what: 'Herd 5 pigeons into the pen in 45 seconds', hard: 'Medium', game: true, back: [-83.4, 33.2, -2.6], ask: 'These are racing pigeons. They refuse to fly, so we walk. They run away from you, so go round behind them and steer all five into the pen.', go: 'Move, pigeons', done: 'They got out again. I think they enjoy it. Another go?', won: 'Look at them. Champions' },
    { id: 'story', who: 'tom', name: 'A story in the dark', what: "Sit by Tom's fire after dark", hard: 'Easy', need: 'pigeons', dark: true, done: 'No more stories. I scared myself.' },
    { id: 'tables', who: 'edda', name: 'Three tables', what: 'Win 3 different table games in the games garden', hard: 'Hard', goal: 3, ask: 'My robots have never lost to anybody interesting. Win three different table games, against them or against a person. On Easy counts too. They will never know.', go: "I'll beat them", on: 'Pick another game each time. The same one twice only makes that robot sulk.', done: 'The robots have asked me to say you were lucky. You were not.' },
    { id: 'fish', who: 'gil', name: 'Five kinds of fish', what: 'Catch 5 different kinds of fish', hard: 'Hard', goal: 5, rod: true, ask: 'You have the rod, now show me. Five different kinds of fish, any size. The old boot does not count, I have tried.', go: "I'll be here", on: 'Some of them only bite after dark. Move around, and let go when a big one runs.', done: '' },
    { id: 'park', who: 'dez', name: 'Stars in the park', what: 'Collect 8 stars on a board in 22 seconds', hard: 'Hard', game: true, need: 'race', back: [77.6, -31.4, 0], ask: 'There are eight stars over my skate park and I am too old to jump. Get them all in 22 seconds. No board? Borrow mine. I want it back.', go: 'Drop in', done: '', won: 'Clean run!' },
    { id: 'light', who: 'wick', name: 'A boat in the dark', what: 'Light the way home for a boat, past the rocks', hard: 'Hard', game: true, level: 6, back: [-62.4, 56.4, 2.4], ask: 'There is a boat out there and the captain steers for wherever I shine the light. Bring it home between the rocks. Three knocks and it sinks.', go: 'Take the lamp', done: 'The captain asked for you by name. Another boat?', won: 'The captain cried a little' }
  ], by = id => LIST.find(q => q.id === id), NOTIME = ['echo', 'buckets']; // these two start by themselves, the others count down
  const TALE = [['Sit down, mind the ash. It was a night just like this one. A skier came down the mountain, all alone, and put up his tent right where you are sitting.', 'And then?'], ['At midnight he heard it. Scratch. Scratch. Scratch. Something was walking around the tent, very slowly.', 'Go on'], ['He took his torch. He counted to three. He pulled down the zip, and there it was, looking straight at him. Two small, orange eyes.', 'What was it?'], ["One of Hank's pigeons. It had walked all the way from the mesa, and it wanted his sandwich. To this day, no sandwich in this camp is safe.", 'That is terrifying']];
  const SHOTS = [
    { id: 'mill', name: 'the windmill', at: [-88, -27], r: 11 }, { id: 'light', name: 'the lighthouse', at: [-66, 59], r: 9 }, { id: 'mesa', name: 'the mesa', at: [-84, 29], r: 8, high: 6.5 }, { id: 'look', name: 'the lookout', at: [36, -83], r: 5.5 },
    { id: 'wheel', name: 'the top of the Ferris wheel', at: Land.WHEEL, seats: [0, 10], high: 17.4 }, { id: 'lift', name: 'the top of the chairlift', at: Land.LIFTS, seats: [10, 24], high: 31 }
  ];

  // What is saved. Anything that does not look right is left out, and what another version or tab has written is kept.
  const plain = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, words = (v, ok) => Array.isArray(v) ? [...new Set(v.filter(s => typeof s === 'string' && ok(s)))] : [];
  function read() { const o = plain(store.get('quests', null)), done = {}, on = {}; for (const [k, v] of Object.entries(plain(o.done))) if (v && /^[a-z]{1,16}$/.test(k)) done[k] = Number.isFinite(v) ? v : 1; for (const q of LIST) if (plain(o.on)[q.id]) on[q.id] = 1; return { v: 1, done, on, photos: words(o.photos, s => SHOTS.some(p => p.id === s)), tables: words(o.tables, s => /^[a-z]{2,12}$/.test(s)), follow: by(o.follow) ? o.follow : '' }; }

  function make(t) {
    const { land, people, fx, S, coarse, calm } = t, save = read(), done = id => !!save.done[id], NEW = Object.keys(FOLK);
    function write() { const o = read(); Object.assign(o.done, save.done); Object.assign(o.on, save.on); for (const k of ['photos', 'tables']) o[k] = [...new Set([...o[k], ...save[k]])]; for (const k in o.done) delete o.on[k]; o.follow = save.follow; Object.assign(save, o); store.set('quests', o); }
    // ---------- the people ----------
    const cast = NEW.map(id => {
      const [name, look, x, z, r, where, hue, reach] = FOLK[id], o = name ? people.add(id, name, look, x, z, r, 0, false) : people.all.get(id); if (name) { o.npc = true; land.stops.push([x, z, 0.35]); } o.hue = hue;
      return { id, o, own: !!name, x: o.x, z: o.z, face: r, where, reach, want: false, spot: { talk: true, who: id, g: { name: o.name, color: hue, ink: '#1d1438' } }, mark: null, wave: 0, met: false };
    }), who = id => cast.find(c => c.id === id);
    // ---------- where each quest stands ----------
    const stars = () => { let n = 0; for (let b = land.found; b; b >>= 1) n += b & 1; return n; }, kinds = () => Pond.kinds().filter(f => f.best !== undefined).length;
    const count = q => q.id === 'stars' ? stars() : q.id === 'fish' ? kinds() : (save[q.id] || []).length;
    const locked = q => q.need && !done(q.need) ? `First: ${by(q.need).name}, for ${who(by(q.need).who).o.name}` : q.level && t.level < q.level ? `Opens at level ${q.level}` : '';
    const state = q => done(q.id) ? 'done' : locked(q) ? 'locked' : save.on[q.id] || (q.goal && count(q)) ? 'on' : 'new';
    const night = () => t.hour() > 285 && t.hour() < 385, dark = () => { const h = t.hour(), m = Math.ceil((h < 285 ? 285 - h : 685 - h) * 3.6 / 60); return `about ${m} ${m === 1 ? 'minute' : 'minutes'}`; }; // a day is 400 long and takes 24 minutes
    const offers = q => !done(q.id) && !locked(q) && (q.game || (q.dark ? night() : !save.on[q.id] && (!q.rod || t.hasRod())));
    const gain = q => `+${WORTH[q.id]} ${WORTH[q.id] === 1 ? 'level' : 'levels'}`;

    // ---------- finishing one ----------
    const ups = []; let upT = 0;
    function finish(id, msg = '') { // the only place that gives a reward. Another tab may have been first, so look again
      Object.assign(save.done, read().done); if (done(id)) return false; const from = levels.all().level; save.done[id] = Date.now(); delete save.on[id]; if (save.follow === id) save.follow = ''; write(); const to = levels.all().level; t.relevel(); ups.push({ q: by(id), from, to, msg }); redraw(); return true;
    }
    function celebrate() {
      const u = ups.shift(), b = $('qup'), m = t.mine, news = u.from < 5 && u.to >= 5 && !t.hasRod() ? 'Gil has a fishing rod for you' : u.from < 6 && u.to >= 6 && !done('light') ? 'Wick at the lighthouse has a job for you' : ''; upT = news ? 5 : 3.8;
      b.children[1].textContent = `Level ${u.to}`; b.children[2].textContent = `${u.q.name}  ${gain(u.q)}`; b.children[3].textContent = [u.msg, news].filter(Boolean).join(' '); b.hidden = false; document.body.classList.add('levelled'); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
      [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => S.tone(n, { t: i * 0.075, len: i > 5 ? 0.9 : 0.3, vol: 0.2 })); [60, 67, 76].forEach(n => S.tone(n, { t: 0.55, len: 1, vol: 0.12 })); t.cheer();
      for (let i = 0; i < (coarse ? 50 : 90); i++) fx.puff(m.x + rnd(0.8), (m.gy || 0) + 1 + Math.random(), m.z + rnd(0.8), rnd(6), 2 + Math.random() * 6, rnd(6), 0.14 + Math.random() * 0.2, 1.4, ['#ffd61f', '#ff5a7a', '#2ad3c4', '#ffffff', '#8a5cff'][i % 5], 6, 0.1);
    }

    // ---------- talking ----------
    let talker = null; const bye = (l = 'See you') => [l, t.hush];
    function say(c, text, buttons, far = c.reach + 1.4) { talker = { x: t.mine.x, z: t.mine.z, c, far }; t.say(c.o || c, text, buttons); }
    function aside(ways = [-0.75, 0.75, -1.3, 1.3]) { // looks at you from a side where nothing is in the way. On a wide screen the words are on the right, so whoever is talking had better be on the left
      const m = t.mine, o = { x: 0, z: 0 }; let best = 0, least = 1e9; for (const s of ways) { let n = Math.abs(s) + (ways.length === 4 && s > 0 && innerWidth > innerHeight ? 1.5 : 0); for (let d = 2; d < 7.5; d += 0.5) { const x = m.x + Math.sin(m.r + s) * d, z = m.z + Math.cos(m.r + s) * d; o.x = x; o.z = z; t.free(o, 0.9); if (hyp(o.x - x, o.z - z) > 0.01) n += 1; } if (n < least) { least = n; best = s; } } t.look(m.r + best);
    }
    const ding = () => [67, 72, 76].forEach((q, i) => S.tone(q, { t: i * 0.08, len: 0.3 }));
    function accept(q) { save.on[q.id] = 1; if (!save.follow) save.follow = q.id; write(); redraw(); ding(); t.hush(); t.hint(q.id === 'photos' ? 'Go to one of the places and the camera button appears' : `${q.name}: ${q.what}`, 7); check(); }
    function talk(id) { // says whether the quest had something to say. If not, Dez and Gil have their own talk
      const c = who(id), q = c && LIST.find(q => q.who === id); talker = null; if (!q) return false; const st = state(q); aside();
      if (id === 'dez' && (st === 'locked' || st === 'done' || t.boardWaits())) return false; if (id === 'gil' && (!t.hasRod() || st === 'done')) return false;
      const more = c.own || id === 'juno' ? [] : [[id === 'dez' ? 'About boards' : 'What bites here?', () => { talker = null; t.usual(id); }]], worth = q.game || q.goal ? ` That is worth ${gain(q).slice(1)}.` : '';
      if (st === 'locked') say(c, q.level ? `It is a big lamp and a big job. Come back at level ${q.level} and I will let you touch it. You are level ${t.level}. A quest or a game gets you there.` : 'I know a story, but I do not tell it to strangers. Help Hank with his pigeons, up on the mesa. Then come back.', [q.need ? ['Show me the way', () => { follow(q.need); t.hush(); }] : ['Show me a quest', () => { t.hush(); show(); }], bye('Later')]);
      else if (q.dark && st !== 'done') tale(c, q);
      else if (q.game) say(c, st === 'done' ? q.done : q.ask + worth, [[st === 'done' ? 'Play again' : q.go, () => begin(q.id)], ...more, bye(st === 'done' ? 'See you' : 'Not now')]);
      else if (st === 'done') say(c, q.done, [bye()]);
      else if (!save.on[q.id]) say(c, q.ask + worth + (count(q) ? ` You already have ${count(q)}.` : ''), [[q.go, () => accept(q)], ...more, bye('Not now')]);
      else say(c, `${count(q)} of ${q.goal} so far. ${q.on}`, [...(save.follow === q.id ? [] : [['Show me the way', () => { follow(q.id); t.hush(); }]]), ...more, bye()]);
      return true;
    }
    function tale(c, q) {
      if (!night()) { say(c, `Hank says you are good with animals, so you may hear my story. But not in daylight. It gets dark in ${dark()}.`, [bye('I will be back')]); return; } let i = -1;
      const next = () => { if (++i >= TALE.length) { t.hush(); people.say('tom', 'And he never ate cheese again'); finish(q.id); return; } if (!i) t.sit(-71.55, -32.53); say(c, TALE[i][0], [[TALE[i][1], next]], 6); S.tone([45, 43, 41, 60][i], { len: 1.2, vol: 0.14 }); };
      say(c, `There you are. It is dark, the fire is warm, and I know a story about this very camp. It is not for the nervous. That is worth ${gain(q).slice(1)}.`, [['Tell me', next], bye('I am nervous')]);
    }
    const again = c => !talker && c === who('dez').o && done('park') ? [['Stars in the park', () => begin('park')]] : []; // an extra button in Dez's own talk

    // ---------- playing a small game ----------
    const D = (tag, id, cls) => { const e = el(tag, cls); e.id = id; e.hidden = true; document.body.append(e); return e; };
    const hud = D('section', 'qhud'), goalE = D('div', 'qgoal'), pads = D('div', 'qpads'), aim = D('i', 'qaim'), big = D('div', 'qcount'), up = D('div', 'qup'), shotB = D('button', 'qsnap'), pic = D('div', 'qpic');
    { const h = el('header'); h.append(el('b'), el('span'), el('button', '', 'Stop')); const bar = el('i'); bar.append(el('i')); const p = el('p'); p.setAttribute('role', 'status'); hud.append(h, bar, p); hud.setAttribute('aria-label', 'The game you are playing'); h.lastChild.onclick = () => leave(); goalE.append(el('i'), el('span')); up.setAttribute('role', 'status'); up.append(el('b', '', 'Level up!'), el('strong'), el('span'), el('small')); shotB.append('Take a picture ', el('kbd', '', 'P')); shotB.onclick = () => { shotB.blur(); click(); }; pic.append(el('canvas'), el('b')); pic.firstChild.width = pic.firstChild.height = 300; big.setAttribute('aria-hidden', 'true'); }
    const [head, bar, line] = hud.children; let cur = null, game = null, wait = 0, goal = null, padB = [], lent = 0, ended = null, after = 0;
    const ui = {
      pills(list) { const e = head.children[1]; while (e.children.length < list.length) e.append(el('span')); while (e.children.length > list.length) e.lastChild.remove(); list.forEach((s, i) => { if (e.children[i].textContent !== s) e.children[i].textContent = s; }); },
      time(k) { bar.hidden = false; bar.firstChild.style.transform = `scaleX(${clamp(k, 0, 1)})`; bar.classList.toggle('low', k < 0.2); }, say(s, bad = false) { if (line.textContent !== s) line.textContent = s; line.classList.toggle('bad', bad); }, goal(at) { goal = at; }, hot(on) { hud.classList.toggle('spill', on); },
      pads(list) { pads.textContent = ''; pads.hidden = !list.length; return padB = list.map(p => { const b = el('button', p.color ? 'pad' : '', p.text); if (p.name) b.setAttribute('aria-label', p.name); if (p.color) b.style.setProperty('--c', p.color); if (p.down) { b.onpointerdown = e => { e.preventDefault(); S.start(); p.down(); }; b.onclick = e => { if (!e.detail) p.down(); }; } else b.onclick = () => { S.start(); p.fn(); b.blur(); }; pads.append(b); return b; }); },
      able(on) { for (const b of padB) b.disabled = !on; }, aim(x, y) { aim.hidden = x === undefined; if (!aim.hidden) aim.style.transform = `translate(${x}px, ${y}px)`; }
    };
    const G = QuestGames.make({ ...t.world, get mine() { return t.mine; }, stand: t.stand, screen: t.screen, ride() { if (!Arcade.looks.deck()) lent = 1; t.ride(); } }, ui, { win: m => { ended = [true, m || '']; }, lose: m => { ended = [false, m || '']; } });
    function begin(id) {
      if (cur || !t.mine || t.away()) return; talker = null; after = 0; t.hush(); t.menu(); cur = by(id); game = G[id]; goal = null; ended = null; bar.hidden = true; line.textContent = ''; line.className = ''; head.firstChild.textContent = cur.name; document.body.classList.add('questing'); document.body.classList.toggle('boarding', !!game.board); document.body.classList.toggle('standing', !!game.still); hud.hidden = false; $('hint').textContent = ''; shotB.hidden = true;
      S.start(); game.start(); wait = NOTIME.includes(id) ? 0 : 2.4; big.hidden = !wait; big.textContent = ''; t.cut(); document.activeElement.blur();
    }
    function close() { const q = cur; game.end(); cur = game = null; goal = null; hud.hidden = goalE.hidden = big.hidden = true; ui.pads([]); aim.hidden = true; document.body.classList.remove('questing', 'boarding', 'standing'); lent = 0; t.stand(...q.back); aside([0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 3]); t.cut(); return q; }
    function leave() { if (!cur) return; const q = close(); t.hint(`You left ${q.name}. ${who(q.who).o.name} will let you try again`, 5); $('view').focus(); }
    function over() {
      const [ok, msg] = ended, q = close(); ended = null; S.start(); const c = who(q.who);
      if (ok && finish(q.id, msg)) { people.say(q.who, q.won); $('view').focus(); return; }
      if (!ok) [64, 60, 55].forEach((n, i) => S.tone(n, { t: i * 0.13, len: 0.3, vol: 0.2 })); else ding();
      after = 0.55; result = () => say({ name: q.name, hue: c.o.hue }, ok ? `${msg} You did it again.` : msg, [[ok ? 'Play again' : 'Try again', () => begin(q.id)], bye(ok ? 'Done' : 'Not now')], 5); // a moment later, so a last tap does not land on a button
    }
    let result = null;

    // ---------- pictures ----------
    let shot = null, flash = 0;
    const inView = s => { const m = t.mine; return s.seats ? m.seat >= s.seats[0] && m.seat < s.seats[1] && land.seats[m.seat].y > s.high : m.seat < 0 && hyp(m.x - s.at[0], m.z - s.at[1]) < s.r && (!s.high || (m.gy || 0) > s.high); };
    const here = () => save.on.photos && !done('photos') && !t.busy() && !t.away(true) ? SHOTS.find(s => !save.photos.includes(s.id) && inView(s)) || null : null;
    let snap = null; function click() { if (shot && !snap) { snap = shot; shotB.hidden = true; shot = null; } }
    function develop() { // right after the town has been drawn, so its picture is still there
      const s = snap, v = $('view'), c = pic.firstChild, g = c.getContext('2d'), k = Math.min(v.width, v.height), y = (v.height - k) * 0.42; snap = null; g.drawImage(v, (v.width - k) / 2, y, k, k, 0, 0, 300, 300); save.photos.push(s.id); write(); const n = save.photos.length; pic.lastChild.textContent = `${s.name[0].toUpperCase()}${s.name.slice(1)}, ${n} of 6`; pic.hidden = false; pic.classList.remove('show'); void pic.offsetWidth; pic.classList.add('show'); flash = 3.4;
      S.hiss({ len: 0.05, vol: 0.4, f: 3200, type: 'highpass' }); S.hiss({ t: 0.09, len: 0.07, vol: 0.3, f: 2200, type: 'highpass' }); redraw(); if (n >= 6) finish('photos', 'Ida has all her postcards.');
    }

    // ---------- the list ----------
    const pop = $('quests'); let rows = [], tick = 0, slow = 0, saw = 0;
    const target = q => { const m = t.mine, near = l => l.reduce((a, b) => hyp(b[0] - m.x, b[1] - m.z) < hyp(a[0] - m.x, a[1] - m.z) ? b : a); if (state(q) === 'on') { if (q.id === 'photos') { const s = SHOTS.filter(s => !save.photos.includes(s.id)); return s.length ? near(s.map(s => s.at)) : [3.6, 13.3]; } if (q.id === 'stars') return near(Land.STARS.filter((s, i) => !(land.found >> i & 1))); if (q.id === 'tables') return [9.6, -22.8]; if (q.id === 'fish') return [58, -43.8]; } const c = who(q.who); return [c.x, c.z]; };
    function follow(id) { save.follow = id; write(); redraw(); }
    const show = () => { if (pop.hidden) t.menu('quests'); };
    function draw() {
      const got = LIST.filter(q => done(q.id)).length; pop.textContent = ''; rows = []; const h = el('h2', '', 'Quests'); h.append(el('span', '', `${got} of ${LIST.length} done`)); pop.append(h, el('p', '', 'Each one gives you levels, once. Follow one and the arrow shows you the way.')); const rank = { on: 0, new: 1, locked: 2, done: 3 };
      for (const q of LIST.map((q, i) => [q, rank[state(q)] * 100 + i]).sort((a, b) => a[1] - b[1]).map(a => a[0])) {
        const st = state(q), c = who(q.who), r = el('div', st), n = q.goal ? Math.min(count(q), q.goal) : 0, top = el('header'); top.append(el('b', '', q.name), el('em', '', st === 'done' ? `Done, ${gain(q)}` : gain(q))); r.append(top, el('span', '', q.what)); const foot = el('footer'), way = el('i'), info = el('small'); foot.append(way, info); r.append(foot); way.hidden = st === 'done';
        if (q.goal && st !== 'done') { const s = el('span', 'count'); for (let i = 0; i < q.goal; i++) s.append(el('i', i < n ? 'got' : '')); s.append(`${n} of ${q.goal}`); r.insertBefore(s, foot); }
        const text = st === 'done' ? `${c.o.name}, ${c.where.toLowerCase()}` : st === 'locked' ? locked(q) : `${q.hard}. ${c.o.name}, ${c.where.toLowerCase()}`, need = st === 'locked' && q.need; rows.push({ q, way, info, text, st });
        if (q.dark && st === 'new') r.insertBefore(el('small', 'dark', night() ? 'It is dark now' : `It gets dark in ${dark()}`), foot); if (q.rod && st !== 'done' && !t.hasRod()) r.insertBefore(el('small', 'dark', 'Gil gives you the rod for it at level 5'), foot);
        if (st !== 'done' && !(st === 'locked' && !need)) { const on = save.follow === q.id, b = el('button', on ? 'on' : '', on ? 'Following' : 'Follow'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `Follow ${need ? by(need).name : q.name}`); b.onclick = () => { follow(on ? '' : need || q.id); if (!on) { t.menu(); $('view').focus(); } }; foot.append(b); } pop.append(r);
      }
      point();
    }
    function redraw() { if (!pop.hidden) draw(); mark(); }
    const turn = (x, z) => { const m = t.mine, dx = x - m.x, dz = z - m.z, y = t.yaw; return Math.atan2(dx * Math.cos(y) - dz * Math.sin(y), -dx * Math.sin(y) - dz * Math.cos(y)); };
    function point() { if (!t.mine) return; for (const r of rows) { if (r.st === 'done') { r.info.textContent = r.text; continue; } const [x, z] = target(r.st === 'locked' && r.q.need ? by(r.q.need) : r.q), d = `${r.text}, ${Math.round(hyp(x - t.mine.x, z - t.mine.z))} m`; if (r.info.textContent !== d) r.info.textContent = d; r.way.style.transform = `rotate(${turn(x, z)}rad)`; } }
    document.querySelector('[data-open=quests]').addEventListener('click', () => { if (!pop.hidden) draw(); });

    // ---------- keeping an eye on things ----------
    const face = new T.SpriteMaterial({ map: t.mark.material.map, transparent: true, fog: false });
    function mark() { for (const c of cast) c.want = LIST.some(q => q.who === c.id && offers(q)); }
    function check() { // what the save already proves counts by itself
      for (const q of LIST) if (q.goal && !done(q.id) && count(q) >= q.goal) finish(q.id, q.id === 'fish' ? 'Gil is impressed. He will not say so.' : q.id === 'stars' ? 'Sol calls it science.' : q.id === 'tables' ? 'The robots want a word with you.' : ''); mark();
    }
    function update(dt) {
      const m = t.mine; if (!m) return; saw += dt;
      if (cur) {
        if (wait > 0) { const n = Math.ceil(wait / 0.8), was = big.textContent; wait -= dt; if (was !== String(n) && wait > 0) { big.textContent = n; S.tone(64, { len: 0.12 }); big.classList.remove('show'); void big.offsetWidth; big.classList.add('show'); } if (wait <= 0) { big.hidden = true; S.tone(76, { len: 0.4 }); } }
        else { game.update(dt); if (ended) over(); }
        if (cur && (tick -= dt) <= 0) { tick = 0.08; goalE.hidden = !goal; if (goal) { goalE.firstChild.style.transform = `rotate(${turn(...goal)}rad)`; const d = `${Math.round(hyp(goal[0] - m.x, goal[1] - m.z))} m`; if (goalE.lastChild.textContent !== d) goalE.lastChild.textContent = d; } }
      }
      if (after > 0 && (after -= dt) <= 0 && result) { const f = result; result = null; if (!cur && !t.talking()) f(); }
      if (upT > 0) { if ((upT -= dt) <= 0) { up.hidden = true; document.body.classList.remove('levelled'); } } else if (ups.length && !cur && saw > 2.5 && flash < 0.4) celebrate(); if (flash > 0 && (flash -= dt) <= 0) pic.hidden = true;
      if (talker && t.talking() && hyp(m.x - talker.x, m.z - talker.z) > 0.6 && hyp(m.x - (talker.c.x ?? talker.x), m.z - (talker.c.z ?? talker.z)) > talker.far) { talker = null; t.hush(); }
      if (!cur && hyp(m.x + 86, m.z - 31) < 24) { G.pigeons.stage(); G.pigeons.idle(dt); }
      for (const c of cast) if (c.own && !c.o.hide) { const d = hyp(m.x - c.x, m.z - c.z), close = d < 5.5; c.o.tr = close ? Math.atan2(c.x - m.x, c.z - m.z) : c.face; if (close !== c.met) { c.met = close; if (close) { people.pose(c.o, 1); c.wave = 2.2; } } if (c.o.a === 1 && (c.wave -= dt) <= 0) people.pose(c.o, 0); }
      if ((slow -= dt) > 0) return; slow = 0.25;
      for (const c of cast) if (c.own) c.o.hide = hyp(m.x - c.x, m.z - c.z) > (coarse ? 75 : 110); if (hyp(m.x - 9, m.z - 95) < 50) G.buckets.stage(); const s = here(); if (s !== shot) { shot = s; shotB.hidden = !s; if (s) $('hint').textContent = ''; } if (!pop.hidden) point();
      if (saw > 2.2 && !cur && (turnN = (turnN + 1) % 8) === 0) check();
    }
    let turnN = 6;
    function marks(clock) { // the ! over their heads, drawn from where the camera is
      const m = t.mine, eye = t.world.cam.position; for (const c of cast) { if (!c.own && c.id !== 'juno') continue; const on = !!m && !cur && c.want && hyp(m.x - c.x, m.z - c.z) < 90; if (!on && !c.mark) continue; if (!c.mark) { c.mark = new T.Sprite(face); c.mark.renderOrder = 5; t.world.scene.add(c.mark); } c.mark.visible = on; if (!on) continue; const k = clamp(eye.distanceTo(c.mark.position) / 14, 0.8, 2.4); c.mark.position.set(c.x, (c.o.gy || 0) + (c.o.lift || 0) + 2.75 + k * 0.35 + Math.abs(Math.sin(clock * 3 + c.x)) * 0.18, c.z); c.mark.scale.set(0.62 * k, 0.83 * k, 1); }
    }
    mark(); let near = null; const wanting = () => cast.filter(c => c.want);
    return {
      talk, more: again, update, marks, begin, stop: leave, games: G, get save() { return save; }, get on() { return !!cur; }, get still() { return !!cur && (wait > 0 || !!game.still); }, get fast() { return !!cur && !!game.fast; }, get lent() { return lent; }, get quiet() { return !!cur && cur.id === 'echo'; }, get hour() { return cur ? game.hour : undefined; }, get current() { return cur && cur.id; }, get waiting() { return wait > 0; },
      near(x, z) { if (cur) return null; near = null; let bd = 1e9; for (const c of cast) { if (!c.own && c.id !== 'juno') continue; const d = hyp(x - c.x, z - c.z); if (d < c.reach && d < bd) { bd = d; near = c.spot; } } return near; },
      wants: id => who(id).want, get view() { return !!cur && !!game.camera; }, camera(tp, tl, W, H) { game.camera(tp, tl, W, H); }, drawn() { if (snap) develop(); },
      // Keys and taps: true when the quest has used it, and the town leaves it alone
      down(e, walking) { if (e.code === 'KeyP' && !e.repeat && shot && !cur) { click(); return true; } if (!cur) return false; if (e.code === 'Escape') { if (!e.repeat) leave(); return true; } if (e.code === 'KeyM') return false; if (wait <= 0 && game.key && (!e.repeat || !game.camera) && !(e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) && game.key(e.code, true)) { e.preventDefault(); return true; } return game.still || !(walking || (game.board && e.code === 'Space')); },
      release(e) { if (cur && game.key && game.still && /^(Arrow|Key)/.test(e.code)) game.key(e.code, false); },
      tap(kind, e) { if (!cur || !game.still) return false; if (wait <= 0 && game[kind]) game[kind](e); return true; },
      won(kind) { if (done('tables') || !/^[a-z]{2,12}$/.test(kind) || save.tables.includes(kind)) return; save.tables.push(kind); write(); redraw(); const n = save.tables.length; if (n < 3) t.hint(`${n} of 3 different table games won for Edda`, 5); },
      guide() { const q = by(save.follow); return q && !done(q.id) ? [q.id === 'photos' && save.on.photos ? 'Take a picture here' : q.name, null, () => target(q)] : null; }, unfollow() { follow(''); }, count: () => LIST.filter(q => done(q.id)).length,
      first() { const m = t.mine, l = wanting(), c = l.length ? l.reduce((a, b) => hyp(b.x - m.x, b.z - m.z) < hyp(a.x - m.x, a.z - m.z) ? b : a) : who('ida'); return [c.x, c.z]; },
      row() { const r = el('div', 'quests'), all = Object.values(WORTH).reduce((a, b) => a + b, 0), n = levels.quests(), s = el('span', 'steps'); for (let i = 0; i < all; i++) { const k = el('i'); if (i < n) k.style.background = '#ffb52e'; s.append(k); } s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${n} of ${all} levels`); r.append(el('b', '', 'Quests'), s, el('small', '', `${LIST.filter(q => done(q.id)).length} of ${LIST.length} done, ${n} of ${all} levels`)); return r; }
    };
  }
  return { make, LIST, FOLK, SHOTS };
})();
