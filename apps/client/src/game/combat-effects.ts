import * as THREE from 'three';
import { getWeaponDefinition, type WeaponId } from '../../../../packages/shared/src/weapons.js';

export interface ShotEffectPayload {
  shooterId: string;
  weaponId: WeaponId;
  start: [number, number, number];
  traces: Array<{ end: [number, number, number]; hitPlayer: boolean }>;
}

interface EffectEntry {
  object: THREE.Object3D;
  life: number;
  maxLife: number;
}

export class CombatEffects {
  private readonly entries: EffectEntry[] = [];
  private readonly scratchStart = new THREE.Vector3();
  private readonly scratchEnd = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene) {}

  spawnShot(payload: ShotEffectPayload): void {
    const weapon = getWeaponDefinition(payload.weaponId);
    if (!weapon) return;
    this.scratchStart.set(...payload.start);

    for (const trace of payload.traces) {
      this.scratchEnd.set(...trace.end);
      const geometry = new THREE.BufferGeometry().setFromPoints([this.scratchStart, this.scratchEnd]);
      const material = new THREE.LineBasicMaterial({
        color: weapon.color,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      });
      const line = new THREE.Line(geometry, material);
      line.frustumCulled = false;
      this.scene.add(line);
      this.entries.push({ object: line, life: 0.12, maxLife: 0.12 });

      if (trace.hitPlayer) {
        const impact = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 7, 6),
          new THREE.MeshBasicMaterial({ color: 0xffeed1, transparent: true, opacity: 0.95 }),
        );
        impact.position.copy(this.scratchEnd);
        this.scene.add(impact);
        this.entries.push({ object: impact, life: 0.18, maxLife: 0.18 });
      }
    }
  }

  update(deltaSeconds: number): void {
    for (let index = this.entries.length - 1; index >= 0; index -= 1) {
      const entry = this.entries[index];
      entry.life -= deltaSeconds;
      const opacity = Math.max(0, entry.life / entry.maxLife);
      const material = (entry.object as THREE.Line | THREE.Mesh).material;
      if (Array.isArray(material)) {
        for (const item of material) {
          if ('opacity' in item) item.opacity = opacity;
        }
      } else if ('opacity' in material) {
        material.opacity = opacity;
      }
      if (entry.life <= 0) {
        this.scene.remove(entry.object);
        const geometry = (entry.object as THREE.Line | THREE.Mesh).geometry;
        geometry.dispose();
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
        this.entries.splice(index, 1);
      }
    }
  }

  dispose(): void {
    for (const entry of this.entries) {
      this.scene.remove(entry.object);
      const renderable = entry.object as THREE.Line | THREE.Mesh;
      renderable.geometry.dispose();
      if (Array.isArray(renderable.material)) renderable.material.forEach((material) => material.dispose());
      else renderable.material.dispose();
    }
    this.entries.length = 0;
  }
}
