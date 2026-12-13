import * as THREE from 'three';

function labelSprite(name: string, accent: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) return new THREE.Sprite();

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'rgba(20, 28, 31, 0.88)';
  context.beginPath();
  context.roundRect(14, 18, 484, 92, 12);
  context.fill();
  context.strokeStyle = accent;
  context.lineWidth = 5;
  context.stroke();
  context.fillStyle = '#eee8d9';
  context.font = '700 43px Arial, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(name.slice(0, 18), 256, 66);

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
}

/** A stylized, readable operator silhouette; intentionally non-photoreal and non-weaponized. */
export function createAvatar(name: string, accentHex: string): AvatarView {
  const accent = new THREE.Color(accentHex);
  const armor = new THREE.MeshStandardMaterial({ color: 0x46535a, roughness: 0.78, metalness: 0.34 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c252a, roughness: 0.72, metalness: 0.42 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0x303b3e, roughness: 0.96, metalness: 0.04 });
  const accentMaterial = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.28, roughness: 0.58, metalness: 0.2 });
  const visor = new THREE.MeshStandardMaterial({ color: 0x9dbdb9, emissive: 0x234a4a, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.58 });
  const pale = new THREE.MeshStandardMaterial({ color: 0xb7b19f, roughness: 0.82, metalness: 0.08 });

  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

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

  // Shoulder caps, segmented arms, gloves and utility forearm guards.
  for (const side of [-1, 1]) {
    addPart(rig, new THREE.SphereGeometry(0.19, 8, 6), armor, side * 0.43, 1.48, 0);
    addPart(rig, new THREE.BoxGeometry(0.25, 0.12, 0.24), accentMaterial, side * 0.43, 1.54, -0.015);
    addPart(rig, new THREE.CapsuleGeometry(0.105, 0.35, 3, 6), fabric, side * 0.47, 1.15, -0.01, 0, 0, side * -0.1);
    addPart(rig, new THREE.BoxGeometry(0.17, 0.2, 0.18), armor, side * 0.48, 0.94, -0.045, 0, 0, side * -0.08);
    addPart(rig, new THREE.BoxGeometry(0.14, 0.16, 0.14), dark, side * 0.48, 0.78, -0.05);
    addPart(rig, new THREE.BoxGeometry(0.19, 0.13, 0.18), dark, side * 0.48, 0.67, -0.08);

    // Leg silhouette: thigh, knee guard, shin and boot are individually readable at range.
    addPart(rig, new THREE.CapsuleGeometry(0.13, 0.3, 3, 6), fabric, side * 0.17, 0.42, 0);
    addPart(rig, new THREE.BoxGeometry(0.2, 0.19, 0.16), armor, side * 0.17, 0.39, -0.08);
    addPart(rig, new THREE.CapsuleGeometry(0.115, 0.22, 3, 6), dark, side * 0.17, 0.19, 0.005);
    addPart(rig, new THREE.BoxGeometry(0.25, 0.14, 0.38), armor, side * 0.17, 0.075, -0.07);
    addPart(rig, new THREE.BoxGeometry(0.2, 0.055, 0.08), accentMaterial, side * 0.17, 0.105, -0.22);
  }

  // Chest straps and side pouches break up the torso silhouette.
  addPart(rig, new THREE.BoxGeometry(0.075, 0.55, 0.035), pale, -0.19, 1.18, -0.278, 0, 0, -0.16);
  addPart(rig, new THREE.BoxGeometry(0.075, 0.55, 0.035), pale, 0.19, 1.18, -0.278, 0, 0, 0.16);
  addPart(rig, new THREE.BoxGeometry(0.17, 0.19, 0.14), dark, -0.28, 0.92, -0.03);
  addPart(rig, new THREE.BoxGeometry(0.17, 0.19, 0.14), dark, 0.28, 0.92, -0.03);

  root.add(labelSprite(name, accentHex));
  return { root, target: new THREE.Vector3(), targetYaw: 0 };
}
