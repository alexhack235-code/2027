/**
 * Allocation-free 3D trigonometric curl-noise approximation for organic fluid turbulence.
 * Writes directly into a 3-element tuple/array or returns via pre-allocated Vec3 out buffer.
 */
export interface Vec3Mutable {
  x: number;
  y: number;
  z: number;
}

function potentialX(x: number, y: number, z: number, t: number): number {
  return (
    Math.sin(y * 1.37 + t * 0.61) * Math.cos(z * 1.19 - t * 0.43) +
    0.5 * Math.sin(x * 0.73 + z * 1.71 + t * 0.37)
  );
}

function potentialY(x: number, y: number, z: number, t: number): number {
  return (
    Math.sin(z * 1.43 - t * 0.53) * Math.cos(x * 1.27 + t * 0.47) +
    0.5 * Math.cos(y * 0.89 - x * 1.51 + t * 0.29)
  );
}

function potentialZ(x: number, y: number, z: number, t: number): number {
  return (
    Math.sin(x * 1.31 + t * 0.57) * Math.cos(y * 1.23 - t * 0.39) +
    0.5 * Math.sin(z * 0.97 + y * 1.63 - t * 0.31)
  );
}

const EPS = 0.08;
const INV_TWO_EPS = 1 / (2 * EPS);

export function sampleCurlNoise(
  x: number,
  y: number,
  z: number,
  time: number,
  out: Vec3Mutable,
): void {
  const dPzDy = (potentialZ(x, y + EPS, z, time) - potentialZ(x, y - EPS, z, time)) * INV_TWO_EPS;
  const dPyDz = (potentialY(x, y, z + EPS, time) - potentialY(x, y, z - EPS, time)) * INV_TWO_EPS;

  const dPxDz = (potentialX(x, y, z + EPS, time) - potentialX(x, y, z - EPS, time)) * INV_TWO_EPS;
  const dPzDx = (potentialZ(x + EPS, y, z, time) - potentialZ(x - EPS, y, z, time)) * INV_TWO_EPS;

  const dPyDx = (potentialY(x + EPS, y, z, time) - potentialY(x - EPS, y, z, time)) * INV_TWO_EPS;
  const dPxDy = (potentialX(x, y + EPS, z, time) - potentialX(x, y - EPS, z, time)) * INV_TWO_EPS;

  out.x = dPzDy - dPyDz;
  out.y = dPxDz - dPzDx;
  out.z = dPyDx - dPxDy;
}
