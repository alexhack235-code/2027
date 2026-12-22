# CHRONOS // 2027 — Kinetic Particle & Hand-Tracked New Year Countdown

A futuristic, cinema-grade live countdown to **2027** powered by a real-time WebGL particle simulation, on-device AI hand tracking, and an adaptive local preference engine. Every particle responds physically to your hand movements in space—parting like luminous ferrofluid under an open palm, orbiting your fingertips, and **converging together** into razor-sharp 3D countdown digits when you pinch, close your fist, or bring your hands together. Over time, a lightweight on-device preference algorithm learns your callsign, favorite gestures, and atmospheric taste so each return feels tailored to you.

> **For AI Coding Agents (VS Code Copilot / Cursor / Antigravity / Claude):**
> This repository is structured as a **zero-ambiguity, step-by-step build plan**.
> 1. Read [`PROGRESS.md`](./PROGRESS.md) first to see which step is next.
> 2. Read [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md) before writing any UI, CSS, or shader code.
> 3. Execute **one step at a time** from [`docs/steps/`](./docs/steps/), verify every acceptance criterion in that step, and update `PROGRESS.md` before moving on.

---

## Core Experience Vision

1. **The Canvas Is the Interface (`100vw × 100vh`)**: No boxy cards, no cluttered dashboards, no generic neon rainbow clutter. The user enters an obsidian spatial void filled with ~25,000 luminous particles suspended in slow cosmic curl-noise drift.
2. **Hand-Driven Spatial Physics ("It Sees Your Movements & All Come Together")**:
   - **Open Palm**: Pushes a smooth radial magnetic wave through the particle field.
   - **Index Point / Trace**: Leaves a luminous filament wake trailing your fingertip.
   - **Pinch / Fist / Two-Hand Convergence**: Triggers the **Harmonic Convergence Attractor**—scattered particles across the entire screen spiral inward and snap cleanly into the live `DD : HH : MM : SS` countdown digits and orbital time-rings.
   - **Two-Hand Spread**: Scales and tilts the 3D particle volume in depth.
   - **Pointer / Touch Fallback**: Works immediately on load without a webcam (hover = subtle magnetic wake, press/hold = particle convergence).
3. **On-Device Adaptive Personalization ("Mini AI")**:
   - Remembers your optional **callsign / name** and **2027 intention** locally, greeting you naturally on return (`WELCOME BACK, <NAME>`).
   - Tracks interaction affinity (exponential moving average over gesture dwell times, convergence frequency, preferred atmosphere tint, timezone, and audio/camera habits) to automatically calibrate your **Spatial Profile** (`FLUID VORTEX`, `HARMONIC CRYSTAL`, or `KINETIC RIBBON`) on future visits—with 1-click view/edit/erase privacy controls.
4. **2027 Ignition Sequence**: At `2027-01-01 00:00:00` (and via an on-demand **Preview 2027** trigger in the HUD), the countdown compresses into a singularity and erupts into a volumetric `2027` particle sculpture with shockwave rings.
5. **Privacy-First On-Device Vision & Memory**: Camera permission is **never** requested automatically on page load. All MediaPipe inference and adaptive preference scoring stay 100% local in the browser—zero video or personal data ever leaves the device.

---

## Tech Stack (Locked Decisions)

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Build & Tooling** | Vite + TypeScript (strict) | Instant HMR, clean ES modules, zero-config GLSL/WASM bundling |
| **3D / Particle Engine** | Three.js + Custom GLSL Shaders | Full GPU control over 25k–35k particles at 60 FPS with additive glow & curl noise |
| **Hand Tracking** | `@mediapipe/tasks-vision` (`HandLandmarker`) | Official Google on-device 21-landmark hand tracking with multi-hand & WebGL GPU delegate |
| **Signal Smoothing** | One-Euro Filter (custom ~40-line TS util) | Eliminates webcam landmark jitter while keeping fast hand sweeps ultra-responsive |
| **Adaptive Mini-AI** | Pure TS EMA Affinity Engine + `localStorage` | Zero-server behavioral scoring (gesture weights, physics preset tuning, callsign memory) |
| **Time & Countdown Math** | `Temporal` API (`temporal-polyfill` fallback) | DST-safe, IANA timezone-accurate countdown to `2027-01-01T00:00:00` |
| **Audio (Optional, Muted by Default)** | Native Web Audio API synthesizer | Zero audio asset bloat; subtle ambient harmonic drone & convergence chime |

---

## Planned Directory Structure

