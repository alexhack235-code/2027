import * as THREE from 'three';
import type { HandForceState } from '../vision/GestureClassifier.ts';

const TRAIL_POINTS = 28;

/**
 * Interactive 3D aerospace AI drone companion ("CHRONOS BOT v2") featuring:
 * - Animated LED visor equalizer bars + expressive blinking eyes
 * - Orbiting shoulder emitter pods + banking flight physics
 * - Pre-allocated 28-point holographic flight trail
 * - Dual holographic hand-mirror nodes & energy tethers
 */
export class RobotCompanion {
  readonly group = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftEye: THREE.Mesh;
  private readonly rightEye: THREE.Mesh;
  private readonly eqBars: THREE.Mesh[] = [];
  private readonly haloRing: THREE.Mesh;
  private readonly leftWing: THREE.Mesh;
  private readonly rightWing: THREE.Mesh;
  private readonly leftPod: THREE.Mesh;
  private readonly rightPod: THREE.Mesh;

  private readonly trailPositions = new Float32Array(TRAIL_POINTS * 3);
  private readonly trailAttr: THREE.BufferAttribute;
  private readonly trailMat: THREE.PointsMaterial;

  private readonly primaryHandNode: THREE.Group;
  private readonly secondaryHandNode: THREE.Group;
  private readonly primaryRing: THREE.Mesh;
  private readonly secondaryRing: THREE.Mesh;
  private readonly tetherLine: THREE.Line;
  private readonly tetherPositions = new Float32Array(6);

  private readonly chassisMat: THREE.MeshBasicMaterial;
  private readonly accentMat: THREE.MeshBasicMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly eqMat: THREE.MeshBasicMaterial;
  private readonly tetherMat: THREE.LineBasicMaterial;

  private blinkTimer = 2.4;
  private posX = 3.8;
  private posY = 1.65;
  private posZ = 0.6;
  private prevX = 3.8;
  private celebrationSpin = 0;

