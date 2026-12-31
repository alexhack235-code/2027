import { DIGIT_PARTICLE_COUNT, type ParticleField } from '../particles/ParticleField.ts';
import type { HandForceState } from '../vision/GestureClassifier.ts';
import type { Point3D } from '../vision/OneEuroFilter.ts';

/**
 * Translates hand landmarks and pointer interactions into continuous physical forces
 * (ferrofluid repel dome, fingertip comet vortex, and harmonic convergence spiral).
 * Runs allocation-free inside the render loop.
 */
export class ForceFieldSolver {
  private pulseRadius = -1;
  private pulseStrength = 0;
  private wasConverging = false;
  private lastSweepShockwaveMs = 0;

  triggerPulse(strength = 1.0): void {
    this.pulseRadius = 0.15;
    this.pulseStrength = strength;
  }

  apply(
    field: ParticleField,
    force: HandForceState,
    dt: number,
    isReducedMotion: boolean,
    ignitionActive: boolean,
    onShockwave?: (x: number, y: number, colorHex: number, maxRadius: number) => void,
    onSweep?: (intensity: number) => void,
  ): void {
    if (ignitionActive) return;

    const safeDt = Math.min(dt, 0.05);
    const motionScale = isReducedMotion ? 0.25 : 1.0;
    const isConverging =
      force.active &&
      (force.gesture === 'PINCH_CONVERGE' || force.gesture === 'FIST_CONVERGE');

    if (isConverging && !this.wasConverging) {
      this.triggerPulse(0.75);
      onShockwave?.(0, 0, 0xfcd34d, 5.4);
    }
    this.wasConverging = isConverging;

    if (force.active && !isConverging) {
      const speed = Math.hypot(force.velocity.x, force.velocity.y);
      const nowMs = performance.now();
      if (speed > 7.5 && nowMs - this.lastSweepShockwaveMs > 520) {
        this.lastSweepShockwaveMs = nowMs;
        onShockwave?.(force.primaryPoint.x, force.primaryPoint.y, 0x5eead4, 3.6);
        onSweep?.(Math.min(1, speed / 15));
      }
    }

    // Drive convergence & spatial depth scale
    if (isConverging) {
      field.setConvergence(0.95);
      field.setSpringMultiplier(1.85);
    } else if (force.active && force.gesture === 'OPEN_PALM') {
      field.setConvergence(0.28);
      field.setSpringMultiplier(0.95);
    } else {
      field.setConvergence(0.56);
      field.setSpringMultiplier(1.0);
    }

    if (force.active && force.gesture === 'TWO_HAND_SPREAD' && force.secondaryPoint) {
      field.setScaleZoom(0.78 + force.spreadDistance * 0.62);
      const midX = (force.primaryPoint.x + force.secondaryPoint.x) * 0.5;
      const midY = (force.primaryPoint.y + force.secondaryPoint.y) * 0.5;
      field.setSceneTilt(
        Math.max(-0.24, Math.min(0.24, -midY * 0.06)),
        Math.max(-0.24, Math.min(0.24, midX * 0.05)),
      );
    } else {
      field.setScaleZoom(1.0);
      field.setSceneTilt(0, 0);
    }

    // Advance expanding harmonic pulse ring
    if (this.pulseRadius >= 0) {
      this.pulseRadius += safeDt * 11.5;
      this.pulseStrength *= Math.pow(0.28, safeDt);
      if (this.pulseRadius > 14 || this.pulseStrength < 0.04) {
        this.pulseRadius = -1;
      }
    }

    const positions = field.positions;
    const velocities = field.velocities;
    const targets = field.targets;
    const energies = field.energies;
    const count = field.getActiveDrawCount();

    const p1 = force.primaryPoint;
    const p2 = force.secondaryPoint;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const px = positions[i3];
      const py = positions[i3 + 1];
      const pz = positions[i3 + 2];

      // 1. Harmonic Convergence: outer halo dust spirals inward around the countdown core
      if (isConverging && i >= DIGIT_PARTICLE_COUNT) {
        const tx = targets[i3] * 0.64;
        const ty = targets[i3 + 1] * 0.64;
        const tz = targets[i3 + 2] * 0.5;
        const dx = tx - px;
        const dy = ty - py;
        const dz = tz - pz;
        const dist = Math.hypot(dx, dy) + 0.001;

        // Curved spiral inward + pull together
        const pull = 12.0 * safeDt * motionScale;
        const swirl = (3.4 / (1.0 + dist * 0.35)) * safeDt * motionScale;
        velocities[i3] += dx * pull - dy * swirl;
        velocities[i3 + 1] += dy * pull + dx * swirl;
        velocities[i3 + 2] += dz * pull;
        energies[i] = Math.min(1.0, energies[i] + 0.45 * safeDt);
      }

      // 2. Hand / Pointer Forces
      if (force.active && !isConverging) {
        this.applyFocalForce(
          p1,
          force.gesture,
          force.velocity,
          px,
          py,
          pz,
          velocities,
          energies,
          i,
          i3,
          safeDt,
          motionScale,
        );

        if (p2) {
          this.applyFocalForce(
            p2,
            force.gesture,
            force.velocity,
            px,
            py,
            pz,
            velocities,
            energies,
            i,
            i3,
            safeDt,
            motionScale,
          );
        }
      }

      // 3. Expanding Harmonic Pulse Ring
      if (this.pulseRadius >= 0) {
        const r = Math.hypot(px, py);
        const band = Math.abs(r - this.pulseRadius);
        if (band < 0.75 && r > 0.01) {
          const factor = (1 - band / 0.75) * this.pulseStrength * 8.5 * safeDt * motionScale;
          velocities[i3] += (px / r) * factor;
          velocities[i3 + 1] += (py / r) * factor;
          energies[i] = Math.min(1.0, energies[i] + (1 - band / 0.75) * 0.45);
        }
      }
    }
  }

  private applyFocalForce(
    focal: Point3D,
    gesture: HandForceState['gesture'],
    velocity: { x: number; y: number },
    px: number,
    py: number,
    pz: number,
    velocities: Float32Array,
    energies: Float32Array,
    i: number,
    i3: number,
    dt: number,
    motionScale: number,
  ): void {
    const dx = px - focal.x;
    const dy = py - focal.y;
    const dz = pz - focal.z;
    const distSq = dx * dx + dy * dy + dz * dz * 0.35;

    if (gesture === 'INDEX_TRACE') {
      const radiusSq = 4.0;
      if (distSq < radiusSq) {
        const falloff = 1 - distSq / radiusSq;
        const dist = Math.sqrt(distSq) + 0.001;
        // Swirl + gentle drag wake behind fingertip
        const swirl = falloff * 14.0 * dt * motionScale;
        velocities[i3] += (-dy / dist) * swirl + velocity.x * falloff * 0.14 * dt;
        velocities[i3 + 1] += (dx / dist) * swirl + velocity.y * falloff * 0.14 * dt;
        velocities[i3 + 2] += falloff * 2.4 * dt * motionScale;
        energies[i] = Math.min(1.0, energies[i] + falloff * 0.55);
      }
      return;
    }

    // OPEN_PALM / TWO_HAND_SPREAD radial magnetic repulsion dome
    const radiusSq = 5.6;
    if (distSq < radiusSq) {
      const falloff = 1 - distSq / radiusSq;
      const dist = Math.sqrt(distSq) + 0.05;
      const repel = falloff * falloff * 26.0 * dt * motionScale;
      const swirl = falloff * 6.5 * dt * motionScale;

      velocities[i3] += ((dx / dist) * repel - (dy / dist) * swirl) + velocity.x * falloff * 0.08 * dt;
      velocities[i3 + 1] += ((dy / dist) * repel + (dx / dist) * swirl) + velocity.y * falloff * 0.08 * dt;
      velocities[i3 + 2] += (dz / dist) * repel * 0.45;
      energies[i] = Math.min(1.0, energies[i] + falloff * 0.35);
    }
  }
}
