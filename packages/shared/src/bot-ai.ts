import type { PlayerInput } from './movement.js';

export interface BotIntentOptions {
  botX: number;
  botZ: number;
  playerX: number;
  playerZ: number;
  elapsedSeconds: number;
  phase: number;
  preferredRange: number;
  wave: number;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

/**
 * Deterministic arcade opponent steering. Bots close distance, retreat when crowded,
 * and strafe on a timed orbit so they do not stand in a static firing line.
 */
export function chooseBotIntent(options: BotIntentOptions): PlayerInput {
  const dx = options.playerX - options.botX;
  const dz = options.playerZ - options.botZ;
  const distance = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dx, -dz);
  const range = Math.max(3.5, Math.min(13, options.preferredRange));
  const wave = clamp(Math.floor(options.wave), 1, 6);

  let forward = 0.05;
  if (distance > range + 1.55) forward = 0.92;
  else if (distance < range - 1.25) forward = -0.42;
  if (distance > 22) forward = 1;

  const orbit = Math.sin(options.elapsedSeconds * (1.05 + wave * 0.075) + options.phase) >= 0 ? 1 : -1;
  const strafe = orbit * (0.44 + wave * 0.035);

  return {
    forward: clamp(forward, -1, 1),
    strafe: clamp(strafe, -0.72, 0.72),
    jump: false,
    dash: false,
    yaw,
    pitch: 0,
  };
}
