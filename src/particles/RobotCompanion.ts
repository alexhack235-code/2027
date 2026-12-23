import * as THREE from 'three';
import type { HandForceState } from '../vision/GestureClassifier.ts';

/**
 * Interactive 3D aerospace AI drone companion ("CHRONOS BOT") that lives inside
 * the particle void, mirrors hand gestures, emits holographic tethers, and reacts
 * emotionally to convergence and the 2027 AGI Era ignition.
 */
export class RobotCompanion {
  readonly group = new THREE.Group();

  private readonly bodyGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly leftEye: THREE.Mesh;
  private readonly rightEye: THREE.Mesh;
  private readonly haloRing: THREE.Mesh;
  private readonly leftWing: THREE.Mesh;
  private readonly rightWing: THREE.Mesh;

  private readonly primaryHandNode: THREE.Group;
  private readonly secondaryHandNode: THREE.Group;
  private readonly primaryRing: THREE.Mesh;
  private readonly secondaryRing: THREE.Mesh;
  private readonly tetherLine: THREE.Line;
  private readonly tetherPositions = new Float32Array(6);

  private readonly chassisMat: THREE.MeshBasicMaterial;
  private readonly accentMat: THREE.MeshBasicMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly tetherMat: THREE.LineBasicMaterial;

  private blinkTimer = 2.4;
  private posX = 3.8;
  private posY = 1.65;
  private posZ = 0.6;
  private celebrationSpin = 0;

