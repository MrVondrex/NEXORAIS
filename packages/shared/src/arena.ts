export interface SolidBlock {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
}

export interface SpawnPoint {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

export const ARENA = {
  halfExtent: 25,
  floorY: 0,
  playerRadius: 0.42,
  playerHeight: 1.8,
  maxPlayers: 16,
} as const;

/** Ground-level blockers used by both the authoritative server and the renderer. */
export const SOLID_BLOCKS: readonly SolidBlock[] = [
  { x: -8.0, z: -7.0, width: 4.2, depth: 3.2, height: 4.4 },
  { x: 8.0, z: -7.0, width: 4.2, depth: 3.2, height: 4.4 },
  { x: -8.0, z: 7.0, width: 4.2, depth: 3.2, height: 4.4 },
  { x: 8.0, z: 7.0, width: 4.2, depth: 3.2, height: 4.4 },
  { x: 0.0, z: -13.0, width: 8.0, depth: 2.0, height: 3.4 },
  { x: 0.0, z: 13.0, width: 8.0, depth: 2.0, height: 3.4 },
  { x: -13.0, z: 0.0, width: 2.0, depth: 7.2, height: 3.4 },
  { x: 13.0, z: 0.0, width: 2.0, depth: 7.2, height: 3.4 },
  // Paired freight housings define the outside lanes and create readable mid-range cover.
  { x: -15.5, z: -10.5, width: 3.6, depth: 2.6, height: 2.65 },
  { x: 15.5, z: -10.5, width: 3.6, depth: 2.6, height: 2.65 },
  { x: -15.5, z: 10.5, width: 3.6, depth: 2.6, height: 2.65 },
  { x: 15.5, z: 10.5, width: 3.6, depth: 2.6, height: 2.65 },
  { x: 0.0, z: 0.0, width: 2.8, depth: 2.8, height: 5.2 },
];

export const SPAWNS: readonly SpawnPoint[] = [
  { x: -17, z: -17, yaw: 0.72 },
  { x: 17, z: -17, yaw: -0.72 },
  { x: -17, z: 17, yaw: 2.42 },
  { x: 17, z: 17, yaw: -2.42 },
  { x: 0, z: -20, yaw: 0 },
  { x: 0, z: 20, yaw: Math.PI },
  { x: -20, z: 0, yaw: Math.PI / 2 },
  { x: 20, z: 0, yaw: -Math.PI / 2 },
  { x: -12, z: -20, yaw: 0.3 },
  { x: 12, z: -20, yaw: -0.3 },
  { x: -12, z: 20, yaw: 2.8 },
  { x: 12, z: 20, yaw: -2.8 },
  { x: -20, z: -12, yaw: 1.2 },
  { x: 20, z: -12, yaw: -1.2 },
  { x: -20, z: 12, yaw: 2.0 },
  { x: 20, z: 12, yaw: -2.0 },
];
