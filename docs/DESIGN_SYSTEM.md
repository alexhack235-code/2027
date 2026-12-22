# CHRONOS // 2027 — Visual, Motion & Spatial Interaction Design System

> **Cardinal Rule:** The particle field is the product. The UI must feel like a precision aerospace/observatory instrument suspended in deep space—never a cluttered dashboard, gaming template, or neon "AI slop" page.

---

## 1. Anti-Cliché & Craft Principles (Strict Prohibitions)

Every agent implementing UI/CSS/WebGL **must avoid** these common amateur pitfalls:
1. **No garish rainbow gradients or cyan-purple-magenta cyberpunk clichés.** Use a restrained, calibrated nocturnal palette (obsidian void, titanium silver, ice-cyan, and warm champagne-gold for 2027 convergence/ignition).
2. **No boxy SaaS cards, heavy borders, or opaque panels.** HUD controls live in hairline glass capsules (`1px solid rgba(255,255,255,0.08)`, `backdrop-filter: blur(14px)`) occupying **<= 10% of the viewport**.
3. **No raw webcam `<video>` feed plastered over the screen.** If the user enables the optional hand preview, render only a razor-thin, minimal 21-point vector constellation in a tiny corner overlay (`160×100px`)—never an unstyled camera box.
4. **No layout jitter on tick.** Every countdown number uses `font-variant-numeric: tabular-nums` and fixed-width digit slots so nothing shifts horizontally as seconds change.
5. **No unprompted camera popups.** Request `getUserMedia` **only** after the user clicks the explicit `"Enable Hand Tracking"` capsule, with clear inline privacy copy (`"Runs 100% locally in your browser — no video is ever sent or stored"`).
6. **No intrusive login/onboarding walls.** Never block the particle countdown with a forced name-entry modal on first load. Let the user enter the void immediately and set/edit their optional callsign via a sleek non-blocking top-left/bottom pill.

---

## 2. Color & Luminance Tokens

Designed around calibrated OLED contrast without washed-out gray backgrounds or blinding white bloom:

| Token | Value | Usage |
| :--- | :--- | :--- |
| `--bg-void` | `#030508` | Primary WebGL clear color & page background |
| `--bg-vignette` | `radial-gradient(circle at 50% 48%, #0A101D 0%, #030508 72%)` | Subtle depth behind the particle field |
| `--surface-glass` | `rgba(10, 15, 24, 0.52)` | Minimal HUD pill backgrounds |
| `--border-hairline` | `rgba(226, 236, 255, 0.10)` | Crisp 1px HUD capsule strokes |
| `--text-primary` | `#F4F7FB` | Primary HUD labels & crisp companion readout |
| `--text-muted` | `rgba(216, 226, 245, 0.56)` | Telemetry micro-labels, unit captions (`DAYS`, `HRS`) |
| `--accent-cyan` | `#5EEAD4` / `#7DD3FC` | Active particle energy, hand force-field rim |
| `--accent-gold` | `#FCD34D` / `#FDE68A` | Convergence lock-in highlight & 2027 ignition state |
| `--accent-alert` | `#FB7185` | Camera error / denied notice (soft coral, never harsh red) |

### Particle Shader Palette (Luminance-Safe Additive Blending)
Additive blending (`THREE.AdditiveBlending`) quickly blows out to pure white if particle alpha/RGB is too high. Keep per-particle RGB intensity low (`0.12–0.38`) and modulate brightness by **velocity + convergence proximity** so dense clusters naturally glow ice-white/gold without clipping into flat blobs.

---

## 3. Typography & Hierarchy

