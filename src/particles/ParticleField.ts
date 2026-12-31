import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { sampleCurlNoise, type Vec3Mutable } from './curlNoise.ts';
import { PARTICLE_FRAGMENT_SHADER, PARTICLE_VERTEX_SHADER } from './shaders/particleShaders.ts';

export const TOTAL_PARTICLES = 26_000;
export const DIGIT_PARTICLE_COUNT = 17_000;
export const HALO_PARTICLE_COUNT = TOTAL_PARTICLES - DIGIT_PARTICLE_COUNT;

export interface ParticleFieldOptions {
  canvas: HTMLCanvasElement;
  reducedMotion?: boolean;
}

/**
 * Core WebGL2/Three.js GPU particle simulation rendering 26,000+ luminous particles
 * in an obsidian void with curl-noise drift and damped parallax.
 */
export class ParticleField {
  readonly count = TOTAL_PARTICLES;
  readonly digitCount = DIGIT_PARTICLE_COUNT;
  readonly haloCount = HALO_PARTICLE_COUNT;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;
  private bloomEnabled = true;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly points: THREE.Points;
  private readonly outerReticle: THREE.Mesh;
  private readonly innerReticle: THREE.Mesh;
  private readonly reticleMat: THREE.MeshBasicMaterial;

  readonly positions: Float32Array;
  readonly velocities: Float32Array;
  readonly targets: Float32Array;
  readonly homePositions: Float32Array;
  readonly energies: Float32Array;
  readonly roles: Float32Array;

  private readonly positionAttr: THREE.BufferAttribute;
  private readonly energyAttr: THREE.BufferAttribute;

  private readonly curlScratch: Vec3Mutable = { x: 0, y: 0, z: 0 };
  private reducedMotion = false;
  private paused = false;
  private targetParallaxX = 0;
  private targetParallaxY = 0;
  private targetTiltX = 0;
  private targetTiltY = 0;
  private convergence = 0.35;
  private targetConvergence = 0.35;
  private scaleZoom = 1.0;
  private targetScaleZoom = 1.0;
  private ignition = 0.0;
  private escalation = 0.0;
  private isMobileViewport = window.innerWidth < 768;
  private baseStiffness = 7.5;
  private springMultiplier = 1.0;
  private curlAmplitude = 0.55;
  private disposed = false;

