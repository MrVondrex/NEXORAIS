import * as THREE from 'three';
import { createAvatar } from './avatar.js';
import { SOLID_BLOCKS } from '../../../../packages/shared/src/arena.js';
import { rayAabbDistance, raySphereDistance } from '../../../../packages/shared/src/combat.js';
import { chooseBotIntent } from '../../../../packages/shared/src/bot-ai.js';
import { stepPlayer, type PlayerMotion } from '../../../../packages/shared/src/movement.js';

export interface TrainingTarget {
  root: THREE.Group;
  hitMeshes: THREE.Mesh[];
  healthFill: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  anchorX: number;
  anchorZ: number;
  phase: number;
  respawnAt: number;
  hits: number;
  health: number;
  nextAttackAt: number;
  motion: PlayerMotion;
  preferredRange: number;
  strafePhase: number;
}

export interface TrainingProjectile {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  direction: THREE.Vector3;
  speed: number;
  damage: number;
  remaining: number;
}

const TARGET_HEALTH = 100;
const TARGET_ACCENTS = ['#e36a61', '#f0a35b', '#c879bf', '#de765d', '#dfbd67', '#c16e79'];
const TARGET_ANCHORS = [
  { x: 18.5, z: 17.5 },
  { x: 18.5, z: -17.5 },
  { x: -18.5, z: -16.5 },
  { x: -18.5, z: 1.5 },
  { x: 7.5, z: 18.5 },
  { x: -7.5, z: -18.5 },
];

/** Local offline operators. They are never inserted into the Colyseus room or online player list. */
export function createTrainingTargets(scene: THREE.Scene): TrainingTarget[] {
  const targets: TrainingTarget[] = [];

  TARGET_ANCHORS.forEach((anchor, index) => {
    const accentHex = TARGET_ACCENTS[index % TARGET_ACCENTS.length];
    const avatar = createAvatar(`SENTINEL ${String(index + 1).padStart(2, '0')}`, accentHex);
    const root = avatar.root;
    root.scale.setScalar(0.86);

    const accent = new THREE.Color(accentHex);
    const ringMaterial = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.72, roughness: 0.34, metalness: 0.28 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 6, 28), ringMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.045;
    root.add(ring);

    const barBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.095, 0.055),
      new THREE.MeshStandardMaterial({ color: 0x182126, roughness: 0.76, metalness: 0.2 }),
    );
    barBase.position.set(0, 2.88, 0);
    root.add(barBase);
    const healthFill = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.052, 0.07),
      new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.55, roughness: 0.42 }),
    );
    healthFill.position.set(0, 2.88, -0.037);
    root.add(healthFill);

    const hitMeshes: THREE.Mesh[] = [];
    const rig = root.children.find((child) => child.type === 'Group');
    rig?.traverse((object) => {
      if (object instanceof THREE.Mesh) hitMeshes.push(object);
    });

    root.position.set(anchor.x, 0, anchor.z);
    root.visible = false;
    scene.add(root);
    targets.push({
      root,
      hitMeshes,
      healthFill,
      anchorX: anchor.x,
      anchorZ: anchor.z,
      phase: index * 1.17,
      respawnAt: 0,
      hits: 0,
      health: TARGET_HEALTH,
      nextAttackAt: Number.POSITIVE_INFINITY,
      motion: { x: anchor.x, y: 0, z: anchor.z, velocityY: 0, grounded: true },
      preferredRange: 5.8 + (index % 3) * 1.45,
      strafePhase: index % 2 === 0 ? 0 : Math.PI,
    });
  });
  return targets;
}

export function resetTrainingTargets(targets: TrainingTarget[], now = performance.now()): void {
  targets.forEach((target, index) => {
    target.root.visible = true;
    target.motion = { x: target.anchorX, y: 0, z: target.anchorZ, velocityY: 0, grounded: true };
    target.root.position.set(target.anchorX, 0, target.anchorZ);
    target.respawnAt = 0;
    target.hits = 0;
    target.health = TARGET_HEALTH;
    target.nextAttackAt = now + 1000 + index * 270;
    target.healthFill.scale.x = 1;
    target.healthFill.position.x = 0;
  });
}

