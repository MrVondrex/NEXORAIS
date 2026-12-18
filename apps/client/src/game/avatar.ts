import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function labelSprite(name: string, accent: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) return new THREE.Sprite();

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'rgba(20, 28, 31, 0.88)';
  context.beginPath();
  if (context.roundRect) context.roundRect(14, 18, 484, 92, 12);
  else context.rect(14, 18, 484, 92);
  context.fill();
  context.strokeStyle = accent;
  context.lineWidth = 5;
  context.stroke();
  context.fillStyle = '#eee8d9';
  context.font = '700 43px Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(name.slice(0, 18), 256, 66, 440);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(2.05, 0.52, 1);
  sprite.position.y = 2.58;
  return sprite;
}

function addPart(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  rotationX = 0,
  rotationY = 0,
  rotationZ = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotationX, rotationY, rotationZ);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export interface AvatarView {
  root: THREE.Group;
  target: THREE.Vector3;
  targetYaw: number;
  updateStride: (deltaSeconds: number) => void;
  dispose: () => void;
}

/** A stylized, readable operator silhouette; with independent leg joints. */
export function createAvatar(name: string, accentHex: string, lite=false): AvatarView {
  if (lite) {
    const root=new THREE.Group(), rig=new THREE.Group();
    root.add(rig);
    // Match the Canvas silhouette without allocating a full animated mesh or a name texture.
    const material=new THREE.MeshBasicMaterial();
    addPart(rig,new THREE.BoxGeometry(.60,.54,.48),material,0,1.90,0);
    addPart(rig,new THREE.BoxGeometry(.84,.84,.53),material,0,1.20,0);
    for (const side of [-1,1]) addPart(rig,new THREE.BoxGeometry(.26,.85,.36),material,.2*side,.425,0);
    return {root,target:new THREE.Vector3(),targetYaw:0,updateStride(){},dispose(){root.removeFromParent();rig.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()});material.dispose()}};
  }
  let template=rigTemplates.get(accentHex);
  if(!template){
    template=buildRig(accentHex);
    rigTemplates.set(accentHex,template);
  }
  const rig=template.clone();
  const legs=rig.children.filter(joint=>joint instanceof THREE.Group);
  const root=new THREE.Group();
  root.name=name;
  root.userData.operator=true;
  root.userData.accent=accentHex;
  root.add(rig);
  const label=labelSprite(name,accentHex);
  root.add(label);
  const dispose=()=>{
    root.removeFromParent();
    label.material.map?.dispose();
    label.material.dispose();
  };
  let previousX = 0, previousZ = 0, stride = 0, weight = 0;
  const updateStride = (delta: number): void => {
    const travel = Math.hypot(root.position.x - previousX, root.position.z - previousZ);
    previousX = root.position.x;
    previousZ = root.position.z;
    const moving = travel > 0.002 && travel < 1;
    if (moving) stride += travel * 3.2;
    weight += ((moving ? 1 : 0) - weight) * Math.min(1, delta*15);
    legs[0].rotation.x = Math.sin(stride) * weight * 0.57;
    legs[1].rotation.x = -legs[0].rotation.x;
    rig.position.y = Math.abs(Math.cos(stride)) * weight * 0.035;
    rig.rotation.z = Math.sin(stride) * weight * 0.026;
  };
  return { root, target: new THREE.Vector3(), targetYaw: 0, updateStride, dispose };
}


