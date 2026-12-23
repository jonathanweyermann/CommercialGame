/* The skier: a small jointed figure posed every frame from a few numbers. */
const Skier = (() => {
  const T = THREE, { lerp, clamp } = World;
  const root = new T.Group(), trick = new T.Group(), rig = new T.Group();
  trick.position.y = 0.9; rig.position.y = -0.9;
  root.add(trick); trick.add(rig);
  World.scene.add(root);

  const mat = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
  const M = { jacket: mat('#e5301c'), dark: mat('#241a45'), skin: mat('#f2b48c'), helmet: mat('#ffffff'), lens: mat('#ffb400', { emissive: '#6b3a00' }), ski: mat('#ffd61f'), scarf: mat('#ffd61f', { side: T.DoubleSide }), pole: mat('#5c5780'), glove: mat('#1546d8'), boot: mat('#ffffff') };
  const add = (geo, m, parent = rig) => { const o = new T.Mesh(geo, m); o.castShadow = true; parent.add(o); return o; };
  const limb = (r, m) => add(new T.CapsuleGeometry(r, 1, 3, 8), m);

  function bibTexture() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 128;
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#1546d8'; g.fillRect(0, 0, 512, 16); g.fillRect(0, 112, 512, 16);
    g.font = 'italic 900 88px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1d1438';
    for (const x of [0, 256, 512]) g.fillText('07', x, 68);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  // Skis with turned-up tips
  const skis = [-1, 1].map(() => {
    const g = new T.BoxGeometry(0.15, 0.035, 2.1, 1, 1, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i), f = clamp((-z - 0.72) / 0.33, 0, 1), b = clamp((z - 0.9) / 0.15, 0, 1);
      p.setY(i, p.getY(i) + f * f * 0.2 + b * b * 0.05);
      p.setX(i, p.getX(i) * (1 - f * f * 0.65) * (1 - 0.22 * (1 - Math.min(1, Math.abs(z) / 0.8))));
    }
    g.computeVertexNormals();
    return add(g, M.ski);
  });
  const boots = [0, 1].map(() => add(new T.BoxGeometry(0.17, 0.26, 0.34), M.boot));
  const thighs = [0, 1].map(() => limb(0.115, M.dark)), shins = [0, 1].map(() => limb(0.095, M.dark));
  const torso = limb(0.215, M.jacket), hips = add(new T.SphereGeometry(0.21, 12, 8), M.dark);
  // Race bib over the jacket
  const bib = add(new T.CylinderGeometry(0.235, 0.232, 1, 14, 1, true), new T.MeshLambertMaterial({ map: bibTexture(), side: T.DoubleSide }));
  const uppers = [0, 1].map(() => limb(0.085, M.jacket)), fores = [0, 1].map(() => limb(0.075, M.jacket));
  const gloves = [0, 1].map(() => add(new T.SphereGeometry(0.1, 8, 6), M.glove));
  const poles = [0, 1].map(() => add(new T.CylinderGeometry(0.018, 0.014, 1.2, 5), M.pole));
  const baskets = [0, 1].map(() => add(new T.CylinderGeometry(0.07, 0.07, 0.02, 8), M.dark));
  const head = new T.Group(); rig.add(head);
  add(new T.SphereGeometry(0.2, 14, 10), M.helmet, head);
  add(new T.SphereGeometry(0.165, 12, 8), M.skin, head).position.set(0, -0.06, -0.055);
  const lens = add(new T.SphereGeometry(0.175, 14, 8, 0, Math.PI * 2, 1.1, 0.75), M.lens, head); lens.position.set(0, 0, -0.045); lens.scale.z = 1.02;
  const stripe = add(new T.TorusGeometry(0.2, 0.022, 6, 20, Math.PI), M.jacket, head); stripe.rotation.y = Math.PI / 2; stripe.position.y = 0.01;
  const pom = add(new T.SphereGeometry(0.065, 8, 6), M.jacket, head); pom.position.y = 0.22;

  // Scarf, a ribbon that streams behind
  const SEG = 9, scarfGeo = new T.BufferGeometry(), sp = new Float32Array((SEG + 1) * 6), si = [];
  for (let i = 0; i < SEG; i++) { const a = i * 2; si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  scarfGeo.setAttribute('position', new T.BufferAttribute(sp, 3)); scarfGeo.setIndex(si);
  const scarf = add(scarfGeo, M.scarf); scarf.frustumCulled = false;
  const knot = add(new T.TorusGeometry(0.13, 0.055, 6, 12), M.scarf);

  const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), dir = V(0, 0, 0);
  function bone(m, a, b) {
    dir.subVectors(b, a); const l = dir.length();
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, dir.divideScalar(l || 1));
    m.scale.set(1, l, 1);
  }
  // Middle joint of a two-part limb, bent towards `hint`
  function joint(a, b, len, hint) {
    const mid = V().addVectors(a, b).multiplyScalar(0.5), half = a.distanceTo(b) / 2;
    return mid.addScaledVector(hint, Math.sqrt(Math.max(0, len * len - half * half)));
  }

  const p = { crouch: 0.3, lean: 0, air: 0, wind: 0, idle: 1 };
  function pose(s, dt, time) {
    const k = 1 - Math.exp(-dt * 11);
    p.crouch = lerp(p.crouch, s.crouch, k); p.lean = lerp(p.lean, s.lean, k);
    p.air = lerp(p.air, s.air, k); p.wind = lerp(p.wind, s.wind, k); p.idle = lerp(p.idle, s.idle, k * 0.5);
    const L = p.lean, cr = p.crouch, w = 0.19 + p.air * 0.03;
    rig.rotation.z = -L * 0.62;
    const lift = p.air * 0.16;
    const hipY = lerp(1.0, 0.6, cr) + Math.sin(time * 9) * 0.01 * p.wind;
    const hip = V(L * 0.12, hipY, 0.1 + cr * 0.2);
    const bend = lerp(0.18, 1.12, cr);
    const chest = V(hip.x - L * 0.1, hip.y + Math.cos(bend) * 0.52, hip.z - Math.sin(bend) * 0.52);
    const neck = V(chest.x - L * 0.05, chest.y + 0.2 + 0.05 * (1 - cr), chest.z - 0.09 - cr * 0.08);
    for (const i of [0, 1]) {
      const s1 = i ? 1 : -1, stag = -s1 * L * 0.2;
      const foot = V(s1 * w, 0.26 + lift, 0.02 + stag);
      skis[i].position.set(s1 * w, 0.05 + lift, stag - 0.1); skis[i].rotation.set(p.air * -0.1, 0, -L * 0.25);
      boots[i].position.set(s1 * w, 0.2 + lift, 0.03 + stag);
      const hj = V(hip.x + s1 * 0.12, hip.y, hip.z), knee = joint(hj, foot, 0.44, V(s1 * 0.12, 0.25, -1).normalize());
      bone(thighs[i], hj, knee); bone(shins[i], knee, foot);
      // Arms: planted poles when idle, tucked in front at speed, spread in the air
      const sh = V(chest.x + s1 * 0.25, chest.y + 0.02, chest.z);
      const out = lerp(0.42, 0.17, cr) + p.air * 0.28;
      const hand = V(chest.x + s1 * out - L * 0.08, lerp(chest.y - 0.3, chest.y - 0.2, cr) + p.air * 0.28 + Math.abs(L) * (s1 * L > 0 ? -0.08 : 0.16), chest.z - lerp(0.36, 0.5, cr) + p.air * 0.22);
      const elbow = joint(sh, hand, 0.31, V(s1 * 0.8, -0.6, 0.35).normalize());
      bone(uppers[i], sh, elbow); bone(fores[i], elbow, hand); gloves[i].position.copy(hand);
      const back = lerp(1.0, 0.12, p.idle), tip = V(hand.x + s1 * 0.1, hand.y - lerp(0.42, 1.12, p.idle), hand.z + back * 1.1);
      dir.subVectors(tip, hand).normalize(); tip.copy(hand).addScaledVector(dir, 1.15);
      poles[i].position.addVectors(hand, tip).multiplyScalar(0.5); poles[i].quaternion.setFromUnitVectors(UP, dir);
      baskets[i].position.copy(tip).addScaledVector(dir, -0.09); baskets[i].quaternion.copy(poles[i].quaternion);
    }
    hips.position.copy(hip);
    bone(torso, hip, chest); torso.scale.x = 1.12;
    bone(bib, V().lerpVectors(hip, chest, 0.3), V().lerpVectors(hip, chest, 0.98)); bib.scale.x = 1.12;
    head.position.set(neck.x, neck.y + 0.06, neck.z - 0.03);
    head.rotation.set(-cr * 0.12, -L * 0.35, L * 0.4);
    knot.position.copy(neck).y -= 0.02; knot.rotation.x = Math.PI / 2 - bend * 0.4;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, wave = Math.sin(time * 13 - i * 1.0) * 0.1 * t * (0.3 + p.wind), len = 1.25 * t;
      const x = neck.x + 0.08 + wave - L * 0.1 * t, y = neck.y - len * lerp(0.75, 0.08, p.wind) + wave * 0.7, z = neck.z + 0.12 + len * lerp(0.25, 1, p.wind);
      sp.set([x - 0.03, y + 0.085, z, x + 0.03, y - 0.085, z], i * 6);
    }
    scarfGeo.attributes.position.needsUpdate = true; scarfGeo.computeVertexNormals();
  }

  const bx = V(), by = V(0, 1, 0), bz = V(), basis = new T.Matrix4();
  function place(x, y, d, heading, nx, ny, nz) {
    root.position.set(x, y, -d);
    by.set(nx, ny, nz).normalize();
    bz.set(-Math.sin(heading), 0, Math.cos(heading));
    bx.crossVectors(by, bz).normalize(); bz.crossVectors(bx, by);
    root.quaternion.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
  }
  return { root, trick, pose, place };
})();
