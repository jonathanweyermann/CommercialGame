/* Forma models in the page: decoding, instanced copies and jointed riders. Used by the ski, skate, moto and surf games.
   Load js/models/<name>.js (made by tools/models.mjs) first, then Forge.geo('pine') is a normal three.js geometry with vertex colours. */
const Forge = (() => {
  const T = THREE, made = new Map();
  const bytes = (s, C) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new C(u.buffer); };
  const LIN = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2));
  // The geometry of one model. Copies are shared, so clone() before changing one.
  function geo(name) {
    let g = made.get(name); if (g) return g; const m = (globalThis.MODELS || {})[name]; if (!m) throw new Error('No model called ' + name);
    const q = bytes(m.p, Uint16Array), P = new Float32Array(q.length), c = bytes(m.c, Uint8Array), C = new Float32Array(c.length);
    for (let i = 0; i < q.length; i++) P[i] = m.lo[i % 3] + q[i] / 65535 * m.size[i % 3];
    for (let i = 0; i < c.length; i++) C[i] = LIN[c[i]];
    g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(bytes(m.n, Int8Array), 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(bytes(m.i, Uint16Array), 1));
    g.computeBoundingSphere(); g.computeBoundingBox(); made.set(name, g); return g;
  }
  // A copy's colour goes on the pure white parts only; a grey one lightens or darkens the whole copy.
  const solid = new T.MeshLambertMaterial({ vertexColors: true }), tinted = new Map(), dyed = new Map();
  solid.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `vColor=color;
      #ifdef USE_INSTANCING_COLOR
        vec3 ic=instanceColor.xyz; bool grey=max(ic.r,max(ic.g,ic.b))-min(ic.r,min(ic.g,ic.b))<.002, white=max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b))<.002; if(grey||white) vColor*=ic;
      #endif`);
  };
  function dye(name, color) {
    const k = name + color; let g = dyed.get(k); if (g) return g; g = geo(name).clone(); const a = g.attributes.color, c = new T.Color(color);
    for (let i = 0; i < a.count; i++) { const v = a.getX(i); if (v === a.getY(i) && v === a.getZ(i)) a.setXYZ(i, v * c.r, v * c.g, v * c.b); } dyed.set(k, g); return g;
  }
  // A material that colours a whole model.
  const paint = color => { let m = tinted.get(color); if (!m) tinted.set(color, m = new T.MeshLambertMaterial({ vertexColors: true, color })); return m; };
  function mesh(name, color, parent) { const o = new T.Mesh(color ? dye(name, color) : geo(name), solid); o.castShadow = true; if (parent) parent.add(o); return o; }

  // Many copies of one model: clear(), put(...) for each, done(). Whole groups are skipped when out of view.
  const dummy = new T.Object3D(), tint = new T.Color();
  function props(g, mat, max, shadow = true) {
    const m = new T.InstancedMesh(typeof g === 'string' ? geo(g) : g, mat || solid, max); m.castShadow = shadow; m.count = 0; m.visible = false;
    return {
      mesh: m, clear() { m.count = 0; },
      put(x, y, z, ry = 0, s = 1, color = '#fff', rx = 0, rz = 0) {
        if (m.count >= max) return; const q = Array.isArray(s) ? s : [s, s, s];
        dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz, 'YXZ'); dummy.scale.set(...q); dummy.updateMatrix(); m.setMatrixAt(m.count, dummy.matrix); m.setColorAt(m.count, color.isColor ? color : tint.set(color)); m.count++;
      },
      done() { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; if (m.count) m.computeBoundingSphere(); }
    };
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
    const g = new T.Group(); g.scale.setScalar(0.82); g.position.y = -0.165; parent.add(g); const bit = (n, color) => { const m = new T.Mesh(geo(n), color ? paint(color) : solid); m.castShadow = true; g.add(m); };
    return w => { g.clear(); bit('fhead', w.skin); bit('fface'); if (w.style !== 'Hair') bit('funder', w.hair); bit({ Cap: 'fcap', Hair: 'fhair', Beanie: 'fbeanie', Crown: 'tcrown' }[w.style], w.hat); };
  }
  // Same call and same pose numbers as Kit.rider. c: colours, head: moto | cap | hair, feet: sneaker | mxboot | foot. own: the colours that come from the player's look.
  function rider(parent, c) {
    const rig = new T.Group(); parent.add(rig); const skin = c.skin || '#f2b48c', own = c.own || [], bits = [], add = (n, col, p = rig) => { const m = mesh(n, col, p); bits.push([m, n, col]); return m; }, two = f => [0, 1].map(f);
    const thighs = two(() => add('thigh', c.legs)), shins = two(() => add(c.shorts ? 'shinbare' : 'shin', c.shorts ? skin : c.legs)), torso = add('torso', c.top), hips = add('pelvis', c.legs);
    const uppers = two(() => add('upper', c.bare ? skin : c.top)), fores = two(() => add('fore', c.sleeves ? c.top : skin)), hands = two(() => add('hand', c.hand || skin)), shoes = two(() => add(c.feet || { moto: 'mxboot', cap: 'sneaker', hair: 'foot' }[c.head] || 'sneaker', c.shoe));
    const throat = add('fore', skin), head = new T.Group(); rig.add(head); hands[0].scale.x = -1;
    let hats = null; if (own.length && c.head !== 'moto') hats = townHead(head); else if (c.head === 'moto') add('mxhelmet', c.hat, head); else { add('head', skin, head); add('face', '#ffffff', head); add(c.head === 'cap' ? 'cap' : 'hair', c.hat, head); }
    if (c.pack) { const p = add('bibpack', c.pack, torso); p.scale.y = 1; }
    // Each piece goes from the colour it was given to the player's colour for the same thing. Colours must differ from each other for that, so skin comes first.
    if (own.length) wear(w => { const to = new Map(); for (const k of ['shoe', 'hat', 'legs', 'top', 'skin']) if (own.includes(k)) to.set(k === 'skin' ? skin : c[k], w[k]); for (const [m, n, col] of bits) if (to.has(col)) m.geometry = dye(n, to.get(col)); if (hats) hats(w); });
    const front = V(), cross = V();
    function set(p) {
      cross.copy(p.chestX).add(p.hipX).normalize(); front.crossVectors(UP, cross); hips.position.copy(p.hip); hips.rotation.set(0, Math.atan2(-front.x, -front.z), 0); front.crossVectors(UP, p.chestX); bone(torso, p.chest, p.hip, front, 1.06);
      for (const i of [0, 1]) {
        const s = i ? 1 : -1, hj = V().copy(p.hip).addScaledVector(p.hipX, s * 0.1), sh = V().copy(p.chest).addScaledVector(p.chestX, s * 0.215); sh.y -= 0.02;
        const kn = joint(hj, p.feet[i], 0.45, p.knee[i]), eb = joint(sh, p.hands[i], 0.31, p.elbow[i]);
        bone(thighs[i], kn, hj, p.knee[i]); bone(shins[i], p.feet[i], kn, p.knee[i]); bone(uppers[i], eb, sh, p.elbow[i]); bone(fores[i], p.hands[i], eb, p.elbow[i]);
        dir.subVectors(p.hands[i], eb).normalize(); hands[i].position.copy(p.hands[i]).addScaledVector(dir, 0.045); hands[i].quaternion.copy(fores[i].quaternion);
        shoes[i].position.copy(p.feet[i]); shoes[i].position.y += 0.005; shoes[i].rotation.set(p.footX || 0, p.footY || 0, 0);
      }
      head.position.copy(p.neck); head.position.y += 0.12; dir.copy(p.chest).addScaledVector(p.neck, 1).multiplyScalar(0.5); bone(throat, head.position, dir.clone(), front, 1.15); head.rotation.set(p.headX || 0, p.headY || 0, p.headZ || 0, 'YXZ');
    }
    return { rig, set, head, torso };
  }
  return { geo, dye, mesh, paint, props, solid, bone, joint, rider, wear, dress };
})();
