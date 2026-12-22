# Step 06 — Gesture Physics, "All Come Together" Convergence & 2027 Ignition

**Goal:** Connect `HandTracker` + pointer/touch fallback directly to the WebGL particle simulation so every particle reacts to your hand movements in real time—and performs the signature **"all come together"** harmonic convergence and **2027 Ignition** sequence.

---

## Prerequisites
- Steps 01–05 complete.

---

## Files to Create / Update

1. **`src/interaction/PointerFallback.ts`**
   - Listens to `pointermove`, `pointerdown`, `pointerup`, `pointerleave` on the canvas (passive listeners).
   - Emits the exact same `HandForceState` contract as `HandTracker`:
     - Moving cursor -> smooth `OPEN_PALM` / `INDEX_TRACE` magnetic wake.
     - Holding mouse / touch down -> `PINCH_CONVERGE` ("all come together"!).
   - Automatically yields priority whenever live webcam `HandTracker` detects >= 1 hand, and seamlessly resumes when hands leave frame or camera is off.

2. **`src/interaction/ForceFieldSolver.ts`** (integrates with `MorphSolver.ts` & `ParticleField.ts`)
   - Maps `HandForceState` into continuous physical forces applied per particle in the simulation tick:
     - **Open Palm (`OPEN_PALM`)**:
       - Smooth inverse-square/Gaussian radial repulsion sphere around `primaryPoint` (and `secondaryPoint` if 2 hands).
       - Adds tangential swirl (`cross(delta, zAxis)`) so particles curve fluidly around your hand rather than popping abruptly.
     - **Index Trace (`INDEX_TRACE`)**:
       - Gentle local attraction vortex around fingertip + high `aEnergy` boost along the trail so a bright cyan comet wake forms behind your finger.
     - **Pinch / Fist / Two-Hand Convergence (`PINCH_CONVERGE` / `FIST_CONVERGE`) — THE SIGNATURE MOMENT**:
       - Ramps global `uConvergence` smoothly toward `1.0`.
       - Pulls **all** particles (both glyph particles and ambient orbital stardust!) toward the countdown matrix & golden core orbital ring using curved spiral acceleration (`stiffness` boosted + angular momentum swirl that decays as `distance -> 0`), making scattered particles across the entire screen visibly rush inward and **snap together** into razor-sharp `DD : HH : MM : SS` digits!
       - Also activates a subtle pulse wave radiating outward when convergence crosses `0.85`.
     - **Two-Hand Spread (`TWO_HAND_SPREAD`)**:
       - Smoothly maps `spreadDistance` to `uScaleZoom` (`0.75..1.45`) and hand midpoint tilt to subtle 3D scene rotation (`±14°`), giving tactile spatial depth control.

3. **`src/interaction/IgnitionChoreographer.ts`**
   - Handles the **T-0 (`2027-01-01 00:00:00`)** & **Preview 2027** celebration sequence without cheesy clip-art fireworks:
     - **Phase 1 (`0.0s – 1.2s`) Implosion**: All particles compress into a dense golden-white core singularity at `(0, 0, 0)`.
     - **Phase 2 (`1.2s – 2.8s`) Volumetric Eruption & Shockwave**: Expanding toroidal particle shockwave rings sweep across the screen while the core particles re-target into a monumental 3D **`2027`** sculpture (`TextTargetSampler.getYearTargets('2027')`).
     - **Phase 3 (`2.8s+`) Golden Harmonic Orbit**: `2027` holds steady in shimmering champagne-gold & ice-cyan, while still remaining fully interactive to hand gestures and pointer waves!
     - Ensure WCAG 2.3.1 compliance: **zero harsh strobe flashes** (`<= 1` smooth luminance swell, well under 3 flashes/sec).

4. **Update `src/main.ts`**
   - Wire `CountdownEngine`, `HandTracker`, `PointerFallback`, `ForceFieldSolver`, and `IgnitionChoreographer` into a unified `requestAnimationFrame` orchestrator.

---

## Acceptance Criteria
- [ ] Sweeping an open hand (or cursor) parts particles smoothly with fluid tangential swirl and zero popping.
- [ ] Pinching, making a fist, bringing two hands together, or holding pointer down makes scattered particles across the screen **visibly converge together** into crisp, glowing countdown digits.
- [ ] Two-hand spread smoothly scales and tilts the 3D particle volume.
- [ ] Triggering `Preview 2027` (or reaching T-0) runs the 3-phase implosion → shockwave → `2027` particle sculpture seamlessly and stays interactive afterward.
- [ ] `npm run typecheck` and `npm run build` pass.

## Verification Commands
```powershell
npm run typecheck
npm run build
```

When verified, mark Step 06 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and proceed to **Step 07**.
