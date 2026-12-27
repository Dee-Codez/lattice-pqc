import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  LATTICE — shared palette and math helpers                          */
/* ------------------------------------------------------------------ */

export const C = {
  void: 0x0b0715,
  plum: 0x160f2a,
  plumLight: 0x24193f,
  acid: 0xd8ff3e,
  acidSoft: 0xe9ff8a,
  flare: 0xff6b3a,
  ember: 0xff9d5c,
  iris: 0x9e8cff,
  irisDeep: 0x6b57d6,
  bone: 0xf3eddd,
  fog: 0x8d82a6,
};

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const remap = (x, a, b, c, d) => c + (d - c) * clamp01((x - a) / (b - a));
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInCubic = (t) => t * t * t;
export const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
/** Frame-rate independent exponential smoothing. */
export const damp = (current, target, lambda, dt) =>
  lerp(current, target, 1 - Math.exp(-lambda * Math.min(dt, 0.06)));

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/*  Materials                                                          */
/* ------------------------------------------------------------------ */

export function solidMat(color, { emissive = color, intensity = 0.55, rough = 0.35, metal = 0.25, ...rest } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: intensity,
    roughness: rough,
    metalness: metal,
    ...rest,
  });
}

export function neonMat(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false, ...opts });
}

export function wireMat(color, opacity = 0.8, additive = true) {
  return new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

export function lineMat(color, opacity = 0.5, additive = true) {
  return new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

/* ------------------------------------------------------------------ */
/*  Glow sprites                                                       */
/* ------------------------------------------------------------------ */

let _glowTex = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.16, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.36, 'rgba(255,255,255,0.32)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.08)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  _glowTex = new THREE.CanvasTexture(c);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}

export function makeGlow(color, size = 2, opacity = 0.6) {
  const mat = new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(size);
  return sprite;
}

/* ------------------------------------------------------------------ */
/*  Scene boilerplate                                                  */
/* ------------------------------------------------------------------ */

export function baseScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  camera.position.set(0, 0, 8.6);
  camera.lookAt(0, 0, 0);

  // Soft, colourful studio rig — enough to give solid forms depth.
  const hemi = new THREE.HemisphereLight(0xf3eddd, 0x2a1d55, 1.35);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xd8ff3e, 1.8);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9e8cff, 2.2);
  rim.position.set(4, -1.5, 3);
  scene.add(rim);
  const warm = new THREE.PointLight(0xff6b3a, 22, 14, 2);
  warm.position.set(1.5, 1.2, 2.5);
  scene.add(warm);

  return { scene, camera, hemi, key, rim, warm };
}

/** Crisp canvas-text label sprite (mono uppercase captions for 3D objects). */
export function makeTextSprite(text, { color = C.bone, height = 0.2, size = 44, weight = 600, tracking = 5, opacity = 0.92 } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = `${weight} ${size}px "JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace`;
  ctx.font = font;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${tracking}px`;
  const w = Math.ceil(ctx.measureText(text).width + 28);
  const h = Math.ceil(size * 1.45);
  c.width = w;
  c.height = h;
  const ctx2 = c.getContext('2d');
  ctx2.font = font;
  if ('letterSpacing' in ctx2) ctx2.letterSpacing = `${tracking}px`;
  ctx2.textAlign = 'center';
  ctx2.textBaseline = 'middle';
  const hex = '#' + new THREE.Color(color).getHexString();
  ctx2.fillStyle = hex;
  ctx2.shadowColor = hex;
  ctx2.shadowBlur = 10;
  ctx2.fillText(text, w / 2, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set((w / h) * height, height, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** Deterministic pseudo-random direction for decorative particles. */
export function scatterDir(rng) {
  const theta = rng() * Math.PI * 2;
  const z = rng() * 2 - 1;
  const r = Math.sqrt(Math.max(0, 1 - z * z));
  return new THREE.Vector3(r * Math.cos(theta), r * Math.sin(theta), z);
}

/* ------------------------------------------------------------------ */
/*  Vectors as chunky 3D arrows                                        */
/* ------------------------------------------------------------------ */

const _up = new THREE.Vector3(0, 1, 0);

/**
 * Arrow pointing along `dir` with given length. Origin sits at group origin.
 * Local +Y is the arrow axis, so group.scale.y animates the draw-on effect.
 */
export function makeArrow(dir, length, color, { shaft = 0.045, head = 0.13, headLen = 0.28, emissive = 0.9 } = {}) {
  const group = new THREE.Group();
  const d = dir.clone().normalize();
  group.quaternion.setFromUnitVectors(_up, d);

  const hl = Math.min(headLen, length * 0.42);
  const sl = length - hl;
  const mat = solidMat(color, { emissive: color, intensity: emissive, rough: 0.28, metal: 0.18 });

  const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(shaft, shaft, sl, 14, 1), mat);
  shaftMesh.position.y = sl / 2;
  group.add(shaftMesh);

  const headMesh = new THREE.Mesh(new THREE.ConeGeometry(head, hl, 20, 1), mat);
  headMesh.position.y = sl + hl / 2;
  group.add(headMesh);

  const tipGlow = makeGlow(color, Math.max(0.55, head * 5.5), 0.55);
  tipGlow.position.y = length;
  group.add(tipGlow);

  group.userData.length = length;
  group.userData.material = mat;
  group.userData.tip = tipGlow;
  return group;
}

/* ------------------------------------------------------------------ */
/*  Small decorative star field                                        */
/* ------------------------------------------------------------------ */

export function makeDust(count = 90, spread = 7, color = C.bone, seed = 1, size = 0.035) {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const dir = scatterDir(rng);
    const r = spread * (0.45 + rng() * 0.55);
    positions[i * 3] = dir.x * r;
    positions[i * 3 + 1] = dir.y * r;
    positions[i * 3 + 2] = dir.z * r * 0.55 - 1.5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const points = new THREE.Points(geo, mat);
  return points;
}

/* ------------------------------------------------------------------ */
/*  Orbit ring helper                                                  */
/* ------------------------------------------------------------------ */

export function makeRing(radius, color, { tube = 0.012, opacity = 0.7, arc = Math.PI * 2, segments = 160 } = {}) {
  const geo = new THREE.TorusGeometry(radius, tube, 6, segments, arc);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(geo, mat);
}

/** Ring of small tick marks, used by the migration clock. */
export function makeTickRing(radius, count, { color = C.bone, longEvery = 5, size = 0.05, depth = 0.02, longScale = 2.1 } = {}) {
  const geo = new THREE.BoxGeometry(size, depth, size);
  const mat = neonMat(color, { transparent: true, opacity: 0.85 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const long = i % longEvery === 0;
    dummy.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    dummy.rotation.set(0, 0, a);
    dummy.scale.set(long ? 1 : 0.55, 1, long ? longScale : 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}
