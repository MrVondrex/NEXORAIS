import * as THREE from 'three';
import { getWeaponDefinition, type WeaponId } from '../../../../packages/shared/src/weapons.js';

export interface ShotEffectPayload {
  shooterId: string;
  weaponId: WeaponId;
  start: [number, number, number];
  traces: Array<{ end: [number, number, number]; hitPlayer: boolean }>;
}

type Trail=THREE.Line<THREE.BufferGeometry,THREE.LineBasicMaterial>;
type Impact=THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>;
interface EffectEntry {
  object:Trail|Impact;
  life:number;
  maxLife:number;
}

export class CombatEffects {
  private readonly entries:EffectEntry[]=[];
  private readonly trails:Trail[]=[];
  private readonly impacts:Impact[]=[];
  private readonly sphere=new THREE.SphereGeometry(0.085,7,6);

  constructor(private readonly scene:THREE.Scene){}

  private newTrail():Trail {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3).setUsage(THREE.DynamicDrawUsage));
    const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({transparent:true,depthWrite:false}));
    line.frustumCulled=false;
    return line;
  }

  spawnShot(payload:ShotEffectPayload):void {
    const weapon=getWeaponDefinition(payload.weaponId);
    if(!weapon)return;
    for(const trace of payload.traces){
      const line=this.trails.pop()??this.newTrail();
      const position=line.geometry.getAttribute('position');
      position.setXYZ(0,...payload.start);
      position.setXYZ(1,...trace.end);
      position.needsUpdate=true;
      line.geometry.computeBoundingSphere();
      line.material.color.setHex(weapon.color);
      line.material.opacity=.88;
      this.scene.add(line);
      this.entries.push({object:line,life:.12,maxLife:.12});
      if(trace.hitPlayer){
        const impact=this.impacts.pop()??new THREE.Mesh(this.sphere,
          new THREE.MeshBasicMaterial({color:0xffeed1,transparent:true}));
        impact.position.set(...trace.end);
        impact.material.opacity=.95;
        this.scene.add(impact);
        this.entries.push({object:impact,life:.18,maxLife:.18});
      }
    }
  }

  update(deltaSeconds:number):void {
    for(let index=this.entries.length-1;index>=0;index--){
      const entry=this.entries[index];
      entry.life-=deltaSeconds;
      const object=entry.object;
      object.material.opacity=Math.max(0,entry.life/entry.maxLife);
      if(entry.life>0)continue;
      object.removeFromParent();
      // Cap only the idle pool. Bursts always show all traces and impacts.
      if(object instanceof THREE.Line){
        if(this.trails.length<64)this.trails.push(object);
        else {object.geometry.dispose();object.material.dispose()}
      }else if(this.impacts.length<32)this.impacts.push(object);
      else object.material.dispose();
      this.entries[index]=this.entries[this.entries.length-1];
      this.entries.pop();
    }
  }

  dispose():void {
    this.update(Infinity);
    for(const line of this.trails){line.geometry.dispose();line.material.dispose()}
    for(const impact of this.impacts)impact.material.dispose();
    this.sphere.dispose();
    this.trails.length=this.impacts.length=0;
  }
}