// One immutable set of meshes per team colour. Clones animate independently.
// The scene keeps the same material parameters, surfaces and raycast triangles.
const rigTemplates=new Map<string,THREE.Group>();
function buildRig(accentHex:string){
  const accent = new THREE.Color(accentHex);
  const armor = new THREE.MeshStandardMaterial({ color: 0x46535a, roughness: 0.78, metalness: 0.34 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c252a, roughness: 0.72, metalness: 0.42 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0x303b3e, roughness: 0.96, metalness: 0.04 });
  const accentMaterial = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.28, roughness: 0.58, metalness: 0.2 });
  const visor = new THREE.MeshStandardMaterial({ color: 0x9dbdb9, emissive: 0x234a4a, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.58 });
  const pale = new THREE.MeshStandardMaterial({ color: 0xb7b19f, roughness: 0.82, metalness: 0.08 });

  const rig = new THREE.Group();

  // Torso, waist and layered chest protection.
  addPart(rig, new THREE.CapsuleGeometry(0.31, 0.62, 4, 8), fabric, 0, 1.12, 0);
  addPart(rig, new THREE.BoxGeometry(0.58, 0.52, 0.25), armor, 0, 1.27, -0.12);
  addPart(rig, new THREE.BoxGeometry(0.43, 0.24, 0.055), dark, 0, 1.48, -0.265);
  addPart(rig, new THREE.BoxGeometry(0.21, 0.075, 0.035), accentMaterial, 0, 1.49, -0.302);
  addPart(rig, new THREE.CylinderGeometry(0.25, 0.28, 0.2, 8), dark, 0, 0.73, 0);
  addPart(rig, new THREE.BoxGeometry(0.66, 0.17, 0.3), armor, 0, 0.66, 0);

  // Helmet with a broad visor and identifiable side modules.
  addPart(rig, new THREE.CylinderGeometry(0.22, 0.25, 0.15, 8), dark, 0, 1.77, 0);
  addPart(rig, new THREE.SphereGeometry(0.255, 10, 7), armor, 0, 1.94, 0);
  addPart(rig, new THREE.BoxGeometry(0.38, 0.12, 0.13), visor, 0, 1.94, -0.215);
  addPart(rig, new THREE.BoxGeometry(0.44, 0.075, 0.24), dark, 0, 2.12, 0.015);
  addPart(rig, new THREE.CylinderGeometry(0.085, 0.085, 0.13, 8), accentMaterial, -0.275, 1.91, 0, 0, 0, Math.PI / 2);
  addPart(rig, new THREE.CylinderGeometry(0.085, 0.085, 0.13, 8), accentMaterial, 0.275, 1.91, 0, 0, 0, Math.PI / 2);

  // Backpack and its two visible utility canisters.
  addPart(rig, new THREE.BoxGeometry(0.46, 0.61, 0.23), dark, 0, 1.17, 0.28);
  addPart(rig, new THREE.BoxGeometry(0.33, 0.29, 0.08), armor, 0, 1.29, 0.42);
  for (const side of [-1, 1]) {
    addPart(rig, new THREE.CylinderGeometry(0.07, 0.07, 0.48, 7), pale, side * 0.19, 1.2, 0.31);
    addPart(rig, new THREE.BoxGeometry(0.09, 0.08, 0.08), accentMaterial, side * 0.19, 1.48, 0.31);
  }

  const legs: THREE.Group[] = [];
  // Shoulder caps, segmented arms, gloves and utility forearm guards.
  for (const side of [-1, 1]) {
    addPart(rig, new THREE.SphereGeometry(0.19, 8, 6), armor, side * 0.43, 1.48, 0);
    addPart(rig, new THREE.BoxGeometry(0.25, 0.12, 0.24), accentMaterial, side * 0.43, 1.54, -0.015);
    addPart(rig, new THREE.CapsuleGeometry(0.108, 0.26, 3, 6), fabric, side*0.43, 1.32, -0.09, 0.55);
    addPart(rig, new THREE.CapsuleGeometry(0.105, 0.26, 3, 6), armor, side*0.31, 1.24, -0.32, 1.95, side*0.72);
    addPart(rig, new THREE.BoxGeometry(0.18, 0.18, 0.21), dark, side*0.17, 1.32, -0.46);
    const leg = new THREE.Group();
    leg.position.y = 0.65;
    legs.push(leg);
    rig.add(leg);
    // Leg silhouette: thigh, knee guard, shin and boot are individually readable at range.
    addPart(leg, new THREE.CapsuleGeometry(0.13, 0.3, 3, 6), fabric, side * 0.17, 0.42, 0);
    addPart(leg, new THREE.BoxGeometry(0.2, 0.19, 0.16), armor, side * 0.17, 0.39, -0.08);
    addPart(leg, new THREE.CapsuleGeometry(0.115, 0.22, 3, 6), dark, side * 0.17, 0.19, 0.005);
    addPart(leg, new THREE.BoxGeometry(0.25, 0.14, 0.38), armor, side * 0.17, 0.075, -0.07);
    addPart(leg, new THREE.BoxGeometry(0.2, 0.055, 0.08), accentMaterial, side * 0.17, 0.105, -0.22);
    for (const part of leg.children) part.position.y -= 0.65;
  }

  // Chest straps and side pouches break up the torso silhouette.
  addPart(rig, new THREE.BoxGeometry(0.075, 0.55, 0.035), pale, -0.19, 1.18, -0.278, 0, 0, -0.16);
  addPart(rig, new THREE.BoxGeometry(0.075, 0.55, 0.035), pale, 0.19, 1.18, -0.278, 0, 0, 0.16);
  addPart(rig, new THREE.BoxGeometry(0.17, 0.19, 0.14), dark, -0.28, 0.92, -0.03);
  addPart(rig, new THREE.BoxGeometry(0.17, 0.19, 0.14), dark, 0.28, 0.92, -0.03);

  addPart(rig, new THREE.BoxGeometry(0.23, 0.19, 0.65), dark, 0.04, 1.37, -0.54);
  addPart(rig, new THREE.BoxGeometry(0.16, 0.10, 0.4), armor, 0.04, 1.49, -0.58);
  addPart(rig, new THREE.BoxGeometry(0.13, 0.07, 0.03), accentMaterial, 0.04, 1.38, -0.87);
  // All parts of a joint share the same transform. Keep material data
  // per vertex to render one mesh per joint, including for raycasts.
  for (const joint of [rig, ...legs]) {
    const pieces:THREE.BufferGeometry[]=[];
    for (const mesh of [...joint.children]) {
      if (!(mesh instanceof THREE.Mesh)) continue;
      mesh.updateMatrix();
      const geo=mesh.geometry.applyMatrix4(mesh.matrix);
      const mat=mesh.material as THREE.MeshStandardMaterial;
      const count=geo.attributes.position.count;
      const albedo=new THREE.BufferAttribute(new Float32Array(count*4),4);
      const emission=new THREE.BufferAttribute(new Float32Array(count*4),4);
      const color=mat.color, light=mat.emissive.clone().multiplyScalar(mat.emissiveIntensity);
      for(let i=0;i<count;i++){
        albedo.setXYZW(i,color.r,color.g,color.b,mat.roughness);
        emission.setXYZW(i,light.r,light.g,light.b,mat.metalness);
      }
      geo.setAttribute('suitSurface',albedo);
      geo.setAttribute('suitGlow',emission);
      pieces.push(geo);
      joint.remove(mesh);
    }
    const part=addPart(joint,mergeGeometries(pieces,false),operatorMaterial(),0,0,0);
    part.matrixAutoUpdate=false;
    pieces.forEach(geometry=>geometry.dispose());
  }
  for(const material of [armor,dark,fabric,accentMaterial,visor,pale])material.dispose();
  return rig;
}

let sharedSuit:THREE.MeshStandardMaterial|undefined;
function operatorMaterial(){
  if(sharedSuit)return sharedSuit;
  const material=new THREE.MeshStandardMaterial();
  // Retain Three's lighting, fog, normal handling and shadow kernels. The
  // values that used to be per-draw uniforms are constant over each triangle.
  material.onBeforeCompile=shader=>{
    const varyings='flat varying vec4 vSuitSurface; flat varying vec4 vSuitGlow;\n';
    shader.vertexShader=varyings+'attribute vec4 suitSurface; attribute vec4 suitGlow;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvSuitSurface=suitSurface;vSuitGlow=suitGlow;');
    shader.fragmentShader=varyings+shader.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb=vSuitSurface.rgb;totalEmissiveRadiance=vSuitGlow.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSuitSurface.w;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSuitGlow.w;');
  };
  material.customProgramCacheKey=()=>'nexora-operator-v1';
  sharedSuit=material;
  return material;
}
