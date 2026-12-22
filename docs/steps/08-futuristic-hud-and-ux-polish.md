# Step 08 — Futuristic Aerospace HUD, Profile Popover, Audio Synth & Accessibility Polish

**Goal:** Layer an ultra-clean, restraint-driven aerospace glass HUD over the particle canvas—giving users effortless camera opt-in, callsign & adaptive AI profile controls, gesture telemetry, timezone switching, optional ambient Web Audio synthesis, and full keyboard/reduced-motion accessibility without cluttering the spatial experience.

---

## Prerequisites
- Steps 01–07 complete.
- Read [`../../docs/DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md) thoroughly before styling any DOM element.

---

## Files to Create

1. **`src/hud/hud.css`**
   - Implements the hairline glassmorphic HUD layout (`pointer-events: none` on the overlay container, `pointer-events: auto` only on interactive capsules).
   - **Strict visual rules:**
     - Top bar (`top: 20px`, `padding: 0 24px`):
       - Left: `CHRONOS // 2027` monogram + live status indicator dot + returning callsign/AI-profile pill (`WELCOME BACK, <CALLSIGN> · HARMONIC CRYSTAL` or `PERSONALIZE`) + accessible `<time>` micro-readout.
       - Right: Timezone pill (`LOCAL • <Zone>`), **Pause Motion** button (`Pause` / `Play`, no `aria-pressed` conflict when label toggles!), and **Hide UI (`H`)** button.
     - **Non-Blocking Profile & Adaptive AI Popover** (opens smoothly from the top-left profile pill via native `<dialog>` or `[popover]` with `@starting-style` / CSS transition):
       - Edit `Callsign / Name` and optional `2027 Intention`.
       - Live transparent view of what the Mini-AI has learned (`Detected Style: Harmonic Crystal`, affinity bars for `Converge / Repel / Trace`, `Atmosphere Theme` selector: `Cyan Obsidian`, `Champagne Gold`, `Deep Cobalt`).
       - Explicit 1-click **"Forget My Profile"** button (`resetProfile()`) for total user control.
     - Bottom Spatial Control Dock (`bottom: 24px`, centered):
       - Primary CTA capsule: **`Enable Hand Tracking`** (with subtle camera icon & inline privacy copy: *"100% on-device MediaPipe vision. No video leaves your browser."*). When active, transforms into **`Hand Tracking Active`** + cyan pulse dot.
       - Telemetry pill: live gesture label (`AMBIENT SYNC` / `FIELD REPEL` / `HARMONIC CONVERGE` / `KINETIC TRACE` / `POINTER MODE`).
       - **`Sound: Off/On`** toggle.
       - **`Preview 2027`** trigger (plus **`Return to Live`** when in preview mode).
     - Bottom-Left (only when camera active): `HandConstellationCanvas` (`160×100px` hairline glass frame).
     - Bottom-Right (desktop only, subtle `0.5` opacity): 1-line micro-hint (`Open palm: scatter · Pinch / Hold: converge · H: hide UI`).
   - **Motion & Reduced-Motion Rules:**
     - Hover/focus transitions only animate `opacity`, `transform`, and subtle `border-color`/`background-color`.
     - Wrap non-essential entrance/pulse animations in `@media (prefers-reduced-motion: no-preference)`.
     - High-contrast `:focus-visible` outlines (`2px solid var(--accent-cyan)`, `outline-offset: 2px`) on every button, input, and `<select>`.

2. **`src/hud/HudController.ts`**
   - Builds and updates the HUD cleanly via vanilla DOM APIs (`textContent` for user strings, zero unsafe `innerHTML` on user-supplied values).
   - Keyboard shortcuts:
     - `H` — Toggle Zen Mode (hides HUD smoothly while keeping canvas & gestures live; disabled while typing inside the callsign/intention input!).
     - `Space` — Pause/Resume particle motion (disabled while typing inside inputs!).
     - `C` — Toggle Hand Tracking (disabled while typing inside inputs!).
     - `M` — Toggle Web Audio synth (disabled while typing inside inputs!).
   - Inline camera error / permission-denied banner: calm, dismissible glass notice explaining pointer mode remains active (never an ugly browser `alert()`).

3. **`src/audio/AmbientSynth.ts`**
   - Optional, **muted by default** procedural Web Audio synthesizer (activated only on explicit user click):
     - Subtle warm sub-harmonic pad (C2 / G2 sine + filtered triangle oscillators at very low gain `0.03`).
     - Filter cutoff & harmonic shimmer respond smoothly to `uConvergence` ("all come together" produces a gentle crystalline fifth chord swell!).
     - Clean `AudioContext.suspend()` / `close()` on mute or disposal.

---

## Acceptance Criteria
- [ ] HUD occupies `<= 10%` of viewport area and feels cohesive, restrained, and aerospace-grade (zero boxy panels or garish neon).
- [ ] Clicking the Profile pill lets the user set their callsign/intention, inspect learned Mini-AI affinity weights, switch atmosphere theme, or erase all stored profile data in 1 click.
- [ ] Keyboard shortcuts (`H`, `Space`, `C`, `M`) never hijack typing when editing callsign/intention inputs.
- [ ] Clicking **Pause Motion** freezes/settles particle turbulence cleanly while keeping the live countdown readable.
- [ ] Enabling `Sound` plays a smooth, non-intrusive ambient harmonic pad that swells subtly during particle convergence; muting stops audio cleanly.
- [ ] `prefers-reduced-motion: reduce` disables turbulent drift & decorative CSS pulses automatically on load.

## Verification Commands
```powershell
npm run typecheck
npm run build
```

When verified, mark Step 08 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and proceed to **Step 09**.
