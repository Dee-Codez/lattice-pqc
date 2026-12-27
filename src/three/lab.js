import * as THREE from 'three';
import {
  C,
  baseScene,
  solidMat,
  neonMat,
  lineMat,
  makeGlow,
  makeRing,
  makeArrow,
  makeDust,
  makeTextSprite,
  mulberry32,
  clamp01,
  smoothstep,
  lerp,
  damp,
  easeOutCubic,
  easeInCubic,
} from './helpers.js';

/**
 * LAB — "Run Shor's algorithm"
 * Three targets live on stage: RSA-2048 (a jewel of shards), ECC-256
 * (a ring of fragments) and ML-KEM-768 (a BCC lattice crystal).
 * `attack()` plays the appropriate result: shatter for the classical
 * targets, a deflected shockwave for the lattice.
 */
export function createLab(stage) {
  const { scene, camera } = baseScene();
  const rng = mulberry32(909);

  const root = new THREE.Group();
  scene.add(root);

  const dummy = new THREE.Object3D();
  const targets = {};
  const captions = [];

  // =====================================================================
  //  RSA-2048 — a jewel-shell of shards around an iris core
  // =====================================================================
  {
    const g = new THREE.Group();
    root.add(g);
    const body = new THREE.Group();
    g.add(body);

    const COUNT = 92;
    const shardGeo = new THREE.OctahedronGeometry(0.25, 0);
    const mat = neonMat(0xffffff, { transparent: true, opacity: 1 });
    const mesh = new THREE.InstancedMesh(shardGeo, mat, COUNT);
    mesh.frustumCulled = false;
    body.add(mesh);

    const seeds = [];
    const baseColors = [];
    const cols = [
      new THREE.Color(C.iris).multiplyScalar(0.72),
      new THREE.Color(C.iris).multiplyScalar(0.64),
      new THREE.Color(C.iris).multiplyScalar(0.8),
      new THREE.Color(C.irisDeep).multiplyScalar(0.9),
      new THREE.Color(C.irisDeep).multiplyScalar(0.78),
      new THREE.Color(C.bone).multiplyScalar(0.64),
      new THREE.Color(C.bone).multiplyScalar(0.7),
    ];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < COUNT; i++) {
      const y = 1 - (i / (COUNT - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      const dir = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
      const base = dir.clone().multiplyScalar(1.04);
      seeds.push({
        dir,
        base,
        rot: new THREE.Euler(rng() * 6, rng() * 6, rng() * 6),
        scale: 0.78 + rng() * 0.42,
        spin: (rng() - 0.5) * 7,
        dist: 1.7 + rng() * 2.1,
        color: cols[Math.floor(rng() * cols.length)],
        burn: rng() > 0.35 ? 1 : 0.25,
      });
      baseColors.push(seeds[i].color.clone());
      mesh.setColorAt(i, seeds[i].color);
    }
    mesh.instanceColor.needsUpdate = true;

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.62, 2),
      solidMat(C.irisDeep, { emissive: C.iris, emissiveIntensity: 1.1, rough: 0.25, metal: 0.25 })
    );
    body.add(core);
    const glow = makeGlow(C.iris, 3.0, 0.3);
    g.add(glow);

    const ringA = makeRing(1.62, C.iris, { tube: 0.012, opacity: 0.5 });
    ringA.rotation.set(1.15, 0.2, 0.3);
    g.add(ringA);
    const ringB = makeRing(1.84, C.bone, { tube: 0.008, opacity: 0.3, arc: Math.PI * 1.5 });
    ringB.rotation.set(-0.8, 0.35, 0.5);
    g.add(ringB);

    const caption = makeTextSprite('RSA-2048', { color: C.bone, height: 0.17 });
    caption.position.set(0, -1.78, 0);
    g.add(caption);
    captions.push(caption);

    targets.rsa = {
      group: g,
      weight: 1,
      applyExplode(e, time) {
        const burnCol = new THREE.Color(C.flare);
        for (let i = 0; i < COUNT; i++) {
          const sd = seeds[i];
          const d = e * sd.dist + e * e * 0.8;
          dummy.position.copy(sd.base).addScaledVector(sd.dir, d);
          dummy.position.y -= e * e * 0.7 * (0.4 + (i % 5) * 0.12);
          dummy.position.x += Math.sin(time * 0.9 + i) * 0.12 * e;
          dummy.position.z += Math.cos(time * 0.8 + i * 1.7) * 0.12 * e;
          dummy.rotation.set(sd.rot.x + e * sd.spin, sd.rot.y + e * sd.spin * 0.7, sd.rot.z + e * sd.spin * 0.4);
          dummy.scale.setScalar(sd.scale * (1 - 0.52 * e));
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          const c = baseColors[i].clone().lerp(burnCol, clamp01(e * 1.25 * sd.burn));
          mesh.setColorAt(i, c);
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
        mat.opacity = 1 - 0.25 * e;

        core.scale.setScalar(1 - smoothstep(0.04, 0.32, e) * 0.98);
        core.rotation.y = time * 0.4;
        core.rotation.x = time * 0.25;
        glow.material.opacity = 0.26 * (1 - smoothstep(0.1, 0.7, e)) + (e > 0.02 ? 0.3 * Math.sin(Math.PI * clamp01(e * 1.6)) : 0);
        glow.scale.setScalar(2.8 + e * 1.5);
        ringA.material.opacity = 0.5 * (1 - smoothstep(0.05, 0.5, e));
        ringB.material.opacity = 0.3 * (1 - smoothstep(0.05, 0.5, e));
        ringA.scale.setScalar(1 + e * 0.35);
        ringB.scale.setScalar(1 + e * 0.55);
        caption.material.opacity = 0.92 * (1 - e * 0.3);
      },
    };
  }

  // =====================================================================
  //  ECC-256 — a beaded ring of fragments
  // =====================================================================
  {
    const g = new THREE.Group();
    root.add(g);
    const body = new THREE.Group();
    g.add(body);

    const COUNT = 72;
    const mat = neonMat(0xffffff, { transparent: true, opacity: 1 });
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.31, 0.22), mat, COUNT);
    mesh.frustumCulled = false;
    body.add(mesh);

    const seeds = [];
    const cols = [new THREE.Color(C.flare), new THREE.Color(C.ember), new THREE.Color(C.iris), new THREE.Color(C.iris), new THREE.Color(C.bone)];
    for (let i = 0; i < COUNT; i++) {
      const a = (i / COUNT) * Math.PI * 2;
      const rad = 1.02;
      const base = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, Math.sin(a * 2) * 0.07);
      seeds.push({
        base,
        dir: base.clone().normalize(),
        zDir: Math.sin(a * 2),
        a,
        scale: 0.82 + rng() * 0.36,
        spin: (rng() - 0.5) * 8,
        dist: 1.5 + rng() * 2.2,
        color: cols[Math.floor(rng() * cols.length)],
        burn: rng() > 0.3 ? 1 : 0.3,
      });
      mesh.setColorAt(i, seeds[i].color);
    }
    mesh.instanceColor.needsUpdate = true;

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.055, 10, 80),
      solidMat(C.flare, { emissive: C.flare, emissiveIntensity: 1.1, rough: 0.25 })
    );
    innerRing.rotation.x = 1.0;
    innerRing.rotation.y = 0.4;
    body.add(innerRing);
    const innerRing2 = makeRing(0.72, C.iris, { tube: 0.02, opacity: 0.85 });
    innerRing2.rotation.x = -0.8;
    innerRing2.rotation.y = 0.3;
    body.add(innerRing2);

    const glow = makeGlow(C.flare, 3.2, 0.45);
    g.add(glow);
    const ringA = makeRing(1.62, C.bone, { tube: 0.009, opacity: 0.26, arc: Math.PI * 1.5 });
    ringA.rotation.set(0.8, 0.3, 0.2);
    g.add(ringA);

    const caption = makeTextSprite('ECC-256', { color: C.ember, height: 0.17 });
    caption.position.set(0, -1.78, 0);
    g.add(caption);
    captions.push(caption);

    targets.ecc = {
      group: g,
      weight: 0,
      applyExplode(e, time) {
        const burnCol = new THREE.Color(C.acid);
        for (let i = 0; i < COUNT; i++) {
          const sd = seeds[i];
          const d = e * sd.dist + e * e * 0.85;
          dummy.position.copy(sd.base).addScaledVector(sd.dir, d);
          dummy.position.z += (sd.zDir * 1.4 + Math.sin(i * 1.3)) * e * (0.6 + sd.dist * 0.2);
          dummy.position.y -= e * e * 0.75 * (0.35 + (i % 4) * 0.14);
          dummy.rotation.set(sd.a + e * sd.spin, e * sd.spin * 0.8, e * sd.spin * 0.5);
          dummy.scale.setScalar(sd.scale * (1 - 0.45 * e));
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          mesh.setColorAt(i, sd.color.clone().lerp(burnCol, clamp01(e * 1.1 * sd.burn)));
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
        mat.opacity = 1 - 0.2 * e;

        innerRing.scale.setScalar(1 - smoothstep(0.04, 0.42, e) * 0.95);
        innerRing2.scale.setScalar(1 - smoothstep(0.04, 0.45, e) * 0.95);
        innerRing2.material.opacity = 0.85 * (1 - smoothstep(0.05, 0.45, e));
        glow.material.opacity = 0.4 * (1 - smoothstep(0.1, 0.65, e)) + 0.35 * Math.sin(Math.PI * clamp01(e * 1.6));
        glow.scale.setScalar(3.0 + e * 1.7);
        ringA.material.opacity = 0.26 * (1 - smoothstep(0.05, 0.5, e));
        caption.material.opacity = 0.92 * (1 - e * 0.3);
      },
    };
  }

  // =====================================================================
  //  ML-KEM-768 — the lattice crystal that survives
  // =====================================================================
  {
    const g = new THREE.Group();
    root.add(g);
    const crystal = new THREE.Group();
    g.add(crystal);

    const S = 1.32;
    const half = S / 2;

    const corners = [];
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) corners.push(new THREE.Vector3(x * half, y * half, z * half));

    const nodeMat = solidMat(C.acid, { emissive: C.acid, intensity: 1.0, rough: 0.25, metal: 0.1 });
    const cornerMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 1), nodeMat, corners.length);
    corners.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.rotation.set(i * 0.7, i * 0.4, i * 0.2);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      cornerMesh.setMatrixAt(i, dummy.matrix);
    });
    crystal.add(cornerMesh);

    const centres = [];
    for (let x = 0; x < 2; x++)
      for (let y = 0; y < 2; y++)
        for (let z = 0; z < 2; z++)
          centres.push(new THREE.Vector3(x * S - half, y * S - half, z * S - half));
    const centreMat = solidMat(C.flare, { emissive: C.flare, intensity: 1.1, rough: 0.22, metal: 0.15 });
    const centreMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.135, 0), centreMat, centres.length);
    centres.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.rotation.set(0.5 + i * 0.3, i * 0.6, 0.2);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      centreMesh.setMatrixAt(i, dummy.matrix);
    });
    crystal.add(centreMesh);

    const bp = [];
    for (const c of centres) {
      for (let sx = -1; sx <= 1; sx += 2)
        for (let sy = -1; sy <= 1; sy += 2)
          for (let sz = -1; sz <= 1; sz += 2) {
            bp.push(c.x, c.y, c.z, c.x + (sx * half) / 2, c.y + (sy * half) / 2, c.z + (sz * half) / 2);
          }
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
    const bonds = new THREE.LineSegments(bg, lineMat(C.iris, 0.5));
    crystal.add(bonds);

    const cage = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(S, S, S)),
      lineMat(C.acid, 0.26)
    );
    crystal.add(cage);

    const vec = new THREE.Vector3(1, 1, 1);
    const shortVec = makeArrow(vec, Math.sqrt(3) * half, C.bone, {
      shaft: 0.034,
      head: 0.1,
      headLen: 0.2,
      emissive: 1.2,
    });
    crystal.add(shortVec);

    const core = makeGlow(C.acid, 2.5, 0.38);
    g.add(core);

    const ringA = makeRing(1.5, C.iris, { tube: 0.011, opacity: 0.48 });
    ringA.rotation.set(1.12, 0.22, 0.28);
    g.add(ringA);
    const ringB = makeRing(1.72, C.acid, { tube: 0.009, opacity: 0.3, arc: Math.PI * 1.6 });
    ringB.rotation.set(-0.85, -0.4, 0.9);
    g.add(ringB);

    // attack / shield rings
    const incoming = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.032, 8, 120),
      new THREE.MeshBasicMaterial({
        color: C.flare,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    incoming.visible = false;
    g.add(incoming);

    const shield = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.036, 8, 120),
      new THREE.MeshBasicMaterial({
        color: C.acid,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    shield.visible = false;
    g.add(shield);
    const shieldGlow = makeGlow(C.acid, 1, 0);
    g.add(shieldGlow);

    const caption = makeTextSprite('ML-KEM-768', { color: C.acid, height: 0.17 });
    caption.position.set(0, -1.78, 0);
    g.add(caption);
    captions.push(caption);

    targets.pqc = {
      group: g,
      weight: 0,
      applyAttack(w, time, attacking) {
        // w runs 0→1 across the attack; after it finishes, w = 1 (settled)
        const hit = smoothstep(0.36, 0.5, w);
        const incomingT = clamp01(w / 0.46);
        const incomingOn = attacking && w > 0.001 && w < 0.48;
        incoming.visible = incomingOn;
        if (incomingOn) {
          incoming.scale.setScalar(lerp(3.3, 1.15, easeInCubic(incomingT)));
          incoming.rotation.set(0.3 + incomingT * 0.5, 0.25 + incomingT * 0.7, time * 1.2);
          incoming.material.opacity = Math.sin(Math.PI * clamp01(incomingT * 0.95)) ** 0.6 * 0.9;
        }

        const shieldT = clamp01((w - 0.4) / 0.6);
        const shieldOn = w > 0.4 && w < 1;
        shield.visible = shieldOn;
        if (shieldOn) {
          const e = easeOutCubic(shieldT);
          shield.scale.setScalar(lerp(0.82, 3.15, e));
          shield.rotation.set(0.35 + shieldT * 0.6, 0.3 + shieldT * 0.8, time * 0.8);
          shield.material.opacity = Math.pow(1 - shieldT, 1.6) * 0.95;
          shieldGlow.material.opacity = Math.sin(Math.PI * shieldT) * 0.6;
          shieldGlow.scale.setScalar(2.2 + shieldT * 3.2);
        } else {
          shieldGlow.material.opacity = 0;
        }

        // the crystal flinches at impact, then settles — unbowed
        const flinch = hit * Math.exp(-Math.max(0, w - 0.44) * 9) * Math.sin((w - 0.44) * 44);
        crystal.position.x = flinch * 0.1;
        crystal.position.y = flinch * 0.05;
        crystal.rotation.z = -flinch * 0.05;
        const glowPulse = hit ? Math.sin(Math.PI * clamp01(shieldT)) * 0.35 : 0;
        core.material.opacity = 0.32 + 0.08 * Math.sin(time * 2) + glowPulse;
        core.scale.setScalar(2.4 + glowPulse * 1.6 + 0.15 * Math.sin(time * 1.6));
        shortVec.scale.y = 0.88 + 0.12 * Math.sin(time * 2.1) + hit * 0.12;
        nodeMat.emissiveIntensity = 1.0 + hit * Math.sin(Math.PI * clamp01(shieldT)) * 0.8;
        caption.material.opacity = 0.92;
      },
    };
  }

  // dust
  const dust = makeDust(70, 8, C.iris, 61, 0.04);
  root.add(dust);

  // ---------------- state -----------------------------------------------
  let targetName = 'rsa';
  let attacking = false;
  let attackT = 0;
  let attackedName = null;
  let hold = false;
  const ATTACK_DUR = 2.1;

  targets.rsa.weight = 1;
  targets.pqc.weight = 0;

  function setTarget(name) {
    if (!targets[name] || name === targetName) return;
    targetName = name;
    attacking = false;
    attackT = 0;
    attackedName = null;
    hold = false;
  }

  function attack() {
    if (attacking) return false;
    attacking = true;
    attackT = 0;
    attackedName = targetName;
    hold = false;
    return true;
  }

  // ---------------- layout ----------------------------------------------
  let base = { x: 1.95, y: 0.02, s: 0.92, z: 8.6 };
  function applyLayout(vp) {
    if (vp.mobile) {
      base = { x: 0, y: 2.34, s: 0.64, z: 13.4 };
    } else {
      const k = clamp01((vp.aspect - 0.95) / 0.55);
      base = { x: lerp(1.55, 1.95, k), y: 0.02, s: lerp(0.76, 0.92, k), z: lerp(9.4, 8.6, k) };
    }
    captions.forEach((c) => {
      c.position.y = vp.mobile ? -1.5 : -1.78;
    });
    camera.position.set(0, 0, base.z);
    camera.lookAt(0, 0, 0);
    root.position.set(base.x, base.y, 0);
    root.scale.setScalar(base.s);
  }

  function update({ time, dt, progress, pointer, reduced }) {
    // attack clock
    if (attacking) {
      attackT += dt / ATTACK_DUR;
      if (attackT >= 1) {
        attackT = 1;
        attacking = false;
        hold = attackedName !== 'pqc';
      }
    }
    const w = attackT;

    // target weights (smooth swapping)
    for (const name of Object.keys(targets)) {
      const t = targets[name];
      t.weight = damp(t.weight, name === targetName ? 1 : 0, 11, dt);
      t.group.visible = t.weight > 0.012;
    }

    // ---- RSA ----
    {
      const t = targets.rsa;
      if (t.group.visible) {
        let e = 0;
        if (attackedName === 'rsa') e = attacking || hold ? easeOutCubic(clamp01(w / 0.72)) : 0;
        t.applyExplode(e, time);
        t.group.rotation.y = time * 0.22 + pointer.x * 0.2 + e * 0.4;
        t.group.rotation.x = 0.12 + Math.sin(time * 0.26) * 0.05 - pointer.y * 0.08;
        t.group.scale.setScalar(0.7 + 0.3 * easeOutCubic(t.weight));
      }
    }

    // ---- ECC ----
    {
      const t = targets.ecc;
      if (t.group.visible) {
        let e = 0;
        if (attackedName === 'ecc') e = attacking || hold ? easeOutCubic(clamp01(w / 0.72)) : 0;
        t.applyExplode(e, time);
        t.group.rotation.y = -0.2 + time * 0.26 + pointer.x * 0.2 + e * 0.3;
        t.group.rotation.x = 0.4 + Math.sin(time * 0.3) * 0.06 - pointer.y * 0.08;
        t.group.rotation.z = 0.12 + Math.sin(time * 0.22) * 0.04;
        t.group.scale.setScalar(0.7 + 0.3 * easeOutCubic(t.weight));
      }
    }

    // ---- ML-KEM ----
    {
      const t = targets.pqc;
      if (t.group.visible) {
        const ww = attackedName === 'pqc' ? (attacking ? w : w >= 1 ? 1 : 0) : 0;
        t.applyAttack(ww, time, attacking && attackedName === 'pqc');
        const spin = reduced ? 0 : time * 0.25;
        t.group.rotation.y = -0.52 + spin + pointer.x * 0.22 + ww * 0.15;
        t.group.rotation.x = 0.34 + Math.sin(time * 0.27) * 0.05 - pointer.y * 0.1;
        t.group.rotation.z = 0.05;
        t.group.scale.setScalar(0.7 + 0.3 * easeOutCubic(t.weight));
        // rotate rings inside the group (they inherit group transform)
        const rings = t.group.children.filter((c) => c.geometry?.type === 'TorusGeometry');
        if (rings[0]) rings[0].rotation.z += dt * 0.06;
        if (rings[1]) rings[1].rotation.z -= dt * 0.09;
      }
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

  return {
    scene,
    camera,
    resize,
    update,
    setTarget,
    attack,
    getTarget: () => targetName,
    get busy() {
      return attacking;
    },
  };
}
