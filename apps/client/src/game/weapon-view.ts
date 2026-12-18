import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { paint } from './surfaces.js';
import type { WeaponId } from '../../../../packages/shared/src/weapons.js';

export interface WeaponView {
  setWeapon: (weaponId: WeaponId) => void;
  trigger: () => void;
  beginReload: (durationMs: number) => void;
  update: (deltaSeconds: number) => void;
}

const materials = {
  violet: new THREE.MeshStandardMaterial({color:0xbea2ff,emissive:0x823fff,emissiveIntensity:1.1}),
  ice: new THREE.MeshStandardMaterial({color:0x81ffe7,emissive:0x15bfae,emissiveIntensity:1.3}),
  shell: new THREE.MeshStandardMaterial({ color: 0x48535a, roughness: 0.52, metalness: 0.12 }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xb39773, roughness: 0.59, metalness: 0.14 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a3337, roughness: 0.6, metalness: 0.08 }),
  pale: new THREE.MeshStandardMaterial({ color: 0xc7d0c7, roughness: 0.48, metalness: 0.24 }),
  cyan: new THREE.MeshStandardMaterial({ color: 0x67c9cd, emissive: 0x196873, emissiveIntensity: 0.72, roughness: 0.24, metalness: 0.28 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xffb46c, emissive: 0x9d4b18, emissiveIntensity: 1.0, roughness: 0.26, metalness: 0.24 }),
  green: new THREE.MeshStandardMaterial({ color: 0x8de3b4, emissive: 0x2a8057, emissiveIntensity: 1.1, roughness: 0.25, metalness: 0.3 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x9bbcff, emissive: 0x3b5fba, emissiveIntensity: 1.25, roughness: 0.2, metalness: 0.3 }),
  flash: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }),
};

const weaponAccent = (id: WeaponId): THREE.Material => {
  switch (id) {
    case 'echo': return materials.violet;
    case 'aurora': return materials.ice;
    case 'pulsar': return materials.cyan;
    case 'shard': return materials.amber;
    case 'vector': return materials.green;
    case 'nova': return materials.amber;
    case 'specter': return materials.blue;
  }
};

function addBox(
  group: THREE.Group,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  rotationZ = 0,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, Math.min(0.018, height*0.22, width*0.22, depth*0.22)), material);
  mesh.position.set(x, y, z);
  mesh.rotation.z = rotationZ;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  return mesh;
}

function addCylinder(
  group: THREE.Group,
  radiusTop: number,
  radiusBottom: number,
  length: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  radialSegments = 10,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, length, radialSegments),
    material,
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  group.add(mesh);
  return mesh;
}

function addEmitter(group: THREE.Group, x: number, y: number, z: number, material: THREE.Material, size = 0.09): THREE.Group {
  const emitter = new THREE.Group();
  emitter.position.set(x, y, z);
  addCylinder(emitter, size, size, 0.12, 0, 0, 0, materials.dark, 8);
  addCylinder(emitter, size * 0.68, size * 0.68, 0.14, 0, 0, -0.075, material, 8);
  const aperture = new THREE.Mesh(new THREE.CircleGeometry(size * 0.48, 12), materials.flash);
  aperture.position.z = -0.15;
  emitter.add(aperture);
  group.add(emitter);
  return emitter;
}

