import * as THREE from 'three';
import {
  C,
  baseScene,
  solidMat,
  neonMat,
  lineMat,
  makeGlow,
  makeArrow,
  makeRing,
  makeDust,
  mulberry32,
  clamp01,
  smoothstep,
  lerp,
  easeOutCubic,
} from './helpers.js';

/**
 * LATTICE — "The hard problem"
 * A 5×5×5 lattice block turns in space. First you meet a terrible basis
 * (long tangerine vectors); scrolling swaps it for a friendly one (short
 * acid vectors). A swarm searches for the shortest vector, then snaps to it.
 */
export function createLattice(stage) {
  const { scene, camera } = baseScene();

  const root = new THREE.Group();
  scene.add(root);

  const world = new THREE.Group();
  root.add(world);

  // ---- basis vectors ---------------------------------------------------
  const s = 0.62;
  const b1 = new THREE.Vector3(1.0, 0.04, 0.04).multiplyScalar(s);
  const b2 = new THREE.Vector3(-0.05, 1.02, 0.1).multiplyScalar(s);
  const b3 = new THREE.Vector3(0.08, -0.06, 1.06).multiplyScalar(s);
  const B = [b1, b2, b3];
  const point = (i, j, k) =>
    new THREE.Vector3().addScaledVector(b1, i).addScaledVector(b2, j).addScaledVector(b3, k);

  // ---- lattice points --------------------------------------------------
  const RANGE = 2;
  const pts = [];
  for (let i = -RANGE; i <= RANGE; i++)
    for (let j = -RANGE; j <= RANGE; j++)
      for (let k = -RANGE; k <= RANGE; k++) pts.push(point(i, j, k));

  const nodeGeo = new THREE.SphereGeometry(0.048, 12, 8);
  const nodeMat = neonMat(0xa79be4, { transparent: true, opacity: 0.9 });
  const nodes = new THREE.InstancedMesh(nodeGeo, nodeMat, pts.length);
  const dummy = new THREE.Object3D();
  pts.forEach((p, idx) => {
    dummy.position.copy(p);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    nodes.setMatrixAt(idx, dummy.matrix);
  });
  world.add(nodes);

  // ---- lattice bonds ---------------------------------------------------
  const edgePos = [];
  const pushEdge = (a, b) => edgePos.push(a.x, a.y, a.z, b.x, b.y, b.z);
  for (let i = -RANGE; i <= RANGE; i++)
    for (let j = -RANGE; j <= RANGE; j++)
      for (let k = -RANGE; k <= RANGE; k++) {
        const p = point(i, j, k);
        if (i < RANGE) pushEdge(p, point(i + 1, j, k));
        if (j < RANGE) pushEdge(p, point(i, j + 1, k));
        if (k < RANGE) pushEdge(p, point(i, j, k + 1));
      }
  const edgeGeo = new THREE.BufferGeometry();
  edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePos, 3));
  const edges = new THREE.LineSegments(edgeGeo, lineMat(C.iris, 0.3));
  world.add(edges);

  // faint bounding shell
  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
    lineMat(C.bone, 0.1)
  );
  shell.matrixAutoUpdate = false;
  const shellBasis = new THREE.Matrix4().makeBasis(
    b1.clone().multiplyScalar(RANGE * 2),
    b2.clone().multiplyScalar(RANGE * 2),
    b3.clone().multiplyScalar(RANGE * 2)
  );
  shellBasis.setPosition(
    point(0, 0, 0)
  );
  shell.matrix.copy(shellBasis);
  world.add(shell);

  // ---- basis arrows ----------------------------------------------------
  // A genuinely unimodular basis (det = 1) with three long, scattered vectors:
  //   (-b1 - b2 + 2b3), (3b1 - 2b2 - 2b3), (-b1 + 3b2 - b3)
  const badDefs = [
    b3.clone().multiplyScalar(2).sub(b1).sub(b2),
    b1.clone().multiplyScalar(3).sub(b2.clone().multiplyScalar(2)).sub(b3.clone().multiplyScalar(2)),
    b2.clone().multiplyScalar(3).sub(b1).sub(b3),
  ];
  const badArrows = badDefs.map((v, i) =>
    makeArrow(v, v.length(), i === 1 ? C.ember : C.flare, {
      shaft: 0.05,
      head: 0.155 + (i === 1 ? 0.02 : 0),
      headLen: 0.3,
      emissive: 0.62,
    })
  );
  const goodArrows = [b1, b2, b3].map((v, i) =>
    makeArrow(v, v.length(), C.acid, {
      shaft: i === 0 ? 0.056 : 0.044,
      head: i === 0 ? 0.175 : 0.125,
      headLen: i === 0 ? 0.27 : 0.2,
      emissive: 0.55,
    })
  );
  [...badArrows, ...goodArrows].forEach((a) => world.add(a));

  // origin and short-vector tip
  const origin = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.1, 2),
    solidMat(C.flare, { emissive: C.flare, intensity: 0.95, rough: 0.25 })
  );
  world.add(origin);
  const originGlow = makeGlow(C.flare, 1.05, 0.26);
  world.add(originGlow);

  const tipPos = b1.clone();
  const tipCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 0),
    solidMat(C.bone, { emissive: C.acid, intensity: 0.8, rough: 0.25 })
  );
  tipCore.position.copy(tipPos);
  world.add(tipCore);
  const tipGlow = makeGlow(C.acid, 1.7, 0.0);
  tipGlow.position.copy(tipPos);
  world.add(tipGlow);

  // glowing ring that locks onto the shortest vector
  const lockRing = makeRing(0.28, C.acid, { tube: 0.018, opacity: 0 });
  lockRing.position.copy(tipPos);
  world.add(lockRing);
  const lockRing2 = makeRing(0.4, C.bone, { tube: 0.009, opacity: 0, arc: Math.PI * 1.35 });
  lockRing2.position.copy(tipPos);
  world.add(lockRing2);

  // ---- search swarm ----------------------------------------------------
  const SWARM = 42;
  const rng = mulberry32(77);
  const swarmSeeds = [];
  for (let i = 0; i < SWARM; i++) {
    swarmSeeds.push({
      phase: rng() * Math.PI * 2,
      radius: 1.1 + rng() * 1.5,
      speed: 0.35 + rng() * 0.8,
      yAmp: 0.6 + rng() * 1.3,
      yPhase: rng() * Math.PI * 2,
      jitter: new THREE.Vector3((rng() - 0.5) * 0.5, (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.5),
      delay: rng() * 0.3,
    });
  }
  const swarm = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.042, 8, 6),
    neonMat(C.flare, { transparent: true, opacity: 0.9 }),
    SWARM
  );
  swarm.frustumCulled = false;
  world.add(swarm);

  // dust + slight depth planes
  const dust = makeDust(70, 7.5, C.iris, 9, 0.04);
  root.add(dust);

  // ---- layout ----------------------------------------------------------
  let base = { x: 1.72, y: -0.05, s: 0.94, z: 8.6 };
  const ROT = { x: 0.36, y: -0.64, z: 0.08 };
  function applyLayout(vp) {
    if (vp.mobile) {
      base = { x: 0, y: 2.12, s: 0.66, z: 13.4 };
    } else {
      const k = clamp01((vp.aspect - 0.95) / 0.55);
      base = { x: lerp(1.32, 1.78, k), y: -0.08, s: lerp(0.74, 0.92, k), z: lerp(9.4, 8.6, k) };
    }
    camera.position.set(0, 0, base.z);
    camera.lookAt(0, 0, 0);
    root.position.set(base.x, base.y, 0);
    root.scale.setScalar(base.s);
  }

  const _p = new THREE.Vector3();
  const _mid = b1.clone().multiplyScalar(0.5);

  function update({ time, dt, progress, pointer, reduced, vp }) {
    const p = progress;

    // ---- basis swap ----------------------------------------------------
    const good = smoothstep(0.2, 0.36, p);
    const bad = 1 - good;
    badArrows.forEach((a, i) => {
      const sBad = clamp01(bad * 1.4 - i * 0.08);
      a.scale.y = Math.max(0.0001, sBad);
      a.visible = sBad > 0.005;
      a.userData.material.emissiveIntensity = 0.55 + 0.15 * Math.sin(time * 2 + i);
      a.userData.tip.material.opacity = 0.32 * sBad;
    });
    // In the final act, the two extra basis arrows shrink away so the
    // shortest vector stands alone, thickens, and gets its own orbit ring.
    const found = smoothstep(0.56, 0.7, p);
    goodArrows.forEach((a, i) => {
      let sGood = clamp01(good * 1.35 - i * 0.08);
      if (i > 0) sGood *= 1 - found;
      const thick = i === 0 ? 1 + found * 0.2 : 1;
      a.scale.set(thick, Math.max(0.0001, sGood), thick);
      a.visible = sGood > 0.005;
      a.userData.tip.material.opacity = (i === 0 ? Math.max(0.3 * sGood, 0.72 * found) : 0.34 * sGood);
      a.userData.material.emissiveIntensity = i === 0 ? 0.46 + found * (0.08 + 0.12 * Math.sin(time * 3.0)) : 0.48;
    });
    tipGlow.material.opacity = found * (0.2 + 0.06 * Math.sin(time * 2.6));
    tipCore.visible = found > 0.02;
    tipCore.scale.setScalar(0.7 + found * (0.28 + 0.06 * Math.sin(time * 2.6)));
    tipCore.rotation.y = time * 0.8;
    const lockScale = 1 + found * (0.12 * Math.sin(time * 2.2)) + smoothstep(0.7, 0.85, p) * 0.25;
    lockRing.scale.setScalar(lockScale);
    lockRing.material.opacity = found * 0.82;
    lockRing.rotation.x = Math.PI / 2.4;
    lockRing.rotation.y = time * 0.6;
    lockRing2.scale.setScalar(lockScale * 1.05);
    lockRing2.material.opacity = found * 0.5;
    lockRing2.rotation.set(Math.PI / 2 + 0.25, time * -0.5, time * 0.35);

    origin.rotation.y = time * 0.5;
    const zoom = smoothstep(0.56, 0.92, p);
    originGlow.material.opacity = (0.19 + 0.05 * Math.sin(time * 2.3)) * (1 - zoom * 0.55);
    nodeMat.opacity = 0.82 + 0.14 * smoothstep(0.6, 0.85, p);
    edges.material.opacity = 0.26 + 0.14 * smoothstep(0.55, 0.85, p);
    shell.material.opacity = 0.08 + 0.06 * good;

    // ---- swarm searches then collapses on the short vector ---------------
    const appear = smoothstep(0.27, 0.4, p);
    const converge = smoothstep(0.5, 0.7, p);
    for (let i = 0; i < SWARM; i++) {
      const sd = swarmSeeds[i];
      const t = time * sd.speed + sd.phase;
      const ci = clamp01((converge - sd.delay * 0.5) / (1 - sd.delay * 0.5));
      const e = easeOutCubic(ci);
      const r = sd.radius * (0.86 + 0.14 * Math.sin(t * 0.7));
      _p.set(
        Math.cos(t) * r,
        Math.sin(t * 1.3 + sd.yPhase) * sd.yAmp * 0.7,
        Math.sin(t * 0.9 + sd.phase) * r * 0.8
      );
      const targetX = _mid.x + sd.jitter.x * 0.55;
      const targetY = _mid.y + sd.jitter.y * 0.55;
      const targetZ = _mid.z + sd.jitter.z * 0.55;
      _p.lerp(new THREE.Vector3(targetX, targetY, targetZ), e);
      const vis = appear * (1 - smoothstep(0.7, 0.86, p));
      dummy.position.copy(_p);
      dummy.scale.setScalar(vis * (0.65 + 0.35 * Math.sin(t * 3.2 + sd.phase) ** 2));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      swarm.setMatrixAt(i, dummy.matrix);
    }
    swarm.instanceMatrix.needsUpdate = true;
    swarm.visible = appear > 0.001 && p < 0.86;

    // ---- slow tumble + camera --------------------------------------------
    const spin = reduced ? 0 : time * 0.06;
    root.rotation.y = ROT.y + spin + p * 0.42 + pointer.x * 0.2;
    root.rotation.x = ROT.x + Math.sin(time * 0.22) * 0.04 - pointer.y * 0.1 + p * 0.06;
    root.rotation.z = ROT.z + Math.sin(time * 0.18) * 0.025;
    root.position.y = base.y + Math.sin(time * 0.65) * 0.05;
    root.scale.setScalar(base.s * (1 + smoothstep(0.75, 1, p) * 0.07));

    dust.rotation.y = time * 0.03;
    dust.rotation.x = Math.sin(time * 0.13) * 0.1;

    // Camera pushes in on the short vector during the final act, keeping
    // the lattice anchored in the right-hand visual zone on desktop and the
    // upper visual zone on mobile.
    const mobile = vp.mobile;
    const compact = !mobile && vp.compact;
    const zoomAmt = mobile ? 3.4 : compact ? 1.45 : 2.3;
    const camZ = base.z - zoom * zoomAmt;
    const halfH = Math.tan((38 * Math.PI) / 360) * camZ;
    const wantTop = mobile ? 0.27 : 0.5;
    const centerY = base.y - (0.5 - wantTop) * 2 * halfH;
    const pan = mobile ? 0 : compact ? 0.5 : 0.72;
    const look = mobile ? 0 : compact ? 0.24 : 0.45;
    const camX = pointer.x * 0.18 * (1 - zoom * 0.5) + base.x * pan * zoom;
    const targetX = base.x * look * zoom;
    camera.position.set(camX, centerY - pointer.y * 0.08, camZ);
    camera.lookAt(targetX, centerY, 0);
  }

  function resize(vp) {
    applyLayout(vp);
  }

  return { scene, camera, resize, update };
}
