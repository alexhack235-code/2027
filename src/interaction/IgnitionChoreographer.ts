import { DIGIT_PARTICLE_COUNT, HALO_PARTICLE_COUNT, type ParticleField } from '../particles/ParticleField.ts';
import type { TextTargetSampler } from '../particles/TextTargetSampler.ts';

export type IgnitionPhase = 'IDLE' | 'IMPLOSION' | 'ERUPTION' | 'CELEBRATION';

/**
 * Orchestrates the 3-phase T-0 ("2027-01-01 00:00:00") & Preview 2027 sequence:
 * 1. Gravitational implosion into a core singularity (0.0s - 1.2s)
 * 2. Volumetric shockwave eruption into the 3D '2027' sculpture (1.2s - 2.8s)
 * 3. Champagne-gold harmonic celebration (2.8s+)
 */
export class IgnitionChoreographer {
  private phase: IgnitionPhase = 'IDLE';
  private elapsedSec = 0;
  private monumentApplied = false;

  getPhase(): IgnitionPhase {
    return this.phase;
  }

  isRunning(): boolean {
    return this.phase !== 'IDLE';
  }

  isHoldingParticles(): boolean {
    return this.phase === 'IMPLOSION' || this.phase === 'ERUPTION';
  }

  start(): void {
    if (this.phase !== 'IDLE') return;
    this.phase = 'IMPLOSION';
    this.elapsedSec = 0;
    this.monumentApplied = false;
  }

  reset(): void {
    this.phase = 'IDLE';
    this.elapsedSec = 0;
    this.monumentApplied = false;
  }

  update(
    dt: number,
    field: ParticleField,
    sampler: TextTargetSampler,
    isReducedMotion: boolean,
  ): void {
    if (this.phase === 'IDLE') return;

    const safeDt = Math.min(dt, 0.05);
    this.elapsedSec += safeDt;

    const positions = field.positions;
    const velocities = field.velocities;
    const targets = field.targets;
    const energies = field.energies;
    const count = field.getActiveDrawCount();

    // Phase 1: Gravitational Singularity Implosion (0.0s - 1.2s)
    if (this.elapsedSec < 1.2) {
      this.phase = 'IMPLOSION';
      const t = this.elapsedSec / 1.2;
      field.setSpringMultiplier(0.05);
      field.setConvergence(0.15 + t * 0.75);
      field.setIgnition(t * 0.65);

      const motionScale = isReducedMotion ? 0.35 : 1.0;
      const pull = (10.0 + t * 18.0) * safeDt * motionScale;

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const px = positions[i3];
        const py = positions[i3 + 1];
        const pz = positions[i3 + 2];

        velocities[i3] += (-px * pull - py * 4.5 * safeDt * motionScale);
        velocities[i3 + 1] += (-py * pull + px * 4.5 * safeDt * motionScale);
        velocities[i3 + 2] += -pz * pull;
        energies[i] = Math.min(1.0, 0.35 + t * 0.65);
      }
      return;
    }

    // Phase 2: Volumetric Eruption & '2027' Monument Morph (1.2s - 2.8s)
    if (this.elapsedSec < 2.8) {
      this.phase = 'ERUPTION';
      if (!this.monumentApplied) {
        this.monumentApplied = true;
        const { width, height } = field.getWorldViewportBounds();
        sampler.applyYearMonumentTargets(targets, energies, width, height);
        sampler.applyOrbitalHaloTargets(
          targets,
          DIGIT_PARTICLE_COUNT,
          HALO_PARTICLE_COUNT,
          width,
          height,
        );

        if (!isReducedMotion) {
          // Outward radial shockwave burst before springs pull particles into "2027"
          for (let i = 0; i < count; i++) {
            const i3 = i * 3;
            const angle = (i * 2.3999632) % (Math.PI * 2);
            const burst = i < DIGIT_PARTICLE_COUNT ? 5.8 + (i % 7) * 0.55 : 10.5 + (i % 11) * 0.85;
            velocities[i3] += Math.cos(angle) * burst;
            velocities[i3 + 1] += Math.sin(angle) * burst * 0.72;
            velocities[i3 + 2] += ((i % 9) - 4) * 0.65;
            energies[i] = 1.0;
          }
        }
      }

      const eruptT = (this.elapsedSec - 1.2) / 1.6;
      field.setSpringMultiplier(0.25 + eruptT * 1.45);
      field.setConvergence(0.45 + eruptT * 0.5);
      field.setIgnition(0.85);
      return;
    }

    // Phase 3: Golden Harmonic Celebration (2.8s+)
    this.phase = 'CELEBRATION';
    field.setSpringMultiplier(1.15);
    field.setConvergence(0.82);
    field.setIgnition(0.85);
  }
}
