/**
 * Adaptive 1€ (One-Euro) low-pass filter for real-time hand landmark stabilization.
 * Eliminates micro-jitter at rest while preserving zero-lag responsiveness on fast sweeps.
 */
class LowPassFilter {
  private initialized = false;
  private prevRaw = 0;
  private prevFiltered = 0;

  filter(value: number, alpha: number): number {
    if (!this.initialized) {
      this.initialized = true;
      this.prevRaw = value;
      this.prevFiltered = value;
      return value;
    }
    const filtered = alpha * value + (1 - alpha) * this.prevFiltered;
    this.prevRaw = value;
    this.prevFiltered = filtered;
    return filtered;
  }

  lastRaw(): number {
    return this.prevRaw;
  }

  hasValue(): boolean {
    return this.initialized;
  }

  reset(): void {
    this.initialized = false;
    this.prevRaw = 0;
    this.prevFiltered = 0;
  }
}

function smoothingFactor(te: number, cutoff: number): number {
  const r = 2 * Math.PI * cutoff * te;
  return r / (r + 1);
}

export class OneEuroFilter1D {
  private readonly xFilter = new LowPassFilter();
  private readonly dxFilter = new LowPassFilter();
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;
  private lastTimestamp = -1;

  constructor(minCutoff = 1.25, beta = 0.045, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  filter(value: number, timestampSec: number): number {
    if (this.lastTimestamp < 0) {
      this.lastTimestamp = timestampSec;
      this.dxFilter.filter(0, 1);
      return this.xFilter.filter(value, 1);
    }

    const te = Math.max(1e-4, timestampSec - this.lastTimestamp);
    this.lastTimestamp = timestampSec;

    const dx = this.xFilter.hasValue() ? (value - this.xFilter.lastRaw()) / te : 0;
    const edx = this.dxFilter.filter(dx, smoothingFactor(te, this.dCutoff));
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);

    return this.xFilter.filter(value, smoothingFactor(te, cutoff));
  }

  reset(): void {
    this.xFilter.reset();
    this.dxFilter.reset();
    this.lastTimestamp = -1;
  }
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export class OneEuroFilter3D {
  private readonly fx: OneEuroFilter1D;
  private readonly fy: OneEuroFilter1D;
  private readonly fz: OneEuroFilter1D;

  constructor(minCutoff = 1.25, beta = 0.045, dCutoff = 1.0) {
    this.fx = new OneEuroFilter1D(minCutoff, beta, dCutoff);
    this.fy = new OneEuroFilter1D(minCutoff, beta, dCutoff);
    this.fz = new OneEuroFilter1D(minCutoff, beta, dCutoff);
  }

  filter(point: Point3D, timestampSec: number, out: Point3D): void {
    out.x = this.fx.filter(point.x, timestampSec);
    out.y = this.fy.filter(point.y, timestampSec);
    out.z = this.fz.filter(point.z, timestampSec);
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
    this.fz.reset();
  }
}
