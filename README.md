# LATTICE — post-quantum cryptography, visually decoded

**Live:** [lattice.debam.in](https://lattice.debam.in/)

An immersive, scroll-driven explainer that visualises post-quantum cryptography with real-time 3D scenes, GSAP ScrollTrigger and an original generative soundtrack. Eight scenes take the reader from "why RSA is on a countdown" to a hands-on lab where Shor's algorithm breaks RSA-2048 and ECC-256 — and bounces off ML-KEM-768.

Built with **Three.js**, **GSAP ScrollTrigger**, **Lenis**, the **Web Audio API** and **Vite**. No UI framework, no external runtime APIs, no audio files, no tracking.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
npm run preview    # preview the production build
```

Requires a modern browser with WebGL 2. The experience degrades to static content if WebGL is unavailable or `prefers-reduced-motion` is set.

## The experience

| # | Scene | What happens in 3D | ScrollTrigger role |
|---|-------|--------------------|--------------------|
| 00 | **The Lock** | A body-centred cubic lattice crystal with acid atoms, tangerine body-centres, iris bonds, a glowing short vector and three gyroscope rings | Intro reveal, mouse parallax, scroll-away drift; tuning-fork walk over slow D-minor planes |
| 01 | **The Threat** | A faceted crystal padlock. A tangerine shockwave from Shor's algorithm bursts the shell into 320 shards and snaps the shackle | Pinned scene; scroll scrubs the shockwave, shatter and "security margin" readout |
| 02 | **The Lattice** | A 5×5×5 lattice with a bad three-vector basis, then a friendly basis, a searching swarm, and a camera push-in on the shortest vector | Pinned scene; scroll swaps bases, collapses the swarm, zooms the camera |
| 03 | **ML-KEM** | Alice, Bob and Eve trade packets along 3D arcs while a shared secret crystal and a hidden lattice bloom at the centre; Eve dissolves into static | Pinned scene; scroll steps through the four phases and updates the live chip |
| 04 | **The Trio** | Three objects for three FIPS standards: a lattice block (ML-KEM), a signature knot (ML-DSA) and a branching hash tree (SLH-DSA) | Pinned horizontal rail that holds on each panel, then slides to the next; the current figure implodes into a glowing core and unfolds as the next one while the copy slides |
| 05 | **The Lab** | Interactive targets: RSA-2048 shard jewel, ECC-256 fragment ring, ML-KEM lattice crystal. Run Shor's algorithm and watch what survives | Scroll-triggered reveals; buttons drive `attack()` on the lab scene |
| 06 | **The Clock** | A giant astrolabe: 80 rim ticks fill with acid, four gems light up, three hands sweep as the core warms from tangerine to acid | Pinned scene; scroll drives ticks, hands, markers and milestone copy; rail buttons jump to each milestone |
| 07 | **The Seal** | A twelve-node key star inside an iris wireframe shell, wrapped in three orbit rings | Scroll-triggered final scene, then the field notes, sources and footer |

Every hand-over between neighbouring scenes is a scroll-scrubbed **3D morph**, never a cut: the outgoing figure spirals inward and dissolves toward its anchor while the incoming figure unfurls from the same point in a matching vortex, with a compact energy ring and soft seam glow bridging the two. Scrolling back runs the same morph in reverse.

## Sound: "The Harmonic Lattice"

Sound is **off by default** (browsers require a gesture anyway). Press the **Sound off** pill in the navigation — or hit **M** — to start the score. The pill turns acid, its equaliser bars animate, and the label becomes **Sound on**. Press it again (or M) to mute. The control is keyboard-focusable and exposes `aria-pressed` plus a descriptive `aria-label`.

Everything is synthesised in the browser by `src/audio/score.js` — no audio downloads. The score is built from the subject's own mathematics instead of pop chord loops, saw pads and four-on-the-floor drums.

### 1. One just-intonation tuning

Every pitched sound is a ratio of **D3 (146.83 Hz)** on a pure harmonic lattice:

`1/1 · 9/8 · 5/4 · 4/3 · 3/2 · 5/3 · 7/4 · 15/8 · 2/1 · 9/4 · 5/2 · 8/3 · 3/1 · 10/3 · 7/2 · 4/1 …`

(A4 lands on 3/1 ≈ 440.5 Hz.) Pure intervals produce slow, living beating and a glass-harmonica / tuning-fork / bowed-crystal colour that is deliberately unlike an equal-tempered synth pad.

### 2. Lattice planes instead of chord progressions

There are no functional chord changes. Each scene defines **planes** — subsets of the harmonic lattice (e.g. `D–A–E–B`, `D–A–F♯–C♯`) — that slowly gain or lose intervals over a persistent D drone (two low sines a fraction of a hertz apart, a fifth and a soft octave). Planes cross-fade over 2–3 bars, like lattice points settling into a new plane.

### 3. Lattice walks and physical voices

The melody is a deterministic 16-step walk through the JI lattice. Instead of one generic synth arpeggio, each scene uses its own resonator family:

| Scene | Walk voice | Pulse | Character |
|-------|-----------|-------|-----------|
| Hero | **fork** — inharmonic tuning-fork/crystal partials | none | Slow planes and sparse pure-interval bells |
| Threat | **bowl** — singing-bowl inharmonic partials | low **heartbeat** | Beating minor-second / septimal planes (16/15, 6/5, 7/5, 9/5); no drums |
| Lattice | **bar** — tuned wooden kalimba bars (1 : 4 : 9.2 partials) | **pin** ticks | Bright D6/9 planes and a crisp bar walk marking lattice points |
| ML-KEM | **glass** — glass marimba | **tock** packets | Call-and-response pattern representing Alice and Bob |
| Algorithms | **bar → bowl → binary** | pins / scanner / pins | Three chapters, three instrument families: ML-KEM bars, ML-DSA bowls, SLH-DSA two-state binary data blips |
| Lab | **fork** | scanner **hybrid** | Icy, open planes leave room for the lab effects |
| Clock | **bar** | real **clock** escapement | Alternating tick/tock, low escapement thunk on accents, no kick/hat groove |
| Takeaway | **fork** | none | Pure D-major lattice bloom (1, 5/4, 3/2, 2, 5/2, 3, 4) |

Each walk note is a physical model made from its own partial series plus a tiny filtered-noise mallet strike. The binary voice uses short band-limited square/sine blips alternating left/right, so the SLH-DSA hash tree sounds like data, not a lead synth.

### 4. Motion and effects from the same palette

| Animation | Sound |
|-----------|-------|
| Scene morph (scroll-scrubbed) | **Phase-interference riser**: two near-unison D4 sines split apart as the morph peaks (audible beating), with band-passed air sweeping up; crossing the midpoint triggers a mechanical **lock thunk** and a pure fifth fork bloom instead of a trailer boom |
| Padlock shockwave / shatter | **Shor sweep** (two inharmonic tones pulling upward/apart over air) → mechanical clunk, crack noise and 26 inharmonic glass shards with paired partials panned across the stereo field |
| Lattice basis swap / vector found | Ascending tuned-bar arpeggio (D–F♯–A–D); then a switch click, low thunk and pure D–A–D fork bloom for the shortest vector |
| ML-KEM handshake | Bob → Alice: descending glass-marimba packets; shared secret: alternating glass/fork voices meeting on D–A–D–F♯; Eve: bit-crushed static bursts and a falling heterodyne |
| Algorithms trio morph | Splitting near-unison sweep plus the incoming chapter's voice — bars for ML-KEM, bowls for ML-DSA, binary blips for SLH-DSA |
| Lab | Target switch + tuned bar note; charge = **period finding** (a pure D tone doubles in pitch while a gate accelerates from 1.5 → 13 Hz); classical result = shard burst; ML-KEM result = absorbed thunk + fork/glass shield bloom (D–A–F♯–A–D) |
| Migration clock | Escapement ticks in the groove; each milestone rings a pure fork D5 → F♯5 → A5 → D6 with a wood-bar body |
| Takeaway | Slow D-major fork bloom as the outro plane arrives |
| UI | Tiny mechanical switch click; enabling sound plays the lattice "tuning" gesture D4 → A4 → D5 → F♯5 |

Scene-specific scroll effects only fire while their matching mood is active, so fast or reverse scrolling does not misfire them; morph risers/impacts, lab buttons and UI clicks follow the global sound state. Muting ramps the master gain down over 0.4 s, stops the scheduler and suspends the AudioContext; enabling resumes it and rebuilds the current mood. Audio is also suspended while the tab is hidden.

The mix is a D drone (beating root + fifth + soft octave), lattice-plane pad bus, walk bus, mechanical pulse bus, generated convolution reverb, twin echoes, the morph riser and a master compressor. Measured in headless Chrome (ANGLE/Metal), the score sits at roughly 0.07–0.16 RMS with peaks under 0.32, leaving headroom under the compressor.

## Lab interactions

- Pick **RSA-2048**, **ECC-256** or **ML-KEM-768**.
- Press **Run Shor's algorithm**.
  - Classical targets shatter and report `BROKEN — private key recovered. Classical security → 0 bits.`
  - ML-KEM-768 deflects an incoming shockwave and reports `HOLDS — no period, no shortcut. The shortest-vector problem remains hard.`
- Switch targets mid-run to cancel an attack; the terminal, status badge and 3D scene reset together.

## Design system

A deliberately non-generic palette: aubergine void, **acid lime**, **tangerine flare**, **iris violet** and warm bone, on a deep `#0B0715` field with animated grain, a pointer spotlight and editorial oversized type.

- **Display:** Bricolage Grotesque Variable (650 weight, tight tracking)
- **Editorial accent:** Instrument Serif Italic
- **UI / labels / terminal:** JetBrains Mono Variable
- Fonts are bundled locally through `@fontsource` (no external font requests).

Colour tokens and design decisions live at the top of `src/style.css`; the Three.js palette is mirrored in `src/three/helpers.js`. Reading-legibility is handled by three fixed scrim layers (a left reading column on desktop, top/bottom/in-between gradients on phones) rather than per-section overlays, so no section seam ever crosses the canvas while two figures are morphing.

## Project structure

```
lattice-pqc/
├── index.html                 semantic content for all eight scenes
├── public/favicon.svg
├── src/
│   ├── main.js                ScrollTrigger choreography, audio hooks, lab logic, navigation, reveals
│   ├── style.css              design system, layouts, responsive + reduced-motion rules
│   ├── audio/
│   │   └── score.js           harmonic-lattice score, resonator voices, SFX synths, scheduler, mixer
│   └── three/
│       ├── core.js            fixed WebGL canvas, single-scene composer + dual-scene vortex morph pipeline
│       ├── helpers.js         palette, math, materials, glow sprites, arrows, labels
│       ├── hero.js            scene 00
│       ├── threat.js          scene 01 (shatter shader)
│       ├── lattice.js         scene 02
│       ├── handshake.js       scene 03
│       ├── algorithms.js      scene 04 (three sub-scenes)
│       ├── lab.js             scene 05 (interactive targets + attack/shield rings)
│       ├── timeline.js        scene 06
│       └── outro.js           scene 07
└── dist/                      production build (after `npm run build`)
```

### How the scroll choreography works

- One fixed WebGL canvas sits behind the document. Each scene owns its own Three.js `Scene`, camera and scroll progress; outside morph windows only one scene renders.
- **Section-to-section morphs.** A small scroll state machine in `main.js` opens a symmetric morph window around every boundary between adjacent scenes. Inside that window the stage renders both scenes through bloom into two linear HDR render targets, then composites them in one full-screen shader (`src/three/core.js`):
  - the outgoing figure is scaled and twisted toward its anchor, then eaten from the outside in by a flowing noise mask;
  - the incoming figure grows from 46% to 100% around its anchor and condenses from its core outward on the opposite vortex;
  - the baked void background is subtracted before blending, so both figures share one background instead of doubling it;
  - a compact core burst, one thin expanding energy ring and seam-tinted edge glow bridge the hand-over.
  - Scene progress is stored per scene, so the outgoing scene stays at its end state and the incoming scene at its start state for the whole window. Scrolling up simply reverses the same blend.
- Tall "pinned" sections use CSS `position: sticky` for the 100svh stage. A second ScrollTrigger (`top top` → `bottom bottom`) feeds its progress to its scene and the DOM readouts. Using sticky instead of GSAP pinning avoids layout jumps on resize and mobile URL-bar changes.
- **Algorithms trio morph.** The horizontal rail is a scrubbed GSAP timeline with explicit hold and slide segments. Its continuous morph position (0 → 2) drives the 3D scene directly: during a slide the outgoing figure spins and implodes to ~7% at the centre, a core flash / energy ring / 30 sparks peaks, then the incoming figure unfolds out of that point while the accent colour blends from the old standard to the new one. The copy rail is confined to the left reading column on desktop so the morphing figure on the right is never covered.
- **Phones.** Anchors for the hero (bottom) and every other scene (top) differ, so the hero ↔ threat hand-over keeps both frames full-size, skips the vortex twist and cross-fades through a special in-between scrim. The outgoing section's DOM fades as it drifts up, keeping text off the morphing figure.
- Lenis drives smooth desktop scrolling and feeds ScrollTrigger; mobile uses native touch scrolling. `prefers-reduced-motion` disables Lenis, the intro, reveals and 3D time while keeping scroll-driven morphs functional.

## Accessibility & performance notes

- Semantic landmarks (`header`, `main`, `nav`, `footer`, ordered lists), keyboard-operable buttons, visible acid focus rings, `aria-pressed` on target selectors, `aria-live="polite"` terminal.
- Canvas is decorative and `aria-hidden`; the same story is told in text.
- A small inline critical stylesheet in `index.html` paints the boot curtain and hides the page until `is-ready`, so the unstyled “skeleton” HTML can never flash before the module graph and its stylesheet arrive (especially noticeable in Vite dev mode).
- WebGL pixel ratio is capped (1.8 desktop / 1.6 mobile), geometries are low-poly and scene updates reuse objects. During a morph window two bloom-composited scenes render to offscreen targets; this was profiled at ~60 fps at 1440×900 in headless Chrome (ANGLE/Metal).
- Responsive from 375×667 through compact 1024×768 desktops to wide displays.
- `prefers-reduced-motion` is respected throughout.

## A note on the facts

Explainer content follows NIST's finalized standards (FIPS 203, 204 and 205, August 2024) and NIST IR 8547 *Transition to Post-Quantum Cryptography Standards* (initial public draft, November 2024).

- ML-KEM-768: public key 1,184 B, ciphertext 1,088 B, NIST category 3.
- ML-DSA-65: signature 3,309 B, public key 1,952 B, NIST category 3.
- SLH-DSA-128s: signature 7,856 B, public key 32 B, NIST category 1.
- The 2030/2035 dates come from the draft IR 8547 and are labelled as draft guidance in the UI. Final guidance may shift.

This is an independent educational project and is not affiliated with NIST.

## External sources

- [FIPS 203 — ML-KEM](https://csrc.nist.gov/pubs/fips/203/final)
- [FIPS 204 — ML-DSA](https://csrc.nist.gov/pubs/fips/204/final)
- [FIPS 205 — SLH-DSA](https://csrc.nist.gov/pubs/fips/205/final)
- [NIST IR 8547 (IPD) — Transition to PQC Standards](https://csrc.nist.gov/pubs/ir/8547/ipd)
