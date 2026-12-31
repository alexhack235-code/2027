export interface QualityTier {
  drawCount: number;
  pixelRatioCap: number;
}

const QUALITY_TIERS: readonly QualityTier[] = [
  { drawCount: 26_000, pixelRatioCap: 2.0 },
  { drawCount: 20_500, pixelRatioCap: 1.5 },
  { drawCount: 17_000, pixelRatioCap: 1.25 },
] as const;

/**
 * Allocation-free rolling FPS monitor that steps down halo particle count and DPR cap
 * if sustained FPS drops below 45 fps, keeping countdown digits intact at 60 FPS.
 */
export class AdaptiveQuality {
  private tierIndex = 0;
  private lowFpsDuration = 0;
  private highFpsDuration = 0;
  private cooldownRemaining = 0;

  private readonly sampleWindow = new Float32Array(45);
  private sampleIndex = 0;
  private sampleCount = 0;
  private rollingSum = 0;

  constructor(initialTier = 0) {
    this.tierIndex = Math.max(0, Math.min(QUALITY_TIERS.length - 1, initialTier));
  }

  getCurrentTier(): QualityTier {
    return QUALITY_TIERS[this.tierIndex];
  }

  /**
   * Records frame delta (`dt` in seconds) and returns a new QualityTier when
   * an automatic step-down or recovery step-up occurs.
   */
  recordFrame(dt: number, paused: boolean): QualityTier | null {
    if (paused || dt <= 0 || dt > 0.25) return null;

    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
    }

    if (this.sampleCount === this.sampleWindow.length) {
      this.rollingSum -= this.sampleWindow[this.sampleIndex];
    } else {
      this.sampleCount++;
    }

    this.sampleWindow[this.sampleIndex] = dt;
    this.rollingSum += dt;
    this.sampleIndex = (this.sampleIndex + 1) % this.sampleWindow.length;

    if (this.sampleCount < 30) return null;

    const avgDt = this.rollingSum / this.sampleCount;
    const fps = 1 / Math.max(0.001, avgDt);

    if (fps < 45) {
      this.lowFpsDuration += dt;
      this.highFpsDuration = 0;
      if (
        this.lowFpsDuration >= 2.0 &&
        this.cooldownRemaining <= 0 &&
        this.tierIndex < QUALITY_TIERS.length - 1
      ) {
        this.tierIndex++;
        this.lowFpsDuration = 0;
        this.cooldownRemaining = 5.0;
        return QUALITY_TIERS[this.tierIndex];
      }
    } else if (fps >= 56) {
      this.highFpsDuration += dt;
      this.lowFpsDuration = 0;
      if (
        this.highFpsDuration >= 5.0 &&
        this.cooldownRemaining <= 0 &&
        this.tierIndex > 0
      ) {
        this.tierIndex--;
        this.highFpsDuration = 0;
        this.cooldownRemaining = 5.0;
        return QUALITY_TIERS[this.tierIndex];
      }
    } else {
      this.lowFpsDuration = Math.max(0, this.lowFpsDuration - dt * 0.5);
      this.highFpsDuration = 0;
    }

    return null;
  }

  resetWindow(): void {
    this.sampleCount = 0;
    this.sampleIndex = 0;
    this.rollingSum = 0;
    this.lowFpsDuration = 0;
    this.highFpsDuration = 0;
  }
}
