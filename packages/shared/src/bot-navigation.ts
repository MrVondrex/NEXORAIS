import { ARENA, SOLID_BLOCKS } from './arena.js';
import { chooseBotIntent } from './bot-ai.js';
import type { PlayerInput } from './movement.js';

interface Point { x: number; z: number }
export interface Contact extends Point { id: string; team?: string; y: number }
export interface BotMemory {
  focus?: string;
  seenAt: number;
  readyAt: number;
  lastSeen?: Point;
  nextPlan: number;
  waypoint?: Point;
  patrol: number;
}

export function newBotMemory(seed: number): BotMemory {
  return { seenAt: -Infinity, readyAt: Infinity, nextPlan: 0, patrol: seed % 4 };
}

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

// All blockers are taller than standing avatars. Use the same footprints for
// sight and navigation, with extra clearance for the walking capsule only.
export function openSegment(a: Point, b: Point, padding = 0): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const block of SOLID_BLOCKS) {
    const x = block.x - a.x, z = block.z - a.z;
    const w = block.width / 2 + padding, d = block.depth / 2 + padding;
    let near = 0, far = 1;
    if (Math.abs(dx) < 1e-8) {
      if (Math.abs(x) > w) continue;
    } else {
      near = Math.max(near, (x - Math.sign(dx) * w) / dx);
      far = Math.min(far, (x + Math.sign(dx) * w) / dx);
      if (near > far) continue;
    }
    if (Math.abs(dz) < 1e-8) {
      if (Math.abs(z) > d) continue;
    } else {
      near = Math.max(near, (z - Math.sign(dz) * d) / dz);
      far = Math.min(far, (z + Math.sign(dz) * d) / dz);
    }
    if (near <= far) return false;
  }
  return true;
}

const clearance = ARENA.playerRadius - 0.01;
const corners: Point[] = [];
for (const b of SOLID_BLOCKS) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    corners.push({ x: b.x + sx * (b.width / 2 + 0.85), z: b.z + sz * (b.depth / 2 + 0.85) });
  }
}
// The 52-node graph is shared across all rooms. Only endpoints change at runtime.
const costs = corners.map(a => corners.map(b => openSegment(a, b, clearance) ? distance(a, b) : Infinity));
for (let k = 0; k < corners.length; k++) {
  for (const row of costs) for (let j = 0; j < row.length; j++) {
    row[j] = Math.min(row[j], row[k] + costs[k][j]);
  }
}

export function nextWaypoint(from: Point, to: Point): Point {
  if (openSegment(from, to, clearance)) return to;
  const tails = corners.map(p => openSegment(p, to, clearance) ? distance(p, to) : Infinity);
  let best = Infinity, next = to;
  for (let i = 0; i < corners.length; i++) {
    const p = corners[i];
    if (!openSegment(from, p, clearance)) continue;
    const lead = distance(from, p);
    for (let j = 0; j < tails.length; j++) {
      const cost = lead + costs[i][j] + tails[j];
      if (cost < best) { next = p; best = cost; }
    }
  }
  return next;
}

const patrol = [{x: -3.8, z: -3.8}, {x: 3.8, z: -3.8}, {x: 3.8, z: 3.8}, {x: -3.8, z: 3.8}];

export function thinkBot(self: Contact, contacts: Contact[], memory: BotMemory, now: number,
  phase: number, range: number, wave: number, online: boolean): { input: PlayerInput; target?: Contact } {
  let target: Contact | undefined;
  let best = Infinity;
  for (const other of contacts) {
    if (other.id === self.id || (self.team && other.team === self.team)) continue;
    const dist = distance(self, other);
    if (dist > (online ? 29 : 26) || !openSegment(self, other)) continue;
    const cost = dist * (other.id === memory.focus ? 0.68 : 1) * (other.id === 'practice' ? 0.81 : 1);
    if (cost < best) { best = cost; target = other; }
  }
  if (target) {
    if (target.id !== memory.focus || now - memory.seenAt > 320) {
      memory.readyAt = now + 350 + (phase % 3) * 65;
    }
    memory.focus = target.id;
    memory.seenAt = now;
    memory.lastSeen = { x: target.x, z: target.z };
    memory.nextPlan = 0;
    const input = chooseBotIntent({ botX: self.x, botZ: self.z, playerX: target.x, playerZ: target.z,
      elapsedSeconds: now / 1000, phase, preferredRange: range, wave });
    const dist = distance(self, target);
    const error = online ? (0.028 + 0.43 / Math.max(3, dist)) : 0;
    input.yaw += error * Math.sin(now * 0.005 + phase);
    input.pitch = Math.atan2(target.y + 1.05 - self.y - 1.56, dist) + error * 0.53 * Math.cos(now * 0.008 + phase);
    return { input, target: now >= memory.readyAt ? target : undefined };
  }
  const tracking = memory.lastSeen && now - memory.seenAt < 1700 && distance(self, memory.lastSeen) > 0.75;
  if (!tracking && distance(self, patrol[memory.patrol]) < 0.65) {
    memory.patrol = (memory.patrol + 1) % patrol.length;
    memory.nextPlan = 0;
  }
  if (!memory.waypoint || now >= memory.nextPlan || distance(self, memory.waypoint) < 0.25) {
    memory.waypoint = nextWaypoint(self, tracking && memory.lastSeen ? memory.lastSeen : patrol[memory.patrol]);
    memory.nextPlan = now + 260;
  }
  const p = memory.waypoint;
  return { input: { forward: 0.88, strafe: 0, yaw: Math.atan2(self.x - p.x, self.z - p.z), pitch: 0, jump: false } };
}
