# Step 05 — Privacy-First Hand Tracking & Gesture Recognition

**Goal:** Implement on-device, zero-upload webcam hand tracking using `@mediapipe/tasks-vision` (`HandLandmarker`), stabilized by a One-Euro Filter so particles feel silky-smooth rather than jittery, and classify clear intuitive hand gestures.

---

## Prerequisites
- Steps 01–04 complete.
- Read [`../../docs/DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md) Section 1 & Section 5 (Privacy by Design).

---

## Files to Create

1. **`src/vision/OneEuroFilter.ts`**
   - Pure TypeScript implementation of the **1€ (One-Euro) adaptive low-pass filter** for `x, y, z` landmarks (`minCutoff = 1.2`, `beta = 0.04`, `dCutoff = 1.0`).
   - Why: Raw webcam landmarks jitter at rest and lag under naive EMA smoothing. One-Euro eliminates micro-jitter when holding still while staying zero-lag when sweeping your hand quickly.

2. **`src/vision/GestureClassifier.ts`**
   - Export typed hand telemetry:
     ```ts
     export type GestureKind =
       | 'NONE'
       | 'OPEN_PALM'        // Fingers extended -> radial repel dome
       | 'INDEX_TRACE'      // Only index extended -> luminous comet trace
       | 'PINCH_CONVERGE'   // Thumb + index pinched -> particles pull together
       | 'FIST_CONVERGE'    // All fingers curled -> strong harmonic convergence
       | 'TWO_HAND_SPREAD'; // Both hands visible -> spatial zoom/tilt + convergence

     export interface HandForceState {
       active: boolean;
       handsCount: number;
       gesture: GestureKind;
       /** Normalized world-space coords mapped to WebGL frustum */
       primaryPoint: { x: number; y: number; z: number };
       secondaryPoint?: { x: number; y: number; z: number };
       velocity: { x: number; y: number };
       pinchStrength: number;  // 0..1 smooth scalar
       spreadDistance: number; // 0..1 when 2 hands visible
     }
     ```
   - Implement clean geometric heuristics using the 21 MediaPipe hand landmarks (`0 = wrist`, `4 = thumb tip`, `8 = index tip`, `12 = middle tip`, `16 = ring tip`, `20 = pinky tip`, plus PIP/MCP joints):
     - **Mirror X-axis** (`1 - landmark.x`) so moving your right hand right moves particles right naturally like a mirror!
     - Normalize distances by palm size (`dist(wrist[0], middle_mcp[9])`) so gestures work equally well close to or far from the camera.
     - Add small hysteresis / debounce (`~90ms` hold or confidence blend) so gesture state doesn't flicker between frames.

3. **`src/vision/HandTracker.ts`**
   - **Never auto-starts on page load.** Only initializes when `enable()` is called by an explicit user click.
   - Loads `FilesetResolver` + `HandLandmarker` (`numHands: 2`, `runningMode: 'VIDEO'`, `delegate: 'GPU'` with graceful CPU fallback if WebGL delegate fails).
   - **WASM & Model Asset Strategy:**
     - Bundle or serve MediaPipe WASM + `hand_landmarker.task` reliably (either via Vite static asset copy into `public/mediapipe/` or pinned CDN with clear offline error handling—prefer local `public/mediapipe/` copy via a `postinstall` or npm script so it works reliably offline/without CORS surprises).
   - Captures frames cleanly using `requestVideoFrameCallback` (or `video.currentTime` guard inside `rAF`) so MediaPipe only runs inference when a new camera frame actually arrives (saves CPU/GPU!).
   - **`disable()` cleanup:** Stops every `MediaStreamTrack` (`track.stop()`), detaches `video.srcObject = null`, resets filter state, and closes `HandLandmarker` if disposing.

4. **`src/vision/HandConstellationCanvas.ts`**
   - Optional micro-visualizer (`160×100px`, hidden unless camera is active & user wants to see tracking confirmation): draws ONLY minimalist hairline cyan/gold skeleton bones & joint dots on a transparent dark surface—no raw webcam image shown unless toggled.

---

## Acceptance Criteria
- [ ] Camera permission is **never** requested on initial page load.
- [ ] Clicking enable starts `HandLandmarker` cleanly, tracks up to 2 hands smoothly at ~30–60Hz, and mirrors X-coordinates naturally.
- [ ] Holding a hand still produces zero micro-jitter (One-Euro Filter verified).
- [ ] Disabling camera immediately turns off the OS/browser webcam LED (`track.stop()` verified).
- [ ] Denying camera permission surfaces a calm, non-blocking inline notice and seamlessly keeps Pointer Mode active.

## Verification Commands
```powershell
npm run typecheck
npm run build
```

When verified, mark Step 05 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and proceed to **Step 06**.
