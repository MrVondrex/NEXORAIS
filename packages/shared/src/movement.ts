import { ARENA, SOLID_BLOCKS } from './arena.js';

export interface PlayerMotion {
  x: number;
  y: number;
  z: number;
  velocityY: number;
  grounded: boolean;
}

export interface PlayerInput {
  forward: number;
  strafe: number;
  jump: boolean;
  /** Server-approved short movement burst. */
  dash?: boolean;
  yaw: number;
  pitch: number;
}

export const MOVEMENT = {
  speed: 6.0,
  jumpImpulse: 5.4,
  gravity: 15.5,
  maxPitch: 1.18,
  dashSpeedMultiplier: 2.05,
} as const;

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

function resolveArenaCollisions(x: number, z: number, y: number): { x: number; z: number } {
  const radius = ARENA.playerRadius;
  const bound = ARENA.halfExtent - radius;
  let nextX = clamp(x, -bound, bound);
  let nextZ = clamp(z, -bound, bound);

  for (const block of SOLID_BLOCKS) {
    if (y >= block.height - 0.15) continue;

    const left = block.x - block.width / 2;
    const right = block.x + block.width / 2;
    const back = block.z - block.depth / 2;
    const front = block.z + block.depth / 2;
    const closestX = clamp(nextX, left, right);
    const closestZ = clamp(nextZ, back, front);
    const deltaX = nextX - closestX;
    const deltaZ = nextZ - closestZ;
    const distanceSquared = deltaX * deltaX + deltaZ * deltaZ;

    if (distanceSquared >= radius * radius) continue;

    if (Math.abs(deltaX) > Math.abs(deltaZ)) {
      nextX = deltaX >= 0 ? right + radius : left - radius;
    } else {
      nextZ = deltaZ >= 0 ? front + radius : back - radius;
    }
  }

  return { x: clamp(nextX, -bound, bound), z: clamp(nextZ, -bound, bound) };
}


/** Splits a one-shot jump edge from the persistent movement state.
 * The returned frame value must be used for exactly one simulation step;
 * `next` is safe to retain until the next network input arrives.
 */
export function consumeJumpInput(input: PlayerInput): { frame: PlayerInput; next: PlayerInput } {
  return { frame: { ...input }, next: { ...input, jump: false } };
}

/** Deterministic, fixed-step kinematic movement shared by prediction and the server. */
export function stepPlayer(
  current: PlayerMotion,
  input: PlayerInput,
  deltaSeconds: number,
): PlayerMotion {
  const dt = clamp(deltaSeconds, 0, 0.05);
  const forward = clamp(input.forward, -1, 1);
  const strafe = clamp(input.strafe, -1, 1);
  const magnitude = Math.hypot(forward, strafe);
  const scale = magnitude > 1 ? 1 / magnitude : 1;
  const sin = Math.sin(input.yaw);
  const cos = Math.cos(input.yaw);

  const moveX = ((-sin * forward) + (cos * strafe)) * scale;
  const moveZ = ((-cos * forward) - (sin * strafe)) * scale;

  let velocityY = current.velocityY;
  let y = current.y;
  const grounded = y <= 0.001 && velocityY <= 0;

  if (input.jump && grounded) velocityY = MOVEMENT.jumpImpulse;
  velocityY -= MOVEMENT.gravity * dt;
  y = Math.max(0, y + velocityY * dt);
  if (y === 0) velocityY = 0;

  const movementSpeed = MOVEMENT.speed * (input.dash ? MOVEMENT.dashSpeedMultiplier : 1);
  const resolved = resolveArenaCollisions(
    current.x + moveX * movementSpeed * dt,
    current.z + moveZ * movementSpeed * dt,
    y,
  );

  return {
    x: resolved.x,
    y,
    z: resolved.z,
    velocityY,
    grounded: y <= 0.001,
  };
}

export function normalizeInput(input: Partial<PlayerInput>): PlayerInput {
  return {
    forward: clamp(Number.isFinite(input.forward) ? Number(input.forward) : 0, -1, 1),
    strafe: clamp(Number.isFinite(input.strafe) ? Number(input.strafe) : 0, -1, 1),
    jump: input.jump === true,
    dash: input.dash === true,
    yaw: Number.isFinite(input.yaw) ? Math.atan2(Math.sin(Number(input.yaw)), Math.cos(Number(input.yaw))) : 0,
    pitch: clamp(Number.isFinite(input.pitch) ? Number(input.pitch) : 0, -MOVEMENT.maxPitch, MOVEMENT.maxPitch),
  };
}
