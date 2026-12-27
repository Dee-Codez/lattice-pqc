import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { C, clamp01, damp } from './helpers.js';

/* ------------------------------------------------------------------ */
/*  Morph transition shader                                            */
/*  Two live scenes are rendered (with bloom) into linear HDR targets. */
/*  The outgoing figure spirals inward and dissolves toward its        */
/*  anchor while the incoming figure unfurls from a point along the    */
/*  opposite spiral — a quantum reassembly driven by scroll.           */
/* ------------------------------------------------------------------ */

const MORPH_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const MORPH_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D tOut;
  uniform sampler2D tIn;
  uniform float uProgress;
  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uAnchorOut;
  uniform vec2 uAnchorIn;
  uniform vec3 uVoid;
  uniform vec3 uEdgeOut;
  uniform vec3 uEdgeIn;
  uniform float uBurst;
  uniform float uSwirlMul;
  uniform float uFar;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float n = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 3; i++) {
      n += amp * vnoise(p);
      p = p * 2.03 + vec2(11.7, 3.1);
      amp *= 0.5;
    }
    return n;
  }

  vec2 rotate2(vec2 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  }

  // Pull a layer toward/away from its anchor with a vortex around it.
  // Returns rgb + a soft frame mask so warped samples never show a hard
  // source-frame edge when the vortex pulls pixels from outside the frame.
  vec4 sampleLayer(sampler2D tex, vec2 uv, vec2 anchor, float scale, float swirl) {
    vec2 res = vec2(uAspect, 1.0);
    vec2 p = (uv - anchor) * res;
    float r = length(p);
    // strongest twist near the core, fading toward the frame edge
    float twist = swirl * (0.22 + 0.78 * exp(-r * 1.7));
    p = rotate2(p, twist);
    vec2 suv = anchor + (p / scale) / res;
    vec2 lo = smoothstep(vec2(0.0), vec2(0.2), suv);
    vec2 hi = vec2(1.0) - smoothstep(vec2(0.8), vec2(1.0), suv);
    float frame = clamp(lo.x, 0.0, 1.0) * clamp(lo.y, 0.0, 1.0) * clamp(hi.x, 0.0, 1.0) * clamp(hi.y, 0.0, 1.0);
    vec3 c = texture2D(tex, clamp(suv, 0.0, 1.0)).rgb;
    return vec4(c, frame);
  }

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    vec2 res = vec2(uAspect, 1.0);

    // organic dissolve fields (flowing slowly so the seam shimmers)
    float nOut = fbm(vUv * res * 3.1 + vec2(3.7, uTime * 0.14));
    float nIn = fbm(vUv * res * 3.5 + vec2(19.1, -uTime * 0.12));

    float pEase = smoothstep(0.0, 1.0, p);

    // ---- outgoing: spiral inward, collapse toward its anchor ------------
    // when the anchors are far apart (phone hero ↔ threat) keep both frames
    // almost full-size so scaled source edges never drift into view
    float scaleOut = 1.0 - 0.52 * pEase * (1.0 - 0.82 * uFar);
    float swirlOut = (1.55 * pEase * pEase + 0.2 * pEase) * uSwirlMul;
    vec4 outS = sampleLayer(tOut, vUv, uAnchorOut, scaleOut, swirlOut);
    float outFrame = outS.a;

    // ---- incoming: unfurl outward from its anchor -----------------------
    float scaleIn = mix(0.46 + 0.46 * uFar, 1.0, pEase);
    float swirlIn = -1.5 * (1.0 - pEase) * (1.0 - pEase) * uSwirlMul;
    vec4 inS = sampleLayer(tIn, vUv, uAnchorIn, scaleIn, swirlIn);
    float inFrame = inS.a;

    // split the baked void background from the emitted light so both
    // figures can overlap without doubling the dark background
    vec3 outL = max(outS.rgb - uVoid, 0.0);
    vec3 inL = max(inS.rgb - uVoid, 0.0);

    // ---- masks ----------------------------------------------------------
    // outgoing is eaten from the outside in, lingering longest at its core
    float radialOut = clamp(length((vUv - uAnchorOut) * res) / 0.82, 0.0, 1.2);
    float cOut = (1.0 - radialOut) + (nOut - 0.5) * 0.34;
    float a = mix(-0.65, 1.42, p);
    float outKeep = smoothstep(a - 0.24, a + 0.24, cOut);

    // incoming condenses from its core outward
    float radialIn = clamp(length((vUv - uAnchorIn) * res) / 0.82, 0.0, 1.2);
    float cIn = (1.0 - radialIn) + (nIn - 0.5) * 0.34;
    float tIn = mix(1.45, -0.62, p);
    float inAlpha = smoothstep(tIn - 0.24, tIn + 0.24, cIn);

    // ---- emitted light from both figures + seam glow --------------------
    vec3 col = uVoid;
    col += outL * outKeep * outFrame;
    col += inL * inAlpha * inFrame;

    float edgeOut = 4.0 * outKeep * (1.0 - outKeep);
    float edgeIn = 4.0 * inAlpha * (1.0 - inAlpha);
    col += uEdgeOut * edgeOut * 0.11 * smoothstep(0.0, 0.06, p);
    col += uEdgeIn * edgeIn * 0.11 * (1.0 - smoothstep(0.94, 1.0, p));

    // compact bright core where the two figures trade places.
    // On tall phone screens the effect radii are tightened so the ring
    // stays inside the frame instead of sweeping past its edges.
    vec2 mid = mix(uAnchorOut, uAnchorIn, pEase);
    float narrow = 1.0 - smoothstep(0.72, 1.05, uAspect);
    float bd = length((vUv - mid) * res * mix(1.0, 1.72, narrow));
    float flash = sin(3.14159265 * p);
    vec3 edgeMix = mix(uEdgeOut, uEdgeIn, pEase);
    float burst = exp(-bd * bd * 42.0) * flash * flash * uBurst;
    col += edgeMix * burst * 0.36;

    // one thin energy ring expands around the merge while p → 0.5 → 1
    float ringR = 0.15 + 0.42 * flash;
    float ring = smoothstep(0.017, 0.0, abs(bd - ringR)) * flash * uBurst;
    float ringHalo = exp(-pow((bd - ringR) * 9.5, 2.0)) * flash * flash * uBurst;
    col += edgeMix * (ring * 0.13 + ringHalo * 0.02);

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/* Visual anchors (measured from the top of the viewport) for every scene,
   in desktop and mobile layouts. Used to centre the vortex/flash. */
