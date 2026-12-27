import * as THREE from 'three';
import {
  C,
  baseScene,
  solidMat,
  neonMat,
  wireMat,
  lineMat,
  makeGlow,
  makeRing,
  makeDust,
  makeTextSprite,
  mulberry32,
  clamp01,
  smoothstep,
  lerp,
  easeOutCubic,
} from './helpers.js';

const octaGeo = new THREE.OctahedronGeometry(1, 0);

/**
 * HANDSHAKE — "ML-KEM in four moves"
 * Alice (acid icosahedron, left) and Bob (iris dodecahedron, right) trade
 * packets across two arcs while Eve — a tangerine wireframe spy — watches
 * from above. Scrolling advances the four phases; at the end a shared
 * acid crystal blooms at the centre and Eve dissolves into static.
 */
export function createHandshake(stage) {
  const { scene, camera } = baseScene();

  const root = new THREE.Group();
  scene.add(root);

  const stageGroup = new THREE.Group();
  root.add(stageGroup);

  // ---------------- actors ---------------------------------------------
  function makeActor(x, color, shape, label) {
    const g = new THREE.Group();
    g.position.set(x, 0, 0);

    const inner = new THREE.Group();
    g.add(inner);

    const darkGeo = shape === 'ico' ? new THREE.IcosahedronGeometry(0.4, 0) : new THREE.DodecahedronGeometry(0.42, 0);
    const body = new THREE.Mesh(
      darkGeo,
      solidMat(C.plumLight, { emissive: color, emissiveIntensity: shape === 'ico' ? 0.22 : 0.5, rough: 0.3, metal: 0.35 })
    );
    inner.add(body);

    const cageGeo =
      shape === 'ico' ? new THREE.IcosahedronGeometry(0.48, 0) : new THREE.DodecahedronGeometry(0.5, 0);
    const cage = new THREE.Mesh(cageGeo, wireMat(color, shape === 'ico' ? 0.85 : 1));
    inner.add(cage);

    const ring = makeRing(0.72, color, { tube: 0.018, opacity: 0.75 });
    ring.rotation.x = 1.15;
    g.add(ring);
    const ring2 = makeRing(0.86, color, { tube: 0.008, opacity: 0.32, arc: Math.PI * 1.4 });
    ring2.rotation.set(-0.6, 0.4, 0.3);
    g.add(ring2);

    const glow = makeGlow(color, 2.2, 0.34);
    g.add(glow);

    const caption = makeTextSprite(label, { color, height: 0.17, opacity: 0.9 });
    caption.position.set(0, -0.78, 0);
    g.add(caption);

    stageGroup.add(g);
    return { group: g, inner, cage, ring, ring2, glow, caption, baseX: x, color };
  }

  const alice = makeActor(-1.86, C.acid, 'ico', 'ALICE');
  const bob = makeActor(1.86, 0xb7a8ff, 'dodeca', 'BOB');

  // ---------------- Eve --------------------------------------------------
  const eve = new THREE.Group();
  eve.position.set(0, 1.62, 0);
  stageGroup.add(eve);
  const eveInner = new THREE.Group();
  eve.add(eveInner);
  const eveDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), wireMat(C.flare, 0.95));
  eveDiamond.scale.set(1, 1.25, 1);
  eveInner.add(eveDiamond);
  const eveCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), neonMat(C.ember));
  eveInner.add(eveCore);
  const eveGlow = makeGlow(C.flare, 1.6, 0.42);
  eve.add(eveGlow);
  const eveRingA = makeRing(0.46, C.flare, { tube: 0.013, opacity: 0.65 });
  eveRingA.rotation.x = 1.0;
  eve.add(eveRingA);
  const eveRingB = makeRing(0.58, C.ember, { tube: 0.008, opacity: 0.3, arc: Math.PI * 1.3 });
  eveRingB.rotation.set(0.3, 0.9, 0.4);
  eve.add(eveRingB);
  const eveLabel = makeTextSprite('EVE', { color: C.flare, height: 0.16, opacity: 0.9 });
  eveLabel.position.set(0, 0.68, 0);
  eve.add(eveLabel);

  // scan lines down toward the conversation
  const scanGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.65, -1.0, 0.1),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.65, -1.0, 0.1),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -1.35, 0.25),
  ]);
  const scanMat = lineMat(C.flare, 0.22);
  const scan = new THREE.LineSegments(scanGeo, scanMat);
  eve.add(scan);

  // Eve's little static shards — they scatter during the failed attack
  const rngE = mulberry32(303);
  const EVE_BITS = 12;
  const eveBitSeeds = Array.from({ length: EVE_BITS }, () => ({
    dir: new THREE.Vector3(rngE() - 0.5, rngE() - 0.5, rngE() - 0.5).normalize(),
    speed: 0.5 + rngE() * 0.8,
    spin: rngE() * 6,
  }));
  const eveBits = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.055, 0.055, 0.055),
    neonMat(C.ember, { transparent: true, opacity: 0.9 }),
    EVE_BITS
  );
  eveBits.frustumCulled = false;
  eve.add(eveBits);

  // ---------------- the shared secret + hidden lattice -------------------
  const secret = new THREE.Group();
  secret.position.set(0, -0.05, 0.25);
  stageGroup.add(secret);

  const mini = new THREE.Group();
  mini.position.set(0, 0.05, -1.15);
  secret.add(mini);
  {
    const pts = [];
    const sp = 0.36;
    const r = 2;
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        for (let k = -1; k <= 1; k++) pts.push(new THREE.Vector3(i * sp, j * sp, k * sp));
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), neonMat(C.acid, { transparent: true, opacity: 0.65 }), pts.length);
    const d = new THREE.Object3D();
    pts.forEach((p, i) => {
      d.position.copy(p);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    mini.add(m);
    const ep = [];
    for (let i = -r; i < r; i++)
      for (let j = -r; j <= r; j++)
        for (let k = -1; k < 1; k++) {
          ep.push(i * sp, j * sp, k * sp, (i + 1) * sp, j * sp, k * sp);
          ep.push(i * sp, j * sp, k * sp, i * sp, (j + 1) * sp, k * sp);
          ep.push(i * sp, j * sp, k * sp, i * sp, j * sp, (k + 1) * sp);
        }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
    const lines = new THREE.LineSegments(eg, lineMat(C.iris, 0.2));
    mini.add(lines);
    mini.userData.lines = lines;
    mini.userData.nodes = m;
  }

  const secretCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.34, 2),
    solidMat(C.acid, { emissive: C.acid, intensity: 0.55, rough: 0.25, metal: 0.15 })
  );
  const secretCage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), wireMat(C.bone, 0.42));
  const secretGlow = makeGlow(C.acid, 2.7, 0.3);
  const secretRingA = makeRing(0.64, C.acid, { tube: 0.013, opacity: 0.65 });
  secretRingA.rotation.x = 1.2;
  const secretRingB = makeRing(0.82, C.bone, { tube: 0.008, opacity: 0.4, arc: Math.PI * 1.4 });
  secretRingB.rotation.set(0.5, 0.8, 0.2);
  const shield = makeRing(1, C.acid, { tube: 0.02, opacity: 0 });
  shield.rotation.x = 1.15;
  const secretLabel = makeTextSprite('SHARED SECRET', { color: C.bone, height: 0.15, opacity: 0 });
  secretLabel.position.set(0, -0.82, 0);
  secret.add(secretCore, secretCage, secretGlow, secretRingA, secretRingB, shield, secretLabel);

  // ---------------- message arcs + packets ------------------------------
  const cv = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const topCurve = cv([
    [-1.86, 0.18, 0],
    [-1.05, 1.05, 0.18],
    [0, 1.38, 0.25],
    [1.05, 1.05, 0.18],
    [1.86, 0.18, 0],
  ]);
  const bottomCurve = cv([
    [1.86, -0.18, 0],
    [1.05, -0.95, 0.18],
    [0, -1.22, 0.25],
    [-1.05, -0.95, 0.18],
    [-1.86, -0.18, 0],
  ]);
  const toCentreL = cv([
    [-1.86, 0, 0.1],
    [-1.2, 0.3, 0.3],
    [-0.5, 0.08, 0.3],
    [0, -0.05, 0.25],
  ]);
  const toCentreR = cv([
    [1.86, 0, 0.1],
    [1.2, -0.3, 0.3],
    [0.5, 0.08, 0.3],
    [0, -0.05, 0.25],
  ]);

  function makeArc(curve, color, opacity = 0.2) {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(72)),
      lineMat(color, opacity)
    );
    stageGroup.add(line);
    return line;
  }
  const topArc = makeArc(topCurve, C.acid, 0.16);
  const bottomArc = makeArc(bottomCurve, C.iris, 0.16);
  const centreArcL = makeArc(toCentreL, C.bone, 0.12);
  const centreArcR = makeArc(toCentreR, C.bone, 0.12);

  const N_PACK = 14;
  const dummy = new THREE.Object3D();
  function makePackets(color, size = 0.075) {
    const mesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(size, 0),
      neonMat(color),
      N_PACK
    );
    mesh.frustumCulled = false;
    stageGroup.add(mesh);
    return mesh;
  }
  const packetsTop = makePackets(C.acid, 0.08);
  const packetsBottom = makePackets(C.iris, 0.075);
  const packetsIn = makePackets(C.bone, 0.065);

  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _up = new THREE.Vector3(0, 1, 0);
  function runPackets(mesh, curve, weight, time, speed, spread = 1, size = 1) {
    if (weight <= 0.001) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    for (let i = 0; i < N_PACK; i++) {
      const t = (time * speed + i / N_PACK) % 1;
      curve.getPoint(t, _p);
      const fade = Math.pow(Math.sin(Math.PI * t), 0.55);
      const s = weight * fade * size * (0.75 + 0.35 * Math.sin(i * 2.3 + time * 4));
      dummy.position.copy(_p);
      dummy.rotation.set(time * 1.5 + i, time * 1.1 + i * 0.6, i);
      dummy.scale.setScalar(Math.max(0.0001, s * spread));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // decorative dust
  const dust = makeDust(70, 8, C.iris, 21, 0.04);
  root.add(dust);

  // ---------------- layout ----------------------------------------------
  let base = { x: 1.62, y: -0.06, s: 0.86, z: 8.6 };
  function applyLayout(vp) {
    if (vp.mobile) {
      base = { x: 0, y: 2.16, s: 0.6, z: 13.4 };
    } else {
      const k = clamp01((vp.aspect - 0.95) / 0.55);
      base = { x: lerp(1.58, 1.64, k), y: -0.06, s: lerp(0.78, 0.86, k), z: lerp(9.3, 8.6, k) };
    }
    camera.position.set(0, 0, base.z);
    camera.lookAt(0, 0, 0);
    root.position.set(base.x, base.y, 0);
    root.scale.setScalar(base.s);
  }

  function update({ time, dt, progress, pointer, reduced }) {
    const p = progress;

    // phase gates
    const ph1 = smoothstep(0.015, 0.06, p) * (1 - smoothstep(0.25, 0.3, p));
    const ph2 = smoothstep(0.29, 0.34, p) * (1 - smoothstep(0.47, 0.52, p));
    const ph3 = smoothstep(0.52, 0.57, p) * (1 - smoothstep(0.72, 0.77, p));
    const e4 = smoothstep(0.76, 0.9, p);
    const secretGrow = easeOutCubic(clamp01((p - 0.44) / 0.28));

    // actors idle
    const floatY = Math.sin(time * 0.9) * 0.045;
    alice.group.position.y = floatY;
    bob.group.position.y = -floatY;
    alice.inner.rotation.y = time * 0.45 + pointer.x * 0.2;
    alice.inner.rotation.x = Math.sin(time * 0.5) * 0.15;
    bob.inner.rotation.y = -time * 0.4 + pointer.x * 0.2;
    bob.inner.rotation.x = Math.cos(time * 0.45) * 0.15;
    alice.cage.rotation.y = time * 0.25;
    bob.cage.rotation.x = time * 0.22;

    const pulseA = 1 + (ph1 * 0.07 + ph3 * 0.13) * Math.sin(time * 5);
    const pulseB = 1 + (ph2 * 0.07 + ph3 * 0.13) * Math.sin(time * 5 + 1.2);
    alice.ring.scale.setScalar(pulseA);
    bob.ring.scale.setScalar(pulseB);
    alice.ring.rotation.z = time * 0.5;
    bob.ring.rotation.z = -time * 0.5;
    alice.ring2.rotation.z = -time * 0.3;
    bob.ring2.rotation.z = time * 0.3;
    alice.glow.material.opacity = 0.2 + ph1 * 0.14 + ph3 * 0.12 + 0.04 * Math.sin(time * 3);
    bob.glow.material.opacity = 0.26 + ph2 * 0.18 + ph3 * 0.14 + 0.05 * Math.sin(time * 3 + 1);
    alice.ring.material.opacity = 0.72 + ph3 * 0.2;
    bob.ring.material.opacity = 0.72 + ph3 * 0.2;

    // message arcs
    topArc.material.opacity = 0.1 + ph1 * 0.28 + ph3 * 0.04;
    bottomArc.material.opacity = 0.1 + ph2 * 0.28;
    centreArcL.material.opacity = 0.05 + ph3 * 0.28;
    centreArcR.material.opacity = 0.05 + ph3 * 0.28;

    runPackets(packetsTop, topCurve, ph1, time, 0.34, 1, 1);
    runPackets(packetsBottom, bottomCurve, ph2, time, 0.38, 1, 1);
    // streams converge on the shared secret during phase 3
    if (ph3 > 0.001) {
      packetsIn.visible = true;
      for (let i = 0; i < N_PACK; i++) {
        const useLeft = i % 2 === 0;
        const curve = useLeft ? toCentreL : toCentreR;
        const t = (time * 0.52 + Math.floor(i / 2) / (N_PACK / 2)) % 1;
        curve.getPoint(t, _p);
        const s = ph3 * Math.pow(Math.sin(Math.PI * t), 0.5) * 0.95;
        dummy.position.copy(_p);
        dummy.rotation.set(time + i, time * 0.7, i * 0.5);
        dummy.scale.setScalar(Math.max(0.0001, s));
        dummy.updateMatrix();
        packetsIn.setMatrixAt(i, dummy.matrix);
      }
      packetsIn.instanceMatrix.needsUpdate = true;
    } else {
      packetsIn.visible = false;
    }

    // shared secret
    secret.visible = secretGrow > 0.004;
    if (secret.visible) {
      const pulse = 1 + 0.06 * Math.sin(time * 3.2) + e4 * 0.14;
      secretCore.scale.setScalar(secretGrow * pulse * 0.9);
      secretCore.rotation.y = time * 0.65;
      secretCore.rotation.x = time * 0.3;
      secretCage.scale.setScalar(secretGrow * (1.02 + 0.05 * Math.sin(time * 2.4)) * pulse);
      secretCage.rotation.y = -time * 0.3;
      secretCage.rotation.z = time * 0.2;
      secretGlow.material.opacity = secretGrow * (0.2 + 0.06 * Math.sin(time * 2.8) + e4 * 0.08);
      secretGlow.scale.setScalar(2.1 + secretGrow * 0.5 + e4 * 0.4);
      secretRingA.scale.setScalar(secretGrow * (1.02 + 0.08 * Math.sin(time * 2.5)));
      secretRingA.rotation.z = time * 0.6;
      secretRingB.scale.setScalar(secretGrow);
      secretRingB.rotation.z = -time * 0.35;
      secretRingA.material.opacity = secretGrow * 0.62;
      secretRingB.material.opacity = secretGrow * 0.38;
      secretLabel.material.opacity = secretGrow * 0.9;

      // calm shield ripples out once the secret is safe
      const sh = (time * 0.55) % 1;
      shield.scale.setScalar((0.55 + sh * 1.15) * secretGrow);
      shield.material.opacity = e4 * (1 - sh) * 0.5;
      shield.rotation.z = time * 0.2;

      mini.rotation.y = time * 0.12;
      mini.rotation.x = Math.sin(time * 0.2) * 0.12;
      mini.userData.lines.material.opacity = 0.12 + secretGrow * 0.18 + 0.06 * Math.sin(time * 2);
    }

    // Eve: watching, then glitching into static
    const eBob = Math.sin(time * 1.2 + 1.6) * 0.07;
    eve.position.y = 1.62 + eBob;
    eve.position.x = Math.sin(time * 47) * 0.11 * e4 + Math.sin(time * 59) * 0.03 * e4;
    eve.position.z = Math.cos(time * 53) * 0.08 * e4;
    eveInner.rotation.y = time * 0.5 + e4 * time * 2.5;
    eveInner.rotation.x = Math.sin(time * 0.8) * 0.2;
    const flicker = 0.72 + 0.28 * Math.sin(time * 31) * Math.sin(time * 17);
    eveDiamond.material.opacity = 0.92 * (1 - e4 * 0.55) * (e4 > 0.05 ? 0.55 + 0.45 * flicker : 1);
    eveCore.material.opacity = 1;
    eveCore.scale.setScalar(0.8 + 0.3 * Math.sin(time * 5) + e4 * 0.5);
    eveGlow.material.opacity = (0.3 + 0.1 * Math.sin(time * 3)) * (1 - e4 * 0.6) * (e4 > 0.05 ? 0.6 + 0.4 * flicker : 1);
    eveRingA.rotation.z = time * (0.6 + e4 * 3.5);
    eveRingB.rotation.z = -time * 0.45;
    eveRingA.material.opacity = 0.62 * (1 - e4 * 0.75);
    eveRingB.material.opacity = 0.3 * (1 - e4 * 0.8);
    eveRingA.scale.setScalar(1 + e4 * 0.35 + 0.04 * Math.sin(time * 4));
    scan.material.opacity = (0.13 + 0.1 * Math.sin(time * 4.2)) * (1 - e4 * 0.85);
    eveLabel.material.opacity = 0.9 * (1 - e4 * 0.35) * (e4 > 0.05 ? 0.6 + 0.4 * flicker : 1);

    // static shards
    if (e4 > 0.001) {
      eveBits.visible = true;
      for (let i = 0; i < EVE_BITS; i++) {
        const sd = eveBitSeeds[i];
        const dist = 0.35 + e4 * (0.7 + sd.speed * 0.8);
        dummy.position.copy(sd.dir).multiplyScalar(dist);
        dummy.rotation.set(time * sd.spin, time * sd.spin * 0.7, i);
        dummy.scale.setScalar(Math.max(0.0001, e4 * (0.9 - e4 * 0.65) * 1.4));
        dummy.updateMatrix();
        eveBits.setMatrixAt(i, dummy.matrix);
      }
      eveBits.instanceMatrix.needsUpdate = true;
    } else {
      eveBits.visible = false;
    }

    // gentle float, parallax and scroll drift
    stageGroup.rotation.y = pointer.x * 0.08 + (0.5 - p) * 0.05;
    stageGroup.position.y = Math.sin(time * 0.55) * 0.045 + (0.5 - p) * 0.05;
    dust.rotation.y = time * 0.025;

    camera.position.x = pointer.x * 0.2;
    camera.position.y = -pointer.y * 0.1;
    camera.lookAt(0, 0, 0);
  }

  function resize(vp) {
    applyLayout(vp);
  }

  return { scene, camera, resize, update };
}