function createModel(id: WeaponId): { model: THREE.Group; flash: THREE.Group } {
  const model = new THREE.Group();
  const accent = weaponAccent(id);

  // Shared NEXORA chassis language: ceramic cheek plates, dark alloy core and exposed energy conduits.
  addBox(model, 0.19, 0.2, 0.5, 0, 0, -0.04, materials.shell);
  addBox(model, 0.215, 0.075, 0.34, 0, 0.115, -0.07, materials.ceramic);
  addBox(model, 0.13, 0.25, 0.19, 0, -0.19, 0.1, materials.dark, -0.12);
  addBox(model, 0.07, 0.12, 0.16, 0, -0.11, 0.1, accent);
  addBox(model, 0.045, 0.06, 0.28, 0, 0.075, -0.29, accent);

  // Recessed status display and colored charge bars on the fictional NEXORA shell.
  const badge = paint(128, c => {
    c.fillStyle = '#20292c';
    c.fillRect(0,0,128,128);
    c.fillStyle = '#b3aa93';
    c.font = 'italic 900 57px Arial';
    c.textAlign = 'center';
    c.fillText('N',64,63);
    c.font = 'bold 15px monospace';
    c.fillText('NX / 09',64,88);
    c.fillStyle = '#68d7cb';
    for (let i=0;i<5;i++) c.fillRect(27+i*16,102,11,5);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.117,0.117), new THREE.MeshBasicMaterial({map:badge}));
  screen.position.set(0,0,0.218);
  model.add(screen);
  addBox(model,0.151,0.147,0.025,0,0,0.201,materials.dark);
  for (const side of [-1,1]) {
    addBox(model,0.026,0.138,0.31,side*0.099,-0.011,0.022,materials.ceramic);
    for (let j=0;j<5;j++) addBox(model,0.023,0.077,0.017,side*0.108,0.004,-0.089+j*0.045,materials.dark);
    addBox(model,0.016,0.012,0.15,side*0.112,-0.047,0.01,accent);
  }

  if (id === 'echo') {
    for (const sign of [-1,1]) {
      addBox(model,0.13,0.16,0.48,sign*0.113,0.06,-0.24,materials.pale,0.12*sign);
      for (let i=0;i<4;i++) addBox(model,0.075,0.025,0.04,sign*0.115,0.15,-0.13-i*0.085,accent);
      addEmitter(model,sign*0.113,0.065,-0.5,accent,0.075);
    }
  } else if (id === 'aurora') {
    addBox(model,0.14,0.12,0.64,0,0.04,-0.31,materials.dark);
    for(let i=0;i<3;i++) {
      const ring=new THREE.Mesh(new THREE.TorusGeometry(0.124-i*0.015,0.016,5,8),accent);
      ring.position.set(0,0.085,-0.21-i*0.135);
      model.add(ring);
    }
    addBox(model,0.065,0.065,0.48,0,0.11,-0.37,accent,Math.PI/4);
    addEmitter(model,0,0.06,-0.66,accent,0.06);
  } else if (id === 'pulsar') {
    // Balanced carbine silhouette: long clean spine with twin cooling rails and a single focused emitter.
    addBox(model, 0.1, 0.1, 0.42, 0, 0.01, -0.39, materials.shell);
    addBox(model, 0.035, 0.055, 0.48, -0.11, 0.06, -0.28, materials.ceramic);
    addBox(model, 0.035, 0.055, 0.48, 0.11, 0.06, -0.28, materials.ceramic);
    addBox(model, 0.22, 0.035, 0.22, 0, 0.16, -0.06, materials.dark);
    addBox(model, 0.148, 0.03, 0.17, 0, 0.182, -0.08, materials.shell);
    for (let j=0;j<4;j++) addBox(model,0.12,0.012,0.017,0,0.197,-0.14+j*0.035,j === 3 ? accent : materials.ceramic);
    addEmitter(model, 0, 0.015, -0.66, accent, 0.085);
  } else if (id === 'shard') {
    // Three separated prism apertures create a wide triangular silhouette.
    addBox(model, 0.28, 0.18, 0.36, 0, 0.02, -0.2, materials.shell);
    addBox(model, 0.34, 0.06, 0.24, 0, 0.13, -0.3, materials.ceramic);
    addBox(model, 0.08, 0.16, 0.22, -0.2, 0, -0.23, materials.dark, -0.2);
    addBox(model, 0.08, 0.16, 0.22, 0.2, 0, -0.23, materials.dark, 0.2);
    addEmitter(model, -0.115, 0.02, -0.51, accent, 0.072);
    addEmitter(model, 0, 0.055, -0.56, accent, 0.082);
    addEmitter(model, 0.115, 0.02, -0.51, accent, 0.072);
  } else if (id === 'vector') {
    // Compact repeater with offset side cells and a visible fast-cycling energy spine.
    addBox(model, 0.17, 0.17, 0.42, 0, 0, -0.17, materials.shell);
    addBox(model, 0.07, 0.12, 0.3, -0.15, 0.025, -0.2, materials.dark, 0.08);
    addBox(model, 0.07, 0.12, 0.3, 0.15, 0.025, -0.2, materials.dark, -0.08);
    addBox(model, 0.06, 0.075, 0.37, 0, 0.13, -0.28, accent);
    addCylinder(model, 0.07, 0.09, 0.25, 0, 0, -0.48, materials.ceramic, 8);
    addEmitter(model, 0, 0, -0.62, accent, 0.065);
  } else if (id === 'nova') {
    // Heavy impact emitter: broad armored shoulders around a hexagonal energy coil.
    addBox(model, 0.29, 0.23, 0.44, 0, 0.015, -0.2, materials.shell);
    addBox(model, 0.37, 0.075, 0.27, 0, 0.16, -0.25, materials.ceramic);
    addBox(model, 0.1, 0.16, 0.38, -0.21, 0, -0.22, materials.dark, -0.16);
    addBox(model, 0.1, 0.16, 0.38, 0.21, 0, -0.22, materials.dark, 0.16);
    addCylinder(model, 0.14, 0.14, 0.18, 0, 0.02, -0.49, materials.dark, 8);
    addCylinder(model, 0.115, 0.115, 0.2, 0, 0.02, -0.57, accent, 8);
    addEmitter(model, 0, 0.02, -0.69, accent, 0.1);
  } else {
    // Precision phase beam: slim extended barrel, elevated phase optic and a narrow emitter.
    addBox(model, 0.14, 0.12, 0.68, 0, 0.005, -0.29, materials.shell);
    addBox(model, 0.18, 0.05, 0.3, 0, 0.1, -0.2, materials.ceramic);
    addCylinder(model, 0.065, 0.065, 0.26, 0, 0.16, -0.12, materials.dark, 8);
    addCylinder(model, 0.048, 0.048, 0.12, 0, 0.16, -0.31, accent, 8);
    addBox(model, 0.035, 0.04, 0.5, 0, 0.06, -0.47, materials.ceramic);
    addEmitter(model, 0, 0, -0.72, accent, 0.055);
  }

  // A small non-physical flash is hidden until the local player fires.
  const flash = new THREE.Group();
  flash.position.set(0, 0.02, id === 'specter' ? -0.72 : id === 'nova' ? -0.69 : id === 'shard' ? -0.56 : id === 'vector' ? -0.62 : -0.66);
  const flare = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), materials.flash);
  flare.scale.set(0.8, 0.8, 2.2);
  flash.add(flare);
  const flareLight = new THREE.PointLight(0xffffff, 1.4, 2.2, 2);
  flash.add(flareLight);
  flash.visible = false;
  model.add(flash);

  // Bake rigid parts by material. Leave the muzzle flash, light and transparent
  // aperture independent so their visibility, depth sorting and recoil stay intact.
  const parts=new Map<THREE.Material,THREE.BufferGeometry[]>();
  model.updateMatrixWorld(true);
  const originals:THREE.Mesh[]=[];
  model.traverse(child=>{
    if(!(child instanceof THREE.Mesh) || child.material.transparent) return;
    const bucket=parts.get(child.material)??[];
    let geometry=child.geometry;
    if(geometry.index){
      geometry=child.geometry.toNonIndexed();
      child.geometry.dispose();
    }
    bucket.push(geometry.applyMatrix4(child.matrixWorld));
    parts.set(child.material,bucket);
    originals.push(child);
  });
  for(const mesh of originals)mesh.removeFromParent();
  for(const [material,bucket] of parts){
    const geometry=bucket.length===1?bucket[0]:mergeGeometries(bucket,false);
    if(bucket.length>1)for(const g of bucket)g.dispose();
    const group=new THREE.Mesh(geometry,material);
    group.renderOrder=-2;
    group.matrixAutoUpdate=false;
    model.add(group);
  }
  return { model, flash };
}

