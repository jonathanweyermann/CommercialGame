/* Turns a real place from js/courses.js into an endless course with smooth height, bends and hillsides.
   d is metres travelled, o is metres to the side of the centre line. After the last metre the course carries on
   from the first one, mirrored left to right and lower down, so there is never an end to run into. */
const Course = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Smooth curve through the neighbourhood of four samples (uniform cubic B-spline) and its slope
  const W = t => { const u = 1 - t; return [u * u * u / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, t * t * t / 6]; };
  const S = t => { const u = 1 - t; return [-u * u / 2, (3 * t * t - 4 * t) / 2, (-3 * t * t + 2 * t + 1) / 2, t * t / 2]; };

  // Leaves out the samples from a up to b, for each [a, b], and joins the rest smoothly.
  function trim(data, cuts) {
    const keep = data.turn.map((_, i) => i).filter(i => i < data.y.length - 1 && !cuts.some(([a, b]) => i >= a && i < b)), y = [0]; for (const i of keep) y.push(y[y.length - 1] + data.y[i + 1] - data.y[i]);
    return { ...data, y, turn: keep.map(i => data.turn[i]), side: [...keep, keep[keep.length - 1]].map(i => data.side[i]) };
  }

  // grade(real, i): the slope to use for a real one, downhill positive. head: sharpest angle of the centre line, in radians.
  // gain: how strongly real turns bend it. leak: how fast it straightens again. tilt(o): steepest side slope allowed at o.
  // close: give the last stretch the extra slope needed to end as high as it began.
  function make(data, { grade = g => g, head = 0.4, gain = 1, leak = 0.9, tilt = () => 0.5, close = false, fade = 8 } = {}) {
    const n = data.y.length - 1, step = data.step, len = n * step, H = [0], C = [0], G = [];
    for (let i = 0; i < n; i++) G.push(grade((data.y[i] - data.y[i + 1]) / 10 / step, i));
    if (close) { const extra = G.reduce((a, b) => a + b, 0) / n; for (let i = 0; i < n; i++) G[i] -= extra; }
    const edge = i => clamp(Math.min(i, n - i) / fade, 0, 1);
    for (let i = 0, h = 0; i < n; i++) { h = h * leak + data.turn[i] / 1000 * gain; H.push(H[i] - G[i] * step); C.push(C[i] + Math.tan(head * Math.tanh(h / head) * edge(i)) * step); }
    const drop = -H[n], off = C[n]; for (let i = 0; i <= n; i++) C[i] -= off * i / n;
    // Side heights, with slopes that would be cliffs beside the course eased
    const at = data.sides, K = at.length, mid = at.indexOf(0), rows = data.side.map((r, i) => {
      const out = new Array(K).fill(0), e = edge(i);
      for (const s of [-1, 1]) for (let k = mid + s; k >= 0 && k < K; k += s) { const w = Math.abs(at[k] - at[k - s]), m = tilt((Math.abs(at[k]) + Math.abs(at[k - s])) / 2) * w; out[k] = out[k - s] + clamp((r[k] - r[k - s]) / 5 * e, -m, m); }
      return out;
    });
    const lap = j => Math.floor(j / n), hs = j => { const l = lap(j); return H[j - l * n] - drop * l; }, cs = j => { const l = lap(j); return (l & 1 ? -1 : 1) * C[j - l * n]; };
    const sum = (f, w, i) => w[0] * f(i - 1) + w[1] * f(i) + w[2] * f(i + 1) + w[3] * f(i + 2);
    const run = (f, w, s) => d => { const q = d / step, i = Math.floor(q); return sum(f, w(q - i), i) / s; };
    let rowD = NaN; const row = new Float64Array(K);
    function side(o, d) {
      if (d !== rowD) {
        rowD = d; row.fill(0); const q = d / step, i = Math.floor(q), w = W(q - i);
        for (let a = 0; a < 4; a++) { const j = i - 1 + a, l = lap(j), r = rows[j - l * n]; for (let k = 0; k < K; k++) row[k] += w[a] * (l & 1 ? r[K - 1 - k] : r[k]); }
      }
      if (o <= at[0]) return row[0]; if (o >= at[K - 1]) return row[K - 1];
      let k = 0; while (o > at[k + 1]) k++;
      const a = at[k], b = at[k + 1], w = b - a, t = (o - a) / w, s = (row[k + 1] - row[k]) / w, m0 = k ? (row[k + 1] - row[k - 1]) / (b - at[k - 1]) : s, m1 = k + 2 < K ? (row[k + 2] - row[k]) / (at[k + 2] - a) : s, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * row[k] + (t3 - 2 * t2 + t) * w * m0 + (3 * t2 - 2 * t3) * row[k + 1] + (t3 - t2) * w * m1;
    }
    const down = run(hs, S, step), bend = run(cs, S, step);
    return { len, drop, grades: G, y: run(hs, W, 1), grade: d => -down(d), centre: run(cs, W, 1), bend, curve: d => (bend(d + 3) - bend(d - 3)) / 6, side, at: d => ((d % len) + len) % len, lap: d => Math.floor(d / len) };
  }
  return { make, trim };
})();