const ANCHORS_DESKTOP = {
  hero: [0.705, 0.495],
  threat: [0.672, 0.495],
  lattice: [0.69, 0.495],
  handshake: [0.675, 0.495],
  algorithms: [0.705, 0.495],
  lab: [0.705, 0.49],
  timeline: [0.698, 0.495],
  outro: [0.7, 0.505],
};

const ANCHORS_MOBILE = {
  hero: [0.5, 0.705],
  threat: [0.5, 0.265],
  lattice: [0.5, 0.27],
  handshake: [0.5, 0.27],
  algorithms: [0.5, 0.26],
  lab: [0.5, 0.25],
  timeline: [0.5, 0.27],
  outro: [0.5, 0.28],
};

const EDGE_COLORS = {
  hero: C.acid,
  threat: C.flare,
  lattice: C.acid,
  handshake: C.iris,
  algorithms: C.iris,
  lab: C.acid,
  timeline: C.acid,
  outro: C.acid,
};

function edgeColor(name, role) {
  // the algorithms trio enters on acid (ML-KEM) and leaves on iris (ML-DSA)
  if (name === 'algorithms') return role === 'in' ? C.acid : C.iris;
  return EDGE_COLORS[name] ?? C.iris;
}

function anchorFor(name, vp) {
  const table = vp.mobile ? ANCHORS_MOBILE : ANCHORS_DESKTOP;
  const pair = table[name] ?? [0.5, 0.5];
  // table is measured from the top; shader uv has y pointing up
  return new THREE.Vector2(pair[0], 1 - pair[1]);
}

/**
 * One fixed WebGL canvas sits behind the whole document.
 * ScrollTrigger tells the stage how far each scene is through its own
 * segment; a small scroll-driven state machine in main.js tells the stage
 * when to show a single scene and when two adjacent scenes should morph.
 */
