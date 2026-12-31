import * as THREE from 'three';

interface RingSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  maxRadius: number;
}

const POOL_SIZE = 5;

/**
 * Zero-allocation pool of expanding 3D holographic shockwave rings
 * triggered by hand sweeps, convergence snaps, final-10s ticks, and midnight ignition.
 */
export class ShockwaveRings {
  readonly group = new THREE.Group();
  private readonly slots: RingSlot[] = [];

  constructor() {
    const geo = new THREE.RingGeometry(0.92, 1.0, 64);
    for (let i = 0; i < POOL_SIZE; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.group.add(mesh);

      this.slots.push({
        mesh,
        material,
        active: false,
        age: 0,
        duration: 1.1,
        maxRadius: 5.0,
      });
    }
  }

  spawn(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    maxRadius = 4.6,
    duration = 1.05,
  ): void {
    // Find free slot or recycle oldest slot
    let chosen = this.slots[0];
    for (const slot of this.slots) {
      if (!slot.active) {
        chosen = slot;
        break;
      }
      if (slot.age / slot.duration > chosen.age / chosen.duration) {
        chosen = slot;
      }
    }

    chosen.active = true;
    chosen.age = 0;
    chosen.duration = duration;
    chosen.maxRadius = maxRadius;
    chosen.material.color.setHex(colorHex);
    chosen.material.opacity = 0.65;
    chosen.mesh.position.set(x, y, z);
    chosen.mesh.scale.setScalar(0.18);
    chosen.mesh.visible = true;
  }

  update(dt: number, isReducedMotion: boolean): void {
    const safeDt = Math.min(dt, 0.05);
    const speedScale = isReducedMotion ? 0.5 : 1.0;

    for (const slot of this.slots) {
      if (!slot.active) continue;
      slot.age += safeDt * speedScale;
      const t = slot.age / slot.duration;
      if (t >= 1) {
        slot.active = false;
        slot.mesh.visible = false;
        continue;
      }

      const eased = 1 - Math.pow(1 - t, 3);
      const radius = 0.2 + eased * slot.maxRadius;
      slot.mesh.scale.setScalar(radius);
      slot.material.opacity = (1 - t) * (1 - t) * (isReducedMotion ? 0.35 : 0.62);
    }
  }

  dispose(): void {
    const sharedGeo = this.slots[0]?.mesh.geometry;
    for (const slot of this.slots) {
      slot.material.dispose();
    }
    sharedGeo?.dispose();
  }
}
