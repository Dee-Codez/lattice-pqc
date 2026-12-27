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
  clamp01,
  easeOutCubic,
  lerp,
} from './helpers.js';

/**
 * HERO — "The Lattice Key"
 * A body-centred cubic crystal: acid corner atoms, tangerine body-centres,
 * iris bonds, with one glowing short vector and two slow gyroscope rings.
 */
export function createHero(stage) {
  const { scene, camera } = baseScene();

  const root = new THREE.Group();
  scene.add(root);

  const crystal = new THREE.Group();
  root.add(crystal);

  const S = 1.45; // half-extent of the corner grid
  const cell = S; // cell size
  const half = S / 2;

  // ---- atoms ---------------------------------------------------------
  const atomGeo = new THREE.IcosahedronGeometry(0.085, 1);
  const acidMat = solidMat(C.acid, { emissive: C.acid, intensity: 0.55, rough: 0.3, metal: 0.1 });
  const corners = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) corners.push(new THREE.Vector3(x * half, y * half, z * half));
  const cornerMesh = new THREE.InstancedMesh(atomGeo, acidMat, corners.length);
  const dummy = new THREE.Object3D();
  corners.forEach((p, i) => {
    dummy.position.copy(p);
    dummy.rotation.set(i * 0.7, i * 0.4, i * 0.2);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    cornerMesh.setMatrixAt(i, dummy.matrix);
  });
  crystal.add(cornerMesh);

  const centreGeo = new THREE.OctahedronGeometry(0.145, 0);
  const flareMat = solidMat(C.flare, { emissive: C.flare, intensity: 0.7, rough: 0.28, metal: 0.15 });
  const centres = [];
  for (let x = 0; x < 2; x++)
    for (let y = 0; y < 2; y++)
      for (let z = 0; z < 2; z++)
        centres.push(new THREE.Vector3(x * cell - half, y * cell - half, z * cell - half));
  const centreMesh = new THREE.InstancedMesh(centreGeo, flareMat, centres.length);
  centres.forEach((p, i) => {
    dummy.position.copy(p);
    dummy.rotation.set(0.5 + i * 0.3, i * 0.6, 0.2);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    centreMesh.setMatrixAt(i, dummy.matrix);
  });
  crystal.add(centreMesh);

  // ---- bonds: each body-centre links to its cell's eight corners ----
  const bondPositions = [];
  for (const c of centres) {
    for (let sx = -1; sx <= 1; sx += 2)
      for (let sy = -1; sy <= 1; sy += 2)
        for (let sz = -1; sz <= 1; sz += 2) {
          bondPositions.push(c.x, c.y, c.z, c.x + (sx * half) / 2, c.y + (sy * half) / 2, c.z + (sz * half) / 2);
        }
  }
  const bondGeo = new THREE.BufferGeometry();
  bondGeo.setAttribute('position', new THREE.Float32BufferAttribute(bondPositions, 3));
  const bonds = new THREE.LineSegments(bondGeo, lineMat(C.iris, 0.42));
  crystal.add(bonds);

  // Outer cage edges
  const cageGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(S * 2, S * 2, S * 2));
  const cage = new THREE.LineSegments(cageGeo, lineMat(C.acid, 0.2));
  crystal.add(cage);

  // ---- one luminous short vector, origin → body centre ----------------
  const shortDir = new THREE.Vector3(1, 1, 1);
  const shortVec = makeArrow(shortDir, Math.sqrt(3) * half, C.acid, {
    shaft: 0.036,
    head: 0.105,
    headLen: 0.22,
    emissive: 0.85,
  });
  crystal.add(shortVec);

  // Origin atom
  const originAtom = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.13, 2),
    solidMat(C.bone, { emissive: C.bone, intensity: 0.9, rough: 0.2 })
  );
  crystal.add(originAtom);

  // ---- core glow -------------------------------------------------------
  const coreGlow = makeGlow(C.flare, 2.5, 0.26);
  root.add(coreGlow);
  const acidHalo = makeGlow(C.acid, 4.8, 0.06);
  root.add(acidHalo);

  // ---- gyroscope rings ------------------------------------------------
  const gyro = new THREE.Group();
  root.add(gyro);
  const ringA = makeRing(2.78, C.iris, { tube: 0.012, opacity: 0.5 });
  ringA.rotation.set(1.12, 0.22, 0.28);
  gyro.add(ringA);
  const ringB = makeRing(2.98, C.flare, { tube: 0.01, opacity: 0.4, arc: Math.PI * 1.72 });
  ringB.rotation.set(-0.86, -0.4, 0.9);
  gyro.add(ringB);
  const ringC = makeRing(2.3, C.acid, { tube: 0.008, opacity: 0.28, arc: Math.PI * 1.25 });
  ringC.rotation.set(0.45, 1.0, -0.5);
  gyro.add(ringC);

  // Satellites riding the rings
  const sats = [];
  const satGeo = new THREE.TetrahedronGeometry(0.085, 0);
  [
    [ringA, C.acid, 0],
    [ringA, C.bone, Math.PI],
    [ringB, C.flare, 0.7],
    [ringB, C.iris, Math.PI + 0.7],
    [ringC, C.acid, 2.1],
  ].forEach(([ring, color, offset], i) => {
    const m = new THREE.Mesh(satGeo, neonMat(color));
    m.userData = { ring, offset, radius: ring.geometry.parameters.radius, phase: i * 1.3 };
    gyro.add(m);
    sats.push(m);
  });

  // floating dust
  const dust = makeDust(75, 7.5, C.iris, 7, 0.045);
  root.add(dust);

  // ---- responsive layout ----------------------------------------------
  let base = { x: 1.96, y: 0.05, s: 0.9, z: 8.6 };
  function applyLayout(vp) {
    if (vp.mobile) {
      base = vp.h < 720 ? { x: 0, y: -2.16, s: 0.57, z: 13.4 } : { x: 0, y: -1.92, s: 0.66, z: 13.4 };
    } else {
      const k = clamp01((vp.aspect - 0.9) / 0.6);
      base = {
        x: lerp(1.15, 1.96, k),
        y: 0.05,
        s: lerp(0.72, 0.9, k),
        z: lerp(9.7, 8.6, k),
      };
    }
    camera.position.set(0, 0, base.z);
    camera.lookAt(0, 0, 0);
    root.position.set(base.x, base.y, 0);
    root.scale.setScalar(base.s);
  }

  let intro = 0;
  let spin = 0;
  let entered = false;

  function update({ time, dt, progress, pointer, reduced }) {
    if (!reduced) intro = Math.min(1, intro + dt / 1.5);
    const enter = easeOutCubic(intro);
    const p = progress;

    // scroll pushes the crystal up and spins it further
    spin += dt * (0.16 + p * 0.4);
    const baseY = base.y + p * 1.25;
    root.position.y = baseY + Math.sin(time * 0.7) * 0.06;
    root.position.x = base.x - p * 0.25;
    const introScale = lerp(0.55, 1, enter) * (1 - p * 0.14);
    root.scale.setScalar(base.s * introScale);

    const ry = spin + (1 - enter) * 1.6 + pointer.x * 0.28;
    const rx = -0.34 + Math.sin(time * 0.26) * 0.07 - pointer.y * 0.14;
    crystal.rotation.set(rx, ry, Math.sin(time * 0.2) * 0.06);
    crystal.scale.setScalar(1 + Math.sin(time * 1.25) * 0.012);

    // pulse the short vector gently
    const pulse = 0.86 + 0.14 * Math.sin(time * 2.1);
    shortVec.scale.y = pulse;
    shortVec.userData.tip.material.opacity = 0.45 + 0.2 * Math.sin(time * 2.4);
    shortVec.userData.material.emissiveIntensity = 0.8 + 0.2 * Math.sin(time * 2.1);
    originAtom.rotation.y = time * 0.5;
    originAtom.rotation.x = time * 0.2;

    coreGlow.material.opacity = 0.22 + 0.07 * Math.sin(time * 1.9);
    acidHalo.material.opacity = 0.055 + 0.02 * Math.sin(time * 1.1);
    coreGlow.scale.setScalar(2.3 + 0.25 * Math.sin(time * 1.5));

    gyro.rotation.z = time * 0.07;
    gyro.rotation.x = Math.sin(time * 0.21) * 0.08;
    ringA.rotation.z += dt * 0.06;
    ringB.rotation.z -= dt * 0.09;
    ringC.rotation.z += dt * 0.13;

    for (const s of sats) {
      const d = s.userData;
      const a = time * (0.36 + d.radius * 0.06) + d.offset + d.phase * 0.15;
      s.position.set(Math.cos(a) * d.radius, Math.sin(a) * d.radius, 0).applyQuaternion(d.ring.quaternion);
      s.quaternion.copy(d.ring.quaternion);
      s.rotateZ(time * 0.4 + d.phase);
    }

    dust.rotation.y = time * 0.03;
    dust.rotation.x = Math.sin(time * 0.12) * 0.1;

    camera.position.x = pointer.x * 0.18;
    camera.position.y = -pointer.y * 0.12 - p * 0.25;
    camera.lookAt(0, 0, 0);
  }

  function resize(vp) {
    applyLayout(vp);
  }

  function onEnter() {
    // Play the assemble intro once; when the hero returns as an incoming
    // morph scene it should keep its current pose instead of popping back.
    if (!entered) {
      entered = true;
      intro = 0;
    }
  }

  return { scene, camera, resize, update, onEnter };
}
