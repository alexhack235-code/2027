# Step 04 — Particle Morphing & Live Countdown Digit Sampling

**Goal:** Transform the particle field into a living kinetic clock where ~65% of particles dynamically sample and morph into razor-sharp 3D digits (`DD : HH : MM : SS`) updated every second from `CountdownEngine`, surrounded by orbital time rings and ambient stardust.

---

## Prerequisites
- Steps 01–03 complete.

---

## Files to Create

1. **`src/particles/TextTargetSampler.ts`**
   - Uses an offscreen `<canvas>` (`~1024×256` logical grid) to rasterize crisp text:
     - Countdown mode: `"09 : 15 : 46 : 52"` (plus subtle micro-labels or separators if desired, keeping digits large and unmistakable).
     - Ignition mode: `"2027"` (monumental bold display glyph).
   - Reads `ctx.getImageData(...)` and samples active pixels above an alpha threshold into normalized 3D world coordinates `(x, y, z)` with slight deterministic Z-thickness (`±0.12`) so the digits look volumetric rather than paper-flat.
   - **Smart Slot Assignment (Anti-Flicker)**:
     - Sorts sampled coordinates consistently (e.g., left-to-right + subtle deterministic shuffle within glyph chunks) or maps from a stable pool of `digitParticleCount` (`~16,500` particles) so unchanged digits (like `DD : HH : MM`) stay rock-steady when only `SS` ticks!
     - **Optimization:** Cache sampled points per individual digit `'0'..'9'` and `':'`! Rebuilding the full `DD:HH:MM:SS` target array on a second tick then becomes an instant `Float32Array` offset copy (< 0.3ms!) instead of running `getImageData` on the whole string every second.
   - **Orbital Halo Targets**:
     - Remaining ~9,500 particles (`aRole = 0.0`) map onto concentric 3D elliptical rings + deep-field stardust orbiting the countdown.

2. **`src/particles/MorphSolver.ts`**
   - Pure spring-damper + curl-turbulence integration over `positions`, `velocities`, and `targets`:
     ```ts
     // Spring pull toward target + curl drift when convergence is low
     ax = (targetX - posX) * stiffness + curlX * turbulence
     vx = (vx + ax * dt) * damping
     posX += vx * dt
     ```
   - Supports dynamic `convergenceStrength` (`0.0` = loose misty cloud / scattered; `0.55` = legible breathing countdown; `1.0` = razor-sharp locked convergence when user pinches / closes fist / holds pointer).
   - Computes per-particle `aEnergy` from velocity magnitude + convergence proximity so moving particles streak bright cyan/gold and settle softly.

3. **Integrate into `src/particles/ParticleField.ts` & `src/main.ts`**
   - Wire `CountdownEngine` second ticks -> `TextTargetSampler` -> `ParticleField.setDigitTargets(...)`.
   - Ensure digits automatically scale cleanly to fit portrait mobile, laptop, and ultrawide viewports (`responsive frustum width calculation`).

---

## Implementation Notes
- **Legibility First:** Futuristic particle clocks fail if the numbers are blurry or unreadable. Test digit contrast and sampling density carefully:
  - Keep `digitParticleCount` high (`~16,000–18,000` points across 8 digits + 3 colons = ~1,800 particles per digit!).
  - Use bold geometric font (`700` weight `'JetBrains Mono'` or `'Space Grotesk'`) on the offscreen sampler so strokes are thick enough for crisp particle fill.
- On mobile / narrow viewports (`width < 768px`), either scale camera Z back or stack `DD : HH` over `MM : SS` in two clean rows so digits never clip off-screen!

---

## Acceptance Criteria
- [ ] Countdown `DD : HH : MM : SS` is immediately legible as crisp 3D particles in the center of the void.
- [ ] When seconds tick, only the changing digit particles smoothly flow into the new shape without blinking or resetting unchanged digits.
- [ ] Per-digit caching keeps second-tick target updates under `1 ms` (no frame drops).
- [ ] Works cleanly on both widescreen (`1920×1080`) and portrait (`390×844`) viewports.

## Verification Commands
```powershell
npm run typecheck
npm run build
```

When verified, mark Step 04 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and proceed to **Step 05**.
