/* All sound is synthesised here: no audio files to license or load. */
const Sound = (() => {
  let ctx, master, wind, windF, carve, rumble, music, muted = false, next = 0, step = 0;
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);

  function start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), b = buf.getChannelData(0);
    for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
    const layer = (type, f, q) => {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = buf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
      const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = Math.max(900, f * 1.2);
      s.connect(soft); soft.connect(fl); fl.connect(g); g.connect(master); s.start(0, Math.random() * 2); return [g, fl];
    };
    [wind, windF] = layer('bandpass', 500, 0.7); [carve] = layer('bandpass', 1300, 0.6); [rumble] = layer('lowpass', 95, 1.2);
    music = ctx.createGain(); music.gain.value = 0; music.connect(master);
    next = ctx.currentTime + 0.1;
  }
  function tone(f, t, len, vol, type = 'triangle', out = master, slide = 0) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  const CHORDS = [[50, 57, 62, 66, 69], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64]], ARP = [0, 2, 3, 4, 3, 2, 4, 3];

  function update(s) {
    if (!ctx) return;
    const t = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.09);
    const v = Math.min(1, s.speed / 34);
    // Wind, snow and the avalanche stay far below the music: at full strength they are just static.
    set(wind.gain, s.active ? 0.004 + v * v * 0.031 : 0.004); set(windF.frequency, 300 + v * 1000);
    set(carve.gain, s.active && s.grounded ? 0.002 + s.edge * v * 0.02 : 0);
    set(rumble.gain, s.active ? 0.3 * Math.pow(Math.max(0, 1 - s.gap / 95), 1.5) : 0.01);
    set(music.gain, s.active ? 0.5 : 0.18);
    // Schedule a little ahead so the tune stays steady when frames drop.
    if (next < t) next = t + 0.05;
    const beat = 60 / 122 / 2;
    while (next < t + 0.18) {
      const c = CHORDS[Math.floor(step / 16) % 4], q = step % 8;
      tone(NOTE(c[ARP[q]] + 12), next, 0.26, 0.09, 'triangle', music);
      if (q % 4 === 0) tone(NOTE(c[0] - 12), next, 0.42, 0.2, 'triangle', music);
      if (s.active && q % 4 === 0) tone(135, next, 0.13, 0.3, 'sine', music, 45);
      if (s.active && s.mult >= 3 && q % 2 === 1) tone(NOTE(c[(q + 1) % 5] + 24), next, 0.12, 0.05, 'square', music);
      step++; next += beat;
    }
  }
  const at = () => ctx ? ctx.currentTime : 0;
  const PENTA = [74, 76, 78, 81, 83, 86, 88, 90, 93];
  return {
    note(n, { t = 0, len = 0.25, vol = 0.18, type = 'triangle' } = {}) { if (ctx) tone(NOTE(n), ctx.currentTime + t, len, vol, type); },
    start, update,
    gate(m) { const n = PENTA[Math.min(m, 8)]; tone(NOTE(n), at(), 0.3, 0.22); tone(NOTE(n + 7), at() + 0.07, 0.4, 0.18); },
    miss() { tone(210, at(), 0.25, 0.14, 'sawtooth', master, 120); },
    jump() { tone(230, at(), 0.2, 0.15, 'sine', master, 520); },
    land() { tone(110, at(), 0.16, 0.4, 'sine', master, 45); },
    trick() { [0, 4, 7, 12].forEach((n, i) => tone(NOTE(74 + n), at() + i * 0.06, 0.35, 0.17)); },
    near() { tone(900, at(), 0.12, 0.08, 'sine', master, 1500); },
    crash() { tone(150, at(), 0.4, 0.6, 'sine', master, 34); tone(90, at(), 0.22, 0.25, 'square', master, 40); },
    over() { [62, 57, 54, 50].forEach((n, i) => tone(NOTE(n), at() + i * 0.17, 0.7, 0.22)); },
    mute(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.03); },
    sleep() { if (ctx) ctx.suspend(); }, wake() { if (ctx) ctx.resume(); }
  };
})();
