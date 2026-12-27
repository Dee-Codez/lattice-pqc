/**
 * LATTICE — "The Harmonic Lattice"
 * A bespoke, generative Web Audio score built from the mathematics of the
 * subject instead of generic pop chords or a drum-machine groove.
 *
 * Concept
 * -------
 * 1. TUNING: every pitched sound comes from one just-intonation D harmonic
 *    lattice — integer ratios 1/1, 9/8, 5/4, 4/3, 3/2, 5/3, 7/4, 15/8, 2/1 …
 *    Pure intervals beat gently against each other (glass-harmonica / bowed
 *    crystal / tuning-fork colours) instead of equal-tempered saw pads.
 * 2. PLANES: there are no chord progressions. A plane is a subset of the
 *    harmonic lattice that slowly gains or loses intervals over a D drone,
 *    like lattice points settling into a plane. Planes cross-fade every
 *    few bars.
 * 3. LATTICE WALKS: the melody is a deterministic walk through that lattice
 *    (one root, no functional harmony). Each scene gives the walk a
 *    different physical voice:
 *       fork   — tuning-fork / crystal bars (hero, outro, lab)
 *       bar    — tuned wooden kalimba bars (lattice, ML-KEM, clock)
 *       glass  — glass marimba call-and-response (Alice / Bob handshake)
 *       bowl   — inharmonic singing-bowl / seal stamps (ML-DSA)
 *       binary — 0/1 data blips (SLH-DSA hash tree)
 * 4. PULSE is mechanical or informational, never a drum kit: a heartbeat
 *    under the threat, pin-tick lattice coordinates, clock escapement for
 *    the migration clock, soft scanner pulses in the lab.
 * 5. MOTION: a phase-interference riser (two near-unison tones splitting
 *    apart + band-passed air) follows every 3D morph; midpoint impacts are
 *    a mechanical lock thunk plus a pure fifth, not a trailer boom.
 * 6. EFFECTS: weaponised versions of the same palette — Shor sweep, glass
 *    padlock shatter, tuning-fork basis swap, packet blips, bowl/bar/binary
 *    morphs, period-finding charge (accelerating gate + rising tone), shield
 *    bloom and clock chimes.
 */

const D3 = 146.83; // D3 — the root of the harmonic lattice (D4 ≈ 293.66, A4 ≈ 440.5)
const MASTER_LEVEL = 0.86;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/* Just-intonation harmonic lattice, as multipliers of D3.
   Indices are used by the lattice-walk sequencer. */
const JI = [
  1, // 0  D3
  9 / 8, // 1  E3
  5 / 4, // 2  F#3
  4 / 3, // 3  G3
  3 / 2, // 4  A3
  5 / 3, // 5  B3
  7 / 4, // 6  C4 (septimal)
  15 / 8, // 7  C#4
  2, // 8  D4
  9 / 4, // 9  E4
  5 / 2, // 10 F#4
  8 / 3, // 11 G4
  3, // 12 A4 (≈440.5)
  10 / 3, // 13 B4
  7 / 2, // 14 C5
  4, // 15 D5
  9 / 2, // 16 E5
  5, // 17 F#5
  6, // 18 A5
  8, // 19 D6
  9, // 20 E6
  10, // 21 F#6
  12, // 22 A6
];
const jf = (idx) => D3 * JI[idx % JI.length];

/* Fixed "walk pattern" helpers: values are JI indices, -1 is a rest. */
const P = (...a) => a;