export function updateTrainingTargets(
  targets: TrainingTarget[],
  elapsed: number,
  now: number,
  playerX: number,
  playerZ: number,
  playerY: number,
  projectiles: TrainingProjectile[],
  scene: THREE.Scene,
  deltaSeconds: number,
  wave: number,
): void {
  targets.forEach((target, index) => {
    if (!target.root.visible) {
      if (target.respawnAt > 0 && now >= target.respawnAt) {
        target.root.visible = true;
        target.respawnAt = 0;
        target.hits = 0;
        target.health = TARGET_HEALTH;
        target.nextAttackAt = now + 700 + target.phase * 120;
        target.healthFill.scale.x = 1;
        target.healthFill.position.x = 0;
      }
      return;
    }

    const intent = chooseBotIntent({
      botX: target.motion.x,
      botZ: target.motion.z,
      playerX,
      playerZ,
      elapsedSeconds: elapsed,
      phase: target.phase + target.strafePhase,
      preferredRange: target.preferredRange,
      wave,
    });
    target.motion = stepPlayer(target.motion, intent, deltaSeconds);
    target.root.position.set(target.motion.x, target.motion.y + Math.abs(Math.sin(elapsed * 4.2 + target.phase)) * 0.045, target.motion.z);
    target.root.rotation.y = intent.yaw;

    const origin = target.root.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    const playerPoint = new THREE.Vector3(playerX, playerY, playerZ);
    const toPlayer = playerPoint.clone().sub(origin);
    const distance = toPlayer.length();
    if (distance > 1.4 && distance < 27 && now >= target.nextAttackAt) {
      const blocked = SOLID_BLOCKS.some((block) => {
        const direction = toPlayer.clone().normalize();
        const hitDistance = rayAabbDistance(
          { x: origin.x, y: origin.y, z: origin.z },
          { x: direction.x, y: direction.y, z: direction.z },
          block,
          distance,
        );
        return hitDistance !== null && hitDistance < distance - 0.5;
      });
      const pressure = Math.min(4, Math.max(1, wave));
      target.nextAttackAt = now + Math.max(760, 1780 - pressure * 180) + (index % 3) * 95;
      if (!blocked) {
        // A small deterministic lead error leaves room for movement and dash to matter.
        const aimOffset = new THREE.Vector3(
          Math.sin(elapsed * 0.8 + target.phase) * 0.62,
          Math.cos(elapsed * 0.55 + target.phase) * 0.16,
          Math.cos(elapsed * 0.72 + target.phase) * 0.62,
        );
        const direction = playerPoint.add(aimOffset).sub(origin).normalize();
        const mesh = new THREE.Mesh(PROJECTILE_GEOMETRY, PROJECTILE_MATERIAL);
        mesh.position.copy(origin).addScaledVector(direction, 0.7);
        mesh.castShadow = false;
        scene.add(mesh);
        projectiles.push({
          mesh,
          direction,
          speed: 13.2 + pressure * 0.85,
          damage: 7 + pressure * 1.35,
          remaining: 2.4,
        });
      }
    }
  });
}

const PROJECTILE_GEOMETRY = new THREE.SphereGeometry(0.13, 8, 6);
const PROJECTILE_MATERIAL = new THREE.MeshStandardMaterial({ color: 0xff7770, emissive: 0xa32e45, emissiveIntensity: 1.35, roughness: 0.24, metalness: 0.18 });

export function updateTrainingProjectiles(
  projectiles: TrainingProjectile[],
  scene: THREE.Scene,
  playerX: number,
  playerY: number,
  playerZ: number,
  delta: number,
  onImpact: (damage: number) => void,
): void {
  for (let index = projectiles.length - 1; index >= 0; index -= 1) {
    const projectile = projectiles[index];
    projectile.remaining -= delta;
    const stepDistance = projectile.speed * delta;
    const origin = projectile.mesh.position;
    const blocked = SOLID_BLOCKS.some((block) => rayAabbDistance(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: projectile.direction.x, y: projectile.direction.y, z: projectile.direction.z },
      block,
      stepDistance,
    ) !== null);
    if (blocked) {
      scene.remove(projectile.mesh);
      projectiles.splice(index, 1);
      continue;
    }
    const hitDistance = raySphereDistance(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: projectile.direction.x, y: projectile.direction.y, z: projectile.direction.z },
      { x: playerX, y: playerY, z: playerZ },
      0.52,
      stepDistance,
    );
    if (hitDistance !== null) {
      scene.remove(projectile.mesh);
      projectiles.splice(index, 1);
      onImpact(projectile.damage);
      // An impact may finish the run and clear the entire projectile pool.
      if (projectiles.length === 0) return;
      continue;
    }
    projectile.mesh.position.addScaledVector(projectile.direction, stepDistance);
    if (projectile.remaining <= 0) {
      scene.remove(projectile.mesh);
      projectiles.splice(index, 1);
    }
  }
}

export function clearTrainingProjectiles(projectiles: TrainingProjectile[], scene: THREE.Scene): void {
  for (const projectile of projectiles) scene.remove(projectile.mesh);
  projectiles.length = 0;
}

export function damageTrainingTarget(target: TrainingTarget, damage: number, now: number): boolean {
  if (!target.root.visible || target.health <= 0) return false;
  target.health = Math.max(0, target.health - Math.max(0, damage));
  const healthRatio = target.health / TARGET_HEALTH;
  target.healthFill.scale.x = Math.max(0.001, healthRatio);
  target.healthFill.position.x = -0.41 * (1 - healthRatio);
  target.hits += 1;
  if (target.health > 0) return false;
  target.root.visible = false;
  target.respawnAt = now + 950;
  return true;
}
