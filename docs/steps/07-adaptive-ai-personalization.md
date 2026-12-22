# Step 07 — On-Device Adaptive Personalization Engine ("Mini AI")

**Goal:** Build a lightweight, privacy-preserving on-device preference algorithm that remembers the user's callsign/name, 2027 intention, and favorite interaction patterns (gestures, atmosphere tint, sound, timezone) so every return visit greets them personally and automatically tunes the particle physics to what they love.

---

## Prerequisites
- Steps 01–06 complete.
- Read [`../../docs/DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md) Section 1 (#6) & Section 5 (#3 Privacy by Design).

---

## Files to Create

1. **`src/personalization/UserProfileStore.ts`**
   - Define a clean, versioned schema stored strictly locally under `localStorage` key `chronos_2027_profile_v1`:
     ```ts
     export type SpatialPersona =
       | 'BALANCED_OBSERVATORY' // Default before enough data
       | 'HARMONIC_CRYSTAL'     // User loves Pinch/Fist convergence & crisp gold lock-in
       | 'FLUID_VORTEX'         // User loves Open Palm sweeping & high curl turbulence
       | 'KINETIC_RIBBON';      // User loves Index Trace & glowing comet trails

     export type AtmosphereTheme = 'CYAN_OBSIDIAN' | 'CHAMPAGNE_GOLD' | 'DEEP_COBALT';

     export interface UserProfile {
       version: 1;
       callsign: string;            // Optional user name, sanitized plain text <= 24 chars
       intention2027: string;       // Optional 1-line 2027 goal/wish <= 80 chars
       visitCount: number;
       lastVisitIso: string;
       preferredTimeZone: string | null;
       preferredTheme: AtmosphereTheme;
       prefersAudio: boolean;
       prefersHandTracking: boolean;
       /** Smoothed EMA dwell weights (0..1) across interaction styles */
       gestureAffinity: {
         repel: number;
         converge: number;
         trace: number;
         twoHand: number;
       };
       computedPersona: SpatialPersona;
     }
     ```
   - Safe `loadProfile()` with `try/catch` + strict schema validation (resets cleanly to defaults if `localStorage` is disabled or corrupted; never crashes in private browsing).
   - `saveProfile(profile)` debounced (`>= 1000ms` or on `visibilitychange` / `beforeunload`) so `localStorage` is never hammered at 60 FPS!
   - `resetProfile()` cleanly deletes `chronos_2027_profile_v1` and restores factory defaults (1-click user erasure right).

2. **`src/personalization/PreferenceLearner.ts`**
   - **Exponential Moving Average (EMA) Behavioral Scorer:**
     - Observes active `HandForceState` / `PointerFallback` dwell time in lightweight buckets (accumulated in memory, flushed every ~3s—zero DOM/storage writes during animation frames).
     - Updates `gestureAffinity` smoothly (`alpha = 0.08` per 3s active window) when user interacts with `OPEN_PALM`, `PINCH_CONVERGE`/`FIST_CONVERGE`, `INDEX_TRACE`, or `TWO_HAND_SPREAD`.
     - Derives `computedPersona`:
       - Highest affinity `converge` (> 0.38) -> `'HARMONIC_CRYSTAL'` (tunes baseline stiffness higher, warmer champagne-gold accent ratio, faster convergence snap).
       - Highest affinity `repel` (> 0.38) -> `'FLUID_VORTEX'` (tunes curl turbulence + fluid swirl elasticity higher).
       - Highest affinity `trace` (> 0.38) -> `'KINETIC_RIBBON'` (extends energy trail decay & comet glow).
       - Otherwise -> `'BALANCED_OBSERVATORY'`.
   - **Physics & Atmosphere Tuning Output (`getAdaptivePreset()`):**
     - Returns smooth numeric multipliers `{ baseStiffness, curlAmplitude, trailDecay, goldTintBias, greetingLine }` consumed by `ParticleField` & `HudController`.
   - **Returning User Greeting:**
     - When `visitCount > 1` and `callsign` is set, emits a calm aerospace telemetry greeting (e.g., `"WELCOME BACK, ALEX // CALIBRATED: HARMONIC CRYSTAL"`) and triggers a subtle 1.5s gold/cyan arrival shimmer pulse in the particle field!
     - On `2027` Ignition (`Preview 2027` or T-0), if `intention2027` is set, displays it gracefully beneath the `2027` particle sculpture!

---

## Implementation Notes
- **Strict Input Sanitization:** Always render `callsign` and `intention2027` with `element.textContent`—never `innerHTML`—to guarantee zero XSS risk.
- **Zero Fingerprinting:** Never read canvas fingerprints, font lists, or hardware identifiers to identify users silently. All recognition comes transparently from `localStorage` and explicit user input.
- **Non-Intrusive Learning:** The user must always be able to manually override their `AtmosphereTheme` or `SpatialPersona` in the profile popover—manual choices take immediate priority.

---

## Acceptance Criteria
- [ ] Setting a callsign (e.g. `"Maya"`) and refreshing the page greets `"WELCOME BACK, MAYA"` and restores preferred timezone, theme, and sound/camera preferences.
- [ ] Spending 15+ seconds using Pinch/Hold Convergence shifts `computedPersona` to `'HARMONIC_CRYSTAL'` and persists across page reloads, subtly tuning particle stiffness & gold shimmer on next entry.
- [ ] Clicking **"Forget My Profile"** wipes `chronos_2027_profile_v1` immediately and resets all learned weights.
- [ ] Zero `localStorage` writes happen inside the 60 FPS render tick (debounced / interval-flushed only).
- [ ] `npm run typecheck` and `npm run build` pass.

## Verification Commands
```powershell
npm run typecheck
npm run build
```

When verified, mark Step 07 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and proceed to **Step 08**.