- **Display / HUD Sans:** `'Space Grotesk'`, system-ui fallback (clean geometric precision).
- **Telemetry / Numerals:** `'JetBrains Mono'`, `'SF Mono'`, monospace with `font-variant-numeric: tabular-nums;`.
- **Micro-Labels:** `10px–11px`, uppercase, `letter-spacing: 0.18em`, low opacity (`0.56`).
- **HUD Layout Footprint:**
  - **Top-Left:** `CHRONOS // 2027` minimal mark + subtle live status dot (`LIVE` / `PREVIEW`) + returning user pill (`WELCOME BACK, <CALLSIGN>` or `SET CALLSIGN` capsule showing active AI profile badge e.g. `HARMONIC CRYSTAL`).
  - **Top-Right:** Timezone selector pill (`LOCAL • <IANA>`), `Hide HUD (H)` icon button, and `Pause Motion` toggle (WCAG 2.2.2 compliance).
  - **Center (Canvas Hero):** 100% full-bleed 3D particle simulation forming the monumental live countdown `DD : HH : MM : SS` (and subtle orbital arc).
  - **Bottom-Center:** Unified **Spatial Control Dock** (single floating pill):
    - `Enable Hand Tracking` / `Camera Active` toggle
    - Current Interaction Mode indicator (`DRIFT` • `REPEL` • `CONVERGE` • `TRACE` • `POINTER`)
    - `Audio` (muted by default)
    - `Preview 2027` (lets users test the T-0 New Year ignition anytime)
  - **Bottom-Left (Optional & Toggleable):** Subtle `160×100px` dark translucent Hand Constellation preview when camera is active.
  - **Bottom-Right:** Minimal 1-line gesture hint (`Open palm: scatter  •  Pinch / Hold: converge  •  Swipe: ripple`).

---

## 4. Spatial Choreography & Hand-Gesture Vocabulary

The emotional core of the app: **particles feel alive, perceive your hands in space, and unite on command.**

| Input State | Visual & Physical Particle Behavior | Audio/HUD Feedback |
| :--- | :--- | :--- |
| **Ambient Idle (Default)** | ~65% of particles form the crisp, breathing 3D countdown digits (`DD:HH:MM:SS`); ~35% orbit in slow curl-noise rings & ambient star-dust around the clock. | Status pill: `AMBIENT SYNC` |
| **Open Palm (1 or 2 hands)** | Palm center projects a smooth 3D magnetic repulsion dome. Particles swirl outward around the hand silhouette with velocity-stretched trails, then elastically drift back. | Status pill: `FIELD REPEL` |
| **Index Point / Trace** | Index fingertip acts as a luminous comet attractor—nearby dust swirls into a trailing ribbon following your finger across the air. | Status pill: `KINETIC TRACE` |
| **Pinch / Closed Fist / Two Hands Close ("All Come Together")** | **Signature Moment:** Every scattered particle across the viewport accelerates inward along curved spiral trajectories, snapping tightly into the `DD:HH:MM:SS` digits + golden core ring with crisp clarity and a gentle harmonic pulse. | Status pill: `HARMONIC CONVERGENCE` (gold tint) |
| **Two-Hand Spread** | Distance between left & right wrists scales and gently tilts the 3D countdown matrix in perspective (`Z`-depth zoom). | Status pill: `SPATIAL SCALE` |
| **Pointer / Mouse Fallback (No Camera)** | Cursor position creates a gentle magnetic wake (`repel` on fast swipe); **click & hold** anywhere triggers `HARMONIC CONVERGENCE` so non-camera users experience the exact same "all come together" payoff. | Status pill: `POINTER MODE` |
| **T-0 (`2027-01-01 00:00:00`) / Preview Ignition** | 1.5s gravitational implosion to center singularity → volumetric shockwave ring burst → all 25,000+ particles crystallize into a radiant 3D **`2027`** sculpture with champagne-gold embers. | Status pill: `2027 IGNITION` |

---

## 5. Accessibility, Motion Safety & Privacy Standards

1. **Reduced Motion (`prefers-reduced-motion: reduce`) + Explicit Pause Control:**
   - Provide a visible, keyboard-accessible **Pause Motion** button in the top-right HUD (WCAG 2.2.2).
   - Under `prefers-reduced-motion: reduce`, start in low-turbulence calm mode (minimal drift, zero rapid camera shake or strobe flashes—always stay strictly below 3 flashes/sec per WCAG 2.3.1).
   - Never use `animation-duration: 0.01ms` globally; handle reduced motion per component/uniform.
2. **Screen Reader Support:**
   - Keep a visually hidden (or optional sleek micro-readout) semantic `<time>` element synchronized cleanly—use `aria-live="off"` for ticking seconds so screen readers aren't spammed every second, and announce milestone minutes/hours politely.
3. **Privacy by Design:**
   - Load MediaPipe assets cleanly, stop all `MediaStreamTrack`s immediately when the user disables the camera, and display a clear indicator whenever the camera stream is live.
   - Keep all personalization data (optional callsign, 2027 intention, gesture affinity weights) strictly on-device in `localStorage` under a single namespaced key (`chronos_2027_profile_v1`). Never use device fingerprinting, never upload behavioral logs, and provide an explicit 1-click **"Forget My Profile"** erasure button inside the profile popover.
