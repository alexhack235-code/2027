import type { Point3D } from './OneEuroFilter.ts';

export type GestureKind =
  | 'NONE'
  | 'OPEN_PALM'
  | 'INDEX_TRACE'
  | 'PINCH_CONVERGE'
  | 'FIST_CONVERGE'
  | 'TWO_HAND_SPREAD';

export interface HandForceState {
  active: boolean;
  source: 'HAND' | 'POINTER' | 'GYRO';
  handsCount: number;
  gesture: GestureKind;
  /** Primary focal point in world coordinates */
  primaryPoint: Point3D;
  /** Secondary hand point when 2 hands are detected */
  secondaryPoint: Point3D | null;
  /** Smoothed velocity in world units/sec */
  velocity: { x: number; y: number };
  /** 0..1 strength of convergence pull */
  pinchStrength: number;
  /** 0..1 normalized span between two hands */
  spreadDistance: number;
}

function dist2D(a: Point3D, b: Point3D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function isFingerExtended(
  landmarks: readonly Point3D[],
  tipIdx: number,
  pipIdx: number,
  palmScale: number,
): boolean {
  const wrist = landmarks[0];
  const tipDist = dist2D(wrist, landmarks[tipIdx]);
  const pipDist = dist2D(wrist, landmarks[pipIdx]);
  return tipDist > pipDist + palmScale * 0.14;
}

function classifySingleHand(landmarks: readonly Point3D[]): {
  gesture: GestureKind;
  pinchStrength: number;
  focalNorm: Point3D;
} {
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const palmScale = Math.max(0.05, dist2D(wrist, middleMcp));

  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];

  const pinchDist = dist2D(thumbTip, indexTip) / palmScale;
  const pinchStrength = Math.max(0, Math.min(1, 1 - (pinchDist - 0.24) / 0.36));

  const indexOpen = isFingerExtended(landmarks, 8, 6, palmScale);
  const middleOpen = isFingerExtended(landmarks, 12, 10, palmScale);
  const ringOpen = isFingerExtended(landmarks, 16, 14, palmScale);
  const pinkyOpen = isFingerExtended(landmarks, 20, 18, palmScale);
  const openCount =
    Number(indexOpen) + Number(middleOpen) + Number(ringOpen) + Number(pinkyOpen);

  // Palm center approximation (between wrist and middle MCP)
  const palmCenter: Point3D = {
    x: (wrist.x + middleMcp.x) * 0.5,
    y: (wrist.y + middleMcp.y) * 0.5,
    z: (wrist.z + middleMcp.z) * 0.5,
  };

  if (pinchDist < 0.34) {
    return {
      gesture: 'PINCH_CONVERGE',
      pinchStrength: Math.max(0.7, pinchStrength),
      focalNorm: {
        x: (thumbTip.x + indexTip.x) * 0.5,
        y: (thumbTip.y + indexTip.y) * 0.5,
        z: (thumbTip.z + indexTip.z) * 0.5,
      },
    };
  }

  if (openCount === 0) {
    return {
      gesture: 'FIST_CONVERGE',
      pinchStrength: 0.95,
      focalNorm: palmCenter,
    };
  }

  if (indexOpen && !middleOpen && !ringOpen && !pinkyOpen) {
    return {
      gesture: 'INDEX_TRACE',
      pinchStrength: 0.0,
      focalNorm: indexTip,
    };
  }

  return {
    gesture: 'OPEN_PALM',
    pinchStrength: pinchStrength * 0.25,
    focalNorm: palmCenter,
  };
}

/**
 * Converts smoothed normalized MediaPipe landmarks into mirrored, hysteresis-stabilized
 * world-space HandForceState telemetry.
 */
export class GestureClassifier {
  private stableGesture: GestureKind = 'NONE';
  private pendingGesture: GestureKind = 'NONE';
  private pendingSinceMs = 0;
  private prevPrimary: Point3D = { x: 0, y: 0, z: 0 };
  private prevTimestampMs = 0;

  classify(
    hands: readonly (readonly Point3D[])[],
    worldWidth: number,
    worldHeight: number,
    nowMs: number,
  ): HandForceState {
    if (hands.length === 0) {
      this.stableGesture = 'NONE';
      this.pendingGesture = 'NONE';
      return {
        active: false,
        source: 'HAND',
        handsCount: 0,
        gesture: 'NONE',
        primaryPoint: { x: 0, y: 0, z: 0 },
        secondaryPoint: null,
        velocity: { x: 0, y: 0 },
        pinchStrength: 0,
        spreadDistance: 0,
      };
    }

    const first = classifySingleHand(hands[0]);
    let rawGesture = first.gesture;
    let pinchStrength = first.pinchStrength;
    let spreadDistance = 0;

    // Mirror X (1 - x) so moving hand right moves particles right naturally
    const toWorld = (norm: Point3D): Point3D => ({
      x: (0.5 - norm.x) * worldWidth * 0.95,
      y: (0.5 - norm.y) * worldHeight * 0.95,
      z: -norm.z * 2.2,
    });

    const primaryPoint = toWorld(first.focalNorm);
    let secondaryPoint: Point3D | null = null;

    if (hands.length >= 2) {
      const second = classifySingleHand(hands[1]);
      secondaryPoint = toWorld(second.focalNorm);

      const handSpan = Math.hypot(
        first.focalNorm.x - second.focalNorm.x,
        first.focalNorm.y - second.focalNorm.y,
      );
      spreadDistance = Math.max(0, Math.min(1, (handSpan - 0.12) / 0.62));

      if (handSpan < 0.22 || first.gesture === 'FIST_CONVERGE' || second.gesture === 'FIST_CONVERGE') {
        // Two hands brought close together ("all come together")
        rawGesture = 'PINCH_CONVERGE';
        pinchStrength = 1.0;
      } else if (first.gesture === 'OPEN_PALM' && second.gesture === 'OPEN_PALM') {
        rawGesture = 'TWO_HAND_SPREAD';
        pinchStrength = Math.max(first.pinchStrength, second.pinchStrength);
      }
    }

    // 85ms hysteresis prevents single-frame gesture flicker
    if (rawGesture !== this.stableGesture) {
      if (rawGesture !== this.pendingGesture) {
        this.pendingGesture = rawGesture;
        this.pendingSinceMs = nowMs;
      } else if (nowMs - this.pendingSinceMs >= 85 || this.stableGesture === 'NONE') {
        this.stableGesture = rawGesture;
      }
    } else {
      this.pendingGesture = rawGesture;
    }

    const dtSec = this.prevTimestampMs > 0 ? Math.max(0.008, (nowMs - this.prevTimestampMs) / 1000) : 0.016;
    const vx = (primaryPoint.x - this.prevPrimary.x) / dtSec;
    const vy = (primaryPoint.y - this.prevPrimary.y) / dtSec;

    this.prevPrimary = { ...primaryPoint };
    this.prevTimestampMs = nowMs;

    return {
      active: true,
      source: 'HAND',
      handsCount: hands.length,
      gesture: this.stableGesture,
      primaryPoint,
      secondaryPoint,
      velocity: {
        x: Math.max(-18, Math.min(18, vx)),
        y: Math.max(-18, Math.min(18, vy)),
      },
      pinchStrength,
      spreadDistance,
    };
  }

  reset(): void {
    this.stableGesture = 'NONE';
    this.pendingGesture = 'NONE';
    this.prevTimestampMs = 0;
  }
}
