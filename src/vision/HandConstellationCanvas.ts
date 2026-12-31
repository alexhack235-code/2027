import type { GestureKind } from './GestureClassifier.ts';
import type { Point3D } from './OneEuroFilter.ts';

/** Standard 21-landmark MediaPipe hand bone topology (inlined to avoid bundling MediaPipe on boot). */
const HAND_BONE_CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [5, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [9, 13], [13, 14], [14, 15], [15, 16],// Ring
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20], // Palm & Pinky
] as const;

/**
 * Minimalist 160x100px hairline skeleton visualizer rendered when camera is active.
 * Never displays raw webcam footage—only crisp spatial bone vectors.
 */
export class HandConstellationCanvas {
  readonly element: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly width = 160;
  private readonly height = 100;

  constructor() {
    this.element = document.createElement('canvas');
    this.element.className = 'hand-constellation';
    this.element.setAttribute('aria-hidden', 'true');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.element.width = this.width * dpr;
    this.element.height = this.height * dpr;

    const ctx = this.element.getContext('2d');
    if (!ctx) {
      throw new Error('[CHRONOS] Failed to create 2D context for HandConstellationCanvas.');
    }
    ctx.scale(dpr, dpr);
    this.ctx = ctx;
  }

  render(hands: readonly (readonly Point3D[])[], gesture: GestureKind): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    if (hands.length === 0) {
      ctx.fillStyle = 'rgba(216, 226, 245, 0.42)';
      ctx.font = '500 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('AWAITING HAND', this.width / 2, this.height / 2 + 3);
      return;
    }

    const isConverging = gesture === 'PINCH_CONVERGE' || gesture === 'FIST_CONVERGE';
    const boneColor = isConverging ? 'rgba(252, 211, 77, 0.68)' : 'rgba(94, 234, 212, 0.58)';
    const jointColor = isConverging ? '#FDE68A' : '#7DD3FC';

    ctx.lineWidth = 1.1;
    ctx.strokeStyle = boneColor;

    for (const landmarks of hands) {
      ctx.beginPath();
      for (const [startIdx, endIdx] of HAND_BONE_CONNECTIONS) {
        const a = landmarks[startIdx];
        const b = landmarks[endIdx];
        if (!a || !b) continue;
        // Mirror X to match screen space
        ctx.moveTo((1 - a.x) * this.width, a.y * this.height);
        ctx.lineTo((1 - b.x) * this.width, b.y * this.height);
      }
      ctx.stroke();

      ctx.fillStyle = jointColor;
      for (let i = 0; i < landmarks.length; i++) {
        const pt = landmarks[i];
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.beginPath();
        ctx.arc((1 - pt.x) * this.width, pt.y * this.height, isTip ? 2.1 : 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
