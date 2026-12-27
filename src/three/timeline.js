import * as THREE from 'three';
import {
  C,
  baseScene,
  solidMat,
  neonMat,
  makeGlow,
  makeRing,
  makeArrow,
  makeTickRing,
  makeDust,
  clamp01,
  smoothstep,
  lerp,
  easeOutCubic,
} from './helpers.js';

/**
 * TIMELINE — "The migration clock"
 * A giant astrolabe: 80 progress ticks around the rim fill with acid as you
 * scroll, four milestone markers light up one by one, and three hands sweep
 * across a core that warms from tangerine (the risk) to acid (the fix).
 */
export function createTimeline(stage) {
  const { scene, camera } = baseScene();

  const root = new THREE.Group();
  scene.add(root);

  const clock = new THREE.Group();
  root.add(clock);

  const TICKS = 80;
  const RIM = 2.34;

  // ---- dark static dial ------------------------------------------------
  const dial = makeTickRing(2.02, 60, { color: 0x3a2e5e, longEvery: 5, size: 0.04, depth: 0.02, longScale: 2.0 });
  clock.add(dial);

  const ringThin = makeRing(2.16, C.iris, { tube: 0.008, opacity: 0.32 });
  clock.add(ringThin);
  const ringInner = makeRing(1.36, C.iris, { tube: 0.007, opacity: 0.22 });
  clock.add(ringInner);
  const ringMid = makeRing(1.72, C.bone, { tube: 0.007, opacity: 0.16, arc: Math.PI * 1.7 });
  clock.add(ringMid);

  // tilted extra ring for depth
  const halo = makeRing(2.62, C.iris, { tube: 0.01, opacity: 0.3, arc: Math.PI * 1.35 });
  halo.rotation.set(1.05, 0.2, 0.25);
  clock.add(halo);
  const halo2 = makeRing(2.82, C.flare, { tube: 0.007, opacity: 0.22, arc: Math.PI * 1.1 });
  halo2.rotation.set(-0.7, 0.35, 0.6);
  clock.add(halo2);

  // ---- progress ticks ---------------------------------------------------
  const tickGeo = new THREE.BoxGeometry(0.032, 0.135, 0.03);
  const tickMat = neonMat(0xffffff, { transparent: true, opacity: 0.95 });
  const rimTicks = new THREE.InstancedMesh(tickGeo, tickMat, TICKS);
  rimTicks.frustumCulled = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < TICKS; i++) {
    const a = Math.PI / 2 - (i / TICKS) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * RIM, Math.sin(a) * RIM, 0);
    dummy.rotation.set(0, 0, a - Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rimTicks.setMatrixAt(i, dummy.matrix);
    rimTicks.setColorAt(i, new THREE.Color(0x3d3263));
  }
  rimTicks.instanceColor.needsUpdate = true;
  clock.add(rimTicks);

  const colDim = new THREE.Color(0x3d3263);
  const colAcid = new THREE.Color(C.acid);
  const colFlare = new THREE.Color(C.flare);
  const colIris = new THREE.Color(0x7464b8);

  // ---- four milestone markers --------------------------------------------
  const markers = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 2 - i * (Math.PI / 2);
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 2.02, Math.sin(a) * 2.02, 0.04);
    holder.rotation.z = a - Math.PI / 2;

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), neonMat(C.iris));
    gem.scale.set(0.85, 1.35, 0.85);
    holder.add(gem);
    const gemGlow = makeGlow(C.iris, 1.1, 0.25);
    holder.add(gemGlow);
    clock.add(holder);
    markers.push({ holder, gem, gemGlow });
  }

  // ---- three hands ------------------------------------------------------
  const handDefs = [
    { len: 1.62, color: C.acid, shaft: 0.024, head: 0.095, z: 0.18, base: 0.5, sweep: 1.35, speed: 0.12 },
    { len: 1.25, color: C.flare, shaft: 0.022, head: 0.08, z: 0.22, base: -1.1, sweep: -2.2, speed: -0.19 },
    { len: 0.86, color: C.iris, shaft: 0.018, head: 0.065, z: 0.26, base: 2.2, sweep: 2.7, speed: 0.3 },
  ];
  const hands = handDefs.map((h) => {
    const arrow = makeArrow(new THREE.Vector3(0, 1, 0), h.len, h.color, {
      shaft: h.shaft,
      head: h.head,
      headLen: 0.26,
      emissive: 1.05,
    });
    arrow.position.z = h.z;
    clock.add(arrow);
    const pivot = new THREE.Mesh(
      new THREE.SphereGeometry(h.z * 0.95 + 0.03, 16, 10),
      neonMat(h.color)
    );
    clock.add(pivot);
    // tip jewel
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(h.head * 0.95, 0), solidMat(h.color, { emissive: h.color, intensity: 1.1 }));
    jewel.position.set(0, h.len + 0.07, h.z);
    arrow.add(jewel);
    return { ...h, arrow, jewel };
  });

  // ---- core --------------------------------------------------------------
  const coreMat = solidMat(C.flare, { emissive: C.flare, intensity: 1.15, rough: 0.22, metal: 0.2 });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), coreMat);
  core.position.z = 0.05;
  clock.add(core);
  const coreCage = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.5, 0),
    neonMat(C.bone, { wireframe: true, transparent: true, opacity: 0.26, depthWrite: false, toneMapped: false })
  );
  coreCage.position.z = 0.05;
  clock.add(coreCage);
  const coreGlow = makeGlow(C.flare, 3.0, 0.4);
  coreGlow.position.z = 0.02;
  clock.add(coreGlow);

  // dust
  const dust = makeDust(80, 7.5, C.iris, 71, 0.045);
  root.add(dust);

  const cFlare = new THREE.Color(C.flare);
  const cAcid = new THREE.Color(C.acid);
  const cIris = new THREE.Color(C.iris);
  const tmpCol = new THREE.Color();

  // ---------------- layout ----------------------------------------------
  let base = { x: 1.86, y: -0.02, s: 0.9, z: 8.6 };
  function applyLayout(vp) {
    if (vp.mobile) {
      base = { x: 0, y: 2.16, s: 0.56, z: 13.4 };
    } else {
      const k = clamp01((vp.aspect - 0.95) / 0.55);
      base = { x: lerp(1.5, 1.88, k), y: -0.02, s: lerp(0.74, 0.9, k), z: lerp(9.4, 8.6, k) };
    }
    camera.position.set(0, 0, base.z);
    camera.lookAt(0, 0, 0);
    root.position.set(base.x, base.y, 0);
    root.scale.setScalar(base.s);
  }

  function update({ time, dt, progress, pointer, reduced }) {
    const p = clamp01(progress);
    const t = reduced ? 0 : time;

    // rim progress
    const lit = p * TICKS;
    for (let i = 0; i < TICKS; i++) {
      if (i < Math.floor(lit)) tmpCol.copy(colAcid);
      else if (i === Math.floor(lit)) tmpCol.copy(lit >= TICKS - 0.01 ? colAcid : colFlare);
      else if (i < Math.floor(lit) + 7) tmpCol.copy(colAcid).lerp(colIris, (i - lit) / 7 + 0.25);
      else tmpCol.copy(colDim);
      rimTicks.setColorAt(i, tmpCol);
    }
    rimTicks.instanceColor.needsUpdate = true;

    // milestone markers
    const activeIdx = Math.min(3, Math.floor(p * 4));
    markers.forEach((m, i) => {
      const isDone = i < activeIdx || p >= 0.999;
      const isActive = i === activeIdx;
      const col = isDone ? colAcid : isActive ? colFlare : colIris;
      m.gem.material.color.copy(col);
      m.gemGlow.material.color.copy(col);
      const s = isActive ? 1.12 + 0.18 * Math.sin(t * 4.2) : isDone ? 0.92 : 0.72;
      m.holder.scale.setScalar(s);
      m.gemGlow.material.opacity = isActive ? 0.5 + 0.2 * Math.sin(t * 4.2) : isDone ? 0.3 : 0.12;
      m.gem.rotation.z += dt * (isActive ? 1.6 : 0.4);
    });

    // core transitions risk → resilience
    const warm = smoothstep(0.0, 0.85, p);
    tmpCol.copy(cFlare).lerp(cAcid, warm);
    coreMat.color.copy(tmpCol);
    coreMat.emissive.copy(tmpCol);
    coreGlow.material.color.copy(tmpCol);
    coreMat.emissiveIntensity = 1.05 + 0.25 * Math.sin(t * 2.4);
    core.rotation.y = t * 0.45;
    core.rotation.x = t * 0.25;
    core.scale.setScalar(0.9 + 0.12 * Math.sin(t * 2.2) + smoothstep(0.9, 1, p) * 0.12);
    coreCage.rotation.y = -t * 0.3;
    coreCage.rotation.z = t * 0.2;
    coreCage.scale.setScalar(1 + 0.08 * Math.sin(t * 1.8));
    coreGlow.material.opacity = 0.3 + 0.08 * Math.sin(t * 2.2) + warm * 0.08;
    coreGlow.scale.setScalar(2.7 + 0.3 * Math.sin(t * 1.6));

    // hands
    hands.forEach((h, i) => {
      const ang = h.base + t * h.speed * (1 + p * 0.6) + p * h.sweep;
      h.arrow.rotation.z = ang;
      h.jewel.rotation.y = t * 1.2 + i;
    });

    // rotating outer furniture
    dial.rotation.z = t * 0.025 - p * 0.35;
    halo.rotation.z += dt * 0.05;
    halo2.rotation.z -= dt * 0.065;
    clock.rotation.y = -0.12 + pointer.x * 0.24 + Math.sin(t * 0.2) * 0.07 + p * 0.25;
    clock.rotation.x = 0.16 + Math.sin(t * 0.24) * 0.04 - pointer.y * 0.14;
    clock.rotation.z = Math.sin(t * 0.18) * 0.03;

    root.position.y = base.y + Math.sin(time * 0.6) * 0.05;
    dust.rotation.y = time * 0.03;

    camera.position.x = pointer.x * 0.2;
    camera.position.y = -pointer.y * 0.1;
    camera.lookAt(0, 0, 0);
  }

  function resize(vp) {
    applyLayout(vp);
  }

  return { scene, camera, resize, update };
}