export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setClearColor(C.void, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  /* ---------- single-scene pipeline ---------------------------------- */
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.26, 0.5, 0.42);
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  /* ---------- dual-scene morph pipeline (linear HDR, no output pass) -- */
  const makeMorphComposer = (name) => {
    const rt = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    rt.texture.name = name;
    const comp = new EffectComposer(renderer, rt);
    comp.renderToScreen = false;
    const pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.26, 0.5, 0.42);
    comp.addPass(pass);
    comp.addPass(bloom);
    // RenderPass and UnrealBloomPass never swap, so the finished frame is
    // always in readBuffer (renderTarget2) after comp.render().
    return { comp, pass, bloom };
  };
  const morphOut = makeMorphComposer('morph.out');
  const morphIn = makeMorphComposer('morph.in');
  // make sure the target we sample after rendering is the one RenderPass writes into
  morphOut.comp.readBuffer = morphOut.comp.renderTarget2;
  morphIn.comp.readBuffer = morphIn.comp.renderTarget2;

  const compScene = new THREE.Scene();
  const compCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const compMat = new THREE.ShaderMaterial({
    vertexShader: MORPH_VERT,
    fragmentShader: MORPH_FRAG,
    uniforms: {
      tOut: { value: null },
      tIn: { value: null },
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uAnchorOut: { value: new THREE.Vector2(0.69, 0.5) },
      uAnchorIn: { value: new THREE.Vector2(0.69, 0.5) },
      uVoid: { value: new THREE.Color(C.void) },
      uEdgeOut: { value: new THREE.Color(C.iris) },
      uEdgeIn: { value: new THREE.Color(C.acid) },
      uBurst: { value: 1 },
      uSwirlMul: { value: 1 },
      uFar: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
  });
  const compMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compMat);
  compMesh.frustumCulled = false;
  compScene.add(compMesh);

  /* ---------- state --------------------------------------------------- */
  const vp = { w: window.innerWidth, h: window.innerHeight, mobile: false, compact: false, aspect: 1 };
  const defs = new Map();
  let activeName = null;
  let active = null;
  let transition = null; // { from, to, t }
  let elapsed = 0;
  let last = performance.now();
  const rawPointer = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function updateViewport() {
    vp.w = window.innerWidth;
    vp.h = window.innerHeight;
    vp.aspect = vp.w / vp.h;
    vp.mobile = vp.w < 820;
    vp.compact = vp.w < 1120;
  }

  function resize() {
    updateViewport();
    const dpr = Math.min(window.devicePixelRatio || 1, vp.mobile ? 1.6 : 1.8);
    renderer.setPixelRatio(dpr);
    renderer.setSize(vp.w, vp.h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(vp.w, vp.h);
    for (const m of [morphOut, morphIn]) {
      m.comp.setPixelRatio(dpr);
      m.comp.setSize(vp.w, vp.h);
    }
    bloomPass.strength = vp.mobile ? 0.22 : 0.26;
    bloomPass.radius = 0.5;
    for (const def of defs.values()) {
      if (def.camera) {
        def.camera.aspect = vp.aspect;
        def.camera.updateProjectionMatrix();
      }
      def.resize?.(vp);
    }
  }

  function register(name, def) {
    def.progress = 0;
    defs.set(name, def);
    if (def.camera) {
      def.camera.aspect = vp.aspect;
      def.camera.updateProjectionMatrix();
    }
    def.resize?.(vp);
    return def;
  }

  /** Show one scene immediately (used outside morph windows). */
  function setScene(name) {
    const next = defs.get(name);
    if (!next) return;
    transition = null;
    if (activeName === name && active === next) {
      renderPass.scene = next.scene;
      renderPass.camera = next.camera;
      return;
    }
    active?.onLeave?.();
    activeName = name;
    active = next;
    renderPass.scene = next.scene;
    renderPass.camera = next.camera;
    next.onEnter?.();
  }

  /**
   * Blend two scenes. t=0 is the outgoing scene, t=1 the incoming one;
   * anything in between renders both THREE scenes and dissolves/morphs them
   * through the vortex shader. Scroll direction is irrelevant — scrubbing
   * back simply runs the same morph in reverse.
   */
  function setTransition(fromName, toName, t) {
    const tt = clamp01(t);
    const from = defs.get(fromName);
    const to = defs.get(toName);
    if (!from || !to || from === to) {
      if (from) setScene(fromName);
      return;
    }
    if (tt <= 0.0005) {
      setScene(fromName);
      return;
    }
    if (tt >= 0.9995) {
      setScene(toName);
      return;
    }
    if (!transition) {
      active?.onLeave?.();
      transition = { from: fromName, to: toName, t: tt };
    } else {
      transition.from = fromName;
      transition.to = toName;
      transition.t = tt;
    }
    // "active" mirrors whichever side of the midpoint we are on, so the
    // HUD, debugging and any late single-scene render stay in sync.
    activeName = tt < 0.5 ? fromName : toName;
    active = defs.get(activeName);
    renderPass.scene = active.scene;
    renderPass.camera = active.camera;
  }

  /** Set one scene's scroll progress (kept per scene, not only for the active one). */
  function setProgress(name, p) {
    const def = defs.get(name);
    if (def) def.progress = clamp01(p);
  }

  function onPointerMove(e) {
    rawPointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    rawPointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }

  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

  function updateDef(def, dt) {
    def.update?.({
      time: elapsed,
      dt,
      progress: def.progress ?? 0,
      pointer,
      vp,
      reduced,
    });
  }

  function renderMorph(dt) {
    const from = defs.get(transition.from);
    const to = defs.get(transition.to);
    if (!from || !to) return;

    // advance both figures with their own scroll progress
    updateDef(from, dt);
    updateDef(to, dt);

    const t = transition.t;

    // render each figure into its linear HDR target (with bloom)
    for (const [m, def] of [
      [morphOut, from],
      [morphIn, to],
    ]) {
      m.pass.scene = def.scene;
      m.pass.camera = def.camera;
      m.bloom.strength = bloomPass.strength;
      m.bloom.radius = bloomPass.radius;
      m.bloom.threshold = bloomPass.threshold;
      m.comp.render(dt);
    }

    const ao = anchorFor(transition.from, vp);
    const ai = anchorFor(transition.to, vp);
    const u = compMat.uniforms;
    u.tOut.value = morphOut.comp.readBuffer.texture;
    u.tIn.value = morphIn.comp.readBuffer.texture;
    u.uProgress.value = t;
    u.uTime.value = elapsed;
    u.uAspect.value = vp.aspect;
    u.uAnchorOut.value.copy(ao);
    u.uAnchorIn.value.copy(ai);
    u.uEdgeOut.value.setHex(edgeColor(transition.from, 'out'));
    u.uEdgeIn.value.setHex(edgeColor(transition.to, 'in'));
    // vertical hero → threat jump on mobile: keep the flash subtle so the
    // two anchors do not look like a single collision
    const sep = ao.distanceTo(ai);
    u.uBurst.value = 1 - Math.min(0.65, Math.max(0, (sep - 0.08) / 0.45) * 0.65);
    // when the two anchors sit far apart (hero → threat on phones), skip the
    // vortex twist so each figure dissolves around its own centre cleanly
    u.uSwirlMul.value = 1 - THREE.MathUtils.smoothstep(sep, 0.04, 0.22);
    u.uFar.value = 1 - u.uSwirlMul.value;

    renderer.setRenderTarget(null);
    renderer.setClearColor(C.void, 1);
    renderer.render(compScene, compCamera);
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!reduced) elapsed += dt;
    pointer.x = damp(pointer.x, rawPointer.x, 3.2, dt);
    pointer.y = damp(pointer.y, rawPointer.y, 3.2, dt);

    if (transition) {
      renderMorph(dt);
    } else if (active) {
      updateDef(active, dt);
      composer.render();
    }
    requestAnimationFrame(frame);
  }

  updateViewport();
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });

  return {
    register,
    setScene,
    setTransition,
    setProgress,
    get activeName() {
      return activeName;
    },
    get isMorphing() {
      return !!transition;
    },
    get(name) {
      return defs.get(name);
    },
    vp,
    renderer,
    bloomPass,
    reduced,
  };
}
