import * as THREE from 'three';
import { createAvatar } from './avatar.js';
import { SOLID_BLOCKS } from '../../../../packages/shared/src/arena.js';
import { rayAabbDistance, raySphereDistance } from '../../../../packages/shared/src/combat.js';
import { thinkBot, newBotMemory, type BotMemory, type Contact } from '../../../../packages/shared/src/bot-navigation.js';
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
  velocity: THREE.Vector3;
  memory: BotMemory;
  name: string;
  kills: number;
  updateStride: (delta: number) => void;
}

export interface TrainingProjectile {
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  direction: THREE.Vector3;
  speed: number;
  damage: number;
  remaining: number;
  owner: TrainingTarget;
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
export function createTrainingTargets(scene: THREE.Scene, lite=false): TrainingTarget[] {
  const targets: TrainingTarget[] = [];

  TARGET_ANCHORS.forEach((anchor, index) => {
    const accentHex = TARGET_ACCENTS[index % TARGET_ACCENTS.length];
    const name = 'NÖBETÇİ 0' + (index + 1);
    const avatar = createAvatar(name, accentHex, lite);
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
      velocity: new THREE.Vector3(), memory: newBotMemory(index), name, kills: 0, updateStride: avatar.updateStride,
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
    target.kills = 0;
    target.memory = newBotMemory(index); target.velocity.set(0, 0, 0);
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
  const contacts: Contact[] = [{ id: 'practice', x: playerX, z: playerZ, y: playerY - 1.68 }];
  for (const bot of targets) {
    if (bot.root.visible) contacts.push({ id: bot.name, x: bot.motion.x, z: bot.motion.z, y: bot.motion.y });
  }
  targets.forEach((target, index) => {
    if (!target.root.visible) {
      if (target.respawnAt > 0 && now >= target.respawnAt) {
        target.root.visible = true;
        target.memory = newBotMemory(index); target.velocity.set(0, 0, 0);
        target.motion = { x: target.anchorX, y: 0, z: target.anchorZ, velocityY: 0, grounded: true };
        target.root.position.set(target.anchorX, 0, target.anchorZ);
        target.respawnAt = 0;
        target.hits = 0;
        target.health = TARGET_HEALTH;
        target.nextAttackAt = now + 700 + target.phase * 120;
        target.healthFill.scale.x = 1;
        target.healthFill.position.x = 0;
      }
      return;
    }

    const self = { id: target.name, ...target.motion };
    const { input, target: rival } = thinkBot(self, contacts, target.memory, now,
      target.phase, target.preferredRange, wave, false);
    target.motion = stepPlayer(target.motion, input, deltaSeconds);
    if (deltaSeconds > 0) target.velocity.set((target.motion.x - self.x) / deltaSeconds, 0, (target.motion.z - self.z) / deltaSeconds);
    target.root.position.set(target.motion.x, target.motion.y, target.motion.z);
    target.updateStride(deltaSeconds);
    const angle = input.yaw - target.root.rotation.y;
    target.root.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, deltaSeconds * 16);
    if (!rival || now < target.nextAttackAt) return;

    const pressure = Math.min(4, Math.max(1, wave));
    const duel = rival.id !== 'practice';
    target.nextAttackAt = now + (duel ? 680 : 1560 - pressure * 160) + (index % 3) * 80;
    const origin = new THREE.Vector3(target.motion.x, target.motion.y + 1.35, target.motion.z);
    const direction = new THREE.Vector3(rival.x, rival.y + (duel ? 1.05 : 1.5), rival.z);
    // Lead moving sentinels slightly. The human can dodge the slower pulses.
    const prediction = Math.min(0.58, direction.distanceTo(origin) / 21);
    const other = targets.find(bot => bot.name === rival.id);
    if (other) direction.addScaledVector(other.velocity, prediction);
    direction.x += Math.sin(elapsed * 1.9 + target.phase) * (duel ? 0.25 : 0.56);
    direction.z += Math.cos(elapsed * 1.6 + target.phase) * (duel ? 0.25 : 0.56);
    direction.sub(origin).normalize();
    const mesh = new THREE.Mesh(PROJECTILE_GEOMETRY, PROJECTILE_MATERIAL);
    mesh.position.copy(origin);
    scene.add(mesh);
    projectiles.push({ mesh, owner: target, direction, speed: duel ? 21 : 13.2 + pressure * 0.85,
      damage: 7 + pressure * 1.35, remaining: 2.4 });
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
  targets: TrainingTarget[],
  now: number,
  onDuel: (attacker: TrainingTarget, victim: TrainingTarget) => void,
  onImpact: (damage: number, attacker: TrainingTarget) => void,
): void {
  for (let index = projectiles.length - 1; index >= 0; index -= 1) {
    const projectile = projectiles[index];
    projectile.remaining -= delta;
    const stepDistance = projectile.speed * delta;
    const { mesh, direction, owner } = projectile;
    const origin = mesh.position;
    let nearest = stepDistance;
    let hit: 'cover' | 'player' | TrainingTarget | undefined;
    for (const block of SOLID_BLOCKS) {
      const distance = rayAabbDistance(origin, direction, block, nearest);
      if (distance !== null) { nearest = distance; hit = 'cover'; }
    }
    const playerHit = raySphereDistance(origin, direction, { x: playerX, y: playerY, z: playerZ }, 0.52, nearest);
    if (playerHit !== null) { nearest = playerHit; hit = 'player'; }
    for (const bot of targets) {
      if (!bot.root.visible || owner === bot) continue;
      const center = { x: bot.motion.x, y: bot.motion.y + 1.05, z: bot.motion.z };
      const distance = raySphereDistance(origin, direction, center, 0.58, nearest);
      if (distance !== null) { nearest = distance; hit = bot; }
    }
    if (hit) {
      scene.remove(mesh);
      projectiles.splice(index, 1);
      if (hit === 'player') onImpact(projectile.damage, owner);
      else if (hit !== 'cover' && damageTrainingTarget(hit, 25, now)) {
        owner.kills++;
        onDuel(owner, hit);
      }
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
