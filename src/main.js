import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/jetbrains-mono';
import './style.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { createStage } from './three/core.js';
import { createHero } from './three/hero.js';
import { createThreat } from './three/threat.js';
import { createLattice } from './three/lattice.js';
import { createHandshake } from './three/handshake.js';
import { createAlgorithms } from './three/algorithms.js';
import { createLab } from './three/lab.js';
import { createTimeline } from './three/timeline.js';
import { createOutro } from './three/outro.js';
import { createScore } from './audio/score.js';

gsap.registerPlugin(ScrollTrigger);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothRange = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/* The algorithms rail combines reading holds with sliding transitions.
   Timeline units: 0–1 hold · 1–2 slide · 2–3.2 hold · 3.2–4.2 slide · 4.2–5.2 hold. */
const ALGO_HOLD1 = 1;
const ALGO_SLIDE1_END = 2;
const ALGO_HOLD2_END = 3.2;
const ALGO_SLIDE2_END = 4.2;
const ALGO_TOTAL = 5.2;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function algoMapped(unit) {
  const t = clamp01(unit) * ALGO_TOTAL;
  if (t <= ALGO_HOLD1) return 0;
  if (t < ALGO_SLIDE1_END) return easeInOutCubic(t - ALGO_HOLD1);
  if (t <= ALGO_HOLD2_END) return 1;
  if (t < ALGO_SLIDE2_END) return 1 + easeInOutCubic(t - ALGO_HOLD2_END);
  return 2;
}

/* ==========================================================================
   Small DOM-driven moments
   ========================================================================== */

function setPhases(container, activeIdx, { done = true } = {}) {
  if (!container) return;
  $$('.phase', container).forEach((el, i) => {
    el.classList.toggle('is-active', i === activeIdx);
    el.classList.toggle('is-done', done && i < activeIdx);
  });
}

function setupScrollUI() {
  const nav = $('#nav');
  const bar = $('#scrollBar');

  const syncChrome = () => {
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const y = window.scrollY || doc.scrollTop || 0;
    if (bar) bar.style.transform = `scaleX(${Math.min(1, y / max)})`;
    nav?.classList.toggle('is-scrolled', y > 36);
  };
  window.addEventListener('scroll', syncChrome, { passive: true });
  window.addEventListener('resize', syncChrome, { passive: true });
  syncChrome();

  // soft spotlight following a fine pointer
  const glow = $('#cursorGlow');
  if (glow && window.matchMedia('(pointer: fine)').matches && !reducedMotion) {
    const xTo = gsap.quickTo(glow, 'x', { duration: 0.55, ease: 'power3' });
    const yTo = gsap.quickTo(glow, 'y', { duration: 0.55, ease: 'power3' });
    window.addEventListener(
      'pointermove',
      (e) => {
        glow.style.opacity = '1';
        xTo(e.clientX);
        yTo(e.clientY);
      },
      { passive: true }
    );
  }
}

/* ==========================================================================
   Timeline copy (milestones)
   ========================================================================== */

const MILESTONES = [
  {
    date: 'AUG 2024',
    title: 'The standards land.',
    desc: 'NIST finalizes FIPS 203, 204 and 205 — a complete, standardized toolkit of quantum-resistant algorithms, ready to deploy.',
  },
  {
    date: 'TODAY',
    title: "Know where you're exposed.",
    desc: "Inventory every place RSA, ECC and Diffie-Hellman live: TLS, VPNs, code signing, firmware, identity. Prioritize long-lived secrets — they face 'harvest now, decrypt later' first.",
  },
  {
    date: 'BY 2030',
    title: 'Deprecate the old guard.',
    desc: "NIST's draft migration guidance (IR 8547) expects organizations to deprecate 112-bit classical algorithms such as RSA-2048 and P-256 by 2030. Hybrid modes — classical + PQC — ease the handoff.",
  },
  {
    date: 'BY 2035',
    title: 'Disallow classical public-key crypto.',
    desc: 'The same draft would disallow RSA, ECC and finite-field Diffie-Hellman entirely by 2035, making post-quantum the baseline for every new system.',
  },
];

/* ==========================================================================
   Boot
   ========================================================================== */

