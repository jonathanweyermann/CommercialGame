/* S, E, N, D: one letter floats ahead at a time, in every game. Collect all four for points and a perk. */
const Letters = (() => {
  const T = THREE, WORD = 'SEND', STEP = 225, p = new T.Vector3();
  function face(ch) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#1d1438'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#ffd61f'; g.fillRect(16, 16, 224, 224); g.fillStyle = '#1d1438';
    g.font = 'italic 900 236px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 122, 142);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.MeshBasicMaterial({ map: t });
  }
  // every: scales the distance between letters. size: scales the letter and how close you must get. turn(o): which way the letter faces, when not straight back.
  // place(d): where the next letter goes. pos(o, out): its position now. me(G): the rider's feet. perk(G): the reward, returns its name.
  return (scene, { place, pos, me, perk, say, tone, every = 1, size = 1, turn }) => {
    const tile = new T.Mesh(new T.BoxGeometry(1.25, 1.35, 0.2), new T.MeshBasicMaterial()), got = [false, false, false, false]; let mats = null, cur = null, next = 0, told = false, warm = 0; tile.visible = false; tile.frustumCulled = false; tile.scale.setScalar(size); scene.add(tile);
    const show = () => { const e = document.getElementById('send'); got.forEach((v, i) => e.children[i].classList.toggle('on', v)); };
    return {
      get cur() { return cur; }, got,
      reset(d) { got.fill(false); cur = null; next = d + 150 * every; show(); if (!mats) mats = [...WORD].map(face); },
      step(G) {
        if (!cur) { if (G.d < next - 150) return; cur = place(next); cur.d = cur.d || next; cur.i = got.indexOf(false); if (!told && !Arcade.store.get('letters', false)) { told = true; Arcade.store.set('letters', true); say('Collect the letters S, E, N, D for a bonus', 'hint'); } }
        const q = me(G), away = cur.d - G.d; pos(cur, p);
        if (Math.abs(away) < 1.4 && Math.hypot(p.x - q.x, p.y - q.y - 0.9) < 1.75 * size) {
          got[cur.i] = true; next = cur.d + STEP * every * (0.85 + Math.random() * 0.3); cur = null; G.score += 250; tone(76 + got.filter(Boolean).length * 3, { vol: 0.2, len: 0.35 });
          if (got.every(Boolean)) { G.score += 3000; say(`Send it! +3,000`, 'big'); say(perk(G), 'time'); [0, 4, 7, 12, 16, 19].forEach((n, i) => tone(69 + n, { t: 0.1 + i * 0.07, len: 0.5, vol: 0.17 })); show(); got.fill(false); setTimeout(show, 1400); } else { say(`${WORD.slice(0, got.filter(Boolean).length)} +250`); show(); }
        } else if (away < -4) { next = cur.d + STEP * every * 0.6; cur = null; }
      },
      // For people watching: which letters are taken and where the next one floats
      pack: () => [got.map(Number), cur && Object.fromEntries(Object.entries(cur).filter(e => typeof e[1] === 'number').map(([k, v]) => [k, Math.round(v * 100) / 100]))],
      unpack(v) { const [g, c] = v, n = g.join(); if (n !== got.map(Number).join()) { g.slice(0, 4).forEach((x, i) => { got[i] = !!x; }); show(); } cur = c && c.i >= 0 && c.i < 4 && Number.isFinite(c.d) ? c : null; },
      draw(clock) {
        // Kept in the scene, out of sight, between letters so that nothing has to be prepared mid-run
        tile.visible = !!mats; if (!mats) return; if (!cur) { tile.material = mats[warm++ % 4]; tile.position.set(0, -500, 0); return; } tile.material = mats[cur.i]; pos(cur, tile.position); tile.position.y += Math.sin(clock * 3) * 0.12; tile.rotation.y = Math.sin(clock * 2.2) * 0.55 + (turn ? turn(cur) : 0);
      }
    };
  };
})();
