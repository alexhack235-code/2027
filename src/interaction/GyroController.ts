import type { HandForceState } from '../vision/GestureClassifier.ts';
import type { Point3D } from '../vision/OneEuroFilter.ts';

export type GyroStatus = 'UNSUPPORTED' | 'IDLE' | 'ACTIVE' | 'DENIED';

interface DeviceOrientationPermissionCapable {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * Spatial gyroscope controller for Android & mobile devices using DeviceOrientationEvent.
 * Auto-calibrates resting tilt and converts smooth phone motion into particle forces.
 */
export class GyroController {
  private status: GyroStatus = 'UNSUPPORTED';
  private baseBeta: number | null = null;
  private baseGamma: number | null = null;
  private normX = 0;
  private normY = 0;
  private prevWorldX = 0;
  private prevWorldY = 0;
  private hasReading = false;
  private listening = false;
  private disposed = false;

  constructor() {
    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      this.status = 'IDLE';
    }
  }

  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
  }

  static requiresExplicitPermission(): boolean {
    if (!GyroController.isSupported()) return false;
    const devEvent = DeviceOrientationEvent as unknown as DeviceOrientationPermissionCapable;
    return typeof devEvent.requestPermission === 'function';
  }

  static isLikelyMobile(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    );
  }

  getStatus(): GyroStatus {
    return this.status;
  }

  isActive(): boolean {
    return this.status === 'ACTIVE';
  }

  hasLiveReading(): boolean {
    return this.hasReading;
  }

  recalibrate(): void {
    this.baseBeta = null;
    this.baseGamma = null;
  }

  async enable(): Promise<void> {
    if (this.disposed || this.status === 'UNSUPPORTED') {
      throw new Error('Gyroscope sensors are unavailable on this device.');
    }

    const devEvent = DeviceOrientationEvent as unknown as DeviceOrientationPermissionCapable;
    if (typeof devEvent.requestPermission === 'function') {
      const result = await devEvent.requestPermission();
      if (result !== 'granted') {
        this.status = 'DENIED';
        throw new Error('Motion sensor permission was denied.');
      }
    }

    if (!this.listening) {
      window.addEventListener('deviceorientation', this.onOrientation, { passive: true });
      this.listening = true;
    }

    this.recalibrate();
    this.status = 'ACTIVE';
  }

  disable(): void {
    if (this.listening) {
      window.removeEventListener('deviceorientation', this.onOrientation);
      this.listening = false;
    }
    this.hasReading = false;
    this.normX = 0;
    this.normY = 0;
    if (this.status === 'ACTIVE') {
      this.status = 'IDLE';
    }
  }

  private onOrientation = (event: DeviceOrientationEvent): void => {
    if (event.beta === null || event.gamma === null) return;

    if (this.baseBeta === null || this.baseGamma === null) {
      this.baseBeta = event.beta;
      this.baseGamma = event.gamma;
    }

    // Clamp relative tilt to ±32 degrees for comfortable wrist ergonomics
    const relGamma = Math.max(-32, Math.min(32, event.gamma - this.baseGamma));
    const relBeta = Math.max(-32, Math.min(32, event.beta - this.baseBeta));

    const targetX = relGamma / 32;
    const targetY = -relBeta / 32;

    // Smooth low-pass filter to prevent sensor jitter
    this.normX += (targetX - this.normX) * 0.18;
    this.normY += (targetY - this.normY) * 0.18;
    this.hasReading = true;
  };

  getNormalizedTilt(): { x: number; y: number } {
    return { x: this.normX, y: this.normY };
  }

  sampleForce(worldWidth: number, worldHeight: number): HandForceState | null {
    if (this.status !== 'ACTIVE' || !this.hasReading) {
      return null;
    }

    const wx = this.normX * (worldWidth * 0.42);
    const wy = this.normY * (worldHeight * 0.42);
    const primaryPoint: Point3D = { x: wx, y: wy, z: 0.1 };

    const vx = (wx - this.prevWorldX) * 20;
    const vy = (wy - this.prevWorldY) * 20;
    this.prevWorldX = wx;
    this.prevWorldY = wy;

    const tiltMagnitude = Math.hypot(this.normX, this.normY);
    const speed = Math.hypot(vx, vy);

    return {
      active: tiltMagnitude > 0.06 || speed > 0.4,
      source: 'GYRO',
      handsCount: 1,
      gesture: speed > 3.6 ? 'INDEX_TRACE' : 'OPEN_PALM',
      primaryPoint,
      secondaryPoint: null,
      velocity: {
        x: Math.max(-16, Math.min(16, vx)),
        y: Math.max(-16, Math.min(16, vy)),
      },
      pinchStrength: 0,
      spreadDistance: 0,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.disable();
  }
}