  constructor() {
    this.chassisMat = new THREE.MeshBasicMaterial({
      color: 0x0c1424,
      transparent: true,
      opacity: 0.94,
    });

    this.accentMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      wireframe: true,
      transparent: true,
      opacity: 0.62,
    });

    this.eyeMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.96,
    });

    this.eqMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.88,
    });

    const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 2), this.chassisMat);
    const wireShell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.39, 1), this.accentMat);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.24, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x050912 }),
    );
    visor.position.set(0, 0.01, 0.29);

    const eyeGeo = new THREE.CapsuleGeometry(0.036, 0.052, 4, 8);
    this.leftEye = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.rightEye = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.leftEye.position.set(-0.1, 0.045, 0.365);
    this.rightEye.position.set(0.1, 0.045, 0.365);

    // 5-bar animated visor waveform equalizer
    const barGeo = new THREE.BoxGeometry(0.022, 0.05, 0.012);
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(barGeo, this.eqMat);
      bar.position.set((i - 2) * 0.048, -0.052, 0.368);
      this.eqBars.push(bar);
      this.headGroup.add(bar);
    }

    this.headGroup.add(coreMesh, wireShell, visor, this.leftEye, this.rightEye);

    this.haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.015, 8, 48),
      new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0.56,
      }),
    );
    this.haloRing.rotation.x = Math.PI * 0.38;

    const wingGeo = new THREE.ConeGeometry(0.11, 0.38, 4);
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.72,
    });
    this.leftWing = new THREE.Mesh(wingGeo, wingMat);
    this.leftWing.position.set(-0.54, -0.04, 0);
    this.leftWing.rotation.z = Math.PI * 0.62;

    this.rightWing = new THREE.Mesh(wingGeo, wingMat);
    this.rightWing.position.set(0.54, -0.04, 0);
    this.rightWing.rotation.z = -Math.PI * 0.62;

    // Orbiting shoulder emitter pods
    const podGeo = new THREE.OctahedronGeometry(0.085, 0);
    this.leftPod = new THREE.Mesh(podGeo, this.accentMat);
    this.rightPod = new THREE.Mesh(podGeo, this.accentMat);
    this.leftPod.position.set(-0.74, 0.24, 0.1);
    this.rightPod.position.set(0.74, 0.24, 0.1);

    this.bodyGroup.add(
      this.headGroup,
      this.haloRing,
      this.leftWing,
      this.rightWing,
      this.leftPod,
      this.rightPod,
    );
    this.bodyGroup.position.set(this.posX, this.posY, this.posZ);

    // Pre-allocated 28-point flight trail
    for (let i = 0; i < TRAIL_POINTS; i++) {
      this.trailPositions[i * 3] = this.posX;
      this.trailPositions[i * 3 + 1] = this.posY;
      this.trailPositions[i * 3 + 2] = this.posZ;
    }
    const trailGeo = new THREE.BufferGeometry();
    this.trailAttr = new THREE.BufferAttribute(this.trailPositions, 3);
    this.trailAttr.setUsage(THREE.DynamicDrawUsage);
    trailGeo.setAttribute('position', this.trailAttr);
    this.trailMat = new THREE.PointsMaterial({
      color: 0x5eead4,
      size: 0.085,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const trailPoints = new THREE.Points(trailGeo, this.trailMat);
    trailPoints.frustumCulled = false;

    this.primaryHandNode = this.createHandNode();
    this.secondaryHandNode = this.createHandNode();
    this.primaryRing = this.primaryHandNode.children[1] as THREE.Mesh;
    this.secondaryRing = this.secondaryHandNode.children[1] as THREE.Mesh;
    this.primaryHandNode.visible = false;
    this.secondaryHandNode.visible = false;

    const tetherGeo = new THREE.BufferGeometry();
    tetherGeo.setAttribute('position', new THREE.BufferAttribute(this.tetherPositions, 3));
    this.tetherMat = new THREE.LineBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.42,
    });
    this.tetherLine = new THREE.Line(tetherGeo, this.tetherMat);
    this.tetherLine.visible = false;
    this.tetherLine.frustumCulled = false;

    this.group.add(
      trailPoints,
      this.bodyGroup,
      this.primaryHandNode,
      this.secondaryHandNode,
      this.tetherLine,
    );
  }

  private createHandNode(): THREE.Group {
    const node = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        wireframe: true,
        transparent: true,
        opacity: 0.88,
      }),
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.012, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0.65,
      }),
    );
    node.add(core, ring);
    return node;
  }

  update(
    dt: number,
    elapsed: number,
    force: HandForceState,
    worldWidth: number,
    worldHeight: number,
    isIgnition: boolean,
    isReducedMotion: boolean,
    isPaused: boolean,
    escalation = 0,
  ): void {
    const safeDt = Math.min(dt, 0.05);
    if (isPaused) return;

    const motionScale = isReducedMotion ? 0.25 : 1.0;
    const isConverging =
      force.active &&
      (force.gesture === 'PINCH_CONVERGE' || force.gesture === 'FIST_CONVERGE');

    const isPortrait = worldWidth / worldHeight < 1.05;
    this.bodyGroup.scale.setScalar(isPortrait ? 0.76 : 1.0);
    let targetX = isPortrait ? Math.min(worldWidth * 0.23, 1.05) : Math.min(worldWidth * 0.36, 4.1);
    let targetY =
      (isPortrait ? Math.min(worldHeight * 0.29, 2.75) : Math.min(worldHeight * 0.26, 1.95)) +
      Math.sin(elapsed * 1.6) * 0.14 * motionScale;
    let targetZ = 0.55;

    if (isIgnition) {
      targetX = Math.sin(elapsed * 0.9) * 1.6 * motionScale;
      targetY = Math.min(worldHeight * 0.32, 2.2) + Math.sin(elapsed * 2.4) * 0.12 * motionScale;
      targetZ = 0.85;
      this.celebrationSpin = Math.min(Math.PI * 2, this.celebrationSpin + safeDt * 4.5);
    } else {
      this.celebrationSpin = 0;
      if (force.active) {
        if (isConverging) {
          targetX = 0;
          targetY = Math.min(worldHeight * 0.31, 2.05);
          targetZ = 0.9;
        } else {
          const offsetX = force.primaryPoint.x > 0 ? -1.15 : 1.15;
          targetX = Math.max(
            -worldWidth * 0.4,
            Math.min(worldWidth * 0.4, force.primaryPoint.x + offsetX),
          );
          targetY = Math.max(
            -worldHeight * 0.34,
            Math.min(worldHeight * 0.34, force.primaryPoint.y + 0.65),
          );
          targetZ = 0.7 + force.primaryPoint.z * 0.35;
        }
      }
    }

    const followLerp = Math.min(1, safeDt * 4.6);
    this.prevX = this.posX;
    this.posX += (targetX - this.posX) * followLerp;
    this.posY += (targetY - this.posY) * followLerp;
    this.posZ += (targetZ - this.posZ) * followLerp;
    this.bodyGroup.position.set(this.posX, this.posY, this.posZ);

    // Dynamic roll bank into flight direction
    const velX = (this.posX - this.prevX) / Math.max(0.004, safeDt);
    const desiredRoll = Math.max(-0.28, Math.min(0.28, -velX * 0.045 * motionScale));
    this.bodyGroup.rotation.z += (desiredRoll - this.bodyGroup.rotation.z) * Math.min(1, safeDt * 7.0);

    // Shift flight trail positions (ring-style backward shift, zero allocations)
    for (let i = TRAIL_POINTS - 1; i > 0; i--) {
      const dst = i * 3;
      const src = (i - 1) * 3;
      this.trailPositions[dst] = this.trailPositions[src];
      this.trailPositions[dst + 1] = this.trailPositions[src + 1];
      this.trailPositions[dst + 2] = this.trailPositions[src + 2] - 0.02;
    }
    this.trailPositions[0] = this.posX;
    this.trailPositions[1] = this.posY - 0.08;
    this.trailPositions[2] = this.posZ - 0.12;
    this.trailAttr.needsUpdate = true;

    // Look-at tracking
    const lookX = force.active ? force.primaryPoint.x - this.posX : -this.posX * 0.4;
    const lookY = force.active ? force.primaryPoint.y - this.posY : -this.posY * 0.4;
    const desiredYaw = Math.max(-0.65, Math.min(0.65, lookX * 0.25));
    const desiredPitch = Math.max(-0.42, Math.min(0.42, -lookY * 0.22));
    this.headGroup.rotation.y +=
      (desiredYaw + this.celebrationSpin - this.headGroup.rotation.y) * Math.min(1, safeDt * 6.5);
    this.headGroup.rotation.x += (desiredPitch - this.headGroup.rotation.x) * Math.min(1, safeDt * 6.5);

    // Orbiting shoulder pods & halo ring
    this.haloRing.rotation.z = elapsed * 0.95 * motionScale;
    this.leftPod.position.y = 0.24 + Math.sin(elapsed * 3.1) * 0.07 * motionScale;
    this.rightPod.position.y = 0.24 + Math.cos(elapsed * 3.1) * 0.07 * motionScale;
    this.leftPod.rotation.y = elapsed * 1.8 * motionScale;
    this.rightPod.rotation.y = -elapsed * 1.8 * motionScale;

    const wingFlare =
      isIgnition || force.gesture === 'OPEN_PALM' || force.gesture === 'TWO_HAND_SPREAD'
        ? 0.92
        : isConverging
          ? 0.42
          : 0.62;
    this.leftWing.rotation.z +=
      (Math.PI * wingFlare - this.leftWing.rotation.z) * Math.min(1, safeDt * 7.0);
    this.rightWing.rotation.z +=
      (-Math.PI * wingFlare - this.rightWing.rotation.z) * Math.min(1, safeDt * 7.0);

    // Color mood (gold on Ignition / Convergence / Final 10s escalation)
    const goldColor = 0xfcd34d;
    const cyanColor = 0x5eead4;
    const iceColor = 0x7dd3fc;
    const isGoldMood = isIgnition || isConverging || escalation > 0.55;
    this.eyeMat.color.setHex(isGoldMood ? goldColor : iceColor);
    this.accentMat.color.setHex(isGoldMood ? goldColor : cyanColor);
    this.eqMat.color.setHex(isGoldMood ? goldColor : cyanColor);
    this.tetherMat.color.setHex(isGoldMood ? goldColor : cyanColor);
    this.trailMat.color.setHex(isGoldMood ? goldColor : cyanColor);

    // Blink + visor waveform equalizer animation
    this.blinkTimer -= safeDt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.6 + Math.random() * 2.8;
    }
    const isBlinking = this.blinkTimer < 0.12;
    const eyeScaleY = isBlinking ? 0.12 : isIgnition ? 1.28 : isConverging ? 0.68 : 1.0;
    const eyeScaleX = isIgnition ? 1.22 : isConverging ? 1.25 : 1.0;
    this.leftEye.scale.set(eyeScaleX, eyeScaleY, 1);
    this.rightEye.scale.set(eyeScaleX, eyeScaleY, 1);

    const eqEnergy = isIgnition ? 1.45 : isConverging ? 1.25 : force.active ? 0.95 : 0.45;
    for (let i = 0; i < this.eqBars.length; i++) {
      const wave = 0.45 + 0.55 * Math.abs(Math.sin(elapsed * (5.5 + i * 0.9) + i * 1.1));
      this.eqBars[i].scale.y = Math.max(0.25, wave * eqEnergy * (isReducedMotion ? 0.5 : 1.0));
    }

    // Mirror hands & holographic tether
    const showPrimaryHand =
      force.active && (force.source === 'HAND' || force.source === 'GYRO' || isConverging);
    this.primaryHandNode.visible = showPrimaryHand;
    this.tetherLine.visible = showPrimaryHand && !isIgnition;

    if (showPrimaryHand) {
      this.primaryHandNode.position.set(
        force.primaryPoint.x,
        force.primaryPoint.y,
        force.primaryPoint.z + 0.15,
      );
      this.primaryHandNode.rotation.y = elapsed * 2.2 * motionScale;
      const ringScale = isConverging ? 0.65 : force.gesture === 'OPEN_PALM' ? 1.45 : 1.0;
      this.primaryRing.scale.setScalar(ringScale);
      (this.primaryRing.material as THREE.MeshBasicMaterial).color.setHex(
        isGoldMood ? goldColor : cyanColor,
      );

      this.tetherPositions[0] = this.posX;
      this.tetherPositions[1] = this.posY - 0.12;
      this.tetherPositions[2] = this.posZ;
      this.tetherPositions[3] = force.primaryPoint.x;
      this.tetherPositions[4] = force.primaryPoint.y;
      this.tetherPositions[5] = force.primaryPoint.z + 0.15;
      this.tetherLine.geometry.attributes.position.needsUpdate = true;
    }

    const showSecondary = force.active && force.secondaryPoint !== null;
    this.secondaryHandNode.visible = showSecondary;
    if (showSecondary && force.secondaryPoint) {
      this.secondaryHandNode.position.set(
        force.secondaryPoint.x,
        force.secondaryPoint.y,
        force.secondaryPoint.z + 0.15,
      );
      this.secondaryHandNode.rotation.y = -elapsed * 2.2 * motionScale;
      this.secondaryRing.scale.setScalar(isConverging ? 0.65 : 1.35);
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