export function createWeaponView(camera: THREE.PerspectiveCamera): WeaponView {
  const root = new THREE.Group();
  root.position.set(0.34, -0.28, -0.58);
  root.scale.setScalar(0.8);
  camera.add(root);

  const models = new Map<WeaponId, { model: THREE.Group; flash: THREE.Group }>();


  let activeWeapon: WeaponId = 'pulsar';
  let recoil = 0;
  let flashRemaining = 0;
  let reloadDuration = 0;
  let reloadRemaining = 0;

  const applyWeapon = (weaponId: WeaponId): void => {
    const existing = models.get(activeWeapon);
    if (existing) root.remove(existing.model);
    activeWeapon = weaponId;
    if (!models.has(activeWeapon)) models.set(activeWeapon, createModel(activeWeapon));
    const next = models.get(activeWeapon);
    if (next) root.add(next.model);
    recoil = 0;
    flashRemaining = 0;
    reloadRemaining = 0;
  };

  applyWeapon(activeWeapon);

  return {
    setWeapon: applyWeapon,
    trigger() {
      recoil = Math.min(1, recoil + (activeWeapon === 'nova' ? 0.95 : activeWeapon === 'specter' ? 0.72 : 0.5));
      flashRemaining = 0.075;
      const active = models.get(activeWeapon);
      if (active) active.flash.visible = true;
    },
    beginReload(durationMs) {
      if (reloadRemaining > 0) return;
      reloadDuration = Math.max(300, durationMs) / 1000;
      reloadRemaining = reloadDuration;
    },
    update(deltaSeconds) {
      recoil = Math.max(0, recoil - deltaSeconds * 5.4);
      if (flashRemaining > 0) {
        flashRemaining = Math.max(0, flashRemaining - deltaSeconds);
        const active = models.get(activeWeapon);
        if (active) active.flash.visible = flashRemaining > 0;
      }
      if (reloadRemaining > 0) reloadRemaining = Math.max(0, reloadRemaining - deltaSeconds);

      const reloadProgress = reloadDuration > 0 && reloadRemaining > 0
        ? 1 - reloadRemaining / reloadDuration
        : 0;
      const reloadTilt = Math.sin(reloadProgress * Math.PI) * (reloadRemaining > 0 ? 0.42 : 0);
      root.position.set(0.31, -0.306 - Math.sin(reloadProgress * Math.PI) * 0.13, -0.548 + recoil * 0.072);
      root.rotation.set(0.065 - recoil * 0.075 + reloadTilt, 0.218, -0.075 - reloadTilt * 0.42);
      if (reloadRemaining === 0) reloadDuration = 0;

      const active = models.get(activeWeapon);
      if (active) {
        active.model.rotation.y = Math.sin(performance.now() * 0.0016) * 0.003;
      }
    },
  };
}
