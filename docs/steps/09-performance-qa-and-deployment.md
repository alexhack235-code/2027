# Step 09 — Performance Scaling, Resource Cleanup & Production QA

**Goal:** Harden the application for real-world hardware (laptops, high-DPI displays, mobile devices), verify zero memory or camera-stream leaks, validate privacy, personalization persistence, & accessibility compliance, and confirm a clean production build.

---

## Prerequisites
- Steps 01–08 complete.

---

## Files to Create / Update

1. **`src/particles/AdaptiveQuality.ts`**
   - Rolling FPS monitor (samples frame deltas over 60-frame windows without GC allocations).
   - If sustained FPS drops below `45 fps` for > 2 seconds, gracefully steps down active `drawRange` (`geometry.setDrawRange(0, activeCount)`) from `26,000` -> `18,000` -> `12,000` (maintaining proportional glyph + halo balance) and clamps `pixelRatio` to `1.5`, keeping hand-tracking & countdown silky smooth on integrated GPUs.
   - Never oscillates rapidly (include cooldown hysteresis of `5s` before stepping back up).

2. **Tab Visibility & Lifecycle Cleanup (`src/main.ts` + `HandTracker.ts` + `PreferenceLearner.ts`)**
   - Listen to `document.visibilitychange`:
     - When tab is hidden, pause `requestAnimationFrame` & WebGL rendering, pause MediaPipe inference, and flush any pending `UserProfile` affinity updates cleanly.
     - On tab return, reset `lastFrameTime` so `dt` doesn't spike (`Math.min(dt, 0.05)` clamp!).
   - Attach `window.addEventListener('beforeunload', ...)` cleanup to dispose WebGL buffers, stop camera `MediaStreamTrack`s, close `AudioContext`, and flush `UserProfile`.

3. **Build & Asset Verification (`vite.config.ts` / `package.json`)**
   - Ensure MediaPipe WASM and model files load cleanly in **both** `npm run dev` AND `npm run preview` (production `dist/` build!).
   - Add a `"verify": "tsc --noEmit && vite build"` script to `package.json`.

---

## Final QA Checklist (Verify Every Item)

### Functional & Spatial Physics
- [ ] Live countdown matches system clock and chosen IANA timezone (`Temporal` verified).
- [ ] Particles smoothly morph as seconds tick with zero flicker on unchanged digits.
- [ ] Pointer fallback works immediately on load (`move` = repel/wake, `hold` = converge).
- [ ] Hand tracking opt-in works: `OPEN_PALM` repels, `INDEX_TRACE` trails, `PINCH`/`FIST` converges all particles together, `TWO_HAND_SPREAD` zooms/tilts.
- [ ] `Preview 2027` runs the 3-phase Ignition sequence cleanly (showing optional `intention2027` if set) and `Return to Live` restores the real countdown.

### Personalization, Privacy & Accessibility
- [ ] Returning user callsign (`WELCOME BACK, <NAME>`) and learned `SpatialPersona` persist across reload, and `"Forget My Profile"` clears `localStorage` completely.
- [ ] Zero scrollbars, zero layout shift on digit ticks (`tabular-nums`), crisp legibility at `1440×900`, `1920×1080`, and `390×844` mobile.
- [ ] `Pause Motion` button works cleanly; `@media (prefers-reduced-motion: reduce)` respected.
- [ ] Camera permission never prompted before clicking `Enable Hand Tracking`; disabling camera stops webcam indicator LED immediately.
- [ ] Keyboard navigation (`Tab`, `H`, `Space`, `C`, `M`) works with clear focus rings and never triggers inside text inputs.

### Performance & Build
- [ ] Steady ~60 FPS on desktop; adaptive scaler triggers smoothly under synthetic load.
- [ ] Zero console errors or uncaught promise rejections in `npm run preview`.
- [ ] `npm run typecheck && npm run build` passes cleanly.

---

## Final Verification Commands
```powershell
npm run typecheck
npm run build
npm run preview
```

Once every item above passes, mark Step 09 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and update **Current Status** to `Complete`.
