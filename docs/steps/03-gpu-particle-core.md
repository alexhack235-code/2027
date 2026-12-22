# Step 03 — GPU Particle Core & Curl-Noise Shaders

**Goal:** Build the Three.js WebGL particle simulation engine rendering 25,000+ luminous, depth-sorted-feel particles in an obsidian spatial void with smooth curl-noise motion, calibrated additive glow, and clean shader uniforms ready for morphing & hand forces.

---

## Prerequisites
- Steps 01–02 complete.
- Read [`../../docs/DESIGN_SYSTEM.md`](../DESIGN_SYSTEM.md) Section 2 ("Luminance-Safe Additive Blending").

---

## Files to Create

1. **`src/particles/shaders/particle.vert.glsl`** (or `.ts` template string with GLSL syntax)
   - Per-particle attributes:
     - `position` (`vec3`, current simulated world position)
     - `aScale` (`float`, particle radius variance `0.6..1.8`)
     - `aPhase` (`float`, individual phase offset `0..2π`)
     - `aRole` (`float`, `0.0` = ambient stardust/orbital ring, `1.0` = countdown glyph particle)
     - `aEnergy` (`float`, `0..1` velocity/convergence excitement for color shift)
   - Uniforms:
     - `uTime` (`float`)
     - `uPixelRatio` (`float`)
     - `uConvergence` (`float`, `0..1` how tightly particles are locked together)
     - `uIgnition` (`float`, `0..1` 2027 New Year celebration intensity)
     - `uScaleZoom` (`float`, spatial depth scale from two-hand spread)
   - Vertex shader computes crisp perspective point size (`gl_PointSize`), subtle breathing micro-oscillation when `uConvergence` is high, and passes `vEnergy`, `vRole`, `vDepth` to fragment shader.

2. **`src/particles/shaders/particle.frag.glsl`** (or `.ts` module)
   - Procedural radial soft-core glow (`length(gl_PointCoord - 0.5)`) — **no external sprite PNG needed**, perfectly crisp at any DPR.
   - Smooth exponential falloff with hot pinpoint center + soft aura.
   - Calibrated color mixing:
     - Base ambient dust: deep slate-blue / ice-cyan (`#38BDF8` / `#5EEAD4` at low additive alpha `0.18–0.32`).
     - High-energy / converging particles: transition smoothly toward luminous white-gold (`#FDE68A` / `#F8FAFC`).
     - **Important:** Clamp per-fragment alpha so dense particle digits remain razor-sharp and readable without blowing out into an unreadable white smear.

3. **`src/particles/curlNoise.ts`**
   - Lightweight, allocation-free 3D Simplex/Perlin curl-noise helper (used on CPU or in simulation step for organic fluid turbulence).

4. **`src/particles/ParticleField.ts`**
   - Encapsulates `THREE.WebGLRenderer`, `THREE.Scene`, `THREE.PerspectiveCamera`, `THREE.BufferGeometry`, and `THREE.ShaderMaterial`.
   - Particle budget: default `26000` particles (`TypedArray` `Float32Array` buffers: `positions`, `velocities`, `targets`, `homePositions`, `energies`, `roles`).
   - Renderer config:
     - `antialias: false` (particles are soft SDF points; disabling MSAA saves massive GPU bandwidth), `powerPreference: 'high-performance'`.
     - Clamp `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`.
     - `THREE.AdditiveBlending`, `depthWrite: false`, `transparent: true`.
   - Subtle mouse/camera parallax tilt (smoothly damped `camera.position.xy`).
   - Expose `resize(w, h)`, `update(dt, elapsed)`, `setReducedMotion(enabled)`, and `dispose()` (freeing geometry, material, renderer cleanly).

---

## Implementation Notes
- **Zero GC churn in the render loop**: Never allocate `new THREE.Vector3()` or arrays inside `update()`. Reuse pre-allocated `Float32Array`s and scratch scalars.
- Maintain a **clean fallback**: if WebGL2 fails to initialize, display a graceful minimal CSS fallback message rather than a blank crash screen.

---

## Acceptance Criteria
- [ ] `ParticleField` renders 25,000+ smoothly swirling particles at steady 60 FPS on desktop.
- [ ] Particles form a layered 3D volume (depth parallax + orbital cosmic halo) with calibrated cyan/ice/gold luminance and zero muddy white blowouts.
- [ ] Window resizing updates aspect ratio and `uPixelRatio` cleanly without stretching.
- [ ] `npm run typecheck` and `npm run build` pass.

## Verification Commands
```powershell
npm run typecheck
npm run build
```

When verified, mark Step 03 `[x]` in [`PROGRESS.md`](../../PROGRESS.md) and proceed to **Step 04**.
