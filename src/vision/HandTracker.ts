import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { GestureClassifier, type HandForceState } from './GestureClassifier.ts';
import { OneEuroFilter3D, type Point3D } from './OneEuroFilter.ts';

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const HAND_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const LANDMARK_COUNT = 21;
const MAX_HANDS = 2;

export type HandTrackerStatus = 'IDLE' | 'INITIALIZING' | 'ACTIVE' | 'ERROR';

/**
 * Privacy-first on-device MediaPipe HandLandmarker wrapper.
 * Never requests camera access on load—only when explicitly enabled by the user.
 */
export class HandTracker {
  private handLandmarker: HandLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private status: HandTrackerStatus = 'IDLE';
  private lastVideoTime = -1;
  private paused = false;

  private readonly classifier = new GestureClassifier();
  private readonly filters: OneEuroFilter3D[][];
  private readonly smoothedHands: Point3D[][];
  private latestLandmarks: Point3D[][] = [];

  constructor() {
    this.filters = Array.from({ length: MAX_HANDS }, () =>
      Array.from({ length: LANDMARK_COUNT }, () => new OneEuroFilter3D(1.3, 0.045, 1.0)),
    );
    this.smoothedHands = Array.from({ length: MAX_HANDS }, () =>
      Array.from({ length: LANDMARK_COUNT }, () => ({ x: 0, y: 0, z: 0 })),
    );
  }

  getStatus(): HandTrackerStatus {
    return this.status;
  }

  isActive(): boolean {
    return this.status === 'ACTIVE';
  }

  getLatestSmoothedLandmarks(): readonly (readonly Point3D[])[] {
    return this.latestLandmarks;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  async enable(): Promise<void> {
    if (this.status === 'ACTIVE' || this.status === 'INITIALIZING') return;

    if (!navigator.mediaDevices?.getUserMedia) {
      this.status = 'ERROR';
      throw new Error('Camera access is not supported in this browser.');
    }

    this.status = 'INITIALIZING';

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 60 },
        },
        audio: false,
      });

      const video = document.createElement('video');
      video.playsInline = true;
      video.muted = true;
      video.autoplay = true;
      video.srcObject = this.stream;
      await video.play();
      this.video = video;

      if (!this.handLandmarker) {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
        this.handLandmarker = await this.createLandmarkerWithFallback(vision);
      }

      this.lastVideoTime = -1;
      this.status = 'ACTIVE';
    } catch (error) {
      this.stopStream();
      this.status = 'ERROR';
      throw error;
    }
  }

  private async createLandmarkerWithFallback(
    vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
  ): Promise<HandLandmarker> {
    try {
      return await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: HAND_LANDMARKER_MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: MAX_HANDS,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    } catch {
      return HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: HAND_LANDMARKER_MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: MAX_HANDS,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    }
  }

  /**
   * Samples the latest video frame (only when currentTime advances) and returns
   * stabilized hand force telemetry for the particle simulation.
   */
  sampleForce(worldWidth: number, worldHeight: number, nowMs: number): HandForceState | null {
    if (this.status !== 'ACTIVE' || this.paused || !this.video || !this.handLandmarker) {
      return null;
    }

    if (this.video.readyState < 2 || this.video.videoWidth === 0 || this.video.videoHeight === 0) {
      return null;
    }

    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      try {
        const result = this.handLandmarker.detectForVideo(this.video, nowMs);
        const rawHands = result.landmarks;
        const timestampSec = nowMs / 1000;

        const activeHands: Point3D[][] = [];
        const count = Math.min(MAX_HANDS, rawHands.length);

        for (let h = 0; h < count; h++) {
          const raw = rawHands[h];
          const smoothed = this.smoothedHands[h];
          const handFilters = this.filters[h];
          for (let i = 0; i < LANDMARK_COUNT; i++) {
            handFilters[i].filter(raw[i], timestampSec, smoothed[i]);
          }
          activeHands.push(smoothed);
        }

        // Reset filters for hands no longer in frame
        for (let h = count; h < MAX_HANDS; h++) {
          for (let i = 0; i < LANDMARK_COUNT; i++) {
            this.filters[h][i].reset();
          }
        }

        this.latestLandmarks = activeHands;
      } catch {
        // Recover gracefully if GPU delegate hiccups or stream ends unexpectedly
        this.latestLandmarks = [];
        return null;
      }
    }

    if (this.latestLandmarks.length === 0) {
      this.classifier.reset();
      return null;
    }

    return this.classifier.classify(this.latestLandmarks, worldWidth, worldHeight, nowMs);
  }

  disable(): void {
    this.stopStream();
    this.latestLandmarks = [];
    this.classifier.reset();
    for (let h = 0; h < MAX_HANDS; h++) {
      for (let i = 0; i < LANDMARK_COUNT; i++) {
        this.filters[h][i].reset();
      }
    }
    this.status = 'IDLE';
  }

  private stopStream(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
      this.video = null;
    }
    this.lastVideoTime = -1;
  }

  dispose(): void {
    this.disable();
    if (this.handLandmarker) {
      this.handLandmarker.close();
      this.handLandmarker = null;
    }
  }
}
