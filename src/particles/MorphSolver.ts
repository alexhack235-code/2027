import { DIGIT_PARTICLE_COUNT, HALO_PARTICLE_COUNT } from './ParticleField.ts';

/**
 * Gently orbits the outer halo ring targets over time so the surrounding
 * cosmic dust feels continuously alive around the crisp countdown digits.
 */
export class MorphSolver {
  private readonly baseHaloPositions: Float32Array;
  private initialized = false;

  constructor(haloCount: number = HALO_PARTICLE_COUNT) {
    this.baseHaloPositions = new Float32Array(haloCount * 3);
  }

  captureHaloBase(targets: Float32Array): void {
    const start = DIGIT_PARTICLE_COUNT * 3;
    const len = this.baseHaloPositions.length;
    for (let i = 0; i < len; i++) {
      this.baseHaloPositions[i] = targets[start + i];
    }
    this.initialized = true;
  }

  updateOrbitalHalo(targets: Float32Array, elapsed: number, reducedMotion: boolean): void {
    if (!this.initialized || reducedMotion) return;

    const angularSpeed = 0.065;
    const angle = elapsed * angularSpeed;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    const start = DIGIT_PARTICLE_COUNT * 3;
    const ringEnd = Math.floor(HALO_PARTICLE_COUNT * 0.55) * 3;

    for (let i = 0; i < ringEnd; i += 3) {
      const bx = this.baseHaloPositions[i];
      const by = this.baseHaloPositions[i + 1];
      const bz = this.baseHaloPositions[i + 2];

      // Subtle Z-plane precession around the countdown
      targets[start + i] = bx * cosA - bz * sinA * 0.35;
      targets[start + i + 1] = by;
      targets[start + i + 2] = bx * sinA * 0.35 + bz * cosA;
    }
  }
}
