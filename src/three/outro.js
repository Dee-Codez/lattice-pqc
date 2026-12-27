import * as THREE from 'three';
import {
  C,
  baseScene,
  solidMat,
  neonMat,
  lineMat,
  makeGlow,
  makeRing,
  makeDust,
  clamp01,
  smoothstep,
  lerp,
} from './helpers.js';

/**
 * OUTRO — "The quantum-safe seal"
 * A twelve-node key star: acid and bone atoms joined to a radiant core,
 * wrapped in an iris wireframe icosahedron and three slow orbit rings.
 * It is the calm after the migration — locked, symmetric, at rest.
 */
export function createOutro(stage) {
  const { scene, camera } = baseScene();

  const root = new THREE.Group();
  scene.add(root);

  const seal = new THREE.Group();
  root.add(seal);

  const R = 1.34;
  const ico = new THREE.IcosahedronGeometry(R, 0);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(ico), lineMat(C.iris, 0.55));
  seal.add(edges);

  // unique icosahedron vertices
  const src = ico.attributes.position;
  const seen = new Map();
  const verts = [];
  for (let i = 0; i < src.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(src, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.set(key, true);
      verts.push(v);
    }
  }

  // atoms at the 12 vertices + spokes to the core
  const atoms = [];
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();
  verts.forEach((v, i) => {
    const color = i % 2 === 0 ? C.acid : C.bone;
    _dir.copy(v);
    const len = _dir.length();
    const spoke = new THREE.Mesh(
      unitCyl,
      solidMat(C.acid, {
        emissive: C.acid,
        intensity: 0.55,
        rough: 0.3,
        metal: 0.2,
        transparent: true,
        opacity: i % 2 === 0 ? 0.62 : 0.4,
      })
    );
    spoke.position.copy(v).multiplyScalar(0.5);
    spoke.quaternion.setFromUnitVectors(_up, _dir.clone().normalize());
    spoke.scale.set(0.018, len, 0.018);
    seal.add(spoke);

    const atom = new THREE.Mesh(
      i % 3 === 0 ? new THREE.IcosahedronGeometry(0.125, 1) : new THREE.OctahedronGeometry(0.14, 0),
      solidMat(color, { emissive: color, intensity: 0.46, rough: 0.3, metal: 0.15 })
    );
    atom.position.copy(v);
    atom.userData.spin = 0.3 + (i % 4) * 0.16;
    seal.add(atom);
    atoms.push(atom);
  });

  // outer wireframe shell (irregular icosahedron detail 1)
  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.02, 1),
    neonMat(C.iris, { wireframe: true, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  seal.add(shell);

  // glowing core
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.36, 2),
    solidMat(C.acid, { emissive: C.acid, intensity: 0.45, rough: 0.3, metal: 0.15 })
  );
  seal.add(core);
  const coreCage = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.6, 0),
    neonMat(C.bone, { wireframe: true, transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false })
  );
  seal.add(coreCage);
  const coreGlow = makeGlow(C.acid, 3.0, 0.24);
  seal.add(coreGlow);
  const warmGlow = makeGlow(C.flare, 2.6, 0.2);
  seal.add(warmGlow);

  // rings + satellites
  const ringA = makeRing(2.15, C.iris, { tube: 0.014, opacity: 0.55 });
  ringA.rotation.set(1.12, 0.22, 0.28);
  root.add(ringA);
  const ringB = makeRing(2.42, C.acid, { tube: 0.011, opacity: 0.42, arc: Math.PI * 1.7 });
  ringB.rotation.set(-0.86, -0.4, 0.9);
  root.add(ringB);
  const ringC = makeRing(1.72, C.flare, { tube: 0.009, opacity: 0.34, arc: Math.PI * 1.25 });
  ringC.rotation.set(0.45, 1.0, -0.5);
  root.add(ringC);

  const satGeo = new THREE.TetrahedronGeometry(0.1, 0);
  const sats = [];
  [
    [ringA, C.acid, 0],
    [ringA, C.bone, Math.PI],
    [ringA, C.acid, Math.PI * 0.5],
    [ringB, C.flare, 0.7],
    [ringB, C.iris, Math.PI + 0.7],
    [ringC, C.acid, 2.1],
    [ringC, C.bone, 4.2],
  ].forEach(([ring, color, offset], i) => {
    const m = new THREE.Mesh(satGeo, neonMat(color));
    m.userData = { ring, offset, radius: ring.geometry.parameters.radius, phase: i * 1.3 };
    root.add(m);
    sats.push(m);
  });

  const dust = makeDust(100, 8, C.iris, 101, 0.045);
  root.add(dust);

  // ---- layout ----------------------------------------------------------
  let base = { x: 1.88, y: 0.02, s: 0.94, z: 8.6 };
  function applyLayout(vp) {
    if (vp.mobile) {
      base = { x: 0, y: 2.0, s: 0.54, z: 13.4 };
    } else {
      const k = clamp01((vp.aspect - 0.95) / 0.55);
      base = { x: lerp(1.3, 1.88, k), y: 0.02, s: lerp(0.75, 0.94, k), z: lerp(9.4, 8.6, k) };
    }
    camera.position.set(0, 0, base.z);
    camera.lookAt(0, 0, 0);
    root.position.set(base.x, base.y, 0);
    root.scale.setScalar(base.s);
  }

  function update({ time, dt, progress, pointer, reduced }) {
    const p = clamp01(progress);
    const t = reduced ? 0 : time;
    const arrival = smoothstep(0.0, 1.0, p);
    const bob = Math.sin(t * 0.65) * 0.06;

    root.position.y = base.y + bob + (1 - arrival) * 0.25;
    root.scale.setScalar(base.s * (1 + Math.sin(t * 0.9) * 0.012));

    seal.rotation.y = t * 0.17 + pointer.x * 0.25 + p * 0.5;
    seal.rotation.x = 0.16 + Math.sin(t * 0.25) * 0.06 - pointer.y * 0.12;
    seal.rotation.z = Math.sin(t * 0.2) * 0.04;

    edges.material.opacity = 0.45 + 0.1 * Math.sin(t * 1.4);
    shell.rotation.y = -t * 0.09;
    shell.rotation.x = t * 0.05;
    shell.material.opacity = 0.1 + 0.04 * Math.sin(t * 1.2);

    core.rotation.y = t * 0.5;
    core.rotation.x = t * 0.28;
    core.scale.setScalar(0.92 + 0.06 * Math.sin(t * 2.0));
    coreCage.rotation.y = -t * 0.32;
    coreCage.rotation.z = t * 0.2;
    coreGlow.material.opacity = 0.19 + 0.05 * Math.sin(t * 2.0);
    coreGlow.scale.setScalar(2.9 + 0.25 * Math.sin(t * 1.5));
    warmGlow.material.opacity = 0.16 + 0.06 * Math.sin(t * 1.3 + 1);
    warmGlow.scale.setScalar(2.4 + 0.25 * Math.sin(t * 1.7));

    atoms.forEach((a, i) => {
      a.rotation.y = t * a.userData.spin + i;
      a.rotation.x = t * a.userData.spin * 0.6;
      const s = 1 + 0.12 * Math.sin(t * 1.9 + i * 0.9);
      a.scale.setScalar(s);
    });

    ringA.rotation.z += dt * 0.05;
    ringB.rotation.z -= dt * 0.08;
    ringC.rotation.z += dt * 0.12;
    for (const s of sats) {
      const d = s.userData;
      const a = t * (0.3 + d.radius * 0.05) + d.offset + d.phase * 0.17;
      s.position.set(Math.cos(a) * d.radius, Math.sin(a) * d.radius, 0).applyQuaternion(d.ring.quaternion);
      s.quaternion.copy(d.ring.quaternion);
      s.rotateZ(t * 0.45 + d.phase);
    }

    dust.rotation.y = t * 0.03;
    dust.rotation.x = Math.sin(t * 0.12) * 0.1;

    camera.position.x = pointer.x * 0.18;
    camera.position.y = -pointer.y * 0.1;
    camera.lookAt(0, 0, 0);
  }

  function resize(vp) {
    applyLayout(vp);
  }

  return { scene, camera, resize, update };
}
