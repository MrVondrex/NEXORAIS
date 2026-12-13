import type { SolidBlock } from './arena.js';

export interface Vector3Like {
  x: number;
  y: number;
  z: number;
}

/** Camera convention shared by the client and server (forward is local -Z). */
export function directionFromAngles(yaw: number, pitch: number): Vector3Like {
  const horizontal = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * horizontal,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * horizontal,
  };
}

/** Returns the nearest positive ray distance to an axis-aligned arena blocker. */
export function rayAabbDistance(
  origin: Vector3Like,
  direction: Vector3Like,
  block: SolidBlock,
  maxDistance: number,
): number | null {
  const min = [block.x - block.width / 2, 0, block.z - block.depth / 2];
  const max = [block.x + block.width / 2, block.height, block.z + block.depth / 2];
  const origins = [origin.x, origin.y, origin.z];
  const directions = [direction.x, direction.y, direction.z];
  let near = 0;
  let far = maxDistance;

  for (let axis = 0; axis < 3; axis += 1) {
    const component = directions[axis];
    const start = origins[axis];
    if (Math.abs(component) < 1e-9) {
      if (start < min[axis] || start > max[axis]) return null;
      continue;
    }
    const first = (min[axis] - start) / component;
    const second = (max[axis] - start) / component;
    near = Math.max(near, Math.min(first, second));
    far = Math.min(far, Math.max(first, second));
    if (far < near) return null;
  }

  return near <= maxDistance && far >= 0 ? Math.max(0, near) : null;
}

/** Returns the nearest non-negative intersection distance for a spherical player hit volume. */
export function raySphereDistance(
  origin: Vector3Like,
  direction: Vector3Like,
  center: Vector3Like,
  radius: number,
  maxDistance: number,
): number | null {
  const ox = origin.x - center.x;
  const oy = origin.y - center.y;
  const oz = origin.z - center.z;
  const projection = ox * direction.x + oy * direction.y + oz * direction.z;
  const offsetSquared = ox * ox + oy * oy + oz * oz;
  const discriminant = projection * projection - (offsetSquared - radius * radius);
  if (discriminant < 0) return null;

  let distance = -projection - Math.sqrt(discriminant);
  if (distance < 0) distance = -projection + Math.sqrt(discriminant);
  return distance >= 0 && distance <= maxDistance ? distance : null;
}
