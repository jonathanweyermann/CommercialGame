/* Forma models in the page: decoding, instanced copies and jointed riders. Used by the ski, skate, moto and surf games.
   With js/models/pine.js (made by tools/models.mjs) on the page, Forge.geo('pine') is a normal three.js geometry with vertex colours. The files may land in any order, also after
   the scene has been built: a shape stays empty until its file is there, and then fills itself in. Whatever needs the real corners goes through when() or shape(). */
const Forge = (() => {
  const T = THREE, made = new Map(), missing = new Set();
  const bytes = (s, C) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) { let c = s.charCodeAt(i); if (c > 160) c -= 34; u[i] = c > 92 ? c - 36 : c - 35; } return new C(u.buffer); }; // the other way round is text() in tools/models.mjs
  const corners = s => { const b = bytes(s, Uint8Array), n = b.length / 2, I = new Uint16Array(n); for (let i = 0, top = 0; i < n; i++) { const d = b[i] + b[n + i] * 256; I[i] = top - d; if (!d) top++; } return I; };
  const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
  // The geometry of one model. Copies are shared, so clone() before changing one.
  function geo(name) {
    let g = made.get(name); if (g) return g; made.set(name, g = new T.BufferGeometry()); g.boundingSphere = new T.Sphere(); g.boundingBox = new T.Box3();
    const m = (globalThis.MODELS || {})[name]; if (m) fill(g, m); else missing.add(name); return g;
  }
  function fill(g, m) {
    const q = bytes(m.p, Uint16Array), P = new Float32Array(q.length), c = bytes(m.c, Uint8Array), C = new Float32Array(c.length);
    for (let i = 0; i < q.length; i++) P[i] = m.lo[i % 3] + q[i] / 65535 * m.size[i % 3];
    for (let i = 0; i < c.length; i++) C[i] = LIN[c[i]];
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(bytes(m.n, Int8Array), 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(corners(m.i), 1));
    if (m.k) g.setAttribute('kind', new T.BufferAttribute(bytes(m.k, Uint8Array), 1)); if (m.w) g.setAttribute('card', new T.BufferAttribute(bytes(m.w, Uint8Array), 2, true));
    g.computeBoundingSphere(); g.computeBoundingBox(); g.dispatchEvent({ type: 'filled' });
  }
  // Calls fn with the finished shape: now, or as soon as its file is there
  function when(name, fn) { const g = geo(name); if (missing.has(name)) g.addEventListener('filled', () => fn(g)); else fn(g); }
  // A changed copy: change() gets the copy to work on
  function shape(name, change) { const out = new T.BufferGeometry(); out.boundingSphere = new T.Sphere(); when(name, g => { change(out.copy(g)); out.dispatchEvent({ type: 'filled' }); }); return out; }
  // A file has landed. While the loading screen is up everything is filled in at once, later on a little at a time, so that no picture is dropped.
  let busy = 0;
  function land() {
    busy = 0; const t = performance.now(); for (const name of missing) { const m = (globalThis.MODELS || {})[name]; if (!m) continue; if (Load.over && performance.now() - t > 4) { busy = setTimeout(land, 30); return; } missing.delete(name); fill(made.get(name), m); }
  }
  Load.onfile(() => { if (!busy) land(); }); Load.all.then(() => { for (const name of missing) if (!(globalThis.MODELS || {})[name]) console.error('No model called ' + name); });
  // A copy's colour goes on the pure white parts only; a grey one lightens or darkens the whole copy.
  const solid = new T.MeshLambertMaterial({ vertexColors: true }), tinted = new Map(), dyed = new Map();
  solid.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `vColor=color;
      #ifdef USE_INSTANCING_COLOR
        vec3 ic=instanceColor.xyz; bool grey=max(ic.r,max(ic.g,ic.b))-min(ic.r,min(ic.g,ic.b))<.002, white=max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b))<.002; if(grey||white||max(ic.r,max(ic.g,ic.b))>2.) vColor*=ic;
      #endif`);
  };
  function dye(name, color) {
    const k = name + color; let g = dyed.get(k); if (g) return g; const c = new T.Color(color);
    dyed.set(k, g = shape(name, ({ attributes: { color: a } }) => { for (let i = 0; i < a.count; i++) { const v = a.getX(i); if (v === a.getY(i) && v === a.getZ(i)) a.setXYZ(i, v * c.r, v * c.g, v * c.b); } })); return g;
  }
  // A material that colours a whole model.
  const paint = color => { let m = tinted.get(color); if (!m) tinted.set(color, m = new T.MeshLambertMaterial({ vertexColors: true, color })); return m; };
  function mesh(name, color, parent) { const o = Real.leafy(new T.Mesh(color ? dye(name, color) : geo(name), solid)); o.castShadow = true; if (parent) parent.add(o); return o; }

  // Lighter copies of a shape for when it is far away. Corners that share a small cell and face the same way become one;
  // of the leafy plates only some are kept, and those grow to cover for the rest. With blend, corners in a cell become one whatever their colour or
  // direction, which takes away far more. That is for things so far away that a cell is a few dots on the screen.
  const lights = new WeakMap();
  function thin(g, cell, keep, blend = false) {
    const P = g.attributes.position, N = g.attributes.normal, K = g.attributes.kind, W = g.attributes.card, I = g.index ? g.index.array : Uint32Array.from({ length: P.count }, (_, i) => i), n = P.count, spot = new Int32Array(n), seen = new Map(), sum = [], used = [];
    const leaf = i => K && K.getX(i) > 15, up = new Int32Array(n).map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < n; i++) { const l = leaf(i), x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = l ? `${x},${y},${z}` : `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)},${blend ? '' : `${N.getX(i) > 0 ? 1 : 0}${N.getY(i) > 0 ? 1 : 0}${N.getZ(i) > 0 ? 1 : 0}`}k${K ? K.getX(i) : 0}`;
      let q = seen.get(k); if (q === undefined) { seen.set(k, q = sum.length); sum.push([0, 0, 0, 0]); used.push(i); } const s = sum[q]; s[0] += x; s[1] += y; s[2] += z; s[3]++; spot[i] = q; if (l && used[q] !== i) up[root(i)] = root(used[q]); }
    for (let t = 0; t < I.length; t += 3) if (leaf(I[t])) { up[root(I[t])] = root(I[t + 1]); up[root(I[t + 2])] = root(I[t + 1]); }
    const plates = new Map(), grow = Math.min(1.7, Math.sqrt(1 / keep)); for (let i = 0; i < n; i++) if (leaf(i)) { const r = root(i); let q = plates.get(r); if (!q) plates.set(r, q = { on: Math.floor((plates.size + 1) * keep) > Math.floor(plates.size * keep), c: [0, 0, 0], n: 0 }); q.c[0] += P.getX(i); q.c[1] += P.getY(i); q.c[2] += P.getZ(i); q.n++; }
    const at = new Map(), list = [], idx = [], corner = i => { const l = leaf(i), k = l ? i : 'c' + spot[i] + (blend ? '' : ',' + g.attributes.color.getX(i).toFixed(2)); let q = at.get(k); if (q === undefined) { at.set(k, q = list.length); list.push(i); } return q; };
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (leaf(a) ? !plates.get(root(a)).on : spot[a] === spot[b] || spot[b] === spot[c] || spot[a] === spot[c]) continue; idx.push(corner(a), corner(b), corner(c)); }
    const o = new T.BufferGeometry(), pos = new Float32Array(list.length * 3); list.forEach((i, q) => { if (leaf(i)) { const p = plates.get(root(i)); for (let k = 0; k < 3; k++) { const m = p.c[k] / p.n; pos[q * 3 + k] = m + (P.array[i * 3 + k] - m) * grow; } } else { const m = sum[spot[i]]; for (let k = 0; k < 3; k++) pos[q * 3 + k] = m[k] / m[3]; } });
    for (const k in g.attributes) { const a = g.attributes[k]; if (k === 'position') { o.setAttribute(k, new T.BufferAttribute(pos, 3)); continue; } const v = new a.array.constructor(list.length * a.itemSize); list.forEach((i, q) => { for (let c = 0; c < a.itemSize; c++) v[q * a.itemSize + c] = a.array[i * a.itemSize + c]; }); o.setAttribute(k, new T.BufferAttribute(v, a.itemSize, a.normalized)); }
    if (blend) for (const [k, unit] of [['normal', true], ['color', false]]) { // the average of everything that went into the corner
      const a = g.attributes[k], to = o.attributes[k], mix = new Float32Array(sum.length * 3); if (!a || !to) continue; for (let i = 0; i < n; i++) if (!leaf(i)) for (let c = 0; c < 3; c++) mix[spot[i] * 3 + c] += a.getComponent(i, c);
      list.forEach((i, q) => { if (leaf(i)) return; const s = spot[i] * 3, l = unit ? Math.hypot(mix[s], mix[s + 1], mix[s + 2]) : sum[spot[i]][3]; if (l > 0.05) for (let c = 0; c < 3; c++) to.setComponent(q, c, mix[s + c] / l); });
    }
    o.setIndex(idx); o.boundingSphere = g.boundingSphere; o.boundingBox = g.boundingBox; return o;
  }
  const STEPS = [null, [0.055, 0.6], [0.12, 0.34], [0.19, 0.16, true], [0.36, 0.08, true]];
  function levels(g) { let l = lights.get(g); if (!l) { if (!g.boundingSphere) g.computeBoundingSphere(); lights.set(g, l = { r: g.boundingSphere.radius, all: [g], many: (g.index ? g.index.count : g.attributes.position.count) / 3 > 120 }); } return l; }
  // Picks the copy that suits how big each group looks from the camera. Call it now and then. Most copies are made ahead of time, in the moments when the
  // browser has nothing to do. One that is needed before that is made here, a few milliseconds' worth at a time; until it is there the closest finer one will do.
  const groups = [], mid = new T.Vector3(), later = [], build = (l, k) => l.all[k] || (l.all[k] = thin(l.all[0], l.r * STEPS[k][0], ...STEPS[k].slice(1)));
  let idling = false;
  function ahead(l) { if (l.ahead || !window.requestIdleCallback) return; l.ahead = true; for (const k of [3, 4, 2, 1]) later.push([l, k]); if (!idling) { idling = true; requestIdleCallback(spare); } }
  function spare(time) { while (later.length && time.timeRemaining() > 7) build(...later.shift()); if (later.length) requestIdleCallback(spare); else idling = false; }
  function level(cam) {
    const until = performance.now() + 3; let first = true;
    for (const m of groups) {
      if (!m.visible || !m.count || !m.boundingSphere) continue; const l = m.userData.light, { r, all } = l; mid.copy(m.boundingSphere.center).applyMatrix4(m.matrixWorld); ahead(l);
      const q = r / Math.max(0.1, mid.distanceTo(cam.position) - m.boundingSphere.radius); let k = q > 0.17 ? 0 : q > 0.06 ? 1 : q > 0.022 ? 2 : q > 0.0085 ? 3 : 4;
      if (!all[k]) { if (first || performance.now() < until) { first = false; build(l, k); } else while (!all[k]) k--; } if (m.geometry !== all[k]) m.geometry = all[k];
    }
  }

  // A group holds everything along a stretch of the course, so part of it is nearly always beside or behind the camera. only(cam) leaves those out of the
  // next picture and gives back the function that puts them back. Nothing else notices: the group's own list stays as it is, and a shorter one is lent to it.
  // What is out of view but throws its shadow into view stays in. Every group made by props() here and in kit.js is told to follow().
  const packs = [], view = new T.Frustum(), clip = new T.Matrix4(), one = new T.Matrix4(), mark = new T.Vector3(), SLACK = 8;
  function follow(m) { packs.push(m.userData.pack = { m, n: 0, stale: true, at: null, all: null, x: 0, y: 0, z: 0, cur: null, k: 0, mat: null, tint: null, own: null, ownTint: null, was: 0 }); }
  function measure(p) { // where everything in the group is, in the world
    const { m } = p, g = m.geometry; m.updateWorldMatrix(true, false); if (!g.boundingSphere) g.computeBoundingSphere(); if (!p.at) { p.at = new Float32Array(m.instanceMatrix.count * 4); p.cur = new Uint8Array(m.instanceMatrix.count); }
    p.n = m.count; for (let i = 0; i < p.n; i++) { m.getMatrixAt(i, one); one.premultiply(m.matrixWorld); mark.copy(g.boundingSphere.center).applyMatrix4(one); const q = i * 4; p.at[q] = mark.x; p.at[q + 1] = mark.y; p.at[q + 2] = mark.z; p.at[q + 3] = g.boundingSphere.radius * one.getMaxScaleOnAxis(); }
  }
  function only(cam, sun = null) {
    cam.updateMatrixWorld(); view.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const F = view.planes, eye = cam.position, lent = [], hidden = [];
    for (const p of packs) {
      const { m } = p, up = m.parent; if (!m.visible || !m.count || !m.frustumCulled || !up || !up.visible || !m.geometry.attributes.position) continue;
      if (p.stale || p.n !== m.count || p.x !== up.position.x || p.y !== up.position.y || p.z !== up.position.z) { measure(p); p.x = up.position.x; p.y = up.position.y; p.z = up.position.z; p.k = -1; p.stale = false; }
      const { at, n, cur } = p; let keep = 0, miss = p.k < 0;
      for (let i = 0; i < n; i++) {
        const q = i * 4, x = at[q], y = at[q + 1], z = at[q + 2], r = at[q + 3], cast = sun && m.castShadow && Math.abs(x - eye.x) + Math.abs(z - eye.z) < 190 ? Math.min(60, 4 * r / Math.max(0.25, sun.y)) : 0; let v = 1e9;
        for (let k = 0; k < 6 && v > -r - SLACK; k++) { if (k === 4) continue; const { normal: a, constant } = F[k], u = a.x * x + a.y * y + a.z * z + constant; v = Math.min(v, cast ? Math.max(u, u - cast * (a.x * sun.x + a.y * sun.y + a.z * sun.z)) : u); }   // 4 is the far end
        const near = v > -r - SLACK ? 2 : 0; if (near) keep++; if (v > -r - 1 && !(cur[i] & 1)) miss = true; cur[i] = cur[i] & 1 | near;
      }
      if (!keep) { m.visible = false; hidden.push(m); continue; }
      if (keep > n * 0.88) continue;
      if (miss || p.k > keep * 1.25 + 3) { // the list is made a little wider than the view, so that it can stay for a while
        if (!p.mat) { p.mat = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.array.length), 16).setUsage(T.DynamicDrawUsage); p.tint = m.instanceColor && new T.InstancedBufferAttribute(new Float32Array(m.instanceColor.array.length), 3).setUsage(T.DynamicDrawUsage); }
        const A = m.instanceMatrix.array, C = m.instanceColor && m.instanceColor.array; let k = 0; for (let i = 0; i < n; i++) { cur[i] = cur[i] >> 1; if (!cur[i]) continue; for (let c = 0; c < 16; c++) p.mat.array[k * 16 + c] = A[i * 16 + c]; if (C) for (let c = 0; c < 3; c++) p.tint.array[k * 3 + c] = C[i * 3 + c]; k++; }
        p.k = k; for (const [a, s] of [[p.mat, 16], [p.tint, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, k * s); a.needsUpdate = true; }
      }
      p.own = m.instanceMatrix; p.ownTint = m.instanceColor; p.was = m.count; m.instanceMatrix = p.mat; if (p.tint) m.instanceColor = p.tint; m.count = p.k; lent.push(p);
    }
    return () => { for (const m of hidden) m.visible = true; for (const p of lent) { p.m.instanceMatrix = p.own; p.m.instanceColor = p.ownTint; p.m.count = p.was; } };
  }

  // Many copies of one model: clear(), put(...) for each, done(). Whole groups are skipped when out of view.
  const dummy = new T.Object3D(), tint = new T.Color();
  function props(g, mat, max, shadow = true) {
    const m = new T.InstancedMesh(typeof g === 'string' ? geo(g) : g, mat || solid, max); m.castShadow = shadow; m.count = 0; m.visible = false; m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    follow(m); Real.leafy(m); if (typeof g === 'string') when(g, () => { m.userData.light = levels(m.geometry); if (m.userData.light.many) groups.push(m); if (m.count) m.computeBoundingSphere(); m.userData.pack.stale = true; });
    return {
      mesh: m, clear() { m.count = 0; },
      put(x, y, z, ry = 0, s = 1, color = '#fff', rx = 0, rz = 0) {
        if (m.count >= max) return; const q = Array.isArray(s) ? s : [s, s, s];
        dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz, 'YXZ'); dummy.scale.set(...q); dummy.updateMatrix(); m.setMatrixAt(m.count, dummy.matrix); m.setColorAt(m.count, color.isColor ? color : tint.set(color)); m.count++;
      },
      done() { m.userData.pack.stale = true; m.userData.done = (m.userData.done || 0) + 1; if (m.userData.wide) m.userData.wide.stop(); m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; if (m.count) m.computeBoundingSphere(); }
    };
  }

  // For a wide place like the town, where every group reaches from one end to the other. Takes the groups that never move, keeps only what is in view
  // or close enough to throw a shadow into it, and draws what looks small with a lighter copy. Call the function it gives back every frame.
  function spread(scene, small = 0.004, sun = null) {
    const sets = [], M = new T.Matrix4(), P = new T.Matrix4(), c = new T.Vector3(), planes = new T.Frustum(), was = new T.Vector3(1e9, 0, 0), turned = new T.Quaternion(); scene.updateMatrixWorld();
    const join = m => {
      if (!m.isInstancedMesh || m.count < 2 || m.userData.done !== 1 || !m.frustumCulled || !m.visible || m.parent !== scene || !m.matrixWorld.equals(P.identity())) return; m.matrixAutoUpdate = false;   // these never move as a whole
      const g = m.geometry, n = m.count, at = new Float32Array(n * 4); if (!g.boundingSphere) g.computeBoundingSphere(); for (let i = 0; i < n; i++) { m.getMatrixAt(i, M); c.copy(g.boundingSphere.center).applyMatrix4(M); at.set([c.x, c.y, c.z, g.boundingSphere.radius * M.getMaxScaleOnAxis()], i * 4); }
      const s = { m, n, at, from: m.instanceMatrix.array.slice(0, n * 16), tint: m.instanceColor && m.instanceColor.array.slice(0, n * 3), far: null, light: !!m.userData.light && m.userData.light.many, key: 0, a: [], b: [], on: true };
      m.userData.wide = { set: s, stop() { s.on = false; m.userData.wide = null; m.frustumCulled = true; if (s.far) s.far.visible = false; } }; m.frustumCulled = false; sets.push(s); was.x = 1e9;
    };
    scene.traverse(m => { if (!m.isInstancedMesh || m.geometry.attributes.position) join(m); else m.geometry.addEventListener('filled', () => join(m)); });
    const copy = (s, m, list) => { const A = m.instanceMatrix.array, C = m.instanceColor && m.instanceColor.array; list.forEach((i, k) => { A.set(s.from.subarray(i * 16, i * 16 + 16), k * 16); if (C) C.set(s.tint.subarray(i * 3, i * 3 + 3), k * 3); }); m.count = list.length; m.visible = list.length > 0; m.instanceMatrix.needsUpdate = true; if (C) m.instanceColor.needsUpdate = true; };
    return cam => {
      for (const c of squares) c.visible = c.userData.big / Math.max(0.1, c.geometry.boundingSphere.center.distanceTo(cam.position) - c.geometry.boundingSphere.radius) > small;
      if (was.distanceToSquared(cam.position) < 0.5 && turned.angleTo(cam.quaternion) < 0.04) return; was.copy(cam.position); turned.copy(cam.quaternion); cam.updateMatrixWorld(); planes.setFromProjectionMatrix(P.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let left = 2;
      for (const s of sets) {
        if (!s.on) continue; const { at, a, b } = s; a.length = b.length = 0; let key = 7;
        for (let i = 0; i < s.n; i++) {
          const x = at[i * 4], y = at[i * 4 + 1], z = at[i * 4 + 2], r = at[i * 4 + 3], d = Math.hypot(x - was.x, y - was.y, z - was.z), q = r / Math.max(0.1, d); if (q < small) continue;
          if (d - r > 4) { // a little room, because this is not done again for every small turn; and what throws a shadow stays while the shadow may be in view
            const room = r + 1.5 + d * 0.06, cast = sun && s.m.castShadow && d < 130 ? Math.min(60, 4 * r / Math.max(0.25, sun.y)) : 0; let out = false; for (let k = 0; k < 4 && !out; k++) { const { normal: a, constant } = planes.planes[k], u = a.x * x + a.y * y + a.z * z + constant; out = (cast ? Math.max(u, u - cast * (a.x * sun.x + a.y * sun.y + a.z * sun.z)) : u) < -room; } if (out) continue; }
          const k = s.light && q < 0.09 ? 1 : 0; (k ? b : a).push(i); key = Math.imul(key, 31) + i * 2 + k + 1 | 0;
        }
        if (b.length && !s.far) { if (left-- > 0) { const { r, all } = s.m.userData.light, g = all.wide || (all.wide = thin(all[0], r * 0.075, 0.5)); s.far = new T.InstancedMesh(g, s.m.material, s.n); if (s.tint) s.far.instanceColor = new T.InstancedBufferAttribute(new Float32Array(s.n * 3), 3); s.far.frustumCulled = false; s.far.receiveShadow = s.m.receiveShadow; scene.add(s.far); } else { a.push(...b); b.length = 0; key = 0; was.x = 1e9; } }
        if (key === s.key && key) continue; s.key = key; copy(s, s.m, a); if (s.far) copy(s, s.far, b);
      }
    };
  }

  // A town has a hundred kinds of small things, a few of each, and every kind costs a drawing order of its own, twice with its shadow. join() puts the plain ones
  // that never move together into one shape per square of the map. Each corner remembers where it was in its own model, so wood and stone look the same as before.
  // Call it when all models are in. It works in small steps, and the things themselves go on being drawn until the squares are ready.
  const squares = [], joined = Real.as(new T.MeshLambertMaterial({ vertexColors: true }), { joined: true });
  function join(scene, side = 56, most = 1400, all = 9000) {
    if ([...missing].some(k => (globalThis.MODELS || {})[k])) { setTimeout(() => join(scene, side, most, all), 100); return; }   // some shapes are still being filled in
    const plan = new Map(), sets = [], M = new T.Matrix4(), I = new T.Matrix4(), c = new T.Vector3(), nm = new T.Matrix3(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), v = new T.Vector3();
    scene.traverse(m => {
      if (!m.isInstancedMesh || m.userData.done !== 1 || m.parent !== scene || !m.castShadow || !m.receiveShadow || (m.material !== solid && Object.getPrototypeOf(m.material) !== solid) || !m.matrixWorld.equals(I)) return;
      const w = m.userData.wide, g = m.geometry, n = w ? w.set.n : m.count, tris = g.index ? g.index.count / 3 : 0; if (!n || !tris || tris > most || tris * n > all || g.attributes.card || (!w && !m.visible)) return;
      const set = { m, g, from: w ? w.set.from : m.instanceMatrix.array.slice(0, n * 16), tint: w ? w.set.tint : m.instanceColor && m.instanceColor.array.slice(0, n * 3), parts: [], done: 1 }; sets.push(set);
      for (let i = 0; i < n; i++) { const k = Math.round(set.from[i * 16 + 12] / side) + ',' + Math.round(set.from[i * 16 + 14] / side); if (!plan.has(k)) plan.set(k, []); plan.get(k).push([set, i]); }
    });
    const plain = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 0.002;   // a colour goes on the grey and white parts only, as in the shader of `solid`
    const todo = [...plan.values()], build = list => {
      let nv = 0, ni = 0, big = 0; for (const [{ g }] of list) { nv += g.attributes.position.count; ni += g.index.count; }
      const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Float32Array(nv * 3), K = new Uint8Array(nv), O = new Float32Array(nv * 3), Q = new Int16Array(nv * 4), R = new Float32Array(nv * 2), X = new Uint32Array(ni), out = new T.BufferGeometry(), mesh = new T.Mesh(out, joined); let a = 0, x = 0;
      for (const [set, i] of list) {
        const { g, from, tint } = set, { position: gp, normal: gn, color: gc, kind: gk } = g.attributes, ix = g.index.array; M.fromArray(from, i * 16); M.decompose(p, q, s); nm.getNormalMatrix(M); const t = tint ? [tint[i * 3], tint[i * 3 + 1], tint[i * 3 + 2]] : [1, 1, 1], always = plain(...t) || Math.max(...t) > 2; big = Math.max(big, g.boundingSphere.radius * M.getMaxScaleOnAxis());
        for (let k = 0; k < gp.count; k++) {
          const j = a + k; v.fromBufferAttribute(gp, k); O[j * 3] = v.x * s.x; O[j * 3 + 1] = v.y * s.y; O[j * 3 + 2] = v.z * s.z; v.applyMatrix4(M); P[j * 3] = v.x; P[j * 3 + 1] = v.y; P[j * 3 + 2] = v.z;
          v.fromBufferAttribute(gn, k).applyMatrix3(nm).normalize(); N[j * 4] = Math.round(v.x * 127); N[j * 4 + 1] = Math.round(v.y * 127); N[j * 4 + 2] = Math.round(v.z * 127); const r = gc.getX(k), e = gc.getY(k), b = gc.getZ(k), on = always || plain(r, e, b); C[j * 3] = on ? r * t[0] : r; C[j * 3 + 1] = on ? e * t[1] : e; C[j * 3 + 2] = on ? b * t[2] : b;
          if (gk) K[j] = gk.array[k]; Q[j * 4] = Math.round(q.x * 32767); Q[j * 4 + 1] = Math.round(q.y * 32767); Q[j * 4 + 2] = Math.round(q.z * 32767); Q[j * 4 + 3] = Math.round(q.w * 32767); R[j * 2] = p.x; R[j * 2 + 1] = p.z;
        }
        for (let k = 0; k < ix.length; k++) X[x + k] = ix[k] + a; set.parts.push([out, x, ix.length]); a += gp.count; x += ix.length;
      }
      for (const [k, arr, n, norm] of [['position', P, 3], ['normal', N, 4, true], ['color', C, 3], ['kind', K, 1], ['own', O, 3], ['turn', Q, 4, true], ['root', R, 2]]) out.setAttribute(k, new T.BufferAttribute(arr, n, !!norm));
      out.setIndex(new T.BufferAttribute(X, 1)); out.computeBoundingSphere(); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.big = big; scene.add(mesh); squares.push(mesh);
    };
    const swap = () => { for (const set of sets) {
      const { m, parts } = set, w = m.userData.wide, leave = () => { m.userData.wide = null; for (const [g, at, n] of parts) { g.index.array.fill(0, at, at + n); g.index.needsUpdate = true; } }; if (m.userData.done !== 1) { leave(); continue; } // it changed while this was going on
      if (w) w.stop(); m.visible = false; m.userData.wide = { stop: leave };
    } };
    const step = () => { const t = performance.now(); while (todo.length && performance.now() - t < 3) build(todo.shift()); if (todo.length) setTimeout(step, 30); else swap(); }; step();
  }

  // ---------- riders ----------
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), dir = V(), fwd = V(), sx = V(), sz = V(), basis = new T.Matrix4();
  // Stretches a model between two points, its top (+y) at a. Limbs are drawn hanging up: pass the lower joint first. Its front (-z in the model) is turned towards `face`.
  function bone(m, a, b, face, w = 1) {
    dir.subVectors(a, b); const l = dir.length() || 0.001; dir.divideScalar(l); fwd.copy(face).addScaledVector(dir, -face.dot(dir)); if (fwd.lengthSq() < 1e-5) fwd.set(0, 0, -1); fwd.normalize();
    sz.copy(fwd).negate(); sx.crossVectors(dir, sz).normalize(); m.quaternion.setFromRotationMatrix(basis.makeBasis(sx, dir, sz)); m.position.addVectors(a, b).multiplyScalar(0.5); m.scale.set(w, l, w);
  }
  function joint(a, b, len, hint) { const half = a.distanceTo(b) / 2; return V().addVectors(a, b).multiplyScalar(0.5).addScaledVector(hint, Math.sqrt(Math.max(0, len * len - half * half))); }
  // Whoever is playing, or being watched, keeps the look they have in town. wear() is told the colours now and whenever dress() changes them.
  const wardrobe = []; let look = null; const colors = () => Arcade.looks.colors(Arcade.looks.parse(look === null ? Arcade.looks.mine() : look));
  function wear(fn) { wardrobe.push(fn); fn(colors()); }
  function dress(l) { look = String(l || ''); wardrobe.forEach(fn => fn(colors())); }
  // The head from the town, with its hair or hat, sized for the riders here
  function townHead(parent) {
    const g = new T.Group(); parent.add(g); const bit = (n, color) => { const m = new T.Mesh(geo(n), color ? paint(color) : solid); m.castShadow = true; g.add(m); return m; };
    return w => { g.clear(); bit('head', w.skin); bit('face'); if (w.style !== 'Hair') bit('under', w.hair); const top = bit({ Cap: 'cap', Hair: 'hair', Beanie: 'beanie', Crown: 'tcrown' }[w.style], w.hat); if (w.style === 'Crown') { top.scale.setScalar(0.56); top.position.y = -0.085; } };
  }
  // Same call and same pose numbers as Kit.rider. c: colours, head: moto | cap | hair, feet: sneaker | mxboot | foot. own: the colours that come from the player's look.
  function rider(parent, c) {
    const rig = new T.Group(); parent.add(rig); const skin = c.skin || '#f2b48c', own = c.own || [], bits = [], add = (n, col, p = rig) => { const m = mesh(n, col, p); bits.push([m, n, col]); return m; }, two = f => [0, 1].map(f);
    const thighs = two(() => add('thigh', c.legs)), shins = two(() => add(c.shorts ? 'shinbare' : 'shin', c.shorts ? skin : c.legs)), torso = add('torso', c.top), hips = add('pelvis', c.legs);
    const uppers = two(() => add(c.bare ? 'upperbare' : 'upper', c.bare ? skin : c.top)), fores = two(() => add('fore', c.sleeves ? c.top : skin)), hands = two(() => add('hand', c.hand || skin)), shoes = two(() => add(c.feet || { moto: 'mxboot', cap: 'sneaker', hair: 'foot' }[c.head] || 'sneaker', c.shoe));
    const throat = add('fore', skin), head = new T.Group(); head.scale.setScalar(0.76); rig.add(head); hands[0].scale.x = -1;
    let hats = null; if (own.length && c.head !== 'moto') hats = townHead(head); else if (c.head === 'moto') add('mxhelmet', c.hat, head); else { add('head', skin, head); add('face', '#ffffff', head); add(c.head === 'cap' ? 'cap' : 'hair', c.hat, head); }
    if (c.pack) { const p = add('bibpack', c.pack, torso); p.scale.y = 1; }
    // Each piece goes from the colour it was given to the player's colour for the same thing. Colours must differ from each other for that, so skin comes first.
    if (own.length) wear(w => { const to = new Map(); for (const k of ['shoe', 'hat', 'legs', 'top', 'skin']) if (own.includes(k)) to.set(k === 'skin' ? skin : c[k], w[k]); for (const [m, n, col] of bits) if (to.has(col)) m.geometry = dye(n, to.get(col)); if (hats) hats(w); });
    const front = V(), cross = V();
    function set(p) {
      cross.copy(p.chestX).add(p.hipX).normalize(); front.crossVectors(UP, cross); hips.position.copy(p.hip); hips.rotation.set(0, Math.atan2(-front.x, -front.z), 0); front.crossVectors(UP, p.chestX); bone(torso, p.chest, p.hip, front, 1.06);
      for (const i of [0, 1]) {
        const s = i ? 1 : -1, hj = V().copy(p.hip).addScaledVector(p.hipX, s * 0.1), sh = V().copy(p.chest).addScaledVector(p.chestX, s * 0.198); sh.y -= 0.03;
        const kn = joint(hj, p.feet[i], 0.45, p.knee[i]), eb = joint(sh, p.hands[i], 0.31, p.elbow[i]);
        bone(thighs[i], kn, hj, p.knee[i]); bone(shins[i], p.feet[i], kn, p.knee[i]); bone(uppers[i], eb, sh, p.elbow[i]); bone(fores[i], p.hands[i], eb, p.elbow[i]);
        dir.subVectors(p.hands[i], eb).normalize(); hands[i].position.copy(p.hands[i]).addScaledVector(dir, 0.045); hands[i].quaternion.copy(fores[i].quaternion);
        shoes[i].position.copy(p.feet[i]); shoes[i].position.y += 0.005; shoes[i].rotation.set(p.footX || 0, p.footY || 0, 0);
      }
      head.position.copy(p.neck); head.position.y += 0.105; dir.copy(p.chest).addScaledVector(p.neck, 1).multiplyScalar(0.5); bone(throat, head.position, dir.clone(), front, 1.15); head.rotation.set(p.headX || 0, p.headY || 0, p.headZ || 0, 'YXZ');
    }
    return { rig, set, head, torso, small: [...uppers, ...fores, ...hands, ...shoes, throat] };
  }
  return { level, only, follow, spread, join, joined, geo, when, shape, dye, mesh, paint, props, solid, bone, joint, rider, wear, dress };
})();