/* ------------------------------------------------------------------ */
/*  Moods: each scene is a set of lattice planes, a walk and a pulse.  */
/* ------------------------------------------------------------------ */
const MOODS = {
  // 00 — The Lock: sparse tuning-fork walk over slow D-minor/major planes
  hero: {
    bpm: 76,
    planeBars: 3,
    padOctave: 1,
    padCutoff: 820,
    padLevel: 0.66,
    droneLevel: 0.64,
    droneCutoff: 440,
    fifthLevel: 0.26,
    airLevel: 0.2,
    planes: [
      [1, 3 / 2, 9 / 8, 5 / 3],
      [1, 3 / 2, 5 / 4, 7 / 4],
      [1, 3 / 2, 4 / 3, 9 / 8],
      [1, 3 / 2, 9 / 8, 5 / 3],
    ],
    voice: 'fork',
    walkLevel: 0.74,
    walkDecay: 2.3,
    walkPattern: P(15, -1, -1, -1, 12, -1, -1, 10, -1, -1, 9, -1, 8, -1, -1, -1),
    pulse: null,
  },

  // 01 — The Threat: beating minor-second clusters, low singing bowl, heartbeat
  threat: {
    bpm: 68,
    planeBars: 2,
    padOctave: 1,
    padCutoff: 450,
    padLevel: 0.52,
    droneLevel: 0.62,
    droneCutoff: 310,
    fifthLevel: 0.1,
    airLevel: 0.18,
    planes: [
      [1, 16 / 15, 3 / 2],
      [1, 6 / 5, 8 / 5],
      [1, 7 / 5, 3 / 2, 9 / 5],
      [1, 16 / 15, 6 / 5],
    ],
    voice: 'bowl',
    walkLevel: 0.42,
    walkDecay: 1.6,
    walkPattern: P(12, -1, -1, -1, -1, -1, 8, -1, -1, -1, 13, -1, -1, -1, 8, -1),
    pulse: { type: 'heartbeat', pattern: [1, 0, 0.5, 0, 0, 0, 0, 0, 0.8, 0, 0.42, 0, 0, 0, 0, 0] },
    pulseLevel: 0.52,
  },

  // 02 — The Lattice: bright D6/9 planes, tuned wooden bar walk, coordinate pins
  lattice: {
    bpm: 84,
    planeBars: 2,
    padOctave: 2,
    padCutoff: 1600,
    padLevel: 0.34,
    droneLevel: 0.38,
    droneCutoff: 550,
    fifthLevel: 0.28,
    airLevel: 0.1,
    planes: [
      [1, 3 / 2, 9 / 8, 5 / 3],
      [1, 3 / 2, 5 / 4, 9 / 8],
      [1, 3 / 2, 7 / 4, 9 / 8],
      [1, 3 / 2, 15 / 8, 9 / 8],
    ],
    voice: 'bar',
    walkLevel: 0.62,
    walkDecay: 0.7,
    walkPattern: P(15, -1, 12, -1, 17, -1, 13, -1, 15, -1, 19, -1, 16, -1, 12, 13),
    pulse: { type: 'pin', pattern: [1, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0.6, 0, 0, 0] },
    pulseLevel: 0.34,
  },

  // 03 — ML-KEM: glass-marimba call/response, soft packet tocks
  handshake: {
    bpm: 88,
    planeBars: 2,
    padOctave: 2,
    padCutoff: 1300,
    padLevel: 0.52,
    droneLevel: 0.44,
    droneCutoff: 520,
    fifthLevel: 0.3,
    airLevel: 0.15,
    planes: [
      [1, 3 / 2, 9 / 8, 5 / 3],
      [1, 3 / 2, 5 / 4, 5 / 3],
      [1, 3 / 2, 9 / 8, 5 / 3],
      [1, 3 / 2, 5 / 4, 15 / 8],
    ],
    voice: 'glass',
    walkLevel: 0.78,
    walkDecay: 0.5,
    walkPattern: P(15, -1, 17, -1, 12, -1, 10, -1, 15, 12, 17, 15, 13, 15, 12, 10),
    pulse: { type: 'tock', pattern: [1, 0, 0, 0, 0, 0, 0.55, 0, 0, 0, 0.85, 0, 0, 0, 0.5, 0] },
    pulseLevel: 0.52,
  },

  // 04 — Algorithms: three chapters, three instrument families on one lattice
  algorithms: {
    bpm: 90,
    planeBars: 1,
    padOctave: 2,
    padCutoff: 1500,
    padLevel: 0.38,
    droneLevel: 0.44,
    droneCutoff: 540,
    fifthLevel: 0.32,
    airLevel: 0.14,
    planes: [
      [1, 3 / 2, 9 / 8, 5 / 3],
      [1, 3 / 2, 5 / 4, 9 / 8],
      [1, 3 / 2, 7 / 4, 9 / 8],
      [1, 3 / 2, 15 / 8, 5 / 4],
    ],
    chapters: [
      // ML-KEM — tuned bars, key-like plucks, coordinate pins
      {
        voice: 'bar',
        walkLevel: 0.8,
        walkDecay: 0.52,
        walkPattern: P(15, -1, 12, 15, 17, -1, 12, -1, 15, 13, 12, -1, 10, 12, 15, -1),
        pulse: { type: 'pin', pattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0] },
        pulseLevel: 0.48,
        padCutoff: 1500,
      },
      // ML-DSA — singing bowl stamp, sparse ceremonial signature
      {
        voice: 'bowl',
        walkLevel: 0.72,
        walkDecay: 1.6,
        walkPattern: P(15, -1, -1, 12, -1, -1, 17, -1, 19, -1, 17, -1, 13, -1, -1, 10),
        pulse: { type: 'hybrid', pattern: [1, 0, 0, 0, 0, 0, 0.5, 0, 0.8, 0, 0, 0, 0, 0, 0.45, 0] },
        pulseLevel: 0.62,
        padCutoff: 1000,
      },
      // SLH-DSA — binary hash bits, crisp two-state data blips
      {
        voice: 'binary',
        binaryMap: [16, 18],
        walkLevel: 0.8,
        walkDecay: 0.16,
        walkPattern: P(0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 1),
        pulse: { type: 'pin', pattern: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0] },
        pulseLevel: 0.4,
        padCutoff: 1750,
      },
    ],
  },

  // 05 — Lab: open, icy forks over minor-coloured planes; scanner pulses
  lab: {
    bpm: 92,
    planeBars: 2,
    padOctave: 1,
    padCutoff: 880,
    padLevel: 0.42,
    droneLevel: 0.48,
    droneCutoff: 430,
    fifthLevel: 0.22,
    airLevel: 0.14,
    planes: [
      [1, 16 / 15, 3 / 2],
      [1, 5 / 4, 3 / 2, 9 / 8],
      [1, 3 / 2, 9 / 8, 5 / 3],
      [1, 6 / 5, 3 / 2],
    ],
    voice: 'fork',
    walkLevel: 0.38,
    walkDecay: 1.4,
    walkPattern: P(15, -1, -1, -1, -1, 12, -1, -1, 15, -1, -1, -1, 12, -1, -1, -1),
    pulse: { type: 'hybrid', pattern: [0.85, 0, 0, 0, 0, 0, 0.4, 0, 0.8, 0, 0, 0, 0, 0, 0.4, 0] },
    pulseLevel: 0.4,
  },

  // 06 — Clock: real escapement tick/tock, wooden bars, pure clock chimes
  timeline: {
    bpm: 80,
    planeBars: 2,
    padOctave: 2,
    padCutoff: 1100,
    padLevel: 0.36,
    droneLevel: 0.4,
    droneCutoff: 480,
    fifthLevel: 0.18,
    airLevel: 0.09,
    planes: [
      [1, 3 / 2, 9 / 8, 5 / 3],
      [1, 3 / 2, 4 / 3, 5 / 3],
      [1, 3 / 2, 5 / 4, 9 / 8],
      [1, 3 / 2, 15 / 8, 9 / 8],
    ],
    voice: 'bar',
    walkLevel: 0.42,
    walkDecay: 0.6,
    walkPattern: P(15, -1, 13, -1, 12, -1, 15, -1, 17, -1, 15, -1, 13, -1, 12, -1),
    pulse: { type: 'clock', pattern: [1, 0, 0.45, 0, 0.65, 0, 0.45, 0, 1, 0, 0.45, 0, 0.65, 0, 0.45, 0.35] },
    pulseLevel: 0.66,
  },

  // 07 — The Seal: pure D-major JI bloom, slow tuning forks, no pulse
  outro: {
    bpm: 72,
    planeBars: 3,
    padOctave: 2,
    padCutoff: 1250,
    padLevel: 0.62,
    droneLevel: 0.58,
    droneCutoff: 480,
    fifthLevel: 0.3,
    airLevel: 0.14,
    planes: [
      [1, 3 / 2, 5 / 4, 9 / 8],
      [1, 3 / 2, 5 / 4, 5 / 3],
      [1, 3 / 2, 5 / 4, 15 / 8, 9 / 8],
      [1, 3 / 2, 5 / 4, 2],
    ],
    voice: 'fork',
    walkLevel: 0.68,
    walkDecay: 2.5,
    walkPattern: P(15, -1, -1, -1, 17, -1, 19, -1, 18, -1, 17, -1, 15, -1, -1, -1),
    pulse: null,
  },
};