  constructor() {
    this.chassisMat = new THREE.MeshBasicMaterial({
      color: 0x0c1424,
      transparent: true,
      opacity: 0.92,
    });

    this.accentMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });

    this.eyeMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.95,
    });

    // Sleek spherical-octahedral drone head/body
    const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 2), this.chassisMat);
    const wireShell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.385, 1), this.accentMat);

    // Visor plate
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.2, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x050912 }),
    );
    visor.position.set(0, 0.02, 0.29);

    // Expressive glowing LED eyes
    const eyeGeo = new THREE.CapsuleGeometry(0.036, 0.055, 4, 8);
    this.leftEye = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.rightEye = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.leftEye.position.set(-0.1, 0.025, 0.365);
    this.rightEye.position.set(0.1, 0.025, 0.365);

    this.headGroup.add(coreMesh, wireShell, visor, this.leftEye, this.rightEye);

    // Floating orbital gyroscope ring
    this.haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.014, 8, 48),
      new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0.52,
      }),
    );
    this.haloRing.rotation.x = Math.PI * 0.38;

    // Articulated thruster wing fins
    const wingGeo = new THREE.ConeGeometry(0.11, 0.36, 4);
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
    });
    this.leftWing = new THREE.Mesh(wingGeo, wingMat);
    this.leftWing.position.set(-0.52, -0.04, 0);
    this.leftWing.rotation.z = Math.PI * 0.62;

    this.rightWing = new THREE.Mesh(wingGeo, wingMat);
    this.rightWing.position.set(0.52, -0.04, 0);
    this.rightWing.rotation.z = -Math.PI * 0.62;

    this.bodyGroup.add(this.headGroup, this.haloRing, this.leftWing, this.rightWing);
    this.bodyGroup.position.set(this.posX, this.posY, this.posZ);

    // Articulated floating hand-mirror nodes (show where user's hands drive the field)
    this.primaryHandNode = this.createHandNode();
    this.secondaryHandNode = this.createHandNode();
    this.primaryRing = this.primaryHandNode.children[1] as THREE.Mesh;
    this.secondaryRing = this.secondaryHandNode.children[1] as THREE.Mesh;
    this.primaryHandNode.visible = false;
    this.secondaryHandNode.visible = false;

    // Holographic tether beam from companion to primary active hand
    const tetherGeo = new THREE.BufferGeometry();
    tetherGeo.setAttribute('position', new THREE.BufferAttribute(this.tetherPositions, 3));
    this.tetherMat = new THREE.LineBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.35,
    });
    this.tetherLine = new THREE.Line(tetherGeo, this.tetherMat);
    this.tetherLine.visible = false;
    this.tetherLine.frustumCulled = false;

    this.group.add(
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
        opacity: 0.85,
      }),
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.011, 8, 36),
      new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0.6,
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
  ): void {
    const safeDt = Math.min(dt, 0.05);
    if (isPaused) return;

    const motionScale = isReducedMotion ? 0.25 : 1.0;
    const isConverging =
      force.active &&
      (force.gesture === 'PINCH_CONVERGE' || force.gesture === 'FIST_CONVERGE');

    const isPortrait = worldWidth / worldHeight < 1.05;
    // Determine companion target hover position (framed cleanly on both desktop & portrait Android)
    let targetX = isPortrait ? Math.min(worldWidth * 0.28, 1.35) : Math.min(worldWidth * 0.36, 4.1);
    let targetY = (isPortrait ? Math.min(worldHeight * 0.33, 3.3) : Math.min(worldHeight * 0.26, 1.95))
      + Math.sin(elapsed * 1.6) * 0.14 * motionScale;
    let targetZ = 0.55;

    if (isIgnition) {
      // Hover proudly above "WELCOME TO AGI ERA" centerpiece
      targetX = Math.sin(elapsed * 0.9) * 1.6 * motionScale;
      targetY = Math.min(worldHeight * 0.32, 2.15) + Math.sin(elapsed * 2.4) * 0.12 * motionScale;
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
          // Orbit playfully slightly offset from the active hand/pointer
          const offsetX = force.primaryPoint.x > 0 ? -1.15 : 1.15;
          targetX = Math.max(-worldWidth * 0.4, Math.min(worldWidth * 0.4, force.primaryPoint.x + offsetX));
          targetY = Math.max(-worldHeight * 0.34, Math.min(worldHeight * 0.34, force.primaryPoint.y + 0.65));
          targetZ = 0.7 + force.primaryPoint.z * 0.35;
        }
      }
    }

    const followLerp = Math.min(1, safeDt * 4.2);
    this.posX += (targetX - this.posX) * followLerp;
    this.posY += (targetY - this.posY) * followLerp;
    this.posZ += (targetZ - this.posZ) * followLerp;
    this.bodyGroup.position.set(this.posX, this.posY, this.posZ);

    // Expressive look-at toward user's hand or countdown center
    const lookX = force.active ? force.primaryPoint.x - this.posX : -this.posX * 0.4;
    const lookY = force.active ? force.primaryPoint.y - this.posY : -this.posY * 0.4;
    const desiredYaw = Math.max(-0.65, Math.min(0.65, lookX * 0.25));
    const desiredPitch = Math.max(-0.42, Math.min(0.42, -lookY * 0.22));
    this.headGroup.rotation.y += (desiredYaw + this.celebrationSpin - this.headGroup.rotation.y) * Math.min(1, safeDt * 6.5);
    this.headGroup.rotation.x += (desiredPitch - this.headGroup.rotation.x) * Math.min(1, safeDt * 6.5);

    // Halo ring & wing animation
    this.haloRing.rotation.z = elapsed * 0.9 * motionScale;
    const wingFlare = isIgnition || force.gesture === 'OPEN_PALM' || force.gesture === 'TWO_HAND_SPREAD'
      ? 0.92
      : isConverging
        ? 0.42
        : 0.62;
    this.leftWing.rotation.z += (Math.PI * wingFlare - this.leftWing.rotation.z) * Math.min(1, safeDt * 7.0);
    this.rightWing.rotation.z += (-Math.PI * wingFlare - this.rightWing.rotation.z) * Math.min(1, safeDt * 7.0);

    // Color mood (champagne gold on convergence/AGI era, cyan on tracking/idle)
    const goldColor = 0xfcd34d;
    const cyanColor = 0x5eead4;
    const iceColor = 0x7dd3fc;
    const isGoldMood = isIgnition || isConverging;
    this.eyeMat.color.setHex(isGoldMood ? goldColor : iceColor);
    this.accentMat.color.setHex(isGoldMood ? goldColor : cyanColor);
    this.tetherMat.color.setHex(isGoldMood ? goldColor : cyanColor);

    // Expressive eye blinking + happy squint
    this.blinkTimer -= safeDt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.6 + Math.random() * 2.8;
    }
    const isBlinking = this.blinkTimer < 0.12;
    const eyeScaleY = isBlinking ? 0.12 : isIgnition ? 1.28 : isConverging ? 0.68 : 1.0;
    const eyeScaleX = isIgnition ? 1.22 : isConverging ? 1.25 : 1.0;
    this.leftEye.scale.set(eyeScaleX, eyeScaleY, 1);
    this.rightEye.scale.set(eyeScaleX, eyeScaleY, 1);

    // Mirror hands & holographic tether when user hand-tracks, uses gyro, or holds pointer
    const showPrimaryHand =
      force.active && (force.source === 'HAND' || force.source === 'GYRO' || isConverging);
    this.primaryHandNode.visible = showPrimaryHand;
    this.tetherLine.visible = showPrimaryHand && !isIgnition;

    if (showPrimaryHand) {
      this.primaryHandNode.position.set(force.primaryPoint.x, force.primaryPoint.y, force.primaryPoint.z + 0.15);
      this.primaryHandNode.rotation.y = elapsed * 2.2 * motionScale;
      const ringScale = isConverging ? 0.65 : force.gesture === 'OPEN_PALM' ? 1.45 : 1.0;
      this.primaryRing.scale.setScalar(ringScale);
      (this.primaryRing.material as THREE.MeshBasicMaterial).color.setHex(isGoldMood ? goldColor : cyanColor);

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
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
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
