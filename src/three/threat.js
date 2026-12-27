import * as THREE from 'three';
import {
  C,
  baseScene,
  solidMat,
  wireMat,
  lineMat,
  makeGlow,
  makeRing,
  makeDust,
  mulberry32,
  clamp01,
  smoothstep,
  remap,
  easeOutCubic,
  easeInOutCubic,
  lerp,
} from './helpers.js';

const SHARD_VERT = /* glsl */ `
  uniform float uExplode;
  uniform float uTime;
  uniform vec3 uFlare;

  attribute vec3 aCenter;
  attribute vec3 aRand;
  attribute vec3 aColor;
  attribute vec3 aNormal;

  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vShade;

  vec3 rotateAxis(vec3 v, vec3 axis, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
  }

  void main() {
    float r1 = aRand.x;
    float r2 = aRand.y;
    float r3 = aRand.z;

    vec3 axis = normalize(vec3(r1 - 0.5, r2 - 0.5, r3 - 0.5) + 0.0001);
    float angle = uExplode * (1.2 + r1 * 5.4);
    vec3 local = rotateAxis(position, axis, angle);

    vec3 dir = normalize(aCenter + 0.0001);
    float spread = uExplode * (1.5 + r1 * 2.9) + uExplode * uExplode * (0.35 + r2 * 1.35);
    vec3 center = aCenter + dir * spread + vec3(0.0, -0.8 * uExplode * uExplode * (0.25 + r2), 0.0);
    center += 0.13 * uExplode * vec3(
      sin(uTime * 0.9 + r1 * 22.0),
      cos(uTime * 0.8 + r2 * 22.0),
      sin(uTime * 0.7 + r3 * 22.0)
    );

    // slight gaps open between the facets as the shell gives way
    float gap = 1.0 - 0.2 * smoothstep(0.0, 0.35, uExplode);
    local *= gap - 0.28 * uExplode * smoothstep(0.45, 1.0, r3);

    vNormal = rotateAxis(aNormal, axis, angle);
    float burn = smoothstep(0.5, 1.0, r3);
    vColor = mix(aColor, uFlare, smoothstep(0.02, 0.72, uExplode * (0.55 + burn * 0.75)));
    vShade = r1;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(center + local, 1.0);
  }
`;