async function boot() {
  const loader = $('#loader');
  document.body.classList.add('is-locked');
  const t0 = performance.now();

  try {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 1400))]);
  } catch {
    /* fonts are optional */
  }

  try {
    init();
  } catch (err) {
    console.error('LATTICE failed to initialise:', err);
    document.documentElement.classList.add('no-webgl');
  }

  const wait = Math.max(0, 800 - (performance.now() - t0));
  window.setTimeout(() => {
    loader?.classList.add('is-done');
    document.documentElement.classList.add('is-ready');
    document.body.classList.remove('is-locked');
    playIntro();
    ScrollTrigger.refresh();
  }, wait);
}

function init() {
  /* ---------- WebGL stage + scenes ------------------------------------- */
  setupScrollUI();

  const canvas = $('#webgl');
  const stage = createStage(canvas);

  stage.register('hero', createHero(stage));
  stage.register('threat', createThreat(stage));
  stage.register('lattice', createLattice(stage));
  stage.register('handshake', createHandshake(stage));
  stage.register('algorithms', createAlgorithms(stage));
  const labScene = stage.register('lab', createLab(stage));
  const timelineScene = stage.register('timeline', createTimeline(stage));
  stage.register('outro', createOutro(stage));

  // Generative score + animation sound effects (starts silent; opt in via the nav toggle or M)
  const audio = createScore();

  /* ---------- Lenis smooth scroll ------------------------------------- */
  let lenis = null;
  if (!reducedMotion) {
    lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 1,
      smoothWheel: true,
      syncTouch: false,
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const scrollToEl = (target, opts = {}) => {
    if (lenis) lenis.scrollTo(target, { duration: 1.6, ...opts });
    else if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'smooth' });
    else target?.scrollIntoView({ behavior: 'smooth' });
  };

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (!href || href.length < 2) return;
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      e.preventDefault();
      scrollToEl(target);
    });
  });

  /* ---------- DOM elements -------------------------------------------- */
  const hudNum = $('#hudNum');
  const hudName = $('#hudName');
  const navLinks = $$('.nav-links a');
  const navCta = $('.nav-cta');
  const soundToggle = $('#soundToggle');
  const soundLabel = $('[data-sound-label]');

  function setSoundUI(on) {
    soundToggle?.classList.toggle('is-on', on);
    soundToggle?.setAttribute('aria-pressed', String(on));
    soundToggle?.setAttribute(
      'aria-label',
      on ? 'Mute the synthesized background score and sound effects' : 'Enable the synthesized background score and sound effects'
    );
    if (soundLabel) soundLabel.textContent = on ? 'Sound on' : 'Sound off';
  }

  async function toggleSound() {
    if (audio.enabled) {
      audio.disable();
      setSoundUI(false);
      return;
    }
    if (!soundToggle || soundToggle.classList.contains('is-loading')) return;
    soundToggle.classList.add('is-loading');
    let ok = false;
    try {
      ok = await audio.enable();
    } catch (err) {
      console.warn('Audio could not start:', err);
    }
    soundToggle.classList.remove('is-loading');
    setSoundUI(ok);
    if (ok) {
      audio.sfxEnable();
      audio.setMood(activeKey);
    }
  }

  soundToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSound();
  });
  setSoundUI(false);

  // M toggles the score (ignored while typing or with modifiers)
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'm' || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
    e.preventDefault();
    toggleSound();
  });

  // tiny click tick for ordinary links/buttons; special controls play their own sounds
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest?.('a[href], button');
      if (!el) return;
      if (el.id === 'soundToggle' || el.classList.contains('target-btn') || el.classList.contains('rail-item')) return;
      audio.uiClick();
    },
    true
  );

  const threatSection = $('#threat');
  const latticeSection = $('#lattice');
  const handshakeSection = $('#handshake');
  const algoSection = $('#algorithms');
  const labSection = $('#lab');
  const timelineSection = $('#timeline');
  const outroSection = $('#outro');

  const sceneProgress = new Map();
  const sceneMeta = {};

  // Threat readout
  const threatSteps = $('[data-threat-steps]');
  const threatBar = $('[data-threat-bar]');
  const threatStatus = $('[data-threat-status]');
  let threatPhase = -1;
  let threatPrevP = 0;
  function updateThreatUI(p) {
    if (p > threatPrevP + 0.0005) {
      if (threatPrevP < 0.45 && p >= 0.45) {
        if (audio.isMood('threat')) audio.sfxShatter();
      } else if (threatPrevP < 0.3 && p >= 0.3) {
        if (audio.isMood('threat')) audio.sfxThreatRise();
      }
    }
    threatPrevP = p;
    const idx = p < 0.26 ? 0 : p < 0.62 ? 1 : 2;
    if (idx !== threatPhase) {
      threatPhase = idx;
      setPhases(threatSteps, idx);
    }
    const margin = 1 - clamp01((p - 0.22) / 0.42);
    if (threatBar) {
      threatBar.style.transform = `scaleX(${Math.max(0.015, margin)})`;
      threatBar.style.background = margin > 0.55 ? 'var(--acid)' : 'var(--flare)';
    }
    if (threatStatus) {
      const label = idx === 0 ? 'INTACT' : idx === 1 ? 'INTERCEPTED' : 'BROKEN';
      if (threatStatus.textContent !== label) threatStatus.textContent = label;
      threatStatus.classList.toggle('is-warn', idx === 1);
      threatStatus.classList.toggle('is-bad', idx === 2);
    }
  }

  // Lattice phases
  const latticeSteps = $('[data-lattice-steps]');
  let latticePhase = -1;
  let latticePrevP = 0;
  function updateLatticeUI(p) {
    if (p > latticePrevP + 0.0005) {
      if (latticePrevP < 0.22 && p >= 0.22 && audio.isMood('lattice')) audio.sfxBasisSwap();
      if (latticePrevP < 0.56 && p >= 0.56 && audio.isMood('lattice')) audio.sfxVectorFound();
    }
    latticePrevP = p;
    const idx = p < 0.22 ? 0 : p < 0.56 ? 1 : 2;
    if (idx === latticePhase) return;
    latticePhase = idx;
    setPhases(latticeSteps, idx);
  }

  // Handshake phases + chip
  const handshakeSteps = $('[data-handshake-steps]');
  const handshakeChip = $('.stage-chip');
  const handshakeStatus = $('[data-handshake-status]');
  const HANDSHAKE_LABELS = [
    ['ALICE → BOB · PUBLIC KEY', ''],
    ['BOB → ALICE · CIPHERTEXT', ''],
    ['SHARED SECRET · DERIVED', 'is-acid'],
    ['EVE · CONNECTION LOST', 'is-flare'],
  ];
  let handshakePhase = -1;
  let handshakePrevP = 0;
  function updateHandshakeUI(p) {
    if (p > handshakePrevP + 0.0005) {
      if (handshakePrevP < 0.28 && p >= 0.28 && audio.isMood('handshake')) audio.sfxHandshake(1);
      if (handshakePrevP < 0.5 && p >= 0.5 && audio.isMood('handshake')) audio.sfxHandshake(2);
      if (handshakePrevP < 0.76 && p >= 0.76 && audio.isMood('handshake')) audio.sfxHandshake(3);
    }
    handshakePrevP = p;
    const idx = p < 0.28 ? 0 : p < 0.5 ? 1 : p < 0.76 ? 2 : 3;
    if (idx === handshakePhase) return;
    handshakePhase = idx;
    setPhases(handshakeSteps, idx);
    if (handshakeStatus) handshakeStatus.textContent = HANDSHAKE_LABELS[idx][0];
    if (handshakeChip) {
      handshakeChip.classList.toggle('is-acid', HANDSHAKE_LABELS[idx][1] === 'is-acid');
      handshakeChip.classList.toggle('is-flare', HANDSHAKE_LABELS[idx][1] === 'is-flare');
    }
  }

  // Algorithms UI
  const algoCountCur = $('[data-algo-cur]');
  const algoDots = $$('.algo-dot');
  let algoIdx = -1;
  function updateAlgoUI(unit) {
    const idx = Math.min(2, Math.floor(algoMapped(unit) + 1e-4));
    if (idx === algoIdx) return;
    algoIdx = idx;
    if (algoCountCur) algoCountCur.textContent = `0${idx + 1}`;
    algoDots.forEach((d, i) => d.classList.toggle('is-active', i === idx));
  }

  // Timeline UI
  const msDate = $('[data-ms-date]');
  const msTitle = $('[data-ms-title]');
  const msDesc = $('[data-ms-desc]');
  const msDetail = $('.milestone-detail');
  const railFill = $('[data-rail-fill]');
  const railItems = $$('.rail-item');
  let milestoneIdx = -1;
  let timelineTrigger = null;
  function updateTimelineUI(p) {
    if (railFill) railFill.style.transform = `scaleX(${p})`;
    const idx = Math.min(3, Math.floor(p * 4));
    if (idx === milestoneIdx) return;
    const prevIdx = milestoneIdx;
    const first = milestoneIdx === -1;
    milestoneIdx = idx;
    if (!first && idx > prevIdx && audio.isMood('timeline')) audio.sfxMilestone(idx);
    railItems.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
      el.classList.toggle('is-done', i < idx);
    });
    const m = MILESTONES[idx];
    if (msDate) msDate.textContent = m.date;
    if (msTitle) msTitle.textContent = m.title;
    if (msDesc) msDesc.textContent = m.desc;
    if (!first && msDetail && !reducedMotion) {
      gsap.fromTo(
        msDetail,
        { y: 16, autoAlpha: 0.2 },
        { y: 0, autoAlpha: 1, duration: 0.55, ease: 'power3.out', overwrite: 'auto' }
      );
    }
  }

  /* ---------- Scene windows & morph engine -----------------------------
     ScrollTrigger defines contiguous reading windows (a section becomes
     "current" when its top reaches 35% of the viewport), but the WebGL stage
     no longer cuts at those boundaries. Around every boundary we open a
     symmetric morph window: the outgoing figure spirals inward, the incoming
     figure unfurls from the same point, and both scenes are rendered together
     for the entire hand-over. Scrolling back runs the same morph in reverse. */
  const bindings = [];
  let activeKey = 'hero';

  function setActiveChrome(key) {
    const meta = sceneMeta[key];
    activeKey = key;
    // mobile layout: hero reads from the top, every other scene from below
    document.body.dataset.scrim = key === 'hero' ? 'top' : 'bottom';
    if (meta) {
      if (hudNum) hudNum.textContent = meta.index;
      if (hudName) hudName.textContent = meta.name;
    }
    navLinks.forEach((a) => a.classList.toggle('is-current', a.dataset.nav === key));
    navCta?.classList.toggle('is-current', key === 'lab');
    audio.setMood(key);
  }

  function registerActivation(section) {
    const key = section.dataset.scene;
    sceneMeta[key] = { index: section.dataset.index, name: section.dataset.name };
    sceneProgress.set(key, 0);
    const isFirst = section === document.querySelector('main > section');
    const isLast = section === outroSection;
    const trigger = ScrollTrigger.create({
      trigger: section,
      start: isFirst ? 'top top' : 'top 35%',
      end: isLast ? 'bottom bottom' : 'bottom 35%',
      onToggle: (self) => {
        if (self.isActive) setActiveChrome(key);
      },
      onUpdate: (self) => {
        if (!self.isActive) return;
        if (key === 'hero' || key === 'lab' || key === 'outro') {
          sceneProgress.set(key, self.progress);
          stage.setProgress(key, self.progress);
        }
      },
      onRefresh: (self) => {
        if (key === 'hero' || key === 'lab' || key === 'outro') {
          sceneProgress.set(key, self.progress);
          stage.setProgress(key, self.progress);
        }
      },
    });
    bindings.push({ key, trigger, section });
    // hero's scene progress runs from the top of the page to its hand-over
    if (key === 'hero') {
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: 'bottom 35%',
        onUpdate: (self) => {
          sceneProgress.set(key, self.progress);
          stage.setProgress(key, self.progress);
        },
        onRefresh: (self) => {
          sceneProgress.set(key, self.progress);
          stage.setProgress(key, self.progress);
        },
      });
    }
  }

  $$('main > section[data-scene]').forEach(registerActivation);

  function registerPinnedScene(section, key, onProgress) {
    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        sceneProgress.set(key, self.progress);
        stage.setProgress(key, self.progress);
        onProgress?.(self.progress);
      },
      onRefresh: (self) => {
        stage.setProgress(key, self.progress);
        onProgress?.(self.progress);
      },
    });
  }

  registerPinnedScene(threatSection, 'threat', updateThreatUI);
  registerPinnedScene(latticeSection, 'lattice', updateLatticeUI);
  registerPinnedScene(handshakeSection, 'handshake', updateHandshakeUI);

  // algorithms — the horizontal rail holds on each panel, then slides to the
  // next. Its scrubbed timeline feeds a continuous morph position (0 → 2) to
  // the 3D trio: figures implode into the core and re-expand as the next one
  // while the copy slides, instead of popping in.
  const algoTrack = $('[data-algo-track]');
  let algoTimeline = null;
  let algoPrevMapped = 0;
  const syncAlgo = () => {
    const unit = algoTimeline ? algoTimeline.totalProgress() : 0;
    const mapped = algoMapped(unit); // holds at 0 / 1 / 2, slides between
    const chapter = Math.min(2, Math.floor(mapped + 1e-4));
    if (mapped > algoPrevMapped + 0.0005) {
      if (algoPrevMapped < 0.5 && mapped >= 0.5 && audio.isMood('algorithms')) audio.sfxAlgoMorph(0);
      if (algoPrevMapped < 1.5 && mapped >= 1.5 && audio.isMood('algorithms')) audio.sfxAlgoMorph(1);
    }
    algoPrevMapped = mapped;
    audio.setAlgoChapter(chapter);
    const sceneP = mapped / 2; // algorithms.js reads p * 2 as its morph position
    sceneProgress.set('algorithms', sceneP);
    stage.setProgress('algorithms', sceneP);
    updateAlgoUI(unit);
  };
  if (algoTrack) {
    algoTimeline = gsap.timeline({
      onUpdate: syncAlgo,
      scrollTrigger: {
        trigger: algoSection,
        start: 'top top',
        end: 'bottom bottom',
        scrub: reducedMotion ? true : 0.5,
        invalidateOnRefresh: true,
        onRefresh: syncAlgo,
      },
    });
    algoTimeline
      .to(algoTrack, { xPercent: -33.3333, duration: 1, ease: 'power2.inOut' }, ALGO_HOLD1)
      .to(algoTrack, { xPercent: -66.6666, duration: 1, ease: 'power2.inOut' }, ALGO_HOLD2_END)
      .set({}, {}, ALGO_TOTAL);
    syncAlgo();
  }

  timelineTrigger = ScrollTrigger.create({
    trigger: timelineSection,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      sceneProgress.set('timeline', self.progress);
      stage.setProgress('timeline', self.progress);
      updateTimelineUI(self.progress);
    },
    onRefresh: (self) => {
      stage.setProgress('timeline', self.progress);
      updateTimelineUI(self.progress);
    },
  });

  /* Morph state machine: the stage follows the scroll position directly.
     Boundaries are the activation starts of every scene after the first. */
  let sceneKeys = [];
  let sceneBoundaries = [];
  function refreshBoundaries() {
    sceneKeys = bindings.map((b) => b.key);
    sceneBoundaries = bindings.slice(1).map((b) => b.trigger.start);
  }

  function setMobileScrim(mode) {
    if (document.body.dataset.scrim !== mode) document.body.dataset.scrim = mode;
  }

  // Mobile scrim choreography: normal scenes use their top/bottom scrim; the
  // hero ↔ threat hand-over fades through a special in-between scrim so the
  // outgoing hero (bottom) and incoming padlock (top) both stay visible.
  function scrimForTransition(from, to, t, y) {
    const heroThreat = (from === 'hero' && to === 'threat') || (from === 'threat' && to === 'hero');
    if (window.innerWidth < 820 && heroThreat) {
      if (t < 0.16) return 'top';
      if (t > 0.84) return 'bottom';
      return 'morph';
    }
    const key = t < 0.5 ? from : to;
    return key === 'hero' ? 'top' : 'bottom';
  }

  let morphAudioPair = null;
  let morphAudioPrev = 0;

  // Sections whose opacity is currently being faded for a phone morph
  const fadedSections = [];
  function clearSectionFades() {
    for (const el of fadedSections) el.style.opacity = '';
    fadedSections.length = 0;
  }

  function updateStageForScroll() {
    if (!sceneBoundaries.length) return;
    clearSectionFades();
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const isPhone = window.innerWidth < 820;
    const half = Math.max(150, window.innerHeight * (isPhone ? 0.32 : 0.34));
    for (let i = 0; i < sceneBoundaries.length; i++) {
      const b = sceneBoundaries[i];
      if (y > b - half && y < b + half) {
        const t = (y - (b - half)) / (half * 2);
        const fromKey = sceneKeys[i];
        const toKey = sceneKeys[i + 1];
        stage.setTransition(fromKey, toKey, t);
        // morphed audio: a continuous noise riser follows t, and crossing the
        // midpoint (where the two figures trade places) fires a sub + chime
        const pair = `${fromKey}>${toKey}`;
        if (morphAudioPair !== pair) {
          morphAudioPair = pair;
          morphAudioPrev = t;
        } else {
          if (morphAudioPrev < 0.5 && t >= 0.5) audio.sfxMorphImpact(toKey);
          morphAudioPrev = t;
        }
        audio.setMorph(t);
        // keep HUD/nav in lock-step even when the page is jumped programmatically
        setActiveChrome(t < 0.5 ? fromKey : toKey);
        setMobileScrim(scrimForTransition(fromKey, toKey, t, y));
        // On phones the outgoing copy would otherwise drift up through the
        // morphing figure. Fade the outgoing section out as the hand-over
        // begins; the incoming section enters from the bottom over the scrim.
        if (isPhone) {
          const outEl = bindings[i].section;
          const fade = 1 - smoothRange(0.08, 0.5, t);
          outEl.style.opacity = fade > 0.995 ? '' : fade.toFixed(3);
          fadedSections.push(outEl);
        }
        return;
      }
    }
    if (morphAudioPair !== null) {
      morphAudioPair = null;
      audio.setMorph(0);
    }
    let idx = 0;
    while (idx < sceneBoundaries.length && y >= sceneBoundaries[idx]) idx++;
    const key = sceneKeys[idx] ?? 'hero';
    stage.setScene(key);
    setActiveChrome(key);
    setMobileScrim(key === 'hero' ? 'top' : 'bottom');
  }

  ScrollTrigger.addEventListener('refresh', () => {
    refreshBoundaries();
    updateStageForScroll();
  });
  window.addEventListener('scroll', updateStageForScroll, { passive: true });
  window.addEventListener('resize', () => updateStageForScroll(), { passive: true });

  // milestone rail jumps to the matching part of the timeline scene
  railItems.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (audio.isMood('timeline')) audio.uiClick();
      const i = Number(btn.dataset.ms);
      if (!timelineTrigger) return;
      const start = timelineTrigger.start;
      const end = timelineTrigger.end;
      const target = start + ((i + 0.32) / 4) * (end - start);
      scrollToEl(target, { duration: 1.5 });
    });
  });

  /* ---------- LAB ------------------------------------------------------ */
  const LAB_DATA = {
    rsa: {
      cmd: 'select target --rsa-2048',
      out: 'Target acquired: RSA-2048 · 2048-bit modulus · ~112-bit classical security.',
      attackCmd: 'shor --target rsa-2048',
      running: 'Building quantum circuit… estimating period…',
      result: '✕ BROKEN — private key recovered. Classical security → 0 bits.',
      resultClass: 'is-bad',
      badge: 'STATUS · TARGET NEUTRALIZED',
      badgeClass: 'is-bad',
      runClass: 'is-bad',
    },
    ecc: {
      cmd: 'select target --ecc-256',
      out: 'Target acquired: ECC-256 · NIST P-256 curve · ~128-bit classical security.',
      attackCmd: 'shor --target ecc-256',
      running: 'Building quantum circuit… solving discrete logarithm…',
      result: '✕ BROKEN — private key recovered. Classical security → 0 bits.',
      resultClass: 'is-bad',
      badge: 'STATUS · TARGET NEUTRALIZED',
      badgeClass: 'is-bad',
      runClass: 'is-bad',
    },
    pqc: {
      cmd: 'select target --ml-kem-768',
      out: 'Target acquired: ML-KEM-768 · NIST category 3 · module-lattice key encapsulation.',
      attackCmd: 'shor --target ml-kem-768',
      running: 'Searching for a hidden period… sampling the lattice…',
      result: '✓ HOLDS — no period, no shortcut. The shortest-vector problem remains hard.',
      resultClass: 'is-good',
      badge: 'STATUS · ATTACK DEFLECTED',
      badgeClass: 'is-good',
      runClass: 'is-deflected',
    },
  };

  const runBtn = $('#runAttack');
  const runLabel = $('[data-run-label]');
  const targetBtns = $$('.target-btn');
  const termCmd = $('#termCommand');
  const termOut = $('#termOutput');
  const termResult = $('#termResult');
  const labBadge = $('.lab-badge');
  const labBadgeText = $('[data-lab-badge]');
  const lab = { target: 'rsa', running: false, timers: [] };

  function clearLabTimers() {
    lab.timers.forEach((t) => window.clearTimeout(t));
    lab.timers = [];
  }

  function setLabBadge(text, cls = '') {
    if (labBadgeText) labBadgeText.textContent = text;
    if (labBadge) {
      labBadge.classList.remove('is-bad', 'is-good');
      if (cls) labBadge.classList.add(cls);
    }
  }

  function resetTerminal(name) {
    const d = LAB_DATA[name];
    if (termCmd) termCmd.textContent = d.cmd;
    if (termOut) termOut.textContent = d.out;
    if (termResult) {
      termResult.textContent = '';
      termResult.className = 'term-line term-result';
    }
  }

  function setRunBtn(state) {
    if (!runBtn) return;
    runBtn.classList.remove('is-running', 'is-bad', 'is-deflected');
    if (state === 'running') {
      runBtn.disabled = true;
      runBtn.classList.add('is-running');
      if (runLabel) runLabel.textContent = "Running Shor's algorithm…";
    } else if (state === 'done-bad') {
      runBtn.disabled = false;
      runBtn.classList.add('is-bad');
      if (runLabel) runLabel.textContent = "Run Shor's algorithm again";
    } else if (state === 'done-good') {
      runBtn.disabled = false;
      runBtn.classList.add('is-deflected');
      if (runLabel) runLabel.textContent = "Run Shor's algorithm again";
    } else {
      runBtn.disabled = false;
      if (runLabel) runLabel.textContent = "Run Shor's algorithm";
    }
  }

  function selectTarget(name) {
    if (!LAB_DATA[name] || name === lab.target) return;
    clearLabTimers();
    lab.running = false;
    lab.target = name;
    labScene.setTarget(name);
    targetBtns.forEach((b) => {
      const on = b.dataset.target === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    resetTerminal(name);
    setLabBadge('STATUS · LOCKED');
    setRunBtn('idle');
  }

  targetBtns.forEach((btn) =>
    btn.addEventListener('click', () => {
      const name = btn.dataset.target;
      if (name === lab.target) return;
      selectTarget(name);
      if (audio.isMood('lab')) audio.sfxLabSelect(name);
    })
  );

  runBtn?.addEventListener('click', () => {
    if (lab.running) return;
    const name = lab.target;
    const d = LAB_DATA[name];
    if (!labScene.attack()) return;
    lab.running = true;
    clearLabTimers();
    if (audio.isMood('lab')) audio.sfxLabCharge();
    if (termCmd) termCmd.textContent = d.attackCmd;
    if (termOut) termOut.textContent = d.running;
    if (termResult) {
      termResult.textContent = '';
      termResult.className = 'term-line term-result';
    }
    setLabBadge('STATUS · ATTACK IN PROGRESS');
    setRunBtn('running');

    lab.timers.push(
      window.setTimeout(() => {
        if (name === 'pqc') audio.sfxDeflect();
        else audio.sfxShatter(0.85);
        if (termOut) termOut.textContent = name === 'pqc' ? 'Quantum interference pattern: flat. No exploitable structure.' : 'Quantum interference pattern: periodic. Period found.';
        if (termResult) {
          termResult.textContent = d.result;
          termResult.className = `term-line term-result is-visible ${d.resultClass}`;
        }
        setLabBadge(d.badge, d.badgeClass);
      }, 1500)
    );
    lab.timers.push(
      window.setTimeout(() => {
        lab.running = false;
        setRunBtn(name === 'pqc' ? 'done-good' : 'done-bad');
      }, 2200)
    );
  });

  /* ---------- boot synchronisation ------------------------------------ */
  // Seed DOM states at p = 0
  updateThreatUI(0);
  updateLatticeUI(0);
  updateHandshakeUI(0);
  updateAlgoUI(0);
  updateTimelineUI(0);

  ScrollTrigger.refresh();
  refreshBoundaries();
  setActiveChrome('hero');
  updateStageForScroll();

  // If the page was restored mid-scroll (or inside a morph window), sync the
  // chrome and the stage once more after fonts/layout have settled.
  window.setTimeout(() => {
    ScrollTrigger.refresh();
    refreshBoundaries();
    const active = bindings.find((b) => b.trigger.isActive);
    setActiveChrome(active ? active.key : 'hero');
    updateStageForScroll();
  }, 60);

  /* ---------- scroll-in reveals --------------------------------------- */
  if (!reducedMotion) {
    const titleReveals = $$('.section-title');
    titleReveals.forEach((title) => {
      gsap.from(title.querySelectorAll('.line > span'), {
        yPercent: 112,
        duration: 1.05,
        ease: 'power4.out',
        stagger: 0.085,
        scrollTrigger: { trigger: title, start: 'top 88%', once: true },
      });
    });

    // pinned copy cascades
    [threatSection, latticeSection, handshakeSection, timelineSection].forEach((section) => {
      const copy = $('.copy', section);
      if (!copy) return;
      const items = $$('.lead, .viz-key, .phase-list, .milestone-detail, .micro-note', copy);
      items.forEach((el, i) => {
        gsap.from(el, {
          y: 26,
          autoAlpha: 0,
          duration: 0.85,
          delay: i * 0.06,
          ease: 'power3.out',
          scrollTrigger: { trigger: section, start: 'top 78%', once: true },
        });
      });
    });

    // lab controls
    const labCopy = $('.lab-copy');
    if (labCopy) {
      $$('.lead, .target-row, .run-btn, .terminal', labCopy).forEach((el, i) => {
        gsap.from(el, {
          y: 24,
          autoAlpha: 0,
          duration: 0.8,
          delay: i * 0.07,
          ease: 'power3.out',
          scrollTrigger: { trigger: labSection, start: 'top 62%', once: true },
        });
      });
    }

    // outro lead + buttons
    const outroCopy = $('.outro-hero .copy');
    if (outroCopy) {
      $$('.lead, .hero-actions', outroCopy).forEach((el, i) => {
        gsap.from(el, {
          y: 24,
          autoAlpha: 0,
          duration: 0.85,
          delay: i * 0.08,
          ease: 'power3.out',
          scrollTrigger: { trigger: outroSection, start: 'top 60%', once: true },
        });
      });
    }

    // notes cards
    const notesGrid = $('.notes-grid');
    if (notesGrid) {
      gsap.from($$('.note-card', notesGrid), {
        y: 46,
        autoAlpha: 0,
        duration: 0.95,
        ease: 'power3.out',
        stagger: 0.12,
        scrollTrigger: { trigger: notesGrid, start: 'top 82%', once: true },
      });
    }

    // resource rows
    const resList = $('.resource-list');
    if (resList) {
      gsap.from($$('a', resList), {
        y: 22,
        autoAlpha: 0,
        duration: 0.7,
        ease: 'power3.out',
        stagger: 0.07,
        scrollTrigger: { trigger: resList, start: 'top 88%', once: true },
      });
    }
  }

  // expose for debugging
  window.__LATTICE__ = { stage, lenis, ScrollTrigger, audio };
}

/* ==========================================================================
   Intro animation (runs once the loader curtain lifts)
   ========================================================================== */

function playIntro() {
  if (reducedMotion) return;
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  tl.from('.nav', { y: -26, autoAlpha: 0, duration: 0.8 }, 0)
    .from('.hero-top', { y: 14, autoAlpha: 0, duration: 0.7 }, 0.1)
    .from('.hero-title .line > span', { yPercent: 118, duration: 1.2, stagger: 0.085 }, 0.14)
    .from('[data-hero-lead]', { y: 24, autoAlpha: 0, duration: 0.85 }, 0.62)
    .from('[data-hero-actions]', { y: 20, autoAlpha: 0, duration: 0.85 }, 0.74)
    .from('.hero-badges, .scroll-cue', { autoAlpha: 0, duration: 0.9, stagger: 0.1 }, 0.9);
}

boot();
