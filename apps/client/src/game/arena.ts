import * as THREE from 'three';
import { SOLID_BLOCKS } from '../../../../packages/shared/src/arena.js';

/**
 * DUSTLINE-09 visual pass.
 * Art direction: readable classic arena layout with a modern, restrained industrial finish.
 * Repeated details are instanced; the scene intentionally avoids expensive real-time shadows.
 */

function seededTexture(base: string, seed: number, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is required to create NEXORA surface textures.');

  context.fillStyle = base;
  context.fillRect(0, 0, 512, 512);

  let state = seed >>> 0;
  const random = (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };

  for (let index = 0; index < 6200; index += 1) {
    const shade = random() > 0.5 ? 255 : 0;
    const alpha = 0.025 + random() * 0.075;
    context.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha})`;
    const size = 1 + random() * 2.2;
    context.fillRect(random() * 512, random() * 512, size, size);
  }

  context.strokeStyle = 'rgba(24, 31, 34, 0.12)';
  context.lineWidth = 2;
  context.strokeRect(8, 8, 496, 496);
  context.strokeStyle = 'rgba(245, 238, 220, 0.12)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, 255);
  context.lineTo(512, 255);
  context.moveTo(255, 0);
  context.lineTo(255, 512);
  context.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = 4;
  return texture;
}

const concreteMap = seededTexture('#a69f8e', 901, 3, 3);
const floorMap = seededTexture('#827f73', 907, 5, 5);
const paintMap = seededTexture('#465158', 913, 2, 2);

const material = {
  concrete: new THREE.MeshStandardMaterial({ map: concreteMap, roughness: 0.94, metalness: 0.04 }),
  floor: new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.98, metalness: 0.02 }),
  dark: new THREE.MeshStandardMaterial({ map: paintMap, color: 0xadb8ba, roughness: 0.78, metalness: 0.42 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x68757a, roughness: 0.52, metalness: 0.72 }),
  shadow: new THREE.MeshStandardMaterial({ color: 0x222b2e, roughness: 0.85, metalness: 0.24 }),
  teal: new THREE.MeshStandardMaterial({ color: 0x4d9994, emissive: 0x173f3d, emissiveIntensity: 0.42, roughness: 0.48, metalness: 0.34 }),
  tealGlass: new THREE.MeshStandardMaterial({ color: 0x315e61, emissive: 0x102d30, emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.62 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xd69a4e, roughness: 0.7, metalness: 0.18 }),
  pale: new THREE.MeshStandardMaterial({ color: 0xd2c7ad, roughness: 0.84, metalness: 0.06 }),
  black: new THREE.MeshStandardMaterial({ color: 0x141c20, roughness: 0.76, metalness: 0.38 }),
};

function addBox(
  scene: THREE.Scene,
  surface: THREE.Material,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function addCylinder(
  scene: THREE.Scene,
  surface: THREE.Material,
  x: number,
  y: number,
  z: number,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments = 10,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), surface);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

function addInstancedBoxes(
  scene: THREE.Scene,
  surface: THREE.Material,
  positions: readonly THREE.Vector3[],
  width: number,
  height: number,
  depth: number,
): void {
  if (positions.length === 0) return;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(width, height, depth), surface, positions.length);
  const dummy = new THREE.Object3D();
  positions.forEach((position, index) => {
    dummy.position.copy(position);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function addWallRun(scene: THREE.Scene, horizontal: boolean, coordinate: number): void {
  const inward = -Math.sign(coordinate);
  if (horizontal) {
    addBox(scene, material.concrete, 0, 2.62, coordinate, 52, 5.24, 0.9);
    addBox(scene, material.shadow, 0, 0.38, coordinate + inward * 0.48, 52, 0.76, 0.12);
    addBox(scene, material.steel, 0, 5.1, coordinate, 52, 0.24, 1.05);
    addBox(scene, material.teal, 0, 4.64, coordinate + inward * 0.49, 48, 0.055, 0.045);

    const pilasters: THREE.Vector3[] = [];
    for (let x = -23; x <= 23; x += 5.75) pilasters.push(new THREE.Vector3(x, 2.58, coordinate + inward * 0.49));
    addInstancedBoxes(scene, material.pale, pilasters, 0.18, 4.45, 0.08);

    const vents: THREE.Vector3[] = [];
    for (let x = -20; x <= 20; x += 10) {
      for (let line = 0; line < 4; line += 1) vents.push(new THREE.Vector3(x, 2.12 + line * 0.14, coordinate + inward * 0.56));
    }
    addInstancedBoxes(scene, material.black, vents, 1.35, 0.035, 0.035);
  } else {
    addBox(scene, material.concrete, coordinate, 2.62, 0, 0.9, 5.24, 52);
    addBox(scene, material.shadow, coordinate + inward * 0.48, 0.38, 0, 0.12, 0.76, 52);
    addBox(scene, material.steel, coordinate, 5.1, 0, 1.05, 0.24, 52);
    addBox(scene, material.teal, coordinate + inward * 0.49, 4.64, 0, 0.045, 0.055, 48);

    const pilasters: THREE.Vector3[] = [];
    for (let z = -23; z <= 23; z += 5.75) pilasters.push(new THREE.Vector3(coordinate + inward * 0.49, 2.58, z));
    addInstancedBoxes(scene, material.pale, pilasters, 0.08, 4.45, 0.18);

    const vents: THREE.Vector3[] = [];
    for (let z = -20; z <= 20; z += 10) {
      for (let line = 0; line < 4; line += 1) vents.push(new THREE.Vector3(coordinate + inward * 0.56, 2.12 + line * 0.14, z));
    }
    addInstancedBoxes(scene, material.black, vents, 0.035, 0.035, 1.35);
  }
}

function detailCoverBlock(scene: THREE.Scene, block: (typeof SOLID_BLOCKS)[number]): void {
  const { x, z, width, depth, height } = block;
  const halfDepth = depth / 2;
  const halfWidth = width / 2;

  // Heavy concrete shell with a steel foot and a distinct top coping.
  addBox(scene, material.shadow, x, 0.2, z, width + 0.24, 0.4, depth + 0.24);
  addBox(scene, material.concrete, x, height / 2, z, width, height, depth);
  addBox(scene, material.steel, x, height - 0.07, z, width + 0.16, 0.14, depth + 0.16);
  addBox(scene, material.teal, x, height - 0.15, z + halfDepth + 0.09, width * 0.52, 0.055, 0.035);

  // Front armor plate and its three inset ribs.
  addBox(scene, material.dark, x, Math.min(height - 0.72, 1.55), z + halfDepth + 0.025, width * 0.62, 0.72, 0.06);
  const ribs: THREE.Vector3[] = [];
  for (let line = 0; line < 3; line += 1) {
    ribs.push(new THREE.Vector3(x, Math.min(height - 0.58, 1.3) + line * 0.16, z + halfDepth + 0.065));
  }
  addInstancedBoxes(scene, material.steel, ribs, width * 0.48, 0.035, 0.025);

  // Small corner guards make each cover read as a designed prop, not a plain cube.
  for (const sideX of [-1, 1]) {
    addBox(scene, material.shadow, x + sideX * (halfWidth - 0.12), height * 0.52, z + halfDepth + 0.055, 0.12, height * 0.82, 0.1);
    addBox(scene, material.amber, x + sideX * (halfWidth - 0.12), height - 0.25, z + halfDepth + 0.11, 0.12, 0.12, 0.035);
  }

  // Rear armor and side rails keep every approach visually authored, not a single flat face.
  addBox(scene, material.dark, x, Math.min(height - 0.7, 1.52), z - halfDepth - 0.025, width * 0.58, 0.68, 0.06);
  for (const sideX of [-1, 1]) {
    addBox(scene, material.steel, x + sideX * (halfWidth + 0.025), height * 0.54, z, 0.06, height * 0.72, depth * 0.58);
    addBox(scene, material.amber, x + sideX * (halfWidth + 0.055), height - 0.22, z, 0.035, 0.12, depth * 0.22);
  }

  if (width >= 3.2 && depth <= 3.2) {
    // Freight housings receive a stronger silhouette: framed service doors, caution bands and ID plates.
    addBox(scene, material.shadow, x, height * 0.54, z + halfDepth + 0.09, width * 0.42, height * 0.48, 0.055);
    addBox(scene, material.steel, x, height * 0.54, z + halfDepth + 0.13, width * 0.34, height * 0.4, 0.035);
    for (let stripe = 0; stripe < 4; stripe += 1) {
      addBox(scene, material.amber, x - width * 0.15 + stripe * width * 0.1, height * 0.22, z + halfDepth + 0.155, 0.055, 0.36, 0.025);
    }
    addBox(scene, material.teal, x, height * 0.82, z + halfDepth + 0.14, width * 0.28, 0.075, 0.035);
    const fasteners: THREE.Vector3[] = [];
    for (const side of [-1, 1]) {
      for (const level of [0.38, 0.72]) fasteners.push(new THREE.Vector3(x + side * (width * 0.25), height * level, z + halfDepth + 0.16));
    }
    addInstancedBoxes(scene, material.pale, fasteners, 0.075, 0.075, 0.025);
  }
}

function addSign(scene: THREE.Scene, label: string, x: number, y: number, z: number, rotationY: number, accent = '#d69a4e'): void {
  const group = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.62, 0.12), material.shadow);
  group.add(board);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#202a2e';
    context.fillRect(0, 0, 512, 144);
    context.fillStyle = accent;
    context.fillRect(0, 0, 14, 144);
    context.fillStyle = '#e6dfcf';
    context.font = '700 60px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(label, 270, 75, 450);
    context.fillStyle = 'rgba(255,255,255,.16)';
    context.fillRect(24, 15, 460, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.06, 0.52), new THREE.MeshBasicMaterial({ map: texture }));
  face.position.z = 0.067;
  group.add(face);
  group.position.set(x, y, z);
  group.rotation.y = rotationY;
  scene.add(group);
}

function addLamp(scene: THREE.Scene, x: number, z: number, color: number): void {
  addBox(scene, material.shadow, x, 4.62, z, 0.22, 0.68, 0.22);
  addBox(scene, material.steel, x, 4.25, z, 0.44, 0.12, 0.44);
  const lensMaterial = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, roughness: 0.3 });
  addBox(scene, lensMaterial, x, 4.16, z, 0.3, 0.08, 0.3);
}

function addCenterRelay(scene: THREE.Scene): void {
  // The central landmark is intentionally asymmetrical, with a readable silhouette from every lane.
  addCylinder(scene, material.shadow, 0, 0.08, 0, 1.62, 1.72, 0.16, 8);
  addCylinder(scene, material.steel, 0, 0.19, 0, 1.48, 1.55, 0.08, 8);
  addBox(scene, material.shadow, 0, 2.6, 0, 2.8, 5.2, 2.8);
  addBox(scene, material.concrete, 0, 2.55, 0, 2.46, 4.82, 2.46);
  addBox(scene, material.dark, 0, 2.5, 1.255, 1.6, 2.7, 0.1);
  addBox(scene, material.tealGlass, 0, 2.54, 1.32, 1.23, 2.2, 0.045);
  addBox(scene, material.amber, 0, 5.02, 0, 3.1, 0.16, 3.1);
  addBox(scene, material.shadow, 0, 5.22, 0, 2.55, 0.16, 2.55);
  addCylinder(scene, material.teal, 0, 5.55, 0, 0.16, 0.2, 0.54, 8);

  for (const side of [-1, 1]) {
    addBox(scene, material.steel, side * 1.54, 2.35, 0, 0.13, 3.85, 0.13);
    addBox(scene, material.amber, side * 1.63, 2.35, 0, 0.055, 1.05, 0.055);
    addBox(scene, material.steel, 0, 2.35, side * 1.54, 0.13, 3.85, 0.13);
  }
  addSign(scene, 'NEXORA // MID', 0, 4.05, 1.43, 0, '#d69a4e');
}

function addFloorMarkings(scene: THREE.Scene): void {
  const mutedPaint = new THREE.MeshStandardMaterial({ color: 0xb5a67f, roughness: 0.95, metalness: 0.02 });
  const darkPaint = new THREE.MeshStandardMaterial({ color: 0x555d5a, roughness: 0.95 });
  const laneLines: THREE.Vector3[] = [];
  for (const axis of [-1, 1]) {
    for (let step = 0; step < 7; step += 1) {
      laneLines.push(new THREE.Vector3(axis * (4.9 + step * 1.15), 0.006, -20 + step * 0.1));
      laneLines.push(new THREE.Vector3(axis * (4.9 + step * 1.15), 0.006, 20 - step * 0.1));
    }
  }
  addInstancedBoxes(scene, mutedPaint, laneLines, 0.08, 0.012, 2.6);

  for (const z of [-17, 17]) {
    addBox(scene, darkPaint, 0, 0.006, z, 5.2, 0.012, 0.13);
    addBox(scene, mutedPaint, 0, 0.008, z, 2.2, 0.014, 0.055);
  }

  // Repeated floor service plates are instanced to keep the material language rich without a draw-call spike.
  const plates: THREE.Vector3[] = [];
  for (const x of [-20, -10, 10, 20]) {
    for (const z of [-20, -10, 10, 20]) plates.push(new THREE.Vector3(x, 0.014, z));
  }
  addInstancedBoxes(scene, material.steel, plates, 1.15, 0.028, 0.62);
}

function addIndustrialBackdrop(scene: THREE.Scene): void {
  // Tall silhouettes beyond the playable wall create a believable facility skyline without adding collision clutter.
  const towers = [
    { x: -31.5, z: -18, w: 8.5, d: 9, h: 10.5 },
    { x: 31.5, z: -17, w: 9, d: 10, h: 12.5 },
    { x: -32, z: 18, w: 10, d: 8, h: 11.5 },
    { x: 32, z: 18, w: 8, d: 9, h: 10 },
  ];
  const towerFaces: THREE.Vector3[] = [];
  for (const tower of towers) {
    addBox(scene, material.shadow, tower.x, tower.h * 0.42, tower.z, tower.w + 0.5, tower.h * 0.84, tower.d + 0.5, false);
    addBox(scene, material.concrete, tower.x, tower.h * 0.44, tower.z, tower.w, tower.h * 0.88, tower.d, false);
    addBox(scene, material.dark, tower.x, tower.h * 0.9, tower.z, tower.w + 0.42, 0.32, tower.d + 0.42, false);
    addBox(scene, material.steel, tower.x, tower.h * 0.9 + 0.22, tower.z, tower.w * 0.88, 0.12, tower.d * 0.88, false);
    for (let level = 0; level < 4; level += 1) {
      const yy = 1.9 + level * 1.65;
      if (yy > tower.h - 1) continue;
      towerFaces.push(new THREE.Vector3(tower.x - tower.w * 0.28, yy, tower.z - tower.d * 0.5 - 0.045));
      towerFaces.push(new THREE.Vector3(tower.x + tower.w * 0.28, yy, tower.z - tower.d * 0.5 - 0.045));
      addBox(scene, material.black, tower.x, yy + 0.55, tower.z - tower.d * 0.5 - 0.052, tower.w * 0.72, 0.075, 0.04, false);
    }
  }
  addInstancedBoxes(scene, material.teal, towerFaces, 0.9, 0.72, 0.08);

  // High service pipes, cable trays and support frames sit above the combat lanes.
  for (const z of [-24.2, 24.2]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 49, 10), material.steel);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 5.85, z);
    pipe.castShadow = false;
    scene.add(pipe);
    for (const x of [-21, -14, -7, 0, 7, 14, 21]) {
      addBox(scene, material.shadow, x, 5.65, z, 0.16, 0.72, 0.18, false);
      addBox(scene, material.amber, x, 6.24, z, 0.24, 0.055, 0.22, false);
    }
    addBox(scene, material.black, 0, 6.5, z, 50, 0.09, 0.14, false);
  }
  for (const x of [-24.2, 24.2]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 49, 10), material.steel);
    pipe.position.set(x, 5.85, 0);
    pipe.castShadow = false;
    scene.add(pipe);
    for (const z of [-20, -12, -4, 4, 12, 20]) {
      addBox(scene, material.shadow, x, 5.62, z, 0.18, 0.76, 0.16, false);
    }
  }

  // Roofline gantries make the map read as an enclosed transit yard rather than a flat test box.
  for (const z of [-26.5, 26.5]) {
    for (const x of [-20, 0, 20]) {
      addBox(scene, material.shadow, x, 7.0, z, 0.32, 3.4, 0.32, false);
      addBox(scene, material.steel, x, 8.72, z, 0.46, 0.16, 0.46, false);
    }
    addBox(scene, material.steel, 0, 8.58, z, 42, 0.22, 0.22, false);
    addBox(scene, material.dark, 0, 7.2, z, 42, 0.12, 0.18, false);
  }
}

function createRelayZone(scene: THREE.Scene): THREE.MeshStandardMaterial {
  const ringMaterial = new THREE.MeshStandardMaterial({
    color: 0x63c9c7,
    emissive: 0x1c5655,
    emissiveIntensity: 0.55,
    roughness: 0.45,
    metalness: 0.48,
    transparent: true,
    opacity: 0.88,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.18, 0.055, 8, 96), ringMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.055;
  ring.name = 'relay-zone-ring';
  scene.add(ring);

  const inner = new THREE.Mesh(
    new THREE.RingGeometry(5.72, 5.9, 64),
    new THREE.MeshBasicMaterial({ color: 0xb89a6d, transparent: true, opacity: 0.26, side: THREE.DoubleSide }),
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.025;
  scene.add(inner);

  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.25, 0),
    new THREE.MeshStandardMaterial({ color: 0x8be4df, emissive: 0x4bbcb6, emissiveIntensity: 1.65, metalness: 0.3, roughness: 0.22 }),
  );
  beacon.position.set(0, 5.92, 0);
  beacon.name = 'relay-beacon-core';
  scene.add(beacon);

  scene.userData.relayBeacon = beacon;
  scene.userData.relayRing = ring;
  return ringMaterial;
}

function createAmbientDust(scene: THREE.Scene): THREE.Points {
  const count = 115;
  const positions = new Float32Array(count * 3);
  let seed = 0x51f15e;
  const random = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (random() - 0.5) * 48;
    positions[index * 3 + 1] = 0.5 + random() * 5.5;
    positions[index * 3 + 2] = (random() - 0.5) * 48;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xe0d5bb, size: 0.055, transparent: true, opacity: 0.24, depthWrite: false }));
  points.name = 'facility-dust';
  scene.add(points);
  return points;
}

export function createArenaScene(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8d968f);
  scene.fog = new THREE.FogExp2(0x8d968f, 0.0068);

  const hemisphere = new THREE.HemisphereLight(0xe8e1d0, 0x343b3b, 1.75);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffe3b4, 2.25);
  sun.position.set(-16, 28, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -30;
  sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30;
  sun.shadow.camera.bottom = -30;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 80;
  sun.shadow.bias = -0.00018;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const coolBounce = new THREE.DirectionalLight(0x8dbabc, 0.55);
  coolBounce.position.set(16, 10, -18);
  scene.add(coolBounce);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), material.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.04;
  floor.receiveShadow = true;
  scene.add(floor);

  // A subtle perimeter curb frames the playable area and anchors the map visually.
  addBox(scene, material.shadow, 0, 0.13, -25, 52, 0.26, 1.05);
  addBox(scene, material.shadow, 0, 0.13, 25, 52, 0.26, 1.05);
  addBox(scene, material.shadow, -25, 0.13, 0, 1.05, 0.26, 52);
  addBox(scene, material.shadow, 25, 0.13, 0, 1.05, 0.26, 52);

  addWallRun(scene, true, -25);
  addWallRun(scene, true, 25);
  addWallRun(scene, false, -25);
  addWallRun(scene, false, 25);

  for (const block of SOLID_BLOCKS) {
    if (block.x === 0 && block.z === 0) continue;
    detailCoverBlock(scene, block);
  }
  addCenterRelay(scene);
  addFloorMarkings(scene);
  addIndustrialBackdrop(scene);
  const relayRingMaterial = createRelayZone(scene);
  const dust = createAmbientDust(scene);
  const relayBeacon = scene.userData.relayBeacon as THREE.Mesh;

  // Directional callouts are mounted on the perimeter, not floating in the combat lanes.
  addSign(scene, 'A  /  SERVICE BAY', -12, 3.9, -24.35, 0, '#d69a4e');
  addSign(scene, 'B  /  COOLING', 12, 3.9, 24.35, Math.PI, '#4d9994');
  addSign(scene, 'DUSTLINE 09', -24.35, 3.9, 0, Math.PI / 2, '#d69a4e');
  addSign(scene, 'NEXORA FACILITY', 24.35, 3.9, 0, -Math.PI / 2, '#4d9994');

  // Industrial service lamps, mostly emissive geometry so LOW/POTATO remain affordable.
  for (const x of [-21, -7, 7, 21]) {
    addLamp(scene, x, -23.9, 0xd69a4e);
    addLamp(scene, x, 23.9, 0x4d9994);
  }
  for (const z of [-11, 11]) {
    addCylinder(scene, material.shadow, -23.9, 0.56, z, 0.2, 0.25, 1.12, 8);
    addCylinder(scene, material.shadow, 23.9, 0.56, z, 0.2, 0.25, 1.12, 8);
  }

  // Restrained colored lighting gives the spaces depth without the old neon-grid look.
  const amberLight = new THREE.PointLight(0xd69a4e, 18, 22, 2);
  amberLight.position.set(-14, 5.2, -14);
  scene.add(amberLight);
  const tealLight = new THREE.PointLight(0x4d9994, 16, 22, 2);
  tealLight.position.set(14, 5.2, 14);
  scene.add(tealLight);

  scene.userData.update = (deltaSeconds: number, elapsedSeconds: number, relayProgress = 0): void => {
    const progress = Math.max(-1, Math.min(1, relayProgress));
    relayBeacon.rotation.y += deltaSeconds * 1.35;
    relayBeacon.position.y = 5.92 + Math.sin(elapsedSeconds * 1.7) * 0.11;
    dust.rotation.y += deltaSeconds * 0.008;
    if (progress > 0.035) {
      relayRingMaterial.color.setHex(0xe0a15e);
      relayRingMaterial.emissive.setHex(0x78451c);
      relayRingMaterial.emissiveIntensity = 0.45 + progress * 0.75;
    } else if (progress < -0.035) {
      relayRingMaterial.color.setHex(0x63c9d7);
      relayRingMaterial.emissive.setHex(0x174e70);
      relayRingMaterial.emissiveIntensity = 0.45 + Math.abs(progress) * 0.75;
    } else {
      relayRingMaterial.color.setHex(0x9cb9ac);
      relayRingMaterial.emissive.setHex(0x2b5250);
      relayRingMaterial.emissiveIntensity = 0.35;
    }
  };

  return scene;
}