/* Modal partial recipes for the tuned-resonator voices. */
const VOICES = {
  fork: {
    peak: 0.115,
    partials: [1, 2.0, 2.76, 5.4],
    amps: [1, 0.2, 0.15, 0.055],
    decays: [1, 0.7, 0.5, 0.3],
    strike: { f: 4300, peak: 0.02, dur: 0.028, type: 'highpass', q: 0.7 },
  },
  bar: {
    peak: 0.128,
    partials: [1, 4.0, 9.2],
    amps: [1, 0.28, 0.07],
    decays: [1, 0.36, 0.2],
    strike: { f: 1500, peak: 0.03, dur: 0.03, type: 'bandpass', q: 1.6 },
  },
  glass: {
    peak: 0.108,
    partials: [1, 2.76, 5.4],
    amps: [1, 0.3, 0.1],
    decays: [1, 0.5, 0.25],
    strike: { f: 2700, peak: 0.022, dur: 0.022, type: 'bandpass', q: 1.3 },
  },
  bowl: {
    peak: 0.095,
    partials: [1, 2.32, 4.25, 6.63],
    amps: [1, 0.38, 0.22, 0.1],
    decays: [1, 0.65, 0.45, 0.3],
    strike: { f: 2000, peak: 0.02, dur: 0.03, type: 'bandpass', q: 1.4 },
  },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createScore() {
  let ctx = null;
  let enabled = false;
  let currentMood = 'hero';
  let algoChapter = 0;

  let master, comp, analyser, fxReverb, delayIn;

  // continuous beds
  let droneGain, droneFifthGain, droneOctGain, droneFilter;
  let airGain, airTrem, airLfo;
  // pad (lattice planes)
  let padFilter, padGain;
  let padVoices = [];
  // lattice walk bus
  let walkBus;
  // pulses
  let pulseBus;
  // noise buffer
  let noiseBuffer = null;
  // scheduling
  let step = 0;
  let barsLeft = 2;
  let planeIdx = 0;
  let nextStepTime = 0;
  let timer = null;
  let lastOutroSfx = -99;
  let suspendTimer = null;
  // morph riser
  let morphT = 0;
  let morphGain, morphFilter;
  let morphToneGain, morphOscA, morphOscB, morphOscFifth;

  const ready = () => enabled && ctx && ctx.state === 'running';

  function activeCfg() {
    const mood = MOODS[currentMood];
    if (mood.chapters) return mood.chapters[Math.min(mood.chapters.length - 1, Math.max(0, algoChapter))];
    return mood;
  }

  /* ---------------------------------------------------------------- */
  /*  Graph                                                            */
  /* ---------------------------------------------------------------- */

  function makeNoiseBuffer(seconds = 2.5) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function makeImpulse(seconds = 2.6, decay = 3.1) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const n = Math.random() * 2 - 1;
        lp = lp * 0.68 + n * 0.32;
        d[i] = lp * Math.pow(1 - t, decay) * (1 - Math.exp(-i / (rate * 0.014)));
      }
    }
    return buf;
  }

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });

    master = ctx.createGain();
    master.gain.value = 0;

    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 18;
    comp.ratio.value = 3;
    comp.attack.value = 0.007;
    comp.release.value = 0.26;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;

    master.connect(comp);
    comp.connect(analyser);
    analyser.connect(ctx.destination);

    noiseBuffer = makeNoiseBuffer(2.5);

    // ---- convolution reverb (generated impulse response) -------------
    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(2.8, 3.0);
    const reverbOut = ctx.createGain();
    reverbOut.gain.value = 0.46;
    fxReverb = ctx.createGain();
    fxReverb.gain.value = 1;
    fxReverb.connect(convolver);
    convolver.connect(reverbOut);
    reverbOut.connect(master);

    // ---- twin delay lines (pure echoes for the walk) ------------------
    delayIn = ctx.createGain();
    delayIn.gain.value = 1;
    const makeDelay = (time, gain) => {
      const d = ctx.createDelay(2);
      d.delayTime.value = time;
      const fb = ctx.createGain();
      fb.gain.value = 0.24;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 2000;
      const wet = ctx.createGain();
      wet.gain.value = gain;
      delayIn.connect(d);
      d.connect(damp);
      damp.connect(fb);
      fb.connect(d);
      d.connect(wet);
      wet.connect(master);
    };
    makeDelay(0.41, 0.22);
    makeDelay(0.63, 0.15);

    // ---- drone: beating root + fifth + soft octave --------------------
    droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 420;
    droneFilter.Q.value = 0.6;
    droneGain = ctx.createGain();
    droneGain.gain.value = 0;
    droneFifthGain = ctx.createGain();
    droneFifthGain.gain.value = 0;
    droneOctGain = ctx.createGain();
    droneOctGain.gain.value = 0;
    droneGain.connect(droneFilter);
    droneFifthGain.connect(droneFilter);
    droneOctGain.connect(droneFilter);
    droneFilter.connect(master);
    const droneVerb = ctx.createGain();
    droneVerb.gain.value = 0.18;
    droneFilter.connect(droneVerb);
    droneVerb.connect(fxReverb);

    // two sines a fraction of a hertz apart → slow, living beating
    const droneSpecs = [
      [D3 / 2, 'sine', 0.5, droneGain, 0],
      [D3 / 2 + 0.19, 'sine', 0.5, droneGain, 0],
      [D3 * (3 / 2) * 0.5, 'sine', 0.55, droneFifthGain, 0],
      [D3, 'triangle', 0.5, droneOctGain, 0],
    ];
    for (const [f, type, gainAmt, bus] of droneSpecs) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = gainAmt;
      o.connect(g);
      g.connect(bus);
      o.start();
    }

    // ---- air: band-passed noise with a slow tidal tremolo ------------
    const airNoise = ctx.createBufferSource();
    airNoise.buffer = noiseBuffer;
    airNoise.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.value = 720;
    airFilter.Q.value = 0.65;
    airTrem = ctx.createGain();
    airTrem.gain.value = 0.6;
    airGain = ctx.createGain();
    airGain.gain.value = 0;
    airNoise.connect(airFilter);
    airFilter.connect(airTrem);
    airTrem.connect(airGain);
    airGain.connect(master);
    const airVerb = ctx.createGain();
    airVerb.gain.value = 0.3;
    airGain.connect(airVerb);
    airVerb.connect(fxReverb);
    airLfo = ctx.createOscillator();
    airLfo.frequency.value = 0.085;
    const airLfoGain = ctx.createGain();
    airLfoGain.gain.value = 0.26;
    airLfo.connect(airLfoGain);
    airLfoGain.connect(airTrem.gain);
    airLfo.start();
    airNoise.start();

    // ---- pad chain (lattice planes) -----------------------------------
    padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 900;
    padFilter.Q.value = 0.55;
    padGain = ctx.createGain();
    padGain.gain.value = 0;
    padFilter.connect(padGain);
    padGain.connect(master);
    const padVerb = ctx.createGain();
    padVerb.gain.value = 0.55;
    padGain.connect(padVerb);
    padVerb.connect(fxReverb);
    const padDelay = ctx.createGain();
    padDelay.gain.value = 0.14;
    padGain.connect(padDelay);
    padDelay.connect(delayIn);

    // ---- walk bus ------------------------------------------------------
    walkBus = ctx.createGain();
    walkBus.gain.value = 1;
    walkBus.connect(master);
    const walkVerb = ctx.createGain();
    walkVerb.gain.value = 0.5;
    walkBus.connect(walkVerb);
    walkVerb.connect(fxReverb);
    const walkDelay = ctx.createGain();
    walkDelay.gain.value = 0.3;
    walkBus.connect(walkDelay);
    walkDelay.connect(delayIn);

    // ---- pulse bus (mechanical / informational pulses) ----------------
    pulseBus = ctx.createGain();
    pulseBus.gain.value = 0.9;
    pulseBus.connect(master);
    const pulseVerb = ctx.createGain();
    pulseVerb.gain.value = 0.12;
    pulseBus.connect(pulseVerb);
    pulseVerb.connect(fxReverb);

    // ---- morph riser: phase-interference tones + band-passed air ------
    morphOscA = ctx.createOscillator();
    morphOscA.type = 'sine';
    morphOscA.frequency.value = D3 * 2;
    morphOscB = ctx.createOscillator();
    morphOscB.type = 'sine';
    morphOscB.frequency.value = D3 * 2;
    morphOscFifth = ctx.createOscillator();
    morphOscFifth.type = 'sine';
    morphOscFifth.frequency.value = D3 * 3;
    morphToneGain = ctx.createGain();
    morphToneGain.gain.value = 0;
    const fifthMix = ctx.createGain();
    fifthMix.gain.value = 0.35;
    morphOscA.connect(morphToneGain);
    morphOscB.connect(morphToneGain);
    morphOscFifth.connect(fifthMix);
    fifthMix.connect(morphToneGain);
    morphToneGain.connect(master);
    const morphToneVerb = ctx.createGain();
    morphToneVerb.gain.value = 0.45;
    morphToneGain.connect(morphToneVerb);
    morphToneVerb.connect(fxReverb);
    morphOscA.start();
    morphOscB.start();
    morphOscFifth.start();

    const morphSrc = ctx.createBufferSource();
    morphSrc.buffer = noiseBuffer;
    morphSrc.loop = true;
    morphFilter = ctx.createBiquadFilter();
    morphFilter.type = 'bandpass';
    morphFilter.frequency.value = 400;
    morphFilter.Q.value = 1.05;
    morphGain = ctx.createGain();
    morphGain.gain.value = 0;
    morphSrc.connect(morphFilter);
    morphFilter.connect(morphGain);
    morphGain.connect(master);
    const morphVerb = ctx.createGain();
    morphVerb.gain.value = 0.4;
    morphGain.connect(morphVerb);
    morphVerb.connect(fxReverb);
    morphSrc.start();
  }

  /* ---------------------------------------------------------------- */
  /*  Lattice planes (pad)                                             */
  /* ---------------------------------------------------------------- */

  function makePlaneVoices(ratios, at, fadeIn) {
    const mood = MOODS[currentMood];
    const base = D3 * (mood.padOctave || 1);
    const n = ratios.length;
    const t = ctx.currentTime;
    const start = Math.max(at, t + 0.01);
    const voices = [];
    ratios.forEach((ratio, i) => {
      const f = base * ratio;
      // keep every voice in a comfortable register
      const freq = f > 1300 ? f / 2 : f;
      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = freq;
      oscA.detune.value = -5 - (i % 3) * 2;
      const oscB = ctx.createOscillator();
      oscB.type = i < 2 ? 'triangle' : 'sine';
      oscB.frequency.value = freq;
      oscB.detune.value = 6 + (i % 2) * 2;

      const mixA = ctx.createGain();
      mixA.gain.value = 0.7;
      const mixB = ctx.createGain();
      mixB.gain.value = 0.3;

      const pan = ctx.createStereoPanner();
      pan.pan.value = n > 1 ? ((i / (n - 1)) * 2 - 1) * 0.4 : 0;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.082, start + fadeIn);

      oscA.connect(mixA);
      oscB.connect(mixB);
      mixA.connect(pan);
      mixB.connect(pan);
      pan.connect(g);
      g.connect(padFilter);
      oscA.start(start);
      oscB.start(start);
      voices.push({ g, oscs: [oscA, oscB] });
    });
    return voices;
  }

  function releasePlaneVoices(voices, at, fadeOut) {
    const t = Math.max(at, ctx.currentTime + 0.005);
    for (const v of voices) {
      if (v.g.gain.cancelAndHoldAtTime) v.g.gain.cancelAndHoldAtTime(t);
      else {
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setValueAtTime(v.g.gain.value, t);
      }
      v.g.gain.setTargetAtTime(0, t, fadeOut / 3.8);
      const stopAt = t + fadeOut + 0.8;
      v.oscs.forEach((o) => {
        try {
          o.stop(stopAt);
        } catch {
          /* already stopped */
        }
      });
    }
  }

  function applyPlane(index, at, fadeIn, fadeOut) {
    const mood = MOODS[currentMood];
    const plane = mood.planes[index % mood.planes.length];
    releasePlaneVoices(padVoices, at, fadeOut);
    padVoices = makePlaneVoices(plane, at, fadeIn);
  }

  /* ---------------------------------------------------------------- */
  /*  Tuned-resonator voices (lattice walk)                            */
  /* ---------------------------------------------------------------- */

  function strikeNoise(bus, at, strike) {
    if (!strike) return;
    noiseSweep(bus, {
      at,
      dur: strike.dur,
      peak: strike.peak,
      attack: 0.002,
      type: strike.type,
      f0: strike.f,
      f1: strike.f * 0.8,
      q: strike.q,
    });
  }

  function modal(bus, freq, at, voiceName, peak, dur, pan = 0) {
    const v = VOICES[voiceName] || VOICES.fork;
    for (let i = 0; i < v.partials.length; i++) {
      const f = freq * v.partials[i];
      if (f > 9500) continue;
      const d = Math.max(0.06, dur * v.decays[i]);
      envTone(bus, {
        freq: f,
        type: 'sine',
        at,
        dur: d,
        peak: peak * v.amps[i],
        attack: i === 0 ? 0.007 : 0.004,
        pan,
      });
    }
    strikeNoise(bus, at, { ...v.strike, peak: v.strike.peak * (peak / v.peak) });
  }

  function triggerBinary(bus, freq, at, peak, dur, step) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + 0.004);
    g.gain.setValueAtTime(peak, at + Math.max(0.03, dur * 0.55));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.06);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 3200;
    filt.Q.value = 1.1;
    const pan = ctx.createStereoPanner();
    pan.pan.value = step % 2 === 0 ? -0.22 : 0.22;

    const o1 = ctx.createOscillator();
    o1.type = 'square';
    o1.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2;
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;

    o1.connect(filt);
    o2.connect(g2);
    g2.connect(filt);
    filt.connect(g);
    g.connect(pan);
    pan.connect(bus);
    const stopAt = at + dur + 0.12;
    o1.start(at);
    o2.start(at);
    o1.stop(stopAt);
    o2.stop(stopAt);
  }

  function triggerWalk(freqIdx, at, vel, s) {
    const cfg = activeCfg();
    const voice = cfg.voice || 'fork';
    const level = cfg.walkLevel ?? 0.5;
    const decay = cfg.walkDecay ?? 1.0;
    let idx = freqIdx;
    if (voice === 'binary') idx = (cfg.binaryMap || [16, 18])[freqIdx % (cfg.binaryMap || [16, 18]).length];
    const freq = jf(idx);
    const pan = ((s % 4) - 1.5) * 0.24;

    if (voice === 'binary') {
      triggerBinary(walkBus, freq, at, 0.085 * vel * level, decay, s);
      return;
    }
    const base = VOICES[voice] || VOICES.fork;
    modal(walkBus, freq, at, voice, base.peak * vel * level, decay, pan);
  }

  /* ---------------------------------------------------------------- */
  /*  Mechanical / informational pulses                                */
  /* ---------------------------------------------------------------- */

  function triggerPulse(type, at, val, level, s) {
    const g = val * level;
    if (type === 'heartbeat') {
      envTone(pulseBus, { freq: 74, endFreq: 43, type: 'sine', at, dur: 0.44, peak: 0.22 * g, attack: 0.012 });
      return;
    }
    if (type === 'pin') {
      noiseSweep(pulseBus, { at, dur: 0.035, peak: 0.055 * g, attack: 0.002, type: 'bandpass', f0: 2400, f1: 1900, q: 3.2 });
      envTone(pulseBus, { freq: 1420, type: 'sine', at, dur: 0.032, peak: 0.026 * g, attack: 0.002 });
      return;
    }
    if (type === 'tock') {
      noiseSweep(pulseBus, { at, dur: 0.05, peak: 0.06 * g, attack: 0.002, type: 'bandpass', f0: 900, f1: 760, q: 2.2 });
      envTone(pulseBus, { freq: 610, type: 'sine', at, dur: 0.05, peak: 0.032 * g, attack: 0.003 });
      return;
    }
    if (type === 'clock') {
      // escapement: tick on even steps, tock on odd steps, low thunk on accents
      const tock = s % 2 === 1;
      const f = tock ? 1700 : 2900;
      noiseSweep(pulseBus, { at, dur: tock ? 0.05 : 0.035, peak: (tock ? 0.062 : 0.075) * g, attack: 0.0015, type: 'bandpass', f0: f, f1: f * 0.82, q: 4.2 });
      envTone(pulseBus, { freq: tock ? 1320 : 2180, type: 'sine', at, dur: tock ? 0.055 : 0.04, peak: 0.032 * g, attack: 0.002 });
      if (val >= 0.9) {
        envTone(pulseBus, { freq: 185, endFreq: 105, type: 'sine', at, dur: 0.065, peak: 0.05 * g, attack: 0.003 });
        noiseSweep(pulseBus, { at, dur: 0.03, peak: 0.025 * g, attack: 0.002, type: 'lowpass', f0: 620, f1: 350, q: 0.7 });
      }
      return;
    }
    if (type === 'hybrid') {
      if (val >= 0.72) {
        envTone(pulseBus, { freq: 78, endFreq: 47, type: 'sine', at, dur: 0.3, peak: 0.17 * g, attack: 0.01 });
      } else {
        noiseSweep(pulseBus, { at, dur: 0.04, peak: 0.045 * g * 1.6, attack: 0.002, type: 'bandpass', f0: 1900, f1: 1500, q: 3 });
        envTone(pulseBus, { freq: 1080, type: 'sine', at, dur: 0.035, peak: 0.02 * g * 1.6, attack: 0.002 });
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Scheduler                                                        */
  /* ---------------------------------------------------------------- */

  function setBusTargets(mood, now) {
    const cfg = activeCfg();
    padFilter.frequency.setTargetAtTime(cfg.padCutoff ?? mood.padCutoff, now, 0.5);
    padGain.gain.setTargetAtTime(mood.padLevel, now, 0.5);
    droneGain.gain.setTargetAtTime(mood.droneLevel * 0.3, now, 0.6);
    droneFifthGain.gain.setTargetAtTime(mood.fifthLevel * 0.32, now, 0.6);
    droneOctGain.gain.setTargetAtTime(mood.droneLevel * 0.11, now, 0.6);
    droneFilter.frequency.setTargetAtTime(mood.droneCutoff, now, 0.6);
    airGain.gain.setTargetAtTime(mood.airLevel * 0.5, now, 0.8);
    pulseBus.gain.setTargetAtTime(0.9, now, 0.2);
  }

  function startMoodAudio(fadeIn = 2.0, fadeOut = 2.6) {
    if (!ctx) return;
    const mood = MOODS[currentMood];
    const now = ctx.currentTime;
    planeIdx = 0;
    barsLeft = mood.planeBars || 2;
    applyPlane(0, now + 0.04, fadeIn, fadeOut);
    setBusTargets(mood, now);
    step = 0;
    nextStepTime = now + 0.08;
    if (currentMood === 'outro' && enabled && now - lastOutroSfx > 2.5) {
      lastOutroSfx = now;
      sfxOutro();
    }
  }

  function tick() {
    if (!ready() || document.hidden) return;
    const mood = MOODS[currentMood];
    const cfg = activeCfg();
    const now = ctx.currentTime;
    if (nextStepTime < now - 0.25) nextStepTime = now + 0.06;

    while (nextStepTime < now + 0.14) {
      const s = step;

      if (s === 0) {
        if (barsLeft <= 0) {
          planeIdx = (planeIdx + 1) % mood.planes.length;
          applyPlane(planeIdx, nextStepTime, 2.0, 3.2);
          barsLeft = mood.planeBars || 2;
        }
        barsLeft--;
      }

      const val = cfg.walkPattern ? cfg.walkPattern[s % cfg.walkPattern.length] : -1;
      if (val >= 0) {
        const vel = s % 4 === 0 ? 1 : s % 2 === 0 ? 0.84 : 0.7;
        triggerWalk(val, nextStepTime, vel, s);
      }

      const pv = cfg.pulse?.pattern?.[s] || 0;
      if (pv > 0) triggerPulse(cfg.pulse.type, nextStepTime, pv, cfg.pulseLevel ?? mood.pulseLevel ?? 0.4, s);

      nextStepTime += 60 / mood.bpm / 4;
      step = (step + 1) % 16;
    }

    // phase-interference morph riser
    const m = clamp01(morphT);
    const activeMorph = m > 0.001 && m < 0.999;
    const mg = activeMorph ? Math.pow(Math.sin(Math.PI * m), 2) : 0;
    morphGain.gain.setTargetAtTime(mg * 0.085, now, 0.08);
    morphFilter.frequency.setTargetAtTime(300 + 2300 * Math.pow(m, 1.25), now, 0.08);
    morphToneGain.gain.setTargetAtTime(mg * 0.036, now, 0.09);
    // two near-unison tones split apart as the morph peaks → audible beating
    const base = D3 * 2; // D4
    const split = 0.045 * m;
    morphOscA.frequency.setTargetAtTime(base * (1 + split), now, 0.09);
    morphOscB.frequency.setTargetAtTime(base * (1 - split), now, 0.09);
    morphOscFifth.frequency.setTargetAtTime(base * 1.5, now, 0.09);
  }

  /* ---------------------------------------------------------------- */
  /*  SFX helpers                                                      */
  /* ---------------------------------------------------------------- */

  function makeFxBus(dry = 1, rev = 0.3, del = 0.1) {
    const b = ctx.createGain();
    b.gain.value = dry;
    b.connect(master);
    if (rev > 0) {
      const s = ctx.createGain();
      s.gain.value = rev;
      b.connect(s);
      s.connect(fxReverb);
    }
    if (del > 0) {
      const s = ctx.createGain();
      s.gain.value = del;
      b.connect(s);
      s.connect(delayIn);
    }
    return b;
  }

  function envTone(bus, { freq, type = 'sine', at, dur = 0.4, peak = 0.1, attack = 0.008, endFreq = null, pan = 0, detune = 0 }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(10, freq), at);
    if (detune) osc.detune.value = detune;
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(10, endFreq), at + Math.min(dur * 0.88, 0.95));
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + Math.min(attack, dur * 0.92));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let tail = osc;
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      osc.connect(p);
      tail = p;
    }
    tail.connect(g);
    g.connect(bus);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function noiseSweep(bus, { at, dur = 0.6, peak = 0.12, attack = 0.04, type = 'bandpass', f0 = 400, f1 = 2400, q = 1 }) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, f0), at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, f1), at + dur * 0.92);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + Math.min(attack, dur * 0.9));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus);
    src.start(at, Math.random() * 1.2, dur + 0.1);
  }

  const fmul = (r) => D3 * r;

  /* ---------------------------------------------------------------- */
  /*  Public SFX — all drawn from the same lattice / clockwork palette  */
  /* ---------------------------------------------------------------- */

  function uiClick() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.004;
    const bus = makeFxBus(1, 0.04, 0);
    noiseSweep(bus, { at: t, dur: 0.022, peak: 0.032, attack: 0.001, type: 'bandpass', f0: 3200, f1: 2700, q: 3.5 });
    envTone(bus, { freq: 1760, type: 'sine', at: t, dur: 0.028, peak: 0.022, attack: 0.002 });
  }

  function sfxEnable() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.03;
    const bus = makeFxBus(1, 0.55, 0.16);
    // tune the lattice: D4 → A4 → D5 → F#5 (1 → 3/2 → 2 → 5/2), pure forks
    [2, 3, 4, 5].forEach((r, i) => modal(bus, fmul(r), t + i * 0.105, 'fork', 0.07, 2.0, (i - 1.5) * 0.2));
    envTone(bus, { freq: D3 / 2, type: 'sine', at: t, dur: 1.4, peak: 0.14, attack: 0.25 });
    noiseSweep(bus, { at: t, dur: 1.1, peak: 0.035, attack: 0.35, type: 'bandpass', f0: 480, f1: 1800, q: 0.8 });
  }

  function sfxMorphImpact(targetKey = 'hero') {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    const bus = makeFxBus(1, 0.5, 0.16);
    // mechanical lock thunk + pure fifth bloom
    envTone(bus, { freq: 66, endFreq: 42, type: 'sine', at: t, dur: 0.38, peak: 0.24, attack: 0.008 });
    noiseSweep(bus, { at: t, dur: 0.055, peak: 0.09, attack: 0.003, type: 'bandpass', f0: 1100, f1: 620, q: 1.3 });
    noiseSweep(bus, { at: t, dur: 0.55, peak: 0.06, attack: 0.03, type: 'bandpass', f0: 2300, f1: 700, q: 1.1 });
    const lowRoot = targetKey === 'threat' ? 16 / 15 : 1;
    const nodes = targetKey === 'threat' ? [4, 4 * lowRoot, 6] : [4, 6, 8];
    nodes.forEach((r, i) => modal(bus, fmul(r), t + 0.035 + i * 0.05, 'fork', 0.055, 1.3, (i - 1) * 0.25));
  }

  function sfxThreatRise() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    const bus = makeFxBus(1, 0.3, 0.06);
    // Shor sweep: two inharmonic tones pull upward and apart, over air
    envTone(bus, { freq: fmul(1), endFreq: fmul(5 / 3), type: 'sine', at: t, dur: 1.3, peak: 0.075, attack: 1.08 });
    envTone(bus, { freq: fmul(16 / 15), endFreq: fmul(8 / 5), type: 'triangle', at: t, dur: 1.3, peak: 0.045, attack: 1.08 });
    noiseSweep(bus, { at: t, dur: 1.25, peak: 0.085, attack: 1.0, type: 'bandpass', f0: 260, f1: 2400, q: 1.3 });
  }

  function sfxShatter(strength = 1) {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    const bus = makeFxBus(1, 0.4, 0.06);
    const rng = mulberry32(7331);
    // ceramic / glass padlock: inharmonic modal shards, mechanical clunk, noise crack
    envTone(bus, { freq: 88, endFreq: 39, type: 'sine', at: t + 0.015, dur: 0.42, peak: 0.3 * strength, attack: 0.008 });
    noiseSweep(bus, { at: t, dur: 0.06, peak: 0.19 * strength, attack: 0.003, type: 'bandpass', f0: 1700, f1: 700, q: 1.1 });
    noiseSweep(bus, { at: t, dur: 0.75, peak: 0.2 * strength, attack: 0.01, type: 'highpass', f0: 2600, f1: 900, q: 0.55 });
    const SHARDS = 26;
    for (let i = 0; i < SHARDS; i++) {
      const delay = 0.01 + rng() * 0.85;
      const f = 760 + rng() * 3600;
      const ring = 0.55 + rng() * 0.9;
      const pan = (rng() * 2 - 1) * 0.8;
      envTone(bus, { freq: f, type: 'sine', at: t + delay, dur: 0.1 + rng() * 0.4, peak: (0.04 + rng() * 0.06) * strength, attack: 0.004, pan });
      envTone(bus, { freq: f * ring, type: 'sine', at: t + delay, dur: 0.08 + rng() * 0.28, peak: (0.018 + rng() * 0.03) * strength, attack: 0.004, pan: -pan });
    }
  }

  function sfxBasisSwap() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    const bus = makeFxBus(1, 0.5, 0.2);
    [2, 5 / 2, 3, 4].forEach((r, i) => modal(bus, fmul(r), t + i * 0.075, 'bar', 0.1, 0.9, -0.3 + i * 0.2));
    noiseSweep(bus, { at: t, dur: 0.5, peak: 0.035, attack: 0.24, type: 'bandpass', f0: 900, f1: 2800, q: 1 });
  }

  function sfxVectorFound() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    const bus = makeFxBus(1, 0.6, 0.22);
    // the vector locks into place: switch click, then pure D–A–D forks
    noiseSweep(bus, { at: t, dur: 0.035, peak: 0.08, attack: 0.002, type: 'bandpass', f0: 2200, f1: 1700, q: 3 });
    envTone(bus, { freq: 68, endFreq: 46, type: 'sine', at: t, dur: 0.22, peak: 0.13, attack: 0.006 });
    [3, 4, 6].forEach((r, i) => modal(bus, fmul(r), t + 0.03 + i * 0.055, 'fork', 0.075, 2.0, (i - 1) * 0.25));
    noiseSweep(bus, { at: t + 0.02, dur: 0.75, peak: 0.032, attack: 0.28, type: 'bandpass', f0: 2600, f1: 4200, q: 0.8 });
  }

  function sfxHandshake(idx) {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    const bus = makeFxBus(1, 0.42, 0.2);
    const rng = mulberry32(404);
    if (idx === 1) {
      // Bob → Alice: glass-marimba packets descending from F#5 to A4
      [5, 5 / 2, 9 / 4, 3].forEach((r, i) => modal(bus, fmul(r), t + i * 0.075, 'glass', 0.085, 0.55, 0.35 - i * 0.22));
      noiseSweep(bus, { at: t, dur: 0.42, peak: 0.035, attack: 0.12, type: 'bandpass', f0: 2800, f1: 900, q: 1 });
    } else if (idx === 2) {
      // shared secret derived: both resonator families meet on pure D–A–D–F#
      [2, 3, 4, 5, 6].forEach((r, i) => {
        modal(bus, fmul(r), t + i * 0.05, i % 2 ? 'glass' : 'fork', 0.058, 1.8, (i - 2) * 0.16);
      });
      envTone(bus, { freq: D3 / 2, type: 'sine', at: t, dur: 1.3, peak: 0.1, attack: 0.2 });
    } else if (idx === 3) {
      // Eve loses the signal: bit-crushed static + descending heterodyne
      for (let i = 0; i < 9; i++) {
        noiseSweep(bus, {
          at: t + i * 0.055 + rng() * 0.02,
          dur: 0.03 + rng() * 0.05,
          peak: 0.075,
          attack: 0.002,
          type: 'bandpass',
          f0: 480 + rng() * 2500,
          f1: 300 + rng() * 700,
          q: 2.8,
        });
      }
      envTone(bus, { freq: 660, endFreq: 92, type: 'square', at: t, dur: 0.48, peak: 0.026, attack: 0.004 });
      envTone(bus, { freq: 665, endFreq: 120, type: 'sine', at: t, dur: 0.5, peak: 0.04, attack: 0.004 });
    } else {
      // Alice → Bob: rising tuning-fork packets
      [2, 5 / 2, 3, 4].forEach((r, i) => modal(bus, fmul(r), t + i * 0.075, 'fork', 0.065, 1.0, -0.35 + i * 0.22));
      noiseSweep(bus, { at: t, dur: 0.4, peak: 0.03, attack: 0.12, type: 'bandpass', f0: 900, f1: 2600, q: 1 });
    }
  }

  function sfxAlgoMorph(index = 0) {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    const bus = makeFxBus(1, 0.46, 0.22);
    // phase-interference sweep: two near-unison tones pull apart, plus air
    envTone(bus, { freq: fmul(2), endFreq: fmul(2) * 1.055, type: 'sine', at: t, dur: 0.8, peak: 0.06, attack: 0.35 });
    envTone(bus, { freq: fmul(2), endFreq: fmul(2) * 0.945, type: 'sine', at: t, dur: 0.8, peak: 0.06, attack: 0.35 });
    noiseSweep(bus, { at: t, dur: 0.8, peak: 0.06, attack: 0.28, type: 'bandpass', f0: 500, f1: 2600, q: 1.1 });
    envTone(bus, { freq: 76, endFreq: 48, type: 'sine', at: t + 0.02, dur: 0.28, peak: 0.14, attack: 0.008 });

    if (index === 0) {
      // toward ML-KEM: wooden key bars
      [15, 12, 17, 16].forEach((m, i) => modal(bus, jf(m), t + 0.04 + i * 0.06, 'bar', 0.095, 0.6, (i - 1.5) * 0.2));
    } else if (index === 1) {
      // toward ML-DSA: bowl / seal stamp
      [15, 18, 14, 12].forEach((m, i) => modal(bus, jf(m), t + 0.04 + i * 0.075, 'bowl', 0.075, 1.5, (i - 1.5) * 0.2));
    } else {
      // toward SLH-DSA: binary hash bits
      const bits = [0, 1, 1, 0, 1, 0, 1, 1];
      bits.forEach((b, i) => triggerBinary(bus, jf(b ? 18 : 16), t + 0.04 + i * 0.055, 0.07, 0.14, i));
    }
  }

  function sfxLabSelect(target) {
    if (!ready()) return;
    const t = ctx.currentTime + 0.008;
    const bus = makeFxBus(1, 0.2, 0.08);
    const idx = target === 'rsa' ? 8 : target === 'ecc' ? 12 : 15;
    noiseSweep(bus, { at: t, dur: 0.025, peak: 0.06, attack: 0.002, type: 'bandpass', f0: 2500, f1: 2000, q: 3 });
    modal(bus, jf(idx), t + 0.01, 'bar', 0.09, 0.55);
  }

  function sfxLabCharge() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.015;
    const bus = makeFxBus(1, 0.3, 0.06);
    // "period finding": a pure tone doubles in pitch while a gate accelerates
    const dur = 1.42;
    for (const [ratio, type, peak] of [
      [2, 'sine', 0.085],
      [3, 'triangle', 0.035],
    ]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(D3 * ratio, t);
      osc.frequency.exponentialRampToValueAtTime(D3 * ratio * 2, t + dur * 0.9);
      const gate = ctx.createGain();
      gate.gain.value = 0.035;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(1.5, t);
      lfo.frequency.exponentialRampToValueAtTime(13, t + dur * 0.9);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(0.05, t);
      lfoDepth.gain.linearRampToValueAtTime(0.13, t + dur * 0.9);
      lfo.connect(lfoDepth);
      lfoDepth.connect(gate.gain);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak * 7, t + dur * 0.85);
      env.gain.setValueAtTime(peak * 7, t + dur * 0.93);
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
      osc.connect(gate);
      gate.connect(env);
      env.connect(bus);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + dur + 0.1);
      lfo.stop(t + dur + 0.1);
    }
    noiseSweep(bus, { at: t, dur, peak: 0.06, attack: dur * 0.86, type: 'bandpass', f0: 240, f1: 2100, q: 1.4 });
    envTone(bus, { freq: D3 / 2, endFreq: D3, type: 'sine', at: t, dur, peak: 0.09, attack: dur * 0.86 });
  }

  function sfxDeflect() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.012;
    const bus = makeFxBus(1, 0.56, 0.18);
    // ML-KEM holds: mechanical thunk absorbed, pure forks bloom, air clears
    envTone(bus, { freq: 104, endFreq: 52, type: 'sine', at: t, dur: 0.36, peak: 0.24, attack: 0.008 });
    noiseSweep(bus, { at: t, dur: 0.42, peak: 0.075, attack: 0.012, type: 'lowpass', f0: 1300, f1: 280, q: 0.7 });
    noiseSweep(bus, { at: t + 0.01, dur: 0.28, peak: 0.038, attack: 0.008, type: 'highpass', f0: 3600, f1: 6800, q: 0.7 });
    [3, 4, 5, 6, 8].forEach((r, i) => modal(bus, fmul(r), t + 0.035 + i * 0.05, i < 2 ? 'fork' : 'glass', 0.062, 1.9, (i - 2) * 0.18));
    envTone(bus, { freq: D3 / 2, type: 'sine', at: t, dur: 1.4, peak: 0.09, attack: 0.14 });
  }

  function sfxMilestone(idx = 0) {
    if (!ready()) return;
    const t = ctx.currentTime + 0.01;
    const bus = makeFxBus(1, 0.56, 0.18);
    const ratios = [4, 5, 6, 8]; // D5, F#5, A5, D6
    const r = ratios[Math.min(ratios.length - 1, idx)];
    modal(bus, fmul(r), t, 'fork', 0.075, 2.1, 0);
    modal(bus, fmul(r / 2), t + 0.02, 'bar', 0.06, 0.9, -0.2);
    noiseSweep(bus, { at: t, dur: 0.04, peak: 0.045, attack: 0.002, type: 'bandpass', f0: 2500, f1: 2000, q: 3.4 });
  }

  function sfxOutro() {
    if (!ready()) return;
    const t = ctx.currentTime + 0.04;
    const bus = makeFxBus(1, 0.64, 0.2);
    // D-major lattice bloom: 1 · 5/4 · 3/2 · 2 · 5/2 · 3 · 4
    [2, 5 / 2, 3, 4, 5, 6, 8].forEach((r, i) => modal(bus, fmul(r), t + i * 0.13, 'fork', 0.052, 2.5, (i - 3) * 0.14));
    envTone(bus, { freq: D3 / 2, type: 'sine', at: t, dur: 2.6, peak: 0.095, attack: 0.7 });
    envTone(bus, { freq: fmul(3 / 2), type: 'sine', at: t + 0.15, dur: 2.4, peak: 0.05, attack: 0.8 });
  }

  /* ---------------------------------------------------------------- */
  /*  Lifecycle                                                        */
  /* ---------------------------------------------------------------- */

  async function enable() {
    if (!ctx) build();
    try {
      await ctx.resume();
    } catch {
      /* resume can reject if the gesture was lost */
    }
    if (suspendTimer) {
      clearTimeout(suspendTimer);
      suspendTimer = null;
    }
    if (enabled) return true;
    enabled = true;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(MASTER_LEVEL, now + 0.9);
    startMoodAudio(2.2, 1.2);
    if (timer) clearInterval(timer);
    timer = setInterval(tick, 25);
    tick();
    return true;
  }

  function disable() {
    if (!ctx) {
      enabled = false;
      return;
    }
    enabled = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.0001, now + 0.4);
    if (suspendTimer) clearTimeout(suspendTimer);
    suspendTimer = setTimeout(() => {
      suspendTimer = null;
      if (!enabled && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    }, 520);
  }

  function setMood(key) {
    if (!MOODS[key] || key === currentMood) return;
    const previous = currentMood;
    currentMood = key;
    if (key !== 'algorithms') algoChapter = algoChapter || 0;
    if (ready()) {
      startMoodAudio(2.0, 2.8);
    } else if (key === 'outro' && previous !== 'outro') {
      lastOutroSfx = -99;
    }
  }

  /** Algorithm trio: 0 = ML-KEM (bars), 1 = ML-DSA (bowls), 2 = SLH-DSA (binary) */
  function setAlgoChapter(i) {
    const n = MOODS.algorithms.chapters.length;
    const next = Math.min(n - 1, Math.max(0, i | 0));
    if (next === algoChapter) return;
    algoChapter = next;
    if (ready() && currentMood === 'algorithms') {
      const now = ctx.currentTime;
      padFilter.frequency.setTargetAtTime(activeCfg().padCutoff ?? MOODS.algorithms.padCutoff, now, 0.5);
    }
  }

  function setMorph(t) {
    morphT = clamp01(t);
  }

  function isMood(key) {
    return enabled && currentMood === key;
  }

  function getLevels() {
    if (!analyser) return null;
    const arr = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(arr);
    let sum = 0;
    let peak = 0;
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      sum += v * v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    return { rms: Math.sqrt(sum / arr.length), peak };
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx || !enabled) return;
    if (document.hidden) {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    } else {
      ctx
        .resume()
        .then(() => {
          if (!enabled) return;
          nextStepTime = ctx.currentTime + 0.1;
          step = 0;
          if (!timer) timer = setInterval(tick, 25);
          tick();
        })
        .catch(() => {});
    }
  });

  return {
    get enabled() {
      return enabled;
    },
    get mood() {
      return currentMood;
    },
    get chapter() {
      return algoChapter;
    },
    enable,
    disable,
    setMood,
    setAlgoChapter,
    setMorph,
    isMood,
    getLevels,
    uiClick,
    sfxEnable,
    sfxMorphImpact,
    sfxThreatRise,
    sfxShatter,
    sfxBasisSwap,
    sfxVectorFound,
    sfxHandshake,
    sfxAlgoMorph,
    sfxLabSelect,
    sfxLabCharge,
    sfxDeflect,
    sfxMilestone,
    sfxOutro,
  };
}
