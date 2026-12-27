/* The front page: pick a game, set your name, see the combined scoreboard. */
(() => {
  const { GAMES, GUESTS, me, store, el, setName, top, fill } = Arcade, $ = id => document.getElementById(id);
  const PITCH = { ski: 'Outrun the avalanche', skate: 'Beat the clock downhill', moto: 'Never be last', surf: 'Stay ahead of the curl', climb: 'Leap clear of the storm', drive: 'Slide before the fuel runs out', kayak: 'Ride the falls without sinking', wing: 'Fly as low as you dare' };

  function bestLine(id, best) {
    const e = el('span', 'best'), m = Arcade.medal(id, best);
    if (store.get('beat.' + id, false)) e.append(el('span', 'medal beaten', 'Beaten')); if (m.won) e.append(el('span', 'medal ' + m.won.toLowerCase(), m.won)); const n = Arcade.levels.of(id); if (n) e.append(el('span', 'medal rank', `${n} ${n === 1 ? 'level' : 'levels'}`));
    const kept = Arcade.runs.get(id); if (kept) e.append(el('span', 'medal kept', `Keep going, stage ${Arcade.runs.stage(kept)}`));
    e.append(el('span', '', best ? `Your best: ${best.toLocaleString()}` : `${m.next} at ${m.at.toLocaleString()}`)); return e;
  }
  for (const id in GAMES) {
    const g = GAMES[id], a = el('a', 'card'), best = store.get('best.' + id, 0), art = el('span', 'art'), text = el('span', 'text');
    a.href = g.page; a.style.setProperty('--c', g.color); a.style.setProperty('--i', g.ink); art.style.backgroundImage = `url(img/${id}.webp)`;
    text.append(el('small', '', g.sport), el('strong', '', g.name), el('span', 'pitch', PITCH[id]), bestLine(id, best));
    a.append(art, text); $('games').append(a);
  }

  // Guests get a wide card that plays a clip of the game
  for (const id in GUESTS) {
    const g = GUESTS[id], a = el('a', 'card wide'), v = el('video', 'art'), text = el('span', 'text'); a.href = g.page; a.style.setProperty('--c', g.color); a.style.setProperty('--i', g.ink);
    Object.assign(v, { poster: `img/${id}.webp`, muted: true, loop: true, playsInline: true, preload: 'none', src: g.clip }); v.setAttribute('aria-hidden', 'true');
    text.append(el('small', '', g.sport), el('strong', '', g.name), el('span', 'pitch', g.pitch)); a.append(v, text); $('games').append(a);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.3 }).observe(v);
  }

  // Arrow keys move between games, which sit in rows of four on a wide screen
  $('games').addEventListener('keydown', e => {
    const all = [...$('games').children], i = all.indexOf(document.activeElement), step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key];
    if (i >= 0 && step && (Math.abs(step) === 1 || all[i + step])) { e.preventDefault(); all[(i + step + all.length) % all.length].focus(); }
  });

  const field = $('name'), rank = Arcade.levels.all(); field.value = me.name; $('level').hidden = rank.level < 2; $('level').textContent = `Level ${rank.level}`;
  function named() { $('rider').classList.toggle('set', !!me.name); $('save').textContent = me.name ? 'Change' : 'Save'; }
  $('rider').addEventListener('submit', e => {
    e.preventDefault();
    if (!setName(field.value)) { $('namehelp').textContent = 'Type a nickname first, using letters or numbers.'; field.focus(); return; }
    field.value = me.name; $('namehelp').textContent = `Riding as ${me.name}. Your next scores will use this name.`; field.blur(); named();
  });
  // Keep a typed name even if Save was not pressed before choosing a game
  $('games').addEventListener('click', () => setName(field.value)); named();

  // Says how many people are in town when there is a live one
  if (Arcade.SERVER) fetch(Arcade.SERVER.replace(/^ws/, 'http') + '/status').then(r => r.ok ? r.json() : null).then(s => { if (!s) return; $('town').lastElementChild.textContent = s.people ? `${s.people} ${s.people === 1 ? 'person is' : 'people are'} there now` : 'Meet people and watch live runs'; }).catch(() => {});

  let shown = 'all';
  for (const id of ['all', ...Object.keys(GAMES), 'overall']) {
    const b = el('button', '', id === 'all' ? 'All games' : id === 'overall' ? 'Overall' : GAMES[id].name); b.type = 'button'; b.dataset.game = id; b.onclick = () => show(id); $('filter').append(b);
  }
  async function show(id) {
    shown = id; for (const b of $('filter').children) b.setAttribute('aria-pressed', b.dataset.game === id);
    $('status').textContent = $('board').rows.length ? '' : 'Loading scores';
    const r = await top(id, 50); if (shown !== id) return;
    fill($('board'), r.scores, { full: true }); $('board').hidden = !r.scores.length;
    $('status').textContent = !r.shared ? 'The shared scoreboard could not be reached. These are the scores from this device.' : r.scores.length ? (id === 'overall' ? 'Each rider\'s best score in every game, added up.' : '') : !GAMES[id] ? 'No scores yet. Play a game to set the first one.' : `Nobody has a score in ${GAMES[id].name} yet. Play it to set the first one.`;
  }
  show('all'); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
