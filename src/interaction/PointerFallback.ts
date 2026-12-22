import type { HandForceState } from '../vision/GestureClassifier.ts';
import type { Point3D } from '../vision/OneEuroFilter.ts';

/**
 * Provides identical magnetic-wake and click-hold convergence physics
 * when the webcam is off or no hands are in frame.
 */
export class PointerFallback {
  private readonly canvas: HTMLCanvasElement;
  private normX = 0;
  private normY = 0;
  private prevWorldX = 0;
  private prevWorldY = 0;
  private isDown = false;
  private isInside = false;
  private lastMoveMs = 0;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.canvas.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.canvas.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    window.addEventListener('pointerup', this.onPointerUp, { passive: true });
    window.addEventListener('pointercancel', this.onPointerUp, { passive: true });
    this.canvas.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
  }

  private onPointerMove = (event: PointerEvent): void => {
    this.isInside = true;
    this.normX = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.normY = -((event.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    this.lastMoveMs = performance.now();
  };

  private onPointerDown = (event: PointerEvent): void => {
    this.isInside = true;
    this.isDown = true;
    this.normX = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.normY = -((event.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    this.lastMoveMs = performance.now();
  };

  private onPointerUp = (): void => {
    this.isDown = false;
  };

  private onPointerLeave = (): void => {
    this.isInside = false;
    this.isDown = false;
  };

  getNormalizedCoords(): { x: number; y: number } {
    return { x: this.normX, y: this.normY };
  }

  sampleForce(worldWidth: number, worldHeight: number, nowMs: number): HandForceState {
    const wx = this.normX * (worldWidth * 0.5);
    const wy = this.normY * (worldHeight * 0.5);
    const primaryPoint: Point3D = { x: wx, y: wy, z: 0 };

    const vx = (wx - this.prevWorldX) * 24;
    const vy = (wy - this.prevWorldY) * 24;
    this.prevWorldX = wx;
    this.prevWorldY = wy;

    const recentlyActive = this.isDown || (this.isInside && nowMs - this.lastMoveMs < 1800);

    if (!recentlyActive) {
      return {
        active: false,
        source: 'POINTER',
        handsCount: 0,
        gesture: 'NONE',
        primaryPoint,
        secondaryPoint: null,
        velocity: { x: 0, y: 0 },
        pinchStrength: 0,
        spreadDistance: 0,
      };
    }

    if (this.isDown) {
      return {
        active: true,
        source: 'POINTER',
        handsCount: 1,
        gesture: 'PINCH_CONVERGE',
        primaryPoint,
        secondaryPoint: null,
        velocity: { x: vx, y: vy },
        pinchStrength: 1.0,
        spreadDistance: 0,
      };
    }

    const speed = Math.hypot(vx, vy);
    return {
      active: true,
      source: 'POINTER',
      handsCount: 1,
      gesture: speed > 4.2 ? 'INDEX_TRACE' : 'OPEN_PALM',
      primaryPoint,
      secondaryPoint: null,
      velocity: { x: vx, y: vy },
      pinchStrength: 0,
      spreadDistance: 0,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
  }
}