```text
c:\Users\USER\Desktop\2027\
├── README.md                              # This file (overview & agent entry point)
├── PROGRESS.md                            # Live step checklist & handoff state
├── docs/
│   ├── DESIGN_SYSTEM.md                   # Visual direction, colors, typography, anti-slop rules
│   └── steps/
│       ├── 01-scaffold-and-tooling.md     # Vite + TS + Three.js + MediaPipe setup
│       ├── 02-precision-countdown-engine.md # Temporal API 2027 timer + timezone + preview mode
│       ├── 03-gpu-particle-core.md        # WebGL2/Three.js particle field & curl-noise shaders
│       ├── 04-particle-morphing-and-digits.md # Offscreen target sampling -> crisp 3D countdown digits
│       ├── 05-hand-tracking-vision.md     # Webcam opt-in + MediaPipe + One-Euro smoothing + gestures
│       ├── 06-gesture-physics-and-convergence.md # Hand/pointer forces + "all come together" + 2027 ignition
│       ├── 07-adaptive-ai-personalization.md # Callsign memory + local EMA preference AI engine
│       ├── 08-futuristic-hud-and-ux-polish.md # Aerospace HUD, profile pill, motion controls, Web Audio
│       └── 09-performance-qa-and-deployment.md # Adaptive FPS scaling, leak checks, build verification
├── index.html                             # App shell (created in Step 01)
├── package.json                           # Dependencies & scripts (created in Step 01)
└── src/                                   # Application source (created across Steps 01–08)
```

---

## Step-by-Step Build Roadmap

| Step | Document | Focus |
| :--- | :--- | :--- |
| **01** | [01-scaffold-and-tooling.md](./docs/steps/01-scaffold-and-tooling.md) | Initialize Vite + TypeScript strict workspace, install deps, base CSS reset & fonts |
| **02** | [02-precision-countdown-engine.md](./docs/steps/02-precision-countdown-engine.md) | DST-safe `Temporal` countdown to `2027-01-01T00:00:00` + timezone & T-0 simulation |
| **03** | [03-gpu-particle-core.md](./docs/steps/03-gpu-particle-core.md) | 25k+ GPU particle system, custom shaders, curl noise, calibrated HDR-like glow |
| **04** | [04-particle-morphing-and-digits.md](./docs/steps/04-particle-morphing-and-digits.md) | Dynamic text-to-particle sampler morphing particles cleanly into live countdown digits |
| **05** | [05-hand-tracking-vision.md](./docs/steps/05-hand-tracking-vision.md) | Opt-in webcam, MediaPipe `HandLandmarker`, One-Euro filter, gesture classification |
| **06** | [06-gesture-physics-and-convergence.md](./docs/steps/06-gesture-physics-and-convergence.md) | Coupling hand/pointer forces to particles, convergence lock-in & 2027 ignition burst |
| **07** | [07-adaptive-ai-personalization.md](./docs/steps/07-adaptive-ai-personalization.md) | Callsign & 2027 intention memory + on-device EMA behavioral preference algorithm |
| **08** | [08-futuristic-hud-and-ux-polish.md](./docs/steps/08-futuristic-hud-and-ux-polish.md) | Ultra-clean aerospace glass HUD, profile drawer, reduced-motion pause toggle, Web Audio |
| **09** | [09-performance-qa-and-deployment.md](./docs/steps/09-performance-qa-and-deployment.md) | Adaptive quality, GPU/camera cleanup, privacy/accessibility audit, production build |

---

## Deploying to Vercel

This repository includes [`vercel.json`](./vercel.json) preconfigured for Vite static SPA deployment (`npm run verify` -> `dist/`), immutable asset caching, and privacy headers (`Permissions-Policy: camera=(self)` so on-device hand tracking works over HTTPS while microphone/geolocation remain blocked).

1. Import `https://github.com/alexhack235-code/2027` in the [Vercel Dashboard](https://vercel.com/new) (framework preset: **Vite**).
2. Or deploy from CLI: `npx vercel --prod`.

---

## Quick Handoff Prompt for Your Next AI Agent

If you run out of tokens or switch to another coding agent (e.g., VS Code Copilot / Cursor / Claude / Antigravity), paste this prompt:

> *"Read `README.md`, `PROGRESS.md`, and `docs/DESIGN_SYSTEM.md`. Then open the next `[ ]` step file inside `docs/steps/`, implement all requirements and files for that step cleanly, run its verification checks, and update `PROGRESS.md` with what was completed and any notes for the next step."*
