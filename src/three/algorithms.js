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
  makeArrow,
  makeDust,
  clamp01,
  smoothstep,
  lerp,
  easeOutCubic,
} from './helpers.js';

/**
 * ALGORITHMS — three objects for three standards.
 *  0 · ML-KEM  → a compact key-lattice with a wandering short vector
 *  1 · ML-DSA  → a looping signature knot strung with luminous markers
 *  2 · SLH-DSA → a branching hash tree
 * Progress runs 0→1 and maps to a continuous morph position (0→2):
 * during each horizontal slide the outgoing figure spirals into a glowing
 * core and the incoming figure unfolds out of it, so the trio shape-shifts
 * with the scroll instead of snapping.
 */
export function createAlgorithms(stage) {
  const { scene, camera } = baseScene();

  const root = new THREE.Group();
  scene.add(root);

  const groups = [];

  // =====================================================================
  //  0 — ML-KEM : compact lattice block
  // =====================================================================
  {
    const g = new THREE.Group();
    root.add(g);

    const block = new THREE.Group();
    g.add(block);

    const N = 4;
    const sp = 0.46;
    const half = ((N - 1) * sp) / 2; // 0.69
    const nodes = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.058, 12, 8),
      neonMat(C.acid),
      N * N * N
    );
    const d = new THREE.Object3D();
    let n = 0;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++)
        for (let k = 0; k < N; k++) {
          d.position.set(i * sp - half, j * sp - half, k * sp - half);
          d.updateMatrix();
          nodes.setMatrixAt(n++, d.matrix);
        }
    block.add(nodes);

    const ep = [];
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++)
        for (let k = 0; k < N; k++) {
          const x = i * sp - half,
            y = j * sp - half,
            z = k * sp - half;
          if (i < N - 1) ep.push(x, y, z, x + sp, y, z);
          if (j < N - 1) ep.push(x, y, z, x, y + sp, z);
          if (k < N - 1) ep.push(x, y, z, x, y, z + sp);
        }
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
    const edges = new THREE.LineSegments(eg, lineMat(C.iris, 0.34));
    block.add(edges);

    const cage = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(half * 2, half * 2, half * 2)),
      lineMat(C.acid, 0.28)
    );
    block.add(cage);

    // a short lattice vector, lit from within
    const start = new THREE.Vector3(-half, -half, -half);
    const vec = new THREE.Vector3(sp, sp, 0);
    const arrow = makeArrow(vec, vec.length(), C.flare, {
      shaft: 0.046,
      head: 0.145,
      headLen: 0.24,
      emissive: 0.62,
    });
    arrow.position.copy(start);
    block.add(arrow);

    const glow = makeGlow(C.acid, 3.8, 0.26);
    g.add(glow);
    const warm = makeGlow(C.flare, 1.9, 0.28);
    warm.position.copy(start).add(vec.clone().multiplyScalar(0.5));
    block.add(warm);

    const r1 = makeRing(1.72, C.iris, { tube: 0.012, opacity: 0.46 });
    r1.rotation.set(1.15, 0.2, 0.3);
    g.add(r1);
    const r2 = makeRing(1.98, C.acid, { tube: 0.009, opacity: 0.3, arc: Math.PI * 1.55 });
    r2.rotation.set(-0.75, 0.4, 0.4);
    g.add(r2);
    const r3 = makeRing(1.4, C.bone, { tube: 0.007, opacity: 0.22, arc: Math.PI * 1.25 });
    r3.rotation.set(0.4, 1.1, -0.3);
    g.add(r3);

    // loose orbiting key-bits
    const sats = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.085, 0), neonMat(C.bone), 6);
    g.add(sats);

    groups.push({
      group: g,
      update({ time, dt, local, pointer, reduced }) {
        const t = reduced ? 0 : time;
        const ptr = pointer;
        g.rotation.y = -0.62 + t * 0.26 + local * 0.55 + ptr.x * 0.25;
        g.rotation.x = 0.4 + Math.sin(t * 0.27) * 0.06 + ptr.y * 0.1;
        g.rotation.z = 0.06;
        block.scale.setScalar(1 + Math.sin(t * 1.4) * 0.016);
        arrow.scale.y = 0.86 + 0.14 * Math.sin(t * 2.6);
        arrow.userData.tip.material.opacity = 0.55 + 0.2 * Math.sin(t * 2.6);
        glow.material.opacity = 0.22 + 0.07 * Math.sin(t * 1.7);
        warm.material.opacity = 0.24 + 0.07 * Math.sin(t * 2.4);
        r1.rotation.z += dt * 0.07;
        r2.rotation.z -= dt * 0.1;
        r3.rotation.z += dt * 0.13;
        for (let i = 0; i < 6; i++) {
          const a = t * 0.45 + i * 1.047;
          const rr = 1.72;
          const p = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, 0).applyQuaternion(r1.quaternion);
          d.position.copy(p);
          d.rotation.set(t + i, t * 0.7 + i, i * 0.4);
          d.scale.setScalar(0.85 + 0.15 * Math.sin(t * 2 + i));
          d.updateMatrix();
          sats.setMatrixAt(i, d.matrix);
        }
        sats.instanceMatrix.needsUpdate = true;
      },
    });
  }

  // =====================================================================
  //  1 — ML-DSA : signature knot
  // =====================================================================
  {
    const g = new THREE.Group();
    root.add(g);
    const d = new THREE.Object3D();

    const knot = new THREE.Group();
    g.add(knot);

    // main looping stroke
    const mainGeo = new THREE.TorusKnotGeometry(1.04, 0.058, 280, 10, 2, 3);
    const main = new THREE.Mesh(mainGeo, neonMat(C.iris));
    knot.add(main);

    // thin companion stroke
    const companion = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.04, 0.016, 220, 6, 2, 5),
      neonMat(C.acid, { transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
    );
    knot.add(companion);

    // markers threaded along the knot, like nodes in a signature
    const MARKERS = 44;
    const marks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.082, 0), neonMat(0xffffff), MARKERS);
    const markCols = [new THREE.Color(C.bone), new THREE.Color(C.acid), new THREE.Color(C.bone), new THREE.Color(C.ember)];
    const _pos = new THREE.Vector3();
    for (let i = 0; i < MARKERS; i++) {
      const u = (i / MARKERS) * Math.PI * 2 * 2; // p = 2
      const cu = Math.cos(u),
        su = Math.sin(u);
      const q = (3 / 2) * u;
      const cs = Math.cos(q);
      _pos.set(1.04 * (2 + cs) * 0.5 * cu, 1.04 * (2 + cs) * 0.5 * su, 1.04 * Math.sin(q) * 0.5);
      d.position.copy(_pos);
      d.rotation.set(i * 0.7, i * 0.4, i * 0.2);
      const big = i % 4 === 0;
      d.scale.setScalar(big ? 1.25 : 0.82);
      d.updateMatrix();
      marks.setMatrixAt(i, d.matrix);
      marks.setColorAt(i, markCols[i % markCols.length]);
    }
    marks.instanceColor.needsUpdate = true;
    knot.add(marks);

    const core = makeGlow(C.iris, 2.6, 0.42);
    g.add(core);
    const warm = makeGlow(C.flare, 1.6, 0.3);
    g.add(warm);

    const ringDefs = [
      { r: 1.82, color: C.bone, tube: 0.008, op: 0.3, rot: [1.05, 0.2, 0.15], speed: 0.06, arc: Math.PI * 2 },
      { r: 2.02, color: C.acid, tube: 0.012, op: 0.35, rot: [-0.7, 0.45, 0.55], speed: -0.07, arc: Math.PI * 1.45 },
      { r: 1.55, color: C.flare, tube: 0.009, op: 0.42, rot: [0.35, 1.15, -0.25], speed: 0.09, arc: Math.PI * 1.2 },
    ];
    const rings = ringDefs.map((s) => {
      const m = makeRing(s.r, s.color, { tube: s.tube, opacity: s.op, arc: s.arc });
      m.rotation.set(...s.rot);
      g.add(m);
      return { m, ...s };
    });

    groups.push({
      group: g,
      update({ time, dt, local, pointer, reduced }) {
        const t = reduced ? 0 : time;
        g.rotation.y = 0.2 + t * 0.3 + local * 0.75 + pointer.x * 0.25;
        g.rotation.x = 0.28 + Math.sin(t * 0.31) * 0.1 + pointer.y * 0.1;
        g.rotation.z = Math.sin(t * 0.22) * 0.08;
        knot.scale.setScalar(1 + Math.sin(t * 1.5) * 0.028);
        companion.rotation.z = t * 0.25;
        companion.rotation.y = t * 0.18;
        core.material.opacity = 0.36 + 0.12 * Math.sin(t * 2.1);
        warm.material.opacity = 0.24 + 0.1 * Math.sin(t * 1.6 + 1);
        warm.scale.setScalar(1.4 + 0.25 * Math.sin(t * 1.3));
        for (const r of rings) r.m.rotation.z += dt * r.speed;
      },
    });
  }

  // =====================================================================
  //  2 — SLH-DSA : hash tree
  // =====================================================================
  {
    const g = new THREE.Group();
    root.add(g);
    const d = new THREE.Object3D();

    const tree = new THREE.Group();
    g.add(tree);

    const DEPTH = 4;
    const topY = 1.16;
    const gapY = 0.62;
    const width = 2.7;
    const levels = [];
    const allNodes = [];

    for (let d = 0; d <= DEPTH; d++) {
      const n = 1 << d;
      const level = [];
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? 0 : ((i - (n - 1) / 2) / (n - 1)) * width;
        const z = d >= 3 ? Math.sin(i * 2.1 + d) * 0.24 * (d - 2) : 0;
        const y = topY - d * gapY;
        level.push(new THREE.Vector3(x, y, z));
      }
      levels.push(level);
      allNodes.push(...level);
    }

    // branches as thin cylinders
    const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
    const branchMat = solidMat(C.flare, { emissive: C.flare, intensity: 1.0, rough: 0.35, metal: 0.1, transparent: true, opacity: 0.86 });
    const branchMat2 = solidMat(C.ember, { emissive: C.ember, intensity: 0.95, rough: 0.35, metal: 0.1, transparent: true, opacity: 0.76 });
    const _up = new THREE.Vector3(0, 1, 0);
    const _dir = new THREE.Vector3();
    for (let d = 0; d < DEPTH; d++) {
      levels[d].forEach((parent, i) => {
        [i * 2, i * 2 + 1].forEach((ci) => {
          const child = levels[d + 1][ci];
          _dir.subVectors(child, parent);
          const len = _dir.length();
          const mesh = new THREE.Mesh(unitCyl, d === 0 ? branchMat : branchMat2);
          mesh.position.copy(parent).addScaledVector(_dir, 0.5);
          mesh.quaternion.setFromUnitVectors(_up, _dir.clone().normalize());
          const rad = d === 0 ? 0.03 : 0.022 - d * 0.002;
          mesh.scale.set(rad, len, rad);
          tree.add(mesh);
        });
      });
    }

    // nodes
    const nodeGeo = new THREE.OctahedronGeometry(0.105, 0);
    const inner = allNodes.slice(0, 15); // depths 0..3 minus root handled separately
    const nodes = new THREE.InstancedMesh(nodeGeo, neonMat(0xffffff), inner.length);
    const rootPos = levels[0][0];
    inner.forEach((p, i) => {
      const isLeafParent = i >= 7;
      d.position.copy(p);
      d.rotation.set(i * 0.5, i * 0.35, 0.2);
      d.scale.setScalar(i === 14 ? 1.2 : 1 - (i >= 7 ? 0.1 : 0));
      d.updateMatrix();
      nodes.setMatrixAt(i, d.matrix);
      const c = i === 0 ? new THREE.Color(C.flare) : isLeafParent ? new THREE.Color(C.iris) : new THREE.Color(C.bone);
      nodes.setColorAt(i, c);
    });
    nodes.instanceColor.needsUpdate = true;
    // depth 0..3 nodes: allNodes indices 0..14, root included -> move root slightly? Replace root with bigger mesh, hide index 0 mesh (scale 0)
    tree.add(nodes);

    // leaves — acid diamonds
    const leaves = levels[DEPTH];
    const leafMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.12, 0), neonMat(0xffffff), leaves.length);
    leaves.forEach((p, i) => {
      d.position.copy(p);
      d.rotation.set(0.4, i * 0.6, 0.4);
      d.scale.setScalar(0.9 + 0.2 * (i % 3));
      d.updateMatrix();
      leafMesh.setMatrixAt(i, d.matrix);
      leafMesh.setColorAt(i, new THREE.Color(i % 4 === 0 ? C.bone : C.acid));
    });
    leafMesh.instanceColor.needsUpdate = true;
    tree.add(leafMesh);

    // root crown
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 0),
      solidMat(C.flare, { emissive: C.flare, intensity: 1.25, rough: 0.25 })
    );
    crown.position.copy(rootPos);
    tree.add(crown);
    const crownGlow = makeGlow(C.flare, 2.3, 0.55);
    crownGlow.position.copy(rootPos);
    tree.add(crownGlow);
    const leafHalo = makeGlow(C.acid, 3.6, 0.2);
    leafHalo.position.set(0, -1.28, 0);
    tree.add(leafHalo);

    // drifting "hash" seeds orbiting the tree
    const seeds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.085, 0.085, 0.085), neonMat(C.bone), 9);
    tree.add(seeds);

    // enclosing ring
    const r1 = makeRing(1.95, C.iris, { tube: 0.011, opacity: 0.36 });
    r1.rotation.set(1.2, 0.1, 0.2);
    g.add(r1);
    const r2 = makeRing(2.15, C.acid, { tube: 0.008, opacity: 0.22, arc: Math.PI * 1.3 });
    r2.rotation.set(-0.6, 0.5, 0.4);
    g.add(r2);

    groups.push({
      group: g,
      update({ time, dt, local, pointer, reduced }) {
        const t = reduced ? 0 : time;
        g.rotation.y = -0.25 + Math.sin(t * 0.32) * 0.42 + local * 0.5 + pointer.x * 0.22;
        g.rotation.x = 0.12 + pointer.y * 0.08;
        g.rotation.z = Math.sin(t * 0.25) * 0.03;
        tree.scale.setScalar(1 + Math.sin(t * 1.3) * 0.018);
        crown.rotation.y = t * 0.8;
        crown.rotation.x = t * 0.35;
        crownGlow.material.opacity = 0.48 + 0.14 * Math.sin(t * 2.2);
        leafHalo.material.opacity = 0.16 + 0.06 * Math.sin(t * 1.8);
        leafMesh.rotation.y = 0;
        for (let i = 0; i < 9; i++) {
          const a = t * (0.35 + (i % 3) * 0.06) + (i / 9) * Math.PI * 2;
          const rr = 1.65 + (i % 3) * 0.24;
          const x = Math.cos(a) * rr;
          const z = Math.sin(a) * rr * 0.72;
          const y = -1.12 + (i / 9) * 2.35 + Math.sin(t * 0.7 + i) * 0.12;
          d.position.set(x, y, z);
          d.rotation.set(t + i, t * 0.6 + i, 0);
          d.scale.setScalar(0.8 + 0.25 * Math.sin(t * 1.8 + i));
          d.updateMatrix();
          seeds.setMatrixAt(i, d.matrix);
        }
        seeds.instanceMatrix.needsUpdate = true;
        r1.rotation.z += dt * 0.045;
        r2.rotation.z -= dt * 0.06;
      },
    });
  }

  const dust = makeDust(75, 8, C.iris, 51, 0.04);
  root.add(dust);

  // ---------------- morph core ------------------------------------------
  // While a panel slides, the outgoing figure implodes into this glowing
  // core and the incoming figure unfolds out of it. Accent colours blend
  // from the old standard to the new one.
  const accents = [new THREE.Color(C.acid), new THREE.Color(C.iris), new THREE.Color(C.flare)];
  const fx = new THREE.Group();
  fx.visible = false;
  root.add(fx);

  const fxGlow = makeGlow(0xffffff, 2.2, 0);
  fx.add(fxGlow);

  const fxRingMat = new THREE.MeshBasicMaterial({
    color: C.bone,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const fxRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.021, 8, 140), fxRingMat);
  fx.add(fxRing);

  const fxRing2Mat = fxRingMat.clone();
  const fxRing2 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.01, 6, 110, Math.PI * 1.38), fxRing2Mat);
  fx.add(fxRing2);

  const SPARKS = 30;
  const sparkSeeds = [];
  {
    // deterministic pseudo-random burst
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < SPARKS; i++) {
      sparkSeeds.push({
        angle: (i / SPARKS) * Math.PI * 2 + (rnd() - 0.5) * 0.4,
        radius: 0.78 + rnd() * 0.5,
        z: (rnd() - 0.5) * 0.9,
        twist: (rnd() > 0.5 ? 1 : -1) * (0.9 + rnd() * 1.3),
        spin: 0.6 + rnd() * 1.1,
        size: 0.65 + rnd() * 0.75,
      });
    }
  }
  const fxSparks = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.062, 0),
    neonMat(0xffffff, { transparent: true, opacity: 0 }),
    SPARKS
  );
  fxSparks.frustumCulled = false;
  fx.add(fxSparks);

  const fxDummy = new THREE.Object3D();
  const fxColor = new THREE.Color();

  // ---------------- layout ----------------------------------------------
  let base = { x: 1.95, y: -0.02, s: 0.94, z: 8.6 };
  function applyLayout(vp) {
    if (vp.mobile) {
      base = { x: 0, y: 2.24, s: 0.68, z: 13.4 };
    } else {
      const k = clamp01((vp.aspect - 0.95) / 0.55);
      base = { x: lerp(1.55, 1.95, k), y: -0.02, s: lerp(0.76, 0.94, k), z: lerp(9.4, 8.6, k) };
    }
    camera.position.set(0, 0, base.z);
    camera.lookAt(0, 0, 0);
    root.position.set(base.x, base.y, 0);
    root.scale.setScalar(base.s);
  }

  function update(ctx) {
    const { time, progress, pointer } = ctx;
    const p = clamp01(progress);

    // continuous morph position: 0 (ML-KEM) → 1 (ML-DSA) → 2 (SLH-DSA).
    // Holds sit exactly on integers; slides travel between them.
    const pos = Math.min(2, Math.max(0, p * 2));
    const nearest = Math.round(pos);
    const hold = Math.abs(pos - nearest) < 0.0008;

    groups.forEach((g) => {
      g.group.visible = false;
    });

    if (hold) {
      const idx = Math.min(2, Math.max(0, nearest));
      const g = groups[idx];
      g.group.visible = true;
      g.group.scale.setScalar(1);
      g.update({ ...ctx, local: 0.5 });
      fx.visible = false;
      root.rotation.z = 0;
    } else {
      const i = Math.min(1, Math.max(0, Math.floor(pos)));
      const m = clamp01(pos - i);
      const sin = Math.sin(Math.PI * m);
      const pulse = Math.pow(sin, 1.5);
      const cOut = accents[i];
      const cIn = accents[i + 1];
      fxColor.copy(cOut).lerp(cIn, m);

      fx.visible = true;

      if (m < 0.5) {
        // outgoing figure spirals down into the core (accelerating shrink)
        const g = groups[i];
        g.group.visible = true;
        g.update({ ...ctx, local: 0.5 });
        const k = m / 0.5;
        const e = k * k * (1.4 - 0.4 * k);
        g.group.scale.setScalar(1 - 0.93 * e);
        g.group.rotation.y += k * 3.1;
        g.group.rotation.z += k * 1.35;
        g.group.rotation.x += k * 0.55;
      } else {
        // incoming figure unfolds out of the core (decelerating growth)
        const g = groups[i + 1];
        g.group.visible = true;
        g.update({ ...ctx, local: 0.5 });
        const k = (m - 0.5) / 0.5;
        const e = 1 - Math.pow(1 - k, 3);
        const r = 1 - k;
        g.group.scale.setScalar(0.07 + 0.93 * e);
        g.group.rotation.y -= r * 2.9;
        g.group.rotation.z -= r * 1.25;
        g.group.rotation.x -= r * 0.5;
      }

      // bright core flash + energy rings bridging the two shapes
      fxGlow.material.color.copy(fxColor);
      fxGlow.material.opacity = pulse * 0.52;
      fxGlow.scale.setScalar(1.05 + 1.55 * sin);

      const ringMix = 0.5 - 0.5 * Math.cos(Math.PI * m); // smooth 0→1
      const ringScale = 0.2 + 1.65 * ringMix;
      fxRingMat.color.copy(fxColor);
      fxRingMat.opacity = Math.pow(sin, 1.05) * 0.72;
      fxRing.scale.setScalar(ringScale);
      fxRing.rotation.set(Math.PI / 2 - 0.42 + m * 0.85, m * 1.45, m * 2.1);

      fxRing2Mat.color.copy(fxColor);
      fxRing2Mat.opacity = Math.pow(sin, 1.3) * 0.48;
      fxRing2.scale.setScalar(ringScale * 0.76);
      fxRing2.rotation.set(0.5 + m * 1.15, -m * 1.25, m * 2.45);

      // sparks thrown out at the hand-over
      fxSparks.material.color.copy(fxColor);
      fxSparks.material.opacity = Math.pow(sin, 0.8) * 0.95;
      for (let s = 0; s < SPARKS; s++) {
        const sd = sparkSeeds[s];
        const rr = 0.16 + sd.radius * (0.2 + 1.85 * Math.pow(sin, 1.15));
        const ang = sd.angle + m * sd.twist;
        fxDummy.position.set(Math.cos(ang) * rr, Math.sin(ang) * rr, sd.z * rr * 0.55);
        fxDummy.rotation.set(m * 6.2 * sd.spin, m * 5.1 * sd.spin, sd.angle);
        fxDummy.scale.setScalar(Math.max(0.0001, sd.size * Math.pow(sin, 0.55)));
        fxDummy.updateMatrix();
        fxSparks.setMatrixAt(s, fxDummy.matrix);
      }
      fxSparks.instanceMatrix.needsUpdate = true;

      // tiny recoil wobble on the whole trio while it shape-shifts
      root.rotation.z = Math.sin(m * Math.PI * 5) * pulse * 0.045;
    }

    root.position.y = base.y + Math.sin(time * 0.6) * 0.05;
    dust.rotation.y = time * 0.028;

    camera.position.x = pointer.x * 0.2;
    camera.position.y = -pointer.y * 0.1;
    camera.lookAt(0, 0, 0);
  }

  function resize(vp) {
    applyLayout(vp);
  }

  return { scene, camera, resize, update };
}
