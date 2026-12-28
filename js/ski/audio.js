/* What skiing sounds like: which of the recorded sounds in js/sound.js goes with what. */
const Sound = (() => {
  const S = Sounds.make('ski'), PENTA = [74, 76, 78, 81, 83, 86, 88, 90, 93]; let was = 0, wait = 0;
  function update(s) {
    if (!S.on) return; const v = Math.min(1, s.speed / 34), snow = s.active && s.grounded, side = s.edge > 0.45 ? 1 : 0;
    S.set('wind', s.active ? 0.15 + v * v * 0.85 : 0.12, 300 + v * 1000); S.set('glide', snow ? 0.15 + v * 0.75 : 0, 600 + v * 700); S.set('carve', snow ? Math.min(1, s.edge * (0.3 + v)) : 0, 700 + v * 600);
    S.set('slide', s.active ? Math.pow(Math.max(0, 1 - s.gap / 95), 1.5) : 0.02);   // the avalanche behind you
    if (snow && side && !was && v > 0.25 && performance.now() > wait) { wait = performance.now() + 420; S.play('turn', { vol: 0.45 + v * 0.5 }); } was = side;
    S.update(s.active, (s.mult - 1) / 5 + (s.gap < 25 ? 0.4 : 0));
  }
  return {
    note: S.tone, start: S.start, update, mute: S.mute, sleep: S.sleep, wake: S.wake, get state() { return S.state; }, get ctx() { return S.ctx; },
    gate(m) { const n = PENTA[Math.min(m, 8)]; S.play('pole', { vol: 0.45 }); S.tone(n, { len: 0.3, vol: 0.2 }); S.tone(n + 7, { t: 0.07, len: 0.4, vol: 0.15 }); },
    miss() { S.play('pole', { vol: 0.8, rate: 0.85 }); }, jump() { S.play('jump'); }, land() { S.play('land'); },
    trick() { S.play('grab'); [0, 4, 7, 12].forEach((n, i) => S.tone(74 + n, { t: 0.05 + i * 0.07, len: 0.35, vol: 0.17 })); },
    near() { S.play('near', { pan: Math.random() < 0.5 ? -0.5 : 0.5 }); }, crash() { S.play('crash'); }, over() { S.play('over', { t: 0.3 }); }
  };
})();