const SHARD_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vShade;

  void main() {
    vec3 n = normalize(vNormal);
    float key = max(dot(n, normalize(vec3(-0.45, 0.7, 0.65))), 0.0);
    float rim = max(dot(n, normalize(vec3(0.7, -0.2, 0.4))), 0.0);
    float light = 0.4 + 0.46 * key + 0.16 * rim;
    vec3 col = vColor * light;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * THREAT — "The classical lock, broken."
 * A faceted crystal padlock. Scroll brings in a tangerine shockwave from
 * Shor's algorithm; the shell bursts into hundreds of drifting shards.
 */
export function createThreat(stage) {
  const { scene, camera } = baseScene();

  const root = new THREE.Group();
  scene.add(root);

  const lock = new THREE.Group();
  root.add(lock);

  // ---------------- shard shell ---------------------------------------
  const R = 1.42;
  let baseGeo = new THREE.IcosahedronGeometry(R, 2);
  if (baseGeo.index) baseGeo = baseGeo.toNonIndexed();
  const src = baseGeo.attributes.position;
  const triCount = src.count / 3;
  const rng = mulberry32(42);

  const positions = new Float32Array(src.count * 3);
  const centers = new Float32Array(src.count * 3);
  const rands = new Float32Array(src.count * 3);
  const colors = new Float32Array(src.count * 3);
  const normals = new Float32Array(src.count * 3);

  const palette = [
    new THREE.Color(C.bone).multiplyScalar(0.72),
    new THREE.Color(C.bone).multiplyScalar(0.78),
    new THREE.Color(C.bone).multiplyScalar(0.66),
    new THREE.Color(C.iris).multiplyScalar(0.78),
    new THREE.Color(C.iris).multiplyScalar(0.7),
    new THREE.Color(C.iris).multiplyScalar(0.84),
    new THREE.Color(C.irisDeep).multiplyScalar(0.85),
  ];

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const n = new THREE.Vector3();
  const cen = new THREE.Vector3();

  for (let f = 0; f < triCount; f++) {
    const i0 = f * 3;
    a.fromBufferAttribute(src, i0);
    b.fromBufferAttribute(src, i0 + 1);
    c.fromBufferAttribute(src, i0 + 2);
    cen.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    n.crossVectors(ab, ac).normalize().negate();
    // guarantee outward normals
    if (n.dot(cen) < 0) n.negate();

    const r1 = rng();
    const r2 = rng();
    const r3 = rng();
    const col = palette[Math.floor(rng() * palette.length)];
    // subtle per-facet brightness jitter
    const j = 0.86 + rng() * 0.26;

    [a, b, c].forEach((v, k) => {
      const idx = (i0 + k) * 3;
      positions[idx] = v.x - cen.x;
      positions[idx + 1] = v.y - cen.y;
      positions[idx + 2] = v.z - cen.z;
      centers[idx] = cen.x;
      centers[idx + 1] = cen.y;
      centers[idx + 2] = cen.z;
      rands[idx] = r1;
      rands[idx + 1] = r2;
      rands[idx + 2] = r3;
      colors[idx] = col.r * j;
      colors[idx + 1] = col.g * j;
      colors[idx + 2] = col.b * j;
      normals[idx] = n.x;
      normals[idx + 1] = n.y;
      normals[idx + 2] = n.z;
    });
  }

  const shardGeo = new THREE.BufferGeometry();
  shardGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  shardGeo.setAttribute('aCenter', new THREE.BufferAttribute(centers, 3));
  shardGeo.setAttribute('aRand', new THREE.BufferAttribute(rands, 3));
  shardGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  shardGeo.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));

  const shardMat = new THREE.ShaderMaterial({
    vertexShader: SHARD_VERT,
    fragmentShader: SHARD_FRAG,
    uniforms: {
      uExplode: { value: 0 },
      uTime: { value: 0 },
      uFlare: { value: new THREE.Color(C.flare) },
    },
    side: THREE.DoubleSide,
  });
  const shards = new THREE.Mesh(shardGeo, shardMat);
  shards.frustumCulled = false;
  lock.add(shards);

  // luminous core + glow, hidden inside the shell
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.6, 3),
    solidMat(C.flare, { emissive: C.flare, intensity: 1.5, rough: 0.2, metal: 0.1 })
  );
  lock.add(core);
  const coreGlow = makeGlow(C.flare, 4.0, 0.42);
  lock.add(coreGlow);
  const irisHalo = makeGlow(C.iris, 6.0, 0.1);
  lock.add(irisHalo);

  // ---------------- shackle -------------------------------------------
  const shackleGroup = new THREE.Group();
  lock.add(shackleGroup);
  const shackleBone = new THREE.Color(C.bone).multiplyScalar(0.8);
  const shackleMat = solidMat(shackleBone, {
    emissive: C.iris,
    intensity: 0.3,
    rough: 0.3,
    metal: 0.5,
    transparent: true,
    opacity: 1,
  });
  const flatMat = solidMat(shackleBone, {
    emissive: C.iris,
    intensity: 0.24,
    rough: 0.32,
    metal: 0.45,
    transparent: true,
    opacity: 1,
  });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.095, 14, 56, Math.PI), shackleMat);
  arc.position.y = 0.95;
  shackleGroup.add(arc);
  // little collar where the shackle enters the crystal
  [-0.85, 0.85].forEach((x) => {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.16, 20), flatMat);
    collar.position.set(x, 1.07, 0);
    shackleGroup.add(collar);
  });

  // wire overlay (classical "known structure")
  const wire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R * 1.012, 1)),
    lineMat(C.iris, 0.34)
  );
  lock.add(wire);

  // ---------------- orbital rings -------------------------------------
  const orbit = new THREE.Group();
  root.add(orbit);
  const ringSpecs = [
    { r: 2.25, color: C.iris, tilt: [1.15, 0.2, 0.15], speed: 0.11, op: 0.55 },
    { r: 2.58, color: C.acid, tilt: [-0.95, 0.55, 0.5], speed: -0.08, op: 0.42 },
    { r: 2.9, color: C.flare, tilt: [0.35, 1.2, -0.25], speed: 0.06, op: 0.32 },
  ];
  const rings = ringSpecs.map((s) => {
    const m = makeRing(s.r, s.color, { tube: 0.011, opacity: s.op });
    m.rotation.set(...s.tilt);
    orbit.add(m);
    return { mesh: m, ...s };
  });

  // ---------------- Shor shockwaves ------------------------------------
  const waves = [];
  const waveGeo = new THREE.TorusGeometry(1, 0.024, 8, 140);
  for (let i = 0; i < 2; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: C.flare,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.rotation.set(1.08, 0.28 + i * 0.2, i * 0.5);
    mesh.visible = false;
    root.add(mesh);
    waves.push(mesh);
  }

  const dust = makeDust(85, 7, C.iris, 12, 0.045);
  root.add(dust);

  // ---------------- layout ---------------------------------------------
  let base = { x: 1.62, y: -0.04, s: 0.9, z: 8.6 };
  function applyLayout(vp) {
    if (vp.mobile) {
      base = { x: 0, y: 2.2, s: 0.7, z: 13.4 };
    } else {
      const k = clamp01((vp.aspect - 0.95) / 0.55);
      base = { x: lerp(1.2, 1.62, k), y: -0.04, s: lerp(0.74, 0.9, k), z: lerp(9.5, 8.6, k) };
    }
    camera.position.set(0, 0, base.z);
    camera.lookAt(0, 0, 0);
    root.position.set(base.x, base.y, 0);
    root.scale.setScalar(base.s);
  }

  function update({ time, dt, progress, pointer, reduced }) {
    const p = progress;

    // explode timeline
    const eT = clamp01((p - 0.34) / 0.5);
    const explode = easeInOutCubic(eT);
    shardMat.uniforms.uExplode.value = explode;
    shardMat.uniforms.uTime.value = reduced ? 0 : time;

    // pre-break: a tense faceted lock, slowly turning
    const strain = smoothstep(0.16, 0.34, p);
    const shake = Math.sin(Math.PI * clamp01((p - 0.3) / 0.34)) * (reduced ? 0 : 1);
    root.position.x = base.x + Math.sin(time * 63) * 0.032 * shake * (1 - explode * 0.6);
    root.position.y = base.y + Math.sin(time * 47) * 0.022 * shake;

    const intro = smoothstep(0.0, 0.14, p + 0.14); // subtle arrival motion
    lock.rotation.y = (reduced ? 0 : time * 0.17) + pointer.x * 0.25 + explode * 0.35;
    lock.rotation.x = -0.08 + Math.sin(time * 0.3) * 0.045 - pointer.y * 0.1;
    lock.rotation.z = Math.sin(time * 0.24) * 0.035;
    root.scale.setScalar(base.s * lerp(1.0, 0.9, explode));

    // core flash
    const coreK = 1 - smoothstep(0.18, 0.78, explode);
    core.scale.setScalar(0.5 + coreK * 0.35 + strain * 0.1 + Math.sin(time * 5) * 0.03 * strain);
    core.rotation.y = time * 0.5;
    core.rotation.x = time * 0.3;
    coreGlow.material.opacity = (0.16 + 0.3 * strain + 0.05 * Math.sin(time * 3.1)) * coreK;
    coreGlow.scale.setScalar(2.8 + strain * 1.5 + Math.sin(time * 2.2) * 0.2);
    irisHalo.material.opacity = 0.09 * (1 - explode * 0.7);

    wire.material.opacity = 0.34 * (1 - explode * 0.95);

    // shackle snaps off and tumbles away
    shackleGroup.position.y = explode * 1.85;
    shackleGroup.position.x = Math.sin(explode * 2.2) * 0.65;
    shackleGroup.position.z = -explode * 0.8;
    shackleGroup.rotation.z = explode * 2.1 + Math.sin(time * 0.6) * 0.03;
    shackleGroup.rotation.x = explode * 1.1;
    shackleMat.opacity = 1 - smoothstep(0.3, 0.95, explode);
    flatMat.opacity = shackleMat.opacity;
    shackleGroup.visible = explode < 0.97;

    // orbital rings loosen and dissolve
    for (const r of rings) {
      r.mesh.rotation.z += dt * r.speed * (1 + explode * 2.5);
      const s = 1 + explode * (0.22 + r.r * 0.06);
      r.mesh.scale.setScalar(s);
      r.mesh.material.opacity = r.op * (1 - smoothstep(0.15, 0.8, explode));
    }

    // shockwaves travel out from the core just as the shell fails
    waves.forEach((w, i) => {
      const start = 0.22 + i * 0.09;
      const wT = clamp01((p - start) / (0.42 - i * 0.03));
      const on = wT > 0 && wT < 1;
      w.visible = on;
      if (on) {
        const e = easeOutCubic(wT);
        const sc = 0.3 + e * (3.35 - i * 0.5);
        w.scale.setScalar(sc);
        w.material.opacity = Math.sin(Math.PI * wT) * (0.85 - i * 0.2);
        w.rotation.z += dt * (0.35 + i * 0.15);
      }
    });

    dust.rotation.y = time * 0.025;
    dust.rotation.z = Math.sin(time * 0.1) * 0.08;

    camera.position.x = pointer.x * 0.16;
    camera.position.y = -pointer.y * 0.1;
    camera.lookAt(0, 0, 0);
  }

  function resize(vp) {
    applyLayout(vp);
  }

  return { scene, camera, resize, update };
}