  constructor(options: ParticleFieldOptions) {
    this.reducedMotion = Boolean(options.reducedMotion);

    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x030508, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.set(0, 0, 10.5);

    try {
      const composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene, this.camera);
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.5,
        0.42,
        0.24,
      );
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      this.composer = composer;
      this.bloomPass = bloomPass;
    } catch {
      // Fallback gracefully to direct renderer if post-processing FBO fails
      this.bloomEnabled = false;
    }

    this.positions = new Float32Array(this.count * 3);
    this.velocities = new Float32Array(this.count * 3);
    this.targets = new Float32Array(this.count * 3);
    this.homePositions = new Float32Array(this.count * 3);
    this.energies = new Float32Array(this.count);
    this.roles = new Float32Array(this.count);

    const scales = new Float32Array(this.count);
    const phases = new Float32Array(this.count);

    this.seedInitialDistribution(scales, phases);

    this.geometry = new THREE.BufferGeometry();
    this.positionAttr = new THREE.BufferAttribute(this.positions, 3);
    this.positionAttr.setUsage(THREE.DynamicDrawUsage);
    this.energyAttr = new THREE.BufferAttribute(this.energies, 1);
    this.energyAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.positionAttr);
    this.geometry.setAttribute('aEnergy', this.energyAttr);
    this.geometry.setAttribute('aRole', new THREE.BufferAttribute(this.roles, 1));
    this.geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    this.geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uConvergence: { value: this.convergence },
        uIgnition: { value: 0 },
        uEscalation: { value: 0 },
        uScaleZoom: { value: 1.0 },
        uPointScale: { value: this.computePointScale(window.innerWidth) },
        uGoldTintBias: { value: 0.25 },
        uThemeMode: { value: 0.0 },
      },
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    // Minimalist spatial observatory reticle rings framing the particle void
    this.reticleMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.outerReticle = new THREE.Mesh(new THREE.RingGeometry(4.65, 4.685, 96), this.reticleMat);
    this.outerReticle.position.z = -1.2;
    this.innerReticle = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.22, 72), this.reticleMat);
    this.innerReticle.position.z = -0.8;
    this.scene.add(this.outerReticle, this.innerReticle);
  }

  private seedInitialDistribution(scales: Float32Array, phases: Float32Array): void {
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const isDigit = i < this.digitCount;
      this.roles[i] = isDigit ? 1.0 : 0.0;
      scales[i] = isDigit ? 0.72 + Math.random() * 0.75 : 0.6 + Math.random() * 1.15;
      phases[i] = Math.random() * Math.PI * 2;

      // Ambient initial spherical/orbital halo until Step 04 morph targets bind
      const angle = Math.random() * Math.PI * 2;
      const radius = isDigit
        ? 1.2 + Math.random() * 3.4
        : 2.6 + Math.pow(Math.random(), 0.75) * 5.2;
      const ySpread = isDigit ? (Math.random() - 0.5) * 2.2 : (Math.random() - 0.5) * 3.8;
      const zSpread = (Math.random() - 0.5) * (isDigit ? 1.4 : 3.2);

      const tx = Math.cos(angle) * radius;
      const ty = Math.sin(angle) * radius * 0.42 + ySpread * 0.35;
      const tz = zSpread;

      this.homePositions[i3] = tx;
      this.homePositions[i3 + 1] = ty;
      this.homePositions[i3 + 2] = tz;

      this.targets[i3] = tx;
      this.targets[i3 + 1] = ty;
      this.targets[i3 + 2] = tz;

      // Spawn dispersed in outer void so particles converge inward gracefully on launch
      this.positions[i3] = tx * 1.65 + (Math.random() - 0.5) * 2.4;
      this.positions[i3 + 1] = ty * 1.65 + (Math.random() - 0.5) * 2.4;
      this.positions[i3 + 2] = tz + (Math.random() - 0.5) * 3.5;

      this.energies[i] = 0.2;
    }
  }

  getWorldViewportBounds(): { width: number; height: number } {
    const vFovRad = (this.camera.fov * Math.PI) / 180;
    const height = 2 * Math.tan(vFovRad / 2) * this.camera.position.z;
    const width = height * this.camera.aspect;
    return { width, height };
  }

  setParallax(normX: number, normY: number): void {
    this.targetParallaxX = Math.max(-1, Math.min(1, normX)) * 0.55;
    this.targetParallaxY = Math.max(-1, Math.min(1, normY)) * 0.35;
  }

  setSceneTilt(tiltX: number, tiltY: number): void {
    this.targetTiltX = tiltX;
    this.targetTiltY = tiltY;
  }

  setConvergence(value: number): void {
    this.targetConvergence = Math.max(0, Math.min(1, value));
  }

  setScaleZoom(zoom: number): void {
    this.targetScaleZoom = Math.max(0.7, Math.min(1.5, zoom));
  }

  setIgnition(value: number): void {
    this.ignition = Math.max(0, Math.min(1, value));
    this.material.uniforms.uIgnition.value = this.ignition;
  }

  setEscalation(value: number): void {
    const clamped = Math.max(0, Math.min(1, value));
    this.escalation = clamped;
    this.material.uniforms.uEscalation.value = clamped;
    this.reticleMat.color.setHex(clamped > 0.45 || this.ignition > 0.3 ? 0xfcd34d : 0x5eead4);
    this.reticleMat.opacity = 0.12 + clamped * 0.14 + this.ignition * 0.12;
    this.syncBloomStrength();
  }

  private syncBloomStrength(): void {
    if (!this.bloomPass) return;
    const base = this.isMobileViewport ? 0.32 : 0.48;
    const boost = (this.isMobileViewport ? 0.15 : 0.24) * this.escalation + (this.isMobileViewport ? 0.16 : 0.26) * this.ignition;
    this.bloomPass.strength = base + boost;
  }

  setBloomEnabled(enabled: boolean): void {
    this.bloomEnabled = enabled && this.composer !== null;
  }

  setSpringMultiplier(mult: number): void {
    this.springMultiplier = Math.max(0.02, Math.min(2.5, mult));
  }

  setAdaptiveStyle(opts: {
    baseStiffness?: number;
    curlAmplitude?: number;
    goldTintBias?: number;
    themeMode?: number;
  }): void {
    if (opts.baseStiffness !== undefined) this.baseStiffness = opts.baseStiffness;
    if (opts.curlAmplitude !== undefined) this.curlAmplitude = opts.curlAmplitude;
    if (opts.goldTintBias !== undefined) {
      this.material.uniforms.uGoldTintBias.value = opts.goldTintBias;
    }
    if (opts.themeMode !== undefined) {
      this.material.uniforms.uThemeMode.value = opts.themeMode;
    }
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  setDrawCount(activeCount: number): void {
    const clamped = Math.max(this.digitCount, Math.min(this.count, Math.floor(activeCount)));
    this.geometry.setDrawRange(0, clamped);
  }

  getActiveDrawCount(): number {
    return this.geometry.drawRange.count === Infinity
      ? this.count
      : Math.min(this.count, this.geometry.drawRange.count);
  }

  setPixelRatioCap(cap: number): void {
    const pr = Math.min(window.devicePixelRatio || 1, cap);
    this.renderer.setPixelRatio(pr);
    this.composer?.setPixelRatio(pr);
    this.material.uniforms.uPixelRatio.value = pr;
  }

  private computePointScale(width: number): number {
    return Math.min(1.0, Math.max(0.56, width / 860));
  }

  resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.isMobileViewport = width < 768;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height);
    this.bloomPass?.resolution.set(width, height);
    this.syncBloomStrength();
    const pr = this.renderer.getPixelRatio();
    this.material.uniforms.uPixelRatio.value = pr;
    this.material.uniforms.uPointScale.value = this.computePointScale(width);
  }

  update(dt: number, elapsed: number): void {
    if (this.disposed) return;

    const safeDt = Math.min(dt, 0.05);
    this.convergence += (this.targetConvergence - this.convergence) * Math.min(1, safeDt * 5.0);
    this.scaleZoom += (this.targetScaleZoom - this.scaleZoom) * Math.min(1, safeDt * 4.5);

    this.material.uniforms.uTime.value = elapsed;
    this.material.uniforms.uConvergence.value = this.convergence;
    this.material.uniforms.uScaleZoom.value = this.scaleZoom;

    if (!this.paused) {
      const motionScale = this.reducedMotion ? 0.18 : 1.0;
      const stiffness = this.baseStiffness * this.springMultiplier * (0.55 + this.convergence * 1.65);
      const damping = Math.pow(0.035, safeDt);
      const curlPower = this.curlAmplitude * motionScale * (1.0 - this.convergence * 0.72);
      const curl = this.curlScratch;

      const drawRangeCount = this.geometry.drawRange.count === Infinity
        ? this.count
        : Math.min(this.count, this.geometry.drawRange.count);

      for (let i = 0; i < drawRangeCount; i++) {
        const i3 = i * 3;
        const px = this.positions[i3];
        const py = this.positions[i3 + 1];
        const pz = this.positions[i3 + 2];

        const tx = this.targets[i3];
        const ty = this.targets[i3 + 1];
        const tz = this.targets[i3 + 2];

        let ax = (tx - px) * stiffness;
        let ay = (ty - py) * stiffness;
        let az = (tz - pz) * stiffness;

        if (curlPower > 0.02) {
          sampleCurlNoise(px * 0.35, py * 0.35, pz * 0.35, elapsed * 0.45, curl);
          const roleDamp = i < this.digitCount ? 0.24 : 1.0;
          ax += curl.x * curlPower * roleDamp;
          ay += curl.y * curlPower * roleDamp;
          az += curl.z * curlPower * roleDamp;
        }

        const vx = (this.velocities[i3] + ax * safeDt) * damping;
        const vy = (this.velocities[i3 + 1] + ay * safeDt) * damping;
        const vz = (this.velocities[i3 + 2] + az * safeDt) * damping;

        this.velocities[i3] = vx;
        this.velocities[i3 + 1] = vy;
        this.velocities[i3 + 2] = vz;

        this.positions[i3] = px + vx * safeDt;
        this.positions[i3 + 1] = py + vy * safeDt;
        this.positions[i3 + 2] = pz + vz * safeDt;

        const speedSq = vx * vx + vy * vy + vz * vz;
        const targetEnergy = Math.min(1.0, Math.sqrt(speedSq) * 0.22 + this.convergence * 0.25);
        this.energies[i] += (targetEnergy - this.energies[i]) * Math.min(1, safeDt * 6.0);
      }

      this.positionAttr.needsUpdate = true;
      this.energyAttr.needsUpdate = true;
    }

    // Damped camera parallax & spatial tilt
    const camLerp = Math.min(1, safeDt * 3.5);
    this.camera.position.x += (this.targetParallaxX - this.camera.position.x) * camLerp;
    this.camera.position.y += (this.targetParallaxY - this.camera.position.y) * camLerp;
    this.camera.lookAt(0, 0, 0);

    this.points.rotation.x += (this.targetTiltX - this.points.rotation.x) * camLerp;
    this.points.rotation.y += (this.targetTiltY - this.points.rotation.y) * camLerp;

    const reticleScale = this.scaleZoom * (1.0 - this.material.uniforms.uEscalation.value * 0.14);
    this.outerReticle.scale.setScalar(reticleScale);
    this.innerReticle.scale.setScalar(reticleScale);
    if (!this.paused && !this.reducedMotion) {
      this.outerReticle.rotation.z = elapsed * 0.04;
      this.innerReticle.rotation.z = -elapsed * 0.07;
      this.outerReticle.rotation.x = Math.sin(elapsed * 0.18) * 0.16;
      this.innerReticle.rotation.y = Math.cos(elapsed * 0.15) * 0.18;
    }

    if (this.bloomEnabled && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  addSceneObject(obj: THREE.Object3D): void {
    this.scene.add(obj);
  }

  markBuffersDirty(): void {
    this.positionAttr.needsUpdate = true;
    this.energyAttr.needsUpdate = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.composer?.dispose();
    this.outerReticle.geometry.dispose();
    this.innerReticle.geometry.dispose();
    this.reticleMat.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }
}
